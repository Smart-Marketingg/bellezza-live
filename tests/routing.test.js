// The website sends /api/crm, /api/request and /api/collect to our own back end when it is configured, else to the old one.
import test from 'node:test';
import assert from 'node:assert/strict';
import site from '../src/index.js';

const SITE = 'https://www.blashbeautyspa.com', OLD = 'https://bellezza-lash-beauty-spa.pages.dev';
const ENV = { GAS_URL: 'https://script.example/exec', CRM_API_SECRET: 'a'.repeat(64), COLLECT_SECRET: 'b'.repeat(64) };
const FORM = { kind: 'quick', name: 'Jane Test', phone: '(732) 555-0100', email: 'jane@example.com', service: 'Hybrid set' };

async function run(path, body, env) {
  const calls = [], real = globalThis.fetch, waits = [];
  globalThis.fetch = async (r, o) => { const q = new Request(r, o); calls.push({ url: q.url, body: await q.clone().text() }); return Response.json({ ok: true }); };
  try {
    const req = new Request(SITE + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: SITE }, body: JSON.stringify(body) });
    const res = await site.fetch(req, env, { waitUntil: (p) => waits.push(p) });
    await Promise.all(waits);
    return { res, calls };
  } finally { globalThis.fetch = real; }
}

test('configured: sign-in, forms and analytics go to our back end with the live site address', async () => {
  const cases = [['/api/crm', { action: 'requestLink', email: 'a@example.com' }, 'requestLink'], ['/api/request', FORM, 'submit'], ['/api/collect', { e: [{ t: 'pv', p: '/' }] }, 'collect']];
  for (const [path, body, action] of cases) {
    const { res, calls } = await run(path, body, ENV);
    assert.ok(res.ok, path);
    assert.equal(res.headers.get('x-crm-backend'), 'own');
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, ENV.GAS_URL);
    const sent = JSON.parse(calls[0].body);
    assert.equal(sent.action, action);
    if (action !== 'collect') assert.equal(sent.origin, SITE);
  }
});

test('not configured: calls still go to the old back end', async () => {
  const { res, calls } = await run('/api/request', FORM, {});
  assert.ok(res.ok);
  assert.equal(res.headers.get('x-crm-backend'), null);
  assert.equal(calls[0].url, OLD + '/api/request');
});

test('consent forms go to our script when configured, else to the old site', async () => {
  const body = { form: 'eyelash', first: 'Ana', last: 'Lee', email: 'ana@example.com', phone: '7325550100', date: '2026-12-18', signature: 'data:image/png;base64,' + 'iVBORw0KGgo'.repeat(40) };
  const own = await run('/api/consent', body, ENV);
  assert.ok(own.res.ok);
  assert.equal(own.calls[0].url, ENV.GAS_URL);
  const sent = JSON.parse(own.calls[0].body);
  assert.equal(sent.action, 'consent');
  assert.equal(sent.data.signature, body.signature);
  const { calls } = await run('/api/consent', body, {});
  assert.equal(calls[0].url, OLD + '/api/consent');
});
