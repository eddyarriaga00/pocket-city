/* Ava, the city planner. She walks a new mayor through the first ten minutes one small step at a time: each step says
   what to do, a pointing hand shows exactly where to tap (the dock, a tab, a card, a building on the map), and finishing
   it pays a little. Afterwards she pipes up once, the first time something new happens (storage full, a fire, ...). */
import { BUILD } from './data.js';
import { W, save, addXP, canRoad, canUpgradeHome, readyOf, stored } from './world.js';
import { R, toScreen, tx, ty } from './render.js';
import { portrait, iconURL } from './assets.js';
import { sfx } from './audio.js';
import { fly, haptic } from './fx.js';
import * as UI from './ui.js';

const $ = s => document.querySelector(s);
const AVA = { style: 7, skin: '#b07a4f', hair: '#3a2618', shirt: '#2f9e7a', pants: '#3b4250', shoe: '#1f2228', sock: '#f2f2ee', sleeves: 2, legs: 1, beard: false };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let H = null;
const S = () => W.s;
const st = k => (W.s.stats[k] || 0);
const hasB = t => W.s.b.some(b => b.t === t);
const first = t => W.s.b.find(b => b.t === t);
const modalOpen = () => !$('#modal').hidden;
const sheet = () => $('#sheet');
const sheetIs = cls => !sheet().hidden && sheet().classList.contains(cls);

/* where to point so the player ends up placing building `id` */
function toBuild(id) {
  if (R.mode !== 'view') return null;
  if (sheet().hidden) return { sel: '[data-dk="build"]' };
  if (!sheetIs('build')) return null;
  const cat = BUILD[id].cat, tab = $(`#sheet [data-a="cat"][data-v="${cat}"]`);
  if (tab && !tab.classList.contains('on')) return { sel: `#sheet [data-a="cat"][data-v="${cat}"]` };
  return { sel: `#sheet [data-a="pick"][data-v="${id}"]`, scroll: true };
}
/* point at a building on the map; once its panel is open, at a button inside */
function toPanel(b, inner) {
  if (!b || R.mode !== 'view') return null;
  if (sheet().hidden) return { b };
  if (R.sel === b && inner) return { sel: inner };
  return null;
}
const chk = (ok, txt) => `<span class="ck ${ok ? 'ok' : ''}">${ok ? '✓' : '○'} ${txt}</span>`;

export const STEPS = [
  { say: () => `Welcome to <b>${esc(S().name)}</b>, Mayor! I’m Ava, your city planner. I’ll point the way, just follow the hand.`, next: 'Let’s build!' },
  { say: () => 'First, a <b>road</b>. Everything in town must connect to the highway. Tap <b>Build</b>, then <b>Roads</b>.',
    tip: { road: 'Drag from the highway to draw a road, then tap ✓' },
    done: () => S().road.filter(r => r === 1).length >= 3,
    target: () => R.mode === 'road' ? (canRoad(23, 23) ? { drag: [[23, 23], [23, 19]] } : null) : toBuild('road') },
  { say: () => 'Now somewhere to live. Build a <b>Residential Zone</b> right beside your road.',
    tip: { place: 'Drag it next to the road, then tap ✓' },
    done: () => hasB('home'), target: () => toBuild('home') },
  { say: () => `Homes need three things. Build one of each, touching a road:<br>${chk(hasB('wind'), '⚡ Wind Turbine')} ${chk(hasB('watertower'), '💧 Water Tower')} ${chk(hasB('sewpipe'), '🚽 Sewage Outflow')}`,
    tip: { place: 'Put it beside a road, then tap ✓' },
    done: () => ['wind', 'watertower', 'sewpipe'].every(hasB), target: () => toBuild(['wind', 'watertower', 'sewpipe'].find(t => !hasB(t))) },
  { say: () => 'People are moving in! They’ll want goods. Build a <b>Factory</b>, a little away from homes: it smokes.',
    tip: { place: 'Keep it a few tiles from homes, then tap ✓' },
    done: () => hasB('factory'), target: () => toBuild('factory') },
  { say: () => 'Tap your <b>Factory</b> and start some <b>Metal</b>. Tap it a few times to fill every slot.',
    done: () => W.s.b.some(b => b.t === 'factory' && b.q.length >= 2) || st('made') > 0,
    target: () => { const f = first('factory'); return f && f.done ? null : toPanel(f, '#sheet [data-a="make"][data-v="metal"]'); } },
  { say: () => 'When a bubble pops up over the factory, the goods are ready. <b>Tap the bubble</b> to collect them.',
    done: () => st('made') > 0,
    target: () => { const f = W.s.b.find(b => b.t === 'factory' && readyOf(b).length); return f && sheet().hidden && R.mode === 'view' ? { b: f } : null; } },
  { say: () => { const h = W.s.b.find(b => canUpgradeHome(b)); return h ? 'You have what a home needs! Tap the home with the ⬆️, then <b>Upgrade</b>.' : 'Homes grow when you bring them goods. Tap a <b>home</b> to see what it needs, make it at the factory, then <b>Upgrade</b>.'; },
    done: () => st('upgrades') > 0,
    target: () => { const h = W.s.b.find(b => canUpgradeHome(b)); if (h) return toPanel(h, '#sheet [data-a="upgrade"]'); const f = W.s.b.find(b => b.t === 'factory' && readyOf(b).length); return f && sheet().hidden && R.mode === 'view' ? { b: f } : null; } },
  { say: () => 'Bigger homes, more people, more <b>taxes</b>. Tap the 🪙 over <b>City Hall</b> to collect them. Happy towns pay more!',
    done: () => st('taxN') > 0,
    target: () => S().tax >= 1 && sheet().hidden && R.mode === 'view' ? { b: first('cityhall') } : null },
  { say: () => 'Trucks bring <b>orders</b> that pay well for goods. Take a look at the <b>Orders</b> board.',
    done: () => !!S().tutOrders, target: () => sheet().hidden && R.mode === 'view' ? { sel: '[data-dk="orders"]' } : null },
  { say: () => 'You’re a natural! Your next <b>goal</b> is always up at the top left: tap it for rewards, daily gifts and the news. Here’s 500 coins to get going. Have fun, Mayor!', next: 'Thanks, Ava!', bonus: 500 },
];
export const tutDone = () => !W.s || W.s.tut >= STEPS.length;

/* ---------- tips for later: each shows once, the first time it matters ---------- */
const TIPS = [
  { id: 'storage', when: () => stored() >= S().cap, say: 'Storage is full! Open <b>Storage</b> to make it bigger, or sell what you don’t need.', target: () => ({ sel: '[data-dk="storage"]' }) },
  { id: 'inc', when: () => W.s.b.some(b => b.inc && !b.inc.sent), say: 'A home is in trouble! Tap the icon over it to send help. Build that service nearby and it won’t happen there again.', target: () => ({ b: W.s.b.find(b => b.inc && !b.inc.sent) }) },
  { id: 'util', when: () => { const i = W.derived.issues; return i.power || i.water || i.sewer; }, say: 'Some homes are missing power, water or sewage, so nobody lives there. The counters turn red when you’re short: build more in <b>Utilities</b>.', target: () => ({ sel: '#h-utils' }) },
  { id: 'smog', when: () => W.derived.issues.smog, say: '😷 A home is breathing factory smoke. Keep factories a few tiles from homes: tap one and <b>Move</b> it.' },
  { id: 'park', when: () => S().level >= 2 && !hasB('park'), say: 'You can build <b>parks</b> now. They make nearby homes happier <i>and</i> fit more residents. Watch the green chips while you place one.', target: () => toBuild('park') },
  { id: 'lens', when: () => W.derived.pop > 60 && W.derived.happy < 40, say: 'Folks are a bit glum. Tap the 🗺️ <b>map views</b> to see which homes are unhappy and what’s missing.', target: () => ({ sel: '[data-hud="lens"]' }) },
  { id: 'land', when: () => S().level >= 4 && !S().landBought && S().coins >= 3000, say: 'Need more room? Tap a 🏷️ tag at the edge of your land to buy the next block.' },
  { id: 'shop', when: () => S().level >= 3 && !hasB('supplies'), say: 'New: the <b>Building Supplies Store</b> turns metal and wood into nails and planks. Bigger homes will ask for them.', target: () => toBuild('supplies') },
];
let tip = null, tipT = performance.now();

/* ---------- drawing Ava's card ---------- */
let lastHTML = '', lastStep = -1, focused = -1;
function card(html, key) {
  const el = $('#advisor');
  if (lastHTML === key && !el.hidden) return;
  lastHTML = key; el.hidden = false; el.innerHTML = html;
  const c = el.querySelector('canvas'); if (c) c.getContext('2d').drawImage(portrait(AVA), 0, 0);
}
function hide() { $('#advisor').hidden = true; lastHTML = ''; target = null; }

function update() {
  const s = W.s; if (!s || !W.derived) return;
  if (s.settings.names === false || modalOpen()) { if (modalOpen()) target = null; else hide(); return; }
  if (!tutDone()) {
    const k = s.tut, stp = STEPS[k];
    if (stp.done && stp.done()) {
      s.tut++; addXP(10); s.coins += 150; sfx('upgrade'); haptic(12); save(); UI.refreshHUD();
      const r = $('#advisor').getBoundingClientRect();
      if (r.width) fly('🪙', r.left + 40, r.top + 30, 'coins', 4);
      UI.toast(`✓ Nice! ${UI.ic('🪙', 14)}+150`);
      return update();
    }
    if (lastStep !== k) { lastStep = k; focused = -1; }
    const mode = R.mode, tipTxt = (stp.tip && stp.tip[mode]) || '';
    const dots = STEPS.map((_, i) => `<i class="${i < k ? 'd' : i === k ? 'n' : ''}"></i>`).join('');
    const html = `<canvas width="56" height="56"></canvas><div class="at"><div class="ah"><b>Ava</b><span class="dots">${dots}</span></div><p class="say">${stp.say()}</p><p class="tipline">${tipTxt}</p>
      <div class="ab">${stp.next ? `<button class="btn green" data-t="next">${stp.next}</button>` : `<small class="rw">${UI.ic('🪙', 12)}+150</small>`}<button class="tskip" data-t="skip">Skip tutorial</button></div></div>`;
    $('#advisor').classList.toggle('mini', mode !== 'view');
    if (mode !== 'view' && !tipTxt) { $('#advisor').hidden = true; lastHTML = ''; } else card(html, k + html + mode);
    target = stp.target ? stp.target() : null;
    /* glide to a building she points at, once */
    if (target && target.b && focused !== k && mode === 'view') { focused = k; const B = BUILD[target.b.t]; H.focus(target.b.i + B.w / 2, target.b.j + B.d / 2); }
    return;
  }
  /* after the tutorial: one-off tips */
  s.tips = s.tips || {};
  if (tip) {
    if (R.mode !== 'view') { $('#advisor').hidden = true; lastHTML = ''; target = null; return; }
    card(`<canvas width="56" height="56"></canvas><div class="at"><div class="ah"><b>Ava</b><span class="dots tipb">TIP</span></div><p class="say">${tip.say}</p><div class="ab"><button class="btn green" data-t="got">Got it</button></div></div>`, 'tip' + tip.id);
    $('#advisor').classList.remove('mini');
    target = tip.target && performance.now() - tipT < 20000 ? tip.target() : null;
    return;
  }
  hide();
  if (performance.now() - tipT < 25000 || R.mode !== 'view' || !sheet().hidden) return;
  const t = TIPS.find(t => !s.tips[t.id] && t.when());
  if (t) { tip = t; tipT = performance.now(); s.tips[t.id] = 1; save(); sfx('bell'); }
}

/* ---------- the pointing hand ---------- */
let target = null, hand = null;
function point(t) {
  if (!hand) return;
  let x = null, y = null, down = false;
  if (target && !modalOpen()) {
    if (target.sel) {
      const el = $(target.sel);
      if (el) {
        let r = el.getBoundingClientRect();
        if (target.scroll && (r.left < 0 || r.right > innerWidth)) { el.scrollIntoView({ inline: 'center', block: 'nearest' }); r = el.getBoundingClientRect(); }
        if (r.width && r.bottom > 0 && r.top < innerHeight) { x = r.left + r.width / 2; y = r.top + r.height * 0.55; }
      }
    } else if (target.b) {
      const b = target.b, B = BUILD[b.t], [sx, sy] = toScreen(tx(b.i + B.w / 2, b.j + B.d / 2), ty(b.i + B.w / 2, b.j + B.d / 2) - 14);
      x = sx / R.dpr; y = sy / R.dpr;
    } else if (target.drag) {
      const [[a, b], [c, d]] = target.drag, k = (t % 2200) / 2200, e = Math.min(1, Math.max(0, (k - 0.15) / 0.6)), m = e * e * (3 - 2 * e);
      const i = a + (c - a) * m + 0.5, j = b + (d - b) * m + 0.5, [sx, sy] = toScreen(tx(i, j), ty(i, j));
      x = sx / R.dpr; y = sy / R.dpr; down = k > 0.1 && k < 0.85;
    }
    if (x != null && (x < 8 || x > innerWidth - 8 || y < 60 || y > innerHeight - 20)) { x = Math.max(24, Math.min(innerWidth - 24, x)); y = Math.max(90, Math.min(innerHeight - 110, y)); }
  }
  if (x == null) { hand.hidden = true; return; }
  hand.hidden = false;
  const bob = target.drag ? 0 : Math.abs(Math.sin(t / 260)) * 10;
  hand.style.transform = `translate(${Math.round(x - 10)}px,${Math.round(y + 4 + bob)}px) scale(${down ? 0.86 : 1})`;
  hand.classList.toggle('tap', !target.drag && bob < 2);
}

export function initTutor(handlers) {
  H = handlers;
  const s = W.s;
  /* saves from before the longer tutorial: finished stays finished, half way starts over (steps already done fly by) */
  if (!s.tutV) { s.tut = s.tut >= 8 ? 99 : 0; s.tutV = 2; }
  hand = document.createElement('div'); hand.id = 'hand'; hand.hidden = true;
  hand.innerHTML = `<i></i><img src="${iconURL('👆', 20)}" width="40" height="40" alt="">`;
  document.body.appendChild(hand);
  $('#advisor').addEventListener('click', e => {
    const t = e.target.closest('[data-t]'); if (!t) return;
    const k = t.dataset.t; sfx('tap');
    if (k === 'next') { const stp = STEPS[s.tut]; W.s.tut++; tipT = performance.now(); if (stp.bonus) { W.s.coins += stp.bonus; const r = t.getBoundingClientRect(); fly('🪙', r.left, r.top, 'coins', 8); sfx('fanfare'); } }
    else if (k === 'skip') { UI.confirmBox('Skip the tutorial?', 'Ava will stop showing you around. “How to play” is in the menu any time.', () => { W.s.tut = 99; save(); hide(); }); return; }
    else if (k === 'got') { tip = null; tipT = performance.now(); }
    save(); lastHTML = ''; update();
  });
  document.addEventListener('click', e => { if (e.target.closest('[data-dk="orders"]') && W.s) W.s.tutOrders = 1; }, true);
  setInterval(update, 200);
  const loop = t => { point(t); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  update();
}
