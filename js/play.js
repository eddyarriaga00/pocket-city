/* Things to poke: balloons that drift over town and pop for a prize, hammering a building site to finish it sooner,
   shaking trees, waving at the banner plane, a free-throw game at the court, and citizens who come with requests
   that trade coins for a timed boost. */
import { BUILD, MAP } from './data.js';
import { W, save, addXP, now, refresh, idx, inMap, grid, unlockedAt } from './world.js';
import { R, toScreen, tx, ty, floatText, animate } from './render.js';
import { Agents } from './agents.js';
import { portrait } from './assets.js';
import { sfx } from './audio.js';
import { fly, haptic, confetti } from './fx.js';
import * as UI from './ui.js';
import * as Sky from './sky.js';
import { news } from './goals.js';
import { tutDone } from './tutor.js';

const $ = s => document.querySelector(s);
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0];
let H = null;
const flyFrom = (wx, wy, emoji, kind, n) => { const [x, y] = toScreen(wx, wy); fly(emoji, x / R.dpr, y / R.dpr, kind, n); };
const prize = k => Math.round((30 + W.s.level * 20) * k / 10) * 10;

/* ---------- timed boosts ---------- */
export function addBuff(k, v, mins, icon, name) {
  const s = W.s; s.buffs = (s.buffs || []).filter(b => !(b.k === k && b.name === name));
  s.buffs.push({ k, v, until: now() + mins * 60000, icon, name }); refresh(); save(); drawBuffs();
}
function drawBuffs() {
  const s = W.s, el = $('#buffs'); if (!el || !s) return;
  const before = (s.buffs || []).length;
  s.buffs = (s.buffs || []).filter(b => b.until > now());
  if (s.buffs.length !== before) refresh();
  const html = s.buffs.map(b => { const left = Math.ceil((b.until - now()) / 1000); return `<span class="${b.v < 0 || (b.k === 'tax' && b.v < 1) ? 'bad' : ''}">${UI.ic(b.icon, 14)}${b.k === 'tax' ? '×' + b.v : (b.v > 0 ? '+' : '') + b.v} <small>${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}</small></span>`; }).join('');
  if (el.dataset.h !== html) { el.innerHTML = html; el.dataset.h = html; }
  el.hidden = !s.buffs.length || !tutDone();
}

/* ---------- balloons ---------- */
const balloons = [];
let balT = performance.now() + 25000;
const BCOL = [['#ff5a5a', '#c0303a'], ['#ffd23f', '#c89a10'], ['#5aa9ff', '#2a6ac0'], ['#c77dff', '#8a40c8'], ['#4dd4ac', '#1f9a78']];
function drawBalloons(c, dt) {
  const t = performance.now();
  if (t > balT && balloons.length < 2 && W.s.b.length > 2) {
    balT = t + rnd(35, 60) * 1000;
    const b = pick(W.s.b), B = BUILD[b.t];
    balloons.push({ x: tx(b.i + B.w / 2, b.j + B.d / 2) + rnd(-40, 40), y: ty(b.i + B.w / 2, b.j + B.d / 2) - 20, col: pick(BCOL), gem: Math.random() < 0.1, ph: rnd(0, 6), life: 0 });
  }
  for (let k = balloons.length - 1; k >= 0; k--) {
    const b = balloons[k]; b.life += dt; b.y -= 9 * dt; b.x += (5 + Math.sin(t / 900 + b.ph) * 6) * dt;
    if (b.life > 26) { balloons.splice(k, 1); continue; }
    const x = Math.round(b.x), y = Math.round(b.y), a = Math.min(1, b.life * 2, (26 - b.life) / 2);
    c.globalAlpha = a;
    c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x + 0.5, y + 8); c.quadraticCurveTo(x + 3, y + 13, x + 0.5, y + 18); c.stroke();
    c.fillStyle = b.gem ? '#7ae0ff' : '#f2c84a'; c.fillRect(x - 2, y + 18, 5, 4); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x - 2, y + 21, 5, 1);
    c.fillStyle = b.col[1]; c.beginPath(); c.ellipse(x, y, 7, 8.5, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = b.col[0]; c.beginPath(); c.ellipse(x - 1, y - 1, 6, 7.5, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.75)'; c.fillRect(x - 4, y - 5, 2, 3);
    c.fillStyle = b.col[1]; c.fillRect(x - 1, y + 8, 3, 2);
    c.globalAlpha = 1;
  }
}
function popBalloon(b) {
  balloons.splice(balloons.indexOf(b), 1);
  for (let k = 0; k < 10; k++) R.particles.push({ x: b.x, y: b.y, vx: rnd(-40, 40), vy: rnd(-40, 20), life: 0, max: 0.4, s: 0.5, spark: true });
  sfx('pop'); haptic(15);
  const s = W.s; s.stats.balloons = (s.stats.balloons || 0) + 1;
  if (b.gem) { s.gems += 1; floatText(b.x, b.y, '+1', '#7ae0ff'); flyFrom(b.x, b.y, '💎', 'gems', 1); }
  else { const c = prize(1 + Math.random()); s.coins += c; s.stats.earned += c; floatText(b.x, b.y, '+' + c); flyFrom(b.x, b.y, '🪙', 'coins', 4); }
  addXP(2); save();
}

/* ---------- taps on the world: returns true when something here used the tap ---------- */
export function tapWorld(wx, wy, i, j) {
  for (const b of balloons) if (Math.abs(wx - b.x) < 13 && wy > b.y - 13 && wy < b.y + 24) { popBalloon(b); return true; }
  const p = Sky.planeAt && Sky.planeAt();
  if (p && !p.waved && Math.abs(wx - p.x) < 40 && Math.abs(wy - p.y) < 28) {
    p.waved = true; W.s.gems += 1; sfx('bell'); haptic(); floatText(p.x, p.y, '+1', '#7ae0ff'); flyFrom(p.x, p.y, '💎', 'gems', 1);
    UI.toast(`${UI.ic('✈️', 16)} The pilot waves back and drops you a gem!`); save(); return true;
  }
  if (!inMap(i, j)) return false;
  const k = idx(i, j), uid = grid[k];
  if (uid) {
    const b = W.s.b.find(x => x.uid === uid);
    /* a building site: every tap is a swing of the hammer */
    if (b && b.done > now() + 400) {
      b.done -= 1500; sfx('road'); haptic(8); animate(b, 'pop');
      const B = BUILD[b.t], x = tx(b.i + B.w / 2, b.j + B.d / 2), y = ty(b.i + B.w / 2, b.j + B.d / 2) - 12;
      for (let q = 0; q < 6; q++) R.particles.push({ x: x + rnd(-10, 10), y, vx: rnd(-30, 30), vy: rnd(-50, -10), life: 0, max: 0.35, s: 0.5, spark: true });
      floatText(x, y - 10, '🔨', '#ffd24a');
      if (b.done <= now()) refresh();
      return true;
    }
    return false;
  }
  /* a tree: leaves fly, and now and then something falls out */
  if (W.s.deco[k] && unlockedAt(i, j) && !W.s.road[k]) {
    const x = tx(i, j), y = ty(i, j) + 6;
    for (let q = 0; q < 7; q++) R.particles.push({ x: x + rnd(-8, 8), y: y - rnd(8, 22), vx: rnd(-14, 14), vy: rnd(4, 18), life: 0, max: 0.8, s: 0.35, dust: true });
    sfx('whoosh'); haptic(6);
    if (Math.random() < 0.18) { const c = prize(0.4); W.s.coins += c; W.s.stats.earned += c; sfx('coin'); floatText(x, y - 14, '+' + c); flyFrom(x, y - 14, '🪙', 'coins', 2); save(); }
    return true;
  }
  return false;
}

/* ---------- hoops: five free throws at the court ---------- */
export const hoopsReady = b => !b.playT || now() - b.playT > 180000;
function hoops(b) {
  if (!hoopsReady(b)) { UI.toast('The players are catching their breath. Try again in a bit.'); return; }
  UI.closeSheet();
  UI.modalHTML(`<h2>${UI.ic('🏀', 22)} Free throws</h2><p>Stop the marker in the green to score. Five shots!</p>
    <canvas id="hoopc" width="300" height="170"></canvas><div class="meter"><u></u><i></i></div>
    <div class="row center"><b id="hoops-score">0 / 5</b></div><button class="btn green big wide" data-a="shoot">Shoot!</button>`, 'stay hoops');
  const cv = $('#hoopc'), c = cv.getContext('2d'), mk = $('.meter i'), zone = $('.meter u');
  let shots = 0, made = 0, ph = Math.random(), ball = null, last = performance.now(), done = false, width = 0.3, raf = 0;
  const zoneAt = () => 0.5 - width / 2;
  const frame = t => {
    if (!cv.isConnected) return;
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    if (!ball) ph += dt * (0.9 + shots * 0.22);
    const m = 0.5 + 0.5 * Math.sin(ph * Math.PI * 2);
    mk.style.left = (m * 100) + '%'; zone.style.left = (zoneAt() * 100) + '%'; zone.style.width = (width * 100) + '%';
    c.fillStyle = '#2a3560'; c.fillRect(0, 0, 300, 170); c.fillStyle = '#c8763a'; c.fillRect(0, 140, 300, 30); c.fillStyle = '#e8a060'; c.fillRect(0, 140, 300, 3);
    /* the hoop */
    c.fillStyle = '#d8d8e0'; c.fillRect(262, 30, 6, 110); c.fillStyle = '#f4f4f0'; c.fillRect(246, 28, 6, 46); c.fillStyle = '#e0403a'; c.fillRect(248, 52, 2, 14);
    c.fillStyle = '#ff7a2a'; c.fillRect(214, 70, 34, 3);
    c.strokeStyle = 'rgba(255,255,255,0.8)'; c.beginPath(); for (let x = 216; x <= 246; x += 6) { c.moveTo(x, 73); c.lineTo(222 + (x - 216) * 0.6, 94); } c.stroke();
    /* the shooter */
    c.fillStyle = '#ffd24a'; c.fillRect(34, 104, 12, 22); c.fillStyle = '#b07a4f'; c.fillRect(36, 92, 8, 10); c.fillStyle = '#3b4250'; c.fillRect(34, 126, 5, 14); c.fillRect(41, 126, 5, 14);
    let bx = 52, by = 96;
    if (ball) {
      ball.k += dt * 1.25; const k = Math.min(1, ball.k), ex = ball.hit ? 231 : 231 + ball.err * 90, ey = ball.hit ? 70 : 62;
      bx = 52 + (ex - 52) * k; by = 96 + (ey - 96) * k - Math.sin(k * Math.PI) * 78;
      if (k >= 1) { if (ball.hit) { by = 70 + (ball.k - 1) * 120; } else { bx += (ball.k - 1) * ball.err * 260; by = 62 + Math.pow(ball.k - 1, 2) * 500 - (ball.k - 1) * 60; } }
      if (ball.k > 1.6) { ball = null; if (shots >= 5) finish(); }
    }
    c.fillStyle = '#e8702a'; c.beginPath(); c.arc(Math.round(bx), Math.round(by), 7, 0, Math.PI * 2); c.fill(); c.fillStyle = '#7a3a14'; c.fillRect(Math.round(bx) - 7, Math.round(by), 14, 1); c.fillRect(Math.round(bx), Math.round(by) - 7, 1, 14);
    raf = requestAnimationFrame(frame);
  };
  const finish = () => {
    if (done) return; done = true; b.playT = now();
    const s = W.s, coins = made * prize(1); s.coins += coins; s.stats.earned += coins; s.stats.hoops = (s.stats.hoops || 0) + made; addXP(made * 3);
    if (made >= 3) addBuff('happy', made === 5 ? 10 : 6, 4, '🏀', 'Game day');
    if (made === 5) { confetti(80); sfx('fanfare'); news('Mayor goes 5 for 5 at the court. Crowd goes wild!', '🏀'); } else sfx(made ? 'upgrade' : 'close');
    save();
    UI.modalHTML(`<div class="wb">${UI.ic('🏀', 48)}<h2>${made === 5 ? 'Perfect!' : made >= 3 ? 'Nice shooting!' : made ? 'Not bad!' : 'Tough rim…'}</h2><p>You made ${made} of 5.</p>
      <div class="list">${coins ? `<div class="li">${UI.ic('🪙', 16)}<span>Prize money</span><b>${UI.fmt(coins)}</b></div>` : ''}${made >= 3 ? `<div class="li">${UI.ic('😊', 16)}<span>The town is buzzing for 4 minutes</span><b>+${made === 5 ? 10 : 6}</b></div>` : ''}</div>
      <button class="btn green big" data-a="mclose">Done</button></div>`);
  };
  UI.ACT.shoot = () => {
    if (ball || shots >= 5) return;
    const m = 0.5 + 0.5 * Math.sin(ph * Math.PI * 2), err = m - 0.5, hit = Math.abs(err) <= width / 2;
    shots++; if (hit) made++;
    ball = { k: 0, hit, err }; sfx(hit ? 'collect' : 'tap'); haptic(hit ? 15 : 5);
    $('#hoops-score').textContent = `${made} / 5` + '  ' + '●'.repeat(shots) + '○'.repeat(5 - shots);
    width = Math.max(0.14, width - 0.035);
  };
  raf = requestAnimationFrame(frame);
}

/* ---------- citizens with requests ---------- */
const fee = k => Math.round((150 + W.s.level * 60) * k / 10) * 10;
const PETITIONS = [
  { say: 'We’d love a street festival this weekend! Could the city chip in?', a: ['Fund it', () => fee(1)], yes: () => { addBuff('happy', 10, 5, '🎉', 'Street festival'); Sky.fireworks(8); return 'Street festival fills Main Street. “Best day ever,” says everyone.'; }, b: 'Not this time' },
  { say: 'Times are tight. How about a little tax holiday?', a: ['Declare it', () => 0], yes: () => { addBuff('happy', 12, 5, '🎈', 'Tax holiday'); addBuff('tax', 0.5, 5, '🏛️', 'Tax holiday'); return 'Tax holiday! Residents celebrate, City Hall sighs.'; }, b: 'Sorry, no' },
  { say: 'City Hall could stay open late and catch up on the paperwork. People might grumble, though.', a: ['Do it', () => 0], yes: () => { addBuff('tax', 1.5, 5, '🏛️', 'Overtime'); addBuff('happy', -6, 5, '😮‍💨', 'Overtime'); return 'City Hall burns the midnight oil. Clerks request more coffee.'; }, b: 'Let them rest' },
  { say: 'A film crew wants to shoot a movie downtown. They pay well, but it’ll be noisy.', a: ['Roll camera', () => 0], yes: () => { const c = fee(4); W.s.coins += c; W.s.stats.earned += c; addBuff('happy', -4, 3, '🎬', 'Film shoot'); UI.toast(`${UI.ic('🎬', 16)} The studio paid ${UI.ic('🪙', 14)}${UI.fmt(c)}`); return 'Hollywood comes to town! Traffic “a bit dramatic”.'; }, b: 'No thanks' },
  { say: 'Let’s have a tree planting day! We just need saplings.', a: ['Buy saplings', () => fee(0.6)], yes: () => { let n = 0; for (let q = 0; q < 400 && n < 5; q++) { const i = rnd(0, MAP) | 0, j = rnd(0, MAP) | 0, k = idx(i, j); if (unlockedAt(i, j) && !grid[k] && !W.s.road[k] && !W.s.deco[k] && W.s.terrain[k] === 1) { W.s.deco[k] = 1 + (Math.random() * 4 | 0); n++; } } addBuff('happy', 6, 5, '🌳', 'Tree day'); return `Volunteers plant ${n} new trees. Birds reportedly thrilled.`; }, b: 'Maybe later' },
  { say: 'My kid set up a lemonade stand. Would the Mayor like the very first cup?', a: ['One cup, please', () => 50], yes: () => { addXP(15); addBuff('happy', 3, 4, '🍋', 'Lemonade'); return 'Mayor declares local lemonade “refreshingly sour”.'; }, b: 'I’m not thirsty' },
  { say: 'I found this in the park and I think it belongs to the city. Finders keepers?', a: ['Thank you!', () => 0], yes: () => { const c = fee(2); W.s.coins += c; W.s.stats.earned += c; UI.toast(`${UI.ic('🎁', 16)} ${UI.ic('🪙', 14)}${UI.fmt(c)} returned to the city`); return 'Honest citizen returns lost city funds. Statue under consideration.'; }, b: 'You keep it', no: () => { addBuff('happy', 5, 4, '💛', 'Kind mayor'); return 'Generous mayor lets finder keep the cash.'; } },
  { say: 'The marathon runs through town this month. Can we close a few streets?', a: ['Close them', () => 0], yes: () => { addBuff('happy', 8, 5, '🏃', 'Marathon'); addBuff('tax', 0.8, 5, '🚧', 'Marathon'); return 'Marathon day: thousands run, dozens regret it by mile 20.'; }, b: 'Keep traffic moving' },
];
let pet = null, petT = performance.now() + 100000;
function petitionTick() {
  const el = $('#petition'), t = performance.now(); if (!el) return;
  if (pet && t > pet.until) pet = null;
  if (!pet && t > petT && tutDone() && W.derived && W.derived.pop >= 20) {
    const who = pick(Agents.peds.map(a => a.p || a).filter(a => a.look)); petT = t + rnd(170, 290) * 1000;
    if (who) { pet = { p: pick(PETITIONS), who, until: t + 75000 }; sfx('bell'); }
  }
  const show = !!pet && R.mode === 'view';
  if (el.hidden === show) { el.hidden = !show; if (show) { el.innerHTML = `<canvas width="56" height="56"></canvas><span>${UI.ic('📣', 14)}</span>`; el.querySelector('canvas').getContext('2d').drawImage(portrait(pet.who.look), 0, 0); } }
}
function openPetition() {
  if (!pet) return; const { p, who } = pet, cost = p.a[1]();
  UI.modalHTML(`<div class="wb"><canvas id="petp" width="56" height="56" class="bt"></canvas><h2>${who.name || 'A citizen'} asks…</h2><p class="q">“${p.say}”</p>
    <div class="pick"><button class="btn green big" data-a="petyes">${p.a[0]}${cost ? ` ${UI.ic('🪙', 14)}${UI.fmt(cost)}` : ''}</button><button class="btn big" data-a="petno">${p.b}</button></div></div>`, 'stay');
  $('#petp').getContext('2d').drawImage(portrait(who.look), 0, 0);
  const end = head => { UI.closeModal(); pet = null; petitionTick(); W.s.stats.petitions = (W.s.stats.petitions || 0) + 1; if (head) news(head, '📣'); save(); };
  UI.ACT.petyes = () => { if (W.s.coins < cost) { UI.toast('Not enough coins', 'bad'); sfx('error'); return; } W.s.coins -= cost; sfx('upgrade'); haptic(12); end(p.yes()); };
  UI.ACT.petno = () => { sfx('close'); end(p.no ? p.no() : null); };
}

export function initPlay(handlers) {
  H = handlers;
  R.extra = R.extra || []; R.extra.push(drawBalloons);
  UI.ACT.hoops = () => { if (R.sel) hoops(R.sel); };
  $('#petition').addEventListener('click', () => { sfx('tap'); openPetition(); });
  setInterval(() => { drawBuffs(); petitionTick(); }, 1000);
  drawBuffs();
}
export const debug = { balloons, forcePetition: k => { pet = { p: PETITIONS[k || 0], who: Agents.peds.map(a => a.p || a).find(a => a.look), until: performance.now() + 60000 }; petitionTick(); }, hoops };
