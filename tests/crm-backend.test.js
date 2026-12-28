// The real Apps Script back end (crm/apps-script/Code.gs) under stand-in Google services (tests/crm/gas-mock.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGas } from './crm/gas-mock.mjs';

const ORIGIN = 'http://127.0.0.1:8788';
const form = (over = {}) => ({ kind: 'full', name: 'Jane Test', phone: '(732) 555-0100', email: 'jane@example.com', service: 'Hybrid set', client: 'New client', days: 'Tue, Thu', time: 'Morning', notes: 'First time', ...over });

function boot() {
  const g = createGas({ props: { EXTRA_ORIGINS: ORIGIN } });
  g.ctx.setup();
  g.ctx.append_('Team', { email: 'manager@example.com', name: 'Mona Manager', role: 'Manager', active: 'true', addedAt: '', lastLoginAt: '' });
  const S = g.store.CRM_API_SECRET;
  g.submit = (data, meta = {}, extra = {}) => g.post({ action: 'submit', secret: S, origin: ORIGIN, client: extra.client || 'visitor-1', data, meta: { elapsed: 8000, ...meta }, ...extra });
  g.call = (token, action, body = {}) => g.post({ ...body, action, token, secret: S, origin: ORIGIN });
  g.signIn = (email, remember = false) => {
    g.mails.length = 0;
    assert.equal(g.call(null, 'requestLink', { email, remember }).ok, true);
    const mail = g.mails.find((m) => m.to === email);
    assert.ok(mail, 'sign-in email sent to ' + email);
    const link = mail.body.match(/#t=([A-Za-z0-9]+)/)[1];
    const j = g.call(null, 'redeem', { linkToken: link });
    assert.equal(j.ok, true);
    return j;
  };
  return g;
}

test('setup creates every sheet, the secrets, the owner and four triggers; health check passes', () => {
  const g = boot();
  for (const n of ['Records', 'Activity', 'Tasks', 'Templates', 'Settings', 'Team', 'Quarantine', 'Audit', 'AnalyticsDaily', '_Events']) assert.ok(g.ss.getSheetByName(n), n);
  assert.ok(!g.ss.getSheetByName('Sheet1'));
  assert.equal(g.store.CRM_API_SECRET.length, 64);
  assert.notEqual(g.store.CRM_API_SECRET, g.store.COLLECT_SECRET);
  assert.deepEqual(g.triggers.map((t) => t.fn).sort(), ['aggregateAnalytics', 'hourlyJobs', 'nightlyCleanup', 'weeklyBackup']);
  assert.ok(g.ctx.healthCheck().every((l) => !l.startsWith('MISSING')));
  assert.deepEqual(g.ss.getSheetByName('Records').validation[4].list, g.ctx.CONFIG.STAGES);
  assert.equal(g.sheet('Templates').length, 4);
  g.ctx.setup(); // safe to run again
  assert.equal(g.sheet('Templates').length, 4);
  g.ctx.CONFIG.ADMINS.push({ email: 'New.Owner@Example.com', name: 'New', role: 'Owner' });
  g.ctx.setup(); g.ctx.setup();                                   // new admins are added once, existing people kept
  assert.deepEqual(g.sheet('Team').map((m) => m.email), ['blashbeautyspa@gmail.com', 'manager@example.com', 'new.owner@example.com']);
  g.ctx.CONFIG.ADMINS.pop();
  assert.equal(g.sheet('Team').filter((m) => m.email === 'blashbeautyspa@gmail.com').length, 1);
});

test('requests without the shared secret are refused; health check is public', () => {
  const g = boot();
  assert.deepEqual(g.post({ action: 'submit', secret: 'nope', data: form() }), { ok: false, error: 'unauthorised' });
  assert.deepEqual(g.post({ action: 'recordsList', token: 'x' }), { ok: false, error: 'unauthorised' });
  assert.deepEqual(g.post({ action: 'collect', secret: g.store.CRM_API_SECRET, events: [] }), { ok: false, error: 'unauthorised' });
  assert.equal(JSON.parse(g.ctx.doGet({ parameter: { action: 'health' } }).getContent()).ok, true);
  assert.equal(g.sheet('Records').length, 0);
});

test('a website request creates one record with source, UTM, history, team email and client confirmation', () => {
  const g = boot();
  g.mails.length = 0;
  const j = g.submit(form(), { page: '/contact', landing: '/specials', referrer: 'https://l.instagram.com/', utm_source: 'Instagram', utm_medium: 'social', utm_campaign: 'holiday-lashes', submissionId: 's1' });
  assert.equal(j.ok, true);
  const [r] = g.sheet('Records');
  assert.match(r.id, /^R-\d{6}-[0-9A-F]{6}$/);
  assert.equal(r.status, 'New Request');
  assert.equal(r.appointmentAt, '');
  assert.equal(r.source, 'instagram');
  assert.equal(r.utm_campaign, 'holiday-lashes');
  assert.equal(r.landing, '/specials');
  assert.equal(r.preferredDays, 'Tue, Thu');
  assert.equal(g.mails.length, 2);
  const team = g.mails.find((m) => m.to === 'blashbeautyspa@gmail.com');
  assert.match(team.subject, /New appointment request: Jane Test/);
  assert.equal(team.replyTo, 'jane@example.com');
  assert.match(team.htmlBody, /not a confirmed booking/);
  assert.match(team.htmlBody, /#\/r\/R-/);
  const client = g.mails.find((m) => m.to === 'jane@example.com');
  assert.match(client.body, /this is a request, not a confirmed appointment/i);
  assert.match(client.body, /Hi Jane,/);
  assert.match(client.htmlBody, /cid:logo|email-logo\.png/);
  const acts = g.sheet('Activity').filter((a) => a.recordId === r.id).map((a) => a.type);
  assert.deepEqual(acts, ['created', 'email', 'email']);
});

test('no email given: no client confirmation; quick and message forms map to their types', () => {
  const g = boot();
  g.mails.length = 0;
  assert.equal(g.submit({ kind: 'quick', name: 'Quick Q', phone: '7325550111', email: '', service: 'Waxing' }).ok, true);
  assert.equal(g.mails.length, 1);
  assert.equal(g.submit({ kind: 'message', name: 'Mel Msg', phone: '7325550112', email: 'mel@example.com', notes: 'Do you do brow tint?' }).ok, true);
  const recs = g.sheet('Records');
  assert.deepEqual(recs.map((r) => r.formType), ['quick', 'message']);
  assert.equal(recs[1].service, 'General message');
  assert.match(g.mails.find((m) => m.to === 'blashbeautyspa@gmail.com' && /message/i.test(m.subject)).subject, /New message: Mel Msg/);
});

test('server-side validation mirrors the website rules', () => {
  const g = boot();
  assert.deepEqual(g.submit(form({ name: '', phone: '123', email: 'bad', service: '', client: 'Maybe', days: 'Sun', time: 'Night' })).fields.sort(), ['client', 'days', 'email', 'name', 'phone', 'service', 'time']);
  assert.deepEqual(g.submit(form({ client: '' })).fields, ['client']);                       // full form needs new/returning
  assert.equal(g.submit({ kind: 'quick', name: 'Q', phone: '7325550100', service: 'Waxing' }).ok, true); // quick form does not
  assert.deepEqual(g.submit({ kind: 'message', name: 'M', phone: '7325550100' }).fields.sort(), ['email', 'notes']);
});

test('honeypot, unknown site and spam are never stored as records', () => {
  const g = boot();
  assert.deepEqual(g.submit(form({ website: 'http://spam' })), { ok: true });
  assert.equal(g.sheet('Quarantine').length, 0);
  assert.equal(g.post({ action: 'submit', secret: g.store.CRM_API_SECRET, origin: 'https://evil.example', data: form() }).ok, true);
  assert.equal(g.submit(form({ notes: 'cheap SEO services for you' })).ok, true);
  assert.equal(g.submit(form({ name: 'www.spam.com' }), {}, { client: 'v2' }).ok, true);
  assert.equal(g.submit(form({ notes: 'see http://a.com and http://b.com' }), {}, { client: 'v3' }).ok, true);
  assert.equal(g.submit(form(), { elapsed: 600 }, { client: 'v4' }).ok, true);
  assert.equal(g.sheet('Records').length, 0);
  const reasons = g.sheet('Quarantine').map((q) => q.reason);
  assert.equal(reasons.length, 5);
  assert.match(reasons.join('|'), /unknown website.*blocked word: seo services.*web address.*Too many links.*2 seconds/);
});

test('duplicates: a repeat within the window is merged into history; a retry with the same submission id is ignored; later visits are flagged', () => {
  const g = boot();
  assert.equal(g.submit(form(), { submissionId: 'abc' }).ok, true);
  const again = g.submit(form(), { submissionId: 'abc' });
  assert.equal(again.repeat, false);                                  // the same answer, replayed from cache
  const rep = g.submit(form({ phone: '+1 732-555-0100', email: '' }), { submissionId: 'def' });
  assert.equal(rep.repeat, true);
  assert.equal(g.sheet('Records').length, 1);
  assert.ok(g.sheet('Activity').some((a) => a.type === 'duplicate'));
  // a different service is a new request, flagged as the same client
  g.submit(form({ service: 'Lash fill' }), { submissionId: 'ghi' });
  const recs = g.sheet('Records');
  assert.equal(recs.length, 2);
  assert.equal(recs[1].duplicateOf, recs[0].id);
});

test('rate limit per anonymous visitor', () => {
  const g = boot();
  g.ctx.saveSetting_('rateLimitPerHour', 2);
  g.ctx.saveSetting_('duplicateMinutes', 0);
  assert.equal(g.submit(form({ service: 'Facial' }), {}, { client: 'same' }).ok, true);
  assert.equal(g.submit(form({ service: 'Waxing' }), {}, { client: 'same' }).ok, true);
  assert.deepEqual(g.submit(form({ service: 'Lash lift' }), {}, { client: 'same' }), { ok: false, error: 'rate_limited' });
  assert.equal(g.submit(form({ service: 'Lash lift' }), {}, { client: 'other' }).ok, true);
});

test('sign-in links: team only, same answer for strangers, one use, 15-minute expiry, hashed storage, hourly limit, origin check', () => {
  const g = boot();
  g.mails.length = 0;
  assert.deepEqual(g.call(null, 'requestLink', { email: 'stranger@example.com' }), { ok: true });
  assert.equal(g.mails.length, 0);
  assert.equal(g.post({ action: 'requestLink', email: 'blashbeautyspa@gmail.com', secret: g.store.CRM_API_SECRET, origin: 'https://evil.example' }).error, 'origin');
  assert.equal(g.call(null, 'requestLink', { email: 'blashbeautyspa@gmail.com' }).ok, true);
  const mail = g.mails.pop();
  assert.match(mail.body, /http:\/\/127\.0\.0\.1:8788\/admin\/#t=[a-f0-9]{64}/);
  const tok = mail.body.match(/#t=([a-f0-9]+)/)[1];
  assert.ok(!Object.keys(g.store).some((k) => k.includes(tok)) && !Object.values(g.store).some((v) => v.includes(tok)), 'raw token never stored');
  const s = g.call(null, 'redeem', { linkToken: tok });
  assert.equal(s.ok, true); assert.equal(s.me.role, 'Owner'); assert.equal(s.remember, false);
  assert.ok(s.exp - Date.now() <= 12 * 3600e3 && s.exp - Date.now() > 11.9 * 3600e3);
  assert.equal(g.call(null, 'redeem', { linkToken: tok }).error, 'expired');   // one use
  // expiry
  g.call(null, 'requestLink', { email: 'blashbeautyspa@gmail.com', remember: true });
  const t2 = g.mails.pop().body.match(/#t=([a-f0-9]+)/)[1];
  const key = 'link_' + g.ctx.hash_(t2); const l = JSON.parse(g.store[key]); l.exp = Date.now() - 1; g.store[key] = JSON.stringify(l);
  assert.equal(g.call(null, 'redeem', { linkToken: t2 }).error, 'expired');
  // remember me = 30 days
  g.call(null, 'requestLink', { email: 'blashbeautyspa@gmail.com', remember: true });
  const s3 = g.call(null, 'redeem', { linkToken: g.mails.pop().body.match(/#t=([a-f0-9]+)/)[1] });
  assert.ok(s3.exp - Date.now() > 29 * 864e5);
  // 5 links an hour per email
  for (let i = 0; i < 2; i++) g.call(null, 'requestLink', { email: 'blashbeautyspa@gmail.com' });
  assert.equal(g.call(null, 'requestLink', { email: 'blashbeautyspa@gmail.com' }).error, 'rate_limited');
  assert.ok(g.sheet('Audit').some((a) => a.action === 'requestLink' && a.result === 'not on the team'));
  assert.equal(g.sheet('Team').find((m) => m.role === 'Owner').lastLoginAt.length > 0, true);
});

test('team emails with stray spaces, capitals or mailto: still sign in; checkTeam explains each row', () => {
  const g = boot();
  g.ctx.append_('Team', { email: ' Web@SmartMarketingg.com\u00A0', name: 'Adnan', role: 'Owner', active: 'TRUE', addedAt: '', lastLoginAt: '' });
  const j = g.signIn('web@smartmarketingg.com');
  assert.equal(j.me.email, 'web@smartmarketingg.com'); assert.equal(j.me.role, 'Owner');
  g.ctx.checkTeam();
  assert.ok(g.logs.some((l) => /can sign in as web@smartmarketingg.com/.test(l)));
});

test('sessions: me, logout, expiry, deactivated users and sign out everyone', () => {
  const g = boot();
  const o = g.signIn('blashbeautyspa@gmail.com'), m = g.signIn('manager@example.com');
  assert.equal(g.call(o.token, 'me').me.role, 'Owner');
  assert.equal(g.call(m.token, 'me').me.role, 'Manager');
  assert.equal(g.call('x'.repeat(64), 'me').error, 'signin');
  assert.equal(g.call(m.token, 'logout').ok, true);
  assert.equal(g.call(m.token, 'me').error, 'signin');
  const m2 = g.signIn('manager@example.com');
  assert.equal(g.call(o.token, 'teamSave', { member: { email: 'manager@example.com', name: 'Mona', role: 'Manager', active: false } }).ok, true);
  assert.equal(g.call(m2.token, 'me').error, 'signin');                    // deactivated: out at once
  const k = Object.keys(g.store).find((x) => x.startsWith('sess_')); const s = JSON.parse(g.store[k]); s.exp = Date.now() - 1; g.store[k] = JSON.stringify(s);
  assert.equal(g.call(o.token, 'me').error, 'signin');
  const o2 = g.signIn('blashbeautyspa@gmail.com');
  assert.equal(g.call(o2.token, 'signOutEveryone').ok, true);
  assert.equal(g.call(o2.token, 'me').error, 'signin');
});

test('permissions are enforced on the server: managers cannot use owner-only actions', () => {
  const g = boot();
  const m = g.signIn('manager@example.com');
  for (const a of ['recordRemove', 'settingsSave', 'teamList', 'teamSave', 'teamRemove', 'quarantineList', 'quarantineApprove', 'privacyExport', 'privacyErase', 'signOutEveryone', 'auditList'])
    assert.equal(g.call(m.token, a, { id: 'x', lookup: 'a@b.co' }).error, 'forbidden', a);
  for (const a of ['recordsList', 'templateList', 'settingsGet', 'analyticsSummary']) assert.equal(g.call(m.token, a).ok, true, a);
  assert.ok(g.sheet('Audit').filter((x) => x.result === 'denied: owners only').length >= 11);
  assert.equal(g.call(m.token, 'nope').error, 'unknown_action');
});

test('records: list, update, stage history, booking, notes, contact log, assign, archive, bulk, delete', () => {
  const g = boot();
  const o = g.signIn('blashbeautyspa@gmail.com');
  g.submit(form()); g.submit(form({ name: 'Second', phone: '7325550200', email: 'two@example.com' }));
  const [a, b] = g.call(o.token, 'recordsList').records;
  let j = g.call(o.token, 'recordUpdate', { id: a.id, patch: { status: 'Contacted', fullName: 'Jane Q Test', assignee: 'manager@example.com', notes: '=HYPERLINK("x")' } });
  assert.equal(j.ok, true);
  assert.equal(j.record.status, 'Contacted'); assert.ok(j.record.lastContactedAt);
  assert.equal(j.record.notes, '=HYPERLINK("x")');                                       // returned as typed
  assert.equal(g.ss.getSheetByName('Records').rows[1][TABS(g).indexOf('notes')], '\'=HYPERLINK("x")');  // stored neutralised
  assert.equal(g.call(o.token, 'recordUpdate', { id: a.id, patch: { assignee: 'stranger@example.com' } }).error, 'Assign to someone on the team.');
  assert.equal(g.call(o.token, 'recordUpdate', { id: a.id, patch: { status: 'Booked!' } }).error, 'Unknown stage');
  assert.equal(g.call(o.token, 'recordUpdate', { id: a.id, patch: { email: 'nope' } }).error, 'Please enter a valid email address.');
  j = g.call(o.token, 'recordUpdate', { id: a.id, patch: { status: 'Appointment Scheduled', appointmentAt: '2026-12-22T15:00:00.000Z' }, note: 'Booked by phone', contacted: 'Phone call' });
  assert.equal(j.record.appointmentAt, '2026-12-22T15:00:00.000Z');
  const got = g.call(o.token, 'recordGet', { id: a.id });
  const types = got.activity.map((x) => x.type);
  for (const t of ['created', 'stage', 'assign', 'edit', 'notes', 'booking', 'note', 'contact']) assert.ok(types.includes(t), t);
  assert.ok(got.activity.some((x) => x.text === 'Contacted → Appointment Scheduled'));
  // bulk + archive
  assert.equal(g.call(o.token, 'recordsBulkUpdate', { ids: [a.id, b.id], patch: { archived: 'true' } }).updated, 2);
  assert.equal(g.call(o.token, 'recordsList').records.length, 0);
  assert.equal(g.call(o.token, 'recordsList', { includeArchived: true }).records.length, 2);
  assert.equal(g.call(o.token, 'recordsBulkUpdate', { ids: [a.id, b.id], patch: { archived: 'false', status: 'Follow-up Required' } }).updated, 2);
  assert.ok(g.call(o.token, 'recordsList').records.every((r) => r.status === 'Follow-up Required'));
  assert.equal(g.call(o.token, 'recordRemove', { id: b.id }).removed, 1);
  assert.equal(g.sheet('Activity').filter((x) => x.recordId === b.id).length, 0);
  assert.equal(g.call(o.token, 'recordGet', { id: b.id }).error, 'not_found');
  assert.ok(g.sheet('Audit').some((x) => x.action === 'recordRemove' && x.target === b.id));
});
function TABS(g) { return g.ctx.TABS.Records; }

test('merge folds duplicates into one record with history and tasks', () => {
  const g = boot();
  const o = g.signIn('blashbeautyspa@gmail.com');
  g.ctx.saveSetting_('duplicateMinutes', 0);
  g.submit(form({ email: '' })); g.submit(form({ service: 'Lash fill', notes: 'second message', phone: '7325550100', email: 'jane@example.com' }));
  const [a, b] = g.call(o.token, 'recordsList').records;
  assert.equal(b.duplicateOf, a.id);
  g.call(o.token, 'taskSave', { task: { title: 'Call back', recordId: b.id } });
  const j = g.call(o.token, 'recordsMerge', { keepId: a.id, mergeIds: [b.id] });
  assert.equal(j.ok, true);
  assert.equal(j.record.email, 'jane@example.com');            // empty field filled from the duplicate
  const list = g.call(o.token, 'recordsList');
  assert.equal(list.records.length, 1);
  assert.equal(list.tasks[0].recordId, a.id);
  assert.ok(g.call(o.token, 'recordGet', { id: a.id }).activity.some((x) => x.type === 'merge' && /second message/.test(x.text)));
});

test('tasks: create, assign, due, priority, complete, reopen, delete, validation', () => {
  const g = boot();
  const o = g.signIn('blashbeautyspa@gmail.com');
  g.submit(form());
  const rid = g.call(o.token, 'recordsList').records[0].id;
  assert.equal(g.call(o.token, 'taskSave', { task: { title: '' } }).error, 'A task needs a title.');
  assert.equal(g.call(o.token, 'taskSave', { task: { title: 'x', due: 'tomorrow' } }).error, 'Use a valid due date.');
  assert.equal(g.call(o.token, 'taskSave', { task: { title: 'x', recordId: 'R-nope' } }).error, 'Linked record not found');
  let t = g.call(o.token, 'taskSave', { task: { title: 'Call new inquiry', description: 'Ask about patch test', due: '2026-12-20', priority: 'High', assignee: 'manager@example.com', recordId: rid } }).task;
  assert.equal(t.status, 'Open'); assert.equal(t.priority, 'High');
  t = g.call(o.token, 'taskSave', { task: { id: t.id, status: 'Done' } }).task;
  assert.equal(t.status, 'Done'); assert.ok(t.completedAt); assert.equal(t.title, 'Call new inquiry');
  t = g.call(o.token, 'taskSave', { task: { id: t.id, status: 'Open' } }).task;
  assert.equal(t.completedAt, '');
  const hist = g.call(o.token, 'recordGet', { id: rid }).activity.map((a) => a.text);
  assert.ok(hist.includes('Task added: Call new inquiry') && hist.includes('Task completed: Call new inquiry'));
  assert.equal(g.call(o.token, 'taskRemove', { id: t.id }).ok, true);
  assert.equal(g.sheet('Tasks').length, 0);
});

test('templates: defaults, variables, save, delete; the automatic confirmation cannot be deleted; email from a template', () => {
  const g = boot();
  const o = g.signIn('blashbeautyspa@gmail.com');
  const list = g.call(o.token, 'templateList');
  assert.deepEqual(list.templates.map((t) => t.name), ['New appointment request confirmation', 'Appointment inquiry follow-up', 'Appointment confirmation', 'General client message']);
  assert.ok(list.variables.includes('client_name') && list.variables.includes('business_phone'));
  assert.match(g.call(o.token, 'templateRemove', { id: 'tpl-request-confirmation' }).error, /automatic request confirmation/);
  const t = g.call(o.token, 'templateSave', { template: { name: 'Patch test', subject: 'Patch test for {{requested_service}}', body: 'Hi {{client_first_name}}, call {{business_phone}}. {{unknown}}' } }).template;
  g.submit(form({ service: 'Volume set' }));
  const rid = g.call(o.token, 'recordsList').records[0].id;
  g.mails.length = 0;
  const j = g.call(o.token, 'emailSend', { id: rid, subject: t.subject, body: t.body });
  assert.equal(j.ok, true); assert.ok(j.record.lastContactedAt);
  assert.equal(g.mails[0].subject, 'Patch test for Volume set');
  assert.equal(g.mails[0].body, 'Hi Jane, call (732) 508-6375. {{unknown}}');
  assert.equal(g.call(o.token, 'templateRemove', { id: t.id }).ok, true);
  g.call(o.token, 'recordUpdate', { id: rid, patch: { email: '' } });
  assert.equal(g.call(o.token, 'emailSend', { id: rid, subject: 's', body: 'b' }).error, 'This client has no email address.');
});

test('settings: save and validate; confirmation toggle; team rules', () => {
  const g = boot();
  const o = g.signIn('blashbeautyspa@gmail.com');
  assert.match(g.call(o.token, 'settingsSave', { settings: { notifyEmails: ['ok@example.com', 'bad'] } }).error, /bad/);
  const s = g.call(o.token, 'settingsSave', { settings: { notifyEmails: 'a@example.com, b@example.com', clientConfirmation: false, summaryHour: 30, spamWords: 'foo, Bar\nbaz' } }).settings;
  assert.deepEqual(s.notifyEmails, ['a@example.com', 'b@example.com']);
  assert.equal(s.summaryHour, 23); assert.deepEqual(s.spamWords, ['foo', 'bar', 'baz']); assert.equal(s.clientConfirmation, false);
  g.mails.length = 0; g.submit(form());
  assert.deepEqual(g.mails.map((m) => m.to), ['a@example.com,b@example.com']);
  assert.equal(g.call(o.token, 'teamSave', { member: { email: 'blashbeautyspa@gmail.com', role: 'Manager' } }).error, 'Keep at least one active Owner.');
  assert.equal(g.call(o.token, 'teamSave', { member: { email: 'new@example.com', name: 'New', role: 'Owner' } }).ok, true);
  assert.equal(g.call(o.token, 'teamSave', { member: { email: 'blashbeautyspa@gmail.com', role: 'Manager' } }).error, 'You cannot remove your own Owner access.');
  assert.equal(g.call(o.token, 'teamRemove', { email: 'blashbeautyspa@gmail.com' }).error, 'You cannot remove yourself.');
  assert.equal(g.call(o.token, 'teamRemove', { email: 'new@example.com' }).ok, true);
  assert.equal(g.call(o.token, 'teamList').team.length, 2);
});

test('quarantine approve turns a held submission into a record; privacy export and erase', () => {
  const g = boot();
  const o = g.signIn('blashbeautyspa@gmail.com');
  g.submit(form({ notes: 'I trade crypto, also want lashes' }));
  const q = g.call(o.token, 'quarantineList').items;
  assert.equal(q.length, 1);
  const rec = g.call(o.token, 'quarantineApprove', { id: q[0].id }).record;
  assert.equal(rec.fullName, 'Jane Test');
  assert.equal(g.call(o.token, 'quarantineList').items.length, 0);
  g.submit(form({ notes: 'casino' }));
  g.call(o.token, 'taskSave', { task: { title: 'Call', recordId: rec.id } });
  const ex = g.call(o.token, 'privacyExport', { lookup: 'JANE@example.com' }).data;
  assert.equal(ex.records.length, 1); assert.equal(ex.tasks.length, 1); assert.equal(ex.quarantine.length, 1); assert.ok(ex.activity.length >= 2);
  assert.equal(g.call(o.token, 'privacyExport', { lookup: '732-555-0100' }).data.records.length, 1);
  assert.equal(g.call(o.token, 'privacyErase', { lookup: 'jane@example.com' }).error, 'Type ERASE to confirm.');
  const er = g.call(o.token, 'privacyErase', { lookup: 'jane@example.com', confirm: 'ERASE' });
  assert.deepEqual([er.erased, er.quarantine], [1, 1]);
  assert.equal(g.sheet('Records').length + g.sheet('Tasks').length + g.sheet('Quarantine').length, 0);
  assert.ok(!JSON.stringify(g.sheet('Activity')).includes(rec.id));
  assert.equal(g.call(o.token, 'privacyExport', { lookup: 'x' }).error.startsWith('Enter an email'), true);
});

test('analytics: collect needs its own secret, stores no IP, aggregates idempotently, summary joins CRM requests', () => {
  const g = boot();
  const C = g.store.COLLECT_SECRET;
  const ev = (t, p, s, extra = {}) => ({ t, p, s, d: 'mobile', ...extra });
  assert.equal(g.post({ action: 'collect', secret: C, visitor: 'v1', events: [ev('pv', '/', 'google.com', { l: 1 }), ev('pv', '/contact?x=1', 'google.com'), ev('bogus', '/')] }).stored, 2);
  g.post({ action: 'collect', secret: C, visitor: 'v2', events: [ev('pv', '/', 'instagram', { l: 1, c: 'holiday-lashes' }), ev('call', '/', 'instagram'), ev('submit', '/', 'instagram', { f: 'quick' })] });
  g.post({ action: 'collect', secret: C, visitor: 'v1', events: [ev('pv', '/specials', 'google.com')] });
  assert.ok(!JSON.stringify(g.sheet('_Events')).match(/\d+\.\d+\.\d+\.\d+/));
  g.submit(form());
  g.ctx.aggregateAnalytics(); g.ctx.aggregateAnalytics();                 // twice: same result
  const all = g.sheet('AnalyticsDaily').filter((r) => r.path === '(all)');
  assert.equal(all.length, 1);
  assert.deepEqual([all[0].views, all[0].visitors, all[0].landings, all[0].submits, all[0].calls].map(Number), [4, 2, 2, 1, 1]);
  assert.equal(g.sheet('_Events').length, 6);                               // today's events stay until the day is over
  const o = g.signIn('blashbeautyspa@gmail.com');
  const s = g.call(o.token, 'analyticsSummary', { days: 7 }).summary;
  assert.equal(s.totals.views, 4); assert.equal(s.leads, 1); assert.equal(s.conversionRate, 50);
  assert.deepEqual(s.landingPages[0], ['/', 2]);
  assert.ok(s.topPages.some(([p]) => p === '/contact'));
  assert.deepEqual(s.campaigns[0][0], 'holiday-lashes');
  // a finished day is moved out of _Events
  g.ss.getSheetByName('_Events').rows.slice(1).forEach((r) => { r[1] = '2020-01-01'; });
  g.ctx.aggregateAnalytics();
  assert.equal(g.sheet('_Events').length, 0);
  assert.ok(g.sheet('AnalyticsDaily').some((r) => r.date === '2020-01-01' && r.path === '(all)' && r.views === '4'));
});

test('scheduled jobs: daily summary once a day, cleanup of expired sign-ins, weekly backup keeps 8', () => {
  const g = boot();
  g.submit(form());
  const o = g.signIn('blashbeautyspa@gmail.com');
  g.call(o.token, 'taskSave', { task: { title: 'Overdue call', due: '2020-01-01' } });
  g.mails.length = 0;
  g.ctx.dailySummary(); g.ctx.dailySummary();
  assert.equal(g.mails.length, 1);
  assert.match(g.mails[0].body, /1 new, 1 waiting, 1 overdue tasks/);
  g.store.sess_old = JSON.stringify({ email: 'x', exp: Date.now() - 1 }); g.store.link_old = JSON.stringify({ email: 'x', exp: Date.now() - 1 }); g.store.rl_old = JSON.stringify({ n: 5, t: Date.now() - 7200e3 });
  g.ctx.nightlyCleanup();
  assert.ok(!('sess_old' in g.store) && !('link_old' in g.store) && !('rl_old' in g.store));
  assert.equal(g.call(o.token, 'me').ok, true);                            // live sessions kept
  g.ctx.weeklyBackup(); g.ctx.weeklyBackup();
  assert.equal(g.folders[0].files.length, 1);                              // never twice on the same day
  for (let i = 0; i < 10; i++) g.folders[0].files.push({ name: 'old ' + i, created: new Date(2020, 0, i + 1), getDateCreated() { return this.created; }, setTrashed() { g.folders[0].files.splice(g.folders[0].files.indexOf(this), 1); } });
  g.folders[0].files.find((f) => !f.name.startsWith('old')).name = 'x';
  g.ctx.weeklyBackup();
  assert.equal(g.folders[0].files.length, 8);
});
