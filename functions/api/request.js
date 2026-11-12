// Cloudflare Pages Function: POST /api/request  (appointment requests from the homepage form)
// Delivery is set with environment variables in Cloudflare Pages:
//   RESEND_API_KEY + REQUEST_TO (+ REQUEST_FROM)   -> email via Resend
//   REQUEST_WEBHOOK_URL                            -> JSON POST (HighLevel / Zapier / Apps Script)
// With neither set it answers 503, and the page offers a call or a pre-filled email instead.
const FIELDS = ['service', 'client', 'days', 'time', 'name', 'phone', 'email', 'notes'];
const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export async function onRequestPost({ request, env }) {
  let body = {};
  try {
    const ct = request.headers.get('Content-Type') || '';
    if (ct.includes('application/json')) body = await request.json();
    else { const f = await request.formData(); f.forEach((v, k) => { body[k] = body[k] ? body[k] + ', ' + v : v; }); }
  } catch { return json({ ok: false, error: 'bad_body' }, 400); }
  if (body.website) return json({ ok: true });   // honeypot: quietly accept bots
  const d = {};
  for (const k of FIELDS) d[k] = String(Array.isArray(body[k]) ? body[k].join(', ') : (body[k] ?? '')).trim().slice(0, k === 'notes' ? 2000 : 200);
  const missing = ['service', 'client', 'name', 'phone'].filter(k => !d[k]);
  if (missing.length || d.phone.replace(/\D/g, '').length < 10 || (d.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email))) return json({ ok: false, error: 'invalid', missing }, 422);

  const subject = `Appointment request: ${d.service} (${d.name})`;
  const lines = [
    `Service: ${d.service}`, `Client: ${d.client}`, `Days: ${d.days || '-'}`, `Time: ${d.time || '-'}`,
    `Name: ${d.name}`, `Mobile: ${d.phone}`, `Email: ${d.email || '-'}`, '', d.notes || '(no notes)', '',
    'Sent from the Bellezza Lash & Beauty Spa website',
  ];
  try {
    if (env.RESEND_API_KEY && env.REQUEST_TO) {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: env.REQUEST_FROM || 'Bellezza Website <website@blashbeautyspa.com>', to: env.REQUEST_TO.split(','), reply_to: d.email || undefined, subject, text: lines.join('\n') }),
      });
      return r.ok ? json({ ok: true }) : json({ ok: false, error: 'email_failed' }, 502);
    }
    if (env.REQUEST_WEBHOOK_URL) {
      const r = await fetch(env.REQUEST_WEBHOOK_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...d, subject, source: 'Bellezza website' }) });
      return r.ok ? json({ ok: true }) : json({ ok: false, error: 'webhook_failed' }, 502);
    }
  } catch { return json({ ok: false, error: 'delivery_error' }, 502); }
  return json({ ok: false, error: 'not_configured' }, 503);
}
