/* Painting people: assets/people.png holds region maps (which part of the body each pixel is, and how lit), baked
   from PocketBasketball's player model by tools/bake-people.mjs. paintPixels turns one into a citizen: each region
   gets a four-tone ramp from that person's colors (shadows lean cool, lights lean warm, the pixel-art way), and the
   figure gets a dark outline so it reads on any ground. Pure functions on RGBA arrays: the game and the tools share it. */

export const SKIN = ['#f6d7bd', '#eabf98', '#d29e74', '#b07a4f', '#8a5a37', '#5e3b23', '#3f2716'];
export const HAIR = ['#1d1612', '#3a2618', '#6b4226', '#9c6a3a', '#d8b067', '#e8d9a8', '#8d8d93', '#e9e7e2', '#b8442e', '#5b3a8e', '#2f6fd0', '#e2588f'];
export const CLOTH = ['#e8473f', '#f0883a', '#f3c64a', '#62b44a', '#2f9e7a', '#3aa5d8', '#3866c8', '#6a4cc2', '#c34f9e', '#f2f2ee', '#3b3f48', '#20242c', '#8a5a3c', '#c9b28d', '#7f8c99', '#a22d3a', '#1f5a3a', '#264a8a'];
export const PANTS = ['#2b3a63', '#3b4250', '#20232a', '#6c5a44', '#c4b08a', '#4d6a8c', '#5a2e2e', '#7d8a96', '#e8e4dc', '#2f4f3a'];
export const SHOES = ['#f4f4f0', '#1f2228', '#c8402f', '#3866c8', '#e5b23a', '#6b4a33', '#8f97a3'];

const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const clamp = v => Math.max(0, Math.min(255, Math.round(v)));
/* a four-tone ramp: deep shadow, shadow, base, light. Shadows shift toward blue-violet, lights toward warm yellow */
export function ramp(h) {
  const [r, g, b] = typeof h === 'string' ? hex(h) : h;
  const mix = (c, t, k) => c.map((v, i) => v + (t[i] - v) * k);
  const deep = mix([r * 0.52, g * 0.5, b * 0.58], [40, 30, 80], 0.18);
  const shade = mix([r * 0.74, g * 0.72, b * 0.8], [60, 50, 110], 0.1);
  const light = mix([r * 1.12 + 14, g * 1.1 + 12, b * 1.04 + 6], [255, 246, 214], 0.12);
  return [deep, shade, [r, g, b], light].map(c => c.map(clamp));
}

/* look: { skin, hair, shirt, pants, shoe, sock, sleeves: 0 tank | 1 tee | 2 long, legs: 0 shorts | 1 pants, beard: bool } */
export function regionColors(look) {
  const skin = look.skin, hair = look.hair, shirt = look.shirt, pants = look.pants;
  return [
    skin, shirt, pants, look.shoe, look.sock || '#f2f2ee', hair, '#ffffff', '#1a1310',
    look.sleeves >= 1 ? shirt : skin, look.sleeves >= 2 ? shirt : skin,
    look.legs >= 1 ? pants : skin, look.legs >= 1 ? pants : skin,
    look.beard ? hair : skin,
  ];
}

/* src: region-map RGBA (r = region*16+8, g = light), dst: RGBA of the same size */
export function paintPixels(src, dst, w, h, look, opts = {}) {
  const ramps = regionColors(look).map(c => ramp(c));
  const outline = opts.outline !== false;
  const OUT = opts.outlineColor || [24, 18, 26];
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    if (src[o + 3] < 128) { dst[o + 3] = 0; continue; }
    const reg = src[o] >> 4, s = src[o + 1] / 255;
    let c;
    if (reg === 6) c = s > 0.45 ? [255, 255, 255] : [214, 222, 236];
    else if (reg === 7) c = [26, 19, 16];
    else { const R = ramps[reg] || ramps[0]; c = R[s > 0.8 ? 3 : s > 0.55 ? 2 : s > 0.33 ? 1 : 0]; }
    dst[o] = c[0]; dst[o + 1] = c[1]; dst[o + 2] = c[2]; dst[o + 3] = 255;
  }
  if (!outline) return;
  /* the outline: a transparent pixel beside the figure turns dark. Inner edges between hair and skin get a soft line */
  const solid = i => src[i * 4 + 3] >= 128;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (solid(i)) continue;
    if ((x > 0 && solid(i - 1)) || (x < w - 1 && solid(i + 1)) || (y > 0 && solid(i - w)) || (y < h - 1 && solid(i + w))) {
      const o = i * 4; dst[o] = OUT[0]; dst[o + 1] = OUT[1]; dst[o + 2] = OUT[2]; dst[o + 3] = 255;
    }
  }
  for (let y = 1; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, j = i - w;
    if (!solid(i) || !solid(j)) continue;
    const a = src[i * 4] >> 4, b = src[j * 4] >> 4;
    /* hair over a face or a shirt over skin: darken the lower pixel a touch, a drawn line between them */
    if ((b === 5 && (a === 0 || a === 6 || a === 7)) || (b === 0 && a === 1) || (b === 1 && (a === 2 || a === 10))) {
      const o = i * 4; dst[o] = dst[o] * 0.72; dst[o + 1] = dst[o + 1] * 0.7; dst[o + 2] = dst[o + 2] * 0.78;
    }
  }
}

/* a seeded random look */
export function randomLook(rnd, looksCount) {
  const pick = a => a[Math.floor(rnd() * a.length)];
  const style = Math.floor(rnd() * looksCount);
  const dressy = rnd() < 0.35;
  return {
    style,
    skin: pick(SKIN), hair: rnd() < 0.08 ? pick(HAIR.slice(8)) : pick(HAIR.slice(0, 8)),
    shirt: pick(CLOTH), pants: pick(PANTS), shoe: pick(SHOES), sock: rnd() < 0.7 ? '#f2f2ee' : pick(CLOTH),
    sleeves: dressy ? 2 : rnd() < 0.7 ? 1 : 0, legs: dressy || rnd() < 0.55 ? 1 : 0, beard: rnd() < 0.2,
  };
}
