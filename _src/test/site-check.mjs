// Usage: node site-check.mjs <base-url>
// Crawls every page in sitemap.xml: checks every internal link/asset returns 200 (no redirects followed),
// then loads each page at 375 / 880 / 1440 in headless Chrome and reports sideways overflow, broken images and JS errors.
import { spawn } from 'node:child_process';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
const base = process.argv[2].replace(/\/$/, '');
const sm = readFileSync(new URL('../../sitemap.xml', import.meta.url), 'utf8');
const pages = [...sm.matchAll(/<loc>https:\/\/www\.griptechflooring\.com([^<]*)<\/loc>/g)].map(m => m[1] || '/');
const sleep = ms => new Promise(r => setTimeout(r, ms));
// 1. links
const seen = new Map(); const bad = [];
for (const p of (process.env.SKIP_LINKS ? [] : pages)) {
  const html = await (await fetch(base + p)).text();
  for (const m of html.matchAll(/(?:href|src|poster|data-poster|data-peek)="(\/[^"#?]*)/g)) {
    const u = m[1]; if (seen.has(u)) continue;
    const r = await fetch(base + u, { method: 'GET', redirect: 'manual' }); seen.set(u, r.status);
    if (r.status !== 200) bad.push(`${r.status} ${u} (on ${p})`);
  }
  // data-inview / data-src film names
  for (const m of html.matchAll(/data-(?:inview|src)="([a-z0-9-]+)"/g)) {
    const u = `/assets/video/${m[1]}.mp4`; if (seen.has(u)) continue;
    const r = await fetch(base + u, { method: 'HEAD' }); seen.set(u, r.status); if (r.status !== 200) bad.push(`${r.status} ${u} (on ${p})`);
  }
}
console.log(`links: ${seen.size} checked, ${bad.length} bad`); bad.forEach(b => console.log('  BAD', b));
// 2. layout per width
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const port = 9500 + Math.floor(Math.random() * 200);
const prof = mkdtempSync(tmpdir() + '/bz-');
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--hide-scrollbars', '--mute-audio', 'about:blank'], { stdio: 'ignore' });
let ws, id = 0; const pend = new Map(); let errs = [];
const send = (method, params = {}) => new Promise(res => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
try {
  let wsUrl;
  for (let i = 0; i < 60 && !wsUrl; i++) { try { wsUrl = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(x => x.type === 'page')?.webSocketDebuggerUrl; } catch {} await sleep(250); }
  ws = new WebSocket(wsUrl); await new Promise(r => ws.addEventListener('open', r, { once: true }));
  ws.addEventListener('message', ev => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description?.split('\n')[0] || m.params.exceptionDetails.text); });
  await send('Runtime.enable'); await send('Page.enable');
  for (const w of [375, 880, 1440]) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: w < 768 ? 812 : 900, deviceScaleFactor: 1, mobile: w < 768 });
    for (const p of pages) {
      errs = [];
      await send('Page.navigate', { url: base + p }); await sleep(1600);
      const r = (await send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression: `(async () => { const H = document.documentElement.scrollHeight; for (let y = 0; y < H; y += 700) { scrollTo({top: y, behavior: 'instant'}); await new Promise(r => setTimeout(r, 40)); } await new Promise(r => setTimeout(r, 300)); const d = document.documentElement; const cw = d.clientWidth; const wide = [...document.querySelectorAll('body *')].filter(e => { const b = e.getBoundingClientRect(); return b.width && b.right > cw + 1 && getComputedStyle(e).position !== 'fixed' && !e.closest('.snap,.chips,.sys,.specs,.rv,.reel,.truckbar,.clients,.ftr__word,.table-wrap,.proj'); }).slice(0, 4).map(e => e.tagName + '.' + [...e.classList].join('.') + ':' + Math.round(e.getBoundingClientRect().right)); const broken = [...document.images].filter(i => i.complete && i.getAttribute('src') && i.naturalWidth === 0).map(i => i.getAttribute('src')); return { sw: d.scrollWidth, cw, H, wide, broken, h1: document.querySelectorAll('h1').length }; })()` })).result?.result?.value;
      const flag = (r.sw > r.cw || r.wide.length || r.broken.length || errs.length || r.h1 !== 1) ? '  <<' : '';
      if (flag || w === 375) console.log(`${w} ${p.padEnd(30)} ${(r.H / (w < 768 ? 812 : 900)).toFixed(1)} screens  h1=${r.h1} ${r.wide.join(' ')} ${r.broken.join(' ')} ${errs.join(' | ')}${flag}`);
    }
  }
} finally { try { ws?.close(); } catch {} chrome.kill('SIGKILL'); await new Promise(r => setTimeout(r, 400)); try { rmSync(prof, { recursive: true, force: true }); } catch {} }
