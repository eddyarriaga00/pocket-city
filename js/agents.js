/* The life in the streets: cars in their lanes, townsfolk (PocketBasketball's player, painted a thousand ways) on
   the sidewalks, visitors in the parks, pickup games on the basketball courts, and now and then someone with a
   request for the mayor. */
import { MAP, BUILD, ITEMS, FIRST, LAST, JOBS } from './data.js';
import { A, personSheet, spr } from './assets.js';
import { W, idx, isRoad, inMap, has, unlockedItems, HWY_I } from './world.js';
import { randomLook } from './paint.js';
import { R } from './render.js';

const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];          // 0 north (-y), 1 east (+x), 2 south (+y), 3 west (-x)
const CARKEY = ['-y', '+x', '+y', '-x'];
function srand(seed) { let s = seed >>> 0 || 7; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

/* a citizen: who they are, from a number */
const people = new Map();
export function citizen(id) {
  if (people.has(id)) return people.get(id);
  const r = srand(id * 9973 + 17);
  const look = randomLook(r, A.pmeta.looks.length);
  const p = { id, look, name: FIRST[Math.floor(r() * FIRST.length)] + ' ' + LAST[Math.floor(r() * LAST.length)], job: JOBS[Math.floor(r() * JOBS.length)], age: 18 + Math.floor(r() * 60), likes: ['parks', 'basketball', 'donuts', 'quiet streets', 'the lake', 'shopping', 'sunsets', 'trains', 'coffee', 'big buildings'][Math.floor(r() * 10)] };
  if (p.age > 66) p.job = 'Retired';
  people.set(id, p);
  return p;
}

export const Agents = {
  cars: [], peds: [], help: [], visitors: new Map(), t: 0, nextReq: 0,

  /* send a fire truck, police car or ambulance along the roads to a home; onArrive when it gets there */
  dispatch(b, type, from, onArrive) {
    const path = route(from, b);
    if (!path) { setTimeout(onArrive, 1500); return false; }
    const a = { kind: 'car', type, i: path[0][0], j: path[0][1], t: 0.5, dist: 0, id: Math.random() * 1e6 | 0, speed: 3.4, path, pi: 0, siren: true, onArrive };
    a.din = a.dout = dirTo(path[0], path[1] || path[0]);
    this.help.push(a);
    return true;
  },

  update(dt) {
    const D = W.derived, s = W.s; if (!D) return;
    this.t += dt;
    if (this.connRef !== D.conn) { this.connRef = D.conn; this.roads = []; for (let k = 0; k < MAP * MAP; k++) if (s.road[k] && D.conn[k]) this.roads.push(k); }
    const roads = this.roads;
    const nCar = roads.length < 3 ? 0 : Math.min(36, 3 + Math.floor(D.pop / 45), Math.floor(roads.length / 2));
    const nPed = roads.length < 2 ? 0 : Math.min(56, 4 + Math.floor(D.pop / 28), roads.length * 2);
    while (this.cars.length < nCar) this.cars.push(spawn('car', roads));
    while (this.peds.length < nPed) this.peds.push(spawn('ped', roads));
    if (this.cars.length > nCar) this.cars.length = nCar;
    if (this.peds.length > nPed) this.peds.length = nPed;
    for (const a of this.cars) step(a, dt);
    for (const a of this.help) step(a, dt);
    this.help = this.help.filter(a => !a.gone);
    for (const a of this.peds) step(a, dt);
    this.cars = this.cars.filter(a => !a.gone); this.peds = this.peds.filter(a => !a.gone);
    /* someone has a request */
    if (this.t > this.nextReq && this.peds.length) {
      this.nextReq = this.t + 35 + Math.random() * 40;
      const p = this.peds[Math.floor(Math.random() * this.peds.length)];
      if (!p.req) p.req = makeRequest();
    }
    /* park visitors follow the parks */
    for (const b of s.b) {
      const B = BUILD[b.t];
      if (b.done || !(B.cat === 'park' || B.cat === 'land' || B.cat === 'fun')) continue;
      if (!this.visitors.has(b.uid)) this.visitors.set(b.uid, makeVisitors(b));
      for (const v of this.visitors.get(b.uid)) updateVisitor(v, b, dt);
    }
    for (const k of [...this.visitors.keys()]) if (!s.b.some(b => b.uid === k && !b.done)) this.visitors.delete(k);
  },

  collect(list, t, range) {
    for (const a of this.help) { const p = pos(a); list.push({ k: p.i + p.j - 0.05, f: () => drawCar(a, p, t) }); }
    for (const a of this.cars) { const p = pos(a); if (p.i < range.i0 - 1 || p.i > range.i1 || p.j < range.j0 - 1 || p.j > range.j1) continue; list.push({ k: p.i + p.j - 0.05, f: () => drawCar(a, p) }); }
    for (const a of this.peds) { const p = pos(a); if (p.i < range.i0 - 1 || p.i > range.i1 || p.j < range.j0 - 1 || p.j > range.j1) continue; a.sp = p; list.push({ k: p.i + p.j, f: () => drawPed(a, p, t) }); }
    for (const [uid, vs] of this.visitors) for (const v of vs) { list.push({ k: v.i + v.j + (v.front ? 0.6 : 0), f: () => drawVisitor(v, t) }); }
  },

  bubbles(c, t, bubble) {
    for (const a of this.peds) if (a.req && a.sp) {
      const X = Math.round((a.sp.i - a.sp.j) * 32), Y = Math.round((a.sp.i + a.sp.j) * 16);
      bubble(c, X, Y - 34, a.req.gift ? '🎁' : '❗', t, a.id, 'good');
    }
  },

  /* what is under a tap (screen pixel in world space) */
  hit(wx, wy) {
    let best = null, bd = 1e9;
    const all = [...this.peds.filter(a => a.sp).map(a => ({ a, X: (a.sp.i - a.sp.j) * 32, Y: (a.sp.i + a.sp.j) * 16 })), ...[...this.visitors.values()].flat().map(v => ({ a: v, X: (v.i - v.j) * 32, Y: (v.i + v.j) * 16 }))];
    for (const o of all) {
      const dx = wx - o.X, dy = wy - (o.Y - 10);
      if (Math.abs(dx) < 9 && Math.abs(dy) < 16) { const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = o.a; } }
    }
    for (const o of this.peds) if (o.req && o.sp) { const X = (o.sp.i - o.sp.j) * 32, Y = (o.sp.i + o.sp.j) * 16 - 34; if (Math.abs(wx - X) < 11 && Math.abs(wy - Y) < 12) return o; }
    return best;
  },
  reset() { this.cars = []; this.peds = []; this.help = []; this.visitors.clear(); },
};

function makeRequest() {
  const pool = unlockedItems();
  if (Math.random() < 0.3 || !pool.length) return { gift: true, coins: 40 + Math.floor(Math.random() * 12) * W.s.level * 5 };
  const it = pool[Math.floor(Math.random() * pool.length)], n = 1 + Math.floor(Math.random() * 2);
  return { item: it.id, n, coins: Math.round(it.value * n * 1.6 + 30), xp: Math.round(it.value * n / 8 + 6) };
}

function spawn(kind, roads) {
  const k = roads[Math.floor(Math.random() * roads.length)], i = k % MAP, j = Math.floor(k / MAP);
  const opts = [0, 1, 2, 3].filter(d => isRoad(i + DX[d], j + DY[d]));
  const din = opts.length ? opts[Math.floor(Math.random() * opts.length)] : 0;
  const a = { kind, i, j, din, dout: din, t: Math.random(), id: Math.floor(Math.random() * 1e6), dist: 0, side: Math.random() < 0.5 ? 1 : -1 };
  if (kind === 'car') {
    const s = W.s, r = Math.random();
    a.type = r < 0.62 ? Math.floor(Math.random() * 6) : r < 0.72 ? 6 : r < 0.84 ? 7 + Math.floor(Math.random() * 2) : r < 0.92 ? 9 : 10;
    if (Math.random() < 0.08) { const sv = [['police', 11], ['fire', 12], ['clinic', 13]].filter(([t]) => s.b.some(b => b.t === t && !b.done)); if (sv.length) a.type = sv[Math.floor(Math.random() * sv.length)][1]; }
    a.speed = 0.9 + Math.random() * 0.5;
  } else {
    a.speed = 0.32 + Math.random() * 0.16;
    a.p = citizen(a.id);
    if (a.p.age < 35 && Math.random() < 0.25) { a.jog = true; a.speed *= 2.1; }
  }
  a.dout = nextDir(a, i, j, din);
  return a;
}
const dirTo = (p, q) => q[0] > p[0] ? 1 : q[0] < p[0] ? 3 : q[1] > p[1] ? 2 : 0;
/* the shortest way by road from a start (a building's doorstep, or where the highway comes in) to a home */
function route(from, b) {
  const B = BUILD[b.t], goal = new Set();
  for (let x = -1; x <= B.w; x++) for (let y = -1; y <= B.d; y++) if ((x === -1 || x === B.w) !== (y === -1 || y === B.d) && isRoad(b.i + x, b.j + y)) goal.add(idx(b.i + x, b.j + y));
  if (!goal.size) return null;
  let starts = [];
  if (from) { const F = BUILD[from.t]; for (let x = -1; x <= F.w; x++) for (let y = -1; y <= F.d; y++) if (isRoad(from.i + x, from.j + y)) starts.push([from.i + x, from.j + y]); }
  /* help from the next town comes in on the highway, from the point nearest the home */
  if (!starts.length) { let best = 1e9; for (let j = 0; j < MAP; j++) if (W.s.road[idx(HWY_I, j)] === 2) { const d = Math.hypot(HWY_I - b.i, j - b.j); if (d < best) { best = d; starts = [[HWY_I, j]]; } } }
  const prev = new Map(), q = [];
  for (const s of starts) { prev.set(idx(s[0], s[1]), -1); q.push(s); }
  for (let h = 0; h < q.length; h++) {
    const [i, j] = q[h], k = idx(i, j);
    if (goal.has(k)) { const path = []; let c = k; while (c !== -1) { path.push([c % MAP, Math.floor(c / MAP)]); c = prev.get(c); } return path.reverse(); }
    for (let d = 0; d < 4; d++) { const x = i + DX[d], y = j + DY[d], kk = idx(x, y); if (isRoad(x, y) && !prev.has(kk)) { prev.set(kk, k); q.push([x, y]); } }
  }
  return null;
}
function nextDir(a, i, j, din) {
  if (a.path) { const nx = a.path[a.pi + 1]; return nx ? dirTo([i, j], nx) : din; }
  const back = (din + 2) % 4;
  let opts = [0, 1, 2, 3].filter(d => d !== back && isRoad(i + DX[d], j + DY[d]));
  if (!opts.length) opts = isRoad(i + DX[back], j + DY[back]) ? [back] : [];
  if (!opts.length) return din;
  /* cars tend to keep going straight */
  if (a.kind === 'car' && opts.includes(din) && Math.random() < 0.6) return din;
  return opts[Math.floor(Math.random() * opts.length)];
}
function step(a, dt) {
  if (!isRoad(a.i, a.j)) { a.gone = true; return; }
  if (a.wait > 0) { a.wait -= dt; return; }
  /* cars keep their distance from the car ahead in the same tile and lane */
  if (a.kind === 'car') for (const o of Agents.cars) if (o !== a && o.i === a.i && o.j === a.j && o.din === a.din && o.t > a.t && o.t - a.t < 0.45) return;
  if (a.path && a.pi >= a.path.length - 1 && a.t >= 0.5) {
    /* there: park with the lights going, then hand over and drive on like anyone else */
    if (!a.parked) { a.parked = true; a.wait = 2.6; return; }
    if (a.onArrive) { const f = a.onArrive; a.onArrive = null; f(); }
    a.path = null; a.siren = false; a.speed = 1.2; a.parked = false; a.dout = nextDir(a, a.i, a.j, a.din);
    setTimeout(() => { a.gone = true; }, 9000);
    return;
  }
  const v = a.speed * dt;
  a.t += v; a.dist += v;
  while (a.t >= 1) {
    a.t -= 1;
    if (a.path) a.pi++;
    const ni = a.i + DX[a.dout], nj = a.j + DY[a.dout];
    if (!isRoad(ni, nj)) { a.gone = true; return; }
    if (a.kind === 'ped' && a.dout === (a.din + 2) % 4) a.side = -a.side;
    a.i = ni; a.j = nj; a.din = a.dout; a.dout = nextDir(a, ni, nj, a.din);
    if (a.kind === 'ped' && Math.random() < 0.04) a.wait = 1 + Math.random() * 3;
  }
}
/* where an agent is, in tile units: a curve from where it came in, past the middle, to where it leaves */
function pos(a) {
  const lane = a.kind === 'car' ? 0.16 : 0.38 * a.side;
  const lat = d => [-DY[d] * lane, DX[d] * lane];
  const li = lat(a.din), lo = lat(a.dout);
  const E = [0.5 - DX[a.din] * 0.5 + li[0], 0.5 - DY[a.din] * 0.5 + li[1]];
  const X = [0.5 + DX[a.dout] * 0.5 + lo[0], 0.5 + DY[a.dout] * 0.5 + lo[1]];
  let C;
  if (a.din === a.dout) C = [(E[0] + X[0]) / 2, (E[1] + X[1]) / 2];
  else if (a.dout === (a.din + 2) % 4) C = [0.5 + DX[a.din] * 0.2 + (li[0] + lo[0]) / 2, 0.5 + DY[a.din] * 0.2 + (li[1] + lo[1]) / 2];
  else C = [0.5 + li[0] + lo[0], 0.5 + li[1] + lo[1]];
  const t = a.t, u = 1 - t;
  const x = u * u * E[0] + 2 * u * t * C[0] + t * t * X[0], y = u * u * E[1] + 2 * u * t * C[1] + t * t * X[1];
  const dx = 2 * u * (C[0] - E[0]) + 2 * t * (X[0] - C[0]), dy = 2 * u * (C[1] - E[1]) + 2 * t * (X[1] - C[1]);
  return { i: a.i + x, j: a.j + y, dx, dy };
}
function drawCar(a, p, t) {
  const d = Math.abs(p.dx) > Math.abs(p.dy) ? (p.dx > 0 ? 1 : 3) : (p.dy > 0 ? 2 : 0);
  const key = `car${a.type}${CARKEY[d]}`, s = A.meta.s[key]; if (!s) return;
  const U = p.i * 32, V = p.j * 32, X = Math.round(U - V), Y = Math.round((U + V) / 2 - 16);
  R.ctx.drawImage(A.blend, s[0], s[1], s[2], s[3], X - s[4], Y - s[5], s[2], s[3]);
  if (a.siren) {
    /* flashing lights: red/blue, a glow on the road */
    const c = R.ctx, on = Math.floor((t || performance.now()) / 160) % 2;
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = on ? 'rgba(255,60,60,0.55)' : (a.type === 11 ? 'rgba(80,120,255,0.6)' : 'rgba(255,200,80,0.45)');
    c.beginPath(); c.ellipse(X, Y + 12, 11, 6, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = on ? '#ff6a6a' : '#8ab0ff'; c.fillRect(X - 1, Y + 1 - (a.type === 11 ? 0 : 3), 3, 2);
    c.globalCompositeOperation = 'source-over';
  }
  /* headlights at night */
  if (R.night > 0.4) {
    const c = R.ctx, fx = X + (DX[d] - DY[d]) * 9, fy = Y + 16 + (DX[d] + DY[d]) * 4.5;
    c.globalCompositeOperation = 'lighter'; c.fillStyle = `rgba(255,230,160,${0.16 * R.night})`;
    c.beginPath(); c.ellipse(Math.round(fx + (DX[d] - DY[d]) * 6), Math.round(fy + (DX[d] + DY[d]) * 3), 9, 5, 0, 0, Math.PI * 2); c.fill();
    c.globalCompositeOperation = 'source-over';
  }
}
/* the sheet frame for an animation; mirrored for the two directions the bake didn't draw */
function personFrame(anim, dx, dy, k) {
  let dir = 'se', flip = false;
  if (Math.abs(dx) >= Math.abs(dy)) { if (dx > 0) dir = 'se'; else { dir = 'ne'; flip = true; } }
  else { if (dy > 0) { dir = 'se'; flip = true; } else dir = 'ne'; }
  let list = A.pmeta.anims[anim + '_' + dir];
  if (!list) { list = A.pmeta.anims[anim + '_se']; }
  return { f: list[Math.floor(k) % list.length], flip };
}
function blitPerson(look, f, flip, X, Y) {
  const sh = personSheet(look), M = A.pmeta, c = R.ctx;
  const sx = f * M.fw;
  X = Math.round(X); Y = Math.round(Y);
  if (flip) { c.save(); c.translate(X * 2, 0); c.scale(-1, 1); }
  c.drawImage(sh.day, sx, 0, M.fw, M.fh, X - M.fw / 2, Y - M.foot, M.fw, M.fh);
  if (R.night > 0.02) { c.globalAlpha = R.night; c.drawImage(sh.night, sx, 0, M.fw, M.fh, X - M.fw / 2, Y - M.foot, M.fw, M.fh); c.globalAlpha = 1; }
  if (flip) c.restore();
}
function shadow(X, Y) { const c = R.ctx; c.fillStyle = 'rgba(20,24,54,0.28)'; c.fillRect(Math.round(X) - 4, Math.round(Y) - 1, 8, 2); c.fillRect(Math.round(X) - 3, Math.round(Y) - 2, 6, 4); }
function drawPed(a, p, t) {
  const X = (p.i - p.j) * 32, Y = (p.i + p.j) * 16;
  shadow(X, Y);
  const anim = a.wait > 0 ? 'idle' : a.jog ? 'jog' : 'walk';
  const k = a.wait > 0 ? t / 300 : a.dist * (a.jog ? 9 : 14);
  const { f, flip } = personFrame(anim, p.dx * 1.0001 + 1e-6, p.dy, k);
  blitPerson(a.p.look, f, flip, X, Y);
}

/* park visitors: standing, chatting, cheering; on a court, a pickup game */
function makeVisitors(b) {
  const B = BUILD[b.t], vs = [], r = srand(b.uid * 31 + 5);
  const n = b.t === 'court' ? 4 : b.t === 'arena' ? 6 : B.w === 1 ? 1 + Math.floor(r() * 2) : 3;
  for (let k = 0; k < n; k++) {
    const v = { b, id: 500000 + b.uid * 10 + k, i: b.i + 0.2 + r() * (B.w - 0.4), j: b.j + 0.2 + r() * (B.d - 0.4), anim: ['idle', 'talk', 'cheer', 'idle'][Math.floor(r() * 4)], dir: r() < 0.5 ? [1, 0.01] : [-0.01, -1], ph: r() * 10, front: false };
    if (b.t === 'court') { v.player = true; v.anim = 'jog'; v.tx = v.i; v.tj = v.j; v.team = k % 2; }
    if (b.t === 'cinema') { v.i = b.i + 0.5 + k * 0.45; v.j = b.j + B.d - 0.1; v.front = true; v.anim = k === 0 ? 'talk' : 'idle'; v.dir = [-0.01, -1]; }
    if (b.t === 'arena') { v.i = b.i + 1 + r() * 1.5; v.j = b.j + B.d - 0.15 - r() * 0.3; v.front = true; v.anim = r() < 0.6 ? 'cheer' : 'idle'; }
    if (b.t === 'plaza') { const a = k / n * Math.PI * 2; v.i = b.i + 1 + Math.cos(a) * 0.72; v.j = b.j + 1 + Math.sin(a) * 0.72; v.dir = [-Math.cos(a), -Math.sin(a)]; }
    if (b.t === 'pond') { v.i = b.i + 0.35 + k * 0.5; v.j = b.j + 1.85; }
    v.p = citizen(v.id);
    vs.push(v);
  }
  if (b.t === 'court') vs.ball = { i: b.i + 1, j: b.j + 1, z: 0, vz: 0, owner: 0 };
  return vs;
}
function updateVisitor(v, b, dt) {
  if (!v.player) return;
  const dx = v.tx - v.i, dy = v.tj - v.j, d = Math.hypot(dx, dy);
  if (d < 0.05) {
    if (Math.random() < 0.02) { v.anim = 'jump'; v.jt = 0.8; }
    if (v.jt > 0) { v.jt -= dt; if (v.jt <= 0) v.anim = 'jog'; }
    else if (Math.random() < 0.03) { v.tx = b.i + 0.3 + Math.random() * 1.4; v.tj = b.j + 0.45 + Math.random() * 1.1; }
    v.moving = false;
  } else { const s = Math.min(d, 0.9 * dt); v.i += dx / d * s; v.j += dy / d * s; v.dir = [dx, dy]; v.moving = true; v.dist = (v.dist || 0) + s; }
}
function drawVisitor(v, t) {
  const X = (v.i - v.j) * 32, Y = (v.i + v.j) * 16;
  shadow(X, Y);
  let anim = v.anim, k = t / 160 + v.ph;
  if (v.player && !v.moving && v.anim === 'jog') anim = 'idle';
  if (v.player && v.moving) k = v.dist * 14;
  if (anim === 'talk' || anim === 'idle') k = t / 380 + v.ph;
  const { f, flip } = personFrame(anim, v.dir[0], v.dir[1], k);
  let lift = anim === 'jump' ? Math.round(Math.sin(Math.max(0, v.jt || 0) / 0.8 * Math.PI) * 6) : 0;
  blitPerson(v.p.look, f, flip, X, Y - lift);
  /* the ball: dribbled, or up toward the rim */
  if (v.player && v.b.t === 'court' && v.id % 10 === 0) {
    const c = R.ctx, bounce = anim === 'jump' ? -16 - lift : -Math.abs(Math.sin(t / 140)) * 7 - 1;
    const bx = Math.round(X + (flip ? -4 : 4)), by = Math.round(Y + bounce);
    c.fillStyle = '#2a1a14'; c.fillRect(bx - 2, by - 1, 5, 3); c.fillRect(bx - 1, by - 2, 3, 5);
    c.fillStyle = '#f07a2a'; c.fillRect(bx - 1, by - 1, 3, 3);
  }
}
