// A small stand-in for the Google Apps Script services Code.gs uses, so the real back end can run under Node
// in tests (tests/crm-backend.test.js) and behind the local test server (tests/crm/gas-server.mjs).
import vm from 'node:vm';
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';

const CODE = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../crm/apps-script/Code.gs');

class Range {
  constructor(sh, r, c, nr = 1, nc = 1) { Object.assign(this, { sh, r, c, nr, nc }); }
  getValues() { const out = []; for (let i = 0; i < this.nr; i++) { const row = this.sh.rows[this.r - 1 + i] || []; const o = []; for (let j = 0; j < this.nc; j++) o.push(row[this.c - 1 + j] ?? ''); out.push(o); } return out; }
  getDisplayValues() { return this.getValues().map((r) => r.map((v) => String(v))); }
  setValues(vals) {
    if (vals.length !== this.nr || vals.some((r) => r.length !== this.nc)) throw new Error(`setValues: range is ${this.nr}x${this.nc}, data is ${vals.length}x${vals[0] && vals[0].length}`);
    vals.forEach((row, i) => { const ri = this.r - 1 + i; while (this.sh.rows.length <= ri) this.sh.rows.push([]); row.forEach((v, j) => { this.sh.rows[ri][this.c - 1 + j] = String(v); }); });
    this.sh.maxRows = Math.max(this.sh.maxRows, this.r - 1 + this.nr);
    return this;
  }
  setValue(v) { return this.setValues([[v]]); }
  clearContent() { for (let i = 0; i < this.nr; i++) { const row = this.sh.rows[this.r - 1 + i]; if (row) for (let j = 0; j < this.nc; j++) row[this.c - 1 + j] = ''; } return this; }
  setNumberFormat() { return this; } setFontWeight() { return this; }
  setDataValidation(rule) { this.sh.validation[this.c] = rule; return this; }
}
class Sheet {
  constructor(name) { this.name = name; this.rows = []; this.maxRows = 1000; this.maxCols = 26; this.validation = {}; this.hidden = false; }
  getName() { return this.name; }
  getLastRow() { for (let i = this.rows.length - 1; i >= 0; i--) if ((this.rows[i] || []).some((v) => v !== '' && v != null)) return i + 1; return 0; }
  getLastColumn() { let m = 0; this.rows.forEach((r) => (r || []).forEach((v, j) => { if (v !== '' && v != null) m = Math.max(m, j + 1); })); return m; }
  getMaxRows() { return this.maxRows; } getMaxColumns() { return this.maxCols; }
  getRange(r, c, nr, nc) { if (r < 1 || c < 1) throw new Error('bad range'); return new Range(this, r, c, nr, nc); }
  insertRowsAfter(after, n) { this.maxRows += n; }
  deleteRow(r) { this.rows.splice(r - 1, 1); this.maxRows--; }
  deleteRows(r, n) { this.rows.splice(r - 1, n); this.maxRows -= n; }
  setFrozenRows() {} hideSheet() { this.hidden = true; }
}
class Spreadsheet {
  constructor() { this.sheets = [new Sheet('Sheet1')]; }
  getId() { return 'sheet-test-id'; }
  getSheetByName(n) { return this.sheets.find((s) => s.name === n) || null; }
  insertSheet(n) { const s = new Sheet(n); this.sheets.push(s); return s; }
  getSheets() { return this.sheets.slice(); }
  deleteSheet(s) { this.sheets = this.sheets.filter((x) => x !== s); }
}

function formatDate(date, tz, pattern) {
  const d = new Date(date);
  const parts = {}; new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false, weekday: 'short' }).formatToParts(d).forEach((p) => { parts[p.type] = p.value; });
  const H = Number(parts.hour) % 24, h12 = H % 12 || 12, mon = new Intl.DateTimeFormat('en-US', { timeZone: tz, month: 'short' }).format(d);
  return pattern.replace(/yyyy|yy|MMM|MM|dd|d|EEE|HH|H|h|mm|a/g, (t) => ({ yyyy: parts.year, yy: parts.year.slice(2), MMM: mon, MM: parts.month, dd: parts.day, d: String(Number(parts.day)), EEE: parts.weekday, HH: String(H).padStart(2, '0'), H: String(H), h: String(h12), mm: parts.minute, a: H < 12 ? 'AM' : 'PM' }[t]));
}

export function createGas({ props = {} } = {}) {
  let fileSeq = 0; const byId = {};
  const ss = new Spreadsheet();
  const store = Object.assign({}, props);
  const cache = new Map();
  const mails = [], logs = [], triggers = [];
  const folders = [];
  const ctx = {
    console,
    Logger: { log: (m) => logs.push(String(m)) },
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ss, openById: () => ss,
      newDataValidation: () => { const b = { requireValueInList: (l) => { b.list = l; return b; }, setAllowInvalid: () => b, build: () => ({ list: b.list }) }; return b; }
    },
    PropertiesService: { getScriptProperties: () => ({
      getProperty: (k) => (k in store ? store[k] : null), setProperty: (k, v) => { store[k] = String(v); }, deleteProperty: (k) => { delete store[k]; }, getProperties: () => Object.assign({}, store)
    }) },
    CacheService: { getScriptCache: () => ({
      get: (k) => { const e = cache.get(k); if (!e) return null; if (e.exp < Date.now()) { cache.delete(k); return null; } return e.v; },
      put: (k, v, ttl = 600) => { cache.set(k, { v: String(v), exp: Date.now() + ttl * 1000 }); }, remove: (k) => { cache.delete(k); }
    }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, waitLock: () => {}, releaseLock: () => {} }) },
    Utilities: {
      formatDate, getUuid: () => crypto.randomUUID(),
      DigestAlgorithm: { SHA_256: 'sha256' },
      computeDigest: (alg, s) => Array.from(crypto.createHash('sha256').update(String(s), 'utf8').digest()),
      base64EncodeWebSafe: (b) => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
      base64Encode: (b) => Buffer.from(b).toString('base64'), base64Decode: (s) => Array.from(Buffer.from(s, 'base64')),
      newBlob: (data, type, name) => ({ data, type, name, getAs() { return this; }, setName(n) { this.name = n; return this; } })
    },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ text: t, setMimeType() { return this; }, getContent() { return this.text; } }) },
    MailApp: { sendEmail: (m) => { mails.push(Object.assign({ at: new Date().toISOString() }, m, { inlineImages: undefined, attachments: undefined, attached: (m.attachments || []).length })); }, getRemainingDailyQuota: () => 100 },
    UrlFetchApp: { fetch: () => ({ getResponseCode: () => 404, getContent: () => [] }) },
    ScriptApp: {
      WeekDay: { SUNDAY: 'SUNDAY' },
      getProjectTriggers: () => triggers.slice(), deleteTrigger: (t) => { triggers.splice(triggers.indexOf(t), 1); },
      newTrigger: (fn) => { const t = { fn, getHandlerFunction: () => fn }; const b = { timeBased: () => b, everyHours: () => b, everyMinutes: () => b, everyDays: () => b, atHour: () => b, inTimezone: () => b, onWeekDay: () => b, create: () => { triggers.push(t); return t; } }; return b; }
    },
    DriveApp: {
      getFoldersByName: (n) => { const f = folders.filter((x) => x.name === n); let i = 0; return { hasNext: () => i < f.length, next: () => f[i++] }; },
      createFolder: (n) => { const files = []; const f = { name: n, files, createFile: (blob) => { const x = { id: 'file-' + (++fileSeq), name: blob.name, trashed: false, getId() { return this.id; }, getBlob: () => ({ getBytes: () => blob.data }), setTrashed(v) { this.trashed = v; } }; files.push(x); byId[x.id] = x; return x; }, getFilesByName: (x) => { const l = files.filter((y) => y.name === x); let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; }, getFiles: () => { let i = 0; return { hasNext: () => i < files.length, next: () => files[i++] }; } }; folders.push(f); return f; },
      getFileById: (id) => byId[id] || ({ makeCopy: (name, folder) => { const f = { name, created: new Date(), getDateCreated() { return this.created; }, setTrashed() { folder.files.splice(folder.files.indexOf(f), 1); } }; folder.files.push(f); return f; } })
    }
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(CODE, 'utf8'), ctx, { filename: 'Code.gs' });
  const post = (body) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(body) } }).getContent());
  const sheet = (name) => ctx.readAll_(name).map((r) => { const o = Object.assign({}, r); delete o._row; return o; });
  return { ctx, ss, store, cache, mails, logs, triggers, folders, post, sheet };
}
