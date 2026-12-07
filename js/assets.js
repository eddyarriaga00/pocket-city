/* Loading the art: the city atlas (day, and a night version built here from the day colors and what glows), the
   townsfolk region maps (painted per person on demand) and pixel icons made from emoji. */
import { paintPixels } from './paint.js';

const img = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('could not load ' + src)); i.src = src; });
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export const A = { city: null, meta: null, day: null, night: null, blend: null, blendK: -1, people: null, pmeta: null };

export async function loadAll(progress = () => {}) {
  const [meta, pmeta] = await Promise.all([fetch('assets/city.json').then(r => r.json()), fetch('assets/people.json').then(r => r.json())]);
  progress(0.2);
  const [day, glow, people] = await Promise.all([img('assets/city.png'), img('assets/city-glow.png'), img('assets/people.png')]);
  progress(0.6);
  A.meta = meta; A.pmeta = pmeta;
  A.day = day;
  /* the night: the day's colors pushed into blue shadow, and the windows, signs and lamps lit */
  const W = meta.w, H = meta.h, n = canvas(W, H), x = n.getContext('2d');
  x.drawImage(day, 0, 0);
  const d = x.getImageData(0, 0, W, H);
  const g = canvas(W, H).getContext('2d'); g.drawImage(glow, 0, 0); const gd = g.getImageData(0, 0, W, H).data;
  const p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    if (gd[i + 3] > 128) { p[i] = gd[i]; p[i + 1] = gd[i + 1]; p[i + 2] = gd[i + 2]; continue; }
    const l = (p[i] * 0.3 + p[i + 1] * 0.55 + p[i + 2] * 0.15);
    p[i] = p[i] * 0.24 + l * 0.06; p[i + 1] = p[i + 1] * 0.28 + l * 0.07; p[i + 2] = p[i + 2] * 0.42 + l * 0.12 + 18;
  }
  x.putImageData(d, 0, 0);
  A.night = n;
  A.blend = canvas(W, H);
  setNight(0);
  progress(0.8);
  /* the townsfolk sheet, as pixels to paint from */
  const pc = canvas(people.width, people.height).getContext('2d', { willReadFrequently: true });
  pc.drawImage(people, 0, 0);
  A.people = pc.getImageData(0, 0, people.width, people.height);
  progress(1);
}

/* the atlas the frame draws from: day and night mixed by k (0 day, 1 night), rebuilt when k moves */
export function setNight(k) {
  k = Math.round(k * 40) / 40;
  if (k === A.blendK) return;
  A.blendK = k;
  const x = A.blend.getContext('2d');
  x.globalCompositeOperation = 'copy'; x.globalAlpha = 1;
  x.drawImage(k >= 1 ? A.night : A.day, 0, 0);
  x.globalCompositeOperation = 'source-over';
  if (k > 0 && k < 1) { x.globalAlpha = k; x.drawImage(A.night, 0, 0); x.globalAlpha = 1; }
}
export const spr = key => A.meta.s[key];

/* ---------- people ---------- */
const sheets = new Map();
/* every frame of one person, painted: [day canvas, night canvas], frames in a row like the source row */
export function personSheet(look) {
  const key = JSON.stringify(look);
  let s = sheets.get(key);
  if (s) return s;
  const M = A.pmeta, fw = M.fw, fh = M.fh, n = A.people.width / fw;
  const W = A.people.width, src = new Uint8ClampedArray(W * fh * 4);
  const row = look.style * fh;
  for (let y = 0; y < fh; y++) src.set(A.people.data.subarray(((row + y) * W) * 4, ((row + y + 1) * W) * 4), y * W * 4);
  const dst = new Uint8ClampedArray(src.length);
  paintPixels(src, dst, W, fh, look);
  const day = canvas(W, fh); day.getContext('2d').putImageData(new ImageData(dst, W, fh), 0, 0);
  const nd = new Uint8ClampedArray(dst);
  for (let i = 0; i < nd.length; i += 4) { nd[i] = nd[i] * 0.32; nd[i + 1] = nd[i + 1] * 0.36; nd[i + 2] = nd[i + 2] * 0.52 + 16; }
  const night = canvas(W, fh); night.getContext('2d').putImageData(new ImageData(nd, W, fh), 0, 0);
  s = { day, night, n };
  if (sheets.size > 160) sheets.delete(sheets.keys().next().value);
  sheets.set(key, s);
  return s;
}
/* a person's portrait (head and shoulders), as a canvas */
const portraits = new Map();
export function portrait(look) {
  const key = JSON.stringify(look);
  if (portraits.has(key)) return portraits.get(key);
  const M = A.pmeta, pw = M.pw, ph = M.ph, W = A.people.width, src = new Uint8ClampedArray(pw * ph * 4);
  for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) for (let c = 0; c < 4; c++) src[(y * pw + x) * 4 + c] = A.people.data[((M.portraitY + y) * W + look.style * pw + x) * 4 + c];
  const dst = new Uint8ClampedArray(src.length);
  paintPixels(src, dst, pw, ph, look);
  const c = canvas(pw, ph); c.getContext('2d').putImageData(new ImageData(dst, pw, ph), 0, 0);
  portraits.set(key, c);
  return c;
}

/* ---------- icons: emoji drawn small and hard-edged, so they sit with the pixel art ---------- */
const icons = new Map();
export function icon(e, size = 16) {
  const k = e + size;
  if (icons.has(k)) return icons.get(k);
  const c = canvas(size, size), x = c.getContext('2d', { willReadFrequently: true });
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = `${Math.round(size * 0.86)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
  x.fillText(e, size / 2, size / 2 + size * 0.06);
  const d = x.getImageData(0, 0, size, size), p = d.data;
  /* hard alpha, and a dark rim around the shape */
  const solid = new Uint8Array(size * size);
  for (let i = 0; i < size * size; i++) { solid[i] = p[i * 4 + 3] > 110 ? 1 : 0; if (solid[i]) { const a = p[i * 4 + 3] / 255; p[i * 4] /= a; p[i * 4 + 1] /= a; p[i * 4 + 2] /= a; p[i * 4 + 3] = 255; } else p[i * 4 + 3] = 0; }
  for (let y = 0; y < size; y++) for (let xx = 0; xx < size; xx++) {
    const i = y * size + xx; if (solid[i]) continue;
    if ((xx > 0 && solid[i - 1]) || (xx < size - 1 && solid[i + 1]) || (y > 0 && solid[i - size]) || (y < size - 1 && solid[i + size])) { p[i * 4] = 30; p[i * 4 + 1] = 24; p[i * 4 + 2] = 36; p[i * 4 + 3] = 200; }
  }
  x.putImageData(d, 0, 0);
  icons.set(k, c);
  return c;
}
const urls = new Map();
export const iconURL = (e, size = 20) => { const k = e + size; if (!urls.has(k)) urls.set(k, icon(e, size).toDataURL()); return urls.get(k); };
/* a sprite from the atlas as a small picture for the menus */
const thumbs = new Map();
export function thumb(key, max = 96) {
  const k = key + max;
  if (thumbs.has(k)) return thumbs.get(k);
  const s = spr(key); if (!s) return '';
  const sc = Math.min(1, max / Math.max(s[2], s[3]));
  const c = canvas(Math.round(s[2] * sc), Math.round(s[3] * sc)), x = c.getContext('2d');
  x.imageSmoothingEnabled = sc < 1;
  x.drawImage(A.day, s[0], s[1], s[2], s[3], 0, 0, c.width, c.height);
  const u = c.toDataURL(); thumbs.set(k, u); return u;
}
