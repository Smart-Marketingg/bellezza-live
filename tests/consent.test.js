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
test('the script emails the signed form with the signature and saves it on a client record', () => {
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
  assert.equal(g.ctx.readAll_('Records').length, 1);
  assert.match(g.mails[0].body, /saved on the client's record/);
  for (let i = 0; i < 5; i++) post();
  assert.equal(post().error, 'rate_limited');
});

function consentGas() {
  const g = createGas({ props: {} }); g.ctx.setup(); g.mails.length = 0;
  let n = 0;
  g.sign = (data = {}) => g.post({ action: 'consent', secret: g.store.CRM_API_SECRET, origin: 'https://www.blashbeautyspa.com', client: 'v' + (++n), title: 'Eyelash Extensions Consent Form', data: { ...good, ...data } });
  g.rows = (t) => g.ctx.readAll_(t);
  return g;
}
test('a new client gets a record that is not a new request; signing again adds to it; the signature reads back', () => {
  const g = consentGas();
  assert.equal(g.sign().ok, true); assert.equal(g.sign({ form: 'covid' }).ok, true);
  const [r] = g.rows('Records');
  assert.equal(g.rows('Records').length, 1);
  assert.equal(r.formType, 'consent'); assert.equal(r.status, 'Completed');
  const j = g.ctx.API.recordGet({ id: r.id });
  assert.equal(j.consents.length, 2);
  assert.equal(j.consents[0].signature, 'data:image/png;base64,' + Buffer.from(SIG.split(',')[1], 'base64').toString('base64'));
  assert.equal(j.consents[0].signatureFile, undefined);
});
test('an existing client keeps one record; a relative on the same phone gets their own', () => {
  const g = consentGas();
  g.ctx.createRecord_({ formType: 'full', fullName: 'Ana Lee', phone: '(732) 555-0100', email: '', service: 'Hybrid set' }, 'website', {});
  g.sign(); assert.equal(g.rows('Records').length, 1); assert.equal(g.rows('Records')[0].status, 'New Request');
  g.sign({ first: 'Mia', email: 'mia@example.com' }); assert.equal(g.rows('Records').length, 2);
});
test('merge moves signed forms; delete and privacy erase remove them and their pictures', () => {
  const g = consentGas();
  g.sign(); g.sign({ first: 'Mia' });
  const [a, b] = g.rows('Records'), files = g.rows('Consents').map((c) => g.ctx.DriveApp.getFileById(c.signatureFile));
  assert.equal(g.ctx.API.recordsMerge({ keepId: a.id, mergeIds: [b.id] }, { email: 'x@example.com' }).ok, true);
  assert.ok(g.rows('Consents').every((c) => c.recordId === a.id));
  assert.equal(g.ctx.API.privacyExport({ lookup: good.email }).data.consents.length, 2);
  assert.equal(g.ctx.API.privacyErase({ lookup: good.email, confirm: 'ERASE' }).ok, true);
  assert.equal(g.rows('Consents').length, 0); assert.ok(files.every((f) => f.trashed));
});
test('if saving fails the email still goes out and says so; if both fail the client is told', () => {
  const g = consentGas();
  g.ctx.DriveApp.getFoldersByName = () => { throw new Error('drive down'); };
  assert.equal(g.sign().ok, true); assert.match(g.mails[0].body, /could not be saved/);
  g.ctx.MailApp.sendEmail = () => { throw new Error('mail down'); };
  assert.equal(g.sign().ok, false);
});
test('the website form cannot pose as a consent record', () => assert.equal(consentGas().ctx.webKind_('consent'), 'full'));
