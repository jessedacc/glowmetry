// Training, posture, strength tests and sleep. Everything is saved on this device only.
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
};
const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const dayDate = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const short = d => d.toLocaleDateString(undefined, { month:'short', day:'numeric' });
export const TRACK_KEYS = { train:'glowmetry.train.v1', sleep:'glowmetry.sleep.v1' };

// Bodyweight only, built for 13 to 14 year olds: form first, then reps, then the next level.
// Each level: [name, how to do it].
const EX = {
  A: [
    { id:'push', name:'Push-ups', sets:3, lo:6, hi:12, unit:'reps', lv:[
      ['Wall push-ups', 'Hands on a wall at shoulder height, body straight, bring your chest to the wall.'],
      ['Incline push-ups', 'Hands on a sturdy table or bench. Keep your body in one straight line.'],
      ['Knee push-ups', 'On the floor from your knees. Elbows at about 45°, not flared out.'],
      ['Push-ups', 'Full plank, lower until your chest is a fist off the floor. Squeeze your glutes.'],
      ['Feet-up push-ups', 'Feet on a chair. Works the upper chest and shoulders harder.'],
      ['Diamond push-ups', 'Hands close together under your chest. Hits the triceps.'] ] },
    { id:'squat', name:'Squats', sets:3, lo:10, hi:15, unit:'reps', lv:[
      ['Squats', 'Feet shoulder-width, sit back and down, knees follow your toes, heels stay down.'],
      ['Pause squats', 'Hold for 2 seconds at the bottom of every rep.'],
      ['Split squats', 'One foot forward, one back. Lower the back knee toward the floor. Count each leg.'],
      ['Bulgarian split squats', 'Back foot up on a chair or bench. Count each leg.'],
      ['Jump squats', 'Squat, then jump. Land softly with bent knees.'] ] },
    { id:'pike', name:'Pike push-ups', sets:3, lo:5, hi:10, unit:'reps', lv:[
      ['Pike holds (seconds)', 'Hips high in an upside-down V. Hold and breathe; count seconds as reps.'],
      ['Pike push-ups', 'From the V, bend your elbows to bring your head toward the floor between your hands.'],
      ['Feet-up pike push-ups', 'Feet on a chair so your hips are over your shoulders.'] ] },
    { id:'plank', name:'Plank', sets:3, lo:20, hi:45, unit:'s', lv:[
      ['Knee plank', 'Forearms and knees, straight line from head to knees.'],
      ['Plank', 'Forearms and toes. Squeeze your glutes and don\'t let your hips sag.'],
      ['Plank shoulder taps', 'From a high plank, tap each shoulder without rocking your hips.'],
      ['Long plank', 'Elbows further forward than your shoulders. Much harder.'] ] },
    { id:'bridge', name:'Glute bridges', sets:2, lo:12, hi:15, unit:'reps', lv:[
      ['Glute bridges', 'On your back, knees bent. Push your hips up and squeeze for a second at the top.'],
      ['Single-leg bridges', 'Same with one foot off the floor. Count each leg.'] ] },
  ],
  B: [
    { id:'row', name:'Rows', sets:3, lo:8, hi:12, unit:'reps', lv:[
      ['Table rows, knees bent', 'Lie under a sturdy table, grip the edge, pull your chest up to it.'],
      ['Table rows, legs straight', 'Same, with your body straight like a plank.'],
      ['Bar rows', 'Low bar at a park or gym. Body straight, pull your chest to the bar.'],
      ['Feet-up rows', 'Feet up on a step or bench.'] ] },
    { id:'pull', name:'Pull-ups', sets:3, lo:3, hi:8, unit:'reps', note:'Needs a bar (park, gym or doorway bar). No bar: do an extra set of rows.', lv:[
      ['Negative pull-ups', 'Step up so your chin is over the bar, then lower yourself slowly over 5 seconds.'],
      ['Assisted pull-ups', 'Feet on a chair behind you; push with your legs only as much as you need.'],
      ['Chin-ups', 'Palms facing you, from a straight-arm hang to chin over the bar.'],
      ['Pull-ups', 'Palms facing away, from a straight-arm hang to chin over the bar.'] ] },
    { id:'lunge', name:'Lunges', sets:3, lo:8, hi:12, unit:'reps', per:'each leg', lv:[
      ['Reverse lunges', 'Step back and lower the back knee. Keep your front knee over your ankle.'],
      ['Walking lunges', 'Keep stepping forward, one lunge after another.'],
      ['Step-ups', 'Step up onto a sturdy chair or bench, driving through the front heel.'] ] },
    { id:'side', name:'Side plank', sets:2, lo:15, hi:30, unit:'s', per:'each side', lv:[
      ['Knee side plank', 'On one forearm and your knees, hips lifted.'],
      ['Side plank', 'Forearm and stacked feet, body in a straight line.'],
      ['Side plank with leg lift', 'Raise your top leg and hold it.'] ] },
    { id:'sup', name:'Supermans', sets:2, lo:10, hi:12, unit:'reps', lv:[
      ['Supermans', 'Face down. Lift arms and legs a few centimetres and hold for a second.'],
      ['Superman holds', 'Hold the top for 3 seconds every rep.'],
      ['Y-T-W raises', 'Face down. Lift your arms in a Y, then a T, then a W. One round is one rep.'] ] },
  ],
};

const POSTURE = [
  ['Chin tucks', '10 slow reps', 'Pull your head straight back, like making a double chin. Hold 2 seconds.'],
  ['Wall angels', '10 reps', 'Back, head and arms against a wall. Slide your arms up and down without them lifting off.'],
  ['Doorway chest stretch', '30 s each side', 'Forearm on the door frame, step through until you feel it across your chest.'],
  ['Shoulder blade squeezes', '15 reps', 'Squeeze your shoulder blades together and down. Hold 2 seconds.'],
  ['Hip flexor stretch', '30 s each side', 'Half kneeling. Squeeze the back glute and shift your hips forward.'],
  ['Dead hang (if you have a bar)', '20 to 30 s', 'Hang with straight arms and relaxed shoulders.'],
];

const TESTS = [
  { id:'push', name:'Max push-ups', short:'Push-ups', unit:'reps', note:'Full push-ups, chest near the floor every rep.' },
  { id:'pull', name:'Max pull-ups or chin-ups', short:'Pull-ups', unit:'reps', note:'0 is a fine start.' },
  { id:'plank', name:'Plank hold', short:'Plank', unit:'s', note:'Stop when your hips sag.' },
];

let T = null, sel = null, hooks = { tick() {} };
const load = () => { const t = store.get(TRACK_KEYS.train, {}); return { sessions: t.sessions || [], tests: t.tests || [], posture: t.posture || [], lv: t.lv || {} }; };
const save = () => store.set(TRACK_KEYS.train, T);
const unitOf = x => x.unit === 's' ? 'sec' : 'reps';
const best = id => { const v = T.tests.map(r => r[id]).filter(v => v != null); return v.length ? Math.max(...v) : null; };
function weekStart(d) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; }
function dayStreak(days) {
  const set = new Set(days), d = new Date(); let n = 0;
  if (!set.has(localDay(d))) d.setDate(d.getDate() - 1);
  while (set.has(localDay(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
const nextType = () => T.sessions[T.sessions.length - 1]?.type === 'A' ? 'B' : 'A';
function lastFor(id) {
  for (let i = T.sessions.length - 1; i >= 0; i--) { const e = T.sessions[i].ex[id]; if (e) return { ...e, t: T.sessions[i].t }; }
  return null;
}
// Ready for the next level after hitting the top of the range twice at this level.
function readyToLevel(x) {
  const lv = T.lv[x.id] ?? 0;
  if (lv >= x.lv.length - 1) return false;
  const hits = T.sessions.map(s => s.ex[x.id]).filter(e => e && e.lv === lv).slice(-2);
  return hits.length === 2 && hits.every(e => e.best >= x.hi);
}

function exRow(x) {
  const lv = Math.min(T.lv[x.id] ?? 0, x.lv.length - 1), last = lastFor(x.id), u = unitOf(x);
  return `<div class="ex">
    <div class="ex-h"><h3>${esc(x.name)}</h3><span class="tag">${x.sets} × ${x.lo}–${x.hi} ${u}${x.per ? ' ' + x.per : ''}</span>${readyToLevel(x) ? `<span class="tag in">Ready for level ${lv + 2}</span>` : ''}</div>
    <p class="muted">${esc(x.lv[lv][1])}${x.note ? ' ' + esc(x.note) : ''}</p>
    <div class="ex-c">
      <label>Level <select id="lv-${x.id}" data-x="${x.id}">${x.lv.map((l, i) => `<option value="${i}"${i === lv ? ' selected' : ''}>${i + 1}. ${esc(l[0])}</option>`).join('')}</select></label>
      <label>Best set <input type="number" inputmode="numeric" min="0" max="999" id="rp-${x.id}"> ${u}</label>
      <small class="muted">${last ? `Last: ${last.best} ${u}, ${esc(x.lv[last.lv]?.[0] ?? '')}, ${short(new Date(last.t))}` : 'Not logged yet'}</small>
    </div></div>`;
}
function renderExs() {
  const keep = {};
  for (const x of [...EX.A, ...EX.B]) { const el = $('rp-' + x.id); if (el) keep[x.id] = el.value; }
  $('exs').innerHTML = EX[sel].map(exRow).join('');
  for (const id in keep) { const el = $('rp-' + id); if (el) el.value = keep[id]; }
}
const say = (id, t) => { $(id).textContent = t; };

export function renderTrain() {
  T = load();
  const ws = weekStart(new Date()).getTime();
  $('train-big').innerHTML = `<div><b>${T.sessions.filter(s => s.t >= ws).length}/3</b>sessions this week</div><div><b>${T.posture.filter(k => dayDate(k).getTime() >= ws).length}/7</b>posture days</div><div><b>${T.sessions.length}</b>sessions in all</div>`;
  $('posture').innerHTML = POSTURE.map(([n, d, c]) => `<li><b>${esc(n)}</b> <span class="muted">· ${esc(d)}</span><small>${esc(c)}</small></li>`).join('');
  const done = T.posture.includes(localDay());
  $('post-done').textContent = done ? 'Done today ✓  Tap to undo' : 'Mark done for today';
  $('post-done').classList.toggle('primary', !done);
  $('post-streak').textContent = dayStreak(T.posture);
  if (!sel) sel = nextType();
  for (const k of ['A', 'B']) $('ss-' + k).checked = k === sel;
  $('sess-title').textContent = sel === 'A' ? 'Session A: push and legs' : 'Session B: pull and legs';
  $('sess-sub').textContent = `${sel === nextType() ? 'Up next. ' : ''}About 25 minutes. Rest 60 to 90 seconds between sets.`;
  renderExs();
  const lt = T.tests[T.tests.length - 1];
  $('test-due').textContent = lt ? `Last test ${short(new Date(lt.t))}. Next one due ${short(new Date(lt.t + 14 * 864e5))}.` : 'No test yet. Do the first one at the start of your next session.';
  $('tests-form').innerHTML = TESTS.map(t => `<label class="tst"><span><b>${esc(t.name)}</b><small class="muted">${esc(t.note)} Best so far: ${best(t.id) ?? '–'}</small></span><span><input type="number" inputmode="numeric" min="0" max="999" id="ts-${t.id}"> ${t.unit === 's' ? 'sec' : 'reps'}</span></label>`).join('');
}

export function renderSleep() {
  const v = store.get(TRACK_KEYS.sleep, {})[localDay()];
  $('sl-v').textContent = v == null ? '–' : `${v} h`;
}
function bumpSleep(d) {
  const s = store.get(TRACK_KEYS.sleep, {}), k = localDay();
  s[k] = Math.min(13, Math.max(3, (s[k] ?? 8 - d) + d));
  store.set(TRACK_KEYS.sleep, s); renderSleep();
}

function vbars(items, max, target, labels = true) {
  return `<div class="vb">${items.map(i => `<div class="vbc"><span class="vbv">${i.v ?? ''}</span><div class="vbt"><i style="height:${i.v ? Math.max(4, Math.min(100, i.v / max * 100)).toFixed(0) : 0}%"${target != null && i.v >= target ? ' class="hit"' : ''}></i></div>${labels ? `<span class="vbl">${esc(i.label)}</span>` : ''}</div>`).join('')}</div>`;
}

export function renderTrackProgress() {
  T = load();
  const ws = weekStart(new Date()), weeks = [];
  for (let i = 7; i >= 0; i--) {
    const a = new Date(ws); a.setDate(a.getDate() - 7 * i);
    const b = new Date(a); b.setDate(b.getDate() + 7);
    weeks.push({ label: a.toLocaleDateString(undefined, { month:'numeric', day:'numeric' }), v: T.sessions.filter(s => s.t >= a.getTime() && s.t < b.getTime()).length });
  }
  const sl = store.get(TRACK_KEYS.sleep, {}), nights = [];
  for (let i = 9; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); nights.push({ label: String(d.getDate()), v: sl[localDay(d)] ?? null }); }
  const logged = nights.filter(n => n.v != null);
  const avg = logged.length ? (logged.reduce((s, n) => s + n.v, 0) / logged.length).toFixed(1) : null;
  const tests = TESTS.map(t => {
    const rows = T.tests.filter(r => r[t.id] != null).slice(-6), mx = Math.max(1, ...rows.map(r => r[t.id]));
    return `<div><p class="tname"><b>${esc(t.short)}</b> <span class="muted">best ${best(t.id) ?? '–'}${t.unit === 's' ? ' s' : ''}</span></p>${rows.length ? vbars(rows.map(r => ({ v: r[t.id] })), mx * 1.15, null, false) : '<p class="muted">No tests yet.</p>'}</div>`;
  }).join('');
  $('track-prog').innerHTML = `
    <section><h3>Training sessions per week</h3><p class="muted">Goal: 3 a week. Weeks start on Monday.</p>${vbars(weeks, 4, 3)}</section>
    <section><h3>Sleep, last 10 nights</h3><p class="muted">${avg ? `Average ${avg} hours. Goal: 8 to 10.` : 'Log sleep on the Plan tab each morning.'}</p>${vbars(nights, 12, 8)}</section>
    <section><h3>Strength tests</h3><p class="muted">Your last six tests, oldest to newest.</p><div class="tgrid">${tests}</div></section>`;
}

export function initTrack(h) {
  hooks = h;
  T = load();
  for (const k of ['A', 'B']) $('ss-' + k).addEventListener('change', () => { sel = k; renderTrain(); say('sess-msg', ''); });
  $('exs').addEventListener('change', e => {
    const id = e.target.dataset.x; if (!id) return;
    T = load(); T.lv[id] = +e.target.value; save(); renderExs();
  });
  $('sess-done').addEventListener('click', () => {
    T = load();
    const ex = {};
    for (const x of EX[sel]) {
      const el = $('rp-' + x.id), v = parseInt(el.value, 10);
      if (el.value !== '' && v >= 0 && v < 1000) ex[x.id] = { lv: T.lv[x.id] ?? 0, best: v };
    }
    if (!Object.keys(ex).length) { say('sess-msg', 'Type in at least one best set first.'); return; }
    T.sessions.push({ t: Date.now(), type: sel, ex }); save();
    hooks.tick('move');
    const was = sel; sel = null;
    for (const x of EX[was]) $('rp-' + x.id).value = '';
    renderTrain();
    say('sess-msg', `Saved session ${was}. Next: session ${nextType()}, after a rest day.`);
  });
  $('post-done').addEventListener('click', () => {
    T = load();
    const k = localDay(), set = new Set(T.posture);
    if (set.has(k)) set.delete(k); else { set.add(k); hooks.tick('posture'); }
    T.posture = [...set].sort(); save(); renderTrain();
  });
  $('test-save').addEventListener('click', () => {
    T = load();
    const r = { t: Date.now() }; let any = false;
    for (const t of TESTS) {
      const el = $('ts-' + t.id), v = parseInt(el.value, 10);
      if (el.value !== '' && v >= 0 && v < 1000) { r[t.id] = v; any = true; }
    }
    if (!any) { say('test-msg', 'Type in at least one result.'); return; }
    T.tests.push(r); save(); renderTrain();
    say('test-msg', 'Saved. The chart is on the Progress tab.');
  });
  $('sl-m').addEventListener('click', () => bumpSleep(-0.5));
  $('sl-p').addEventListener('click', () => bumpSleep(0.5));
  renderSleep();
}
