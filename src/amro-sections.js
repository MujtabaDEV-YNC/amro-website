/*!
 * AMRO homepage — sections 07–14: industries, projects, about, presence map, partners, standards, news, and the chapter rail.
 * No dependencies. Everything reverses with scrolling; reduced motion shows the end states.
 */
(function (global) {
  'use strict';
  var doc = global.document;
  var reduced = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function $(s, r) { return (r || doc).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function inView(el, cb, margin) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { cb(e.isIntersecting, e); }); }, { rootMargin: margin || '0px 0px -15% 0px', threshold: 0.01 });
    io.observe(el); return io;
  }

  // ------------------------------------------------------------- numbering + rail
  function chaptersAndRail() {
    var secs = $$('[data-chapter]').filter(function (s) { return !s.hidden; });
    var list = [{ n: 1, name: 'Marine Ecosystem', hero: 0 }, { n: 2, name: 'Equipment Tour', hero: 1 }];
    secs.forEach(function (s, i) {
      var n = i + 3; s.setAttribute('data-chapter-n', n);
      $$('[data-chnum]', s).forEach(function (b) { b.textContent = pad(n); });
      list.push({ n: n, name: (s.getAttribute('data-title') || '').replace(/&amp;/g, '&'), el: s });
    });
    var rail = $('[data-rail]'); if (!rail) return;
    var ol = $('[data-rail-list]', rail), toggle = $('[data-rail-toggle]', rail);
    $('[data-rail-total]', rail).textContent = pad(list.length);
    ol.innerHTML = '';
    list.forEach(function (c) {
      var li = doc.createElement('li'), a = doc.createElement('a');
      a.href = c.el ? '#' + (c.el.id || '') : '#top'; a.setAttribute('data-n', c.n);
      a.innerHTML = '<b>' + pad(c.n) + '</b><span></span>'; a.querySelector('span').textContent = c.name;
      a.addEventListener('click', function (e) {
        e.preventDefault(); close();
        var h = $('[data-amro-hero]').__amroHero;
        if (c.hero != null && h && h.stageTo) { h.stageTo(c.hero); return; }
        c.el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
      });
      li.appendChild(a); ol.appendChild(li); c.a = a;
    });
    function close() { rail.classList.remove('is-open'); toggle.setAttribute('aria-expanded', 'false'); }
    toggle.addEventListener('click', function () { var o = !rail.classList.contains('is-open'); rail.classList.toggle('is-open', o); toggle.setAttribute('aria-expanded', String(o)); });
    rail.addEventListener('mouseleave', close);
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    var heroSec = $('[data-amro-hero-section]'), nEl = $('[data-rail-n]', rail), nameEl = $('[data-rail-name]', rail), lights = $$('[data-light]'), site = $('#amro-site'), cur = -1;
    function tick() {
      var vh = global.innerHeight, c = list[0];
      if (heroSec.getBoundingClientRect().bottom > vh * 0.5) { var h = $('[data-amro-hero]').__amroHero; c = list[h && h.p > 0.065 ? 1 : 0]; }
      else list.forEach(function (x) { if (x.el && x.el.getBoundingClientRect().top < vh * 0.5) c = x; });
      if (c.n !== cur) {
        cur = c.n; nEl.textContent = pad(c.n); nameEl.textContent = c.name;
        list.forEach(function (x) { x.a.classList.toggle('is-current', x === c); if (x === c) x.a.setAttribute('aria-current', 'true'); else x.a.removeAttribute('aria-current'); });
      }
      var light = lights.some(function (s) { var r = s.getBoundingClientRect(); return r.top < vh * 0.5 && r.bottom > vh * 0.5; });
      site.classList.toggle('on-light', light);
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }


  // ------------------------------------------------------------- 06 services: one option = one image, user controlled
  function services() {
    var sec = $('.ch-svc'); if (!sec) return;
    var opts = $$('[data-svc]', sec), figs = $$('[data-svc-img]', sec), media = $('[data-svc-media]', sec), close = $('[data-svc-close]', sec), cur = -1, timers = {};
    function show(i) {
      if (i === cur) return;
      var prev = cur; cur = i; media.classList.add('has-sel'); close.hidden = false;
      opts.forEach(function (o, k) { o.setAttribute('aria-expanded', String(k === i)); });
      figs.forEach(function (f, k) {
        clearTimeout(timers[k]);
        if (k === i) { f.hidden = false; f.classList.remove('is-leaving'); void f.offsetWidth; f.classList.add('is-open'); }
        else if (k === prev) { f.classList.remove('is-open'); f.classList.add('is-leaving'); timers[k] = setTimeout(function () { f.classList.remove('is-leaving'); f.hidden = true; }, 950); }
        else { f.classList.remove('is-open', 'is-leaving'); f.hidden = true; }
      });
    }
    function hide() {
      if (cur < 0) return; var f = figs[cur], last = cur; cur = -1;
      opts.forEach(function (o) { o.setAttribute('aria-expanded', 'false'); });
      f.classList.remove('is-open'); clearTimeout(timers[last]); timers[last] = setTimeout(function () { f.hidden = true; }, 950);
      media.classList.remove('has-sel'); close.hidden = true; opts[last].focus({ preventScroll: true });
    }
    opts.forEach(function (o, k) {
      o.addEventListener('click', function () { show(k); });
      o.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown') { e.preventDefault(); opts[(k + 1) % opts.length].focus(); }
        if (e.key === 'ArrowUp') { e.preventDefault(); opts[(k - 1 + opts.length) % opts.length].focus(); }
      });
    });
    close.addEventListener('click', hide);
    sec.addEventListener('keydown', function (e) { if (e.key === 'Escape' && cur >= 0) { e.preventDefault(); hide(); } });
  }

  // ------------------------------------------------------------- 07 industries
  function industries() {
    var sec = $('.ch-ind'); if (!sec) return;
    var tabs = $$('[data-ind]', sec), copies = $$('[data-ind-copy]', sec), imgs = $$('[data-ind-img]', sec), nEl = $('[data-ind-n]', sec), cur = 0;
    function select(i, focus) {
      i = (i + tabs.length) % tabs.length; if (i === cur && !focus) return;
      var prev = cur; cur = i;
      tabs.forEach(function (t, k) { var on = k === i; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; t.classList.toggle('is-active', on); });
      copies.forEach(function (c, k) { c.classList.toggle('is-active', k === i); });
      imgs.forEach(function (m, k) { m.classList.toggle('is-active', k === i); m.classList.toggle('is-prev', k === prev && k !== i); });
      nEl.textContent = pad(i + 1);
      if (focus) tabs[i].focus();
    }
    tabs.forEach(function (t, k) {
      t.tabIndex = k ? -1 : 0; if (!k) t.classList.add('is-active');
      t.addEventListener('click', function () { select(k); });
      var timer; t.addEventListener('mouseenter', function () { if (global.matchMedia('(pointer: fine)').matches) timer = setTimeout(function () { select(k); }, 140); });
      t.addEventListener('mouseleave', function () { clearTimeout(timer); });
      t.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); select(cur + 1, true); }
        if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); select(cur - 1, true); }
      });
    });
    $$('[data-ind-go]').forEach(function (a) { a.addEventListener('click', function () { select(parseInt(a.getAttribute('data-ind-go'), 10)); }); });
    var media = $('.ch-ind__media', sec);
    (function par() { var r = sec.getBoundingClientRect(), vh = global.innerHeight; if (r.bottom > 0 && r.top < vh && !reduced) { var k = (r.top + r.height / 2 - vh / 2) / vh; media.style.setProperty('--par', (k * -40).toFixed(1) + 'px'); } requestAnimationFrame(par); })();
  }

  // ------------------------------------------------------------- 08 projects
  function projects() {
    var sec = $('.ch-prj'); if (!sec) return;
    var track = $('[data-prj-track]', sec), slides = $$('[data-prj]', sec), vp = $('[data-prj-viewport]', sec), nEl = $('[data-prj-n]', sec), bar = $('[data-prj-bar]', sec), cur = 0;
    function go(i) {
      cur = clamp(i, 0, slides.length - 1);
      var s = slides[cur], x = s.offsetLeft - slides[0].offsetLeft;
      track.style.transform = 'translate3d(' + (-x) + 'px,0,0)';
      slides.forEach(function (el, k) { el.classList.toggle('is-active', k === cur); el.style.setProperty('--off', k - cur); el.setAttribute('aria-hidden', k === cur ? 'false' : 'true'); $$('a', el).forEach(function (a) { a.tabIndex = k === cur ? 0 : -1; }); });
      nEl.textContent = pad(cur + 1); bar.style.transform = 'scaleX(' + ((cur + 1) / slides.length) + ')';
      $('[data-prj-prev]', sec).disabled = cur === 0; $('[data-prj-next]', sec).disabled = cur === slides.length - 1;
    }
    $('[data-prj-prev]', sec).addEventListener('click', function () { go(cur - 1); });
    $('[data-prj-next]', sec).addEventListener('click', function () { go(cur + 1); });
    vp.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1); } if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1); } });
    slides.forEach(function (s, k) { s.addEventListener('click', function (e) { if (k !== cur && !e.target.closest('a')) { e.preventDefault(); go(k); } }); });
    // swipe / drag
    var x0 = null, y0 = 0, moved = false;
    vp.addEventListener('pointerdown', function (e) { if (e.pointerType === 'mouse' && e.button) return; x0 = e.clientX; y0 = e.clientY; moved = false; });
    vp.addEventListener('pointermove', function (e) { if (x0 == null) return; var dx = e.clientX - x0; if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(e.clientY - y0)) moved = true; });
    vp.addEventListener('pointerup', function (e) { if (x0 == null) return; var dx = e.clientX - x0; x0 = null; if (moved && Math.abs(dx) > 50) go(cur + (dx < 0 ? 1 : -1)); });
    vp.addEventListener('pointercancel', function () { x0 = null; });
    vp.addEventListener('click', function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    global.addEventListener('resize', function () { go(cur); });
    go(0);
  }

  // ------------------------------------------------------------- 09 about
  function about() {
    var sec = $('.ch-about'); if (!sec) return;
    $$('[data-count]', sec).forEach(function (el) {
      var to = parseInt(el.getAttribute('data-count'), 10), plain = el.hasAttribute('data-plain'), done = false;
      function fmt(v) { return plain ? String(v) : v.toLocaleString('en-US'); }
      if (!reduced) el.textContent = plain ? '1990' : '0';
      inView(el, function (on) {
        if (!on || done) return; done = true; if (reduced) { el.textContent = fmt(to); return; }
        var from = plain ? 1990 : 0, t0 = performance.now(), D = plain ? 1600 : 1800;
        (function f(now) { var k = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - k, 4); el.textContent = fmt(Math.round(from + (to - from) * e)); if (k < 1) requestAnimationFrame(f); })(t0);
      });
    });
    var tl = $('[data-timeline]', sec), items = $$('li', tl), figs = $$('[data-par]', sec);
    (function f() {
      var vh = global.innerHeight, r = tl.getBoundingClientRect(), p = clamp((vh * 0.72 - r.top) / r.height, 0, 1);
      tl.style.setProperty('--tl', reduced ? 1 : p.toFixed(4));
      items.forEach(function (li) { var y = li.offsetTop / tl.offsetHeight; li.classList.toggle('is-on', reduced || p >= y + 0.02); });
      if (!reduced) figs.forEach(function (fg) { var rr = fg.getBoundingClientRect(), k = (rr.top + rr.height / 2 - vh / 2); fg.style.setProperty('--py', (k * parseFloat(fg.getAttribute('data-par'))).toFixed(1) + 'px'); });
      requestAnimationFrame(f);
    })();
  }

  // ------------------------------------------------------------- 10 presence map
  // Land mask (Natural Earth 1:50m land, public domain) rasterised at 0.4° over lon -5–90, lat -25–56.
  // Bit i = row-major cell (row 0 = north). Drawn as a dot matrix; accuracy is regional.
  var MASK = { W: 238, H: 203, R: 0.4, lon0: -5, lat1: 56, bits: null, b64: 'fwAAAB7uAAD+//////////////////////////+/fwAAAN8ZAAD/////////////////////////////HwAAwMkAAMD////////////////////////////DDwAA4AAAHv/////////////////////////////wDwAA+Djw/////////////////////////////z/4AwAA/5///////////////////////////////y/+AQD///////////////////////////////////t/APj///////////////////////////////////z/Af//////////////////////////////////P/9/4P////////////////////////////////////8H/P//////////////////////////////////g/8A/v///////////////////////////////////n/+////////////////////////////////////g8D///////////////////////////////////8PAPD///////////////////////////////////8DAP////////////////////////////////////8A4////////////////////////////////////z+A/////////////////////////////////////+/3//////////////////////////////////////P///////////////////////////////////////j/////////////////////////////////////P/D/////////////////////////////////////D/j//////////////z/8/////P//////////////A/z///////////+P/+D///8H+P//////////////APz////////////xH/D//38A/v////////////8/AP///////////z/AA/7//weA//////////////8PgP///3/8/////wf8mf//fwDo//////////////8D+P///z/2/////wF8+P//D8D///////////////8A/v///wf8////HwAD+P//Aez//////////////z+A//9//AP/////AwAA8P//Afz//////////////w/g//8P/AH/////AAAA+P//AP/////////////////8/3gA/gH+//8fAAAA+P8fgP//////////////////DwCAf4D///8DAAAA+P8HwP//////////////////AwDCPwD///8AAAAA/P8DwP//////////////////AMDAHwD//z8AAAAA/v8B8P////////////////8/ADDgf4D//x8AfwCA//8A5P////////////////8DAADgH+D//w/wfwDw/38A8f///////////////x8AAAbgP/j///z//7n//z8A+P///////////////wMA4AHAP/4PCP7//////x/g////////////////fwAAcADwmH8A/////////wP8////////////////DwgAHAAwwD/A/////////wD8////////////////AwYABwAc4A/g////////P4D/////////////////AABgAAAG4Af0////////B4D///////////////8/AAAAAMAA+Af9////////AeD///////////////8HAAAAABCAyKH///////9/APj///////////////8BAAAA/AFAT6D///////8fAP7//////////////w8AAAAAPACAJeD///////8/gP///////////////wMAQOIAHADAIOD///////8fwP//////////////AQD8//8AAAAQQODxg/////////////////////8/APj//x8AAAAAABF48P////////////////////8PgP///wcAAAAAEAAA/P////////////////////8D+P///wMAAAAWAAAI/////////////////////////////wAAAAAMAODD////////////////////////////HwAAAAAAAADw////////////////////////////AwAAAAAAAAD8////////////////////////////AgAAAAAAAID/////////////////////////////AAAAAAAAAOD/////////////////////////////AAAAAAAAAPz/////////////////////////////DwDwAwAAAP//////////////////////////////HwD+AQAAwP//////////////////////////////B8D/BwAA+P//////////////////////////////A+D/P8AD////////////////////////////////H/j///z/////////////////////////////////H///////////////////////////////////////////////////f/3/////////////////////////////////////B/////////////////////////////////v/////gP///////////////////////////////97///9/wP//////////////////////////////f/////8/8P//////////////////////////////v/////8P+P//////////////////////////////D/7///8H+P//////////////////////////////B/////8D/P//////////////////////////////wf////8B/Pj/////////////////////////////4P////8ACP7///////////////////////////8/8P///z8AoP////////////////////////////8f/P///08AxP////////////////////////////8H/v///x+AAfz/+f////////////////////////8D/////wVwAAAA/v/////////////////////////A/////wE+AAAA/v///////////////////////3/g/////8AfAACA/////////////////////////x/w//////8fAACA/////////////////////////wf4//////8/AADA/////////////////////////wP8//////8PAADg/v///////////////////////wH///////8HAADA/////////////////////////8D///////8DAAD+/f//////////////////////f/D//////38AAAB//////7/3////////////////H/z//////x8AAIDf/////wP8////////////////B/7//////wMAAMDj/////wD/////////////////g///////fwAAAAD4////P8D///////////////9/gP//////BwAAAAD/////B/D///////////////8/wP//////AQAAAMD///9/APz///////////////8P4P////9/AAAAAPD///8HAP////////////////8D+P////8fAAAAAPj///8AwP////////////////8B/P////8AAAAAAP7//x8A8P////////////////8A/////z8AAAAAgP///wMA/P///////////////3+A/////wEAAAAA4P//fwAA/////////////////z/A////fwAAAAAA+P//DwDA/////////////////w/g////CwAAAAAA/P//AADw/////////////////wP4//8fAAAAAAAA//8/AAD8/////////////////wH8//8BAAAAAADA//8DAAD/////////////////f4H//38AAAAAAADg/z8AAMD/////////////////P+D//w8AAAAAAAD4/wcAAPD/////////////////H/D/fwAAAAAAAAD8/wEAAPz/////////////////H/z/AwAAAAAAAAD/fwAAAP//////////////////D/9/AAAAAAAAAID/HwAAwP//////////////////h/8BAAAAAAAAAOD/BwAA8P//////////////////4wcAAAAAAAAAAPj/AQAA/P//////////////////eQAAAAAAAAAAAP5/AAAA////////////////////AAAADAAAAAAAAP8fAADA//////////////////9/AAAAAAAAAAAAwP8DAADw//////////////////8PAIABAAAAAAAA4P8AAAD8//////////////////8HADwAAAAAAAAA8D8AAAD///////////////////8D/A8AAAAAAAAA/A8AAMD////////////////////x/wMAAAAAAAAA/gMAAPD//////////////////////wAAAAAAAACAfwAAAPz/////////////////////PwAAAAAAAADgTwAAAP//////////////////////DwAAAAAAAAD4IwAAwP//////////////////////AQAAAAAAAAA8HAAA8P////////////////////8/AAAAAAAAAAAODwAA/P////////////////////8PAAAAAAAAAADBAwAA//////////////////////8BAAAAAAAAAADwAQDA/////////////////////38AAAAAAAAAAAB8AADw/////////////////////w8AAAAAAAAAAAAfAAD8/////////////////////wEAAAAAAAAAAMAHAAD//wD/////////////////fwAAAAAAAAAAAOAAAMD/H4D/////////////////HwAAAAAAAAAAAAAAAPB/AMD/////////////////AwAAAAAAAAAAAAAAAAAHAPD///////////////9/AAAAAAAAAAAAAAAAAAAAAJj9//////////////8fAAAAAAAAAAAAAAAAAAAAAAD+//////////////8DAAAAAAAAAAAAAAAAAAAAAAD//////////////38AAAAAAAAAAAAAAAAAAAAAAID//////////////w8AAAAAAAAAAAAAAAAAAAAAAOD//////////////wEAAAAAAAAAAAAAAAAAAAAAAPj/////////////PwAAAAAAAAAAAAAAAAAAAAAAAP7/////////////BwAAAAAAAAAAAAAAAAAAAAAAgP////////////9/AAAAAAAAAAAAAAAAAAAAAAAA8P////////////8HAAAAAAAAAAAAAAAAAAAAAAAA/P////////////8AAAAAAAAAAAAAAAAAAAAAAAAA/v///////////x8AAAAAAAAAAAAAAAAAAAAAAACA/////////////wMAAAAAAAAAAAAAAAAAAAAAAADw////////////fwAAAAAAAAAAAAAAAAAAAAAAAAD+////////////DwAAAAAAAAAAAAAAAAAAAAAAAID/////////////AQAAAAAAAAAAAAAAAAAAAAAAAMD///////////9/AAAAAAAAAAAAAAAAAAAAAAAAAPD///////////8PAAAAAAAAAAAAAAAAAAAAAAAAAPz///////////8BAAAAAAAAAAAAAAAAAAAAAAAAAP7//////////x8AAAAAAAAAAAAAAAAAAAAAAAAAAP///////////wcAAAAAAAAAAAAAAAAAAAAAAAAAgP///////////wAAAAAAAAAAAAAAAAAAAAAAAAAAwP//////////PwAAAAAAAAAAAAAAAAAAAAAAAAAA4P//////////DwAAAAAAAAAAAAAAAAAAAAAAAAAA8P//////////AQAAAAAAAAAAAAAAAAAAAAAAAAAA+P////////8/AAAAAAAAAAAAAAAAAAAAAAAAAAAA/v////////8PAAAAAAAAAAAAAAAAAAAAAAAAAACA//////////8DAAAAAAAAAAAAAAAAAAAAAAAAAADg//////////8BAAAAAAAAAAAAAAAAAAAAAAAAAADw/////////z8AAAAAAAAAAAAAAAAAAAAAAAAAAAD4/////////x8AAAAAAAAAAAAAAAAAAAAAAAAAAAD+/////////wcAAAAAAAAAAAAAAAAAAAAAAAAAAID//////////wEAAAAAAAAAAAAAAAAAAAAAAAAAAMD/////////fwAAAAAAAAAAAAAAAAAAAAAAAAAAAPD/////////HwAAAAAAAAAAAAAAAAAAAAAAAAAAAP7/////////BwAAAAAAAAAAAAAAAAAAAAAAAAAAgP//////////AwAAAAAAAAAAAAAAAAAAAAAAAAAAwP//////////AAAAAAAAAAAAAAAAAAAAAAAAAAAA8P////////9/AAAAAAAAAAAAAAAAAAAAAAAAAAAA+P////////8/AAAAAAAAAAAAAAAAAAAAAAAAAAAA/v////////8PAAAAAAAAAAAAAAAAAAAAAAAAAACA//////////8DAAAAAAAAAAAAAAAAAAAAAAAAAADg//////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAD4/////////z+AAAgAAAAAAAAAAAAAAAAAAAAAAAD//////////w8AAAYAAAAAAAAAAAAAAAAAAAAAAOD//////////wMAgAEAAAAAAAAAAAAAAAAAAAAAAPz//////////wAA8AAAAAAAAAAAAAAAAAAAAAAAAP//////////PwAAPwAAAAAAAAAAAAAAAAAAAAAA4P//////////DwDADwAAAAAAAAAAAAAAAAAAAAAA+P//////////BwDwAwAAAAAAAAAAAAAAAAAAAAAA/v//////////AAD+AAAAAAAAAAAAAAAAAAAAAACA//////////8/AOB/AAAAAAAAAAAAAAAAAAAAAADw//////////8HAP4HAAAAAAAAAAAAAAAAAAAAAAD8//////////8B8P8BAAAAAAAAAAAAAAAAAAAAAAD//////////x8A/H8AAAAAAAAAAAAAAAAAAAAAAMD//////////wOA/w8AAAAAAAAAAAAAAAAAAAAAAPD/////////HwDw/wMAAAAAAAAAAAAAAAAAAAAAAPz/////////AQD4/wAAAAAAAAAAAAAAAAAAAAAAAP////////9/AAD+PwAAAAAAAAAAAAAAAAAAAAAAgP////////8PAID/DwAAAAAAAAAAAAAAAAAAAAAAwP////////8AAOD/AQAAAAAAAAAAAAAAAAAAAAAA8P///////x8AAPB/AAAAAAAAAAAAAAAAAAAAAAAA+P///////wEAAPwfAAAAAAAAAAAAAAAAAAAAAAAA/v//////fwAAgP8DAAABAAAAAAAAAAAAAAAAAAAA////////PwAA4P8AAAAAAAAAAAAAAAAAAAAAAADA////////DwAA/D8AgAAAAAAAAAAAAAAAAAAAAADg////////AwCA/wcAAAAAAAAAAAAAAAAAAAAAAADw////////AQDg/wEAAAAAAAAAAAAAAAAAAAAAAAD8//////9/AAD4fwAAAAAAAAAAAAAAAAAAAAAAAAD+//////8fAAD+DwAAAAAAAAAAAAAAAAAAAAAAAID///////8HAID/AwAAAAAAAAAAAAAAAAAAAAAAAOD///////8BAMD/AAAAAAAAAAAAAAAAAAAAAAAAAPj//////38AAPAfAAAAAAAAAAAAAAAAAAAAAAAAAP7//////x8AAPwHAAAAAAAAAAAAAAAAAAAAAAAAgP///////wMAAP8BAAAAAAAAAAAAAAAAAAAAAAAAwP//////PwAAgD8AAAAAAAAAAAAAAAAAAA==' };
  function isLand(lon, lat) {
    if (!MASK.bits) { var bin = global.atob(MASK.b64), u = new Uint8Array(bin.length); for (var q = 0; q < bin.length; q++) u[q] = bin.charCodeAt(q); MASK.bits = u; }
    var c = Math.floor((lon - MASK.lon0) / MASK.R), r = Math.floor((MASK.lat1 - lat) / MASK.R);
    if (c < 0 || r < 0 || c >= MASK.W || r >= MASK.H) return false;
    var i = r * MASK.W + c; return (MASK.bits[i >> 3] >> (i & 7)) & 1;
  }
  function presence() {
    var sec = $('.ch-map'); if (!sec) return;
    var stage = $('[data-map]', sec), cv = $('[data-map-canvas]', sec), ctx = cv.getContext('2d'), pins = $$('[data-pin]', sec);
    var B = { lon0: -5, lon1: 90, lat0: -25, lat1: 56 }, CL = Math.cos(18 * Math.PI / 180), W = 0, H = 0, dpr = 1, dots = [], t0 = null, sel = 0;
    var hq = pins[0];
    function proj(lon, lat) { return [(lon - B.lon0) / (B.lon1 - B.lon0) * W, (B.lat1 - lat) / (B.lat1 - B.lat0) * H]; }
    function layout() {
      W = stage.clientWidth; H = Math.round(W * ((B.lat1 - B.lat0) / ((B.lon1 - B.lon0) * CL))); stage.style.height = H + 'px';
      dpr = Math.min(2, global.devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
      var step = W < 600 ? 1.25 : 0.8; dots = [];
      var hqLL = [parseFloat(hq.getAttribute('data-lon')), parseFloat(hq.getAttribute('data-lat'))];
      for (var lat = B.lat1 - step / 2; lat > B.lat0; lat -= step) for (var lon = B.lon0 + step / 2; lon < B.lon1; lon += step / CL * 0.86) {
        if (!isLand(lon, lat)) continue; var p = proj(lon, lat), d = Math.hypot(lon - hqLL[0], lat - hqLL[1]);
        dots.push([p[0], p[1], d, clamp(1 - d / 14, 0, 1)]);
      }
      pins.forEach(function (b) { var p = proj(parseFloat(b.getAttribute('data-lon')), parseFloat(b.getAttribute('data-lat'))); b.style.left = p[0] + 'px'; b.style.top = p[1] + 'px'; b.__p = p; });
    }
    function draw(now) {
      var k = t0 == null ? 0 : reduced ? 99 : (now - t0) / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      var r = Math.max(1.3, W / 620);
      for (var i = 0; i < dots.length; i++) {
        var d = dots[i], a = clamp((k * 50 - d[2]) / 10, 0, 1); if (a <= 0) continue;
        var g = d[3]; ctx.fillStyle = 'rgba(' + Math.round(170 - 23 * g) + ',' + Math.round(198 + 32 * g) + ',' + Math.round(218 + 5 * g) + ',' + ((0.34 + 0.48 * g) * a) + ')';
        ctx.beginPath(); ctx.arc(d[0], d[1], r * 0.62, 0, 6.283); ctx.fill();
      }
      var hp = hq.__p;
      pins.forEach(function (b, i) {
        if (!i) return; var on = clamp((k - 0.9 - i * 0.14) / 0.9, 0, 1); if (on <= 0) return;
        var p = b.__p, dx = p[0] - hp[0], dy = p[1] - hp[1], L = Math.hypot(dx, dy) || 1, bend = L * 0.18,
          mx = (hp[0] + p[0]) / 2 + dy / L * bend * (dx < 0 ? 1 : -1), my = (hp[1] + p[1]) / 2 - Math.abs(dx / L) * bend;
        if (b.classList.contains('pin--region')) {   // regions: a soft dashed area, not a point
          ctx.save(); ctx.setLineDash([3, 4]); ctx.strokeStyle = 'rgba(147,230,223,' + (0.45 * on) + ')'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(18, W / 22), 0, 6.283); ctx.stroke(); ctx.restore();
        }
        ctx.strokeStyle = i === sel ? 'rgba(242,194,48,.9)' : 'rgba(79,216,207,.55)'; ctx.lineWidth = i === sel ? 1.7 : 1.05;
        ctx.beginPath(); ctx.moveTo(hp[0], hp[1]);
        var N = 48; for (var s = 1; s <= N * on; s++) { var u = s / N, x = (1 - u) * (1 - u) * hp[0] + 2 * (1 - u) * u * mx + u * u * p[0], y = (1 - u) * (1 - u) * hp[1] + 2 * (1 - u) * u * my + u * u * p[1]; ctx.lineTo(x, y); }
        ctx.stroke();
        if (on >= 1 && !reduced) {   // a single travelling pulse per link
          var u2 = ((k * 0.3 + i * 0.13) % 1), x2 = (1 - u2) * (1 - u2) * hp[0] + 2 * (1 - u2) * u2 * mx + u2 * u2 * p[0], y2 = (1 - u2) * (1 - u2) * hp[1] + 2 * (1 - u2) * u2 * my + u2 * u2 * p[1];
          ctx.fillStyle = 'rgba(201,251,246,' + (0.8 * Math.sin(Math.PI * u2)) + ')'; ctx.beginPath(); ctx.arc(x2, y2, 1.8, 0, 6.283); ctx.fill();
        }
      });
      pins.forEach(function (b, i) { b.classList.toggle('is-in', k > 0.5 + i * 0.14); });
      if (visible) requestAnimationFrame(draw);
    }
    var visible = false;
    function pick(i) {
      sel = i; var b = pins[i];
      pins.forEach(function (x, k) { x.classList.toggle('is-sel', k === i); x.setAttribute('aria-pressed', String(k === i)); });
      var panel = $('.map-panel', sec); panel.classList.remove('is-swap'); void panel.offsetWidth; panel.classList.add('is-swap');
      $('[data-map-kind]', sec).textContent = b.getAttribute('data-kind'); $('[data-map-name]', sec).textContent = b.getAttribute('data-name'); $('[data-map-text]', sec).textContent = b.getAttribute('data-text');
    }
    pins.forEach(function (b, i) { b.addEventListener('click', function () { pick(i); }); b.addEventListener('mouseenter', function () { pick(i); }); b.addEventListener('focus', function () { pick(i); }); });
    layout(); pick(0);
    global.addEventListener('resize', function () { layout(); if (!visible) draw(performance.now()); });
    inView(stage, function (on) { if (on && t0 == null) t0 = performance.now(); var was = visible; visible = on; if (on && !was) requestAnimationFrame(draw); }, '0px 0px -10% 0px');
    draw(0);
  }

  // ------------------------------------------------------------- 12 standards: staggered reveal
  function standards() { $$('.ch-cert [data-reveal]').forEach(function (el, i) { el.style.transitionDelay = (Math.min(i, 9) * 70) + 'ms'; }); }

  function init(d, opts) {
    opts = opts || {};
    var news = $('[data-news]'); if (news && opts.news) news.hidden = false;
    // data-reveal observer in amro-app only knows elements that existed at its start; make sure late sections are watched
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle('is-in', e.isIntersecting); }); }, { rootMargin: '0px 0px -10% 0px', threshold: 0.08 });
    $$('.ch-ind [data-reveal], .ch-prj [data-reveal], .ch-about [data-reveal], .ch-map [data-reveal], .ch-part [data-reveal], .ch-cert [data-reveal], .ch-news [data-reveal]').forEach(function (el) { io.observe(el); });
    chaptersAndRail(); services(); industries(); projects(); about(); presence(); standards();
  }
  global.AmroSections = { init: init };
})(window);
