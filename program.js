// The 12-week neck, posture & face program: phases, sessions built as circuits, doses, progression,
// safety locks, and the second-by-second timeline the follow-along player runs.
import { MOVES, SWAP } from './moves.js';
import { ls, KEYS } from './db.js';

export const PHASES = [
  { name: 'Foundation', weeks: '1–4', note: 'Circuits with short rests at a steady beat: 1 second up, 1 second squeeze, 2 seconds down. Week 4 is lighter.' },
  { name: 'Build', weeks: '5–8', note: 'Four rounds, more reps, less rest, and a burnout set at the end of the main circuit. Week 8 is lighter.' },
  { name: 'Intense', weeks: '9–12', note: 'A faster beat, the most reps, 20-second rests, longer holds and pulse finishers. The hardest month.' },
];
const DELOAD = [4, 8];

// What each level changes on the trained moves.
export const LEVELS = {
  easy: { name: 'Start easier', rounds: -1, reps: -4, hold: -5, rest: 10 },
  hard: { name: 'Hard', rounds: 0, reps: 0, hold: 0, rest: 0 },
  max: { name: 'Max', rounds: 1, reps: 3, hold: 5, rest: -5 },
};

// Reps, or seconds for holds and timed moves, by phase (Hard level, before personal adjustments).
const N = {
  nods: [15], turns: [15], tilts: [15], rolls: [15], trap_stretch: [20], pec_stretch: [25],
  chin_tuck: [15, 20, 25], wall_hold: [45, 60, 60], wall_angel: [12, 15, 18], cobra: [30, 40, 45], ytw: [9, 12, 15], thoracic: [10, 12, 15],
  dnf: [20, 30, 40], neck_curl: [15, 20, 25], neck_ext: [15, 20, 25], side_raise: [10, 12, 15],
  curl_hold: [15, 20, 30], ext_hold: [20, 30, 40], side_hold: [15, 20, 25], curl_pulse: [15, 20, 25], ext_pulse: [15, 20, 25],
  iso_front: [15, 20, 25], iso_back: [15, 20, 25], iso_side: [15, 20, 25], towel_ext: [12, 15, 18], shrug: [20, 25, 30],
  tongue: [30], nose_breath: [30], swallow: [10], squinch: [12], smile_drill: [12], jaw_release: [40], depuff: [30],
};
// The beat for the main neck lifts, by phase: [up, squeeze, down, pause] in seconds.
const BEAT = [[1, 1, 2, 0], [1, 1, 2, 0], [1, 0.5, 1.5, 0]];
// Moves whose dose grows with the "How was it?" answers.
const TRAINED = id => MOVES[id].group === 'neck' || ['cobra', 'ytw', 'wall_angel'].includes(id);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// Sessions change every time, so no two in a row are the same. Per session of a type:
// rotate: the order of the moves turns; alt: the moves themselves take turns; schemes: the main circuit's reps
// follow a different pattern (straight, ladder, drop, slow-mo first round); and every third session the finisher
// becomes a record attempt on the session's main lift.
const WARM = ['nods', 'tilts', 'turns', 'rolls'];
export const SESSIONS = {
  A: { name: 'Neck Power A', sub: 'Front & sides of the neck', challenge: 'neck_curl', parts: [
    { kind: 'warm', name: 'Warm-up', ids: WARM, rotate: true },
    { kind: 'set', name: 'Activation', ids: ['chin_tuck'], tempo: [1, 1, 1, 0] },
    { kind: 'circuit', name: 'Main circuit', ids: ['neck_curl', 'side_raise'], rotate: true, schemes: true, rounds: [3, 4, 4], rest: [30, 25, 20], gap: 6, cap: 4, burn: 'neck_curl' },
    { kind: 'circuit', name: 'Hold circuit', alt: [['dnf', 'iso_side'], ['iso_front', 'iso_side'], ['iso_side', 'dnf'], ['dnf', 'iso_front']], rounds: [2, 3, 3], rest: [25, 20, 20], gap: 6, cap: 4 },
    { kind: 'finisher', name: 'Finisher', ids: [['curl_hold', 0], ['curl_pulse', 1], ['side_hold', 2]], rotate: true, gap: 5 },
    { kind: 'circuit', name: 'Posture circuit', alt: [['wall_angel', 'cobra'], ['ytw', 'wall_angel'], ['cobra', 'ytw']], rounds: [2, 2, 3], rest: [20, 20, 15], gap: 8, cap: 3 },
    { kind: 'cool', name: 'Cool-down', alt: [['trap_stretch', 'pec_stretch'], ['pec_stretch', 'trap_stretch']] },
  ] },
  B: { name: 'Neck Power B', sub: 'Back of the neck & traps', challenge: 'neck_ext', parts: [
    { kind: 'warm', name: 'Warm-up', ids: WARM, rotate: true },
    { kind: 'set', name: 'Activation', ids: ['chin_tuck'], tempo: [1, 1, 1, 0] },
    { kind: 'circuit', name: 'Main circuit', ids: ['neck_ext', 'shrug', 'towel_ext'], rotate: true, schemes: true, rounds: [3, 4, 4], rest: [30, 25, 20], gap: 8, cap: 4, burn: 'neck_ext' },
    { kind: 'circuit', name: 'Hold circuit', alt: [['iso_back', 'iso_front'], ['iso_back', 'iso_side'], ['iso_front', 'iso_back'], ['iso_back', 'dnf']], rounds: [2, 3, 3], rest: [25, 20, 20], gap: 3, cap: 4 },
    { kind: 'finisher', name: 'Finisher', ids: [['ext_hold', 0], ['ext_pulse', 1], ['iso_side', 2]], rotate: true, gap: 5 },
    { kind: 'circuit', name: 'Posture circuit', alt: [['ytw', 'cobra'], ['wall_angel', 'ytw'], ['cobra', 'wall_angel']], rounds: [2, 2, 3], rest: [20, 20, 15], gap: 4, cap: 3 },
    { kind: 'set', name: 'Upper back', ids: ['thoracic'] },
    { kind: 'cool', name: 'Cool-down', ids: ['trap_stretch'] },
  ] },
  G: { name: 'Gentle neck & posture', sub: 'Safe version', parts: [
    { kind: 'warm', name: 'Warm-up', ids: ['nods', 'tilts', 'rolls'], rotate: true },
    { kind: 'circuit', name: 'Posture', ids: ['chin_tuck', 'wall_hold'], rounds: [2], rest: [20], gap: 5 },
    { kind: 'circuit', name: 'Gentle strength', ids: ['dnf', 'wall_angel', 'ytw'], rotate: true, rounds: [2, 2, 3], rest: [30], gap: 6 },
    { kind: 'cool', name: 'Cool-down', ids: ['trap_stretch'] },
  ] },
  D: { name: 'Daily face & posture', sub: 'Jaw, tongue, smile & posture', parts: [
    { kind: 'set', name: 'Posture', ids: ['chin_tuck'], rounds: [2], rest: [10], tempo: [1, 2, 1, 0] },
    { kind: 'set', name: 'Posture hold', ids: ['wall_hold'] },
    { kind: 'flow', name: 'Tongue & breathing', ids: ['tongue', 'swallow', 'nose_breath'], rotate: true, gap: 3, turn: true },
    { kind: 'flow', name: 'Eyes & smile', ids: ['squinch', 'smile_drill'], rotate: true, gap: 3, turn: true },
    { kind: 'flow', name: 'Jaw & de-puff', ids: ['jaw_release', 'depuff', 'trap_stretch'], gap: 3, turn: true },
  ] },
};
// Rep patterns for the main circuit, in turn.
export const SCHEMES = {
  straight: { tag: '', head: '' },
  ladder: { tag: 'Ladder day', head: 'Ladder: reps climb every round' },
  drop: { tag: 'Drop day', head: 'Drop: most reps first, fewer each round' },
  slow: { tag: 'Slow-mo day', head: 'Round 1 in slow motion: 2 s up, 3 s down' },
};
const SCHEME_ORDER = ['straight', 'ladder', 'drop', 'slow'];
const SLOW = [2, 1, 3, 0];
const rot = (a, k) => a.length ? a.map((_, i) => a[(i + k) % a.length]) : a;
// Which version of a session this is: sessions of that type done before today (so "Again" replays today's),
// or for the daily routine, the day.
export function variantOf(type, L = log()) {
  if (type === 'D') return Math.floor(new Date(todayISO()).getTime() / 864e5);
  const t = todayISO();
  return L.filter(e => e.type === type && e.date !== t).length;
}

export function state() {
  const s = ls.get(KEYS.train, null) || {};
  return { start: null, days: ['1', '3', '5'], level: 'hard', adj: {}, cleared: false, ...s };
}
export const saveState = s => ls.set(KEYS.train, s);
export const log = () => ls.get(KEYS.log, []);
export const addLog = e => { const L = log(); L.push(e); ls.set(KEYS.log, L); };
export const tests = () => ls.get(KEYS.tests, []);
export const addTest = e => { const T = tests(); T.push(e); ls.set(KEYS.tests, T); };
// A level picked in the Train tab wins over the questionnaire answer.
export const levelOf = (answers = {}, st = state()) => (st.levelSet ? st.level : answers.level || st.level) || 'hard';

const iso = d => { const x = new Date(d); x.setHours(12, 0, 0, 0); return x.toISOString().slice(0, 10); };
export const todayISO = () => iso(new Date());
export function weekOf(st, date = new Date()) {
  if (!st.start) return 0;
  const d = Math.floor((new Date(iso(date)) - new Date(st.start)) / 864e5);
  return Math.max(1, Math.floor(d / 7) + 1);
}
export const phaseOf = w => w <= 4 ? 0 : w <= 8 ? 1 : 2;

// Safety from the coach answers: 'lock' = no strength work through range; 'cautious' = no head-off-the-bed moves until cleared.
export function safety(answers = {}, st = state()) {
  const flags = (answers.flags || []).filter(x => x !== 'none');
  const lock = flags.length > 0 || answers.neck_pain === 'often';
  const cautious = !lock && ((answers.injury || []).some(x => x === 'concussion' || x === 'neck') || (answers.jaw || []).includes('pain')) && !st.cleared;
  return { lock, cautious, flags, reason: lock ? (flags.length ? 'You mentioned ' + flags.map(f => ({ dizzy: 'dizziness', tingle: 'tingling or numbness', headaches: 'bad headaches' }[f])).join(' and ') : 'You mentioned frequent or sharp neck pain') : cautious ? 'You mentioned a past concussion or neck injury' : '' };
}

function amount(id, ph, L, st, gentle, hardDay) {
  const m = MOVES[id], arr = N[id] || [30], base = arr[Math.min(ph, arr.length - 1)];
  if (gentle) return m.group === 'neck' ? Math.min(base, m.kind === 'hold' ? 10 : 8) : Math.min(base, m.kind === 'hold' ? 30 : 10);
  if (!hardDay || !TRAINED(id)) return base;
  const adj = st.adj?.[id] || 0;
  if (m.kind === 'hold') return clamp(base + L.hold + 2 * adj, 8, 60);
  if (m.kind === 'reps') return clamp(base + L.reps + adj, 5, m.pulse ? 40 : 30);
  return base;
}

// One session for this week, level, personal adjustments, kit and safety.
// parts: what the session card shows; blocks: the same thing flattened into play order for the player.
export function buildSession(type, { answers = {}, st = state(), week = Math.max(1, weekOf(st)), variant } = {}) {
  const sf = safety(answers, st);
  const kind = (type === 'A' || type === 'B') && sf.lock ? 'G' : type;
  const S = SESSIONS[kind], ph = phaseOf(week), lv = levelOf(answers, st), L = LEVELS[lv] || LEVELS.hard;
  const kit = answers.kit || ['bed', 'wall', 'towel', 'bag'];
  const deload = DELOAD.includes(week), hardDay = kind === 'A' || kind === 'B', gentle = kind === 'G';
  const v = Math.max(0, variant ?? variantOf(kind));
  const scheme = hardDay && !deload ? SCHEME_ORDER[v % SCHEME_ORDER.length] : 'straight';
  const recordDay = hardDay && !deload && !!S.challenge && v % 3 === 2;
  // the daily routine's three flows take turns going first
  let src = S.parts;
  if (S.parts.some(p => p.turn)) { const fixed = S.parts.filter(p => !p.turn), turn = S.parts.filter(p => p.turn); src = [...fixed, ...rot(turn, v % turn.length)]; }
  const parts = [];
  for (const p0 of src) {
    let p = p0;
    if (p.kind === 'finisher' && recordDay) {
      const ch = challengePart(S.challenge, { sf, kit, ph, L, st, gentle, hardDay });
      if (ch) { parts.push(ch); continue; }
    }
    let ids = (p.alt ? p.alt[v % p.alt.length] : p.ids).map(x => Array.isArray(x) ? x : [x, 0]);
    if (p.rotate) ids = p.kind === 'finisher' ? ids.map(([, from], i) => [ids[(i + v) % ids.length][0], from]) : rot(ids, v % ids.length);
    if (p.kind === 'finisher') {
      const shift = lv === 'max' ? -1 : lv === 'easy' ? 1 : 0;
      ids = ids.filter(([, from]) => ph >= from + shift);
      if (deload) ids = ids.slice(0, 1);
    }
    const moves = [];
    for (let [id] of ids) {
      const notes = [];
      if (sf.cautious && MOVES[id].risky) { id = SWAP[id]; notes.push('Swapped for a safer hold until a doctor or physio clears you'); }
      if (id && MOVES[id].kit && !kit.includes(MOVES[id].kit)) {
        if (id === 'shrug') notes.push('No backpack: do them without weight and squeeze hard at the top');
        else { notes.push(`Swapped: no ${MOVES[id].kit}`); id = SWAP[id]; }
      }
      if (!id || moves.some(x => x.id === id)) continue;
      moves.push({ id, notes });
    }
    if (!moves.length) continue;
    let rounds = p.rounds ? p.rounds[Math.min(ph, p.rounds.length - 1)] : 1;
    let rest = p.rest ? p.rest[Math.min(ph, p.rest.length - 1)] : 0;
    if (hardDay && p.kind === 'circuit') { rounds = clamp(rounds + L.rounds - (deload ? 1 : 0), 2, p.cap || 5); rest = clamp(rest + L.rest, 10, 45); }
    const burnOn = hardDay && !!p.burn && !deload && (ph >= 1 || lv === 'max') && !(lv === 'easy' && ph < 2);
    const sch = p.schemes && rounds > 1 ? scheme : 'straight';
    parts.push({
      kind: p.kind, name: p.name, rounds, rest, gap: p.gap ?? 0, burn: burnOn ? p.burn : null, scheme: sch,
      rpe: hardDay && (p.kind === 'circuit' || p.kind === 'finisher'),
      moves: moves.map(({ id, notes }) => {
        const m = MOVES[id], n = amount(id, ph, L, st, gentle, hardDay);
        const tempo = m.kind === 'reps' ? (p.tempo || (m.group === 'neck' && !m.pulse ? BEAT[ph] : m.tempo) || [1, 1, 1, 0]) : null;
        return { id, n, seq: schemeSeq(sch, m, n, rounds), tempo, sides: !!m.sides, notes, burn: burnOn && id === p.burn };
      }),
    });
  }
  // play order: every round of a part, each move in turn
  const blocks = [], seen = new Set();
  parts.forEach((part, pi) => {
    for (let r = 1; r <= part.rounds; r++) part.moves.forEach((mv, mi) => {
      const first = !seen.has(mv.id); seen.add(mv.id);
      const burn = mv.burn && r === part.rounds;
      const flowing = part.kind === 'warm' || part.kind === 'cool';
      const n = mv.seq ? mv.seq[r - 1] : mv.n, ch = part.kind === 'challenge';
      blocks.push({
        id: mv.id, n: ch ? mv.n + 25 : burn ? n + 10 : n, target: ch || burn ? (ch ? mv.n : n) : 0, challenge: ch, best: mv.best || 0,
        tempo: part.scheme === 'slow' && r === 1 && mv.tempo ? SLOW : mv.tempo, sides: mv.sides, notes: mv.notes,
        gentle: gentle && MOVES[mv.id].group === 'neck', part: pi, round: r, rounds: part.rounds,
        intro: ch ? 6 : !first ? 0 : !blocks.length ? 8 : flowing ? (mi === 0 ? 5 : 0) : part.kind === 'flow' ? 5 : 7,
        after: 0, afterKind: '', rpe: false,
      });
    });
  });
  blocks.forEach((b, i) => {
    const nx = blocks[i + 1]; if (!nx) return;
    const part = parts[b.part];
    if (nx.part !== b.part) { b.afterKind = 'part'; b.rpe = part.rpe; b.after = b.rpe ? 12 : nx.intro ? 3 : 6; }
    else if (nx.round !== b.round) { b.afterKind = 'round'; b.rpe = part.rpe; b.after = part.rest; }
    else { b.afterKind = 'gap'; b.after = part.kind === 'warm' || part.kind === 'cool' ? 0 : nx.intro ? 2 : part.gap; }
  });
  const tags = [SCHEMES[parts.find(p => p.scheme && p.scheme !== 'straight')?.scheme]?.tag, parts.some(p => p.kind === 'challenge') ? 'Record attempt' : ''].filter(Boolean);
  const ses = { type: kind, name: S.name, sub: S.sub, week, phase: ph, level: lv, deload, parts, blocks, safety: sf, variant: v, tags };
  ses.mins = Math.round(timeline(ses).total / 60);
  return ses;
}

// Reps for each round of a circuit under a rep pattern (null when every round is the same).
function schemeSeq(sch, m, n, R) {
  if (sch === 'straight' || R < 2 || (m.kind !== 'reps' && m.kind !== 'hold')) return null;
  const hold = m.kind === 'hold', lo = hold ? 8 : 5, hi = hold ? 75 : 40;
  if (sch === 'slow') return m.kind === 'reps' ? Array.from({ length: R }, (_, i) => i ? n : Math.max(6, Math.round(n * 0.6))) : null;
  const offs = Array.from({ length: R }, (_, i) => Math.round((i - (R - 1) / 2) * 2) * (hold ? 2 : 1));
  return (sch === 'drop' ? offs.reverse() : offs).map(o => clamp(n + o, lo, hi));
}
// Record day: one best set of the session's main lift (smooth reps only, never to failure). Beat your best, or set your first record.
function challengePart(id0, { sf, kit, ph, L, st, gentle, hardDay }) {
  let id = id0;
  if (sf.cautious && MOVES[id].risky) id = SWAP[id];
  if (id && MOVES[id].kit && !kit.includes(MOVES[id].kit)) id = SWAP[id];
  if (!id || MOVES[id].kind !== 'reps') return null;
  const m = MOVES[id], best = st.rec?.[id] || 0;
  return { kind: 'challenge', name: 'Record attempt', rounds: 1, rest: 0, gap: 0, burn: null, scheme: 'straight', rpe: false, best,
    moves: [{ id, n: best || amount(id, ph, L, st, gentle, hardDay), tempo: m.group === 'neck' && !m.pulse ? BEAT[ph] : m.tempo, sides: !!m.sides, notes: [], burn: false, challenge: true, best }] };
}

// Every second of a session, in order: intros, each rep's up / squeeze / down, holds, side switches, rests.
export function timeline(session) {
  const segs = [], B = session.blocks;
  B.forEach((b, bi) => {
    const m = MOVES[b.id];
    if (b.intro) segs.push({ kind: 'intro', bi, dur: b.intro });
    (b.sides ? [1, -1] : [1]).forEach((side, si) => {
      const base = { bi, set: b.round, side, sideTxt: b.sides ? (side > 0 ? 'Right side' : 'Left side') : '' };
      if (m.kind === 'reps') {
        const [t1, t2, t3, t4] = b.tempo;
        for (let r = 1; r <= b.n; r++) {
          segs.push({ ...base, rep: r, kind: 'up', dur: t1 });
          if (t2) segs.push({ ...base, rep: r, kind: 'top', dur: t2 });
          segs.push({ ...base, rep: r, kind: 'down', dur: t3 });
          if (t4 && r < b.n) segs.push({ ...base, rep: r, kind: 'bottom', dur: t4 });
        }
      } else if (m.kind === 'hold') {
        segs.push({ ...base, kind: 'in', dur: 1.5 }, { ...base, kind: 'hold', dur: b.n, count: true }, { ...base, kind: 'out', dur: 1 });
      } else segs.push({ ...base, kind: 'flow', dur: b.n, count: true });
      if (b.sides && si === 0) segs.push({ bi, set: b.round, kind: 'switch', dur: m.switch || 3 });
    });
    if (b.after && bi < B.length - 1) segs.push({ kind: 'rest', bi, dur: b.after, count: true, toNext: bi + 1, why: b.afterKind, rpe: b.rpe });
  });
  segs.push({ kind: 'done', bi: B.length - 1, dur: 1 });
  let t = 0; for (const s of segs) { s.t0 = t; t += s.dur; }
  return { segs, total: t };
}

// "15 reps", "30 s each side": the dose as words.
export function doseText(mv, { tempo = true } = {}) {
  const m = MOVES[mv.id];
  const amt = mv.challenge ? (mv.best ? `beat ${mv.best} reps, then keep going` : `${mv.target || mv.n} reps, then keep going: your first record`) : m.kind === 'reps' ? `${mv.seq ? mv.seq.join('/') : mv.n} ${m.pulse ? 'pulses' : 'reps'}` : `${mv.seq ? mv.seq.join('/') : mv.n} s`;
  const beat = tempo && mv.tempo && !m.pulse ? ` · ${beatText(mv.tempo)}` : '';
  return `${amt}${mv.sides ? ' each side' : ''}${mv.burn ? ', burnout on the last round' : ''}${beat}`;
}
export const beatText = t => [`${t[0]} s up`, t[1] ? `${t[1]} s squeeze` : '', `${t[2]} s down`].filter(Boolean).join(', ');

// What to do today.
export function today(st = state(), answers = {}) {
  const dow = String(new Date().getDay());
  const L = log(), t = todayISO();
  const doneToday = L.filter(e => e.date === t).map(e => e.type);
  const hard = L.filter(e => e.type === 'A' || e.type === 'B' || e.type === 'G').length;
  const isDay = (st.days || ['1', '3', '5']).includes(dow);
  const next = hard % 2 === 0 ? 'A' : 'B';
  const out = [];
  if (isDay || doneToday.some(x => x !== 'D')) out.push({ type: doneToday.find(x => x !== 'D') || next, done: doneToday.some(x => x !== 'D') });
  out.push({ type: 'D', done: doneToday.includes('D') });
  return { list: out, restDay: !isDay };
}

// Record attempts: keep the best, and a history for the chart.
export function saveRecords(session, reps = {}) {
  const st = state(); st.rec ||= {}; st.recLog ||= [];
  let any = false;
  for (const b of session.blocks) if (b.challenge && reps[b.id] > 0) {
    st.recLog.push({ date: todayISO(), id: b.id, n: reps[b.id] });
    if (reps[b.id] > (st.rec[b.id] || 0)) st.rec[b.id] = reps[b.id];
    any = true;
  }
  if (any) saveState(st);
}

// After a session (or straight away for "Pain"): move each trained move's personal dose by how its circuit felt.
// rpe: { partIndex: 'easy' | 'good' | 'hard' | 'pain' }, the last answer for each part.
export function adjustAfter(session, rpe) {
  const st = state(); st.adj ||= {};
  if (st.adjPh != null && st.adjPh !== session.phase) for (const k of Object.keys(st.adj)) st.adj[k] = Math.trunc(st.adj[k] / 2);
  st.adjPh = session.phase;
  for (const [pi, r] of Object.entries(rpe || {})) {
    const step = { easy: 3, good: 1, hard: -2, pain: -4 }[r] ?? 0;
    for (const mv of session.parts[pi]?.moves || []) if (TRAINED(mv.id)) st.adj[mv.id] = clamp((st.adj[mv.id] || 0) + step, -8, 10);
  }
  saveState(st);
}
