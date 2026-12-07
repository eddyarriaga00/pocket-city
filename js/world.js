/* The city: the land, what is built on it, and the simulation (roads to the highway, power, water, sewage, services,
   happiness, population, taxes, factories, shops, home upgrades, orders, the trade depot), saved on the device. */
import { MAP, BLOCK, BUILD, ITEMS, RAW, SPECS, specBoost, INCIDENTS, HOME_POP, HOME_NEED, HOME_MAX, LEVEL_XP, levelReward, FACTORY_SLOTS, FACTORY_UPGRADE, SHOP_SLOTS, SHOP_SLOT_COST, STORAGE_START, STORAGE_STEP, storageUpgradeCost, landCost } from './data.js';

export const SAVE_KEY = 'pocketcity.v1';
export const now = () => Date.now();
const N = MAP * MAP;
export const W = { s: null, derived: null, events: [], listeners: new Set(), groundVer: 1 };
/* the ground changed (roads, land): the renderer redraws its cache */
export const touchGround = () => { W.groundVer++; };
export const emit = (type, data) => { for (const f of W.listeners) f(type, data); };

/* terrain: 0 water, 1 grass, 2 sand. deco: 0 none, 1-4 trees, 5-7 pines, 8 bush, 9-10 rocks */
export const idx = (i, j) => j * MAP + i;
export const inMap = (i, j) => i >= 0 && j >= 0 && i < MAP && j < MAP;
const blockOf = (i, j) => Math.floor(j / BLOCK) * (MAP / BLOCK) + Math.floor(i / BLOCK);
export const HWY_I = 23;

function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
function noise2(seed) {
  const r = rng(seed), G = [];
  for (let k = 0; k < 256; k++) G.push(r());
  const h = (x, y) => G[(x * 31 + y * 17 + (x ^ y) * 7) & 255];
  return (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1); return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy; };
}

export function newCity(seed = (Math.random() * 1e9) | 0, mayor = null, name = 'Pocket City') {
  const terrain = new Array(N).fill(1), deco = new Array(N).fill(0), road = new Array(N).fill(0);
  const nz = noise2(seed), nz2 = noise2(seed + 7), r = rng(seed + 3);
  const c = MAP / 2 - 0.5;
  for (let j = 0; j < MAP; j++) for (let i = 0; i < MAP; i++) {
    const d = Math.hypot(i - c, j - c) / (MAP / 2), n = nz(i / 6, j / 6) * 0.5 + nz(i / 3, j / 3) * 0.25;
    const v = d + n * 0.35;
    const k = idx(i, j);
    if (v > 1.0) terrain[k] = 0; else if (v > 0.93) terrain[k] = 2;
    /* a lake in the north-east */
    if (Math.hypot(i - 34, j - 12) < 3.2 + nz2(i / 2, j / 2) * 1.5) terrain[k] = 0;
  }
  for (let j = 0; j < MAP; j++) for (let i = 0; i < MAP; i++) {   // beaches around the lake too
    const k = idx(i, j); if (terrain[k] !== 1) continue;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (inMap(i + a, j + b) && terrain[idx(i + a, j + b)] === 0 && r() < 0.7) terrain[k] = 2;
  }
  /* forests and rocks, thinner in the middle */
  for (let j = 0; j < MAP; j++) for (let i = 0; i < MAP; i++) {
    const k = idx(i, j); if (terrain[k] !== 1) continue;
    const mid = i >= 16 && i < 32 && j >= 16 && j < 32;
    const f = nz2(i / 4, j / 4);
    if (f > (mid ? 0.82 : 0.58) && r() < 0.8) deco[k] = f > 0.72 && !mid ? 5 + Math.floor(r() * 3) : 1 + Math.floor(r() * 4);
    else if (r() < (mid ? 0.015 : 0.04)) deco[k] = r() < 0.3 ? 9 + Math.floor(r() * 2) : 8;
  }
  /* the highway: in from the south-west shore, up to the middle */
  for (let j = 24; j < MAP; j++) { const k = idx(HWY_I, j); road[k] = 2; deco[k] = 0; if (terrain[k] === 0) terrain[k] = 3; }
  const unlocked = new Array((MAP / BLOCK) ** 2).fill(0);
  for (const b of [[2, 2], [3, 2], [2, 3], [3, 3]]) unlocked[b[1] * (MAP / BLOCK) + b[0]] = 1;
  const s = {
    v: 1, seed, name, created: now(), t: now(),
    terrain, deco, road, unlocked, landBought: 0,
    b: [], uid: 1,
    coins: 5000, gems: 10, xp: 0, level: 1,
    items: { metal: 4, wood: 4 }, cap: STORAGE_START, storeUps: 0,
    tax: 0, taxT: now(),
    orders: [], ordersNext: now(), market: [], marketSlots: 4,
    mayor: mayor || { style: 1, skin: '#d29e74', hair: '#1d1612', shirt: '#3866c8', pants: '#20232a', shoe: '#f4f4f0', sock: '#f2f2ee', sleeves: 2, legs: 1, beard: false },
    tut: 0, stats: { built: 0, upgrades: 0, orders: 0, made: 0, earned: 0, sold: 0 }, ach: {}, settings: { music: true, sfx: true, names: true },
  };
  W.s = s;
  /* City Hall and the storage yard stand by the highway */
  for (const [t, i, j] of [['cityhall', 21, 26], ['storage', 24, 28]]) { const bb = place(t, i, j, true); bb.done = 0; }
  for (let k = 0; k < 3; k++) newOrder();
  touchGround(); refresh();
  return s;
}

/* ---------- the grid ---------- */
export let grid = new Int32Array(N);       // building uid per tile, 0 for none
export function rebuildGrid() {
  grid = new Int32Array(N);
  for (const b of W.s.b) { const B = BUILD[b.t]; for (let y = 0; y < B.d; y++) for (let x = 0; x < B.w; x++) grid[idx(b.i + x, b.j + y)] = b.uid; }
}
export const byUid = uid => W.s.b.find(b => b.uid === uid);
export const unlockedAt = (i, j) => inMap(i, j) && !!W.s.unlocked[blockOf(i, j)];
export const count = t => W.s.b.filter(b => b.t === t).length;
export function costOf(t) {
  const B = BUILD[t];
  return Math.round(B.cost * Math.pow(B.grow || 1, count(t)) / 10) * 10;
}
export function maxOf(t) {
  const B = BUILD[t];
  if (B.maxBy) { let m = 0; for (const [lvl, n] of B.maxBy) if (W.s.level >= lvl) m = n; return m; }
  return B.max || 999;
}
/* can type t go with its top corner at (i, j)? ignore: a building being moved */
export function canPlace(t, i, j, ignore = 0) {
  const B = BUILD[t];
  for (let y = 0; y < B.d; y++) for (let x = 0; x < B.w; x++) {
    const a = i + x, b = j + y;
    if (!inMap(a, b) || !unlockedAt(a, b)) return 'locked';
    const k = idx(a, b);
    if (W.s.terrain[k] === 0 || W.s.terrain[k] === 3) return 'water';
    if (B.on === 'sand' && W.s.terrain[k] !== 2) return 'sand';
    if (W.s.road[k]) return 'road';
    if (grid[k] && grid[k] !== ignore) return 'taken';
  }
  return '';
}
export function place(t, i, j, free = false) {
  const B = BUILD[t], s = W.s;
  const b = { uid: s.uid++, t, i, j, lvl: 1, v: Math.floor(Math.random() * 4), done: now() + buildTime(t) * 1000, doneSpan: buildTime(t) * 1000, q: [] };
  for (let y = 0; y < B.d; y++) for (let x = 0; x < B.w; x++) { const k = idx(i + x, j + y); s.deco[k] = 0; }
  s.b.push(b);
  rebuildGrid();
  if (t === 'home') b.need = homeNeeds(b);
  return b;
}
export const buildTime = t => ({ home: 6, road: 0, park: 4, statue: 20, arena: 90, ferris: 60, hospital: 45 }[t] ?? (BUILD[t].w >= 2 ? 15 : 8));
export function build(t, i, j) {
  const s = W.s, c = costOf(t);
  if (s.coins < c) return 'coins';
  const why = canPlace(t, i, j); if (why) return why;
  s.coins -= c;
  const b = place(t, i, j);
  addXP(Math.max(2, Math.round(c / 60)));
  s.stats.built++;
  refresh(); save();
  emit('built', b);
  return b;
}
export function moveBuilding(b, i, j) {
  if (canPlace(b.t, i, j, b.uid)) return false;
  b.i = i; b.j = j; rebuildGrid(); refresh(); save(); return true;
}
export function demolish(b) {
  const s = W.s;
  if (BUILD[b.t].cat === 'civic' && b.t !== 'market') return false;
  s.b = s.b.filter(x => x !== b);
  rebuildGrid(); refresh(); save();
  return true;
}

/* parks, the beach and landmarks are fine without a road; everything else needs one to the highway */
export const needsRoad = t => { const c = BUILD[t].cat; return c !== 'park' && c !== 'land'; };

/* ---------- roads ---------- */
export const isRoad = (i, j) => inMap(i, j) && W.s.road[idx(i, j)] > 0;
export function roadMask(i, j) { return (isRoad(i, j - 1) ? 1 : 0) | (isRoad(i + 1, j) ? 2 : 0) | (isRoad(i, j + 1) ? 4 : 0) | (isRoad(i - 1, j) ? 8 : 0); }
export function canRoad(i, j) {
  if (!inMap(i, j) || !unlockedAt(i, j)) return false;
  const k = idx(i, j);
  return !W.s.road[k] && W.s.terrain[k] !== 0 && W.s.terrain[k] !== 3 && !grid[k];
}
export function buildRoads(tiles) {
  const s = W.s, ok = tiles.filter(([i, j]) => canRoad(i, j));
  const c = ok.length * BUILD.road.cost;
  if (!ok.length) return 0;
  if (s.coins < c) return -1;
  s.coins -= c;
  for (const [i, j] of ok) { const k = idx(i, j); s.road[k] = 1; s.deco[k] = 0; }
  touchGround();
  addXP(Math.ceil(ok.length / 2));
  refresh(); save();
  return ok.length;
}
export function removeRoad(i, j) { const k = idx(i, j); if (W.s.road[k] !== 1) return false; W.s.road[k] = 0; touchGround(); refresh(); save(); return true; }
export function clearDeco(i, j) { const k = idx(i, j); if (!W.s.deco[k] || W.s.coins < 20) return false; W.s.deco[k] = 0; W.s.coins -= 20; addXP(1); save(); return true; }

/* ---------- land ---------- */
export function landOffer(bi, bj) {
  const nb = MAP / BLOCK; if (bi < 0 || bj < 0 || bi >= nb || bj >= nb || W.s.unlocked[bj * nb + bi]) return null;
  const next = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => { const x = bi + a, y = bj + b; return x >= 0 && y >= 0 && x < nb && y < nb && W.s.unlocked[y * nb + x]; });
  if (!next) return null;
  let land = 0; for (let y = 0; y < BLOCK; y++) for (let x = 0; x < BLOCK; x++) if (W.s.terrain[idx(bi * BLOCK + x, bj * BLOCK + y)] !== 0) land++;
  if (land < 6) return null;
  return { bi, bj, ...landCost(W.s.landBought) };
}
export function buyLand(o) {
  const s = W.s; if (s.coins < o.coins || s.level < o.lvl) return false;
  s.coins -= o.coins; s.unlocked[o.bj * (MAP / BLOCK) + o.bi] = 1; s.landBought++; touchGround();
  addXP(25 + s.landBought * 10); refresh(); save(); return true;
}

/* ---------- XP, coins, items ---------- */
export function addXP(n) {
  const s = W.s; s.xp += n;
  while (s.level < LEVEL_XP.length - 1 && s.xp >= LEVEL_XP[s.level + 1]) {
    s.level++;
    const r = levelReward(s.level); s.coins += r.coins; s.gems += r.gems;
    emit('levelup', { level: s.level, reward: r });
  }
}
export const stored = () => Object.values(W.s.items).reduce((a, b) => a + b, 0);
export const has = (id, n = 1) => (W.s.items[id] || 0) >= n;
export const give = (id, n = 1) => { W.s.items[id] = (W.s.items[id] || 0) + n; };
export const take = (id, n = 1) => { W.s.items[id] = (W.s.items[id] || 0) - n; if (W.s.items[id] <= 0) delete W.s.items[id]; };
export const hasAll = needs => Object.entries(needs).every(([id, n]) => has(id, n));
export const unlockedItems = () => Object.values(ITEMS).filter(it => it.lvl <= W.s.level && (it.at === 'factory' || W.s.b.some(b => b.t === it.at && !b.done)));

/* ---------- making things ---------- */
export function slotsOf(b) { return b.t === 'factory' ? FACTORY_SLOTS[b.lvl] : SHOP_SLOTS + (b.extra || 0); }
export function startMaking(b, item) {
  const it = ITEMS[item], s = W.s;
  if (b.q.length >= slotsOf(b)) return 'full';
  if (it.needs && !hasAll(it.needs)) return 'missing';
  if (it.needs) for (const [id, n] of Object.entries(it.needs)) take(id, n);
  const t = now();
  if (b.t === 'factory') b.q.push({ item, start: t, end: t + it.time * 1000 });
  else { const last = b.q.length ? b.q[b.q.length - 1].end : t; const st = Math.max(t, last); b.q.push({ item, start: st, end: st + it.time * 1000 }); }
  save();
  return '';
}
export const readyOf = b => b.q.filter(x => x.end <= now());
export function collect(b) {
  const ready = readyOf(b); let got = 0;
  for (const x of ready) {
    if (stored() >= W.s.cap) { emit('full'); break; }
    give(x.item); got++; b.q.splice(b.q.indexOf(x), 1);
    addXP(Math.max(1, Math.round(ITEMS[x.item].value / 40))); W.s.stats.made++; W.s.stats['m_' + x.item] = (W.s.stats['m_' + x.item] || 0) + 1;
    emit('collected', { b, item: x.item });
  }
  if (got) save();
  return got;
}
export function speedUpCost(ms) { return Math.max(1, Math.ceil(ms / 1000 / 90)); }
export function speedUp(b) {
  const t = now();
  if (b.done > t) { const c = speedUpCost(b.done - t); if (W.s.gems < c) return false; W.s.gems -= c; b.done = t; refresh(); save(); return true; }
  const run = b.q.filter(x => x.end > t); if (!run.length) return false;
  const c = speedUpCost(Math.max(...run.map(x => x.end - t)));
  if (W.s.gems < c) return false;
  W.s.gems -= c; for (const x of run) { x.start = t - 1; x.end = t; } save(); return true;
}
export function upgradeFactory(b) {
  const u = FACTORY_UPGRADE[b.lvl]; if (!u || W.s.coins < u.coins || W.s.level < u.lvl) return false;
  W.s.coins -= u.coins; b.lvl++; b.doneSpan = 20000; b.done = now() + 20000; addXP(30 * b.lvl); refresh(); save(); return true;
}
export function addShopSlot(b) {
  const n = (b.extra || 0) + SHOP_SLOTS + 1, c = SHOP_SLOT_COST[n - 1] || 0;
  if (!c || W.s.coins < c) return false; W.s.coins -= c; b.extra = (b.extra || 0) + 1; save(); return true;
}
export function upgradeStorage() {
  const c = storageUpgradeCost(W.s.storeUps); if (W.s.coins < c) return false;
  W.s.coins -= c; W.s.storeUps++; W.s.cap += STORAGE_STEP; addXP(10 + W.s.storeUps * 3); save(); return true;
}
export function sellToCity(id, n) {
  if (!has(id, n)) return false; take(id, n); const c = Math.max(1, Math.round(ITEMS[id].value * 0.4)) * n; W.s.coins += c; W.s.stats.earned += c; save(); return c;
}

/* ---------- homes ---------- */
function pickItems(level, n, rnd = Math.random) {
  const pool = unlockedItems().filter(it => it.lvl <= Math.max(1, W.s.level));
  const made = pool.filter(it => it.at !== 'factory');
  /* early on raw materials; later mostly made goods */
  const src = made.length >= 2 && level >= 2 ? made : pool;
  const out = {};
  const ids = src.map(it => it.id).sort(() => rnd() - 0.5).slice(0, n);
  for (const id of ids) { const it = ITEMS[id]; out[id] = Math.max(1, Math.min(4, Math.round((level + 1) * 30 / Math.max(20, it.value) + rnd()))); }
  return out;
}
export function homeNeeds(b) { return pickItems(b.lvl, Math.min(4, 1 + Math.ceil(b.lvl / 2))); }
export function canUpgradeHome(b) { return b.t === 'home' && b.lvl < HOME_MAX && !b.done && b.need && hasAll(b.need); }
export function upgradeHome(b) {
  if (!canUpgradeHome(b)) return false;
  let val = 0;
  for (const [id, n] of Object.entries(b.need)) { take(id, n); val += ITEMS[id].value * n; }
  b.lvl++; b.doneSpan = (8 + b.lvl * 4) * 1000; b.done = now() + b.doneSpan;
  const coins = Math.round(val * 0.6 + 50 * b.lvl), xp = Math.round(val / 12 + 10);
  W.s.coins += coins; W.s.stats.earned += coins; addXP(xp); W.s.stats.upgrades++;
  b.need = b.lvl < HOME_MAX ? homeNeeds(b) : null;
  refresh(); save();
  emit('upgraded', { b, coins, xp });
  return { coins, xp };
}
export function rerollNeeds(b) { if (W.s.gems < 1) return false; W.s.gems -= 1; b.need = homeNeeds(b); save(); return true; }

/* ---------- orders: trucks wanting goods ---------- */
export function newOrder() {
  const s = W.s, lvl = s.level, items = pickItems(Math.min(6, 1 + Math.floor(lvl / 3)), Math.min(3, 1 + Math.floor(Math.random() * Math.min(3, 1 + lvl / 3))));
  let val = 0; for (const [id, n] of Object.entries(items)) val += ITEMS[id].value * n;
  s.orders.push({ id: s.uid++, items, coins: Math.round(val * 1.25 + 20), xp: Math.round(val / 10 + 5), gems: Math.random() < 0.08 ? 1 : 0, wait: 0 });
}
export function fillOrder(o) {
  const s = W.s; if (!hasAll(o.items)) return false;
  for (const [id, n] of Object.entries(o.items)) take(id, n);
  s.coins += o.coins; s.gems += o.gems; addXP(o.xp); s.stats.orders++; s.stats.earned += o.coins;
  o.wait = now() + 25000; o.done = true; save(); emit('order', o); return true;
}
export function skipOrder(o) { o.wait = now() + 60000; o.done = true; save(); }
function tickOrders() {
  const s = W.s, want = Math.min(6, 3 + Math.floor(s.level / 5));
  for (const o of s.orders) if (o.done && o.wait <= now()) { s.orders.splice(s.orders.indexOf(o), 1); newOrder(); }
  while (s.orders.length < want) newOrder();
}

/* ---------- the trade depot ---------- */
export function listForSale(id, n, price) {
  const s = W.s; if (s.market.length >= s.marketSlots || !has(id, n)) return false;
  take(id, n); s.market.push({ id: s.uid++, item: id, n, price, end: now() + (20 + Math.random() * 70) * 1000 * Math.max(0.6, price / (ITEMS[id].value * n))**2 });
  save(); return true;
}
export function collectSale(x) { if (x.end > now()) return false; W.s.coins += x.price; W.s.stats.sold++; W.s.stats.earned += x.price; W.s.market.splice(W.s.market.indexOf(x), 1); addXP(Math.round(x.price / 80) + 1); save(); return x.price; }
export function cancelSale(x) { give(x.item, x.n); W.s.market.splice(W.s.market.indexOf(x), 1); save(); }

/* ---------- the simulation ---------- */
/* derived state: what is connected, utilities, coverage, happiness, population */
export function refresh() {
  const s = W.s, t = now();
  if (!grid || grid.length !== N) rebuildGrid();
  /* roads reached from the highway */
  const conn = new Uint8Array(N), q = [];
  for (let j = 0; j < MAP; j++) for (let i = 0; i < MAP; i++) if (s.road[idx(i, j)] === 2) { conn[idx(i, j)] = 1; q.push([i, j]); }
  while (q.length) { const [i, j] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, y = j + b; if (isRoad(x, y) && !conn[idx(x, y)]) { conn[idx(x, y)] = 1; q.push([x, y]); } } }
  const D = { conn, power: [0, 0], water: [0, 0], sewer: [0, 0], pop: 0, happy: 0, homes: 0, issues: {}, taxRate: 0, maxPop: 0 };
  for (const b of s.b) {
    const B = BUILD[b.t];
    let on = false;
    for (let x = -1; x <= B.w && !on; x++) for (let y = -1; y <= B.d && !on; y++) {
      if ((x === -1 || x === B.w) === (y === -1 || y === B.d)) continue;   // the ring around, not the corners
      const a = b.i + x, c = b.j + y; if (inMap(a, c) && conn[idx(a, c)]) on = true;
    }
    b.road = on;
    b.cx = b.i + B.w / 2; b.cy = b.j + B.d / 2;
    if (b.done && b.done <= t) { b.done = 0; emit('finished', b); }
  }
  const live = s.b.filter(b => !b.done && b.road);
  for (const b of live) { const B = BUILD[b.t]; if (B.power) D.power[0] += B.power; if (B.water) D.water[0] += B.water; if (B.sewer) D.sewer[0] += B.sewer; }
  const homes = s.b.filter(b => b.t === 'home').sort((a, b) => a.uid - b.uid);
  /* timed boosts from events */
  let buffHappy = 0, buffTax = 1; for (const f of s.buffs || []) if (f.until > t) { if (f.k === 'happy') buffHappy += f.v; else if (f.k === 'tax') buffTax *= f.v; }
  const left = { power: D.power[0], water: D.water[0], sewer: D.sewer[0] };
  const providers = live.filter(b => BUILD[b.t].r);
  const smoggers = s.b.filter(b => BUILD[b.t].smog && !b.done);
  for (const h of homes) {
    h.miss = [];
    const lv = h.done ? Math.max(1, h.lvl - 1) : h.lvl;   // an upgrade under way still houses the level below
    const need = HOME_NEED[lv];
    if (!h.road) h.miss.push('road');
    for (const u of ['power', 'water', 'sewer']) { D[u][1] += need; if (left[u] >= need) left[u] -= need; else h.miss.push(u); }
    let happy = 40, svc = {}, sums = {};
    for (const p of providers) {
      const B = BUILD[p.t];
      if (Math.hypot(p.cx - h.cx, p.cy - h.cy) > B.r) continue;
      if (B.cat === 'service') { const key = p.t === 'hospital' ? 'clinic' : p.t; if (!svc[key]) { svc[key] = 1; happy += B.happy; } }
      else { happy += B.happy; if (B.spec) sums[B.spec] = (sums[B.spec] || 0) + B.boost; }
    }
    /* each kind of specialization stacks with diminishing returns */
    let boost = 0; h.spec = {};
    for (const k in sums) { h.spec[k] = specBoost(k, sums[k]); boost += h.spec[k]; }
    h.specSum = sums;
    if (h.inc) { happy -= 15; h.miss.push('inc'); }
    happy = Math.min(happy + buffHappy, 100);
    let smog = 0; for (const f of smoggers) if (Math.hypot(f.cx - h.cx, f.cy - h.cy) <= BUILD[f.t].smog + 1) smog = 1;
    if (smog) { happy -= 25; h.miss.push('smog'); }
    h.svc = svc; h.boost = boost; h.happy = Math.max(0, Math.min(100, happy));
    const ok = h.road && !h.miss.some(m => m === 'power' || m === 'water' || m === 'sewer');
    h.pop = ok && !(h.done && h.lvl === 1) ? Math.round(HOME_POP[lv] * (1 + h.boost / 100) * (h.inc ? 0.5 : 1)) : 0;
    D.pop += h.pop; D.happy += h.happy * h.pop; D.homes++; D.maxPop += Math.round(HOME_POP[lv] * (1 + h.boost / 100));
    for (const m of h.miss) D.issues[m] = (D.issues[m] || 0) + 1;
  }
  D.happy = D.pop ? Math.round(D.happy / D.pop) : 50;
  /* coins a minute: grows a little slower than the population, and happier towns pay more */
  D.taxRate = 0.5 * Math.pow(D.pop, 0.9) * (0.6 + 0.8 * D.happy / 100) * buffTax;
  D.taxCap = Math.max(300, Math.round(D.taxRate * 240));
  W.derived = D;
  return D;
}
let lastTick = 0;
export function tick() {
  const s = W.s, t = now();
  const dt = Math.min(t - (s.taxT || t), 1000 * 3600 * 12) / 60000;
  if (dt > 0) { s.tax = Math.min((s.tax || 0) + W.derived.taxRate * dt, W.derived.taxCap); s.taxT = t; }
  if (t - lastTick > 1000) { lastTick = t; refresh(); tickOrders(); tickIncidents(); }
}
export function collectTax() {
  const s = W.s, c = Math.floor(s.tax);
  if (c < 1) return 0;
  s.coins += c; s.tax -= c; s.stats.earned += c; s.stats.taxN = (s.stats.taxN || 0) + 1; addXP(Math.max(1, Math.round(c / 100))); save();
  return c;
}

/* ---------- incidents ----------
   Now and then a home outside a service's reach has a fire, a break-in or sick residents (only once that service can
   be built). It houses half as many people until help comes: tap it to call help from the next town for a fee, or
   build the service nearby and it is handled for you. */
export const incidentFee = () => 40 + W.s.level * 15;
function tickIncidents() {
  const s = W.s, t = now();
  const kinds = Object.entries(INCIDENTS).filter(([, I]) => s.level >= I.lvl);
  if (!kinds.length) return;
  const homes = s.b.filter(b => b.t === 'home');
  /* a service built in reach takes care of it */
  for (const h of homes) if (h.inc && h.svc && h.svc[INCIDENTS[h.inc.type].svc] && !h.inc.sent) { h.inc.sent = t; emit('dispatch', { b: h, auto: true }); }
  /* help that was sent always arrives in the end (say the app was closed while the truck drove over) */
  for (const h of homes) if (h.inc && h.inc.sent && t - h.inc.sent > 30000) resolveIncident(h);
  const active = homes.filter(h => h.inc).length;
  if (active >= 1 + Math.floor(homes.length / 10) || t < (s.incNext || 0)) return;
  const cands = [];
  for (const h of homes) { if (h.inc || h.done || !h.pop) continue; for (const [k, I] of kinds) if (!h.svc[I.svc]) cands.push([h, k]); }
  if (!cands.length) { s.incNext = t + 60000; return; }
  /* about one every three to six minutes while some homes lack cover */
  s.incNext = t + (180 + Math.random() * 180) * 1000;
  if (!s.incSeen) { s.incSeen = 1; s.incNext = t + 90000; return; }
  const [h, k] = cands[Math.floor(Math.random() * cands.length)];
  h.inc = { type: k, t };
  refresh(); save();
  emit('incident', h);
}
/* call help: pay the fee (unless a service is already on its way) */
export function sendHelp(h) {
  if (!h.inc || h.inc.sent) return false;
  const fee = incidentFee(); if (W.s.coins < fee) return 'coins';
  W.s.coins -= fee; h.inc.sent = now(); save();
  emit('dispatch', { b: h, auto: false });
  return true;
}
export function resolveIncident(h) {
  if (!h.inc) return;
  h.inc = null; W.s.stats.helped = (W.s.stats.helped || 0) + 1; addXP(6); refresh(); save();
  emit('resolved', h);
}

/* ---------- saving ---------- */
let saveT = 0;
export function save(force = false) {
  if (!W.s || W.noSave) return;
  const t = now();
  if (!force && t - saveT < 1500) { clearTimeout(save.tm); save.tm = setTimeout(() => save(true), 1600); return; }
  saveT = t; W.s.t = t;
  const json = JSON.stringify(W.s);
  try { localStorage.setItem(SAVE_KEY, json); } catch (e) { console.warn('save failed', e); }
  idbPut(json);
}
/* a second copy in IndexedDB: iOS keeps it longer for home-screen apps, and it survives a cleared localStorage */
let dbp = null;
function db() {
  if (!dbp) dbp = new Promise((res, rej) => { try { const q = indexedDB.open('pocketcity', 1); q.onupgradeneeded = () => q.result.createObjectStore('saves'); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); } catch (e) { rej(e); } });
  return dbp;
}
function idbPut(json) { db().then(d => d.transaction('saves', 'readwrite').objectStore('saves').put(json, SAVE_KEY)).catch(() => {}); }
function idbGet() { return db().then(d => new Promise(res => { const q = d.transaction('saves').objectStore('saves').get(SAVE_KEY); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); })).catch(() => null); }
/* load whichever copy is newer */
export async function loadBest() {
  let a = null, b = null;
  try { a = localStorage.getItem(SAVE_KEY); } catch (e) {}
  b = await Promise.race([idbGet(), new Promise(r => setTimeout(() => r(null), 1500))]);
  const pa = parse(a), pb = parse(b);
  const s = pa && pb ? (pb.t > pa.t ? pb : pa) : pa || pb;
  if (!s) return null;
  W.s = migrate(s); rebuildGrid(); touchGround(); refresh();
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}
  return W.s;
}
function parse(raw) {
  try {
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s || s.v !== 1 || !Array.isArray(s.b)) return null;
    for (const k of ['coins', 'gems', 'xp', 'level', 'cap']) if (typeof s[k] !== 'number' || !isFinite(s[k])) return null;
    return s;
  } catch (e) { return null; }
}
/* older saves get the fields added since */
export function migrate(s) {
  s.settings = s.settings || {};
  s.stats = s.stats || {};
  s.ach = s.ach || {};
  if (s.q == null) s.q = 0;
  s.news = s.news || [];
  return s;
}
export function load() {
  let raw = null; try { raw = localStorage.getItem(SAVE_KEY); } catch (e) {}
  const s = parse(raw); if (!s) return null;
  W.s = migrate(s); rebuildGrid(); touchGround(); refresh();
  return s;
}
export function exportSave() { return btoa(unescape(encodeURIComponent(JSON.stringify(W.s)))); }
export function importSave(txt) {
  try { const s = JSON.parse(decodeURIComponent(escape(atob(txt.trim())))); if (s.v !== 1 || !Array.isArray(s.b)) return false; W.s = migrate(s); rebuildGrid(); touchGround(); refresh(); save(true); return true; } catch (e) { return false; }
}
export function resetCity() { W.noSave = true; clearTimeout(save.tm); try { localStorage.removeItem(SAVE_KEY); } catch (e) {} return db().then(d => new Promise(r => { const tr = d.transaction('saves', 'readwrite'); tr.objectStore('saves').delete(SAVE_KEY); tr.oncomplete = r; tr.onerror = r; })).catch(() => {}); }
