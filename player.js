// Full follow-along session player: an animated coach in sync with every rep, hold and rest, with voice and beeps.
// Circuits run back to back with short switches; "How was that round?" changes the remaining rounds straight away.
import { MOVES } from './moves.js';
import { timeline, doseText } from './program.js';
import { ls, KEYS } from './db.js';
import { openExercise } from './exsheet.js';
import { createMusic, STYLES } from './music.js';
import { V, REST_TIPS, pick } from './lines.js';

const $ = id => document.getElementById(id);
const fmt = s => { s = Math.max(0, Math.ceil(s)); return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : String(s); };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const settings = () => ({ voice: true, beeps: true, music: 'auto', musicVol: 0.7, ...(ls.get(KEYS.settings, {}) || {}) });

// ---------- audio ----------
let ac = null, mus = null;
// iPhone: let the music play even with the silent switch on; back to normal when the player closes.
function audioSession(on) { try { if (navigator.audioSession) navigator.audioSession.type = on ? 'playback' : 'auto'; } catch {} }
function beep(f, len = 0.1, at = 0, vol = 0.22) {
  if (!settings().beeps || !ac) return;
  try {
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len + 0.03);
  } catch {}
}
function say(text, interrupt = true) {
  if (!settings().voice || !text || !window.speechSynthesis) return;
  try {
    if (interrupt) speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.rate = 1.08; u.lang = 'en-US';
    if (mus) { u.onstart = () => mus.duck(true, 1 + text.length * 0.08); u.onend = u.onerror = () => mus.duck(false); }
    speechSynthesis.speak(u);
  } catch {}
}
let lock = null;
async function wake(on) {
  try {
    if (on && !lock && navigator.wakeLock && document.visibilityState === 'visible') { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); }
    if (!on && lock) { await lock.release(); lock = null; }
  } catch { lock = null; }
}

// ---------- player ----------
let P = null;
const PHASE_WORD = { up: 'Up', top: 'Squeeze', down: 'Down', bottom: '' };

export function openPlayer(session, { onFinish, onPain, preview = false, records = {} } = {}) {
  const dlg = $('pl');
  if (P?.raf) cancelAnimationFrame(P.raf);
  try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume?.(); } catch { ac = null; }
  try { if (ac && !mus) mus = createMusic(ac); } catch { mus = null; }
  try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch {}
  const tl = timeline(session);
  P = { session, tl, el: 0, seg: -1, playing: false, raf: 0, last: 0, done: false, onFinish, onPain, preview, rpe: {}, live: {}, painSaved: new Set(), tipT: 0, tipI: 0, said: new Set(),
    rec: { ...records }, reps: {}, newRec: new Set(), cueRep: -9 };
  const set = settings();
  if (mus) { mus.begin({ seed: (Math.random() * 2 ** 31) | 0, moodAt }); mus.set({ style: set.music, vol: set.musicVol }); }
  audioSession(set.music !== 'off');
  $('pl-title').textContent = session.name;
  $('pl-rpe').hidden = true; $('pl-done').hidden = true;
  syncOpts();
  if (!dlg.open) { dlg.showModal ? dlg.showModal() : dlg.setAttribute('open', ''); }
  document.body.classList.add('pl-open');
  draw(true);
  play(true);
}

function locate(t) {
  const S = P.tl.segs;
  let lo = 0, hi = S.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (S[mid].t0 <= t) lo = mid; else hi = mid - 1; }
  return lo;
}
const blockOf = s => P.session.blocks[s.bi];
// What the music should do at time t: work, a short gap, a rest, an intro, or the end.
function moodAt(t) {
  if (!P) return { m: 'done', pi: 0 };
  const S = P.tl.segs;
  if (t >= P.tl.total - 1e-6) return { m: 'done', pi: blockOf(S[S.length - 1]).part || 0 };
  const i = locate(t), s = S[i], b = blockOf(s), nx = S[i + 1];
  const m = s.kind === 'done' ? 'done' : s.kind === 'intro' ? 'intro' : s.kind === 'switch' ? 'gap'
    : s.kind === 'rest' ? (s.why === 'gap' || s.dur <= 4 ? 'gap' : 'rest') : b.target ? 'burn' : 'work';
  return { m, toEnd: s.t0 + s.dur - t, nextWork: !!nx && !['rest', 'intro', 'switch', 'done'].includes(nx.kind), pi: b.part ?? 0, pk: P.session.parts?.[b.part]?.kind || 'set', sk: P.session.type };
}
const num = r => NUM[r] || String(r);
const shortCue = m => pick('cue:' + m.name, tipsOf(m).filter(x => x.length <= 46)) || pick('praise', V.praise);
const partOf = b => P.session.parts?.[b.part];
const roundTxt = b => b.rounds > 1 ? `Round ${b.round} of ${b.rounds}` : '';
const tipsOf = m => [...new Set([...(m.cues || []), ...(m.form?.points || [])])];

function stateFor(s, k, t, forBlock) {
  // animation state for the segment
  const m = MOVES[forBlock.id];
  let u = 0, ph = s.kind;
  if (s.kind === 'up') u = k; else if (s.kind === 'top') u = 1; else if (s.kind === 'down') u = 1 - k; else if (s.kind === 'bottom') u = 0;
  else if (s.kind === 'in') u = k; else if (s.kind === 'hold') u = 1; else if (s.kind === 'out') u = 1 - k;
  else if (s.kind === 'intro' || s.kind === 'rest') {
    // demo: a preview of the move at its own beat
    if (m.kind === 'reps') { const T = Math.max(2, (forBlock.tempo || m.tempo || [1, 1, 2, 0]).reduce((a, x) => a + x, 0) + 0.6), c = (t % T) / T; u = c < 0.3 ? c / 0.3 : c < 0.45 ? 1 : c < 0.9 ? 1 - (c - 0.45) / 0.45 : 0; ph = c < 0.3 ? 'up' : c < 0.45 ? 'top' : 'down'; }
    else if (m.kind === 'hold') { const c = (t % 6) / 6; u = c < 0.25 ? c / 0.25 : c < 0.8 ? 1 : 1 - (c - 0.8) / 0.2; ph = c >= 0.25 && c < 0.8 ? 'hold' : 'in'; }
    else ph = 'flow';
  } else if (s.kind === 'switch') u = 0;
  return { u: Math.max(0, Math.min(1, u)), ph, t, k, side: s.side || 1, rep: (s.rep || 1) - 1, hard: s.kind === 'hold' || s.kind === 'top' };
}

function draw(force) {
  const tl = P.tl, done = P.el >= tl.total;
  const i = done ? tl.segs.length - 1 : locate(P.el), s = tl.segs[i], k = done ? 1 : Math.min(1, (P.el - s.t0) / s.dur), left = s.t0 + s.dur - P.el;
  const b = blockOf(s), showB = s.kind === 'rest' && s.toNext != null ? P.session.blocks[s.toNext] : b, m = MOVES[showB.id];
  const tLocal = P.el - s.t0;
  const st = stateFor(s, k, s.kind === 'flow' ? tLocal : P.el, showB);
  // stage
  if (P.vb !== m.vb) { $('pl-svg').setAttribute('viewBox', m.vb); P.vb = m.vb; $('pl-stage').classList.toggle('close', !!m.close); }
  $('pl-svg').innerHTML = m.draw(st);
  $('pl-svg').setAttribute('aria-label', `Animation: ${m.name}`);
  // overall progress
  $('pl-prog').style.width = `${(P.el / tl.total * 100).toFixed(2)}%`;
  if (P.playing && mus) mus.pump(P.el);
  const working = !done && !['rest', 'intro', 'switch', 'done'].includes(s.kind);
  $('pl').style.setProperty('--beat', working && P.playing && settings().music !== 'off' ? ((1 - (P.el * 2) % 1) ** 4).toFixed(3) : '0');
  $('pl-left').textContent = `${fmt(tl.total - P.el)} left`;
  const changed = i !== P.seg || force;
  if (changed) enter(i, s, b);
  // counter
  let big = '', unit = '';
  if (s.kind === 'up' || s.kind === 'top' || s.kind === 'down' || s.kind === 'bottom') { big = String(s.rep); unit = b.target ? (s.rep <= b.target ? `of ${b.target}` : b.challenge && P.rec[b.id] ? 'new best' : 'bonus') : `of ${b.n}`; }
  else if (s.count) { big = fmt(left); unit = s.kind === 'rest' ? (s.why === 'gap' ? 'switch' : 'rest') : 'sec'; }
  else if (s.kind === 'intro') { big = fmt(left); unit = 'get set'; }
  else if (s.kind === 'switch') { big = fmt(left); unit = 'switch'; }
  $('pl-big').textContent = big; $('pl-unit').textContent = unit;
  // phase ring (time within the current phase)
  $('pl-ph').style.setProperty('--p', (s.kind === 'intro' || s.kind === 'rest' ? 0 : k).toFixed(3));
  // countdown beeps at the end of holds, rests and intros
  if ((s.count || s.kind === 'intro' || s.kind === 'switch') && s.dur >= 3) {
    const sec = Math.ceil(left);
    if (sec <= 3 && sec >= 1 && !P.said.has(`${i}:${sec}`)) { P.said.add(`${i}:${sec}`); beep(sec === 1 ? 660 : 520, 0.09); }
    if (s.kind === 'hold' && s.dur >= 15 && sec === 10 && !P.said.has(`${i}:ten`)) { P.said.add(`${i}:ten`); say(pick('ten', V.ten), false); }
    if (s.kind === 'hold' && s.dur >= 30 && Math.abs(left - s.dur / 2) < 0.5 && !P.said.has(`${i}:half`)) { P.said.add(`${i}:half`); say(pick('halfHold', V.halfHold), false); }
    if (s.kind === 'rest' && s.why !== 'gap' && s.dur >= 10 && sec === 5 && !P.said.has(`${i}:ready`)) { P.said.add(`${i}:ready`); say(pick('getSet', V.getSet), false); }
  }
  // rotate form tips
  if (P.el - P.tipT > 6 && (s.kind !== 'rest' && s.kind !== 'intro')) { P.tipT = P.el; P.tipI++; const c = tipsOf(MOVES[b.id]); $('pl-tip').textContent = c[P.tipI % c.length]; }
  if (done && !P.done) finish();
}

function enter(i, s, b) {
  const prev = P.tl.segs[P.seg];
  P.seg = i;
  const m = MOVES[b.id], part = partOf(b);
  const rt = roundTxt(b);
  const showRpe = s.kind === 'rest' && s.rpe && !P.preview;
  $('pl-rpe').hidden = !showRpe;
  $('pl').classList.toggle('tight', showRpe);
  if (showRpe) {
    $('pl-rpe-q').textContent = s.why === 'round' ? 'How was that round?' : `How was the ${(part?.name || m.name).toLowerCase()}?`;
    $('pl-rpe').querySelectorAll('button').forEach(x => x.classList.toggle('on', P.rpe[b.part] === x.dataset.r));
    $('pl-rpe-n').textContent = s.why === 'round' ? 'Easy: +3 reps on the next rounds. Too hard: 3 fewer.' : 'This sets next time\'s dose.';
  }
  $('pl-done').hidden = true;
  $('pl-stage').dataset.kind = s.kind;
  if (s.kind === 'intro') {
    $('pl-name').textContent = m.name;
    $('pl-sub').textContent = [part && part.moves?.length > 1 ? `${part.name}${b.rounds > 1 ? ` · ${b.rounds} rounds` : ''}` : rt, doseText(b, { tempo: false }), ...(b.notes || [])].filter(Boolean).join(' · ');
    $('pl-cue').textContent = b.challenge ? `Record attempt: ${P.rec[b.id] ? `beat ${P.rec[b.id]}` : `hit ${b.target}, then set your first record`}. Same beat. Stop at your last smooth rep.` : m.setup;
    $('pl-tip').textContent = m.cues[0]; P.tipT = P.el; P.tipI = 0;
    $('pl-next').textContent = '';
    const recTo = b.challenge && P.rec[b.id] ? ' ' + pick('recordTo', V.recordTo(P.rec[b.id])) : '';
    say(`${s.bi === 0 && !P.preview ? pick('start', V.start) + ' ' : s.bi === 0 ? '' : pick('nx', ['Next.', 'Up next.', 'Now.', 'Next move.']) + ' '}${m.name}. ${m.form?.voice || m.setup}${recTo}`); beep(740, 0.12);
  } else if (s.kind === 'rest') {
    const nb = P.session.blocks[s.toNext], nm = MOVES[nb.id], npart = partOf(nb), burnNext = nb.target > 0;
    if (s.why === 'round') {
      $('pl-name').textContent = `Rest · round ${nb.round} of ${nb.rounds} next`;
      $('pl-sub').textContent = part?.name || '';
      $('pl-cue').textContent = burnNext ? `Last round is a burnout: hit ${nb.target}, then keep going only while every rep is smooth.` : pick('restDo', V.restDo);
      say(burnNext ? pick('restBurn', V.restBurn(Math.round(s.dur))) : pick('rest', V.rest(Math.round(s.dur))));
    } else if (s.why === 'gap') {
      $('pl-name').textContent = `Next: ${nm.name}`;
      $('pl-sub').textContent = [npart?.name, roundTxt(nb)].filter(Boolean).join(' · ');
      $('pl-cue').textContent = burnNext ? `Burnout: ${nb.target} reps, then keep going while every rep is smooth. Stop at the first shaky one.` : (nm.form?.voice || nm.setup);
      say(burnNext ? pick('burnout', V.burnout(nm.name)) : pick('next', V.next(nm.name)));
    } else {
      $('pl-name').textContent = `Next: ${npart?.name || nm.name}`;
      $('pl-sub').textContent = npart && npart.name !== nm.name ? `Starts with ${nm.name.toLowerCase()}` : '';
      $('pl-cue').textContent = s.rpe ? `${part?.name || 'That part'} done. Rate it, then get set.` : 'Get set for the next part.';
      say(`${s.rpe && part?.name ? pick('partDone', V.partDone(part.name)) + ' ' : ''}${pick('next', V.next(npart?.name || nm.name))}`);
    }
    // round rests: a tip worth reading; short switches: the next move's first cue
    $('pl-tip').textContent = s.why === 'gap' ? nm.cues[0] : pick('tip', REST_TIPS);
    $('pl-next').textContent = s.why === 'round' ? `Next: ${nm.name}` : '';
    beep(440, 0.16);
  } else if (s.kind === 'switch') {
    $('pl-name').textContent = m.name; $('pl-sub').textContent = [part && part.moves?.length > 1 ? part.name : '', rt].filter(Boolean).join(' · ');
    $('pl-cue').textContent = m.switch >= 5 ? 'Switch sides: roll over, head off the edge' : 'Switch sides'; say(pick('switch', V.switchSides)); beep(600, 0.12);
  } else if (s.kind === 'done') {
    $('pl-cue').textContent = 'Done!';
  } else {
    $('pl-name').textContent = m.name;
    $('pl-sub').textContent = [b.challenge ? 'Record attempt' : b.target ? 'Burnout' : part && part.moves?.length > 1 ? part.name : '', rt, s.sideTxt].filter(Boolean).join(' · ') || (b.notes || []).join(' · ');
    const pastTarget = b.target && s.rep > b.target;
    const cue = s.kind === 'flow' ? m.cues[0] : s.kind === 'in' ? 'Build up the effort' : s.kind === 'hold' ? (b.gentle ? 'Hold, about half effort' : 'Hold. Breathe') : s.kind === 'out' ? 'Relax' : (m.phase?.[s.kind] ?? PHASE_WORD[s.kind]);
    if (cue) $('pl-cue').textContent = pastTarget && s.kind === 'up' ? (b.challenge && P.rec[b.id] ? 'New best! Keep going only while every rep is smooth' : 'Past the target: keep going while every rep is smooth') : cue;
    if (b.target && s.rep > b.target) { $('pl-done').hidden = false; $('pl').classList.add('tight'); }
    if (s.kind === 'up') {
      const fast = b.tempo && b.tempo.reduce((a, x) => a + x, 0) < 1.6;
      const line = repLine(b, s, m, fast, prev);
      if (line) say(line);
      beep(660, 0.08);
    } else if (s.kind === 'top') beep(880, 0.06, 0, 0.12);
    else if (s.kind === 'down') { beep(520, 0.08, 0, 0.14); if (b.target && !P.preview) P.reps[b.id] = Math.max(P.reps[b.id] || 0, s.rep); }
    else if (s.kind === 'hold') { say(`${s.sideTxt ? s.sideTxt + '. ' : ''}${pick('hold', V.hold(s.dur))}`); beep(880, 0.1); }
    else if (s.kind === 'flow') { say(b.intro ? m.cues[0] : `${m.name}. ${m.cues[0]}`); beep(740, 0.1); }
    // what's next, shown under the cue
    const nb = P.session.blocks[s.bi + 1];
    $('pl-next').textContent = nb ? `Then: ${MOVES[nb.id].name}${nb.round > 1 && nb.id !== b.id ? ` · round ${nb.round}` : ''}` : 'Last one';
  }
}

// The rep count, with the coach's variety: most reps are counted, some get a form cue or a word of praise,
// and the start, the halfway mark, the last three, the target and a new record all get their own lines.
function repLine(b, s, m, fast, prev) {
  const r = s.rep, n = b.target || b.n;
  if (r === 1 && (!prev || prev.kind !== 'bottom')) return `${s.sideTxt ? s.sideTxt + '. ' : ''}${b.round > 1 ? pick('round', V.round(b.round)) : pick('go', V.go)}`;
  if (b.challenge && P.rec[b.id] && r === P.rec[b.id] + 1 && !P.newRec.has(b.id)) { P.newRec.add(b.id); return pick('record', V.record(r)); }
  if (b.target && r === b.target + 1) return pick('target', V.target);
  if (b.target && r > b.target) return num(r);
  if (b.target && r === b.target - 2) return b.challenge && P.rec[b.id] ? pick('toTie', ['Three to tie your record.', 'Three more to your record.']) : pick('toTarget', ['Three to the target.', 'Three more to the target. Then keep going.']);
  if (b.target && r === b.target && b.challenge && P.rec[b.id]) return pick('tie', [`${r}. That ties your record. Keep going.`, `${r}. Your record. One more beats it.`]);
  if (b.target) return r > 3 && r - P.cueRep > 3 && Math.random() < 0.2 ? (P.cueRep = r, shortCue(m)) : num(r);
  if (fast) return r % 5 === 0 ? num(r) : '';
  if (n >= 8 && r === n) return pick('last', V.last);
  if (n >= 8 && r === n - 2) return pick('three', V.three);
  if (n >= 12 && r === Math.ceil(n / 2)) return pick('half', V.half);
  if (r > 3 && r < n - 3 && r - P.cueRep > 3 && Math.random() < 0.25) { P.cueRep = r; return Math.random() < 0.6 ? shortCue(m) : pick('praise', V.praise); }
  return num(r);
}

// "How was that round?" Easy adds 3 reps (5 s on holds) to the rest of this circuit, Too hard takes them off.
function liveAdjust(pi, round, r) {
  const d = r === 'easy' ? 1 : r === 'hard' ? -1 : 0, prev = P.live[pi] || 0;
  P.live[pi] = d;
  const delta = d - prev;
  let any = false;
  if (delta) for (const b of P.session.blocks) {
    if (b.part !== pi || b.round <= round) continue;
    const m = MOVES[b.id], step = m.kind === 'hold' ? 5 : m.kind === 'reps' ? 3 : 0;
    if (!step) continue;
    const lo = m.kind === 'hold' ? 8 : 5, hi = m.kind === 'hold' ? 75 : 40;
    if (b.target) { b.target = clamp(b.target + delta * step, lo, hi); b.n = b.target + 10; } else b.n = clamp(b.n + delta * step, lo, hi);
    any = true;
  }
  if (any) P.tl = timeline(P.session);
  $('pl-rpe-n').textContent = d > 0 ? 'Next rounds: +3 reps, holds +5 s.' : d < 0 ? 'Next rounds: 3 fewer reps, holds 5 s shorter.' : 'Next rounds as planned.';
  if (d) say(d > 0 ? 'Adding three reps.' : 'Taking three off.', false);
}

function finish() {
  P.done = true; P.playing = false; wake(false);
  $('pl-rpe').hidden = true; $('pl-done').hidden = true; $('pl').classList.remove('tight');
  beep(660, 0.12); beep(990, 0.25, 0.15);
  mus?.stop(1.2);
  const recs = P.preview ? [] : Object.entries(P.reps).filter(([id, n]) => P.session.blocks.some(b => b.challenge && b.id === id) && n > (P.rec[id] || 0));
  say(`${pick('finish', V.finish)}${recs.length ? ` New record: ${recs.map(([id, n]) => `${n} ${MOVES[id].name.toLowerCase()}`).join(', ')}.` : ''}`);
  $('pl-name').textContent = 'Session complete';
  $('pl-sub').textContent = `${P.session.name} · ${Math.round(P.tl.total / 60)} min`;
  $('pl-cue').textContent = P.preview ? 'Nice. That\'s the move.' : recs.length ? `New record: ${recs.map(([id, n]) => `${n} ${MOVES[id].name.toLowerCase()}`).join(', ')}! Saved to your log.` : 'Saved to your log. Drink some water.';
  $('pl-tip').textContent = ''; $('pl-next').textContent = '';
  $('pl-big').textContent = '✓'; $('pl-unit').textContent = 'done';
  $('pl-play').textContent = P.preview ? 'Again' : 'Close';
  if (!P.preview) {
    const rpe = Object.fromEntries(Object.entries(P.rpe).filter(([pi]) => !P.painSaved.has(Number(pi))));
    P.onFinish?.({ secs: Math.round(P.tl.total), rpe, reps: { ...P.reps } });
  }
}

function tick(now) {
  if (!P) return;
  if (P.playing) P.el = Math.min(P.tl.total, P.el + Math.min(0.25, (now - P.last) / 1000));
  P.last = now;
  draw(false);
  P.raf = P.playing ? requestAnimationFrame(tick) : 0;
}
function play(on) {
  if (!P) return;
  if (P.done) { if (P.preview) { P.el = 0; P.seg = -1; P.done = false; P.said.clear(); } else { close(); return; } }
  P.playing = on;
  $('pl-play').textContent = on ? 'Pause' : 'Resume';
  $('pl-play').setAttribute('aria-label', on ? 'Pause' : 'Resume');
  $('pl').classList.toggle('paused', !on);
  wake(on);
  if (on) { try { ac?.resume?.(); } catch {} mus?.start(P.el); } else mus?.stop();
  if (!on) { try { speechSynthesis.cancel(); } catch {} }
  if (on && !P.raf) { P.last = performance.now(); P.raf = requestAnimationFrame(tick); }
}
function jump(dir) {
  if (!P) return;
  const S = P.tl.segs, i = locate(P.el);
  let j = i;
  if (dir > 0) { j = i + 1; while (j < S.length - 1 && S[j].kind !== 'intro' && S[j].kind !== 'rest' && !(S[j].kind === 'up' && S[j].rep === 1) && S[j].kind !== 'in' && S[j].kind !== 'flow') j++; }
  else { j = P.el - S[i].t0 > 2 ? i : i - 1; while (j > 0 && S[j].kind !== 'intro' && !(S[j].kind === 'up' && S[j].rep === 1) && S[j].kind !== 'in' && S[j].kind !== 'flow') j--; }
  j = Math.max(0, Math.min(S.length - 1, j));
  P.el = S[j].t0 + 0.001; P.seg = -1; P.done = false;
  draw(true);
}
function close() {
  const dlg = $('pl');
  if (P?.raf) cancelAnimationFrame(P.raf);
  P = null; wake(false); mus?.stop(); audioSession(false);
  try { speechSynthesis.cancel(); } catch {}
  document.body.classList.remove('pl-open'); dlg.classList.remove('tight');
  if (dlg.open) dlg.close ? dlg.close() : dlg.removeAttribute('open');
}
function syncOpts() {
  const s = settings();
  $('pl-voice').setAttribute('aria-pressed', String(s.voice)); $('pl-voice').textContent = s.voice ? 'Voice on' : 'Voice off';
  $('pl-beep').setAttribute('aria-pressed', String(s.beeps)); $('pl-beep').textContent = s.beeps ? 'Beeps on' : 'Beeps off';
  const mname = (STYLES.find(x => x[0] === s.music) || STYLES[0])[1];
  $('pl-music').setAttribute('aria-pressed', String(s.music !== 'off')); $('pl-music').textContent = s.music === 'off' ? 'Music off' : `♪ ${mname}`;
  $('pl-music').setAttribute('aria-label', `Music: ${mname}. Tap to change`);
}
// Music button: Auto mix → Energy → Trap → Phonk → Chill house → Lo-fi → Off → Auto mix
export function nextMusic() {
  const s = settings(), i = STYLES.findIndex(x => x[0] === s.music);
  s.music = STYLES[(i + 1) % STYLES.length][0]; ls.set(KEYS.settings, s);
  if (mus) { mus.set({ style: s.music }); if (P?.playing && s.music !== 'off') mus.start(P.el); }
  audioSession(!!P && s.music !== 'off');
  syncOpts();
  return s.music;
}
export function setMusicVolume(v) { const s = settings(); s.musicVol = v; ls.set(KEYS.settings, s); mus?.set({ vol: v }); }

export function initPlayer() {
  const dlg = $('pl');
  $('pl-x').addEventListener('click', () => {
    if (P && !P.done && !P.preview && P.el > 60) { if (!confirm('Stop this session? It won\'t be saved.')) return; }
    close();
  });
  dlg.addEventListener('cancel', e => { e.preventDefault(); $('pl-x').click(); });
  $('pl-play').addEventListener('click', () => play(!P?.playing));
  $('pl-back').addEventListener('click', () => jump(-1));
  $('pl-skip').addEventListener('click', () => jump(1));
  $('pl-done').addEventListener('click', () => jump(1));
  $('pl-form').addEventListener('click', () => {
    if (!P) return;
    const s = P.tl.segs[locate(P.el)], b = s.kind === 'rest' && s.toNext != null ? P.session.blocks[s.toNext] : blockOf(s);
    const was = P.playing && !P.done;
    play(false);
    openExercise(b.id, { dose: doseText(b), onClose: () => { if (was && P && !P.done) play(true); } });
  });
  $('pl-voice').addEventListener('click', () => { const s = settings(); s.voice = !s.voice; ls.set(KEYS.settings, s); if (!s.voice) try { speechSynthesis.cancel(); } catch {} syncOpts(); });
  $('pl-beep').addEventListener('click', () => { const s = settings(); s.beeps = !s.beeps; ls.set(KEYS.settings, s); syncOpts(); });
  $('pl-music').addEventListener('click', nextMusic);
  $('pl-rpe').addEventListener('click', e => {
    const btn = e.target.closest('[data-r]'); if (!btn || !P) return;
    const s = P.tl.segs[locate(P.el)]; if (s.kind !== 'rest' || !s.rpe) return;
    const b = blockOf(s), r = btn.dataset.r;
    P.rpe[b.part] = r;
    $('pl-rpe').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === btn));
    if (r === 'pain') {
      if (!P.painSaved.has(b.part)) { P.painSaved.add(b.part); P.onPain?.(b.part); }
      play(false);
      $('pl-cue').textContent = 'Stopped. Sharp pain isn\'t normal training burn. Skip any move that hurts; next time it\'s made easier. If it keeps hurting, or you feel dizzy, tingly or get a headache, stop training and tell a parent or doctor.';
      $('pl-rpe-n').textContent = 'Saved: these moves get easier next time.';
      return;
    }
    if (s.why === 'round') liveAdjust(b.part, b.round, r);
    else $('pl-rpe-n').textContent = r === 'easy' ? 'Saved: more reps next time.' : r === 'hard' ? 'Saved: a few fewer reps next time.' : 'Saved: a small step up next time.';
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && P?.playing) play(false); });
}
