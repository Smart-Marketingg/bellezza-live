import { spawn } from 'node:child_process'; import { mkdtempSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os';
const [url, dims = '1440,900,2'] = process.argv.slice(2); const [W, H, D] = dims.split(',').map(Number);
const port = 9900 + Math.floor(Math.random() * 90);
const prof = mkdtempSync(tmpdir() + '/bz-');
const ch = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms)); let ws, id = 0; const p = new Map();
const send = (m, a = {}) => new Promise(r => { const i = ++id; p.set(i, r); ws.send(JSON.stringify({ id: i, method: m, params: a })); });
try {
  let u; for (let i = 0; i < 60 && !u; i++) { try { u = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page')?.webSocketDebuggerUrl; } catch {} if (!u) await sleep(250); }
  ws = new WebSocket(u); await new Promise(r => ws.addEventListener('open', r, { once: true })); ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && p.has(m.id)) { p.get(m.id)(m); p.delete(m.id); } });
  await send('Page.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: D, mobile: W < 768 });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__s=[];new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__s.push({v:+e.value.toFixed(4),t:Math.round(e.startTime),src:(e.sources||[]).map(s=>{const n=s.node;return n?(n.nodeName+'.'+(n.className&&n.className.baseVal===undefined?n.className:'')+' '+(n.textContent||'').trim().slice(0,30)+' '+JSON.stringify(s.previousRect)+'→'+JSON.stringify(s.currentRect)):'?'})})}).observe({type:'layout-shift',buffered:true});` });
  await send('Page.navigate', { url }); await sleep(5000);
  const r = await send('Runtime.evaluate', { expression: 'JSON.stringify(window.__s)', returnByValue: true });
  console.log(JSON.stringify(JSON.parse(r.result.result.value), null, 1).slice(0, 3000));
} finally { try { ws.close(); } catch {} ch.kill('SIGKILL'); await new Promise(r => setTimeout(r, 400)); try { rmSync(prof, { recursive: true, force: true }); } catch {} }
