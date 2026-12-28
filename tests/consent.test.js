import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateConsent, handleConsent, COVID_ITEMS } from '../src/consent.js';

const SIG = 'data:image/png;base64,' + 'iVBORw0KGgo'.repeat(40);
const good = { form: 'eyelash', first: 'Ana', last: 'Lee', email: 'ana@example.com', phone: '7325550100', date: '2026-12-18', signature: SIG };
const env = () => ({ RESEND_API_KEY: 'k', REQUEST_TO: 'salon@example.com', REQUEST_FROM: 'site@example.com' });
const req = (body) => new Request('https://example.com/api/consent', { method: 'POST', headers: { Origin: 'https://example.com', 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

test('a complete eyelash consent passes', () => assert.deepEqual(validateConsent(good).errors, []));
test('signature, last name and a real email are required', () => {
  assert.deepEqual(validateConsent({ ...good, last: '', email: 'x', signature: '' }).errors.sort(), ['email', 'last', 'signature']);
});
test('COVID form needs every box agreed, last name optional', () => {
  assert.deepEqual(validateConsent({ ...good, form: 'covid', last: '', agreed: ['a'] }).errors, ['agreed']);
  assert.deepEqual(validateConsent({ ...good, form: 'covid', last: '', agreed: Array(COVID_ITEMS).fill('I agree') }).errors, []);
});
test('signed form is emailed with the signature attached', async () => {
  let sent; globalThis.fetch = async (u, init) => { sent = JSON.parse(init.body); return new Response('{}', { status: 200 }); };
  const res = await handleConsent(req(good), env());
  assert.equal(res.status, 200);
  assert.equal(sent.subject, 'Eyelash Extensions Consent Form: Ana Lee');
  assert.equal(sent.attachments[0].filename, 'signature.png');
});
test('other sites cannot post', async () => {
  const r = new Request('https://example.com/api/consent', { method: 'POST', headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' }, body: '{}' });
  assert.equal((await handleConsent(r, env())).status, 403);
});

// the script that sends it (crm/apps-script/Code.gs)
const { createGas } = await import('./crm/gas-mock.mjs');
test('the script emails the signed form with the signature and stores nothing in the CRM', () => {
  const g = createGas({ props: {} });
  g.ctx.setup(); g.mails.length = 0;
  const post = (over = {}, data = {}) => g.post({ action: 'consent', secret: g.store.CRM_API_SECRET, origin: 'https://www.blashbeautyspa.com', client: 'v1', title: 'Eyelash Extensions Consent Form', data: { ...good, first: 'Ana<b>', ...data }, ...over });
  assert.deepEqual(post({ secret: 'no' }), { ok: false, error: 'unauthorised' });
  assert.equal(post({ origin: 'https://evil.example' }).error, 'origin');
  assert.equal(post({}, { signature: 'x' }).error, 'invalid');
  assert.equal(g.mails.length, 0);
  assert.equal(post().ok, true);
  assert.equal(g.mails.length, 1);
  assert.equal(g.mails[0].to, g.ctx.CONFIG.NOTIFY_EMAILS.join(','));
  assert.equal(g.mails[0].attached, 1);
  assert.match(g.mails[0].htmlBody, /Ana&lt;b&gt; Lee/);
  assert.equal(g.ctx.readAll_('Records').length, 0);
  for (let i = 0; i < 5; i++) post();
  assert.equal(post().error, 'rate_limited');
});
