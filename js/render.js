/* Drawing the city: an isometric camera that zooms in whole steps (one world pixel is always a whole number of screen
   pixels, so the pixel art stays sharp), the ground, then everything standing on it sorted back to front, then the
   bubbles, smoke and clouds. The day turns to night by mixing the day and night atlases. */
import { MAP, BUILD, BLOCK, ITEMS, INCIDENTS, SPECS, specBoost } from './data.js';
import { A, spr, setNight, icon } from './assets.js';
import { W, idx, inMap, grid, roadMask, unlockedAt, readyOf, now, landOffer, canUpgradeHome, isRoad, needsRoad } from './world.js';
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
  const was = R.zMax;
  const w = innerWidth, h = innerHeight;
  R.cv.width = Math.round(w * R.dpr); R.cv.height = Math.round(h * R.dpr);
  R.cv.style.width = w + 'px'; R.cv.style.height = h + 'px';
  R.w = R.cv.width; R.h = R.cv.height;
  R.zMin = 1; R.zMax = Math.max(4, Math.round(R.dpr * 3));
  R.cam.z = Math.max(R.zMin, Math.min(R.zMax, R.cam.z));
  R.zHome = Math.max(2, Math.round(R.dpr * 1.25));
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

/* ---------- the ground, cached ----------
   All land, sand and road tiles are drawn once into a day canvas and a night canvas (rebuilt only when the ground
   changes: a road, a land purchase). The sea is one repeating pattern of animated water tiles under it all, so it
   reaches past the edges of the map. */
const G = { ver: -1, day: null, night: null, x0: -MAP * 32 - 40, y0: -8, w: MAP * 64 + 80, h: MAP * 32 + 56, cells: [], cellK: '' };
function buildGround() {
  const s = W.s;
  G.ver = W.groundVer;
  for (const which of ['day', 'night']) {
    if (!G[which]) { G[which] = document.createElement('canvas'); G[which].width = G.w; G[which].height = G.h; }
    const c = G[which].getContext('2d'), src = A[which];
    c.clearRect(0, 0, G.w, G.h);
    const put = (key, i, j) => { const sp = A.meta.s[key]; if (sp) c.drawImage(src, sp[0], sp[1], sp[2], sp[3], tx(i, j) - sp[4] - G.x0, ty(i, j) - sp[5] - G.y0, sp[2], sp[3]); };
    for (let j = 0; j < MAP; j++) for (let i = 0; i < MAP; i++) {
      const k = idx(i, j), tr = s.terrain[k];
      if (s.road[k]) put('road' + roadMask(i, j), i, j);
      else if (tr === 1) put('grass' + (H(i, j) % 4), i, j);
      else if (tr === 2) put('sand' + (H(i, j) % 2), i, j);
    }
    /* land not yet bought is shaded */
    c.fillStyle = which === 'day' ? 'rgba(14,24,48,0.32)' : 'rgba(4,8,20,0.38)'; c.beginPath();
    for (let j = 0; j < MAP; j++) for (let i = 0; i < MAP; i++) {
      const tr = s.terrain[idx(i, j)]; if (tr === 0 || tr === 3 || unlockedAt(i, j)) continue;
      const x = tx(i, j) - G.x0, y = ty(i, j) - G.y0; c.moveTo(x, y); c.lineTo(x + 32, y + 16); c.lineTo(x, y + 32); c.lineTo(x - 32, y + 16); c.closePath();
    }
    c.fill();
    /* a darker seam along the edge of bought land */
    c.strokeStyle = which === 'day' ? 'rgba(255,255,255,0.28)' : 'rgba(150,180,255,0.2)'; c.lineWidth = 1; c.beginPath();
    for (let j = 0; j < MAP; j++) for (let i = 0; i < MAP; i++) {
      if (!unlockedAt(i, j)) continue;
      const x = tx(i, j) - G.x0, y = ty(i, j) - G.y0;
      if (inMap(i, j - 1) && !unlockedAt(i, j - 1) && s.terrain[idx(i, j - 1)] % 3) { c.moveTo(x + 0.5, y + 0.5); c.lineTo(x + 32.5, y + 16.5); }
      if (inMap(i - 1, j) && !unlockedAt(i - 1, j) && s.terrain[idx(i - 1, j)] % 3) { c.moveTo(x - 0.5, y + 0.5); c.lineTo(x - 32.5, y + 16.5); }
      if (inMap(i + 1, j) && !unlockedAt(i + 1, j) && s.terrain[idx(i + 1, j)] % 3) { c.moveTo(x + 32.5, y + 16.5); c.lineTo(x + 0.5, y + 32.5); }
      if (inMap(i, j + 1) && !unlockedAt(i, j + 1) && s.terrain[idx(i, j + 1)] % 3) { c.moveTo(x - 32.5, y + 16.5); c.lineTo(x - 0.5, y + 32.5); }
    }
    c.stroke();
  }
}
/* one 128x64 cell of sea (two tiles each way, so neighbours ripple out of step), for the current frame and light */
function seaPattern(c, wf) {
  const key = wf + '/' + A.blendK;
  if (G.cellK !== key) {
    G.cellK = key;
    const cv = G.cell || (G.cell = document.createElement('canvas')); cv.width = 128; cv.height = 64;
    const x = cv.getContext('2d'); x.imageSmoothingEnabled = false;
    /* back to front, so each tile's lip is covered by the next, as on the map */
    for (let j = -6; j <= 8; j++) for (let i = -6; i <= 8; i++) {
      const X = (i - j) * 32, Y = (i + j) * 16;
      if (X < -40 || X > 168 || Y < -48 || Y > 72) continue;
      const sp = A.meta.s['water' + ((wf + (((i + j) & 1) * 2 + (i & 1))) % 4)];
      x.drawImage(A.blend, sp[0], sp[1], sp[2], sp[3], X - sp[4], Y - sp[5], sp[2], sp[3]);
    }
    G.pat = null;
  }
  if (!G.pat) G.pat = c.createPattern(G.cell, 'repeat');
  return G.pat;
}
export function groundBounds() { return G; }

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
  if (R.shake > 0) { if (!R.calm) { R.ox += Math.round((Math.random() - 0.5) * R.shake * z); R.oy += Math.round((Math.random() - 0.5) * R.shake * z); } R.shake *= Math.exp(-dt * 9); if (R.shake < 0.3) R.shake = 0; }
  const n = R.night;
  c.imageSmoothingEnabled = false;
  c.setTransform(z, 0, 0, z, R.ox, R.oy);
  const [wl, wt] = toWorld(0, 0), [wr, wb] = toWorld(R.w, R.h);
  /* the sea, everywhere */
  const wf = Math.floor(t / 450) % 4;
  c.fillStyle = seaPattern(c, wf);
  c.fillRect(Math.floor(wl) - 1, Math.floor(wt) - 1, Math.ceil(wr - wl) + 3, Math.ceil(wb - wt) + 3);
  /* the land, from the cache: just the part on screen */
  if (G.ver !== W.groundVer) buildGround();
  {
    const sx = Math.max(0, Math.floor(wl - G.x0) - 1), sy = Math.max(0, Math.floor(wt - G.y0) - 1);
    const ex = Math.min(G.w, Math.ceil(wr - G.x0) + 1), ey = Math.min(G.h, Math.ceil(wb - G.y0) + 1);
    if (ex > sx && ey > sy) {
      if (n < 1) c.drawImage(G.day, sx, sy, ex - sx, ey - sy, G.x0 + sx, G.y0 + sy, ex - sx, ey - sy);
      if (n > 0) { c.globalAlpha = Math.min(1, n); c.drawImage(G.night, sx, sy, ex - sx, ey - sy, G.x0 + sx, G.y0 + sy, ex - sx, ey - sy); c.globalAlpha = 1; }
    }
  }

  /* the visible tiles */
  const corners = [[0, 0], [R.w, 0], [0, R.h], [R.w, R.h]].map(([x, y]) => screenToTileF(x, y));
  const i0 = Math.max(0, Math.floor(Math.min(...corners.map(p => p[0]))) - 2), i1 = Math.min(MAP - 1, Math.ceil(Math.max(...corners.map(p => p[0]))) + 1);
  const j0 = Math.max(0, Math.floor(Math.min(...corners.map(p => p[1]))) - 2), j1 = Math.min(MAP - 1, Math.ceil(Math.max(...corners.map(p => p[1]))) + 4);
  const vis = (i, j, up = 0) => { const x = tx(i, j), y = ty(i, j); return x + 32 > wl - 64 && x - 32 < wr + 64 && y + 40 > wt && y - up < wb + 16; };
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

/* a building that has just landed, been upgraded or finished: it drops in and squashes, or bounces in place */
const anims = new WeakMap();
export function animate(b, kind = 'drop') { anims.set(b, { t0: performance.now(), kind, landed: false }); }
const easeOutBack = k => 1 + 2.70158 * Math.pow(k - 1, 3) + 1.70158 * Math.pow(k - 1, 2);
function drawBuilding(b, t) {
  const key = buildingKey(b, t);
  const an = anims.get(b);
  let s;
  if (an) {
    const B = BUILD[b.t], e = (performance.now() - an.t0) / 1000, fall = an.kind === 'drop' ? 0.2 : 0;
    let dy = 0, sx = 1, sy = 1;
    if (e < fall) { const k = e / fall; dy = -18 * (1 - k * k); sy = 1.06; sx = 0.96; }
    else {
      if (!an.landed) { an.landed = true; dust(b); if (an.kind === 'drop') { R.shake = Math.max(R.shake, 1.5 + B.w * 0.5); } }
      const k = (e - fall) / 0.42, w = Math.sin(k * Math.PI * 2.2) * Math.exp(-k * 4.5) * (an.kind === 'drop' ? 1 : 0.8);
      sy = 1 - 0.2 * w; sx = 1 + 0.14 * w;
      if (k >= 1) anims.delete(b);
    }
    const ox = tx(b.i + B.w / 2, b.j + B.d / 2), oy = ty(b.i + B.w / 2, b.j + B.d / 2) + 2;
    const c = R.ctx; c.save(); c.translate(ox, oy + dy); c.scale(sx, sy); c.translate(-ox, -oy);
    s = drawSpr(key, tx(b.i, b.j), ty(b.i, b.j), 1); c.restore();
  } else s = drawSpr(key, tx(b.i, b.j), ty(b.i, b.j), 1);
  if (R.sel === b && s) {
    /* a soft white pulse over the footprint */
    const B = BUILD[b.t], c = R.ctx, x = tx(b.i, b.j), y = ty(b.i, b.j), a = 0.25 + 0.15 * Math.sin(t / 180);
    c.strokeStyle = `rgba(255,255,255,${a + 0.4})`; c.lineWidth = 1;
    c.beginPath(); c.moveTo(x, y + 0.5); c.lineTo(x + B.w * 32, y + B.w * 16 + 0.5); c.lineTo(x + (B.w - B.d) * 32, y + (B.w + B.d) * 16 + 0.5); c.lineTo(x - B.d * 32, y + B.d * 16 + 0.5); c.closePath(); c.stroke();
  }
  /* a fire: flames licking up and black smoke */
  if (b.inc && b.inc.type === 'fire') {
    const B = BUILD[b.t], x = tx(b.i + B.w / 2, b.j + B.d / 2), y = ty(b.i + B.w / 2, b.j + B.d / 2) - 10 - b.lvl * 3;
    for (let k = 0; k < 2; k++) R.particles.push({ x: x + (Math.random() - 0.5) * 22, y: y + Math.random() * 6, vx: (Math.random() - 0.5) * 6, vy: -18 - Math.random() * 14, life: 0, max: 0.5 + Math.random() * 0.4, s: 0.8 + Math.random() * 0.5, flame: true });
    if (Math.random() < 0.3) R.particles.push({ ...puff(x + (Math.random() - 0.5) * 16, y - 10, 1.4), dark: true });
  }
  /* smoke from the chimneys */
  if (!b.done && Math.random() < 0.06) {
    const x = tx(b.i, b.j), y = ty(b.i, b.j);
    if (b.t === 'factory' && b.q.length) R.particles.push(puff(x + 36, y + 34 - 38 - 8 * b.lvl, 0.9));
    if (b.t === 'coal') { R.particles.push(puff(x + 4, y + 12 - 60, 1.1)); if (Math.random() < 0.5) R.particles.push(puff(x + 36 + (Math.random() < 0.5 ? 0 : -24), y + 30 - 40, 1.4, true)); }
    if (b.t === 'home' && b.lvl <= 3 && R.night > 0.3 && Math.random() < 0.3) R.particles.push(puff(x + 4, y + 16 - 30 - (b.lvl === 3 ? 18 : 0), 0.5));
  }
}
/* a ring of dust around a footprint */
export function dust(b, n) {
  const B = BUILD[b.t] || { w: 1, d: 1 }, w = B.w, d = B.d;
  n = n || 8 + w * 4;
  for (let k = 0; k < n; k++) {
    const side = k % 4, u = Math.random();
    const [i, j] = side === 0 ? [b.i + u * w, b.j + d] : side === 1 ? [b.i + w, b.j + u * d] : side === 2 ? [b.i + u * w, b.j] : [b.i, b.j + u * d];
    const x = tx(i, j), y = ty(i, j), cx = tx(b.i + w / 2, b.j + d / 2), cy = ty(b.i + w / 2, b.j + d / 2);
    const a = Math.atan2(y - cy, x - cx);
    R.particles.push({ x, y, vx: Math.cos(a) * (14 + Math.random() * 16), vy: Math.sin(a) * (8 + Math.random() * 8) - 6, life: 0, max: 0.45 + Math.random() * 0.35, s: 0.7 + Math.random() * 0.5, dust: true });
  }
}
const puff = (x, y, s, steam) => ({ x, y, vx: 4 + Math.random() * 3, vy: -8 - Math.random() * 4, life: 0, max: 3 + Math.random() * 2, s, steam });
function drawParticles(c, dt) {
  const n = R.night;
  for (const p of R.particles) {
    p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.dust) { p.vx *= Math.exp(-dt * 5); p.vy *= Math.exp(-dt * 5); } else p.vx *= 0.995;
    const k = p.life / p.max, r = Math.round((p.dust ? 3 + k * 4 : 2 + k * 6) * p.s);
    if (p.flame) { const r2 = Math.max(1, Math.round((1 - k) * 4 * p.s)); c.fillStyle = k < 0.3 ? '#fff4a0' : k < 0.6 ? '#ffb030' : '#e8482a'; c.globalAlpha = 1 - k * 0.6; c.fillRect(Math.round(p.x - r2 / 2), Math.round(p.y - r2 / 2), r2, r2); c.globalAlpha = 1; continue; }
    if (p.dark) { c.fillStyle = `rgba(40,36,40,${(1 - k) * 0.6})`; c.fillRect(Math.round(p.x - r / 2), Math.round(p.y - r / 2), r, r); continue; }
    if (p.dust) { c.fillStyle = `rgba(${Math.round(222 * (1 - n * 0.55))},${Math.round(206 * (1 - n * 0.55))},${Math.round(176 * (1 - n * 0.45))},${(1 - k) * 0.8})`; c.fillRect(Math.round(p.x - r / 2), Math.round(p.y - r / 2), r, r); continue; }
    const g = p.steam ? 240 : 180 - k * 30;
    c.fillStyle = `rgba(${Math.round(g * (1 - n * 0.6))},${Math.round(g * (1 - n * 0.6))},${Math.round((g + 10) * (1 - n * 0.5))},${(1 - k) * 0.55})`;
    c.fillRect(Math.round(p.x - r / 2), Math.round(p.y - r / 2), r, r);
  }
  R.particles = R.particles.filter(p => p.life < p.max);
  if (R.particles.length > 320) R.particles.splice(0, R.particles.length - 320);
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
    else if (b.inc) { e = INCIDENTS[b.inc.type].icon; tag = b.inc.sent ? 'good' : 'warn'; }
    else if (b.t === 'home') {
      const m = b.miss && b.miss.find(x => x !== 'inc');
      if (m) { e = { road: '🚧', power: '⚡', water: '💧', sewer: '🚽', smog: '😷' }[m]; tag = 'warn'; }
      else if (canUpgradeHome(b)) { e = '⬆️'; tag = 'good'; }
    } else if (!b.road && needsRoad(b.t)) { e = '🚧'; tag = 'warn'; }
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
  /* while placing: what the new building would do for (or to) the homes around it */
  if (R.ghost && R.mode === 'place') previewChips(c, R.ghost);
  if (R.overlay) lensChips(c);
}
/* a small pixel label above a home */
const EMO = /\p{Extended_Pictographic}\uFE0F?/u;
function chip(c, x, y, txt, bg, fg = '#fff') {
  /* an emoji in the label is drawn as a pixel icon, the rest as text */
  const m = txt.match(EMO), emo = m && m[0];
  if (emo) txt = txt.replace(emo, '').replace(/\s+/g, ' ').trim();
  c.font = '7px "Pixelify Sans", monospace'; c.textAlign = 'left'; c.textBaseline = 'middle';
  const tw = txt ? Math.ceil(c.measureText(txt).width) : 0, iw = emo ? 9 : 0, w = tw + iw + (emo && txt ? 2 : 0) + 6;
  x = Math.round(x); y = Math.round(y);
  const x0 = Math.round(x - w / 2);
  c.fillStyle = 'rgba(16,14,28,0.9)'; c.fillRect(x0 - 1, y - 6, w + 2, 12);
  c.fillStyle = bg; c.fillRect(x0, y - 5, w, 10);
  if (emo) c.drawImage(icon(emo, 9), x0 + 3, y - 4.5);
  if (txt) { c.fillStyle = fg; c.fillText(txt, x0 + 3 + iw + (emo ? 2 : 0), y + 0.5); }
}
const homeTop = h => { const B = BUILD.home; return [tx(h.i + B.w / 2, h.j + B.d / 2), ty(h.i + B.w / 2, h.j + B.d / 2) - 18 - h.lvl * 4]; };
function previewChips(c, g) {
  const B = BUILD[g.t]; if (!B.r && !B.smog) return;
  const cx = g.i + B.w / 2, cy = g.j + B.d / 2;
  for (const h of W.s.b) {
    if (h.t !== 'home') continue;
    const d = Math.hypot(h.i + 1 - cx, h.j + 1 - cy), [x, y] = homeTop(h);
    if (B.smog && d <= B.smog + 1) { chip(c, x, y, '😷 smog', '#8a5a3a'); continue; }
    if (!B.r || d > B.r) continue;
    if (B.spec) { const sum = (h.specSum && h.specSum[B.spec]) || 0, gain = specBoost(B.spec, sum + B.boost) - specBoost(B.spec, sum); chip(c, x, y, `+${gain}% 👥`, gain >= 5 ? '#2f9a48' : '#5a7a4a'); }
    else if (B.cat === 'service') { const key = g.t === 'hospital' ? 'clinic' : g.t; chip(c, x, y, h.svc && h.svc[key] ? 'covered' : `+${B.happy} 😊`, h.svc && h.svc[key] ? '#555a70' : '#2f9a48'); }
    else chip(c, x, y, `+${B.happy} 😊`, '#2f9a48');
  }
}
/* the map views: a label over each home */
function lensChips(c) {
  const L = R.overlay;
  for (const h of W.s.b) {
    if (h.t !== 'home' || h.done && h.lvl === 1) continue;
    const [x, y] = homeTop(h);
    if (L === 'happy') chip(c, x, y, `${h.happy >= 75 ? '😄' : h.happy >= 55 ? '🙂' : h.happy >= 35 ? '😐' : '😟'} ${h.happy}%`, `hsl(${Math.round(h.happy * 1.2)},55%,38%)`);
    else if (L === 'boost') chip(c, x, y, `+${h.boost || 0}%`, h.boost >= 60 ? '#2f9a48' : h.boost > 0 ? '#4a7a5a' : '#555a70');
    else if (L === 'smog') { if (h.miss && h.miss.includes('smog')) chip(c, x, y, '😷', '#8a5a3a'); }
    else if (['power', 'water', 'sewer'].includes(L)) { if (h.miss && h.miss.includes(L)) chip(c, x, y, { power: '⚡ no power', water: '💧 no water', sewer: '🚽 no sewage' }[L], '#b03a30'); }
    else if (['fire', 'police', 'clinic'].includes(L)) chip(c, x, y, h.svc && h.svc[L] ? '✔' : '✖', h.svc && h.svc[L] ? '#2f9a48' : '#b03a30');
  }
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
  /* the map views */
  if (R.overlay) {
    const L = R.overlay;
    if (['fire', 'police', 'clinic'].includes(L)) {
      /* the reach of every station of that kind */
      c.fillStyle = 'rgba(90,200,255,0.22)'; c.beginPath();
      const seen = new Set();
      for (const p of W.s.b) {
        if (p.done || !(p.t === L || (L === 'clinic' && p.t === 'hospital'))) continue;
        const B = BUILD[p.t], ci = p.i + B.w / 2, cj = p.j + B.d / 2;
        for (let j = Math.floor(cj - B.r); j <= cj + B.r; j++) for (let i = Math.floor(ci - B.r); i <= ci + B.r; i++) { const k = j * MAP + i; if (!seen.has(k) && inMap(i, j) && Math.hypot(i + 0.5 - ci, j + 0.5 - cj) <= B.r) { seen.add(k); diamond(c, i, j, 1, 1); } }
      }
      c.fill();
    }
    if (L === 'smog') {
      c.fillStyle = 'rgba(140,100,50,0.25)'; c.beginPath();
      for (const p of W.s.b) { const B = BUILD[p.t]; if (!B.smog || p.done) continue; const r = B.smog + 1, ci = p.i + B.w / 2, cj = p.j + B.d / 2; for (let j = Math.floor(cj - r); j <= cj + r; j++) for (let i = Math.floor(ci - r); i <= ci + r; i++) if (inMap(i, j) && Math.hypot(i + 0.5 - ci, j + 0.5 - cj) <= r) diamond(c, i, j, 1, 1); }
      c.fill();
    }
    for (const b of W.s.b) {
      if (b.t !== 'home') continue;
      let col;
      if (L === 'happy') col = `hsla(${Math.round((b.happy || 0) * 1.2)},80%,55%,0.55)`;
      else if (L === 'boost') col = `hsla(${120 + Math.min(100, b.boost || 0) * 0.6},70%,${60 - Math.min(100, b.boost || 0) * 0.15}%,0.5)`;
      else if (['fire', 'police', 'clinic'].includes(L)) col = b.svc && b.svc[L] ? 'rgba(90,230,120,0.4)' : 'rgba(240,70,60,0.45)';
      else col = b.miss && b.miss.includes(L) ? 'rgba(240,70,60,0.5)' : 'rgba(90,230,120,0.35)';
      c.fillStyle = col; c.beginPath(); diamond(c, b.i, b.j, 2, 2); c.fill();
    }
  }
}
function drawGhost(g, t) {
  const key = g.move ? buildingKey(g.move, t) : g.t === 'home' ? 'res1_0' : buildingKey({ t: g.t, lvl: 1, v: 0, uid: 0, done: 0 }, t);
  drawSpr(key, tx(g.i, g.j), ty(g.i, g.j), 0.75);
}
