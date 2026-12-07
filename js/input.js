/* Touch, mouse and keys, and the camera's physics.
   One finger pans (or draws a road, or drags a building being placed) and keeps gliding when let go; two fingers
   pinch and pan at once, zooming about the point between them. While pinching the zoom is free; when the fingers
   lift it eases to the nearest whole step, so the pixel art rests perfectly sharp. Past the edge of the map the camera
   pulls back like a rubber band. A tap is a touch that stays within 10px and lifts within half a second. */
import { MAP } from './data.js';
import { R, screenToTile } from './render.js';

const CAM = { vx: 0, vy: 0, drag: false, tween: null, samples: [] };
const B = { x0: -MAP * 32, x1: MAP * 32, y0: 0, y1: MAP * 32 };      // where the camera may rest
const clampX = x => Math.max(B.x0, Math.min(B.x1, x)), clampY = y => Math.max(B.y0, Math.min(B.y1, y));
/* how far past the edge a drag may pull, with growing resistance */
const rubber = (over, dim) => over * dim * 0.55 / (dim + 0.55 * Math.abs(over));
function softX(x) { const c = clampX(x); return c + rubber(x - c, R.w / R.cam.z); }
function softY(y) { const c = clampY(y); return c + rubber(y - c, R.h / R.cam.z); }

export function initInput(cv, H) {
  const pts = new Map();
  let start = null, moved = false, pinch = null, dragGhost = false, drawing = false, lastTap = 0, multi = false;
  const P = e => [e.clientX * R.dpr, e.clientY * R.dpr];
  const SLOP = () => 10 * R.dpr;
  cv.addEventListener('pointerdown', e => {
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    pts.set(e.pointerId, P(e));
    CAM.tween = null;
    if (pts.size === 1) {
      const [x, y] = P(e);
      /* the raw (unclamped) camera the finger is dragging */
      start = { x, y, rx: R.cam.x, ry: R.cam.y, t: performance.now() }; moved = false; multi = false;
      CAM.vx = CAM.vy = 0; CAM.drag = true; CAM.samples = [[performance.now(), x, y]];
      dragGhost = false; drawing = false;
      if (R.mode === 'place' && R.ghost) {
        /* a drag that starts on the ghost (or right around it) moves it */
        const [i, j] = screenToTile(x, y), g = R.ghost;
        dragGhost = i >= g.i - 1 && i <= g.i + g.w && j >= g.j - 1 && j <= g.j + g.d;
        if (dragGhost) { start.gi = i - g.i; start.gj = j - g.j; }
      }
      if (R.mode === 'road') { drawing = true; H.roadStart(screenToTile(x, y)); }
    } else if (pts.size === 2) {
      multi = true;
      const [a, b] = [...pts.values()];
      pinch = { d: Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])), z: R.cam.z, mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2 };
      if (drawing) { drawing = false; H.roadCancelDrag(); }
      dragGhost = false;
    }
  });
  cv.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) { if (e.pointerType === 'mouse') H.hover(screenToTile(...P(e))); return; }
    pts.set(e.pointerId, P(e));
    if (pts.size === 1 && start) {
      const [x, y] = P(e), dx = x - start.x, dy = y - start.y;
      if (!moved && Math.hypot(dx, dy) > SLOP()) {
        moved = true;
        /* start the pan from here, so it doesn't jump by the slop */
        start.x = x; start.y = y; start.rx = R.cam.x; start.ry = R.cam.y;
      }
      if (!moved) return;
      if (drawing) { H.roadDrag(screenToTile(x, y)); return; }
      if (dragGhost) {
        /* the building rides a little above the finger, so you can see it */
        const [i, j] = screenToTile(x, y - 28 * R.dpr); H.ghostTo(i - start.gi, j - start.gj); return;
      }
      const z = R.cam.z;
      R.cam.x = softX(start.rx - (x - start.x) / z); R.cam.y = softY(start.ry - (y - start.y) / z);
      const now = performance.now(); CAM.samples.push([now, x, y]);
      while (CAM.samples.length > 2 && now - CAM.samples[0][0] > 100) CAM.samples.shift();
    } else if (pts.size === 2 && pinch) {
      const [a, b] = [...pts.values()], d = Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      const want = pinch.z * d / pinch.d;
      /* a little stretch past the zoom limits */
      const z = want < R.zMin ? R.zMin - rubber(R.zMin - want, 2) : want > R.zMax ? R.zMax + rubber(want - R.zMax, 3) : want;
      zoomAt(Math.max(0.5, z), pinch.mx, pinch.my);
      R.cam.x = softX(R.cam.x - (mx - pinch.mx) / R.cam.z); R.cam.y = softY(R.cam.y - (my - pinch.my) / R.cam.z);
      pinch.mx = mx; pinch.my = my;
    }
  });
  const up = e => {
    if (!pts.has(e.pointerId)) return;
    const [x, y] = pts.get(e.pointerId);
    pts.delete(e.pointerId);
    if (pts.size === 0) {
      CAM.drag = false;
      if (pinch || multi) snapZoom(x, y);
      if (drawing) { drawing = false; H.roadEnd(moved ? screenToTile(x, y) : null); }
      else if (!moved && !multi && start && performance.now() - start.t < 500) {
        const t = performance.now();
        if (t - lastTap < 300 && R.mode === 'view') { H.zoom(R.cam.z >= R.zMax - 0.5 ? R.zHome : Math.min(R.zMax, Math.round(R.cam.z * 1.5)), x, y); lastTap = 0; }
        else { H.tap(x, y); lastTap = t; }
      } else if (moved && !dragGhost && !multi) {
        /* fling: the speed over the last tenth of a second */
        const s = CAM.samples, a = s[0], b = s[s.length - 1], dt = (b[0] - a[0]) / 1000;
        if (s.length > 1 && dt > 0.008 && performance.now() - b[0] < 60) {
          CAM.vx = -(b[1] - a[1]) / dt / R.cam.z; CAM.vy = -(b[2] - a[2]) / dt / R.cam.z;
          const sp = Math.hypot(CAM.vx, CAM.vy) * R.cam.z / R.dpr;          // css px per second
          if (sp < 250) CAM.vx = CAM.vy = 0;
          if (sp > 4000) { CAM.vx *= 4000 / sp; CAM.vy *= 4000 / sp; }
        }
      }
      if (dragGhost) H.ghostDrop();
      start = null; pinch = null; dragGhost = false;
    } else if (pts.size === 1) {
      /* back to one finger after a pinch: keep panning from here */
      const [p] = [...pts.values()]; start = { x: p[0], y: p[1], rx: R.cam.x, ry: R.cam.y, t: 0 }; moved = true; pinch = null;
      CAM.samples = [[performance.now(), p[0], p[1]]];
    }
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => {
    e.preventDefault(); const [x, y] = P(e);
    const base = CAM.tween ? CAM.tween.z1 : R.cam.z;
    const z = Math.max(R.zMin, Math.min(R.zMax, e.deltaY < 0 ? Math.max(base + 1, Math.round(base * 1.25)) : Math.min(base - 1, Math.round(base / 1.25))));
    if (z !== base) H.zoom(z, x, y);
  }, { passive: false });
  addEventListener('keydown', e => {
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    const k = e.key, step = 64 * R.dpr / Math.max(1, R.cam.z) * 2;
    if (k === 'ArrowLeft' || k === 'a') R.cam.x -= step; else if (k === 'ArrowRight' || k === 'd') R.cam.x += step;
    else if (k === 'ArrowUp' || k === 'w') R.cam.y -= step; else if (k === 'ArrowDown' || k === 's') R.cam.y += step;
    else if (k === '+' || k === '=') H.zoom(Math.min(R.zMax, Math.round(R.cam.z) + 1), R.w / 2, R.h / 2); else if (k === '-') H.zoom(Math.max(R.zMin, Math.round(R.cam.z) - 1), R.w / 2, R.h / 2);
    else if (k === 'Escape') H.escape();
    R.cam.x = clampX(R.cam.x); R.cam.y = clampY(R.cam.y);
  });
  /* no page zoom, scroll, callouts or text selection on the map */
  document.addEventListener('gesturestart', e => e.preventDefault());
  document.addEventListener('touchmove', e => { if (e.target === cv) e.preventDefault(); }, { passive: false });
  cv.addEventListener('contextmenu', e => e.preventDefault());
}

/* zoom about a screen point (device pixels), keeping the world point under it in place */
export function zoomAt(z, sx, sy) {
  const c = R.cam, ox = R.w / 2 - c.x * c.z, oy = R.h / 2 - c.y * c.z;
  const wx = (sx - ox) / c.z, wy = (sy - oy) / c.z;
  c.z = z;
  c.x = wx - (sx - R.w / 2) / z; c.y = wy - (sy - R.h / 2) / z;
}
/* ease to a zoom (and optionally keep a point fixed) */
export function zoomTo(z, sx = R.w / 2, sy = R.h / 2, ms = 220) {
  CAM.tween = { z0: R.cam.z, z1: Math.max(R.zMin, Math.min(R.zMax, z)), sx, sy, t: 0, dur: ms / 1000 };
}
function snapZoom(sx, sy) { zoomTo(Math.round(Math.max(R.zMin, Math.min(R.zMax, R.cam.z))), sx, sy, 200); }
/* glide the camera to a spot (world pixels) */
export function panTo(wx, wy, ms = 500) { CAM.pan = { x0: R.cam.x, y0: R.cam.y, x1: clampX(wx), y1: clampY(wy), t: 0, dur: ms / 1000 }; CAM.vx = CAM.vy = 0; }

/* every frame: the zoom ease, the glide, and the pull back inside the edges */
export function camUpdate(dt) {
  const c = R.cam;
  if (CAM.tween) {
    const T = CAM.tween; T.t += dt;
    const k = Math.min(1, T.t / T.dur), e = 1 - Math.pow(1 - k, 3);
    zoomAt(T.z0 + (T.z1 - T.z0) * e, T.sx, T.sy);
    if (k >= 1) { c.z = T.z1; CAM.tween = null; }
  }
  if (CAM.pan) {
    const P = CAM.pan; P.t += dt;
    const k = Math.min(1, P.t / P.dur), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    c.x = P.x0 + (P.x1 - P.x0) * e; c.y = P.y0 + (P.y1 - P.y0) * e;
    if (k >= 1 || CAM.drag) CAM.pan = null;
    return;
  }
  if (CAM.drag) return;
  if (CAM.vx || CAM.vy) {
    c.x += CAM.vx * dt; c.y += CAM.vy * dt;
    const out = c.x !== clampX(c.x) || c.y !== clampY(c.y);
    const f = Math.exp(-dt / (out ? 0.08 : 0.325));
    CAM.vx *= f; CAM.vy *= f;
    if (Math.hypot(CAM.vx, CAM.vy) * c.z / R.dpr < 12) CAM.vx = CAM.vy = 0;
  }
  /* spring back inside */
  const tx = clampX(c.x), ty = clampY(c.y);
  if (tx !== c.x || ty !== c.y) {
    const f = 1 - Math.exp(-dt * 12);
    c.x += (tx - c.x) * f; c.y += (ty - c.y) * f;
    if (Math.abs(tx - c.x) < 0.3) c.x = tx; if (Math.abs(ty - c.y) < 0.3) c.y = ty;
  }
  if (!CAM.tween && (c.z < R.zMin || c.z > R.zMax)) zoomTo(Math.max(R.zMin, Math.min(R.zMax, Math.round(c.z))));
}
export const camMoving = () => !!(CAM.drag || CAM.tween || CAM.pan || CAM.vx || CAM.vy);
