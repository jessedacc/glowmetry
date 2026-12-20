// Full follow-along session player: an animated coach in sync with every rep, hold and rest, with voice and beeps.
// Circuits run back to back with short switches; "How was that round?" changes the remaining rounds straight away.
import { MOVES } from './moves.js';
import { timeline, doseText } from './program.js';
import { ls, KEYS } from './db.js';
import { openExercise } from './exsheet.js';

const $ = id => document.getElementById(id);
const fmt = s => { s = Math.max(0, Math.ceil(s)); return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : String(s); };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const settings = () => ({ voice: true, beeps: true, ...(ls.get(KEYS.settings, {}) || {}) });

// ---------- audio ----------
let ac = null;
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
  try { if (interrupt) speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.rate = 1.08; u.lang = 'en-US'; speechSynthesis.speak(u); } catch {}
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

export function openPlayer(session, { onFinish, onPain, preview = false } = {}) {
  const dlg = $('pl');
  if (P?.raf) cancelAnimationFrame(P.raf);
  try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume?.(); } catch { ac = null; }
  try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch {}
  const tl = timeline(session);
  P = { session, tl, el: 0, seg: -1, playing: false, raf: 0, last: 0, done: false, onFinish, onPain, preview, rpe: {}, live: {}, painSaved: new Set(), tipT: 0, tipI: 0, said: new Set() };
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
  $('pl-left').textContent = `${fmt(tl.total - P.el)} left`;
  const changed = i !== P.seg || force;
  if (changed) enter(i, s, b);
  // counter
  let big = '', unit = '';
  if (s.kind === 'up' || s.kind === 'top' || s.kind === 'down' || s.kind === 'bottom') { big = String(s.rep); unit = b.target ? (s.rep <= b.target ? `of ${b.target}` : 'bonus') : `of ${b.n}`; }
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
    if (s.kind === 'hold' && s.dur >= 15 && sec === 10 && !P.said.has(`${i}:ten`)) { P.said.add(`${i}:ten`); say('Ten seconds', false); }
    if (s.kind === 'hold' && s.dur >= 30 && Math.abs(left - s.dur / 2) < 0.5 && !P.said.has(`${i}:half`)) { P.said.add(`${i}:half`); say('Halfway. Keep the chin tucked', false); }
    if (s.kind === 'rest' && s.why !== 'gap' && s.dur >= 10 && sec === 5 && !P.said.has(`${i}:ready`)) { P.said.add(`${i}:ready`); say('Get set', false); }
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
    $('pl-cue').textContent = m.setup; $('pl-tip').textContent = m.cues[0]; P.tipT = P.el; P.tipI = 0;
    $('pl-next').textContent = '';
    say(`${s.bi === 0 ? '' : 'Next. '}${m.name}. ${m.form?.voice || m.setup}`); beep(740, 0.12);
  } else if (s.kind === 'rest') {
    const nb = P.session.blocks[s.toNext], nm = MOVES[nb.id], npart = partOf(nb), burnNext = nb.target > 0;
    if (s.why === 'round') {
      $('pl-name').textContent = `Rest · round ${nb.round} of ${nb.rounds} next`;
      $('pl-sub').textContent = part?.name || '';
      $('pl-cue').textContent = burnNext ? `Last round. ${nm.name} is a burnout: hit ${nb.target}, then keep going until your form breaks.` : 'Shake out your shoulders. Breathe in through your nose.';
      say(`Rest ${Math.round(s.dur)} seconds.${burnNext ? ' Last round is a burnout.' : ''}`);
    } else if (s.why === 'gap') {
      $('pl-name').textContent = `Next: ${nm.name}`;
      $('pl-sub').textContent = [npart?.name, roundTxt(nb)].filter(Boolean).join(' · ');
      $('pl-cue').textContent = burnNext ? `Burnout: ${nb.target} reps, then keep going until your form breaks.` : (nm.form?.voice || nm.setup);
      say(burnNext ? `${nm.name}. Burnout.` : nm.name);
    } else {
      $('pl-name').textContent = `Next: ${npart?.name || nm.name}`;
      $('pl-sub').textContent = npart && npart.name !== nm.name ? `Starts with ${nm.name.toLowerCase()}` : '';
      $('pl-cue').textContent = s.rpe ? `${part?.name || 'That part'} done. Rate it, then get set.` : 'Get set for the next part.';
      say(`${s.rpe ? `${part?.name || 'That'} done. ` : ''}Next: ${npart?.name || nm.name}.`);
    }
    $('pl-tip').textContent = nm.cues[0];
    $('pl-next').textContent = '';
    beep(440, 0.16);
  } else if (s.kind === 'switch') {
    $('pl-name').textContent = m.name; $('pl-sub').textContent = [part && part.moves?.length > 1 ? part.name : '', rt].filter(Boolean).join(' · ');
    $('pl-cue').textContent = m.switch >= 5 ? 'Switch sides: roll over, head off the edge' : 'Switch sides'; say('Switch sides'); beep(600, 0.12);
  } else if (s.kind === 'done') {
    $('pl-cue').textContent = 'Done!';
  } else {
    $('pl-name').textContent = m.name;
    $('pl-sub').textContent = [b.target ? 'Burnout' : part && part.moves?.length > 1 ? part.name : '', rt, s.sideTxt].filter(Boolean).join(' · ') || (b.notes || []).join(' · ');
    const pastTarget = b.target && s.rep > b.target;
    const cue = s.kind === 'flow' ? m.cues[0] : s.kind === 'in' ? 'Build up the effort' : s.kind === 'hold' ? (b.gentle ? 'Hold, about half effort' : 'Hold. Breathe') : s.kind === 'out' ? 'Relax' : (m.phase?.[s.kind] ?? PHASE_WORD[s.kind]);
    if (cue) $('pl-cue').textContent = pastTarget && s.kind === 'up' ? 'Past the target: keep the beat until your form breaks' : cue;
    if (b.target && s.rep > b.target) { $('pl-done').hidden = false; $('pl').classList.add('tight'); }
    if (s.kind === 'up') {
      const fast = b.tempo && b.tempo.reduce((a, x) => a + x, 0) < 1.6;
      if (s.rep === 1 && (!prev || prev.kind !== 'bottom')) say(`${b.round > 1 ? `Round ${b.round}. ` : ''}${s.sideTxt ? s.sideTxt + '. ' : ''}Go.`);
      else if (b.target && s.rep === b.target + 1) say('Target! Keep going');
      else if (!fast || s.rep % 5 === 0) say(NUM[s.rep] || String(s.rep));
      beep(660, 0.08);
    } else if (s.kind === 'top') beep(880, 0.06, 0, 0.12);
    else if (s.kind === 'down') beep(520, 0.08, 0, 0.14);
    else if (s.kind === 'hold') { say(`${s.sideTxt ? s.sideTxt + '. ' : ''}Hold ${s.dur} seconds`); beep(880, 0.1); }
    else if (s.kind === 'flow') { say(b.intro ? m.cues[0] : `${m.name}. ${m.cues[0]}`); beep(740, 0.1); }
    // what's next, shown under the cue
    const nb = P.session.blocks[s.bi + 1];
    $('pl-next').textContent = nb ? `Then: ${MOVES[nb.id].name}${nb.round > 1 && nb.id !== b.id ? ` · round ${nb.round}` : ''}` : 'Last one';
  }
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
  say('Session complete. Great work.');
  $('pl-name').textContent = 'Session complete';
  $('pl-sub').textContent = `${P.session.name} · ${Math.round(P.tl.total / 60)} min`;
  $('pl-cue').textContent = P.preview ? 'Nice. That\'s the move.' : 'Saved to your log. Drink some water.';
  $('pl-tip').textContent = ''; $('pl-next').textContent = '';
  $('pl-big').textContent = '✓'; $('pl-unit').textContent = 'done';
  $('pl-play').textContent = P.preview ? 'Again' : 'Close';
  if (!P.preview) {
    const rpe = Object.fromEntries(Object.entries(P.rpe).filter(([pi]) => !P.painSaved.has(Number(pi))));
    P.onFinish?.({ secs: Math.round(P.tl.total), rpe });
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
  P = null; wake(false);
  try { speechSynthesis.cancel(); } catch {}
  document.body.classList.remove('pl-open'); dlg.classList.remove('tight');
  if (dlg.open) dlg.close ? dlg.close() : dlg.removeAttribute('open');
}
function syncOpts() {
  const s = settings();
  $('pl-voice').setAttribute('aria-pressed', String(s.voice)); $('pl-voice').textContent = s.voice ? 'Voice on' : 'Voice off';
  $('pl-beep').setAttribute('aria-pressed', String(s.beeps)); $('pl-beep').textContent = s.beeps ? 'Beeps on' : 'Beeps off';
}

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
