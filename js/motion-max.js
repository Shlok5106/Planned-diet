/* =====================================================================
   PLANNED DIET – "hyperactive" motion layer (on top of motion-fx.js)
   Everything here is decoration: the app works the same without it,
   and nothing runs when the visitor has reduced motion turned on.
   - Scroll progress bar, page transitions with slide + blur
   - Hero: drifting light, floating leaves, cursor spotlight, magnetic button,
     logo spin-in, shimmer on the main button
   - Sections rise in with blur as you scroll, headings word by word
   - Tiles, recipe cards and founders tilt in 3D under the cursor
   - Quiz options pop in each step; picks bounce
   - Dashboard: ticks burst into leaves, water splashes, numbers bump
   - Ripple on every button press, island breathes until the day is done
   ===================================================================== */
(function () {
  const M = window.Motion;
  if (!M || !M.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const FINE = matchMedia('(pointer: fine)').matches;
  const $ = (s, e = document) => e.querySelector(s);
  const $$ = (s, e = document) => [...e.querySelectorAll(s)];
  const pop = { type: 'spring', stiffness: 600, damping: 18 };
  const soft = { type: 'spring', stiffness: 240, damping: 26 };
  const ease = [0.2, 0.8, 0.2, 1];
  document.documentElement.classList.add('fx-max');

  /* ---------- Scroll progress bar ---------- */
  const prog = document.createElement('div');
  prog.className = 'fx-progress'; prog.setAttribute('aria-hidden', 'true');
  document.body.appendChild(prog);
  if (M.scroll) M.scroll(M.animate(prog, { scaleX: [0, 1] }, { ease: 'linear' }));

  /* ---------- Hero decoration: drifting light + floating leaves ---------- */
  const hero = $('#v-home .band-green');
  const LEAF = '<svg viewBox="0 0 24 24"><path d="M5 19c0-8 6-14 15-14 0 9-6 15-14 15-.4 0-.7 0-1-.1M5 19l8-8" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
  if (hero) {
    const deco = document.createElement('div');
    deco.className = 'fx-deco'; deco.setAttribute('aria-hidden', 'true');
    deco.innerHTML = '<i class="blob b1"></i><i class="blob b2"></i><i class="blob b3"></i><i class="spot"></i>' +
      [[8, 22, 34, -20], [86, 18, 26, 30], [14, 72, 22, 60], [80, 70, 38, -40], [50, 10, 18, 10], [93, 45, 20, 80], [4, 46, 16, -70]]
        .map(([x, y, s, r], i) => `<span class="leaf" style="left:${x}%;top:${y}%;width:${s}px;--r:${r}deg;--d:${6 + i}s">${LEAF}</span>`).join('');
    hero.prepend(deco);
    const leaves = $$('.leaf', deco);
    M.animate(leaves, { opacity: [0, 0.55], scale: [0, 1] }, { ...pop, delay: M.stagger(0.08, { startDelay: 0.5 }) });
    if (FINE) {
      // cursor spotlight + leaves drift away from the cursor (parallax)
      hero.addEventListener('pointermove', e => {
        const r = hero.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        hero.style.setProperty('--mx', (x * 100) + '%');
        hero.style.setProperty('--my', (y * 100) + '%');
        leaves.forEach((l, i) => {
          const k = (i % 3 + 1) * 10;
          M.animate(l, { x: (0.5 - x) * k * 2, y: (0.5 - y) * k * 2 }, { type: 'spring', stiffness: 80, damping: 18 });
        });
      });
    }
    if (M.scroll) M.scroll(M.animate(leaves, { y: [0, -120] }, { ease: 'linear' }), { target: hero, offset: ['start start', 'end start'] });
  }

  /* ---------- Logo spin-in + brand row ---------- */
  const logo = $('#v-home .logo-tile');
  if (logo) M.animate(logo, { rotate: [-180, 0], scale: [0, 1] }, { type: 'spring', stiffness: 260, damping: 16, delay: 0.1 });

  /* ---------- Magnetic main buttons ---------- */
  if (FINE) $$('.btn-hero, #v-home .btn-primary').forEach(btn => {
    const zone = btn.parentElement;
    zone.addEventListener('pointermove', e => {
      const r = btn.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      if (Math.hypot(dx, dy) > 140) return M.animate(btn, { x: 0, y: 0 }, soft);
      M.animate(btn, { x: dx * 0.25, y: dy * 0.3 }, { type: 'spring', stiffness: 300, damping: 15 });
    });
    zone.addEventListener('pointerleave', () => M.animate(btn, { x: 0, y: 0 }, { type: 'spring', stiffness: 300, damping: 12 }));
  });

  /* ---------- Ripple on every button ---------- */
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest('.btn, .btn-hero, .opt, .pick, .day, .try-chip, .island-btn');
    if (!b) return;
    const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2.2;
    const s = document.createElement('span');
    s.className = 'fx-ripple';
    s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
    if (getComputedStyle(b).position === 'static') b.style.position = 'relative';
    b.classList.add('fx-clip'); b.appendChild(s);
    M.animate(s, { scale: [0, 1], opacity: [0.35, 0] }, { duration: 0.6, ease }).then(() => s.remove());
  }, true);

  /* ---------- Burst of leaves (meal ticks, favourites, add to plan) ---------- */
  const layer = document.createElement('div');
  layer.className = 'fx-layer'; layer.setAttribute('aria-hidden', 'true');
  document.body.appendChild(layer);
  const COLORS = ['#059669', '#10b981', '#6ee7b7', '#f59e0b', '#165b3d'];
  const burst = (x, y, n = 14) => {
    for (let i = 0; i < n; i++) {
      const p = document.createElement('span');
      const leaf = i % 2 === 0;
      p.className = 'fx-bit' + (leaf ? ' lf' : '');
      p.style.left = x + 'px'; p.style.top = y + 'px'; p.style.color = COLORS[i % COLORS.length];
      if (leaf) p.innerHTML = LEAF; else p.style.background = COLORS[i % COLORS.length];
      layer.appendChild(p);
      const a = (Math.PI * 2 * i) / n + Math.random() * 0.5, dist = 50 + Math.random() * 70;
      M.animate(p, { x: [0, Math.cos(a) * dist], y: [0, Math.sin(a) * dist - 30, Math.sin(a) * dist + 40], rotate: [0, (Math.random() - 0.5) * 540], scale: [0.4, 1.1, 0.6], opacity: [1, 1, 0] },
        { duration: 0.9 + Math.random() * 0.3, ease: [0.15, 0.7, 0.3, 1] }).then(() => p.remove());
    }
  };
  FX.burst = burst;
  document.addEventListener('click', e => {
    const t = e.target.closest('.check, .tick, [data-tick], .fav, #mAdd, .stamp');
    if (!t) return;
    const r = t.getBoundingClientRect();
    const on = t.getAttribute('aria-pressed');
    if (on === 'true' && t.matches('.check,.tick,[data-tick]')) return; // un-ticking: no party
    burst(r.left + r.width / 2, r.top + r.height / 2, t.matches('.fav') ? 10 : 16);
  }, true);

  /* ---------- Daily goal reached: full-screen confetti ---------- */
  const CONF = ['#059669', '#10b981', '#6ee7b7', '#fbbf24', '#f97316', '#ef4444', '#3b82f6', '#a855f7', '#165b3d'];
  const confetti = () => {
    const W = innerWidth, H = innerHeight;
    const piece = (x, y, vx, vy, delay) => {
      const p = document.createElement('span');
      const kind = Math.random();
      p.className = 'fx-conf' + (kind < 0.25 ? ' lf' : kind < 0.5 ? ' rd' : '');
      const c = CONF[(Math.random() * CONF.length) | 0];
      if (kind < 0.25) { p.innerHTML = LEAF; p.style.color = c; } else p.style.background = c;
      p.style.left = x + 'px'; p.style.top = y + 'px';
      layer.appendChild(p);
      const t = 2.2 + Math.random() * 1.4;
      const sway = (Math.random() - 0.5) * 160;
      M.animate(p, {
        x: [0, vx * 0.6, vx + sway],
        y: [0, vy, H + 60 - y],
        rotate: [0, (Math.random() - 0.5) * 900],
        rotateX: [0, Math.random() * 720],
        opacity: [1, 1, 1, 0.9, 0]
      }, { duration: t, delay, ease: [0.2, 0.6, 0.4, 1] }).then(() => p.remove());
    };
    // two cannons from the bottom corners
    for (let i = 0; i < 70; i++) {
      const left = i % 2 === 0;
      piece(left ? 10 : W - 10, H - 20, (left ? 1 : -1) * (W * (0.15 + Math.random() * 0.35)), -(H * (0.55 + Math.random() * 0.35)), Math.random() * 0.25);
    }
    // a rain from the top
    for (let i = 0; i < 60; i++) piece(Math.random() * W, -20, (Math.random() - 0.5) * 120, H * 0.3, 0.3 + Math.random() * 0.9);
  };
  FX.confetti = confetti;
  const baseCelebrate = FX.celebrate;
  FX.celebrate = wrap => { baseCelebrate(wrap); confetti(); };

  /* ---------- Water: splash drops + glass wobble ---------- */
  document.addEventListener('click', e => {
    if (!e.target.closest('#wPlus')) return;
    requestAnimationFrame(() => {
      const cup = $('.glass-cup'); if (!cup) return;
      M.animate(cup, { rotate: [0, -6, 5, -2, 0], scale: [1, 1.06, 1] }, { duration: 0.6, ease });
      const r = cup.getBoundingClientRect();
      for (let i = 0; i < 7; i++) {
        const d = document.createElement('span'); d.className = 'fx-drop';
        d.style.left = (r.left + r.width / 2) + 'px'; d.style.top = (r.top + 8) + 'px';
        layer.appendChild(d);
        const dx = (i - 3) * 14 + (Math.random() - 0.5) * 8;
        M.animate(d, { x: [0, dx], y: [0, -40 - Math.random() * 30, 20], opacity: [1, 1, 0], scale: [0.6, 1, 0.5] }, { duration: 0.7, ease }).then(() => d.remove());
      }
      const num = $('.water-num b'); if (num) M.animate(num, { scale: [1, 1.5, 1], color: ['#1d4ed8', '#3b82f6', '#1d4ed8'] }, { duration: 0.45 });
    });
  }, true);

  /* ---------- Big numbers bump when they change (kcal, weight, streak) ---------- */
  const watched = new WeakMap();
  const bumpNumbers = root => $$('.ring-mid b, .metric .big, .streak-big, .water-num b, .island-btn #islandSub', root).forEach(el => {
    const v = el.textContent, old = watched.get(el);
    if (old !== undefined && old !== v) M.animate(el, { scale: [1, 1.25, 1] }, { duration: 0.4, ease });
    watched.set(el, v);
  });

  /* ---------- 3D tilt + glow under the cursor ---------- */
  const tilt = root => {
    if (!FINE) return;
    $$('.tile, .r-card, .founder, .metric, .p-hero', root).forEach(el => {
      if (el.dataset.fxt) return; el.dataset.fxt = 1;
      el.classList.add('fx-tilt');
      const max = el.matches('.r-card') ? 7 : 5;
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        el.style.setProperty('--gx', (x * 100) + '%'); el.style.setProperty('--gy', (y * 100) + '%');
        M.animate(el, { rotateY: (x - 0.5) * max * 2, rotateX: (0.5 - y) * max * 2, y: -6 }, { type: 'spring', stiffness: 300, damping: 22 });
      });
      el.addEventListener('pointerleave', () => M.animate(el, { rotateY: 0, rotateX: 0, y: 0 }, { type: 'spring', stiffness: 220, damping: 16 }));
    });
  };

  /* ---------- Scroll reveals with blur (home sections, page heads, cards) ---------- */
  const seen = new WeakSet();
  const reveal = (els, stagger = 0.07) => {
    els = els.filter(el => !seen.has(el));
    if (!els.length) return;
    els.forEach(el => seen.add(el));
    const show = group => M.animate(group, { opacity: [0, 1], y: [50, 0], scale: [0.94, 1], filter: ['blur(10px)', 'blur(0px)'] }, { ...soft, delay: M.stagger(stagger) });
    const vis = els.filter(el => el.getBoundingClientRect().top < innerHeight * 0.95);
    const later = els.filter(el => !vis.includes(el));
    if (vis.length) show(vis);
    later.forEach(el => {
      el.style.opacity = 0;
      M.inView(el, () => { show([el]); }, { amount: 0.15 });
    });
  };
  const splitHeads = root => $$('#v-home h2, .page-head h1', root).forEach(h => {
    if (h.dataset.fxw || h.querySelector('*')) return; h.dataset.fxw = 1;
    const words = h.textContent.trim().split(/\s+/);
    h.innerHTML = words.map(w => `<span class="w9">${w}</span>`).join(' ');
    const ws = $$('.w9', h);
    const go = () => M.animate(ws, { opacity: [0, 1], y: ['0.6em', '0em'], rotateX: [-80, 0] }, { ...pop, delay: M.stagger(0.05) });
    if (h.getBoundingClientRect().top < innerHeight) go();
    else { ws.forEach(w => { w.style.opacity = 0; }); M.inView(h, () => { go(); }, { amount: 0.6 }); }
  });

  /* ---------- Quiz: options pop in every step, picks bounce ---------- */
  const qBody = $('#qBody');
  if (qBody) new MutationObserver(() => {
    const kids = $$('.opt, .pick, .rng, .review > div, .field', qBody);
    if (kids.length) M.animate(kids, { opacity: [0, 1], y: [24, 0], scale: [0.9, 1] }, { ...pop, delay: M.stagger(0.04) });
    const t = $('#qTitle'); if (t) M.animate(t, { opacity: [0, 1], x: [30, 0], filter: ['blur(6px)', 'blur(0px)'] }, soft);
  }).observe(qBody, { childList: true });
  document.addEventListener('click', e => {
    const o = e.target.closest('.opt, .pick, .mood button, .seg-row button');
    if (o) requestAnimationFrame(() => M.animate(o, { scale: [0.9, 1.06, 1] }, { duration: 0.35, ease }));
  });
  const qBar = $('#qBar');
  if (qBar) new MutationObserver(() => M.animate(qBar.parentElement, { scaleY: [1, 1.8, 1] }, { duration: 0.35 })).observe(qBar, { attributes: true, attributeFilter: ['style'] });

  /* ---------- Plan: day tab slide + meal flip springs ---------- */
  document.addEventListener('click', e => {
    const d = e.target.closest('.day');
    if (d) requestAnimationFrame(() => {
      const meals = $$('.meals > *');
      M.animate(meals, { opacity: [0, 1], x: [40, 0], rotateY: [12, 0] }, { ...soft, delay: M.stagger(0.05) });
    });
  });

  /* ---------- Island: gentle breathing until today's meals are done ---------- */
  const isl = $('#islandBtn');
  if (isl) {
    let breath = null;
    const check = () => {
      const sub = $('#islandSub'); const m = sub && sub.textContent.match(/(\d+)\s*\/\s*(\d+)/);
      const todo = m && +m[1] < +m[2];
      if (todo && !breath) breath = M.animate(isl, { boxShadow: ['0 0 0 0 rgba(16,185,129,.0)', '0 0 0 6px rgba(16,185,129,.25)', '0 0 0 0 rgba(16,185,129,.0)'] }, { duration: 2.4, repeat: Infinity, ease: 'easeInOut' });
      if (!todo && breath) { breath.stop(); breath = null; isl.style.boxShadow = ''; }
    };
    new MutationObserver(check).observe(isl, { childList: true, subtree: true, characterData: true });
    check();
  }

  /* ---------- Page transitions: slide + blur ---------- */
  const baseView = FX.view;
  FX.view = el => {
    baseView(el);
    if (!el) return;
    M.animate(el, { opacity: [0, 1], y: [30, 0], filter: ['blur(8px)', 'blur(0px)'] }, { ...soft });
  };

  /* ---------- Bind on every render ---------- */
  const baseBind = FX.bind;
  const run = (root = document) => {
    tilt(root);
    splitHeads(root);
    reveal($$('#v-home .tile, #v-home .founder, #v-home .try-chip', root), 0.06);
    bumpNumbers(root);
  };
  FX.bind = (root = document) => { baseBind(root); run(root); };
  let pending = false;
  new MutationObserver(() => {
    if (pending) return; pending = true;
    requestAnimationFrame(() => { pending = false; run($('.view.active') || document); });
  }).observe($('#main'), { childList: true, subtree: true });
  run();
})();
