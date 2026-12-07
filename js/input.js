/* Touch, mouse and keys: one finger pans (or draws a road, or drags a building being placed), two fingers pinch to
   zoom in whole steps, a tap selects. */
import { R, clampCam, screenToTile } from './render.js';

export function initInput(cv, H) {
  const pts = new Map();
  let start = null, moved = false, pinch = null, dragGhost = false, drawing = false, lastTap = 0;
  const dpr = () => R.dpr;
  const P = e => [e.clientX * dpr(), e.clientY * dpr()];
  cv.addEventListener('pointerdown', e => {
    cv.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, P(e));
    if (pts.size === 1) {
      const [x, y] = P(e);
      start = { x, y, cx: R.cam.x, cy: R.cam.y, t: performance.now() }; moved = false;
      dragGhost = false; drawing = false;
      if (R.mode === 'place' && R.ghost) { const [i, j] = screenToTile(x, y); const g = R.ghost; dragGhost = i >= g.i - 1 && i <= g.i + g.w && j >= g.j - 1 && j <= g.j + g.d; if (dragGhost) start.gi = i - g.i, start.gj = j - g.j; }
      if (R.mode === 'road') { drawing = true; H.roadStart(screenToTile(x, y)); }
    } else if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: R.cam.z, mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2, cx: R.cam.x, cy: R.cam.y };
      if (drawing) { drawing = false; H.roadCancelDrag(); }
      dragGhost = false;
    }
  });
  cv.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) { if (e.pointerType === 'mouse') H.hover(screenToTile(...P(e))); return; }
    pts.set(e.pointerId, P(e));
    if (pts.size === 1 && start) {
      const [x, y] = P(e), dx = x - start.x, dy = y - start.y;
      if (Math.hypot(dx, dy) > 8 * dpr()) moved = true;
      if (!moved) return;
      if (drawing) { H.roadDrag(screenToTile(x, y)); return; }
      if (dragGhost) { const [i, j] = screenToTile(x, y); H.ghostTo(i - start.gi, j - start.gj); return; }
      R.cam.x = start.cx - dx / R.cam.z; R.cam.y = start.cy - dy / R.cam.z; clampCam();
    } else if (pts.size === 2 && pinch) {
      const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      const want = pinch.z * d / pinch.d, z = Math.max(R.zMin, Math.min(R.zMax, Math.round(want)));
      if (z !== R.cam.z) H.zoom(z, mx, my);
      R.cam.x -= (mx - pinch.mx) / R.cam.z; R.cam.y -= (my - pinch.my) / R.cam.z; pinch.mx = mx; pinch.my = my; clampCam();
    }
  });
  const up = e => {
    if (!pts.has(e.pointerId)) return;
    const [x, y] = pts.get(e.pointerId);
    pts.delete(e.pointerId);
    if (pts.size === 0) {
      if (drawing) { drawing = false; H.roadEnd(moved ? screenToTile(x, y) : null); }
      else if (!moved && !pinch && start && performance.now() - start.t < 600) {
        const t = performance.now();
        if (t - lastTap < 280 && R.mode === 'view') H.zoom(R.cam.z >= R.zMax ? R.zMin + 1 : R.cam.z + 1, x, y); else H.tap(x, y);
        lastTap = t;
      }
      if (dragGhost) H.ghostDrop();
      start = null; pinch = null; dragGhost = false;
    } else if (pts.size === 1) { const [p] = [...pts.values()]; start = { x: p[0], y: p[1], cx: R.cam.x, cy: R.cam.y, t: 0 }; moved = true; pinch = null; }
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = P(e); const z = Math.max(R.zMin, Math.min(R.zMax, R.cam.z + (e.deltaY < 0 ? 1 : -1))); if (z !== R.cam.z) H.zoom(z, x, y); }, { passive: false });
  addEventListener('keydown', e => {
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    const k = e.key, step = 64 / Math.max(1, R.cam.z) * 2;
    if (k === 'ArrowLeft' || k === 'a') R.cam.x -= step; else if (k === 'ArrowRight' || k === 'd') R.cam.x += step;
    else if (k === 'ArrowUp' || k === 'w') R.cam.y -= step; else if (k === 'ArrowDown' || k === 's') R.cam.y += step;
    else if (k === '+' || k === '=') H.zoom(Math.min(R.zMax, R.cam.z + 1), R.w / 2, R.h / 2); else if (k === '-') H.zoom(Math.max(R.zMin, R.cam.z - 1), R.w / 2, R.h / 2);
    else if (k === 'Escape') H.escape();
    clampCam();
  });
  /* no page zoom or scroll on iOS */
  document.addEventListener('gesturestart', e => e.preventDefault());
  document.addEventListener('touchmove', e => { if (e.target === cv) e.preventDefault(); }, { passive: false });
}
/* zoom about a screen point */
export function zoomAt(z, sx, sy) {
  const c = R.cam, wx = (sx - R.ox) / c.z, wy = (sy - R.oy) / c.z;
  c.z = z;
  /* keep the world point under the finger */
  const ox = sx - wx * z, oy = sy - wy * z;
  c.x = (R.w / 2 - ox) / z; c.y = (R.h / 2 - oy) / z; clampCam();
}
