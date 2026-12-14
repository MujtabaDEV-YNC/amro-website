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
      if (!reduced) el.textContent = plain ? '1990' : '0';
      inView(el, function (on) {
        if (!on || done) return; done = true; if (reduced) { el.textContent = to; return; }
        var from = plain ? 1990 : 0, t0 = performance.now(), D = plain ? 1600 : 1800;
        (function f(now) { var k = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - k, 4); el.textContent = Math.round(from + (to - from) * e); if (k < 1) requestAnimationFrame(f); })(t0);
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
  // Coastline of the Gulf, Arabian Sea and Red Sea as one water polygon (lon, lat). Accuracy is regional, for a dot-matrix overview.
  var SEA = [[48.0,30.05],[47.95,29.55],[48.1,29.3],[48.4,28.55],[48.85,27.6],[49.55,27.1],[49.95,26.75],[50.15,26.35],[50.2,25.95],[50.45,25.5],[50.6,25.0],[50.8,24.75],
    [50.85,25.0],[50.75,25.5],[51.0,26.0],[51.25,26.15],[51.55,25.9],[51.6,25.3],[51.55,24.95],[51.45,24.6],[51.6,24.25],[52.0,24.05],[52.6,24.2],[53.1,24.1],[53.6,24.05],
    [54.0,24.15],[54.4,24.45],[54.7,24.75],[55.1,25.05],[55.35,25.3],[55.6,25.55],[55.95,25.8],[56.1,26.05],[56.25,26.3],[56.4,26.38],[56.35,26.2],[56.27,25.62],[56.35,25.12],
    [56.36,25.0],[56.75,24.37],[57.9,23.7],[58.6,23.62],[58.9,23.25],[59.55,22.57],[59.8,22.5],[59.5,22.0],[58.8,20.6],[58.7,20.3],[57.85,18.95],[56.6,18.0],[55.4,17.6],
    [54.1,17.0],[53.1,16.65],[52.2,15.6],[49.1,14.5],[47.5,13.6],[45.5,13.0],[45.0,12.8],[43.5,12.7],[43.25,13.3],[42.95,14.8],[42.7,15.7],[42.55,16.9],[41.7,18.0],[40.8,19.4],
    [40.2,20.2],[39.15,21.5],[39.0,22.8],[38.5,23.6],[38.05,24.1],[37.25,25.0],[36.45,26.25],[35.7,27.35],[35.2,28.05],[34.9,28.6],[35.0,29.5],[34.9,29.5],[34.65,28.9],
    [34.45,28.2],[34.3,27.9],[33.8,27.25],[34.9,25.07],[35.48,23.95],[36.6,22.2],[37.22,19.6],[37.33,19.1],[38.4,18.0],[39.45,15.6],[40.2,15.0],[42.75,13.0],[43.3,12.45],
    [43.15,11.6],[45.0,10.45],[47.5,11.1],[49.2,11.3],[51.27,11.83],[51.3,10.0],[63.5,10.0],[63.5,25.1],[62.3,25.1],[61.6,25.2],[60.6,25.3],[59.5,25.4],[57.77,25.65],
    [57.3,25.9],[57.0,26.8],[56.27,27.18],[55.6,26.85],[54.88,26.56],[54.2,26.7],[53.4,27.0],[52.6,27.4],[51.4,27.9],[50.83,28.97],[50.4,29.6],[50.1,30.1],[49.6,30.0],[48.6,29.95]];
  var ISLANDS = [[[50.45,26.25],[50.65,26.25],[50.62,25.8],[50.45,25.85]]];   // Bahrain
  var LABELS = [['UAE', 23.5, 54.2], ['OMAN', 20.6, 56.6], ['SAUDI ARABIA', 23.6, 45.0], ['QATAR', 25.0, 51.0], ['IRAN', 29.4, 55.5], ['YEMEN', 15.6, 47.0]];
  function inside(x, y, poly) { var c = false; for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) { var a = poly[i], b = poly[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
  function presence() {
    var sec = $('.ch-map'); if (!sec) return;
    var stage = $('[data-map]', sec), cv = $('[data-map-canvas]', sec), ctx = cv.getContext('2d'), pins = $$('[data-pin]', sec);
    var B = { lon0: 33.8, lon1: 62.2, lat0: 12.2, lat1: 31.2 }, CL = Math.cos(22 * Math.PI / 180), W = 0, H = 0, dpr = 1, dots = [], t0 = null, sel = 0;
    var hq = pins[0];
    function proj(lon, lat) { return [(lon - B.lon0) / (B.lon1 - B.lon0) * W, (B.lat1 - lat) / (B.lat1 - B.lat0) * H]; }
    function layout() {
      W = stage.clientWidth; H = Math.round(W * ((B.lat1 - B.lat0) / ((B.lon1 - B.lon0) * CL))); stage.style.height = H + 'px';
      dpr = Math.min(2, global.devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
      var step = W < 600 ? 0.36 : 0.26; dots = [];
      var hqLL = [parseFloat(hq.getAttribute('data-lon')), parseFloat(hq.getAttribute('data-lat'))];
      for (var lat = B.lat1; lat > B.lat0; lat -= step) for (var lon = B.lon0; lon < B.lon1; lon += step / CL * 0.86) {
        var land = !inside(lon, lat, SEA) || ISLANDS.some(function (p) { return inside(lon, lat, p); });
        if (!land) continue; var p = proj(lon, lat), d = Math.hypot(lon - hqLL[0], lat - hqLL[1]);
        dots.push([p[0], p[1], d, clamp(1 - d / 3.2, 0, 1)]);
      }
      pins.forEach(function (b) { var p = proj(parseFloat(b.getAttribute('data-lon')), parseFloat(b.getAttribute('data-lat'))); b.style.left = p[0] + 'px'; b.style.top = p[1] + 'px'; b.__p = p; });
    }
    function draw(now) {
      var k = t0 == null ? 0 : reduced ? 99 : (now - t0) / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      var r = Math.max(1.5, W / 560);
      for (var i = 0; i < dots.length; i++) {
        var d = dots[i], a = clamp((k * 14 - d[2]) / 3, 0, 1); if (a <= 0) continue;
        var g = d[3]; ctx.fillStyle = 'rgba(' + Math.round(170 - 23 * g) + ',' + Math.round(198 + 32 * g) + ',' + Math.round(218 + 5 * g) + ',' + ((0.4 + 0.42 * g) * a) + ')';
        ctx.beginPath(); ctx.arc(d[0], d[1], r * 0.62, 0, 6.283); ctx.fill();
      }
      ctx.font = '600 ' + Math.max(9, W / 95) + 'px Inter, system-ui, sans-serif'; ctx.textAlign = 'center';
      LABELS.forEach(function (l) { var p = proj(l[2], l[1]); ctx.fillStyle = 'rgba(200,220,235,' + (0.32 * clamp(k - 0.8, 0, 1)) + ')'; ctx.fillText(l[0].split('').join(String.fromCharCode(8202)), p[0], p[1]); });
      var hp = hq.__p;
      pins.forEach(function (b, i) {
        if (!i) return; var on = clamp((k - 1.0 - i * 0.22) / 0.9, 0, 1); if (on <= 0) return;
        var p = b.__p, mx = (hp[0] + p[0]) / 2, my = (hp[1] + p[1]) / 2 - Math.hypot(p[0] - hp[0], p[1] - hp[1]) * 0.22;
        ctx.strokeStyle = i === sel ? 'rgba(242,194,48,.85)' : 'rgba(79,216,207,.5)'; ctx.lineWidth = i === sel ? 1.6 : 1;
        ctx.beginPath(); ctx.moveTo(hp[0], hp[1]);
        var N = 40; for (var s = 1; s <= N * on; s++) { var u = s / N, x = (1 - u) * (1 - u) * hp[0] + 2 * (1 - u) * u * mx + u * u * p[0], y = (1 - u) * (1 - u) * hp[1] + 2 * (1 - u) * u * my + u * u * p[1]; ctx.lineTo(x, y); }
        ctx.stroke();
        if (on >= 1 && !reduced) {   // a single travelling pulse per link
          var u2 = ((k * 0.35 + i * 0.17) % 1), x2 = (1 - u2) * (1 - u2) * hp[0] + 2 * (1 - u2) * u2 * mx + u2 * u2 * p[0], y2 = (1 - u2) * (1 - u2) * hp[1] + 2 * (1 - u2) * u2 * my + u2 * u2 * p[1];
          ctx.fillStyle = 'rgba(201,251,246,' + (0.8 * Math.sin(Math.PI * u2)) + ')'; ctx.beginPath(); ctx.arc(x2, y2, 1.8, 0, 6.283); ctx.fill();
        }
      });
      pins.forEach(function (b, i) { b.classList.toggle('is-in', k > 0.6 + i * 0.22); });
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
