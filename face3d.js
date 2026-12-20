// A shaded, rotatable 3D view of the rebuilt face (canvas 2D, painter's algorithm).
import { MESH_F } from './mesh.js';

export function mountFace3D(canvas, Xf, opts = {}) {
  const N = 468, P = [];
  for (let j = 0; j < N; j++) P.push([Xf[3 * j], Xf[3 * j + 1], Xf[3 * j + 2]]);
  const c = [0, 0, 0]; for (const p of P) for (let k = 0; k < 3; k++) c[k] += p[k] / N;
  for (const p of P) for (let k = 0; k < 3; k++) p[k] -= c[k];
  let R = 0; for (const p of P) R = Math.max(R, Math.hypot(p[0], p[1]));
  const g = canvas.getContext('2d');
  let yaw = opts.yaw ?? 0, pitch = opts.pitch ?? 0, auto = opts.auto ?? true, t0 = performance.now(), raf = 0, drag = null, alive = true;
  const css = getComputedStyle(canvas);
  const base = (opts.color || css.getPropertyValue('--face3d').trim() || '#8f9bff');
  const rgb = (() => { const m = base.match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i); return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [143, 155, 255]; })();
  function size() {
    const r = canvas.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.max(10, Math.round(r.width * d)); canvas.height = Math.max(10, Math.round(r.height * d));
  }
  size();
  const ro = 'ResizeObserver' in window ? new ResizeObserver(() => { size(); if (!raf) draw(); }) : null; ro?.observe(canvas);
  function project(p, cy, sy, cp, sp, S, ox, oy) {
    // yaw about y, then pitch about x; viewer looks down -z
    const x = p[0] * cy + p[2] * sy, z1 = -p[0] * sy + p[2] * cy;
    const y = p[1] * cp - z1 * sp, z = p[1] * sp + z1 * cp;
    return [ox + x * S, oy - y * S, z];
  }
  function draw() {
    const W = canvas.width, H = canvas.height, S = Math.min(W, H) * 0.46 / R, ox = W / 2, oy = H / 2 + (opts.dy || 0) * H;
    const a = yaw * Math.PI / 180, b = pitch * Math.PI / 180, cy = Math.cos(a), sy = Math.sin(a), cp = Math.cos(b), sp = Math.sin(b);
    g.clearRect(0, 0, W, H);
    const Q = P.map(p => project(p, cy, sy, cp, sp, S, ox, oy));
    const tris = [];
    for (let f = 0; f < MESH_F.length; f += 3) {
      const i = MESH_F[f], j = MESH_F[f + 1], k = MESH_F[f + 2], A = Q[i], B = Q[j], C = Q[k];
      // normal in view space from the 2D winding + depth
      const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
      tris.push([A[2] + B[2] + C[2], i, j, k, nx, ny, nz]);
    }
    tris.sort((p, q) => p[0] - q[0]);
    // light from the upper left, in front
    const lx = -0.35, ly = -0.45, lz = 0.82;
    for (const [, i, j, k, nx, ny, nz] of tris) {
      const face = Math.abs(nz) > 0 ? Math.sign(nz) : 1;
      const lam = Math.max(0, (nx * lx + ny * ly + nz * lz) * face);
      const sh = 0.28 + 0.72 * lam;
      g.fillStyle = `rgb(${Math.round(rgb[0] * sh)},${Math.round(rgb[1] * sh)},${Math.round(rgb[2] * sh)})`;
      g.strokeStyle = `rgba(255,255,255,${(0.05 + 0.12 * lam).toFixed(3)})`;
      g.lineWidth = 0.6;
      g.beginPath(); g.moveTo(Q[i][0], Q[i][1]); g.lineTo(Q[j][0], Q[j][1]); g.lineTo(Q[k][0], Q[k][1]); g.closePath(); g.fill(); g.stroke();
    }
    opts.overlay?.(g, p => project([p[0] - c[0], p[1] - c[1], p[2] - c[2]], cy, sy, cp, sp, S, ox, oy), S);
  }
  function loop(now) {
    if (!alive) return;
    if (auto && !drag) { const t = (now - t0) / 1000; yaw = (opts.yaw ?? 0) + 38 * Math.sin(t * 0.6); pitch = (opts.pitch ?? 0) + 6 * Math.sin(t * 0.37); }
    draw();
    raf = auto || drag ? requestAnimationFrame(loop) : 0;
  }
  const down = e => { drag = { x: e.clientX, y: e.clientY, yaw, pitch }; auto = false; canvas.setPointerCapture?.(e.pointerId); if (!raf) raf = requestAnimationFrame(loop); };
  const move = e => { if (!drag) return; yaw = drag.yaw + (e.clientX - drag.x) * 0.5; pitch = Math.max(-40, Math.min(40, drag.pitch - (e.clientY - drag.y) * 0.4)); e.preventDefault(); };
  const up = () => { drag = null; };
  if (opts.interactive !== false) {
    canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.style.touchAction = 'none';
  }
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(([en]) => { if (en.isIntersecting && auto && !raf) raf = requestAnimationFrame(loop); else if (!en.isIntersecting && raf) { cancelAnimationFrame(raf); raf = 0; } }) : null;
  io?.observe(canvas);
  if (auto) raf = requestAnimationFrame(loop); else draw();
  return {
    setAuto(on) { auto = on; t0 = performance.now(); if (on && !raf) raf = requestAnimationFrame(loop); },
    setView(y, p) { yaw = y; pitch = p; auto = false; draw(); },
    destroy() { alive = false; cancelAnimationFrame(raf); ro?.disconnect(); io?.disconnect(); },
  };
}
