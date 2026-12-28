/**
 * Bellezza Lash & Beauty Spa — Client Manager (CRM) back end.
 * Google Sheets is the database; this Apps Script is the API, the mailer and the scheduler.
 *
 * Nothing here is public on its own: the website's Cloudflare functions call it with a shared secret
 * (CRM_API_SECRET for forms and /admin, COLLECT_SECRET for analytics), kept in Script Properties.
 *
 * Setup: paste this file and appsscript.json, edit CONFIG, run setup(), deploy as a web app
 * (Execute as: Me, Who has access: Anyone). Full steps: crm/SETUP-GUIDE.md in the website repository.
 *
 * Privacy: this CRM holds appointment requests, messages and signed consent forms (see consent_).
 * No payment details, no medical information.
 */

/* =====================================================================================
 * CONFIG — business details and defaults. Change here, then run setup() and deploy a new version.
 * ===================================================================================== */
var CONFIG = {
  VERSION: '1.3.0',
  BUSINESS_NAME: 'Bellezza Lash & Beauty Spa',
  BUSINESS_EMAIL: 'blashbeautyspa@gmail.com',
  BUSINESS_PHONE: '(732) 508-6375',
  BUSINESS_PHONE_LINK: '+17325086375',
  BUSINESS_ADDRESS: '883 West Park Ave., CobbleStone Village, Ocean Township, NJ 07712',
  // Links in emails point here.
  WEBSITE_URL: 'https://www.blashbeautyspa.com',
  ADMIN_PATH: '/admin/',
  // Sites allowed to send forms and sign-in requests. More can be added in the EXTRA_ORIGINS Script Property.
  ALLOWED_ORIGINS: [
    'https://www.blashbeautyspa.com',
    'https://blashbeautyspa.com',
    'https://bellezza-live.pages.dev',
    'https://crm.bellezza-live.pages.dev'   // test copy: ./deploy.sh crm
  ],
  LOGO_URL: 'https://www.blashbeautyspa.com/assets/img/email-logo.png',
  TIME_ZONE: 'America/New_York',
  // Who gets new-request emails and the daily summary on first run (editable later in Settings).
  NOTIFY_EMAILS: ['blashbeautyspa@gmail.com', 'info@smartmarketingg.com'],
  // Who can sign in on first run (editable later in Team). Keep at least one Owner.
  ADMINS: [
    { email: 'blashbeautyspa@gmail.com', name: 'Bellezza Owner', role: 'Owner' },
    { email: 'info@smartmarketingg.com', name: 'Smart Marketing', role: 'Owner' },
    { email: 'web@smartmarketingg.com', name: 'Smart Marketing Web Team', role: 'Owner' }
  ],
  AUTH: { LINK_MINUTES: 15, SESSION_HOURS: 12, REMEMBER_DAYS: 30, LINKS_PER_HOUR: 5 },
  COLORS: { ink: '#151113', pink: '#ef3e93', pinkDark: '#c2186b', gold: '#c9a24e', blush: '#fbeff1', text: '#151113', muted: '#5e5157' },
  // Pipeline. A request is never a booking: only these two stages mean a confirmed appointment.
  STAGES: ['New Request', 'Contacted', 'Awaiting Client Response', 'Appointment Scheduled', 'Completed', 'Follow-up Required', 'Cancelled', 'Not Converted'],
  CONFIRMED_STAGES: ['Appointment Scheduled', 'Completed'],
  // Options exactly as the website forms offer them (site/*.html)
  SERVICES: ['Classic set', 'Hybrid set', 'Volume set', 'Lash fill', 'First fill (from another salon)', 'Lash lift & tint', 'Lash lift', 'Lash tint',
    'Brow lamination', 'Eyebrow shaping & tinting', 'Threading or waxing', 'Facial', 'Microdermabrasion facial', 'Hydra Lips', 'Makeup application',
    'Eyelash extensions', 'Threading & tinting', 'Facials', 'Waxing', 'November special', 'A current special', 'Something else / not sure', 'General message'],
  CLIENT_STATUS: ['New client', 'Returning client'],
  DAYS: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  TIMES: ['Morning', 'Afternoon', 'Evening'],
  PRIORITIES: ['Low', 'Medium', 'High'],
  FORM_TYPES: { full: 'Appointment request', quick: 'Quick request', message: 'Message', manual: 'Added by staff', consent: 'Signed consent form' },
  LIMITS: { fullName: 80, phone: 30, email: 120, service: 80, clientStatus: 20, preferredDays: 40, preferredTime: 12, message: 1000,
            page: 300, landing: 300, referrer: 300, utm: 120, notes: 4000, note: 2000, title: 200, description: 2000, default: 500 },
  DEFAULT_SETTINGS: {
    notifyEmails: null,               // filled from NOTIFY_EMAILS
    clientConfirmation: true,         // email clients who left an email address
    dailySummary: true,
    summaryHour: 8,                   // Eastern Time
    duplicateMinutes: 15,             // the same person sending the same request again within this window is ignored
    rateLimitPerHour: 6,              // submissions per visitor per hour
    spamWords: ['viagra', 'casino', 'crypto', 'bitcoin', 'loan offer', 'seo services', 'backlinks', 'porn', 'escort', 'forex'],
    maxLinks: 1
  },
  BACKUP_FOLDER: 'Bellezza CRM Backups',
  CONSENT_FOLDER: 'Bellezza Signed Consent Forms',   // signature pictures, private to the account that runs this script
  CONSENT_SERVICES: { eyelash: 'Eyelash extensions', lashlift: 'Lash lift & tint', covid: 'Something else / not sure' },
  BACKUPS_KEPT: 8,
  ANALYTICS_KEEP_DAYS: 400,
  AUDIT_KEEP_DAYS: 730
};

/* =====================================================================================
 * Sheets
 * ===================================================================================== */
var TABS = {
  Records: ['id', 'submittedAt', 'formType', 'status', 'fullName', 'phone', 'email', 'service', 'clientStatus', 'preferredDays', 'preferredTime', 'message',
    'source', 'referrer', 'page', 'landing', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
    'assignee', 'notes', 'lastContactedAt', 'appointmentAt', 'duplicateOf', 'archived', 'createdAt', 'updatedAt'],
  Activity: ['id', 'recordId', 'at', 'by', 'type', 'text'],
  Consents: ['id', 'recordId', 'signedAt', 'form', 'title', 'fullName', 'email', 'phone', 'formDate', 'agreed', 'signatureFile'],
  Tasks: ['id', 'recordId', 'title', 'description', 'assignee', 'due', 'priority', 'status', 'createdBy', 'createdAt', 'updatedAt', 'completedAt'],
  Templates: ['id', 'name', 'subject', 'body', 'purpose', 'updatedAt', 'updatedBy'],
  Settings: ['key', 'value', 'updatedAt'],
  Team: ['email', 'name', 'role', 'active', 'addedAt', 'lastLoginAt'],
  Quarantine: ['id', 'createdAt', 'reason', 'payload'],
  Audit: ['id', 'at', 'email', 'action', 'target', 'result'],
  AnalyticsDaily: ['date', 'path', 'source', 'campaign', 'device', 'views', 'visitors', 'landings', 'submits', 'calls', 'emails'],
  _Events: ['at', 'date', 'type', 'path', 'source', 'campaign', 'device', 'visitor', 'landing', 'form']   // temporary, emptied by aggregation
};
var VALIDATION = {
  Records: { status: CONFIG.STAGES, clientStatus: [''].concat(CONFIG.CLIENT_STATUS), preferredTime: [''].concat(CONFIG.TIMES), archived: ['true', 'false'] },
  Tasks: { priority: CONFIG.PRIORITIES, status: ['Open', 'Done'] },
  Team: { role: ['Owner', 'Manager'], active: ['true', 'false'] }
};

/* =====================================================================================
 * Setup and health (run from the editor)
 * ===================================================================================== */
function setup() {
  if (!CONFIG.ADMINS.some(function (m) { return m.role === 'Owner' && validEmail_(m.email); }))
    throw new Error('Add at least one Owner email to CONFIG.ADMINS, then run setup() again.');
  ensureSheets_();
  seed_();
  var p = props_(), made = [];
  ['CRM_API_SECRET', 'COLLECT_SECRET'].forEach(function (k) { if (!p.getProperty(k)) { p.setProperty(k, token_()); made.push(k); } });
  setupTriggers();
  Logger.log('Setup complete: sheets, defaults and triggers are ready.' + (made.length ? ' New secrets created: ' + made.join(', ') + '. Copy them from Project Settings > Script Properties into Cloudflare.' : ''));
  healthCheck();
}

function healthCheck() {
  var p = props_(), out = [];
  var s = ss_();
  Object.keys(TABS).forEach(function (n) { out.push((s.getSheetByName(n) ? 'OK   ' : 'MISSING ') + 'sheet ' + n); });
  ['CRM_API_SECRET', 'COLLECT_SECRET'].forEach(function (k) { out.push((p.getProperty(k) ? 'OK   ' : 'MISSING ') + 'Script Property ' + k); });
  var trig = ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); });
  ['hourlyJobs', 'weeklyBackup', 'nightlyCleanup', 'aggregateAnalytics'].forEach(function (f) { out.push((trig.indexOf(f) > -1 ? 'OK   ' : 'MISSING ') + 'trigger ' + f); });
  var team = readAll_('Team').filter(function (m) { return isActive_(m.active); });
  out.push((team.some(function (m) { return m.role === 'Owner'; }) ? 'OK   ' : 'MISSING ') + 'active Owner (' + team.length + ' active team member(s))');
  var notify = (settings_().notifyEmails || []).filter(validEmail_);
  out.push((notify.length ? 'OK   ' : 'MISSING ') + 'notification email(s): ' + notify.join(', '));
  try { out.push('INFO email quota left today: ' + MailApp.getRemainingDailyQuota()); } catch (e) {}
  out.push('INFO records: ' + readAll_('Records').length + ', version ' + CONFIG.VERSION);
  Logger.log(out.join('\n'));
  return out;
}

function ss_() {
  var id = props_().getProperty('SHEET_ID');
  if (id) return SpreadsheetApp.openById(id);
  var s = SpreadsheetApp.getActiveSpreadsheet();
  if (s) { props_().setProperty('SHEET_ID', s.getId()); return s; }
  throw new Error('Open this script from the Google Sheet (Extensions > Apps Script) and run setup().');
}

function ensureSheets_() {
  var s = ss_();
  Object.keys(TABS).forEach(function (name) {
    var sh = s.getSheetByName(name), cols = TABS[name];
    if (!sh) sh = s.insertSheet(name);
    sh.getRange(1, 1, sh.getMaxRows(), Math.max(cols.length, sh.getMaxColumns())).setNumberFormat('@');
    var have = sh.getLastColumn() ? sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String) : [];
    if (!have.length || !have[0]) sh.getRange(1, 1, 1, cols.length).setValues([cols]);
    else cols.forEach(function (c) { if (have.indexOf(c) < 0) { have.push(c); sh.getRange(1, have.length).setValue(c); } });
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, sh.getLastColumn()).setFontWeight('bold');
    var rules = VALIDATION[name];
    if (rules) {
      var h = headers_(sh);
      Object.keys(rules).forEach(function (col) {
        var c = h.indexOf(col) + 1; if (!c) return;
        var rule = SpreadsheetApp.newDataValidation().requireValueInList(rules[col], true).setAllowInvalid(false).build();
        sh.getRange(2, c, Math.max(1, sh.getMaxRows() - 1), 1).setDataValidation(rule);
      });
    }
    if (name === '_Events') sh.hideSheet();
  });
  var def = s.getSheetByName('Sheet1');
  if (def && s.getSheets().length > 1 && def.getLastRow() === 0) s.deleteSheet(def);
}

function seed_() {
  var have = {};
  readAll_('Settings').forEach(function (r) { have[r.key] = 1; });
  var d = defaultSettings_();
  Object.keys(d).forEach(function (k) { if (!have[k]) append_('Settings', { key: k, value: JSON.stringify(d[k]), updatedAt: now_() }); });
  // add anyone in CONFIG.ADMINS who is not on the Team sheet yet (never removes or changes existing people)
  var onTeam = readAll_('Team').map(function (m) { return String(m.email).toLowerCase().trim(); });
  CONFIG.ADMINS.forEach(function (m) {
    var email = String(m.email || '').toLowerCase().trim();
    if (!validEmail_(email) || onTeam.indexOf(email) > -1) return;
    append_('Team', { email: email, name: m.name || '', role: m.role === 'Owner' ? 'Owner' : 'Manager', active: 'true', addedAt: now_(), lastLoginAt: '' });
    onTeam.push(email);
    Logger.log('Added to Team: ' + email + ' (' + (m.role === 'Owner' ? 'Owner' : 'Manager') + ')');
  });
  var tpl = readAll_('Templates'), ids = tpl.map(function (t) { return t.id; });
  defaultTemplates_().forEach(function (t) { if (ids.indexOf(t.id) < 0) append_('Templates', t); });
}

function defaultSettings_() {
  var d = JSON.parse(JSON.stringify(CONFIG.DEFAULT_SETTINGS));
  d.notifyEmails = CONFIG.NOTIFY_EMAILS.slice();
  return d;
}

function defaultTemplates_() {
  var t = now_();
  return [
    { id: 'tpl-request-confirmation', purpose: 'confirmation', name: 'New appointment request confirmation', updatedAt: t, updatedBy: 'setup',
      subject: 'We received your request – {{business_name}}',
      body: 'Hi {{client_first_name}},\n\nThank you for your request for {{requested_service}}. We received it and will text or call you at {{client_phone}} to find a time that works.\n\nPlease note: this is a request, not a confirmed appointment yet. Your appointment is booked once we confirm it with you.\n\nPreferred days: {{preferred_days}}\nPreferred time: {{preferred_time}}\n\nIf you need us sooner, call {{business_phone}}.\n\nSee you soon,\n{{business_name}}\n{{business_address}}' },
    { id: 'tpl-follow-up', purpose: '', name: 'Appointment inquiry follow-up', updatedAt: t, updatedBy: 'setup',
      subject: 'Following up on your {{requested_service}} request',
      body: 'Hi {{client_first_name}},\n\nWe tried to reach you about your {{requested_service}} request at {{business_name}}. We would love to get you booked.\n\nReply to this email with a few days and times that suit you, or call us at {{business_phone}}.\n\nWarm regards,\n{{business_name}}' },
    { id: 'tpl-appointment-confirmed', purpose: '', name: 'Appointment confirmation', updatedAt: t, updatedBy: 'setup',
      subject: 'Your appointment is confirmed – {{business_name}}',
      body: 'Hi {{client_first_name}},\n\nYour {{requested_service}} appointment is confirmed for {{appointment_date}}.\n\nWe are at {{business_address}}. If you need to change your time, please call {{business_phone}} as early as you can.\n\nSee you soon,\n{{business_name}}' },
    { id: 'tpl-general', purpose: '', name: 'General client message', updatedAt: t, updatedBy: 'setup',
      subject: 'A message from {{business_name}}',
      body: 'Hi {{client_first_name}},\n\n\n\nIf you have any questions, call us at {{business_phone}} or reply to this email.\n\nWarm regards,\n{{business_name}}' }
  ];
}

/* =====================================================================================
 * Sheet helpers. Every value is stored as plain text; formulas are neutralised.
 * ===================================================================================== */
function sheet_(name) { var sh = ss_().getSheetByName(name); if (!sh) { ensureSheets_(); sh = ss_().getSheetByName(name); } return sh; }
function headers_(sh) { return sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String); }
function readAll_(name) {
  var sh = sheet_(name), last = sh.getLastRow();
  if (last < 2) return [];
  var h = headers_(sh), vals = sh.getRange(2, 1, last - 1, h.length).getDisplayValues();
  return vals.map(function (row, i) { var o = { _row: i + 2 }; h.forEach(function (k, j) { o[k] = row[j]; }); return o; });
}
function safe_(v) { v = v === null || v === undefined ? '' : String(v); return /^[=+\-@\t\r]/.test(v) ? "'" + v : v; }
function unsafe_(v) { return String(v || '').replace(/^'(?=[=+\-@\t\r])/, ''); }
function rowFor_(sh, obj) { return headers_(sh).map(function (k) { return safe_(obj[k]); }); }
function append_(name, obj) {
  var sh = sheet_(name), r = rowFor_(sh, obj), n = sh.getLastRow() + 1;
  if (n > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 200);
  sh.getRange(n, 1, 1, r.length).setNumberFormat('@').setValues([r]);
}
function appendMany_(name, objs) {
  if (!objs.length) return;
  var sh = sheet_(name), rows = objs.map(function (o) { return rowFor_(sh, o); }), n = sh.getLastRow() + 1;
  if (n + rows.length > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), rows.length + 200);
  sh.getRange(n, 1, rows.length, rows[0].length).setNumberFormat('@').setValues(rows);
}
function writeRow_(name, rowNum, obj) { var sh = sheet_(name), r = rowFor_(sh, obj); sh.getRange(rowNum, 1, 1, r.length).setNumberFormat('@').setValues([r]); }
function deleteRows_(name, rows) { var sh = sheet_(name); rows.slice().sort(function (a, b) { return b - a; }).forEach(function (r) { sh.deleteRow(r); }); }
function clean_(o) { var c = {}; Object.keys(o).forEach(function (k) { if (k !== '_row') c[k] = unsafe_(o[k]); }); return c; }
function replaceAll_(name, objs) {
  var sh = sheet_(name), last = sh.getLastRow(), w = headers_(sh).length;
  if (last > 1) sh.getRange(2, 1, last - 1, w).clearContent();
  if (objs.length) { var rows = objs.map(function (o) { return rowFor_(sh, o); }); if (rows.length + 1 > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), rows.length); sh.getRange(2, 1, rows.length, w).setNumberFormat('@').setValues(rows); }
  if (last > objs.length + 1) sh.deleteRows(objs.length + 2, last - objs.length - 1);
}

function settings_() {
  var out = defaultSettings_();
  readAll_('Settings').forEach(function (r) { try { out[r.key] = JSON.parse(unsafe_(r.value)); } catch (e) {} });
  return out;
}
function saveSetting_(key, value) {
  var hit = readAll_('Settings').filter(function (r) { return r.key === key; })[0];
  var o = { key: key, value: JSON.stringify(value), updatedAt: now_() };
  if (hit) writeRow_('Settings', hit._row, o); else append_('Settings', o);
}

/* =====================================================================================
 * Small utilities
 * ===================================================================================== */
function props_() { return PropertiesService.getScriptProperties(); }
function now_() { return new Date().toISOString(); }
function today_() { return Utilities.formatDate(new Date(), CONFIG.TIME_ZONE, 'yyyy-MM-dd'); }
function dayOf_(iso) { try { return Utilities.formatDate(new Date(iso), CONFIG.TIME_ZONE, 'yyyy-MM-dd'); } catch (e) { return ''; } }
function id_(p) { return p + '-' + Utilities.formatDate(new Date(), CONFIG.TIME_ZONE, 'yyMMdd') + '-' + Utilities.getUuid().replace(/-/g, '').slice(0, 6).toUpperCase(); }
function token_() { return Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, ''); }
function hash_(s) { return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s))); }
function str_(v, max, keepNewlines) {
  var s = typeof v === 'string' ? v : (v == null ? '' : String(v));
  s = s.replace(keepNewlines ? /[\u0000-\u0009\u000B-\u001F\u007F-\u009F\u2028\u2029]/g : /[\u0000-\u001F\u007F-\u009F\u2028\u2029]/g, ' ').trim();
  return s.slice(0, max || CONFIG.LIMITS.default);
}
function validEmail_(e) { return /^[^\s@<>()]{1,64}@[^\s@<>()]{1,190}\.[A-Za-z]{2,24}$/.test(String(e || '')); }
function digits_(p) { return String(p || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''); }
function esc_(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function withLock_(fn) {
  var l = LockService.getScriptLock();
  if (!l.tryLock(25000)) throw new Error('busy');
  try { return fn(); } finally { l.releaseLock(); }
}
function origins_() {
  var extra = String(props_().getProperty('EXTRA_ORIGINS') || '').split(',').map(function (s) { return s.trim().replace(/\/$/, ''); }).filter(String);
  return CONFIG.ALLOWED_ORIGINS.concat(extra);
}
function originOk_(o) { return origins_().indexOf(String(o || '').replace(/\/$/, '')) > -1; }
function fmt_(iso, withTime) {
  if (!iso) return '';
  try { return Utilities.formatDate(new Date(iso), CONFIG.TIME_ZONE, withTime === false ? 'EEE, MMM d, yyyy' : 'EEE, MMM d, yyyy h:mm a'); } catch (e) { return iso; }
}
function firstName_(n) { return String(n || '').trim().split(/\s+/)[0] || 'there'; }
function secretOk_(given, name) {
  var want = props_().getProperty(name);
  if (!want || !given || given.length !== want.length) return false;
  var diff = 0; for (var i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}

/* =====================================================================================
 * HTTP entry points. Every POST must carry a secret only the website's server functions know.
 * ===================================================================================== */
function doGet(e) {
  if (e && e.parameter && e.parameter.action === 'health') return json_({ ok: true, version: CONFIG.VERSION });
  return ContentService.createTextOutput(CONFIG.BUSINESS_NAME + ' CRM is running.');
}

function doPost(e) {
  var b;
  try { b = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { return json_({ ok: false, error: 'bad_json' }); }
  try {
    if (b.action === 'collect') return json_(secretOk_(b.secret, 'COLLECT_SECRET') ? collect_(b) : { ok: false, error: 'unauthorised' });
    if (!secretOk_(b.secret, 'CRM_API_SECRET')) return json_({ ok: false, error: 'unauthorised' });
    if (b.action === 'submit') return json_(submit_(b));
    if (b.action === 'consent') return json_(consent_(b));
    return json_(admin_(b));
  } catch (err) {
    var m = String(err && err.message || err);
    if (m !== 'busy') Logger.log('doPost error: ' + m);
    return json_({ ok: false, error: m === 'busy' ? 'busy' : 'server_error' });
  }
}

/* =====================================================================================
 * Website submissions
 * ===================================================================================== */
function webKind_(k) { return CONFIG.FORM_TYPES[k] && k !== 'manual' && k !== 'consent' ? k : 'full'; }
function sourceOf_(r) {
  if (r.utm_source) return r.utm_source.toLowerCase();
  var ref = String(r.referrer || '').toLowerCase(), host = (ref.match(/^https?:\/\/([^\/?#]+)/) || [])[1] || '';
  host = host.replace(/^www\./, '');
  if (!host) return 'direct';
  if (/google\.|bing\.|yahoo\.|duckduckgo\.|ecosia\.|search\./.test(host)) return 'search';
  if (/facebook\.|fb\.|instagram\.|tiktok\.|pinterest\.|twitter\.|x\.com|t\.co|threads\.|linkedin\./.test(host)) return 'social';
  if (/yelp\.|maps\.|g\.page|goo\.gl/.test(host)) return 'maps/reviews';
  if (/wix|blashbeautyspa\.com/.test(host)) return 'old website';
  return 'referral: ' + host.slice(0, 60);
}

function submit_(b) {
  var d = b.data || {}, m = b.meta || {};
  if (str_(d.website)) return { ok: true };                       // honeypot (the website also checks it)
  if (!originOk_(b.origin)) { quarantine_('Sent from an unknown website: ' + str_(b.origin, 80), d, m); return { ok: true }; }
  var type = webKind_(d.kind);
  var r = {
    formType: type,
    fullName: str_(d.name, CONFIG.LIMITS.fullName), phone: str_(d.phone, CONFIG.LIMITS.phone), email: str_(d.email, CONFIG.LIMITS.email).toLowerCase(),
    service: str_(d.service, CONFIG.LIMITS.service), clientStatus: str_(d.client, 20), preferredDays: str_(d.days, 40), preferredTime: str_(d.time, 12),
    message: str_(d.notes, CONFIG.LIMITS.message, true),
    page: str_(m.page, CONFIG.LIMITS.page), landing: str_(m.landing, CONFIG.LIMITS.landing), referrer: str_(m.referrer, CONFIG.LIMITS.referrer)
  };
  ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'].forEach(function (k) { r[k] = str_(m[k], CONFIG.LIMITS.utm); });
  // the same rules as the website (src/request.js): re-checked here because the sheet is the source of truth
  var errors = [];
  if (!r.fullName) errors.push('name');
  var dg = digits_(r.phone);
  if (dg.length < 10 || dg.length > 15) errors.push('phone');
  if (r.email && !validEmail_(r.email)) errors.push('email');
  if (type === 'message') { r.service = 'General message'; if (!r.email) errors.push('email'); if (!r.message) errors.push('notes'); }
  if (!r.service) errors.push('service');
  if (r.clientStatus && CONFIG.CLIENT_STATUS.indexOf(r.clientStatus) < 0) errors.push('client');
  if (type === 'full' && !r.clientStatus) errors.push('client');
  if (r.preferredDays && !r.preferredDays.split(',').every(function (x) { return CONFIG.DAYS.indexOf(x.trim()) > -1; })) errors.push('days');
  if (r.preferredTime && CONFIG.TIMES.indexOf(r.preferredTime) < 0) errors.push('time');
  if (errors.length) return { ok: false, error: 'invalid', fields: errors };

  // the same submission retried (double click, network retry): answer as before, store nothing new
  var cache = CacheService.getScriptCache(), sid = str_(m.submissionId, 64);
  if (sid) { var seen = cache.get('sub_' + sid); if (seen) return JSON.parse(seen); }

  // rate limit per anonymous visitor (the website sends a salted hash, never an IP address)
  var st = settings_(), who = str_(b.client, 64);
  if (who) {
    var rk = 'rl_sub_' + who, n = Number(cache.get(rk) || 0);
    if (n >= Number(st.rateLimitPerHour || 6)) { quarantine_('Too many submissions from one visitor in an hour', d, m); return { ok: false, error: 'rate_limited' }; }
    cache.put(rk, String(n + 1), 3600);
  }

  var reason = spamReason_(r, m, st);
  if (reason) { quarantine_(reason, d, m); return { ok: true }; }

  var res = withLock_(function () { return createRecord_(r, 'website', st); });
  if (!res.repeat) {
    try { notifyTeam_(res.record, st); } catch (err) { Logger.log('notify failed: ' + err); logAct_(res.record.id, 'system', 'email', 'Team notification failed: ' + String(err).slice(0, 200)); }
    try { confirmClient_(res.record, st); } catch (err) { Logger.log('confirmation failed: ' + err); logAct_(res.record.id, 'system', 'email', 'Client confirmation failed: ' + String(err).slice(0, 200)); }
  }
  var out = { ok: true, id: res.record.id, repeat: !!res.repeat };
  if (sid) cache.put('sub_' + sid, JSON.stringify(out), 21600);
  return out;
}

function spamReason_(r, m, st) {
  var text = [r.fullName, r.email, r.message].join(' ').toLowerCase();
  var word = (st.spamWords || []).filter(function (w) { return w && text.indexOf(String(w).toLowerCase()) > -1; })[0];
  if (word) return 'Contains a blocked word: ' + word;
  var links = (r.message.match(/https?:\/\/|www\./gi) || []).length;
  if (links > Number(st.maxLinks == null ? 1 : st.maxLinks)) return 'Too many links in the message (' + links + ')';
  if (/https?:\/\/|www\.|\.(com|net|ru|xyz)\b/i.test(r.fullName)) return 'A web address in the name';
  var el = Number(m.elapsed || 0);
  if (el > 0 && el < 2000) return 'Sent less than 2 seconds after the page opened';
  if (/[\u0400-\u04FF]{6,}|[\u4E00-\u9FFF]{6,}/.test(r.message) && !/[a-z]{3,}/i.test(r.message)) return 'Message in an unexpected script';
  return '';
}

// A signed consent form from the website: saved on the client's record and emailed to the alert addresses with the signature attached.
function consent_(b) {
  if (!originOk_(b.origin)) return { ok: false, error: 'origin' };
  var d = b.data || {}, title = str_(b.title, 80), name = (str_(d.first, 60) + ' ' + str_(d.last, 60)).trim();
  var email = str_(d.email, 120).toLowerCase(), sig = /^data:image\/png;base64,([A-Za-z0-9+\/]+=*)$/.exec(String(d.signature || ''));
  if (!title || !name || !validEmail_(email) || !sig) return { ok: false, error: 'invalid' };
  var cache = CacheService.getScriptCache(), rk = 'rl_con_' + str_(b.client, 64), n = Number(cache.get(rk) || 0);
  if (n >= 6) return { ok: false, error: 'rate_limited' };
  cache.put(rk, String(n + 1), 3600);
  var to = (settings_().notifyEmails || []).filter(validEmail_);
  if (!to.length) to = [CONFIG.BUSINESS_EMAIL];
  var rows = [['Name', name], ['Email', email], ['Phone', str_(d.phone, 30)], ['Date on the form', str_(d.date, 10) || '-'], ['Received', fmt_(now_())]];
  var agreed = (Array.isArray(d.agreed) ? d.agreed : []).slice(0, 20).map(function (x) { return str_(x, 400); }).filter(String);
  var form = CONFIG.CONSENT_SERVICES[d.form] ? d.form : 'eyelash', bytes = Utilities.base64Decode(sig[1]), rid = '';
  try {
    rid = saveConsent_({ form: form, title: title, fullName: name, email: email, phone: str_(d.phone, 30), formDate: str_(d.date, 10), agreed: agreed }, bytes);
  } catch (err) { Logger.log('consent save failed: ' + err); }     // the email below is then the only copy, and says so
  var intro = 'Signed on the website. The signature is attached as a picture. ' +
    (rid ? 'A copy is saved on the client\'s record in the CRM.' : 'It could not be saved in the CRM, so keep this email as your copy.');
  try { send_({
    to: to.join(','), replyTo: email, subject: (title + ': ' + name).slice(0, 120),
    htmlBody: shell_(title, '<p style="line-height:1.6">' + intro + '</p><table role="presentation" cellpadding="6" style="font-size:15px">' +
      rows.map(function (r) { return '<tr><td><b>' + esc_(r[0]) + '</b></td><td>' + esc_(r[1]) + '</td></tr>'; }).join('') + '</table>' +
      (agreed.length ? '<p><b>Agreed to</b></p><ul>' + agreed.map(function (a) { return '<li>' + esc_(a) + '</li>'; }).join('') + '</ul>' : '') +
      (rid ? '<p style="margin:22px 0 16px">' + button_(adminLink_(rid), 'Open the record') + '</p>' : '')),
    body: title + '\n' + intro + '\n\n' + rows.map(function (r) { return r[0] + ': ' + r[1]; }).join('\n') + (agreed.length ? '\n\nAgreed to:\n- ' + agreed.join('\n- ') : '') + (rid ? '\n\n' + adminLink_(rid) : ''),
    attachments: [Utilities.newBlob(bytes, 'image/png', 'signature.png')]
  }); } catch (err) {
    Logger.log('consent email failed: ' + err);
    if (!rid) return { ok: false, error: 'send_failed' };          // neither saved nor sent: the client must be told
    logAct_(rid, 'system', 'email', 'The email with the signed form failed: ' + String(err).slice(0, 200));
  }
  return { ok: true };
}

// Adds the form to the newest record with the same phone or email AND the same first name (families share phones); otherwise makes a record.
function saveConsent_(c, bytes) {
  var it = DriveApp.getFoldersByName(CONFIG.CONSENT_FOLDER), folder = it.hasNext() ? it.next() : DriveApp.createFolder(CONFIG.CONSENT_FOLDER);
  var file = folder.createFile(Utilities.newBlob(bytes, 'image/png', today_() + ' ' + c.title + ' - ' + c.fullName + '.png'));
  try {
    return withLock_(function () {
      var first = function (n) { return String(n || '').trim().toLowerCase().split(/\s+/)[0]; }, t = now_();
      var rec = sameClient_({ id: '', phone: c.phone, email: c.email }, readAll_('Records')).filter(function (r) { return first(r.fullName) === first(c.fullName); })
        .sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : -1; })[0];
      if (!rec) {
        rec = createRecord_({ formType: 'consent', fullName: c.fullName.slice(0, CONFIG.LIMITS.fullName), phone: c.phone, email: c.email, service: CONFIG.CONSENT_SERVICES[c.form], source: 'consent form' }, 'website', { duplicateMinutes: 0 }).record;
        var row = findRec_(rec.id); row.status = 'Completed'; writeRow_('Records', row._row, row);   // nothing to answer, so it is not a "New Request"
      }
      append_('Consents', { id: id_('C'), recordId: rec.id, signedAt: t, form: c.form, title: c.title, fullName: c.fullName, email: c.email, phone: c.phone,
        formDate: c.formDate, agreed: JSON.stringify(c.agreed), signatureFile: file.getId() });
      logAct_(rec.id, 'website', 'consent', c.title + ' signed by ' + c.fullName);
      return rec.id;
    });
  } catch (e) { file.setTrashed(true); throw e; }
}
function consentOut_(c, withImage) {
  var o = clean_(c), id = o.signatureFile; delete o.signatureFile;
  try { o.agreed = JSON.parse(o.agreed || '[]'); } catch (e) { o.agreed = []; }
  o.signature = '';
  if (withImage && id) try { o.signature = 'data:image/png;base64,' + Utilities.base64Encode(DriveApp.getFileById(id).getBlob().getBytes()); } catch (e) { Logger.log('signature missing: ' + e); }
  return o;
}
function removeConsents_(test) {
  var rows = readAll_('Consents').filter(test);
  rows.forEach(function (c) { if (c.signatureFile) try { DriveApp.getFileById(c.signatureFile).setTrashed(true); } catch (e) { Logger.log('signature not removed: ' + e); } });
  deleteRows_('Consents', rows.map(function (c) { return c._row; }));
  return rows.length;
}

function quarantine_(reason, d, m) {
  var payload = JSON.stringify({ data: d || {}, meta: m || {} }).slice(0, 5000);
  try { withLock_(function () { append_('Quarantine', { id: id_('Q'), createdAt: now_(), reason: String(reason).slice(0, 200), payload: payload }); }); } catch (e) {}
}

// A matching earlier record (same phone or email). Used for repeat detection and the merge hint.
function sameClient_(rec, rows) {
  var dg = digits_(rec.phone), em = String(rec.email || '').toLowerCase();
  return rows.filter(function (x) { return x.id !== rec.id && ((dg && digits_(x.phone) === dg) || (em && String(x.email).toLowerCase() === em)); });
}

function createRecord_(r, by, st) {
  var rows = readAll_('Records'), t = now_(), same = sameClient_(r, rows);
  var windowMs = Number(st.duplicateMinutes == null ? 15 : st.duplicateMinutes) * 60e3;
  var repeat = same.filter(function (x) { return x.service === r.service && Date.now() - new Date(x.createdAt).getTime() < windowMs; })[0];
  if (repeat) {
    append_('Activity', { id: id_('A'), recordId: repeat.id, at: t, by: by, type: 'duplicate', text: 'Same request sent again from ' + (r.page || 'the website') + '; no new record was created.' });
    return { record: clean_(repeat), repeat: true };
  }
  var first = same.sort(function (a, b) { return a.createdAt < b.createdAt ? -1 : 1; })[0];
  var rec = {
    id: id_('R'), submittedAt: t, formType: r.formType || 'full', status: CONFIG.STAGES[0],
    fullName: r.fullName, phone: r.phone, email: r.email, service: r.service, clientStatus: r.clientStatus || '', preferredDays: r.preferredDays || '', preferredTime: r.preferredTime || '',
    message: r.message || '', source: r.source || sourceOf_(r), referrer: r.referrer || '', page: r.page || '', landing: r.landing || '',
    utm_source: r.utm_source || '', utm_medium: r.utm_medium || '', utm_campaign: r.utm_campaign || '', utm_term: r.utm_term || '', utm_content: r.utm_content || '',
    assignee: r.assignee || '', notes: '', lastContactedAt: '', appointmentAt: '', duplicateOf: first ? first.id : '', archived: 'false', createdAt: t, updatedAt: t
  };
  append_('Records', rec);
  append_('Activity', { id: id_('A'), recordId: rec.id, at: t, by: by, type: 'created',
    text: (CONFIG.FORM_TYPES[rec.formType] || 'Request') + ' received' + (rec.page ? ' on ' + rec.page : '') + (first ? ' (same client as ' + first.id + ')' : '') });
  CacheService.getScriptCache().remove('an_sum');
  return { record: rec };
}

/* =====================================================================================
 * Emails
 * ===================================================================================== */
function logoB64_() {
  var c = CacheService.getScriptCache(), b = c.get('logo_b64');
  if (b) return b;
  try {
    var r = UrlFetchApp.fetch(CONFIG.LOGO_URL, { muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) return '';
    b = Utilities.base64Encode(r.getContent());
    try { c.put('logo_b64', b, 21600); } catch (e) {}
    return b;
  } catch (e) { return ''; }
}
function send_(msg) {
  var b = logoB64_();
  if (b && msg.htmlBody) msg.inlineImages = { logo: Utilities.newBlob(Utilities.base64Decode(b), 'image/png', 'logo.png') };
  else if (msg.htmlBody) msg.htmlBody = msg.htmlBody.replace('cid:logo', esc_(CONFIG.LOGO_URL));
  msg.name = msg.name || CONFIG.BUSINESS_NAME;
  MailApp.sendEmail(msg);
}
function shell_(title, inner) {
  var C = CONFIG.COLORS;
  return '<!doctype html><html><body style="margin:0;background:' + C.blush + ';font-family:Helvetica,Arial,sans-serif;color:' + C.text + '">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:' + C.blush + ';padding:24px 0"><tr><td align="center">' +
    '<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff">' +
    '<tr><td style="background:' + C.ink + ';padding:18px 24px;border-bottom:4px solid ' + C.pink + '"><img src="cid:logo" alt="' + esc_(CONFIG.BUSINESS_NAME) + '" width="200" height="65" style="display:block;width:200px;height:65px;border:0"></td></tr>' +
    '<tr><td style="padding:26px 24px 10px"><h1 style="margin:0 0 16px;font-family:Georgia,serif;font-weight:normal;font-size:24px;color:' + C.ink + '">' + esc_(title) + '</h1>' + inner + '</td></tr>' +
    '<tr><td style="padding:16px 24px;background:' + C.ink + ';font-size:12px;color:#d9cfd3;line-height:1.6">' + esc_(CONFIG.BUSINESS_NAME) + '<br>' + esc_(CONFIG.BUSINESS_ADDRESS) + '<br>' +
    '<a href="tel:' + CONFIG.BUSINESS_PHONE_LINK + '" style="color:#ead39b">' + esc_(CONFIG.BUSINESS_PHONE) + '</a> · <a href="mailto:' + esc_(CONFIG.BUSINESS_EMAIL) + '" style="color:#ead39b">' + esc_(CONFIG.BUSINESS_EMAIL) + '</a></td></tr>' +
    '</table></td></tr></table></body></html>';
}
function button_(href, label) {
  return '<a href="' + esc_(href) + '" style="display:inline-block;background:' + CONFIG.COLORS.pink + ';color:#151113;text-decoration:none;padding:12px 22px;font-weight:bold">' + esc_(label) + '</a>';
}
function textToHtml_(t) { return esc_(t).split(/\n{2,}/).map(function (p) { return '<p style="margin:0 0 14px;line-height:1.6">' + p.replace(/\n/g, '<br>') + '</p>'; }).join(''); }
function adminLink_(id) { return CONFIG.WEBSITE_URL + CONFIG.ADMIN_PATH + (id ? '#/r/' + encodeURIComponent(id) : ''); }
function recordRows_(rec) {
  var src = [rec.source, rec.utm_campaign].filter(String).join(' / ');
  return [['Type', CONFIG.FORM_TYPES[rec.formType] || ''], ['Name', rec.fullName], ['Mobile', rec.phone], ['Email', rec.email], ['Service', rec.service],
    ['Client', rec.clientStatus], ['Preferred days', rec.preferredDays], ['Preferred time', rec.preferredTime], ['Message', rec.message],
    ['Received', fmt_(rec.submittedAt)], ['Page', rec.page], ['Source', src]].filter(function (r) { return r[1]; });
}

function notifyTeam_(rec, st) {
  var to = (st.notifyEmails || []).filter(validEmail_);
  if (!to.length) return;
  var rows = recordRows_(rec), isMsg = rec.formType === 'message';
  var warn = '<p style="background:#fff4e5;border-left:4px solid ' + CONFIG.COLORS.gold + ';padding:10px 12px;margin:0 0 16px">' +
    (isMsg ? 'A message from the website contact form.' : 'This is an appointment <b>request</b>, not a confirmed booking. Please contact the client to confirm a time.') +
    (rec.duplicateOf ? '<br>This client has contacted us before (' + esc_(rec.duplicateOf) + ').' : '') + '</p>';
  var table = '<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;margin:0 0 20px">' +
    rows.map(function (r) { return '<tr><td style="padding:8px 12px 8px 0;border-bottom:1px solid #eee;font-weight:bold;width:140px;vertical-align:top">' + esc_(r[0]) + '</td><td style="padding:8px 0;border-bottom:1px solid #eee;white-space:pre-wrap">' + esc_(r[1]) + '</td></tr>'; }).join('') + '</table>';
  var link = adminLink_(rec.id);
  send_({ to: to.join(','), replyTo: validEmail_(rec.email) ? rec.email : undefined,
    subject: (isMsg ? 'New message: ' : 'New appointment request: ') + rec.fullName + (isMsg ? '' : ' – ' + rec.service),
    htmlBody: shell_(isMsg ? 'New website message' : 'New appointment request', warn + table + '<p style="margin:0 0 20px">' + button_(link, 'Open in CRM') + '</p>'),
    body: (isMsg ? 'New website message' : 'New appointment request (not yet confirmed)') + '\n\n' + rows.map(function (r) { return r[0] + ': ' + r[1]; }).join('\n') + '\n\nOpen in CRM: ' + link });
  logAct_(rec.id, 'system', 'email', 'Team notified (' + to.length + ' recipient' + (to.length > 1 ? 's' : '') + ')');
}

function confirmClient_(rec, st) {
  if (!st.clientConfirmation || !validEmail_(rec.email) || rec.formType === 'manual') return;
  var tpl = readAll_('Templates').filter(function (t) { return t.purpose === 'confirmation'; })[0];
  if (!tpl) return;
  var subject = fill_(unsafe_(tpl.subject), rec), body = fill_(unsafe_(tpl.body), rec);
  send_({ to: rec.email, replyTo: CONFIG.BUSINESS_EMAIL, subject: subject, body: body, htmlBody: shell_('Thank you, ' + firstName_(rec.fullName), textToHtml_(body)) });
  logAct_(rec.id, 'system', 'email', 'Confirmation of the request emailed to the client');
}

function vars_(rec) {
  rec = rec || {};
  return {
    client_name: rec.fullName || '', client_first_name: firstName_(rec.fullName), client_email: rec.email || '', client_phone: rec.phone || '',
    requested_service: rec.service || '', preferred_days: rec.preferredDays || 'any', preferred_time: rec.preferredTime || 'any',
    appointment_date: rec.appointmentAt ? fmt_(rec.appointmentAt) : '(date to be confirmed)',
    business_name: CONFIG.BUSINESS_NAME, business_phone: CONFIG.BUSINESS_PHONE, business_email: CONFIG.BUSINESS_EMAIL,
    business_address: CONFIG.BUSINESS_ADDRESS, website_url: CONFIG.WEBSITE_URL
  };
}
function fill_(text, rec) { var v = vars_(rec); return String(text || '').replace(/\{\{\s*([a-z_]+)\s*\}\}/g, function (m, k) { return v.hasOwnProperty(k) ? v[k] : m; }); }

/* =====================================================================================
 * Sign-in: one-time links by email, hashed tokens, 12-hour or 30-day sessions
 * ===================================================================================== */
// Emails typed or pasted into the sheet can carry spaces, invisible characters or capitals: compare a clean form.
function normEmail_(e) { return String(e || '').replace(/[\s\u200B-\u200D\u2060\uFEFF\u00A0]/g, '').replace(/^mailto:/i, '').toLowerCase(); }
function isActive_(v) { return !/^(false|no|0|inactive)$/i.test(String(v || '').trim()); }
function member_(email) {
  email = normEmail_(email);
  var m = readAll_('Team').filter(function (r) { return normEmail_(r.email) === email && isActive_(r.active); })[0];
  if (m) m.email = normEmail_(m.email);
  return m;
}
function meOf_(m) { return { email: m.email.toLowerCase(), name: m.name || m.email, role: m.role === 'Owner' ? 'Owner' : 'Manager' }; }

function requestLink_(b) {
  var email = String(b.email || '').toLowerCase().trim();
  if (!originOk_(b.origin)) { audit_(email, 'requestLink', '', 'blocked: unknown site ' + str_(b.origin, 80)); return { ok: false, error: 'origin' }; }
  if (!validEmail_(email)) return { ok: false, error: 'email' };
  var p = props_(), rk = 'rl_' + hash_(email), rl = JSON.parse(p.getProperty(rk) || '{"n":0,"t":0}');
  if (Date.now() - rl.t > 3600e3) rl = { n: 0, t: Date.now() };
  if (rl.n >= CONFIG.AUTH.LINKS_PER_HOUR) { audit_(email, 'requestLink', '', 'rate limited'); return { ok: false, error: 'rate_limited' }; }
  rl.n++; p.setProperty(rk, JSON.stringify(rl));
  var m = member_(email);
  if (m) {
    var t = token_();
    p.setProperty('link_' + hash_(t), JSON.stringify({ email: email, exp: Date.now() + CONFIG.AUTH.LINK_MINUTES * 60e3, keep: !!b.remember }));
    var url = String(b.origin).replace(/\/$/, '') + CONFIG.ADMIN_PATH + '#t=' + t;
    send_({ to: email, subject: 'Sign in to the ' + CONFIG.BUSINESS_NAME + ' CRM',
      htmlBody: shell_('Your sign-in link', '<p style="line-height:1.6">Hi ' + esc_(firstName_(m.name)) + ',</p><p style="line-height:1.6">Use the button below to sign in to the client manager. The link works once and expires in ' + CONFIG.AUTH.LINK_MINUTES + ' minutes.</p><p style="margin:24px 0">' + button_(url, 'Sign in') + '</p><p style="font-size:13px;color:' + CONFIG.COLORS.muted + '">If you did not ask to sign in, ignore this email. Nobody can sign in without this link.</p>'),
      body: 'Sign in to the ' + CONFIG.BUSINESS_NAME + ' CRM (link expires in ' + CONFIG.AUTH.LINK_MINUTES + ' minutes, works once):\n' + url });
    audit_(email, 'requestLink', '', 'sent');
  } else audit_(email, 'requestLink', '', 'not on the team');
  return { ok: true };   // the same answer either way, so nobody can test which emails are on the team
}

function redeem_(b) {
  var p = props_(), k = 'link_' + hash_(b.linkToken || ''), raw = p.getProperty(k);
  if (!raw) return { ok: false, error: 'expired' };
  p.deleteProperty(k);                                  // one use only
  var l = JSON.parse(raw);
  if (Date.now() > l.exp) return { ok: false, error: 'expired' };
  var m = member_(l.email); if (!m) return { ok: false, error: 'not_allowed' };
  var t = token_(), exp = Date.now() + (l.keep ? CONFIG.AUTH.REMEMBER_DAYS * 864e5 : CONFIG.AUTH.SESSION_HOURS * 36e5);
  p.setProperty('sess_' + hash_(t), JSON.stringify({ email: l.email, exp: exp, at: Date.now() }));
  withLock_(function () { var row = member_(l.email); if (row) { row.lastLoginAt = now_(); writeRow_('Team', row._row, row); } });
  audit_(l.email, 'signIn', '', l.keep ? 'ok (remembered 30 days)' : 'ok');
  return { ok: true, token: t, exp: exp, remember: !!l.keep, me: meOf_(m) };
}

function session_(token) {
  if (!token || String(token).length < 32) return null;
  var p = props_(), k = 'sess_' + hash_(token), raw = p.getProperty(k);
  if (!raw) return null;
  var s = JSON.parse(raw);
  if (Date.now() > s.exp) { p.deleteProperty(k); return null; }
  var m = member_(s.email); if (!m) { p.deleteProperty(k); return null; }   // removed or deactivated: signed out at once
  return { key: k, me: meOf_(m) };
}
function clearSessions_(email) {
  var p = props_(), all = p.getProperties(), n = 0;
  Object.keys(all).forEach(function (k) {
    if (k.indexOf('sess_') !== 0) return;
    try { if (email && JSON.parse(all[k]).email !== email) return; } catch (e) {}
    p.deleteProperty(k); n++;
  });
  return n;
}
function audit_(email, action, target, result) {
  try { append_('Audit', { id: id_('L'), at: now_(), email: email || '', action: action, target: String(target || '').slice(0, 120), result: String(result || '').slice(0, 300) }); } catch (e) {}
}

/* =====================================================================================
 * Admin API (every call needs a session; owners-only actions are checked here, on the server)
 * ===================================================================================== */
var OWNER_ONLY = { recordRemove: 1, settingsSave: 1, teamList: 1, teamSave: 1, teamRemove: 1, quarantineList: 1, quarantineApprove: 1, quarantineRemove: 1,
  privacyExport: 1, privacyErase: 1, signOutEveryone: 1, auditList: 1 };
var WRITES = { recordUpdate: 1, recordsBulkUpdate: 1, recordRemove: 1, recordsMerge: 1, recordCreate: 1, emailSend: 1, taskSave: 1, taskRemove: 1,
  templateSave: 1, templateRemove: 1, settingsSave: 1, teamSave: 1, teamRemove: 1, quarantineApprove: 1, quarantineRemove: 1, privacyErase: 1 };

function admin_(b) {
  if (b.action === 'requestLink') return requestLink_(b);
  if (b.action === 'redeem') return redeem_(b);
  var s = session_(b.token);
  if (!s) return { ok: false, error: 'signin' };
  var me = s.me, a = b.action;
  if (a === 'me') return { ok: true, me: me, config: publicConfig_() };
  if (a === 'logout') { props_().deleteProperty(s.key); audit_(me.email, 'logout', '', 'ok'); return { ok: true }; }
  if (OWNER_ONLY[a] && me.role !== 'Owner') { audit_(me.email, a, '', 'denied: owners only'); return { ok: false, error: 'forbidden' }; }
  var fn = API[a];
  if (!fn) return { ok: false, error: 'unknown_action' };
  var out = WRITES[a] ? withLock_(function () { return fn(b, me); }) : fn(b, me);
  if (WRITES[a] || a === 'privacyExport' || a === 'signOutEveryone') {
    audit_(me.email, a, b.id || (b.ids && b.ids.join(' ').slice(0, 120)) || (b.task && b.task.id) || (b.template && b.template.id) || (b.member && b.member.email) || (b.lookup ? 'privacy lookup' : ''),
      out && out.ok === false ? 'error: ' + out.error : 'ok');
    CacheService.getScriptCache().remove('an_sum');
  }
  return out;
}

function publicConfig_() {
  return { businessName: CONFIG.BUSINESS_NAME, businessPhone: CONFIG.BUSINESS_PHONE, businessEmail: CONFIG.BUSINESS_EMAIL, businessAddress: CONFIG.BUSINESS_ADDRESS,
    websiteUrl: CONFIG.WEBSITE_URL, timeZone: CONFIG.TIME_ZONE, stages: CONFIG.STAGES, confirmedStages: CONFIG.CONFIRMED_STAGES, services: CONFIG.SERVICES,
    clientStatus: CONFIG.CLIENT_STATUS, days: CONFIG.DAYS, times: CONFIG.TIMES, priorities: CONFIG.PRIORITIES, formTypes: CONFIG.FORM_TYPES,
    variables: Object.keys(vars_({})), version: CONFIG.VERSION, auth: { linkMinutes: CONFIG.AUTH.LINK_MINUTES, sessionHours: CONFIG.AUTH.SESSION_HOURS, rememberDays: CONFIG.AUTH.REMEMBER_DAYS } };
}

function logAct_(rid, by, type, text) { append_('Activity', { id: id_('A'), recordId: rid, at: now_(), by: by, type: type, text: String(text).slice(0, CONFIG.LIMITS.notes) }); }
function findRec_(id) { return readAll_('Records').filter(function (r) { return r.id === id; })[0]; }
function teamEmails_() { return readAll_('Team').map(function (m) { return normEmail_(m.email); }); }

// Applies an edit to a record; returns the list of changes, logged to Activity by the caller
var EDITABLE = { fullName: 'Name', phone: 'Phone', email: 'Email', service: 'Service', clientStatus: 'Client', preferredDays: 'Preferred days', preferredTime: 'Preferred time', message: 'Client message' };
function applyPatch_(rec, patch, me) {
  var ch = [];
  Object.keys(EDITABLE).forEach(function (k) {
    if (patch[k] == null) return;
    var v = str_(patch[k], CONFIG.LIMITS[k] || 200, k === 'message');
    if (k === 'email') { v = v.toLowerCase(); if (v && !validEmail_(v)) throw new Error('Please enter a valid email address.'); }
    if (k === 'phone' && v && digits_(v).length < 10) throw new Error('Please enter a phone number with at least 10 digits.');
    if (k === 'clientStatus' && v && CONFIG.CLIENT_STATUS.indexOf(v) < 0) throw new Error('Unknown client status');
    if (k === 'preferredTime' && v && CONFIG.TIMES.indexOf(v) < 0) throw new Error('Unknown time of day');
    if (k === 'preferredDays' && v && !v.split(',').every(function (x) { return CONFIG.DAYS.indexOf(x.trim()) > -1; })) throw new Error('Unknown day');
    if (k === 'fullName' && !v) throw new Error('A name is required.');
    if (v !== rec[k]) { ch.push(['edit', EDITABLE[k] + ' changed']); rec[k] = v; }
  });
  if (patch.status != null && patch.status !== rec.status) {
    if (CONFIG.STAGES.indexOf(patch.status) < 0) throw new Error('Unknown stage');
    ch.push(['stage', rec.status + ' → ' + patch.status]);
    if (patch.status === 'Contacted' || patch.status === 'Awaiting Client Response') rec.lastContactedAt = now_();
    rec.status = patch.status;
  }
  if (patch.appointmentAt != null) {
    var at = str_(patch.appointmentAt, 30);
    if (at && isNaN(new Date(at).getTime())) throw new Error('Please enter a valid appointment date and time.');
    if (at !== rec.appointmentAt) { ch.push(['booking', at ? 'Appointment set for ' + fmt_(at) : 'Appointment time cleared']); rec.appointmentAt = at; }
  }
  if (patch.assignee != null && patch.assignee !== rec.assignee) {
    var who = String(patch.assignee).toLowerCase();
    if (who && teamEmails_().indexOf(who) < 0) throw new Error('Assign to someone on the team.');
    ch.push(['assign', who ? 'Assigned to ' + who : 'Unassigned']); rec.assignee = who;
  }
  if (patch.notes != null) { var n = str_(patch.notes, CONFIG.LIMITS.notes, true); if (n !== rec.notes) { ch.push(['notes', 'Internal notes updated']); rec.notes = n; } }
  if (patch.archived != null) { var ar = patch.archived === true || patch.archived === 'true' ? 'true' : 'false'; if (ar !== (rec.archived || 'false')) { ch.push(['archive', ar === 'true' ? 'Archived' : 'Restored from archive']); rec.archived = ar; } }
  if (patch.duplicateOf != null && patch.duplicateOf !== rec.duplicateOf) { ch.push(['duplicate', patch.duplicateOf ? 'Marked as same client as ' + patch.duplicateOf : 'Marked as not a duplicate']); rec.duplicateOf = str_(patch.duplicateOf, 40); }
  if (ch.length) rec.updatedAt = now_();
  ch.forEach(function (c) { logAct_(rec.id, me.email, c[0], c[1]); });
  return ch;
}

function removeRecords_(ids) {
  if (!ids.length) return 0;
  var recs = readAll_('Records').filter(function (r) { return ids.indexOf(r.id) > -1; });
  deleteRows_('Records', recs.map(function (r) { return r._row; }));
  deleteRows_('Activity', readAll_('Activity').filter(function (r) { return ids.indexOf(r.recordId) > -1; }).map(function (r) { return r._row; }));
  deleteRows_('Tasks', readAll_('Tasks').filter(function (r) { return ids.indexOf(r.recordId) > -1; }).map(function (r) { return r._row; }));
  removeConsents_(function (c) { return ids.indexOf(c.recordId) > -1; });
  return recs.length;
}

function taskOut_(t) { var o = clean_(t); return o; }

var API = {
  recordsList: function (b, me) {
    var recs = readAll_('Records').map(clean_);
    if (!b.includeArchived) recs = recs.filter(function (r) { return r.archived !== 'true'; });
    return { ok: true, me: me, at: now_(), records: recs, tasks: readAll_('Tasks').map(taskOut_),
      team: readAll_('Team').filter(function (m) { return m.active !== 'false'; }).map(function (m) { return { email: m.email.toLowerCase(), name: m.name, role: m.role }; }),
      config: publicConfig_() };
  },
  recordGet: function (b) {
    var r = findRec_(b.id); if (!r) return { ok: false, error: 'not_found' };
    var rec = clean_(r);
    return { ok: true, record: rec,
      activity: readAll_('Activity').filter(function (a) { return a.recordId === rec.id; }).map(clean_).sort(function (x, y) { return x.at < y.at ? 1 : -1; }),
      tasks: readAll_('Tasks').filter(function (t) { return t.recordId === rec.id; }).map(taskOut_),
      consents: readAll_('Consents').filter(function (c) { return c.recordId === rec.id; }).sort(function (x, y) { return x.signedAt < y.signedAt ? 1 : -1; }).map(function (c, i) { return consentOut_(c, i < 10); }),
      related: sameClient_(rec, readAll_('Records')).map(function (x) { return { id: x.id, fullName: x.fullName, service: x.service, status: x.status, submittedAt: x.submittedAt }; }) };
  },
  recordCreate: function (b, me) {
    var r = b.record || {};
    var d = { name: r.fullName, phone: r.phone, email: r.email, service: r.service, client: r.clientStatus, days: r.preferredDays, time: r.preferredTime, notes: r.message };
    var rec = { formType: 'manual', fullName: str_(d.name, 80), phone: str_(d.phone, 30), email: str_(d.email, 120).toLowerCase(), service: str_(d.service, 80),
      clientStatus: str_(d.client, 20), preferredDays: str_(d.days, 40), preferredTime: str_(d.time, 12), message: str_(d.notes, 1000, true), source: str_(r.source, 60) || 'phone / walk-in' };
    if (!rec.fullName) return { ok: false, error: 'A name is required.' };
    if (digits_(rec.phone).length < 10 && !validEmail_(rec.email)) return { ok: false, error: 'Add a phone number or an email address.' };
    if (rec.email && !validEmail_(rec.email)) return { ok: false, error: 'Please enter a valid email address.' };
    var res = createRecord_(rec, me.email, { duplicateMinutes: 0 });
    return { ok: true, record: clean_(res.record) };
  },
  recordUpdate: function (b, me) {
    var rec = findRec_(b.id); if (!rec) return { ok: false, error: 'not_found' };
    try { applyPatch_(rec, b.patch || {}, me); } catch (e) { return { ok: false, error: e.message }; }
    if (b.note) logAct_(rec.id, me.email, 'note', str_(b.note, CONFIG.LIMITS.note, true));
    if (b.contacted) { rec.lastContactedAt = now_(); rec.updatedAt = now_(); logAct_(rec.id, me.email, 'contact', 'Contacted: ' + str_(b.contacted, 200)); }
    writeRow_('Records', rec._row, rec);
    return { ok: true, record: clean_(rec) };
  },
  recordsBulkUpdate: function (b, me) {
    var ids = (b.ids || []).slice(0, 500), p = b.patch || {}, patch = {};
    ['status', 'assignee', 'archived'].forEach(function (k) { if (p[k] != null) patch[k] = p[k]; });
    if (!ids.length || !Object.keys(patch).length) return { ok: false, error: 'Nothing to change' };
    var n = 0;
    try {
      readAll_('Records').filter(function (r) { return ids.indexOf(r.id) > -1; }).forEach(function (r) { if (applyPatch_(r, patch, me).length) { writeRow_('Records', r._row, r); n++; } });
    } catch (e) { return { ok: false, error: e.message }; }
    return { ok: true, updated: n };
  },
  recordRemove: function (b) {
    var ids = b.ids || (b.id ? [b.id] : []);
    return { ok: true, removed: removeRecords_(ids) };
  },
  recordsMerge: function (b, me) {
    var keep = findRec_(b.keepId), ids = (b.mergeIds || []).filter(function (x) { return x !== b.keepId; });
    if (!keep || !ids.length) return { ok: false, error: 'Choose the record to keep and at least one to merge into it.' };
    var dups = readAll_('Records').filter(function (r) { return ids.indexOf(r.id) > -1; });
    if (dups.length !== ids.length) return { ok: false, error: 'not_found' };
    dups.forEach(function (d) {
      ['phone', 'email', 'clientStatus', 'preferredDays', 'preferredTime', 'assignee', 'appointmentAt', 'lastContactedAt', 'utm_source', 'utm_medium', 'utm_campaign'].forEach(function (k) { if (!keep[k] && d[k]) keep[k] = d[k]; });
      if (d.message) logAct_(keep.id, me.email, 'merge', 'Merged ' + d.id + ' (' + (d.service || '') + ', ' + fmt_(d.submittedAt) + '). Their message:\n' + d.message);
      else logAct_(keep.id, me.email, 'merge', 'Merged ' + d.id + ' (' + (d.service || '') + ', ' + fmt_(d.submittedAt) + ')');
      if (d.notes) keep.notes = (keep.notes ? keep.notes + '\n\n' : '') + d.notes;
    });
    keep.duplicateOf = ''; keep.updatedAt = now_();
    writeRow_('Records', keep._row, keep);
    readAll_('Activity').filter(function (x) { return ids.indexOf(x.recordId) > -1; }).forEach(function (x) { x.recordId = keep.id; writeRow_('Activity', x._row, x); });
    readAll_('Tasks').filter(function (x) { return ids.indexOf(x.recordId) > -1; }).forEach(function (x) { x.recordId = keep.id; writeRow_('Tasks', x._row, x); });
    readAll_('Consents').filter(function (x) { return ids.indexOf(x.recordId) > -1; }).forEach(function (x) { x.recordId = keep.id; writeRow_('Consents', x._row, x); });
    readAll_('Records').filter(function (x) { return ids.indexOf(x.duplicateOf) > -1; }).forEach(function (x) { x.duplicateOf = keep.id; writeRow_('Records', x._row, x); });
    deleteRows_('Records', readAll_('Records').filter(function (r) { return ids.indexOf(r.id) > -1; }).map(function (r) { return r._row; }));
    return { ok: true, record: clean_(findRec_(keep.id)) };
  },
  emailSend: function (b, me) {
    var rec = findRec_(b.id); if (!rec) return { ok: false, error: 'not_found' };
    if (!validEmail_(rec.email)) return { ok: false, error: 'This client has no email address.' };
    var subject = str_(b.subject, 200), body = str_(b.body, 8000, true);
    if (!subject || !body) return { ok: false, error: 'Add a subject and a message.' };
    subject = fill_(subject, rec); body = fill_(body, rec);
    send_({ to: rec.email, replyTo: CONFIG.BUSINESS_EMAIL, subject: subject, body: body, htmlBody: shell_(subject, textToHtml_(body)) });
    rec.lastContactedAt = now_(); rec.updatedAt = now_();
    writeRow_('Records', rec._row, rec);
    logAct_(rec.id, me.email, 'email', 'Email sent: ' + subject);
    return { ok: true, record: clean_(rec) };
  },
  taskSave: function (b, me) {
    var t = b.task || {}, hit = t.id && readAll_('Tasks').filter(function (r) { return r.id === t.id; })[0];
    if (t.id && !hit) return { ok: false, error: 'not_found' };
    var o = hit ? clean_(hit) : { id: id_('T'), createdBy: me.email, createdAt: now_(), status: 'Open', completedAt: '' };
    if (t.title != null) o.title = str_(t.title, CONFIG.LIMITS.title);
    if (t.description != null) o.description = str_(t.description, CONFIG.LIMITS.description, true);
    if (t.assignee != null) { var who = String(t.assignee).toLowerCase(); if (who && teamEmails_().indexOf(who) < 0) return { ok: false, error: 'Assign to someone on the team.' }; o.assignee = who; }
    if (t.due != null) { var due = str_(t.due, 10); if (due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) return { ok: false, error: 'Use a valid due date.' }; o.due = due; }
    if (t.priority != null) o.priority = CONFIG.PRIORITIES.indexOf(t.priority) > -1 ? t.priority : 'Medium';
    if (!o.priority) o.priority = 'Medium';
    if (t.recordId != null) { var rid = str_(t.recordId, 40); if (rid && !findRec_(rid)) return { ok: false, error: 'Linked record not found' }; o.recordId = rid; }
    var wasDone = o.status === 'Done';
    if (t.status != null) o.status = t.status === 'Done' ? 'Done' : 'Open';
    if (o.status === 'Done' && !wasDone) o.completedAt = now_();
    if (o.status !== 'Done') o.completedAt = '';
    if (!o.title) return { ok: false, error: 'A task needs a title.' };
    o.updatedAt = now_();
    if (hit) writeRow_('Tasks', hit._row, o); else append_('Tasks', o);
    if (o.recordId) logAct_(o.recordId, me.email, 'task', (!hit ? 'Task added: ' : o.status === 'Done' && !wasDone ? 'Task completed: ' : 'Task updated: ') + o.title);
    return { ok: true, task: o };
  },
  taskRemove: function (b, me) {
    var hit = readAll_('Tasks').filter(function (r) { return r.id === b.id; })[0];
    if (!hit) return { ok: false, error: 'not_found' };
    deleteRows_('Tasks', [hit._row]);
    if (hit.recordId) logAct_(hit.recordId, me.email, 'task', 'Task deleted: ' + unsafe_(hit.title));
    return { ok: true };
  },
  templateList: function () { return { ok: true, templates: readAll_('Templates').map(clean_), variables: Object.keys(vars_({})) }; },
  templateSave: function (b, me) {
    var t = b.template || {}, hit = t.id && readAll_('Templates').filter(function (r) { return r.id === t.id; })[0];
    if (t.id && !hit) return { ok: false, error: 'not_found' };
    var o = { id: hit ? hit.id : id_('TPL'), name: str_(t.name, 80), subject: str_(t.subject, 200), body: str_(t.body, 8000, true),
      purpose: hit ? hit.purpose : '', updatedAt: now_(), updatedBy: me.email };
    if (!o.name || !o.subject || !o.body) return { ok: false, error: 'A template needs a name, a subject and a message.' };
    if (hit) writeRow_('Templates', hit._row, o); else append_('Templates', o);
    return { ok: true, template: o };
  },
  templateRemove: function (b) {
    var hit = readAll_('Templates').filter(function (r) { return r.id === b.id; })[0];
    if (!hit) return { ok: false, error: 'not_found' };
    if (hit.purpose === 'confirmation') return { ok: false, error: 'This template is the automatic request confirmation. Edit it instead, or turn confirmations off in Settings.' };
    deleteRows_('Templates', [hit._row]);
    return { ok: true };
  },
  settingsGet: function () { return { ok: true, settings: settings_(), config: publicConfig_() }; },
  settingsSave: function (b) {
    var s = b.settings || {};
    if (s.notifyEmails) {
      var list = (Array.isArray(s.notifyEmails) ? s.notifyEmails : String(s.notifyEmails).split(/[\s,;]+/)).map(function (e) { return String(e).trim().toLowerCase(); }).filter(String);
      var bad = list.filter(function (e) { return !validEmail_(e); });
      if (bad.length) return { ok: false, error: 'Not a valid email: ' + bad[0] };
      if (!list.length) return { ok: false, error: 'Keep at least one notification email.' };
      saveSetting_('notifyEmails', list.slice(0, 20));
    }
    ['clientConfirmation', 'dailySummary'].forEach(function (k) { if (s[k] != null) saveSetting_(k, s[k] === true || s[k] === 'true'); });
    var num = function (k, lo, hi) { if (s[k] != null) saveSetting_(k, Math.max(lo, Math.min(hi, parseInt(s[k], 10) || lo))); };
    num('summaryHour', 0, 23); num('duplicateMinutes', 0, 1440); num('rateLimitPerHour', 1, 100); num('maxLinks', 0, 10);
    if (s.spamWords != null) saveSetting_('spamWords', (Array.isArray(s.spamWords) ? s.spamWords : String(s.spamWords).split(/[\n,]+/)).map(function (w) { return String(w).trim().toLowerCase().slice(0, 60); }).filter(String).slice(0, 300));
    return { ok: true, settings: settings_() };
  },
  teamList: function () { return { ok: true, team: readAll_('Team').map(clean_) }; },
  teamSave: function (b, me) {
    var m = b.member || {}, email = String(m.email || '').toLowerCase().trim();
    if (!validEmail_(email)) return { ok: false, error: 'Enter a valid email address.' };
    var rows = readAll_('Team'), hit = rows.filter(function (r) { return r.email.toLowerCase() === email; })[0];
    var o = { email: email, name: str_(m.name, 80), role: m.role === 'Owner' ? 'Owner' : 'Manager', active: m.active === false || m.active === 'false' ? 'false' : 'true',
      addedAt: hit ? hit.addedAt : now_(), lastLoginAt: hit ? hit.lastLoginAt : '' };
    var after = rows.filter(function (r) { return r.email.toLowerCase() !== email; }).map(clean_).concat([o]);
    if (!after.some(function (r) { return r.role === 'Owner' && r.active !== 'false'; })) return { ok: false, error: 'Keep at least one active Owner.' };
    if (email === me.email && (o.role !== 'Owner' || o.active === 'false')) return { ok: false, error: 'You cannot remove your own Owner access.' };
    if (hit) writeRow_('Team', hit._row, o); else append_('Team', o);
    if (o.active === 'false') clearSessions_(email);
    return { ok: true, member: o };
  },
  teamRemove: function (b, me) {
    var email = String(b.email || '').toLowerCase();
    if (email === me.email) return { ok: false, error: 'You cannot remove yourself.' };
    var rows = readAll_('Team'), hit = rows.filter(function (r) { return r.email.toLowerCase() === email; })[0];
    if (!hit) return { ok: false, error: 'not_found' };
    if (!rows.some(function (r) { return r.email.toLowerCase() !== email && r.role === 'Owner' && r.active !== 'false'; })) return { ok: false, error: 'Keep at least one active Owner.' };
    deleteRows_('Team', [hit._row]);
    clearSessions_(email);
    return { ok: true };
  },
  quarantineList: function () { return { ok: true, items: readAll_('Quarantine').map(clean_).sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : -1; }) }; },
  quarantineApprove: function (b, me) {
    var q = readAll_('Quarantine').filter(function (r) { return r.id === b.id; })[0];
    if (!q) return { ok: false, error: 'not_found' };
    var p = JSON.parse(unsafe_(q.payload) || '{}'), d = p.data || {}, m = p.meta || {};
    var r = { formType: webKind_(d.kind), fullName: str_(d.name, 80) || '(no name)', phone: str_(d.phone, 30), email: str_(d.email, 120).toLowerCase(),
      service: str_(d.service, 80) || (d.kind === 'message' ? 'General message' : 'Something else / not sure'), clientStatus: CONFIG.CLIENT_STATUS.indexOf(d.client) > -1 ? d.client : '',
      preferredDays: str_(d.days, 40), preferredTime: CONFIG.TIMES.indexOf(d.time) > -1 ? d.time : '', message: str_(d.notes, 1000, true),
      page: str_(m.page, 300), landing: str_(m.landing, 300), referrer: str_(m.referrer, 300), utm_source: str_(m.utm_source, 120), utm_medium: str_(m.utm_medium, 120), utm_campaign: str_(m.utm_campaign, 120) };
    var res = createRecord_(r, me.email, { duplicateMinutes: 0 });
    logAct_(res.record.id, me.email, 'quarantine', 'Released from quarantine (' + q.reason + ')');
    deleteRows_('Quarantine', [q._row]);
    return { ok: true, record: clean_(res.record) };
  },
  quarantineRemove: function (b) {
    var ids = b.ids || [b.id];
    deleteRows_('Quarantine', readAll_('Quarantine').filter(function (r) { return ids.indexOf(r.id) > -1; }).map(function (r) { return r._row; }));
    return { ok: true };
  },
  privacyExport: function (b) {
    var f = privacyMatch_(b.lookup); if (!f) return { ok: false, error: 'Enter an email address or a phone number with at least 10 digits.' };
    var recs = readAll_('Records').filter(f.rec).map(clean_), ids = recs.map(function (r) { return r.id; });
    return { ok: true, data: { lookup: String(b.lookup), exportedAt: now_(), business: CONFIG.BUSINESS_NAME, records: recs,
      activity: readAll_('Activity').filter(function (a) { return ids.indexOf(a.recordId) > -1; }).map(clean_),
      tasks: readAll_('Tasks').filter(function (t) { return ids.indexOf(t.recordId) > -1; }).map(clean_),
      consents: readAll_('Consents').filter(function (c) { return f.rec(c) || ids.indexOf(c.recordId) > -1; }).map(function (c) { return consentOut_(c, true); }),
      quarantine: readAll_('Quarantine').filter(f.q).map(clean_) } };
  },
  privacyErase: function (b) {
    var f = privacyMatch_(b.lookup); if (!f) return { ok: false, error: 'Enter an email address or a phone number with at least 10 digits.' };
    if (String(b.confirm || '') !== 'ERASE') return { ok: false, error: 'Type ERASE to confirm.' };
    var ids = readAll_('Records').filter(f.rec).map(function (r) { return r.id; });
    removeConsents_(f.rec);
    var n = removeRecords_(ids), qs = readAll_('Quarantine').filter(f.q);
    deleteRows_('Quarantine', qs.map(function (q) { return q._row; }));
    return { ok: true, erased: n, quarantine: qs.length };
  },
  signOutEveryone: function (b, me) { var n = clearSessions_(); return { ok: true, signedOut: n }; },
  auditList: function (b) {
    var rows = readAll_('Audit').map(clean_).sort(function (a, c) { return a.at < c.at ? 1 : -1; });
    return { ok: true, items: rows.slice(0, Math.min(2000, parseInt(b.limit, 10) || 500)), total: rows.length };
  },
  analyticsSummary: function (b) { return { ok: true, summary: analyticsSummary_(parseInt(b.days, 10) || 30) }; }
};

function privacyMatch_(lookup) {
  var s = String(lookup || '').trim().toLowerCase();
  if (validEmail_(s)) return { rec: function (r) { return String(r.email).toLowerCase() === s; }, q: function (q) { return unsafe_(q.payload).toLowerCase().indexOf('"' + s + '"') > -1; } };
  var dg = digits_(s);
  if (dg.length >= 10) return { rec: function (r) { return digits_(r.phone) === dg; }, q: function (q) { try { return digits_((JSON.parse(unsafe_(q.payload)).data || {}).phone) === dg; } catch (e) { return false; } } };
  return null;
}

/* =====================================================================================
 * Analytics (cookieless). The website relays events without IP addresses; the visitor id is a
 * hash that changes every day and cannot be traced back to a person.
 * ===================================================================================== */
var EVENT_TYPES = { pv: 1, submit: 1, call: 1, email: 1 };
function collect_(b) {
  var ev = (b.events || []).slice(0, 50), day = today_(), at = now_(), rows = [];
  ev.forEach(function (e) {
    if (!EVENT_TYPES[e.t]) return;
    rows.push({ at: at, date: day, type: e.t, path: String(e.p || '/').split(/[?#]/)[0].slice(0, 120).replace(/^[=+\-@]/, '') || '/',
      source: String(e.s || 'direct').replace(/[^a-z0-9 .:\/-]/gi, '').slice(0, 60).toLowerCase() || 'direct', campaign: str_(e.c, 80).toLowerCase(),
      device: ['mobile', 'tablet', 'desktop'].indexOf(e.d) > -1 ? e.d : 'desktop', visitor: String(b.visitor || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24),
      landing: e.l ? '1' : '0', form: str_(e.f, 20) });
  });
  if (rows.length) withLock_(function () { appendMany_('_Events', rows); });
  return { ok: true, stored: rows.length };
}

// Rebuilds the AnalyticsDaily rows for every day still in _Events, then empties finished days.
// Safe to run any number of times: a day's rows are always rebuilt from its own events.
function aggregateAnalytics() {
  withLock_(function () {
    var ev = readAll_('_Events'); if (!ev.length) return;
    var today = today_(), byDay = {};
    ev.forEach(function (e) { (byDay[e.date] = byDay[e.date] || []).push(e); });
    var keep = readAll_('AnalyticsDaily').filter(function (r) { return !byDay[r.date]; }).map(clean_);
    Object.keys(byDay).forEach(function (day) {
      var groups = {}, all = { date: day, path: '(all)', source: '(all)', campaign: '', device: '(all)', views: 0, visitors: {}, landings: 0, submits: 0, calls: 0, emails: 0 };
      byDay[day].forEach(function (e) {
        var k = [e.path, e.source, e.campaign, e.device].join('|');
        var g = groups[k] = groups[k] || { date: day, path: e.path, source: e.source, campaign: e.campaign, device: e.device, views: 0, visitors: {}, landings: 0, submits: 0, calls: 0, emails: 0 };
        [g, all].forEach(function (x) {
          if (e.type === 'pv') { x.views++; if (e.visitor) x.visitors[e.visitor] = 1; if (e.landing === '1') x.landings++; }
          if (e.type === 'submit') x.submits++;
          if (e.type === 'call') x.calls++;
          if (e.type === 'email') x.emails++;
        });
      });
      Object.keys(groups).map(function (k) { return groups[k]; }).concat([all]).forEach(function (g) { g.visitors = Object.keys(g.visitors).length; keep.push(g); });
    });
    keep.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    replaceAll_('AnalyticsDaily', keep);
    var left = ev.filter(function (e) { return e.date >= today; }).map(clean_);
    if (left.length !== ev.length) replaceAll_('_Events', left);
    props_().setProperty('an_last', String(Date.now()));
  });
  CacheService.getScriptCache().remove('an_sum');
}

function analyticsSummary_(days) {
  days = [7, 30, 90, 365].indexOf(days) > -1 ? days : 30;
  if (Date.now() - Number(props_().getProperty('an_last') || 0) > 10 * 60e3) { try { aggregateAnalytics(); } catch (e) {} }
  var cache = CacheService.getScriptCache(), cached = cache.get('an_sum'), all = cached ? JSON.parse(cached) : {};
  if (all[days]) return all[days];
  var tz = CONFIG.TIME_ZONE, start = new Date(Date.now() - (days - 1) * 864e5), from = Utilities.formatDate(start, tz, 'yyyy-MM-dd');
  var dates = []; for (var d = 0; d < days; d++) dates.push(Utilities.formatDate(new Date(start.getTime() + d * 864e5), tz, 'yyyy-MM-dd'));
  var zero = function () { var o = {}; dates.forEach(function (x) { o[x] = 0; }); return o; };
  var tot = { views: 0, visitors: 0, landings: 0, submits: 0, calls: 0, emails: 0 }, views = zero(), visitors = zero(), pages = {}, landings = {}, sources = {}, campaigns = {}, devices = {};
  readAll_('AnalyticsDaily').forEach(function (r) {
    if (r.date < from) return;
    var n = function (k) { return parseInt(r[k], 10) || 0; };
    if (r.path === '(all)') {
      Object.keys(tot).forEach(function (k) { tot[k] += n(k); });
      if (views[r.date] !== undefined) { views[r.date] += n('views'); visitors[r.date] += n('visitors'); }
      return;
    }
    pages[r.path] = (pages[r.path] || 0) + n('views');
    if (n('landings')) landings[r.path] = (landings[r.path] || 0) + n('landings');
    sources[r.source] = (sources[r.source] || 0) + n('landings');
    if (r.campaign) campaigns[r.campaign] = (campaigns[r.campaign] || 0) + n('landings') + n('submits');
    devices[r.device] = (devices[r.device] || 0) + n('views');
  });
  var leads = zero(), leadSources = {};
  readAll_('Records').forEach(function (r) {
    var day = dayOf_(r.submittedAt);
    if (leads[day] === undefined || r.formType === 'manual' || r.formType === 'consent') return;
    leads[day]++; leadSources[r.source || 'direct'] = (leadSources[r.source || 'direct'] || 0) + 1;
  });
  var top = function (o, n) { return Object.keys(o).map(function (k) { return [k, o[k]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, n || 10); };
  var series = function (o) { return dates.map(function (x) { return [x, o[x]]; }); };
  var totalLeads = dates.reduce(function (a, x) { return a + leads[x]; }, 0);
  var out = { days: days, totals: tot, leads: totalLeads, conversionRate: tot.visitors ? Math.round(totalLeads / tot.visitors * 1000) / 10 : 0,
    views: series(views), visitors: series(visitors), leadsByDay: series(leads), topPages: top(pages), landingPages: top(landings), sources: top(sources),
    campaigns: top(campaigns), devices: top(devices), leadSources: top(leadSources) };
  all[days] = out;
  try { cache.put('an_sum', JSON.stringify(all), 300); } catch (e) {}
  return out;
}

/* =====================================================================================
 * Scheduled jobs
 * ===================================================================================== */
function setupTriggers() {
  var mine = ['hourlyJobs', 'weeklyBackup', 'nightlyCleanup', 'aggregateAnalytics', 'dailySummary'];
  ScriptApp.getProjectTriggers().forEach(function (t) { if (mine.indexOf(t.getHandlerFunction()) > -1) ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('hourlyJobs').timeBased().everyHours(1).create();          // sends the daily summary at the hour chosen in Settings
  ScriptApp.newTrigger('aggregateAnalytics').timeBased().everyMinutes(30).create();
  ScriptApp.newTrigger('nightlyCleanup').timeBased().everyDays(1).atHour(3).inTimezone(CONFIG.TIME_ZONE).create();
  ScriptApp.newTrigger('weeklyBackup').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(2).inTimezone(CONFIG.TIME_ZONE).create();
  Logger.log('Triggers installed: hourlyJobs, aggregateAnalytics, nightlyCleanup, weeklyBackup.');
}

function hourlyJobs() {
  var s = settings_(), hour = parseInt(Utilities.formatDate(new Date(), CONFIG.TIME_ZONE, 'H'), 10);
  if (s.dailySummary && hour === Number(s.summaryHour)) dailySummary();
}

// force = true sends even if today's summary already went out (used by sendTestSummary)
function dailySummary(force) {
  var p = props_(), today = today_();
  if (force !== true && p.getProperty('summary_sent') === today) return;   // never twice a day
  var s = settings_(), to = (s.notifyEmails || []).filter(validEmail_); if (!to.length) return;
  var recs = readAll_('Records').filter(function (r) { return r.archived !== 'true'; }), since = Date.now() - 864e5;
  var fresh = recs.filter(function (r) { return new Date(r.submittedAt).getTime() > since && r.formType !== 'manual' && r.formType !== 'consent'; });
  var waiting = recs.filter(function (r) { return r.status === CONFIG.STAGES[0]; });
  var tasks = readAll_('Tasks').filter(function (t) { return t.status !== 'Done'; });
  var overdue = tasks.filter(function (t) { return t.due && t.due < today; }), dueToday = tasks.filter(function (t) { return t.due === today; });
  var booked = recs.filter(function (r) { return r.appointmentAt && dayOf_(r.appointmentAt) === today && CONFIG.CONFIRMED_STAGES.indexOf(r.status) > -1; });
  var li = function (r) { return '<li style="margin:0 0 6px"><a href="' + esc_(adminLink_(r.id)) + '" style="color:' + CONFIG.COLORS.pinkDark + '">' + esc_(r.fullName) + '</a> – ' + esc_(r.service) + ' · ' + esc_(fmt_(r.submittedAt)) + '</li>'; };
  var tli = function (t) { return '<li style="margin:0 0 6px">' + esc_(unsafe_(t.title)) + (t.due ? ' – due ' + esc_(t.due) : '') + (t.assignee ? ' · ' + esc_(t.assignee) : '') + '</li>'; };
  var sec = function (h, list, f) { return list.length ? '<h3 style="margin:18px 0 8px;font-size:16px">' + h + '</h3><ul style="padding-left:18px;margin:0">' + list.slice(0, 25).map(f).join('') + '</ul>' : ''; };
  var html = shell_('Daily summary – ' + fmt_(new Date().toISOString(), false),
    '<p style="line-height:1.6"><b>' + fresh.length + '</b> new in the last 24 hours · <b>' + waiting.length + '</b> waiting in New Request · <b>' + overdue.length + '</b> overdue tasks · <b>' + booked.length + '</b> confirmed appointments today</p>' +
    sec('New requests', fresh, li) + sec('Overdue tasks', overdue, tli) + sec('Tasks due today', dueToday, tli) +
    '<p style="margin:22px 0 16px">' + button_(adminLink_(), 'Open the CRM') + '</p>');
  var text = 'Daily summary\n' + fresh.length + ' new, ' + waiting.length + ' waiting, ' + overdue.length + ' overdue tasks, ' + booked.length + ' confirmed today\n\n' +
    fresh.map(function (r) { return '- ' + r.fullName + ' (' + r.service + ')'; }).join('\n') + '\n\n' + adminLink_();
  send_({ to: to.join(','), subject: CONFIG.BUSINESS_NAME + ' – daily CRM summary', htmlBody: html, body: text });
  if (force !== true) p.setProperty('summary_sent', today);
}

function weeklyBackup() {
  var it = DriveApp.getFoldersByName(CONFIG.BACKUP_FOLDER), folder = it.hasNext() ? it.next() : DriveApp.createFolder(CONFIG.BACKUP_FOLDER);
  var name = 'Bellezza CRM backup ' + today_();
  var dupe = folder.getFilesByName(name); if (dupe.hasNext()) return;     // already backed up today
  DriveApp.getFileById(ss_().getId()).makeCopy(name, folder);
  var copies = [], files = folder.getFiles(); while (files.hasNext()) copies.push(files.next());
  copies.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); }).slice(CONFIG.BACKUPS_KEPT).forEach(function (f) { f.setTrashed(true); });
  audit_('system', 'weeklyBackup', name, 'ok');
}

function nightlyCleanup() {
  var p = props_(), all = p.getProperties(), n = 0;
  Object.keys(all).forEach(function (k) {
    if (!/^(sess_|link_|rl_)/.test(k)) return;
    try { var o = JSON.parse(all[k]); if ((o.exp && Date.now() > o.exp) || (o.t !== undefined && Date.now() - o.t > 3600e3)) { p.deleteProperty(k); n++; } } catch (e) { p.deleteProperty(k); n++; }
  });
  aggregateAnalytics();
  var aCut = Utilities.formatDate(new Date(Date.now() - CONFIG.ANALYTICS_KEEP_DAYS * 864e5), CONFIG.TIME_ZONE, 'yyyy-MM-dd');
  var lCut = new Date(Date.now() - CONFIG.AUDIT_KEEP_DAYS * 864e5).toISOString();
  var qCut = new Date(Date.now() - 90 * 864e5).toISOString();
  withLock_(function () {
    var an = readAll_('AnalyticsDaily'), keep = an.filter(function (r) { return r.date >= aCut; });
    if (keep.length !== an.length) replaceAll_('AnalyticsDaily', keep.map(clean_));
    deleteRows_('Audit', readAll_('Audit').filter(function (r) { return r.at < lCut; }).map(function (r) { return r._row; }));
    deleteRows_('Quarantine', readAll_('Quarantine').filter(function (r) { return r.createdAt < qCut; }).map(function (r) { return r._row; }));
    var ev = readAll_('_Events'), old = ev.filter(function (e) { return e.date < aCut; });
    if (old.length) deleteRows_('_Events', old.map(function (e) { return e._row; }));
  });
  Logger.log('Cleanup: removed ' + n + ' expired sign-in entries.');
}

/* =====================================================================================
 * Helpers to run from the editor
 * ===================================================================================== */
function sendTestNotification() {
  var rec = { id: 'TEST', formType: 'full', fullName: 'Test Client', phone: '(732) 555-0100', email: CONFIG.BUSINESS_EMAIL, service: 'Hybrid set', clientStatus: 'New client',
    preferredDays: 'Tue, Thu', preferredTime: 'Morning', message: 'This is a test from the CRM.', submittedAt: now_(), page: '/contact', source: 'direct', duplicateOf: '' };
  var st = settings_();
  var to = (st.notifyEmails || []).filter(validEmail_);
  if (!to.length) throw new Error('No notification email in Settings.');
  var save = logAct_; logAct_ = function () {};
  try { notifyTeam_(rec, st); confirmClient_(rec, { clientConfirmation: true }); } finally { logAct_ = save; }
  Logger.log('Test notification sent to ' + to.join(', ') + ' and a test confirmation to ' + rec.email);
}
function sendTestSignInLink() {
  var owner = readAll_('Team').filter(function (m) { return m.role === 'Owner' && m.active !== 'false'; })[0];
  if (!owner) throw new Error('No active Owner on the Team sheet.');
  resetSignInLimits();
  Logger.log(JSON.stringify(requestLink_({ email: owner.email, origin: CONFIG.WEBSITE_URL, remember: false })) + ' – sign-in link sent to ' + owner.email);
}
function sendTestSummary() { dailySummary(true); Logger.log('Summary sent.'); }
function resetSignInLimits() { var p = props_(), all = p.getProperties(), n = 0; Object.keys(all).forEach(function (k) { if (k.indexOf('rl_') === 0) { p.deleteProperty(k); n++; } }); Logger.log('Cleared ' + n + ' sign-in limits.'); }
function signOutEverywhere() { Logger.log('Signed out ' + clearSessions_() + ' session(s).'); }
// Shows exactly what the script reads from the Team tab (hidden spaces and wrong columns show up here).
function checkTeam() {
  var sh = sheet_('Team');
  Logger.log('Team columns: ' + JSON.stringify(headers_(sh)));
  readAll_('Team').forEach(function (m) {
    Logger.log('row ' + m._row + ': email=' + JSON.stringify(m.email) + ' role=' + JSON.stringify(m.role) + ' active=' + JSON.stringify(m.active) +
      (validEmail_(normEmail_(m.email)) ? (isActive_(m.active) ? '  -> can sign in as ' + normEmail_(m.email) : '  -> inactive') : '  -> NOT a valid email in the email column'));
  });
}
function showSecrets() { var p = props_(); Logger.log('CRM_API_SECRET = ' + p.getProperty('CRM_API_SECRET') + '\nCOLLECT_SECRET = ' + p.getProperty('COLLECT_SECRET')); }
