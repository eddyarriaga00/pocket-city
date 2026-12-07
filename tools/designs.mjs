/* Every sprite in PocketCity's world, as solids for tools/iso.mjs. A design returns { w, d, solids } (w, d: the
   footprint in tiles; x runs down-right on screen, y down-left; the visible fronts are the faces at x = 32w
   ("right") and y = 32d ("left")). */
import { box, gable, hip, wedge, cyl, ell, cone, poly, hash, hex, mix, mul, bayer, faceUV, TILE } from './iso.mjs';
import { wall, shingles, gableEnd, roofFlat, leaves, grass, plain, lamp, WARM, COOL, dirtSide } from './mats.mjs';

const T = TILE;
const mod = (a, n) => ((a % n) + n) % n;

/* ---------- shared props ---------- */
export function tree(x, y, s = 1, kind = 0, seed = 0) {
  const trunk = plain('#7a5236');
  if (kind === 1) {   // a pine
    return [cyl(x, y, 1.6 * s, 0, 5 * s, trunk), cone(x, y, 8 * s, 4 * s, 15 * s, leaves('#2f8a4e', { seed })), cone(x, y, 6.5 * s, 10 * s, 21 * s, leaves('#34955a', { seed: seed + 1 })), cone(x, y, 4.5 * s, 16 * s, 26 * s, leaves('#3aa063', { seed: seed + 2 }))];
  }
  if (kind === 2) {   // a round bush
    return [ell(x, y, 3.5 * s, 5.5 * s, 5.5 * s, 4.5 * s, leaves('#4fa648', { seed, flowers: 0.04, flowerColor: '#ff8fb8' }))];
  }
  const col = ['#4aa54a', '#5bb04a', '#3f9a52', '#6ab845'][seed % 4];
  return [cyl(x, y, 1.8 * s, 0, 8 * s, trunk), ell(x, y, 13 * s, 8.5 * s, 8.5 * s, 7.5 * s, leaves(col, { seed })), ell(x - 2 * s, y + 2 * s, 17 * s, 5.5 * s, 5.5 * s, 5 * s, leaves(col, { seed: seed + 5 }))];
}
const yard = (w, d, o = {}) => box(0, 0, -1, w * T, d * T, 0, grass({ base: o.c || '#74c35c', seed: o.seed || 0, flowers: o.flowers }));
const pave = (x0, y0, x1, y1, col = '#cfc8ba', z = 0.4, o = {}) => box(x0, y0, -1, x1, y1, z, (p, n, q) => {
  if (n[2] < 0.7) return { c: mul(hex(col), 0.8) };
  const g = o.grid || 0;
  const c = hex(col);
  if (g && (mod(p[0], g) < 0.7 || mod(p[1], g) < 0.7)) return { c: mul(c, 0.88) };
  return { c: hash(Math.floor(p[0]), Math.floor(p[1]), 3) < 0.08 ? mul(c, 0.94) : c };
});
const fence = (x0, y0, x1, y1, h = 5, col = '#f4efe6') => {
  const m = (p, n) => ({ c: mod(p[0] + p[1], 4) < 1.2 ? hex(col) : mul(hex(col), 0.9) });
  return box(x0, y0, 0, x1, y1, h, m);
};
const hedge = (x0, y0, x1, y1, h = 5, seed = 0) => box(x0, y0, 0, x1, y1, h, leaves('#3f9a48', { seed }));
const acUnit = (x, y, z) => [box(x, y, z, x + 6, y + 5, z + 4, (p, n) => { const { f, u, v } = faceUV(p, n); return { c: f !== 'top' && mod(v, 1.4) < 0.6 ? hex('#9aa3ad') : hex('#c9d0d6') }; })];
const lampPost = (x, y, h = 14) => [cyl(x, y, 0.7, 0, h, plain('#3b3f48')), box(x - 1.5, y - 1.5, h, x + 1.5, y + 1.5, h + 1.6, lamp('#fff6c8'))];
const bench = (x, y, axis = 'x') => axis === 'x' ? [box(x, y, 1.6, x + 8, y + 3, 2.4, plain('#a0683c')), box(x, y, 2.4, x + 8, y + 0.8, 5, plain('#a0683c')), box(x + 1, y + 0.5, 0, x + 1.8, y + 2.5, 1.6, plain('#3b3f48')), box(x + 6.2, y + 0.5, 0, x + 7, y + 2.5, 1.6, plain('#3b3f48'))]
  : [box(x, y, 1.6, x + 3, y + 8, 2.4, plain('#a0683c')), box(x, y, 2.4, x + 0.8, y + 8, 5, plain('#a0683c')), box(x + 0.5, y + 1, 0, x + 2.5, y + 1.8, 1.6, plain('#3b3f48')), box(x + 0.5, y + 6.2, 0, x + 2.5, y + 7, 1.6, plain('#3b3f48'))];
export function car(x, y, dir = 'x', col = '#d8453b', kind = 'sedan') {
  if (kind === 'police' || kind === 'taxi') kind = 'sedan'; else if (kind === 'fire') kind = 'truck'; else if (kind === 'ambulance') kind = 'van';
  /* a car parked or driving along x or y; x, y is its centre */
  const L = kind === 'van' ? 15 : kind === 'bus' ? 30 : kind === 'truck' ? 20 : 13, W = kind === 'bus' ? 8 : 7, H = kind === 'van' ? 7.5 : kind === 'bus' ? 10 : kind === 'truck' ? 9 : 4.2;
  const body = (p, n) => ({ c: hex(col) });
  const glass = (p, n) => ({ c: mix(hex('#25354a'), [180, 220, 255], mod(p[0] + p[1] + p[2], 6) < 1.2 ? 0.5 : 0.1) });
  const [ax, ay] = dir === 'x' ? [L / 2, W / 2] : [W / 2, L / 2];
  const B = (a0, b0, z0, a1, b1, z1, m) => dir === 'x' ? box(x - ax + a0, y - ay + b0, z0, x - ax + a1, y - ay + b1, z1, m) : box(x - ax + b0, y - ay + a0, z0, x - ax + b1, y - ay + a1, z1, m);
  const S = [];
  const wheel = plain('#1d1f24');
  for (const a of [2.5, L - 4.5]) { S.push(B(a, -0.3, 0, a + 2.4, 0.6, 2.4, wheel)); S.push(B(a, W - 0.6, 0, a + 2.4, W + 0.3, 2.4, wheel)); }
  if (kind === 'sedan') {
    S.push(B(0, 0, 1.2, L, W, H, body));
    S.push(B(3, 0.6, H, L - 4, W - 0.6, H + 3.4, glass));
    S.push(B(4, 0.9, H + 3.4, L - 5, W - 0.9, H + 3.9, body));
  } else if (kind === 'van' || kind === 'bus') {
    S.push(B(0, 0, 1.2, L, W, H + 4, (p, n) => { const { f, v } = faceUV(p, n); return f !== 'top' && v > H - 0.5 && v < H + 3 ? glass(p, n) : body(p, n); }));
  } else {
    S.push(B(0, 0, 1.2, 6, W, H, (p, n) => { const { f, v } = faceUV(p, n); return f !== 'top' && v > H - 3.5 && v < H - 0.8 ? glass(p, n) : body(p, n); }));
    S.push(B(6.5, 0, 1.2, L, W, H + 1, plain('#e9e6df')));
  }
  return S;
}

/* ---------- ground tiles ---------- */
export const GROUND = {
  grass: s => ({ w: 1, d: 1, flatTile: true, solids: [box(0, 0, -6, T, T, 0, grass({ seed: s }))] }),
  lot: s => ({ w: 1, d: 1, flatTile: true, solids: [box(0, 0, -6, T, T, 0, (p, n, q) => n[2] < 0.7 ? dirtSide(p, n) : { c: mod(p[0] + 2, 8) < 0.8 || mod(p[1] + 2, 8) < 0.8 ? hex('#b49a70') : hash(Math.floor(p[0]), Math.floor(p[1]), s) < 0.15 ? hex('#b8a079') : hex('#c4ab82') })] }),
  sand: s => ({ w: 1, d: 1, flatTile: true, solids: [box(0, 0, -6, T, T, 0, (p, n, q) => n[2] < 0.7 ? { c: mod(p[2], 3) < 1 ? hex('#c8a86e') : hex('#d6b880') } : { c: hash(Math.floor(p[0]), Math.floor(p[1]), s) < 0.1 ? hex('#e6cf98') : hash(Math.floor(p[0] / 2), Math.floor(p[1] / 2), s + 1) < 0.2 ? hex('#f2dda8') : hex('#ecd6a0') })] }),
};
/* water: four frames of moving light */
export function waterTile(frame, deep) {
  const base = deep ? hex('#2f7fc4') : hex('#3c95d4');
  return { w: 1, d: 1, flatTile: true, solids: [box(0, 0, -6, T, T, -3, (p, n, q) => {
    if (n[2] < 0.7) return { c: mul(base, 0.8) };
    const ph = frame * 8;
    const w1 = Math.sin((p[0] + ph) * 0.45 + Math.sin(p[1] * 0.3) * 2) + Math.sin((p[1] - ph * 0.5) * 0.5);
    const sp = hash(Math.floor(p[0] / 2), Math.floor(p[1] / 2), frame, 11);
    let c = base;
    if (w1 > 1.45) c = mix(base, [210, 240, 255], 0.55); else if (w1 > 1.1) c = mix(base, [160, 215, 250], 0.3); else if (w1 < -1.3) c = mul(base, 0.9);
    if (sp > 0.992) c = [235, 250, 255];
    return { c, flat: true };
  })] };
}
/* roads: mask bits 1 = -y (up-right), 2 = +x (down-right), 4 = +y (down-left), 8 = -x (up-left) */
export function roadTile(mask) {
  const SW = 6, asph = hex('#4b4e58'), side = hex('#cfc9bd'), curb = hex('#a39c90'), line = hex('#f3d250'), white = hex('#f2f2ee');
  const conn = { n: !!(mask & 1), e: !!(mask & 2), s: !!(mask & 4), w: !!(mask & 8) };
  const count = conn.n + conn.e + conn.s + conn.w;
  const m = (p, n, q) => {
    if (n[2] < 0.7) return dirtSide(p, n);
    const x = p[0], y = p[1];
    /* sidewalk: the bands along unconnected edges and the four corner squares */
    const inN = y < SW, inS = y >= T - SW, inW = x < SW, inE = x >= T - SW;
    const isSide = (inN && !conn.n) || (inS && !conn.s) || (inW && !conn.w) || (inE && !conn.e) || ((inN || inS) && (inW || inE));
    if (isSide) {
      /* the curb: the sidewalk's edge toward the asphalt */
      const dIn = Math.min(inN && !conn.n ? SW - y : 99, inS && !conn.s ? y - (T - SW) + 1 : 99, inW && !conn.w ? SW - x : 99, inE && !conn.e ? x - (T - SW) + 1 : 99,
        (inN || inS) && (inW || inE) ? Math.min(inN ? SW - y : y - (T - SW) + 1, inW ? SW - x : x - (T - SW) + 1) : 99);
      if (dIn <= 1) return { c: curb };
      const tile = mod(Math.floor(x / 4) + Math.floor(y / 4), 2) ? side : mul(side, 0.95);
      return { c: mod(x, 4) < 0.6 || mod(y, 4) < 0.6 ? mul(side, 0.88) : tile };
    }
    let c = hash(Math.floor(x), Math.floor(y), 9) < 0.1 ? mul(asph, 1.07) : hash(Math.floor(x), Math.floor(y), 10) < 0.06 ? mul(asph, 0.92) : asph;
    const cx = Math.abs(x - T / 2), cy = Math.abs(y - T / 2);
    /* crosswalks where three or four roads meet */
    if (count >= 3) {
      const zebra = (a, b) => b >= 1 && b < 5 && mod(a, 4) < 2 && a > SW && a < T - SW;
      if (conn.n && zebra(x, y)) return { c: white };
      if (conn.s && zebra(x, T - 1 - y)) return { c: white };
      if (conn.w && zebra(y, x)) return { c: white };
      if (conn.e && zebra(y, T - 1 - x)) return { c: white };
      return { c };
    }
    /* the center line: dashes along each connected direction */
    const along = (a, len) => mod(a, 8) < 4;
    if ((conn.n || conn.s) && cx < 0.75 && ((conn.n && y < T / 2) || (conn.s && y >= T / 2)) && along(y)) return { c: line };
    if ((conn.e || conn.w) && cy < 0.75 && ((conn.w && x < T / 2) || (conn.e && x >= T / 2)) && along(x)) return { c: line };
    return { c };
  };
  return { w: 1, d: 1, flatTile: true, solids: [box(0, 0, -6, T, T, 0, m)] };
}

/* ---------- residential: a 2x2 lot that grows from a cottage to a tower ---------- */
const HOUSE = [
  { wall: '#f2e6cf', roof: '#c8553d', trim: '#ffffff' }, { wall: '#cfe3ef', roof: '#46617f', trim: '#ffffff' },
  { wall: '#f6d58c', roof: '#7b4b3a', trim: '#fff8e8' }, { wall: '#d9ecd0', roof: '#4f6b48', trim: '#ffffff' },
];
export function residential(level, v = 0) {
  const P = HOUSE[v % HOUSE.length], S = [];
  const seed = v * 31 + level;
  if (level <= 3) {
    S.push(yard(2, 2, { seed }));
    if (level === 1) {
      /* a cottage */
      const x0 = 14, y0 = 12, x1 = 42, y1 = 40, h = 16;
      const W = wall({ base: P.wall, siding: true, windows: { pu: 12, pv: 30, w: 6, h: 6, ou: 3, ov: 5, frame: P.trim, glass: '#7db6e0', v0: 4, v1: 12, sill: P.trim, faces: ['left', 'right'] }, doors: [{ face: 'left', u0: 26, u1: 31, h: 11, color: '#a3553a', frame: P.trim }], seed });
      S.push(box(x0, y0, 0, x1, y1, h, W));
      S.push(gable(x0 - 2, y0 - 2, x1 + 2, y1 + 2, h, h + 13, 'x', gableEnd(W, shingles(P.roof, { seed }))));
      S.push(box(34, 16, 18, 38, 20, 30, wall({ base: '#b65a44', brick: true })));
      S.push(pave(27, 40, 31, 64, '#d9d2c2'));
      S.push(...tree(54, 14, 0.9, 0, seed), ...tree(10, 54, 0.6, 2, seed));
      S.push(fence(0, 0, 64, 1, 4), fence(0, 0, 1, 64, 4));
      S.push(box(33, 58, 0, 35, 60, 6, plain('#3b5f8f')));
    } else if (level === 2) {
      /* a house with a garage */
      const W = wall({ base: P.wall, siding: true, windows: { pu: 11, pv: 30, w: 6, h: 7, ou: 3, ov: 5, frame: P.trim, glass: '#7db6e0', v0: 4, v1: 13, sill: P.trim }, doors: [{ face: 'left', u0: 18, u1: 23, h: 12, color: '#3f6f9f', frame: P.trim }], seed });
      S.push(box(8, 10, 0, 34, 42, 18, W));
      S.push(gable(6, 8, 36, 44, 18, 31, 'y', gableEnd(W, shingles(P.roof, { seed }))));
      const G = wall({ base: P.wall, siding: true, doors: [{ face: 'left', u0: 37, u1: 53, h: 11, color: '#e9e4d9', frame: P.trim }], seed });
      S.push(box(34, 16, 0, 56, 42, 13, G));
      S.push(hip(32, 14, 58, 44, 13, 20, shingles(P.roof, { seed })));
      S.push(pave(37, 42, 53, 64, '#bdb6a8'));
      S.push(pave(19, 42, 23, 64, '#d9d2c2'));
      S.push(...tree(8, 56, 0.7, 2, seed), ...tree(58, 6, 0.8, 0, seed + 1));
      S.push(...car(45, 55, 'y', ['#d8453b', '#3a6fd8', '#f2f2ee', '#2b2f38'][v % 4]));
    } else {
      /* a two-storey family home with a porch */
      const W = wall({ base: P.wall, siding: true, windows: { pu: 10, pv: 15, w: 6, h: 8, ou: 3, ov: 4, frame: P.trim, glass: '#7db6e0', v0: 3, v1: 28, sill: P.trim }, doors: [{ face: 'left', u0: 20, u1: 26, h: 12, color: '#7a3a2e', frame: P.trim }], seed });
      S.push(box(8, 8, 0, 48, 40, 30, W));
      S.push(hip(6, 6, 50, 42, 30, 44, shingles(P.roof, { seed })));
      S.push(box(14, 40, 0, 32, 48, 1.5, plain('#c9b79a')));
      S.push(wedge(13, 40, 33, 49, 13, 11, '-y', shingles(P.roof, { seed }), { thick: 1.2 }));
      for (const x of [14, 31.5]) S.push(box(x, 47, 1.5, x + 1.5, 48.5, 11.5, plain(P.trim)));
      S.push(box(38, 10, 30, 42, 14, 48, wall({ base: '#9a5a44', brick: true })));
      S.push(pave(20, 48, 26, 64, '#d9d2c2'));
      S.push(...tree(56, 30, 0.95, 0, seed), ...tree(56, 56, 0.6, 2, seed + 2), ...tree(6, 56, 0.6, 2, seed + 3));
      S.push(hedge(0, 0, 64, 2.5, 4, seed), hedge(0, 0, 2.5, 64, 4, seed + 1));
    }
    return { w: 2, d: 2, solids: S };
  }
  /* apartments and towers */
  S.push(pave(0, 0, 64, 64, '#d4cdbf', 0.3, { grid: 8 }));
  const cols = [['#e3d3b8', '#b5513e'], ['#c7d6e6', '#3e5a7a'], ['#e8c9a8', '#6d4a3a'], ['#d4e2d0', '#4c6a50']][v % 4];
  if (level === 4) {
    /* townhouses: three narrow houses in a row */
    for (let k = 0; k < 3; k++) {
      const x0 = 6 + k * 18, h = 26 + (k % 2) * 4, c = ['#e7c3a8', '#cfdbe8', '#efe1b8'][(k + v) % 3];
      const W = wall({ base: c, brick: k === 1, windows: { pu: 9, pv: 12, w: 5, h: 7, ou: 2, ov: 4, frame: '#ffffff', glass: '#7db6e0', v0: 3, v1: h - 2, sill: '#ffffff' }, doors: [{ face: 'left', u0: x0 + 5, u1: x0 + 10, h: 11, color: ['#2f5f8f', '#8f2f3f', '#2f7f5f'][k], frame: '#ffffff' }], seed: seed + k });
      S.push(box(x0, 14, 0, x0 + 18, 44, h, W));
      S.push(gable(x0 - 0.5, 12, x0 + 18.5, 46, h, h + 9, 'x', gableEnd(W, shingles(cols[1], { seed: seed + k }))));
      S.push(box(x0 + 4, 44, 0, x0 + 11, 50, 2, plain('#bdb5a6')));
    }
    S.push(...tree(56, 58, 0.6, 2, seed));
  } else {
    /* level 5..8: 4, 7, 11, 16 storeys */
    const fl = [0, 0, 0, 0, 0, 4, 7, 11, 16][level], FH = 10, h = fl * FH + 4;
    const glassy = level >= 7;
    const inset = level >= 7 ? 12 : level === 6 ? 8 : 6;
    const x0 = inset, y0 = inset, x1 = 64 - inset + (level >= 7 ? 0 : 2), y1 = 64 - inset + (level >= 7 ? 0 : 2);
    const W = glassy
      ? wall({ base: v % 2 ? '#5c8fbf' : '#6a9a9a', windows: { pu: 5, pv: FH, w: 4, h: 7, ou: 0.5, ov: 2, glass: v % 2 ? '#7fb2e0' : '#86c0c0', v0: 8, v1: h - 3, lit: 0.55, frame: null }, bands: [{ v0: 0, v1: 8, c: '#d9d4c8' }], corner: { right: [y0, y1], left: [x0, x1] }, trim: '#e6e6ea', doors: [{ face: 'left', u0: (x0 + x1) / 2 - 4, u1: (x0 + x1) / 2 + 4, h: 8, glass: '#9fd0f0', frame: '#3a3a44' }], seed })
      : wall({ base: cols[0], brick: level === 5, panels: level === 6 ? 5 : 0, windows: { pu: 8, pv: FH, w: 5, h: 6, ou: 2, ov: 3, frame: '#f4f1ea', glass: '#78aedc', v0: 9, v1: h - 3, sill: '#f4f1ea', curtains: '#e8a0a0' }, bands: [{ v0: 0, v1: 1.5, c: '#8f8a80' }], doors: [{ face: 'left', u0: (x0 + x1) / 2 - 4, u1: (x0 + x1) / 2 + 4, h: 9, glass: '#9fd0f0', frame: '#3a3a44' }], seed });
    S.push(box(x0, y0, 0, x1, y1, h, W));
    if (glassy) {
      S.push(box(x0 - 1, y0 - 1, h, x1 + 1, y1 + 1, h + 2, plain('#e6e6ea')));
      S.push(box(x0 + 6, y0 + 6, h + 2, x1 - 10, y1 - 10, h + 9, wall({ base: '#d0d4da', panels: 3 })));
      if (level === 8) S.push(cyl(x0 + 10, y0 + 10, 0.8, h + 9, h + 30, plain('#c0c4cc')), box(x0 + 9, y0 + 9, h + 30, x0 + 11, y0 + 11, h + 32, lamp('#ff4040', [255, 70, 60])));
    } else {
      S.push(box(x0 - 1, y0 - 1, h, x1 + 1, y1 + 1, h + 2, roofFlat('#9c968c')));
      S.push(box(x0 + 1, y0 + 1, h, x1 - 1, y1 - 1, h + 1, roofFlat('#a8a294', { seed })));
      S.push(...acUnit(x0 + 4, y0 + 4, h + 1), ...acUnit(x0 + 14, y0 + 6, h + 1));
      S.push(cyl(x1 - 9, y0 + 8, 4, h + 1, h + 9, wall({ base: '#8a6a4a', siding: true })), cone(x1 - 9, y0 + 8, 4.6, h + 9, h + 13, plain('#6a5038')));
      /* balconies */
      for (let f = 1; f < fl; f++) S.push(box(x1, (y0 + y1) / 2 - 8, f * FH + 1, x1 + 3, (y0 + y1) / 2 + 8, f * FH + 2, plain('#e8e4da')));
    }
    /* a canopy over the entrance */
    S.push(box((x0 + x1) / 2 - 6, y1, 10, (x0 + x1) / 2 + 6, y1 + 6, 11, plain(glassy ? '#3a3a44' : '#a04a3a')));
    S.push(...tree(3.5, 60, 0.55, 2, seed), ...tree(60, 3.5, 0.55, 2, seed + 1));
  }
  return { w: 2, d: 2, solids: S };
}

/* ---------- a factory (2x2), three sizes ---------- */
export function factory(level) {
  const S = [pave(0, 0, 64, 64, '#bdb7ac', 0.3, { grid: 16 })];
  const W = wall({ base: '#b8644a', brick: true, windows: { pu: 8, pv: 40, w: 5, h: 8, ou: 3, ov: 8, frame: '#4a4440', glass: '#86b2cc', v0: 6, v1: 18, lit: 0.8 }, doors: [{ face: 'left', u0: 18, u1: 30, h: 13, color: '#6f7780', frame: '#4a4440' }], seed: 3 });
  S.push(box(6, 8, 0, 44, 46, 22, W));
  /* the sawtooth roof */
  for (let k = 0; k < 3; k++) S.push(wedge(6 + k * 12.6, 8, 6 + (k + 1) * 12.6, 46, 22, 31, 'x', (p, n) => { const { f } = faceUV(p, n); return n[0] < -0.3 ? { c: hex('#9cc4dc'), e: WARM } : { c: n[2] > 0.3 ? hex('#7d8790') : hex('#8a5a44') }; }));
  S.push(cyl(52, 16, 4, 0, 38 + level * 8, wall({ base: '#a45a42', brick: true, bands: [{ v0: 30 + level * 8, v1: 33 + level * 8, c: '#f2f2ee' }] })));
  if (level >= 2) S.push(cyl(52, 30, 5, 0, 12, wall({ base: '#c9ced4', panels: 3 })), ell(52, 30, 12, 5, 5, 3, plain('#b9bec4')));
  if (level >= 3) S.push(box(46, 40, 0, 60, 58, 14, wall({ base: '#8c9aa6', panels: 4, doors: [{ face: 'left', u0: 48, u1: 58, h: 11, color: '#d6c34a', frame: '#3a3a44' }] })));
  S.push(...car(30, 56, 'x', '#f0b53a', 'truck'));
  return { w: 2, d: 2, solids: S };
}

/* ---------- lone trees and decor (1x1) ---------- */
export function treeTile(kind, seed) {
  const S = [];
  const n = kind === 1 ? 3 : 2;
  for (let k = 0; k < n; k++) S.push(...tree(8 + hash(k, seed, 1) * 16, 8 + hash(k, seed, 2) * 16, 0.7 + hash(k, seed, 3) * 0.45, kind, seed + k));
  return { w: 1, d: 1, solids: S };
}

/* ======================================================================================================== */
/* ---------- signs, awnings and small parts ---------- */
const awning = (x0, x1, y, z, col, axis = 'x', depth = 6) => axis === 'x'
  ? wedge(x0, y, x1, y + depth, z + 4, z, 'y', (p) => ({ c: mod(p[0], 6) < 3 ? hex(col) : hex('#f6f2ea') }), { thick: 1 })
  : wedge(y, x0, y + depth, x1, z + 4, z, 'x', (p) => ({ c: mod(p[1], 6) < 3 ? hex(col) : hex('#f6f2ea') }), { thick: 1 });
/* a sign board on the left face (y = y1), facing the viewer, with a colored panel and light at night */
const signL = (x0, x1, y, z0, z1, col, txt = '#ffffff') => box(x0, y, z0, x1, y + 1.2, z1, (p, n) => {
  const { f, u, v } = faceUV(p, n);
  if (f !== 'left') return { c: mul(hex(col), 0.7) };
  const edge = u < x0 + 1 || u >= x1 - 1 || v < z0 + 1 || v >= z1 - 1;
  const ink = !edge && mod(Math.floor(u - x0), 3) !== 2 && v > z0 + 2 && v < z1 - 2 && hash(Math.floor((u - x0) / 3), 1, 7, x0) < 0.7;
  return { c: edge ? mul(hex(col), 0.75) : ink ? hex(txt) : hex(col), e: ink ? hex(txt) : null, flat: true };
});
const signR = (y0, y1, x, z0, z1, col, txt = '#ffffff') => box(x, y0, z0, x + 1.2, y1, z1, (p, n) => {
  const { f, u, v } = faceUV(p, n);
  if (f !== 'right') return { c: mul(hex(col), 0.7) };
  const edge = u < y0 + 1 || u >= y1 - 1 || v < z0 + 1 || v >= z1 - 1;
  const ink = !edge && mod(Math.floor(u - y0), 3) !== 2 && v > z0 + 2 && v < z1 - 2 && hash(Math.floor((u - y0) / 3), 2, 7, y0) < 0.7;
  return { c: edge ? mul(hex(col), 0.75) : ink ? hex(txt) : hex(col), e: ink ? hex(txt) : null, flat: true };
});
/* an icon painted on a sign: a pixel picture given as rows of characters */
const emblemL = (x0, y, z0, rows, pal) => box(x0, y, z0, x0 + rows[0].length, y + 1, z0 + rows.length, (p, n) => {
  const { f, u, v } = faceUV(p, n); if (f !== 'left') return { c: hex(pal['.'] || '#ffffff') };
  const ch = rows[rows.length - 1 - Math.floor(v - z0)]?.[Math.floor(u - x0)] || '.';
  return { c: hex(pal[ch] || pal['.']), e: ch !== '.' ? hex(pal[ch]) : null, flat: true };
});
const flag = (x, y, z, col) => [cyl(x, y, 0.5, z, z + 16, plain('#d8d8dc')), box(x + 0.5, y - 0.3, z + 10, x + 8, y + 0.3, z + 15, plain(col))];
const parked = (x, y, dir, n, seed = 0) => { const S = []; for (let k = 0; k < n; k++) S.push(...car(dir === 'x' ? x : x + k * 9, dir === 'x' ? y + k * 9 : y, dir === 'x' ? 'x' : 'y', ['#d8453b', '#3a6fd8', '#f2f2ee', '#2b2f38', '#f0b53a', '#3a9a5a'][(k + seed) % 6])); return S; };
const lines = (x0, y0, x1, y1, col = '#9a9488') => pave(x0, y0, x1, y1, col, 0.35, { grid: 9 });

/* ---------- utilities ---------- */
export function windTurbine(frame) {
  const S = [yard(1, 1, { seed: 4 }), box(10, 10, 0, 22, 22, 2, plain('#c9c4b8')), cone(16, 16, 2.6, 0, 58, wall({ base: '#f2f4f6' })), box(14.5, 14, 56, 20, 18, 61, plain('#e6e8ec'))];
  /* three blades in the plane facing the viewer-left (x = const), turning */
  const hubx = 20.5, huby = 16, hubz = 58.5;
  for (let b = 0; b < 3; b++) {
    const a = frame * (Math.PI * 2 / 3) / 4 + b * Math.PI * 2 / 3;
    const dy = Math.cos(a), dz = Math.sin(a);
    for (let k = 1; k <= 11; k++) { const r = k * 2.1, w = 1.4 - k * 0.07; S.push(box(hubx, huby + dy * r - w, hubz + dz * r - w, hubx + 1, huby + dy * r + w, hubz + dz * r + w, plain('#f8f9fb'), { noShadow: true })); }
  }
  S.push(ell(hubx + 0.6, huby, hubz, 1.6, 1.8, 1.8, plain('#d8dce2')));
  return { w: 1, d: 1, solids: S };
}
export function coalPlant() {
  const S = [lines(0, 0, 64, 64, '#a7a196')];
  const W = wall({ base: '#8e8478', panels: 4, windows: { pu: 9, pv: 40, w: 5, h: 5, ou: 2, ov: 12, glass: '#8db4c8', frame: '#4a4440', v0: 10, v1: 18, lit: 0.9 }, doors: [{ face: 'left', u0: 10, u1: 20, h: 10, color: '#5f6770' }] });
  S.push(box(4, 20, 0, 38, 50, 24, W), box(4, 20, 24, 38, 50, 26, plain('#6d655c')));
  for (const [x, y] of [[48, 12], [48, 36]]) S.push(cone(x, y, 9, 0, 40, wall({ base: '#c4c0b8', panels: 0, bands: [{ v0: 30, v1: 33, c: '#e0493c' }] })), cyl(x, y, 5.6, 40, 41, plain('#8a857c')));
  S.push(cyl(14, 10, 3, 24, 60, wall({ base: '#7a7068', brick: true, bands: [{ v0: 52, v1: 55, c: '#f2f2ee' }, { v0: 45, v1: 48, c: '#e0493c' }] })));
  /* the coal heap */
  S.push(ell(18, 58, 0, 12, 6, 6, (p, n, q) => ({ c: hash(Math.floor(p[0]), Math.floor(p[1]), Math.floor(p[2])) < 0.2 ? hex('#4a4a52') : hex('#2a2a30') })));
  return { w: 2, d: 2, solids: S };
}
export function solarFarm() {
  const S = [yard(2, 2, { seed: 9, c: '#7cc45f' })];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) {
    const x0 = 5 + c * 29, y0 = 5 + r * 14;
    S.push(box(x0 + 3, y0 + 4, 0, x0 + 4, y0 + 5, 4, plain('#8a8f98')), box(x0 + 20, y0 + 4, 0, x0 + 21, y0 + 5, 4, plain('#8a8f98')));
    S.push(wedge(x0, y0, x0 + 24, y0 + 10, 2.5, 8, '-y', (p, n) => ({ c: n[2] > 0.3 ? (mod(p[0] - x0, 6) < 0.7 || mod(p[1] - y0, 3.3) < 0.6 ? hex('#a9c2dc') : (mod(p[0] + p[1], 11) < 1.5 ? hex('#5a8ad0') : hex('#2b4d8f'))) : hex('#c8ccd4') }), { thick: 1 }));
  }
  S.push(box(56, 54, 0, 62, 62, 8, wall({ base: '#e2e4e8', panels: 3, doors: [{ face: 'left', u0: 57, u1: 61, h: 6, color: '#6a7280' }] })));
  return { w: 2, d: 2, solids: S };
}
export function waterTower() {
  const S = [yard(1, 1, { seed: 6 }), box(6, 6, 0, 26, 26, 1, plain('#c9c4b8'))];
  for (const [x, y] of [[9, 9], [23, 9], [9, 23], [23, 23]]) S.push(cyl(x, y, 1, 0, 30, plain('#7d8792')));
  S.push(box(9, 15.6, 12, 23, 16.4, 13, plain('#7d8792')), box(15.6, 9, 12, 16.4, 23, 13, plain('#7d8792')));
  S.push(cyl(16, 16, 11, 28, 44, wall({ base: '#7cc0e8', bands: [{ v0: 34, v1: 38, c: '#f2f6fa' }] })), cone(16, 16, 12, 44, 52, plain('#5a9ac8')), ell(16, 16, 52.5, 1.5, 1.5, 1.2, plain('#e8eef4')));
  return { w: 1, d: 1, solids: S };
}
export function pumpStation() {
  const S = [lines(0, 0, 64, 64, '#a9b0b4')];
  const W = wall({ base: '#d8dde2', panels: 4, windows: { pu: 10, pv: 40, w: 6, h: 6, ou: 3, ov: 9, glass: '#7ab8e0', frame: '#5a6470', v0: 6, v1: 16 }, doors: [{ face: 'left', u0: 8, u1: 16, h: 10, color: '#3a78b8' }] });
  S.push(box(4, 26, 0, 30, 54, 20, W), hip(2, 24, 32, 56, 20, 27, shingles('#3a78b8')));
  /* round tanks and the blue pool */
  S.push(cyl(48, 14, 10, 0, 16, wall({ base: '#e8ecf0', bands: [{ v0: 12, v1: 14, c: '#3a78b8' }] })), cyl(48, 14, 9.5, 16, 16.6, plain('#5aa8e0')));
  S.push(box(36, 34, -1, 62, 60, 1.5, (p, n) => (p[0] > 38 && p[0] < 60 && p[1] > 36 && p[1] < 58 && n[2] > 0.7) ? { c: mod(p[0] + p[1] * 2, 9) < 1.2 ? hex('#a8dcf8') : hex('#4aa0dc'), flat: true } : { c: hex('#c8ccd0') }));
  for (let k = 0; k < 3; k++) S.push(cyl(14 + k * 5, 8, 1.6, 0, 9 + k * 2, plain('#5a6470')));
  return { w: 2, d: 2, solids: S };
}
export function sewerPipe() {
  const S = [yard(1, 1, { seed: 8, c: '#78b860' })];
  S.push(box(4, 8, 0, 22, 26, 8, wall({ base: '#9aa0a6', panels: 3 })));
  S.push(cyl(13, 17, 5, 8, 9, plain('#6a7076')));
  /* a big pipe running out toward +x, with a grate */
  for (let k = 0; k < 6; k++) S.push(ell(22 + k * 1.5, 17, 5, 1.2, 4.6, 4.6, plain(k === 5 ? '#4a4f55' : '#7d848b')));
  S.push(ell(31, 17, 5, 0.6, 3.6, 3.6, plain('#2a2e33')));
  S.push(box(24, 4, 0, 30, 6, 3, plain('#e0c040')));
  return { w: 1, d: 1, solids: S };
}
export function sewerPlant() {
  const S = [lines(0, 0, 64, 64, '#a6a89e')];
  for (const [x, y] of [[18, 18], [46, 18], [18, 46]]) {
    S.push(cyl(x, y, 12, 0, 6, wall({ base: '#c8ccc8' })));
    S.push(cyl(x, y, 10.6, 0, 6.4, (p, n) => ({ c: n[2] > 0.5 ? (Math.abs(Math.hypot(p[0] - x, p[1] - y) - 5) < 0.8 ? hex('#9aa090') : hex('#6f8a5a')) : hex('#b8bcb8'), flat: n[2] > 0.5 })));
    S.push(box(x - 0.5, y - 10, 6.4, x + 0.5, y + 10, 7.6, plain('#e0c040')));
  }
  S.push(box(36, 36, 0, 60, 60, 16, wall({ base: '#d2d6d0', panels: 4, windows: { pu: 8, pv: 40, w: 5, h: 5, ou: 2, ov: 6, glass: '#86b8d4', frame: '#4a5058', v0: 5, v1: 12 }, doors: [{ face: 'left', u0: 40, u1: 47, h: 10, color: '#5a7a4a' }] })), box(35, 35, 16, 61, 61, 18, plain('#8a9086')));
  return { w: 2, d: 2, solids: S };
}

/* ---------- services ---------- */
export function fireStation() {
  const S = [lines(0, 0, 64, 64, '#b8b2a6')];
  const W = wall({ base: '#c4483c', brick: true, windows: { pu: 9, pv: 40, w: 5, h: 7, ou: 4, ov: 20, frame: '#f2efe8', glass: '#86b8dc', v0: 18, v1: 28, sill: '#f2efe8' },
    doors: [{ face: 'left', u0: 9, u1: 21, h: 15, color: '#e8e4dc', frame: '#f2efe8' }, { face: 'left', u0: 24, u1: 36, h: 15, color: '#e8e4dc', frame: '#f2efe8' }], bands: [{ v0: 16, v1: 17.5, c: '#f2efe8' }] });
  S.push(box(6, 8, 0, 42, 40, 30, W), box(5, 7, 30, 43, 41, 32, plain('#8e2e26')));
  S.push(box(44, 8, 0, 54, 18, 46, wall({ base: '#c4483c', brick: true, windows: { pu: 10, pv: 10, w: 4, h: 5, ou: 3, ov: 3, glass: '#2a3040', v0: 34, v1: 44 } })), hip(43, 7, 55, 19, 46, 52, shingles('#6a2420')));
  S.push(emblemL(18, 40, 20, ['..X.X..', '.XXXXX.', 'XXXXXXX', '.XXXXX.', '..XXX..'], { '.': '#f2efe8', X: '#e8a030' }));
  S.push(...car(15, 52, 'y', '#d63a30', 'truck'));
  S.push(...flag(58, 30, 0, '#3a78d8'));
  return { w: 2, d: 2, solids: S };
}
export function policeStation() {
  const S = [lines(0, 0, 64, 64, '#b2b6bc')];
  const W = wall({ base: '#e6e8ec', panels: 5, windows: { pu: 9, pv: 13, w: 6, h: 7, ou: 3, ov: 4, frame: '#30508c', glass: '#86b8dc', v0: 3, v1: 26, uspan: { left: [6, 44], right: [10, 44] }, margin: 2 }, doors: [{ face: 'left', u0: 20, u1: 28, h: 10, glass: '#9cd0f0', frame: '#30508c' }], bands: [{ v0: 27, v1: 30, c: '#30508c' }] });
  S.push(box(6, 10, 0, 46, 44, 30, W), box(5, 9, 30, 47, 45, 32, plain('#30508c')));
  S.push(box(20, 44, 10, 30, 50, 11, plain('#30508c')));
  S.push(emblemL(21, 44, 17, ['.XXXX.', 'XX..XX', 'X.XX.X', 'XX..XX', '.XXXX.', '..XX..'], { '.': '#30508c', X: '#f2c84a' }));
  S.push(...car(54, 18, 'y', '#f4f4f4', 'sedan'), box(53, 16, 9, 55, 20, 10, lamp('#3a6aff', [80, 120, 255])), ...car(54, 40, 'y', '#f4f4f4', 'sedan'));
  S.push(...flag(8, 52, 0, '#3a78d8'));
  return { w: 2, d: 2, solids: S };
}
export function clinic() {
  const S = [lines(0, 0, 64, 64, '#b8c0bc')];
  const W = wall({ base: '#f2f4f2', windows: { pu: 8, pv: 12, w: 5, h: 6, ou: 2, ov: 4, frame: '#4aa088', glass: '#8cc8e0', v0: 3, v1: 24, margin: 0 }, doors: [{ face: 'left', u0: 14, u1: 24, h: 10, glass: '#9cd8f0', frame: '#4aa088' }], bands: [{ v0: 0, v1: 2, c: '#4aa088' }] });
  S.push(box(6, 8, 0, 48, 42, 26, W), box(5, 7, 26, 49, 43, 28, plain('#4aa088')));
  S.push(emblemL(30, 42, 12, ['..XX..', '..XX..', 'XXXXXX', 'XXXXXX', '..XX..', '..XX..'], { '.': '#f2f4f2', X: '#e0403a' }));
  S.push(wedge(12, 42, 26, 50, 11, 10, '-y', plain('#4aa088'), { thick: 1 }));
  S.push(...car(56, 30, 'y', '#f4f4f4', 'van'), box(54.5, 29, 13, 57.5, 31, 14, lamp('#ff3a3a', [255, 70, 60])));
  S.push(...tree(56, 56, 0.6, 2, 3));
  return { w: 2, d: 2, solids: S };
}
export function school() {
  const S = [yard(2, 2, { seed: 13, c: '#7ac35e' })];
  const W = wall({ base: '#e8c48a', brick: true, windows: { pu: 8, pv: 13, w: 6, h: 8, ou: 1, ov: 3, frame: '#ffffff', glass: '#8cc8e0', v0: 2, v1: 26 }, doors: [{ face: 'left', u0: 20, u1: 28, h: 11, glass: '#9cd8f0', frame: '#ffffff' }] });
  S.push(box(4, 6, 0, 46, 34, 26, W), hip(2, 4, 48, 36, 26, 34, shingles('#a84a34')));
  S.push(box(21, 16, 34, 29, 24, 42, wall({ base: '#f2efe8' })), hip(20, 15, 30, 25, 42, 50, shingles('#a84a34')), ell(25.5, 20, 38, 0.4, 2.6, 2.6, plain('#ffffff')));
  /* the playground and running track */
  S.push(box(6, 40, -1, 58, 60, 0.3, (p, n) => ({ c: n[2] > 0.7 ? (Math.abs(p[1] - 50) < 7 && p[0] > 12 && p[0] < 52 ? hex('#6fbf55') : hex('#c8664a')) : hex('#8a5040') })));
  S.push(box(52, 8, 0, 54, 10, 14, plain('#e0c040')), box(52, 8, 14, 60, 10, 15, plain('#e0c040')), box(58, 8, 0, 60, 10, 14, plain('#e0c040')));
  S.push(...flag(48, 4, 0, '#e0403a'));
  return { w: 2, d: 2, solids: S };
}
export function hospital() {
  const S = [lines(0, 0, 96, 96, '#b8c0bc')];
  const W = wall({ base: '#f4f6f6', windows: { pu: 7, pv: 10, w: 5, h: 6, ou: 1, ov: 3, frame: '#3a8a9a', glass: '#8cc8e0', v0: 12, v1: 68, lit: 0.8 }, bands: [{ v0: 0, v1: 10, c: '#3a8a9a' }], doors: [{ face: 'left', u0: 30, u1: 44, h: 9, glass: '#9cd8f0', frame: '#2a5a6a' }] });
  S.push(box(14, 10, 0, 70, 60, 72, W), box(13, 9, 72, 71, 61, 74, plain('#3a8a9a')));
  S.push(box(70, 14, 0, 90, 56, 30, wall({ base: '#e8eeee', windows: { pu: 7, pv: 10, w: 5, h: 6, ou: 1, ov: 3, frame: '#3a8a9a', glass: '#8cc8e0', v0: 3, v1: 28 } })), box(69, 13, 30, 91, 57, 32, plain('#3a8a9a')));
  /* the helipad */
  S.push(cyl(42, 35, 18, 74, 75, (p, n) => { const r = Math.hypot(p[0] - 42, p[1] - 35); const H = (Math.abs(p[0] - 42) < 7 && Math.abs(p[1] - 35) < 1.5) || (Math.abs(p[1] - 35) < 7 && Math.abs(p[0] - 42) > 5.5 && Math.abs(p[0] - 42) < 8); return { c: r > 16 ? hex('#f2c84a') : H ? hex('#ffffff') : hex('#5a6068') }; }));
  S.push(emblemL(55, 60, 48, ['..XX..', '..XX..', 'XXXXXX', 'XXXXXX', '..XX..', '..XX..'], { '.': '#f4f6f6', X: '#e0403a' }));
  S.push(wedge(28, 60, 46, 72, 11, 9.5, '-y', plain('#3a8a9a'), { thick: 1 }));
  S.push(...car(80, 76, 'y', '#f4f4f4', 'van'), ...car(80, 88, 'y', '#f4f4f4', 'van'));
  S.push(...tree(8, 88, 0.7, 0, 1), ...tree(56, 88, 0.6, 2, 2), ...tree(8, 70, 0.6, 2, 3));
  return { w: 3, d: 3, solids: S };
}

/* ---------- parks and landmarks ---------- */
export function parkSmall() {
  const S = [yard(1, 1, { seed: 21, c: '#6fc35a' })];
  S.push(box(0, 13, -1, 32, 19, 0.3, plain('#d8c8a0')), box(13, 0, -1, 19, 32, 0.3, plain('#d8c8a0')));
  S.push(...tree(6, 6, 0.75, 0, 2), ...tree(26, 26, 0.55, 2, 3), ...tree(25, 6, 0.5, 2, 5));
  S.push(...bench(4, 21, 'x'), ...lampPost(21, 21, 12));
  S.push(ell(8, 26, 1, 3, 3, 1.5, leaves('#4fa648', { flowers: 0.3, flowerColor: '#ffd84a' })));
  return { w: 1, d: 1, solids: S };
}
export function plaza() {
  const S = [pave(0, 0, 64, 64, '#e0d6c0', 0.3, { grid: 8 })];
  S.push(cyl(32, 32, 14, 0, 3, wall({ base: '#d8d0c0' })), cyl(32, 32, 12.5, 0, 3.4, (p, n) => ({ c: n[2] > 0.5 ? (mod(Math.hypot(p[0] - 32, p[1] - 32) + p[0] * 0.2, 4) < 0.8 ? hex('#b8e4fa') : hex('#5ab0e8')) : hex('#c8c0b0'), flat: n[2] > 0.5 })));
  S.push(cyl(32, 32, 2.5, 3, 12, wall({ base: '#e8e0d0' })), cyl(32, 32, 6, 12, 13, plain('#e8e0d0')), cyl(32, 32, 5.2, 12, 13.4, plain('#6ab8ee')), cyl(32, 32, 1.4, 13, 18, plain('#e8e0d0')));
  S.push(ell(32, 32, 20, 2, 2, 3, plain('#c8ecff'), { noShadow: true }));
  for (const [x, y] of [[8, 8], [56, 8], [8, 56], [56, 56]]) S.push(...tree(x, y, 0.75, 0, x + y));
  for (const [x, y] of [[20, 4], [36, 56]]) S.push(...bench(x, y, 'x'));
  for (const [x, y] of [[4, 36], [56, 20]]) S.push(...bench(x, y, 'y'));
  for (const [x, y] of [[16, 16], [48, 48], [16, 48], [48, 16]]) S.push(...lampPost(x, y, 13));
  return { w: 2, d: 2, solids: S };
}
export function court() {
  /* PocketBasketball's floor, outdoors: a blue-and-orange court with two hoops */
  const S = [yard(2, 2, { seed: 30, c: '#6fc35a' })];
  const lineC = hex('#f4f4f0');
  S.push(box(4, 8, -1, 60, 56, 0.4, (p, n) => {
    if (n[2] < 0.7) return { c: hex('#7a4a3a') };
    const x = p[0], y = p[1];
    const inX = x > 7 && x < 57, inY = y > 11 && y < 53;
    const onLine = (Math.abs(x - 7.5) < 0.6 || Math.abs(x - 56.5) < 0.6) && inY || (Math.abs(y - 11.5) < 0.6 || Math.abs(y - 52.5) < 0.6) && inX || Math.abs(x - 32) < 0.5 && inY;
    const r = Math.hypot(x - 32, y - 32), circ = Math.abs(r - 6) < 0.6;
    const keyL = x < 20 && Math.abs(y - 32) < 6, keyR = x > 44 && Math.abs(y - 32) < 6;
    const arcL = Math.abs(Math.hypot(x - 10, y - 32) - 17) < 0.6 && x > 10, arcR = Math.abs(Math.hypot(x - 54, y - 32) - 17) < 0.6 && x < 54;
    if (onLine || circ || arcL || arcR || ((keyL || keyR) && (Math.abs(Math.abs(y - 32) - 5.5) < 0.6 || Math.abs(x - 19.5) < 0.6 || Math.abs(x - 44.5) < 0.6))) return { c: lineC };
    if (!inX || !inY) return { c: hex('#3a6ab8') };
    if (keyL || keyR || r < 5.5) return { c: hex('#e0783a') };
    return { c: hex('#3a8ad8') };
  }));
  for (const [x, dir] of [[5, 1], [59, -1]]) {
    S.push(cyl(x, 32, 0.9, 0, 18, plain('#3b3f48')), box(x + dir * 0.5 - (dir < 0 ? 4 : 0), 31.5, 17, x + dir * 0.5 + (dir > 0 ? 4 : 0), 32.5, 18, plain('#3b3f48')));
    const bx = x + dir * 4;
    S.push(box(bx - 0.5, 26, 16, bx + 0.5, 38, 24, (p, n) => ({ c: Math.abs(p[1] - 32) < 2.5 && p[2] > 17 && p[2] < 20.5 && (Math.abs(p[1] - 32) > 1.8 || Math.abs(p[2] - 17.5) < 0.6 || Math.abs(p[2] - 20) < 0.6) ? hex('#e0403a') : hex('#f8f8f8') })));
    S.push(cyl(bx + dir * 3, 32, 2.6, 17.5, 18.3, plain('#f06a2a')), cone(bx + dir * 3, 32, 2.4, 13.5, 17.5, plain('#f4f4f4'), { noShadow: true }));
  }
  /* a fence on the far sides and bleachers */
  S.push(fence(2, 4, 62, 5, 9, '#8a96a4'), fence(2, 4, 3, 60, 9, '#8a96a4'));
  for (let k = 0; k < 3; k++) S.push(box(10 + 0, 58 + k * 0 - 0, k * 2, 54, 64 - k * 2, k * 2 + 2, plain(k % 2 ? '#c8ccd4' : '#a8b0bc')));
  S.push(...lampPost(62, 6, 20), ...lampPost(2, 62, 20));
  return { w: 2, d: 2, solids: S };
}
export function pond() {
  const S = [yard(2, 2, { seed: 40, c: '#72c25a' })];
  S.push(ell(32, 34, -1, 22, 18, 2.2, (p, n) => ({ c: n[2] > 0.9 ? (mod(p[0] * 0.6 + p[1], 7) < 0.9 ? hex('#a8dcf8') : hex('#4ea8dc')) : hex('#d8c8a0'), flat: n[2] > 0.9 })));
  S.push(box(26, 6, 0, 38, 16, 1, plain('#a0683c')));
  for (const [x, y] of [[38, 30], [26, 40]]) S.push(ell(x, y, 1.6, 2.2, 1.6, 1.6, plain('#f8f8f8')), ell(x + 1.6, y, 3.2, 1, 1, 1, plain('#f8f8f8')), box(x + 2.4, y - 0.4, 3, x + 3.2, y + 0.4, 3.4, plain('#f0a030')));
  S.push(...tree(6, 6, 0.85, 0, 7), ...tree(58, 58, 0.7, 0, 8), ...tree(58, 8, 0.6, 1, 9), ...tree(8, 58, 0.6, 2, 10));
  for (const [x, y] of [[50, 22], [14, 46]]) S.push(cyl(x, y, 0.5, 0, 7, plain('#6a8a3a')), ell(x, y, 7.5, 1, 1, 2, plain('#7a5236')));
  S.push(...bench(40, 56, 'x'));
  return { w: 2, d: 2, solids: S };
}
export function statue() {
  const S = [pave(0, 0, 32, 32, '#e2dccc', 0.3, { grid: 8 })];
  S.push(box(10, 10, 0, 22, 22, 4, wall({ base: '#d8d0c0' })), box(12, 12, 4, 20, 20, 10, wall({ base: '#e2dacc' })));
  /* a bronze figure holding a ball up: the mayor (or a player) */
  const bronze = plain('#b8864a');
  S.push(box(14, 14.5, 10, 15.6, 16, 17, bronze), box(16.4, 14.5, 10, 18, 16, 17, bronze), box(13.5, 14, 17, 18.5, 17, 25, bronze), ell(16, 15.5, 28, 2.6, 2.6, 3, bronze));
  S.push(box(18.5, 15, 22, 20, 16.4, 31, bronze), ell(19.3, 15.7, 32.5, 1.8, 1.8, 1.8, plain('#e08a3a')));
  S.push(...tree(4, 28, 0.5, 2, 1), ...tree(28, 4, 0.5, 2, 2));
  return { w: 1, d: 1, solids: S };
}
export function ferris(frame) {
  const S = [pave(0, 0, 64, 64, '#e0d0b8', 0.3, { grid: 8 })];
  const cx = 32, cz = 42, R = 30;
  S.push(box(28, 26, 0, 36, 38, 1.5, plain('#c8c0b0')));
  for (const y of [27, 37]) { S.push(wedge(30, y - 0.6, 32, y + 0.6, 0, cz, 'x', plain('#e8e8ec'), {}), wedge(32, y - 0.6, 34, y + 0.6, cz, 0, 'x', plain('#e8e8ec'), {})); }
  for (const y of [27, 37]) for (let k = 0; k < 48; k++) { const a = k / 48 * Math.PI * 2; S.push(box(cx - 0.6 + Math.cos(a) * R, y - 0.6, cz + Math.sin(a) * R - 0.6, cx + 0.6 + Math.cos(a) * R, y + 0.6, cz + Math.sin(a) * R + 0.6, lamp(k % 2 ? '#ffd84a' : '#ff6a9a', k % 2 ? [255, 220, 90] : [255, 110, 160]), { noShadow: true })); }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8 + frame / 32) * Math.PI * 2, x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R;
    for (let r = 4; r < R; r += 3) S.push(box(cx + Math.cos(a) * r - 0.4, 31.6, cz + Math.sin(a) * r - 0.4, cx + Math.cos(a) * r + 0.4, 32.4, cz + Math.sin(a) * r + 0.4, plain('#e8e8ec'), { noShadow: true }));
    S.push(box(x - 3, 29, z - 6, x + 3, 35, z - 1, wall({ base: ['#e0403a', '#3a8ad8', '#f0c040', '#4ab070'][k % 4], windows: { pu: 6, pv: 6, w: 4, h: 2, ou: 1, ov: 2, glass: '#cfe8ff' } })));
  }
  S.push(cyl(cx, 32, 3, cz - 3, cz + 3, plain('#c8ccd4')));
  S.push(box(4, 48, 0, 16, 60, 10, wall({ base: '#f2d0e0', doors: [{ face: 'left', u0: 7, u1: 13, h: 7, color: '#c84a8a' }] })), wedge(3, 47, 17, 61, 10, 13, 'x', (p) => ({ c: mod(p[1], 4) < 2 ? hex('#e04a6a') : hex('#f8f4ec') })));
  return { w: 2, d: 2, solids: S };
}
export function arena() {
  /* the Pocket Arena: an oval bowl with a glass ring and the team's colors */
  const S = [pave(0, 0, 96, 96, '#cfcabe', 0.3, { grid: 12 })];
  const cx = 48, cy = 46;
  S.push(ell(cx, cy, 0, 40, 36, 30, wall({ base: '#e8e8ec', windows: { pu: 4, pv: 9, w: 3, h: 4, ou: 0, ov: 1, glass: '#7cc0f0', v0: 9, v1: 23, lit: 0.9 }, bands: [{ v0: 4, v1: 7.5, c: '#2a5ad0' }, { v0: 24, v1: 26, c: '#f06a2a' }] }), { cut: 0 }));
  S.push(ell(cx, cy, 29.5, 26, 23, 3, (p, n) => ({ c: mod(Math.atan2(p[1] - cy, p[0] - cx) * 12, 2) < 1 ? hex('#d8dce2') : hex('#c4c8d0') })));
  S.push(cyl(cx, cy, 10, 31.5, 33, (p, n) => ({ c: n[2] > 0.5 ? hex('#2a5ad0') : hex('#1a3a90') })));
  S.push(ell(cx, cy, 35, 4.8, 4.8, 4.8, (p, n) => ({ c: (Math.abs(p[0] - cx) < 0.5 || Math.abs(p[2] - 35) < 0.5 || Math.abs(Math.hypot(p[0] - cx, p[2] - 35) - 3.5) < 0.5) ? hex('#3a2418') : hex('#f07a2a') })));
  S.push(wedge(36, 76, 60, 88, 14, 10, '-y', plain('#2a5ad0'), { thick: 1.2 }));
  for (const x of [37, 59]) S.push(box(x - 0.6, 86, 0, x + 0.6, 87.2, 10, plain('#e8e8ec')));
  S.push(...lampPost(8, 8, 22), ...lampPost(88, 88, 22), ...lampPost(88, 8, 22), ...lampPost(8, 88, 22));
  S.push(...parked(80, 66, 'y', 2, 1));
  S.push(...flag(26, 86, 0, '#f06a2a'), ...flag(70, 86, 0, '#2a5ad0'));
  return { w: 3, d: 3, solids: S };
}

/* ---------- civic ---------- */
export function cityHall() {
  const S = [pave(0, 0, 64, 64, '#e6dfcf', 0.3, { grid: 8 })];
  const W = wall({ base: '#f2ead8', stucco: true, windows: { pu: 8, pv: 13, w: 4, h: 8, ou: 2, ov: 4, frame: '#d8ccb0', glass: '#88b8d8', v0: 3, v1: 27, sill: '#ffffff' }, bands: [{ v0: 27, v1: 29, c: '#d8ccb0' }] });
  S.push(box(4, 8, 0, 48, 44, 29, W), box(3, 7, 29, 49, 45, 31, plain('#e0d4b8')));
  /* the portico: columns and a pediment */
  for (let k = 0; k < 5; k++) S.push(cyl(14 + k * 6, 47.5, 1.3, 2, 22, wall({ base: '#ffffff' })));
  S.push(box(10, 44, 0, 40, 51, 2, plain('#e8e2d4')), box(10, 44, 22, 40, 50, 24, plain('#f4eee0')), gable(10, 44, 40, 50.5, 24, 31, 'x', gableEnd(wall({ base: '#f4eee0' }), shingles('#7a8a9a'))));
  S.push(box(21, 50, 0, 29, 56, 1, plain('#d8d0c0')));
  /* the dome */
  S.push(cyl(26, 26, 10, 31, 37, wall({ base: '#f2ead8', windows: { pu: 4, pv: 10, w: 2, h: 4, ou: 0, ov: 1, glass: '#88b8d8' } })), ell(26, 26, 37, 10, 10, 11, (p, n) => ({ c: mod(Math.atan2(p[1] - 26, p[0] - 26) * 8 / Math.PI, 1) < 0.15 ? hex('#a87a3a') : hex('#d8a848') }), { cut: 37 }), cyl(26, 26, 0.8, 47, 53, plain('#d8a848')));
  S.push(...flag(56, 54, 0, '#3a78d8'), ...tree(58, 8, 0.6, 2, 1), ...tree(6, 58, 0.6, 2, 2));
  return { w: 2, d: 2, solids: S };
}
export function storage() {
  const S = [lines(0, 0, 64, 64, '#bdb7ac')];
  const W = wall({ base: '#d6b05a', siding: true, doors: [{ face: 'left', u0: 10, u1: 30, h: 16, color: '#8a6a3a', frame: '#5a4020' }, { face: 'right', u0: 16, u1: 30, h: 14, color: '#8a6a3a', frame: '#5a4020' }] });
  S.push(box(4, 6, 0, 46, 46, 22, W));
  /* a curved roof as a half cylinder along x: made of slats */
  for (let k = 0; k <= 10; k++) { const a = k / 10 * Math.PI, y = 26 - Math.cos(a) * 21, z = 22 + Math.sin(a) * 10; S.push(box(3, y - 2.2, z - 1.2, 47, y + 2.2, z + 1.2, plain('#a8483a'))); }
  /* crates and barrels */
  for (const [x, y, h] of [[50, 10, 6], [56, 10, 6], [50, 16, 6], [50, 10, 12]]) S.push(box(x, y, h - 6, x + 5.5, y + 5.5, h, (p, n) => ({ c: mod(p[0] + p[1] + p[2], 3) < 0.6 ? hex('#8a6a3a') : hex('#c89a5a') })));
  for (const [x, y] of [[54, 26], [58, 30], [54, 32]]) S.push(cyl(x, y, 2.4, 0, 6, wall({ base: '#4a7ab8', bands: [{ v0: 2, v1: 2.8, c: '#2a4a78' }, { v0: 4.2, v1: 5, c: '#2a4a78' }] })));
  S.push(...car(56, 54, 'y', '#e8a030', 'truck'));
  return { w: 2, d: 2, solids: S };
}
export function market() {
  const S = [pave(0, 0, 64, 64, '#d8d0bc', 0.3, { grid: 8 })];
  S.push(box(6, 6, 0, 40, 30, 20, wall({ base: '#7aaad0', panels: 5, doors: [{ face: 'left', u0: 14, u1: 30, h: 14, color: '#e8e4d8', frame: '#3a4a5a' }] })), hip(4, 4, 42, 32, 20, 26, shingles('#3a5a7a')));
  /* stalls with colored roofs */
  for (let k = 0; k < 3; k++) {
    const x = 8 + k * 17, col = ['#e0403a', '#f0b030', '#4aa070'][k];
    S.push(box(x, 40, 0, x + 12, 48, 6, plain('#c89a5a')), gable(x - 1, 38, x + 13, 50, 12, 17, 'x', (p, n) => ({ c: n[2] < 0.2 ? hex('#f4efe4') : mod(p[0], 4) < 2 ? hex(col) : hex('#f4efe4') })));
    for (const yy of [40.5, 46.5]) S.push(box(x, yy, 6, x + 0.8, yy + 0.8, 12, plain('#8a6a3a')), box(x + 11.2, yy, 6, x + 12, yy + 0.8, 12, plain('#8a6a3a')));
    for (let c = 0; c < 4; c++) S.push(ell(x + 2 + c * 2.7, 47, 6.8, 1.2, 1.2, 1, plain(['#e05030', '#f0c040', '#70c050', '#f08a30'][(c + k) % 4])));
  }
  S.push(...car(54, 16, 'y', '#f4f4f4', 'truck'));
  return { w: 2, d: 2, solids: S };
}

/* ---------- stores: one 2x2 shop each ---------- */
export const STORE_STYLE = {
  supplies: { wall: '#c89a6a', awn: '#e07a30', sign: '#7a4a2a', brick: true, roof: '#6a4a3a', emblem: ['XXXXXX', 'X.X..X', 'XXXXXX', 'X..X.X', 'XXXXXX'], ec: '#e8b060' },
  hardware: { wall: '#9aa8b4', awn: '#d83a3a', sign: '#2a3a4a', roof: '#4a5868', emblem: ['XXXX..', 'XXXXXX', '..XX..', '..XX..', '..XX..'], ec: '#f2c84a' },
  farmers: { wall: '#f2e2b8', awn: '#4aa04a', sign: '#3a7a3a', roof: '#a8683a', gable: true, emblem: ['..XX..', '.XXXX.', 'XXXXXX', '.XXXX.', '..XX..'], ec: '#f07a2a' },
  furniture: { wall: '#e0cfb8', awn: '#8a5a3a', sign: '#5a3a2a', roof: '#5a4a44', emblem: ['X....X', 'XXXXXX', 'X....X', 'XXXXXX', 'X....X'], ec: '#f2e0c0' },
  garden: { wall: '#d8ecc8', awn: '#3a9a5a', sign: '#2a6a3a', roof: '#3a6a4a', greenhouse: true, emblem: ['..X...', '.XXX..', 'XXXXX.', '..X...', '..X...'], ec: '#7ad070' },
  donut: { wall: '#f8d8e4', awn: '#e05a9a', sign: '#c03a7a', roof: '#a03a6a', donut: true, emblem: ['.XXXX.', 'XX..XX', 'X....X', 'XX..XX', '.XXXX.'], ec: '#ffb0d0' },
  sports: { wall: '#2a4a8a', awn: '#f06a2a', sign: '#f06a2a', roof: '#1a2a5a', ball: true, emblem: ['.XXXX.', 'X.XX.X', 'XXXXXX', 'X.XX.X', '.XXXX.'], ec: '#f07a2a' },
  fashion: { wall: '#f4f0f4', awn: '#2a2a32', sign: '#2a2a32', roof: '#3a3a44', emblem: ['..XX..', '.X..X.', 'XXXXXX', 'X....X', 'XXXXXX'], ec: '#e8c060' },
};
export function store(id) {
  const st = STORE_STYLE[id], S = [pave(0, 0, 64, 64, '#d8d2c4', 0.3, { grid: 8 })];
  const h = 24;
  const W = wall({ base: st.wall, brick: !!st.brick, windows: { pu: 10, pv: 40, w: 7, h: 9, ou: 3, ov: 15, frame: '#ffffff', glass: '#8cc4e4', v0: 14, v1: 24, faces: ['right'] },
    doors: [{ face: 'left', u0: 10, u1: 18, h: 11, glass: '#a8d8f0', frame: '#3a3a44' }, { face: 'left', u0: 20, u1: 40, h: 10, glass: '#9cd0ec', frame: '#3a3a44' }], seed: id.length });
  S.push(box(6, 8, 0, 46, 42, h, W));
  if (st.gable) S.push(gable(4, 6, 48, 44, h, h + 12, 'x', gableEnd(W, shingles(st.roof))));
  else if (st.greenhouse) { S.push(box(5, 7, h, 47, 43, h + 1.5, plain('#e8f0e8'))); S.push(gable(8, 10, 44, 40, h + 1.5, h + 12, 'x', (p, n) => ({ c: mod(p[0], 4) < 0.6 ? hex('#e8f0e8') : mix(hex('#9ad0b0'), [255, 255, 255], mod(p[0] + p[2], 8) < 1.5 ? 0.4 : 0), e: [190, 255, 200] }))); }
  else { S.push(box(5, 7, h, 47, 43, h + 2, plain(st.roof))); S.push(...acUnit(12, 14, h + 2), ...acUnit(30, 20, h + 2)); }
  S.push(awning(8, 44, 42, 12, st.awn));
  S.push(signL(12, 40, 42, 16, 22, st.sign));
  S.push(emblemL(41, 43.3, 15.5, st.emblem, { '.': st.sign, X: st.ec }));
  if (st.donut) { S.push(cyl(26, 26, 9, h + 2, h + 4, plain('#f4d8a8'))); for (let k = 0; k < 20; k++) { const a = k / 20 * Math.PI * 2; S.push(ell(26 + Math.cos(a) * 8, 26 + Math.sin(a) * 8, h + 10, 4, 4, 4, (p, n) => ({ c: n[2] > 0.25 ? (hash(Math.floor(p[0]), Math.floor(p[1]), 3) < 0.12 ? hex(['#ffffff', '#5ad0f0', '#f0e040'][Math.floor(hash(Math.floor(p[0]), Math.floor(p[1]), 4) * 3)]) : hex('#f26aa8')) : hex('#d8a060') }), { noShadow: true, group: 900 })); } }
  if (st.ball) S.push(cyl(26, 26, 3, h + 2, h + 6, plain('#3b3f48')), ell(26, 26, h + 14, 8, 8, 8, (p, n) => ({ c: (Math.abs(p[0] - 26) < 0.7 || Math.abs(p[2] - h - 14) < 0.7 || Math.abs(Math.hypot(p[1] - 26, p[2] - h - 14) - 6) < 0.7) ? hex('#3a2418') : hex('#f07a2a'), e: null })));
  /* a planter and a bench out front */
  S.push(box(48, 44, 0, 54, 60, 3, wall({ base: '#b8a890' })), box(48.5, 44.5, 3, 53.5, 59.5, 4, leaves('#4fa648', { flowers: 0.15, flowerColor: st.awn })));
  S.push(...bench(22, 56, 'x'), ...lampPost(6, 58, 13));
  return { w: 2, d: 2, solids: S };
}

/* ---------- construction: a fenced site, a frame going up, a crane ---------- */
export function construction(n) {
  const L = n * T, S = [box(0, 0, -1, L, L, 0.2, (p, n2, q) => ({ c: hash(Math.floor(p[0]), Math.floor(p[1]), 1) < 0.2 ? hex('#a88a60') : hex('#b89a6a') }))];
  const fz = n === 1 ? 14 : 30;
  S.push(box(L * 0.2, L * 0.2, 0, L * 0.75, L * 0.75, 2, plain('#c8c4bc')));
  for (let x = 0.2; x <= 0.76; x += 0.11) for (let y = 0.2; y <= 0.76; y += 0.11) if (x < 0.22 || x > 0.73 || y < 0.22 || y > 0.73) S.push(box(L * x, L * y, 2, L * x + 1.2, L * y + 1.2, fz, plain('#e0a030')));
  for (let z = 10; z < fz; z += 10) S.push(box(L * 0.2, L * 0.2, z, L * 0.76, L * 0.76, z + 1.2, (p, nn) => ({ c: nn[2] > 0.7 && p[0] > L * 0.22 && p[0] < L * 0.74 && p[1] > L * 0.22 && p[1] < L * 0.74 ? hex('#9a9690') : hex('#e0a030') })));
  /* the crane */
  const cx = L * 0.86, cy = L * 0.14, ch = fz + 22;
  S.push(box(cx - 1.5, cy - 1.5, 0, cx + 1.5, cy + 1.5, ch, (p, nn) => ({ c: mod(p[2], 4) < 1 ? hex('#a87a20') : hex('#f2c040') })));
  S.push(box(cx - 30 * n * 0.8, cy - 1, ch, cx + 8, cy + 1, ch + 2, (p) => ({ c: mod(p[0], 4) < 1 ? hex('#a87a20') : hex('#f2c040') })), box(cx + 4, cy - 2, ch - 3, cx + 9, cy + 2, ch + 0.5, plain('#5a5f68')));
  S.push(box(cx - 20 * n * 0.8, cy - 0.2, ch - 14, cx - 20 * n * 0.8 + 0.4, cy + 0.2, ch, plain('#3b3f48'), { noShadow: true }), box(cx - 20 * n * 0.8 - 2, cy - 2, ch - 17, cx - 20 * n * 0.8 + 2.4, cy + 2, ch - 14, plain('#8a6a3a')));
  /* the site fence along the front edges, orange and white */
  const fm = (p) => ({ c: mod(p[0] + p[1], 6) < 3 ? hex('#f07a2a') : hex('#f4f4f0') });
  S.push(box(0, L - 1, 0, L, L, 4, fm), box(L - 1, 0, 0, L, L, 4, fm));
  S.push(box(L * 0.05, L * 0.7, 0, L * 0.05 + 6, L * 0.7 + 4, 3, plain('#8a6a3a')), cone(L * 0.12, L * 0.9, 3, 0, 4, plain('#c8b080')));
  return { w: n, d: n, solids: S };
}

/* ---------- props ---------- */
export function lampProp() { return { w: 1, d: 1, solids: [...lampPost(3, 3, 13)], shadowLot: false }; }
export function rocks(seed) {
  const S = [];
  for (let k = 0; k < 3; k++) S.push(ell(8 + hash(k, seed, 1) * 16, 8 + hash(k, seed, 2) * 16, 1, 3 + hash(k, seed, 3) * 3, 3 + hash(k, seed, 4) * 2.5, 2.5 + hash(k, seed, 5) * 2, (p, n, q) => ({ c: hash(Math.floor(p[0]), Math.floor(p[1]), Math.floor(p[2]), seed) < 0.25 ? hex('#8e9296') : hex('#a8acb0') })));
  return { w: 1, d: 1, solids: S };
}
/* a car alone, facing along a direction, for the traffic: centered on its tile */
export function carSprite(kind, col, dir) {
  const ax = dir[1], sg = dir[0] === '+' ? 1 : -1, S = car(16, 16, ax, col, kind);
  const L = kind === 'van' ? 15 : kind === 'bus' ? 30 : kind === 'truck' ? 20 : 13, W = kind === 'bus' ? 8 : 7;
  const head = lamp('#fff8d8', [255, 250, 220]), tail = lamp('#e02a2a', [255, 60, 50]);
  for (const s of [-1, 1]) {
    const f = 16 + sg * L / 2, b = 16 - sg * L / 2, o = 16 + s * (W / 2 - 1.5);
    if (ax === 'x') { S.push(box(Math.min(f, f + sg * 0.6), o - 0.8, 2.6, Math.max(f, f + sg * 0.6), o + 0.8, 3.6, head), box(Math.min(b, b - sg * 0.6), o - 0.8, 2.6, Math.max(b, b - sg * 0.6), o + 0.8, 3.6, tail)); }
    else { S.push(box(o - 0.8, Math.min(f, f + sg * 0.6), 2.6, o + 0.8, Math.max(f, f + sg * 0.6), 3.6, head), box(o - 0.8, Math.min(b, b - sg * 0.6), 2.6, o + 0.8, Math.max(b, b - sg * 0.6), 3.6, tail)); }
  }
  if (kind === 'police' || kind === 'fire' || kind === 'ambulance') S.push(box(14.5, 14.5, kind === 'police' ? 9.6 : 12, 17.5, 17.5, kind === 'police' ? 10.6 : 13, lamp(kind === 'police' ? '#3a6aff' : '#ff3a3a', kind === 'police' ? [90, 130, 255] : [255, 70, 60])));
  return { w: 1, d: 1, solids: S, outlineBase: true };
}

/* ---------- v2: education, entertainment, the beach ---------- */
const sandYard = (w, d, seed = 0) => box(0, 0, -1, w * T, d * T, 0, (p, n) => n[2] < 0.7 ? { c: hex('#c8a86e') } : { c: hash(Math.floor(p[0]), Math.floor(p[1]), seed) < 0.1 ? hex('#e6cf98') : hash(Math.floor(p[0] / 2), Math.floor(p[1] / 2), seed + 1) < 0.2 ? hex('#f2dda8') : hex('#ecd6a0') });
export function library() {
  const S = [pave(0, 0, 64, 64, '#ddd5c4', 0.3, { grid: 8 })];
  const W = wall({ base: '#b8644a', brick: true, windows: { pu: 9, pv: 13, w: 5, h: 10, ou: 2, ov: 3, frame: '#f2ead8', glass: '#9cc8e0', v0: 3, v1: 26, lit: 0.6, sill: '#f2ead8' }, bands: [{ v0: 0, v1: 2, c: '#e8dcc4' }, { v0: 26, v1: 28, c: '#e8dcc4' }] });
  S.push(box(6, 6, 0, 50, 40, 28, W), box(5, 5, 28, 51, 41, 30, plain('#e8dcc4')));
  /* a stone portico with columns and wide steps */
  S.push(box(16, 40, 0, 40, 50, 1.2, plain('#e8e2d4')), box(17, 40, 1.2, 39, 48, 2.4, plain('#f0eadc')));
  for (let k = 0; k < 4; k++) S.push(cyl(19.5 + k * 5.6, 46, 1.2, 2.4, 22, wall({ base: '#fbf7ee' })));
  S.push(box(16, 40, 22, 40, 48, 24, plain('#f4eee0')), gable(16, 40, 40, 48.5, 24, 30, 'x', gableEnd(wall({ base: '#f4eee0' }), shingles('#4a6a5a'))));
  /* a green roof with a skylight */
  S.push(hip(4, 4, 52, 42, 30, 38, shingles('#4a6a5a')), box(22, 16, 37, 34, 28, 39, (p, n) => ({ c: n[2] > 0.5 ? hex('#a8d8f0') : hex('#e8dcc4'), e: [255, 220, 150] })));
  /* a book emblem over the door, a reading bench, trees */
  S.push(emblemL(24.5, 48.6, 25, ['XXX.XXX', 'X.XXX.X', 'XXX.XXX'], { '.': '#f4eee0', X: '#3a6a9a' }));
  S.push(...bench(44, 54, 'x'), ...bench(6, 54, 'x'), ...lampPost(56, 46, 14), ...tree(56, 10, 0.6, 0, 4), ...tree(58, 26, 0.55, 2, 5));
  return { w: 2, d: 2, solids: S };
}
export function cinema() {
  const S = [pave(0, 0, 64, 64, '#2e2a36', 0.3, { grid: 8 })];
  const W = wall({ base: '#8a2a3a', panels: 4, bands: [{ v0: 0, v1: 3, c: '#3a1a24' }, { v0: 30, v1: 32, c: '#f2c84a' }], doors: [{ face: 'left', u0: 14, u1: 34, h: 11, glass: '#ffd890', frame: '#f2c84a' }] });
  S.push(box(6, 6, 0, 48, 42, 32, W), box(5, 5, 32, 49, 43, 34, plain('#3a1a24')));
  /* the marquee: a lit canopy with bulbs, and posters either side */
  S.push(box(8, 42, 13, 46, 52, 18, (p, n) => ({ c: n[2] > 0.5 ? hex('#f4f0e0') : mod(p[0] + p[1], 3) < 1.2 ? hex('#fff0a0') : hex('#f2c84a'), e: n[2] > 0.5 ? null : [255, 230, 140] })));
  S.push(box(9, 51.8, 14, 45, 52.4, 17.4, (p, n) => ({ c: mod(p[0], 6) < 4 ? hex('#1a1a22') : hex('#fff4c0'), e: mod(p[0], 6) < 4 ? null : [255, 240, 190] })));
  for (const x of [4, 39]) S.push(box(x + 4, 42, 2, x + 9, 42.8, 10, (p, n) => ({ c: hex(x < 20 ? '#3a8ae0' : '#e05a8a'), e: x < 20 ? [120, 180, 255] : [255, 130, 180] })));
  /* the tall blade sign */
  S.push(box(44, 30, 10, 47, 34, 54, (p, n) => ({ c: mod(p[2], 7) < 1.2 ? hex('#ffe080') : hex('#c0303a'), e: mod(p[2], 7) < 1.2 ? [255, 230, 130] : null })));
  S.push(box(44.5, 29.5, 52, 46.5, 34.5, 56, lamp('#fff4c0', [255, 245, 200])));
  S.push(...acUnit(14, 12, 34), ...acUnit(30, 16, 34), ...lampPost(58, 58, 14));
  return { w: 2, d: 2, solids: S };
}
export function beachHut() {
  const S = [sandYard(1, 1, 3)];
  /* a lifeguard tower on stilts */
  for (const [x, y] of [[5, 5], [15, 5], [5, 15], [15, 15]]) S.push(box(x, y, 0, x + 1.4, y + 1.4, 12, plain('#e8e0d0')));
  S.push(box(4, 4, 12, 17, 17, 13.5, plain('#c89a5a')), box(5, 5, 13.5, 16, 16, 21, wall({ base: '#e0403a', windows: { pu: 11, pv: 7, w: 7, h: 4, ou: 2, ov: 2, frame: '#ffffff', glass: '#9cd8f0' } })), wedge(3, 3, 18, 18, 21, 25, 'x', plain('#f4f4f0'), { thick: 1 }));
  S.push(wedge(17, 8, 24, 13, 0, 12, '-x', plain('#c89a5a'), { thick: 1 }));
  S.push(...flag(19, 4, 0, '#f2c84a'));
  /* an umbrella and towels */
  S.push(cyl(24, 24, 0.5, 0, 9, plain('#e8e0d0')), cone(24, 24, 7, 8, 12, (p, n) => ({ c: mod(Math.atan2(p[1] - 24, p[0] - 24) * 4 / Math.PI, 2) < 1 ? hex('#3a8ae0') : hex('#ffffff') })));
  S.push(box(18, 24, 0, 22, 31, 0.5, plain('#f07a9a')), box(26, 16, 0, 31, 20, 0.5, plain('#f2c84a')));
  S.push(ell(27, 28, 1.6, 1.6, 1.6, 1.6, (p, n) => ({ c: p[2] > 1.6 ? hex('#ffffff') : hex('#e0403a') })));
  return { w: 1, d: 1, solids: S };
}
export function lighthouse() {
  const S = [sandYard(1, 1, 7)];
  S.push(ell(8, 24, 0, 6, 5, 3, plain('#8a8a90')), ell(25, 8, 0, 5, 6, 3, plain('#7a7a82')));
  /* the keeper's cottage */
  S.push(box(18, 18, 0, 30, 30, 8, wall({ base: '#f4f0e8', windows: { pu: 12, pv: 8, w: 3, h: 3, ou: 4, ov: 2, frame: '#2a4a6a', glass: '#9cd8f0', lit: 0.8 } })), gable(17, 17, 31, 31, 8, 13, 'x', gableEnd(wall({ base: '#f4f0e8' }), shingles('#c0303a'))));
  /* the striped tower and its lamp room */
  S.push(cyl(12, 12, 6, 0, 52, (p, n) => ({ c: mod(p[2], 14) < 7 ? hex('#e0403a') : hex('#f8f6f0') })));
  S.push(cyl(12, 12, 7.5, 52, 54, plain('#2a2a32')), cyl(12, 12, 4.5, 54, 60, (p, n) => ({ c: mod(Math.atan2(p[1] - 12, p[0] - 12) * 6 / Math.PI, 2) < 0.3 ? hex('#2a2a32') : hex('#fff6c0'), e: [255, 240, 170] })));
  S.push(cone(12, 12, 5.5, 60, 66, plain('#2a2a32')), cyl(12, 12, 0.5, 66, 70, plain('#2a2a32')));
  return { w: 1, d: 1, solids: S };
}
export function university() {
  const S = [yard(3, 3, { seed: 31, c: '#78c560' })];
  /* paths across the quad */
  S.push(box(0, 44, -1, 96, 52, 0.3, plain('#d8c8a0')), box(44, 52, -1, 52, 96, 0.3, plain('#d8c8a0')));
  const W = wall({ base: '#d8c4a0', stucco: true, windows: { pu: 8, pv: 11, w: 4, h: 7, ou: 2, ov: 2, frame: '#f4eee0', glass: '#8cbcd8', v0: 3, v1: 30, lit: 0.7 }, bands: [{ v0: 30, v1: 32, c: '#b8a480' }], doors: [{ face: 'left', u0: 30, u1: 40, h: 12, color: '#6a4a2a', frame: '#f4eee0' }] });
  /* the great hall with its clock tower */
  S.push(box(6, 6, 0, 74, 36, 32, W), gable(4, 4, 76, 38, 32, 44, 'x', gableEnd(W, shingles('#4a5a7a'))));
  S.push(box(32, 30, 0, 46, 44, 58, wall({ base: '#d8c4a0', stucco: true, windows: { pu: 14, pv: 12, w: 3, h: 6, ou: 5, ov: 3, frame: '#f4eee0', glass: '#8cbcd8', v0: 4, v1: 40 } })));
  S.push(box(31.5, 43.6, 44, 46.5, 44.4, 54, (p, n) => { const r = Math.hypot(p[0] - 39, p[2] - 49); return { c: r < 4.2 ? (r < 3.4 ? (Math.abs(p[0] - 39) < 0.5 && p[2] > 49 || Math.abs(p[2] - 49) < 0.5 && p[0] > 39 ? hex('#2a2a32') : hex('#fff8e0')) : hex('#c8a040')) : hex('#d8c4a0'), e: r < 3.4 ? [255, 240, 200] : null }; }));
  S.push(hip(30, 28, 48, 46, 58, 70, shingles('#4a5a7a')), cyl(39, 37, 0.5, 70, 75, plain('#c8a040')));
  /* a side wing */
  S.push(box(6, 58, 0, 36, 88, 24, W), hip(4, 56, 38, 90, 24, 34, shingles('#4a5a7a')));
  /* the quad: a fountain, trees, benches, students' bikes */
  S.push(cyl(70, 70, 8, 0, 2, wall({ base: '#d8d0c0' })), cyl(70, 70, 7, 0, 2.4, (p, n) => ({ c: n[2] > 0.5 ? hex('#6ab8ee') : hex('#c8c0b0'), flat: n[2] > 0.5 })), cyl(70, 70, 1.2, 2, 7, plain('#e8e0d0')));
  for (const [x, y, k] of [[58, 60, 1], [86, 58, 2], [88, 86, 3], [60, 88, 4], [86, 8, 5], [88, 30, 6]]) S.push(...tree(x, y, 0.75, k % 3 === 0 ? 1 : 0, k));
  S.push(...bench(56, 76, 'x'), ...bench(76, 56, 'y'), ...lampPost(52, 56, 14), ...lampPost(92, 52, 14));
  S.push(...flag(80, 40, 0, '#3a5ab0'));
  return { w: 3, d: 3, solids: S };
}
/* boats, for the sea and the lake: a sailboat and a little ferry, facing along x or y */
export function boat(kind, dir) {
  const ax = dir[1], sg = dir[0] === '+' ? 1 : -1, S = [];
  const L = kind === 'ferry' ? 26 : 16, Wd = kind === 'ferry' ? 10 : 7, c = 16;
  const R = (u0, v0, z0, u1, v1, z1, m) => ax === 'x' ? box(c + Math.min(u0 * sg, u1 * sg), c + v0, z0, c + Math.max(u0 * sg, u1 * sg), c + v1, z1, m) : box(c + v0, c + Math.min(u0 * sg, u1 * sg), z0, c + v1, c + Math.max(u0 * sg, u1 * sg), z1, m);
  const hull = kind === 'ferry' ? '#f4f4f0' : '#f8f6f0', stripe = kind === 'ferry' ? '#2a5ab0' : '#e0403a';
  S.push(R(-L / 2, -Wd / 2, -1, L / 2 - 4, Wd / 2, 2, plain(hull)), R(L / 2 - 4, -Wd / 2 + 1.5, -1, L / 2, Wd / 2 - 1.5, 2, plain(hull)), R(-L / 2, -Wd / 2 - 0.1, 0, L / 2 - 4, Wd / 2 + 0.1, 0.8, plain(stripe)));
  if (kind === 'ferry') {
    S.push(R(-L / 2 + 3, -Wd / 2 + 1, 2, L / 2 - 7, Wd / 2 - 1, 7, wall({ base: '#f4f4f0', windows: { pu: 4, pv: 5, w: 2.5, h: 2, ou: 0.8, ov: 2, glass: '#5a8ab8', lit: 0.9 } })), R(-L / 2 + 2, -Wd / 2 + 0.5, 7, L / 2 - 6, Wd / 2 - 0.5, 8, plain(stripe)));
    S.push(R(-2, -1.5, 8, 1, 1.5, 12, plain('#e0403a')));
  } else {
    const mx = ax === 'x' ? c + sg * 1 : c, my = ax === 'x' ? c : c + sg * 1;
    S.push(cyl(mx, my, 0.5, 2, 22, plain('#8a6a4a')));
    /* the sail: a thin slab that narrows to the top */
    for (let k = 0; k < 9; k++) { const h = 3 + k * 2, len = 9 * (1 - k / 10); S.push(R(1 - len, -0.3, h, 1, 0.3, h + 2, plain(k % 4 === 3 ? '#e0403a' : '#ffffff'))); }
  }
  return { w: 1, d: 1, solids: S, outlineBase: true };
}
/* a little plane towing a banner, flying along +x */
export function plane() {
  const S = [];
  S.push(box(30, 14, 40, 46, 18, 44, plain('#f4f4f0')), box(46, 14.5, 40.5, 49, 17.5, 43.5, plain('#e0403a')));
  S.push(box(36, 4, 43, 41, 28, 44, plain('#e0403a')), box(30, 11, 44, 32.5, 21, 45, plain('#f4f4f0')), box(30, 15.4, 44, 32.5, 16.6, 48, plain('#e0403a')));
  S.push(box(41, 15, 44, 44, 17, 45.5, plain('#7ab8e0')));
  /* the banner and its line */
  S.push(box(14, 15.8, 42, 30, 16.2, 42.4, plain('#3a3a40')));
  S.push(box(0, 15.8, 38, 14, 16.2, 45, (p, n) => ({ c: mod(p[0], 4) < 2 && p[2] > 40 && p[2] < 43 ? hex('#e0403a') : hex('#fff4c0') })));
  return { w: 2, d: 1, solids: S, outlineBase: true };
}
/* a home that burned: charred walls and a tarp, until it's fixed */
export function ruin() {
  const S = [yard(2, 2, { seed: 41, c: '#8a9a5a' })];
  S.push(box(12, 12, 0, 50, 48, 10, wall({ base: '#4a4440' })), box(14, 14, 10, 48, 46, 11, plain('#2a2420')));
  S.push(box(20, 20, 11, 40, 40, 12, plain('#3a7ad0')));
  return { w: 2, d: 2, solids: S };
}

/* ---------- more to build ---------- */
export function playground() {
  const S = [yard(1, 1, { seed: 44, c: '#72c45c' })];
  /* a sandbox, a slide, swings and a little roundabout */
  S.push(box(3, 18, -1, 14, 29, 0.6, (p, n) => ({ c: n[2] > 0.5 ? hex('#ecd9a0') : hex('#c89a5a') })));
  S.push(ell(8, 23, 0.6, 2, 2, 1.2, plain('#e0403a')));
  for (const [x, y] of [[18, 4], [26, 4], [18, 8], [26, 8]]) S.push(box(x, y, 0, x + 1, y + 1, 11, plain('#3a8ae0')));
  S.push(box(17.5, 3.5, 11, 27.5, 9.5, 12, plain('#f2c84a')), wedge(18.5, 9.5, 26.5, 22, 0.5, 11, '-y', plain('#e0403a'), { thick: 1.2 }));
  S.push(box(3, 4, 0, 4, 5, 12, plain('#8a8a90')), box(13, 4, 0, 14, 5, 12, plain('#8a8a90')), box(3, 4, 12, 14, 5, 13, plain('#8a8a90')));
  for (const x of [6, 10]) S.push(box(x, 4.3, 4, x + 0.4, 4.7, 12, plain('#55555c')), box(x - 1, 3.6, 3.4, x + 1.4, 5.4, 4.2, plain('#f2c84a')));
  S.push(cyl(24, 26, 4, 0.5, 1.6, (p, n) => ({ c: mod(Math.atan2(p[1] - 26, p[0] - 24) * 3 / Math.PI, 2) < 1 ? hex('#4dd4ac') : hex('#ffffff') })), cyl(24, 26, 0.6, 1.6, 5, plain('#e0403a')));
  S.push(...tree(5, 12, 0.5, 0, 4));
  return { w: 1, d: 1, solids: S };
}
export function pool() {
  const S = [pave(0, 0, 64, 64, '#e8e0cc', 0.3, { grid: 8 })];
  /* the pool with lane ropes, a diving board, loungers, a changing hut */
  S.push(box(8, 20, -1, 56, 56, 1.4, plain('#f4f4f0')));
  S.push(box(10, 22, -1, 54, 54, 1.5, (p, n) => { if (n[2] < 0.5) return { c: hex('#f4f4f0') }; const lane = mod(p[0] - 10, 11) < 0.7; const w = mod(p[0] * 0.7 + p[1] * 1.3 + Math.sin(p[1] * 0.6) * 2, 6) < 0.9; return { c: lane ? hex(mod(p[1], 4) < 2 ? '#e0403a' : '#ffffff') : w ? hex('#bfeeff') : hex('#3fb4ec'), flat: true }; }));
  S.push(box(30, 14, 1.4, 34, 26, 2.2, plain('#f4f4f0')), box(30.5, 14, 0, 33.5, 17, 1.4, plain('#8a8a90')));
  S.push(box(6, 4, 0, 26, 14, 10, wall({ base: '#4dd4ac', windows: { pu: 10, pv: 8, w: 6, h: 4, ou: 2, ov: 3, frame: '#ffffff', glass: '#9cd8f0' } })), box(5, 3, 10, 27, 15, 11.5, plain('#f4f4f0')));
  for (const y of [26, 36, 46]) S.push(box(57.5, y, 0.4, 62, y + 5, 1.6, plain(y === 36 ? '#f2c84a' : '#f07a9a')));
  S.push(cyl(44, 9, 0.5, 0, 10, plain('#e8e0d0')), cone(44, 9, 8, 9, 13, (p, n) => ({ c: mod(Math.atan2(p[1] - 9, p[0] - 44) * 4 / Math.PI, 2) < 1 ? hex('#e0403a') : hex('#ffffff') })));
  S.push(ell(20, 40, 1, 2, 2, 1, plain('#f2c84a')), ell(42, 30, 1, 2, 2, 1, plain('#ff8ab0')));
  S.push(...lampPost(4, 60, 13));
  return { w: 2, d: 2, solids: S };
}
export function clockTower() {
  const S = [pave(0, 0, 32, 32, '#d8d0c0', 0.3, { grid: 8 })];
  const brick = wall({ base: '#b8603c', panels: 2, bands: [{ v0: 0, v1: 3, c: '#7a3a24' }], doors: [{ face: 'left', u0: 4, u1: 10, h: 9, glass: '#3a2618', frame: '#f4e8c8' }] });
  S.push(box(9, 9, 0, 23, 23, 44, brick), box(8, 8, 44, 24, 24, 46, plain('#f4e8c8')));
  /* the clock faces */
  const face = (p, n) => { const u = Math.abs(n[0]) > 0.5 ? p[1] - 16 : p[0] - 16, v = p[2] - 53; const r = Math.hypot(u, v); if (n[2] > 0.5) return { c: hex('#7a3a24') }; return r < 4.6 ? ((Math.abs(u) < 0.5 && v > 0 && v < 3.6) || (Math.abs(v) < 0.5 && u > 0 && u < 2.8) ? { c: hex('#1a1a22') } : { c: hex('#fff8e0'), e: [255, 240, 190] }) : r < 5.6 ? { c: hex('#f2c84a') } : { c: hex('#b8603c') }; };
  S.push(box(9.5, 9.5, 46, 22.5, 22.5, 60, face));
  S.push(wedge(8, 8, 24, 16, 60, 70, 'y', plain('#3a5a8a'), { thick: 1.4 }), wedge(8, 16, 24, 24, 60, 70, '-y', plain('#34507c'), { thick: 1.4 }));
  S.push(cyl(16, 16, 0.5, 69, 76, plain('#f2c84a')));
  S.push(...bench(22, 26, 'x'), ...lampPost(4, 27, 12), ell(5, 5, 1, 3, 3, 1.6, leaves('#4fa648', { flowers: 0.35, flowerColor: '#ff8ab0' })));
  return { w: 1, d: 1, solids: S };
}
export function foodStand() {
  const S = [pave(0, 0, 32, 32, '#d8d0c0', 0.3, { grid: 8 })];
  /* a taco stand with a striped awning, a menu board and two tables */
  S.push(box(5, 5, 0, 21, 15, 9, wall({ base: '#f2c84a', bands: [{ v0: 0, v1: 2, c: '#c0303a' }] })));
  S.push(box(5, 14.5, 5, 21, 15.5, 8.4, (p, n) => ({ c: hex('#3a2a20') })));
  S.push(box(3, 3, 9, 23, 19, 10.2, (p, n) => ({ c: mod(p[0], 5) < 2.5 ? hex('#e0403a') : hex('#ffffff') })), wedge(3, 19, 23, 24, 6.5, 10.2, '-y', (p, n) => ({ c: mod(p[0], 5) < 2.5 ? hex('#e0403a') : hex('#ffffff') }), { thick: 0.8 }));
  S.push(box(23.5, 8, 0, 24.3, 14, 9, (p, n) => ({ c: p[2] > 3 ? hex('#2a2a32') : hex('#8a8a90') })));
  for (const [x, y] of [[8, 26], [22, 27]]) S.push(cyl(x, y, 0.5, 0, 3.4, plain('#8a8a90')), cyl(x, y, 3, 3.4, 4, plain('#ffffff')), box(x - 5, y - 0.8, 0, x - 3.6, y + 0.8, 2.2, plain('#e0403a')), box(x + 3.6, y - 0.8, 0, x + 5, y + 0.8, 2.2, plain('#3a8ae0')));
  S.push(cyl(27, 5, 2, 0, 4.5, plain('#3f9a48')));
  return { w: 1, d: 1, solids: S };
}
