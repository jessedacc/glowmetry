// The 12-week neck, posture & face program: phases, sessions, doses, progression and safety locks.
import { MOVES, SWAP } from './moves.js';
import { ls, KEYS } from './db.js';

export const PHASES = [
  { name: 'Foundation', weeks: '1–4', note: 'Perfect form and control. Hard but never sloppy. Week 4 is a lighter week.' },
  { name: 'Build', weeks: '5–8', note: 'More sets and slow 3-second lowering: this is where the neck grows. Week 8 is lighter.' },
  { name: 'Intense', weeks: '9–12', note: 'Longer holds, more reps, shorter rests. The hardest month.' },
];
const DELOAD = [4, 8];
// [sets, reps or seconds, rest seconds] for phases 1–3
const DOSE = {
  dnf: [[3, 12, 30], [3, 20, 30], [4, 30, 25]],
  neck_curl: [[2, 10, 50], [3, 12, 45], [4, 15, 40]],
  neck_ext: [[2, 10, 50], [3, 12, 45], [4, 15, 40]],
  side_raise: [[2, 10, 30], [3, 12, 30], [3, 15, 25]],
  iso_front: [[2, 8, 20], [3, 10, 20], [3, 15, 15]],
  iso_back: [[2, 8, 20], [3, 10, 20], [3, 15, 15]],
  iso_side: [[2, 8, 15], [2, 10, 15], [3, 12, 15]],
  towel_ext: [[2, 8, 40], [3, 10, 40], [3, 12, 35]],
  shrug: [[2, 12, 45], [3, 15, 40], [4, 15, 35]],
  ytw: [[2, 6, 40], [2, 9, 40], [3, 9, 35]],
  cobra: [[2, 15, 25], [3, 20, 25], [3, 30, 20]],
  wall_angel: [[2, 8, 25], [2, 10, 25], [3, 12, 20]],
  thoracic: [[1, 8, 0], [1, 10, 0], [2, 10, 15]],
  chin_tuck: [[2, 8, 10], [2, 10, 10], [2, 12, 10]],
  wall_hold: [[2, 20, 10], [2, 30, 10], [2, 45, 10]],
  nods: [[1, 30, 0]], turns: [[1, 30, 0]], tilts: [[1, 30, 0]], rolls: [[1, 25, 0]],
  trap_stretch: [[1, 25, 0]], pec_stretch: [[1, 30, 0]],
  tongue: [[1, 60, 0]], nose_breath: [[1, 60, 0]], swallow: [[1, 8, 0]], squinch: [[1, 8, 0]], smile_drill: [[1, 8, 0]], jaw_release: [[1, 40, 0]], depuff: [[1, 40, 0]],
};
// tempo [up, top, down, bottom] by phase for the main lifts
const TEMPO = { neck_curl: [[2, 1, 2, 0.5], [2, 1, 3, 0.5], [2, 2, 3, 0.5]], neck_ext: [[2, 1, 2, 0.5], [2, 1, 3, 0.5], [2, 2, 3, 0.5]], side_raise: [[2, 1, 2, 0.5], [2, 1, 3, 0.5], [2, 2, 3, 0.5]], shrug: [[1, 2, 2, 0.5], [1, 2, 2, 0.5], [1, 3, 3, 0.5]] };

const WARM = ['nods', 'tilts', 'turns', 'rolls'];
export const SESSIONS = {
  A: { name: 'Neck Power A', sub: 'Front & sides', moves: [...WARM, 'chin_tuck', 'dnf', 'neck_curl', 'side_raise', 'iso_side', 'wall_angel', 'trap_stretch', 'pec_stretch'] },
  B: { name: 'Neck Power B', sub: 'Back & traps', moves: [...WARM, 'neck_ext', 'iso_back', 'iso_front', 'shrug', 'towel_ext', 'ytw', 'cobra', 'thoracic', 'trap_stretch'] },
  G: { name: 'Gentle neck & posture', sub: 'Safe version', moves: ['nods', 'tilts', 'rolls', 'chin_tuck', 'wall_hold', 'dnf', 'wall_angel', 'ytw', 'trap_stretch'] },
  D: { name: 'Daily face & posture', sub: 'Jaw, tongue, smile & posture', moves: ['chin_tuck', 'wall_hold', 'tongue', 'nose_breath', 'swallow', 'squinch', 'smile_drill', 'jaw_release', 'depuff', 'trap_stretch'] },
};

export function state() {
  const s = ls.get(KEYS.train, null) || {};
  return { start: null, days: ['1', '3', '5'], level: 'hard', adj: {}, cleared: false, ...s };
}
export const saveState = s => ls.set(KEYS.train, s);
export const log = () => ls.get(KEYS.log, []);
export const addLog = e => { const L = log(); L.push(e); ls.set(KEYS.log, L); };
export const tests = () => ls.get(KEYS.tests, []);
export const addTest = e => { const T = tests(); T.push(e); ls.set(KEYS.tests, T); };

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

// One session's blocks with doses for this week, level, personal adjustments, kit and safety.
export function buildSession(type, { answers = {}, st = state(), week = Math.max(1, weekOf(st)) } = {}) {
  const sf = safety(answers, st);
  const kind = (type === 'A' || type === 'B') && sf.lock ? 'G' : type;
  const S = SESSIONS[kind], ph = phaseOf(week), kit = answers.kit || ['bed', 'wall', 'towel', 'bag'];
  const level = answers.level || st.level || 'hard';
  const blocks = [];
  for (let id of S.moves) {
    const notes = [];
    if (sf.cautious && MOVES[id].risky) { notes.push('Swapped: no head-off-the-bed work until a doctor or physio clears you'); id = SWAP[id] || id; }
    if (MOVES[id].kit && !kit.includes(MOVES[id].kit)) {
      if (id === 'shrug') notes.push('No backpack: do them unloaded with a 3-second squeeze');
      else { notes.push(`Swapped: no ${MOVES[id].kit}`); id = SWAP[id] || id; }
    }
    if (blocks.some(b => b.id === id)) continue;
    const m = MOVES[id], D = DOSE[id] || [[1, 30, 0]], dd = D[Math.min(ph, D.length - 1)];
    let [sets, n, rest] = dd;
    const main = m.group === 'neck' || ['cobra', 'ytw', 'wall_angel'].includes(id);
    if (main && kind !== 'G') {
      if (level === 'max') { sets = Math.min(5, sets + 1); rest = Math.max(15, rest - 10); if (m.kind === 'hold') n += 5; }
      if (level === 'easy') { sets = Math.max(1, sets - 1); n = Math.max(m.kind === 'hold' ? 8 : 6, n - 2); }
      if (DELOAD.includes(week)) sets = Math.max(1, sets - 1);
      const adj = st.adj?.[id] || 0;
      if (adj) n = Math.max(m.kind === 'hold' ? 8 : 5, n + (m.kind === 'hold' ? adj * 3 : adj));
    }
    if (kind === 'G' && m.group === 'neck') { notes.push('Gentle: about half effort'); n = Math.min(n, m.kind === 'hold' ? 10 : 8); }
    const tempo = m.kind === 'reps' ? (TEMPO[id]?.[ph] || m.tempo || [1, 1, 1, 0.5]) : null;
    blocks.push({ id, sets, n, rest, tempo, sides: !!m.sides, notes, gentle: kind === 'G' && m.group === 'neck' });
  }
  return { type: kind, name: S.name, sub: S.sub, week, phase: ph, blocks, mins: Math.round(duration(blocks) / 60), safety: sf };
}

export function blockTime(b) {
  const m = MOVES[b.id], sides = b.sides ? 2 : 1;
  const one = m.kind === 'reps' ? b.n * b.tempo.reduce((x, y) => x + y, 0) : m.kind === 'hold' ? b.n + 2.5 : b.n;
  return b.sets * sides * one + (sides - 1) * b.sets * 4 + (b.sets - 1) * b.rest;
}
export function duration(blocks) { return blocks.reduce((t, b, i) => t + blockTime(b) + (i ? 10 : 12) + (i < blocks.length - 1 ? 15 : 0), 0); }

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

// RPE after a move: move the personal dose up or down.
export function adjust(id, rpe) {
  const st = state(); st.adj ||= {}; st.hist ||= {};
  const h = (st.hist[id] ||= []); h.push(rpe); if (h.length > 4) h.shift();
  if (rpe === 'pain') st.adj[id] = Math.max(-3, (st.adj[id] || 0) - 2);
  else if (rpe === 'hard') st.adj[id] = Math.max(-3, (st.adj[id] || 0) - 1);
  else if (rpe === 'easy' && h.slice(-2).every(x => x === 'easy')) { st.adj[id] = Math.min(6, (st.adj[id] || 0) + 2); h.length = 0; }
  saveState(st);
}
