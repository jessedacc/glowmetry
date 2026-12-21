// Turns a capture into a scan: hair, then the heavy geometry in a worker, then skin and posture.
import { hairSegmenter, poseLandmarker } from './mp.js';
import { readSkin, readHair, readPosture } from './skin.js';
import { readFeatures, detailScore, decodeBlob } from './features.js';

const median = a => { const s = a.filter(Number.isFinite).sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
// Median of several result objects, field by field (numbers only; other values from the first).
function medianObj(list) {
  const first = list[0];
  if (typeof first === 'number') return median(list);
  if (!first || typeof first !== 'object' || Array.isArray(first)) return first;
  const out = {};
  for (const k of Object.keys(first)) out[k] = medianObj(list.map(o => o?.[k]));
  return out;
}

async function runHair(still) {
  const seg = await hairSegmenter();
  const res = seg.segment(still.canvas);
  try {
    const m = res.confidenceMasks?.[1] || res.confidenceMasks?.[0];
    if (!m) return null;
    const arr = m.getAsFloat32Array();
    return readHair(arr, m.width, m.height, still.canvas, still.P);
  } finally { try { res.close?.(); } catch {} }
}

export async function postureFromPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const pl = await poseLandmarker();
    const res = pl.detect(c);
    const lm = res?.landmarks?.[0];
    try { res.close?.(); } catch {}
    if (!lm) return { error: 'nobody' };
    const p = readPosture(lm, c.width, c.height);
    if (p.conf < 0.5) return { error: 'unclear', ...p };
    const thumb = document.createElement('canvas'); const tk = Math.min(1, 900 / Math.max(c.width, c.height));
    thumb.width = Math.round(c.width * tk); thumb.height = Math.round(c.height * tk); thumb.getContext('2d').drawImage(c, 0, 0, thumb.width, thumb.height);
    const pts = [0, 7, 8, 11, 12, 23, 24].reduce((o, i) => (o[i] = [lm[i].x * thumb.width, lm[i].y * thumb.height], o), {});
    const blob = await new Promise(r => thumb.toBlob(r, 'image/jpeg', 0.85));
    return { ...p, pts, w: thumb.width, h: thumb.height, blob, date: new Date().toISOString() };
  } finally { URL.revokeObjectURL(url); }
}

// stages: hair → lens → shape → precision → skin
export async function analyze(cap, onStage = () => {}) {
  onStage('hair', 0);
  let hair = null, hairAbove10 = null;
  const hs = cap.stills.hair || cap.stills.front[0];
  if (hs) {
    try {
      hair = await runHair(hs);
      // Hairline height only counts when the forehead was clear (hair pushed back, or no fringe).
      if (hair && hair.hairline != null && (cap.stills.hair || !hair.fringe)) hairAbove10 = hair.hairline * 11.7 / hs.iris;
      if (hair) hair.from = cap.stills.hair ? 'hair-back photo' : 'straight-on photo';
    } catch (e) { hair = null; }
  }
  onStage('hair', 1);

  const geo = await new Promise((res, rej) => {
    const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    w.onmessage = ({ data }) => {
      if (data.type === 'progress') onStage(data.stage, data.p);
      else if (data.type === 'done') { w.terminate(); res(data.result); }
      else if (data.type === 'error') { w.terminate(); rej(new Error(data.message)); }
    };
    w.onerror = e => { w.terminate(); rej(new Error(e.message || 'worker failed')); };
    w.postMessage({ frames: cap.frames, smiles: cap.smiles, hairAbove10, keepLens: cap.mode === 'photos' });
  });

  onStage('skin', 0);
  const reads = [];
  let first = -1;
  cap.stills.front.forEach((s, i) => { try { reads.push(readSkin(s.canvas, s.P)); if (first < 0) first = i; } catch {} });
  const skin = reads.length ? medianObj(reads) : null;
  // numbers: median over the stills; zone outlines: from the one photo the report shows
  if (skin) { skin.n = reads.length; skin.still = first; skin.zoneGeom = reads[0].zoneGeom; }
  // brows and facial hair: from the close-up if it holds more detail, else the straight-on photo the report shows
  const rnd = P => P.map(q => [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10]);
  const front = cap.stills.front[skin?.still ?? 0] || cap.stills.front[0], close = cap.stills.close;
  let detailKey = front ? 'front' : null, features = null;
  if (close?.P) {
    let dc = 1, df = 0;
    try { dc = detailScore(close.canvas, close.P); df = front ? detailScore(front.canvas, front.P) : 0; } catch {}
    if (dc >= 0.9 * df) detailKey = 'close';
  }
  const lm = {};
  if (front?.P) lm.front = rnd(front.P);
  if (detailKey === 'close') lm.close = rnd(close.P);
  const det = detailKey === 'close' ? close : front;
  if (det) {
    try {
      let src = det.canvas;
      if (det.blob) try { src = await decodeBlob(det.blob); } catch {}
      features = readFeatures(src, lm[detailKey] || det.P); features.src = detailKey;   // the saved (rounded) landmarks, as the guide uses
      if (src !== det.canvas) src.width = src.height = 0;
    } catch { features = null; }
  }
  onStage('skin', 1);
  if (hair && hairAbove10 != null) hair.mm = hairAbove10;
  return { ...geo, hair, skin, features, detailKey, lm };
}
