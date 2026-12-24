/*!
 * AMRO homepage v3 — cinematic journey (chapters 01–03 in WebGL) + scroll director for the editorial chapters 04–07.
 * Captions use facts from AMRO's Environmental brochure, Company Profile and "New website 2026.xlsx" only.
 */
(function (global) {
  'use strict';
  var E = global.AmroEngine, D2R = E.D2R;

  // ------------------------------------------------------------------ scene
  var MODELS = {
    buoy: { px: [460, 615], yaw: -24, ripple: 1.35, heave: 1, tilt: 0.75, idle: 0.012, bob: 0.03, bobRate: 0.9 },
    marker: { px: [240, 585], yaw: 0, ripple: 0.72, heave: 1.1, tilt: 1.2, idle: 0.02, bob: 0.025, bobRate: 1.3 },
    mooring: { world: true, attach: 'buoy', follow: true, offset: [0, 0, 0] },
    seabed: { world: true, attach: 'buoy', offset: [-3.2, -13.97, -4.2], yaw: 20 },
    mdb: { px: [800, 525], yaw: 12, ripple: 0, heave: 0.5, tilt: 0.35, idle: 0.006, bob: 0.02, bobRate: 0.7 }
  };
  var ANCHORS = {
    platform: { px: [232, 246], card: [232, 469] }, tower: { px: [1130, 356], card: [1130, 466] }, pole: { px: [1357, 132], card: [1357, 738] },
    buoyTop: { model: 'buoy', local: [0, 4.05, 0] }, buoyBase: { model: 'buoy', local: [0, 0.45, 0] }, markerTop: { model: 'marker', local: [0, 0.95, 0] },
    // chapter 02 — aids to navigation
    aLantern: { model: 'buoy', local: [0, 3.03, 0.06] }, aTopmark: { model: 'buoy', local: [0.18, 3.62, 0] }, aSolar: { model: 'buoy', local: [0.0, 1.25, 0.35] },
    aRadar: { model: 'buoy', local: [0.12, 2.37, 0.1] }, aTelemetry: { model: 'buoy', local: [-0.3, 2.95, 0.12] }, aWeather: { model: 'buoy', local: [0.34, 3.16, -0.06] },
    aSonde: { model: 'buoy', local: [0.12, -1.1, 0.05] }, aFrame: { model: 'seabed', local: [0, 0.6, 0] },
    aPlatform: { px: [232, 300], card: [232, 469] }, aMdb: { model: 'mdb', local: [-1.25, 1.2, 0] }, aPort: { px: [745, 345], card: [745, 466] }, aPole: { px: [1357, 230], card: [1357, 738] },
    hsMet: { model: 'mooring', local: [2.6, -5.2, 1.2] }, hsSeabed: { model: 'seabed', local: [0, 0.6, 0] }, hsMdb: { model: 'mdb', local: [0, 1.25, 0] },
    // rest-view hotspots
    hsBuoy: { model: 'buoy', local: [0, 1.25, 0.35] }, hsPlatform: { px: [190, 380], card: [190, 469] }, hsPort: { px: [880, 420], card: [880, 466] },
    hsPole: { px: [1352, 380], card: [1352, 738] }, hsShore: { px: [1300, 880], card: [1300, 920] }
  };
  var SIGNALS = [{ anchor: 'platform', m: 22 }, { anchor: 'tower', m: 18 }, { anchor: 'pole', m: 0.45 }, { anchor: 'buoyTop', m: 0.85 }, { anchor: 'markerTop', m: 0.6 }];
  var LINKS = [['buoyTop', 'pole', 'net'], ['markerTop', 'pole', 'net'], ['buoyTop', 'tower', 'net'], ['platform', 'tower', 'net'], ['buoyTop', 'platform', 'net']];

  // Stages: one intentional scroll gesture = one stage. The camera rests exactly on a keyframe at each stage.
  var STAGES = [
    { p: 0.000, key: 'W0', n: '01', name: 'Marine Ecosystem' },
    { p: 0.115, key: 'N2', n: '02', name: 'Navigation Buoy' },
    { p: 0.230, key: 'U2', n: '03', name: 'MET Ocean Monitoring' },
    { p: 0.345, key: 'S1', n: '04', name: 'Seabed Current Profiler' },
    { p: 0.460, key: 'O1', n: '05', name: 'Offshore Platforms' },
    { p: 0.575, key: 'O2', n: '06', name: 'Ports & Harbours' },
    { p: 0.690, key: 'D1', n: '07', name: 'Marine Defence Barriers' },
    { p: 0.805, key: 'C1', n: '08', name: 'Communication & Control' },
    { p: 0.930, key: 'W2', n: '09', name: 'Connected Ecosystem' }
  ];
  var ARCS = { '0>1': 2.2, '3>4': 3.0, '5>6': 2.0 };   // lift over the water between distant subjects
  function win(i) { return [STAGES[i].p - 0.035, STAGES[i].p + 0.035]; }
  var NOTES = [
    { id: 'aLantern', side: -1, dy: -30, w: 1 }, { id: 'aSonde', side: 1, dy: 0, w: 2 }, { id: 'aFrame', side: 1, dy: -20, w: 3, near: 1 },
    { id: 'aPlatform', side: 1, dy: -30, w: 4, near: 1 }, { id: 'aPort', side: -1, dy: -30, w: 5, near: 1 }, { id: 'aMdb', side: 1, dy: -50, w: 6, near: 1 }, { id: 'aPole', side: -1, dy: 0, w: 7, near: 1 }
  ].map(function (n) { var w = win(n.w); n.from = w[0]; n.to = w[1]; return n; });
  var PHASES = STAGES.map(function (s, i) { return [i ? (STAGES[i - 1].p + s.p) / 2 : 0, s.n, s.name]; });

  function director(h, p, fr) {
    var base = h.baseCam, B = h.buoy.pos, bc = E.add(B, [0, 1.95, 0]);
    var toCam = E.norm([-B[0], 0, -B[2]]), narrow = fr.A < 1.1;
    function around(a, r, y) { var c = Math.cos(a), s = Math.sin(a); return E.add(B, [(toCam[0] * c + toCam[2] * s) * r, y, (-toCam[0] * s + toCam[2] * c) * r]); }
    var R1 = narrow ? 16.5 : 13.2, oE = -10 * D2R;
    var fr0 = h.byKey.seabed && h.byKey.seabed.pos ? h.byKey.seabed.pos : E.add(B, [-3.2, -14, -4.2]);
    var plat = h.cardPoint(232, 300, 232, 469), port = h.cardPoint(830, 340, 830, 466), pole = h.cardPoint(1290, 300, 1357, 738);
    function P(pos, tgt, fov, dof, focus) { return { pos: pos, target: tgt, fov: fov, dof: dof || 0, focus: focus || E.len(E.sub(tgt, pos)) }; }
    var K = {
      W0: P(base.pos, base.target, 40),
      N2: P(around(oE, R1, 3.3), E.add(B, [0, 2.0, 0]), 32, 6),
      U2: P(around(-10 * D2R, 7.4, -2.9), E.add(B, [0, -1.4, 0]), 40),
      S1: P(E.add(fr0, [5.2, 3.0, 6.2]), E.add(fr0, [0, 0.4, 0]), 44),
      O1: P(E.add(E.mixv(base.pos, plat, 0.1), [0, 1.2, 0]), plat, 24, 3),
      O2: P(E.add(E.mixv(base.pos, port, 0.06), [0, 1.0, 0]), port, 26, 3),
      D1: (function () { var M = h.byKey.mdb && h.byKey.mdb.pos ? h.byKey.mdb.pos : port; var c = E.add(M, [-5.5, 3.4, 15]); return P(c, E.add(M, [0.6, 0.5, 0]), 32, 5); })(),
      // camera stays at the photo's own viewpoint (turn + zoom only): moving it makes the thin pole tear in the depth mesh
      C1: P(base.pos, E.mixv(pole, E.add(B, [0, 2, 0]), 0.3), 30, 0),
      W2: P(E.add(base.pos, [0, 0.4, 0]), base.target, 40)
    };
    var i = 0; while (i < STAGES.length - 2 && p > STAGES[i + 1].p) i++;
    var S0 = STAGES[i], S1 = STAGES[i + 1], cam;
    if (p >= STAGES[STAGES.length - 1].p) { var L = K.W2; cam = { pos: L.pos, target: L.target, fov: L.fov, dof: 0, focus: L.focus }; }
    else {
      var A = K[S0.key], Bk = K[S1.key], k = E.ease(E.clamp((p - S0.p) / (S1.p - S0.p), 0, 1));
      var pos = E.mixv(A.pos, Bk.pos, k), arc = ARCS[i + '>' + (i + 1)]; if (arc) pos[1] += Math.sin(Math.PI * k) * arc;
      // focus racks with the move: sharp at both ends, softer mid-flight
      cam = { pos: pos, target: E.mixv(A.target, Bk.target, k), fov: E.lerp(A.fov, Bk.fov, k), dof: E.lerp(A.dof, Bk.dof, k) + Math.sin(Math.PI * k) * 2, focus: E.lerp(A.focus, Bk.focus, k) };
    }
    cam.rest = Math.max(1 - E.smooth(p / 0.06), E.smooth((p - 0.86) / 0.07));
    return cam;
  }

  var CONFIG = { anchors: ANCHORS, signals: SIGNALS, links: LINKS, director: director, models: MODELS, seabed: -14,
    flow: [0.62, 0.78], sun: [-0.42, 0.66, 0.62], sunColor: [1.55, 1.45, 1.28], waterColor: [0.17, 0.31, 0.36], vignette: 0.32, mobileFocusX: 520 };

  // ----------------------------------------------------------------- mount
  function mount(root, opts) {
    var doc = root.ownerDocument, reduced = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var loader = root.querySelector('[data-amro-loader]'), bar = root.querySelector('[data-amro-progress]');
    var section = root.closest('[data-amro-hero-section]') || root;
    function fallback(r) {
      var why = (r && r.message) || String(r);
      root.classList.add('amro-hero--fallback', 'is-ready', 'is-intro'); section.classList.add('amro-hero-section--fallback'); if (loader) loader.classList.add('is-done');
      // the poster is cover-fitted like the live scene, so the copy keeps its composition
      function fit() { var w = root.clientWidth || global.innerWidth, h = root.clientHeight || global.innerHeight, s = Math.max(w / 1536, h / 1024);
        root.style.setProperty('--is', s.toFixed(5)); root.style.setProperty('--ix0', (w / 2 - 768 * s).toFixed(1) + 'px'); root.style.setProperty('--iy0', (h / 2 - 512 * s).toFixed(1) + 'px'); }
      fit(); global.addEventListener('resize', fit);
      if (global.console) console.warn('[AMRO] 3D hero not running, showing the still poster. Reason: ' + why);
      if (opts.showFallbackNotice) {
        var n = doc.createElement('div'); n.className = 'amro-glnote'; n.setAttribute('role', 'status');
        var noGL = /webgl/i.test(why);
        n.innerHTML = '<b>3D preview unavailable here</b><span>' + (noGL ? 'This browser has WebGL2 turned off. Open the page in Chrome or Edge to see the interactive 3D hero.' : 'The 3D scene could not load (' + why.replace(/[<>&]/g, '').slice(0, 80) + ').') + '</span>';
        root.appendChild(n);
      }
    }
    var ok = (function () { try { return !!doc.createElement('canvas').getContext('webgl2'); } catch (e) { return false; } })();
    if (!ok || opts.forceFallback) { fallback('WebGL2 unavailable'); return null; }
    var hero = new E.Hero(root, Object.assign({}, CONFIG, { assets: opts.assets, scene: opts.scene, preserve: !!opts.preserve,
      onProgress: function (k) { if (bar) bar.style.transform = 'scaleX(' + (0.12 + 0.88 * k) + ')'; }, onFrame: function (h) { story(h); } }));
    root.__amroHero = hero;

    var dom = []; root.querySelectorAll('.amro-anchor[data-anchor]').forEach(function (el) { dom.push({ el: el, anchor: el.getAttribute('data-anchor') }); }); hero.domAnchors = dom;
    var notes = NOTES.map(function (a) { return { def: a, el: root.querySelector('[data-note="' + a.id + '"]'), a: 0 }; }).filter(function (n) { return n.el; });
    var copy = root.querySelector('[data-amro-copy]'), creds = root.querySelector('[data-amro-creds]'), hotspots = root.querySelector('[data-amro-hotspots]');
    var shade = root.querySelector('[data-amro-shade]'), hint = root.querySelector('[data-amro-scrollhint]');
    var phaseEl = root.querySelector('[data-amro-phase]'), veil = root.querySelector('[data-amro-waterline]'), dragHint = root.querySelector('[data-amro-draghint]');
    var hsHover = 0;

    var lift = Array.prototype.slice.call(root.querySelectorAll('.amro-eyebrow, .amro-h1 .l, .amro-lead, .amro-actions'));
    var hsBtns = Array.prototype.slice.call(root.querySelectorAll('.amro-hs')), backBtn = root.querySelector('[data-amro-back]'), backState = null;
    function story(h) {
      var p = h.p, copyK = 1 - E.smooth((p - 0.01) / 0.06), drift = E.clamp(p / 0.1, 0, 1);
      if (copy) { copy.style.opacity = copyK.toFixed(3); copy.style.visibility = copyK < 0.01 ? 'hidden' : ''; }
      lift.forEach(function (el, i) { el.style.translate = '0 ' + (-drift * drift * (150 - i * 22) - drift * 16).toFixed(1) + 'px'; });
      if (creds) creds.style.opacity = (1 - E.smooth((p - 0.02) / 0.05)).toFixed(3);
      var hsOn = h.intro >= 1 && !h.blend && h.cam.pos[1] > 0.3 && p < 0.97;
      if (hotspots && hotspots.__on !== hsOn) { hotspots.__on = hsOn; hotspots.classList.toggle('is-on', hsOn); if (!hsOn) closeCard(); }
      if (hsOn) hsBtns.forEach(function (b) {   // the object already in focus keeps no marker; rest-only markers live in the wide view
        var s = b.getAttribute('data-go-stage'), wrap = b.parentNode, hide = s != null ? Math.abs(p - STAGES[+s].p) < 0.012 : (wrap.hasAttribute('data-rest-only') && p > 0.004);
        if (wrap.__hide !== hide) { wrap.__hide = hide; wrap.classList.toggle('is-hidden', hide); }
      });
      if (hint) hint.classList.toggle('is-hidden', p > 0.03 || !!h.pageOff);
      if (phaseEl) { var ph = PHASES[0]; PHASES.forEach(function (x) { if (p >= x[0]) ph = x; }); var pOn = p > 0.05 && p < 0.97;
        if (phaseEl.__id !== ph[1]) { phaseEl.__id = ph[1]; phaseEl.querySelector('b').textContent = ph[1]; phaseEl.querySelector('span').textContent = ph[2]; phaseEl.classList.remove('is-swap'); void phaseEl.offsetWidth; phaseEl.classList.add('is-swap'); }
        phaseEl.classList.toggle('is-on', pOn); phaseEl.style.setProperty('--pp', p.toFixed(4)); }
      var showcase = Math.abs(p - STAGES[1].p) < 0.025; root.classList.toggle('is-showcase', showcase); root.classList.toggle('is-under', h.cam.pos[1] < 0);
      if (dragHint) dragHint.classList.toggle('is-on', showcase && !h.drag.used);
      var spread = Math.max(Math.min(240, Math.max(110, h.cw * 0.1)), (h.anchors.buoyBase.pxPerM || 40) * 1.3 + 36), cx = h.anchors.buoyBase.screen[0], leaders = [];
      notes.forEach(function (n) {
        var d = n.def, tgt = (p > d.from && p < d.to) ? 1 : 0; n.a += (tgt - n.a) * 0.2;
        var A = h.anchors[d.id]; if (!A) return;
        var lx = d.near ? A.screen[0] + d.side * 90 : cx + d.side * spread;
        if (!n.w) n.w = n.el.offsetWidth || 220;
        lx = d.side > 0 ? Math.min(lx, h.cw - n.w - (h.cw > 760 ? 96 : 16)) : Math.max(lx, n.w + 16);
        n.lx = lx; n.ly = E.clamp(A.screen[1] + d.dy, 96, h.ch - 60);
      });
      [-1, 1].forEach(function (side) {
        var vis = notes.filter(function (n) { return n.def.side === side && n.a > 0.02 && n.ly != null; }).sort(function (x, y) { return x.ly - y.ly; });
        for (var i = 1; i < vis.length; i++) { var hh = (vis[i - 1].el.offsetHeight || 70) / 2 + (vis[i].el.offsetHeight || 70) / 2 + 12; if (vis[i].ly - vis[i - 1].ly < hh) vis[i].ly = vis[i - 1].ly + hh; }
      });
      notes.forEach(function (n) {
        if (n.ly == null) return; var d = n.def, A = h.anchors[d.id];
        n.el.style.transform = 'translate3d(' + n.lx.toFixed(1) + 'px,' + n.ly.toFixed(1) + 'px,0) translate(' + (d.side < 0 ? '-100%' : '0') + ',-50%)';
        n.el.style.opacity = n.a.toFixed(3); n.el.style.visibility = n.a < 0.02 || !A.vis ? 'hidden' : 'visible';
        leaders.push({ anchor: d.id, x: n.lx + (d.side < 0 ? 6 : -6), y: n.ly, a: A.vis ? n.a : 0 });
      });
      h.leaders = leaders;
      var under = h.cam.pos[1] < 0, netK = Math.max(hsHover * 0.8, E.smooth((p - 0.75) / 0.05) * (1 - E.smooth((p - 0.965) / 0.025)));
      h.fxWeights = { net: netK, signals: under ? 0 : 1 };
      if (veil) { var y = h.cam.pos[1]; veil.style.opacity = (Math.max(0, 1 - Math.abs(y + 0.15) / 0.9) * 0.85).toFixed(3); }
      if (shade) shade.style.opacity = (E.smooth((p - 0.95) / 0.05) * 0.97).toFixed(3);
      root.classList.toggle('is-scrolled', p > 0.03);
      if (opts.onStory) opts.onStory(p, h);
    }

    // v4.3: the hero no longer uses page scroll to drive the camera. It is one screen tall and scrolls away like any section.
    // The camera follows hero.scrollP (the director's stage cursor), which only the markers and Back change.
    function scroller() { var el = section.parentElement; while (el && el !== doc.body && el !== doc.documentElement) { var oy = getComputedStyle(el).overflowY; if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 1) return el; el = el.parentElement; } return null; }
    function onScroll() { var r = section.getBoundingClientRect(), vh = global.innerHeight; hero.visible = r.bottom > 0 && r.top < vh; hero.pageOff = r.top < -vh * 0.03; }
    doc.addEventListener('scroll', onScroll, { passive: true, capture: true }); global.addEventListener('resize', onScroll, { passive: true });
    hero.snapDirect = true; hero.scrollP = 0;
    function inView() { var r = section.getBoundingClientRect(); return r.bottom > global.innerHeight * 0.5 && r.top < global.innerHeight * 0.5; }
    function toHero() { var r = section.getBoundingClientRect(), sc = scroller(), top = sc ? sc.getBoundingClientRect().top : 0; if (Math.abs(r.top - top) > 2) (sc || global).scrollBy({ top: r.top - top, behavior: reduced ? 'auto' : 'smooth' }); }
    function goTo() { toHero(); }
    // click-to-explore: the camera eases straight to the object's predefined viewpoint (the same director keyframe as before);
    // page scroll is never touched
    function jumpTo(i, fromBtn) {
      i = Math.max(0, Math.min(STAGES.length - 1, i));
      if (!i) { goBack(); return; }
      if (Math.abs(hero.scrollP - STAGES[i].p) < 0.004 || hero.blend) return;
      if (!backState) backState = { p: 0, focus: fromBtn || null };
      closeCard(true); hero.startBlend(1250); hero.scrollP = STAGES[i].p;
      root.setAttribute('data-stage-index', i);
      if (backBtn) backBtn.hidden = false;
    }
    function goBack() {
      if (!backState) return; var s = backState; backState = null;
      hero.startBlend(1250); hero.scrollP = s.p; root.setAttribute('data-stage-index', 0);
      if (backBtn) backBtn.hidden = true;
      if (s.focus && s.focus.focus) setTimeout(function () { try { s.focus.focus({ preventScroll: true }); } catch (e) { } }, 1300);
    }
    // rail / "Begin the journey": bring the hero into view if needed, then select (0 = wide view)
    function stageTo(i) { if (!inView()) toHero(); if (i) jumpTo(i); else goBack(); }
    hero.stageTo = stageTo; hero.jumpTo = jumpTo; hero.goBack = goBack;
    root.querySelectorAll('[data-go-stage]').forEach(function (b) { b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); jumpTo(parseInt(b.getAttribute('data-go-stage'), 10), b); }); });
    if (backBtn) backBtn.addEventListener('click', function (e) { e.stopPropagation(); goBack(); });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && backState && inView() && !/INPUT|TEXTAREA/.test((e.target || {}).tagName || '')) { e.preventDefault(); goBack(); } });
    root.querySelectorAll('[data-amro-goto]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); var v = a.getAttribute('data-amro-goto'); if (v.charAt(0) === 's') stageTo(parseInt(v.slice(1), 10)); else goTo(); }); });

    var fine = global.matchMedia && global.matchMedia('(pointer: fine)').matches;
    root.addEventListener('pointermove', function (e) {
      var r = root.getBoundingClientRect();
      if (fine) { hero.mouse.x = E.clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1); hero.mouse.y = E.clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1); }
      if (hero.drag.active) { var dx = e.clientX - hero.drag.x; hero.drag.x = e.clientX; var d = dx * 0.006; hero.drag.off = E.clamp(hero.drag.off + d, -1.2, 1.2); hero.drag.v = d / 0.016; }
    });
    root.addEventListener('pointerleave', function () { hero.mouse.x = 0; hero.mouse.y = 0; });
    root.addEventListener('pointerdown', function (e) { if (!root.classList.contains('is-showcase') || e.target.closest('a,button')) return; hero.drag.active = true; hero.drag.x = e.clientX; hero.drag.used = true; root.classList.add('is-dragging'); try { root.setPointerCapture(e.pointerId); } catch (x) { } });
    function endDrag() { hero.drag.active = false; root.classList.remove('is-dragging'); }
    root.addEventListener('pointerup', endDrag); root.addEventListener('pointercancel', endDrag);
    root.addEventListener('keydown', function (e) { if (!root.classList.contains('is-showcase')) return; if (e.key === 'ArrowLeft') { hero.drag.v = -1.6; hero.drag.used = true; } if (e.key === 'ArrowRight') { hero.drag.v = 1.6; hero.drag.used = true; } });

    var card = root.querySelector('[data-amro-card]'), openBtn = null;
    var FOCUS = { hsPlatform: { px: [190, 360], card: [190, 469], fov: 30 }, hsPort: { px: [900, 410], card: [900, 466], fov: 28 }, hsPole: { px: [1300, 520], card: [1300, 738], fov: 32 }, hsShore: { px: [1180, 760], fov: 32 } };
    function openCard(btn) {
      var stageTo = hero.stageTo;
      var id = btn.getAttribute('data-anchor'); if (id === 'hsBuoy') { stageTo(1); return; }
      if (openBtn === btn) { closeCard(); return; }
      closeCard(true); openBtn = btn; btn.setAttribute('aria-expanded', 'true'); btn.classList.add('is-active');
      card.querySelector('[data-card-tag]').textContent = btn.getAttribute('data-tag'); card.querySelector('[data-card-title]').textContent = btn.getAttribute('data-title'); card.querySelector('[data-card-body]').textContent = btn.getAttribute('data-body');
      card.hidden = false; requestAnimationFrame(function () { card.classList.add('is-open'); });
      var f = FOCUS[id]; if (f && !reduced) { var tg = f.card ? hero.cardPoint(f.px[0], f.px[1], f.card[0], f.card[1]) : hero.groundPoint(f.px[0], f.px[1]); hero.focusCam = { pos: E.add(hero.baseCam.pos, [0, 0, -1.5]), target: tg, fov: f.fov }; hero.focus = id; }
      hsHover = id === 'hsPole' ? 1 : 0;
    }
    function closeCard(silent) { if (!openBtn) return; openBtn.setAttribute('aria-expanded', 'false'); openBtn.classList.remove('is-active'); var prev = openBtn; openBtn = null; hero.focus = null; hsHover = 0; card.classList.remove('is-open'); setTimeout(function () { if (!openBtn) card.hidden = true; }, 260); if (!silent && prev && card.contains(doc.activeElement)) prev.focus(); }
    root.querySelectorAll('[data-hotspot]').forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); openCard(b); }); });   // shoreline sensors: info card (no tour stage)
    if (card) { card.querySelector('[data-card-close]').addEventListener('click', function () { closeCard(); }); card.addEventListener('click', function (e) { e.stopPropagation(); }); }
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeCard(); }); root.addEventListener('click', function () { closeCard(); });

    var ro = new ResizeObserver(function () { if (!hero.models) return; hero.resize(); if (!hero.running) hero.tick(0); }); ro.observe(root);
    doc.addEventListener('visibilitychange', function () { if (doc.hidden) hero.stop(); else hero.start(); });
    hero.goTo = goTo;
    return hero.init().then(function () {
      hero.resize(); onScroll(); hero.tick(0); root.classList.add('is-ready'); if (loader) loader.classList.add('is-done');
      setTimeout(function () { root.classList.add('is-intro'); hero.introStart = performance.now(); hero.start(); }, reduced ? 0 : 250);
      return hero;
    }).catch(function (e) { fallback(e); });
  }

  // ---------------------------------------------------- editorial chapters
  // Scroll-linked progress for every [data-scene] (0 → 1 across its scroll span), smoothed, reversible.
  function chapters(doc) {
    var reduced = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var scenes = Array.prototype.slice.call(doc.querySelectorAll('[data-scene]')).map(function (el) { return { el: el, p: 0, s: 0, kind: el.getAttribute('data-scene') }; });
    var reveals = Array.prototype.slice.call(doc.querySelectorAll('[data-reveal]'));
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle('is-in', e.isIntersecting); }); }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
    reveals.forEach(function (r) { io.observe(r); });
    var rail = doc.querySelector('[data-rail]'), railItems = rail ? Array.prototype.slice.call(rail.querySelectorAll('[data-ch]')) : [];
    var chs = Array.prototype.slice.call(doc.querySelectorAll('[data-chapter]'));
    var heroSec = doc.querySelector('[data-amro-hero-section]');
    function heroChapter() {
      var h = doc.querySelector('[data-amro-hero]').__amroHero; var p = h ? h.p : 0;
      return p < 0.065 ? 1 : 2;
    }
    // 05 — focus pull. 0–.12 equipment sharp · .12–.48 data links draw (pulses travel the drawn part) · .48–.80 focus shifts to the dashboards · then hold
    function intel(s) {
      var el = s.el, p = s.s, draw = E.clamp((p - 0.12) / 0.36, 0, 1), shift = E.smooth((p - 0.48) / 0.32);
      if (shift > 0.995) shift = 1; el.style.setProperty('--draw', draw.toFixed(4)); el.style.setProperty('--shift', shift.toFixed(4)); el.classList.toggle('is-focused', shift === 1);
      var svg = el.querySelector('.links'), host = el.querySelector('[data-pulses]'); if (!svg || !host) return;
      if (!el.__links) {
        el.__links = Array.prototype.slice.call(svg.querySelectorAll('[data-link]')).map(function (path, i) {
          var L = path.getTotalLength(), dots = [0, 1].map(function () { var d = doc.createElement('i'); host.appendChild(d); return d; });
          var node = doc.createElement('b'); host.appendChild(node); return { path: path, L: L, dots: dots, node: node, i: i };
        });
      }
      var W = svg.clientWidth, H = svg.clientHeight, t = performance.now() / 1000;
      el.__links.forEach(function (k) {
        var reach = k.L * draw;
        k.dots.forEach(function (d, j) {
          if (reduced || draw < 0.03) { d.style.opacity = 0; return; }
          var u = ((t * (0.42 + k.i * 0.07) + j * 0.5 + k.i * 0.21) % 1), pt = k.path.getPointAtLength(u * reach);
          d.style.transform = 'translate3d(' + (pt.x / 600 * W).toFixed(1) + 'px,' + (pt.y / 400 * H).toFixed(1) + 'px,0)';
          d.style.opacity = (Math.sin(Math.PI * u) * Math.min(1, draw * 3) * 0.95).toFixed(3);
        });
        var end = k.path.getPointAtLength(k.L); k.node.style.transform = 'translate3d(' + (end.x / 600 * W).toFixed(1) + 'px,' + (end.y / 400 * H).toFixed(1) + 'px,0)';
        k.node.style.opacity = draw > 0.97 ? 1 : 0;
      });
    }
    function tick() {
      var vh = global.innerHeight;
      scenes.forEach(function (s) {
        var r = s.el.getBoundingClientRect(), total = Math.max(1, r.height - vh);
        s.p = E.clamp(-r.top / total, 0, 1); s.s += (s.p - s.s) * (reduced ? 1 : 0.14);
        s.el.style.setProperty('--p', s.s.toFixed(4));
        if (s.kind === 'intel') intel(s);
        if (s.kind === 'track') {
          var tr = s.el.querySelector('[data-track]'); if (tr) { var max = tr.scrollWidth - s.el.clientWidth; tr.style.transform = 'translate3d(' + (-s.s * Math.max(0, max)).toFixed(1) + 'px,0,0)'; }
        }
        if (s.kind === 'steps') {
          var items = s.el.querySelectorAll('[data-step]'), n = items.length, idx = Math.min(n - 1, Math.floor(s.s * n * 0.999));
          items.forEach(function (it, i) { it.classList.toggle('is-active', i === idx); });
          s.el.querySelectorAll('[data-step-img]').forEach(function (im, i) { im.classList.toggle('is-active', i === idx); });
        }
      });
      // chapter rail
      var cur = 1; var hr = heroSec.getBoundingClientRect();
      if (hr.bottom > vh * 0.5) cur = heroChapter();
      else chs.forEach(function (c) { var r = c.getBoundingClientRect(); if (r.top < vh * 0.55) cur = parseInt(c.getAttribute('data-chapter'), 10); });
      railItems.forEach(function (it) { it.classList.toggle('is-current', parseInt(it.getAttribute('data-ch'), 10) === cur); });
      // rail + light-section state now live in amro-sections.js
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
    railItems.forEach(function (it) {
      it.addEventListener('click', function (e) {
        e.preventDefault(); var n = parseInt(it.getAttribute('data-ch'), 10), h = doc.querySelector('[data-amro-hero]').__amroHero;
        if (n <= 2 && h && h.stageTo) { h.stageTo(n === 1 ? 0 : 1); return; }
        var t = doc.querySelector('[data-chapter="' + n + '"]'); if (t) t.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
      });
    });
  }

  global.AmroHero = { mount: mount, chapters: chapters, config: CONFIG };
})(window);
