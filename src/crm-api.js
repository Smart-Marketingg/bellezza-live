/**
 * Link between the website and the CRM back end (Google Apps Script). Used by both Cloudflare Pages
 * (functions/api/*.js) and the Worker (src/worker.js).
 *
 *   POST /api/crm      the /admin app's calls, relayed with CRM_API_SECRET (the browser never sees the Apps Script URL)
 *   POST /api/collect  cookieless analytics events, relayed with COLLECT_SECRET, without IP addresses
 *   forwardRequest()   website appointment forms, called by src/request.js
 *
 * Environment: GAS_URL (the Apps Script /exec URL), CRM_API_SECRET, COLLECT_SECRET (all set in Cloudflare).
 */
import { json } from './request.js';

/* Smart Marketing: a lead from an unpaid Google search is always called "Google SEO" in the Client Manager.
   Google Ads clicks, the Google Business Profile and other search engines keep their own names.
   since: this site did not record Google Ads clicks before that day, so older Google leads keep the name they had. */
var googleSeo = (function () {
  var NAME = 'Google SEO', SINCE = '2026-12-30';
  var PAID = /cpc|ppc|cpm|paid|display|banner|^ads?$|sponsored|retarget|remarket/, GBP = /gbp|gmb|business|maps|local/, CLICK = /(gclid|gbraid|wbraid|dclid)[= ]/i;
  function low(v) { return String(v == null ? '' : v).trim().toLowerCase(); }
  function isGoogle(ref) {   // google.com, www.google.co.uk, the Google app; not Gmail, Gemini, Docs or ads pages
    var h = low(ref).replace(/^[a-z-]+:\/\//, '').split(/[\/?#:]/)[0].replace(/^www\./, '');
    return /^google\.(com|[a-z]{2}|com?\.[a-z]{2})$/.test(h) || h === 'com.google.android.googlequicksearchbox';
  }
  function fromSearch(r) {
    var s = low(r.utm_source || r.utmSource), m = low(r.utm_medium || r.utmMedium || r.medium), c = low(r.utm_campaign || r.utmCampaign || r.campaign), src = low(r.source);
    if (PAID.test(m) || GBP.test(s + ' ' + m + ' ' + c) || r.clickId || CLICK.test([r.landing, r.landingPage, r.referrer].join(' '))) return false;
    if (s) return s === 'google' && /organic|seo/.test(m);
    if (m && !/organic|seo/.test(m)) return false;
    if (src && !/^(direct|search|google|google search|google ?\/ ?organic|(www\.)?google\.[a-z.]+)$/.test(src) && !isGoogle(src)) return false;
    return isGoogle(r.referrer) || /^google( search| ?\/ ?organic)?$/.test(src) || isGoogle(src);
  }
  function lead(r) {
    var ch = String(r.channel || ''), src = String(r.source || ''), utm = low(r.utm_source || r.utmSource), long = /Organic search( \(google[^)]*\))?/i;
    function rename(t) { return t.replace(long, function (all, g) { return g || utm === 'google' ? NAME : all; }); }
    if (long.test(ch) || long.test(src)) { if (ch) r.channel = rename(ch); r.source = rename(src); return; }
    if (ch || (SINCE && String(r.createdAt || '') < SINCE)) return;
    if (fromSearch(r)) r.source = NAME;
  }
  return function walk(o, depth) {
    depth = depth || 0;
    if (!o || typeof o !== 'object' || depth > 6) return o;
    if (Array.isArray(o)) { o.forEach(function (x) { walk(x, depth + 1); }); return o; }
    if (o.createdAt && ('referrer' in o || 'source' in o || 'channel' in o)) lead(o);
    else Object.keys(o).forEach(function (k) { walk(o[k], depth + 1); });
    return o;
  };
})();

const enc = new TextEncoder();
const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export async function sha(text) {
  return b64url(await crypto.subtle.digest('SHA-256', enc.encode(text)));
}

export const crmReady = (env) => Boolean(env.GAS_URL && env.CRM_API_SECRET);

// A per-day anonymous id for rate limits and unique visitors: the IP address is hashed with a secret and the
// date and never stored or sent anywhere.
export async function visitorId(request, secret) {
  const ip = request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For') || 'local';
  const ua = request.headers.get('User-Agent') || '';
  const day = new Date().toISOString().slice(0, 10);
  return (await sha(`${secret}|${day}|${ip}|${ua}`)).slice(0, 22);
}

// POST to Apps Script. Its web app answers with a redirect to the result, which fetch follows.
export async function gas(env, payload, ms = 20000) {
  const res = await fetch(env.GAS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
    redirect: 'follow',
    signal: AbortSignal.timeout(ms),
  });
  const text = await res.text();
  try { return JSON.parse(text); } catch { throw new Error(`crm_bad_response_${res.status}`); }
}

function sameOrigin(request, url) {
  const origin = request.headers.get('Origin');
  if (origin) return origin === url.origin;
  const ref = request.headers.get('Referer');
  try { return Boolean(ref) && new URL(ref).origin === url.origin; } catch { return false; }
}

/* ------------------------------------------------------------------ website forms */

const META = { page: 300, landing: 300, referrer: 300, utm_source: 120, utm_medium: 120, utm_campaign: 120, utm_term: 120, utm_content: 120, submissionId: 64 };

export function cleanMeta(raw) {
  const m = {};
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  for (const [k, max] of Object.entries(META)) {
    const v = typeof src[k] === 'string' ? src[k].replace(/[\u0000-\u001F\u007F-\u009F]/g, '').trim().slice(0, max) : '';
    if (v) m[k] = v;
  }
  const el = Number(src.elapsed);
  if (Number.isFinite(el) && el > 0) m.elapsed = Math.min(Math.round(el), 864e5);
  return m;
}

// Stores the request in the CRM (which emails the team and the client). Returns the CRM's answer.
export async function forwardRequest(request, env, data, meta) {
  const url = new URL(request.url);
  return gas(env, {
    action: 'submit',
    secret: env.CRM_API_SECRET,
    origin: url.origin,
    client: await visitorId(request, env.CRM_API_SECRET),
    data,
    meta,
  });
}

/* ------------------------------------------------------------------ /api/crm (the /admin app) */

const ADMIN_ACTIONS = new Set([
  'requestLink', 'redeem', 'me', 'logout',
  'recordsList', 'recordGet', 'recordCreate', 'recordUpdate', 'recordsBulkUpdate', 'recordRemove', 'recordsMerge', 'emailSend',
  'taskSave', 'taskRemove', 'templateList', 'templateSave', 'templateRemove', 'settingsGet', 'settingsSave',
  'teamList', 'teamSave', 'teamRemove', 'quarantineList', 'quarantineApprove', 'quarantineRemove',
  'privacyExport', 'privacyErase', 'signOutEveryone', 'auditList', 'analyticsSummary',
]);
const CRM_MAX_BODY = 64 * 1024;

export async function handleCrm(request, env) {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } });
  const url = new URL(request.url);
  if (request.headers.get('Origin') !== url.origin) return json({ ok: false, error: 'forbidden' }, 403);
  if (!(request.headers.get('Content-Type') || '').toLowerCase().startsWith('application/json')) return json({ ok: false, error: 'unsupported_media_type' }, 415);
  if (Number(request.headers.get('Content-Length') || 0) > CRM_MAX_BODY) return json({ ok: false, error: 'too_large' }, 413);
  if (!crmReady(env)) return json({ ok: false, error: 'not_configured' }, 503);

  let body;
  try {
    const text = await request.text();
    if (text.length > CRM_MAX_BODY) return json({ ok: false, error: 'too_large' }, 413);
    body = JSON.parse(text);
  } catch {
    return json({ ok: false, error: 'bad_json' }, 400);
  }
  if (!body || typeof body !== 'object' || Array.isArray(body) || !ADMIN_ACTIONS.has(body.action)) return json({ ok: false, error: 'unknown_action' }, 400);

  if (body.action === 'requestLink' && env.RATE_LIMITER) {   // links are 256-bit and single-use, so only requests are limited
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const { success } = await env.RATE_LIMITER.limit({ key: `signin:${ip}` });
    if (!success) return json({ ok: false, error: 'rate_limited' }, 429);
  }

  const { secret, origin, client, ...rest } = body; // the browser cannot set these
  try {
    const out = await gas(env, { ...rest, secret: env.CRM_API_SECRET, origin: url.origin, client: await visitorId(request, env.CRM_API_SECRET) });
    const status = out && out.ok === false ? ({ signin: 401, forbidden: 403, not_found: 404, rate_limited: 429, busy: 503, unauthorised: 502 }[out.error] || 200) : 200;
    return json(googleSeo(out), status);
  } catch (e) {
    console.log(JSON.stringify({ event: 'crm_unreachable', action: body.action, reason: String(e && e.message || e).slice(0, 80) }));
    return json({ ok: false, error: 'unreachable' }, 502);
  }
}

/* ------------------------------------------------------------------ /api/collect (analytics.js) */

const BOT = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|embedly|monitor|curl|wget|python|node-fetch/i;
const COLLECT_MAX = 4096;

export async function handleCollect(request, env, waitUntil) {
  const url = new URL(request.url);
  const ready = Boolean(env.GAS_URL && env.COLLECT_SECRET);
  if (request.method === 'GET' && url.searchParams.has('check')) return json({ ok: true, ready });
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } });
  if (!sameOrigin(request, url)) return json({ ok: false, error: 'forbidden' }, 403);
  const accepted = new Response(null, { status: 204 });
  if (!ready || BOT.test(request.headers.get('User-Agent') || '')) return accepted;
  if (Number(request.headers.get('Content-Length') || 0) > COLLECT_MAX) return json({ ok: false, error: 'too_large' }, 413);

  let events;
  try {
    const text = await request.text();
    if (text.length > COLLECT_MAX) return json({ ok: false, error: 'too_large' }, 413);
    const body = JSON.parse(text);
    events = Array.isArray(body && body.e) ? body.e.slice(0, 20) : [];
  } catch {
    return json({ ok: false, error: 'bad_json' }, 400);
  }
  const str = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001F\u007F-\u009F]/g, '').slice(0, n) : '');
  events = events
    .filter((e) => e && typeof e === 'object' && ['pv', 'submit', 'call', 'email'].includes(e.t))
    .map((e) => ({ t: e.t, p: str(e.p, 120) || '/', s: str(e.s, 60) || 'direct', c: str(e.c, 80), d: ['mobile', 'tablet', 'desktop'].includes(e.d) ? e.d : 'desktop', l: e.l ? 1 : 0, f: str(e.f, 20) }))
    .filter((e) => !e.p.startsWith('/admin'));
  if (!events.length) return accepted;

  const send = (async () => {
    try {
      await gas(env, { action: 'collect', secret: env.COLLECT_SECRET, visitor: await visitorId(request, env.COLLECT_SECRET), events }, 15000);
    } catch (e) {
      console.log(JSON.stringify({ event: 'collect_failed', reason: String(e && e.message || e).slice(0, 80) }));
    }
  })();
  if (waitUntil) waitUntil(send); else await send;
  return accepted;
}
