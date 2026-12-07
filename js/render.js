/* Drawing the city: an isometric camera that zooms in whole steps (one world pixel is always a whole number of screen
   pixels, so the pixel art stays sharp), the ground, then everything standing on it sorted back to front, then the
   bubbles, smoke and clouds. The day turns to night by mixing the day and night atlases. */
import { MAP, BUILD, BLOCK, ITEMS } from './data.js';
import { A, spr, setNight, icon } from './assets.js';
import { W, idx, inMap, grid, roadMask, unlockedAt, readyOf, now, landOffer, canUpgradeHome, isRoad } from './world.js';
import { Agents } from './agents.js';

export const R = { cv: null, ctx: null, dpr: 1, w: 0, h: 0, cam: { x: 0, y: 380, z: 3 }, zMin: 1, zMax: 6, ox: 0, oy: 0, night: 0, t: 0,
  ghost: null, roadDraft: null, sel: null, hover: null, mode: 'view', particles: [], floaters: [], clouds: [], shake: 0, dayCycle: true };

export function initRender(cv) {
  R.cv = cv; R.ctx = cv.getContext('2d', { alpha: false });
  resize();
  addEventListener('resize', resize);
  for (let k = 0; k < 7; k++) R.clouds.push({ x: (Math.random() - 0.5) * MAP * 64, y: Math.random() * MAP * 32, r: 80 + Math.random() * 120, v: 4 + Math.random() * 6 });
}
export function resize() {
  R.dpr = Math.min(3, window.devicePixelRatio || 1);
  const w = innerWidth, h = innerHeight;
  R.cv.width = Math.round(w * R.dpr); R.cv.height = Math.round(h * R.dpr);
  R.cv.style.width = w + 'px'; R.cv.style.height = h + 'px';
  R.w = R.cv.width; R.h = R.cv.height;
  R.zMin = 1; R.zMax = Math.max(3, Math.round(R.dpr * 2));
  R.cam.z = Math.max(R.zMin, Math.min(R.zMax, R.cam.z));
}
/* tile corner -> world pixel; world pixel <-> device pixel */
export const tx = (i, j) => (i - j) * 32, ty = (i, j) => (i + j) * 16;
export function toScreen(wx, wy) { return [wx * R.cam.z + R.ox, wy * R.cam.z + R.oy]; }
export function toWorld(sx, sy) { return [(sx - R.ox) / R.cam.z, (sy - R.oy) / R.cam.z]; }
export function screenToTile(sx, sy) { const [wx, wy] = toWorld(sx, sy); return [Math.floor(wx / 64 + wy / 32), Math.floor(wy / 32 - wx / 64)]; }
export function screenToTileF(sx, sy) { const [wx, wy] = toWorld(sx, sy); return [wx / 64 + wy / 32, wy / 32 - wx / 64]; }
export function centerOn(i, j) { R.cam.x = tx(i, j); R.cam.y = ty(i, j); }
export function clampCam() {
  const c = R.cam; c.x = Math.max(-MAP * 32, Math.min(MAP * 32, c.x)); c.y = Math.max(0, Math.min(MAP * 32, c.y));
}

function drawSpr(key, wx, wy, alpha = 1) {
  const s = A.meta.s[key]; if (!s) return null;
  const c = R.ctx, dx = wx - s[4], dy = wy - s[5];
  if (alpha !== 1) c.globalAlpha = alpha;
  c.drawImage(A.blend, s[0], s[1], s[2], s[3], dx, dy, s[2], s[3]);
  if (alpha !== 1) c.globalAlpha = 1;
  return s;
}
const H = (i, j) => ((i * 73856093) ^ (j * 19349663)) >>> 0;
export function buildingKey(b, t) {
  const B = BUILD[b.t];
  if (b.done) return 'build' + Math.min(3, B.w);
  switch (b.t) {
    case 'home': return `res${b.lvl}_${b.v % 4}`;
    case 'factory': return 'factory' + b.lvl;
    case 'wind': return 'wind' + (Math.floor(t / 140 + b.uid) % 4);
    case 'ferris': return 'ferris' + (Math.floor(t / 400) % 4);
    default: return B.cat === 'shop' ? 'store_' + b.t : b.t;
  }
}
const DECO = [null, 'tree0', 'tree1', 'tree2', 'tree3', 'pine0', 'pine1', 'pine2', 'bush0', 'rocks0', 'rocks1'];

/* day and night: a day lasts eight minutes */
export function dayPhase(t) { return ((t / 1000) % 480) / 480; }
function nightOf(p) {
  if (p < 0.55) return 0; if (p < 0.63) return (p - 0.55) / 0.08; if (p < 0.9) return 1; return 1 - (p - 0.9) / 0.1;
}

export function frame(t, dt) {
  const c = R.ctx, s = W.s, cam = R.cam, z = cam.z;
  R.t = t;
  R.night = R.forceNight != null ? R.forceNight : R.dayCycle ? nightOf(dayPhase(t)) * 0.92 : 0;
  setNight(R.night);
  R.ox = Math.round(R.w / 2 - cam.x * z); R.oy = Math.round(R.h / 2 - cam.y * z);
  if (R.shake > 0) { R.ox += Math.round((Math.random() - 0.5) * R.shake * z); R.oy += Math.round((Math.random() - 0.5) * R.shake * z); R.shake *= 0.85; if (R.shake < 0.3) R.shake = 0; }
  c.setTransform(1, 0, 0, 1, 0, 0);
  const n = R.night;
  c.fillStyle = `rgb(${Math.round(42 - 30 * n)},${Math.round(116 - 80 * n)},${Math.round(186 - 110 * n)})`;
  c.fillRect(0, 0, R.w, R.h);
  c.imageSmoothingEnabled = false;
  c.setTransform(z, 0, 0, z, R.ox, R.oy);

  /* the visible tiles */
  const corners = [[0, 0], [R.w, 0], [0, R.h], [R.w, R.h]].map(([x, y]) => screenToTileF(x, y));
  const i0 = Math.max(0, Math.floor(Math.min(...corners.map(p => p[0]))) - 2), i1 = Math.min(MAP - 1, Math.ceil(Math.max(...corners.map(p => p[0]))) + 1);
  const j0 = Math.max(0, Math.floor(Math.min(...corners.map(p => p[1]))) - 2), j1 = Math.min(MAP - 1, Math.ceil(Math.max(...corners.map(p => p[1]))) + 4);
  const [wl, wt] = toWorld(0, 0), [wr, wb] = toWorld(R.w, R.h);
  const vis = (i, j, up = 0) => { const x = tx(i, j), y = ty(i, j); return x + 32 > wl - 64 && x - 32 < wr + 64 && y + 40 > wt && y - up < wb + 16; };
  const wf = Math.floor(t / 450) % 4;
  /* water first (it sits lower), then the land */
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const k = idx(i, j), tr = s.terrain[k];
    if ((tr === 0 || tr === 3) && vis(i, j)) drawSpr('water' + ((wf + (H(i, j) & 1)) % 4), tx(i, j), ty(i, j));
  }
  const locked = [];
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const k = idx(i, j), tr = s.terrain[k];
    if (!vis(i, j)) continue;
    if (s.road[k]) drawSpr('road' + roadMask(i, j), tx(i, j), ty(i, j));
    else if (tr === 1) drawSpr('grass' + (H(i, j) % 4), tx(i, j), ty(i, j));
    else if (tr === 2) drawSpr('sand' + (H(i, j) % 2), tx(i, j), ty(i, j));
    if (tr !== 0 && tr !== 3 && !unlockedAt(i, j)) locked.push([i, j]);
  }
  if (locked.length) {
    c.fillStyle = 'rgba(14,24,48,0.32)'; c.beginPath();
    for (const [i, j] of locked) { const x = tx(i, j), y = ty(i, j); c.moveTo(x, y); c.lineTo(x + 32, y + 16); c.lineTo(x, y + 32); c.lineTo(x - 32, y + 16); c.closePath(); }
    c.fill();
  }
  /* overlays on the ground: the placement footprint, a road draft, a service's reach */
  drawGroundOverlays(c);

  /* everything standing, back to front */
  const list = [];
  const seen = new Set();
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const k = idx(i, j);
    if (s.deco[k] && !grid[k] && vis(i, j, 60)) list.push({ k: i + j + 0.4, f: () => drawSpr(DECO[s.deco[k]], tx(i, j), ty(i, j)) });
  }
  for (const b of s.b) {
    if (R.ghost && R.ghost.move === b) continue;
    const B = BUILD[b.t];
    if (b.i + B.w < i0 || b.i > i1 + 3 || b.j + B.d < j0 || b.j > j1 + 6) continue;
    list.push({ k: b.i + b.j + B.w + B.d - 2, f: () => drawBuilding(b, t) });
  }
  Agents.collect(list, t, { i0, i1: i1 + 2, j0, j1: j1 + 2 });
  if (R.ghost) { const g = R.ghost, B = BUILD[g.t]; list.push({ k: g.i + g.j + B.w + B.d - 1.9, f: () => drawGhost(g, t) }); }
  list.sort((a, b) => a.k - b.k);
  for (const o of list) o.f();

  /* smoke and steam */
  drawParticles(c, dt);
  /* cloud shadows drift over the town */
  if (n < 0.8) {
    c.fillStyle = `rgba(20,30,60,${0.07 * (1 - n)})`;
    for (const cl of R.clouds) {
      cl.x += cl.v * dt; if (cl.x > MAP * 40) cl.x = -MAP * 40;
      c.beginPath(); c.ellipse(Math.round(cl.x), Math.round(cl.y), cl.r, cl.r * 0.45, 0, 0, Math.PI * 2); c.ellipse(Math.round(cl.x + cl.r * 0.6), Math.round(cl.y + 8), cl.r * 0.6, cl.r * 0.3, 0, 0, Math.PI * 2); c.fill();
    }
  }
  /* bubbles over buildings, land for sale, floating text */
  drawBubbles(c, t);
  drawFloaters(c, dt);
}

function drawBuilding(b, t) {
  const key = buildingKey(b, t);
  const s = drawSpr(key, tx(b.i, b.j), ty(b.i, b.j), 1);
  if (R.sel === b && s) {
    /* a soft white pulse over the footprint */
    const B = BUILD[b.t], c = R.ctx, x = tx(b.i, b.j), y = ty(b.i, b.j), a = 0.25 + 0.15 * Math.sin(t / 180);
    c.strokeStyle = `rgba(255,255,255,${a + 0.4})`; c.lineWidth = 1;
    c.beginPath(); c.moveTo(x, y + 0.5); c.lineTo(x + B.w * 32, y + B.w * 16 + 0.5); c.lineTo(x + (B.w - B.d) * 32, y + (B.w + B.d) * 16 + 0.5); c.lineTo(x - B.d * 32, y + B.d * 16 + 0.5); c.closePath(); c.stroke();
  }
  /* smoke from the chimneys */
  if (!b.done && Math.random() < 0.06) {
    const x = tx(b.i, b.j), y = ty(b.i, b.j);
    if (b.t === 'factory' && b.q.length) R.particles.push(puff(x + 36, y + 34 - 38 - 8 * b.lvl, 0.9));
    if (b.t === 'coal') { R.particles.push(puff(x + 4, y + 12 - 60, 1.1)); if (Math.random() < 0.5) R.particles.push(puff(x + 36 + (Math.random() < 0.5 ? 0 : -24), y + 30 - 40, 1.4, true)); }
    if (b.t === 'home' && b.lvl <= 3 && R.night > 0.3 && Math.random() < 0.3) R.particles.push(puff(x + 4, y + 16 - 30 - (b.lvl === 3 ? 18 : 0), 0.5));
  }
}
const puff = (x, y, s, steam) => ({ x, y, vx: 4 + Math.random() * 3, vy: -8 - Math.random() * 4, life: 0, max: 3 + Math.random() * 2, s, steam });
function drawParticles(c, dt) {
  const n = R.night;
  for (const p of R.particles) {
    p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.995;
    const k = p.life / p.max, r = Math.round((2 + k * 6) * p.s);
    const g = p.steam ? 240 : 180 - k * 30;
    c.fillStyle = `rgba(${Math.round(g * (1 - n * 0.6))},${Math.round(g * (1 - n * 0.6))},${Math.round((g + 10) * (1 - n * 0.5))},${(1 - k) * 0.55})`;
    c.fillRect(Math.round(p.x - r / 2), Math.round(p.y - r / 2), r, r);
  }
  R.particles = R.particles.filter(p => p.life < p.max);
  if (R.particles.length > 220) R.particles.splice(0, R.particles.length - 220);
}

/* bubbles: a white pixel balloon with an icon, bobbing */
export const bubbles = [];
function bubble(c, x, y, e, t, ph, tag) {
  const bob = Math.round(Math.sin(t / 260 + ph) * 1.5);
  x = Math.round(x); y = Math.round(y + bob);
  c.fillStyle = 'rgba(20,16,30,0.9)'; c.fillRect(x - 9, y - 9, 18, 17); c.fillRect(x - 8, y - 10, 16, 19);
  c.fillStyle = tag === 'warn' ? '#ffd8c8' : tag === 'good' ? '#d8ffd0' : '#ffffff'; c.fillRect(x - 8, y - 8, 16, 15); c.fillRect(x - 7, y - 9, 14, 17);
  c.fillStyle = 'rgba(20,16,30,0.9)'; c.fillRect(x - 1, y + 9, 3, 2); c.fillRect(x, y + 11, 1, 1);
  c.drawImage(icon(e, 14), x - 7, y - 8);
  bubbles.push({ x, y, ...tag && typeof tag === 'object' ? tag : {} });
}
function drawBubbles(c, t) {
  bubbles.length = 0;
  const s = W.s, D = W.derived;
  for (const b of s.b) {
    const B = BUILD[b.t], key = buildingKey(b, t), sp = A.meta.s[key]; if (!sp) continue;
    const x = tx(b.i, b.j) - sp[4] + sp[2] / 2, y = ty(b.i, b.j) - sp[5] + Math.min(24, sp[3] * 0.3);
    let e = null, tag = null;
    if (b.done) continue;
    if (b.t === 'cityhall' && s.tax >= Math.max(20, D.taxCap * 0.05)) { e = '🪙'; tag = 'good'; }
    else if ((B.cat === 'industry' || B.cat === 'shop') && readyOf(b).length) e = ITEMS[readyOf(b)[0].item].icon;
    else if (b.t === 'market' && s.market.some(x => x.end <= now())) e = '💰';
    else if (b.t === 'home') {
      const m = b.miss && b.miss[0];
      if (m) { e = { road: '🚧', power: '⚡', water: '💧', sewer: '🚽', smog: '😷' }[m]; tag = 'warn'; }
      else if (canUpgradeHome(b)) { e = '⬆️'; tag = 'good'; }
    } else if (!b.road && B.cat !== 'park' && B.cat !== 'land') { e = '🚧'; tag = 'warn'; }
    if (e) bubble(c, x, y, e, t, b.uid, tag);
    if (e) bubbles[bubbles.length - 1].b = b;
  }
  /* land for sale */
  if (R.mode === 'view' || R.mode === 'land') {
    const nb = MAP / BLOCK;
    for (let bj = 0; bj < nb; bj++) for (let bi = 0; bi < nb; bi++) {
      const o = landOffer(bi, bj); if (!o) continue;
      const ci = bi * BLOCK + BLOCK / 2, cj = bj * BLOCK + BLOCK / 2;
      bubble(c, tx(ci, cj), ty(ci, cj) - 4, '🏷️', t, bi + bj * 3, 'land');
      bubbles[bubbles.length - 1].land = o;
    }
  }
  /* citizens with something to ask */
  Agents.bubbles(c, t, bubble);
}
export function floatText(wx, wy, txt, col = '#ffe066') { R.floaters.push({ x: wx, y: wy, txt, col, life: 0 }); }
function drawFloaters(c, dt) {
  c.font = '8px "Pixelify Sans", monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const f of R.floaters) {
    f.life += dt; const y = Math.round(f.y - f.life * 14);
    c.globalAlpha = Math.max(0, 1 - f.life / 1.6);
    c.fillStyle = '#1a1424'; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) c.fillText(f.txt, Math.round(f.x) + a, y + b);
    c.fillStyle = f.col; c.fillText(f.txt, Math.round(f.x), y);
  }
  c.globalAlpha = 1;
  R.floaters = R.floaters.filter(f => f.life < 1.6);
}

function diamond(c, i, j, w, d) {
  const x = tx(i, j), y = ty(i, j);
  c.moveTo(x, y); c.lineTo(x + w * 32, y + w * 16); c.lineTo(x + (w - d) * 32, y + (w + d) * 16); c.lineTo(x - d * 32, y + d * 16); c.closePath();
}
function drawGroundOverlays(c) {
  const g = R.ghost;
  if (g) {
    const B = BUILD[g.t];
    /* the reach of a service or park, as a soft disc of tiles */
    if (B.r || B.smog) {
      const r = B.r || B.smog + 1, ci = g.i + B.w / 2, cj = g.j + B.d / 2;
      c.fillStyle = B.r ? 'rgba(120,230,140,0.18)' : 'rgba(150,110,60,0.22)'; c.beginPath();
      for (let j = Math.floor(cj - r); j <= cj + r; j++) for (let i = Math.floor(ci - r); i <= ci + r; i++) if (Math.hypot(i + 0.5 - ci, j + 0.5 - cj) <= r && inMap(i, j)) diamond(c, i, j, 1, 1);
      c.fill();
    }
    c.fillStyle = g.ok ? 'rgba(90,230,120,0.45)' : 'rgba(240,70,60,0.5)';
    c.beginPath(); diamond(c, g.i, g.j, B.w, B.d); c.fill();
  }
  if (R.roadDraft) {
    for (const [i, j, ok] of R.roadDraft) { c.fillStyle = ok ? 'rgba(255,255,255,0.35)' : 'rgba(240,70,60,0.45)'; c.beginPath(); diamond(c, i, j, 1, 1); c.fill(); }
  }
  if (R.mode === 'bulldoze' && R.hover) { c.fillStyle = 'rgba(240,70,60,0.4)'; c.beginPath(); diamond(c, R.hover[0], R.hover[1], 1, 1); c.fill(); }
  /* the overlay views: show what each home lacks */
  if (R.overlay) {
    for (const b of W.s.b) {
      if (b.t !== 'home') continue;
      const bad = R.overlay === 'happy' ? null : b.miss && b.miss.includes(R.overlay);
      c.fillStyle = R.overlay === 'happy' ? `hsla(${Math.round((b.happy || 0) * 1.2)},80%,55%,0.55)` : bad ? 'rgba(240,70,60,0.5)' : 'rgba(90,230,120,0.4)';
      c.beginPath(); diamond(c, b.i, b.j, 2, 2); c.fill();
    }
  }
}
function drawGhost(g, t) {
  const key = g.move ? buildingKey(g.move, t) : g.t === 'home' ? 'res1_0' : buildingKey({ t: g.t, lvl: 1, v: 0, uid: 0, done: 0 }, t);
  drawSpr(key, tx(g.i, g.j), ty(g.i, g.j), 0.75);
}
