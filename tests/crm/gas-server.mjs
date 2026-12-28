// Local stand-in for the deployed Apps Script web app: runs the real Code.gs (via gas-mock.mjs) over HTTP.
//   node tests/crm/gas-server.mjs [port] [allowedOrigin]
// Then point the site at it, e.g. wrangler pages dev dist --binding GAS_URL=http://127.0.0.1:8790/exec ...
// Test helpers (never part of the real back end): GET /__state, /__mail, /__run?fn=aggregateAnalytics, POST /__team
import http from 'node:http';
import { createGas } from './gas-mock.mjs';

const port = Number(process.argv[2] || 8790);
const origin = process.argv[3] || 'http://127.0.0.1:8788';
const g = createGas({ props: { EXTRA_ORIGINS: origin, CRM_API_SECRET: process.env.CRM_API_SECRET || 'test-crm-secret-0123456789abcdef0123456789abcdef', COLLECT_SECRET: process.env.COLLECT_SECRET || 'test-collect-secret-0123456789abcdef0123456789ab' } });
g.ctx.setup();
g.ctx.append_('Team', { email: 'manager@example.com', name: 'Mona Manager', role: 'Manager', active: 'true', addedAt: new Date().toISOString(), lastLoginAt: '' });

const send = (res, code, body, type = 'application/json') => { res.writeHead(code, { 'Content-Type': type }); res.end(typeof body === 'string' ? body : JSON.stringify(body)); };
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  let body = '';
  req.on('data', (c) => { body += c; });
  req.on('end', () => {
    try {
      if (url.pathname === '/exec' && req.method === 'POST') return send(res, 200, g.ctx.doPost({ postData: { contents: body } }).getContent());
      if (url.pathname === '/exec') return send(res, 200, g.ctx.doGet({ parameter: Object.fromEntries(url.searchParams) }).getContent());
      if (url.pathname === '/__state') return send(res, 200, Object.fromEntries(['Records', 'Activity', 'Tasks', 'Templates', 'Settings', 'Team', 'Quarantine', 'Audit', 'AnalyticsDaily', '_Events'].map((n) => [n, g.sheet(n)])));
      if (url.pathname === '/__mail') return send(res, 200, g.mails);
      if (url.pathname === '/__run') { const out = g.ctx[url.searchParams.get('fn')](); return send(res, 200, { ok: true, out: out === undefined ? null : out }); }
      if (url.pathname === '/__clearlimits') { g.cache.clear(); return send(res, 200, { ok: true }); }
      return send(res, 404, { error: 'not found' });
    } catch (e) { return send(res, 500, { error: String(e.stack || e) }); }
  });
}).listen(port, '127.0.0.1', () => console.log(`Code.gs test server on http://127.0.0.1:${port}/exec (origin ${origin})`));
