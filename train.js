// The Train tab: today's sessions, the 12-week program, tests, progress charts and the exercise library.
import { MOVES } from './moves.js';
import { PHASES, LEVELS, SCHEMES, state, saveState, log, addLog, tests, addTest, weekOf, phaseOf, buildSession, today, adjustAfter, saveRecords, safety, todayISO, levelOf, doseText } from './program.js';
import { openPlayer } from './player.js';
import { openExercise } from './exsheet.js';
import { postureFromPhoto } from './analyze.js';
import { putBlob } from './db.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const DAYN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const r1 = v => Math.round(v * 10) / 10;
let answers = () => ({});
let dnf = null;

const thumb = id => {
  const m = MOVES[id];
  const st = { u: m.kind === 'timed' ? 0.5 : 1, ph: 'top', t: (m.period || 4) / 4, side: 1, rep: 0, hard: false, k: 0.5 };
  return `<svg class="thumb${m.close ? ' close' : ''}" viewBox="${m.vb}" aria-hidden="true" focusable="false">${m.draw(st)}</svg>`;
};

function line(points, { unit = '', goodUp = true, h = 120 } = {}) {
  if (!points.length) return '<p class="muted small">No results yet.</p>';
  const W = 320, pad = 26, xs = points.map((_, i) => points.length === 1 ? W / 2 : pad + i * (W - 2 * pad) / (points.length - 1));
  const vs = points.map(p => p.v), lo = Math.min(...vs), hi = Math.max(...vs), span = hi - lo || Math.max(1, Math.abs(hi) * 0.1);
  const y = v => h - 22 - (v - lo + span * 0.15) / (span * 1.3) * (h - 40);
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${xs[i].toFixed(1)} ${y(p.v).toFixed(1)}`).join('');
  const last = points[points.length - 1], first = points[0], diff = last.v - first.v;
  return `<svg class="chart" viewBox="0 0 ${W} ${h}" role="img" aria-label="Chart from ${esc(first.label)} to ${esc(last.label)}: ${r1(first.v)} to ${r1(last.v)}${unit}">
<path d="${path}" class="ln"/>${points.map((p, i) => `<circle cx="${xs[i].toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="4" class="dot"/>`).join('')}
<text x="${xs[0].toFixed(1)}" y="${h - 4}" class="ax">${esc(first.label)}</text>${points.length > 1 ? `<text x="${xs[xs.length - 1].toFixed(1)}" y="${h - 4}" class="ax end">${esc(last.label)}</text>` : ''}
<text x="${(xs[xs.length - 1] - 6).toFixed(1)}" y="${(y(last.v) - 10).toFixed(1)}" class="val end">${r1(last.v)}${unit}</text></svg>
${points.length > 1 ? `<p class="small ${goodUp === diff > 0 ? 'good' : 'muted'}">${diff >= 0 ? '+' : '−'}${r1(Math.abs(diff))}${unit} since ${esc(first.label)}</p>` : ''}`;
}
function bars(L, goal = 3) {
  const wk = {}, now = new Date();
  for (const e of L) if (e.type !== 'D') { const k = weekKey(new Date(e.date)); wk[k] = (wk[k] || 0) + 1; }
  const keys = []; for (let i = 7; i >= 0; i--) { const d = new Date(now); d.setDate(d.getDate() - 7 * i); keys.push(weekKey(d)); }
  const W = 320, h = 110, bw = 26, gap = (W - 8 * bw) / 9;
  return `<svg class="chart" viewBox="0 0 ${W} ${h}" role="img" aria-label="Neck sessions per week, last 8 weeks: ${keys.map(k => wk[k] || 0).join(', ')}">
<path d="M0 ${h - 22 - goal * 22}H${W}" class="goal"/><text x="${W}" y="${h - 22 - goal * 22 - 4}" class="ax end">goal ${goal}</text>
${keys.map((k, i) => { const n = Math.min(4, wk[k] || 0), x = gap + i * (bw + gap); return `<rect x="${x.toFixed(1)}" y="${(h - 22 - n * 22).toFixed(1)}" width="${bw}" height="${(n * 22).toFixed(1)}" rx="5" class="bar${n >= goal ? ' hit' : ''}"/><text x="${(x + bw / 2).toFixed(1)}" y="${h - 6}" class="ax mid">${i === 7 ? 'now' : `-${7 - i}w`}</text>`; }).join('')}</svg>`;
}
function weekKey(d) { const x = new Date(d); x.setHours(12); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x.toISOString().slice(0, 10); }

export function initTrain(getAnswers) {
  answers = getAnswers;
  $('train').addEventListener('click', onClick);
  $('train').addEventListener('change', async e => {
    if (e.target.id !== 't-photo') return;
    const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
    const out = $('t-post-out'); out.textContent = 'Reading your posture… (first time downloads a 9 MB body model)';
    try {
      const r = await postureFromPhoto(f);
      if (r.error) { out.textContent = r.error === 'nobody' ? 'Couldn\'t find a person in that photo. Try a photo of your whole upper body from the side.' : 'The ear or shoulder wasn\'t clear enough. Try again with your ear visible (hair behind it) and a plain background.'; return; }
      const id = 'posture:' + Date.now(); await putBlob(id, r.blob);
      addTest({ date: todayISO(), fha: r.fha, grade: r.grade, sideOn: r.sideOn, blob: id });
      render();
      $('t-post-out').textContent = `Head-forward angle ${Math.round(r.fha)}° (${r.grade}).${r.sideOn ? '' : ' The photo wasn\'t quite side-on, so this is rough.'}`;
    } catch (err) { out.textContent = 'Couldn\'t read that photo (' + (err.message || err) + ').'; }
  });
  render();
}

function onClick(e) {
  const b = e.target.closest('button'); if (!b) return;
  const st = state(), a = answers();
  if (b.dataset.start) {
    if (!st.start) begin(st, a);
    const ses = buildSession(b.dataset.start, { answers: a, st: state() });
    openPlayer(ses, {
      records: state().rec || {},
      onPain: pi => adjustAfter(ses, { [pi]: 'pain' }),
      onFinish: ({ secs, rpe, reps }) => { adjustAfter(ses, rpe); saveRecords(ses, reps); addLog({ date: todayISO(), type: ses.type, week: ses.week, secs, rpe, v: ses.variant }); render(); },
    });
  } else if (b.dataset.ex) {
    const id = b.dataset.ex;
    openExercise(id, { dose: b.dataset.dose || '', onPlay: () => openPlayer(previewSession(id), { preview: true }) });
  } else if (b.id === 't-begin') {
    begin(st, a); render();
  } else if (b.id === 't-clear') {
    if (confirm('Only tap OK if a doctor or physio has said neck strength training is fine for you.')) { st.cleared = true; saveState(st); render(); }
  } else if (b.id === 't-neck-save') {
    const v = parseFloat($('t-neck').value.replace(',', '.'));
    if (!(v > 20 && v < 60)) { $('t-neck-out').textContent = 'Enter your neck size in centimetres, e.g. 32.5'; return; }
    addTest({ date: todayISO(), neck: v }); $('t-neck').value = ''; render();
  } else if (b.id === 't-dnf') {
    if (!dnf) { dnf = { t0: performance.now() }; b.textContent = 'Stop'; tickDnf(); }
    else { const secs = (performance.now() - dnf.t0) / 1000; dnf = null; b.textContent = 'Start the test'; if (secs > 2) { addTest({ date: todayISO(), dnf: Math.round(secs) }); render(); } }
  } else if (b.id === 't-days-save') {
    const days = [...$('train').querySelectorAll('[data-day].on')].map(x => x.dataset.day);
    if (days.length) { st.days = days.slice(0, 4); saveState(st); render(); }
    else $('t-days-out').textContent = 'Pick at least one day.';
  } else if (b.dataset.day) {
    b.classList.toggle('on'); b.setAttribute('aria-pressed', b.classList.contains('on'));
  } else if (b.dataset.level) {
    st.level = b.dataset.level; st.levelSet = true; saveState(st); render();
  } else if (b.id === 't-restart') {
    if (confirm('Restart the 12-week program from week 1? Your log and tests stay.')) { st.start = todayISO(); st.adj = {}; saveState(st); render(); }
  }
}
function begin(st, a) {
  st.start = todayISO();
  if (a.days?.length) st.days = a.days.slice(0, 4);
  if (!st.levelSet && a.level) st.level = a.level;
  saveState(st);
}
// One move on its own, at the beat it has in the program, for the follow-along demo.
function previewSession(id) {
  const m = MOVES[id];
  const n = m.kind === 'reps' ? (m.pulse ? 8 : 5) : m.kind === 'hold' ? 10 : 20;
  const mv = { id, n, tempo: m.kind === 'reps' ? (m.group === 'neck' && !m.pulse ? [1, 1, 2, 0] : m.tempo || [1, 1, 1, 0]) : null, sides: !!m.sides, notes: [], burn: false };
  return { name: m.name, parts: [{ kind: 'set', name: m.name, rounds: 1, rest: 0, gap: 0, moves: [mv] }], blocks: [{ ...mv, target: 0, part: 0, round: 1, rounds: 1, intro: 6, after: 0, afterKind: '', rpe: false, gentle: false }] };
}
// How a part of a session reads on its card, and the dose line for a move in it.
function partHead(p) {
  if (p.kind === 'circuit') return `${p.rounds} rounds, back to back · ${p.rest} s rest between rounds${p.scheme && SCHEMES[p.scheme]?.head ? ` · ${SCHEMES[p.scheme].head}` : ''}`;
  if (p.kind === 'challenge') return p.best ? `one best set, smooth reps only · your record: ${p.best}` : 'one best set, smooth reps only · your first record';
  if (p.kind === 'warm' || p.kind === 'cool') return `about ${Math.max(1, Math.round(p.moves.reduce((t, mv) => t + mv.n * (mv.sides ? 2 : 1), 0) / 60))} min, no breaks`;
  if (p.kind === 'finisher') return p.moves.length > 1 ? 'back to back, then you\'re done with the hard part' : 'one set, smooth reps only';
  if (p.kind === 'flow') return 'back to back';
  return p.rounds > 1 ? `${p.rounds} sets · ${p.rest} s rest` : '';
}
const doseLine = (p, mv) => `${p.rounds > 1 ? `${p.rounds} ${p.kind === 'circuit' ? 'rounds' : 'sets'} × ` : ''}${doseText(mv)}${p.rounds > 1 && p.rest ? ` · ${p.rest} s rest ${p.kind === 'circuit' ? 'between rounds' : 'between sets'}` : ''}`;
const GROUPS = [['warm', 'Warm-up'], ['neck', 'Neck strength'], ['post', 'Posture'], ['face', 'Face'], ['cool', 'Stretches']];

function tickDnf() {
  if (!dnf) return;
  const s = (performance.now() - dnf.t0) / 1000;
  const el = $('t-dnf-time'); if (el) el.textContent = `${s.toFixed(1)} s`;
  requestAnimationFrame(tickDnf);
}

export function render() {
  const st = state(), a = answers(), L = log(), T = tests();
  const sf = safety(a, st);
  const wk = weekOf(st), ph = wk ? phaseOf(Math.min(12, wk)) : 0;
  const td = today(st, a);
  const days = st.days || ['1', '3', '5'];
  const strip = (() => {
    const now = new Date(), mon = new Date(now); mon.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    let h = '';
    for (let i = 0; i < 7; i++) {
      const d = new Date(mon); d.setDate(mon.getDate() + i); const iso = new Date(d.setHours(12)).toISOString().slice(0, 10), dow = String(d.getDay());
      const types = L.filter(e => e.date === iso).map(e => e.type), hard = types.some(x => x !== 'D'), face = types.includes('D');
      h += `<li class="${iso === todayISO() ? 'today' : ''}${days.includes(dow) ? ' pday' : ''}"><span>${DAYN[d.getDay()][0]}</span><b class="${hard ? 'hard' : ''}${face ? ' face' : ''}" aria-label="${DAYN[d.getDay()]}: ${hard ? 'neck session done' : days.includes(dow) ? 'neck day' : 'rest day'}${face ? ', face routine done' : ''}"></b></li>`;
    }
    return `<ol class="strip">${h}</ol>`;
  })();
  const sessCard = it => {
    const ses = buildSession(it.type, { answers: a, st, week: Math.max(1, wk || 1) });
    return `<article class="sess${it.done ? ' done' : ''}${it.type === 'D' ? ' daily' : ''}">
<div class="sess-top"><div><p class="eyebrow">${it.type === 'D' ? 'Every day' : `Week ${Math.max(1, wk || 1)} · ${PHASES[ph].name}`}${ses.tags?.length ? ` · <b class="tagx">${esc(ses.tags.join(' + '))}</b>` : ''}</p><h3>${esc(ses.name)}</h3><p class="muted">${esc(ses.sub)} · about ${ses.mins} min · ${new Set(ses.blocks.map(x => x.id)).size} exercises${ses.deload ? ' · lighter week' : ''}${it.done ? ' · <b>done today ✓</b>' : ''}</p></div>
<button class="primary play" data-start="${it.type}" aria-label="Start ${esc(ses.name)}"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>${it.done ? 'Again' : 'Start'}</button></div>
${ses.parts.map(p => `<div class="sess-part"><h4>${esc(p.name)}<small>${esc(partHead(p))}</small></h4><ol class="sess-list">${p.moves.map(mv => `<li><button class="mv-row" data-ex="${mv.id}" data-dose="${esc(doseLine(p, mv))}" aria-label="${esc(MOVES[mv.id].name)}, ${esc(doseText(mv))}. Open the form guide"><span class="mv-btn">${thumb(mv.id)}</span><span><b>${esc(MOVES[mv.id].name)}</b><small>${esc(doseText(mv))}${mv.notes.length ? ` · ${esc(mv.notes[0])}` : ''}</small></span></button></li>`).join('')}</ol></div>`).join('')}
<p class="small muted" style="margin:10px 0 0">Tap any exercise for its form guide.</p></article>`;
  };
  const neckT = T.filter(t => t.neck != null).map(t => ({ v: t.neck, label: shortDate(t.date) }));
  const dnfT = T.filter(t => t.dnf != null).map(t => ({ v: t.dnf, label: shortDate(t.date) }));
  const fhaT = T.filter(t => t.fha != null).map(t => ({ v: t.fha, label: shortDate(t.date) }));
  const lastTest = T.length ? T[T.length - 1].date : null;
  const testDue = !lastTest || (new Date(todayISO()) - new Date(lastTest)) / 864e5 >= 14;
  $('train').innerHTML = `
<section class="t-hero"><div class="wrap">
  <p class="eyebrow">12-week program</p>
  <h2>${wk ? (wk > 12 ? 'Program complete' : `Week ${wk} of 12`) : 'Neck, jaw & posture'}</h2>
  <p class="lead">${wk ? (wk > 12 ? 'You finished all 12 weeks. Keep going with phase 3, or restart for another round with your new levels.' : `${PHASES[ph].name} phase. ${PHASES[ph].note}`) : `${['', 'One', 'Two', 'Three', 'Four'][days.length] || 'Three'} hard neck circuit session${days.length === 1 ? '' : 's'} a week plus a daily ${buildSession('D', { answers: a, st }).mins}-minute face & posture routine. Every session is a follow-along video with the beat, rests and form cues done for you.`}</p>
  ${wk ? `<div class="wkbar" role="img" aria-label="Week ${Math.min(12, wk)} of 12"><i style="width:${Math.min(100, wk / 12 * 100).toFixed(1)}%"></i>${[4, 8].map(w => `<b style="left:${(w / 12 * 100).toFixed(1)}%"></b>`).join('')}</div><div class="wklab"><span>Foundation</span><span>Build</span><span>Intense</span></div>` : '<button class="primary" id="t-begin">Start week 1</button>'}
</div></section>
<div class="wrap t-body">
  ${sf.lock ? `<div class="alert"><b>Strength work is locked.</b> ${esc(sf.reason)}. Those need a doctor's OK first, so your neck days use the gentle version. If anything gets worse, tell a parent and see a doctor.</div>` : ''}
  ${sf.cautious ? `<div class="alert"><b>Careful mode.</b> ${esc(sf.reason)}, so head-off-the-bed moves are swapped for safer holds. <button class="mini" id="t-clear">A doctor or physio cleared me</button></div>` : ''}
  <section><h2>Today${td.restDay ? ' · rest day for the neck' : ''}</h2>${strip}<div class="sessions">${td.list.map(sessCard).join('')}</div>
  ${td.restDay ? `<p class="muted small">Neck days: ${days.map(d => DAYN[d]).join(', ')}. Muscles grow on rest days. Want to train today anyway? <button class="link" data-start="${L.filter(e => e.type !== 'D').length % 2 ? 'B' : 'A'}">Start a neck session</button></p>` : ''}</section>
  <section><h2>Rules that keep it safe</h2><ul class="rules"><li><b>Burn is fine, sharp pain is not.</b> Stop any move that hurts sharply, and tap "Pain" after it: next time it's made easier.</li><li><b>Stop the session</b> if you feel dizzy, tingly, numb, or get a headache, and tell a parent.</li><li><b>Never</b> use weights on your head, neck harnesses or wrestler's bridges. Not at your age.</li><li><b>Keep the beat.</b> 1 second up, 1 squeeze, 2 down. Fast up is fine; jerky is never fine, and the controlled way down is where the muscle grows.</li><li><b>Short rests are the point.</b> Circuits keep you working while one part of the neck recovers. Tap Easy between rounds and the next rounds get harder on the spot.</li><li><b>Rest days matter.</b> Max 4 neck sessions a week: the muscle grows between sessions.</li></ul></section>
  <section><h2>Progress</h2>
    <div class="charts"><figure><figcaption>Neck sessions per week</figcaption>${bars(L, days.length)}</figure>
    <figure><figcaption>Neck-flexor hold test</figcaption>${line(dnfT, { unit: ' s' })}</figure>
    <figure><figcaption>Neck size</figcaption>${line(neckT, { unit: ' cm' })}</figure>
    <figure><figcaption>Head-forward angle</figcaption>${line(fhaT, { unit: '°', goodUp: false })}</figure>
    ${[...new Set((st.recLog || []).map(r => r.id))].filter(id => MOVES[id]).map(id => `<figure><figcaption>Record attempts: ${esc(MOVES[id].name.toLowerCase())} · best ${st.rec?.[id] || 0}</figcaption>${line((st.recLog || []).filter(r => r.id === id).map(r => ({ v: r.n, label: shortDate(r.date) })), { unit: '' })}</figure>`).join('')}</div>
    ${(st.recLog || []).length ? '' : '<p class="muted small">Every third neck session ends with a record attempt: as many smooth reps of the main lift as you can, stopping at the first shaky one. Your records show up here.</p>'}
  </section>
  <section class="tests"><h2>Tests ${testDue ? '<span class="tag">due</span>' : ''}</h2><p class="muted">Every 2 weeks. They show the changes a mirror can't.</p>
    <div class="test"><h3>1 · Neck-flexor hold</h3><p>Lie on your back, knees bent. Tuck your chin, lift your head 2 cm, and hold as long as you can with your chin tucked. Stop when the chin pokes up or your head drops.${dnfT.length ? ` Best: <b>${Math.max(...dnfT.map(x => x.v))} s</b>.` : ''} Typical adults reach 30–40 s.</p>
      <div class="dnf"><svg class="thumb" viewBox="${MOVES.dnf.vb}" aria-hidden="true">${MOVES.dnf.draw({ u: 1, ph: 'hold', t: 0, side: 1 })}</svg><b id="t-dnf-time">0.0 s</b><button class="primary" id="t-dnf">Start the test</button></div></div>
    <div class="test"><h3>2 · Neck size</h3><p>Tape measure around your neck, just below the Adam's apple, level all round, not tight.</p>
      <div class="row"><label class="sr" for="t-neck">Neck size in centimetres</label><input id="t-neck" inputmode="decimal" placeholder="e.g. 32.5" autocomplete="off"><span>cm</span><button class="ghost" id="t-neck-save">Save</button></div><p class="small muted" id="t-neck-out"></p></div>
    <div class="test"><h3>3 · Posture photo</h3><p>Someone takes a photo of you from the side: standing relaxed, whole upper body in view, ear visible. The app measures how far your head sits in front of your shoulders.</p>
      <label class="btn ghost file"><input type="file" id="t-photo" accept="image/*">Add a side photo</label><p class="small muted" id="t-post-out" aria-live="polite"></p></div>
  </section>
  <section><h2>Your settings</h2>
    <h3 class="small-h">Neck days</h3><div class="days">${['1', '2', '3', '4', '5', '6', '0'].map(d => `<button class="opt${days.includes(d) ? ' on' : ''}" data-day="${d}" aria-pressed="${days.includes(d)}">${DAYN[d]}</button>`).join('')}<button class="ghost" id="t-days-save">Save days</button></div><p class="small muted" id="t-days-out">Pick 3 or 4 days, ideally with a rest day between.</p>
    <h3 class="small-h">Intensity</h3><div class="days">${Object.entries(LEVELS).map(([k, L]) => `<button class="opt${levelOf(a, st) === k ? ' on' : ''}" data-level="${k}" aria-pressed="${levelOf(a, st) === k}">${L.name}</button>`).join('')}</div>
    <p class="small muted">${{ easy: 'One round fewer, fewer reps, longer rests. Good for the first week or after a break.', hard: 'The full program.', max: 'An extra round on the circuits, more reps, shorter rests, and burnout sets and extra finishers from week 1.' }[levelOf(a, st)]}</p>
    ${st.start ? '<p><button class="link" id="t-restart">Restart the program from week 1</button></p>' : ''}
  </section>
  <section><h2>Exercise library</h2><p class="muted">Tap any move for its form guide: an animated demo, step by step, form checkpoints, common mistakes, and a follow-along with the right timing.</p>
    ${GROUPS.map(([g, label]) => `<h3 class="lib-h">${label}</h3><div class="lib">${Object.entries(MOVES).filter(([, m]) => m.group === g).map(([id, m]) => `<button class="lib-it" data-ex="${id}">${thumb(id)}<span>${esc(m.name)}</span><small>${esc(m.form?.target || '')}</small></button>`).join('')}</div>`).join('')}</section>
</div>`;
}
const shortDate = d => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
