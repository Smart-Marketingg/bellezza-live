// node --test tests/  — unit tests for the appointment-request endpoint (no network: fetch is stubbed)
import test from 'node:test';
import assert from 'node:assert/strict';
import { handleRequest, validate } from '../src/request.js';

const ORIGIN = 'https://www.blashbeautyspa.com';
const good = { name: 'Ana Lee', phone: '(732) 555-0100', email: 'ana@example.com', service: 'Hybrid set', client: 'New client', days: 'Mon, Sat', time: 'Morning', notes: 'First set', website: '' };
const req = (body, headers = {}) => new Request(ORIGIN + '/api/request', {
  method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body),
  headers: { 'Content-Type': 'application/json', Origin: ORIGIN, ...headers },
});
const env = (extra = {}) => ({ RESEND_API_KEY: 'test', REQUEST_TO: 'desk@example.com', REQUEST_FROM: 'site@example.com', ...extra });

test('valid request is emailed as plain text', async () => {
  let sent;
  globalThis.fetch = async (url, init) => { sent = { url, body: JSON.parse(init.body) }; return new Response('{}', { status: 200 }); };
  const res = await handleRequest(req(good), env());
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true });
  assert.equal(sent.url, 'https://api.resend.com/emails');
  assert.ok(sent.body.text.includes('Service: Hybrid set'));
  assert.equal(sent.body.html, undefined);
  assert.equal(sent.body.reply_to, 'ana@example.com');
});
test('cross-site and missing Origin are refused', async () => {
  assert.equal((await handleRequest(req(good, { Origin: 'https://evil.example' }), env())).status, 403);
  const r = new Request(ORIGIN + '/api/request', { method: 'POST', body: JSON.stringify(good), headers: { 'Content-Type': 'application/json' } });
  assert.equal((await handleRequest(r, env())).status, 403);
});
test('only POST with JSON', async () => {
  assert.equal((await handleRequest(new Request(ORIGIN + '/api/request'), env())).status, 405);
  assert.equal((await handleRequest(req(good, { 'Content-Type': 'text/plain' }), env())).status, 415);
  assert.equal((await handleRequest(req('{not json'), env())).status, 400);
  assert.equal((await handleRequest(req('[1,2]'), env())).status, 400);
});
test('oversized body is refused', async () => {
  assert.equal((await handleRequest(req({ ...good, notes: 'x'.repeat(13000) }), env())).status, 413);
});
test('honeypot answers ok without sending', async () => {
  let called = false; globalThis.fetch = async () => { called = true; return new Response('{}'); };
  const res = await handleRequest(req({ ...good, website: 'http://spam' }), env());
  assert.deepEqual(await res.json(), { ok: true }); assert.equal(called, false);
});
test('invalid fields are reported by name, not echoed', async () => {
  const res = await handleRequest(req({ ...good, phone: '12', client: 'Hacker', days: 'Sun', email: 'nope' }), env());
  assert.equal(res.status, 422);
  assert.deepEqual((await res.json()).fields.sort(), ['client', 'days', 'email', 'phone']);
});
test('control characters are stripped and lengths capped', () => {
  const { data } = validate({ ...good, name: 'A\u0000na\u2028' + 'x'.repeat(200), notes: 'line1\nline2\u0007' });
  assert.ok(!/[\u0000\u2028]/.test(data.name)); assert.equal(data.name.length, 80); assert.equal(data.notes, 'line1\nline2');
});
test('rate limit is enforced', async () => {
  const res = await handleRequest(req(good), env({ RATE_LIMITER: { limit: async () => ({ success: false }) } }));
  assert.equal(res.status, 429);
});
test('not configured -> 503 so the page offers phone/email instead', async () => {
  const res = await handleRequest(req(good), env({ RESEND_API_KEY: '' }));
  assert.equal(res.status, 503);
});
test('provider failure -> 502, no exception leaks', async () => {
  globalThis.fetch = async () => { throw new Error('boom'); };
  const res = await handleRequest(req(good), env());
  assert.equal(res.status, 502); assert.deepEqual(await res.json(), { ok: false, error: 'delivery_failed' });
});
test('quick appointment form: name, phone, email and service are enough', () => {
  const { errors } = validate({ kind: 'quick', name: 'Ana Lee', phone: '7325550100', email: 'ana@example.com', service: 'Eyelash extensions' });
  assert.deepEqual(errors, []);
});
test('message form needs an email and a message', async () => {
  assert.deepEqual(validate({ kind: 'message', name: 'Ana Lee', phone: '7325550100' }).errors.sort(), ['email', 'notes']);
  let sent; globalThis.fetch = async (url, init) => { sent = JSON.parse(init.body); return new Response('{}', { status: 200 }); };
  const res = await handleRequest(req({ kind: 'message', name: 'Ana Lee', phone: '7325550100', email: 'ana@example.com', notes: 'Do you do brow lamination?', website: '' }), env());
  assert.equal(res.status, 200);
  assert.equal(sent.subject, 'Website message from Ana Lee');
  assert.ok(sent.text.includes('Do you do brow lamination?'));
});
test('the booking form still requires new or returning client', () => {
  assert.deepEqual(validate({ ...good, client: '' }).errors, ['client']);
});
