// Outfit check, all on the phone: a segmentation model finds clothes, skin and hair; a pose model finds shoulders and hips.
// Then plain color science (CIELAB) and geometry: palette, harmony, contrast with his coloring, fit, pattern, posture, photo quality.
import { clothesSegmenter, poseLandmarker } from '../mp.js';

// ---- color ----
const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const LUT = new Float32Array(256).map((_, i) => lin(i));
const f = t => t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116;
export function lab(r, g, b) {
  const R = LUT[r], G = LUT[g], B = LUT[b];
  const x = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047, y = 0.2126 * R + 0.7152 * G + 0.0722 * B, z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const fx = f(x), fy = f(y), fz = f(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}
function rgbOf([L, a, b]) {
  const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200;
  const inv = t => t ** 3 > 216 / 24389 ? t ** 3 : (116 * t - 16) / (24389 / 27);
  const x = inv(fx) * 0.95047, y = inv(fy), z = inv(fz) * 1.08883;
  const r = 3.2406 * x - 1.5372 * y - 0.4986 * z, g = -0.9689 * x + 1.8758 * y + 0.0415 * z, bb = 0.0557 * x - 0.204 * y + 1.057 * z;
  const gam = c => Math.round(255 * Math.max(0, Math.min(1, c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)));
  return [gam(r), gam(g), gam(bb)];
}
export const hex = c => '#' + rgbOf(c).map(v => v.toString(16).padStart(2, '0')).join('');
const chroma = ([, a, b]) => Math.hypot(a, b);
const hue = ([, a, b]) => (Math.atan2(b, a) * 180 / Math.PI + 360) % 360;
const dE = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
const hueDist = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

export function colorName(c) {
  const [L] = c, C = chroma(c), h = hue(c);
  if (C < 9) return L < 20 ? 'black' : L < 38 ? 'charcoal' : L < 68 ? 'grey' : L < 88 ? 'light grey' : 'white';
  if (h >= 245 && h < 315 && L < 32) return 'navy';
  if (h >= 235 && h < 300 && C < 38 && L < 62) return 'denim blue';
  if (h >= 50 && h < 106 && C < 36) return L > 82 ? 'cream' : L > 64 ? 'beige' : L > 46 ? 'tan' : 'brown';
  if (h >= 30 && h < 75 && L < 45) return 'brown';
  if (h < 15 || h >= 345) return L > 68 ? 'pink' : L < 35 ? 'burgundy' : 'red';
  if (h < 50) return L < 35 ? 'burgundy' : L > 72 ? 'pink' : 'red';
  if (h < 75) return C > 45 && L > 50 ? 'orange' : 'rust';
  if (h < 95) return L > 70 ? 'yellow' : 'mustard';
  if (h < 118) return L > 78 ? 'yellow' : 'olive';
  if (h < 170) return L < 38 ? 'forest green' : L > 75 ? 'mint' : 'green';
  if (h < 235) return L > 72 ? 'light blue' : 'teal';
  if (h < 315) return L > 70 ? 'light blue' : 'blue';
  return L > 68 ? 'lavender' : 'purple';
}
// navy, denim, khaki, browns, olive and anything low-chroma work like neutrals
function neutralish(c) {
  const [L] = c, C = chroma(c), h = hue(c);
  if (C < 14) return true;
  if (h >= 235 && h < 315 && (L < 34 || C < 38)) return true;
  if (h >= 30 && h < 118 && C < 36) return true;
  return false;
}

function kmeans(pts, k, iters = 10) {
  const n = pts.length; if (!n) return [];
  let s = 12345; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const cent = [pts[Math.floor(rnd() * n)].slice()];
  while (cent.length < k) {
    const d = pts.map(p => Math.min(...cent.map(c => dE(p, c))) ** 2), tot = d.reduce((a, b) => a + b, 0);
    let x = rnd() * tot, i = 0; while (i < n - 1 && (x -= d[i]) > 0) i++;
    cent.push(pts[i].slice());
  }
  const asg = new Int32Array(n);
  for (let it = 0; it < iters; it++) {
    for (let i = 0; i < n; i++) { let bi = 0, bd = Infinity; for (let j = 0; j < cent.length; j++) { const d = dE(pts[i], cent[j]); if (d < bd) { bd = d; bi = j; } } asg[i] = bi; }
    const sum = cent.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < n; i++) { const q = sum[asg[i]]; q[0] += pts[i][0]; q[1] += pts[i][1]; q[2] += pts[i][2]; q[3]++; }
    sum.forEach((q, j) => { if (q[3]) cent[j] = [q[0] / q[3], q[1] / q[3], q[2] / q[3]]; });
  }
  const cnt = cent.map(() => 0); for (let i = 0; i < n; i++) cnt[asg[i]]++;
  let cl = cent.map((c, j) => ({ c, n: cnt[j] })).filter(x => x.n);
  // merge near-identical clusters
  for (let again = true; again;) {
    again = false;
    for (let i = 0; i < cl.length && !again; i++) for (let j = i + 1; j < cl.length; j++) if (dE(cl[i].c, cl[j].c) < 12) {
      const a = cl[i], b = cl[j], t = a.n + b.n;
      cl[i] = { c: [0, 1, 2].map(q => (a.c[q] * a.n + b.c[q] * b.n) / t), n: t }; cl.splice(j, 1); again = true; break;
    }
  }
  return { clusters: cl.sort((a, b) => b.n - a.n), assign: p => { let bi = 0, bd = Infinity; cl.forEach((x, j) => { const d = dE(p, x.c); if (d < bd) { bd = d; bi = j; } }); return bi; } };
}
const median = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };

async function loadImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const k = Math.min(1, 1024 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally { URL.revokeObjectURL(url); }
}

export async function analyzeOutfit(file, stage = () => {}) {
  const cv = await loadImage(file), W = cv.width, H = cv.height;
  stage('model');
  const [seg, pl] = await Promise.all([clothesSegmenter(), poseLandmarker()]);
  stage('find');
  const sres = seg.segment(cv);
  let mask, mw, mh;
  try { const m = sres.categoryMask; mask = m.getAsUint8Array().slice(); mw = m.width; mh = m.height; } finally { try { sres.close?.(); } catch {} }
  const pres = pl.detect(cv); const lm = pres?.landmarks?.[0] || null; try { pres.close?.(); } catch {}
  stage('read');
  await new Promise(r => setTimeout(r, 0));
  const px = cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
  const cls = (x, y) => { const mx = Math.min(mw - 1, Math.floor(x * mw / W)), my = Math.min(mh - 1, Math.floor(y * mh / H)); return mask[my * mw + mx]; };

  // class counts, bounding box
  const cnt = [0, 0, 0, 0, 0, 0]; let bx0 = W, bx1 = 0, by0 = H, by1 = 0;
  const step = Math.max(1, Math.round(Math.sqrt(W * H / 60000)));
  for (let y = 0; y < H; y += step) for (let x = 0; x < W; x += step) { const c = cls(x, y); cnt[c]++; if (c) { if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; } }
  const tot = cnt.reduce((a, b) => a + b, 0), person = tot - cnt[0];
  if (person / tot < 0.04) return { error: 'noperson' };
  if (cnt[4] / person < 0.12) return { error: 'noclothes' };

  const P = i => lm && lm[i] && (lm[i].visibility ?? 1) > 0.5 ? [lm[i].x * W, lm[i].y * H] : null;
  const shL = P(11), shR = P(12), hpL = P(23), hpR = P(24);
  const shY = shL && shR ? (shL[1] + shR[1]) / 2 : null, hipY = hpL && hpR ? (hpL[1] + hpR[1]) / 2 : null;

  // clothes samples (eroded edge so background doesn't bleed in), split at the hips into top and bottom
  const e = Math.max(2, Math.round(W / 180)), cstep = Math.max(1, Math.round(Math.sqrt(cnt[4] * step * step / 7000)));
  const pts = [], region = [];
  let splitY = hipY;
  if (splitY == null) { const ys = []; for (let y = 0; y < H; y += cstep * 2) for (let x = 0; x < W; x += cstep * 2) if (cls(x, y) === 4) ys.push(y); splitY = median(ys) ?? H / 2; }
  for (let y = e; y < H - e; y += cstep) for (let x = e; x < W - e; x += cstep) {
    if (cls(x, y) !== 4 || cls(x - e, y) !== 4 || cls(x + e, y) !== 4 || cls(x, y - e) !== 4 || cls(x, y + e) !== 4) continue;
    const i = (y * W + x) * 4; pts.push(lab(px[i], px[i + 1], px[i + 2])); region.push(y < splitY ? 0 : 1);
  }
  if (pts.length < 60) return { error: 'noclothes' };
  const km = kmeans(pts, 5);
  const total = pts.length;
  let pal = km.clusters.map(x => ({ c: x.c, share: x.n / total })).filter(x => x.share >= 0.06);
  const byRegion = [new Map(), new Map()];
  pts.forEach((p, i) => { const j = km.assign(p), m = byRegion[region[i]]; m.set(j, (m.get(j) || 0) + 1); });
  const domOf = r => { let bj = -1, bn = 0; for (const [j, n] of byRegion[r]) if (n > bn) { bn = n; bj = j; } const n0 = [...byRegion[r].values()].reduce((a, b) => a + b, 0); return bj >= 0 && n0 > 40 ? km.clusters[bj].c : null; };
  const top = domOf(0), bottom = domOf(1);

  // skin and hair
  const sk = [], hr = [];
  const sstep = Math.max(1, Math.round(Math.sqrt(Math.max(1, cnt[3] + cnt[2]) * step * step / 2500)));
  for (let y = 0; y < H; y += sstep) for (let x = 0; x < W; x += sstep) { const c = cls(x, y); if (c === 3 || c === 2 || c === 1) { const i = (y * W + x) * 4; (c === 1 ? hr : sk).push(lab(px[i], px[i + 1], px[i + 2])); } }
  const skin = sk.length > 30 ? [median(sk.map(p => p[0])), median(sk.map(p => p[1])), median(sk.map(p => p[2]))] : null;
  const hairL = hr.length > 30 ? median(hr.map(p => p[0])) : null;

  const cats = {};
  // 1. harmony
  const acc = pal.filter(x => !neutralish(x.c));
  {
    let s, note, tip, good;
    if (!acc.length) { s = 8.3; good = 'Clean, all-neutral colors. Hard to get wrong.'; tip = 'Add one color piece (a top, jacket or cap) to make it less plain.'; note = 'All neutrals'; }
    else if (acc.length === 1) { s = 9.1; good = `One color (${colorName(acc[0].c)}) on a neutral base: the classic formula.`; note = 'Neutral base + one color'; }
    else if (acc.length === 2) {
      const d = hueDist(hue(acc[0].c), hue(acc[1].c)), mn = Math.min(chroma(acc[0].c), chroma(acc[1].c)), mx = Math.max(chroma(acc[0].c), chroma(acc[1].c));
      if (d < 35) { s = 8.6; note = 'Matching color family'; good = `${colorName(acc[0].c)} and ${colorName(acc[1].c)} sit in the same color family: easy on the eye.`; }
      else if (d > 150) { s = mn < 45 ? 7.6 : 6.3; note = 'Opposite colors'; tip = `${colorName(acc[0].c)} and ${colorName(acc[1].c)} are opposites, which is loud. Swap one for a neutral (navy, grey, white, black, denim) or a muted shade.`; if (mn < 45) good = 'Opposite colors, but one is muted, so it still works.'; }
      else { s = mx > 55 ? 5.6 : 6.4; note = 'Two competing colors'; tip = `${colorName(acc[0].c)} and ${colorName(acc[1].c)} compete. Keep one and make the rest neutral.`; }
    } else { s = 5.2; note = `${acc.length} strong colors`; tip = 'Too many strong colors fight each other. Max one or two colors, everything else neutral.'; }
    cats.harmony = { s, note, tip, good };
  }
  // 2. contrast with his coloring
  {
    const pc = skin && hairL != null ? Math.abs(hairL - skin[0]) : null;
    const oc = top && bottom ? Math.abs(top[0] - bottom[0]) : pal.length > 1 ? Math.abs(pal[0].c[0] - pal[1].c[0]) : 0;
    const pcv = pc ?? 30, diff = Math.abs(oc - pcv);
    const s = Math.max(4, Math.min(10, 10 - diff / 7));
    const kind = pcv >= 42 ? 'high' : pcv < 22 ? 'low' : 'medium';
    const yours = kind === 'high' ? 'Your coloring is high contrast (hair much darker than skin): bold light-and-dark combos like navy + white or black + grey suit you.'
      : kind === 'low' ? 'Your coloring is low contrast: tonal outfits (shades close to each other) look sharp on you.' : 'Your coloring is medium contrast: mid-tone combos (navy + grey, olive + cream, denim + white) suit you.';
    cats.contrast = { s, kind, pc, oc, note: s >= 8 ? 'Contrast matches you' : oc > pcv ? 'More contrast than your coloring' : 'Less contrast than your coloring',
      good: s >= 8 ? `The light-dark contrast in the outfit matches your own coloring. ${yours}` : null, tip: s < 8 ? yours : null };
  }
  // 3. color next to the face
  {
    let s = 8.8, note = 'Good color near your face', tip = null, good = null;
    if (top && skin) {
      const d = dE(top, skin);
      if (d < 16) { s = 6; note = 'Top close to your skin tone'; tip = `Your ${colorName(top)} top is close to your skin tone, which can wash you out in photos. Try a darker or richer color near your face.`; }
      else good = `The ${colorName(top)} top stands apart from your skin tone, so your face stands out.`;
      const sh = hue(skin), warm = sh > 62, cool = sh < 52, th = hue(top), tC = chroma(top);
      if (tC > 25) {
        const topWarm = th < 110 || th >= 345, topCool = th >= 150 && th < 320;
        if ((warm && topWarm) || (cool && topCool)) s = Math.min(10, s + 0.4); else if ((warm && topCool) || (cool && topWarm)) s -= 0.4;
      }
    } else { note = 'Couldn’t compare with your skin'; }
    cats.face = { s, note, tip, good };
  }
  // 4. fit (front view, arms a little away from the body)
  {
    let s = null, note = 'Not measured', tip = 'For a fit reading: stand facing the camera, arms a little away from your body.', good = null, ratio = null;
    if (shL && shR && hpL && hpR && Math.abs(shL[0] - shR[0]) > 0.25 * Math.abs(hipY - shY)) {
      const sw = Math.abs(shL[0] - shR[0]), cx = (hpL[0] + hpR[0]) / 2, wy = Math.round(hipY - 0.12 * (hipY - shY));
      const run = y => { let l = Math.round(cx), r = Math.round(cx); if (cls(cx, y) !== 4) return null; let gap = 0; while (l > 0 && gap < 3) { l--; gap = cls(l, y) === 4 ? 0 : gap + 1; } gap = 0; while (r < W - 1 && gap < 3) { r++; gap = cls(r, y) === 4 ? 0 : gap + 1; } return [l + 3, r - 3]; };
      const rr = run(wy), wr = [P(15), P(16)].filter(Boolean);
      const armIn = rr && wr.some(p => p[0] > rr[0] - 4 && p[0] < rr[1] + 4 && p[1] > shY && p[1] < hipY + 0.6 * (hipY - shY));
      if (rr && !armIn) {
        ratio = (rr[1] - rr[0]) / sw;
        if (ratio < 1.12) { s = 9; note = 'Fitted'; good = 'Your top follows your shape without being tight. Clean fit.'; tip = null; }
        else if (ratio < 1.32) { s = 9; note = 'Relaxed fit'; good = 'Relaxed fit: room to move, still looks put together.'; tip = null; }
        else if (ratio < 1.55) { s = 7.2; note = 'Loose'; tip = 'The top is loose around your waist. One size down, or tuck the front in a little, sharpens it.'; }
        else { s = 6.2; note = 'Oversized'; tip = 'Oversized works when it’s on purpose: keep the shoulder seams near your shoulders and pair it with slimmer pants.'; }
      } else if (armIn) { tip = 'Your arms were touching your sides. Next time hold them a little away from your body so the fit can be measured.'; }
    }
    cats.fit = { s, note, tip, good, ratio };
  }
  // 5. clean and simple: number of colors and pattern busyness
  {
    let g = 0, n = 0;
    const gstep = Math.max(2, Math.round(W / 300));
    for (let y = gstep; y < H - gstep; y += gstep) for (let x = gstep; x < W - gstep; x += gstep) {
      if (cls(x, y) !== 4 || cls(x - e, y) !== 4 || cls(x + e, y) !== 4 || cls(x, y - e) !== 4 || cls(x, y + e) !== 4) continue;
      const Y = (xx, yy) => { const i = (yy * W + xx) * 4; return 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]; };
      g += Math.abs(Y(x + gstep, y) - Y(x - gstep, y)) + Math.abs(Y(x, y + gstep) - Y(x, y - gstep)); n++;
    }
    const busy = n ? g / n : 0, nc = pal.length;
    let s = nc <= 2 ? 9 : nc === 3 ? 8.6 : nc === 4 ? 7.4 : 6.2;
    const patterned = busy > 26;
    if (patterned && acc.length >= 2) s -= 1;
    else if (patterned) s -= 0.3;
    const note = `${nc} main color${nc === 1 ? '' : 's'}${patterned ? ', patterned' : ', mostly solid'}`;
    cats.simple = { s, busy, note, good: s >= 8.5 ? 'Simple and clean: few colors, nothing fighting for attention.' : null,
      tip: s < 8 ? (patterned ? 'A busy pattern plus several colors is a lot. Let one piece be the loud one and keep the rest plain.' : 'Cut it down to three colors or fewer.') : null };
  }
  // 6. posture in the photo
  {
    let s = null, note = 'Not measured', tip = null, good = null;
    if (shL && shR && Math.abs(shL[0] - shR[0]) > 20) {
      const tilt = Math.abs(Math.atan2(shL[1] - shR[1], shL[0] - shR[0]) * 180 / Math.PI);
      const t = Math.min(tilt, 180 - tilt);
      if (t < 2.5) { s = 9.2; note = 'Shoulders level'; good = 'Shoulders level and even. Strong stance.'; }
      else if (t < 5) { s = 8; note = 'Slight shoulder tilt'; tip = 'One shoulder sits a little higher. Stand evenly on both feet, shoulders down and back.'; }
      else { s = 6.5; note = 'Shoulders tilted'; tip = 'Your shoulders are tilted. Stand with weight on both feet, chest up, shoulders relaxed down.'; }
      const eL = P(7), eR = P(8);
      if (eL && eR) { const ht = Math.abs(Math.atan2(eL[1] - eR[1], eL[0] - eR[0]) * 180 / Math.PI), h2 = Math.min(ht, 180 - ht); if (h2 > 7) { s -= 0.5; tip = (tip ? tip + ' ' : '') + 'Keep your head straight, not tilted.'; } }
    }
    cats.posture = { s, note, tip, good };
  }
  // 7. photo quality
  {
    let s = 10; const tips = [];
    let pL = 0, pn = 0, bL = 0, bn = 0;
    for (let y = 0; y < H; y += step * 2) for (let x = 0; x < W; x += step * 2) { const i = (y * W + x) * 4, Y = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]; if (cls(x, y)) { pL += Y; pn++; } else { bL += Y; bn++; } }
    pL /= Math.max(1, pn); bL /= Math.max(1, bn);
    if (pL < 70) { s -= 2; tips.push('The photo is dark. Face a window or turn the lights on.'); }
    else if (pL > 215) { s -= 1.5; tips.push('Too bright, colors wash out. Step out of direct sun.'); }
    if (bL - pL > 60) { s -= 1.5; tips.push('You’re backlit. Turn around so the light hits you, not the camera.'); }
    const ank = [P(27), P(28)].filter(Boolean).length, full = ank > 0;
    if (!full) { s -= 1; tips.push('Step back so your whole outfit and shoes are in the photo.'); }
    const hFrac = (by1 - by0) / H;
    if (hFrac < 0.45) { s -= 1; tips.push('You’re small in the frame. Get closer or zoom in a little.'); }
    cats.photo = { s: Math.max(3, s), note: tips.length ? 'Could be better' : 'Clear photo', tip: tips.join(' ') || null, good: tips.length ? null : 'Good light and framing.', full };
  }

  const W8 = { harmony: 0.25, contrast: 0.15, face: 0.1, fit: 0.2, simple: 0.15, posture: 0.07, photo: 0.08 };
  let sum = 0, wsum = 0;
  for (const [k, w] of Object.entries(W8)) if (cats[k].s != null) { sum += cats[k].s * w; wsum += w; }
  const score = Math.round(sum / wsum * 10) / 10;
  const verdict = score >= 9 ? 'Sharp. This works.' : score >= 8 ? 'Good outfit, small upgrades possible.' : score >= 7 ? 'Solid base, a couple of fixes.' : score >= 6 ? 'Some clashes to fix.' : 'Let’s rework this one.';
  const ranked = Object.entries(cats).filter(([, c]) => c.s != null);
  const strengths = ranked.filter(([, c]) => c.s >= 8.5 && c.good).sort((a, b) => b[1].s - a[1].s).slice(0, 3).map(([, c]) => c.good);
  let fixes = ranked.filter(([, c]) => c.s < 8 && c.tip).sort((a, b) => a[1].s - b[1].s).slice(0, 3).map(([, c]) => c.tip);
  if (!fixes.length) { const low = ranked.slice().sort((a, b) => a[1].s - b[1].s).find(([, c]) => c.tip); if (low) fixes = [low[1].tip]; }
  if (cats.fit.s == null && cats.fit.tip) fixes.push(cats.fit.tip);

  // colors to try, from his own coloring
  const und = skin ? (hue(skin) > 62 ? 'warm' : hue(skin) < 52 ? 'cool' : 'neutral') : 'neutral';
  const TRY = { warm: [['olive', '#6b7a3a'], ['rust', '#b5562a'], ['cream', '#efe6cf'], ['camel', '#c19a6b'], ['forest green', '#2f5d3a'], ['navy', '#1f2a44']],
    cool: [['navy', '#1f2a44'], ['charcoal', '#3a3d42'], ['white', '#f7f7f5'], ['burgundy', '#6d1f2f'], ['emerald', '#1f7a5a'], ['light blue', '#a7c7e7']],
    neutral: [['navy', '#1f2a44'], ['white', '#f7f7f5'], ['grey', '#8a8d91'], ['olive', '#6b7a3a'], ['burgundy', '#6d1f2f'], ['denim', '#4a6a8f']] }[und];

  // picture: the photo with everything but the clothes dimmed
  const out = document.createElement('canvas'); const k = Math.min(1, 720 / Math.max(W, H));
  out.width = Math.round(W * k); out.height = Math.round(H * k);
  const og = out.getContext('2d'); og.drawImage(cv, 0, 0, out.width, out.height);
  const thumb = await new Promise(r => out.toBlob(r, 'image/jpeg', 0.82));
  const od = og.getImageData(0, 0, out.width, out.height), d = od.data;
  for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) { if (cls(x / k, y / k) === 4) continue; const i = (y * out.width + x) * 4; d[i] *= 0.32; d[i + 1] *= 0.32; d[i + 2] *= 0.32; }
  og.putImageData(od, 0, 0);
  if (shL && shR && hpL && hpR) {
    og.strokeStyle = '#b8ff3c'; og.lineWidth = Math.max(2, out.width / 200); og.setLineDash([6, 5]);
    for (const [a, b] of [[shL, shR], [hpL, hpR]]) { og.beginPath(); og.moveTo(a[0] * k, a[1] * k); og.lineTo(b[0] * k, b[1] * k); og.stroke(); }
  }
  const overlay = await new Promise(r => out.toBlob(r, 'image/jpeg', 0.82));

  return {
    score, verdict, cats, strengths, fixes, und,
    palette: pal.map(x => ({ hex: hex(x.c), name: colorName(x.c), share: Math.round(x.share * 100), neutral: neutralish(x.c) })),
    top: top ? colorName(top) : null, bottom: bottom ? colorName(bottom) : null, tryColors: TRY, thumb, overlay,
  };
}
