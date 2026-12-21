// Grooming reads from one straight-on photo and its 478 face landmarks: eyebrows (map, fullness, strays,
// the gap between them) and facial hair (upper lip, chin). Also builds the "after" previews for the guides.
// Everything runs on the phone with canvas. Reads depend on light and camera: they're estimates to check
// in the mirror, not facts.
import { lab, blur2, boxBlur } from './skin.js';

const IRIS_MM = 11.7;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const median = a => { const s = a.filter(Number.isFinite).sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// Landmarks. R and L are the person's own right and left (R is on the left of an unmirrored photo).
export const SIDES = {
  R: { up: [70, 63, 105, 66, 107], lo: [46, 53, 52, 65, 55], ala: 129, outer: 33, inner: 133, iris: [468, 469, 470, 471, 472], lid: [33, 246, 161, 160, 159, 158, 157, 173, 133] },
  L: { up: [300, 293, 334, 296, 336], lo: [276, 283, 282, 295, 285], ala: 358, outer: 263, inner: 362, iris: [473, 474, 475, 476, 477], lid: [263, 466, 388, 387, 386, 385, 384, 398, 362] },
};
const LIP_TOP = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291];
const NOSE_BASE = [327, 326, 2, 97, 98];          // left → right, under the nose
const LIP_SIDE_L = [410, 322, 391], LIP_SIDE_R = [165, 92, 186];
const CHIN = [18, 313, 406, 418, 262, 369, 396, 175, 171, 140, 32, 194, 182, 83];

// ---------- small image tools ----------
// A face-upright crop. O: source point at the crop's top-left; ex: unit vector to the photo's right along the eye line;
// s: source pixels per crop pixel. Returns the crop and a mapping from source pixels to crop pixels.
function rectify(src, O, ex, s, w, h) {
  const c = mk(w, h), g = c.getContext('2d', { willReadFrequently: true }), dn = [-ex[1], ex[0]];
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.setTransform(ex[0] / s, dn[0] / s, ex[1] / s, dn[1] / s, -dot(O, ex) / s, -dot(O, dn) / s);
  g.drawImage(src, 0, 0);
  g.setTransform(1, 0, 0, 1, 0, 0);
  const map = p => [dot(sub(p, O), ex) / s, dot(sub(p, O), dn) / s];
  return { c, g, w, h, map };
}
function polyMask(w, h, pts, grow = 0) {
  const c = mk(w, h), g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineJoin = 'round';
  g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill();
  if (grow > 0) { g.lineWidth = grow * 2; g.stroke(); }
  const d = g.getImageData(0, 0, w, h).data, m = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) m[i] = d[i * 4 + 3] > 127 ? 1 : 0;
  return m;
}
function labImage(d, n) {
  const L = new Float32Array(n), A = new Float32Array(n), B = new Float32Array(n);
  for (let i = 0; i < n; i++) { const v = lab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); L[i] = v[0]; A[i] = v[1]; B[i] = v[2]; }
  return { L, A, B };
}
// Otsu threshold of the values where mask is set.
function otsu(V, mask) {
  const hist = new Float64Array(101); let n = 0;
  for (let i = 0; i < V.length; i++) if (mask[i]) { hist[clamp(Math.round(V[i]), 0, 100)]++; n++; }
  if (n < 20) return null;
  let sum = 0; for (let t = 0; t <= 100; t++) sum += t * hist[t];
  let sB = 0, wB = 0, best = -1, T = 50;
  for (let t = 0; t <= 100; t++) {
    wB += hist[t]; if (!wB) continue; const wF = n - wB; if (!wF) break;
    sB += t * hist[t]; const mB = sB / wB, mF = (sum - sB) / wF, between = wB * wF * (mB - mF) ** 2;
    if (between > best) { best = between; T = t + 0.5; }
  }
  return T;
}
// Mean of V where w (0..1) weights, blurred: a local average that ignores what w leaves out.
function maskedBlur(V, W, w, h, r) {
  const n = w * h, num = new Float32Array(n);
  for (let i = 0; i < n; i++) num[i] = V[i] * W[i];
  const a = blur2(num, w, h, r), b = blur2(Float32Array.from(W), w, h, r), out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = b[i] > 1e-3 ? a[i] / b[i] : NaN;
  return { v: out, wt: b };
}
function morph(m, w, h, r, grow) {   // square dilate (grow) or erode, via a box sum
  if (r < 1) return Uint8Array.from(m);
  const b = boxBlur(Float32Array.from(m, v => grow ? v : 1 - v), w, h, r), cut = 0.5 / ((2 * r + 1) ** 2), out = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) out[i] = (b[i] > cut) === grow ? 1 : 0;
  return out;
}
// Connected parts (8-neighbour). Returns a label image and each part's size and bounding box.
function parts(m, w, h) {
  const lbl = new Int32Array(w * h), info = [null], st = [];
  for (let i = 0; i < w * h; i++) {
    if (!m[i] || lbl[i]) continue;
    const id = info.length, p = { n: 0, x0: 1e9, y0: 1e9, x1: -1, y1: -1 };
    info.push(p); lbl[i] = id; st.push(i);
    while (st.length) {
      const j = st.pop(), x = j % w, y = (j - x) / w; p.n++;
      if (x < p.x0) p.x0 = x; if (x > p.x1) p.x1 = x; if (y < p.y0) p.y0 = y; if (y > p.y1) p.y1 = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
        const q = Y * w + X; if (m[q] && !lbl[q]) { lbl[q] = id; st.push(q); }
      }
    }
  }
  return { lbl, info };
}
// Replace masked pixels with the surrounding skin (a blur that leaves out the hair), soft at the edges.
function fillSkin(data, w, h, hair, region, r, strength = 1) {
  const n = w * h, keep = new Float32Array(n);
  for (let i = 0; i < n; i++) keep[i] = hair[i] ? 0 : 1;
  const ch = [0, 1, 2].map(k => { const V = new Float32Array(n); for (let i = 0; i < n; i++) V[i] = data[i * 4 + k]; return maskedBlur(V, keep, w, h, r).v; });
  const soft = blur2(Float32Array.from(region, (v, i) => v && hair[i] ? 1 : 0), w, h, 1);
  for (let i = 0; i < n; i++) {
    const a = Math.min(1, soft[i] * 1.6) * strength; if (a <= 0.01) continue;
    for (let k = 0; k < 3; k++) { const f = ch[k][i]; if (Number.isFinite(f)) data[i * 4 + k] = data[i * 4 + k] * (1 - a) + f * a; }
  }
}

// ---------- face frame ----------
function frameOf(P) {
  const e = sub(P[263], P[33]), n = Math.hypot(e[0], e[1]) || 1, ex = [e[0] / n, e[1] / n];
  const iris = (dist(P[469], P[471]) + dist(P[474], P[476])) / 2;
  const pxmm = iris > 3 ? iris / IRIS_MM : dist(P[33], P[263]) / 90;   // ~90 mm between outer eye corners if the iris is unclear
  return { ex, up: [ex[1], -ex[0]], dn: [-ex[1], ex[0]], pxmm };
}
// Where a line from A towards T crosses the brow's middle line (crop coordinates).
function crossBrow(A, T, mid) {
  const vAt = u => {
    const s = mid; if (u <= s[0][0]) { const k = (s[1][1] - s[0][1]) / ((s[1][0] - s[0][0]) || 1e-6); return s[0][1] + (u - s[0][0]) * k; }
    for (let i = 1; i < s.length; i++) if (u <= s[i][0]) { const t = (u - s[i - 1][0]) / ((s[i][0] - s[i - 1][0]) || 1e-6); return s[i - 1][1] + (s[i][1] - s[i - 1][1]) * t; }
    const a = s[s.length - 2], b = s[s.length - 1], k = (b[1] - a[1]) / ((b[0] - a[0]) || 1e-6); return b[1] + (u - b[0]) * k;
  };
  const at = t => add(A, sub(T, A), t);
  let lo = 0, hi = 4;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2, p = at(m); if (p[1] > vAt(p[0])) lo = m; else hi = m; }
  return at((lo + hi) / 2);
}

// ---------- eyebrows ----------
function browRead(src, P, F) {
  const px = F.pxmm, Q = j => P[j];
  // crop scale: up to 10 px per mm (never upscale)
  const s = Math.max(1, px / 10), ppm = px / s;
  // bounds in face coordinates around both brows, down to the nose wings (where the guide lines start)
  const ids = [...SIDES.R.up, ...SIDES.R.lo, ...SIDES.L.up, ...SIDES.L.lo, 129, 358, 33, 263];
  const proj = p => [dot(p, F.ex), dot(p, F.dn)];
  let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
  for (const j of ids) { const [u, v] = proj(Q(j)); u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  u0 -= 14 * px; u1 += 14 * px; v0 -= 11 * px; v1 += 5 * px;
  const O = add([0, 0], F.ex, u0); const O2 = add(O, F.dn, v0);
  const w = Math.round((u1 - u0) / s), h = Math.round((v1 - v0) / s);
  const R = rectify(src, O2, F.ex, s, w, h), m = R.map;
  const img = R.g.getImageData(0, 0, w, h), n = w * h;
  const { L } = labImage(img.data, n);
  const mm = v => v * ppm;

  const side = {};
  for (const k of ['R', 'L']) {
    const S = SIDES[k], up = S.up.map(j => m(Q(j))), lo = S.lo.map(j => m(Q(j)));
    const mid = up.map((p, i) => [(p[0] + lo[i][0]) / 2, (p[1] + lo[i][1]) / 2]).sort((a, b) => a[0] - b[0]);
    const poly = [...up, ...lo.slice().reverse()];
    const A = m(Q(S.ala));
    const irisPts = S.iris.slice(1).map(j => m(Q(j)));
    const irisOuter = irisPts.reduce((b, p) => (k === 'R' ? p[0] < b[0] : p[0] > b[0]) ? p : b);
    // Start line: straight up from the side of the nose, but never outside a point 2 mm in from the inner eye corner,
    // so the heads of the brows are always kept (a narrow nose would otherwise say to remove real brow).
    const ic = m(Q(S.inner)), sx = k === 'R' ? Math.max(A[0], ic[0] + mm(2)) : Math.min(A[0], ic[0] - mm(2));
    const sA = [sx, A[1]];
    const start = crossBrow(sA, add(sA, [0, -1], 1000), mid), arch = crossBrow(A, irisOuter, mid), end = crossBrow(A, m(Q(S.outer)), mid);
    const lid = S.lid.map(j => m(Q(j)));
    side[k] = { up, lo, mid, poly, A, sA, lines: { start, arch, end }, lid, irisOuter };
  }

  // Brow hair vs skin: Otsu split inside the brows (grown 3 mm), then a local skin level so uneven light doesn't matter.
  const roi = new Uint8Array(n), core = new Uint8Array(n);
  for (const k of ['R', 'L']) {
    const a = polyMask(w, h, side[k].poly, mm(3)), b = polyMask(w, h, side[k].poly, mm(0.6));
    for (let i = 0; i < n; i++) { roi[i] |= a[i]; core[i] |= b[i]; }
  }
  const T = otsu(L, roi);
  let skinL = 0, hairL = 0, ns = 0, nh = 0;
  for (let i = 0; i < n; i++) if (roi[i]) { if (L[i] > T) { skinL += L[i]; ns++; } else { hairL += L[i]; nh++; } }
  skinL /= ns || 1; hairL /= nh || 1;
  const contrast = skinL - hairL;
  const wide = morph(roi, w, h, Math.round(mm(4)), true);
  const W = new Float32Array(n); for (let i = 0; i < n; i++) W[i] = wide[i] && L[i] > T ? 1 : 0;
  const skinLocal = maskedBlur(L, W, w, h, Math.max(2, Math.round(mm(2.5)))).v;
  const thr = Math.max(5, 0.42 * contrast), thrStrong = Math.max(8, 0.62 * contrast);
  const hair = new Uint8Array(n), strong = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const ref = Number.isFinite(skinLocal[i]) ? skinLocal[i] : skinL;
    if (L[i] < ref - thr) hair[i] = 1;
    if (L[i] < ref - thrStrong) strong[i] = 1;
  }
  // Brow bodies: hair inside the brows grown by 2.5 mm, in parts that touch the brow core; then close small gaps.
  const near = new Uint8Array(n);
  for (const k of ['R', 'L']) { const a = polyMask(w, h, side[k].poly, mm(2.5)); for (let i = 0; i < n; i++) near[i] |= a[i]; }
  const cand = new Uint8Array(n); for (let i = 0; i < n; i++) cand[i] = hair[i] && near[i] ? 1 : 0;
  const { lbl, info } = parts(cand, w, h), touch = new Set();
  for (let i = 0; i < n; i++) if (lbl[i] && core[i]) touch.add(lbl[i]);
  let body = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (lbl[i] && touch.has(lbl[i]) && info[lbl[i]].n >= 3) body[i] = 1;
  const rc = Math.max(1, Math.round(mm(0.5)));
  body = morph(morph(body, w, h, rc, true), w, h, rc, false);

  // Between the brows: from 1.5 mm inside each start line, across the height of the inner ends.
  const sR = side.R.lines.start, sL = side.L.lines.start;
  const innerTop = Math.min(side.R.up[4][1], side.L.up[4][1]) - mm(2.5), innerBot = Math.max(side.R.lo[4][1], side.L.lo[4][1]) + mm(2.5);
  const bx0 = sR[0] + mm(1.5), bx1 = sL[0] - mm(1.5);
  const between = bx1 - bx0 > mm(4) ? [[bx0, innerTop], [bx1, innerTop], [bx1, innerBot], [bx0, innerBot]] : null;
  const betweenM = between ? polyMask(w, h, between) : new Uint8Array(n);

  // Per brow: columns, thickness, density, ends, strays under the arch.
  const strayM = new Uint8Array(n), underZones = {};
  let strays = 0;
  for (const k of ['R', 'L']) {
    const S = side[k], sgn = k === 'R' ? -1 : 1;     // sgn: direction from the inner end to the tail in crop x
    const xs = S.poly.map(p => p[0]);
    const x0 = Math.max(0, Math.floor(Math.min(...xs) - mm(4))), x1 = Math.min(w - 1, Math.ceil(Math.max(...xs) + mm(4)));
    const cols = [];
    for (let x = x0; x <= x1; x++) {
      let top = -1, bot = -1, cnt = 0, tot = 0;
      for (let y = 0; y < h; y++) if (body[y * w + x] && near[y * w + x]) { if (top < 0) top = y; bot = y; }
      if (top < 0) continue;
      for (let y = top; y <= bot; y++) { tot++; if (hair[y * w + x]) cnt++; }
      cols.push({ x, top, bot, th: (bot - top + 1) / ppm, dens: cnt / tot });
    }
    // keep the main run of columns (ignore specks beyond a 2 mm gap)
    const runs = []; let cur = [];
    for (const c of cols) { if (cur.length && c.x - cur[cur.length - 1].x > mm(2)) { runs.push(cur); cur = []; } cur.push(c); }
    if (cur.length) runs.push(cur);
    const cx = (S.mid[0][0] + S.mid[S.mid.length - 1][0]) / 2;
    const main = runs.sort((a, b) => b.length - a.length)[0] || [];
    // merge runs that overlap the mesh brow
    const keepCols = runs.filter(r => r === main || (r.length > mm(2) && r.some(c => Math.abs(c.x - cx) < Math.abs(S.mid[0][0] - cx)))).flat().sort((a, b) => a.x - b.x);
    const inner = keepCols.length ? (k === 'R' ? keepCols[keepCols.length - 1].x : keepCols[0].x) : S.mid[k === 'R' ? S.mid.length - 1 : 0][0];
    const outer = keepCols.length ? (k === 'R' ? keepCols[0].x : keepCols[keepCols.length - 1].x) : S.mid[k === 'R' ? 0 : S.mid.length - 1][0];
    const len = Math.abs(outer - inner) / ppm;
    const centre = keepCols.filter(c => { const t = (c.x - inner) / ((outer - inner) || 1); return t > 0.15 && t < 0.75; });
    const thick = median(centre.map(c => c.th)) ?? 0, dens = median(centre.map(c => c.dens)) ?? 0;
    // highest point of the brow's top edge, as a share of the way from inner end to tail
    let peak = null; for (const c of keepCols) if (!peak || c.top < peak.top) peak = c;
    const peakAt = peak ? (peak.x - inner) / ((outer - inner) || 1) : null;
    // sparse stretches: thin or patchy columns inside the brow
    const thinCut = Math.max(2.2, thick * 0.55);
    const sparse = keepCols.filter(c => { const t = (c.x - inner) / ((outer - inner) || 1); return t > 0.05 && t < 0.85 && (c.th < thinCut || c.dens < 0.33); }).length / Math.max(1, keepCols.length);
    const startOff = sgn * (S.lines.start[0] - inner) / ppm;   // + = brow reaches past the start line towards the middle
    const tailShort = sgn * (S.lines.end[0] - outer) / ppm;     // + = brow stops short of the end line
    // under the arch: from 1.5 mm below the brow down to the eyelid fold (never closer than 3 mm to the lid line)
    const colAt = x => keepCols.find(c => c.x === x);
    const zTop = [], zBot = [];
    const xa = Math.min(S.lines.start[0], S.lines.end[0]), xb = Math.max(S.lines.start[0], S.lines.end[0]);
    const lidY = x => { const l = S.lid; let best = l[0]; for (const p of l) if (Math.abs(p[0] - x) < Math.abs(best[0] - x)) best = p; return best[1]; };
    for (let x = Math.ceil(xa); x <= xb; x += Math.max(1, Math.round(mm(1)))) {
      const c = colAt(x); const loY = c ? c.bot : (() => { let b = S.lo[0]; for (const p of S.lo) if (Math.abs(p[0] - x) < Math.abs(b[0] - x)) b = p; return b[1]; })();
      const t = loY + mm(1.5), bt = Math.min(loY + mm(6), lidY(x) - mm(3));
      if (bt - t < mm(1)) continue;
      zTop.push([x, t]); zBot.push([x, bt]);
    }
    const under = zTop.length > 2 ? [...zTop, ...zBot.reverse()] : null;
    underZones[k] = under;
    if (under) {
      const um = polyMask(w, h, under), sp = new Uint8Array(n);
      for (let i = 0; i < n; i++) sp[i] = um[i] && strong[i] ? 1 : 0;
      const pr = parts(sp, w, h);
      for (let i = 0; i < n; i++) { const id = pr.lbl[i]; if (!id) continue; const p = pr.info[id]; const big = p.n > mm(2) * mm(2) * 1.2; if (!big && p.n >= 2) strayM[i] = 1; }
      strays += pr.info.filter((p, i) => i && p.n >= 2 && p.n <= mm(2) * mm(2) * 1.2).length;
    }
    side[k] = { ...S, cols: keepCols, inner, outer, len, thick, dens, peakAt, sparse, startOff, tailShort, under };
  }
  // hair between the brows
  let bn = 0, bh = 0;
  for (let i = 0; i < n; i++) if (betweenM[i]) { bn++; if (hair[i]) bh++; }
  const uni = bn ? bh / bn : 0;
  const gap = Math.abs(side.L.inner - side.R.inner) / ppm;
  // height difference (positive: the person's left brow sits higher), from the brow middles relative to the eye line
  const hR = median(side.R.cols.map(c => (c.top + c.bot) / 2)), hL = median(side.L.cols.map(c => (c.top + c.bot) / 2));
  const heightDiff = hR != null && hL != null ? (hR - hL) / ppm : 0;
  const q = contrast >= 7 && side.R.cols.length > 5 && side.L.cols.length > 5 ? 'ok' : 'low';
  const fullOf = S => Math.round(100 * (0.4 * clamp((S.thick - 3.5) / 6) + 0.35 * clamp((S.dens - 0.3) / 0.45) + 0.25 * clamp((contrast - 8) / 24)));
  const full = Math.round((fullOf(side.R) + fullOf(side.L)) / 2);
  const summary = {
    q, contrast: Math.round(contrast), full, fullWord: full >= 62 ? 'full' : full >= 38 ? 'medium' : 'light',
    uni: Math.round(uni * 1000) / 1000, uniWord: !between ? 'clear' : uni > 0.12 ? 'hairy' : uni > 0.035 ? 'some' : 'clear',
    gap: Math.round(gap * 10) / 10, strays, heightDiff: Math.round(heightDiff * 10) / 10,
    R: pick(side.R), L: pick(side.L),
  };
  return { summary, work: { R, img, L, hair, strong, body, betweenM, strayM, between, underZones, side, w, h, ppm, contrast } };
}
const r1 = v => v == null ? null : Math.round(v * 10) / 10;
const pick = S => ({ len: r1(S.len), thick: r1(S.thick), dens: Math.round(S.dens * 100) / 100, peakAt: r1(S.peakAt), sparse: r1(S.sparse), startOff: r1(S.startOff), tailShort: r1(S.tailShort) });

// The brow "after": hair between the brows and strays under the arch replaced with skin. Optionally fill sparse spots.
function browAfter(work, { clean = true, fill = false } = {}) {
  const { img, w, h, hair, betweenM, strayM, side, ppm, body } = work, n = w * h;
  const data = new Uint8ClampedArray(img.data);
  if (clean) {
    const region = new Uint8Array(n); for (let i = 0; i < n; i++) region[i] = betweenM[i] || strayM[i] ? 1 : 0;
    const hm = morph(Uint8Array.from(hair, (v, i) => v && region[i] ? 1 : 0), w, h, 1, true);
    fillSkin(data, w, h, hm, region, Math.max(2, Math.round(1.6 * ppm)));
  }
  if (fill) fillBrows(data, work);
  const c = mk(w, h); c.getContext('2d').putImageData(new ImageData(data, w, h), 0, 0);
  return c;
}
// Pencil-style fill: short hair strokes in the brow colour across thin or patchy parts, inside the brow's own outline.
function fillBrows(data, work) {
  const { w, h, hair, side, ppm, img } = work;
  let col = [0, 0, 0], k = 0;
  for (let i = 0; i < w * h; i++) if (hair[i] && work.body[i]) { col[0] += img.data[i * 4]; col[1] += img.data[i * 4 + 1]; col[2] += img.data[i * 4 + 2]; k++; }
  if (k < 10) return;
  col = col.map(v => v / k);
  const c = mk(w, h), g = c.getContext('2d');
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const s of ['R', 'L']) {
    const S = side[s]; if (!S.cols.length) continue;
    const thickPx = S.thick * ppm, dirOut = s === 'R' ? -1 : 1;
    // smooth outline: top/bottom from the mesh line, at least the brow's typical thickness
    for (const cl of S.cols) {
      const t = (cl.x - S.inner) / ((S.outer - S.inner) || 1);
      const want = thickPx * (t < 0.7 ? 1 : 1 - (t - 0.7) * 1.6);
      const midY = (cl.top + cl.bot) / 2, th = cl.bot - cl.top;
      if (th >= want * 0.8 && cl.dens > 0.45) continue;
      const top = midY - Math.max(th, want * 0.85) / 2, bot = midY + Math.max(th, want * 0.85) / 2;
      const strokes = 2 + Math.round((bot - top) / Math.max(1, ppm * 1.2));
      for (let j = 0; j < strokes; j++) {
        const y = top + rnd() * (bot - top), len = ppm * (2.2 + rnd() * 1.6), ang = (t < 0.25 ? -1.2 : -0.45) * (dirOut > 0 ? 1 : -1);
        g.strokeStyle = `rgba(${col.map(Math.round).join(',')},${0.18 + rnd() * 0.16})`;
        g.lineWidth = Math.max(0.8, ppm * 0.22); g.lineCap = 'round';
        g.beginPath(); g.moveTo(cl.x, y); g.lineTo(cl.x + Math.cos(ang) * len * dirOut, y + Math.sin(ang) * len); g.stroke();
      }
    }
  }
  const d = c.getContext('2d').getImageData(0, 0, w, h).data;
  for (let i = 0; i < w * h; i++) {
    const a = d[i * 4 + 3] / 255; if (!a) continue;
    for (let q = 0; q < 3; q++) data[i * 4 + q] = data[i * 4 + q] * (1 - a) + d[i * 4 + q] * a;
  }
}

// ---------- facial hair ----------
function hairRead(src, P, F) {
  const px = F.pxmm, Q = j => P[j];
  const s = Math.max(1, px / 10), ppm = px / s;
  const ids = [...LIP_TOP, ...NOSE_BASE, ...CHIN, 152, 1];
  const proj = p => [dot(p, F.ex), dot(p, F.dn)];
  let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
  for (const j of ids) { const [u, v] = proj(Q(j)); u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  u0 -= 16 * px; u1 += 16 * px; v0 -= 4 * px; v1 += 3 * px;
  const O = add(add([0, 0], F.ex, u0), F.dn, v0);
  const w = Math.round((u1 - u0) / s), h = Math.round((v1 - v0) / s), n = w * h;
  const R = rectify(src, O, F.ex, s, w, h), m = R.map, mm = v => v * ppm;
  const img = R.g.getImageData(0, 0, w, h);
  const { L } = labImage(img.data, n);
  const upV = [0, -1];
  // Moustache zone: above the lip line (0.8 mm clear of it), below the nose (1 mm clear), out past the mouth corners.
  const lip = LIP_TOP.map(j => add(m(Q(j)), upV, mm(0.8)));
  const nose = NOSE_BASE.map(j => add(m(Q(j)), upV, -mm(1)));
  const zone = [...lip, ...LIP_SIDE_L.map(j => m(Q(j))), ...nose, ...LIP_SIDE_R.map(j => m(Q(j)))];
  const chin = CHIN.map(j => m(Q(j)));
  const zM = polyMask(w, h, zone), cM = polyMask(w, h, chin);
  // reference skin: cheeks 11 mm out from the mouth corners, 2 mm up
  const cR = add(add(m(Q(61)), [-1, 0], mm(11)), upV, mm(2)), cL = add(add(m(Q(291)), [1, 0], mm(11)), upV, mm(2));
  const refM = new Uint8Array(n), rr = mm(2.8);
  for (const c of [cR, cL]) for (let y = Math.max(0, Math.floor(c[1] - rr)); y <= Math.min(h - 1, c[1] + rr); y++) for (let x = Math.max(0, Math.floor(c[0] - rr)); x <= Math.min(w - 1, c[0] + rr); x++) if ((x - c[0]) ** 2 + (y - c[1]) ** 2 <= rr * rr) refM[y * w + x] = 1;
  const Lb = blur2(L, w, h, Math.max(1, Math.round(mm(1.2))));
  const fineOf = M => { let a = 0, t = 0; for (let i = 0; i < n; i++) if (M[i]) { t++; if (L[i] < Lb[i] - 2.5) a++; } return t ? a / t : 0; };
  const medOf = M => { const v = []; for (let i = 0; i < n; i++) if (M[i]) v.push(L[i]); return median(v); };
  // lower 70% of the moustache zone (the top sits in the nose's shadow)
  const zLow = new Uint8Array(n);
  for (let x = 0; x < w; x++) {
    let top = -1, bot = -1; for (let y = 0; y < h; y++) if (zM[y * w + x]) { if (top < 0) top = y; bot = y; }
    if (top < 0) continue;
    for (let y = top; y <= bot; y++) if ((bot - y) / Math.max(1, bot - top) < 0.7) zLow[y * w + x] = 1;
  }
  const refL = medOf(refM), fineRef = fineOf(refM);
  const read = M => {
    const Lm = medOf(M), d = refL != null && Lm != null ? refL - Lm : 0, fine = fineOf(M) - fineRef;
    const score = clamp(0.62 * clamp((d - 3) / 12) + 0.38 * clamp(fine / 0.16));
    return { score: Math.round(score * 100) / 100, d: r1(d), fine: Math.round(fine * 1000) / 1000, word: score > 0.55 ? 'visible' : score > 0.3 ? 'light' : 'clear' };
  };
  const lipR = read(zLow), chinR = read(cM);
  return { summary: { lip: lipR, chin: chinR, ref: r1(refL) }, work: { R, img, L, Lb, w, h, ppm, zone, chin, zM, cM, refM, refL, cR, cL, rr, lip, nose } };
}
// The shaved preview: fine dark hairs replaced with skin, then the zone evened towards the cheek colour.
// amount: { lip, chin } from 0 (leave) to 1 (strong); the read's score sets how much the zone is evened out.
function hairAfter(work, amount = { lip: 1, chin: 1 }) {
  const { img, w, h, L, Lb, zM, cM, refM, ppm } = work, n = w * h;
  const data = new Uint8ClampedArray(img.data);
  const region = new Uint8Array(n);
  for (let i = 0; i < n; i++) region[i] = (amount.lip > 0 && zM[i]) || (amount.chin > 0 && cM[i]) ? 1 : 0;
  const hm = new Uint8Array(n); for (let i = 0; i < n; i++) hm[i] = region[i] && L[i] < Lb[i] - 2 ? 1 : 0;
  fillSkin(data, w, h, morph(hm, w, h, 1, true), region, Math.max(2, Math.round(1.2 * ppm)));
  // even out: shift the zone's average colour part of the way to the cheeks (only ever lighter)
  const mean = M => { const s = [0, 0, 0]; let k = 0; for (let i = 0; i < n; i++) if (M[i]) { for (let q = 0; q < 3; q++) s[q] += data[i * 4 + q]; k++; } return k ? s.map(v => v / k) : null; };
  const ref = mean(refM);
  for (const [key, M] of [['lip', zM], ['chin', cM]]) {
    if (!(amount[key] > 0) || !ref) continue;
    const zm = mean(M); if (!zm) continue;
    const lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    if (lum(zm) >= lum(ref)) continue;
    const soft = blur2(Float32Array.from(M), w, h, Math.max(1, Math.round(ppm * 1.2)));
    const k = 0.2 + 0.45 * clamp(amount[key]);
    for (let i = 0; i < n; i++) { const a = soft[i] * k; if (a < 0.01) continue; for (let q = 0; q < 3; q++) data[i * 4 + q] += (ref[q] - zm[q]) * a; }
  }
  const c = mk(w, h); c.getContext('2d').putImageData(new ImageData(data, w, h), 0, 0);
  return c;
}

// ---------- public ----------
// A saved photo back as a canvas: reads always use the stored JPEG, so the guide later sees exactly what the scan read.
export async function decodeBlob(blob) {
  const url = URL.createObjectURL(blob);
  try { const img = new Image(); img.src = url; await img.decode(); const c = mk(img.naturalWidth, img.naturalHeight); c.getContext('2d').drawImage(img, 0, 0); return c; }
  finally { URL.revokeObjectURL(url); }
}
// The numbers only (saved with the scan).
export function readFeatures(src, P) {
  const F = frameOf(P);
  const out = { v: 1, pxmm: r1(F.pxmm) };
  try { out.brows = browRead(src, P, F).summary; } catch (e) { out.brows = null; }
  try { const hr = hairRead(src, P, F).summary; out.lip = hr.lip; out.chin = hr.chin; } catch (e) { out.lip = out.chin = null; }
  return out;
}
// Everything the guides draw: crops, masks, zones, lines and the "after" pictures.
export function featureWork(src, P) {
  const F = frameOf(P);
  const b = browRead(src, P, F), hr = hairRead(src, P, F);
  return {
    brows: { ...b, after: o => browAfter(b.work, o) },
    hair: { ...hr, after: amount => hairAfter(hr.work, amount) },
  };
}

// How much fine detail a photo holds around the brows, compared at one fixed scale (6 px per mm): a sharp close-up
// beats a photo from further away, but a blurry close-up (a front camera that can't focus that near) doesn't.
export function detailScore(src, P) {
  const F = frameOf(P), px = F.pxmm, ids = [...SIDES.R.up, ...SIDES.R.lo, ...SIDES.L.up, ...SIDES.L.lo];
  let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
  for (const j of ids) { const u = dot(P[j], F.ex), v = dot(P[j], F.dn); u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  u0 -= 3 * px; u1 += 3 * px; v0 -= 4 * px; v1 += 3 * px;
  const s = px / 6, w = Math.round((u1 - u0) / s), h = Math.round((v1 - v0) / s);
  if (!(w >= 40 && h >= 12 && w * h < 4e6)) return 0;
  const d = rectify(src, add(add([0, 0], F.ex, u0), F.dn, v0), F.ex, s, w, h).g.getImageData(0, 0, w, h).data, Y = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) Y[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
  let lap = 0, n = 0, m = 0, m2 = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, v = Y[i];
    lap += Math.abs(4 * v - Y[i - 1] - Y[i + 1] - Y[i - w] - Y[i + w]); m += v; m2 += v * v; n++;
  }
  return n ? lap / n / Math.sqrt(Math.max(4, m2 / n - (m / n) ** 2)) : 0;
}

// An upright, mirrored thumbnail of part of the face. ids: landmarks to frame; m: margin in mm; up: extra mm above.
export function cropUpright(src, P, ids, { m = 5, up = 0, size = 420 } = {}) {
  const F = frameOf(P), px = F.pxmm;
  let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
  for (const j of ids) { const u = dot(P[j], F.ex), v = dot(P[j], F.dn); u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  u0 -= m * px; u1 += m * px; v0 -= (m + up) * px; v1 += m * px;
  const s = Math.max((u1 - u0) / size, (v1 - v0) / size, 0.35);
  const w = Math.max(8, Math.round((u1 - u0) / s)), h = Math.max(8, Math.round((v1 - v0) / s));
  const R = rectify(src, add(add([0, 0], F.ex, u0), F.dn, v0), F.ex, s, w, h);
  const c = mk(w, h), g = c.getContext('2d'); g.translate(w, 0); g.scale(-1, 1); g.drawImage(R.c, 0, 0);
  return c;
}
