/* Bake the city: renders every sprite in tools/designs.mjs with tools/iso.mjs and packs them into assets/city.png
   (the day colors), assets/city-glow.png (what lights up at night) and assets/city.json (where each sprite is, and its
   anchor: the pixel of the footprint's top corner). Run: node tools/bake-city.mjs */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { render } from './iso.mjs';
import { encodePNG } from './png.mjs';
import * as D from './designs.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const list = [];
const add = (key, fn) => list.push([key, fn]);
for (let s = 0; s < 4; s++) add('grass' + s, () => D.GROUND.grass(s));
for (let s = 0; s < 2; s++) add('sand' + s, () => D.GROUND.sand(s));
add('lot', () => D.GROUND.lot(0));
for (let f = 0; f < 4; f++) add('water' + f, () => D.waterTile(f, false));
for (let m = 0; m < 16; m++) add('road' + m, () => D.roadTile(m));
for (let L = 1; L <= 8; L++) for (let v = 0; v < 4; v++) add(`res${L}_${v}`, () => D.residential(L, v));
for (let L = 1; L <= 3; L++) add('factory' + L, () => D.factory(L));
for (const id of Object.keys(D.STORE_STYLE)) add('store_' + id, () => D.store(id));
for (let f = 0; f < 4; f++) add('wind' + f, () => D.windTurbine(f));
add('coal', D.coalPlant); add('solar', D.solarFarm); add('watertower', D.waterTower); add('pump', D.pumpStation); add('sewpipe', D.sewerPipe); add('sewplant', D.sewerPlant);
add('fire', D.fireStation); add('police', D.policeStation); add('clinic', D.clinic); add('school', D.school); add('hospital', D.hospital);
add('park', D.parkSmall); add('plaza', D.plaza); add('court', D.court); add('pond', D.pond); add('statue', D.statue); add('arena', D.arena);
for (let f = 0; f < 4; f++) add('ferris' + f, () => D.ferris(f));
add('library', D.library); add('cinema', D.cinema); add('beachhut', D.beachHut); add('lighthouse', D.lighthouse); add('university', D.university);
for (const k of ['sail', 'ferry']) for (const d of ['+x', '-x', '+y', '-y']) add(`boat_${k}${d}`, () => D.boat(k === 'sail' ? 'sail' : 'ferry', d));
add('plane', D.plane);
add('playground', D.playground); add('pool', D.pool); add('clocktower', D.clockTower); add('foodstand', D.foodStand);
add('cityhall', D.cityHall); add('storage', D.storage); add('market', D.market);
for (let n = 1; n <= 3; n++) add('build' + n, () => D.construction(n));
for (let k = 0; k < 4; k++) add('tree' + k, () => D.treeTile(0, k * 7 + 1));
for (let k = 0; k < 3; k++) add('pine' + k, () => D.treeTile(1, k * 5 + 2));
add('bush0', () => D.treeTile(2, 3)); add('rocks0', () => D.rocks(1)); add('rocks1', () => D.rocks(2)); add('lamp', D.lampProp);
const CARS = [['sedan', '#d8453b'], ['sedan', '#3a6fd8'], ['sedan', '#f2f2ee'], ['sedan', '#2b2f38'], ['sedan', '#3a9a5a'], ['sedan', '#f0b53a'], ['taxi', '#f2c230'], ['van', '#f2f2ee'], ['van', '#6a8ab8'], ['truck', '#e8a030'], ['bus', '#f0b53a'], ['police', '#f4f4f4'], ['fire', '#d63a30'], ['ambulance', '#f4f4f4']];
CARS.forEach(([k, c], i) => { for (const d of ['+x', '-x', '+y', '-y']) add(`car${i}${d}`, () => D.carSprite(k, c, d)); });

const t0 = Date.now(), sprites = [];
for (const [key, fn] of list) { const t = Date.now(); const sc = fn(); const r = render(sc); r.key = key; r.fw = sc.w || 1; r.fd = sc.d || 1; sprites.push(r); if (Date.now() - t > 1500) console.log('  slow:', key, Date.now() - t, 'ms'); }
console.log(`${sprites.length} sprites rendered in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
/* shelf packing, tallest first */
const AW = 2048, order = [...sprites].sort((a, b) => b.h - a.h);
let x = 0, y = 0, rowH = 0;
for (const s of order) { if (x + s.w > AW) { x = 0; y += rowH + 1; rowH = 0; } s.x = x; s.y = y; x += s.w + 1; rowH = Math.max(rowH, s.h); }
const AH = y + rowH;
const day = new Uint8ClampedArray(AW * AH * 4), glow = new Uint8ClampedArray(AW * AH * 4);
for (const s of sprites) for (let r = 0; r < s.h; r++) { day.set(s.rgba.subarray(r * s.w * 4, (r + 1) * s.w * 4), ((s.y + r) * AW + s.x) * 4); glow.set(s.glow.subarray(r * s.w * 4, (r + 1) * s.w * 4), ((s.y + r) * AW + s.x) * 4); }
fs.writeFileSync(path.join(ROOT, 'assets/city.png'), encodePNG(AW, AH, day));
fs.writeFileSync(path.join(ROOT, 'assets/city-glow.png'), encodePNG(AW, AH, glow));
const meta = {}; for (const s of sprites) meta[s.key] = [s.x, s.y, s.w, s.h, s.ax, s.ay];
fs.writeFileSync(path.join(ROOT, 'assets/city.json'), JSON.stringify({ w: AW, h: AH, s: meta }));
console.log(`atlas ${AW}x${AH}: city.png ${Math.round(fs.statSync(path.join(ROOT, 'assets/city.png')).size / 1024)} kB, glow ${Math.round(fs.statSync(path.join(ROOT, 'assets/city-glow.png')).size / 1024)} kB`);
