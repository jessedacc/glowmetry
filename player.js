// Full follow-along session player: an animated coach in sync with every rep, hold and rest, with voice and beeps.
import { MOVES } from './moves.js';
import { ls, KEYS } from './db.js';

const $ = id => document.getElementById(id);
const fmt = s => { s = Math.max(0, Math.ceil(s)); return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : String(s); };
const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const settings = () => ({ voice: true, beeps: true, ...(ls.get(KEYS.settings, {}) || {}) });

// ---------- timeline ----------
export function timeline(session) {
  const segs = [], B = session.blocks;
  const push = s => segs.push(s);
  B.forEach((b, bi) => {
    const m = MOVES[b.id], next = B[bi + 1];
    const intro = bi === 0 ? 12 : 10;
    push({ kind: 'intro', bi, dur: intro, cue: m.setup, say: `${bi === 0 ? '' : 'Next. '}${m.name}. ${m.setup}` });
    for (let s = 1; s <= b.sets; s++) {
      const sides = b.sides ? [1, -1] : [1];
      sides.forEach((side, si) => {
        const sideTxt = b.sides ? (side > 0 ? 'Right side' : 'Left side') : '';
        if (m.kind === 'reps') {
          const [t1, t2, t3, t4] = b.tempo;
          for (let r = 1; r <= b.n; r++) {
            const base = { bi, set: s, rep: r, side, sideTxt };
            push({ ...base, kind: 'up', dur: t1 });
            if (t2) push({ ...base, kind: 'top', dur: t2 });
            push({ ...base, kind: 'down', dur: t3 });
            if (t4 && r < b.n) push({ ...base, kind: 'bottom', dur: t4 });
          }
        } else if (m.kind === 'hold') {
          push({ bi, set: s, side, sideTxt, kind: 'in', dur: 1.5 });
          push({ bi, set: s, side, sideTxt, kind: 'hold', dur: b.n, count: true });
          push({ bi, set: s, side, sideTxt, kind: 'out', dur: 1 });
        } else {
          push({ bi, set: s, side, sideTxt, kind: 'flow', dur: b.n, count: true });
        }
        if (b.sides && si === 0) push({ bi, set: s, kind: 'switch', dur: 4, say: 'Switch sides' });
      });
      if (s < b.sets) push({ bi, set: s, kind: 'rest', dur: b.rest, count: true, nextSet: s + 1 });
    }
    if (next) push({ kind: 'rest', bi, dur: 15, count: true, toNext: bi + 1, rpe: m.group === 'neck' || ['cobra', 'ytw', 'wall_angel', 'shrug'].includes(b.id) });
  });
  push({ kind: 'done', bi: B.length - 1, dur: 1 });
  let t = 0; for (const s of segs) { s.t0 = t; t += s.dur; }
  return { segs, total: t };
}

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
  try { if (interrupt) speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.rate = 1.04; u.lang = 'en-US'; speechSynthesis.speak(u); } catch {}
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
const PHASE_WORD = { up: 'Up', top: 'Hold', down: 'Down', bottom: '' };

export function openPlayer(session, { onFinish, onRpe, preview = false } = {}) {
  const dlg = $('pl');
  if (P?.raf) cancelAnimationFrame(P.raf);
  try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume?.(); } catch { ac = null; }
  try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch {}
  const tl = timeline(session);
  P = { session, tl, el: 0, seg: -1, playing: false, raf: 0, last: 0, done: false, onFinish, onRpe, preview, rpe: {}, tipT: 0, tipI: 0, said: new Set() };
  $('pl-title').textContent = session.name;
  $('pl-rpe').hidden = true;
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
function blockOf(s) { return P.session.blocks[s.bi]; }

function stateFor(s, k, t, forBlock) {
  // animation state for the segment
  const m = MOVES[forBlock.id];
  let u = 0, ph = s.kind;
  if (s.kind === 'up') u = k; else if (s.kind === 'top') u = 1; else if (s.kind === 'down') u = 1 - k; else if (s.kind === 'bottom') u = 0;
  else if (s.kind === 'in') u = k; else if (s.kind === 'hold') u = 1; else if (s.kind === 'out') u = 1 - k;
  else if (s.kind === 'intro' || s.kind === 'rest') {
    // demo: slow preview of the move
    if (m.kind === 'reps') { const c = (t % 5) / 5; u = c < 0.4 ? c / 0.4 : c < 0.55 ? 1 : c < 0.95 ? 1 - (c - 0.55) / 0.4 : 0; ph = c < 0.4 ? 'up' : c < 0.55 ? 'top' : 'down'; }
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
  if (s.kind === 'up' || s.kind === 'top' || s.kind === 'down' || s.kind === 'bottom') { big = String(s.rep); unit = `of ${b.n}`; }
  else if (s.count) { big = fmt(left); unit = s.kind === 'rest' ? 'rest' : 'sec'; }
  else if (s.kind === 'intro') { big = fmt(left); unit = 'get ready'; }
  else if (s.kind === 'switch') { big = fmt(left); unit = 'switch'; }
  $('pl-big').textContent = big; $('pl-unit').textContent = unit;
  // phase ring (time within the current phase)
  $('pl-ph').style.setProperty('--p', (s.kind === 'intro' || s.kind === 'rest' ? 0 : k).toFixed(3));
  // countdown beeps at the end of holds, rests and intros
  if ((s.count || s.kind === 'intro') && s.dur >= 4) {
    const sec = Math.ceil(left);
    if (sec <= 3 && sec >= 1 && !P.said.has(`${i}:${sec}`)) { P.said.add(`${i}:${sec}`); beep(sec === 1 ? 660 : 520, 0.09); }
    if (s.kind === 'hold' && s.dur >= 15 && sec === 10 && !P.said.has(`${i}:ten`)) { P.said.add(`${i}:ten`); say('Ten seconds', false); }
    if (s.kind === 'rest' && sec === 5 && !P.said.has(`${i}:ready`)) { P.said.add(`${i}:ready`); say('Get ready', false); }
  }
  // rotate form tips
  if (P.el - P.tipT > 6 && (s.kind !== 'rest' && s.kind !== 'intro')) { P.tipT = P.el; P.tipI++; const c = MOVES[b.id].cues; $('pl-tip').textContent = c[P.tipI % c.length]; }
  if (done && !P.done) finish();
}

function enter(i, s, b) {
  const prev = P.tl.segs[P.seg];
  P.seg = i;
  const m = MOVES[b.id];
  const sets = b.sets > 1 ? `Set ${s.set} of ${b.sets}` : '';
  $('pl-rpe').hidden = !(s.kind === 'rest' && s.rpe && !P.preview);
  if (s.kind === 'rest' && s.rpe) { $('pl-rpe-q').textContent = `How was ${m.name.toLowerCase()}?`; $('pl-rpe').querySelectorAll('button').forEach(x => x.classList.toggle('on', P.rpe[b.id] === x.dataset.r)); }
  $('pl-stage').dataset.kind = s.kind;
  if (s.kind === 'intro') {
    $('pl-name').textContent = m.name; $('pl-sub').textContent = [`${b.sets} × ${m.kind === 'reps' ? b.n + ' reps' : b.n + ' s'}${b.sides ? ' each side' : ''}`, ...(b.notes || [])].join(' · ');
    $('pl-cue').textContent = m.setup; $('pl-tip').textContent = m.cues[0]; P.tipT = P.el; P.tipI = 0;
    $('pl-next').textContent = '';
    say(s.say); beep(740, 0.12);
  } else if (s.kind === 'rest') {
    const nb = s.toNext != null ? P.session.blocks[s.toNext] : b, nm = MOVES[nb.id];
    $('pl-name').textContent = s.toNext != null ? `Next: ${nm.name}` : `Rest · then set ${s.nextSet} of ${b.sets}`;
    $('pl-sub').textContent = s.toNext != null ? nm.setup : m.name;
    $('pl-cue').textContent = s.toNext != null ? 'Rest. Shake out your shoulders, breathe.' : 'Rest. Breathe slowly through your nose.';
    $('pl-tip').textContent = s.toNext != null ? nm.cues[0] : m.cues[(s.set || 0) % m.cues.length];
    $('pl-next').textContent = '';
    say(s.toNext != null ? `Rest. Next: ${nm.name}.` : `Rest ${s.dur} seconds.`); beep(440, 0.16);
  } else if (s.kind === 'switch') {
    $('pl-cue').textContent = 'Switch sides'; say('Switch sides'); beep(600, 0.12);
  } else if (s.kind === 'done') {
    $('pl-cue').textContent = 'Done!';
  } else {
    $('pl-name').textContent = m.name;
    $('pl-sub').textContent = [sets, s.sideTxt].filter(Boolean).join(' · ') || (b.notes || []).join(' · ');
    const cue = s.kind === 'flow' ? m.cues[0] : s.kind === 'in' ? 'Build up the effort' : s.kind === 'hold' ? (b.gentle ? 'Hold, about half effort' : 'Hold. Breathe') : s.kind === 'out' ? 'Relax' : (m.phase?.[s.kind] ?? PHASE_WORD[s.kind]);
    if (cue) $('pl-cue').textContent = cue;
    if (s.kind === 'up') {
      if (s.rep === 1 && (!prev || prev.kind !== 'bottom')) say(`${sets ? sets + '. ' : ''}${s.sideTxt ? s.sideTxt + '. ' : ''}${s.rep === 1 ? 'Go.' : ''}`);
      else say(NUM[s.rep] || String(s.rep));
      beep(660, 0.08);
    } else if (s.kind === 'top') beep(880, 0.06, 0, 0.12);
    else if (s.kind === 'down') beep(520, 0.08, 0, 0.14);
    else if (s.kind === 'hold') { say(`${s.sideTxt ? s.sideTxt + '. ' : ''}Hold ${s.dur} seconds`); beep(880, 0.1); }
    else if (s.kind === 'flow') { say(`${m.cues[0]}`); beep(740, 0.1); }
  }
  // what's next, shown under the cue
  const nxt = P.tl.segs.slice(i + 1).find(x => x.kind === 'intro');
  if (s.kind !== 'rest' && s.kind !== 'intro' && nxt) $('pl-next').textContent = `Then: ${MOVES[P.session.blocks[nxt.bi].id].name}`;
}

function finish() {
  P.done = true; P.playing = false; wake(false);
  beep(660, 0.12); beep(990, 0.25, 0.15);
  say('Session complete. Great work.');
  $('pl-name').textContent = 'Session complete';
  $('pl-sub').textContent = `${P.session.name} · ${Math.round(P.tl.total / 60)} min`;
  $('pl-cue').textContent = P.preview ? 'Nice. That\'s the move.' : 'Saved to your log. Drink some water.';
  $('pl-tip').textContent = ''; $('pl-next').textContent = '';
  $('pl-big').textContent = '✓'; $('pl-unit').textContent = 'done';
  $('pl-play').textContent = P.preview ? 'Again' : 'Close';
  if (!P.preview) P.onFinish?.({ secs: Math.round(P.tl.total), rpe: P.rpe });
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
  document.body.classList.remove('pl-open');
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
  $('pl-voice').addEventListener('click', () => { const s = settings(); s.voice = !s.voice; ls.set(KEYS.settings, s); if (!s.voice) try { speechSynthesis.cancel(); } catch {} syncOpts(); });
  $('pl-beep').addEventListener('click', () => { const s = settings(); s.beeps = !s.beeps; ls.set(KEYS.settings, s); syncOpts(); });
  $('pl-rpe').addEventListener('click', e => {
    const btn = e.target.closest('[data-r]'); if (!btn || !P) return;
    const s = P.tl.segs[locate(P.el)], b = blockOf(s);
    P.rpe[b.id] = btn.dataset.r;
    $('pl-rpe').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === btn));
    P.onRpe?.(b.id, btn.dataset.r);
    if (btn.dataset.r === 'pain') {
      play(false);
      $('pl-cue').textContent = 'Stopped. Sharp pain isn\'t normal training burn. Skip any move that hurts; next time it\'s made easier. If it keeps hurting, or you feel dizzy, tingly or get a headache, stop training and tell a parent or doctor.';
    }
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && P?.playing) play(false); });
}
