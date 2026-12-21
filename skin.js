// Skin, colour, hair and posture reads from the scan photos. Browser only (canvas).
// All numbers are relative reads that depend on light and camera: good for tracking change, not diagnoses.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const avg = (P, ids) => { const c = [0, 0]; for (const i of ids) { c[0] += P[i][0]; c[1] += P[i][1]; } return [c[0] / ids.length, c[1] / ids.length]; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// sRGB → CIELAB (D65)
const LIN = new Float32Array(256); for (let i = 0; i < 256; i++) { const c = i / 255; LIN[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }
const fLab = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
export function lab(r, g, b) {
  const R = LIN[r], G = LIN[g], B = LIN[b];
  const X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047, Y = 0.2126 * R + 0.7152 * G + 0.0722 * B, Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const fx = fLab(X), fy = fLab(Y), fz = fLab(Z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

// Box blur of a w×h float image, radius r (two passes ≈ gaussian-ish).
export function boxBlur(src, w, h, r) {
  if (r < 1) return Float32Array.from(src);
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    let s = 0, n = 0;
    for (let x = -r; x <= r; x++) if (x >= 0 && x < w) { s += src[y * w + x]; n++; }
    for (let x = 0; x < w; x++) {
      tmp[y * w + x] = s / n;
      const a = x - r, b = x + r + 1;
      if (a >= 0) { s -= src[y * w + a]; n--; }
      if (b < w) { s += src[y * w + b]; n++; }
    }
  }
  for (let x = 0; x < w; x++) {
    let s = 0, n = 0;
    for (let y = -r; y <= r; y++) if (y >= 0 && y < h) { s += tmp[y * w + x]; n++; }
    for (let y = 0; y < h; y++) {
      out[y * w + x] = s / n;
      const a = y - r, b = y + r + 1;
      if (a >= 0) { s -= tmp[a * w + x]; n--; }
      if (b < h) { s += tmp[b * w + x]; n++; }
    }
  }
  return out;
}
export const blur2 = (s, w, h, r) => boxBlur(boxBlur(s, w, h, r), w, h, r);

// Zones: centre from landmarks, ellipse size as a fraction of face width.
function zones(P, fw) {
  return {
    forehead: { c: lerp2(P[151], P[9], 0.25), rx: 0.16 * fw, ry: 0.065 * fw },
    nose: { c: lerp2(P[5], P[4], 0.3), rx: 0.035 * fw, ry: 0.075 * fw },
    cheekR: { c: avg(P, [50, 117, 205, 123]), rx: 0.085 * fw, ry: 0.07 * fw },
    cheekL: { c: avg(P, [280, 346, 425, 352]), rx: 0.085 * fw, ry: 0.07 * fw },
    chin: { c: avg(P, [199, 200, 175]), rx: 0.075 * fw, ry: 0.04 * fw },
    underR: { c: lerp2(P[145], P[101], 0.38), rx: 0.055 * fw, ry: 0.022 * fw },
    underL: { c: lerp2(P[374], P[330], 0.38), rx: 0.055 * fw, ry: 0.022 * fw },
  };
}
export const ZONE_NAMES = { forehead: 'Forehead', nose: 'Nose', cheekR: 'Right cheek', cheekL: 'Left cheek', chin: 'Chin', underR: 'Under right eye', underL: 'Under left eye' };

function readZone(src, z) {
  const W = Math.ceil(z.rx * 2), H = Math.ceil(z.ry * 2), k = Math.min(1, 160 / W);
  const w = Math.max(8, Math.round(W * k)), h = Math.max(8, Math.round(H * k));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(src, z.c[0] - z.rx, z.c[1] - z.ry, W, H, 0, 0, w, h);
  const px = g.getImageData(0, 0, w, h).data;
  const L = new Float32Array(w * h), A = new Float32Array(w * h), B = new Float32Array(w * h), M = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, dx = (x + 0.5) / w * 2 - 1, dy = (y + 0.5) / h * 2 - 1;
    M[i] = dx * dx + dy * dy <= 1 ? 1 : 0;
    const [l, a, b] = lab(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]); L[i] = l; A[i] = a; B[i] = b;
  }
  const r1 = Math.max(1, Math.round(w / 60)), r2 = Math.max(2, Math.round(w / 10));
  const L1 = blur2(L, w, h, r1), L2 = blur2(L, w, h, r2), A2 = blur2(A, w, h, r2);
  const vals = { L: [], A: [], B: [] };
  let n = 0, hp = 0, hp2 = 0, bl = 0, bl2 = 0, shine = 0;
  const spot = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (!M[i]) continue;
    n++; vals.L.push(L[i]); vals.A.push(A[i]); vals.B.push(B[i]);
    const e = L[i] - L1[i]; hp += e; hp2 += e * e;
    const m = L1[i] - L2[i]; bl += m; bl2 += m * m;
    if (L[i] > L2[i] + 12 && Math.hypot(A[i], B[i]) < 20) shine++;
    if (A[i] - A2[i] > 4.5 && L[i] - L2[i] < -1.5) spot[i] = 1;
  }
  const tmean = arr => { const s = arr.sort((a, b) => a - b), lo = Math.floor(s.length * 0.1), hi = Math.ceil(s.length * 0.9); let t = 0; for (let i = lo; i < hi; i++) t += s[i]; return t / Math.max(1, hi - lo); };
  const meanL = tmean(vals.L), meanA = tmean(vals.A), meanB = tmean(vals.B);
  // Connected red spots of a plausible size.
  const minA = Math.max(3, Math.round((w * 0.025) ** 2)), maxA = Math.round((w * 0.2) ** 2);
  let spots = 0; const seen = new Uint8Array(w * h), stack = [];
  for (let i = 0; i < w * h; i++) {
    if (!spot[i] || seen[i]) continue;
    let area = 0; stack.push(i); seen[i] = 1;
    while (stack.length) {
      const j = stack.pop(); area++;
      const x = j % w, y = (j - x) / w;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
        const q = Y * w + X; if (spot[q] && !seen[q]) { seen[q] = 1; stack.push(q); }
      }
    }
    if (area >= minA && area <= maxA) spots++;
  }
  return {
    L: meanL, a: meanA, b: meanB,
    texture: Math.sqrt(Math.max(0, hp2 / n - (hp / n) ** 2)) / Math.max(1, meanL) * 100,
    blotch: Math.sqrt(Math.max(0, bl2 / n - (bl / n) ** 2)) / Math.max(1, meanL) * 100,
    shine: shine / n * 100, spots, px: w,
  };
}

// src: canvas/image of a straight-on frame; P: its 478 landmarks in pixels.
export function readSkin(src, P) {
  const fw = dist(P[234], P[454]), Z = zones(P, fw), out = {};
  for (const [k, z] of Object.entries(Z)) out[k] = readZone(src, z);
  const cheeks = [out.cheekR, out.cheekL], main = [out.cheekR, out.cheekL, out.forehead, out.chin];
  const mean = (arr, k) => arr.reduce((s, z) => s + z[k], 0) / arr.length;
  const texture = mean(main, 'texture'), blotch = mean(main, 'blotch');
  const spots = out.cheekR.spots + out.cheekL.spots + out.forehead.spots + out.chin.spots + out.nose.spots;
  const redness = mean(cheeks, 'a') - out.forehead.a;
  const shineT = (out.forehead.shine + out.nose.shine) / 2, shineC = mean(cheeks, 'shine');
  const dark = mean(cheeks, 'L') - (out.underR.L + out.underL.L) / 2;
  const lightMean = mean(main, 'L'), balance = Math.abs(out.cheekR.L - out.cheekL.L);
  const clarity = Math.round(clamp(100 - texture * 6 - blotch * 9 - Math.min(spots, 15) * 1.6 - Math.max(0, redness - 2) * 1.5, 15, 99));
  // Tone from the cheeks: ITA° (individual typology angle) and hue angle.
  const L = mean(cheeks, 'L'), a = mean(cheeks, 'a'), b = mean(cheeks, 'b');
  const ita = Math.atan2(L - 50, b) * 180 / Math.PI, hue = Math.atan2(b, a) * 180 / Math.PI;
  const toneName = ita > 55 ? 'very light' : ita > 41 ? 'light' : ita > 28 ? 'medium' : ita > 10 ? 'tan' : ita > -30 ? 'brown' : 'deep';
  return {
    zones: out, clarity, texture, blotch, spots, redness, shineT, shineC, dark,
    light: { mean: lightMean, balance, ok: lightMean > 38 && lightMean < 85 && balance < 9 },
    tone: { L, a, b, ita, hue, name: toneName, under: hue >= 60 ? 'warm' : hue <= 47 ? 'cool' : 'neutral' },
    zoneGeom: Object.fromEntries(Object.entries(Z).map(([k, z]) => [k, { c: z.c, rx: z.rx, ry: z.ry }])),
  };
}

// Hair: hairline, fringe, volume and colour from the hair model's confidence mask (same size as the image).
export function readHair(mask, W, H, src, P) {
  const fw = dist(P[234], P[454]);
  const at = (x, y) => { x = Math.round(x); y = Math.round(y); return x < 0 || y < 0 || x >= W || y >= H ? 0 : mask[y * W + x]; };
  const up = [P[10][0] - P[168][0], P[10][1] - P[168][1]], ul = Math.hypot(...up), u = [up[0] / ul, up[1] / ul], n = [-u[1], u[0]];
  const ray = (off, from = -0.05) => {
    // walk up from the top of the face mesh: first hair pixel (3 in a row) = hairline; last hair pixel = top of hair
    const o = [P[10][0] + n[0] * off * fw, P[10][1] + n[1] * off * fw];
    let line = null, top = null, run = 0;
    for (let t = from * fw; t < 1.1 * fw; t += 1) {
      const x = o[0] + u[0] * t, y = o[1] + u[1] * t, v = at(x, y);
      if (v > 0.5) { run++; if (run === 3 && line == null) line = t - 2; top = t; } else run = 0;
    }
    return { line, top };
  };
  const cols = [-0.22, -0.11, 0, 0.11, 0.22].map(o => ray(o));
  const mid = cols[2];
  // Fringe: share of the upper forehead (between brows and mesh top) covered by hair.
  let cov = 0, tot = 0;
  for (let s = 0; s <= 1; s += 0.1) for (let o = -0.2; o <= 0.2; o += 0.04) {
    const base = lerp2(P[9], P[10], 0.25 + 0.75 * s), x = base[0] + n[0] * o * fw, y = base[1] + n[1] * o * fw;
    tot++; if (at(x, y) > 0.5) cov++;
  }
  const covered = cov / tot;
  // Side volume at temple height.
  let sideW = 0;
  for (const [e, sgn] of [[P[127], -1], [P[356], 1]]) {
    let w = 0; for (let t = 0; t < 0.45 * fw; t++) if (at(e[0] + sgn * t, e[1]) > 0.5) w = t; sideW += w / 2;
  }
  // Colour of clearly-hair pixels above the forehead.
  const g = document.createElement('canvas'); g.width = W; g.height = H;
  let col = null;
  try {
    const cx = g.getContext('2d', { willReadFrequently: true }); cx.drawImage(src, 0, 0, W, H);
    const box = { x0: Math.max(0, Math.round(P[10][0] - 0.3 * fw)), x1: Math.min(W, Math.round(P[10][0] + 0.3 * fw)), y0: Math.max(0, Math.round(P[10][1] - 0.6 * fw)), y1: Math.max(1, Math.round(P[10][1] + 0.05 * fw)) };
    if (box.x1 > box.x0 && box.y1 > box.y0) {
      const d = cx.getImageData(box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0).data, ww = box.x1 - box.x0;
      let s = [0, 0, 0], k = 0;
      for (let y = 0; y < box.y1 - box.y0; y += 2) for (let x = 0; x < ww; x += 2) {
        if (mask[(box.y0 + y) * W + box.x0 + x] < 0.85) continue;
        const i = (y * ww + x) * 4, v = lab(d[i], d[i + 1], d[i + 2]); s[0] += v[0]; s[1] += v[1]; s[2] += v[2]; k++;
      }
      if (k > 30) col = s.map(v => v / k);
    }
  } catch { col = null; }
  const name = !col ? null : col[0] < 22 ? 'black' : col[0] < 32 ? 'dark brown' : col[0] < 45 ? 'brown' : col[0] < 60 ? (col[2] > 18 ? 'dark blonde' : 'light brown') : (col[1] > 12 ? 'red' : 'blonde');
  return {
    hairline: mid.line,                          // px above the mesh top (null = not found / covered)
    hairlinePx: mid.line != null ? mid.line : null,
    profile: cols.map(c => c.line),
    covered,
    fringe: covered > 0.35 || (mid.line != null && mid.line < 0.02 * fw),
    top: mid.top != null ? mid.top / fw : null,  // hair height above the mesh top, × face width
    side: sideW / fw,
    color: col, colorName: name,
    fw,
  };
}

// Posture from a side photo: angle of the shoulder→ear line from vertical (+ = head forward).
export function readPosture(lm, W, H) {
  const p = i => ({ x: lm[i].x * W, y: lm[i].y * H, v: lm[i].visibility ?? 1 });
  const L = { ear: p(7), sh: p(11), hip: p(23) }, R = { ear: p(8), sh: p(12), hip: p(24) };
  const s = (L.ear.v + L.sh.v) >= (R.ear.v + R.sh.v) ? L : R;
  const nose = p(0);
  const dir = Math.sign(nose.x - s.ear.x) || 1;      // which way the person faces in the photo
  const fha = Math.atan2((s.ear.x - s.sh.x) * dir, s.sh.y - s.ear.y) * 180 / Math.PI;
  const trunk = Math.atan2((s.sh.x - s.hip.x) * dir, s.hip.y - s.sh.y) * 180 / Math.PI;
  const conf = Math.min(s.ear.v, s.sh.v);
  // Side-on check: in a true side view both shoulders line up (small horizontal gap against torso height).
  const torso = Math.max(1, Math.abs((p(23).y + p(24).y) / 2 - (p(11).y + p(12).y) / 2));
  const sideOn = Math.abs(p(11).x - p(12).x) / torso < 0.45;
  return { fha, trunk, rel: fha - trunk, conf, sideOn, grade: fha < 12 ? 'good' : fha < 20 ? 'mild' : fha < 30 ? 'moderate' : 'marked' };
}
