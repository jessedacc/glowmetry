// Workout music, made live on the phone: original beats in five styles, generated as they play and locked to the
// session clock at 120 beats a minute. A beat is half a second, and every rep, hold and rest in the program is a
// multiple of that, so the reps land on the beat. The music follows the workout: a breakdown in rests, a build-up
// into each set, a hit on the first rep, a new style and key for each part, and a new arrangement every 16 seconds,
// from a new random seed each session, so it never plays the same way twice.

const STEP = 0.125;                                   // a 16th note at 120 BPM
export const STYLES = [
  ['auto', 'Auto mix'], ['energy', 'Energy'], ['trap', 'Trap'], ['phonk', 'Phonk'], ['house', 'Chill house'], ['lofi', 'Lo-fi'], ['off', 'Off'],
];
const MIN = [0, 2, 3, 5, 7, 8, 10], MAJ = [0, 2, 4, 5, 7, 9, 11], PHRYG = [0, 1, 3, 5, 7, 8, 10];
const deg = (sc, d) => 12 * Math.floor(d / 7) + sc[((d % 7) + 7) % 7];
const mtof = n => 440 * 2 ** ((n - 69) / 12);
const chordOf = (sc, root, d, n) => Array.from({ length: n }, (_, i) => root + deg(sc, d + 2 * i));
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hash = (...xs) => { let h = 2166136261; for (const x of xs) { h = Math.imul(h ^ (x >>> 0), 16777619) >>> 0; h ^= h >>> 13; } return h >>> 0; };

// Chord progressions as scale degrees, one chord a bar (2 s).
const PROG = {
  energy: [[0, 5, 2, 6], [0, 3, 5, 4], [5, 6, 0, 0], [0, 6, 5, 6]],
  trap: [[0, 0, 5, 5], [0, 0, 3, 4], [0, 5, 3, 4], [0, 3, 0, 5]],
  phonk: [[0, 0, 3, 3], [0, 5, 3, 4], [0, 0, 5, 4]],
  house: [[0, 5, 3, 4], [0, 6, 5, 4], [0, 3, 6, 2]],
  lofi: [[1, 4, 0, 5], [3, 4, 2, 5], [1, 4, 0, 0], [5, 1, 4, 0]],   // major key: ii V I vi and friends
};
const BASS_E = [   // 0 rest, 1 root, 2 octave up
  [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 2],
  [0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 2, 1],
  [1, 0, 1, 1, 0, 0, 1, 1, 1, 0, 1, 1, 0, 2, 1, 1],
  [0, 0, 1, 2, 0, 0, 1, 2, 0, 0, 1, 2, 0, 1, 2, 1],
];
const K_TRAP = [[0, 7, 10], [0, 3, 10, 11], [0, 6, 11, 14], [0, 10, 13]];
const K_PHONK = [[0, 8], [0, 6, 8], [0, 3, 8, 11], [0, 7, 10]];
const K_LOFI = [[0, 10], [0, 7, 10], [0, 3, 10]];
const ROLLS = [{ from: 12, to: 16, div: 2 }, { from: 8, to: 12, trip: true }, { from: 4, to: 8, div: 2 }, { from: 14, to: 16, div: 3 }];

// What plays in each part of the workout.
const LAYER = {
  work: { k: 1, s: 1, h: 1, b: 1, p: 0.55, l: 1, x: 0 },
  burn: { k: 1, s: 1, h: 1, b: 1, p: 0.55, l: 1, x: 1 },
  gap: { k: 1, s: 0, h: 1, b: 0.8, p: 0.7, l: 0.6, x: 0 },     // the few seconds between moves in a circuit
  intro: { k: 0.6, s: 0, h: 0.7, b: 0.6, p: 0.8, l: 0, x: 0 },
  rest: { k: 0, s: 0, h: 0.35, b: 0, p: 1, l: 0.5, x: 0 },
  build: { k: 0, s: 0, h: 0.6, b: 0, p: 1, l: 0.5, x: 0 },
};
const CUT = { work: 16000, burn: 16000, gap: 3600, intro: 3200, rest: 800, build: 800 };
// Evens out the styles' loudness.
const TRIM = { energy: 1.25, trap: 0.62, phonk: 0.95, house: 1.4, lofi: 2.4 };

function makePlan(style, R) {
  const pick = a => a[Math.floor(R() * a.length)];
  const walk = (len, dens, lo, hi, every = 1) => {
    let cur = 0; const out = [];
    for (let i = 0; i < len; i++) {
      if (i % every || (i && R() > dens)) { out.push(null); continue; }
      cur = Math.max(lo, Math.min(hi, cur + pick([-2, -1, -1, 0, 1, 1, 2, 3])));
      out.push(cur);
    }
    out[0] = 0; return out;
  };
  const answer = m => m.map((x, i) => (i % 16 >= 12 && R() < 0.7) ? (x == null ? (R() < 0.4 ? Math.floor(R() * 5) : null) : x + pick([-1, 1, 2])) : x);
  const P = { prog: pick(PROG[style]) };
  if (style === 'energy') {
    P.bass = pick(BASS_E);
    const kind = pick(['up', 'updown', 'walk']);
    P.arp = Array.from({ length: 16 }, (_, i) => R() < 0.12 && i ? null : kind === 'up' ? i % 6 : kind === 'updown' ? [0, 1, 2, 3, 4, 3, 2, 1][i % 8] : Math.floor(R() * 6));
  } else if (style === 'trap') {
    P.kick = pick(K_TRAP); P.openHat = R() < 0.5; P.ghost = R() < 0.6; P.slide = R() < 0.5;
    P.rolls = Array.from({ length: 8 }, (_, i) => R() < (i % 2 ? 0.65 : 0.3) ? pick(ROLLS) : null);
    const m = walk(16, 0.3, -2, 7, 2); P.motif = [...m, ...answer(m)];
  } else if (style === 'phonk') {
    P.kick = pick(K_PHONK);
    P.cow = walk(16, 0.7, -1, 7); P.cow2 = answer(P.cow);
  } else if (style === 'lofi') {
    P.kick = pick(K_LOFI); P.comp = pick([[10], [6, 14], [11], []]);
    const m = walk(16, 0.22, 0, 7, 2); P.motif = [...m, ...answer(m)];
  } else if (style === 'house') {
    P.stab = pick([[3, 11], [2, 6, 10, 14], [3, 6, 11], [7, 15]]);
  }
  return P;
}

export function createMusic(ac) {
  const R = ac.sampleRate, NYQ = R / 2 - 200;
  const SAT = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 1023 * 2 - 1; SAT[i] = Math.tanh(3 * x) / Math.tanh(3); }
  const IR = ac.createBuffer(1, Math.floor(R * 1.4), R);
  { const d = IR.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3; }

  // mix: everything → style trim → low-pass (opens and closes with the workout) → compressor → volume → speaker
  const out = ac.createGain(); out.gain.value = 0.0001;
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.18;
  const lpf = ac.createBiquadFilter(); lpf.type = 'lowpass'; lpf.frequency.value = Math.min(16000, NYQ); lpf.Q.value = 0.8;
  const trim = ac.createGain();
  const bus = ac.createGain(); bus.gain.value = 0.8;
  bus.connect(trim).connect(lpf).connect(comp).connect(out).connect(ac.destination);
  const post = ac.createGain(); post.gain.value = 0.8; post.connect(comp);          // build-ups skip the filter
  const drums = ac.createGain(); drums.gain.value = 0.9; drums.connect(bus);
  const sc = ac.createGain(); sc.connect(bus);                                        // pads & bass, pumped by the kick
  const verb = ac.createConvolver(); verb.buffer = IR; const verbOut = ac.createGain(); verbOut.gain.value = 0.3; verb.connect(verbOut).connect(bus);

  // ---- sounds made once, in JavaScript, then replayed: far less work for the phone than building each hit live ----
  const buf = (len, fill) => { const n = Math.max(1, Math.ceil(len * R)), b = ac.createBuffer(1, n, R); fill(b.getChannelData(0), n); return b; };
  const noiseFill = d => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; };
  const env = (i, a, peak, dec) => { const t = i / R; return t < a ? peak * t / a : peak * Math.pow(1e-4 / peak, Math.min(1, (t - a) / dec)); };
  function biq(d, type, f, q) {   // a fixed RBJ filter
    const w = 2 * Math.PI * Math.min(f, NYQ) / R, cs = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al, a1 = -2 * cs, a2 = 1 - al;
    const [b0, b1, b2] = type === 'lp' ? [(1 - cs) / 2, 1 - cs, (1 - cs) / 2] : type === 'hp' ? [(1 + cs) / 2, -(1 + cs), (1 + cs) / 2] : [al, 0, -al];
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < d.length; i++) { const x = d[i], y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; d[i] = y; }
  }
  function sweep(d, f0, f1, T, q) {   // a low-pass whose cutoff glides from f0 to f1 over T seconds
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0 = 0, b1 = 0, b2 = 0, a0 = 1, a1 = 0, a2 = 0;
    for (let i = 0; i < d.length; i++) {
      if (i % 32 === 0) {
        const f = Math.min(NYQ, f0 * Math.pow(f1 / f0, Math.min(1, i / R / T))), w = 2 * Math.PI * f / R, cs = Math.cos(w), al = Math.sin(w) / (2 * q);
        b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = b0; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al;
      }
      const x = d[i], y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; d[i] = y;
    }
  }
  const blep = (t, dt) => t < dt ? (t /= dt, t + t - t * t - 1) : t > 1 - dt ? (t = (t - 1) / dt, t * t + t + t + 1) : 0;
  const wave = (type, ph, dt) => type === 'saw' ? 2 * ph - 1 - blep(ph, dt) : type === 'square' ? (ph < 0.5 ? 1 : -1) + blep(ph, dt) - blep((ph + 0.5) % 1, dt) : 1 - 4 * Math.abs(ph - 0.5);
  function oscFill(d, type, f, gain = 1) { const dt = f / R; let ph = 0; for (let i = 0; i < d.length; i++) { d[i] += gain * wave(type, ph, dt); ph += dt; if (ph >= 1) ph -= 1; } }

  const SMP = {
    kick: buf(0.45, d => {
      let ph = 0;
      for (let i = 0; i < d.length; i++) { const t = i / R, f = t < 0.09 ? 170 * Math.pow(52 / 170, t / 0.09) : 52 * Math.pow(43 / 52, Math.min(1, (t - 0.09) / 0.29)); ph += 2 * Math.PI * f / R; d[i] = Math.sin(ph) * env(i, 0.003, 1, 0.4); }
      const c = new Float32Array(Math.ceil(0.04 * R)); noiseFill(c); biq(c, 'bp', 3500, 0.8);
      for (let i = 0; i < c.length; i++) d[i] += c[i] * env(i, 0.001, 0.3, 0.02);   // the click phone speakers can play
    }),
    snare: buf(0.24, d => {
      noiseFill(d); biq(d, 'bp', 1900, 0.6); let ph = 0;
      for (let i = 0; i < d.length; i++) { const t = i / R, f = 210 * Math.pow(150 / 210, Math.min(1, t / 0.08)); ph = (ph + f / R) % 1; d[i] = d[i] * env(i, 0.002, 0.5, 0.17) + (1 - 4 * Math.abs(ph - 0.5)) * env(i, 0.002, 0.3, 0.08); }
    }),
    clap: buf(0.24, d => {
      noiseFill(d); biq(d, 'bp', 1250, 1.1);
      for (let i = 0; i < d.length; i++) { const t = i / R; d[i] *= t < 0.031 ? 0.55 * Math.pow(0.1 / 0.55, Math.min(1, (t % 0.011) / 0.009)) : 0.55 * Math.pow(1e-4 / 0.55, Math.min(1, (t - 0.031) / 0.17)); }
    }),
    hatC: buf(0.06, d => { noiseFill(d); biq(d, 'hp', 8200, 0.7); for (let i = 0; i < d.length; i++) d[i] *= env(i, 0.001, 0.2, 0.035); }),
    hatO: buf(0.32, d => { noiseFill(d); biq(d, 'hp', 7000, 0.7); for (let i = 0; i < d.length; i++) d[i] *= env(i, 0.001, 0.2, 0.26); }),
    shaker: buf(0.08, d => { noiseFill(d); biq(d, 'bp', 9000, 1.4); for (let i = 0; i < d.length; i++) d[i] *= env(i, 0.01, 0.07, 0.045); }),
    rim: buf(0.07, d => { noiseFill(d); biq(d, 'bp', 2600, 2); for (let i = 0; i < d.length; i++) d[i] *= 0.5; oscFill(d, 'tri', 1650); for (let i = 0; i < d.length; i++) d[i] *= env(i, 0.001, 0.28, 0.05); }),
    crash: buf(1.8, d => { noiseFill(d); biq(d, 'hp', 3800, 0.5); for (let i = 0; i < d.length; i++) d[i] *= env(i, 0.002, 0.2, 1.7); }),
    noise: buf(1, noiseFill),
    crackle: buf(0.01, d => { noiseFill(d); biq(d, 'hp', 2500, 0.5); for (let i = 0; i < d.length; i++) d[i] *= env(i, 0.0005, 0.05, 0.004); }),
  };
  const tones = new Map();
  const tone = (key, len, fill) => { let b = tones.get(key); if (!b) { if (tones.size > 500) tones.clear(); b = buf(len, fill); tones.set(key, b); } return b; };
  function play(b, t, v = 1, dest = bus, sendAmt = 0) {
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; g.gain.value = v;
    s.connect(g); g.connect(dest); if (sendAmt) { const x = ac.createGain(); x.gain.value = sendAmt; g.connect(x); x.connect(verb); }
    s.start(t);
  }
  const pump = t => { sc.gain.setTargetAtTime(0.35, t, 0.004); sc.gain.setTargetAtTime(1, t + 0.05, 0.09); };
  const osc = (type, f, t, end, dest, detune = 0) => { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (detune) o.detune.value = detune; o.connect(dest); o.start(t); o.stop(end); return o; };
  const filt = (type, f, q, dest) => { const x = ac.createBiquadFilter(); x.type = type; x.frequency.value = Math.min(f, NYQ); x.Q.value = q; x.connect(dest); return x; };
  const send = (node, amt) => { const s = ac.createGain(); s.gain.value = amt; node.connect(s); s.connect(verb); };
  const q = f => Math.round(f * 100) / 100;

  const I = {
    kick(t, v = 1) { play(SMP.kick, t, v, drums); pump(t); },
    snare(t, v = 1, dest = drums) { play(SMP.snare, t, v, dest, 0.2); },
    clap(t, v = 1) { play(SMP.clap, t, v, drums, 0.3); },
    hat(t, v = 1, open = false) { play(open ? SMP.hatO : SMP.hatC, t, v, drums); },
    shaker(t, v = 1) { play(SMP.shaker, t, v, drums); },
    rim(t, v = 1, dest = drums) { play(SMP.rim, t, v, dest); },
    crash(t, v = 1) { play(SMP.crash, t, v, drums, 0.4); },
    crackle(t) { play(SMP.crackle, t, 0.4 + Math.random() * 0.8, bus); },
    bass(t, f, dur, v = 1) {   // short synth bass: saw + sub square through a closing filter
      play(tone(`bs${q(f)}:${dur}`, dur + 0.03, d => {
        oscFill(d, 'saw', f); oscFill(d, 'square', f / 2); sweep(d, 2000, 330, Math.min(dur, 0.22), 5);
        for (let i = 0; i < d.length; i++) { const t2 = i / R; d[i] *= (t2 < 0.008 ? t2 / 0.008 * 0.3 : 0.18 + 0.12 * Math.exp(-(t2 - 0.008) / 0.08)) * Math.min(1, Math.max(0, (dur + 0.02 - t2) / 0.02)) * 0.5; }
      }), t, v, sc);
    },
    round(t, f, dur, v = 1) {   // soft round bass for lo-fi
      play(tone(`rd${q(f)}:${dur}`, dur + 0.05, d => {
        let p1 = 0; const p = 2 * Math.PI * f / R;
        for (let i = 0; i < d.length; i++) { p1 += p; d[i] = (Math.sin(p1) + 0.2 * (1 - 4 * Math.abs(((p1 / Math.PI) % 1) - 0.5))) * env(i, 0.01, 0.28, dur); }
      }), t, v, sc);
    },
    sub808(t, f, dur, v = 1, slideTo = 0) {
      const g = ac.createGain(); g.connect(bus);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v * 0.42, t + 0.006); g.gain.setTargetAtTime(0.0001, t + dur * 0.75, dur * 0.12 + 0.04);
      const sh = ac.createWaveShaper(); sh.curve = SAT; sh.connect(g);
      const pre = ac.createGain(); pre.gain.value = 2.2; pre.connect(sh);
      const o = osc('sine', f, t, t + dur + 0.4, pre);
      if (slideTo) { o.frequency.setValueAtTime(f, t + dur * 0.5); o.frequency.exponentialRampToValueAtTime(slideTo, t + dur * 0.5 + 0.09); }
    },
    pad(t, notes, dur, v = 1) {
      const g = ac.createGain(); g.connect(sc); send(g, 0.55);
      const top = v * 0.06, rise = Math.min(0.35, dur * 0.4);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(top, t + rise); g.gain.setValueAtTime(top, t + dur - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.45);
      const lp = filt('lowpass', 1500, 0.4, g);
      for (const n of notes) { osc('sawtooth', mtof(n), t, t + dur + 0.5, lp, -8); osc('sawtooth', mtof(n), t, t + dur + 0.5, lp, 8); }
    },
    keys(t, notes, dur, v = 1) {   // electric-piano chord, strummed a little
      notes.forEach((n, i) => play(tone(`ep${n}:${dur}`, dur + 0.35, d => {
        const f = mtof(n), p = 2 * Math.PI * f / R; let ph = 0;
        for (let k = 0; k < d.length; k++) {
          ph += p; const t2 = k / R, a = t2 < 0.012 ? t2 / 0.012 : t2 < 0.6 ? Math.pow(0.33, (t2 - 0.012) / 0.588) : 0.33 * Math.pow(0.003, Math.min(1, (t2 - 0.6) / Math.max(0.1, dur - 0.3)));
          d[k] = (Math.sin(ph) + 0.25 * (1 - 4 * Math.abs(((ph / Math.PI) % 1) - 0.5))) * a * 0.09;
        }
        biq(d, 'lp', 2400, 0.3);
      }), t + i * 0.014, v, sc, 0.45));
    },
    pluck(t, f, v = 1, dec = 0.22, type = 'square') {
      play(tone(`pl${type}${q(f)}:${dec}`, dec + 0.05, d => {
        oscFill(d, type === 'triangle' ? 'tri' : type === 'sawtooth' ? 'saw' : 'square', f); sweep(d, 4200, 700, dec, 3);
        for (let i = 0; i < d.length; i++) d[i] *= env(i, 0.003, 0.1, dec);
      }), t, v, bus, 0.35);
    },
    stab(t, notes, v = 1) { for (const n of notes) I.pluck(t, mtof(n), v * 0.45, 0.18, 'sawtooth'); },
    bell(t, f, v = 1) {   // FM bell
      play(tone(`bl${q(f)}`, 1.2, d => {
        const wc = 2 * Math.PI * f / R, wm = wc * 3.5;
        for (let i = 0; i < d.length; i++) { const t2 = i / R, beta = 0.63 * Math.pow(0.05, Math.min(1, t2 / 0.6)); d[i] = Math.sin(wc * i + beta * Math.sin(wm * i)) * env(i, 0.002, 0.11, 1.1); }
      }), t, v, bus, 0.5);
    },
    cowbell(t, f, v = 1) {
      play(tone(`cb${q(f)}`, 0.25, d => {
        oscFill(d, 'square', f); oscFill(d, 'square', f * 1.48); biq(d, 'bp', f * 1.25, 1.6);
        for (let i = 0; i < d.length; i++) d[i] *= env(i, 0.001, 0.15, 0.2);
      }), t, v, bus, 0.2);
    },
    riser(t, dur) {
      const g = ac.createGain(); g.connect(post);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.11, t + dur); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08);
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 3; bp.frequency.setValueAtTime(400, t); bp.frequency.exponentialRampToValueAtTime(Math.min(6000, NYQ), t + dur); bp.connect(g);
      const s = ac.createBufferSource(); s.buffer = SMP.noise; s.loop = true;
      s.connect(bp); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.1);
    },
  };

  // ---------- the styles: what each 16th note plays ----------
  const STY = {
    energy(c) {
      const { t, pos, L, plan, bar } = c, fill = bar % 8 === 7 && pos >= 12, fill4 = bar % 4 === 3 && pos >= 14;
      if (pos === 0 && L.p) I.pad(t, c.chord, 2, L.p);
      if (L.k && pos % 4 === 0 && !fill && (L.k >= 1 || pos % 8 === 0)) I.kick(t, L.k >= 1 ? 1 : 0.7);
      if (L.s && (pos === 4 || pos === 12) && !fill) I.clap(t, 0.9);
      if (L.s && fill) I.snare(t, 0.35 + (pos - 12) * 0.15);
      if (L.s && fill4 && !fill) I.clap(t, 0.45);
      if (L.h) { if (pos % 4 === 2) I.hat(t, 0.85 * L.h, true); else if (pos % 2 === 0 || L.x) I.hat(t, (pos % 2 ? 0.35 : 0.6) * L.h); }
      if (L.b && plan.bass[pos]) I.bass(t, mtof(c.bassNote + (plan.bass[pos] === 2 ? 12 : 0)), STEP * 0.9, L.b);
      const a = plan.arp[pos];
      if (L.l && a != null && (L.l >= 1 || pos % 2 === 0)) I.pluck(t, mtof(c.chord[a % 3] + 12 * (1 + Math.floor(a / 3))), L.l >= 1 ? 1 : 0.5);
      if (L.x && pos % 8 === 6) I.rim(t, 0.5);
    },
    trap(c) {
      const { t, pos, L, plan, bar } = c, roll = plan.rolls[bar % 8], K = plan.kick;
      if (pos === 0 && L.p) I.pad(t, c.chord, 2, L.p * 0.7);
      if (L.k && K.includes(pos) && (L.k >= 1 || pos === 0)) {
        I.kick(t, 0.95);
        if (L.b) { const nx = K.find(k => k > pos) ?? 16 + K[0], dur = Math.min(1.5, (nx - pos) * STEP); I.sub808(t, mtof(c.bassNote - 12), dur, L.b, plan.slide && pos === K[K.length - 1] && bar % 2 ? mtof(c.bassNote) : 0); }
      }
      if (L.s && pos === 8) { I.clap(t, 0.9); I.snare(t, 0.45); }
      if (L.s && plan.ghost && pos === 15 && bar % 2) I.snare(t, 0.22);
      if (L.h) {
        if (roll && pos >= roll.from && pos < roll.to && (L.h >= 1)) {
          if (roll.trip) { if (pos === roll.from) for (let i = 0; i < 3; i++) I.hat(t + i * STEP * 4 / 3, (0.4 + i * 0.1) * L.h); }
          else for (let i = 0; i < roll.div; i++) I.hat(t + i * STEP / roll.div, (0.3 + 0.08 * (pos - roll.from) + 0.05 * i) * L.h);
        } else if (pos % 2 === 0 || L.x) I.hat(t, (pos % 4 ? 0.4 : 0.65) * L.h);
        if (pos === 14 && plan.openHat && L.h >= 1) I.hat(t, 0.55, true);
      }
      const md = plan.motif[(bar % 2) * 16 + pos];
      if (L.l >= 1 && md != null) I.bell(t, mtof(c.key + 24 + deg(MIN, md)), 1);
      else if (L.l && md != null && pos % 8 === 0) I.bell(t, mtof(c.key + 24 + deg(MIN, md)), 0.5);
    },
    phonk(c) {
      const { t, pos, L, plan, bar } = c;
      if (L.k && plan.kick.includes(pos) && (L.k >= 1 || pos === 0)) { I.kick(t, 1); if (L.b) I.sub808(t, mtof(c.bassNote - 12), 0.42, L.b * 0.9); }
      if (L.s && (pos === 4 || pos === 12)) { I.snare(t, 0.65); I.clap(t, 0.55); }
      if (L.h && (pos % 2 === 0 || L.x)) I.hat(t, (pos % 4 === 2 ? 0.6 : 0.35) * L.h);
      const cb = (bar % 4 === 3 ? plan.cow2 : plan.cow)[pos];
      if (cb != null && (L.l >= 1 || (L.l && pos % 4 === 0))) I.cowbell(t, mtof(c.key + 24 + deg(PHRYG, cb)), L.l >= 1 ? 1 : 0.5);
      if (pos === 0 && L.p) I.pad(t, c.chord, 2, L.p * 0.5);
    },
    house(c) {
      const { t, pos, L, plan } = c;
      if (L.k && pos % 4 === 0 && (L.k >= 1 || pos % 8 === 0)) I.kick(t, 0.8);
      if (L.s && (pos === 4 || pos === 12)) { I.rim(t, 0.6); if (pos === 12) I.clap(t, 0.4); }
      if (L.h) { if (pos % 4 === 2) I.hat(t, 0.55 * L.h, true); I.shaker(t, (pos % 2 ? 0.6 : 1) * L.h * (L.x ? 1.6 : 1)); }
      if (L.b && pos % 4 === 2) I.bass(t, mtof(c.bassNote), STEP * 1.6, L.b * 0.8);
      if (L.l && plan.stab.includes(pos)) I.stab(t, c.chord.map(n => n + 12), L.l >= 1 ? 1 : 0.5);
      if (pos === 0 && L.p) I.pad(t, c.chord, 2, L.p * 0.6);
    },
    lofi(c) {
      const { t, pos, L, plan, bar } = c, sw = pos % 4 === 2 ? 0.035 : 0, tt = t + sw;
      if (pos === 0 && L.p) I.keys(t, c.chord, 2, L.p);
      if (L.l && plan.comp.includes(pos)) I.keys(tt, c.chord.slice(1), 0.5, L.l * 0.5);
      if (L.k && plan.kick.includes(pos) && (L.k >= 1 || pos === 0)) I.kick(tt, 0.7);
      if (L.s && pos === 8) I.snare(tt, 0.5);
      if (L.h && pos % 2 === 0) I.hat(tt, (pos % 4 ? 0.28 : 0.42) * L.h);
      if (L.b && plan.kick.includes(pos)) I.round(tt, mtof(c.bassNote), 0.5, L.b);
      const md = plan.motif[(bar % 2) * 16 + pos];
      if (L.l >= 1 && md != null) I.pluck(tt, mtof(c.key + 24 + deg(MAJ, md)), 0.7, 0.4, 'triangle');
      if (Math.random() < 0.3) I.crackle(t + Math.random() * STEP);
    },
  };

  // ---------- the clock ----------
  let on = false, sel = 'auto', vol = 0.7, seed = 1, moodAt = () => ({ m: 'rest', pi: 0 });
  let a0 = 0, e0 = 0, next = 0, lastMood = '', lastStyle = '', finaled = false, duckT = 0, duckTimer = 0;
  const plans = new Map();
  const level = () => on ? vol * 0.9 * (ac.currentTime < duckT ? 0.4 : 1) : 0.0001;
  const setOut = tc => out.gain.setTargetAtTime(Math.max(0.0001, level()), ac.currentTime, tc);
  const keyFor = pi => 45 + [0, 3, 5, -2, 2, -4][hash(seed, pi, 7) % 6];
  function styleFor(mo) {
    if (sel !== 'auto') return sel;
    if (mo.sk === 'D') return (seed + mo.pi) % 2 ? 'lofi' : 'house';
    if (mo.pk === 'warm') return 'house';
    if (mo.pk === 'cool') return 'lofi';
    if (mo.pk === 'finisher' || mo.pk === 'challenge') return 'phonk';
    return (seed + mo.pi) % 2 ? 'trap' : 'energy';
  }
  function planFor(style, sec, pi) {
    const k = `${style}|${sec}|${pi}`;
    if (!plans.has(k)) { if (plans.size > 300) plans.clear(); plans.set(k, makePlan(style, rng(hash(seed, sec, pi, style.length * 31 + style.charCodeAt(0))))); }
    return plans.get(k);
  }
  function transition(from, to, t, toEnd, style) {
    lpf.frequency.cancelScheduledValues(t);
    if (to === 'build') { lpf.frequency.setValueAtTime(CUT.rest, t); lpf.frequency.exponentialRampToValueAtTime(Math.min(9000, NYQ), t + Math.max(0.3, toEnd)); I.riser(t, Math.max(0.3, toEnd)); }
    else lpf.frequency.setTargetAtTime(Math.min(NYQ, style === 'lofi' ? Math.min(CUT[to], 6500) : CUT[to]), t, to === 'work' || to === 'burn' ? 0.01 : 0.25);
    if ((to === 'work' || to === 'burn') && (from === 'build' || from === 'rest' || from === 'intro')) I.crash(t, 0.9);
  }
  function finale(t, key) {
    lpf.frequency.cancelScheduledValues(t); lpf.frequency.setTargetAtTime(Math.min(12000, NYQ), t, 0.05);
    I.kick(t, 1); I.crash(t, 1);
    const ch = chordOf(MAJ, key + 15, 0, 4);
    I.pad(t, ch, 2.5, 1);
    ch.forEach((n, i) => I.bell(t + 0.25 * i, mtof(n + 12), 0.8));
  }
  function stepAt(s, t, mo) {
    if (mo.m === 'done') { if (!finaled) { finaled = true; finale(t, keyFor(mo.pi)); } lastMood = 'done'; return; }
    finaled = false;
    let mood = mo.m;
    if ((mood === 'rest' || mood === 'intro') && mo.nextWork && mo.toEnd <= 2.0001) mood = 'build';
    const style = styleFor(mo), pos = s % 16, bar = Math.floor(s / 16);
    if (style !== lastStyle) { trim.gain.setTargetAtTime(TRIM[style] || 1, t, 0.05); lastStyle = style; }
    if (mood !== lastMood) transition(lastMood, mood, t, mo.toEnd, style);
    lastMood = mood;
    const plan = planFor(style, Math.floor(bar / 8), mo.pi);
    const sc7 = style === 'lofi' || style === 'house', scale = style === 'lofi' ? MAJ : MIN, root = keyFor(mo.pi) + (style === 'lofi' ? 3 : 0);
    const d = plan.prog[bar % plan.prog.length];
    let bn = root + deg(scale, d); if (bn > root + 6) bn -= 12;
    const c = { t, pos, bar, L: LAYER[mood], plan, key: root, chord: chordOf(scale, root + 12, d, sc7 ? 4 : 3), bassNote: bn };
    STY[style](c);
    if (mood === 'build') {
      const every = mo.toEnd <= 1.0001 ? 1 : 2, k = 1 - Math.min(1, mo.toEnd / 2);
      if (pos % every === 0) (sc7 ? I.rim(t, 0.25 + 0.4 * k, post) : I.snare(t, 0.25 + 0.6 * k, post));
    }
  }
  function scheduleUntil(until, now) {
    for (;;) {
      const mt = next * STEP, at = a0 + (mt - e0);
      if (at > until) break;
      if (at >= now - 0.004) { try { stepAt(next, Math.max(at, now), moodAt(mt)); } catch (e) { console.warn('music', e); } }
      next++;
    }
  }
  function resync(el) { a0 = ac.currentTime + 0.03; e0 = el; next = Math.ceil(el / STEP - 1e-6); }

  return {
    styleFor,
    begin(o) { seed = (o.seed >>> 0) || 1; moodAt = o.moodAt; plans.clear(); lastMood = ''; lastStyle = ''; finaled = false; },
    set(o) { if (o.style != null) sel = o.style; if (o.vol != null) vol = o.vol; if (sel === 'off') on = false; setOut(0.1); },
    start(el) { if (sel === 'off') return; on = true; resync(el); setOut(0.06); },
    stop(tc = 0.04) { on = false; setOut(tc); },
    pump(el) {
      if (!on) return;
      const now = ac.currentTime;
      if (Math.abs(e0 + (now - a0) - el) > 0.15) resync(el);
      scheduleUntil(now + 0.3, now);
    },
    // Quieter while the coach talks; back up when it stops (or after max seconds, if the end is never reported).
    duck(talking, max = 6) {
      clearTimeout(duckTimer);
      duckT = talking ? ac.currentTime + max : 0; setOut(talking ? 0.04 : 0.3);
      if (talking) duckTimer = setTimeout(() => { duckT = 0; setOut(0.3); }, max * 1000);
    },
    // tests: schedule a stretch of a session into an OfflineAudioContext
    render(from, to) { on = true; a0 = 0; e0 = from; next = Math.ceil(from / STEP - 1e-6); out.gain.value = vol * 0.9; scheduleUntil(to - from, 0); },
  };
}
