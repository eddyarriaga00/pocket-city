/* A test block of the city, composed from the bake, to judge the look: node tools/preview-city.mjs out.png [night] */
import fs from 'fs';
import { render, TILE } from './iso.mjs';
import { encodePNG } from './png.mjs';
import * as D from './designs.mjs';

const night = process.argv[3] === 'night';
const N = 10, W = N * 64 + 64, H = N * 32 + 420, OX = W / 2, OY = 380;
const img = new Uint8ClampedArray(W * H * 4);
for (let i = 0; i < W * H; i++) { img[i * 4] = 30; img[i * 4 + 1] = 40; img[i * 4 + 2] = 60; img[i * 4 + 3] = 255; }
const cache = new Map();
const spr = (key, fn) => { if (!cache.has(key)) { const t = Date.now(); cache.set(key, render(fn())); if (Date.now() - t > 300) console.log(key, Date.now() - t, 'ms'); } return cache.get(key); };
const blit = (s, i, j) => {
  const sx = OX + (i - j) * 32 - s.ax, sy = OY + (i + j) * 16 - s.ay;
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    const o = (y * s.w + x) * 4, a = s.rgba[o + 3] / 255; if (!a) continue;
    const X = sx + x, Y = sy + y; if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
    const d = (Y * W + X) * 4;
    let c = [s.rgba[o], s.rgba[o + 1], s.rgba[o + 2]];
    if (night) { c = [c[0] * 0.32, c[1] * 0.36, c[2] * 0.62]; if (s.glow[o + 3]) c = [s.glow[o], s.glow[o + 1], s.glow[o + 2]]; }
    for (let k = 0; k < 3; k++) img[d + k] = img[d + k] * (1 - a) + c[k] * a;
  }
};
/* the map: roads in a cross, lots around */
const map = [];
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) map.push({ i, j, g: 'grass' });
const road = new Set();
for (let k = 0; k < N; k++) { road.add(`${k},4`); road.add(`4,${k}`); }
const isR = (i, j) => road.has(`${i},${j}`);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  let s;
  if (isR(i, j)) { const m = (isR(i, j - 1) ? 1 : 0) | (isR(i + 1, j) ? 2 : 0) | (isR(i, j + 1) ? 4 : 0) | (isR(i - 1, j) ? 8 : 0); s = spr('road' + m, () => D.roadTile(m)); }
  else if (i >= 8 && j >= 8) s = spr('water' + ((i + j) % 2), () => D.waterTile(0, false));
  else s = spr('grass' + ((i * 7 + j * 3) % 4), () => D.GROUND.grass((i * 7 + j * 3) % 4));
  blit(s, i, j);
}
const objs = [
  ['res1a', () => D.residential(1, 0), 0, 0], ['res2', () => D.residential(2, 1), 2, 0], ['res3', () => D.residential(3, 2), 0, 2],
  ['res4', () => D.residential(4, 0), 2, 2], ['fac', () => D.factory(2), 5, 0], ['res5', () => D.residential(5, 1), 7, 0],
  ['res6', () => D.residential(6, 2), 5, 2], ['res7', () => D.residential(7, 1), 7, 2], ['res8', () => D.residential(8, 0), 0, 5],
  ['res5b', () => D.residential(5, 3), 2, 5], ['tree0', () => D.treeTile(0, 1), 5, 5], ['tree1', () => D.treeTile(1, 2), 6, 5], ['tree2', () => D.treeTile(2, 3), 5, 6],
  ['res3b', () => D.residential(3, 1), 0, 7], ['res2b', () => D.residential(2, 3), 2, 7],
];
objs.sort((a, b) => (a[2] + a[3]) - (b[2] + b[3]));
for (const [k, fn, i, j] of objs) blit(spr(k, fn), i, j);
const S = 2, out = new Uint8ClampedArray(W * S * H * S * 4);
for (let y = 0; y < H * S; y++) for (let x = 0; x < W * S; x++) { const s = (Math.floor(y / S) * W + Math.floor(x / S)) * 4, d = (y * W * S + x) * 4; out[d] = img[s]; out[d + 1] = img[s + 1]; out[d + 2] = img[s + 2]; out[d + 3] = 255; }
fs.writeFileSync(process.argv[2] || 'city.png', encodePNG(W * S, H * S, out));
