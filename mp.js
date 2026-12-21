// Loads the on-device vision models (MediaPipe Tasks, Apache-2.0) from pinned official URLs.
// Everything runs on the phone; the service worker keeps a copy so later scans work offline.
const LIB = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/';
export const SRC = {
  bundle: LIB + 'vision_bundle.mjs',
  loader: LIB + 'wasm/vision_wasm_internal.js',
  wasm: LIB + 'wasm/vision_wasm_internal.wasm',
  face: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
  hair: 'https://storage.googleapis.com/mediapipe-models/image_segmenter/hair_segmenter/float32/1/hair_segmenter.tflite',
  pose: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task',
  multi: 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/1/selfie_multiclass_256x256.tflite',
};
const SIZE = { wasm: 14665716, face: 3758596, hair: 781618, pose: 9398198, multi: 16371837 };

const bytes = {};          // url -> Promise<Uint8Array>
const got = {};            // url -> bytes downloaded so far
let listeners = [];
export function onProgress(fn) { listeners.push(fn); return () => { listeners = listeners.filter(f => f !== fn); }; }
function report(keys) {
  const total = keys.reduce((s, k) => s + SIZE[k], 0), have = keys.reduce((s, k) => s + Math.min(SIZE[k], got[SRC[k]] || 0), 0);
  for (const fn of listeners) fn(have / total, have, total);
}
function fetchBytes(key, keys) {
  const url = SRC[key];
  if (!bytes[url]) {
    bytes[url] = (async () => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${key} ${res.status}`);
      if (!res.body) { const b = new Uint8Array(await res.arrayBuffer()); got[url] = b.length; report(keys); return b; }
      const rd = res.body.getReader(), parts = []; let n = 0;
      for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; got[url] = n; report(keys); }
      const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
      return out;
    })();
    bytes[url].catch(() => { delete bytes[url]; });
  }
  return bytes[url];
}

let libP = null;
const lib = () => (libP ||= import(SRC.bundle).catch(e => { libP = null; throw e; }));

// The engine fetches its .wasm itself; hand it the bytes we already downloaded (with progress) instead.
async function withWasm(make, keys) {
  const wasm = await fetchBytes('wasm', keys);
  const real = window.fetch;
  window.fetch = function (input, init) {
    const u = typeof input === 'string' ? input : input?.url;
    if (u && new URL(u, document.baseURI).href === SRC.wasm) return Promise.resolve(new Response(wasm.slice(0), { headers: { 'Content-Type': 'application/wasm' } }));
    return real.call(this, input, init);
  };
  try { return await make({ wasmLoaderPath: SRC.loader, wasmBinaryPath: SRC.wasm }); }
  finally { window.fetch = real; }
}

const cache = {};
// mode: 'VIDEO' for the live scan, 'IMAGE' for photos.
export function faceLandmarker(mode = 'IMAGE') {
  const k = 'face' + mode;
  if (!cache[k]) {
    const keys = ['wasm', 'face'];
    cache[k] = (async () => {
      const [{ FaceLandmarker }, model] = await Promise.all([lib(), fetchBytes('face', keys)]);
      return withWasm(fs => FaceLandmarker.createFromOptions(fs, {
        baseOptions: { modelAssetBuffer: model, delegate: 'CPU' }, runningMode: mode, numFaces: 1,
        outputFaceBlendshapes: true, minFaceDetectionConfidence: 0.5, minFacePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
      }), keys);
    })();
    cache[k].catch(() => { delete cache[k]; });
  }
  return cache[k];
}
export function hairSegmenter() {
  if (!cache.hair) {
    const keys = ['wasm', 'hair'];
    cache.hair = (async () => {
      const [{ ImageSegmenter }, model] = await Promise.all([lib(), fetchBytes('hair', keys)]);
      return withWasm(fs => ImageSegmenter.createFromOptions(fs, {
        baseOptions: { modelAssetBuffer: model, delegate: 'CPU' }, runningMode: 'IMAGE', outputCategoryMask: false, outputConfidenceMasks: true,
      }), keys);
    })();
    cache.hair.catch(() => { delete cache.hair; });
  }
  return cache.hair;
}
export function poseLandmarker() {
  if (!cache.pose) {
    const keys = ['wasm', 'pose'];
    cache.pose = (async () => {
      const [{ PoseLandmarker }, model] = await Promise.all([lib(), fetchBytes('pose', keys)]);
      return withWasm(fs => PoseLandmarker.createFromOptions(fs, {
        baseOptions: { modelAssetBuffer: model, delegate: 'CPU' }, runningMode: 'IMAGE', numPoses: 1,
      }), keys);
    })();
    cache.pose.catch(() => { delete cache.pose; });
  }
  return cache.pose;
}
// Clothes, skin and hair in one pass (classes: 0 background, 1 hair, 2 body skin, 3 face skin, 4 clothes, 5 accessories).
export function clothesSegmenter() {
  if (!cache.multi) {
    const keys = ['wasm', 'multi'];
    cache.multi = (async () => {
      const [{ ImageSegmenter }, model] = await Promise.all([lib(), fetchBytes('multi', keys)]);
      return withWasm(fs => ImageSegmenter.createFromOptions(fs, {
        baseOptions: { modelAssetBuffer: model, delegate: 'CPU' }, runningMode: 'IMAGE', outputCategoryMask: true, outputConfidenceMasks: false,
      }), keys);
    })();
    cache.multi.catch(() => { delete cache.multi; });
  }
  return cache.multi;
}
export function release(kind) {
  for (const k of Object.keys(cache)) if (k.startsWith(kind)) { cache[k].then(t => t.close?.()).catch(() => {}); delete cache[k]; }
}
export const downloadSizeMB = keys => (keys.reduce((s, k) => s + SIZE[k], 0) / 1048576).toFixed(0);
