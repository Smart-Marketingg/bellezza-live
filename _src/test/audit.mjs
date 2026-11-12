// Usage: node phone-audit.mjs <url>   — iPhone-like audit: 390x844 @3x, iPhone UA, cache off.
// Reports page length in screens, KB on open vs after scrolling to the end, tap targets <44px,
// inputs <16px, images downloaded much larger than needed, and each main section's height.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
const url = process.argv[2];
const [VW, VH, DPR] = (process.argv[3] || '390,844,3').split(',').map(Number);
const MOBILE = VW < 768;
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const port = 9700 + Math.floor(Math.random() * 200);
const prof = mkdtempSync(tmpdir() + '/bz-');
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--hide-scrollbars', '--mute-audio', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, id = 0; const pend = new Map(); const bytes = new Map(); const types = new Map(); const errs = [];
const send = (m, p = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method: m, params: p })); });
const ev = async e => (await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true })).result?.result?.value;
try {
  let wsu; for (let i = 0; i < 60 && !wsu; i++) { try { wsu = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page')?.webSocketDebuggerUrl; } catch {} if (!wsu) await sleep(250); }
  ws = new WebSocket(wsu); await new Promise(r => ws.addEventListener('open', r, { once: true }));
  ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
    else if (m.method === 'Network.responseReceived') types.set(m.params.requestId, m.params.response.url);
    else if (m.method === 'Network.loadingFinished') bytes.set(m.params.requestId, m.params.encodedDataLength);
    else if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); });
  await send('Network.enable'); await send('Runtime.enable'); await send('Page.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
  if (MOBILE) await send('Network.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__lcp=0;window.__cls=0;new PerformanceObserver(l=>{for(const e of l.getEntries())window.__lcp=e.startTime, window.__lcpEl=(e.element&&(e.element.currentSrc||e.element.tagName))||''}).observe({type:'largest-contentful-paint',buffered:true});new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__cls+=e.value}).observe({type:'layout-shift',buffered:true});` });
  await send('Emulation.setDeviceMetricsOverride', { width: VW, height: VH, deviceScaleFactor: DPR, mobile: MOBILE });
  if (MOBILE) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await send('Page.navigate', { url }); await sleep(5000);
  const sum = () => { let t = 0, v = 0, i = 0; for (const [k, b] of bytes) { const u = types.get(k) || ''; t += b; if (/\.mp4/.test(u)) v += b; if (/\.(webp|avif|jpg|png)/.test(u)) i += b; } return { total: Math.round(t / 1024), video: Math.round(v / 1024), images: Math.round(i / 1024) }; };
  const open = sum(); const perf = await ev('({lcp: Math.round(window.__lcp), lcpEl: String(window.__lcpEl).split("/").pop(), cls: +window.__cls.toFixed(3)})'); const openList = [...bytes].map(([k, b]) => [(types.get(k) || '').split('/').pop().slice(0, 48), Math.round(b / 1024)]).filter(x => x[1] > 20).sort((a, b) => b[1] - a[1]).slice(0, 10);
  await ev(`(async () => { const H = document.documentElement.scrollHeight; for (let y = 0; y < H; y += 400) { scrollTo({top: y, behavior: 'instant'}); await new Promise(r => setTimeout(r, 120)); } })()`);
  await sleep(2500);
  const end = sum();
  const info = await ev(`(() => {
    const d = document.documentElement, vis = el => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
    const small = [...document.querySelectorAll('a, button, summary, select, input:not([type=hidden]):not(.hp):not(.dial__range)')].filter(vis).filter(el => { const r = el.getBoundingClientRect(); return (r.height < 44 || r.width < 44) && !el.closest('p, li p, .a'); }).map(el => el.tagName + ' ' + Math.round(el.getBoundingClientRect().width) + 'x' + Math.round(el.getBoundingClientRect().height) + ' "' + (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 26) + '"');
    const tinyInput = [...document.querySelectorAll('input, select, textarea')].filter(vis).filter(el => parseFloat(getComputedStyle(el).fontSize) < 16).map(el => el.name);
    const big = [...document.images].filter(i => i.currentSrc && vis(i)).map(i => { const need = i.getBoundingClientRect().width * ${DPR}; return [i.currentSrc.split('/').pop(), i.naturalWidth, Math.round(need)]; }).filter(x => x[1] > x[2] * 1.6 && x[2] > 0);
    const hiddenDl = [...document.images].filter(i => !vis(i) && i.complete && i.naturalWidth > 0).map(i => i.currentSrc.split('/').pop());
    const secs = [...document.querySelectorAll('main > section, footer.ft')].map(s => (s.id || s.className.split(' ')[0]) + ' ' + Math.round(s.getBoundingClientRect().height));
    const smallText = [...document.querySelectorAll('p, li, span, a, td, th, small')].filter(vis).filter(el => el.childElementCount === 0 && el.textContent.trim().length > 3 && parseFloat(getComputedStyle(el).fontSize) < 12).length;
    return { H: d.scrollHeight, screens: (d.scrollHeight / ${VH}).toFixed(1), sw: d.scrollWidth, small: [...new Set(small)].slice(0, 16), tinyInput, big: big.slice(0, 8), hiddenDl: hiddenDl.slice(0, 10), secs, smallText };
  })()`);
  const clsEnd = await ev('+window.__cls.toFixed(3)');
  console.log(JSON.stringify({ url, perf, clsEnd, open, openList, afterScroll: end, ...info, errors: errs }, null, 1));
} finally { try { ws?.close(); } catch {} chrome.kill('SIGKILL'); await new Promise(r => setTimeout(r, 400)); try { rmSync(prof, { recursive: true, force: true }); } catch {} }
