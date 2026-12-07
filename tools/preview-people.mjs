/* A contact sheet of painted townsfolk, scaled up, to look at the bake: node tools/preview-people.mjs out.png */
import fs from 'fs';
import zlib from 'zlib';
import path from 'path';
import { fileURLToPath } from 'url';
import { encodePNG } from './png.mjs';
import { paintPixels, randomLook } from '../js/paint.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export function decodePNG(buf) {
  let p = 8, w, h, idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); }
    if (type === 'IDAT') idat.push(d);
    p += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat)), out = new Uint8ClampedArray(w * h * 4), st = w * 4;
  for (let y = 0; y < h; y++) {
    const f = raw[y * (st + 1)];
    for (let x = 0; x < st; x++) {
      const v = raw[y * (st + 1) + 1 + x], a = x >= 4 ? out[y * st + x - 4] : 0, b = y ? out[(y - 1) * st + x] : 0, c = x >= 4 && y ? out[(y - 1) * st + x - 4] : 0;
      let r = v;
      if (f === 1) r = v + a; else if (f === 2) r = v + b; else if (f === 3) r = v + ((a + b) >> 1);
      else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); r = v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c); }
      out[y * st + x] = r & 255;
    }
  }
  return { w, h, data: out };
}

const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/people.json')));
const sheet = decodePNG(fs.readFileSync(path.join(ROOT, 'assets/people.png')));
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const S = 4, cols = 12, rows = 6, { fw, fh } = meta;
const W = cols * fw * S, H = rows * fh * S + meta.ph * S * 1;
const out = new Uint8ClampedArray(W * H * 4);
for (let i = 0; i < W * H; i++) { out[i * 4] = 110; out[i * 4 + 1] = 168; out[i * 4 + 2] = 92; out[i * 4 + 3] = 255; }
const blit = (px, w, h, ox, oy) => { for (let y = 0; y < h * S; y++) for (let x = 0; x < w * S; x++) { const s = (Math.floor(y / S) * w + Math.floor(x / S)) * 4; if (px[s + 3] < 128) continue; const d = ((oy + y) * W + ox + x) * 4; out[d] = px[s]; out[d + 1] = px[s + 1]; out[d + 2] = px[s + 2]; } };
const frame = (row, f, w, h, sy) => { const a = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 4; c++) a[(y * w + x) * 4 + c] = sheet.data[((sy + y) * sheet.w + f * w + x) * 4 + c]; return a; };
const order = ['walk_se', 'walk_ne', 'idle_se', 'cheer_se', 'jog_se', 'jump_se'];
for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
  const look = randomLook(rnd, meta.looks.length);
  const fi = meta.anims[order[r]][c % meta.anims[order[r]].length];
  const src = frame(look.style, fi, fw, fh, look.style * fh), dst = new Uint8ClampedArray(src.length);
  paintPixels(src, dst, fw, fh, look);
  blit(dst, fw, fh, c * fw * S, r * fh * S);
}
for (let i = 0; i < Math.min(7, meta.looks.length); i++) {
  const look = randomLook(rnd, meta.looks.length); look.style = i * 2;
  const src = frame(0, look.style, meta.pw, meta.ph, meta.portraitY), dst = new Uint8ClampedArray(src.length);
  paintPixels(src, dst, meta.pw, meta.ph, look);
  blit(dst, meta.pw, meta.ph, i * meta.pw * S, rows * fh * S);
}
fs.writeFileSync(process.argv[2] || 'preview.png', encodePNG(W, H, out));
