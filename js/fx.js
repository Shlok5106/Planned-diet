/* =====================================================================
   Planned Diet – motion + home demos (GSAP, ScrollTrigger, SplitText,
   DrawSVG, Lenis). Loaded with `defer` after app.js.

   The app never depends on this file: it only calls FX.view / FX.bind /
   FX.celebrate when they exist. The home demos (diet switcher, mini
   dashboard, marquee names) work with or without animation.
   Reduced motion: no smooth scroll, no pinning, no decoration.
   ===================================================================== */
(function () {
  const $ = (s, e = document) => e.querySelector(s);
  const $$ = (s, e = document) => [...e.querySelectorAll(s)];
  const G = window.gsap;
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE = matchMedia('(pointer: fine)').matches;
  const OK = !!(G && window.ScrollTrigger) && !REDUCED;
  const fmt = n => Math.round(n).toLocaleString('en-IN');
  const FX = window.FX = { view() {}, bind() {}, celebrate() {}, confetti() {}, burst() {} };
  const nav = $('#nav');
  const currentView = () => (document.body.dataset.view || (location.hash.slice(1) || 'home'));

  /* ---------- Nav tone: dark while a dark section (or page head band) sits under it ---------- */
  const navTone = () => {
    const y = (nav ? nav.offsetHeight : 52) + 2;
    const under = document.elementsFromPoint(innerWidth / 2, y).find(el => !nav.contains(el));
    nav.classList.toggle('on-dark', !!(under && under.closest('[data-tone="dark"], .page-head')));
  };
  addEventListener('scroll', () => requestAnimationFrame(navTone), { passive: true });
  addEventListener('resize', navTone);

  /* =================== Home demos (work without animation) =================== */
  const PD = () => window.PD && window.PD.DB;
  const RULES = {
    jain: { test: r => r.isJain, what: 'dishes with no onion, garlic or root vegetables' },
    vegetarian: { test: r => !r.nonveg && !r.egg, what: 'vegetarian dishes, never an egg in sight' },
    vegan: { test: r => !r.nonveg && !r.egg && !r.dairy, what: 'dishes with no dairy, egg or meat' },
    eggetarian: { test: r => !r.nonveg, what: 'vegetarian dishes, plus eggs' }
  };
  const ruleShow = diet => {
    const db = PD(); if (!db) return;
    const list = db.filter(RULES[diet].test);
    const step = Math.max(1, Math.floor(list.length / 6));
    const pick = list.filter((_, i) => i % step === 2).slice(0, 6);
    $$('.rule-btn').forEach(b => b.setAttribute('aria-pressed', b.dataset.diet === diet));
    $('#ruleWhat').textContent = RULES[diet].what;
    const out = $('#ruleCount'), from = +out.textContent.replace(/\D/g, '') || 0;
    if (OK) { const o = { v: from }; G.to(o, { v: list.length, duration: .6, ease: 'power3.out', onUpdate: () => out.textContent = fmt(o.v) }); }
    else out.textContent = list.length;
    const ul = $('#ruleList');
    ul.innerHTML = pick.map(r => `<li><button type="button" data-rid="${r.id}"><span class="vm ${(!r.nonveg && !r.egg) ? '' : 'nv'}" aria-hidden="true"></span>${r.name.replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]))}</button></li>`).join('');
    $$('button', ul).forEach(b => b.onclick = () => window.PD.showRecipe(b.dataset.rid));
    if (OK) G.from($$('li', ul), { y: 18, opacity: 0, duration: .45, stagger: .04, ease: 'power3.out' });
  };
  $$('.rule-btn').forEach(b => b.addEventListener('click', () => ruleShow(b.dataset.diet)));

  const MINI_TARGET = 1750;
  const miniUpdate = (fromClick) => {
    const ticks = $$('.mini-tick');
    const sum = ticks.filter(t => t.getAttribute('aria-pressed') === 'true').reduce((a, t) => a + +t.dataset.k, 0);
    const ring = $('#miniRing'), num = $('#miniKcal');
    const off = 100 - Math.min(100, sum / MINI_TARGET * 100);
    if (OK) {
      G.to(ring, { strokeDashoffset: off, duration: .7, ease: 'power3.out' });
      const o = { v: +num.textContent.replace(/\D/g, '') || 0 };
      G.to(o, { v: sum, duration: .6, ease: 'power3.out', onUpdate: () => num.textContent = fmt(o.v) });
    } else { ring.style.strokeDashoffset = off; num.textContent = fmt(sum); }
    if (fromClick && ticks.every(t => t.getAttribute('aria-pressed') === 'true')) FX.confetti();
  };
  $$('.mini-tick').forEach(t => t.addEventListener('click', e => {
    const on = t.getAttribute('aria-pressed') !== 'true';
    t.setAttribute('aria-pressed', on);
    if (on && OK) { const r = t.querySelector('i').getBoundingClientRect(); FX.burst(r.left + r.width / 2, r.top + r.height / 2, 10); G.fromTo(t.querySelector('i'), { scale: .6 }, { scale: 1, duration: .5, ease: 'back.out(3)' }); }
    miniUpdate(true);
  }));

  const fillMarquee = () => {
    const db = PD(); if (!db) return;
    const names = db.filter(r => !r.nonveg && !r.egg).map(r => r.name.replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s+with .*$/i, '').trim()).filter(n => n.length < 26);
    const a = names.filter((_, i) => i % 9 === 1).slice(0, 14), b = names.filter((_, i) => i % 11 === 4).slice(0, 14);
    const row = arr => arr.concat(arr).map(n => `<span>${n.replace(/[<>&]/g, '')}</span>`).join('');
    $('#mq1').innerHTML = row(a); $('#mq2').innerHTML = row(b);
  };

  /* Scroll story (from the live site): the step nearest the middle of the screen is lit, the big number follows */
  let storyStep = 1;
  const storyTick = () => {
    const steps = $$('.story-step'); if (!steps.length || currentView() !== 'home') return;
    const mid = innerHeight / 2; let best = 1, bestD = Infinity;
    steps.forEach(st => { const r = st.getBoundingClientRect(); const d = Math.abs(r.top + r.height / 2 - mid); if (d < bestD) { bestD = d; best = +st.dataset.step; } });
    if (best === storyStep) return;
    const dir = best > storyStep ? 1 : -1; storyStep = best;
    steps.forEach(st => st.classList.toggle('on', +st.dataset.step === best));
    const bar = $('#storyBar'); if (bar) bar.style.transform = `scaleX(${best / steps.length})`;
    const num = $('#storyNum'); if (!num) return;
    if (OK) {
      G.killTweensOf(num.children);
      G.to(num.children, { yPercent: -110 * dir, duration: .2, ease: 'power2.in', onComplete: () => {
        num.innerHTML = `<span>${best}</span>`;
        G.fromTo(num.firstChild, { yPercent: 110 * dir }, { yPercent: 0, duration: .5, ease: 'expo.out' });
      } });
    } else num.textContent = best;
  };
  addEventListener('scroll', () => requestAnimationFrame(storyTick), { passive: true });

  const homeDemos = () => {
    if ($('#ruleList') && !$('#ruleList').children.length) ruleShow('jain');
    if ($('#mq1') && !$('#mq1').children.length) fillMarquee();
  };

  /* =================== Shared effects =================== */
  const layer = document.createElement('div');
  layer.className = 'fx-layer'; layer.setAttribute('aria-hidden', 'true');
  document.body.appendChild(layer);
  const COLORS = ['#165b3d', '#2f8a5a', '#a6e3bd', '#e8a33d', '#f2d16b', '#d64541', '#3b82f6'];
  FX.burst = (x, y, n = 14) => {
    if (!OK) return;
    for (let i = 0; i < n; i++) {
      const p = document.createElement('span');
      p.className = 'fx-bit'; p.style.left = x + 'px'; p.style.top = y + 'px'; p.style.background = COLORS[i % COLORS.length];
      layer.appendChild(p);
      const a = Math.PI * 2 * i / n + Math.random() * .5, d = 40 + Math.random() * 60;
      G.to(p, { x: Math.cos(a) * d, y: Math.sin(a) * d + 30, rotation: (Math.random() - .5) * 400, opacity: 0, scale: .5, duration: .8 + Math.random() * .3, ease: 'power3.out', onComplete: () => p.remove() });
    }
  };
  FX.confetti = () => {
    if (!OK) return;
    const W = innerWidth, H = innerHeight;
    const piece = (x, y, vx, vy, delay) => {
      const p = document.createElement('span');
      p.className = 'fx-conf' + (Math.random() < .35 ? ' rd' : '');
      p.style.left = x + 'px'; p.style.top = y + 'px'; p.style.background = COLORS[(Math.random() * COLORS.length) | 0];
      layer.appendChild(p);
      const tl = G.timeline({ delay, onComplete: () => p.remove() });
      tl.to(p, { x: vx * .6, y: vy, rotation: (Math.random() - .5) * 720, duration: .7, ease: 'power2.out' })
        .to(p, { x: vx + (Math.random() - .5) * 160, y: H + 60 - y, rotationX: Math.random() * 720, duration: 1.6 + Math.random(), ease: 'power1.in' })
        .to(p, { opacity: 0, duration: .3 }, '-=.3');
    };
    for (let i = 0; i < 70; i++) { const l = i % 2 === 0; piece(l ? 10 : W - 10, H - 20, (l ? 1 : -1) * W * (.15 + Math.random() * .35), -H * (.55 + Math.random() * .35), Math.random() * .25); }
    for (let i = 0; i < 50; i++) piece(Math.random() * W, -20, (Math.random() - .5) * 120, H * .25, .3 + Math.random() * .8);
  };

  /* =================== No animation: finish here =================== */
  if (!OK) {
    FX.view = () => { homeDemos(); requestAnimationFrame(navTone); };
    FX.bind = () => {};
    FX.view(); navTone();
    return;
  }

  G.registerPlugin(ScrollTrigger);
  window.SplitText && G.registerPlugin(SplitText);
  window.DrawSVGPlugin && G.registerPlugin(DrawSVGPlugin);
  document.documentElement.classList.add('fx-on');

  /* ---------- Smooth scroll (Lenis) driven by GSAP's ticker ---------- */
  let lenis = null;
  if (window.Lenis) {
    lenis = new Lenis({ lerp: .11, smoothWheel: true });
    FX.lenis = lenis;
    lenis.on('scroll', () => { ScrollTrigger.update(); navTone(); storyTick(); });
    G.ticker.add(t => lenis.raf(t * 1000));
    G.ticker.lagSmoothing(0);
    const modal = $('#modal'); if (modal) modal.setAttribute('data-lenis-prevent', '');
    // pause smooth scroll while a dialog is open
    if (modal) new MutationObserver(() => modal.open ? lenis.stop() : lenis.start()).observe(modal, { attributes: true, attributeFilter: ['open'] });
  }

  /* ---------- Reading progress bar ---------- */
  const prog = document.createElement('div'); prog.className = 'fx-progress'; prog.setAttribute('aria-hidden', 'true');
  document.body.appendChild(prog);
  G.to(prog, { scaleX: 1, ease: 'none', scrollTrigger: { trigger: document.documentElement, start: 0, end: 'max', scrub: .3 } });

  /* ---------- Cursor dot that swells over things you can press ---------- */
  if (FINE) {
    const dot = document.createElement('div'); dot.className = 'cursor-dot'; dot.setAttribute('aria-hidden', 'true'); document.body.appendChild(dot);
    const xTo = G.quickTo(dot, 'x', { duration: .25, ease: 'power3' }), yTo = G.quickTo(dot, 'y', { duration: .25, ease: 'power3' });
    addEventListener('pointermove', e => { xTo(e.clientX); yTo(e.clientY); dot.style.opacity = 1; dot.classList.toggle('big', !!e.target.closest('a,button,[role=button],input[type=range]')); }, { passive: true });
    document.addEventListener('pointerleave', () => { dot.style.opacity = 0; });
  }

  /* ---------- Magnetic primary buttons ---------- */
  const magnet = el => {
    if (!FINE || el.dataset.mag) return; el.dataset.mag = 1;
    const xTo = G.quickTo(el, 'x', { duration: .5, ease: 'elastic.out(1,0.4)' }), yTo = G.quickTo(el, 'y', { duration: .5, ease: 'elastic.out(1,0.4)' });
    el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); xTo((e.clientX - r.left - r.width / 2) * .3); yTo((e.clientY - r.top - r.height / 2) * .4); });
    el.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
  };

  const split = (el, type, mask) => (window.SplitText ? SplitText.create(el, { type, mask, aria: 'auto' }) : null);

  /* =================== Home scenes =================== */
  let homeCtx = null;
  const buildHome = () => {
    if (homeCtx) return;
    homeDemos();
    homeCtx = G.context(() => {
      const mm = G.matchMedia();

      /* 1 · Hero: letters rise through a mask, rim draws itself, scene recedes on scroll */
      const kin = $('#heroTitle');
      const fixed = $$('.kl:not(.kl-rot)', kin).map(l => split(l, 'words,chars', 'lines')).filter(Boolean);
      const intro = G.timeline({ defaults: { ease: 'expo.out' } });
      if (fixed.length) intro.from(fixed.flatMap(x => x.chars), { yPercent: 120, rotate: 6, duration: 1.1, stagger: .02 });
      intro.from('#rotWord', { yPercent: 120, duration: 1, ease: 'expo.out' }, .35);

      /* Rotating word (like the live site): letters of the old word roll up and out, the new one rolls in */
      const WORDS = ['planned', 'balanced', 'Jain-friendly', 'protein-rich', 'portioned'];
      const rw = $('#rotWord');
      const letters = w => { rw.innerHTML = [...w].map(c => `<span class="rc">${c}</span>`).join(''); return $$('.rc', rw); };
      let wi = 0;
      const swap = () => {
        if (document.hidden || currentView() !== 'home' || window.scrollY > innerHeight) return;
        const out = $$('.rc', rw).length ? $$('.rc', rw) : letters(rw.textContent);
        wi = (wi + 1) % WORDS.length;
        G.timeline()
          .to(out, { yPercent: -110, opacity: 0, duration: .26, stagger: .01, ease: 'power3.in' })
          .add(() => { const inc = letters(WORDS[wi]); G.fromTo(inc, { yPercent: 110, opacity: 0 }, { yPercent: 0, opacity: 1, duration: .5, stagger: .016, ease: 'expo.out' }); });
      };
      G.delayedCall(2.6, function loop() { swap(); G.delayedCall(3, loop); });
      intro.from('.hero3-lead, .hero3-ctas', { y: 30, opacity: 0, duration: .9, stagger: .1 }, '-=.75');
      if (window.DrawSVGPlugin) intro.from('.hero-rim ellipse', { drawSVG: '50% 50%', duration: 1.6, ease: 'power2.inOut', stagger: .15 }, '-=1');
      G.to('.hero3-in', { yPercent: -18, scale: .94, opacity: .25, ease: 'none', scrollTrigger: { trigger: '.hero3', start: 'top top', end: 'bottom top', scrub: true } });
      G.to('.hero-rim', { yPercent: 40, scale: 1.25, ease: 'none', scrollTrigger: { trigger: '.hero3', start: 'top top', end: 'bottom top', scrub: true } });

      /* 2 · How it works: steps slide up as they arrive */
      $$('.story-step').forEach(st => G.from(st, { y: 60, duration: .9, ease: 'power3.out', scrollTrigger: { trigger: st, start: 'top 90%', once: true } }));
      const sn = $('#storyNum'); if (sn && !sn.firstElementChild) sn.innerHTML = `<span>${sn.textContent.trim()}</span>`;

      /* Big section headings: words rise through a mask as they arrive */
      $$('#v-home .h2x, #v-home .h3x').forEach(h => {
        const sp = split(h, 'words,lines', 'lines');
        if (sp) G.from(sp.words, { yPercent: 110, duration: .9, stagger: .05, ease: 'expo.out', scrollTrigger: { trigger: h, start: 'top 85%', once: true } });
      });
      $$('#v-home .lead3, .rule-pick, .rule-out, .mini-dash, .f-person, .try-row, .try-note').forEach(el =>
        G.from(el, { y: 40, opacity: 0, duration: .9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } }));

      /* 4 · Feature track: pinned horizontal scroll on wide screens, swipe on phones */
      mm.add('(min-width: 861px)', () => {
        const track = $('#track'), wrap = $('#trackWrap');
        document.documentElement.classList.add('js-track');
        const dist = () => Math.max(0, track.scrollWidth - wrap.clientWidth + 40);
        G.to(track, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: wrap, start: 'center center', end: () => '+=' + dist(), pin: true, scrub: .6, invalidateOnRefresh: true } });
        return () => document.documentElement.classList.remove('js-track');
      });
      // swap demo cycles through options while visible
      const sws = $$('.swap-demo .sw');
      if (sws.length) { let k = 0; const cyc = () => { sws.forEach((e, i) => e.classList.toggle('on', i === k)); k = (k + 1) % sws.length; }; ScrollTrigger.create({ trigger: '.swap-demo', start: 'top bottom', end: 'bottom top', onToggle: self => { clearInterval(window.__swT); if (self.isActive) window.__swT = setInterval(cyc, 1400); } }); }

      /* 5 · Library: giant number counts up, marquees drift and speed up with scroll */
      const big = $('.lib .h-giant [data-n="total"]');
      if (big) { const end = +big.textContent || 411, o = { v: 0 }; G.to(o, { v: end, duration: 1.4, ease: 'power3.out', onUpdate: () => big.textContent = fmt(o.v).replace(/,/g, ''), scrollTrigger: { trigger: big, start: 'top 85%', once: true } }); }
      const rows = $$('.mq-row').map((row, i) => G.fromTo(row, { xPercent: i ? -50 : 0 }, { xPercent: i ? 0 : -50, duration: 46, ease: 'none', repeat: -1 }));
      ScrollTrigger.create({ trigger: '.marquee', start: 'top bottom', end: 'bottom top', onUpdate: self => {
        const v = Math.min(5, Math.abs(self.getVelocity()) / 300) + 1;
        rows.forEach(t => G.to(t, { timeScale: v, duration: .2, overwrite: true, onComplete: () => G.to(t, { timeScale: 1, duration: 1.2 }) }));
      } });

      /* 7 · Final: the logo draws itself, leaf grows */
      if (window.DrawSVGPlugin) G.from('.final-mark .dr', { drawSVG: 0, duration: 1.4, stagger: .12, ease: 'power2.inOut', scrollTrigger: { trigger: '.final3', start: 'top 70%', once: true } });
      G.from('.final-mark .leaf', { scale: 0, rotate: -40, transformOrigin: '0% 100%', duration: .9, ease: 'back.out(2)', delay: .6, scrollTrigger: { trigger: '.final3', start: 'top 70%', once: true } });

      $$('#v-home .cta').forEach(magnet);
    });
    requestAnimationFrame(() => { ScrollTrigger.refresh(); navTone(); });
  };
  const killHome = () => {
    if (!homeCtx) return;
    homeCtx.revert(); homeCtx = null;
    document.documentElement.classList.remove('js-track');
    clearInterval(window.__swT);
  };

  /* =================== App pages =================== */
  let armed = false;
  FX.bind = (root = document) => {
    if (!armed) return;
    const v = $('.view.active'); if (!v || v.id === 'v-home') return;
    const head = $('.page-head h2', v);
    if (head && !head.dataset.fxs && window.SplitText) { head.dataset.fxs = 1; const sp = split(head, 'words,lines', 'lines'); if (sp) G.from(sp.words, { yPercent: 110, duration: .8, stagger: .04, ease: 'expo.out' }); }
    const cards = $$('.card, .metric, .meal, .r-card, .h-item', v).filter(c => !c.dataset.fxc && c.getBoundingClientRect().top < innerHeight).slice(0, 14);
    cards.forEach(c => c.dataset.fxc = 1);
    if (cards.length) G.from(cards, { y: 26, opacity: 0, duration: .55, stagger: .04, ease: 'power3.out', clearProps: 'transform,opacity' });
  };

  FX.view = el => {
    const v = currentView();
    if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
    if (v === 'home') buildHome(); else killHome();
    if (el && v !== 'home') G.fromTo(el, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: .5, ease: 'power3.out', clearProps: 'transform,opacity' });
    armed = true; setTimeout(() => { armed = false; }, 700);
    requestAnimationFrame(() => { FX.bind(el); ScrollTrigger.refresh(); navTone(); });
  };

  FX.celebrate = wrap => {
    requestAnimationFrame(() => {
      const stamp = $('.stamp', wrap); if (stamp) G.fromTo(stamp, { scale: .3, rotate: -14, opacity: 0 }, { scale: 1, rotate: 0, opacity: 1, duration: .8, ease: 'elastic.out(1,0.5)' });
      const isl = $('#islandBtn'); if (isl) G.fromTo(isl, { scale: 1 }, { scale: 1.1, duration: .2, yoyo: true, repeat: 1, ease: 'power2.out' });
      FX.confetti();
    });
  };

  /* Meal ticks burst; quiz steps slide; modal + toasts spring */
  document.addEventListener('click', e => {
    const t = e.target.closest('.check, .tick, [data-tick], .fav');
    if (!t || t.getAttribute('aria-pressed') === 'true') return;
    const r = t.getBoundingClientRect(); FX.burst(r.left + r.width / 2, r.top + r.height / 2, 12);
  }, true);
  const qBody = $('#qBody');
  if (qBody) new MutationObserver(() => {
    const kids = $$('.opt, .pick, .rng, .review > div, .field', qBody);
    if (kids.length) G.from(kids, { y: 20, opacity: 0, duration: .45, stagger: .035, ease: 'power3.out', clearProps: 'transform,opacity' });
    G.from('#qTitle', { y: 16, opacity: 0, duration: .45, ease: 'power3.out', clearProps: 'transform,opacity' });
  }).observe(qBody, { childList: true });
  const modal = $('#modal');
  if (modal) new MutationObserver(() => { if (modal.open) G.fromTo($('.m-box', modal), { y: 30, scale: .96, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: .45, ease: 'expo.out', clearProps: 'transform' }); }).observe(modal, { attributes: true, attributeFilter: ['open'] });
  const toasts = $('#toasts');
  if (toasts) new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) G.from(n, { y: 30, opacity: 0, scale: .9, duration: .5, ease: 'back.out(2)' }); }))).observe(toasts, { childList: true });
  // re-run light card reveals when a page re-renders right after a view change
  let pend = false;
  new MutationObserver(() => { if (pend) return; pend = true; requestAnimationFrame(() => { pend = false; FX.bind(); }); }).observe($('#main'), { childList: true, subtree: true });

  document.fonts && document.fonts.ready.then(() => ScrollTrigger.refresh());
  FX.view($('.view.active'));
})();
