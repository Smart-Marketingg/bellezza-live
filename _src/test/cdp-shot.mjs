// Usage: node cdp-shot.mjs <url> <outPrefix> [widths=390,880,1440] [--full]
// Full-page screenshots via the DevTools protocol (no 500px headless limit), plus overflow / image / console checks.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
const [url, out, widthsArg = '390,880,1440'] = process.argv.slice(2);
const widths = widthsArg.split(',').map(Number);
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const port = 9300 + Math.floor(Math.random() * 400);
const prof = mkdtempSync(tmpdir() + '/cdp-');
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--hide-scrollbars', '--mute-audio', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, id = 0; const pending = new Map(); const logs = [];
async function connect() {
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(`http://127.0.0.1:${port}/json/list`); const t = (await r.json()).find(x => x.type === 'page'); if (t) return t.webSocketDebuggerUrl; } catch {}
    await sleep(250);
  }
  throw new Error('no chrome');
}
const send = (method, params = {}) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const evaluate = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result?.result?.value;
const KILL = (h, w = 1440) => `(() => { const s = document.createElement('style'); s.textContent = '*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}.rv-in{opacity:1!important;translate:none!important;animation:none!important}.room{height:auto!important}.room__pin{position:relative!important;height:auto!important}.room__track{width:auto!important}.space__img{height:auto!important;aspect-ratio:4/5!important}.space--wide .space__img{aspect-ratio:3/2!important}.hdr,.hd{position:absolute!important}.dock{display:none!important}.hero{min-height:${h}px!important}.hero__grid{min-height:${h-104}px!important}.phero{min-height:${Math.round(h*.62)}px!important}.hero h1 .ln>span{clip-path:none!important}.reel--phone .phone-film{height:${Math.round(Math.min(w*1.18,h*.74))}px!important}.nf{min-height:${h}px!important}'; document.head.appendChild(s); })()`;
try {
  ws = new WebSocket(await connect());
  await new Promise(r => ws.addEventListener('open', r, { once: true }));
  ws.addEventListener('message', ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') logs.push('EXC ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text)); else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) logs.push(m.params.type + ' ' + m.params.args.map(a => a.value || a.description).join(' ')); else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') logs.push('LOG ' + m.params.entry.text + ' ' + (m.params.entry.url || '')); });
  await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable'); await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
  for (const w of widths) {
    const mobile = w < 768, h = mobile ? 844 : (w < 1100 ? 1180 : (w >= 1900 ? 1080 : (w <= 1280 ? 800 : 900)));
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
    await send('Page.navigate', { url }); await sleep(2500);
    // scroll through so lazy images load
    await evaluate(`(async () => { const H = document.documentElement.scrollHeight; for (let y = 0; y < H; y += 500) { scrollTo({top: y, behavior: 'instant'}); await new Promise(r => setTimeout(r, 70)); } scrollTo({top: 0, behavior: 'instant'}); })()`);
    await sleep(800);
    const info = await evaluate(`(() => { const d = document.documentElement; const imgs = [...document.images].filter(i => i.complete && i.naturalWidth === 0 && i.getAttribute('src')).map(i => i.currentSrc || i.src); const wide = [...document.querySelectorAll('body *')].filter(e => { const r = e.getBoundingClientRect(); return r.right > d.clientWidth + 1 && getComputedStyle(e).position !== 'fixed' && !e.closest('.snap,.days,.mtabs__row,.room__track,.truckbar,.clients,.ft__lemon,.story__lemon,.pagehead__lemon'); }).slice(0, 6).map(e => e.tagName + '.' + [...e.classList].join('.') + ' ' + Math.round(e.getBoundingClientRect().right)); return { sw: d.scrollWidth, cw: d.clientWidth, H: d.scrollHeight, broken: imgs, wide, sections: [...document.querySelectorAll('main > section, main > header')].map(s => (s.id || s.className.split(' ')[0]) + ':' + Math.round(s.getBoundingClientRect().height)) }; })()`);
    console.log(`\n=== ${w}px  scrollWidth ${info.sw} / clientWidth ${info.cw}  height ${info.H}`);
    console.log('sections', info.sections.join('  '));
    if (info.broken.length) console.log('BROKEN', info.broken);
    if (info.wide.length) console.log('WIDE', info.wide);
    if (process.argv.includes('--full')) {
      const top = await send('Page.captureScreenshot', { format: 'jpeg', quality: 72 });
      writeFileSync(`${out}-${w}-top.jpg`, Buffer.from(top.result.data, 'base64'));
      await evaluate(KILL(h, w)); await sleep(400);
      const H = await evaluate('document.documentElement.scrollHeight');
      await send('Emulation.setDeviceMetricsOverride', { width: w, height: Math.min(H, 16000), deviceScaleFactor: 1, mobile });
      await sleep(900);
      const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 70, captureBeyondViewport: false });
      writeFileSync(`${out}-${w}.jpg`, Buffer.from(shot.result.data, 'base64'));
    }
  }
  console.log('\nconsole:', logs.length ? logs.join('\n') : 'clean');
} finally { try { ws?.close(); } catch {} chrome.kill('SIGKILL'); await new Promise(r => setTimeout(r, 400)); try { rmSync(prof, { recursive: true, force: true }); } catch {} }
