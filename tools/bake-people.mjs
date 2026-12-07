/* Bake the townsfolk: poses PocketBasketball's player (tools/models/body.glb and player.glb, copied from
   pocket-basketball/models) in headless Chromium through tools/bake-people.html, and writes the region-map sheet
   assets/people.png with its layout in assets/people.json.
   Run: THREE=/path/to/node_modules/three node tools/bake-people.mjs   (needs playwright and three@0.159.0) */
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
import { encodePNG } from './png.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const THREE = process.env.THREE || path.join(ROOT, 'node_modules', 'three');

/* hairstyles (the variant numbers tools/body.py gives them); faces: 16 calm, 18 bright, 36 happy, 17 focused, 19 easy */
export const LOOKS = [
  { id: 'bald', hair: -1, face: 16 }, { id: 'short', hair: 1, face: 16 }, { id: 'buzz', hair: 2, face: 17 },
  { id: 'high', hair: 3, face: 16 }, { id: 'afro', hair: 4, face: 18 }, { id: 'twists', hair: 5, face: 16 },
  { id: 'fade', hair: 6, face: 19 }, { id: 'bun', hair: 8, face: 18 }, { id: 'mohawk', hair: 9, face: 20 },
  { id: 'locs', hair: 10, face: 16 }, { id: 'curly', hair: 14, face: 18 }, { id: 'ponytail', hair: 15, face: 36 },
  { id: 'long', hair: 22, face: 36 }, { id: 'spiky', hair: 34, face: 20 }, { id: 'braids', hair: 35, face: 18 },
].map(l => ({ ...l, portraitFace: 36 }));
const ANIMS = [
  { name: 'walk', clip: 'Walk_Loop', frames: 8, dirs: ['se', 'ne'] },
  { name: 'idle', clip: 'Idle_Loop', frames: 4, dirs: ['se', 'ne'] },
  { name: 'cheer', clip: 'Dance_Loop', frames: 8, dirs: ['se'] },
  { name: 'talk', clip: 'Idle_Talking_Loop', frames: 4, dirs: ['se'] },
  { name: 'jog', clip: 'Jog_Fwd_Loop', frames: 8, dirs: ['se', 'ne'] },
  { name: 'point', clip: 'Spell_Simple_Shoot', frames: 6, dirs: ['se'] },
  { name: 'jump', clip: 'Jump_Start', frames: 4, dirs: ['se', 'ne'] },
  { name: 'sit', clip: 'Crouch_Idle_Loop', frames: 2, dirs: ['se', 'ne'] },
];

const files = {
  '/tools/bake-people.html': path.join(ROOT, 'tools', 'bake-people.html'),
  '/models/body.glb': path.join(ROOT, 'tools', 'models', 'body.glb'),
  '/models/player.glb': path.join(ROOT, 'tools', 'models', 'player.glb'),
};
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
page.on('console', m => console.log('[page]', m.text()));
page.on('pageerror', e => console.log('[page error]', e.message));
await page.route('http://bake.local/**', route => {
  const u = new URL(route.request().url()).pathname;
  let f = files[u];
  if (!f && u.startsWith('/three/')) f = path.join(THREE, u.slice(7));
  if (!f || !fs.existsSync(f)) return route.fulfill({ status: 404, body: 'nope' });
  const type = f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream';
  route.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': type } });
});
await page.goto('http://bake.local/tools/bake-people.html');
await page.waitForFunction(() => window.ready === true);
const t0 = Date.now();
const res = await page.evaluate(o => window.bake(o), { looks: LOOKS, anims: ANIMS });
console.log(`baked ${res.rows.length} looks x ${res.frames.length} frames in ${((Date.now() - t0) / 1000).toFixed(1)}s (model ${res.H.toFixed(2)} m)`);
await browser.close();

/* one sheet: a row per look; the portraits along the bottom */
const { FW, FH, PW, PH } = res, NF = res.frames.length, NL = res.rows.length;
const W = Math.max(NF * FW, NL * PW), Hh = NL * FH + PH;
const img = new Uint8ClampedArray(W * Hh * 4);
res.rows.forEach((row, r) => row.forEach((px, f) => {
  for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) for (let c = 0; c < 4; c++) img[((r * FH + y) * W + f * FW + x) * 4 + c] = px[(y * FW + x) * 4 + c];
}));
res.portraits.forEach((px, i) => {
  for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) for (let c = 0; c < 4; c++) img[((NL * FH + y) * W + i * PW + x) * 4 + c] = px[(y * PW + x) * 4 + c];
});
fs.writeFileSync(path.join(ROOT, 'assets', 'people.png'), encodePNG(W, Hh, img));
const anims = {};
res.frames.forEach((f, i) => { const k = f.anim + '_' + f.dir; (anims[k] = anims[k] || []).push(i); });
fs.writeFileSync(path.join(ROOT, 'assets', 'people.json'), JSON.stringify({ fw: FW, fh: FH, foot: res.FOOT, pw: PW, ph: PH, looks: LOOKS.map(l => l.id), anims, portraitY: NL * FH }));
console.log(`assets/people.png ${W}x${Hh}, ${Math.round(fs.statSync(path.join(ROOT, 'assets', 'people.png')).size / 1024)} kB`);
