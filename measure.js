// Geometry for the multi-angle scan. Pure functions, no DOM.
//  - head pose for every frame (Horn's method against MediaPipe's canonical face)
//  - a perspective-corrected 3D face shape rebuilt from every angle (per-point least squares + per-frame pose refinement)
//  - real-world scale from the iris (about 11.7 mm across in almost everyone)
//  - 40+ measurements, each with a ± precision from a jackknife over the frames
import { MESH_V, MESH_F } from './mesh.js';

export const NPTS = 478;
const IRIS_MM = 11.7;
const deg = r => r * 180 / Math.PI;
const rad = d => d * Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const median = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : NaN; };

// ---------- reference face: y up, z toward the viewer, units ≈ cm ----------
export const REF = [];
for (let i = 0; i < 468; i++) REF.push([MESH_V[i * 3], -MESH_V[i * 3 + 1], MESH_V[i * 3 + 2]]);
{
  // MediaPipe's 10 iris points (468-472 subject's right eye, 473-477 left) are not in the canonical mesh: add them.
  const eye = ids => { const c = [0, 0, 0]; for (const i of ids) for (let k = 0; k < 3; k++) c[k] += REF[i][k] / ids.length; return c; };
  for (const ids of [[33, 133, 159, 145, 160, 144, 158, 153], [263, 362, 386, 374, 387, 373, 385, 380]]) {
    const c = eye(ids); c[2] += 0.15; const r = IRIS_MM / 20;
    REF.push(c, [c[0] + r, c[1], c[2]], [c[0], c[1] + r, c[2]], [c[0] - r, c[1], c[2]], [c[0], c[1] - r, c[2]]);
  }
}
// Points that barely move with expression: used for head pose.
export const STABLE = [10, 151, 9, 8, 168, 6, 197, 195, 5, 4, 1, 33, 133, 362, 263, 234, 454, 127, 356, 21, 251, 54, 284, 103, 332, 67, 297, 109, 338, 116, 345, 123, 352, 70, 300, 105, 334, 46, 276, 53, 283, 193, 417, 245, 465, 122, 351];
// Mirror pairs (subject's right, subject's left) and the midline.
export const PAIRS = [[33,263],[133,362],[159,386],[145,374],[160,387],[144,373],[158,385],[153,380],[70,300],[63,293],[105,334],[66,296],[107,336],[46,276],[52,282],[129,358],[64,294],[98,327],[48,278],[61,291],[37,267],[39,269],[40,270],[185,409],[84,314],[91,321],[181,405],[146,375],[234,454],[93,323],[132,361],[58,288],[172,397],[136,365],[150,379],[149,378],[176,400],[148,377],[127,356],[162,389],[21,251],[54,284],[103,332],[67,297],[109,338],[116,345],[123,352],[50,280],[205,425],[187,411],[101,330],[117,346]];
export const MID = [10, 151, 9, 8, 168, 6, 197, 195, 5, 4, 1, 19, 94, 2, 164, 0, 11, 12, 13, 14, 15, 16, 17, 18, 200, 199, 175, 152];
export const OVAL = [10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];

// ---------- small linear algebra ----------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mv = (R, v) => [R[0][0] * v[0] + R[0][1] * v[1] + R[0][2] * v[2], R[1][0] * v[0] + R[1][1] * v[1] + R[1][2] * v[2], R[2][0] * v[0] + R[2][1] * v[1] + R[2][2] * v[2]];
const mtv = (R, v) => [R[0][0] * v[0] + R[1][0] * v[1] + R[2][0] * v[2], R[0][1] * v[0] + R[1][1] * v[1] + R[2][1] * v[2], R[0][2] * v[0] + R[1][2] * v[1] + R[2][2] * v[2]];
const mm = (A, B) => A.map((r, i) => [0, 1, 2].map(j => A[i][0] * B[0][j] + A[i][1] * B[1][j] + A[i][2] * B[2][j]));
const tr = A => [[A[0][0], A[1][0], A[2][0]], [A[0][1], A[1][1], A[2][1]], [A[0][2], A[1][2], A[2][2]]];
function rodrigues(w) {
  const th = Math.hypot(w[0], w[1], w[2]);
  if (th < 1e-12) return [[1, -w[2], w[1]], [w[2], 1, -w[0]], [-w[1], w[0], 1]];
  const k = w.map(v => v / th), c = Math.cos(th), s = Math.sin(th), C = 1 - c;
  return [[c + k[0] * k[0] * C, k[0] * k[1] * C - k[2] * s, k[0] * k[2] * C + k[1] * s],
    [k[1] * k[0] * C + k[2] * s, c + k[1] * k[1] * C, k[1] * k[2] * C - k[0] * s],
    [k[2] * k[0] * C - k[1] * s, k[2] * k[1] * C + k[0] * s, c + k[2] * k[2] * C]];
}
// Solve A x = b for a small dense system (Gaussian elimination, partial pivoting). A is n×n, modified.
function solve(A, b) {
  const n = b.length;
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    if (Math.abs(A[p][c]) < 1e-14) return null;
    [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
    for (let r = c + 1; r < n; r++) { const f = A[r][c] / A[c][c]; if (!f) continue; for (let k = c; k < n; k++) A[r][k] -= f * A[c][k]; b[r] -= f * b[c]; }
  }
  const x = new Array(n);
  for (let r = n - 1; r >= 0; r--) { let s = b[r]; for (let k = r + 1; k < n; k++) s -= A[r][k] * x[k]; x[r] = s / A[r][r]; }
  return x;
}
function centroid(P, idx) { const c = [0, 0, 0]; for (const i of idx) { c[0] += P[i][0]; c[1] += P[i][1]; c[2] += P[i][2]; } return c.map(v => v / idx.length); }

// Best similarity transform B ≈ s R (A - ca) + cb (Horn's quaternion method, power iteration).
export function horn(A, B, idx = STABLE, w = null) {
  let ca = [0, 0, 0], cb = [0, 0, 0], tw = 0;
  for (const i of idx) { const k = w ? w[i] : 1; tw += k; for (let d = 0; d < 3; d++) { ca[d] += k * A[i][d]; cb[d] += k * B[i][d]; } }
  ca = ca.map(v => v / tw); cb = cb.map(v => v / tw);
  const S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; let na = 0, nb = 0;
  for (const i of idx) {
    const k = w ? w[i] : 1, a = sub(A[i], ca), b = sub(B[i], cb);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) S[r][c] += k * a[r] * b[c];
    na += k * dot(a, a); nb += k * dot(b, b);
  }
  const [[xx, xy, xz], [yx, yy, yz], [zx, zy, zz]] = S;
  const Nq = [[xx + yy + zz, yz - zy, zx - xz, xy - yx], [yz - zy, xx - yy - zz, xy + yx, zx + xz], [zx - xz, xy + yx, -xx + yy - zz, yz + zy], [xy - yx, zx + xz, yz + zy, -xx - yy + zz]];
  const shift = Math.max(...Nq.map(r => r.reduce((s, v) => s + Math.abs(v), 0)));
  let q = [1, 0, 0, 0];
  for (let it = 0; it < 300; it++) {
    const n = Nq.map((r, i) => r[0] * q[0] + r[1] * q[1] + r[2] * q[2] + r[3] * q[3] + shift * q[i]);
    const l = Math.hypot(...n); q = n.map(v => v / l);
  }
  const [qw, qx, qy, qz] = q;
  const R = [[qw * qw + qx * qx - qy * qy - qz * qz, 2 * (qx * qy - qw * qz), 2 * (qx * qz + qw * qy)],
    [2 * (qx * qy + qw * qz), qw * qw - qx * qx + qy * qy - qz * qz, 2 * (qy * qz - qw * qx)],
    [2 * (qx * qz - qw * qy), 2 * (qy * qz + qw * qx), qw * qw - qx * qx - qy * qy + qz * qz]];
  return { R, s: Math.sqrt(nb / na), ca, cb };
}

// Angles of a model→viewer rotation (viewer frame: x right, y up, z toward the viewer).
// yaw > 0: the face turns toward the viewer's right (the person's own left). pitch > 0: chin up. roll > 0: head tips toward the viewer's left... (counter-clockwise).
export function angles(R) {
  const f = [R[0][2], R[1][2], R[2][2]];        // where the face's forward axis points
  return { yaw: deg(Math.atan2(f[0], f[2])), pitch: deg(Math.atan2(f[1], Math.hypot(f[0], f[2]))), roll: deg(Math.atan2(R[1][0], R[0][0])) };
}

// Pixel landmarks (x right, y down, z = MediaPipe depth × image width) → viewer frame.
export const toViewer = pts => pts.map(p => [p[0], -p[1], -p[2]]);

// Head pose of one frame from MediaPipe's own 3D landmarks.
export function framePose(pts) {
  const B = toViewer(pts);
  const h = horn(REF, B, STABLE);
  return { ...h, ...angles(h.R) };
}
// Rotate a frame back to face the camera, in reference units (≈ cm), y up.
// Points that stay put when you smile: for comparing expressions.
export const RIGID = [10, 151, 9, 8, 168, 6, 197, 195, 5, 4, 1, 133, 362, 234, 454, 127, 356, 21, 251, 54, 284, 103, 332, 67, 297, 109, 338];
export function frontalize(pts, pose = framePose(pts)) {
  const B = toViewer(pts), { R, s, ca, cb } = pose;
  return B.map(b => { const v = mtv(R, sub(b, cb)); return [v[0] / s + ca[0], v[1] / s + ca[1], v[2] / s + ca[2]]; });
}

// ---------- surface normals (for which points each frame can actually see) ----------
export function normals(X) {
  const n = X.map(() => [0, 0, 0]);
  for (let f = 0; f < MESH_F.length; f += 3) {
    const a = MESH_F[f], b = MESH_F[f + 1], c = MESH_F[f + 2];
    const fn = cross(sub(X[b], X[a]), sub(X[c], X[a]));
    for (const i of [a, b, c]) { n[i][0] += fn[0]; n[i][1] += fn[1]; n[i][2] += fn[2]; }
  }
  // Orient outward: on a face, outward normals point mostly toward +z (the viewer) in front.
  let s = 0; for (const i of [1, 4, 9, 151, 152, 0, 17]) s += n[i][2];
  const sign = s < 0 ? -1 : 1;
  for (let i = 0; i < 468; i++) { const l = Math.hypot(...n[i]) || 1; n[i] = n[i].map(v => sign * v / l); }
  const eyeN = (ids, k) => { const m = [0, 0, 0]; for (const i of ids) for (let d = 0; d < 3; d++) m[d] += n[i][d]; const l = Math.hypot(...m) || 1; for (let j = 0; j < 5; j++) n[k + j] = m.map(v => v / l); };
  eyeN([33, 133, 159, 145], 468); eyeN([263, 362, 386, 374], 473);
  return n;
}

// ---------- perspective reconstruction ----------
// Camera: pinhole, focal f px, centre (cx, cy), x right, y down, z forward. Model (mm): x right, y up, z toward the camera.
// A face looking straight at the camera has R ≈ diag(1,-1,-1).
const FLIP = [[1, 0, 0], [0, -1, 0], [0, 0, -1]];
function project(R, T, X, f, cx, cy) { const c = mv(R, X); const x = c[0] + T[0], y = c[1] + T[1], z = c[2] + T[2]; return [f * x / z + cx, f * y / z + cy, x, y, z]; }

function visWeights(R, T, X, N) {
  const w = new Float64Array(NPTS);
  for (let j = 0; j < NPTS; j++) {
    const c = mv(R, X[j]); const p = [c[0] + T[0], c[1] + T[1], c[2] + T[2]];
    const l = Math.hypot(...p), n = mv(R, N[j]);
    const facing = -(n[0] * p[0] + n[1] * p[1] + n[2] * p[2]) / l;    // 1 = faces the camera
    // MediaPipe places every point, hidden ones included, so even those count a little; views that see a point dominate.
    w[j] = Math.max(0.04, clamp((facing + 0.12) / 0.55, 0, 1) ** 2);
  }
  return w;
}

// Pose of one frame given the current shape: Gauss-Newton on reprojection error.
function refinePose(fr, X, N, pose, iters = 4) {
  let { R, T } = pose;
  const { u, f, cx, cy } = fr;
  for (let it = 0; it < iters; it++) {
    const w = visWeights(R, T, X, N);
    const H = Array.from({ length: 6 }, () => new Array(6).fill(0)), g = new Array(6).fill(0);
    for (let j = 0; j < NPTS; j++) {
      const wj = w[j] * (fr.w ? fr.w[j] : 1); if (wj < 1e-3) continue;
      const RX = mv(R, X[j]); const x = RX[0] + T[0], y = RX[1] + T[1], z = RX[2] + T[2];
      const ru = u[2 * j] - (f * x / z + cx), rv = u[2 * j + 1] - (f * y / z + cy);
      const ju = [f / z, 0, -f * x / (z * z)], jv = [0, f / z, -f * y / (z * z)];
      // Xc ≈ RX + ω×RX + T, so d(proj)/dω = RX × d(proj)/dXc and d(proj)/dT = d(proj)/dXc.
      const Ju = [RX[1] * ju[2] - RX[2] * ju[1], RX[2] * ju[0] - RX[0] * ju[2], RX[0] * ju[1] - RX[1] * ju[0], ju[0], ju[1], ju[2]];
      const Jv = [RX[1] * jv[2] - RX[2] * jv[1], RX[2] * jv[0] - RX[0] * jv[2], RX[0] * jv[1] - RX[1] * jv[0], jv[0], jv[1], jv[2]];
      for (let a = 0; a < 6; a++) { g[a] += wj * (Ju[a] * ru + Jv[a] * rv); for (let b = a; b < 6; b++) H[a][b] += wj * (Ju[a] * Ju[b] + Jv[a] * Jv[b]); }
    }
    for (let a = 0; a < 6; a++) { for (let b = 0; b < a; b++) H[a][b] = H[b][a]; H[a][a] *= 1.0001; H[a][a] += 1e-6; }
    const d = solve(H, g); if (!d) break;
    R = mm(rodrigues([d[0], d[1], d[2]]), R); T = [T[0] + d[3], T[1] + d[4], T[2] + d[5]];
    if (Math.hypot(d[0], d[1], d[2]) < 1e-6 && Math.hypot(d[3], d[4], d[5]) < 1e-4) break;
  }
  return { R, T };
}

function irisDiameter(X) {
  const d = (a, b) => Math.hypot(X[a][0] - X[b][0], X[a][1] - X[b][1], X[a][2] - X[b][2]);
  return (d(469, 471) + d(470, 472) + d(474, 476) + d(475, 477)) / 4;
}

// Initial pose of a frame from MediaPipe's 3D landmarks against shape X (mm).
function initPose(fr, X) {
  const B = toViewer(fr.p3);                    // pixel units, y up, z toward camera
  const h = horn(X, B, STABLE);                 // B ≈ s Rv (X - ca) + cb   (viewer axes)
  const R = mm(FLIP, h.R);                      // to camera axes
  const Tz = fr.f / h.s;
  const cImg = [h.cb[0], -h.cb[1]];             // centroid in pixels (y down)
  const Rc = mv(R, h.ca);
  const T = [(cImg[0] - fr.cx) * Tz / fr.f - Rc[0], (cImg[1] - fr.cy) * Tz / fr.f - Rc[1], Tz - Rc[2]];
  return { R, T };
}

// frames: [{ p3: [[x,y,z]] pixel landmarks (MediaPipe z × width), W, H, f? }]. prior: optional shape (mm).
// Returns { X (mm), poses, rms, used }.
export function reconstruct(frames, opts = {}) {
  const iters = opts.iters ?? 6, sigPx = 1.5, priorXY = opts.priorXY ?? 2.5, priorZ = opts.priorZ ?? 4;
  if (!frames.length) return null;
  const F = frames.map(fr => {
    const long = Math.max(fr.W, fr.H);
    const f = fr.f || long * (fr.fovK || 0.7);
    const u = new Float64Array(NPTS * 2); for (let j = 0; j < NPTS; j++) { u[2 * j] = fr.p3[j][0]; u[2 * j + 1] = fr.p3[j][1]; }
    return { ...fr, f, cx: fr.W / 2, cy: fr.H / 2, u };
  });
  // Prior shape: median of the frontalised MediaPipe meshes, scaled to mm with the iris.
  let X0 = opts.prior;
  if (!X0) {
    const fr = F.filter(x => Math.abs(x.yaw ?? 0) < 12 && Math.abs(x.pitch ?? 0) < 12);
    const use = (fr.length >= 3 ? fr : F).slice(0, 60);
    const fronts = use.map(x => frontalize(x.p3));
    X0 = [];
    for (let j = 0; j < NPTS; j++) X0.push([0, 1, 2].map(k => median(fronts.map(P => P[j][k]))));
    const k = IRIS_MM / irisDiameter(X0);
    X0 = X0.map(p => p.map(v => v * k));
  }
  let X = X0.map(p => [...p]);
  let poses = F.map(fr => initPose(fr, X));
  let N = normals(X);
  let keep = F.map(() => true);
  const lamXY = (sigPx * sigPx) / (priorXY * priorXY), lamZ = (sigPx * sigPx) / (priorZ * priorZ);
  for (let it = 0; it < iters; it++) {
    poses = F.map((fr, i) => refinePose(fr, X, N, poses[i], it === 0 ? 6 : 3));
    // Per-point update: Gauss-Newton on all frames, pulled gently toward the prior.
    const vis = F.map((fr, i) => keep[i] ? visWeights(poses[i].R, poses[i].T, X, N) : null);
    const Xn = [];
    for (let j = 0; j < NPTS; j++) {
      let x = [...X[j]];
      for (let g = 0; g < 2; g++) {
        const H = [[lamXY, 0, 0], [0, lamXY, 0], [0, 0, lamZ]];
        const b = [lamXY * (X0[j][0] - x[0]), lamXY * (X0[j][1] - x[1]), lamZ * (X0[j][2] - x[2])];
        for (let i = 0; i < F.length; i++) {
          if (!vis[i]) continue;
          const wj = vis[i][j] * (F[i].w ? F[i].w[j] : 1); if (wj < 1e-3) continue;
          const { R, T } = poses[i], fr = F[i];
          const c = mv(R, x); const px = c[0] + T[0], py = c[1] + T[1], pz = c[2] + T[2];
          const ru = fr.u[2 * j] - (fr.f * px / pz + fr.cx), rv = fr.u[2 * j + 1] - (fr.f * py / pz + fr.cy);
          const du = [fr.f / pz, 0, -fr.f * px / (pz * pz)], dv = [0, fr.f / pz, -fr.f * py / (pz * pz)];
          const Ju = mtv(R, du), Jv = mtv(R, dv);       // d(proj)/dX = d(proj)/dXc · R
          for (let a = 0; a < 3; a++) { b[a] += wj * (Ju[a] * ru + Jv[a] * rv); for (let c2 = 0; c2 < 3; c2++) H[a][c2] += wj * (Ju[a] * Ju[c2] + Jv[a] * Jv[c2]); }
        }
        const d = solve(H, b); if (!d) break;
        x = [x[0] + d[0], x[1] + d[1], x[2] + d[2]];
      }
      Xn.push(x);
    }
    // Hold the gauge: align the new shape to the prior (rotation + translation), carry poses along, re-fix scale by the iris.
    const h = horn(X0, Xn, STABLE);
    const Ra = tr(h.R);                               // takes Xn back onto X0's frame
    let Xa = Xn.map(p => { const v = mv(Ra, sub(p, h.cb)); return [v[0] + h.ca[0], v[1] + h.ca[1], v[2] + h.ca[2]]; });
    const k = IRIS_MM / irisDiameter(Xa);
    Xa = Xa.map(p => p.map(v => v * k));
    poses = poses.map(({ R, T }) => {
      // Xc = R Xn + T, Xn = h.R (Xa/k - ca) + cb  →  Xc = (R h.R / k) Xa + R (cb - h.R ca) + T ; rescale camera by k
      const RR = mm(R, h.R), Tn = (() => { const a = mv(RR, h.ca); const b2 = mv(R, h.cb); return [b2[0] - a[0] + T[0], b2[1] - a[1] + T[1], b2[2] - a[2] + T[2]]; })();
      return { R: RR, T: Tn.map(v => v * k) };
    });
    X = Xa; N = normals(X);
    // Drop frames that don't fit (blinks, expressions, motion blur) once things have settled.
    if (it === 2 && F.length > 8) {
      const e = F.map((fr, i) => frameRms(fr, poses[i], X, N));
      const m = median(e);
      keep = e.map(v => v <= Math.max(2.5 * m, 3));
    }
  }
  const rms = F.map((fr, i) => frameRms(fr, poses[i], X, N));
  return { X, X0, poses: poses.map((p, i) => ({ ...p, ...angles(mm(FLIP, p.R)), rms: rms[i], used: keep[i] })), used: keep.filter(Boolean).length, rms: median(rms.filter((v, i) => keep[i])) };
}
function frameRms(fr, pose, X, N) {
  const w = visWeights(pose.R, pose.T, X, N); let s = 0, n = 0;
  for (let j = 0; j < NPTS; j++) { if (w[j] < 0.25) continue; const p = project(pose.R, pose.T, X[j], fr.f, fr.cx, fr.cy); s += (fr.u[2 * j] - p[0]) ** 2 + (fr.u[2 * j + 1] - p[1]) ** 2; n++; }
  return Math.sqrt(s / Math.max(1, n));
}

// ---------- measurements on a shape X (mm; x right as seen, y up, z toward the viewer) ----------
function geometry(X) {
  const P = i => X[i];
  const d2 = (i, j) => Math.hypot(P(i)[0] - P(j)[0], P(i)[1] - P(j)[1]);      // frontal (x, y) distance
  const y = i => P(i)[1], z = i => P(i)[2];
  const avg = (...ids) => [0, 1, 2].map(k => ids.reduce((s, i) => s + P(i)[k], 0) / ids.length);
  const angleAt = (o, a, b) => { const u = [a[1] - o[1], a[2] - o[2]], v = [b[1] - o[1], b[2] - o[2]]; return deg(Math.acos(clamp((u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v)), -1, 1))); };
  return { P, d2, y, z, avg, angleAt };
}

// The face's own midline: fit x = a + b·y through midline points, then measure symmetry against it.
function symmetry(X) {
  const pts = MID.map(i => X[i]);
  const n = pts.length, my = pts.reduce((s, p) => s + p[1], 0) / n, mx = pts.reduce((s, p) => s + p[0], 0) / n;
  let sxy = 0, syy = 0; for (const p of pts) { sxy += (p[1] - my) * (p[0] - mx); syy += (p[1] - my) ** 2; }
  const b = sxy / syy, a = mx - b * my;
  const off = p => (p[0] - (a + b * p[1])) / Math.sqrt(1 + b * b);      // signed distance from the midline
  const ipd = Math.hypot(X[468][0] - X[473][0], X[468][1] - X[473][1]);
  const dev = ([i, j]) => Math.hypot(off(X[i]) + off(X[j]), X[i][1] - X[j][1]);
  const region = ids => PAIRS.filter(([i]) => ids.includes(i));
  const regionDev = ids => { const r = region(ids); return r.reduce((s, p) => s + dev(p), 0) / r.length; };
  const all = PAIRS.reduce((s, p) => s + dev(p), 0) / PAIRS.length;
  return {
    overall: clamp(100 - all / ipd * 100 * 2.6, 0, 100),
    eyes: regionDev([33, 133, 159, 145, 160, 144, 158, 153]),
    brows: regionDev([70, 63, 105, 66, 107, 46, 52]),
    mouth: regionDev([61, 37, 39, 40, 185, 84, 91, 181, 146]),
    jaw: regionDev([58, 172, 136, 150, 149, 176, 148, 132]),
    cheeks: regionDev([234, 93, 116, 123, 50, 205, 187, 101, 117]),
    noseTip: off(X[1]), chin: off(X[152]),
    // + = the person's left side sits higher / wider
    eyeLevel: ((X[263][1] + X[362][1]) - (X[33][1] + X[133][1])) / 2,
    browLevel: ((X[334][1] + X[296][1]) - (X[105][1] + X[66][1])) / 2,
    mouthLevel: X[291][1] - X[61][1],
    halfWidth: off(X[454]) + off(X[234]),
    jawHalf: off(X[397]) + off(X[172]),
  };
}

// Every measurement. Values are in mm, degrees or plain ratios.
export function measure(X, extra = {}) {
  const { P, d2, y, z, avg, angleAt } = geometry(X);
  const iris = (a, b) => [(X[a][0] + X[b][0]) / 2, (X[a][1] + X[b][1]) / 2];
  const pupR = X[468], pupL = X[473];
  const ipd = Math.hypot(pupR[0] - pupL[0], pupR[1] - pupL[1]);
  const bizyg = d2(234, 454), bigon = d2(172, 397), temple = d2(21, 251);
  const yBrow = y(9), ySub = y(2), yMent = y(152), yStom = (y(13) + y(14)) / 2;
  const eyeW = (d2(33, 133) + d2(362, 263)) / 2, icd = d2(133, 362);
  const tiltR = deg(Math.atan2(y(33) - y(133), Math.abs(P(33)[0] - P(133)[0])));
  const tiltL = deg(Math.atan2(y(263) - y(362), Math.abs(P(263)[0] - P(362)[0])));
  const eyeH = ((y(159) - y(145)) + (y(386) - y(374))) / 2;
  const browLow = (avg(52, 65)[1] + avg(282, 295)[1]) / 2, lid = (y(159) + y(386)) / 2;
  const browPeak = (y(105) + y(334)) / 2, browInner = (y(107) + y(336)) / 2, browTail = (y(70) + y(300)) / 2;
  const noseW = d2(129, 358), mouthW = d2(61, 291);
  // Profile points (y, z): soft-tissue pogonion = most forward chin point.
  const pog = [175, 199, 200, 18].map(i => P(i)).sort((a, b) => b[2] - a[2])[0];
  const tip = P(1);
  const eDist = p => { // distance from the E-line (nose tip → chin), at right angles; + = lip in front of the line
    const dy = pog[1] - tip[1], dz = pog[2] - tip[2], L = Math.hypot(dy, dz);
    const zl = tip[2] + (p[1] - tip[1]) * dz / dy;
    return (p[2] - zl) * Math.abs(dy) / L;
  };
  const alar = avg(129, 358);
  const gon = side => side ? avg(288, 397) : avg(58, 172), ram = side => side ? avg(454, 323) : avg(234, 93);
  const gonial = (angleAt(gon(0), ram(0), P(152)) + angleAt(gon(1), ram(1), P(152))) / 2;
  const sym = symmetry(X);
  const pupY = (pupR[1] + pupL[1]) / 2;
  const m = {
    // proportions
    thirds_ml: (ySub - yMent) / (yBrow - ySub),
    lower_split: (yStom - yMent) / (ySub - yStom),
    fwhr: bizyg / (yBrow - y(0)),
    len_w: (y(10) - yMent) / bizyg,
    jaw_cheek: bigon / bizyg,
    fore_cheek: temple / bizyg,
    chin_jaw: d2(149, 378) / bigon,
    midface: ipd / (pupY - y(0)),
    esr: ipd / bizyg,
    // eyes & brows
    tilt: (tiltR + tiltL) / 2,
    eye_ratio: icd / eyeW,
    eye_open: eyeH / eyeW,
    brow_gap: (browLow - lid) / eyeW,
    brow_arch: (browPeak - (browInner + browTail) / 2) / eyeW,
    eye_depth: ((z(159) + z(386)) / 2 - (z(105) + z(334)) / 2) * -1,
    // nose
    nose_w: noseW / icd,
    nose_len: (y(168) - ySub) / (yBrow - ySub),
    nose_proj: (tip[2] - alar[2]) / Math.hypot(tip[1] - y(168), tip[2] - z(168)),
    nasolabial: angleAt(P(2), P(19), P(0)),
    nasofrontal: angleAt(P(168), P(9), P(197)),
    // mouth & chin
    mouth_nose: mouthW / noseW,
    lip_ratio: (y(14) - y(17)) / Math.max(0.01, y(0) - y(13)),
    lip_full: (y(0) - y(17)) / mouthW,
    corners: deg(Math.atan2((y(61) + y(291)) / 2 - yStom, mouthW / 2)),
    chin_h: (y(17) - yMent) / (ySub - yMent),
    // profile
    eline_u: eDist([0, 11, 12].map(i => P(i)).sort((a, b) => b[2] - a[2])[0]),
    eline_l: eDist([14, 15, 16, 17].map(i => P(i)).sort((a, b) => b[2] - a[2])[0]),
    convexity: angleAt(P(2), P(9), pog),
    chin_vs_lip: pog[2] - z(17),
    gonial,
    // symmetry
    sym: sym.overall,
    sym_eyes: sym.eyes, sym_brows: sym.brows, sym_mouth: sym.mouth, sym_jaw: sym.jaw,
    nose_dev: Math.abs(sym.noseTip), chin_dev: Math.abs(sym.chin),
    // real sizes
    ipd_mm: ipd, face_w_mm: bizyg, jaw_w_mm: bigon, face_h_mm: y(9) - yMent, nose_w_mm: noseW, mouth_w_mm: mouthW, eye_w_mm: eyeW,
  };
  if (extra.hairY != null) { m.thirds_um = (extra.hairY - yBrow) / (yBrow - ySub); m.len_w_hair = (extra.hairY - yMent) / bizyg; }
  return { m, sym };
}

// Face shape from length, jaw and forehead against cheek width.
export function faceShape(m) {
  const L = m.len_w_hair != null ? (m.len_w_hair - 0.26) : m.len_w;       // put hairline-based length on the mesh scale
  const s = {
    oblong: (L - 1.20) * 8,
    round: (1.12 - L) * 9 + (0.80 - m.jaw_cheek) * 2,
    square: (m.jaw_cheek - 0.79) * 10 + (1.17 - L) * 4,
    heart: (m.fore_cheek - 0.93) * 8 + (0.76 - m.jaw_cheek) * 8,
    diamond: (0.91 - m.fore_cheek) * 10 + (0.76 - m.jaw_cheek) * 6,
    oval: 0.35 - Math.abs(L - 1.155) * 6 - Math.abs(m.jaw_cheek - 0.775) * 6,
  };
  const ranked = Object.entries(s).sort((a, b) => b[1] - a[1]);
  return { shape: ranked[0][0], second: ranked[1][0], scores: s };
}

// Self-calibration: the phone's lens is unknown, but the reprojection error is lowest at the true focal length
// (tested on synthetic scans: the minimum lands within ~0.03 of the truth). Grid search, then a parabola through the best three.
export function calibrate(frames, { ks = [0.5, 0.6, 0.7, 0.8, 0.9, 1.0, 1.15], every = 3, onStep } = {}) {
  const sub = frames.filter((_, i) => i % every === 0);
  if (sub.length < 12) return { k: 0.7, curve: [], flat: true };
  const curve = [];
  for (const k of ks) { const r = reconstruct(sub.map(fr => ({ ...fr, f: undefined, fovK: k })), { iters: 4 }); curve.push([k, r.rms]); onStep?.(curve.length / ks.length); }
  let i = 0; for (let j = 1; j < curve.length; j++) if (curve[j][1] < curve[i][1]) i = j;
  let k = curve[i][0];
  if (i > 0 && i < curve.length - 1) {
    const [x0, y0] = curve[i - 1], [x1, y1] = curve[i], [x2, y2] = curve[i + 1];
    const den = (x0 - x1) * (x0 - x2) * (x1 - x2);
    const A = (x2 * (y1 - y0) + x1 * (y0 - y2) + x0 * (y2 - y1)) / den, B = (x2 * x2 * (y0 - y1) + x1 * x1 * (y2 - y0) + x0 * x0 * (y1 - y2)) / den;
    if (A > 0) k = clamp(-B / (2 * A), x0, x2);
  }
  // A flat curve means the turns were too small to tell: fall back to a typical phone front camera.
  const spread = Math.max(...curve.map(c => c[1])) - curve[i][1];
  return { k: spread < 0.03 ? 0.7 : k, curve, flat: spread < 0.03 };
}

// ± precision for every measurement: delete-a-group jackknife over the frames, plus a floor for model error.
export function withPrecision(frames, full, groups = 5, extra = {}) {
  const base = measure(full.X, extra).m;
  if (frames.length < groups * 2) return Object.fromEntries(Object.entries(base).map(([k, v]) => [k, { v, ci: floorOf(k, v) * 2 }]));
  const order = frames.map((_, i) => i);
  const outs = [];
  for (let g = 0; g < groups; g++) {
    const sub2 = frames.filter((_, i) => order[i] % groups !== g);
    const r = reconstruct(sub2, { prior: full.X0 || undefined, iters: 3 });
    outs.push(measure(r.X, extra).m);
  }
  const res = {};
  for (const [k, v] of Object.entries(base)) {
    const vals = outs.map(o => o[k]), mean = vals.reduce((s, x) => s + x, 0) / vals.length;
    const se = Math.sqrt((groups - 1) / groups * vals.reduce((s, x) => s + (x - mean) ** 2, 0));
    res[k] = { v, ci: Math.sqrt((1.96 * se) ** 2 + floorOf(k, v) ** 2) };
  }
  return res;
}
function floorOf(k, v) {
  if (/_mm$/.test(k)) return Math.max(0.8, Math.abs(v) * 0.04);          // iris scale is ±4% person to person
  if (['tilt', 'corners'].includes(k)) return 0.8;
  if (['nasolabial', 'nasofrontal', 'convexity', 'gonial'].includes(k)) return 2;
  if (['eline_u', 'eline_l', 'chin_vs_lip', 'eye_depth'].includes(k)) return 1;
  if (k === 'sym') return 1.5;
  if (/^sym_|_dev$/.test(k)) return 0.4;
  return Math.abs(v) * 0.015;
}

// Reference values: the same measurements on MediaPipe's average face (scaled to mm).
export const REF_MM = REF.map(p => p.map(v => v * 10));
export const BASE = measure(REF_MM).m;
