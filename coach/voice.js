// Voice practice: records on the phone and measures the sound itself: volume, pace, pitch variety, pauses and hesitations.
// Silence gets "I couldn't hear you", never fake feedback. Optional word count uses the iPhone's own dictation.
export const PROMPTS = [
  'Introduce yourself in 30 seconds: your name, what you’re into, and one fun fact.',
  'Tell the story of the best day you’ve had this year.',
  'Explain how to play your favorite game to someone who has never played it.',
  'Convince me to watch your favorite show or movie.',
  'Describe your perfect weekend, from waking up to going to sleep.',
  'Teach me something you’re good at.',
  'Pretend you’re ordering your favorite meal at a restaurant.',
  'Introduce a friend to a new group of people.',
  'Talk about a time you were nervous and what happened.',
  'Give a one-minute talk on why sleep matters.',
  'What’s something most people don’t know about you?',
  'Tell a funny thing that happened at school.',
  'What would you change about your school, and why?',
  'Pitch an app idea in 45 seconds.',
  'Describe a place you love so I can picture it.',
  'If you could learn any skill instantly, what would it be and why?',
];

let rec = null;
export const canRecord = () => !!(navigator.mediaDevices?.getUserMedia);
export const canDictate = () => !!(window.SpeechRecognition || window.webkitSpeechRecognition);

// Start recording. onLevel(0..1) for the meter. Returns stop() → Promise<{pcm, sr, blob, transcript, dictationFailed}>
export async function startRecording(ac, { onLevel = () => {}, dictate = false } = {}) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  if (ac.state === 'suspended') await ac.resume().catch(() => {});
  const src = ac.createMediaStreamSource(stream);
  const an = ac.createAnalyser(); an.fftSize = 1024; src.connect(an);
  const chunks = [];
  let proc = null;
  if (ac.createScriptProcessor) {
    proc = ac.createScriptProcessor(4096, 1, 1);
    const mute = ac.createGain(); mute.gain.value = 0;
    proc.onaudioprocess = e => { chunks.push(new Float32Array(e.inputBuffer.getChannelData(0))); };
    src.connect(proc); proc.connect(mute); mute.connect(ac.destination);
  }
  let mr = null; const parts = [];
  try { mr = new MediaRecorder(stream); mr.ondataavailable = e => e.data.size && parts.push(e.data); mr.start(); } catch { mr = null; }
  let words = [], recog = null, dictFail = false;
  if (dictate && canDictate()) {
    try {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      recog = new SR(); recog.continuous = true; recog.interimResults = false; recog.lang = 'en-US';
      recog.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) words.push(e.results[i][0].transcript); };
      recog.onerror = () => { dictFail = true; };
      recog.onend = () => { if (rec && !rec.stopping && !dictFail) try { recog.start(); } catch {} };
      recog.start();
    } catch { dictFail = true; }
  }
  const buf = new Float32Array(an.fftSize);
  let raf = 0;
  const meter = () => { an.getFloatTimeDomainData(buf); let s = 0; for (const v of buf) s += v * v; onLevel(Math.min(1, Math.sqrt(s / buf.length) * 6)); raf = requestAnimationFrame(meter); };
  meter();
  const t0 = performance.now();
  rec = { stopping: false };
  const stop = async () => {
    rec.stopping = true;
    cancelAnimationFrame(raf);
    if (recog) { try { recog.stop(); } catch {} await new Promise(r => setTimeout(r, 600)); }
    const blob = mr ? await new Promise(r => { mr.onstop = () => r(new Blob(parts, { type: mr.mimeType || 'audio/mp4' })); try { mr.stop(); } catch { r(null); } }) : null;
    const ended = stream.getAudioTracks().some(t => t.readyState === 'ended');
    stream.getTracks().forEach(t => t.stop());
    try { proc && (proc.onaudioprocess = null, proc.disconnect()); src.disconnect(); } catch {}
    rec = null;
    let pcm = null;
    if (chunks.length) { const n = chunks.reduce((s, c) => s + c.length, 0); pcm = new Float32Array(n); let o = 0; for (const c of chunks) { pcm.set(c, o); o += c.length; } }
    else if (blob) { try { const ab = await blob.arrayBuffer(); pcm = (await ac.decodeAudioData(ab)).getChannelData(0); } catch {} }
    return { pcm, sr: ac.sampleRate, blob, transcript: words.join(' ').trim(), dictationFailed: dictFail || (dictate && ended), secs: (performance.now() - t0) / 1000 };
  };
  return stop;
}

// ---------- analysis ----------
function resample(pcm, sr, to) {
  const r = sr / to, n = Math.floor(pcm.length / r), out = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = Math.floor(i * r), b = Math.min(pcm.length, Math.floor((i + 1) * r)); let s = 0; for (let j = a; j < b; j++) s += pcm[j]; out[i] = s / Math.max(1, b - a); }
  return out;
}
const pct = (a, p) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : 0; };
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
const sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) ** 2))); };
const FILLERS = ['um', 'uh', 'er', 'erm', 'uhm', 'hmm', 'like', 'you know', 'basically', 'literally', 'i mean', 'kinda', 'sort of'];

export function analyzeVoice(pcm, sr, transcript = '') {
  const x = resample(pcm, sr, 16000), R = 16000, hop = 160, win = 400;
  const nF = Math.max(0, Math.floor((x.length - win) / hop));
  const db = new Float32Array(nF);
  for (let i = 0; i < nF; i++) { let s = 0; for (let j = 0; j < win; j++) { const v = x[i * hop + j]; s += v * v; } db[i] = 10 * Math.log10(s / win + 1e-12); }
  const dur = x.length / R;
  const floor = pct([...db], 0.1), thr = Math.max(floor + 12, -58);
  let v = Array.from(db, d => d > thr);
  // close small gaps (< 120 ms), drop tiny islands (< 80 ms)
  const fill = (arr, val, maxLen) => { let i = 0; while (i < arr.length) { if (arr[i] === val) { let j = i; while (j < arr.length && arr[j] === val) j++; if (i > 0 && j < arr.length && j - i < maxLen) for (let k = i; k < j; k++) arr[k] = !val; i = j; } else i++; } };
  fill(v, false, 12); fill(v, true, 8);
  const runs = []; for (let i = 0; i < v.length;) { if (v[i]) { let j = i; while (j < v.length && v[j]) j++; runs.push([i, j]); i = j; } else i++; }
  const speech = runs.reduce((s, [a, b]) => s + (b - a), 0) * hop / R;
  if (speech < 3) return { error: 'quiet', dur, speech };
  const span = (runs[runs.length - 1][1] - runs[0][0]) * hop / R;
  const vdb = []; runs.forEach(([a, b]) => { for (let i = a; i < b; i++) vdb.push(db[i]); });
  const vol = pct(vdb, 0.5), volSd = sd(vdb);
  // trailing off: last 25% of each longer run vs the rest
  let drop = [], dropN = 0;
  runs.forEach(([a, b]) => { if (b - a < 60) return; const cut = Math.floor(b - (b - a) * 0.25); const m1 = mean(Array.from(db.slice(a, cut))), m2 = mean(Array.from(db.slice(cut, b))); drop.push(m1 - m2); dropN++; });
  const trail = dropN >= 2 ? mean(drop) : 0;
  // pauses inside the talk
  const gaps = []; for (let i = 1; i < runs.length; i++) gaps.push((runs[i][0] - runs[i - 1][1]) * hop / R);
  const longP = gaps.filter(g => g > 1.6).length, natural = gaps.filter(g => g >= 0.25 && g <= 1.6).length;
  // pitch at 8 kHz, autocorrelation
  const y = resample(x, R, 8000), pw = 320, f0 = [], f0At = [];
  for (let i = 0; i < nF; i += 2) {
    if (!v[i] || db[i] < thr + 6) continue;
    const st = Math.floor(i * hop / 2); if (st + pw + 115 >= y.length) break;
    let e0 = 0; for (let j = 0; j < pw; j++) e0 += y[st + j] * y[st + j];
    let best = 0, bl = 0;
    for (let lag = 20; lag <= 114; lag++) { let c = 0, e1 = 0; for (let j = 0; j < pw; j++) { c += y[st + j] * y[st + j + lag]; e1 += y[st + j + lag] * y[st + j + lag]; } const n = c / Math.sqrt(e0 * e1 + 1e-12); if (n > best) { best = n; bl = lag; } }
    if (best > 0.5 && bl > 20 && bl < 114) { f0.push(8000 / bl); f0At.push(i); }
  }
  let expr = null, f0med = null;
  if (f0.length > 20) {
    f0med = pct(f0, 0.5);
    const stv = f0.map(fq => 12 * Math.log2(fq / f0med)).filter(s => Math.abs(s) < 10);
    expr = sd(stv);
  }
  // syllables: peaks in the smoothed loudness
  const sm = Array.from(db, (_, i) => { let s = 0, n = 0; for (let k = -3; k <= 3; k++) if (db[i + k] != null) { s += db[i + k]; n++; } return s / n; });
  let syl = 0, lastPk = -99;
  for (let i = 2; i < sm.length - 2; i++) {
    if (!v[i] || sm[i] < sm[i - 1] || sm[i] < sm[i + 1]) continue;
    let lmin = sm[i], rmin = sm[i]; for (let k = 1; k <= 15 && i - k >= 0; k++) lmin = Math.min(lmin, sm[i - k]); for (let k = 1; k <= 15 && i + k < sm.length; k++) rmin = Math.min(rmin, sm[i + k]);
    if (sm[i] - Math.max(lmin, rmin) >= 3 && i - lastPk >= 12) { syl++; lastPk = i; }
  }
  // hesitations: long, flat, steady voiced bits (um / uh)
  let hes = 0;
  runs.forEach(([a, b]) => {
    if ((b - a) * hop / R < 0.32 || (b - a) * hop / R > 1.4) return;
    // judge the steady middle, not the fade in and out
    const a2 = a + Math.floor((b - a) * 0.2), b2 = b - Math.floor((b - a) * 0.2);
    const fs = f0.filter((_, k) => f0At[k] >= a2 && f0At[k] < b2);
    if (fs.length < 5) return;
    const m = pct(fs, 0.5), s1 = sd(fs.map(q => 12 * Math.log2(q / m))), s2 = sd(Array.from(db.slice(a2, b2)));
    if (s1 < 0.6 && s2 < 2.5) hes++;
  });
  const words = transcript ? transcript.toLowerCase().replace(/[^a-z' ]/g, ' ').split(/\s+/).filter(Boolean) : [];
  const text = ' ' + words.join(' ') + ' ';
  const fillers = {}; let fillerN = 0;
  for (const fw of FILLERS) { const m = text.split(' ' + fw + ' ').length - 1; if (m) { fillers[fw] = m; fillerN += m; } }
  const min = Math.max(5 / 60, span / 60);   // minutes of talk (a 5-second floor keeps tiny clips sane)
  const wpm = words.length >= 8 ? Math.round(words.length / min) : Math.round(syl / 1.45 / min);
  const wpmFrom = words.length >= 8 ? 'words' : 'estimate';

  // scores
  const sc = {};
  sc.volume = vol < -42 ? 5 : vol < -36 ? 7 : vol > -10 ? 7 : 9.2;
  if (trail > 6) sc.volume -= 1;
  sc.pace = wpm >= 120 && wpm <= 165 ? 9.2 : (wpm >= 105 && wpm < 120) || (wpm > 165 && wpm <= 185) ? 7.6 : 6;
  sc.expr = expr == null ? null : expr < 1.6 ? 5.5 : expr < 2.4 ? 7.2 : expr <= 5.5 ? 9.2 : 8.2;
  const perMin = n => n / Math.max(0.5, min);   // per-minute rates over at least 30 s, so one “um” in a short clip isn’t punished
  let flow = 9.5 - Math.max(0, perMin(longP) - 1) * 0.8 - Math.max(0, perMin(hes) - 2) * 0.6 - Math.max(0, perMin(fillerN) - 3) * 0.5;
  sc.flow = Math.round(Math.max(4, Math.min(10, flow)) * 10) / 10;
  const parts = Object.values(sc).filter(s => s != null);
  const score = Math.round(mean(parts) * 10) / 10;

  const tips = [];
  if (sc.pace < 8) tips.push(wpm > 165 ? 'Slow down a little: pause at every comma and full stop. Fast talking sounds nervous; a steady pace sounds sure of itself.' : 'Pick up the pace a bit: think in full sentences and cut the long gaps between them.');
  if (sc.expr != null && sc.expr < 8) tips.push('Add some music to your voice: go up on questions and hit the most important word in each sentence. Drill: say “I didn’t say he took it” six times, stressing a different word each time.');
  if (sc.volume < 8) tips.push(trail > 6 ? 'Your volume drops at the ends of sentences. Keep it strong right to the last word.' : 'Speak up: talk from your chest and aim your voice at the back of the room. Drill: count to 10, getting louder each number.');
  if (sc.flow < 8) tips.push(fillerN || hes ? 'Swap “um” and “uh” for a short silent pause. A pause sounds confident; a filler sounds unsure.' : 'If you lose your place, say “So, the main thing is…” and keep going instead of stopping.');
  if (!tips.length) tips.push('Strong delivery. Next level: try a harder prompt, or say the same story to a friend for real.');
  const good = [];
  if (sc.pace >= 9) good.push('Great pace: easy to follow.');
  if (sc.expr != null && sc.expr >= 9) good.push('Expressive voice: you sound interested in what you’re saying.');
  if (sc.volume >= 9) good.push('Clear, strong volume.');
  if (sc.flow >= 9) good.push('Smooth flow with natural pauses.');

  return { score, dur, speech, span, vol: Math.round(vol), trail: Math.round(trail * 10) / 10, wpm, wpmFrom, expr: expr == null ? null : Math.round(expr * 10) / 10, f0: f0med && Math.round(f0med),
    longP, natural, hes, fillers, fillerN, words: words.length, sc, tips, good };
}
