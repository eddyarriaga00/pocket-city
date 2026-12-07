/* Life in the air and on the water: pixel clouds and their shadows, the odd rain shower, birds, a little plane towing
   a banner, sailboats and a ferry, fireworks for big moments, and pools of lamplight on the streets at night.
   Everything here is drawn in world pixels, with the camera transform already set. */
import { MAP } from './data.js';
import { W, idx, inMap, now } from './world.js';
import { A } from './assets.js';

let R = null, tx = null, ty = null;
export function initSky(r, txf, tyf) { R = r; tx = txf; ty = tyf; makeClouds(); makeGlow(); }

const spr = (key, x, y, a = 1) => {
  const s = A.meta.s[key]; if (!s) return;
  const c = R.ctx; if (a !== 1) c.globalAlpha = a;
  c.drawImage(A.blend, s[0], s[1], s[2], s[3], Math.round(x - s[4]), Math.round(y - s[5]), s[2], s[3]);
  if (a !== 1) c.globalAlpha = 1;
};
const rnd = (a, b) => a + Math.random() * (b - a);

/* ---------- clouds: hard-edged pixel puffs, a light top and a shaded belly ---------- */
const CL = [];       // { body, shade, x, y, v }
function makeClouds() {
  for (let k = 0; k < 12; k++) {
    const w = Math.round(rnd(150, 300)), h = Math.round(w * 0.42), puffs = [];
    for (let p = 0; p < 4 + (w / 30 | 0); p++) { const r = rnd(h * 0.28, h * 0.5); puffs.push([rnd(r, w - r), rnd(h * 0.5, h - r * 0.8), r]); }
    const inside = (x, y) => puffs.some(([a, b, r]) => (x - a) ** 2 + ((y - b) * 1.25) ** 2 < r * r);
    const body = document.createElement('canvas'), shade = document.createElement('canvas');
    body.width = shade.width = w; body.height = shade.height = h;
    const bc = body.getContext('2d'), sc = shade.getContext('2d'), bd = bc.createImageData(w, h), sd = sc.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!inside(x, y)) continue;
      const o = (y * w + x) * 4, belly = !inside(x, y + 4), rim = !inside(x, y - 2);
      const col = belly ? [205, 218, 238] : rim ? [255, 255, 255] : [242, 246, 252];
      bd.data.set([...col, 255], o); sd.data.set([18, 26, 52, 255], o);
    }
    bc.putImageData(bd, 0, 0); sc.putImageData(sd, 0, 0);
    CL.push({ body, shade, x: rnd(-MAP * 40, MAP * 40), y: rnd(-80, MAP * 32 + 40), v: rnd(5, 11) });
  }
}
function drawClouds(c, dt, top) {
  const n = R.night, zr = R.cam.z / (R.zHome || 2), dark = weather.rain;
  /* the clouds themselves only show when you zoom out, so the town is never hidden while you build */
  const show = Math.max(0, Math.min(0.92, (0.8 - zr) / 0.35)) * (1 - 0.75 * n);
  for (const cl of CL) {
    if (!top) { cl.x += cl.v * dt * (1 + dark); if (cl.x > MAP * 40 + 200) { cl.x = -MAP * 40 - 200; cl.y = rnd(-80, MAP * 32 + 40); } }
    const x = Math.round(cl.x), y = Math.round(cl.y);
    if (!top) {
      c.globalAlpha = (0.09 + 0.08 * dark) * (1 - n);
      c.drawImage(cl.shade, x + 46, y + 84);
    } else if (show > 0.02 || dark > 0.05) {
      c.globalAlpha = Math.max(show, dark * 0.55);
      if (dark > 0.05) c.filter = `brightness(${1 - 0.45 * dark})`;
      c.drawImage(cl.body, x, y);
      c.filter = 'none';
    }
  }
  c.globalAlpha = 1;
}

/* ---------- weather: now and then a shower rolls through ---------- */
export const weather = { rain: 0, want: 0, until: 0, next: performance.now() + rnd(150, 260) * 1000, drops: [], splash: [] };
function updateWeather(dt) {
  const t = performance.now();
  if (t > weather.next && !weather.want) { weather.want = 1; weather.until = t + rnd(35, 70) * 1000; }
  if (weather.want && t > weather.until) { weather.want = 0; weather.next = t + rnd(180, 420) * 1000; }
  weather.rain += (weather.want - weather.rain) * Math.min(1, dt * 0.6);
  if (weather.rain < 0.002) weather.rain = 0;
}
export function makeItRain(on = true) { weather.want = on ? 1 : 0; weather.until = performance.now() + 60000; if (!on) weather.next = performance.now() + 300000; }
function drawRain(c, dt, v) {
  const r = weather.rain; if (r <= 0) return;
  /* a grey wash */
  c.fillStyle = `rgba(28,36,62,${0.2 * r})`; c.fillRect(v.l - 2, v.t - 2, v.r - v.l + 4, v.b - v.t + 4);
  const want = Math.round(220 * r * Math.min(2.5, (v.r - v.l) * (v.b - v.t) / 250000));
  const D = weather.drops;
  while (D.length < want) D.push({ x: rnd(v.l, v.r + 60), y: rnd(v.t - 60, v.b), v: rnd(260, 340), len: rnd(7, 12) });
  if (D.length > want) D.length = want;
  c.strokeStyle = `rgba(190,210,245,${0.55 * r})`; c.lineWidth = 1; c.beginPath();
  for (const d of D) {
    d.y += d.v * dt; d.x -= d.v * 0.25 * dt;
    if (d.y > v.b || d.x < v.l - 10 || Math.random() < dt * 1.2) { if (d.y > v.t && Math.random() < 0.5) weather.splash.push({ x: d.x, y: d.y, life: 0 }); d.x = rnd(v.l, v.r + 60); d.y = rnd(v.t - 40, v.t + 30); }
    const x = Math.round(d.x), y = Math.round(d.y);
    c.moveTo(x + 0.5, y); c.lineTo(x + 0.5 + d.len * 0.25, y - d.len);
  }
  c.stroke();
  c.fillStyle = `rgba(210,225,255,${0.6 * r})`;
  const S = weather.splash;
  for (let k = S.length - 1; k >= 0; k--) { const s = S[k]; s.life += dt; if (s.life > 0.25) { S.splice(k, 1); continue; } const w = 1 + Math.round(s.life * 16); c.fillRect(Math.round(s.x) - w, Math.round(s.y), 1, 1); c.fillRect(Math.round(s.x) + w, Math.round(s.y), 1, 1); }
  if (S.length > 200) S.splice(0, S.length - 200);
}

/* ---------- birds: a small flock flapping across ---------- */
const flocks = [];
let birdT = performance.now() + 8000;
function drawBirds(c, dt) {
  const t = performance.now();
  if (t > birdT && flocks.length < 2) {
    birdT = t + rnd(20, 45) * 1000;
    const dir = Math.random() < 0.5 ? 1 : -1, y0 = rnd(0, MAP * 32), x0 = dir > 0 ? -MAP * 36 : MAP * 36, n = 3 + (Math.random() * 4 | 0);
    flocks.push({ dir, birds: Array.from({ length: n }, (_, k) => ({ x: x0 - dir * k * rnd(10, 16), y: y0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * rnd(6, 9), ph: Math.random() * 6 })), vy: rnd(-8, 8) });
  }
  for (let f = flocks.length - 1; f >= 0; f--) {
    const F = flocks[f]; let out = true;
    for (const b of F.birds) {
      b.x += F.dir * 38 * dt; b.y += F.vy * dt; b.ph += dt * 9;
      if (Math.abs(b.x) < MAP * 40) out = false;
      const x = Math.round(b.x), y = Math.round(b.y), up = Math.sin(b.ph) > 0;
      c.fillStyle = 'rgba(15,20,40,0.12)'; c.fillRect(x + 30, y + 64, 4, 1);     // shadow on the ground
      c.fillStyle = R.night > 0.5 ? '#c9d0e8' : '#2a2a38';
      c.fillRect(x, y, 1, 1);
      if (up) { c.fillRect(x - 2, y - 1, 2, 1); c.fillRect(x + 1, y - 1, 2, 1); c.fillRect(x - 3, y - 2, 1, 1); c.fillRect(x + 3, y - 2, 1, 1); }
      else { c.fillRect(x - 2, y, 2, 1); c.fillRect(x + 1, y, 2, 1); c.fillRect(x - 3, y + 1, 1, 1); c.fillRect(x + 3, y + 1, 1, 1); }
    }
    if (out) flocks.splice(f, 1);
  }
}

/* ---------- the banner plane ---------- */
let plane = null, planeT = performance.now() + 45000;
function drawPlane(c, dt) {
  const t = performance.now();
  if (!plane && t > planeT && R.night < 0.6) { plane = { i: -14, j: rnd(4, MAP - 8) }; }
  if (!plane) return;
  plane.i += dt * 2.4;
  const x = tx(plane.i, plane.j), y = ty(plane.i, plane.j) - 70 + Math.sin(t / 700) * 2;
  c.fillStyle = 'rgba(15,20,40,0.14)'; c.beginPath(); c.ellipse(Math.round(x + 40), Math.round(y + 118), 14, 5, 0, 0, Math.PI * 2); c.fill();
  plane.x = x + 20; plane.y = y + 10;
  spr('plane', x, y);
  if (plane.i > MAP + 14) { plane = null; planeT = t + rnd(80, 160) * 1000; }
}

/* ---------- boats on the sea and the lake ---------- */
const boats = [];
const DIRS = [['+x', 1, 0], ['-x', -1, 0], ['+y', 0, 1], ['-y', 0, -1]];
const wet = (i, j) => { i = Math.floor(i); j = Math.floor(j); if (i < -7 || j < -7 || i > MAP + 6 || j > MAP + 6) return false; return !inMap(i, j) || W.s.terrain[idx(i, j)] === 0; };
function spawnBoats() {
  const tries = [[-3, rnd(4, MAP - 4)], [rnd(4, MAP - 4), MAP + 2], [MAP + 2, rnd(4, MAP - 4)], [rnd(4, MAP - 4), -3]];
  for (const [k, [i, j]] of tries.entries()) boats.push({ i, j, d: DIRS[k < 2 ? 2 + k % 2 : k % 2], kind: k === 1 ? 'ferry' : 'sail', v: k === 1 ? 0.45 : 0.7, ph: Math.random() * 6, wake: [] });
  /* one sailboat on the lake */
  for (let j = 0; j < MAP; j++) for (let i = 0; i < MAP; i++) if (Math.hypot(i - 34, j - 12) < 2 && W.s.terrain[idx(i, j)] === 0) { boats.push({ i: i + 0.5, j: j + 0.5, d: DIRS[0], kind: 'sail', v: 0.4, ph: 0, wake: [], lake: 1 }); return; }
}
function drawBoats(c, dt, v) {
  if (!boats.length) spawnBoats();
  const t = performance.now();
  for (const b of boats) {
    const ni = b.i + b.d[1] * b.v * dt, nj = b.j + b.d[2] * b.v * dt;
    const ahead = wet(ni + b.d[1] * 1.2, nj + b.d[2] * 1.2) && (!b.lake || inMap(Math.floor(ni + b.d[1]), Math.floor(nj + b.d[2])));
    if (!ahead || Math.random() < dt * 0.02) {
      const ok = DIRS.filter(d => d !== b.d && wet(b.i + d[1] * 1.5, b.j + d[2] * 1.5));
      if (ok.length) b.d = ok[Math.random() * ok.length | 0];
    } else { b.i = ni; b.j = nj; }
    const x = tx(b.i, b.j), y = ty(b.i, b.j);
    if (x < v.l - 80 || x > v.r + 80 || y < v.t - 60 || y > v.b + 60) continue;
    /* a wake of white pixels */
    if (Math.random() < dt * 8) b.wake.push({ x: x + rnd(-3, 3), y: y + 10 + rnd(-1, 2), life: 0 });
    c.fillStyle = 'rgba(235,245,255,0.8)';
    for (let k = b.wake.length - 1; k >= 0; k--) { const w = b.wake[k]; w.life += dt; if (w.life > 1.6) { b.wake.splice(k, 1); continue; } c.globalAlpha = 1 - w.life / 1.6; c.fillRect(Math.round(w.x), Math.round(w.y), 2, 1); }
    c.globalAlpha = 1;
    spr(`boat_${b.kind}${b.d[0]}`, x, y + Math.round(Math.sin(t / 500 + b.ph) * 0.8) - (b.kind === 'sail' ? -2 : 0));
  }
}

/* ---------- lamplight at night ---------- */
let glow = null;
function makeGlow() {
  glow = document.createElement('canvas'); glow.width = 56; glow.height = 28;
  const g = glow.getContext('2d'), gr = g.createRadialGradient(28, 14, 1, 28, 14, 28);
  gr.addColorStop(0, 'rgba(255,214,140,0.9)'); gr.addColorStop(0.45, 'rgba(255,190,110,0.35)'); gr.addColorStop(1, 'rgba(255,170,90,0)');
  g.setTransform(1, 0, 0, 0.5, 0, 7); g.fillStyle = gr; g.fillRect(0, 0, 56, 56);
}
function drawLamps(c, v) {
  const n = R.night; if (n < 0.25) return;
  const s = W.s; c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, (n - 0.25) * 1.6) * 0.85;
  for (let j = v.j0; j <= v.j1; j++) for (let i = v.i0; i <= v.i1; i++) {
    const r = s.road[idx(i, j)]; if (!r || (i * 7 + j * 3) % 4) continue;
    c.drawImage(glow, tx(i, j) - 28, ty(i, j) + 2);
  }
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
}

/* ---------- fireworks ---------- */
const sparks = [], rockets = [];
export const fx = { rockets, sparks };
export function fireworks(n = 8, wx = null, wy = null) {
  if (R.calm) return;
  const hall = W.s.b.find(b => b.t === 'cityhall');
  const cx = wx ?? (hall ? tx(hall.i + 1, hall.j + 1) : 0), cy = wy ?? (hall ? ty(hall.i + 1, hall.j + 1) : MAP * 16);
  for (let k = 0; k < n; k++) rockets.push({ x: cx + rnd(-140, 140), y: cy + rnd(-10, 30), vy: -rnd(150, 185), fuse: rnd(0.6, 0.85), wait: k * rnd(0.18, 0.4), col: ['#ffd23f', '#ff6b6b', '#4dd4ac', '#5aa9ff', '#c77dff', '#ffffff'][k % 6] });
}
function drawFireworks(c, dt) {
  if (!rockets.length && !sparks.length) return;
  c.globalCompositeOperation = 'lighter';
  for (let k = rockets.length - 1; k >= 0; k--) {
    const r = rockets[k]; if ((r.wait -= dt) > 0) continue;
    r.y += r.vy * dt; r.vy += 60 * dt; r.fuse -= dt;
    c.fillStyle = '#ffe9a8'; c.fillRect(Math.round(r.x), Math.round(r.y), 2, 4); c.globalAlpha = 0.4; c.fillRect(Math.round(r.x), Math.round(r.y) + 5, 1, 6); c.globalAlpha = 1;
    if (r.fuse <= 0) {
      rockets.splice(k, 1);
      const m = 36 + (Math.random() * 18 | 0);
      for (let q = 0; q < m; q++) { const a = q / m * Math.PI * 2 + rnd(-0.05, 0.05), sp = rnd(70, 105); sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.8, life: 0, max: rnd(1.1, 1.7), col: r.col }); }
      sparks.push({ x: r.x, y: r.y, vx: 0, vy: 0, life: 0, max: 0.25, col: '#ffffff', big: 1 });
    }
  }
  for (let k = sparks.length - 1; k >= 0; k--) {
    const s = sparks[k]; s.life += dt; if (s.life > s.max) { sparks.splice(k, 1); continue; }
    s.vx *= Math.exp(-dt * 1.8); s.vy = s.vy * Math.exp(-dt * 1.8) + 40 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
    const e = s.life / s.max;
    if (s.big) { c.globalAlpha = 0.5 * (1 - e); c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(s.x, s.y, 26 * (0.5 + e), 0, Math.PI * 2); c.fill(); continue; }
    if (e > 0.6 && Math.random() < 0.3) continue;                                  // the tail twinkles out
    c.globalAlpha = 1 - e * e; c.fillStyle = s.col;
    const w = e < 0.35 ? 3 : 2;
    c.fillRect(Math.round(s.x - w / 2), Math.round(s.y - w / 2), w, w);
    c.globalAlpha *= 0.45; c.fillRect(Math.round(s.x - s.vx * 0.06), Math.round(s.y - s.vy * 0.06), 1, 1);
  }
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
}

/* ---------- a building going up: a progress ring and the odd sparkle ---------- */
export function drawProgress(c, b, B, t) {
  if (!b.done || !b.doneSpan) return;
  const k = Math.max(0, Math.min(1, 1 - (b.done - now()) / b.doneSpan));
  const x = Math.round(tx(b.i + B.w / 2, b.j + B.d / 2)), y = Math.round(ty(b.i + B.w / 2, b.j + B.d / 2) - 22 - B.w * 10);
  c.fillStyle = 'rgba(11,14,24,0.85)'; c.beginPath(); c.arc(x, y, 7, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#4ccf6a'; c.lineWidth = 2.5; c.beginPath(); c.arc(x, y, 5, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); c.stroke();
  c.fillStyle = '#ffd24a'; c.fillRect(x - 1, y - 1, 2, 2);
  if (Math.random() < 0.08) R.particles.push({ x: x + rnd(-B.w * 14, B.w * 14), y: y + rnd(10, 30), vx: 0, vy: -10, life: 0, max: 0.5, s: 0.5, spark: true });
}

/* ---------- the passes render.js calls ---------- */
export function skyBelow(c, dt, v) { updateWeather(dt); drawBoats(c, dt, v); drawLamps(c, v); }
export function skyAbove(c, dt, v) { drawClouds(c, dt, false); drawBirds(c, dt); drawPlane(c, dt); drawClouds(c, dt, true); drawRain(c, dt, v); drawFireworks(c, dt); }

export const planeAt = () => plane && plane.x != null ? plane : null;
