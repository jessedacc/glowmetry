// The Train tab: today's sessions, the 12-week program, tests, progress charts and the exercise library.
import { MOVES } from './moves.js';
import { PHASES, state, saveState, log, addLog, tests, addTest, weekOf, phaseOf, buildSession, today, adjust, safety, todayISO } from './program.js';
import { openPlayer } from './player.js';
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
function bars(L) {
  const wk = {}, now = new Date();
  for (const e of L) if (e.type !== 'D') { const k = weekKey(new Date(e.date)); wk[k] = (wk[k] || 0) + 1; }
  const keys = []; for (let i = 7; i >= 0; i--) { const d = new Date(now); d.setDate(d.getDate() - 7 * i); keys.push(weekKey(d)); }
  const W = 320, h = 110, bw = 26, gap = (W - 8 * bw) / 9;
  return `<svg class="chart" viewBox="0 0 ${W} ${h}" role="img" aria-label="Neck sessions per week, last 8 weeks: ${keys.map(k => wk[k] || 0).join(', ')}">
<path d="M0 ${h - 22 - 3 * 22}H${W}" class="goal"/><text x="${W}" y="${h - 22 - 3 * 22 - 4}" class="ax end">goal 3</text>
${keys.map((k, i) => { const n = Math.min(4, wk[k] || 0), x = gap + i * (bw + gap); return `<rect x="${x.toFixed(1)}" y="${(h - 22 - n * 22).toFixed(1)}" width="${bw}" height="${(n * 22).toFixed(1)}" rx="5" class="bar${n >= 3 ? ' hit' : ''}"/><text x="${(x + bw / 2).toFixed(1)}" y="${h - 6}" class="ax mid">${i === 7 ? 'now' : `-${7 - i}w`}</text>`; }).join('')}</svg>`;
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
    if (!st.start) { st.start = todayISO(); st.days = a.days?.length ? a.days.slice(0, 3) : st.days; st.level = a.level || st.level; saveState(st); }
    const ses = buildSession(b.dataset.start, { answers: a, st: state() });
    openPlayer(ses, {
      onRpe: (id, r) => adjust(id, r),
      onFinish: ({ secs, rpe }) => { addLog({ date: todayISO(), type: ses.type, week: ses.week, secs, rpe }); render(); },
    });
  } else if (b.dataset.preview) {
    const id = b.dataset.preview, m = MOVES[id];
    const blk = { id, sets: 1, n: m.kind === 'reps' ? 4 : m.kind === 'hold' ? 10 : 20, rest: 0, tempo: m.tempo || [2, 1, 2, 0.5], sides: !!m.sides, notes: [] };
    openPlayer({ name: m.name, blocks: [blk] }, { preview: true });
  } else if (b.id === 't-begin') {
    st.start = todayISO(); st.days = a.days?.length ? a.days.slice(0, 3) : st.days; st.level = a.level || st.level; saveState(st); render();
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
  } else if (b.dataset.day) {
    b.classList.toggle('on'); b.setAttribute('aria-pressed', b.classList.contains('on'));
  } else if (b.dataset.level) {
    st.level = b.dataset.level; saveState(st); render();
  } else if (b.id === 't-restart') {
    if (confirm('Restart the 12-week program from week 1? Your log and tests stay.')) { st.start = todayISO(); st.adj = {}; saveState(st); render(); }
  }
}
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
<div class="sess-top"><div><p class="eyebrow">${it.type === 'D' ? 'Every day' : `Week ${Math.max(1, wk || 1)} · ${PHASES[ph].name}`}</p><h3>${esc(ses.name)}</h3><p class="muted">${esc(ses.sub)} · about ${ses.mins} min · ${ses.blocks.length} exercises${it.done ? ' · <b>done today ✓</b>' : ''}</p></div>
<button class="primary play" data-start="${it.type}" aria-label="Start ${esc(ses.name)}"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>${it.done ? 'Again' : 'Start'}</button></div>
<ol class="sess-list">${ses.blocks.map(bk => `<li><button class="mv-btn" data-preview="${bk.id}" aria-label="Preview ${esc(MOVES[bk.id].name)}">${thumb(bk.id)}</button><span><b>${esc(MOVES[bk.id].name)}</b><small>${bk.sets > 1 ? `${bk.sets} × ` : ''}${MOVES[bk.id].kind === 'reps' ? `${bk.n} reps${bk.tempo ? ` · ${bk.tempo[0]}-${bk.tempo[1]}-${bk.tempo[2]} tempo` : ''}` : `${bk.n} s`}${bk.sides ? ' each side' : ''}${bk.notes.length ? ` · ${esc(bk.notes[0])}` : ''}</small></span></li>`).join('')}</ol></article>`;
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
  <p class="lead">${wk ? (wk > 12 ? 'You finished all 12 weeks. Keep going with phase 3, or restart for another round with your new levels.' : `${PHASES[ph].name} phase. ${PHASES[ph].note}`) : `Three hard neck sessions a week plus a daily ${buildSession('D', { answers: a, st }).mins}-minute face & posture routine. Every session is a follow-along video with the timing done for you.`}</p>
  ${wk ? `<div class="wkbar" role="img" aria-label="Week ${Math.min(12, wk)} of 12"><i style="width:${Math.min(100, wk / 12 * 100).toFixed(1)}%"></i>${[4, 8].map(w => `<b style="left:${(w / 12 * 100).toFixed(1)}%"></b>`).join('')}</div><div class="wklab"><span>Foundation</span><span>Build</span><span>Intense</span></div>` : '<button class="primary" id="t-begin">Start week 1</button>'}
</div></section>
<div class="wrap t-body">
  ${sf.lock ? `<div class="alert"><b>Strength work is locked.</b> ${esc(sf.reason)}. Those need a doctor's OK first, so your neck days use the gentle version. If anything gets worse, tell a parent and see a doctor.</div>` : ''}
  ${sf.cautious ? `<div class="alert"><b>Careful mode.</b> ${esc(sf.reason)}, so head-off-the-bed moves are swapped for safer holds. <button class="mini" id="t-clear">A doctor or physio cleared me</button></div>` : ''}
  <section><h2>Today${td.restDay ? ' · rest day for the neck' : ''}</h2>${strip}<div class="sessions">${td.list.map(sessCard).join('')}</div>
  ${td.restDay ? `<p class="muted small">Neck days: ${days.map(d => DAYN[d]).join(', ')}. Muscles grow on rest days. Want to train today anyway? <button class="link" data-start="${L.filter(e => e.type !== 'D').length % 2 ? 'B' : 'A'}">Start a neck session</button></p>` : ''}</section>
  <section><h2>Rules that keep it safe</h2><ul class="rules"><li><b>Burn is fine, sharp pain is not.</b> Stop any move that hurts sharply, and tap "Pain" after it: next time it's made easier.</li><li><b>Stop the session</b> if you feel dizzy, tingly, numb, or get a headache, and tell a parent.</li><li><b>Never</b> use weights on your head, neck harnesses or wrestler's bridges. Not at your age.</li><li><b>Slow is hard.</b> 3-second lowering builds more muscle than more weight.</li><li><b>Rest days matter.</b> Max 4 neck sessions a week.</li></ul></section>
  <section><h2>Progress</h2>
    <div class="charts"><figure><figcaption>Neck sessions per week</figcaption>${bars(L)}</figure>
    <figure><figcaption>Neck-flexor hold test</figcaption>${line(dnfT, { unit: ' s' })}</figure>
    <figure><figcaption>Neck size</figcaption>${line(neckT, { unit: ' cm' })}</figure>
    <figure><figcaption>Head-forward angle</figcaption>${line(fhaT, { unit: '°', goodUp: false })}</figure></div>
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
    <h3 class="small-h">Neck days</h3><div class="days">${['1', '2', '3', '4', '5', '6', '0'].map(d => `<button class="opt${days.includes(d) ? ' on' : ''}" data-day="${d}" aria-pressed="${days.includes(d)}">${DAYN[d]}</button>`).join('')}<button class="ghost" id="t-days-save">Save days</button></div>
    <h3 class="small-h">Intensity</h3><div class="days">${[['easy', 'Start easier'], ['hard', 'Hard'], ['max', 'Max (hard mode)']].map(([k, l]) => `<button class="opt${(a.level || st.level) === k ? ' on' : ''}" data-level="${k}" aria-pressed="${(a.level || st.level) === k}">${l}</button>`).join('')}</div>
    ${a.level && a.level !== st.level ? '<p class="small muted">Your questionnaire answer sets this; change it there or here.</p>' : ''}
    ${st.start ? '<p><button class="link" id="t-restart">Restart the program from week 1</button></p>' : ''}
  </section>
  <section><h2>Exercise library</h2><p class="muted">Tap any move to watch it with the right form and timing.</p>
    <div class="lib">${Object.entries(MOVES).map(([id, m]) => `<button class="lib-it" data-preview="${id}">${thumb(id)}<span>${esc(m.name)}</span></button>`).join('')}</div></section>
</div>`;
}
const shortDate = d => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
