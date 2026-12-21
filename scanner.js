// Guided multi-angle camera scan, plus a photo-library fallback.
// Collects ~150 good frames (straight, both turns, chin up/down, smile, hair back) and the best still photos.
import { faceLandmarker } from './mp.js';
import { framePose } from './measure.js';
import { detailScore } from './features.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const BS_KEYS = ['mouthSmileLeft', 'mouthSmileRight', 'jawOpen', 'eyeBlinkLeft', 'eyeBlinkRight', 'eyeSquintLeft', 'eyeSquintRight', 'cheekSquintLeft', 'cheekSquintRight',
  'browDownLeft', 'browDownRight', 'browInnerUp', 'mouthFrownLeft', 'mouthFrownRight', 'mouthPressLeft', 'mouthPressRight', 'mouthClose'];
const MOTION_IDS = [1, 4, 6, 9, 10, 33, 133, 152, 168, 234, 263, 362, 454];
const DOTS = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109,
  33, 160, 158, 133, 153, 144, 362, 385, 387, 263, 373, 380, 70, 63, 105, 66, 107, 336, 296, 334, 293, 300, 168, 6, 197, 195, 5, 4, 1, 98, 327, 61, 40, 37, 0, 267, 270, 291, 321, 314, 17, 84, 91, 468, 473];

// Read one MediaPipe result into plain data. Pixel units: x right, y down, z = depth × width.
export function readResult(res, W, H) {
  const L = res?.faceLandmarks?.[0];
  if (!L || L.length < 478) return null;
  const p = new Float32Array(478 * 3), p3 = new Array(478);
  for (let j = 0; j < 478; j++) { const x = L[j].x * W, y = L[j].y * H, z = L[j].z * W; p[3 * j] = x; p[3 * j + 1] = y; p[3 * j + 2] = z; p3[j] = [x, y, z]; }
  const bs = {};
  for (const c of res.faceBlendshapes?.[0]?.categories || []) if (BS_KEYS.includes(c.categoryName)) bs[c.categoryName] = c.score;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const q of p3) { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; }
  const pose = framePose(p3);
  const fw = Math.hypot(p3[234][0] - p3[454][0], p3[234][1] - p3[454][1]);
  const iris = (Math.hypot(p3[469][0] - p3[471][0], p3[469][1] - p3[471][1]) + Math.hypot(p3[474][0] - p3[476][0], p3[474][1] - p3[476][1])) / 2;
  return { p, p3, bs, box: { x0, y0, x1, y1 }, yaw: pose.yaw, pitch: pose.pitch, roll: pose.roll, fw, iris, W, H };
}
const smileOf = bs => ((bs.mouthSmileLeft || 0) + (bs.mouthSmileRight || 0)) / 2;
const neutralOf = bs => smileOf(bs) < 0.32 && (bs.jawOpen || 0) < 0.14 && (bs.eyeBlinkLeft || 0) < 0.45 && (bs.eyeBlinkRight || 0) < 0.45;

// Crop a still around the face (generous margin) and keep its landmarks in crop coordinates.
function cropStill(src, fr, margin = 0.75, cap = 1400) {
  const { x0, y0, x1, y1 } = fr.box, w = x1 - x0, h = y1 - y0;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 - 0.08 * h;
  const sw = Math.min(fr.W, w * (1 + 2 * margin)), sh = Math.min(fr.H, h * (1 + 2 * margin) * 1.05);
  const sx = Math.round(clamp(cx - sw / 2, 0, fr.W - sw)), sy = Math.round(clamp(cy - sh / 2, 0, fr.H - sh));
  const k = Math.min(1, cap / Math.max(sw, sh));
  const c = document.createElement('canvas'); c.width = Math.round(sw * k); c.height = Math.round(sh * k);
  c.getContext('2d').drawImage(src, sx, sy, sw, sh, 0, 0, c.width, c.height);
  const P = fr.p3.map(q => [(q[0] - sx) * k, (q[1] - sy) * k, q[2] * k]);
  return { canvas: c, P, yaw: fr.yaw, pitch: fr.pitch, bs: fr.bs, iris: fr.iris * k };
}
const toBlob = c => new Promise(r => c.toBlob(b => r(b), 'image/jpeg', 0.9));
// iPhone Safari frees canvas memory late: shrink a dropped still's canvas right away.
const drop = still => { if (still?.canvas) { still.canvas.width = 0; still.canvas.height = 0; } };

// ---------- voice ----------
let voiceOn = true;
export function setVoice(on) { voiceOn = on; if (!on) try { speechSynthesis.cancel(); } catch {} }
export function unlockVoice() { try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch {} }
export function speak(text, { interrupt = true } = {}) {
  if (!voiceOn || !window.speechSynthesis) return;
  try {
    if (interrupt) speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.rate = 1.02; u.pitch = 1; u.lang = 'en-US';
    speechSynthesis.speak(u);
  } catch {}
}

// ---------- the guided steps ----------
// yaw > 0: the person turns to their own left. pitch > 0: chin up.
const buckets = (lo, hi, n) => Array.from({ length: n }, (_, i) => [lo + (hi - lo) * i / n, lo + (hi - lo) * (i + 1) / n]);
export const STEPS = [
  { id: 'front', title: 'Look straight ahead', say: 'Look straight at the camera. Relax your face, lips together, teeth apart.', short: 'Straight', need: 54, kind: 'hold' },
  { id: 'left', title: 'Turn slowly to your left', say: 'Keep the phone still. Slowly turn your head to your left, as far as is comfortable.', short: 'Left', axis: 'yaw', dir: 1, b: buckets(7, 44, 6), per: 3, kind: 'sweep' },
  { id: 'right', title: 'Now slowly to your right', say: 'Now slowly turn all the way to your right.', short: 'Right', axis: 'yaw', dir: -1, b: buckets(7, 44, 6), per: 3, kind: 'sweep' },
  { id: 'up', title: 'Tilt your chin up', say: 'Back to the middle, and slowly tilt your chin up.', short: 'Up', axis: 'pitch', dir: 1, b: buckets(6, 24, 3), per: 4, kind: 'sweep' },
  { id: 'down', title: 'Tilt your chin down', say: 'And slowly down.', short: 'Down', axis: 'pitch', dir: -1, b: buckets(6, 22, 3), per: 4, kind: 'sweep' },
  { id: 'smile', title: 'Big natural smile', say: 'Look at the camera and give a big, natural smile.', short: 'Smile', need: 14, kind: 'smile' },
  { id: 'close', title: 'Lean in close', say: 'Now lean in towards the phone until your face fills the screen. Look straight at it, relax, lips together. This one is for your brows, lips and skin detail.', short: 'Close-up', need: 10, kind: 'close', optional: true },
  { id: 'hair', title: 'Push your hair back', say: 'Last one. Push your hair back off your forehead and look straight ahead. Or tap skip.', short: 'Hairline', need: 10, kind: 'hold', optional: true },
];

export class LiveScan {
  constructor({ onDone, onCancel, onError }) { Object.assign(this, { onDone, onCancel, onError }); }

  async start() {
    this.stopped = false;
    const v = $('cam-v');
    this.frames = []; this.smiles = []; this.hairs = []; this.stills = { front: [], left: null, right: null, smile: null, hair: [], close: [] };
    this.step = -1; this.prev = null; this.lastT = 0; this.light = null; this.lightT = 0; this.goodSince = 0; this.msg = ''; this.msgT = 0; this.stepT = 0;
    this.lm = await faceLandmarker('VIDEO');
    if (this.stopped) return;
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } } });
    } catch (e) { this.onError?.(e.name === 'NotAllowedError' ? 'denied' : 'nocam'); return; }
    if (this.stopped) { this.stream.getTracks().forEach(t => t.stop()); return; }
    v.srcObject = this.stream; v.muted = true; v.setAttribute('playsinline', '');
    await v.play().catch(() => {});
    await new Promise(r => v.readyState >= 2 && v.videoWidth ? r() : v.addEventListener('loadeddata', r, { once: true }));
    this.W = v.videoWidth; this.H = v.videoHeight;
    this.grab = document.createElement('canvas'); this.grab.width = this.W; this.grab.height = this.H;
    this.gctx = this.grab.getContext('2d', { willReadFrequently: true });
    this.small = document.createElement('canvas'); this.small.width = 48; this.small.height = 48;
    this.sctx = this.small.getContext('2d', { willReadFrequently: true });
    this.ov = $('cam-o'); this.octx = this.ov.getContext('2d');
    this.layout();
    this.onResize = () => this.layout(); addEventListener('resize', this.onResize);
    this.setup = true; this.setupT = performance.now();
    this.show('Get set up', 'Prop the phone at eye level, about 40 cm away (a forearm\'s length). Face a window or a lamp. Glasses off, hair off your face.', 'setup');
    speak('Prop your phone up at eye level, about a forearm\'s length away, and face the light. The scan starts by itself when everything is green.');
    this.raf = requestAnimationFrame(t => this.loop(t));
  }

  layout() {
    const box = $('cam').getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    this.ov.width = Math.round(box.width * dpr); this.ov.height = Math.round(box.height * dpr);
    this.ov.style.width = box.width + 'px'; this.ov.style.height = box.height + 'px';
    this.disp = { w: box.width, h: box.height, dpr, s: Math.max(box.width / this.W, box.height / this.H) };
    this.disp.ox = (box.width - this.W * this.disp.s) / 2; this.disp.oy = (box.height - this.H * this.disp.s) / 2;
  }
  // video pixel → overlay pixel (the preview is mirrored like a mirror)
  map(x, y) { const d = this.disp; return [(d.w - (x * d.s + d.ox)) * d.dpr, (y * d.s + d.oy) * d.dpr]; }

  stop() {
    this.stopped = true;
    cancelAnimationFrame(this.raf);
    removeEventListener('resize', this.onResize);
    this.stream?.getTracks().forEach(t => t.stop());
    const v = $('cam-v'); if (v) v.srcObject = null;
    try { speechSynthesis.cancel(); } catch {}
  }
  cancel() { this.stop(); this.onCancel?.(); }

  show(title, say, id) {
    $('cam-title').textContent = title; $('cam-say').textContent = say;
    const dots = STEPS.map((s, i) => `<i class="${i < this.step ? 'done' : i === this.step ? 'on' : ''}" title="${s.short}"></i>`).join('');
    $('cam-steps').innerHTML = (id === 'setup' ? '<span>Setup</span>' : `<span>Step ${this.step + 1} of ${STEPS.length}</span>`) + `<b>${dots}</b>`;
    $('cam-skip').hidden = id === 'setup';
    $('cam-skip').textContent = STEPS[this.step]?.optional ? 'Skip' : 'Skip step';
    $('cam').dataset.step = id;
  }
  next() {
    this.step++;
    this.stepT = performance.now(); this.got = 0; this.offered = false; this.fill = STEPS[this.step]?.b ? STEPS[this.step].b.map(() => 0) : null;
    if (this.step >= STEPS.length) return this.finish();
    const s = STEPS[this.step];
    this.show(s.title, s.say, s.id);
    speak(s.say);
    this.beep(740);
  }
  beep(f) {
    try {
      this.ac ||= new (window.AudioContext || window.webkitAudioContext)();
      const t = this.ac.currentTime, o = this.ac.createOscillator(), g = this.ac.createGain();
      o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      o.connect(g).connect(this.ac.destination); o.start(t); o.stop(t + 0.2);
    } catch {}
  }
  skip() { if (this.setup) { this.setup = false; this.next(); return; } this.next(); }

  // Light from a tiny copy of the face box: mean brightness and left/right balance.
  readLight(fr) {
    const { x0, y0, x1, y1 } = fr.box;
    this.sctx.drawImage(this.grab, x0, y0 + (y1 - y0) * 0.15, x1 - x0, (y1 - y0) * 0.7, 0, 0, 48, 48);
    const d = this.sctx.getImageData(0, 0, 48, 48).data;
    let l = 0, r = 0, all = 0, hi = 0;
    for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) {
      const i = (y * 48 + x) * 4, Y = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
      all += Y; if (x < 20) l += Y; if (x >= 28) r += Y; if (Y > 245) hi++;
    }
    return { mean: all / 2304, bal: Math.abs(l - r) / (20 * 48), clip: hi / 2304 };
  }

  quality(fr, motion, close = false) {
    // face width shrinks as the head turns: undo that so turning doesn't read as 'too far'
    const short = Math.min(this.W, this.H), size = fr.fw / Math.max(0.65, Math.cos(fr.yaw * Math.PI / 180)) / short;
    const cx = (fr.box.x0 + fr.box.x1) / 2 / this.W - 0.5, cy = (fr.box.y0 + fr.box.y1) / 2 / this.H - 0.42;
    const L = this.light || { mean: 120, bal: 0, clip: 0 };
    const q = {
      light: L.mean < 70 ? ['bad', 'Too dark: face a window or lamp'] : L.clip > 0.08 ? ['warn', 'Too bright on your face'] : L.bal > 38 ? ['warn', 'Light is from one side: face the light'] : ['ok', 'Light'],
      dist: close ? (size < 0.6 ? ['bad', 'Lean in closer'] : size > 1.08 ? ['bad', 'A little further back'] : ['ok', 'Distance'])
        : size < 0.36 ? ['bad', 'Come a little closer'] : size > 0.78 ? ['bad', 'Move back a little'] : size < 0.42 ? ['warn', 'A bit closer'] : ['ok', 'Distance'],
      centre: Math.abs(cx) > 0.2 || Math.abs(cy) > 0.22 ? ['bad', 'Centre your face in the oval'] : ['ok', 'Centred'],
      still: motion > 0.022 ? ['bad', 'Slower'] : motion > 0.011 ? ['warn', 'Hold steadier'] : ['ok', 'Steady'],
      level: Math.abs(fr.roll) > 12 ? ['warn', 'Keep your head level'] : ['ok', 'Level'],
    };
    return q;
  }
  chips(q) {
    const fix = ['light', 'dist', 'centre', 'still', 'level'].filter(k => q[k][0] !== 'ok');
    $('cam-q').innerHTML = fix.length ? fix.map(k => `<span class="${q[k][0]}">${q[k][1]}</span>`).join('') : '<span class="ok">✓ Light, distance and position all good</span>';
  }

  loop(t) {
    if (this.stopped) return;
    this.raf = requestAnimationFrame(tt => this.loop(tt));
    if (t - this.lastT < 66) return;          // ~15 fps is plenty
    this.lastT = t;
    const v = $('cam-v');
    if (v.readyState < 2) return;
    if (v.videoWidth !== this.W) { this.W = this.grab.width = v.videoWidth; this.H = this.grab.height = v.videoHeight; this.layout(); }
    this.gctx.drawImage(v, 0, 0, this.W, this.H);
    let res = null;
    try { res = this.lm.detectForVideo(this.grab, Math.round(t)); } catch { return; }
    const fr = readResult(res, this.W, this.H);
    this.draw(fr);
    if (!fr) { this.prev = null; $('cam-q').innerHTML = '<span class="bad">Can\'t see your face</span>'; return; }
    if (t - this.lightT > 400) { this.light = this.readLight(fr); this.lightT = t; }
    let motion = 0;
    if (this.prev) { for (const j of MOTION_IDS) motion += Math.hypot(fr.p3[j][0] - this.prev.p3[j][0], fr.p3[j][1] - this.prev.p3[j][1]); motion /= MOTION_IDS.length * fr.fw; }
    const dyaw = this.prev ? Math.abs(fr.yaw - this.prev.yaw) : 0;
    this.prevPitch = this.prev ? this.prev.pitch : null;
    this.prev = fr;
    const sweeping = !this.setup && STEPS[this.step]?.kind === 'sweep', closeStep = !this.setup && STEPS[this.step]?.kind === 'close';
    const q = this.quality(fr, sweeping ? (dyaw > 6 ? 0.03 : 0) : motion, closeStep);
    this.chips(q);
    const base = q.light[0] !== 'bad' && q.dist[0] !== 'bad' && q.centre[0] !== 'bad';
    if (this.setup) {
      const ok = base && q.still[0] === 'ok' && Math.abs(fr.yaw) < 10;
      if (ok) { if (!this.goodSince) this.goodSince = t; } else this.goodSince = 0;
      this.ring(this.goodSince ? clamp((t - this.goodSince) / 1500, 0, 1) : 0);
      if (this.goodSince && t - this.goodSince > 1500) { this.setup = false; this.next(); }
      return;
    }
    const s = STEPS[this.step]; if (!s) return;
    const neutral = neutralOf(fr.bs), sm = smileOf(fr.bs);
    const keep = (role) => {
      const f = { p: fr.p, W: this.W, H: this.H, yaw: fr.yaw, pitch: fr.pitch, roll: fr.roll, bs: fr.bs, step: s.id, motion };
      if (role === 'smile') this.smiles.push(f); else this.frames.push(f);
      return f;
    };
    let hint = '';
    if (s.kind === 'hold') {
      const straight = Math.abs(fr.yaw) < 6 && Math.abs(fr.pitch) < 7;
      if (!straight) hint = 'Look straight at the camera';
      else if (!neutral) hint = sm >= 0.32 ? 'Relax your face, no smile' : 'Keep your eyes open, mouth closed';
      if (base && straight && neutral && motion < 0.011 && Math.abs(fr.roll) < 12) {
        keep('frame'); this.got++;
        const score = Math.abs(fr.yaw) + Math.abs(fr.pitch) + motion * 400;
        const pool = s.id === 'hair' ? this.stills.hair : this.stills.front;
        // keep only the three best stills at any time (each is a big canvas)
        if (this.got % 5 === 3 && (pool.length < 3 || score < pool[pool.length - 1].score)) {
          pool.push({ score, still: cropStill(this.grab, fr) }); pool.sort((a, b) => a.score - b.score); while (pool.length > 3) drop(pool.pop().still);
        }
      }
      this.ring(this.got / s.need);
      if (this.got >= s.need) { this.next(); return; }
    } else if (s.kind === 'sweep') {
      const a = s.axis === 'yaw' ? fr.yaw : fr.pitch, other = s.axis === 'yaw' ? fr.pitch : fr.yaw, val = a * s.dir;
      const fast = dyaw > 6 || (s.axis === 'pitch' && this.prevPitch != null && Math.abs(fr.pitch - this.prevPitch) > 5);
      if (fast) hint = 'Slower';
      else if (Math.abs(other) > 14) hint = s.axis === 'yaw' ? 'Keep your chin level' : 'Keep your nose pointing at the camera';
      else if (!neutral) hint = 'Relax your face';
      if (!fast && base && neutral && Math.abs(other) < 14 && Math.abs(fr.roll) < 15 && motion < 0.08) {
        const i = s.b.findIndex(([lo, hi]) => val >= lo && val < hi);
        if (i >= 0 && this.fill[i] < s.per) {
          this.fill[i]++; keep('frame');
          if (s.axis === 'yaw' && i === s.b.length - 2 && !this.stills[s.id]) this.stills[s.id] = cropStill(this.grab, fr, 0.6);
        }
      }
      const done = this.fill.filter((n, i) => n >= s.per).length;
      this.ring(this.fill.reduce((acc, n) => acc + Math.min(n, s.per), 0) / (s.per * s.b.length));
      this.meter(s, val);
      if (!hint) {
        const reach = s.b.findIndex((_, i) => this.fill[i] < s.per);
        hint = reach < 0 ? '' : val < s.b[reach][0] ? (s.axis === 'yaw' ? 'Keep turning' : s.dir > 0 ? 'Chin a bit higher' : 'Chin a bit lower') : '';
      }
      // done when every bucket is filled, or all but the furthest after a fair try
      if (done === s.b.length || (done >= s.b.length - 1 && this.fill[s.b.length - 1] < s.per && t - this.stepT > 12000)) { this.next(); return; }
    } else if (s.kind === 'close') {
      // high-detail stills only (not used for the 3D measurements: the distance is different)
      const straight = Math.abs(fr.yaw) < 7 && Math.abs(fr.pitch) < 8;
      if (q.dist[0] === 'bad') hint = q.dist[1];
      else if (!straight) hint = 'Look straight at the camera';
      else if (!neutral) hint = sm >= 0.32 ? 'Relax your face, no smile' : 'Keep your eyes open, mouth closed';
      if (base && straight && neutral && motion < 0.012 && Math.abs(fr.roll) < 12) {
        this.got++;
        const score = Math.abs(fr.yaw) + Math.abs(fr.pitch) + motion * 400, pool = this.stills.close;
        if (this.got % 3 === 1 && (pool.length < 3 || score < pool[pool.length - 1].score)) {
          pool.push({ score, still: cropStill(this.grab, fr, 0.22, 1800) }); pool.sort((a, b) => a.score - b.score); while (pool.length > 3) drop(pool.pop().still);
        }
      }
      this.ring(this.got / s.need);
      if (this.got >= s.need) { this.next(); return; }
    } else if (s.kind === 'smile') {
      const straight = Math.abs(fr.yaw) < 9 && Math.abs(fr.pitch) < 10;
      if (sm < 0.5) hint = 'Bigger smile!'; else if (!straight) hint = 'Look at the camera';
      if (base && straight && sm >= 0.5 && motion < 0.015) {
        keep('smile'); this.got++;
        if (!this.stills.smile || sm > (this.stills.smile.bs.mouthSmileLeft + this.stills.smile.bs.mouthSmileRight) / 2 + 0.05) { drop(this.stills.smile); this.stills.smile = cropStill(this.grab, fr); }
      }
      this.ring(this.got / s.need);
      if (this.got >= s.need) { this.next(); return; }
    }
    $('cam-hint').textContent = hint;
    if (hint && hint !== this.msg && t - this.msgT > 3500) { this.msg = hint; this.msgT = t; speak(hint, { interrupt: false }); }
    if (t - this.stepT > 45000 && !this.offered) { this.offered = true; $('cam-hint').textContent = 'Having trouble? You can skip this step.'; }
  }

  ring(p) {
    const c = $('cam-arc'), L = 2 * Math.PI * 47;
    c.style.strokeDasharray = `${(clamp(p, 0, 1) * L).toFixed(1)} ${L.toFixed(1)}`;
  }
  meter(s, val) {
    const m = $('cam-meter');
    m.hidden = false; m.dataset.axis = s.axis; m.dataset.dir = String(s.dir);
    const max = s.b[s.b.length - 1][1];
    $('cam-mark').style.setProperty('--p', clamp(val / max, -0.15, 1).toFixed(3));
    $('cam-fill').innerHTML = s.b.map((_, i) => `<i class="${this.fill[i] >= s.per ? 'on' : ''}"></i>`).join('');
  }

  draw(fr) {
    const g = this.octx, W = this.ov.width, H = this.ov.height;
    g.clearRect(0, 0, W, H);
    if (STEPS[this.step]?.kind !== 'sweep') $('cam-meter').hidden = true;
    if (!fr) return;
    g.fillStyle = 'rgba(255,255,255,.85)';
    const r = 1.6 * this.disp.dpr;
    for (const j of DOTS) { const [x, y] = this.map(fr.p3[j][0], fr.p3[j][1]); g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); }
  }

  async finish() {
    this.stop();
    const st = this.stills, blobs = {};
    const keepStill = async (key, s) => s ? { ...s, blob: await toBlob(s.canvas) } : null;
    blobs.front = await Promise.all(st.front.map(x => keepStill('front', x.still)));
    blobs.left = await keepStill('left', st.left);
    blobs.right = await keepStill('right', st.right);
    blobs.smile = await keepStill('smile', st.smile);
    st.hair.sort((a, b) => a.score - b.score);
    blobs.hair = st.hair.length ? await keepStill('hair', st.hair[0].still) : null;
    // the sharpest close-up (focus and motion blur matter more than the pose this near)
    let close = null, best = -1;
    for (const c of st.close) { let d = 0; try { d = detailScore(c.still.canvas, c.still.P); } catch {} if (d > best) { best = d; close = c.still; } }
    for (const c of st.close) if (c.still !== close) drop(c.still);
    blobs.close = close ? await keepStill('close', close) : null;
    this.onDone?.({ mode: 'live', frames: this.frames, smiles: this.smiles, stills: blobs, W: this.W, H: this.H, hairStep: !!st.hair.length });
  }
}

// ---------- photos ----------
// Focal length from EXIF (35 mm equivalent), so photos from any lens can be used together.
export function exifFocal35(buf) {
  try {
    const d = new DataView(buf);
    if (d.getUint16(0) !== 0xffd8) return null;
    let o = 2;
    while (o < d.byteLength - 4) {
      const mk = d.getUint16(o), len = d.getUint16(o + 2);
      if (mk === 0xffe1 && d.getUint32(o + 4) === 0x45786966) {
        const t = o + 10, le = d.getUint16(t) === 0x4949;
        const u16 = p => d.getUint16(t + p, le), u32 = p => d.getUint32(t + p, le);
        const ifd = (p, tag) => { const n = u16(p); for (let i = 0; i < n; i++) { const e = p + 2 + i * 12; if (u16(e) === tag) return e; } return -1; };
        const e0 = ifd(u32(4), 0x8769); if (e0 < 0) return null;
        const ex = u32(e0 + 8), e = ifd(ex, 0xa405);
        if (e >= 0) { const v = u16(e + 8); return v > 0 ? v : null; }
        return null;
      }
      if ((mk & 0xff00) !== 0xff00) return null;
      o += 2 + len;
    }
  } catch {}
  return null;
}
async function loadImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.decoding = 'async'; img.src = url; await img.decode();
    const k = Math.min(1, 2048 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally { URL.revokeObjectURL(url); }
}
export async function photoScan(files, onEach) {
  const lm = await faceLandmarker('IMAGE');
  const frames = [], smiles = [], stills = { front: [], left: null, right: null, smile: null, hair: null, close: null }, skipped = [];
  let loose = null;
  let i = 0;
  for (const file of files) {
    i++; onEach?.(i, files.length);
    let c, f35 = null;
    try { f35 = exifFocal35(await file.slice(0, 131072).arrayBuffer()); c = await loadImage(file); } catch { skipped.push(file.name); continue; }
    const fr = readResult(lm.detect(c), c.width, c.height);
    if (!fr) { skipped.push(file.name); continue; }
    const diag = Math.hypot(c.width, c.height), long = Math.max(c.width, c.height);
    const fovK = f35 ? clamp(f35 / 43.27 * diag / long, 0.45, 3.5) : 0.75;
    const sm = smileOf(fr.bs);
    const f = { p: fr.p, W: c.width, H: c.height, yaw: fr.yaw, pitch: fr.pitch, roll: fr.roll, bs: fr.bs, fovK, step: 'photo' };
    if (sm >= 0.5) { smiles.push(f); if (!stills.smile) stills.smile = cropStill(c, fr); c.width = 0; continue; }
    if (!neutralOf(fr.bs)) { skipped.push(file.name); c.width = 0; continue; }
    frames.push(f);
    const still = cropStill(c, fr, Math.abs(fr.yaw) > 15 ? 0.6 : 0.75), score = Math.abs(fr.yaw) + Math.abs(fr.pitch);
    if (Math.abs(fr.yaw) < 8 && Math.abs(fr.pitch) < 9) {
      stills.front.push({ score, still }); stills.front.sort((a, b) => a.score - b.score); if (stills.front.length > 3) stills.front.length = 3;
      // a selfie where the face fills most of the photo gives the most brow and lip detail
      const fill = fr.fw / Math.min(c.width, c.height);
      if (fill > 0.5 && (!stills.close || fill > stills.close.fill)) { drop(stills.close?.still); stills.close = { fill, still: cropStill(c, fr, 0.22, 1800) }; }
    }
    else if (fr.yaw > 15 && (!stills.left || Math.abs(fr.yaw - 32) < Math.abs(stills.left.yaw - 32))) stills.left = still;
    else if (fr.yaw < -15 && (!stills.right || Math.abs(fr.yaw + 32) < Math.abs(stills.right.yaw + 32))) stills.right = still;
    // a nearly straight photo stands in for the straight-on one if there's no better
    if (Math.abs(fr.yaw) < 16 && Math.abs(fr.pitch) < 16 && (!loose || score < loose.score)) loose = { score, still };
    c.width = 0; c.height = 0;   // free the full-size photo now (iPhone canvas memory)
  }
  if (!stills.front.length && loose) stills.front.push(loose);
  stills.front.sort((a, b) => a.score - b.score);
  const out = { front: [] };
  for (const s of stills.front.slice(0, 3)) out.front.push({ ...s.still, blob: await toBlob(s.still.canvas) });
  for (const k of ['left', 'right', 'smile']) out[k] = stills[k] ? { ...stills[k], blob: await toBlob(stills[k].canvas) } : null;
  out.hair = null;
  out.close = stills.close ? { ...stills.close.still, blob: await toBlob(stills.close.still.canvas) } : null;
  return { mode: 'photos', frames, smiles, stills: out, skipped, fovK: null };
}
