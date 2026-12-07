/* Materials for the bake: functions (point, normal) -> { c: color, e: night glow }. Coordinates are world units, a
   tile is 32, and on a wall u runs along it and v up it, so a pattern 1 unit wide is 1 pixel wide. */
import { hex, mix, mul, hash, bayer, faceUV } from './iso.mjs';

const C = h => (typeof h === 'string' ? hex(h) : h);
export const WARM = [255, 214, 128], COOL = [170, 220, 255];
const mod = (a, n) => ((a % n) + n) % n;

/* walls: plain, brick, siding, concrete panels, glass. windows: { pu, pv (period), w, h (size), ou, ov (offset),
   v0, v1 (floors from/to height), margin (keep clear of the corners), glass, frame, lit (chance lit at night), sill } */
export function wall(o) {
  const base = C(o.base), trim = o.trim ? C(o.trim) : mul(base, 0.8), seed = o.seed || 0;
  const W = o.windows, door = o.doors || [], bands = o.bands || [];
  return (p, n, q) => {
    const { f, u, v } = faceUV(p, n);
    if (f === 'top') return { c: o.top ? C(o.top) : mul(base, 0.92) };
    const ix = Math.floor(p[0]), iy = Math.floor(p[1]), iz = Math.floor(p[2]);
    /* doors (on a given face, u range, up to height) */
    for (const d of door) if (d.face === f && u >= d.u0 && u < d.u1 && v < d.h) {
      const fr = u < d.u0 + 1 || u >= d.u1 - 1 || v >= d.h - 1;
      if (d.glass) { const lu = u - d.u0; const mull = Math.abs(lu - (d.u1 - d.u0) / 2) < 0.5;
        return fr || mull ? { c: C(d.frame || '#3a3a44') } : { c: mix(C(d.glass), [255, 255, 255], ((u + v) % 9 < 1.6) ? 0.35 : 0), e: d.lit === false ? null : WARM }; }
      return { c: fr ? C(d.frame || '#5a3a2a') : (v > d.h * 0.45 && v < d.h * 0.5 && u > d.u1 - 3 ? C('#e8c050') : C(d.color || '#8a5536')) };
    }
    for (const b of bands) if (v >= b.v0 && v < b.v1 && (!b.face || b.face === f)) return { c: C(b.c) };
    if (W && v >= (W.v0 || 0) && v < (W.v1 || 1e9) && (!W.faces || W.faces.includes(f))) {
      const span = f === 'right' ? (W.uspan && W.uspan.right) : (W.uspan && W.uspan.left);
      const m = W.margin || 0;
      const uu = u - (W.ou || 0), vv = v - (W.ov || 0);
      const okU = !span || (u >= span[0] + m && u < span[1] - m);
      if (okU) {
        const lu = mod(uu, W.pu), lv = mod(vv, W.pv);
        if (lu < W.w && lv < W.h) {
          const cu = Math.floor(uu / W.pu), cv = Math.floor(vv / W.pv);
          const fr = W.frame && (lu < 1 || lu >= W.w - 1 || lv < 1 || lv >= W.h - 1);
          if (fr) return { c: C(W.frame) };
          const mullion = W.mullion && Math.abs(lu - W.w / 2) < 0.5;
          if (mullion) return { c: C(W.frame || '#e8e4da') };
          const lit = hash(cu, cv, f === 'right' ? 1 : 2, seed + iz * 0) < (W.lit == null ? 0.62 : W.lit);
          const shine = mod(lu + lv * 1.0 + cu * 3, 9) < 1.7 ? 0.38 : lv > W.h - 2.5 ? 0.12 : 0;
          const g = mix(C(W.glass || '#6fa8d8'), [235, 248, 255], shine);
          const curtain = W.curtains && lv > W.h - 3 ? mix(C(W.curtains), g, 0.3) : null;
          return { c: curtain || g, e: lit ? (hash(cu, cv, 9, seed) < 0.2 ? COOL : WARM) : null };
        }
        if (W.sill && lv >= W.h && lv < W.h + 1 && lu >= -1 && lu < W.w + 1) return { c: C(W.sill) };
      }
    }
    /* the surface itself */
    let c = base;
    if (o.brick) {
      const row = Math.floor(v / 2), off = row % 2 ? 2 : 0, mortar = mod(v, 2) < 0.5 || mod(u + off, 4) < 0.5;
      c = mortar ? mix(base, [220, 210, 196], 0.45) : mix(base, mul(base, 0.9), hash(Math.floor((u + off) / 4), row, 3, seed) < 0.3 ? 1 : 0);
    } else if (o.siding) {
      c = mod(v, 3) < 0.6 ? mul(base, 0.86) : base;
    } else if (o.panels) {
      c = mod(v, o.panels) < 0.6 || mod(u, o.panels * 2) < 0.6 ? mul(base, 0.9) : base;
    } else if (o.stucco) {
      c = hash(ix, iy, iz, seed) < 0.12 ? mul(base, 0.95) : base;
    }
    if (o.trimV && (Math.abs(u - (o.trimV[0] || 0)) < 0.01)) c = trim;
    if (o.corner) { const sp = f === 'right' ? o.corner.right : o.corner.left; if (sp && (u < sp[0] + 1.5 || u > sp[1] - 1.5)) c = trim; }
    if (o.base2 && v < o.base2.h) c = C(o.base2.c);
    if (o.floorLines && v > 2 && mod(v, o.floorLines) < 1) c = mul(c, 0.88);
    return { c };
  };
}

/* sloped roofs: shingle rows by height, slight per-tile variation */
export function shingles(col, o = {}) {
  const c0 = C(col), seed = o.seed || 0;
  return (p, n) => {
    if (n[2] < 0.2) return { c: mul(c0, 0.9) };                     // the gable end's edge
    const row = Math.floor(p[2] / (o.row || 2.5)), off = row % 2 ? 1.5 : 0;
    const along = Math.abs(n[0]) > Math.abs(n[1]) ? p[1] : p[0];
    const k = Math.floor((along + off) / 3);
    let c = mod(p[2], o.row || 2.5) < 0.55 ? mul(c0, 0.82) : hash(k, row, 5, seed) < 0.18 ? mul(c0, 1.06) : c0;
    return { c };
  };
}
/* the triangle under a gable: the wall's color */
export const gableEnd = (wallMat, roofMat) => (p, n, q) => (n[2] < 0.2 ? wallMat(p, n, q) : roofMat(p, n, q));

/* flat roofs: gravel or membrane with a faint pattern */
export function roofFlat(col, o = {}) {
  const c0 = C(col);
  return (p, n) => {
    if (n[2] < 0.7) return { c: o.side ? C(o.side) : mul(c0, 0.92) };
    const h = hash(Math.floor(p[0]), Math.floor(p[1]), 7, o.seed || 0);
    let c = h < 0.12 ? mul(c0, 0.92) : h > 0.95 ? mul(c0, 1.05) : c0;
    if (o.grid && (mod(p[0], o.grid) < 0.6 || mod(p[1], o.grid) < 0.6)) c = mul(c0, 0.9);
    return { c };
  };
}

/* foliage: clumps of leaves, lighter on top and toward the sun, dithered */
export function leaves(col, o = {}) {
  const c0 = C(col), seed = o.seed || 0;
  return (p, n, q) => {
    const lightK = 0.5 + 0.5 * (n[2] * 0.7 + n[1] * 0.4 - n[0] * 0.2);
    const cl = hash(Math.floor(p[0] / 3), Math.floor(p[1] / 3), Math.floor(p[2] / 3), seed);
    const t = lightK + (cl - 0.5) * 0.35 + (bayer(q.X, q.Y) - 0.5) * 0.18;
    const ramp = [mul(c0, 0.62), mul(c0, 0.8), c0, mix(c0, [236, 248, 160], 0.28)];
    const c = ramp[t > 0.78 ? 3 : t > 0.55 ? 2 : t > 0.35 ? 1 : 0];
    if (o.flowers && hash(Math.floor(p[0]), Math.floor(p[1]), Math.floor(p[2]), seed + 3) < o.flowers) return { c: C(o.flowerColor || '#f4a6c8'), flat: true };
    return { c, flat: true };
  };
}

/* the ground: grass with tufts and tiny flowers */
export function grass(o = {}) {
  const base = C(o.base || '#6cbf55'), seed = o.seed || 0;
  return (p, n, q) => {
    if (n[2] < 0.7) return dirtSide(p, n);
    const x = Math.floor(p[0]), y = Math.floor(p[1]);
    const big = hash(Math.floor(p[0] / 7), Math.floor(p[1] / 7), 1, seed), sm = hash(x, y, 2, seed);
    let c = base;
    const t = big * 0.6 + sm * 0.4 + (bayer(q.X, q.Y) - 0.5) * 0.3;
    if (t > 0.74) c = mix(base, [190, 230, 120], 0.25); else if (t < 0.3) c = mul(base, 0.9);
    if (sm > 0.985 && o.flowers !== false) c = C(['#ffffff', '#ffe066', '#ff9ec7', '#b9a6ff'][Math.floor(hash(x, y, 4, seed) * 4)]);
    else if (sm > 0.955) c = mul(base, 0.78);
    return { c, flat: false };
  };
}
export function dirtSide(p, n) {
  const z = p[2];
  const c = z > -1.2 ? hex('#4f8f3e') : mod(z, 3) < 0.8 ? hex('#8a6440') : hex('#a27752');
  return { c: hash(Math.floor(p[0] + p[1]), Math.floor(z), 6) < 0.15 ? mul(c, 0.9) : c };
}
export const plain = (col, o = {}) => (p, n) => ({ c: C(col), ...o });
export const lamp = (col, glow) => () => ({ c: C(col), e: glow || WARM, flat: true });
