/**
 * POST /api/request — appointment requests from the site's forms.
 * Validation, honeypot, same-origin check and rate limit, then the request goes to the CRM (src/crm.js), which stores it
 * and emails the team and the client. Without the CRM configured, or if it cannot be reached, it is emailed through Resend.
 * Nothing here confirms an appointment: a request is only a request until the front desk confirms it.
 */
import { crmReady, forwardRequest, cleanMeta } from './crm-api.js';
export function hosts(value) {
  return String(value || '').split(',').map((h) => h.trim().toLowerCase()).filter(Boolean);
}

export function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

/* ------------------------------------------------------------------ appointment requests */

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TIMES = ['', 'Morning', 'Afternoon', 'Evening'];
const CLIENTS = ['New client', 'Returning client'];
const MAX_BODY = 12 * 1024;

// strip control characters (keeps newlines in notes), trim, cap length
function clean(value, max, keepNewlines = false) {
  const s = typeof value === 'string' ? value : '';
  const re = keepNewlines ? /[\u0000-\u0009\u000B-\u001F\u007F-\u009F\u2028\u2029]/g : /[\u0000-\u001F\u007F-\u009F\u2028\u2029]/g;
  return s.replace(re, ' ').trim().slice(0, max);
}

// kind: 'full' = the booking form; 'quick' = the short appointment form (name, phone, email, service);
// 'message' = the contact page's message form (first and last name, email, phone, message)
const KINDS = ['full', 'quick', 'message'];

export function validate(input) {
  const kind = KINDS.includes(input.kind) ? input.kind : 'full';
  const d = {
    kind,
    name: clean(input.name, 80),
    phone: clean(input.phone, 30),
    email: clean(input.email, 120),
    service: clean(input.service, 80),
    client: clean(input.client, 20),
    days: clean(input.days, 40),
    time: clean(input.time, 12),
    notes: clean(input.notes, 1000, true),
  };
  const errors = [];
  if (!d.name) errors.push('name');
  const digits = d.phone.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) errors.push('phone');
  if (d.email && !/^[^@\s]{1,64}@[^@\s]{1,190}\.[^@\s]{2,24}$/.test(d.email)) errors.push('email');
  if (kind === 'message') {
    d.service = 'General message';
    if (!d.email) errors.push('email');
    if (!d.notes) errors.push('notes');
  }
  if (!d.service) errors.push('service');
  if (kind === 'full' ? !CLIENTS.includes(d.client) : d.client && !CLIENTS.includes(d.client)) errors.push('client');
  if (d.days && !d.days.split(',').map((x) => x.trim()).every((x) => DAYS.includes(x))) errors.push('days');
  if (!TIMES.includes(d.time)) errors.push('time');
  return { data: d, errors };
}

async function deliver(d, env) {
  // Email via Resend's HTTP API (https://resend.com). Plain text only, so no field can inject markup.
  const isMsg = d.kind === 'message';
  const text = [
    isMsg ? 'New message from the website contact form.' : 'New appointment request from the website. Please contact the client to confirm.',
    '',
    `Service: ${d.service}`,
    `Client: ${d.client || '-'}`,
    `Days: ${d.days || '-'}`,
    `Time: ${d.time || '-'}`,
    `Name: ${d.name}`,
    `Mobile: ${d.phone}`,
    `Email: ${d.email || '-'}`,
    '',
    d.notes || '',
  ].join('\n');
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: env.REQUEST_FROM,
      to: hosts(env.REQUEST_TO),
      subject: (isMsg ? `Website message from ${d.name}` : `Appointment request: ${d.service}`).slice(0, 120),
      text,
      ...(d.email ? { reply_to: d.email } : {}),
    }),
    signal: AbortSignal.timeout(8000),
  });
  return res.ok;
}

export async function handleRequest(request, env) {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } });

  // same-origin only: the form posts from this site's own pages
  const url = new URL(request.url);
  const origin = request.headers.get('Origin');
  if (!origin || origin !== url.origin) return json({ ok: false, error: 'forbidden' }, 403);

  if (!(request.headers.get('Content-Type') || '').toLowerCase().startsWith('application/json')) return json({ ok: false, error: 'unsupported_media_type' }, 415);
  const length = Number(request.headers.get('Content-Length') || 0);
  if (length > MAX_BODY) return json({ ok: false, error: 'too_large' }, 413);

  if (env.RATE_LIMITER) {
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const { success } = await env.RATE_LIMITER.limit({ key: `request:${ip}` });
    if (!success) return json({ ok: false, error: 'rate_limited' }, 429);
  }

  let raw;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY) return json({ ok: false, error: 'too_large' }, 413);
    raw = JSON.parse(text);
  } catch {
    return json({ ok: false, error: 'bad_json' }, 400);
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return json({ ok: false, error: 'bad_json' }, 400);

  // honeypot: people never see this field; bots fill it. Answer as if it worked.
  if (typeof raw.website === 'string' && raw.website.trim() !== '') return json({ ok: true });

  const { data, errors } = validate(raw);
  if (errors.length) return json({ ok: false, error: 'invalid', fields: errors }, 422);

  if (crmReady(env)) {
    try {
      const out = await forwardRequest(request, env, data, cleanMeta(raw.meta));
      console.log(JSON.stringify({ event: 'request_crm', ok: Boolean(out && out.ok), error: out && out.error })); // no personal data in logs
      if (out && out.ok) return json({ ok: true });
      if (out && out.error === 'invalid') return json({ ok: false, error: 'invalid', fields: Array.isArray(out.fields) ? out.fields : [] }, 422);
      if (out && out.error === 'rate_limited') return json({ ok: false, error: 'rate_limited' }, 429);
    } catch {
      console.log(JSON.stringify({ event: 'request_crm', ok: false, reason: 'unreachable' }));
    }
    // the CRM could not take it: fall back to email so the request is not lost
  }

  if (!env.RESEND_API_KEY || !env.REQUEST_TO || !env.REQUEST_FROM) {
    if (crmReady(env)) return json({ ok: false, error: 'delivery_failed' }, 502);
    // not configured: the page then offers phone and a pre-filled email instead
    console.log(JSON.stringify({ event: 'request_not_configured' }));
    return json({ ok: false, error: 'not_configured' }, 503);
  }
  try {
    const sent = await deliver(data, env);
    console.log(JSON.stringify({ event: 'request_delivery', ok: sent })); // no personal data in logs
    return sent ? json({ ok: true }) : json({ ok: false, error: 'delivery_failed' }, 502);
  } catch {
    console.log(JSON.stringify({ event: 'request_delivery', ok: false, reason: 'exception' }));
    return json({ ok: false, error: 'delivery_failed' }, 502);
  }
}
