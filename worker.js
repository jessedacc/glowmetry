// Heavy maths for a scan, off the main thread so the screen keeps moving.
import { calibrate, reconstruct, withPrecision, measure, faceShape, framePose, frontalize, horn, toViewer, angles, REF, RIGID, NPTS } from './measure.js';

const median = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : NaN; };
const say = (stage, p) => postMessage({ type: 'progress', stage, p });
const unpack = f => { const a = f.p, p3 = new Array(NPTS); for (let j = 0; j < NPTS; j++) p3[j] = [a[3 * j], a[3 * j + 1], a[3 * j + 2]]; return { ...f, p3 }; };

function medianShape(list) {
  const out = [];
  for (let j = 0; j < NPTS; j++) out.push([0, 1, 2].map(k => median(list.map(P => P[j][k]))));
  return out;
}
const irisD = X => { const d = (a, b) => Math.hypot(X[a][0] - X[b][0], X[a][1] - X[b][1]); return (d(469, 471) + d(470, 472) + d(474, 476) + d(475, 477)) / 4; };
// Frontalise on points a smile doesn't move, then scale to mm by the iris.
function rigidFront(p3) {
  const B = toViewer(p3), h = horn(REF, B, RIGID), pose = { ...h, ...angles(h.R) };
  return frontalize(p3, pose);
}

function smileRead(neutral, smiles) {
  if (smiles.length < 3 || neutral.length < 3) return null;
  // Both shapes come out in the same reference units; scale them together with the neutral face's iris.
  const Nraw = medianShape(neutral.map(f => rigidFront(f.p3))), Sraw = medianShape(smiles.map(f => rigidFront(f.p3)));
  const k = 11.7 / irisD(Nraw), Nm = Nraw.map(p => p.map(v => v * k)), Sm = Sraw.map(p => p.map(v => v * k));
  const w = X => Math.hypot(X[61][0] - X[291][0], X[61][1] - X[291][1]);
  const open = X => ((X[159][1] - X[145][1]) + (X[386][1] - X[374][1])) / 2;
  const liftR = Sm[61][1] - Nm[61][1], liftL = Sm[291][1] - Nm[291][1];
  const bs = key => median(smiles.map(f => f.bs?.[key] ?? 0));
  return {
    widthGain: (w(Sm) / w(Nm) - 1) * 100,
    liftR, liftL, lift: (liftR + liftL) / 2, liftDiff: liftL - liftR,     // + = the person's left corner lifts more
    eyeSquint: (1 - open(Sm) / open(Nm)) * 100,
    gap: Math.max(0, Sm[13][1] - Sm[14][1]),                           // lips apart (teeth showing), mm
    smileBS: (bs('mouthSmileLeft') + bs('mouthSmileRight')) / 2,
    squintBS: (bs('eyeSquintLeft') + bs('eyeSquintRight') + bs('cheekSquintLeft') + bs('cheekSquintRight')) / 4,
    n: smiles.length,
  };
}

function restingRead(frames) {
  if (!frames.length) return null;
  const bs = k => median(frames.map(f => f.bs?.[k] ?? 0));
  return {
    browDown: (bs('browDownLeft') + bs('browDownRight')) / 2, browUp: bs('browInnerUp'),
    frown: (bs('mouthFrownLeft') + bs('mouthFrownRight')) / 2, press: (bs('mouthPressLeft') + bs('mouthPressRight')) / 2,
    squint: (bs('eyeSquintLeft') + bs('eyeSquintRight')) / 2, open: bs('jawOpen'), lipsApart: median(frames.map(f => f.gap ?? 0)),
  };
}

onmessage = ({ data }) => {
  try {
    const t0 = Date.now();
    let frames = data.frames.map(unpack);
    const smiles = (data.smiles || []).map(unpack);
    for (const f of frames) if (f.yaw == null) { const p = framePose(f.p3); f.yaw = p.yaw; f.pitch = p.pitch; }
    // Keep the scan balanced: every turned frame, and up to 60 straight ones.
    const side = frames.filter(f => Math.abs(f.yaw) > 10 || Math.abs(f.pitch) > 10), front = frames.filter(f => !(Math.abs(f.yaw) > 10 || Math.abs(f.pitch) > 10));
    const pick = (a, n) => a.length <= n ? a : Array.from({ length: n }, (_, i) => a[Math.floor(i * a.length / n)]);
    frames = [...pick(front, 60), ...pick(side, 110)];
    const maxYaw = Math.max(0, ...frames.map(f => Math.abs(f.yaw))), yawL = Math.max(0, ...frames.map(f => f.yaw)), yawR = Math.max(0, ...frames.map(f => -f.yaw));
    const pitchRange = Math.max(0, ...frames.map(f => f.pitch)) - Math.min(0, ...frames.map(f => f.pitch));
    // Eyes keep looking at the screen while the head turns, so the iris points only count in straight-on frames.
    const irisOff = new Float64Array(NPTS).fill(1); for (let j = 468; j < NPTS; j++) irisOff[j] = 0;
    for (const f of frames) if (Math.abs(f.yaw) > 10 || Math.abs(f.pitch) > 10) f.w = irisOff;
    say('lens', 0);
    // Live scan: learn the lens from the head turns. Photos: each one's own lens from EXIF (or a typical value).
    const cal = data.keepLens ? { k: null, curve: [], flat: false, given: true } : calibrate(frames, { onStep: p => say('lens', p) });
    if (!data.keepLens) for (const f of frames) { f.fovK = cal.k; delete f.f; }
    say('shape', 0);
    const full = reconstruct(frames, { iters: 7 });
    say('shape', 1);
    const extra = {};
    if (data.hairAbove10 != null) extra.hairY = full.X[10][1] + data.hairAbove10;
    say('precision', 0);
    const prec = withPrecision(frames, full, frames.length >= 40 ? 6 : 5, extra);
    say('precision', 1);
    const { m, sym } = measure(full.X, extra);
    const shape = faceShape(m);
    const neutralFront = front.filter(f => Math.abs(f.yaw) < 7 && Math.abs(f.pitch) < 7);
    const smile = smileRead(neutralFront.length >= 3 ? neutralFront : front, smiles);
    const resting = restingRead(neutralFront.length ? neutralFront : front);
    const X = new Float32Array(NPTS * 3); full.X.forEach((p, j) => { X[3 * j] = p[0]; X[3 * j + 1] = p[1]; X[3 * j + 2] = p[2]; });
    postMessage({
      type: 'done',
      result: {
        metrics: prec, m, sym, shape, smile, resting, X,
        quality: { frames: frames.length, used: full.used, rms: full.rms, maxYaw, yawL, yawR, pitchRange, lensK: cal.k, lensFlat: !!cal.flat, lensFromPhotos: !!data.keepLens, ms: Date.now() - t0, sideOK: maxYaw >= 20 && frames.filter(f => Math.abs(f.yaw) >= 15).length >= 3 },
      },
    }, [X.buffer]);
  } catch (e) {
    postMessage({ type: 'error', message: String(e && e.stack || e) });
  }
};
