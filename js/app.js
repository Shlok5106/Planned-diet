/* =====================================================================
   PLANNED DIET – app logic (no server, no login)
   ---------------------------------------------------------------------
   1. Helpers & storage (localStorage, with an in-memory fallback)
   2. Health maths (BMI, BMR, TDEE, macros)  – same formulas as before
   3. Recipe tagging + plan generator (7 days, portioned to your target)
   4. Router (#home, #quiz, #plan, #dashboard, #recipes, #history, #profile)
   5. Views: questionnaire, plan, dashboard, recipes, history, profile
   6. Motion: text rotate, split buttons, flip cards, day-complete stamp, count-up numbers
   ===================================================================== */
{
/* ---------- 1. Helpers & storage ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = (id, cls = '') => `<svg class="ico ${cls}"><use href="#i-${id}"/></svg>`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pad = n => String(n).padStart(2, '0');
const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; // local date
const fromKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE = matchMedia('(pointer: fine)').matches;

const KEY = 'planned-diet.v2';
let memoryStore = null;
function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw); } catch (e) { if (memoryStore) return memoryStore; }
  return null;
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { memoryStore = S; }
  updateChrome();
}
const S = Object.assign({ profile: null, plan: null, history: [], logs: {}, weights: [], favs: [], grocery: {}, theme: 'green' }, load() || {});

/* ---------- 2. Health maths ---------- */
const Health = {
  bmr: (g, w, h, a) => Math.round(10 * w + 6.25 * h - 5 * a + (g === 'female' ? -161 : 5)),
  bmi(w, h) {
    const v = w / ((h / 100) ** 2);
    const cat = v < 18.5 ? ['Underweight', '#3b82f6'] : v < 25 ? ['Healthy range', '#059669'] : v < 30 ? ['Overweight', '#f59e0b'] : ['Obesity range', '#ef4444'];
    return { value: +v.toFixed(1), category: cat[0], color: cat[1] };
  },
  tdee(bmr, activity, goal) {
    const mult = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, extra: 1.9 }[activity] || 1.55;
    const tdee = Math.round(bmr * mult);
    let target = tdee;
    if (goal === 'weight_loss') target = Math.max(1200, tdee - 500);
    if (goal === 'muscle_gain') target = tdee + 400;
    if (goal === 'keto_fit') target = Math.max(1300, tdee - 300);
    let [p, c, f] = [0.30, 0.40, 0.30];
    if (goal === 'muscle_gain') [p, c, f] = [0.35, 0.45, 0.20];
    if (goal === 'weight_loss') [p, c, f] = [0.35, 0.35, 0.30];
    if (goal === 'keto_fit') [p, c, f] = [0.25, 0.05, 0.70];
    return { tdee, target, macros: { protein: Math.round(target * p / 4), carbs: Math.round(target * c / 4), fat: Math.round(target * f / 9) } };
  },
  metrics(p) {
    const bmr = this.bmr(p.gender, p.weight, p.height, p.age);
    const t = this.tdee(bmr, p.activity, p.goal);
    return { bmr, bmi: this.bmi(p.weight, p.height), tdee: t.tdee, target: t.target, macros: t.macros, water: clamp(Math.round(p.weight * 35 / 250), 6, 14) };
  }
};

/* ---------- 3. Recipes: tagging + plan generator ---------- */
const RX = {
  nonveg: /chicken|fish|mutton|prawn|shrimp|(?<!soya )keema|lamb|crab|meat|machh|kingfish|surmai|pomfret|rohu|katla|bangda|mackerel|seafood|tuna|salmon/i,
  // egg dishes, also when 'egg' is not in the name; 'eggless' and 'eggplant' do not count
  egg: /\beggs?\b|egg[- ]?whites?|omel+et+e?|\bakuri\b|\banda\b|(?<!eggless )mayo|eggitarian/i,
  dairy: /paneer|curd|dahi|ghee|milk|butter|cream|cheese|yog(h)?urt|khoya|lassi|raita|malai|chaas|kheer/i,
  nuts: /peanut|almond|cashew|walnut|pista|pistachio|\bnuts?\b|badam|kaju/i,
  gluten: /wheat|maida|roti|paratha|phulka|bread|toast|atta|suji|rava|semolina|sevai|vermicelli|pasta|bhatur|naan|kulcha|thepla|puri|chapati|dalia|daliya|barley/i,
  seafood: /fish|prawn|shrimp|crab|kingfish|surmai|pomfret|rohu|katla|bangda|mackerel|seafood|tuna|salmon|machh/i,
  soy: /\bsoy|tofu|soya/i
};
const mins = t => parseInt(String(t).replace(/[^0-9]/g, ''), 10) || 0;
const IMAGES = window.RecipeImages || {}; // optional photos: { recipeId: 'assets/recipes/file.jpg' }
const DB = (window.RecipeDatabase || []).map(r => {
  const text = (r.name + ' ' + r.ingredients.join(' ') + ' ' + r.tags.join(' ')).toLowerCase();
  const total = mins(r.prepTime) + mins(r.cookTime);
  const difficulty = total <= 20 && r.ingredients.length <= 5 ? 'Easy' : total <= 40 ? 'Medium' : 'Involved';
  return Object.assign({}, r, {
    text, total, difficulty, image: r.image || IMAGES[r.id] || '',
    nonveg: RX.nonveg.test(text), egg: RX.egg.test(text), dairy: RX.dairy.test(text),
    allergens: {
      Nuts: RX.nuts.test(text), Dairy: RX.dairy.test(text), Seafood: RX.seafood.test(text), Eggs: RX.egg.test(text), Soy: RX.soy.test(text),
      Gluten: RX.gluten.test(text) && !r.tags.includes('Gluten Free')
    }
  });
});
const byId = id => DB.find(r => r.id === id);

const SLOTS = [
  { k: 'breakfast', label: 'Breakfast', share: 0.25, color: '#b45309' },
  { k: 'lunch', label: 'Lunch', share: 0.35, color: '#047857' },
  { k: 'snack', label: 'Snack', share: 0.12, color: '#1d4ed8' },
  { k: 'dinner', label: 'Dinner', share: 0.28, color: '#6d28d9' }
];
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const todayIdx = () => (new Date().getDay() + 6) % 7;

// Small seeded random so each plan is reproducible from its seed
const rng = seed => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

function allowed(r, p) {
  if (p.diet === 'jain' && !r.isJain) return false;
  if (p.diet === 'vegetarian' && (r.nonveg || r.egg)) return false;
  if (p.diet === 'eggetarian' && r.nonveg) return false;
  if (p.diet === 'vegan' && (r.nonveg || r.egg || r.dairy)) return false;
  if ((p.allergies || []).some(a => r.allergens[a])) return false;
  if ((p.dislikes || []).some(t => t && r.text.includes(t.toLowerCase()))) return false;
  return true;
}
function slotCats(slot, goal) {
  if (slot === 'snack') return goal === 'weight_loss' || goal === 'keto_fit' ? ['snack', 'beverage'] : ['snack', 'beverage', 'dessert'];
  return [slot];
}
function poolFor(slot, p) {
  let pool = DB.filter(r => slotCats(slot, p.goal).includes(r.category) && allowed(r, p));
  if (pool.length < 3) { // too strict? borrow from neighbouring meal types, never break the rules
    const near = slot === 'dinner' ? ['lunch', 'dinner'] : slot === 'lunch' ? ['lunch', 'dinner'] : slot === 'breakfast' ? ['breakfast', 'snack'] : ['snack', 'breakfast', 'beverage'];
    pool = DB.filter(r => near.includes(r.category) && allowed(r, p));
  }
  return pool;
}
function score(r, p, rand, used) {
  const cal = Math.max(r.calories, 1);
  const pShare = r.protein * 4 / cal, cShare = r.carbs * 4 / cal, fShare = r.fat * 9 / cal;
  let s = rand() * 0.6;
  if (p.goal === 'muscle_gain') s += pShare * 3;
  if (p.goal === 'weight_loss') s += pShare * 2 - fShare * 0.8;
  if (p.goal === 'maintenance') s += pShare;
  if (p.goal === 'keto_fit') s += fShare - cShare * 3;
  if ((p.likes || []).some(t => r.text.includes(t.toLowerCase()))) s += 0.7;
  if (used.has(r.id)) s -= 2;
  return s;
}
function portion(r, kcal) {
  const f = clamp(Math.round((kcal / Math.max(r.calories, 1)) * 4) / 4, 0.5, 2);
  return { id: r.id, portion: f, kcal: Math.round(r.calories * f), protein: Math.round(r.protein * f), carbs: Math.round(r.carbs * f), fat: Math.round(r.fat * f) };
}
function generatePlan(profile, seed = Date.now() % 1e9) {
  const m = Health.metrics(profile);
  const rand = rng(seed);
  const pools = {};
  for (const s of SLOTS) { pools[s.k] = poolFor(s.k, profile); if (!pools[s.k].length) return { error: s.label }; }
  const used = new Set();
  const days = DAYS.map(name => {
    const meals = {};
    for (const s of SLOTS) {
      const best = pools[s.k].map(r => [score(r, profile, rand, used), r]).sort((a, b) => b[0] - a[0])[0][1];
      used.add(best.id);
      meals[s.k] = portion(best, m.target * s.share);
    }
    return { name, meals };
  });
  return { id: 'p' + Date.now(), seed, created: new Date().toISOString(), profile: { ...profile }, metrics: m, days };
}
function dayTotals(day) {
  return SLOTS.reduce((t, s) => { const x = day.meals[s.k]; t.kcal += x.kcal; t.protein += x.protein; t.carbs += x.carbs; t.fat += x.fat; return t; }, { kcal: 0, protein: 0, carbs: 0, fat: 0 });
}
function alternatives(slot, currentId, n = 4) {
  const p = S.plan.profile, rand = rng(Date.now() % 1e9);
  const usedWeek = new Set(S.plan.days.flatMap(d => SLOTS.map(s => d.meals[s.k].id)));
  return poolFor(slot, p).filter(r => r.id !== currentId)
    .map(r => [score(r, p, rand, usedWeek), r]).sort((a, b) => b[0] - a[0]).slice(0, n).map(x => x[1]);
}

/* ---------- Labels ---------- */
const L = {
  goal: { weight_loss: 'Lose weight', maintenance: 'Stay healthy', muscle_gain: 'Build muscle', keto_fit: 'Low carb / keto' },
  activity: { sedentary: 'Mostly sitting', light: 'Lightly active', moderate: 'Moderately active', active: 'Very active', extra: 'Athlete level' },
  diet: { jain: 'Jain sattvic', vegetarian: 'Vegetarian', eggetarian: 'Eggetarian', non_veg: 'Non-vegetarian', vegan: 'Vegan' },
  gender: { male: 'Male', female: 'Female' }
};

/* ---------- Tiny food illustrations per category (inline SVG, no images) ---------- */
const ART = {
  breakfast: ['#fff4d6', '#fde68a', `<ellipse cx="50" cy="62" rx="40" ry="14" fill="#fff" stroke="#e5e7eb" stroke-width="2"/><ellipse cx="50" cy="56" rx="30" ry="10" fill="#f6c36b"/><ellipse cx="50" cy="52" rx="22" ry="7" fill="#e9a94a"/><circle cx="40" cy="50" r="3" fill="#34d399"/><circle cx="58" cy="51" r="2.5" fill="#ef4444"/><circle cx="50" cy="48" r="2" fill="#34d399"/>`],
  lunch: ['#dcfce7', '#a7f3d0', `<ellipse cx="50" cy="62" rx="42" ry="15" fill="#e5e7eb"/><ellipse cx="50" cy="58" rx="40" ry="13" fill="#f8fafc"/><ellipse cx="34" cy="55" rx="10" ry="5" fill="#f59e0b"/><ellipse cx="54" cy="52" rx="10" ry="5" fill="#16a34a"/><ellipse cx="68" cy="58" rx="9" ry="4.5" fill="#dc2626"/><ellipse cx="44" cy="62" rx="12" ry="4" fill="#fff7ed" stroke="#fde68a"/>`],
  snack: ['#e0f2fe', '#bae6fd', `<path d="M18 50h64a32 22 0 0 1-64 0z" fill="#fff" stroke="#e5e7eb" stroke-width="2"/><circle cx="36" cy="46" r="6" fill="#fbbf24"/><circle cx="48" cy="44" r="6" fill="#fcd34d"/><circle cx="60" cy="46" r="6" fill="#f59e0b"/><circle cx="54" cy="40" r="5" fill="#fde68a"/>`],
  dinner: ['#ede9fe', '#ddd6fe', `<path d="M16 48h68a34 24 0 0 1-68 0z" fill="#fff" stroke="#e5e7eb" stroke-width="2"/><ellipse cx="50" cy="48" rx="34" ry="8" fill="#eab308"/><circle cx="40" cy="47" r="3" fill="#16a34a"/><circle cx="58" cy="46" r="2.5" fill="#16a34a"/><path d="M40 36c0-6 4-6 4-12M54 36c0-6 4-6 4-12" stroke="#cbd5e1" stroke-width="2" fill="none" stroke-linecap="round"/>`],
  dessert: ['#fce7f3', '#fbcfe8', `<path d="M28 46h44l-6 26H34z" fill="#fff" stroke="#e5e7eb" stroke-width="2"/><ellipse cx="50" cy="44" rx="22" ry="8" fill="#fde68a"/><circle cx="50" cy="36" r="6" fill="#f9a8d4"/><circle cx="50" cy="30" r="2.5" fill="#ef4444"/>`],
  beverage: ['#ecfccb', '#d9f99d', `<path d="M34 26h32l-4 50H38z" fill="#fff" stroke="#e5e7eb" stroke-width="2"/><path d="M36 40h28l-3 34H39z" fill="#86efac"/><circle cx="46" cy="52" r="2" fill="#fff"/><circle cx="54" cy="60" r="1.6" fill="#fff"/><path d="M58 20l-6 24" stroke="#16a34a" stroke-width="3" stroke-linecap="round"/>`]
};
// Pick the dish's main colour from its name so cards look different (dal = yellow, palak = green, rajma = red...)
const HUES = [
  [/palak|spinach|methi|pesto|green|hariyali|edamame|matar|peas|broccoli|kosambari|cucumber/i, '#5a9a3c', '#dcefd2'],
  [/rajma|tomato|tameta|arrabbiata|masala|chole|chana masala|kofta|makhani|tikka|bean|taco|burrito|vangi|baingan/i, '#c0532f', '#f8ddd2'],
  [/dal|khichdi|dhokla|kadhi|besan|poha|upma|lemon rice|khandvi|patra|dhokli|sambar|pongal|corn/i, '#e2a83a', '#fbeccb'],
  [/paneer|curd|idli|raita|kheer|rice|tofu|yoghurt|yogurt|chaas|lassi|milk|uttapam|dosa|appam|hummus/i, '#efe3c8', '#f5f1e6'],
  [/ragi|bajra|jowar|millet|chikki|laddoo|date|thepla|paratha|roti|rotla|bhakri|wrap|toast|sandwich|pav/i, '#a9713f', '#f1e2d1'],
  [/berr|pomegranate|beet|mango|banana|smoothie/i, '#c2416b', '#f8d9e3']
];
const art = (cat, r) => {
  const a = ART[cat] || ART.lunch;
  if (r && r.image) return { bg: '#f5f5f7', svg: `<img src="${esc(r.image)}" alt="" loading="lazy" decoding="async">`, photo: true };
  const h = r && HUES.find(([re]) => re.test(r.name));
  let svg = a[2];
  if (h) svg = svg.replace(/fill="#(f6c36b|16a34a|f59e0b|eab308|fbbf24|86efac|fde68a)"/g, (m, c, i) => `fill="${h[1]}"`);
  return { bg: h ? h[2] : a[0], svg: `<svg viewBox="0 0 100 90" aria-hidden="true">${svg}</svg>` };
};

/* ---------- 4. Router ---------- */
const VIEWS = ['home', 'quiz', 'plan', 'dashboard', 'recipes', 'history', 'profile'];
const render = { home: renderHome, quiz: renderQuiz, plan: renderPlan, dashboard: renderDash, recipes: renderRecipes, history: renderHistory, profile: renderProfile };
let current = null;
function route() {
  let v = location.hash.slice(1) || 'home';
  if (!VIEWS.includes(v)) v = 'home';
  if (v !== current) {
    $$('.view').forEach(el => el.classList.toggle('active', el.dataset.view === v));
    $$('[data-nav]').forEach(a => a.classList.toggle('active', a.dataset.nav === v));
    current = v;
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
    window.FX && FX.view($('#v-' + v));
  }
  document.body.dataset.view = v;
  closeDrawer();
  render[v]();
  requestAnimationFrame(bindEffects);
}
addEventListener('hashchange', route);

/* ---------- Chrome: nav avatar, streak, theme ---------- */
function streak() {
  let n = 0; const d = new Date();
  const done = k => { const l = S.logs[k]; return l && SLOTS.every(s => l.meals?.[s.k]); };
  if (!done(dayKey(d))) d.setDate(d.getDate() - 1); // today still in progress
  while (done(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function updateChrome() {
  $('#streakCount').textContent = streak();
  // Island button: live "x/4 meals" for today
  const log = S.logs[dayKey()], done = log ? SLOTS.filter(x => log.meals?.[x.k]).length : 0;
  $('#islandSub').textContent = S.plan ? (done === 4 ? 'All done today' : `${done}/4 meals today`) : 'Start here';
  $('#islandBtn .fg').style.strokeDashoffset = 113 * (1 - done / 4);
  const name = S.profile?.name?.trim();
  $('#navAvatar').innerHTML = name ? esc(name[0].toUpperCase()) : icon('user');
}
/* One fixed look (sage green), so no theme switching */
const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
function applyTheme() {}

/* Mobile drawer */
const drawer = $('#drawer');
function closeDrawer() { drawer.classList.remove('open'); $('#menuBtn').setAttribute('aria-expanded', 'false'); }
$('#menuBtn').addEventListener('click', () => { drawer.classList.add('open'); $('#menuBtn').setAttribute('aria-expanded', 'true'); });
$('#drawerClose').addEventListener('click', closeDrawer);

/* Hide nav on scroll down, show on scroll up */
let lastY = 0;
addEventListener('scroll', () => {
  const y = scrollY;
  // the top bar stays put so the Dashboard island is always one tap away
  lastY = y;
}, { passive: true });

/* ---------- Toast + modal ---------- */
function toast(msg, ic = 'check') {
  const t = document.createElement('div');
  t.className = 'toast glass'; t.innerHTML = icon(ic) + `<span>${esc(msg)}</span>`;
  $('#toasts').append(t); setTimeout(() => t.remove(), 2600);
}
const modal = $('#modal');
function openModal(html) { $('#mBody').innerHTML = html; if (!modal.open) modal.showModal(); }
function closeModal() { modal.close(); }
$('#mClose').addEventListener('click', closeModal);
modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
function confirmBox(title, text, okLabel, onOk, danger = true) {
  openModal(`<h2 id="mTitle">${esc(title)}</h2><p class="muted" style="margin-top:12px">${esc(text)}</p>
    <div class="actions" style="margin-top:24px;justify-content:flex-end"><button class="btn btn-ghost" data-m="no">Cancel</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-m="ok">${esc(okLabel)}</button></div>`);
  $('[data-m=no]', modal).onclick = closeModal;
  $('[data-m=ok]', modal).onclick = () => { closeModal(); onOk(); };
}
async function copyText(text, label = 'Copied') {
  try { await navigator.clipboard.writeText(text); toast(label); }
  catch (e) { openModal(`<h2 id="mTitle">Copy this</h2><p class="muted" style="margin:8px 0 12px">Your browser blocked automatic copying. Select the text below and copy it.</p><textarea class="code" readonly>${esc(text)}</textarea>`); }
}

/* ===================== 5a. HOME ===================== */
let homeBuilt = false;
function renderHome() {
  if (homeBuilt) return; homeBuilt = true;
  // real library counts (they grow automatically when recipes are added)
  const vegCount = DB.filter(r => !r.nonveg && !r.egg).length, jainCount = DB.filter(r => r.isJain).length;
  $$('[data-n]').forEach(el => { const v = { total: DB.length, veg: vegCount, jain: jainCount }[el.dataset.n]; el.textContent = v; if (el.dataset.count) el.dataset.count = v; });
  // a varied set of vegetarian dishes (Jain green dot, non-Jain orange dot); tap opens the recipe
  const pick = DB.filter(r => !r.nonveg && !r.egg).filter((_, i) => i % 15 === 3).slice(0, 14);
  $('#tryRow').innerHTML = pick.map(r => `<button class="try-chip" data-try="${esc(r.id)}"><span class="vm" aria-hidden="true"></span>${esc(r.name)}</button>`).join('');
  $$('[data-try]').forEach(b => b.onclick = () => showRecipe(b.dataset.try));
  if (S.plan) { $('#heroCta').textContent = "Open today's dashboard"; $('#heroCta').href = '#dashboard'; }
  startRotate();
}

/* ===================== 5b. QUESTIONNAIRE ===================== */
const STEPS = [
  { k: 'name', type: 'text', q: 'First, what should we call you?', hint: 'Just a nickname for your dashboard. You can skip this.', ph: 'e.g. Sam', optional: true },
  { k: 'gender', type: 'choice', q: 'Which body type should we calculate for?', hint: 'Calorie needs are worked out slightly differently for each.', opts: [['male', 'Male', '', 'user'], ['female', 'Female', '', 'user']] },
  { k: 'age', type: 'range', q: 'How old are you?', min: 14, max: 80, unit: 'years', def: 25 },
  { k: 'height', type: 'range', q: 'How tall are you?', min: 130, max: 210, unit: 'cm', def: 170 },
  { k: 'weight', type: 'range', q: 'What do you weigh right now?', hint: 'We show your BMI as you slide.', min: 35, max: 160, unit: 'kg', def: 68 },
  { k: 'activity', type: 'choice', q: 'How active is a normal week?', opts: [['sedentary', 'Mostly sitting', 'Desk job, little exercise', 'clock'], ['light', 'Lightly active', 'Walks or 1–3 workouts a week', 'leaf'], ['moderate', 'Moderately active', '3–5 workouts a week', 'bolt'], ['active', 'Very active', '6–7 hard sessions a week', 'flame'], ['extra', 'Athlete level', 'Physical job plus training', 'chart']] },
  { k: 'goal', type: 'choice', q: 'What is your main goal?', opts: [['weight_loss', 'Lose weight', 'About 500 kcal under your need', 'scale'], ['maintenance', 'Stay healthy', 'Eat exactly what you burn', 'shield'], ['muscle_gain', 'Build muscle', 'Extra calories, more protein', 'bolt'], ['keto_fit', 'Low carb / keto', 'High fat, very low carbs', 'flame']] },
  { k: 'diet', type: 'choice', q: 'How do you eat?', hint: 'Every meal in your plan will follow this.', opts: [['jain', 'Jain sattvic', 'No onion, garlic or root veg', 'leaf'], ['vegetarian', 'Vegetarian', 'No meat, fish or egg', 'leaf'], ['eggetarian', 'Eggetarian', 'Vegetarian plus eggs', 'bowl'], ['non_veg', 'Non-vegetarian', 'Everything, including meat & fish', 'bowl'], ['vegan', 'Vegan', 'No animal products at all', 'leaf']] },
  { k: 'allergies', type: 'multi', q: 'Anything you must avoid?', hint: 'Pick all that apply, or none. These are never included.', opts: ['Nuts', 'Dairy', 'Gluten', 'Seafood', 'Eggs', 'Soy'], no: true, optional: true },
  { k: 'likes', type: 'multi', q: 'Which foods do you love?', hint: 'We will pick dishes with these more often.', opts: ['Paneer', 'Dal', 'Poha', 'Idli', 'Dosa', 'Rajma', 'Chole', 'Khichdi', 'Dhokla', 'Upma', 'Oats', 'Sprouts', 'Curd', 'Makhana', 'Chicken', 'Fish', 'Egg', 'Rice'], optional: true },
  { k: 'review', type: 'review', q: 'All set. Does this look right?', hint: 'Tap Edit on anything to change it.' }
];
let qi = 0, draft = null, qDir = 1;
function renderQuiz() {
  if (!draft) draft = Object.assign({ name: '', gender: '', age: 25, height: 170, weight: 68, activity: '', goal: '', diet: '', allergies: [], likes: [], dislikes: [] }, S.profile || {});
  const st = STEPS[qi];
  $('#qBar').style.width = ((qi + 1) / STEPS.length * 100) + '%';
  $('#qCount').textContent = `${qi + 1} / ${STEPS.length}`;
  $('#qTitle').textContent = st.q;
  $('#qHint').textContent = st.hint || '';
  $('#qHint').hidden = !st.hint;
  $('#qPrev').style.visibility = qi === 0 ? 'hidden' : 'visible';
  $('#qNext').innerHTML = st.type === 'review' ? `Create my plan ${icon('arrow', 'arrow')}` : `${st.optional && isEmpty(st) ? 'Skip' : 'Continue'} ${icon('arrow', 'arrow')}`;
  const body = $('#qBody');
  body.className = 'q-body' + (qDir < 0 ? ' back' : '');
  void body.offsetWidth; // restart the slide animation
  body.innerHTML = qHTML(st);
  bindQ(st, body);
}
const isEmpty = st => { const v = draft[st.k]; return Array.isArray(v) ? !v.length : !v; };
function qHTML(st) {
  if (st.type === 'text') return `<label class="sr" for="qText">${esc(st.q)}</label><input class="field" id="qText" maxlength="24" placeholder="${esc(st.ph)}" value="${esc(draft[st.k])}" autocomplete="nickname">`;
  if (st.type === 'choice') return `<div class="opts" role="radiogroup" aria-label="${esc(st.q)}">${st.opts.map(([v, t, s, ic]) =>
    `<button type="button" class="opt" data-v="${v}" role="radio" aria-pressed="${draft[st.k] === v}" aria-checked="${draft[st.k] === v}"><span class="oi">${icon(ic)}</span><span><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span><span class="tick">${icon('check')}</span></button>`).join('')}</div>`;
  if (st.type === 'range') return `<div class="rng">
      <div class="rng-val"><button type="button" class="btn btn-ghost btn-icon" data-step="-1" aria-label="Less">${icon('minus')}</button><output id="rOut" for="qRange">${draft[st.k]}<small>${st.unit}</small></output><button type="button" class="btn btn-ghost btn-icon" data-step="1" aria-label="More">${icon('plus')}</button></div>
      <input type="range" id="qRange" min="${st.min}" max="${st.max}" value="${draft[st.k]}" aria-label="${esc(st.q)}">
      <div class="rng-scale"><span>${st.min} ${st.unit}</span><span>${st.max} ${st.unit}</span></div>
      ${st.k === 'weight' || st.k === 'height' ? '<span class="chip live-chip" id="bmiLive"></span>' : ''}</div>`;
  if (st.type === 'multi') {
    let h = `<div class="chips-pick" role="group" aria-label="${esc(st.q)}">${st.opts.map(o => `<button type="button" class="pick ${st.no ? 'no' : ''}" data-v="${o}" aria-pressed="${draft[st.k].includes(o)}">${o}</button>`).join('')}</div>`;
    if (st.k === 'likes') h += `<label style="display:block;margin-top:32px"><b>Anything you don't eat?</b><span class="muted" style="display:block;font-size:14px;margin:4px 0 10px">Comma separated, e.g. mushroom, brinjal. We'll leave those out.</span><input class="field" id="qDis" style="height:52px;font-size:16px" value="${esc(draft.dislikes.join(', '))}" placeholder="mushroom, brinjal"></label>`;
    return h;
  }
  if (st.type === 'review') {
    const rows = [['Name', draft.name || '—', 0], ['Body type', L.gender[draft.gender], 1], ['Age', draft.age + ' yrs', 2], ['Height', draft.height + ' cm', 3], ['Weight', draft.weight + ' kg', 4], ['Activity', L.activity[draft.activity], 5], ['Goal', L.goal[draft.goal], 6], ['Diet', L.diet[draft.diet], 7], ['Avoid', draft.allergies.join(', ') || 'Nothing', 8], ['Loves', draft.likes.slice(0, 3).join(', ') + (draft.likes.length > 3 ? '…' : '') || 'Anything', 9]];
    return `<div class="review">${rows.map(([a, b, i]) => `<div><span>${a}<br><button type="button" data-go="${i}">Edit</button></span><b>${esc(b)}</b></div>`).join('')}</div>`;
  }
}
function bindQ(st, body) {
  if (st.type === 'text') { const i = $('#qText'); i.oninput = () => { draft.name = i.value; $('#qNext').firstChild.textContent = i.value ? 'Continue ' : 'Skip '; }; setTimeout(() => i.focus(), 50); }
  if (st.type === 'choice') $$('.opt', body).forEach(b => b.onclick = () => {
    draft[st.k] = b.dataset.v;
    $$('.opt', body).forEach(x => { x.setAttribute('aria-pressed', x === b); x.setAttribute('aria-checked', x === b); });
    setTimeout(() => { if (STEPS[qi] === st) next(); }, 140); // auto-advance right after the tap registers
  });
  if (st.type === 'range') {
    const r = $('#qRange');
    const upd = () => {
      draft[st.k] = +r.value;
      r.style.setProperty('--p', ((r.value - st.min) / (st.max - st.min) * 100) + '%');
      $('#rOut').innerHTML = `${r.value}<small>${st.unit}</small>`;
      const live = $('#bmiLive');
      if (live) { const b = Health.bmi(draft.weight, draft.height); live.textContent = `BMI ${b.value} · ${b.category}`; }
    };
    r.oninput = upd; upd();
    $$('[data-step]', body).forEach(b => b.onclick = () => { r.value = +r.value + +b.dataset.step; upd(); });
  }
  if (st.type === 'multi') {
    $$('.pick', body).forEach(b => b.onclick = () => {
      const v = b.dataset.v, arr = draft[st.k];
      const on = !arr.includes(v);
      draft[st.k] = on ? [...arr, v] : arr.filter(x => x !== v);
      b.setAttribute('aria-pressed', on);
      $('#qNext').firstChild.textContent = draft[st.k].length ? 'Continue ' : 'Skip ';
    });
    const d = $('#qDis'); if (d) d.oninput = () => draft.dislikes = d.value.split(',').map(x => x.trim()).filter(Boolean);
  }
  if (st.type === 'review') $$('[data-go]', body).forEach(b => b.onclick = () => { qDir = -1; qi = +b.dataset.go; renderQuiz(); });
}
function next() {
  const st = STEPS[qi];
  if (st.type === 'choice' && !draft[st.k]) { toast('Pick one option to continue', 'bolt'); return; }
  if (st.type === 'review') return finishQuiz();
  qDir = 1; qi = Math.min(qi + 1, STEPS.length - 1); renderQuiz(); $('#qTitle').focus({ preventScroll: true });
}
$('#qNext').addEventListener('click', next);
$('#qPrev').addEventListener('click', () => { qDir = -1; qi = Math.max(0, qi - 1); renderQuiz(); });
addEventListener('keydown', e => { if (e.key === 'Enter' && current === 'quiz' && !e.target.closest('button,textarea')) { e.preventDefault(); next(); } });

function finishQuiz() {
  const plan = generatePlan(draft);
  if (plan.error) { toast(`No ${plan.error.toLowerCase()} recipes match those rules. Try removing an allergy.`, 'bolt'); return; }
  S.profile = { ...draft };
  setPlan(plan);
  // Generating sequence: 3D ingredients gather into the bowl while steps tick off
  const steps = ['Working out your BMI and BMR', `Matching ${DB.length} recipes to your diet`, 'Balancing protein, carbs and fat', 'Plating your 7-day week'];
  $('#genSteps').innerHTML = steps.map(s => `<li><span class="d">${icon('check')}</span>${s}</li>`).join('');
  $('#gen').classList.add('on');
  const lis = $$('#genSteps li'), dt = REDUCED ? 80 : 220; // the maths is instant; keep just enough time to read
  lis.forEach((li, i) => { setTimeout(() => li.classList.add('on'), i * dt); setTimeout(() => { li.classList.remove('on'); li.classList.add('done'); }, (i + 1) * dt); });
  setTimeout(() => {
    $('#gen').classList.remove('on');
    qi = 0; draft = null;
    location.hash = 'plan'; planDay = todayIdx();
    if (current === 'plan') route();
    toast('Your plan is ready');
  }, steps.length * dt + 120);
}
function setPlan(plan) {
  S.plan = plan;
  S.grocery = {};
  S.history = [plan, ...S.history.filter(p => p.id !== plan.id)].slice(0, 10);
  save();
}

/* ===================== 5c. PLAN ===================== */
let planDay = todayIdx();
function needPlan(wrap, title) {
  wrap.innerHTML = `<div class="empty card" style="margin-top:24px"><div class="bubble">${icon('bowl')}</div><h2>${title}</h2><p class="muted" style="max-width:44ch">Answer a few quick questions and we'll build your 7-day plan. It takes about two minutes.</p><a class="btn btn-primary" href="#quiz">Start the questionnaire ${icon('arrow', 'arrow')}</a></div>`;
}
function renderPlan() {
  const wrap = $('#planWrap');
  if (!S.plan) return needPlan(wrap, 'No plan yet');
  const P = S.plan, m = P.metrics, d = P.days[planDay], t = dayTotals(d);
  const avg = Math.round(P.days.reduce((a, x) => a + dayTotals(x).kcal, 0) / 7);
  wrap.innerHTML = `
  <div class="page-head"><div><span class="eyebrow">${esc(L.goal[P.profile.goal])} · ${esc(L.diet[P.profile.diet])}</span><h2 id="planTitle" style="margin-top:12px">${P.profile.name ? esc(P.profile.name) + "'s" : 'Your'} 7-day plan</h2><p class="muted">Made ${new Date(P.created).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}. Portions are scaled so each day lands near ${m.target} kcal.</p></div>
    <div class="actions"><a class="btn btn-primary btn-sm" href="#dashboard">${icon('calendar')} Today's dashboard</a><button class="btn btn-ghost btn-sm" id="pGrocery">${icon('cart')} Grocery list</button><button class="btn btn-ghost btn-sm" id="pCopy">${icon('copy')} Copy</button><button class="btn btn-ghost btn-sm" id="pPrint">${icon('print')} Print / PDF</button><button class="btn btn-ghost btn-sm" id="pRegen">${icon('refresh')} New mix</button></div></div>

  <div class="metrics">
    <div class="card metric" data-reveal><span class="lbl">Daily calorie target</span><span class="big"><span data-count="${m.target}">${m.target}</span> <small>kcal</small></span>
      <div class="kv"><div><span>BMR (at rest)</span><b>${m.bmr}</b></div><div><span>TDEE (with activity)</span><b>${m.tdee}</b></div><div><span>Plan average</span><b>${avg}</b></div><div><span>Water goal</span><b>${m.water} <small style="font-size:14px">glasses</small></b></div></div></div>
    <div class="card metric" data-reveal><span class="lbl">Body mass index</span>${gaugeSVG(m.bmi)}<p style="text-align:center;margin-top:-4px"><b style="color:${m.bmi.color}">${m.bmi.category}</b></p></div>
    <div class="card metric" data-reveal><span class="lbl">Daily macro targets</span><div class="donut-row">${donutSVG(m.macros)}<div class="legend">
      <div><i style="background:var(--em)"></i>Protein<b>${m.macros.protein} g</b></div><div><i style="background:#f59e0b"></i>Carbs<b>${m.macros.carbs} g</b></div><div><i style="background:#3b82f6"></i>Fat<b>${m.macros.fat} g</b></div></div></div></div>
  </div>

  <div class="days" role="tablist" aria-label="Day of the week">${P.days.map((x, i) => `<button class="day" role="tab" aria-selected="${i === planDay}" data-d="${i}"><b>${x.name.slice(0, 3)}</b><span>${dayTotals(x).kcal} kcal</span>${i === todayIdx() ? '<span class="today">Today</span>' : ''}</button>`).join('')}</div>
  <p class="muted" style="margin-bottom:16px"><b style="color:var(--ink)">${d.name}</b> · ${t.kcal} kcal · ${t.protein} g protein · ${t.carbs} g carbs · ${t.fat} g fat</p>
  <div class="meals" role="tabpanel">${SLOTS.map(s => mealCard(s, d.meals[s.k])).join('')}</div>

  <div class="card insights" data-reveal><h3>Why this plan</h3><ul>${insights(P).map(x => `<li>${icon('check')}<span>${esc(x)}</span></li>`).join('')}</ul>
  <p class="disclaimer">General guidance from standard formulas (Mifflin-St Jeor), not medical advice. If you have a health condition, are pregnant or under 18, check with a doctor or dietitian first.</p></div>`;

  $$('.day', wrap).forEach(b => b.onclick = () => { planDay = +b.dataset.d; renderPlan(); bindEffects(); $(`.day[data-d="${planDay}"]`).scrollIntoView({ inline: 'center', block: 'nearest', behavior: REDUCED ? 'auto' : 'smooth' }); });
  $('.days', wrap).addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { planDay = (planDay + (e.key === 'ArrowRight' ? 1 : 6)) % 7; renderPlan(); $(`.day[data-d="${planDay}"]`).focus(); } });
  bindMealActs(wrap, planDay);
  $('#pGrocery').onclick = showGrocery;
  $('#pCopy').onclick = () => copyText(planText(), 'Plan copied');
  $('#pPrint').onclick = printPlan;
  $('#pRegen').onclick = () => confirmBox('Make a new mix?', 'Same targets and food rules, different dishes. Your current plan stays in History.', 'Make new mix', () => { setPlan(generatePlan(S.plan.profile)); renderPlan(); bindEffects(); toast('Fresh plan ready'); }, false);
}
function mealCard(s, x) {
  const r = byId(x.id); if (!r) return '';
  // Card Flip: front = meal summary, back = ingredients (tap "Ingredients" to flip)
  return `<article class="meal flip" data-reveal>
   <div class="flip-in">
    <div class="face front">
      <div class="meal-top"><span class="slot"><i style="background:${s.color}"></i>${s.label}</span>${r.isJain ? '<span class="chip">Jain</span>' : ''}</div>
      <h3>${esc(r.name)}</h3>
      <div class="macro-row"><div><b>${x.kcal}</b><span>kcal</span></div><div><b>${x.protein}g</b><span>protein</span></div><div><b>${x.carbs}g</b><span>carbs</span></div><div><b>${x.fat}g</b><span>fat</span></div></div>
      <div class="tags">${x.portion !== 1 ? `<span class="chip sun">${x.portion}× portion</span>` : ''}${r.tags.filter(t => !/jain|non-jain|breakfast|lunch|dinner|snack/i.test(t)).slice(0, 3).map(t => `<span class="chip plain">${esc(t)}</span>`).join('')}</div>
      <div class="meal-acts"><button class="btn btn-ghost btn-sm" data-flip aria-label="Show ingredients for ${esc(r.name)}">${icon('refresh')} Ingredients</button><button class="btn btn-ghost btn-sm" data-swap="${s.k}">${icon('swap')} Swap</button></div>
    </div>
    <div class="face back">
      <div class="meal-top"><span class="slot"><i style="background:${s.color}"></i>${s.label} · ingredients</span>${x.portion !== 1 ? `<span class="chip sun">×${x.portion}</span>` : ''}</div>
      <h4>${esc(r.name)}</h4>
      <ul>${r.ingredients.slice(0, 7).map(i => `<li>${esc(i)}</li>`).join('')}${r.ingredients.length > 7 ? `<li>+${r.ingredients.length - 7} more</li>` : ''}</ul>
      <span class="meta">${icon('clock')} Prep ${esc(r.prepTime)} · Cook ${esc(r.cookTime)}</span>
      <div class="meal-acts"><button class="btn btn-primary btn-sm" data-recipe="${esc(r.id)}" data-portion="${x.portion}">Full recipe</button><button class="btn btn-ghost btn-sm" data-flip aria-label="Back to ${esc(r.name)} summary">Back</button></div>
    </div>
   </div>
  </article>`;
}
function bindMealActs(root, dIdx) {
  $$('[data-recipe]', root).forEach(b => b.onclick = () => showRecipe(b.dataset.recipe, +b.dataset.portion || 1));
  $$('[data-flip]', root).forEach(b => b.onclick = () => {
    const card = b.closest('.flip'), on = !card.classList.contains('on');
    card.classList.toggle('on', on);
    // move focus to the visible side so keyboard users stay oriented
    setTimeout(() => $(on ? '.back [data-recipe]' : '.front [data-flip]', card).focus({ preventScroll: true }), REDUCED ? 20 : 260);
  });
  $$('[data-swap]', root).forEach(b => b.onclick = () => showSwap(dIdx, b.dataset.swap));
}
/* ---------- Print / Save as PDF: a clean A4 sheet (targets, full week, grocery list) ---------- */
function printSheetHTML() {
  const P = S.plan, m = P.metrics, p = P.profile;
  const made = new Date(P.created).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
  const cell = x => { const r = byId(x.id); return `<td><b>${esc(r ? r.name : '—')}</b><span>${x.kcal} kcal · ${x.protein} g protein${x.portion !== 1 ? ` · ${x.portion}×` : ''}</span></td>`; };
  const items = groceryItems();
  return `
  <header class="ps-head">
    <img src="assets/logo-mark.png" alt="" width="250" height="239">
    <div><b>PLANNED DIET</b><span>planneddiet.online</span></div>
    <div class="ps-title"><h1>${p.name ? esc(p.name) + "'s" : 'Your'} 7-day plan</h1><span>${esc(L.goal[p.goal])}, ${esc(L.diet[p.diet]).toLowerCase()}, made ${made}</span></div>
  </header>
  <section class="ps-stats">
    <div><span>Daily target</span><b>${m.target} kcal</b></div>
    <div><span>Protein</span><b>${m.macros.protein} g</b></div>
    <div><span>Carbs</span><b>${m.macros.carbs} g</b></div>
    <div><span>Fat</span><b>${m.macros.fat} g</b></div>
    <div><span>BMI · ${esc(m.bmi.category.replace(' range', ''))}</span><b>${m.bmi.value}</b></div>
    <div><span>BMR / TDEE</span><b>${m.bmr} / ${m.tdee}</b></div>
    <div><span>Water</span><b>${m.water} glasses</b></div>
  </section>
  <table class="ps-week">
    <thead><tr><th>Day</th>${SLOTS.map(s => `<th>${s.label}</th>`).join('')}<th>Total</th></tr></thead>
    <tbody>${P.days.map(d => { const t = dayTotals(d); return `<tr><th>${d.name}</th>${SLOTS.map(s => cell(d.meals[s.k])).join('')}<td class="ps-tot"><b>${t.kcal}</b><span>kcal · ${t.protein} g P</span></td></tr>`; }).join('')}</tbody>
  </table>
  <section class="ps-notes"><h2>Why this plan</h2><ul>${insights(P).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
    ${p.allergies?.length || p.dislikes?.length ? `<p>Avoids: ${esc([...(p.allergies || []), ...(p.dislikes || [])].join(', '))}</p>` : ''}</section>
  <section class="ps-groc"><h2>Grocery list · ${items.length} items</h2><ul>${items.map(([, it]) => `<li>${esc(it.name)}${it.n > 1 ? ` <span>×${it.n}</span>` : ''}</li>`).join('')}</ul></section>
  <footer class="ps-foot">General guidance from standard formulas (Mifflin-St Jeor), not medical advice. If you have a health condition, are pregnant or under 18, check with a doctor or dietitian first. Made with PLANNED DIET, planneddiet.online</footer>`;
}
function printPlan() {
  if (!S.plan) return;
  $('#printSheet').innerHTML = printSheetHTML();
  let framed = false; try { framed = window.self !== window.top; } catch (e) { framed = true; }
  if (framed) {
    // Embedded previews (like the Claude preview) block the print dialog; the live site prints normally.
    toast('Printing is blocked in this preview. It works on your live site. Copy is ready instead.', 'print');
    copyText(planText(), 'Plan copied');
    return;
  }
  const img = $('#printSheet img');
  const go = () => { try { window.print(); } catch (e) { toast('Your browser blocked printing. Use Copy instead.', 'bolt'); } };
  img && !img.complete ? (img.onload = img.onerror = go) : go();
}
function insights(P) {
  const p = P.profile, m = P.metrics, out = [];
  out.push(`Your body burns about ${m.tdee} kcal a day at your activity level. Your target of ${m.target} kcal is set for "${L.goal[p.goal].toLowerCase()}".`);
  out.push(`Aim for about ${m.macros.protein} g protein a day. Meals were chosen to favour ${p.goal === 'keto_fit' ? 'low carbs and higher fat' : p.goal === 'muscle_gain' ? 'protein-dense dishes' : p.goal === 'weight_loss' ? 'filling, protein-rich and lower-fat dishes' : 'a balanced mix'}.`);
  out.push(`Every dish follows ${L.diet[p.diet].toLowerCase()} rules${p.allergies.length ? ` and avoids ${p.allergies.join(', ').toLowerCase()}` : ''}${p.dislikes?.length ? `, and leaves out ${p.dislikes.join(', ')}` : ''}.`);
  out.push(`No dish repeats in the week, so 28 different meals. Portions are scaled (0.5× to 2×) to match your calories.`);
  out.push(`Drink about ${m.water} glasses (${(m.water * 0.25).toFixed(1)} L) of water a day.`);
  return out;
}
function planText() {
  const P = S.plan;
  return `PLANNED DIET – 7-day plan (${P.metrics.target} kcal/day)\n\n` + P.days.map(d => `${d.name.toUpperCase()} (${dayTotals(d).kcal} kcal)\n` + SLOTS.map(s => { const x = d.meals[s.k]; return `  ${s.label}: ${byId(x.id)?.name}${x.portion !== 1 ? ` (${x.portion}×)` : ''} – ${x.kcal} kcal`; }).join('\n')).join('\n\n');
}

/* SVG: BMI gauge (half circle) and macro donut */
function gaugeSVG(b) {
  const pct = clamp((b.value - 15) / 20, 0, 1), a = Math.PI * (1 - pct), cx = 120, cy = 112, r = 90;
  const x = cx + r * Math.cos(a), y = cy - r * Math.sin(a);
  const arc = (p0, p1, col) => { const a0 = Math.PI * (1 - p0), a1 = Math.PI * (1 - p1); return `<path d="M${cx + r * Math.cos(a0)} ${cy - r * Math.sin(a0)} A${r} ${r} 0 0 1 ${cx + r * Math.cos(a1)} ${cy - r * Math.sin(a1)}" stroke="${col}" stroke-width="16" fill="none" stroke-linecap="butt"/>`; };
  return `<svg class="gauge" viewBox="0 0 240 136" role="img" aria-label="BMI ${b.value}, ${b.category}">
    ${arc(0, .175, '#3b82f6')}${arc(.18, .495, '#10b981')}${arc(.5, .745, '#f59e0b')}${arc(.75, 1, '#ef4444')}
    <circle cx="${x}" cy="${y}" r="13" fill="var(--solid)" stroke="${b.color}" stroke-width="5"/>
    <text x="${cx}" y="${cy - 8}" text-anchor="middle" font-family="Outfit,sans-serif" font-weight="800" font-size="40" fill="currentColor">${b.value}</text>
    <text x="${cx - r}" y="${cy + 18}" text-anchor="middle" font-size="11" fill="currentColor" opacity=".55">15</text><text x="${cx + r}" y="${cy + 18}" text-anchor="middle" font-size="11" fill="currentColor" opacity=".55">35</text></svg>`;
}
function donutSVG(mac) {
  const kc = [mac.protein * 4, mac.carbs * 4, mac.fat * 9], tot = kc.reduce((a, b) => a + b, 0) || 1, cols = ['var(--em)', '#f59e0b', '#3b82f6'];
  const C = 2 * Math.PI * 42; let off = 0;
  return `<svg width="128" height="128" viewBox="0 0 100 100" role="img" aria-label="Macro split by calories"><g transform="rotate(-90 50 50)">${kc.map((v, i) => { const len = v / tot * C; const s = `<circle cx="50" cy="50" r="42" fill="none" style="stroke:${cols[i]}" stroke-width="14" stroke-dasharray="${Math.max(len - 1.5, 0)} ${C}" stroke-dashoffset="${-off}"/>`; off += len; return s; }).join('')}</g><text x="50" y="55" text-anchor="middle" font-family="Outfit,sans-serif" font-weight="800" font-size="15" fill="currentColor">${Math.round(kc[0] / tot * 100)}% P</text></svg>`;
}

/* Recipe detail + swap modals */
function showRecipe(id, f = 1) {
  const r = byId(id); if (!r) return;
  const fav = S.favs.includes(id), a = art(r.category, r);
  openModal(`<div style="height:120px;border-radius:20px;display:grid;place-items:center;background:${a.bg};margin-bottom:20px" class="r-art">${a.svg}</div>
    <div class="tags" style="margin-bottom:12px"><span class="chip ${r.isJain ? '' : 'sun'}">${r.isJain ? 'Jain sattvic' : 'Non-Jain'}</span><span class="chip plain">${esc(r.category)}</span>${f !== 1 ? `<span class="chip sun">${f}× portion</span>` : ''}</div>
    <h2 id="mTitle"><span class="vm ${!r.nonveg && !r.egg ? '' : 'nv'}" role="img" aria-label="${!r.nonveg && !r.egg ? 'Vegetarian' : 'Non-vegetarian'}" style="margin-right:10px;vertical-align:4px"></span>${esc(r.name)}</h2>
    <div class="macro-row" style="margin-top:20px"><div><b>${Math.round(r.calories * f)}</b><span>kcal</span></div><div><b>${Math.round(r.protein * f)}g</b><span>protein</span></div><div><b>${Math.round(r.carbs * f)}g</b><span>carbs</span></div><div><b>${Math.round(r.fat * f)}g</b><span>fat</span></div></div>
    <p class="muted" style="margin-top:16px;display:flex;gap:8px;align-items:center;flex-wrap:wrap">${icon('clock')} ${r.total} min in total (prep ${esc(r.prepTime)}, cook ${esc(r.cookTime)}) <span class="chip plain">${r.difficulty}</span></p>
    <div class="m-sec"><h4>Ingredients${f !== 1 ? ` (multiply by ${f} for your portion)` : ''}</h4><ul>${r.ingredients.map(i => `<li>${esc(i)}</li>`).join('')}</ul></div>
    <div class="m-sec"><h4>Method</h4><ol>${r.instructions.map(i => `<li>${esc(i)}</li>`).join('')}</ol></div>
    ${r.nutritionTips ? `<div class="m-sec card" style="padding:16px;background:var(--tint);border:0"><b>Nutrition tip:</b> ${esc(r.nutritionTips)}</div>` : ''}
    <div class="actions" style="margin-top:24px"><button class="btn btn-primary" id="mAdd">${icon('plus')} Add to my plan</button><button class="btn btn-ghost" id="mFav" aria-pressed="${fav}">${icon('heart')} ${fav ? 'Saved' : 'Save to favourites'}</button></div>`);
  $('#mFav').onclick = () => { toggleFav(id); showRecipe(id, f); };
  $('#mAdd').onclick = () => addToPlan(id);
}
// Add any recipe to the plan: pick a day and a meal; it is portioned to that meal's calorie share
function addToPlan(id) {
  const r = byId(id); if (!r) return;
  if (!S.plan) { openModal(`<h2 id="mTitle">Make a plan first</h2><p class="muted" style="margin:10px 0 24px">Answer the quick questionnaire and you can add any recipe to your week.</p><a class="btn btn-primary" href="#quiz" id="mQuiz">Start the questionnaire</a>`); $('#mQuiz').onclick = closeModal; return; }
  const guess = { breakfast: 'breakfast', lunch: 'lunch', dinner: 'dinner', snack: 'snack', beverage: 'snack', dessert: 'snack' }[r.category] || 'lunch';
  const di = todayIdx();
  openModal(`<h2 id="mTitle">Add to my plan</h2><p class="muted" style="margin:8px 0 20px"><b>${esc(r.name)}</b> will replace the meal you choose, portioned to that meal's calories.</p>
    <label class="fld"><span>Day</span><select class="field" id="aDay">${S.plan.days.map((d, i) => `<option value="${i}" ${i === di ? 'selected' : ''}>${d.name}${i === todayIdx() ? ' (today)' : ''}</option>`).join('')}</select></label>
    <div class="seg-row" role="radiogroup" aria-label="Meal" style="margin-top:16px">${SLOTS.map(s => `<button class="pick" role="radio" data-slot="${s.k}" aria-pressed="${s.k === guess}" aria-checked="${s.k === guess}">${s.label}</button>`).join('')}</div>
    <p class="muted" id="aNow" style="margin-top:14px;font-size:15px"></p>
    <div class="actions" style="margin-top:24px;justify-content:flex-end"><button class="btn btn-ghost" id="aCancel">Cancel</button><button class="btn btn-primary" id="aGo">Add to plan</button></div>`);
  let slot = guess;
  const now = () => { const d = +$('#aDay').value, cur = byId(S.plan.days[d].meals[slot].id); $('#aNow').textContent = `Replaces: ${cur ? cur.name : '—'}`; };
  $$('[data-slot]', modal).forEach(b => b.onclick = () => { slot = b.dataset.slot; $$('[data-slot]', modal).forEach(x => { x.setAttribute('aria-pressed', x === b); x.setAttribute('aria-checked', x === b); }); now(); });
  $('#aDay').onchange = now; now();
  $('#aCancel').onclick = closeModal;
  $('#aGo').onclick = () => {
    const d = +$('#aDay').value, s = SLOTS.find(x => x.k === slot);
    S.plan.days[d].meals[slot] = portion(r, S.plan.metrics.target * s.share);
    S.history = S.history.map(p => p.id === S.plan.id ? S.plan : p);
    save(); closeModal(); toast(`Added to ${S.plan.days[d].name} ${s.label.toLowerCase()}`);
    if (current === 'plan' || current === 'dashboard') { render[current](); bindEffects(); }
  };
}
function showSwap(dIdx, slot) {
  const cur = S.plan.days[dIdx].meals[slot], s = SLOTS.find(x => x.k === slot);
  const alts = alternatives(slot, cur.id);
  const target = S.plan.metrics.target * s.share;
  openModal(`<h2 id="mTitle">Swap ${S.plan.days[dIdx].name} ${s.label.toLowerCase()}</h2><p class="muted" style="margin:8px 0 20px">Instead of <b>${esc(byId(cur.id)?.name)}</b>. Options follow your diet and goal, portioned to about ${Math.round(target)} kcal.</p>
    <div style="display:grid;gap:10px">${alts.map(r => { const x = portion(r, target); return `<button class="alt" data-id="${esc(r.id)}"><div class="r-art" style="width:56px;height:56px;border-radius:14px;background:${art(r.category, r).bg};flex:none">${art(r.category, r).svg.replace('<svg', '<svg style="width:40px;height:40px"')}</div><span class="meta"><b>${esc(r.name)}</b><small>${x.kcal} kcal · ${x.protein} g protein${x.portion !== 1 ? ` · ${x.portion}×` : ''}</small></span>${icon('arrow')}</button>`; }).join('') || '<p class="muted">No other dishes match your rules for this meal.</p>'}</div>`);
  $$('.alt', modal).forEach(b => b.onclick = () => {
    S.plan.days[dIdx].meals[slot] = portion(byId(b.dataset.id), target);
    S.history = S.history.map(p => p.id === S.plan.id ? S.plan : p);
    save(); closeModal(); render[current](); bindEffects(); toast('Meal swapped');
  });
}
// Merge ingredients across the week: "Name - qty" → name with list of quantities
function groceryItems() {
  const map = new Map();
  S.plan.days.forEach(d => SLOTS.forEach(s => {
    const r = byId(d.meals[s.k].id); if (!r) return;
    r.ingredients.forEach(line => {
      const [nm, ...q] = line.split(' - ');
      const key = nm.replace(/\(.*?\)/g, '').trim().toLowerCase();
      if (!map.has(key)) map.set(key, { name: nm.replace(/\(.*?\)/g, '').trim(), qty: [], n: 0 });
      const it = map.get(key); it.n++; if (q.length) it.qty.push(q.join(' - '));
    });
  }));
  return [...map.entries()].sort((a, b) => a[1].name.localeCompare(b[1].name));
}
function showGrocery() {
  const items = groceryItems();
  openModal(`<h2 id="mTitle">Grocery list for the week</h2><p class="muted" style="margin:8px 0 20px">${items.length} items from your 28 meals. Tick as you shop; it's remembered.</p>
    <div class="grocery">${items.map(([k, it]) => `<label class="g-item ${S.grocery[k] ? 'got' : ''}"><input type="checkbox" data-k="${esc(k)}" ${S.grocery[k] ? 'checked' : ''}><span>${esc(it.name)}<small>${it.n > 1 ? `used ${it.n}× ` : ''}${esc([...new Set(it.qty)].slice(0, 2).join(', '))}</small></span></label>`).join('')}</div>
    <div class="actions" style="margin-top:24px"><button class="btn btn-primary" id="gCopy">${icon('copy')} Copy list</button></div>`);
  $$('.g-item input', modal).forEach(c => c.onchange = () => { S.grocery[c.dataset.k] = c.checked; c.closest('.g-item').classList.toggle('got', c.checked); save(); });
  $('#gCopy').onclick = () => copyText(items.filter(([k]) => !S.grocery[k]).map(([, it]) => '☐ ' + it.name).join('\n'), 'Grocery list copied');
}

/* ===================== 5d. DASHBOARD ===================== */
function todayLog() {
  const k = dayKey();
  if (!S.logs[k]) S.logs[k] = { meals: {}, water: 0, extras: [], note: '', mood: '' };
  return S.logs[k];
}
let lastDash = null, celebrateNext = false;
function renderDash() {
  const wrap = $('#dashWrap');
  if (!S.plan) return needPlan(wrap, 'Your dashboard is waiting');
  const P = S.plan, m = P.metrics, d = P.days[todayIdx()], log = todayLog();
  const eaten = SLOTS.reduce((t, s) => { if (log.meals[s.k]) { const x = d.meals[s.k]; t.kcal += x.kcal; t.protein += x.protein; t.carbs += x.carbs; t.fat += x.fat; } return t; }, { kcal: 0, protein: 0, carbs: 0, fat: 0 });
  eaten.kcal += log.extras.reduce((a, e) => a + e.kcal, 0);
  const pct = Math.round(eaten.kcal / m.target * 100), done = SLOTS.filter(s => log.meals[s.k]).length;
  const h = new Date().getHours(), hello = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  const C = 2 * Math.PI * 90, over = eaten.kcal > m.target;
  const prev = lastDash && lastDash.day === dayKey() ? lastDash : { off: C, kcal: 0, bars: [0, 0, 0], water: 0 };
  const st = streak();
  wrap.innerHTML = `
  <div class="page-head"><div><span class="eyebrow">${new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</span><h2 id="dashTitle" style="margin-top:12px">${hello}${P.profile.name ? ', ' + esc(P.profile.name) : ''}</h2><p class="muted">${done === 4 ? 'All four meals done today. Great work.' : `${4 - done} meal${4 - done === 1 ? '' : 's'} to go today.`}</p></div>
  <div class="actions"><a class="btn btn-ghost btn-sm" href="#plan">${icon('calendar')} Full week</a></div></div>
  <div class="dash">
    <div class="card c-ring" data-reveal>
      <div class="c-title"><h3>Calories today</h3><span class="chip ${over ? 'sun' : ''}">${over ? 'Over target' : pct + '%'}</span></div>
      <div class="ring-wrap"><svg viewBox="0 0 220 220" role="img" aria-label="${eaten.kcal} of ${m.target} kcal eaten"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--mint)"/><stop offset="1" style="stop-color:var(--em)"/></linearGradient></defs><circle cx="110" cy="110" r="90" stroke="var(--tint)"/><circle class="fg" cx="110" cy="110" r="90" stroke="${over ? '#f59e0b' : 'url(#rg)'}" stroke-dasharray="${C}" stroke-dashoffset="${prev.off}" data-off="${C * (1 - Math.min(eaten.kcal / m.target, 1))}"/></svg>
        <div class="ring-mid"><b id="kcalNow">${prev.kcal}</b><span>of ${m.target} kcal</span></div></div>
      <div class="bars">${[['Protein', eaten.protein, m.macros.protein, 'var(--em)'], ['Carbs', eaten.carbs, m.macros.carbs, '#f59e0b'], ['Fat', eaten.fat, m.macros.fat, '#3b82f6']].map(([n, v, t, c], i) =>
        `<div><div class="bar-l">${n}<span>${v} / ${t} g</span></div><div class="bar"><i style="background:${c};width:${prev.bars[i]}%" data-w="${Math.min(v / t * 100, 100)}"></i></div></div>`).join('')}</div>
    </div>
    <div class="card c-meals" data-reveal>
      <div class="c-title"><h3>Today's meals · ${d.name}</h3>${done === 4 ? `<span class="stamp">${icon('check')} Day complete</span>` : ''}<button class="btn btn-ghost btn-sm" id="allDone">${done === 4 ? 'Undo all' : 'Mark all done'}</button></div>
      <div class="check-list">${SLOTS.map(s => { const x = d.meals[s.k], r = byId(x.id); return `
        <div style="display:flex;gap:8px;align-items:center"><button class="check" role="checkbox" aria-checked="${!!log.meals[s.k]}" data-k="${s.k}"><span class="box">${icon('check')}</span><span class="meta"><small style="color:${s.color}">${s.label}</small><span class="nm">${esc(r?.name)}</span></span><span class="kc">${x.kcal}<small> kcal</small></span></button>
        <button class="btn btn-ghost btn-icon" data-recipe="${esc(x.id)}" data-portion="${x.portion}" aria-label="Recipe for ${esc(r?.name)}">${icon('bowl')}</button><button class="btn btn-ghost btn-icon" data-swap="${s.k}" aria-label="Swap ${s.label}">${icon('swap')}</button></div>`; }).join('')}</div>
    </div>
    <div class="card c-water" data-reveal>
      <div class="c-title"><h3>Water</h3><span class="chip" style="background:rgba(59,130,246,.12);color:#1d4ed8">${icon('drop')} ${log.water * 250} ml</span></div>
      <div class="water"><div class="glass-cup" aria-hidden="true"><div class="fill" style="height:${prev.water}%" data-h="${Math.min(log.water / m.water * 100, 100)}"></div></div>
        <div class="water-num"><b>${log.water}</b><span class="muted"> / ${m.water} glasses</span><div class="water-btns"><button class="btn btn-ghost btn-icon" id="wMinus" aria-label="Remove a glass">${icon('minus')}</button><button class="btn btn-primary btn-sm" id="wPlus">${icon('plus')} Glass</button></div></div></div>
    </div>
    <div class="card c-weight" data-reveal>
      <div class="c-title"><h3>Weight trend</h3><span class="chip plain">${S.weights.length ? `${S.weights.at(-1).kg} kg latest` : 'No entries yet'}</span></div>
      <div class="fig" id="wFig"><svg id="wSvg" role="img" aria-label="Weight over time"></svg></div>
      <form class="inline-form" id="wForm" style="margin-top:16px"><label class="sr" for="wIn">Today's weight in kg</label><input class="field" id="wIn" type="number" step="0.1" min="25" max="250" inputmode="decimal" placeholder="Today's weight (kg)" required><button class="btn btn-primary" type="submit">Log weight</button></form>
    </div>
    <div class="card c-streak" data-reveal>
      <div class="streak-big"><span class="flame">${icon('flame')}</span><div><b>${st}</b> <span class="muted">day streak</span><br><span class="muted" style="font-size:14px">A day counts when all 4 meals are ticked.</span></div></div>
      <div class="heat" role="img" aria-label="Last 5 weeks of meal completion">${heatCells()}</div>
      <p class="muted" style="font-size:13px;margin-top:10px;display:flex;gap:12px;align-items:center;flex-wrap:wrap">Last 5 weeks · lighter = fewer meals ticked</p>
    </div>
    <div class="card c-extra" data-reveal>
      <div class="c-title"><h3>Extras & notes</h3></div>
      <form class="inline-form" id="xForm"><label class="sr" for="xName">Extra food</label><input class="field" id="xName" placeholder="Extra food, e.g. chai" required maxlength="40"><label class="sr" for="xKcal">Calories</label><input class="field" id="xKcal" type="number" min="1" max="3000" placeholder="kcal" style="max-width:110px" required><button class="btn btn-ghost btn-icon" type="submit" aria-label="Add extra food">${icon('plus')}</button></form>
      <ul class="extra-list">${log.extras.map((e, i) => `<li><span>${esc(e.name)} <span class="muted">· ${e.kcal} kcal</span></span><button class="btn btn-ghost btn-icon" data-x="${i}" aria-label="Remove ${esc(e.name)}">${icon('trash')}</button></li>`).join('')}</ul>
      <p style="margin-top:16px;font-weight:600">How do you feel today?</p>
      <div class="mood" role="group" aria-label="Energy today">${['Low energy', 'Okay', 'Good', 'Great'].map(x => `<button class="pick" aria-pressed="${log.mood === x}" data-mood="${x}">${x}</button>`).join('')}</div>
      <label class="sr" for="note">Note for today</label><textarea class="field" id="note" placeholder="A note for today (cravings, workout, sleep…)">${esc(log.note)}</textarea>
    </div>
  </div>`;

  // animate ring + bars + water after paint
  // animate from the previous values (not from zero) so ticking feels live
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const fg = $('.ring-wrap .fg', wrap); fg.style.strokeDashoffset = fg.dataset.off;
    $$('.bar i', wrap).forEach(b => b.style.width = b.dataset.w + '%');
    const f = $('.glass-cup .fill', wrap); f.style.height = f.dataset.h + '%';
  }));
  countTo($('#kcalNow'), prev.kcal, eaten.kcal, 350);
  lastDash = { day: dayKey(), off: C * (1 - Math.min(eaten.kcal / m.target, 1)), kcal: eaten.kcal,
    bars: [eaten.protein / m.macros.protein, eaten.carbs / m.macros.carbs, eaten.fat / m.macros.fat].map(v => Math.min(v * 100, 100)),
    water: Math.min(log.water / m.water * 100, 100) };
  if (celebrateNext) { celebrateNext = false; window.FX && FX.celebrate(wrap); wrap.classList.add('celebrate'); $('.streak').classList.add('bump'); setTimeout(() => { wrap.classList.remove('celebrate'); $('.streak').classList.remove('bump'); }, 700); }
  $$('.check', wrap).forEach(b => b.onclick = () => {
    const was = SLOTS.every(s => log.meals[s.k]);
    log.meals[b.dataset.k] = !log.meals[b.dataset.k]; save();
    const now = SLOTS.every(s => log.meals[s.k]);
    celebrateNext = now && !was;
    renderDash(); bindEffects(true);
    if (now && !was) toast('All meals done. Streak +1');
  });
  $('#allDone').onclick = () => { const all = SLOTS.every(s => log.meals[s.k]); SLOTS.forEach(s => log.meals[s.k] = !all); save(); celebrateNext = !all; renderDash(); bindEffects(true); if (!all) toast('All meals done. Streak +1'); };
  bindMealActs(wrap, todayIdx());
  $('#wPlus').onclick = () => { log.water++; save(); renderDash(); bindEffects(true); if (log.water === m.water) toast('Water goal reached', 'drop'); };
  $('#wMinus').onclick = () => { log.water = Math.max(0, log.water - 1); save(); renderDash(); bindEffects(true); };
  $('#wForm').onsubmit = e => {
    e.preventDefault(); const kg = +$('#wIn').value; if (!(kg > 25 && kg < 250)) return;
    const k = dayKey(); S.weights = S.weights.filter(w => w.d !== k).concat({ d: k, kg }).sort((a, b) => a.d.localeCompare(b.d)).slice(-60);
    save(); renderDash(); bindEffects(true); toast('Weight logged');
  };
  $('#xForm').onsubmit = e => { e.preventDefault(); log.extras.push({ name: $('#xName').value.trim(), kcal: Math.round(+$('#xKcal').value) }); save(); renderDash(); bindEffects(true); };
  $$('[data-x]', wrap).forEach(b => b.onclick = () => { log.extras.splice(+b.dataset.x, 1); save(); renderDash(); bindEffects(true); });
  $$('[data-mood]', wrap).forEach(b => b.onclick = () => { log.mood = log.mood === b.dataset.mood ? '' : b.dataset.mood; save(); $$('[data-mood]', wrap).forEach(x => x.setAttribute('aria-pressed', x.dataset.mood === log.mood)); });
  let nt; $('#note').oninput = e => { clearTimeout(nt); nt = setTimeout(() => { log.note = e.target.value; save(); }, 400); };
  drawWeight();
}
function heatCells() {
  const out = [], d = new Date(); d.setDate(d.getDate() - 34);
  for (let i = 0; i < 35; i++) {
    const k = dayKey(d), l = S.logs[k], n = l ? SLOTS.filter(s => l.meals?.[s.k]).length : 0;
    out.push(`<i class="${n === 4 ? 'l3' : n >= 2 ? 'l2' : n ? 'l1' : ''} ${i === 34 ? 'now' : ''}" title="${d.toLocaleDateString()}: ${n}/4 meals"></i>`);
    d.setDate(d.getDate() + 1);
  }
  return out.join('');
}
let wObs;
function drawWeight() {
  const svg = $('#wSvg'); if (!svg) return;
  const draw = () => {
    const W = svg.clientWidth, H = svg.clientHeight; if (!W) return;
    const pts = S.weights.slice(-30);
    if (pts.length < 2) { svg.innerHTML = `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" fill="currentColor" opacity=".55" font-size="15">${pts.length ? 'Log one more day to see your trend' : 'Log your weight to start a trend line'}</text>`; return; }
    const ys = pts.map(p => p.kg), lo = Math.min(...ys) - 1, hi = Math.max(...ys) + 1, pl = 40, pr = 16, pt = 16, pb = 28;
    const X = i => pl + i / (pts.length - 1) * (W - pl - pr), Y = v => pt + (1 - (v - lo) / (hi - lo)) * (H - pt - pb);
    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(p.kg).toFixed(1)}`).join(' ');
    const small = W < 520;
    svg.innerHTML = `<defs><linearGradient id="wg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--mint);stop-opacity:.35"/><stop offset="1" style="stop-color:var(--mint);stop-opacity:0"/></linearGradient></defs>
      ${[lo, (lo + hi) / 2, hi].map(v => `<line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="currentColor" opacity=".08"/><text x="${pl - 8}" y="${Y(v) + 4}" text-anchor="end" font-size="12" fill="currentColor" opacity=".6">${v.toFixed(0)}</text>`).join('')}
      <path d="${line} L${X(pts.length - 1)} ${H - pb} L${X(0)} ${H - pb}Z" fill="url(#wg)"/><path d="${line}" fill="none" style="stroke:var(--em)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
      ${pts.map((p, i) => `<circle cx="${X(i)}" cy="${Y(p.kg)}" r="${i === pts.length - 1 ? 5 : 3}" style="fill:${i === pts.length - 1 ? 'var(--em)' : 'var(--solid)'};stroke:var(--em)" stroke-width="2"><title>${p.d}: ${p.kg} kg</title></circle>`).join('')}
      ${small ? '' : [0, pts.length - 1].map(i => `<text x="${X(i)}" y="${H - 8}" text-anchor="${i ? 'end' : 'start'}" font-size="12" fill="currentColor" opacity=".6">${fromKey(pts[i].d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</text>`).join('')}`;
  };
  if (wObs) wObs.disconnect();
  wObs = new ResizeObserver(draw); wObs.observe(svg);
}

/* ===================== 5e. RECIPES ===================== */
const RF = { q: '', f: 'all', dietSet: false, shown: 24, kcal: 'any', prot: 'any', time: 'any', diff: 'any', sort: 'default' };
const FILTERS = [['all', 'All'], ['veg', 'Vegetarian'], ['jain', 'Jain sattvic'], ['nonjain', 'Non-Jain'], ['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['snack', 'Snacks'], ['dinner', 'Dinner'], ['dessert', 'Desserts'], ['beverage', 'Drinks'], ['protein', 'High protein'], ['lowcarb', 'Low carb'], ['favs', 'Favourites']];
function recipeMatches() {
  const q = RF.q.trim().toLowerCase();
  return DB.filter(r => {
    const f = RF.f;
    if (f === 'jain' && !r.isJain) return false;
    if (f === 'nonjain' && r.isJain) return false;
    if (['breakfast', 'lunch', 'snack', 'dinner', 'dessert', 'beverage'].includes(f) && r.category !== f) return false;
    if (f === 'protein' && r.protein < 18) return false;
    if (f === 'lowcarb' && r.carbs > 30) return false;
    if (f === 'favs' && !S.favs.includes(r.id)) return false;
    if (f === 'veg' && (r.nonveg || r.egg)) return false;
    if (RF.kcal === 'lt300' && r.calories >= 300) return false;
    if (RF.kcal === '300to500' && (r.calories < 300 || r.calories > 500)) return false;
    if (RF.kcal === 'gt500' && r.calories <= 500) return false;
    if (RF.prot !== 'any' && r.protein < +RF.prot) return false;
    if (RF.time !== 'any' && r.total > +RF.time) return false;
    if (RF.diff !== 'any' && r.difficulty !== RF.diff) return false;
    return !q || r.text.includes(q) || r.category.includes(q); // text includes ingredients, so "paneer" or "moong" finds dishes by ingredient
  }).sort((a, b) => RF.sort === 'protein' ? b.protein - a.protein : RF.sort === 'kcal' ? a.calories - b.calories : RF.sort === 'time' ? a.total - b.total : 0);
}
let recBuilt = false;
function renderRecipes() {
  // Vegetarian, Jain and vegan users start on vegetarian dishes only (they can still tap All)
  const dietNow = S.plan && S.plan.profile && S.plan.profile.diet;
  if (!RF.dietSet && ['vegetarian', 'jain', 'vegan'].includes(dietNow)) { RF.f = dietNow === 'jain' ? 'jain' : 'veg'; }
  RF.dietSet = true;
  if (!recBuilt) {
    recBuilt = true;
    $('#rFilters').innerHTML = FILTERS.map(([k, t]) => `<button class="pick" data-f="${k}" aria-pressed="${RF.f === k}">${t}</button>`).join('');
    $$('#rFilters .pick').forEach(b => b.onclick = () => { RF.f = b.dataset.f; RF.shown = 24; $$('#rFilters .pick').forEach(x => x.setAttribute('aria-pressed', x === b)); drawRecipes(); });
    $('#rSearch').oninput = e => { RF.q = e.target.value; RF.shown = 24; requestAnimationFrame(drawRecipes); }; // filters on every keystroke
    [['rKcal', 'kcal'], ['rProt', 'prot'], ['rTime', 'time'], ['rDiff', 'diff'], ['rSort', 'sort']].forEach(([id, k]) => { $('#' + id).onchange = e => { RF[k] = e.target.value; RF.shown = 24; drawRecipes(); }; });
  }
  drawRecipes();
}
function drawRecipes() {
  const list = recipeMatches(), show = list.slice(0, RF.shown);
  $('#recSub').textContent = `Showing ${list.length} of ${DB.length} recipes, ${DB.filter(r => r.isJain).length} of them Jain`;
  $('#rGrid').innerHTML = show.length ? show.map(r => { const a = art(r.category, r), fav = S.favs.includes(r.id), veg = !r.nonveg && !r.egg; return `
    <article class="card r-card" data-fx="card">
      <div class="r-art ${a.photo ? 'photo' : ''}" style="background:${a.bg}">${a.svg}${r.isJain ? '<span class="chip">Jain</span>' : ''}<span class="vm ${veg ? '' : 'nv'}" role="img" aria-label="${veg ? 'Vegetarian' : 'Non-vegetarian'}"></span><button class="fav" data-fav="${esc(r.id)}" aria-pressed="${fav}" aria-label="${fav ? 'Remove from' : 'Save to'} favourites">${icon('heart')}</button></div>
      <div class="r-body"><span class="r-meta">${esc(r.category.charAt(0).toUpperCase() + r.category.slice(1))}, ${r.total} min, ${r.difficulty.toLowerCase()}</span><h3><a href="#recipes" data-open="${esc(r.id)}" style="text-decoration:none">${esc(r.name)}</a></h3>
      <div class="r-stats"><span><b>${r.calories}</b> kcal</span><span><b>${r.protein}g</b> protein</span><span><b>${r.carbs}g</b> carbs</span></div></div>
    </article>`; }).join('') : `<div class="empty" style="grid-column:1/-1"><div class="bubble">${icon('search')}</div><h3>No recipes match</h3><button class="btn btn-ghost" id="rReset">Clear filters</button></div>`;
  $('#rMore').innerHTML = list.length > RF.shown ? `<button class="btn btn-ghost" id="rLoad">Show more (${list.length - RF.shown} left)</button>` : '';
  $('#rLoad') && ($('#rLoad').onclick = () => { RF.shown += 24; drawRecipes(); });
  $('#rReset') && ($('#rReset').onclick = () => { Object.assign(RF, { q: '', f: 'all', kcal: 'any', prot: 'any', time: 'any', diff: 'any', sort: 'default' }); $('#rSearch').value = ''; ['rKcal', 'rProt', 'rTime', 'rDiff'].forEach(id => $('#' + id).value = 'any'); $('#rSort').value = 'default'; $$('#rFilters .pick').forEach(x => x.setAttribute('aria-pressed', x.dataset.f === 'all')); drawRecipes(); });
  $$('.r-card', $('#rGrid')).forEach(c => c.onclick = e => {
    const fb = e.target.closest('[data-fav]');
    if (fb) { e.preventDefault(); toggleFav(fb.dataset.fav); const on = S.favs.includes(fb.dataset.fav); fb.setAttribute('aria-pressed', on); if (RF.f === 'favs') drawRecipes(); return; }
    e.preventDefault(); showRecipe($('[data-open]', c).dataset.open);
  });
  bindEffects();
}
function toggleFav(id) { S.favs = S.favs.includes(id) ? S.favs.filter(x => x !== id) : [...S.favs, id]; save(); toast(S.favs.includes(id) ? 'Saved to favourites' : 'Removed from favourites', 'heart'); }

/* ===================== 5f. HISTORY ===================== */
function renderHistory() {
  const el = $('#hList');
  if (!S.history.length) { el.innerHTML = `<div class="empty card"><div class="bubble">${icon('clock')}</div><h3>No plans yet</h3><a class="btn btn-primary" href="#quiz">Create your first plan</a></div>`; return; }
  el.innerHTML = S.history.map(p => `<article class="card h-item ${S.plan?.id === p.id ? 'current' : ''}" data-reveal>
    <div class="meta"><h3>${new Date(p.created).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}${S.plan?.id === p.id ? ' · current' : ''}</h3>
    <div class="chips"><span class="chip">${p.metrics.target} kcal</span><span class="chip plain">${esc(L.goal[p.profile.goal])}</span><span class="chip plain">${esc(L.diet[p.profile.diet])}</span><span class="chip plain">${p.profile.weight} kg</span></div>
    <p class="muted" style="margin-top:8px;font-size:14px">Monday: ${esc(byId(p.days[0].meals.breakfast.id)?.name)}, ${esc(byId(p.days[0].meals.lunch.id)?.name)}…</p></div>
    <div class="actions">${S.plan?.id === p.id ? '<a class="btn btn-ghost btn-sm" href="#plan">Open</a>' : `<button class="btn btn-primary btn-sm" data-use="${p.id}">Use this plan</button>`}<button class="btn btn-ghost btn-icon" data-del="${p.id}" aria-label="Delete plan">${icon('trash')}</button></div></article>`).join('');
  $$('[data-use]', el).forEach(b => b.onclick = () => { S.plan = S.history.find(p => p.id === b.dataset.use); S.profile = { ...S.plan.profile }; save(); renderHistory(); bindEffects(); toast('Plan restored'); });
  $$('[data-del]', el).forEach(b => b.onclick = () => confirmBox('Delete this plan?', 'It will be removed from history. This cannot be undone.', 'Delete', () => {
    S.history = S.history.filter(p => p.id !== b.dataset.del);
    if (S.plan?.id === b.dataset.del) S.plan = S.history[0] || null;
    save(); renderHistory(); bindEffects();
  }));
}

/* ===================== 5g. PROFILE ===================== */
function renderProfile() {
  const wrap = $('#profWrap'), p = S.profile;
  const sel = (k, obj) => `<select class="field" name="${k}">${Object.entries(obj).map(([v, t]) => `<option value="${v}" ${p?.[k] === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  wrap.innerHTML = `
  <div class="card" data-reveal>
    <div class="p-hero"><span class="avatar">${p?.name ? esc(p.name[0].toUpperCase()) : icon('user')}</span><div><h3>${p?.name ? esc(p.name) : 'Guest'}</h3><p class="muted">${p ? `${esc(L.goal[p.goal])} · ${esc(L.diet[p.diet])}` : 'No questionnaire yet'}</p></div></div>
    ${S.plan ? `<div class="kv" style="margin-bottom:24px"><div><span>Target</span><b>${S.plan.metrics.target}</b></div><div><span>BMI</span><b>${S.plan.metrics.bmi.value}</b></div><div><span>Streak</span><b>${streak()}</b></div><div><span>Favourites</span><b>${S.favs.length}</b></div></div>` : ''}
    <a class="btn btn-primary" href="#quiz" style="width:100%">${p ? 'Retake the questionnaire' : 'Start the questionnaire'}</a>
    <div class="danger-zone"><b>Your data</b><p class="muted" style="font-size:14px">Copy a backup code to move everything to another browser, or paste one here to restore.</p>
      <div class="actions"><button class="btn btn-ghost btn-sm" id="bCopy">${icon('copy')} Copy backup</button><button class="btn btn-ghost btn-sm" id="bRestore">Restore backup</button><button class="btn btn-danger btn-sm" id="bReset">${icon('trash')} Reset everything</button></div></div>
  </div>
  ${p ? `<form class="card" id="pForm" data-reveal><h3 style="margin-bottom:8px">Quick edit</h3><p class="muted" style="margin-bottom:20px">Changes rebuild your plan with the same food rules.</p>
    <div class="p-grid">
      <label>Nickname<input class="field" name="name" maxlength="24" value="${esc(p.name)}"></label>
      <label>Age<input class="field" name="age" type="number" min="14" max="80" value="${p.age}" required></label>
      <label>Height (cm)<input class="field" name="height" type="number" min="130" max="210" value="${p.height}" required></label>
      <label>Weight (kg)<input class="field" name="weight" type="number" min="35" max="160" step="0.1" value="${p.weight}" required></label>
      <label>Activity${sel('activity', L.activity)}</label>
      <label>Goal${sel('goal', L.goal)}</label>
      <label>Diet${sel('diet', L.diet)}</label>
      <label>Body type${sel('gender', L.gender)}</label>
    </div>
    <button class="btn btn-primary" style="margin-top:24px" type="submit">Save & rebuild plan</button></form>` : ''}`;
  $('#bCopy').onclick = () => copyText(btoa(unescape(encodeURIComponent(JSON.stringify(S)))), 'Backup code copied');
  $('#bRestore').onclick = () => {
    openModal(`<h2 id="mTitle">Restore a backup</h2><p class="muted" style="margin:8px 0 16px">Paste the backup code. It replaces everything on this device.</p><label for="bIn" class="sr">Backup code</label><textarea class="code" id="bIn" placeholder="Paste code here"></textarea><div class="actions" style="margin-top:16px;justify-content:flex-end"><button class="btn btn-primary" id="bGo">Restore</button></div>`);
    $('#bGo').onclick = () => { try { const data = JSON.parse(decodeURIComponent(escape(atob($('#bIn').value.trim())))); if (!data || typeof data !== 'object') throw 0; Object.assign(S, data); save(); closeModal(); toast('Backup restored'); route(); } catch (e) { toast('That code did not work', 'bolt'); } };
  };
  $('#bReset').onclick = () => confirmBox('Reset everything?', 'This deletes your profile, plans, logs and favourites from this browser.', 'Delete all', () => {
    Object.assign(S, { profile: null, plan: null, history: [], logs: {}, weights: [], favs: [], grocery: {} }); save(); draft = null; qi = 0; toast('All data cleared'); location.hash = 'home';
  });
  const f = $('#pForm');
  if (f) f.onsubmit = e => {
    e.preventDefault(); const fd = new FormData(f);
    const np = { ...p, name: fd.get('name').trim(), age: +fd.get('age'), height: +fd.get('height'), weight: +fd.get('weight'), activity: fd.get('activity'), goal: fd.get('goal'), diet: fd.get('diet'), gender: fd.get('gender') };
    const plan = generatePlan(np); if (plan.error) return toast('Those rules leave no recipes. Try another diet.', 'bolt');
    S.profile = np; setPlan(plan); renderProfile(); bindEffects(); toast('Profile saved, plan rebuilt');
  };
}

/* ===================== 6. EFFECTS (flat & instant) ===================== */
// Content is visible immediately: no scroll-reveal delays, no tilt, no magnetic buttons.
function bindEffects() {
  $$('[data-reveal]:not(.in)').forEach(el => el.classList.add('in'));
  window.FX && FX.bind(); // Motion: reveals, counters, presses (js/motion-fx.js)
}
// Number roll used by counters and the live calorie total
function countTo(el, from, to, ms) {
  if (!el) return;
  if (REDUCED || from === to) { el.textContent = to; return; }
  const t0 = performance.now();
  const tick = t => { const k = Math.min((t - t0) / ms, 1); el.textContent = Math.round(from + (to - from) * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}
// Text Rotate (21st.dev): hero word cycles every 2.4s; width eases to fit each word
let rotTimer;
function startRotate() {
  const box = $('#rot'); if (!box || REDUCED || rotTimer) return;
  const words = ['planned', 'balanced', 'Jain-friendly', 'protein-rich', 'portioned'];
  let i = 0;
  const fit = el => { box.style.width = Math.ceil(el.offsetWidth + 2) + 'px'; };
  fit($('.rot-w', box));
  if (document.fonts) document.fonts.ready.then(() => fit($('.rot-w:not(.out)', box))); // re-measure once Lora loads
  rotTimer = setInterval(() => {
    if (document.hidden || current !== 'home') return;
    const old = $('.rot-w:not(.out)', box); i = (i + 1) % words.length;
    const nw = document.createElement('span'); nw.className = 'rot-w grad in'; nw.textContent = words[i];
    box.append(nw); fit(nw);
    requestAnimationFrame(() => requestAnimationFrame(() => { nw.classList.remove('in'); old.classList.add('out'); }));
    setTimeout(() => old.remove(), 360);
  }, 2400);
}

// Keyboard shortcuts for speed: D dashboard, P plan, R recipes, H home, / search recipes
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input,textarea,select,[contenteditable]') || modal.open) return;
  const k = e.key.toLowerCase();
  const go = { d: 'dashboard', p: 'plan', r: 'recipes', h: 'home' }[k];
  if (go && current !== 'quiz') { location.hash = go; e.preventDefault(); }
  if (e.key === '/') { e.preventDefault(); location.hash = 'recipes'; setTimeout(() => $('#rSearch').focus(), 0); }
});

/* ---------- Boot ---------- */
$('#yr').textContent = new Date().getFullYear();
applyTheme();
updateChrome();
route();
}
