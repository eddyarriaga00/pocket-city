/* Feedback that lives above the map: coins and goods flying from a building to their counter (which bounces), confetti,
   a tiny haptic tick, and a pitch that climbs when you collect several things in a row. */
import { iconURL } from './assets.js';
import { sfx } from './audio.js';

const layer = () => document.getElementById('fx');
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* a light tap you can feel: Android vibrates; on iOS a hidden switch control gives the system haptic */
let sw = null;
export function haptic(ms = 10) {
  try {
    if (navigator.vibrate) { navigator.vibrate(ms); return; }
    if (!sw) {
      const l = document.createElement('label'); l.ariaHidden = 'true'; l.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0;pointer-events:none';
      const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); l.appendChild(i); document.body.appendChild(l); sw = l;
    }
    sw.click();
  } catch (e) {}
}

/* the counter a kind of reward flies to */
const TARGET = { coins: '[data-hud="coins"]', gems: '[data-hud="gems"]', xp: '[data-hud="level"]', pop: '[data-hud="pop"]', item: '[data-dk="storage"]' };
export function bump(sel) {
  const el = typeof sel === 'string' ? document.querySelector(sel) : sel; if (!el) return;
  el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
}

/* combo: rewards landing close together climb in pitch */
let combo = 0, comboT = 0;
function landTick() {
  const t = performance.now(); combo = t - comboT < 450 ? Math.min(combo + 1, 12) : 0; comboT = t;
  sfx('tick', 1 + combo * 0.06);
}

/* fly n copies of an icon from a screen point (css px) to a counter */
export function fly(emoji, x, y, kind = 'coins', n = 5) {
  const L = layer(), to = document.querySelector(TARGET[kind] || kind); if (!L || !to) return;
  const r = to.getBoundingClientRect(), X = r.left + Math.min(28, r.width / 2), Y = r.top + r.height / 2;
  const src = iconURL(emoji, 20);
  n = Math.max(1, Math.min(n, 10));
  for (let k = 0; k < n; k++) {
    const im = document.createElement('img'); im.src = src; im.className = 'fly'; L.appendChild(im);
    const a = Math.random() * Math.PI * 2, rr = 14 + Math.random() * 26;
    const mx = x + Math.cos(a) * rr, my = y + Math.sin(a) * rr * 0.7 - 18;
    const dur = calm() ? 350 : 620 + k * 55 + Math.random() * 80;
    const anim = im.animate([
      { transform: `translate(${x - 10}px,${y - 10}px) scale(.4)`, opacity: 0 },
      { transform: `translate(${mx - 10}px,${my - 10}px) scale(1.25)`, opacity: 1, offset: 0.28 },
      { transform: `translate(${mx - 10}px,${my - 6}px) scale(1)`, opacity: 1, offset: 0.4 },
      { transform: `translate(${X - 10}px,${Y - 10}px) scale(.7)`, opacity: 1 },
    ], { duration: dur, easing: 'cubic-bezier(.45,0,.8,.6)', fill: 'forwards' });
    anim.onfinish = () => { im.remove(); bump(to); landTick(); };
  }
}

/* confetti over the whole screen for a moment */
export function confetti(n = 140) {
  if (calm()) return;
  const cv = document.createElement('canvas'), d = Math.min(2, devicePixelRatio || 1);
  cv.className = 'confetti'; cv.width = innerWidth * d; cv.height = innerHeight * d; document.body.appendChild(cv);
  const c = cv.getContext('2d'), cols = ['#ffd23f', '#ff6b6b', '#4dd4ac', '#5aa9ff', '#c77dff', '#ffffff', '#ff9f1c'];
  const P = [];
  for (let k = 0; k < n; k++) P.push({ x: cv.width * (0.2 + Math.random() * 0.6), y: cv.height * 0.35, vx: (Math.random() - 0.5) * 900 * d, vy: (-500 - Math.random() * 700) * d, s: (3 + Math.random() * 4) * d, c: cols[k % cols.length], r: Math.random() * 6, vr: (Math.random() - 0.5) * 14 });
  let last = performance.now(), life = 0;
  const step = t => {
    const dt = Math.min(0.05, (t - last) / 1000); last = t; life += dt;
    c.clearRect(0, 0, cv.width, cv.height);
    for (const p of P) {
      p.vy += 1500 * d * dt; p.vx *= Math.exp(-dt * 1.6); p.vy *= Math.exp(-dt * 0.9); p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
      c.fillStyle = p.c; c.globalAlpha = Math.max(0, Math.min(1, 3 - life));
      const w = Math.abs(Math.cos(p.r)) * p.s + d;
      c.fillRect(Math.round(p.x - w / 2), Math.round(p.y - p.s / 2), Math.round(w), Math.round(p.s * 0.6 + d));
    }
    if (life < 3) requestAnimationFrame(step); else cv.remove();
  };
  requestAnimationFrame(step);
}

/* a quick white flash */
export function flash() {
  if (calm()) return;
  const f = document.createElement('div'); f.className = 'flash'; document.body.appendChild(f);
  setTimeout(() => f.remove(), 500);
}
