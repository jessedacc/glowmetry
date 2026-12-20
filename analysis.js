// Face measurements from MediaPipe face landmarks. Pure functions: no DOM.
import { MESH_V } from './mesh.js';

// Mirror pairs (subject's right, subject's left) and midline points of the 468-point mesh.
export const PAIRS = [[33,263],[133,362],[159,386],[145,374],[160,387],[144,373],[158,385],[153,380],[70,300],[63,293],[105,334],[66,296],[107,336],[46,276],[52,282],[129,358],[64,294],[98,327],[48,278],[61,291],[37,267],[39,269],[40,270],[185,409],[84,314],[91,321],[181,405],[146,375],[234,454],[93,323],[132,361],[58,288],[172,397],[136,365],[150,379],[149,378],[176,400],[148,377],[127,356],[162,389],[21,251],[54,284],[103,332],[67,297],[109,338],[116,345],[123,352],[50,280],[205,425],[187,411],[101,330],[117,346]];
export const MID = [10,151,9,8,168,6,197,195,5,4,1,19,94,2,164,0,11,12,13,14,15,16,17,18,200,199,175,152];
// Points that barely move with expression: used to work out head pose.
const STABLE = [10,151,9,8,168,6,197,195,5,4,1,33,133,362,263,234,454,127,356,21,251,54,284,103,332,67,297,109,338,116,345,123,352,70,300,105,334];

// Reference face (y up, z toward viewer), from the canonical mesh.
const REF = [];
for (let i = 0; i < 468; i++) REF.push([MESH_V[i*3], -MESH_V[i*3+1], MESH_V[i*3+2]]);

// What each ratio is compared with. ideal/tol drive the score; lo/hi is the typical band shown.
export const METRICS = [
  { id:'sym', name:'Symmetry', ideal:100, tol:9, lo:90, hi:100, min:75, max:100, w:3, fmt:v=>`${v.toFixed(0)}%`,
    low:'Some asymmetry', high:'', about:'How closely the left and right halves mirror each other once head turn is removed. Nobody is 100%; most faces land in the 90s.' },
  { id:'thirds', name:'Midface to lower face', ideal:1.0, tol:.12, lo:.9, hi:1.12, min:.7, max:1.35, w:1.5, fmt:v=>`1 : ${v.toFixed(2)}`,
    low:'Shorter lower face', high:'Longer lower face', about:'Brow to nose base, against nose base to chin. Classic proportions put the two about equal. Smiling or an open mouth stretches the lower part.' },
  { id:'lipchin', name:'Lip to chin', ideal:2.1, tol:.35, lo:1.8, hi:2.45, min:1.3, max:3.0, w:1, fmt:v=>`1 : ${v.toFixed(2)}`,
    low:'Shorter chin', high:'Longer chin', about:'Nose base to lips, against lips to chin. Commonly close to 1 : 2.' },
  { id:'eyes', name:'Eye spacing', ideal:1.38, tol:.16, lo:1.22, hi:1.55, min:1.0, max:1.8, w:1.5, fmt:v=>v.toFixed(2),
    low:'Closer-set eyes', high:'Wider-set eyes', about:'Gap between the inner eye corners, against the width of one eye on this face map. Close to the "rule of fifths".' },
  { id:'tilt', name:'Eye tilt', ideal:4, tol:4.5, lo:0, hi:8, min:-8, max:14, w:1, fmt:v=>`${v>0?'+':''}${v.toFixed(1)}°`,
    low:'Neutral or downward tilt', high:'Strong upward tilt', about:'Angle from inner to outer eye corner. Most people sit slightly upward. Purely descriptive: every tilt is normal.' },
  { id:'lips', name:'Lower to upper lip', ideal:1.5, tol:.4, lo:1.1, hi:1.95, min:.6, max:2.6, w:1, fmt:v=>`${v.toFixed(2)} : 1`,
    low:'Fuller upper lip', high:'Fuller lower lip', about:'Height of the lower lip against the upper lip, lips closed. The lower lip is usually a bit fuller.' },
  { id:'nose', name:'Nose width', ideal:1.0, tol:.15, lo:.88, hi:1.15, min:.65, max:1.4, w:1, fmt:v=>v.toFixed(2),
    low:'Narrower nose', high:'Wider nose', about:'Width across the nostrils, against the gap between the inner eye corners. These tend to be about equal. Close selfies exaggerate the nose.' },
  { id:'mouth', name:'Mouth width', ideal:.8, tol:.1, lo:.7, hi:.9, min:.55, max:1.1, w:.5, fmt:v=>v.toFixed(2),
    low:'Narrower mouth', high:'Wider mouth', about:'Corner to corner, against the distance between pupils. Usually around 0.8; a smile widens it.' },
  { id:'fwhr', name:'Width to height', describe:true, lo:1.75, hi:2.05, min:1.5, max:2.35, fmt:v=>v.toFixed(2),
    low:'Longer midface', high:'Broader midface', about:'Cheek-to-cheek width against brow-to-upper-lip height. Describes face build; not scored.' },
  { id:'jaw', name:'Jaw to cheek width', describe:true, lo:.73, hi:.84, min:.6, max:.98, fmt:v=>v.toFixed(2),
    low:'Tapered jaw', high:'Wide jaw', about:'Width at the jaw angles against width at the cheeks. Feeds the face-shape call; not scored.' },
];

export const SHAPES = {
  oval:'Oval', round:'Round', square:'Square', oblong:'Long', heart:'Heart', diamond:'Diamond'
};

const sub = (a,b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
const mean = a => a.reduce((s,v)=>s+v,0) / a.length;
const deg = r => r * 180 / Math.PI;
const clamp = (v,a,b) => Math.min(b, Math.max(a, v));
function centroid(list){ const c=[0,0,0]; for (const p of list){ c[0]+=p[0]; c[1]+=p[1]; c[2]+=p[2]; } return c.map(v=>v/list.length); }

// Best rotation taking reference points A onto observed points B (Horn's quaternion method).
function fitPose(A, B, idx) {
  const ca = centroid(idx.map(i=>A[i])), cb = centroid(idx.map(i=>B[i]));
  const S = [[0,0,0],[0,0,0],[0,0,0]]; let na = 0, nb = 0;
  for (const i of idx) {
    const a = sub(A[i], ca), b = sub(B[i], cb);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) S[r][c] += a[r] * b[c];
    na += a[0]*a[0] + a[1]*a[1] + a[2]*a[2]; nb += b[0]*b[0] + b[1]*b[1] + b[2]*b[2];
  }
  const [[xx,xy,xz],[yx,yy,yz],[zx,zy,zz]] = S;
  const N = [[xx+yy+zz, yz-zy, zx-xz, xy-yx],[yz-zy, xx-yy-zz, xy+yx, zx+xz],[zx-xz, xy+yx, -xx+yy-zz, yz+zy],[xy-yx, zx+xz, yz+zy, -xx-yy+zz]];
  const shift = Math.max(...N.map(r => r.reduce((s,v)=>s+Math.abs(v),0)));
  let q = [1,0,0,0];
  for (let k = 0; k < 400; k++) {
    const n = N.map((r,i) => r[0]*q[0] + r[1]*q[1] + r[2]*q[2] + r[3]*q[3] + shift*q[i]);
    const l = Math.hypot(...n); q = n.map(v => v/l);
  }
  const [w,x,y,z] = q;
  const R = [[w*w+x*x-y*y-z*z, 2*(x*y-w*z), 2*(x*z+w*y)],[2*(x*y+w*z), w*w-x*x+y*y-z*z, 2*(y*z-w*x)],[2*(x*z-w*y), 2*(y*z+w*x), w*w-x*x-y*y+z*z]];
  return { R, cb, s: Math.sqrt(nb/na) };
}

export function scoreOf(m, v) {
  if (m.id === 'sym') return 100 * Math.exp(-0.5 * ((100 - v) / m.tol) ** 2);
  const t = m.id === 'tilt' && v > m.ideal ? m.tol * 1.6 : m.tol; // a stronger upward tilt is penalised less
  return 100 * Math.exp(-0.5 * ((v - m.ideal) / t) ** 2);
}

// Weighted average closeness to the typical proportions; skip lists ratios a smile or open mouth distorts.
export function harmony(m, skip = []) {
  let tw = 0, ts = 0;
  for (const mt of METRICS) if (!mt.describe && !skip.includes(mt.id)) { tw += mt.w; ts += mt.w * scoreOf(mt, m[mt.id]); }
  return Math.round(ts / tw);
}

export function band(m, v) { return v < m.lo ? 'low' : v > m.hi ? 'high' : 'in'; }

// pts: [[x,y,z]] in image pixels (x right, y down, z away from camera; z on the x scale). 468 or 478 points.
export function analyze(pts) {
  const B = pts.map(([x,y,z]) => [x, -y, -z]);
  const { R, cb, s } = fitPose(REF, B, STABLE);
  // Undo the head pose: rotate observed points back into the reference frame. y flipped back to "down".
  const F = B.map(b => { const v = sub(b, cb); return [
    (R[0][0]*v[0] + R[1][0]*v[1] + R[2][0]*v[2]) / s,
    -(R[0][1]*v[0] + R[1][1]*v[1] + R[2][1]*v[2]) / s ]; });
  const pose = { yaw: deg(Math.asin(clamp(R[0][2], -1, 1))), pitch: deg(Math.atan2(R[2][1], R[2][2])), roll: deg(Math.atan2(R[1][0], R[0][0])) };

  const p = F, d = (i,j) => Math.hypot(p[i][0]-p[j][0], p[i][1]-p[j][1]);
  const y = i => p[i][1];
  const midX = mean(MID.map(i => p[i][0]));
  const wc = d(234, 454);
  let dev = 0;
  for (const [i,j] of PAIRS) dev += Math.hypot(p[i][0] + p[j][0] - 2*midX, p[i][1] - p[j][1]);
  dev /= PAIRS.length * wc;

  const eyeC = ids => { const c = [0,0]; for (const i of ids) { c[0]+=p[i][0]; c[1]+=p[i][1]; } return [c[0]/ids.length, c[1]/ids.length]; };
  const irisA = p.length > 473 ? p[468] : eyeC([33,133,159,145]);
  const irisB = p.length > 473 ? p[473] : eyeC([263,362,386,374]);
  const ipd = Math.hypot(irisA[0]-irisB[0], irisA[1]-irisB[1]);
  const yBrow = y(9), ySub = y(2), yChin = y(152), yStom = (y(13) + y(14)) / 2;
  const icd = d(133, 362);
  const tiltA = deg(Math.atan2(y(133) - y(33), Math.abs(p[133][0] - p[33][0])));
  const tiltB = deg(Math.atan2(y(362) - y(263), Math.abs(p[362][0] - p[263][0])));

  const m = {
    sym: clamp(100 - dev * 260, 0, 100),
    thirds: (yChin - ySub) / (ySub - yBrow),
    lipchin: (yChin - yStom) / (yStom - ySub),
    eyes: icd / ((d(33,133) + d(362,263)) / 2),
    tilt: (tiltA + tiltB) / 2,
    lips: (y(17) - y(14)) / Math.max(1e-6, y(13) - y(0)),
    nose: d(129, 358) / icd,
    mouth: d(61, 291) / ipd,
    fwhr: wc / (y(0) - yBrow),
    jaw: d(172, 397) / wc,
  };
  const lenR = (yChin - y(10)) / wc, foreR = d(21, 251) / wc;
  const shape = faceShape(lenR, m.jaw, foreR);
  const mouthGap = (y(14) - y(13)) / d(61, 291);

  return { m, score: harmony(m), shape, ratios: { lenR, foreR }, pose, mouthGap, frontal: F };
}

function faceShape(lenR, jawR, foreR) {
  if (lenR > 1.27) return 'oblong';
  if (jawR >= 0.85 && lenR <= 1.22) return 'square';
  if (foreR >= 0.95 && jawR < 0.75) return 'heart';
  if (foreR < 0.88 && jawR < 0.76) return 'diamond';
  if (lenR < 1.06 && jawR < 0.85) return 'round';
  return 'oval';
}

// Rough skin texture read from three patches (both cheeks, forehead). src: canvas or image; P: image-space points.
export function skinRead(src, P, faceW) {
  const N = 24, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d', { willReadFrequently: true });
  const tex = [], red = [], lum = [];
  for (const [i, f] of [[50, .12], [280, .12], [151, .14]]) {
    const sz = faceW * f, [x, y] = P[i];
    g.drawImage(src, x - sz/2, y - sz/2, sz, sz, 0, 0, N, N);
    const px = g.getImageData(0, 0, N, N).data;
    const L = new Float32Array(N*N), A = new Float32Array(N*N);
    for (let k = 0; k < N*N; k++) {
      const r = px[k*4], gg = px[k*4+1], b = px[k*4+2];
      L[k] = 0.299*r + 0.587*gg + 0.114*b; A[k] = (r - gg) / (r + gg + b + 1);
    }
    const bl = blur(blur(L, N), N);
    let s = 0, s2 = 0, m = 0, a = 0, a2 = 0;
    for (let k = 0; k < N*N; k++) { const e = L[k] - bl[k]; s += e; s2 += e*e; m += L[k]; a += A[k]; a2 += A[k]*A[k]; }
    const n = N*N;
    tex.push(Math.sqrt(Math.max(0, s2/n - (s/n)**2)) / (m/n) * 100);
    red.push(Math.sqrt(Math.max(0, a2/n - (a/n)**2)) * 100);
    lum.push(m/n);
  }
  const t = mean(tex), r = mean(red);
  return { score: Math.round(clamp(100 - t * 9 - r * 4, 20, 99)), tex: t, red: r, light: mean(lum) };
}

function blur(src, N) {
  const out = new Float32Array(N*N), rad = 2;
  for (let yy = 0; yy < N; yy++) for (let xx = 0; xx < N; xx++) {
    let s = 0, n = 0;
    for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
      const X = xx + dx, Y = yy + dy;
      if (X >= 0 && Y >= 0 && X < N && Y < N) { s += src[Y*N + X]; n++; }
    }
    out[yy*N + xx] = s / n;
  }
  return out;
}
