// The website side of the CRM (src/crm.js and the CRM path in src/request.js). Apps Script is replaced by a stub.
import test from 'node:test';
import assert from 'node:assert/strict';
import { handleCrm, handleCollect, cleanMeta, visitorId } from '../src/crm-api.js';
import { handleRequest } from '../src/request.js';
import { withHeaders } from '../src/edge.js';

const ORIGIN = 'https://www.blashbeautyspa.com';
const env = (x = {}) => ({ GAS_URL: 'https://script.google.com/macros/s/TEST/exec', CRM_API_SECRET: 's'.repeat(64), COLLECT_SECRET: 'c'.repeat(64), ...x });
const post = (path, body, headers = {}) => new Request(ORIGIN + path, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body),
  headers: { 'Content-Type': 'application/json', Origin: ORIGIN, 'CF-Connecting-IP': '203.0.113.9', 'User-Agent': 'Mozilla/5.0 Test', ...headers } });
let calls = [];
const stub = (answer = { ok: true }) => { calls = []; globalThis.fetch = async (url, init) => { calls.push({ url, body: JSON.parse(init.body) }); return new Response(JSON.stringify(typeof answer === 'function' ? answer(JSON.parse(init.body)) : answer)); }; };
const good = { kind: 'full', name: 'Ana Lee', phone: '(732) 555-0100', email: 'ana@example.com', service: 'Hybrid set', client: 'New client', days: 'Mon, Sat', time: 'Morning', notes: 'First set', website: '' };

test('appointment request goes to the CRM with the secret, an anonymous visitor id and cleaned attribution', async () => {
  stub({ ok: true, id: 'R-1' });
  const res = await handleRequest(post('/api/request', { ...good, meta: { page: '/contact', utm_source: 'insta\u0000gram', elapsed: '8123', evil: 'x', submissionId: 'abc' } }), env());
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true });
  const b = calls[0].body;
  assert.equal(calls[0].url, env().GAS_URL);
  assert.equal(b.action, 'submit'); assert.equal(b.secret, env().CRM_API_SECRET); assert.equal(b.origin, ORIGIN);
  assert.deepEqual(b.meta, { page: '/contact', utm_source: 'instagram', submissionId: 'abc', elapsed: 8123 });
  assert.equal(b.data.name, 'Ana Lee'); assert.equal(b.data.website, undefined);
  assert.ok(!JSON.stringify(b).includes('203.0.113.9'), 'no IP address leaves the website');
  assert.match(b.client, /^[A-Za-z0-9_-]{22}$/);
});
test('CRM validation and rate-limit answers reach the page; a CRM failure falls back to email', async () => {
  stub({ ok: false, error: 'invalid', fields: ['phone'] });
  let res = await handleRequest(post('/api/request', good), env());
  assert.equal(res.status, 422); assert.deepEqual((await res.json()).fields, ['phone']);
  stub({ ok: false, error: 'rate_limited' });
  assert.equal((await handleRequest(post('/api/request', good), env())).status, 429);
  calls = []; globalThis.fetch = async (url, init) => { calls.push(url); return url.includes('script.google') ? new Response('<html>error</html>') : new Response('{}'); };
  res = await handleRequest(post('/api/request', good), env({ RESEND_API_KEY: 'k', REQUEST_TO: 'desk@example.com', REQUEST_FROM: 'site@example.com' }));
  assert.equal(res.status, 200);
  assert.deepEqual(calls, [env().GAS_URL, 'https://api.resend.com/emails']);
  globalThis.fetch = async () => { throw new Error('down'); };
  assert.equal((await handleRequest(post('/api/request', good), env())).status, 502);
});
test('without the CRM configured the form keeps its old behaviour', async () => {
  stub();
  assert.equal((await handleRequest(post('/api/request', good), {})).status, 503);
  assert.equal(calls.length, 0);
});
test('cleanMeta keeps only known fields, trimmed and capped', () => {
  assert.deepEqual(cleanMeta({ page: ' /x ', referrer: 'r'.repeat(400), elapsed: -4, extra: 1 }), { page: '/x', referrer: 'r'.repeat(300) });
  assert.deepEqual(cleanMeta('nope'), {});
});
test('visitor id changes with the secret and never contains the IP', async () => {
  const r = post('/api/collect', {});
  const a = await visitorId(r, 'one'), b = await visitorId(r, 'two');
  assert.notEqual(a, b); assert.ok(!a.includes('203'));
});

test('/api/crm relays allowed actions with the server secret; the browser cannot override secret or origin', async () => {
  stub((b) => ({ ok: true, echo: b }));
  const res = await handleCrm(post('/api/crm', { action: 'recordsList', token: 't', secret: 'mine', origin: 'https://evil.example', client: 'me' }), env());
  assert.equal(res.status, 200);
  const b = calls[0].body;
  assert.equal(b.secret, env().CRM_API_SECRET); assert.equal(b.origin, ORIGIN); assert.notEqual(b.client, 'me'); assert.equal(b.token, 't');
  assert.equal(res.headers.get('Cache-Control'), 'no-store');
});
test('/api/crm refuses other sites, other methods, unknown actions and the form/analytics actions', async () => {
  stub();
  assert.equal((await handleCrm(post('/api/crm', { action: 'me' }, { Origin: 'https://evil.example' }), env())).status, 403);
  assert.equal((await handleCrm(new Request(ORIGIN + '/api/crm'), env())).status, 405);
  assert.equal((await handleCrm(post('/api/crm', { action: 'me' }, { 'Content-Type': 'text/plain' }), env())).status, 415);
  for (const action of ['submit', 'collect', 'setup', 'doPost', '__proto__']) assert.equal((await handleCrm(post('/api/crm', { action }), env())).status, 400, action);
  assert.equal((await handleCrm(post('/api/crm', '{bad'), env())).status, 400);
  assert.equal((await handleCrm(post('/api/crm', { action: 'me', pad: 'x'.repeat(70000) }), env())).status, 413);
  assert.equal(calls.length, 0);
});
test('/api/crm maps sign-in and permission errors to HTTP status; reports not configured and unreachable', async () => {
  stub({ ok: false, error: 'signin' });
  assert.equal((await handleCrm(post('/api/crm', { action: 'me' }), env())).status, 401);
  stub({ ok: false, error: 'forbidden' });
  assert.equal((await handleCrm(post('/api/crm', { action: 'teamList' }), env())).status, 403);
  const nc = await handleCrm(post('/api/crm', { action: 'me' }), {});
  assert.equal(nc.status, 503); assert.equal((await nc.json()).error, 'not_configured');
  globalThis.fetch = async () => { throw new Error('timeout'); };
  assert.equal((await handleCrm(post('/api/crm', { action: 'me' }), env())).status, 502);
});
test('/api/crm applies the sign-in rate limit when the Worker binding exists', async () => {
  stub();
  const RATE_LIMITER = { limit: async () => ({ success: false }) };
  assert.equal((await handleCrm(post('/api/crm', { action: 'requestLink', email: 'a@b.co' }), env({ RATE_LIMITER }))).status, 429);
  assert.equal((await handleCrm(post('/api/crm', { action: 'me' }), env({ RATE_LIMITER }))).status, 200);
  assert.equal((await handleCrm(post('/api/crm', { action: 'redeem', linkToken: 'x' }), env({ RATE_LIMITER }))).status, 200);
});

test('/api/collect forwards clean events with the collect secret and answers 204 at once', async () => {
  stub();
  let pending;
  const res = await handleCollect(post('/api/collect', JSON.stringify({ e: [{ t: 'pv', p: '/lash-extensions', s: 'google.com', d: 'mobile', l: 1, x: 'drop' }, { t: 'hack', p: '/' }, { t: 'pv', p: '/admin/' }] }), { 'Content-Type': 'text/plain' }), env(), (p) => { pending = p; });
  assert.equal(res.status, 204);
  await pending;
  const b = calls[0].body;
  assert.equal(b.action, 'collect'); assert.equal(b.secret, env().COLLECT_SECRET);
  assert.deepEqual(b.events, [{ t: 'pv', p: '/lash-extensions', s: 'google.com', c: '', d: 'mobile', l: 1, f: '' }]);
  assert.ok(!JSON.stringify(b).includes('203.0.113.9'));
});
test('/api/collect ignores bots, other sites and unconfigured setups; check shows readiness', async () => {
  stub();
  assert.equal((await handleCollect(post('/api/collect', { e: [{ t: 'pv' }] }, { 'User-Agent': 'Googlebot/2.1' }), env())).status, 204);
  assert.equal((await handleCollect(post('/api/collect', { e: [{ t: 'pv' }] }, { Origin: 'https://evil.example' }), env())).status, 403);
  const noOrigin = new Request(ORIGIN + '/api/collect', { method: 'POST', body: '{"e":[]}', headers: { Referer: ORIGIN + '/contact' } });
  assert.equal((await handleCollect(noOrigin, env())).status, 204);
  assert.equal((await handleCollect(post('/api/collect', { e: [{ t: 'pv' }] }), {})).status, 204);
  assert.equal(calls.length, 0);
  assert.deepEqual(await (await handleCollect(new Request(ORIGIN + '/api/collect?check=1'), env())).json(), { ok: true, ready: true });
  assert.deepEqual(await (await handleCollect(new Request(ORIGIN + '/api/collect?check=1'), {})).json(), { ok: true, ready: false });
  assert.equal((await handleCollect(post('/api/collect', 'x'.repeat(5000)), env())).status, 413);
});
test('/admin is never cached and never indexed, even on the production host', () => {
  const res = withHeaders(new Response('<html>', { headers: { 'Content-Type': 'text/html' } }), new URL(ORIGIN + '/admin/'), { PRODUCTION_HOSTS: 'www.blashbeautyspa.com' });
  assert.equal(res.headers.get('Cache-Control'), 'no-store');
  assert.equal(res.headers.get('X-Robots-Tag'), 'noindex, nofollow');
  assert.match(res.headers.get('Content-Security-Policy'), /script-src 'self'/);
  const home = withHeaders(new Response('<html>', { headers: { 'Content-Type': 'text/html' } }), new URL(ORIGIN + '/'), { PRODUCTION_HOSTS: 'www.blashbeautyspa.com' });
  assert.equal(home.headers.get('X-Robots-Tag'), null);
});
