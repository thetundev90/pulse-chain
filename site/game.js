// Pulse Chain: screens, play and shop. Rules are in engine.js, prices in config.js, ads and payments in money.js.
const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = ms => new Promise(r => setTimeout(r, ms));
const COST = CONFIG.cost, EARN = CONFIG.earn;

// ---------- saved progress ----------
const KEY = 'pulse-chain-1';
const S = Object.assign({ credits: CONFIG.startCredits, stars: {}, look: false, expert: false, skins: ['reef'], skin: 'reef', noAds: false, bought: [], freeHints: 0, day: {}, rushBest: 0, rounds: 0, sound: true }, load());
function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} window.App?.save(JSON.stringify(S)); $('credits').textContent = S.credits; }
function earn(n) { S.credits += n; save(); }
function pay(n) { if (S.credits < n) return false; S.credits -= n; save(); return true; }

// ---------- sound ----------
const Sound = (() => {
  let ctx, off = false;
  const scale = [0, 2, 4, 7, 9];
  function note(f, len, type = 'sine', vol = .16, slide = 1) {
    if (!S.sound || off) return;
    try {
      ctx ||= new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
      o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * slide, t + len);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len);
    } catch {}
  }
  const pitch = n => 262 * 2 ** ((scale[n % 5] + 12 * Math.min(3, (n / 5) | 0)) / 12);
  return {
    mute: v => { off = v; },
    tap: () => note(180, .09, 'sine', .2, 1.5),
    no: () => note(130, .12, 'triangle', .15, .8),
    pop: n => { note(pitch(n), .28, 'triangle', .2, 1.04); buzz(12); },
    win: () => [0, 2, 4, 7].forEach((n, i) => setTimeout(() => note(pitch(n), .35, 'triangle'), i * 90)),
    lose: () => note(220, .5, 'triangle', .15, .5)
  };
})();
function buzz(ms) { if (!S.sound) return; try { window.App ? App.buzz() : navigator.vibrate?.(ms); } catch {} }

// ---------- drawing ----------
const STAR = '<path d="M12 1.500l3.200 6.900 7.500.9-5.500 5.200 1.400 7.400-6.600-3.700-6.600 3.700 1.400-7.400L1.300 9.300l7.500-.9z"/>';
const starRow = n => `<div class="stars">${[1, 2, 3].map(i => `<svg viewBox="0 0 24 24" class="${i <= n ? 'got' : ''}">${STAR}</svg>`).join('')}</div>`;
const TURN = { 1: 0, 2: 90, 4: 180, 8: 270 };
// The lower the number, the more a puffer swells.
function art(kind, v, dir) {
  if (kind === 2) return `<g class="fish"><path d="M10 56C10 24 28 12 50 12s40 12 40 44z" fill="var(--shell)"/><path d="M30 52L25 26M50 52V16M70 52l5-26" stroke="var(--ink)" stroke-opacity=".25" stroke-width="4" stroke-linecap="round"/><path d="M8 58c14 10 70 10 84 0-2 22-20 30-42 30S10 80 8 58z" fill="var(--shell)"/><path d="M8 57q10 10 21 3 10 9 21 1 11 8 21-1 11 7 21-3" fill="none" stroke="var(--ink)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="50" cy="42" r="21" fill="var(--white)"/><text x="50" y="56">${v}</text></g>`;
  if (kind === 3) {
    let s = ''; for (let a = 0; a < 360; a += 30) s += `<path d="M44 30L50 ${a % 90 ? 12 : -2}l6 ${a % 90 ? 18 : 32}z" transform="rotate(${a} 50 50)" fill="var(${a % 90 ? '--urchin' : '--spine'})"/>`;
    return `<g class="fish">${s}<circle cx="50" cy="50" r="31" fill="var(--urchin)" stroke="var(--shell)" stroke-width="3"/><text x="50" y="64" style="fill:#fff">${v}</text></g>`;
  }
  const r = [0, 36, 33, 30, 28, 27][v] || 27, spines = [1, 2, 4, 8].filter(b => dir & b).map(b => `<path d="M38 ${54 - r}L50 ${2}l12 ${52 - r}z" transform="rotate(${TURN[b]} 50 50)" fill="var(--spine)" stroke="var(--ink)" stroke-width="2.500" stroke-linejoin="round"/>`).join('');
  const eye = x => `<circle cx="${x}" cy="${50 - r * .56}" r="${r * .23}" fill="#fff"/><circle cx="${x}" cy="${50 - r * .54}" r="${r * .12}" fill="var(--ink)"/>`;
  return `<g class="fish">${spines}<circle cx="50" cy="50" r="${r}" fill="var(--v${Math.min(v, 5)})"/><ellipse cx="50" cy="${50 + r * .36}" rx="${r * .68}" ry="${r * .55}" fill="#fff" opacity=".42"/>${eye(50 - r * .42)}${eye(50 + r * .42)}<text x="50" y="${50 + r * .36 + 13}">${v}</text></g>`;
}
function hero() {
  const put = (x, y, s, k, v, d, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s}) translate(-50 -50)">${art(k, v, d)}</g>`;
  $('hero').innerHTML = `<svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice">
    <path d="M-900 150q75-34 150 0t150 0 150 0 150 0 150 0 150 0 150 0 150 0 150 0 150 0 150 0 150 0 150 0v700H-900z" fill="var(--deep)"/>
    <path d="M-900 222q75-26 150 0t150 0 150 0 150 0 150 0 150 0 150 0 150 0 150 0 150 0 150 0 150 0 150 0v700H-900z" fill="var(--pool)"/>
    <g fill="none" stroke="var(--foam)" stroke-width="4"><circle cx="318" cy="34" r="9"/><circle cx="340" cy="14" r="5"/><circle cx="58" cy="52" r="7"/></g>
    ${put(200, 126, 1.95, 1, 1, 15, -6)}${put(56, 128, .85, 1, 3, 2, 8)}${put(344, 104, .95, 1, 2, 9, 10)}${put(92, 222, .8, 2, 2, 0, -8)}${put(322, 212, .85, 3, 3, 0)}</svg>`;
}

// ---------- effects ----------
const FX = (() => {
  const cv = $('fx'), c = cv.getContext('2d'); let items = [], on = false, last = 0;
  function size() { const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); cv.width = r.width * d; cv.height = r.height * d; c.setTransform(d, 0, 0, d, 0, 0); }
  function frame(t) {
    const dt = Math.min(.05, (t - last) / 1000); last = t; c.clearRect(0, 0, cv.width, cv.height);
    items = items.filter(p => (p.t += dt) < p.life);
    for (const p of items) {
      const k = p.t / p.life;
      c.fillStyle = p.color; c.globalAlpha = p.to ? 1 : 1 - k;
      if (p.to) { const x = p.x + (p.to.x - p.x) * k, y = p.y + (p.to.y - p.y) * k, a = Math.atan2(p.to.y - p.y, p.to.x - p.x); c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(16, 0); c.lineTo(-12, 7); c.lineTo(-12, -7); c.fill(); c.restore(); }
      else { c.beginPath(); c.arc(p.x + p.vx * p.t, p.y + p.vy * p.t + 160 * p.t * p.t, p.r * (1 - k * .6), 0, 7); c.fill(); }
    }
    c.globalAlpha = 1;
    if (items.length) requestAnimationFrame(frame); else on = false;
  }
  function go() { if (!on) { on = true; last = performance.now(); requestAnimationFrame(frame); } }
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  function mid(i) { const a = $('board').children[i].getBoundingClientRect(), b = cv.getBoundingClientRect(); return { x: a.left - b.left + a.width / 2, y: a.top - b.top + a.height / 2 }; }
  return {
    size, clear() { items = []; },
    pop(i, name) { if (calm) return; const m = mid(i), color = css(name); for (let k = 0; k < 10; k++) { const a = k * .63, s = 60 + Math.random() * 120; items.push({ ...m, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 4 + Math.random() * 5, t: 0, life: .45, color }); } go(); },
    shot(a, b, ms) { if (a === b) return; items.push({ ...mid(a), to: mid(b), t: 0, life: ms / 1000, color: css('--spine') }); go(); }
  };
})();

// ---------- screens ----------
let G = null, screen = 'home', cameFrom = 'home';
const TITLES = { home: '', levels: 'All levels', shop: 'Shop' };
function show(name) {
  if (name !== 'shop') cameFrom = name;
  screen = name;
  for (const s of ['home', 'levels', 'shop', 'game']) $(s).hidden = s !== name;
  $('back').hidden = name === 'home';
  $('barTitle').textContent = name === 'game' ? G.title : TITLES[name];
  $('banner').hidden = name === 'game' || name === 'shop';   // never beside the board: fast taps would hit the ad
  Ads.visible(!$('banner').hidden);
  if (name === 'home') drawHome();
  if (name === 'levels') drawLevels();
  if (name === 'shop') drawShop();
  if (name === 'game') { layout(); drawTools(); if (G.mode !== 'rush') judge(G); }
  save();
}
const total = () => S.expert ? LEVELS.length : FREE_LEVELS;
const cleared = () => Object.keys(S.stars).length;
const isOpen = i => i < total() && i <= cleared() + 2;          // two levels ahead stay open, so nobody gets stuck
function nextLevel() { for (let i = 0; i < total(); i++) if (!S.stars[i]) return i; return 0; }
function today() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function dayState() { if (S.day.date !== today()) S.day = { date: today(), tries: 0, best: 0 }; return S.day; }
function drawHome() {
  const d = dayState();
  $('goPlay').textContent = `Play level ${nextLevel() + 1}`;
  $('goDaily').innerHTML = `Daily board<small>${d.best ? `Cleared in ${d.best} taps` : d.tries >= 3 ? 'New board tomorrow' : `${3 - d.tries} tries today`}</small>`;
  $('goRush').innerHTML = `Rush<small>${S.rushBest ? `Best ${S.rushBest}` : 'Beat the rising tide'}</small>`;
}
function drawLevels() {
  const btn = i => `<button data-level="${i}" ${isOpen(i) ? '' : 'disabled'}>${i + 1}${starRow(S.stars[i] || 0)}</button>`;
  const range = (a, b) => `<div class="grid">${LEVELS.slice(a, b).map((_, k) => btn(a + k)).join('')}</div>`;
  $('levelList').innerHTML = `${range(0, FREE_LEVELS)}` + (S.expert ? `<h3>Expert reef</h3>${range(FREE_LEVELS, LEVELS.length)}`
    : `<div class="locked"><h3>Expert reef</h3><p>${LEVELS.length - FREE_LEVELS} harder levels on bigger boards.</p><button data-buy="expert">Unlock for ${COST.expert} credits</button></div>`);
}
const SKINS = [['reef', 'Lagoon', '#10b3b8', '#ff6f5e'], ['sunset', 'Sunset', '#ff8a5c', '#7d2358'], ['night', 'Night dive', '#3440a8', '#ffd548'], ['arctic', 'Arctic', '#7fd3f7', '#ff7a9c']];
function drawShop() {
  const packs = CONFIG.packs.filter(p => !p.hide && !(p.once && S.bought.includes(p.id)));
  $('shopList').innerHTML = `<h3>Credits</h3>${packs.map(p => `<div class="row ${p.once ? 'first' : ''}"><div><b>${p.name ? p.name + ', ' : ''}${p.credits} credits</b>${p.note ? `<span>${p.note}</span>` : ''}</div><button data-pack="${p.id}" ${p.off ? 'disabled' : ''}>${p.off ? 'Not available' : p.priceText}</button></div>`).join('')}
  <h3>Abilities</h3>
  <div class="row"><div><b>Chain sight</b><span>Before you tap, see every piece a burst would set off.</span></div><button data-buy="look" ${S.look ? 'disabled' : ''}>${S.look ? 'Yours' : COST.look + ' credits'}</button></div>
  <div class="row"><div><b>Expert reef</b><span>${LEVELS.length - FREE_LEVELS} harder levels on bigger boards.</span></div><button data-buy="expert" ${S.expert ? 'disabled' : ''}>${S.expert ? 'Yours' : COST.expert + ' credits'}</button></div>
  <h3>Themes</h3>${SKINS.map(([id, name, a, b]) => `<div class="row"><i style="--a:${a};--b:${b}"></i><div><b>${name}</b></div><button data-skin="${id}" ${S.skin === id ? 'disabled' : ''}>${S.skin === id ? 'In use' : S.skins.includes(id) ? 'Use' : COST.theme + ' credits'}</button></div>`).join('')}
  <p class="note">You also earn credits by playing: up to ${EARN.firstClear + EARN.threeStars} for each new level, ${EARN.daily} for the daily board and up to ${EARN.rushMax} for a Rush round.</p>${WebShop.on ? '<button class="quiet" data-playerid>Player ID</button>' : ''}${window.App ? App.links.map(([name], i) => `<button class="quiet" data-link="${i}">${name}</button>`).join('') : ''}`;
}
function applySkin() { document.documentElement.dataset.skin = S.skin; }

function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('show'), 2600); }
// A pop-up with buttons: [label, action, style]
function sheet(html, buttons) {
  const d = $('sheet'); d.innerHTML = html + buttons.map(([l, , c], i) => `<button data-i="${i}" class="${c || ''}">${l}</button>`).join('');
  const opened = performance.now();
  d.onclick = e => { const b = e.target.closest('[data-i]'); if (b && performance.now() - opened > 400) { d.close(); buttons[b.dataset.i][1](); } };
  d.oncancel = e => { e.preventDefault(); d.close(); buttons[buttons.length - 1][1](); };
  if (!d.open) d.showModal();   // the first 0.4 s ignores taps, so fast play can't spend credits by accident
}
function needCredits(cost, what) {
  const opts = [];
  if (what === 'hint' && CONFIG.ads.provider !== 'none') opts.push(['Watch an ad for a free hint', async () => { if (await Ads.rewarded('free_hint')) { S.freeHints++; save(); drawTools(); useHint(); } else toast('No ad is ready. Try again later.'); }]);
  opts.push(['Get credits', () => show('shop'), 'big'], ['Not now', () => { if (screen === 'game' && G.mode !== 'rush') judge(G); }, 'quiet']);
  sheet(`<h2>Not enough credits</h2><p>This costs ${cost}. You have ${S.credits}.</p>`, opts);
}
function buy(id) {
  if (!pay(COST[id])) return needCredits(COST[id]);
  S[id] = true; save(); Sound.win(); toast(id === 'look' ? 'Chain sight unlocked' : 'Expert reef unlocked'); show(screen);
}
async function buyCredits(id) {
  const p = CONFIG.packs.find(x => x.id === id);
  try { if (await buyPack(p)) grantPack(p); } catch (e) { toast(e.pending ? 'Waiting for approval. Your credits arrive once it is approved.' : 'The purchase did not go through.'); }
}
function grantPack(p) {
  if (!S.bought.includes(p.id)) S.bought.push(p.id);
  if (p.noFullScreenAds) S.noAds = true;
  earn(p.credits); Sound.win(); toast(`${p.credits} credits added`); if (screen === 'shop') drawShop();
}
async function between(then) {              // full-screen ad slot, only between rounds
  if (!S.noAds && S.rounds >= CONFIG.ads.roundsBetweenAds) { S.rounds = 0; save(); await Ads.fullScreen('between_rounds'); }
  then();
}

// ---------- starting a round ----------
function startLevel(i) {
  const L = LEVELS[i], n = s => [...s].map(x => parseInt(x, 16));
  begin({ mode: 'level', idx: i, title: `Level ${i + 1}`, b: { w: L.w, h: L.h, kind: n(L.k), val: n(L.v), dir: n(L.d) }, par: L.par, left: L.limit });
}
function startDaily() {
  const d = dayState();
  if (d.best) return dailyDone();
  if (d.tries >= 3) return toast('No tries left today. A new board arrives tomorrow.');
  const b = Engine.daily(d.date);
  begin({ mode: 'daily', title: 'Daily board', b, par: b.par, left: b.par + 2 });
}
function startRush() {
  const N = 42, zero = () => Array(N).fill(0);
  begin({ mode: 'rush', title: 'Rush', b: { w: 6, h: 7, kind: zero(), val: zero(), dir: zero() }, score: 0, t: 0, nextSpawn: 1.5, freeze: 0, pending: new Set(), second: false });
  for (let i = 0; i < 14; i++) spawn(G);
  G.last = performance.now(); requestAnimationFrame(rushTick);
}
function begin(g) {
  G = Object.assign(g, { used: 0, hist: [], over: false, busy: false, arm: false, looking: false, seen: -1 });
  g.start = { kind: g.b.kind.slice(), val: g.b.val.slice() };
  g.lines = Engine.linesOf(g.b);
  g.b.kind.forEach((k, i) => { if (k === 2) g.hasClam = true; if (k === 3) g.hasUrchin = true; });
  $('board').innerHTML = g.b.val.map((_, i) => `<button class="cell" data-c="${i}"></button>`).join('');
  FX.clear(); show('game'); $('tip').textContent = tipFor(g);
}
function tipFor(g) {
  if (g.mode === 'rush') return 'Fish keep arriving, and every tap brings them faster. Long chains push them back.';
  if (g.mode === 'daily') return 'The same board for everyone today. No boosters here.';
  const first = k => LEVELS.findIndex(l => l.k.includes(k));
  if (g.idx === 0) return 'Tap a puffer until it bursts. Its spines fly out and hit the first thing in their way.';
  if (g.idx === 1) return 'Each hit takes 1 off. Start with the puffer whose spines will do the most work.';
  if (g.idx === 2) return 'You have a limited number of taps, so the order matters.';
  if (g.idx === first('2')) return 'Clams can’t be tapped. Aim spines at them before you run out of puffers.';
  if (g.idx === first('3')) return 'An urchin’s spines go through everything in its row and column.';
  return 'Clear the board before your taps run out.';
}
function layout() {
  if (!G || $('game').hidden) return;
  const p = $('pool').getBoundingClientRect(), { w, h } = G.b, c = Math.floor(Math.min((p.width - 20) / w, (p.height - 20) / h, 104));
  $('board').style.gridTemplate = `repeat(${h},${c}px)/repeat(${w},${c}px)`;
  FX.size(); G.b.val.forEach((_, i) => paint(i)); drawStats();
}
const NAMES = ['', 'Puffer', 'Clam', 'Urchin'];
function paint(i, bump) {
  const e = $('board').children[i], { kind, val, dir } = G.b, k = val[i] > 0 ? kind[i] : 0;
  e.className = 'cell' + (k ? ' has' : ''); e.tabIndex = k ? 0 : -1;
  e.innerHTML = k ? `<svg viewBox="-4 -4 108 108">${art(k, val[i], dir[i])}</svg>` : '';
  if (k) e.setAttribute('aria-label', `${NAMES[k]} ${val[i]}${k === 1 ? ', spines ' + ['up', 'right', 'down', 'left'].filter((_, q) => dir[i] & (1 << q)).join(' ') : ''}`); else e.setAttribute('aria-label', 'Empty');
  if (bump && k && !calm) e.firstChild.animate([{ transform: 'scale(.78)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 170, easing: 'ease-out' });
}
function drawStats() {
  if (G.mode === 'rush') {
    const free = G.b.val.filter(v => v <= 0).length;
    $('stats').innerHTML = `<div><b>${G.score}</b>points</div><div class="air ${free < 9 ? 'low' : ''}">${G.freeze > 0 ? 'Tide frozen' : `${free} free spaces`}<div><i style="width:${free / 42 * 100}%"></i></div></div>`;
  } else $('stats').innerHTML = `<div><b>${G.left}</b>${G.left === 1 ? 'tap' : 'taps'} left</div><div>3 stars: use ${G.par} or fewer</div>`;
}
function drawTools() {
  if (!G) return;
  const t = (id, name, sub, on) => `<button data-tool="${id}" class="${on ? 'on' : ''}" aria-pressed="${!!on}">${name}<small>${sub}</small></button>`;
  $('tools').innerHTML = G.mode === 'daily' ? '' : G.mode === 'rush' ? t('freeze', 'Freeze tide', COST.freeze + ' credits') + t('bomb', 'Bomb', COST.bomb + ' credits', G.arm)
    : t('undo', 'Undo', COST.undo + ' credits') + t('hint', 'Hint', S.freeHints ? S.freeHints + ' free' : COST.hint + ' credits') + t('bomb', 'Bomb', COST.bomb + ' credits', G.arm) + t('look', 'Sight', S.look ? (G.looking ? 'On' : 'Off') : 'Locked', G.looking);
  $('pool').classList.toggle('arming', G.arm);
}

// ---------- playing ----------
const ORDER = ['', '--v1', '--v2', '--v3', '--v4', '--v5'];
const clearMarks = () => document.querySelectorAll('.mark,.aim').forEach(e => e.classList.remove('mark', 'aim'));
function snapshot(g) { g.hist.push({ kind: g.b.kind.slice(), val: g.b.val.slice(), left: g.left, used: g.used }); }

async function tap(i) {
  const g = G; if (!g || g.over || g.busy) return;
  const { kind, val } = g.b;
  if (val[i] <= 0) return;
  if (g.mode !== 'rush') { judge(g); if (g.over) return; }
  if (g.arm) {
    if (!pay(COST.bomb)) return needCredits(COST.bomb);
    g.arm = false; drawTools(); if (g.mode !== 'rush') snapshot(g);
    val[i] = 0; return chain(g, i);
  }
  if (kind[i] === 2) { Sound.no(); $('board').children[i].firstChild.animate([{ transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], 140); $('tip').textContent = 'Clams can’t be tapped. Hit them with spines.'; return; }
  if (g.looking && g.seen !== i) {
    clearMarks(); g.seen = i;
    const all = Engine.burst(kind, val.slice(), g.lines, i);
    all.forEach(c => $('board').children[c].classList.add('mark'));
    $('tip').textContent = `Bursting this sets off ${all.length === 1 ? 'nothing else' : `a chain of ${all.length}`}. Tap it again to play.`; return;
  }
  clearMarks();
  if (g.mode === 'rush') g.nextSpawn -= .2; else { snapshot(g); g.left--; g.used++; }
  val[i]--; Sound.tap();
  if (val[i] > 0) { paint(i, true); drawStats(); if (g.mode !== 'rush') judge(g); return; }
  g.seen = -1; return chain(g, i);
}

async function chain(g, first) {
  const { kind, val } = g.b; let wave = [first], n = 0;
  const rush = g.mode === 'rush'; if (!rush) g.busy = true; else g.pending.add(first);
  drawStats();
  while (wave.length) {
    for (const p of wave) { FX.pop(p, kind[p] === 1 ? ORDER[1 + n % 5] : kind[p] === 2 ? '--shell' : '--urchin'); paint(p); }
    Sound.pop(n); n += wave.length;
    const r = Engine.wave(kind, val, g.lines, wave), ms = calm ? 60 : 130;
    r.shots.forEach(s => FX.shot(s[0], s[1], ms));
    const hit = r.shots.flatMap(([p, t]) => kind[p] === 3 ? g.lines[p].flat() : [t]);
    for (const p of wave) { kind[p] = 0; if (rush) g.pending.delete(p); }
    if (rush) r.next.forEach(p => g.pending.add(p));
    if (n >= 3) { const e = $('chain'); e.textContent = `Chain ${n}`; e.animate([{ opacity: 1, transform: 'scale(.7)' }, { opacity: 1, transform: 'scale(1)', offset: .25 }, { opacity: 0, transform: 'scale(1.05)' }], 700); }
    await wait(ms); if (G !== g) return;
    new Set(hit).forEach(t => { if (val[t] > 0) paint(t, true); });
    wave = r.next;
  }
  if (rush) { g.score += 5 * n * (n + 1); if (n >= 3) g.nextSpawn = Math.max(g.nextSpawn, 0) + .4 * (n - 2); drawStats(); }
  else { g.busy = false; judge(g); }
}

function judge(g) {
  if (g.over || g !== G) return; drawStats();
  if (g.b.val.every(v => v <= 0)) return win(g);
  const stuck = !g.b.val.some((v, i) => v > 0 && g.b.kind[i] !== 2);
  if (g.left > 0 && !stuck) return;
  g.over = true; Sound.lose();
  const again = ['Try again', () => startLevel(g.idx), 'big'], home = ['Home', () => show('home'), 'quiet'];
  if (g.mode === 'daily') {
    const d = dayState(); d.tries++; save();
    return sheet(`<h2>Not cleared</h2><p>${d.tries < 3 ? `You have ${3 - d.tries} ${d.tries === 2 ? 'try' : 'tries'} left today.` : 'A new board arrives tomorrow.'}</p>`, d.tries < 3 ? [['Try again', startDaily, 'big'], home] : [['Home', home[1], 'big']]);
  }
  const undo = [`Undo last tap, ${COST.undo} credits`, () => { g.over = false; useUndo(); }];
  const more = [`3 more taps, ${COST.moreTaps} credits`, () => { if (!pay(COST.moreTaps)) { g.over = false; return needCredits(COST.moreTaps); } g.over = false; g.left += 3; drawStats(); }];
  sheet(`<h2>${stuck ? 'Only clams left' : 'Out of taps'}</h2><p>${stuck ? 'No puffer is left to open them. Try a different order.' : 'A different order will save you taps.'}</p>`, [again, ...(stuck ? [undo] : [more, undo]), home]);
}

function win(g) {
  g.over = true; Sound.win(); S.rounds++;
  if (g.mode === 'daily') { const d = dayState(); d.best = g.used; d.par = g.par; earn(EARN.daily); return setTimeout(() => dailyDone(EARN.daily), 450); }
  const stars = g.used <= g.par ? 3 : g.used === g.par + 1 ? 2 : 1, had = S.stars[g.idx] || 0;
  const got = (had ? 0 : EARN.firstClear) + (stars === 3 && had < 3 ? EARN.threeStars : 0);
  S.stars[g.idx] = Math.max(had, stars); earn(got);
  const next = g.idx + 1 < total() ? ['Next level', () => between(() => startLevel(g.idx + 1)), 'big'] : ['All levels', () => between(() => show('levels')), 'big'];
  setTimeout(() => { if (G === g) sheet(`<h2>Level ${g.idx + 1} cleared</h2>${starRow(stars)}<p>${g.used} ${g.used === 1 ? 'tap' : 'taps'} used. ${stars === 3 ? 'Nothing wasted.' : `It can be done in ${g.par}.`}${got ? ` You earned ${got} credits.` : ''}</p>`,
    [next, ...(stars < 3 ? [['Play again', () => startLevel(g.idx)]] : []), ['Home', () => between(() => show('home')), 'quiet']]); }, 450);
}
function dailyDone(got) {
  const d = dayState(), text = `Pulse Chain ${d.date}: cleared in ${d.best} taps on try ${d.tries + 1}.`;
  sheet(`<h2>Daily board cleared</h2><p>${d.best} taps on try ${d.tries + 1}. ${d.best <= d.par ? 'Nothing wasted.' : `It can be done in ${d.par}.`}${got ? ` You earned ${got} credits.` : ' A new board arrives tomorrow.'}</p>`,
    [['Copy result to share', async () => { try { await navigator.clipboard.writeText(text); toast('Result copied'); } catch { toast(text); } show('home'); }], ['Home', () => got ? between(() => show('home')) : show('home'), 'big']]);
}

// ---------- boosters ----------
function useUndo() {
  const g = G; if (g.busy || g.over) return;
  if (!g.hist.length) return toast('Nothing to undo yet.');
  if (!pay(COST.undo)) return needCredits(COST.undo);
  const h = g.hist.pop(); g.b.kind = h.kind; g.b.val = h.val; g.left = h.left; g.used = h.used; g.seen = -1; g.lines = Engine.linesOf(g.b);
  clearMarks(); layout();
}
function useHint() {
  const g = G; if (g.busy || g.over) return;
  const key = g.b.val.join();
  if (g.hintKey !== key) {
    const s = Engine.solve(g.b, 150);
    if (!s || s.taps > g.left) return toast('This board can’t be cleared from here. Undo a tap or start again.');
    if (S.freeHints) { S.freeHints--; save(); } else if (!pay(COST.hint)) return needCredits(COST.hint, 'hint');
    g.hintKey = key; g.hintCell = s.path[0]; drawTools();
  }
  clearMarks(); $('board').children[g.hintCell].classList.add('mark');
  $('tip').textContent = 'Burst the marked piece next.';
}
const TOOLS = {
  undo: useUndo, hint: useHint,
  bomb() { if (G.over || G.busy) return; if (!G.arm && S.credits < COST.bomb) return needCredits(COST.bomb); G.arm = !G.arm; drawTools(); $('tip').textContent = G.arm ? 'Pick any piece to burst, clams included.' : tipFor(G); },
  look() { if (!S.look) return sheet('<h2>Chain sight</h2><p>Before you tap, see every piece a burst would set off. Yours to keep.</p>', [[`Unlock for ${COST.look} credits`, () => { buy('look'); if (S.look) TOOLS.look(); }, 'big'], ['Not now', () => {}, 'quiet']]); G.looking = !G.looking; G.seen = -1; clearMarks(); drawTools(); $('tip').textContent = G.looking ? 'Tap a piece to see its chain, then tap it again to play.' : tipFor(G); },
  freeze() { if (G.over || G.freeze > 0) return; if (!pay(COST.freeze)) return needCredits(COST.freeze); G.freeze = 8; drawStats(); }
};

// ---------- rush ----------
function spawn(g) {
  const { kind, val, dir } = g.b, e = []; for (let i = 0; i < 42; i++) if (val[i] <= 0 && !g.pending.has(i)) e.push(i);
  if (!e.length) return false;
  const i = e[(Math.random() * e.length) | 0];
  kind[i] = 1; val[i] = 1 + ((Math.random() * (g.t < 15 ? 3 : g.t < 40 ? 4 : 5)) | 0); dir[i] = Engine.randomDir(Math.random);
  g.lines = Engine.linesOf(g.b); if (G === g && !$('game').hidden) { paint(i, true); drawStats(); }
  return val.some((v, q) => v <= 0) || g.pending.size > 0;
}
function rushTick(now) {
  const g = G; if (!g || g.mode !== 'rush' || g.over) return;
  const dt = Math.min(.1, (now - g.last) / 1000); g.last = now;
  if (screen === 'game' && !document.hidden && !document.querySelector('dialog[open]')) {
    if (g.freeze > 0) { g.freeze -= dt; if (g.freeze <= 0) drawStats(); }
    else {
      g.t += dt; g.nextSpawn -= dt;
      if (g.nextSpawn <= 0) { g.nextSpawn += Math.max(.12, 1.1 * .985 ** g.t); if (!spawn(g)) return rushOver(g); }
    }
  }
  requestAnimationFrame(rushTick);
}
function rushOver(g) {
  g.over = true; Sound.lose();
  const finish = () => {
    const got = Math.min(EARN.rushMax, (g.score / 100) | 0), best = g.score > S.rushBest; if (best) S.rushBest = g.score;
    S.rounds++; earn(got);
    sheet(`<h2>${g.score} points</h2><p>${best ? 'Your best round yet.' : `Your best is ${S.rushBest}.`}${got ? ` You earned ${got} credits.` : ''}</p>`, [['Play again', () => between(startRush), 'big'], ['Home', () => between(() => show('home')), 'quiet']]);
  };
  if (g.second) return finish();
  const revive = () => {
    g.second = true; g.over = false; g.nextSpawn = 2; g.t *= .7;
    const live = g.b.val.map((v, i) => i).filter(i => g.b.val[i] > 0).sort(() => Math.random() - .5).slice(0, 21);
    live.forEach(i => { g.b.val[i] = 0; g.b.kind[i] = 0; FX.pop(i, '--foam'); }); layout(); g.last = performance.now(); requestAnimationFrame(rushTick);
  };
  sheet(`<h2>The pool is full</h2><p>${g.score} points so far. Clear half the pool and keep going?</p>`, [
    ...CONFIG.ads.provider === 'none' ? [] : [['Watch an ad to continue', async () => { if (await Ads.rewarded('second_chance')) revive(); else { toast('No ad is ready right now.'); finish(); } }]],
    [`Continue for ${COST.secondChance} credits`, () => { if (pay(COST.secondChance)) revive(); else { toast(`You need ${COST.secondChance} credits.`); rushOver(g); } }],
    ['End round', finish, 'quiet']]);
}

// ---------- input ----------
function boot() {
  WebShop.start(); applySkin(); hero(); Ads.banner();
  $('bar').classList.toggle('muted', !S.sound);
  $('sound').onclick = () => { S.sound = !S.sound; save(); $('bar').classList.toggle('muted', !S.sound); Sound.tap(); };
  $('back').onclick = () => {
    if (screen === 'shop' && cameFrom !== 'shop') return show(cameFrom === 'game' && (!G || G.over) ? 'home' : cameFrom);
    if (screen === 'game' && G.mode === 'daily' && G.used && !G.over) { dayState().tries++; }
    if (screen === 'game') G = null;
    show('home');
  };
  $('wallet').onclick = () => { if (!(G && G.busy)) show('shop'); };
  $('goPlay').onclick = () => startLevel(nextLevel()); $('goDaily').onclick = startDaily; $('goRush').onclick = startRush;
  $('goLevels').onclick = () => show('levels'); $('goShop').onclick = () => show('shop');
  $('levelList').onclick = $('shopList').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const { level, buy: id, pack, skin, link } = b.dataset;
    if (link) App.links[link][1](); if ('playerid' in b.dataset) WebShop.showId();
    if (level) startLevel(+level); if (id) buy(id); if (pack) buyCredits(pack);
    if (skin) { if (!S.skins.includes(skin)) { if (!pay(COST.theme)) return needCredits(COST.theme); S.skins.push(skin); } S.skin = skin; save(); applySkin(); drawShop(); }
  };
  $('tools').onclick = e => { const b = e.target.closest('[data-tool]'); if (b) TOOLS[b.dataset.tool](); };
  const cell = e => e.target.closest('.cell');
  $('board').onpointerdown = e => { const c = cell(e); if (c) { c.dataset.down = 1; tap(+c.dataset.c); } };   // on touch, not release, so fast tapping feels instant
  $('board').onclick = e => { const c = cell(e); if (c && e.detail === 0) tap(+c.dataset.c); };                   // keyboard
  new ResizeObserver(layout).observe($('pool'));
  const hot = window.claude?.hot;                                                                                  // keep a puzzle in progress when a new version loads
  hot?.snapshot(() => G && G.mode === 'level' && !G.over ? { idx: G.idx, kind: G.b.kind, val: G.b.val, left: G.left, used: G.used } : {});
  const start = d => { show('home'); if (d && d.idx >= 0) { startLevel(d.idx); Object.assign(G.b, { kind: d.kind, val: d.val }); G.left = d.left; G.used = d.used; G.lines = Engine.linesOf(G.b); layout(); } };
  show('home');
  hot?.ready ? hot.ready(start) : start(hot?.data);
}
