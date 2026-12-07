/* PocketCity: start up, the loop, and what a tap means in each mode (looking around, placing a building, drawing
   roads, bulldozing). */
import { BUILD, MAP, ITEMS, INCIDENTS } from './data.js';
import { loadAll } from './assets.js';
import { W, newCity, loadBest, save, tick, refresh, build, canPlace, moveBuilding, buildRoads, canRoad, removeRoad, clearDeco, demolish, collect, collectTax, readyOf, grid, idx, inMap, byUid, costOf, emit, canUpgradeHome, isRoad, unlockedAt, resolveIncident } from './world.js';
import { R, initRender, frame, centerOn, screenToTile, toWorld, toScreen, tx, ty, floatText, bubbles, animate, dust } from './render.js';
import { initInput, zoomTo, camUpdate, panTo } from './input.js';
import { fly, haptic, confetti, flash, calm } from './fx.js';
import { Agents } from './agents.js';
import { initAudio, sfx } from './audio.js';
import * as UI from './ui.js';
import * as Goals from './goals.js';
import * as Sky from './sky.js';
import { initTutor, tutDone } from './tutor.js';
import * as Play from './play.js';

const $ = s => document.querySelector(s);
const bar = $('#placebar');

function setMode(m, text = '', withOk = false) {
  R.mode = m;
  bar.hidden = m === 'view';
  document.body.dataset.mode = m;
  if (m !== 'view') bar.innerHTML = `<span>${text}</span>${withOk ? '<button class="btn green" data-p="ok">✓</button>' : ''}<button class="btn ghost" data-p="cancel">✕</button>`;
}
bar.addEventListener('click', e => {
  const b = e.target.closest('[data-p]'); if (!b) return;
  if (b.dataset.p === 'cancel') H.escape();
  else if (b.dataset.p === 'ok') { if (R.mode === 'place') H.confirmPlace(); else if (R.mode === 'road') H.confirmRoad(); }
});

let roadAnchor = null, booting = true;
const H = {
  tap(sx, sy) {
    const [wx, wy] = toWorld(sx, sy);
    const [i, j] = screenToTile(sx, sy);
    if (R.mode === 'place') { const g = R.ghost; H.ghostTo(i - Math.floor(g.w / 2), j - Math.floor(g.d / 2)); return; }
    if (R.mode === 'bulldoze') return H.doze(i, j);
    if (R.mode === 'road') return;
    /* a bubble first */
    for (const bb of bubbles) {
      if (Math.abs(wx - bb.x) > 11 || Math.abs(wy - bb.y) > 12) continue;
      if (bb.land) { UI.openLand(bb.land); return; }
      const b = bb.b; if (!b) continue;
      if (b.inc) { sfx('tap'); UI.openIncident(b); return; }
      if (b.t === 'cityhall') { const c = collectTax(); if (c) { sfx('coin'); haptic(); H.celebrate(b, '+' + UI.fmt(c), null, ['🪙', 'coins', Math.ceil(Math.log2(c + 1))]); } return; }
      if (readyOf(b).length) { const it = readyOf(b)[0].item, n = collect(b); if (n) { sfx('collect'); haptic(); animate(b, 'pop'); H.celebrate(b, '+' + n, null, [ITEMS[it].icon, 'item', n]); } else { UI.toast('Storage is full! Upgrade it or sell something.', 'bad'); sfx('error'); } return; }
      UI.openBuilding(b); return;
    }
    if (Play.tapWorld(wx, wy, i, j)) return;
    const a = Agents.hit(wx, wy);
    if (a) { sfx('tap'); UI.openCitizen(a); return; }
    if (inMap(i, j)) {
      const uid = grid[idx(i, j)];
      if (uid) { const b = byUid(uid); sfx('tap'); UI.openBuilding(b); return; }
    }
    if (UI.sheetOpen()) UI.closeSheet();
  },
  hover(t) { R.hover = t; },
  zoom(z, x, y) { zoomTo(z, x, y); },
  escape() {
    if (R.mode === 'place' && R.ghost && R.ghost.move) { /* back where it was */ }
    R.ghost = null; R.roadDraft = null; roadAnchor = null; setMode('view'); UI.closeModal();
  },
  /* placing a building (or moving one) */
  placeMode(t, moving = null) {
    const B = BUILD[t];
    let i, j;
    if (moving) { i = moving.i; j = moving.j; }
    else { const [ci, cj] = screenToTile(R.w / 2, R.h / 2); i = ci - Math.floor(B.w / 2); j = cj - Math.floor(B.d / 2); const f = findSpot(t, i, j); if (f) [i, j] = f; }
    const label = moving ? `Move ${BUILD[t].name}` : `${BUILD[t].name} · 🪙${UI.fmt(costOf(t))}`;
    R.ghost = { t, i, j, w: B.w, d: B.d, move: moving, ok: false, label };
    setMode('place', label, true);
    H.ghostTo(i, j);
  },
  ghostTo(i, j) {
    const g = R.ghost; if (!g) return;
    g.i = i; g.j = j; const why = canPlace(g.t, i, j, g.move ? g.move.uid : 0); g.ok = !why;
    /* the place bar says why a spot won't do */
    const sp = bar.querySelector('span'); if (!sp) return;
    sp.innerHTML = why ? `<em class="no">${{ locked: 'Buy this land first', water: 'Can’t build on water', road: 'A road is in the way', taken: 'Something is already here', sand: 'Must stand on sand by the water' }[why] || 'Can’t build here'}</em>` : g.label;
    const ok = bar.querySelector('[data-p="ok"]'); if (ok) ok.disabled = !!why;
  },
  ghostDrop() { if (R.ghost && R.ghost.ok) sfx('tap'); },
  confirmPlace() {
    const g = R.ghost; if (!g) return;
    if (g.move) { if (moveBuilding(g.move, g.i, g.j)) { sfx('build'); H.escape(); } else { sfx('error'); UI.toast('It doesn’t fit there', 'bad'); } return; }
    const cost = costOf(g.t), r = build(g.t, g.i, g.j);
    if (typeof r === 'string') { sfx('error'); UI.toast(r === 'coins' ? 'Not enough coins' : r === 'locked' ? 'Buy this land first' : 'It doesn’t fit there', 'bad'); return; }
    r.doneSpan = r.done - Date.now();
    animate(r, 'drop'); sfx('drop'); setTimeout(() => sfx('thud'), 190); haptic(12);
    if (cost) H.celebrate(r, '-' + UI.fmt(cost), '#ff9a8a');
    /* keep placing homes and roads in a row; anything else, we're done */
    if (g.t === 'home' && W.s.coins >= costOf('home')) { g.label = `${BUILD.home.name} · 🪙${UI.fmt(costOf('home'))}`; setMode('place', g.label, true); const f = findSpot('home', g.i + 2, g.j) || findSpot('home', g.i, g.j + 2); H.ghostTo(...(f || [g.i, g.j])); }
    else H.escape();
    UI.refreshHUD();
  },
  /* roads */
  roadMode() { setMode('road', 'Drag to draw roads · two fingers to pan', false); },
  roadStart(t) { roadAnchor = t; R.roadDraft = [[t[0], t[1], canRoad(t[0], t[1])]]; },
  roadDrag(t) {
    if (!roadAnchor) return;
    const [a, b] = roadAnchor, [c, d] = t, out = [];
    const horizFirst = Math.abs(c - a) >= Math.abs(d - b);
    const push = (i, j) => { if (!out.some(p => p[0] === i && p[1] === j)) out.push([i, j, canRoad(i, j) || isRoad(i, j)]); };
    if (horizFirst) { for (let i = a; i !== c + Math.sign(c - a || 1); i += Math.sign(c - a || 1)) { push(i, b); if (i === c) break; } for (let j = b; ; j += Math.sign(d - b || 1)) { push(c, j); if (j === d) break; } }
    else { for (let j = b; ; j += Math.sign(d - b || 1)) { push(a, j); if (j === d) break; } for (let i = a; ; i += Math.sign(c - a || 1)) { push(i, d); if (i === c) break; } }
    R.roadDraft = out;
    const n = out.filter(p => canRoad(p[0], p[1])).length;
    setMode('road', `${n} road tile${n === 1 ? '' : 's'} · 🪙${n * BUILD.road.cost}`, n > 0);
  },
  roadEnd(t) { if (!t) H.roadDrag(roadAnchor); roadAnchor = null; },
  roadCancelDrag() { R.roadDraft = null; roadAnchor = null; },
  confirmRoad() {
    if (!R.roadDraft) return;
    const n = buildRoads(R.roadDraft.map(p => [p[0], p[1]]));
    if (n === -1) { sfx('error'); UI.toast('Not enough coins', 'bad'); return; }
    if (n > 0) {
      sfx('road'); haptic();
      R.roadDraft.forEach(([i, j], k) => setTimeout(() => dust({ t: 'road', i, j }, 4), k * 18));
      const p = R.roadDraft[R.roadDraft.length - 1]; floatText(tx(p[0], p[1]), ty(p[0], p[1]), '-' + n * BUILD.road.cost, '#ff9a8a');
    }
    R.roadDraft = null; setMode('road', 'Drag to draw more roads · ✕ when done', false); UI.refreshHUD();
  },
  roadCancel() { R.roadDraft = null; },
  /* bulldozing */
  bulldoze() { if (R.mode === 'bulldoze') return H.escape(); UI.closeSheet(); setMode('bulldoze', 'Tap a road, tree or building to clear it', false); },
  doze(i, j) {
    if (!inMap(i, j)) return;
    const k = idx(i, j);
    if (grid[k]) { const b = byUid(grid[k]); if (BUILD[b.t].cat === 'civic' && b.t !== 'market') { UI.toast('City Hall and Storage can only be moved', 'bad'); sfx('error'); return; } UI.confirmBox(`Demolish this ${BUILD[b.t].name}?`, 'You get nothing back.', () => { demolish(b); sfx('demolish'); R.shake = 4; }); return; }
    if (W.s.road[k] === 2) { UI.toast('The highway stays', 'bad'); sfx('error'); return; }
    if (W.s.road[k]) { removeRoad(i, j); sfx('demolish'); return; }
    if (W.s.deco[k]) { if (!unlockedAt(i, j)) { UI.toast('Buy this land first', 'bad'); return; } if (clearDeco(i, j)) { sfx('demolish'); floatText(tx(i, j), ty(i, j) + 8, '-20', '#ff9a8a'); } else { sfx('error'); } UI.refreshHUD(); }
  },
  overlay(v) { UI.openLens(v); },
  /* a number floats up from a building; with a reward, its icons fly to the counter */
  celebrate(b, txt, col, reward) {
    if (!b) return; const B = BUILD[b.t];
    const wx = tx(b.i, b.j) + (B.w - B.d) * 16, wy = ty(b.i, b.j) + (B.w + B.d) * 4;
    if (txt) floatText(wx, wy, txt, col || '#ffe066');
    if (reward) { const [x, y] = toScreen(wx, wy - 20); fly(reward[0], x / R.dpr, y / R.dpr, reward[1], reward[2]); }
  },
  /* glide the camera to a building or tile */
  focus(i, j) { panTo(tx(i, j), ty(i, j)); },
};
/* a free spot near (i, j) for type t */
function findSpot(t, i, j) {
  for (let r = 0; r < 8; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
    if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
    if (!canPlace(t, i + di, j + dj)) {
      /* prefer spots by a road */
      const B = BUILD[t]; let road = false;
      for (let x = -1; x <= B.w; x++) for (let y = -1; y <= B.d; y++) if (isRoad(i + di + x, j + dj + y)) road = true;
      if (road || r > 5) return [i + di, j + dj];
    }
  }
  return null;
}

/* ---------- start ---------- */
async function boot() {
  const ld = $('#loading'), fill = ld.querySelector('u');
  try { await loadAll(p => { fill.style.width = Math.round(p * 100) + '%'; }); }
  catch (e) { ld.querySelector('p').textContent = 'Could not load the city. Check your connection and reload.'; console.error(e); return; }
  initRender($('#cv'));
  R.calm = calm();
  const had = await loadBest();
  const away = had && W.s.t ? Date.now() - W.s.t : 0;
  if (!had) newCity();
  initAudio(W.s.settings);
  R.dayCycle = W.s.settings.day !== false;
  UI.initUI(H);
  initInput($('#cv'), H);
  W.listeners.add((type, d) => {
    if (type === 'levelup') setTimeout(() => { UI.levelUp(d.level, d.reward); confetti(); flash(); Sky.fireworks(6); sfx('fanfare'); haptic(30); }, 300);
    if (type === 'finished' && !booting) { animate(d, 'pop'); sfx('pop'); }
    if (type === 'incident') { const I = INCIDENTS[d.inc.type]; UI.toast(`${I.icon} ${I.say} Tap it to send help.`, 'bad'); sfx('error'); Goals.news(I.say, I.icon, true); }
    if (type === 'dispatch') {
      /* the nearest station of that kind sends its truck; otherwise help comes in from the highway */
      const I = INCIDENTS[d.b.inc.type], kinds = I.svc === 'clinic' ? ['clinic', 'hospital'] : [I.svc];
      const st = W.s.b.filter(x => kinds.includes(x.t) && !x.done).sort((a, b) => Math.hypot(a.i - d.b.i, a.j - d.b.j) - Math.hypot(b.i - d.b.i, b.j - d.b.j))[0];
      Agents.dispatch(d.b, I.car, st || null, () => resolveIncident(d.b));
      sfx('siren');
    }
    if (type === 'resolved') { animate(d, 'pop'); sfx('bell'); H.celebrate(d, 'Saved!', '#9af0b0', ['⭐', 'xp', 2]); }
    if (type === 'full') UI.toast('Storage is full!', 'bad');
  });
  const ch = W.s.b.find(b => b.t === 'cityhall');
  centerOn(ch ? ch.i + 2 : MAP / 2, ch ? ch.j + 3 : MAP / 2);
  R.cam.z = R.zHome;
  window.PC = { W, H, R, UI, Agents, Goals, Sky, Play };
  ld.classList.add('done'); setTimeout(() => ld.remove(), 600);
  if (!had) UI.mayorCreator(W.s.mayor, W.s.name, (look, name) => { W.s.mayor = look; W.s.name = name; save(true); }, true);
  initTutor(H);
  Play.initPlay(H);
  Goals.initGoals(H);
  if (had && tutDone()) setTimeout(() => { if ($('#modal').hidden) Goals.welcomeBack(away); }, 900);
  UI.refreshHUD();
  let last = performance.now(), tutT = 0;
  const loop = t => {
    const dt = Math.min(0.1, (t - last) / 1000); last = t;
    tick();
    camUpdate(dt);
    Agents.update(dt);
    frame(Date.now(), dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  addEventListener('visibilitychange', () => { if (document.hidden) save(true); });
  addEventListener('pagehide', () => save(true));
  setTimeout(() => { booting = false; }, 1500);
  /* updates: check whenever the app comes back; when a new version takes over, offer a reload */
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    const had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').then(reg => {
      addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    }).catch(() => {});
    let shown = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!had || shown) return; shown = true;
      UI.toast('✨ A new version of PocketCity is ready. <button class="btn green sm" onclick="location.reload()">Update</button>', 'stay');
    });
  }
}
boot();
