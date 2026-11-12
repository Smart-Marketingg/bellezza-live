/* Bellezza homepage: header, menu sheet, hero films, Find your set, services stage, team dots, hours, form, dock.
   Every block checks its own elements, so the 404 page and future inner pages can share this file. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var money = function (n) { return '$' + Math.round(n).toLocaleString('en-US'); };

  /* ---------- header: solid after the hero, tucks away on the way down (phones) */
  var hd = $('[data-hd]'), hero = $('[data-hero]'), lastY = 0;
  function onScroll() {
    var y = window.scrollY || 0;
    if (hd) {
      var edge = hero ? hero.offsetHeight - 90 : 10;
      hd.classList.toggle('is-solid', y > edge || !hero);
      var tuck = window.innerWidth < 1100 && y > 420 && y > lastY + 4 && !document.body.classList.contains('menu-open');
      if (tuck) hd.classList.add('is-tucked'); else if (y < lastY - 4 || y < 420) hd.classList.remove('is-tucked');
    }
    lastY = y;
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- menu sheet (Popover API, with a fallback) */
  var sheet = $('#sheet');
  if (sheet) {
    var hasPop = typeof sheet.showPopover === 'function';
    var close = function () { if (hasPop) { try { sheet.hidePopover(); } catch (e) {} } else { sheet.classList.remove('is-open'); } };
    if (!hasPop) {
      sheet.hidden = true;
      $$('[popovertarget="sheet"]').forEach(function (b) {
        b.addEventListener('click', function () {
          var open = b.getAttribute('popovertargetaction') === 'hide' ? false : sheet.hidden;
          sheet.hidden = !open; sheet.classList.toggle('is-open', open);
        });
      });
    }
    sheet.addEventListener('toggle', function (e) { document.body.classList.toggle('menu-open', e.newState === 'open'); });
    $$('[data-close]', sheet).forEach(function (a) { a.addEventListener('click', function () { close(); if (!hasPop) sheet.hidden = true; }); });
  }

  /* ---------- hero films: one vertical film on phones, three panels from 900px. Poster first, film after load. */
  var films = $$('[data-film]');
  var toggle = $('[data-film-toggle]');
  var stored = null;
  try { stored = localStorage.getItem('bz-film'); } catch (e) {}
  var conn = navigator.connection || {};
  var skipFilm = reduce || conn.saveData || /(^|-)(2g|3g)$/.test(conn.effectiveType || '');
  var av1 = (function () { try { var v = document.createElement('video'); return !!v.canPlayType && v.canPlayType('video/mp4; codecs="av01.0.05M.08"') === 'probably'; } catch (e) { return false; } })();
  var paused = stored === 'off', heroIn = true, armed = false, wide = window.matchMedia('(min-width: 900px)');
  function activeVideos() {
    return films.filter(function (f) { return (f.getAttribute('data-film') === 'phone') !== wide.matches; }).map(function (f) { return $('video', f); });
  }
  function load(v) {
    if (v.getAttribute('src')) return;
    v.addEventListener('error', function onErr() { v.removeEventListener('error', onErr); if (v.src.indexOf('av1') > -1) { v.src = v.getAttribute('data-h264'); v.load(); run(); } });
    v.addEventListener('playing', function () { v.classList.add('is-on'); }, { once: true });
    v.src = av1 ? v.getAttribute('data-av1') : v.getAttribute('data-h264');
  }
  function run() {
    if (!armed) return;
    var vids = activeVideos();
    var go = heroIn && !paused && document.visibilityState === 'visible';
    vids.forEach(function (v, i) {
      if (!go) { if (!v.paused) v.pause(); return; }
      if (!v.getAttribute('src')) {
        // the centre panel first, the sides once it plays (they would compete for bandwidth)
        var start = function () {
          load(v);
          var off = parseFloat(v.parentNode.getAttribute('data-offset') || '0');
          if (off) v.addEventListener('loadedmetadata', function () { try { v.currentTime = off; } catch (e) {} }, { once: true });
          var p = v.play(); if (p && p.catch) p.catch(function () {});
        };
        if (vids.length > 1 && i !== 1) {
          var mid = vids[1], fired = false;
          var once = function () { if (fired) return; fired = true; start(); };
          mid.addEventListener('playing', once, { once: true }); setTimeout(once, 2500);
        } else start();
      } else if (v.paused) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
    });
    films.forEach(function (f) { var v = $('video', f); if (vids.indexOf(v) < 0 && !v.paused) v.pause(); });
  }
  if (films.length) {
    if (toggle) {
      toggle.setAttribute('aria-pressed', String(paused));
      toggle.setAttribute('aria-label', paused ? 'Play the background video' : 'Pause the background video');
      if (skipFilm) toggle.hidden = true;
      toggle.addEventListener('click', function () {
        paused = !paused;
        toggle.setAttribute('aria-pressed', String(paused));
        toggle.setAttribute('aria-label', paused ? 'Play the background video' : 'Pause the background video');
        try { localStorage.setItem('bz-film', paused ? 'off' : 'on'); } catch (e) {}
        run();
      });
    }
    if (!skipFilm) {
      var arm = function () { armed = true; run(); };
      var idle = function () { (window.requestIdleCallback || function (f) { setTimeout(f, 300); })(arm, { timeout: 1500 }); };
      if (document.readyState === 'complete') idle(); else window.addEventListener('load', idle);
      if ('IntersectionObserver' in window && hero) new IntersectionObserver(function (es) { heroIn = es[0].isIntersecting; run(); }, { threshold: 0.05 }).observe(hero);
      document.addEventListener('visibilitychange', run);
      if (wide.addEventListener) wide.addEventListener('change', run);
    }
  }

  /* ---------- specials: hide after the end date (the build also drops them) */
  $$('[data-expires]').forEach(function (el) { if (Date.now() > Date.parse(el.getAttribute('data-expires'))) el.hidden = true; });

  /* ---------- Find your set */
  var setEl = $('[data-set]'), data = null;
  try { data = JSON.parse($('#set-data').textContent); } catch (e) {}
  if (setEl && data) {
    var form = $('[data-set-form]', setEl), priceEl = $('[data-set-price]', setEl), textEl = $('[data-set-text]', setEl), countEl = $('[data-set-count]', setEl);
    var fillEls = $$('[data-fill]', setEl), daysEl = $('[data-days]', setEl), outEl = $('[data-clock-out]', setEl), cta = $('[data-set-cta]', setEl);
    var lashes = $$('[data-shed] .shed__lashes path', setEl), clockUsed = false, cur = {};
    var tween = function (el, to, fmt) {
      var from = parseFloat(el.getAttribute('data-v') || to); el.setAttribute('data-v', to);
      if (reduce || from === to) { el.textContent = fmt(to); return; }
      el.textContent = fmt(to);            // final value first, so a frozen tab never shows a half-way number
      var t0 = null, d = 420;
      var step = function (ts) { if (t0 === null) t0 = ts; var k = Math.max(0, Math.min(1, (ts - t0) / d)); k = 1 - Math.pow(1 - k, 3); el.textContent = fmt(from + (to - from) * k); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
      setTimeout(function () { el.textContent = fmt(to); }, d + 80);
    };
    var lookOf = function (id) { return data.looks.filter(function (l) { return l.id === id; })[0]; };
    function paint() {
      var look = form.elements.look.value || 'hybrid', cov = form.elements.cov.value || 'natural';
      var p = data.prices[cov][look], L = lookOf(look);
      cur = { look: look, cov: cov, p: p, name: L.name };
      tween(priceEl, p[0], money);
      fillEls.forEach(function (el) { var i = +el.getAttribute('data-fill'); tween(el, p[i], money); });
      textEl.textContent = L.text;
      tween(countEl, data.count[cov], function (n) { return String(Math.round(n)); });
      clock();
    }
    function clock() {
      var d = +daysEl.value, wk = d <= 7 ? 1 : d <= 14 ? 2 : d <= 21 ? 3 : 4, p = cur.p, covName = cur.cov === 'full' ? 'full coverage' : 'natural coverage';
      fillEls.forEach(function (el) { el.parentNode.classList.toggle('is-now', clockUsed && +el.getAttribute('data-fill') === wk); });
      lashes.forEach(function (l) { l.classList.toggle('off', +l.getAttribute('data-d') <= d); });
      var day = d === 1 ? '1 day' : d + ' days';
      if (wk < 4) outEl.innerHTML = day + ' since your last visit: that&rsquo;s a <b>week ' + wk + ' fill, ' + money(p[wk]) + '</b> for ' + cur.name.toLowerCase() + ', ' + covName + '.';
      else outEl.innerHTML = day + ' since your last visit: past week 3, your artist checks at your visit whether it&rsquo;s a fill or a new set. Call us and we&rsquo;ll help.';
      var label = clockUsed ? (wk < 4 ? 'Request a week ' + wk + ' ' + cur.name.toLowerCase() + ' fill' : 'Request a fill or new set') : 'Request this ' + cur.name.toLowerCase() + ' set';
      cta.textContent = label;
      cta.setAttribute('data-service', clockUsed ? 'Lash fill' : cur.name + ' set');
      cta.setAttribute('data-note', clockUsed ? (wk < 4 ? cur.name + ' fill, week ' + wk + ' (' + money(p[wk]) + '), ' + covName : cur.name + ', more than 3 weeks since last visit') : cur.name + ' set, ' + covName + ' (' + money(p[0]) + ')');
    }
    form.addEventListener('change', function (e) { if (e.target.name === 'look' || e.target.name === 'cov') paint(); });
    daysEl.addEventListener('input', function () { clockUsed = true; clock(); });
    paint();
  }

  /* ---------- services: the sticky photo on desktop follows the open or hovered row */
  var figs = $$('[data-fig]');
  if (figs.length) {
    var show = function (id) { figs.forEach(function (f) { if (f.getAttribute('data-fig') === id) f.setAttribute('data-on', ''); else f.removeAttribute('data-on'); }); };
    $$('[data-svc]').forEach(function (row) {
      var id = row.getAttribute('data-svc'), sum = $('summary', row);
      row.addEventListener('toggle', function () { if (row.open) show(id); });
      sum.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') show(id); });
      sum.addEventListener('focus', function () { show(id); });
    });
  }

  /* ---------- swipe-row dots (team on phones) */
  $$('[data-dots-for]').forEach(function (dots) {
    var list = document.getElementById(dots.getAttribute('data-dots-for')); if (!list) return;
    var items = list.children, n = items.length;
    for (var i = 0; i < n; i++) dots.appendChild(document.createElement('i'));
    var mark = function () {
      var w = items[0].getBoundingClientRect().width + 12, k = Math.round(list.scrollLeft / w);
      if (list.scrollLeft + list.clientWidth >= list.scrollWidth - 4) k = n - 1;
      $$('i', dots).forEach(function (d, j) { d.classList.toggle('on', j === k); });
    };
    list.addEventListener('scroll', mark, { passive: true }); mark();
  });

  /* ---------- hours: today + open now, in New York time */
  var hoursEl = $('[data-hours]'), openEl = $('[data-open-now]');
  if (hoursEl && openEl) {
    var H = [['10:00', '19:00'], ['10:00', '19:00'], ['10:00', '19:00'], ['10:00', '19:30'], ['10:00', '19:30'], ['09:00', '17:00'], null];   // Mon..Sun, from content/site.json
    var NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    var fmt = function (t) { var h = +t.split(':')[0], m = +t.split(':')[1]; return ((h + 11) % 12 + 1) + (m ? ':' + (m < 10 ? '0' : '') + m : '') + (h < 12 ? ' AM' : ' PM'); };
    var ny = function () {
      try {
        var p = {}; new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: 'numeric', hour12: false }).formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
        return { d: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(p.weekday), m: (+p.hour % 24) * 60 + +p.minute };
      } catch (e) { var dt = new Date(); return { d: (dt.getDay() + 6) % 7, m: dt.getHours() * 60 + dt.getMinutes() }; }
    };
    var mins = function (t) { return +t.split(':')[0] * 60 + +t.split(':')[1]; };
    var paintHours = function () {
      var n = ny();
      $$('li', hoursEl).forEach(function (li) { li.classList.toggle('is-today', +li.getAttribute('data-day') === n.d); });
      var h = H[n.d], open = h && n.m >= mins(h[0]) && n.m < mins(h[1]);
      openEl.classList.toggle('is-open', !!open);
      if (open) { openEl.textContent = 'Open now, until ' + fmt(h[1]); return; }
      for (var k = 0; k < 8; k++) {
        var d = (n.d + k) % 7, hh = H[d];
        if (hh && (k > 0 || n.m < mins(hh[0]))) { openEl.textContent = 'Closed now, opens ' + (k === 0 ? 'today' : k === 1 ? 'tomorrow' : NAMES[d]) + ' at ' + fmt(hh[0]); return; }
      }
    };
    paintHours(); setInterval(paintHours, 60000);
  }

  /* ---------- appointment form: buttons with data-service pre-fill it */
  var bform = $('[data-form]'), sel = $('[data-service-select]');
  function pick(service, note) {
    if (!sel) return;
    var opts = $$('option', sel), hit = null, s = (service || '').toLowerCase();
    opts.forEach(function (o) { if (!hit && o.value && o.textContent.toLowerCase() === s) hit = o; });
    if (!hit) opts.forEach(function (o) { if (!hit && o.value && s && (s.indexOf(o.textContent.toLowerCase()) > -1 || o.textContent.toLowerCase().indexOf(s.split(' ')[0]) === 0)) hit = o; });
    if (!hit && service) { hit = new Option(service, service); sel.add(hit, 1); }
    if (hit) sel.value = hit.value;
    var notes = bform && bform.elements.notes;
    if (notes && note && notes.value.indexOf(note) < 0) notes.value = note + (notes.value ? '\n' + notes.value : '');
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-service]');
    if (a) pick(a.getAttribute('data-service'), a.getAttribute('data-note'));
  });
  if (bform) {
    var msg = $('[data-form-msg]', bform);
    var mailto = function (d) {
      var body = ['Service: ' + d.service, 'Client: ' + d.client, 'Days: ' + (d.days || '-'), 'Time: ' + (d.time || '-'), 'Name: ' + d.name, 'Mobile: ' + d.phone, 'Email: ' + (d.email || '-'), '', d.notes || ''].join('\n');
      return 'mailto:blashbeautyspa@gmail.com?subject=' + encodeURIComponent('Appointment request: ' + d.service) + '&body=' + encodeURIComponent(body);
    };
    bform.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = bform.elements, missing = [];
      if (!f.name.value.trim()) missing.push(f.name);
      if (f.phone.value.replace(/\D/g, '').length < 10) missing.push(f.phone);
      if (!f.service.value) missing.push(f.service);
      if (!bform.querySelector('input[name="client"]:checked')) missing.push(bform.querySelector('input[name="client"]'));
      if (f.email.value && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.value)) missing.push(f.email);
      if (missing.length) { msg.className = 'form__msg is-warn'; msg.textContent = 'Please add your name, a mobile number, the service and whether you’re new.'; missing[0].focus(); return; }
      var d = { name: f.name.value.trim(), phone: f.phone.value.trim(), email: f.email.value.trim(), service: f.service.value, client: (bform.querySelector('input[name="client"]:checked') || {}).value,
        days: $$('input[name="days"]:checked', bform).map(function (x) { return x.value; }).join(', '), time: (bform.querySelector('input[name="time"]:checked') || {}).value || '', notes: f.notes.value.trim(), website: f.website.value };
      var btn = $('button[type="submit"]', bform); btn.disabled = true; msg.className = 'form__msg'; msg.textContent = 'Sending…';
      fetch('/api/request', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) })
        .then(function (r) { return r.json().catch(function () { return { ok: false }; }).then(function (j) { j.status = r.status; return j; }); })
        .then(function (j) {
          btn.disabled = false;
          if (j.ok) { msg.className = 'form__msg is-ok'; msg.textContent = 'Thank you! We got your request and will text or call to confirm your time.'; bform.reset(); return; }
          msg.className = 'form__msg is-warn';
          msg.innerHTML = 'Online requests aren’t switched on in this preview yet. Please call <a href="tel:+17325086375">(732) 508-6375</a> or <a href="' + mailto(d) + '">send this request by email</a>.';
        })
        .catch(function () { btn.disabled = false; msg.className = 'form__msg is-warn'; msg.innerHTML = 'We couldn’t send that. Please call <a href="tel:+17325086375">(732) 508-6375</a> or <a href="' + mailto(d) + '">email your request</a>.'; });
    });
  }

  /* ---------- the dock steps aside while the form is on screen */
  var dock = $('[data-dock]'), book = $('#book');
  if (dock && book && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { dock.classList.toggle('is-away', es[0].isIntersecting); }, { threshold: 0.12 }).observe(book);
  }
})();
