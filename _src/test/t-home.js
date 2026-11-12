// Interaction test for the homepage. Run: node _src/test/interact.mjs http://127.0.0.1:8796/ 1440,900 _src/test/t-home.js [shot.jpg]
const sleep = ms => new Promise(r => setTimeout(r, ms));
const out = {};
const $ = s => document.querySelector(s);
const txt = s => ($(s) || {}).textContent;
// 1. Find your set: default hybrid / natural
out.default = [txt('[data-set-price]'), ...[1, 2, 3].map(i => txt(`[data-fill="${i}"]`)), txt('[data-set-count]')].join(' ');
// 2. volume + full coverage
$('input[name="look"][value="volume"]').click(); $('input[name="cov"][value="full"]').click();
await sleep(700);
out.volumeFull = [txt('[data-set-price]'), ...[1, 2, 3].map(i => txt(`[data-fill="${i}"]`)), txt('[data-set-count]')].join(' ');
out.text = txt('[data-set-text]').slice(0, 40);
out.cta = txt('[data-set-cta]');
// 3. classic natural must match the site's $198 / 63 / 73 / 83
$('input[name="look"][value="classic"]').click(); $('input[name="cov"][value="natural"]').click();
await sleep(700);
out.classicNatural = [txt('[data-set-price]'), ...[1, 2, 3].map(i => txt(`[data-fill="${i}"]`))].join(' ');
// 4. fill clock: 18 days -> week 3, 25 -> past week 3
const r = $('[data-days]');
r.value = 18; r.dispatchEvent(new Event('input', { bubbles: true })); await sleep(100);
out.day18 = txt('[data-clock-out]'); out.now = [...document.querySelectorAll('.board__fills li')].map(li => li.classList.contains('is-now') ? 'X' : '-').join('');
out.shedOff18 = document.querySelectorAll('.shed__lashes path.off').length + '/' + document.querySelectorAll('.shed__lashes path').length;
out.cta18 = txt('[data-set-cta]') + ' | ' + $('[data-set-cta]').getAttribute('data-note');
r.value = 25; r.dispatchEvent(new Event('input', { bubbles: true })); await sleep(100);
out.day25 = txt('[data-clock-out]').slice(0, 80);
// 5. clicking the CTA pre-fills the form
$('[data-set-cta]').click(); await sleep(400);
out.prefill = $('[data-service-select]').value + ' | ' + $('textarea[name="notes"]').value;
// 6. services: open Facials updates the stage figure
const fac = document.querySelector('[data-svc="skin"]');
fac.open = true; fac.dispatchEvent(new Event('toggle')); await sleep(200);
out.svcOpen = [...document.querySelectorAll('[data-svc]')].filter(d => d.open).map(d => d.dataset.svc).join(',');
out.figOn = (document.querySelector('[data-fig][data-on]') || {}).dataset?.fig;
// 7. form: empty submit warns, valid submit shows preview message (local server has no /api/request)
const f = $('[data-form]');
f.querySelector('[name=name]').value = ''; f.requestSubmit(); await sleep(150);
out.emptyMsg = txt('[data-form-msg]');
f.querySelector('[name=name]').value = 'Test Person'; f.querySelector('[name=phone]').value = '732 555 0100';
f.querySelector('input[name=client][value="New client"]').checked = true;
f.requestSubmit(); await sleep(1200);
out.sendMsg = txt('[data-form-msg]').slice(0, 70);
out.mailto = !!f.querySelector('[data-form-msg] a[href^="mailto:"]');
// 8. hours + header + layout
out.open = txt('[data-open-now]');
out.today = txt('.hours li.is-today');
scrollTo({ top: 2000, behavior: 'instant' }); dispatchEvent(new Event('scroll')); await sleep(300);
out.hdSolid = $('[data-hd]').classList.contains('is-solid');
out.overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
out.h1 = document.querySelectorAll('h1').length;
out.small = [...document.querySelectorAll('a,button,summary,label.opt,.chip,.seg label')].filter(el => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 && (b.height < 44) && getComputedStyle(el).visibility !== 'hidden' && !el.closest('.ft__base,.lede,.tm__academy,.fine,.form__msg'); }).map(el => (el.className || el.tagName) + ':' + Math.round(el.getBoundingClientRect().height)).slice(0, 10);
// 9. films
scrollTo({ top: 0, behavior: 'instant' }); dispatchEvent(new Event('scroll')); await sleep(3500);
out.films = [...document.querySelectorAll('[data-film] video')].map(v => (getComputedStyle(v.closest('[data-film]')).display === 'none' || getComputedStyle(v.closest('.hero__panels') || v.parentNode).display === 'none' ? 'hidden ' : '') + (v.paused ? 'paused ' : 'playing ') + (v.currentSrc || 'nosrc').split('/').pop());
return out;
