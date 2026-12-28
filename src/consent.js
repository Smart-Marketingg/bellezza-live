/**
 * POST /api/consent — the three signed consent forms (eyelash extensions, lash lift, COVID-19).
 * Same checks as /api/request (same origin, JSON only, rate limit, honeypot), plus a signature image
 * that is emailed to the salon as a PNG attachment. Our own script sends the email (consent_ in crm/apps-script/Code.gs);
 * it also saves the form on the client's CRM record. Resend is only used when the script is not configured.
 */
import { hosts, json } from './request.js';
import { crmReady, gas, visitorId } from './crm-api.js';

const MAX_BODY = 400 * 1024;
const MAX_SIG = 300 * 1024; // characters of the base64 data URL
export const FORMS = {
  eyelash: 'Eyelash Extensions Consent Form',
  lashlift: 'Lash Lift Consent Form',
  covid: 'COVID-19 Consent Form',
};
export const COVID_ITEMS = 11;

function clean(value, max) {
  const s = typeof value === 'string' ? value : '';
  return s.replace(/[\u0000-\u001F\u007F-\u009F\u2028\u2029]/g, ' ').trim().slice(0, max);
}

export function validateConsent(input) {
  const d = {
    form: clean(input.form, 20),
    first: clean(input.first, 60),
    last: clean(input.last, 60),
    email: clean(input.email, 120),
    phone: clean(input.phone, 30),
    date: clean(input.date, 10),
    agreed: Array.isArray(input.agreed) ? input.agreed.slice(0, 20).map((x) => clean(x, 400)).filter(Boolean) : [],
    signature: typeof input.signature === 'string' ? input.signature : '',
  };
  const errors = [];
  if (!FORMS[d.form]) errors.push('form');
  if (!d.first) errors.push('first');
  if (d.form !== 'covid' && !d.last) errors.push('last');
  if (!/^[^@\s]{1,64}@[^@\s]{1,190}\.[^@\s]{2,24}$/.test(d.email)) errors.push('email');
  const digits = d.phone.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) errors.push('phone');
  if (d.date && !/^\d{4}-\d{2}-\d{2}$/.test(d.date)) errors.push('date');
  if (d.form === 'covid' && d.agreed.length < COVID_ITEMS) errors.push('agreed');
  if (!/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(d.signature) || d.signature.length > MAX_SIG || d.signature.length < 200) errors.push('signature');
  return { data: d, errors };
}

async function deliver(d, env) {
  const name = `${d.first} ${d.last}`.trim();
  const text = [
    `${FORMS[d.form]} signed on the website.`,
    '',
    `Name: ${name}`,
    `Email: ${d.email}`,
    `Phone: ${d.phone}`,
    `Date: ${d.date || '-'}`,
    '',
    ...(d.agreed.length ? ['Agreed to:', ...d.agreed.map((a) => `- ${a}`), ''] : []),
    'The signature is attached as signature.png.',
  ].join('\n');
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: env.REQUEST_FROM,
      to: hosts(env.REQUEST_TO),
      subject: `${FORMS[d.form]}: ${name}`.slice(0, 120),
      text,
      reply_to: d.email,
      attachments: [{ filename: 'signature.png', content: d.signature.slice(d.signature.indexOf(',') + 1) }],
    }),
    signal: AbortSignal.timeout(10000),
  });
  return res.ok;
}

export async function handleConsent(request, env) {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } });
  const url = new URL(request.url);
  const origin = request.headers.get('Origin');
  if (!origin || origin !== url.origin) return json({ ok: false, error: 'forbidden' }, 403);
  if (!(request.headers.get('Content-Type') || '').toLowerCase().startsWith('application/json')) return json({ ok: false, error: 'unsupported_media_type' }, 415);
  if (Number(request.headers.get('Content-Length') || 0) > MAX_BODY) return json({ ok: false, error: 'too_large' }, 413);
  if (env.RATE_LIMITER) {
    const { success } = await env.RATE_LIMITER.limit({ key: `consent:${request.headers.get('CF-Connecting-IP') || 'unknown'}` });
    if (!success) return json({ ok: false, error: 'rate_limited' }, 429);
  }
  let raw;
  try {
    const t = await request.text();
    if (t.length > MAX_BODY) return json({ ok: false, error: 'too_large' }, 413);
    raw = JSON.parse(t);
  } catch {
    return json({ ok: false, error: 'bad_json' }, 400);
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return json({ ok: false, error: 'bad_json' }, 400);
  if (typeof raw.website === 'string' && raw.website.trim() !== '') return json({ ok: true });
  const { data, errors } = validateConsent(raw);
  if (errors.length) return json({ ok: false, error: 'invalid', fields: errors }, 422);
  if (crmReady(env)) {
    let out = null;
    try {
      out = await gas(env, { action: 'consent', secret: env.CRM_API_SECRET, origin: url.origin, client: await visitorId(request, env.CRM_API_SECRET), title: FORMS[data.form], data }, 45000);
    } catch { /* unreachable: reported below */ }
    console.log(JSON.stringify({ event: 'consent_crm', ok: Boolean(out && out.ok), error: out && out.error })); // no personal data in logs
    if (out && out.ok) return json({ ok: true });
    return out && out.error === 'rate_limited' ? json({ ok: false, error: 'rate_limited' }, 429) : json({ ok: false, error: 'send_failed' }, 502);
  }
  if (!env.RESEND_API_KEY || !env.REQUEST_TO || !env.REQUEST_FROM) {
    console.log(JSON.stringify({ event: 'consent_not_configured' }));
    return json({ ok: false, error: 'not_configured' }, 503);
  }
  try {
    if (await deliver(data, env)) return json({ ok: true });
  } catch (e) {
    console.log(JSON.stringify({ event: 'consent_send_failed', message: String(e && e.message) }));
  }
  return json({ ok: false, error: 'send_failed' }, 502);
}
