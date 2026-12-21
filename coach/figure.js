// Animated side-view figure for every exercise. Keyframes give the hip, torso and head angles, and for each limb
// either joint angles or a target (hand or foot position) solved with two-joint IK, so planted hands and feet stay put.
const L = { torso: 30, head: 13, headR: 7, ua: 15, fa: 14, th: 23, sh: 22, ft: 7 };
const D2R = Math.PI / 180;
const dir = a => [Math.cos(a * D2R), Math.sin(a * D2R)];
const angTo = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]) / D2R;
const lerp = (a, b, k) => a + (b - a) * k;
const lerpA = (a, b, k) => { let d = ((b - a) % 360 + 540) % 360 - 180; return a + d * k; };
const ease = k => k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;

// two-joint IK: root, target, lengths, bend side (+1 = counter-clockwise of root→target)
function ik(r, t, a, b, bend) {
  let dx = t[0] - r[0], dy = t[1] - r[1], d = Math.hypot(dx, dy);
  const base = Math.atan2(dy, dx);
  if (d >= a + b - 1e-6) return [base / D2R, base / D2R];
  d = Math.max(d, Math.abs(a - b) + 1e-3);
  const cA = Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d)));
  const u = base + bend * Math.acos(cA);
  const m = [r[0] + a * Math.cos(u), r[1] + a * Math.sin(u)];
  return [u / D2R, angTo(m, t)];
}
// limb spec → [upper, lower] angles
function limbAngles(spec, root, la, lb, bend) {
  if (spec.a) return spec.a;
  return ik(root, spec.to, la, lb, spec.bend ?? bend);
}
function pose(kf) {
  const hip = kf.hip, sh = [hip[0] + L.torso * dir(kf.t)[0], hip[1] + L.torso * dir(kf.t)[1]];
  const head = [sh[0] + L.head * dir(kf.n)[0], sh[1] + L.head * dir(kf.n)[1]];
  const arms = [0, 1].map(i => limbAngles(kf.arms[i], sh, L.ua, L.fa, -1));
  const legs = [0, 1].map(i => limbAngles(kf.legs[i], hip, L.th, L.sh, 1));
  return { hip, t: kf.t, n: kf.n, sh, head, arms, legs, f: kf.f || [null, null] };
}
function mix(A, B, k) {
  const out = { hip: [lerp(A.hip[0], B.hip[0], k), lerp(A.hip[1], B.hip[1], k)], t: lerpA(A.t, B.t, k), n: lerpA(A.n, B.n, k), arms: [], legs: [], f: [] };
  for (const g of ['arms', 'legs']) for (let i = 0; i < 2; i++) out[g][i] = { a: [lerpA(A[g][i][0], B[g][i][0], k), lerpA(A[g][i][1], B[g][i][1], k)] };
  for (let i = 0; i < 2; i++) out.f[i] = A.f[i] == null || B.f[i] == null ? null : lerpA(A.f[i], B.f[i], k);
  return out;
}
function joints(kf) {
  const p = kf.sh ? kf : pose(kf);
  const sh = [p.hip[0] + L.torso * dir(p.t)[0], p.hip[1] + L.torso * dir(p.t)[1]];
  const head = [sh[0] + L.head * dir(p.n)[0], sh[1] + L.head * dir(p.n)[1]];
  const limbs = (root, ang, la, lb) => { const m = [root[0] + la * dir(ang[0])[0], root[1] + la * dir(ang[0])[1]]; return [m, [m[0] + lb * dir(ang[1])[0], m[1] + lb * dir(ang[1])[1]]]; };
  const arms = p.arms.map(a => limbs(sh, a.a || a, L.ua, L.fa));
  const legs = p.legs.map((a, i) => {
    const ang = a.a || a, [knee, ank] = limbs(p.hip, ang, L.th, L.sh);
    const fa = p.f[i] ?? ang[1] + 90;
    return [knee, ank, [ank[0] + L.ft * dir(fa)[0], ank[1] + L.ft * dir(fa)[1]]];
  });
  return { hip: p.hip, sh, head, arms, legs };
}

// ---------- the exercises ----------
const stand = (o = {}) => ({ hip: [0, 47.5], t: 90, n: 90, arms: [{ a: [-86, -82] }, { a: [-90, -86] }], legs: [{ to: [2, 2.5] }, { to: [-2, 2.5] }], f: [0, 0], ...o });
const PUSH_TOP = { hip: [0.5, 21.8], t: 19.2, n: 16, arms: [{ to: [30, 2.5] }, { to: [29, 2.5] }], legs: [{ to: [-42, 7] }, { to: [-43, 7] }], f: [-75, -75] };
export const EX = {
  squat: { name: 'Squats', tempo: 2.4, seq: [[0, 1, 1.2], [1, 0, 1.0], [0, 0, 0.2]], kf: [
    stand(), { hip: [-14, 29], t: 52, n: 64, arms: [{ a: [0, 2] }, { a: [4, 6] }], legs: [{ to: [2, 2.5] }, { to: [-2, 2.5] }], f: [0, 0] }] },
  pushup: { name: 'Push-ups', tempo: 2.4, seq: [[0, 1, 1.2], [1, 0, 0.9], [0, 0, 0.3]], kf: [PUSH_TOP,
    { hip: [2.9, 10], t: 3.8, n: 8, arms: [{ to: [30, 2.5] }, { to: [29, 2.5] }], legs: [{ to: [-42, 7] }, { to: [-43, 7] }], f: [-75, -75] }] },
  kneepush: { name: 'Knee push-ups', tempo: 2.2, seq: [[0, 1, 1.1], [1, 0, 0.9], [0, 0, 0.2]], kf: [
    { hip: [4.3, 15], t: 32.9, n: 28, arms: [{ to: [30, 2.5] }, { to: [29, 2.5] }], legs: [{ a: [212.9, 160] }, { a: [214, 162] }], f: [250, 250] },
    { hip: [7.6, 6.65], t: 10.4, n: 8, arms: [{ to: [30, 2.5] }, { to: [29, 2.5] }], legs: [{ a: [190.4, 160] }, { a: [191.5, 162] }], f: [250, 250] }] },
  incline: { name: 'Incline push-ups', tempo: 2.2, box: [20, 24, 22], seq: [[0, 1, 1.1], [1, 0, 0.9], [0, 0, 0.2]], kf: [
    { hip: [6.6, 34.6], t: 37.8, n: 34, arms: [{ to: [32, 24.5] }, { to: [31, 24.5] }], legs: [{ to: [-29, 7] }, { to: [-30, 7] }], f: [-75, -75] },
    { hip: [13, 23.2], t: 21.1, n: 18, arms: [{ to: [32, 24.5] }, { to: [31, 24.5] }], legs: [{ to: [-29, 7] }, { to: [-30, 7] }], f: [-75, -75] }] },
  lunge: { name: 'Reverse lunges', tempo: 3, alt: true, seq: [[0, 1, 1.3], [1, 0, 1.2], [0, 0, 0.5]], kf: [
    stand({ arms: [{ a: [-92, -88] }, { a: [-95, -90] }] }),
    { hip: [-12, 26], t: 90, n: 90, arms: [{ a: [-95, -88] }, { a: [-98, -92] }], legs: [{ to: [2, 2.5] }, { to: [-38, 6] }], f: [0, -60] }] },
  bridge: { name: 'Glute bridges', tempo: 3.2, seq: [[0, 1, 1.0], [1, 1, 1.0], [1, 0, 1.2]], kf: [
    { hip: [0, 5], t: 180, n: 172, arms: [{ a: [2, 0] }, { a: [3, 1] }], legs: [{ to: [24, 2.5] }, { to: [23, 2.5] }], f: [0, 0] },
    { hip: [-4, 21], t: 213, n: 178, arms: [{ a: [0, 0] }, { a: [2, 1] }], legs: [{ to: [24, 2.5] }, { to: [23, 2.5] }], f: [0, 0] }] },
  plank: { name: 'Plank', hold: true, seq: [[0, 1, 2], [1, 0, 2]], kf: [
    { hip: [-5.4, 13.3], t: 8.1, n: 5, arms: [{ to: [38, 2.5], bend: -1 }, { to: [37, 2.5], bend: -1 }], legs: [{ to: [-50, 7] }, { to: [-51, 7] }], f: [-75, -75] },
    { hip: [-5.4, 14.2], t: 8.8, n: 6, arms: [{ to: [38, 2.5], bend: -1 }, { to: [37, 2.5], bend: -1 }], legs: [{ to: [-50, 7] }, { to: [-51, 7] }], f: [-75, -75] }] },
  climber: { name: 'Mountain climbers', tempo: 0.8, alt: true, seq: [[0, 1, 0.4], [1, 0, 0.4]], kf: [
    { ...PUSH_TOP, legs: [{ a: [-35, 200] }, { to: [-43, 7] }], f: [-60, -75] },
    { ...PUSH_TOP, legs: [{ to: [-42, 7] }, { a: [-35, 200] }], f: [-75, -60] }] },
  superman: { name: 'Supermans', tempo: 3.5, seq: [[0, 1, 1.0], [1, 1, 1.5], [1, 0, 1.0]], kf: [
    { hip: [0, 5], t: 0, n: 4, arms: [{ a: [2, 2] }, { a: [4, 4] }], legs: [{ a: [180, 180] }, { a: [178, 178] }], f: [185, 185] },
    { hip: [0, 5], t: 8, n: 14, arms: [{ a: [16, 16] }, { a: [18, 18] }], legs: [{ a: [168, 166] }, { a: [170, 168] }], f: [175, 175] }] },
  deadbug: { name: 'Dead bugs', tempo: 2.6, alt: true, seq: [[0, 1, 1.2], [1, 0, 1.0], [0, 2, 1.2], [2, 0, 1.0]], kf: [
    { hip: [0, 5], t: 180, n: 172, arms: [{ a: [90, 90] }, { a: [93, 93] }], legs: [{ a: [90, 0] }, { a: [93, 3] }], f: [90, 90] },
    { hip: [0, 5], t: 180, n: 172, arms: [{ a: [172, 172] }, { a: [93, 93] }], legs: [{ a: [90, 0] }, { a: [12, 10] }], f: [90, 90] },
    { hip: [0, 5], t: 180, n: 172, arms: [{ a: [90, 90] }, { a: [172, 172] }], legs: [{ a: [12, 10] }, { a: [93, 3] }], f: [90, 90] }] },
  birddog: { name: 'Bird dogs', tempo: 3, alt: true, seq: [[0, 1, 1.0], [1, 1, 1.0], [1, 0, 0.9], [0, 2, 1.0], [2, 2, 1.0], [2, 0, 0.9]], kf: [
    { hip: [-4, 25.5], t: 11.3, n: 15, arms: [{ to: [25.5, 2.5] }, { to: [24.5, 2.5] }], legs: [{ a: [-90, 180] }, { a: [-92, 180] }], f: [190, 190] },
    { hip: [-4, 25.5], t: 11.3, n: 18, arms: [{ a: [8, 6] }, { to: [24.5, 2.5] }], legs: [{ a: [-90, 180] }, { a: [184, 182] }], f: [190, 190] },
    { hip: [-4, 25.5], t: 11.3, n: 18, arms: [{ to: [25.5, 2.5] }, { a: [8, 6] }], legs: [{ a: [184, 182] }, { a: [-92, 180] }], f: [190, 190] }] },
  wallsit: { name: 'Wall sit', hold: true, wall: -21, seq: [[0, 1, 2], [1, 0, 2]], kf: [
    { hip: [-14, 25], t: 90, n: 90, arms: [{ a: [-55, -5] }, { a: [-58, -8] }], legs: [{ a: [0, -90] }, { a: [1, -91] }], f: [0, 0] },
    { hip: [-14, 25.4], t: 90, n: 92, arms: [{ a: [-55, -5] }, { a: [-58, -8] }], legs: [{ a: [0, -90] }, { a: [1, -91] }], f: [0, 0] }] },
  calf: { name: 'Calf raises', tempo: 2.4, seq: [[0, 1, 0.8], [1, 1, 0.6], [1, 0, 1.0]], kf: [
    stand(), stand({ hip: [0, 53], legs: [{ to: [2, 8] }, { to: [-2, 8] }], f: [-60, -60] })] },
  jumpsquat: { name: 'Jump squats', tempo: 1.8, seq: [[0, 1, 0.45], [1, 0, 0.5], [0, 0, 0.85]], kf: [
    { hip: [-14, 29], t: 52, n: 64, arms: [{ a: [-120, -100] }, { a: [-118, -98] }], legs: [{ to: [2, 2.5] }, { to: [-2, 2.5] }], f: [0, 0] },
    { hip: [0, 59], t: 90, n: 90, arms: [{ a: [100, 100] }, { a: [98, 98] }], legs: [{ to: [2, 14] }, { to: [-2, 14] }], f: [-45, -45] }] },
  highknee: { name: 'High knees', tempo: 0.7, alt: true, seq: [[0, 1, 0.35], [1, 0, 0.35]], kf: [
    { hip: [0, 50], t: 90, n: 90, arms: [{ a: [-125, -55] }, { a: [-40, 50] }], legs: [{ a: [8, -88] }, { to: [-1, 5] }], f: [-10, -50] },
    { hip: [0, 50], t: 90, n: 90, arms: [{ a: [-40, 50] }, { a: [-125, -55] }], legs: [{ to: [1, 5] }, { a: [8, -88] }], f: [-50, -10] }] },
  march: { name: 'March in place', tempo: 1.4, alt: true, seq: [[0, 1, 0.7], [1, 0, 0.7]], kf: [
    { hip: [0, 48.5], t: 90, n: 90, arms: [{ a: [-110, -75] }, { a: [-65, -40] }], legs: [{ a: [-40, -100] }, { to: [-1, 2.5] }], f: [-10, 0] },
    { hip: [0, 48.5], t: 90, n: 90, arms: [{ a: [-65, -40] }, { a: [-110, -75] }], legs: [{ to: [1, 2.5] }, { a: [-40, -100] }], f: [0, -10] }] },
  pullup: { name: 'Pull-ups', tempo: 3, bar: 112, noFloor: true, seq: [[0, 1, 1.0], [1, 1, 0.4], [1, 0, 1.6]], kf: [
    { hip: [-2, 53], t: 90, n: 90, arms: [{ to: [3, 112] }, { to: [-1, 112] }], legs: [{ a: [-96, -104] }, { a: [-93, -100] }], f: [-60, -60] },
    { hip: [-2, 76], t: 92, n: 88, arms: [{ to: [3, 112], bend: -1 }, { to: [-1, 112], bend: -1 }], legs: [{ a: [-100, -110] }, { a: [-97, -106] }], f: [-60, -60] }] },
  hipstretch: { name: 'Hip flexor stretch', hold: true, seq: [[0, 1, 2.5], [1, 0, 2.5]], kf: [
    { hip: [-6, 25], t: 90, n: 90, arms: [{ a: [-70, -20] }, { a: [-72, -22] }], legs: [{ to: [17, 2.5] }, { to: [-32, 3] }], f: [0, 190] },
    { hip: [-1, 23], t: 95, n: 92, arms: [{ a: [-72, -18] }, { a: [-74, -20] }], legs: [{ to: [17, 2.5] }, { to: [-32, 3] }], f: [0, 190] }] },
  child: { name: 'Child’s pose', hold: true, seq: [[0, 1, 2.5], [1, 0, 2.5]], kf: [
    { hip: [-11, 12], t: 0, n: -15, arms: [{ to: [46, 3] }, { to: [45, 3] }], legs: [{ to: [-12, 2.5] }, { to: [-13, 2.5] }], f: [180, 180] },
    { hip: [-11, 13], t: 2, n: -12, arms: [{ to: [46, 3] }, { to: [45, 3] }], legs: [{ to: [-12, 2.5] }, { to: [-13, 2.5] }], f: [180, 180] }] },
};
for (const e of Object.values(EX)) e.P = e.kf.map(pose);

// Where the figure is at time t (seconds) of the move's cycle. speed scales the tempo.
export function at(id, t, speed = 1) {
  const e = EX[id], total = e.seq.reduce((s, x) => s + x[2], 0) / speed;
  let u = ((t % total) + total) % total;
  for (const [a, b, d0] of e.seq) {
    const d = d0 / speed;
    if (u <= d) return joints(mix(e.P[a], e.P[b], ease(d ? u / d : 1)));
    u -= d;
  }
  return joints(e.P[0]);
}
export const cycleOf = (id, speed = 1) => EX[id].seq.reduce((s, x) => s + x[2], 0) / speed;

// Draw on a canvas, fitted to the move's bounding box.
const boxes = {};
function boxOf(id) {
  if (boxes[id]) return boxes[id];
  const e = EX[id]; let x0 = 1e9, x1 = -1e9, y0 = e.noFloor ? 1e9 : 0, y1 = -1e9;
  const add = p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); };
  const T = cycleOf(id);
  for (let i = 0; i <= 40; i++) {
    const j = at(id, T * i / 40);
    [j.hip, j.sh, ...j.arms.flat(), ...j.legs.flat()].forEach(add);
    add([j.head[0] - L.headR, j.head[1] - L.headR]); add([j.head[0] + L.headR, j.head[1] + L.headR]);
  }
  if (e.box) { add([e.box[0], 0]); add([e.box[0] + e.box[1], e.box[2]]); }
  if (e.bar) { add([-20, e.bar + 3]); add([20, e.bar + 3]); }
  if (e.wall != null) { add([e.wall - 3, 0]); add([e.wall, 70]); }
  return (boxes[id] = { x0: x0 - 8, x1: x1 + 8, y0: y0 - 4, y1: y1 + 6 });
}
const css = (el, v, d) => getComputedStyle(el).getPropertyValue(v).trim() || d;
export function draw(canvas, id, t, { speed = 1, still = false } = {}) {
  const e = EX[id]; if (!e || !canvas) return;
  const dpr = Math.min(2, devicePixelRatio || 1), W = canvas.clientWidth, H = canvas.clientHeight;
  if (!W || !H) return;
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
  const g = canvas.getContext('2d'), b = boxOf(id);
  const s = Math.min(W / (b.x1 - b.x0), H / (b.y1 - b.y0)) * 0.92;
  const ox = W / 2 - s * (b.x0 + b.x1) / 2, oy = H / 2 + s * (b.y0 + b.y1) / 2;
  const X = p => ox + p[0] * s, Y = p => oy - p[1] * s;
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  const ink = css(canvas, '--fig', '#f3f5ff'), ink2 = css(canvas, '--fig2', '#7d86a3'), floor = css(canvas, '--floor', '#2a3043'), acc = css(canvas, '--acc', '#b8ff3c');
  g.lineCap = 'round'; g.lineJoin = 'round';
  if (!e.noFloor) { g.strokeStyle = floor; g.lineWidth = Math.max(2, s * 1.2); g.beginPath(); g.moveTo(0, Y([0, 0]) + s); g.lineTo(W, Y([0, 0]) + s); g.stroke(); }
  if (e.box) { g.fillStyle = floor; g.fillRect(X([e.box[0], 0]), Y([0, e.box[2]]), e.box[1] * s, e.box[2] * s + s); }
  if (e.wall != null) { g.fillStyle = floor; g.fillRect(X([e.wall - 4, 0]), Y([0, 80]), 4 * s, 80 * s + s); }
  if (e.bar) { g.strokeStyle = ink2; g.lineWidth = s * 2.2; g.beginPath(); g.moveTo(X([-22, 0]), Y([0, e.bar])); g.lineTo(X([22, 0]), Y([0, e.bar])); g.stroke(); }
  const j = at(id, still ? 0 : t, speed);
  const seg = (pts, col, w) => { g.strokeStyle = col; g.lineWidth = w * s; g.beginPath(); g.moveTo(X(pts[0]), Y(pts[0])); for (const p of pts.slice(1)) g.lineTo(X(p), Y(p)); g.stroke(); };
  // far limbs first, lighter
  seg([j.hip, ...j.legs[1]], ink2, 5); seg([j.sh, ...j.arms[1]], ink2, 4.2);
  seg([j.hip, j.sh], ink, 7.5);
  seg([j.sh, [j.sh[0] + (j.head[0] - j.sh[0]) * 0.45, j.sh[1] + (j.head[1] - j.sh[1]) * 0.45]], ink, 4.5);
  seg([j.hip, ...j.legs[0]], ink, 5.4); seg([j.sh, ...j.arms[0]], ink, 4.6);
  g.fillStyle = ink; g.beginPath(); g.arc(X(j.head), Y(j.head), L.headR * s, 0, Math.PI * 2); g.fill();
  // a small accent on the working side
  g.fillStyle = acc; g.beginPath(); g.arc(X(j.hip), Y(j.hip), 2.6 * s, 0, Math.PI * 2); g.fill();
}

// Keep small figures moving while they're on screen.
const live = new Set();
let raf = 0;
function loop(ts) {
  raf = 0;
  for (const c of live) {
    if (!c.isConnected) { live.delete(c); continue; }
    const r = c.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) continue;
    draw(c, c.dataset.ex, ts / 1000 + Number(c.dataset.off || 0), { speed: Number(c.dataset.speed || 1) });
  }
  if (live.size && !document.hidden) raf = requestAnimationFrame(loop);
}
export function animateAll(root = document) {
  // draw each one once straight away, so a figure is never blank while it scrolls into view
  root.querySelectorAll('canvas.fig[data-ex]').forEach((c, i) => { c.dataset.off ||= String(i * 0.37); live.add(c); draw(c, c.dataset.ex, Number(c.dataset.off)); });
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { live.forEach(c => draw(c, c.dataset.ex, 0, { still: true })); return; }
  if (!raf && live.size) raf = requestAnimationFrame(loop);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && live.size && !raf) raf = requestAnimationFrame(loop); });
