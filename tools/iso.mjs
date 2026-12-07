/* PocketCity's pixel-art renderer, run at bake time. Buildings are described as solids (boxes, roofs, cylinders,
   domes) with a material per solid; every sprite pixel casts one ray straight down the isometric view, so the edges
   come out as exact 2:1 pixel lines, the way pixel artists draw them, and the patterns (windows, bricks, tiles) sit
   on the faces in world units. Then: light by face, shadows cast by the sun (on the walls and on the lot), an inner
   outline, and a second layer of what glows at night.

   World units: a tile is 32 x 32. Screen: X = x - y, Y = (x + y) / 2 - z (so a tile is a 64 x 32 diamond). */

export const TILE = 32;
const SUN = norm([-0.32, 0.62, 1.0]);          // toward the sun: the left faces are lit, shadows fall to the right
function norm(v) { const l = Math.hypot(...v); return v.map(x => x / l); }

/* ---------- solids ---------- */
const planesBox = (x0, y0, z0, x1, y1, z1) => [[1, 0, 0, x1], [-1, 0, 0, -x0], [0, 1, 0, y1], [0, -1, 0, -y0], [0, 0, 1, z1], [0, 0, -1, -z0]];
export const box = (x0, y0, z0, x1, y1, z1, mat, o = {}) => ({ kind: 'poly', planes: planesBox(x0, y0, z0, x1, y1, z1), bb: [x0, y0, z0, x1, y1, z1], mat, ...o });
/* a convex solid from planes (n . p <= d), with a bounding box for culling */
export const poly = (planes, bb, mat, o = {}) => ({ kind: 'poly', planes: planes.map(p => { const l = Math.hypot(p[0], p[1], p[2]); return [p[0] / l, p[1] / l, p[2] / l, p[3] / l]; }), bb, mat, ...o });
/* a gable roof over [x0,x1] x [y0,y1] from height z0 to the ridge z1; the ridge runs along axis 'x' or 'y' */
export function gable(x0, y0, x1, y1, z0, z1, axis, mat, o = {}) {
  const h = z1 - z0;
  if (axis === 'x') { const w = (y1 - y0) / 2;
    return poly([[1, 0, 0, x1], [-1, 0, 0, -x0], [0, 0, -1, -z0], [0, h, w, h * y1 + w * z0], [0, -h, w, -h * y0 + w * z0]], [x0, y0, z0, x1, y1, z1], mat, o); }
  const w = (x1 - x0) / 2;
  return poly([[0, 1, 0, y1], [0, -1, 0, -y0], [0, 0, -1, -z0], [h, 0, w, h * x1 + w * z0], [-h, 0, w, -h * x0 + w * z0]], [x0, y0, z0, x1, y1, z1], mat, o);
}
/* a hip roof (a pyramid cut flat at the top when inset > 0) */
export function hip(x0, y0, x1, y1, z0, z1, mat, o = {}) {
  const h = z1 - z0, wx = (x1 - x0) / 2, wy = (y1 - y0) / 2, xc = (x0 + x1) / 2, yc = (y0 + y1) / 2, ins = o.flat || 0;
  const hx = h * wx / Math.max(1e-6, wx - ins), hy = h * wy / Math.max(1e-6, wy - ins);
  const P = [[0, 0, -1, -z0], [0, 0, 1, z1]];
  for (const s of [1, -1]) {
    P.push([s * hx, 0, wx, s * hx * (xc + s * wx) + wx * z0]);
    P.push([0, s * hy, wy, s * hy * (yc + s * wy) + wy * z0]);
  }
  return poly(P, [x0, y0, z0, x1, y1, z1], mat, o);
}
/* a wedge: a ramp rising toward +x or +y (for awnings, slanted roofs) */
export function wedge(x0, y0, x1, y1, zLow, zHigh, dir, mat, o = {}) {
  const P = [[1, 0, 0, x1], [-1, 0, 0, -x0], [0, 1, 0, y1], [0, -1, 0, -y0], [0, 0, -1, -Math.min(zLow, zHigh) + (o.thick || 0) * 0]];
  const dz = zHigh - zLow;
  if (dir === 'x') P.push([-dz, 0, x1 - x0, -dz * x0 + (x1 - x0) * zLow]);
  else if (dir === '-x') P.push([dz, 0, x1 - x0, dz * x1 + (x1 - x0) * zLow]);
  else if (dir === 'y') P.push([0, -dz, y1 - y0, -dz * y0 + (y1 - y0) * zLow]);
  else P.push([0, dz, y1 - y0, dz * y1 + (y1 - y0) * zLow]);
  if (o.thick) { const b = P[P.length - 1]; P.push([-b[0], -b[1], -b[2], -b[3] + o.thick * b[2]]); P.splice(4, 1); }
  return poly(P, [x0, y0, Math.min(zLow, zHigh) - (o.thick || 0), x1, y1, Math.max(zLow, zHigh)], mat, o);
}
export const cyl = (cx, cy, r, z0, z1, mat, o = {}) => ({ kind: 'cyl', cx, cy, r, z0, z1, bb: [cx - r, cy - r, z0, cx + r, cy + r, z1], mat, ...o });
export const ell = (cx, cy, cz, rx, ry, rz, mat, o = {}) => ({ kind: 'ell', cx, cy, cz, rx, ry, rz, bb: [cx - rx, cy - ry, cz - rz, cx + rx, cy + ry, cz + rz], mat, ...o });
/* a cone (vertical) */
export const cone = (cx, cy, r, z0, z1, mat, o = {}) => ({ kind: 'cone', cx, cy, r, z0, z1, bb: [cx - r, cy - r, z0, cx + r, cy + r, z1], mat, ...o });

/* ---------- ray casting: P(t) = P0 + t (1,1,1); larger t is nearer the viewer ---------- */
function hitPoly(s, P0, R) {
  let tmin = -1e9, tmax = 1e9, nmax = null;
  for (const p of s.planes) {
    const a = p[0] * R[0] + p[1] * R[1] + p[2] * R[2], b = p[3] - (p[0] * P0[0] + p[1] * P0[1] + p[2] * P0[2]);
    if (Math.abs(a) < 1e-9) { if (b < 0) return null; continue; }
    const t = b / a;
    if (a > 0) { if (t < tmax) { tmax = t; nmax = p; } } else if (t > tmin) tmin = t;
    if (tmin > tmax) return null;
  }
  return nmax ? { t: tmax, n: [nmax[0], nmax[1], nmax[2]] } : null;
}
function hitCyl(s, P0, R) {
  /* the (x, y) of P0 + t R relative to the axis; R = (1,1,1) or a sun ray */
  const ox = P0[0] - s.cx, oy = P0[1] - s.cy, a = R[0] * R[0] + R[1] * R[1], b = 2 * (ox * R[0] + oy * R[1]), c = ox * ox + oy * oy - s.r * s.r;
  let t0 = -1e9, t1 = 1e9;
  if (a < 1e-9) { if (c > 0) return null; } else { const D = b * b - 4 * a * c; if (D < 0) return null; const q = Math.sqrt(D); t0 = (-b - q) / (2 * a); t1 = (-b + q) / (2 * a); }
  /* z bounds */
  const zt0 = (s.z0 - P0[2]) / R[2], zt1 = (s.z1 - P0[2]) / R[2];
  const zl = Math.min(zt0, zt1), zh = Math.max(zt0, zt1);
  const lo = Math.max(t0, zl), hi = Math.min(t1, zh);
  if (lo > hi) return null;
  if (hi === zh) return { t: hi, n: [0, 0, R[2] > 0 ? 1 : -1] };
  const x = ox + R[0] * hi, y = oy + R[1] * hi, l = Math.hypot(x, y) || 1;
  return { t: hi, n: [x / l, y / l, 0] };
}
function hitEll(s, P0, R) {
  const ox = (P0[0] - s.cx) / s.rx, oy = (P0[1] - s.cy) / s.ry, oz = (P0[2] - s.cz) / s.rz, rx = R[0] / s.rx, ry = R[1] / s.ry, rz = R[2] / s.rz;
  const a = rx * rx + ry * ry + rz * rz, b = 2 * (ox * rx + oy * ry + oz * rz), c = ox * ox + oy * oy + oz * oz - 1, D = b * b - 4 * a * c;
  if (D < 0) return null;
  let t = (-b + Math.sqrt(D)) / (2 * a);
  let px = ox + rx * t, py = oy + ry * t, pz = oz + rz * t;
  if (s.cut != null && P0[2] + R[2] * t < s.cut) {  // a dome: cut flat below a height
    return null;
  }
  const n = norm([px / s.rx, py / s.ry, pz / s.rz]);
  return { t, n };
}
function hitCone(s, P0, R) {
  /* (x-cx)^2 + (y-cy)^2 <= (r (z1 - z) / (z1 - z0))^2, z0 <= z <= z1 */
  const k = s.r / (s.z1 - s.z0);
  const ox = P0[0] - s.cx, oy = P0[1] - s.cy, oz = s.z1 - P0[2];
  const a = R[0] * R[0] + R[1] * R[1] - k * k * R[2] * R[2], b = 2 * (ox * R[0] + oy * R[1] + k * k * oz * R[2]), c = ox * ox + oy * oy - k * k * oz * oz;
  const ts = [];
  if (Math.abs(a) < 1e-9) { if (Math.abs(b) > 1e-9) ts.push(-c / b); } else { const D = b * b - 4 * a * c; if (D < 0) return null; const q = Math.sqrt(D); ts.push((-b - q) / (2 * a), (-b + q) / (2 * a)); }
  let best = null;
  for (const t of ts) { const z = P0[2] + R[2] * t; if (z < s.z0 - 1e-6 || z > s.z1) continue; if (!best || t > best) best = t; }
  /* the base disk */
  const tb = (s.z0 - P0[2]) / R[2], bx = ox + R[0] * tb, by = oy + R[1] * tb;
  if (bx * bx + by * by <= s.r * s.r && (best === null || tb > best)) return { t: tb, n: [0, 0, -1] };
  if (best === null) return null;
  const x = ox + R[0] * best, y = oy + R[1] * best, l = Math.hypot(x, y) || 1;
  return { t: best, n: norm([x / l, y / l, k]) };
}
const HIT = { poly: hitPoly, cyl: hitCyl, ell: hitEll, cone: hitCone };

/* ---------- noise and helpers for materials ---------- */
export function hash(x, y, z = 0, s = 0) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 2147483647) + Math.imul(s | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296;
}
export const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
export const mul = (a, k) => a.map(v => v * k);
/* the 4x4 Bayer matrix, for dithered blends */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

/* ---------- the renderer ---------- */
/* scene: { solids, w, d (footprint in tiles), shadowLot: true, pad } -> { w, h, ax, ay, rgba, glow } where (ax, ay) is
   the sprite pixel of the footprint's top corner (world 0,0,0) */
export function render(scene) {
  const S = scene.solids.filter(Boolean);
  const fw = (scene.w || 1) * TILE, fd = (scene.d || 1) * TILE;
  /* screen bounds of everything */
  let minX = -fd, maxX = fw, minY = 0, maxY = (fw + fd) / 2;
  for (const s of S) {
    const [x0, y0, z0, x1, y1, z1] = s.bb;
    for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) {
      const X = x - y, Y = (x + y) / 2 - z;
      minX = Math.min(minX, X); maxX = Math.max(maxX, X); minY = Math.min(minY, Y); maxY = Math.max(maxY, Y);
    }
    const X0 = Math.min(...[x0, x1].flatMap(x => [y0, y1].map(y => x - y))), X1 = Math.max(...[x0, x1].flatMap(x => [y0, y1].map(y => x - y)));
    const Y0 = Math.min(...[x0, x1].flatMap(x => [y0, y1].map(y => (x + y) / 2))) - z1, Y1 = Math.max(...[x0, x1].flatMap(x => [y0, y1].map(y => (x + y) / 2))) - z0;
    s.sb = [X0 - 1, Y0 - 1, X1 + 1, Y1 + 1];
  }
  const pad = 2;
  const ox = Math.floor(minX) - pad, oy = Math.floor(minY) - pad;
  const W = Math.ceil(maxX) + pad - ox, H = Math.ceil(maxY) + pad - oy;
  const rgba = new Uint8ClampedArray(W * H * 4), glow = new Uint8ClampedArray(W * H * 4);
  const depth = new Float32Array(W * H).fill(-1e9), sid = new Int32Array(W * H).fill(-1);
  const R1 = [1, 1, 1];
  const cast = (P0, R, skip) => {
    for (let k = 0; k < S.length; k++) { if (k === skip || S[k].noShadow) continue; const h = HIT[S[k].kind](S[k], P0, R); if (h && h.t > 1e-3) return true; }
    return false;
  };
  const castAny = (P0, R, skip) => {
    for (let k = 0; k < S.length; k++) { if (k === skip || S[k].noShadow) continue; const s = S[k];
      /* the sun ray leaves P0 going toward the sun: hit if the solid holds a point of it with t > 0 */
      const h = HIT[s.kind](s, P0, R);
      if (h && h.t > 0.6) return true;
      /* a solid the ray passes through but whose far side is behind (t <= 0) means P0 is inside or behind it */
    }
    return false;
  };
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const X = px + ox + 0.5, Y = py + oy + 0.5;
    const P0 = [X / 2 + Y, Y - X / 2, 0];
    let best = null, bk = -1;
    for (let k = 0; k < S.length; k++) {
      const s = S[k];
      if (X < s.sb[0] || X > s.sb[2] || Y < s.sb[1] || Y > s.sb[3]) continue;
      const h = HIT[s.kind](s, P0, R1);
      if (h && (!best || h.t > best.t)) { best = h; bk = k; }
    }
    const i = py * W + px;
    if (!best) {
      /* the lot under the building: in the sun's shadow? (only inside the footprint) */
      if (scene.shadowLot !== false && P0[0] >= 0 && P0[1] >= 0 && P0[0] < fw && P0[1] < fd) {
        const g = [P0[0], P0[1], 0.01];
        if (cast(g, SUN, -1)) { rgba[i * 4] = 20; rgba[i * 4 + 1] = 24; rgba[i * 4 + 2] = 54; rgba[i * 4 + 3] = 86; depth[i] = -1e8; sid[i] = -2; }
      }
      continue;
    }
    const s = S[bk], p = [P0[0] + best.t, P0[1] + best.t, P0[2] + best.t], n = best.n;
    const m = s.mat(p, n, { X: px + ox, Y: py + oy, s });
    if (!m) continue;
    let c = m.c;
    if (!m.flat) {
      /* light by facing, cooler in the shade */
      let f = 0.63 + 0.37 * Math.max(0, n[2]) + 0.21 * Math.max(0, n[1]) - 0.06 * Math.max(0, n[0]);
      if (n[2] < 0.2) f = Math.min(f, 0.63 + 0.21 * Math.max(0, n[1]) + 0.05);
      const lit = !cast([p[0] + n[0] * 0.3 + SUN[0] * 0.2, p[1] + n[1] * 0.3 + SUN[1] * 0.2, p[2] + n[2] * 0.3 + SUN[2] * 0.2], SUN, s.selfShadow ? -1 : bk);
      if (!lit) f *= 0.8;
      if (p[2] < 3 && n[2] < 0.5 && !m.noAO) f *= 0.86 + 0.14 * p[2] / 3;   // a little darker where a wall meets the ground
      c = [c[0] * f, c[1] * f, c[2] * (f + (1 - f) * 0.28)];
    }
    rgba[i * 4] = c[0]; rgba[i * 4 + 1] = c[1]; rgba[i * 4 + 2] = c[2]; rgba[i * 4 + 3] = 255;
    depth[i] = best.t; sid[i] = s.group != null ? s.group : bk;
    if (m.e) { glow[i * 4] = m.e[0]; glow[i * 4 + 1] = m.e[1]; glow[i * 4 + 2] = m.e[2]; glow[i * 4 + 3] = 255; }
  }
  if (scene.flatTile) return { w: W, h: H, ax: -ox, ay: -oy, rgba, glow };
  /* inner outline: a pixel at the edge of the sprite, or behind a nearer solid, gets darker */
  const out = rgba.slice();
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = py * W + px; if (rgba[i * 4 + 3] < 255) continue;
    let edge = 0;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const x = px + dx, y = py + dy;
      if (x < 0 || y < 0 || x >= W || y >= H) { edge = 2; break; }
      const j = y * W + x;
      if (rgba[j * 4 + 3] < 255) { if (dy !== 1 || scene.outlineBase) edge = Math.max(edge, 2); continue; }
      if (sid[j] !== sid[i] && depth[j] > depth[i] + 2.5) edge = Math.max(edge, 1);
    }
    if (edge) { const k = edge === 2 ? 0.58 : 0.74; out[i * 4] *= k; out[i * 4 + 1] *= k; out[i * 4 + 2] = out[i * 4 + 2] * (k + 0.06); }
  }
  return { w: W, h: H, ax: -ox, ay: -oy, rgba: out, glow };
}

/* ---------- materials ---------- */
export const flat = (hexc, o = {}) => { const c = typeof hexc === 'string' ? hex(hexc) : hexc; return () => ({ c, ...o }); };
/* the face a point is on, and coordinates across it: u along the wall, v up it (world units) */
export function faceUV(p, n) {
  if (Math.abs(n[2]) > 0.7) return { f: 'top', u: p[0], v: p[1] };
  if (Math.abs(n[0]) >= Math.abs(n[1])) return { f: n[0] > 0 ? 'right' : 'back', u: p[1], v: p[2] };
  return { f: n[1] > 0 ? 'left' : 'back', u: p[0], v: p[2] };
}
