/* =====================================================================
   PLANNED DIET – interaction layer built on Motion (motion.dev)
   Loaded with `defer` after app.js, so the app is usable instantly and
   this only enhances it. Everything works without it (offline, old
   browsers, reduced motion).
   - Springs for presses, 2px hover lifts, modals and toasts (all under 300ms)
   - Hero: word-by-word entrance + scroll-linked fade/scale (Apple style)
   - Scroll story: sticky step counter driven by which step is in view
   - Count-up numbers, ring draw-in, list staggers on every re-render
   - Nav turns dark while it sits over the green hero
   ===================================================================== */
(function () {
  const M = window.Motion;
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE = matchMedia('(pointer: fine)').matches;
  const $ = (s, e = document) => e.querySelector(s);
  const $$ = (s, e = document) => [...e.querySelectorAll(s)];
  const OK = !!(M && M.animate) && !REDUCED;

  // Shared motion tokens: quick, slightly springy, never slow
  const snap = { type: 'spring', stiffness: 520, damping: 34, mass: 0.8 };
  const soft = { type: 'spring', stiffness: 260, damping: 30 };
  const ease = [0.2, 0.8, 0.2, 1];

  const FX = window.FX = {
    view() {}, bind() {}, celebrate() {}
  };

  /* ---------- Nav: dark while over the green hero (works without Motion too) ---------- */
  const nav = $('#nav');
  const heroBand = $('#v-home .band-green');
  const navTone = () => {
    const onHome = document.body.dataset.view === 'home';
    const h = heroBand ? heroBand.offsetHeight : 0;
    nav.classList.toggle('on-dark', onHome && scrollY < h - 52);
  };
  addEventListener('scroll', navTone, { passive: true });
  addEventListener('hashchange', () => requestAnimationFrame(navTone));
  navTone();

  /* ---------- Scroll story: highlight the step nearest the middle of the screen ---------- */
  const steps = $$('.story-step'), num = $('#storyNum'), bar = $('#storyBar');
  let activeStep = 1;
  const setStep = n => {
    if (n === activeStep) return; activeStep = n;
    steps.forEach(s => s.classList.toggle('on', +s.dataset.step === n));
    if (bar) bar.style.width = (n / steps.length * 100) + '%';
    if (!num) return;
    if (OK) {
      M.animate(num, { opacity: [1, 0], y: [0, -24] }, { duration: 0.12 }).then(() => {
        num.textContent = n; M.animate(num, { opacity: [0, 1], y: [24, 0] }, snap);
      });
    } else num.textContent = n;
  };
  const storyTick = () => {
    if (!steps.length || document.body.dataset.view !== 'home') return;
    const mid = innerHeight / 2; let best = 1, bestD = Infinity;
    steps.forEach(s => { const r = s.getBoundingClientRect(); const d = Math.abs(r.top + r.height / 2 - mid); if (d < bestD) { bestD = d; best = +s.dataset.step; } });
    setStep(best);
  };
  addEventListener('scroll', () => requestAnimationFrame(storyTick), { passive: true });

  /* ---------- Count-up numbers (also runs without Motion, instantly) ---------- */
  const countUp = el => {
    if (el.dataset.cb) return; el.dataset.cb = 1;
    const end = +el.dataset.count; if (!end) return;
    if (!OK) { el.textContent = end; return; }
    const run = () => M.animate(0, end, { duration: 0.9, ease, onUpdate: v => { el.textContent = Math.round(v); } });
    M.inView(el, () => { run(); }, { amount: 0.6 });
  };

  if (!OK) {
    FX.bind = () => $$('[data-count]').forEach(countUp);
    FX.bind();
    return;
  }

  /* ---------- Presses & hovers: springy, instant feedback ---------- */
  const PRESS = '.btn,.btn-hero,.pick,.opt,.day,.check,.try-chip,.island-btn,.alt,.fav,.r-card,.tile,.founder,.streak,.avatar';
  const bindPress = root => {
    const els = $$(PRESS, root).filter(el => !el.dataset.fxp);
    els.forEach(el => { el.dataset.fxp = 1; });
    if (!els.length) return;
    M.press(els, el => {
      const big = el.matches('.r-card,.tile,.founder');
      M.animate(el, { scale: big ? 0.98 : 0.95 }, snap);
      return () => M.animate(el, { scale: 1 }, { type: 'spring', stiffness: 700, damping: 22 });
    });
    if (FINE) {
      const lift = els.filter(el => el.matches('.r-card,.tile,.founder'));
      if (lift.length) M.hover(lift, el => {
        M.animate(el, { y: -2 }, snap);
        return () => M.animate(el, { y: 0 }, snap);
      });
    }
  };

  /* ---------- Reveals: fade + rise as things scroll into view ---------- */
  const reveal = (el, delay = 0) => {
    if (el.dataset.fxr) return; el.dataset.fxr = 1;
    const r = el.getBoundingClientRect();
    if (r.top < innerHeight * 0.92 && r.bottom > 0) { // already visible: tiny pop, no hiding
      M.animate(el, { opacity: [0.001, 1], y: [16, 0] }, { ...soft, delay });
      return;
    }
    el.style.opacity = 0; el.style.transform = 'translateY(28px)';
    M.inView(el, () => { M.animate(el, { opacity: 1, y: [28, 0] }, { ...soft, delay }); }, { amount: 0.2 });
  };
  const staggerKids = parent => {
    if (parent.dataset.fxs) return; parent.dataset.fxs = 1;
    const kids = [...parent.children];
    const r = parent.getBoundingClientRect();
    const go = () => M.animate(kids, { opacity: [0, 1], y: [24, 0], scale: [0.98, 1] }, { ...soft, delay: M.stagger(0.05) });
    if (r.top < innerHeight * 0.92) go();
    else { kids.forEach(k => { k.style.opacity = 0; }); M.inView(parent, () => { go(); }, { amount: 0.15 }); }
  };

  /* ---------- Lists that re-render (plan meals, dashboard cards, recipe grid, history) ---------- */
  // .meals (day tabs) and .r-grid (filters) animate on every change; the rest only right after a page change,
  // so ticking a meal on the dashboard never makes the cards flash.
  const ALWAYS = '.meals,.r-grid', ON_ENTER = '.dash,.metrics,.h-list,.prof';
  let armed = true;
  const animateLists = root => {
    $$(armed ? ALWAYS + ',' + ON_ENTER : ALWAYS, root).forEach(list => {
      const fresh = [...list.children].filter(k => !k.dataset.fxl);
      fresh.forEach(k => { k.dataset.fxl = 1; });
      if (!fresh.length) return;
      const vis = fresh.filter(k => k.getBoundingClientRect().top < innerHeight).slice(0, 12);
      if (vis.length) M.animate(vis, { opacity: [0, 1], y: [14, 0] }, { duration: 0.28, ease, delay: M.stagger(0.03) });
    });
  };

  /* ---------- Ring draw-in on the home tile ---------- */
  const drawRings = () => $$('[data-ring]').forEach(c => {
    if (c.dataset.fxd) return; c.dataset.fxd = 1;
    const off = 377 * (1 - +c.dataset.ring);
    M.inView(c, () => { M.animate(c, { strokeDashoffset: [377, off] }, { duration: 1.1, ease }); }, { amount: 0.5 });
  });

  FX.bind = (root = document) => {
    $$('[data-count]', root).forEach(countUp);
    bindPress(root);
    // Sections no longer fade up one by one (a generic tell); the hero entrance and scroll story carry the motion.
    animateLists(root);
    drawRings();
  };

  /* ---------- Page transitions ---------- */
  FX.view = el => {
    if (!el) return;
    M.animate(el, { opacity: [0.4, 1] }, { duration: 0.18, ease });
    armed = true; setTimeout(() => { armed = false; }, 500);
    requestAnimationFrame(() => { FX.bind(el); navTone(); });
  };

  /* ---------- Day complete: stamp, ring, flame (Jitter "Session Complete") ---------- */
  FX.celebrate = wrap => {
    requestAnimationFrame(() => {
      const stamp = $('.stamp', wrap), ring = $('.ring-wrap', wrap), flame = $('.streak .ico');
      if (stamp) M.animate(stamp, { scale: [0.3, 1], rotate: [-12, 0], opacity: [0, 1] }, { type: 'spring', stiffness: 500, damping: 14 });
      if (ring) M.animate(ring, { scale: [1, 1.07, 1] }, { duration: 0.5, ease });
      if (flame) M.animate(flame, { scale: [1, 1.4, 1], rotate: [0, -12, 0] }, { duration: 0.55, ease });
      const isl = $('#islandBtn'); if (isl) M.animate(isl, { scale: [1, 1.08, 1] }, { duration: 0.45, ease });
    });
  };

  /* ---------- Hero entrance: words rise in, then scroll-linked fade (Apple style) ---------- */
  $$('#v-home [data-fx="word"]').forEach(line => {
    const words = line.textContent.trim().split(/\s+/);
    line.innerHTML = words.map(w => `<span class="w8" style="display:inline-block">${w}</span>`).join(' ');
  });
  const words = $$('#v-home .w8');
  if (words.length && document.body.dataset.view === 'home') {
    M.animate(words, { opacity: [0, 1], y: [40, 0], filter: ['blur(6px)', 'blur(0px)'] }, { ...soft, delay: M.stagger(0.04) });
    const rot = $('#rot'); if (rot) M.animate(rot, { opacity: [0, 1], y: [40, 0] }, { ...soft, delay: 0.16 });
  }
  // Only the headline drifts back on scroll; the buttons stay fully bright
  const heroHead = $('#heroTitle');
  if (heroHead && M.scroll) {
    M.scroll(M.animate(heroHead, { opacity: [1, 0.35], scale: [1, 0.95], y: [0, 40] }, { ease: 'linear' }),
      { target: heroBand, offset: ['start start', 'end start'] });
  }

  /* ---------- Modal + toast springs ---------- */
  const modal = $('#modal');
  if (modal) new MutationObserver(() => {
    if (modal.open) M.animate($('.m-box', modal), { opacity: [0, 1], scale: [0.94, 1], y: [16, 0] }, snap);
  }).observe(modal, { attributes: true, attributeFilter: ['open'] });
  // re-bind presses inside modal content as it changes
  if (modal) new MutationObserver(() => bindPress(modal)).observe($('#mBody'), { childList: true });
  const toasts = $('#toasts');
  if (toasts) new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => {
    if (n.nodeType === 1) M.animate(n, { opacity: [0, 1], y: [24, 0], scale: [0.9, 1] }, { type: 'spring', stiffness: 500, damping: 26 });
  }))).observe(toasts, { childList: true });

  /* ---------- Re-bind whenever a page re-renders its content ---------- */
  let pending = false;
  new MutationObserver(() => {
    if (pending) return; pending = true;
    requestAnimationFrame(() => { pending = false; const v = $('.view.active'); if (v) FX.bind(v); });
  }).observe($('#main'), { childList: true, subtree: true });

  FX.bind();
  setTimeout(() => { armed = false; }, 600);
  storyTick();
})();
