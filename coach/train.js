// Train tab: bodyweight program that levels up, follow-along player with an animated figure, music and voice, fitness tests.
import { EX, draw, animateAll, cycleOf } from './figure.js';
import { P, S, save, did, today, isTrainDay } from './plan.js';
import { $, esc, settings, saveSettings, addDays, monday, niceDate, DAY_SHORT, weekday } from './store.js';
import { ACT, sheet, body, toast, ICON, say, beep, keepAwake, fmtTime, audio, plural } from './ui.js';
import { columns, line } from './charts.js';
import { createMusic, STYLES } from '../music.js';

// Form notes for every move
const INFO = {
  squat: { mus: 'Legs and glutes', setup: 'Feet shoulder-width, toes turned out a little.', pts: ['Sit your hips back and down, like sitting on a chair', 'Knees follow your toes, never cave in', 'Chest up, heels down the whole time', 'Go as low as you can with a flat back'], err: ['Heels lifting: shift weight back to mid-foot', 'Knees falling in: push them out over your little toes'], easy: 'Squat down to a chair and stand back up', hard: 'Jump squats, or pause 2 s at the bottom' },
  pushup: { mus: 'Chest, shoulders, arms, core', setup: 'Hands a bit wider than shoulders, body in one straight line.', pts: ['Squeeze your glutes and brace your stomach', 'Lower your chest to a fist above the floor', 'Elbows at about 45°, not flared out', 'Push the floor away until your arms are straight'], err: ['Hips sagging: squeeze glutes harder', 'Head dropping: look at the floor just ahead of your hands'], easy: 'Knee push-ups or incline push-ups', hard: 'Slow 3-second lowering, or feet on a step' },
  kneepush: { mus: 'Chest, shoulders, arms', setup: 'Knees on the floor (use a towel), body straight from knees to head.', pts: ['Hips stay in line, don’t stick your butt up', 'Chest goes down between your hands', 'Elbows at about 45°', 'Full push to straight arms'], err: ['Only moving your head: lower your whole chest'], easy: 'Wall push-ups', hard: 'Full push-ups' },
  incline: { mus: 'Chest, shoulders, arms', setup: 'Hands on a sturdy chair, bench or table edge that can’t slide.', pts: ['Body in a straight line', 'Lower your chest to the edge', 'Elbows at about 45°', 'Push all the way up'], err: ['Hips sagging: squeeze your glutes'], easy: 'Use a higher surface', hard: 'Lower surface, then floor push-ups' },
  lunge: { mus: 'Legs and glutes, balance', setup: 'Stand tall, hands on hips or by your sides.', pts: ['Step one foot back and lower your back knee toward the floor', 'Front knee over your ankle', 'Torso upright', 'Push through the front heel to stand. Switch legs each rep'], err: ['Front knee shooting forward: step back further', 'Wobbling: slow down, look at one spot'], easy: 'Smaller step, hold a wall', hard: 'Pause 2 s at the bottom' },
  bridge: { mus: 'Glutes and hamstrings, good for posture', setup: 'Lie on your back, knees bent, feet flat, hip-width apart.', pts: ['Push through your heels', 'Lift until shoulders, hips and knees are in a line', 'Squeeze your glutes hard at the top for a second', 'Lower slowly'], err: ['Arching your lower back: stop at the straight line', 'Feeling it in hamstrings only: move feet closer'], easy: 'Smaller lift', hard: 'Single-leg bridges' },
  plank: { mus: 'Core and shoulders', setup: 'Forearms on the floor, elbows under shoulders, up on your toes.', pts: ['Straight line from head to heels', 'Squeeze glutes and pull belly button in', 'Push the floor away with your forearms', 'Breathe slowly the whole time'], err: ['Hips too high or sagging: line them up', 'Holding your breath: breathe!'], easy: 'Knees down', hard: 'Lift one foot, or reach one arm forward' },
  climber: { mus: 'Core, shoulders, cardio', setup: 'High plank: hands under shoulders, arms straight.', pts: ['Drive one knee toward your chest, then switch fast', 'Hips stay low and level', 'Shoulders over your hands'], err: ['Hips bouncing up: slow down and brace'], easy: 'Step the knees in slowly', hard: 'Faster, or cross the knee to the opposite elbow' },
  superman: { mus: 'Lower back, upper back, glutes: posture muscles', setup: 'Lie face down, arms stretched forward.', pts: ['Lift arms, chest and legs a few inches', 'Look at the floor, keep your neck long', 'Squeeze your glutes and shoulder blades', 'Hold, then lower slowly'], err: ['Cranking your head up: look down'], easy: 'Lift only arms, then only legs', hard: 'Hold 3 s at the top' },
  deadbug: { mus: 'Deep core', setup: 'On your back, arms up, knees bent 90° over your hips.', pts: ['Press your lower back into the floor', 'Lower the opposite arm and leg slowly', 'Breathe out as you reach', 'Come back and switch'], err: ['Back arching off the floor: smaller movement'], easy: 'Move only the legs', hard: 'Slower, 3 s each way' },
  birddog: { mus: 'Core, back and balance', setup: 'Hands under shoulders, knees under hips, back flat.', pts: ['Reach one arm forward and the opposite leg back', 'Keep your hips level, like a glass of water on your back', 'Hold for a second', 'Switch sides'], err: ['Twisting hips: lift the leg lower'], easy: 'Only the leg or only the arm', hard: 'Hold 3 s, touch elbow to knee between reps' },
  wallsit: { mus: 'Thighs, endurance', setup: 'Back flat against a wall, slide down until your knees are at 90°.', pts: ['Knees over ankles, not past toes', 'Back and head on the wall', 'Breathe and hold'], err: ['Hands pushing on thighs: arms forward or crossed'], easy: 'Sit higher', hard: 'Lower, or lift one heel' },
  calf: { mus: 'Calves, ankles', setup: 'Stand tall, hold a wall for balance if you need.', pts: ['Rise all the way onto the balls of your feet', 'Pause at the top', 'Lower slowly'], err: ['Bouncing: slow down'], easy: 'Smaller range', hard: 'One leg at a time, or on a step' },
  jumpsquat: { mus: 'Legs, power, cardio', setup: 'Feet shoulder-width.', pts: ['Squat down, then jump up explosively', 'Land softly on the balls of your feet, knees bent', 'Go straight into the next rep'], err: ['Loud landings: land quieter, bend more'], easy: 'Regular squats with a fast stand', hard: 'Higher jumps' },
  highknee: { mus: 'Cardio, hip flexors', setup: 'Stand tall.', pts: ['Drive your knees up to hip height', 'Pump your arms', 'Stay on the balls of your feet'], err: ['Leaning back: stay tall'], easy: 'March in place', hard: 'Faster' },
  march: { mus: 'Warm-up', setup: 'Stand tall.', pts: ['Lift knees, swing arms', 'Breathe and loosen up'], err: [], easy: '', hard: '' },
  pullup: { mus: 'Back, arms, grip: the V-shape muscles', setup: 'Grab the bar a bit wider than shoulders, palms away (or toward you for chin-ups).', pts: ['Start from a dead hang, shoulders pulled down', 'Pull your chest toward the bar', 'Chin over the bar', 'Lower all the way, slowly'], err: ['Kicking: keep legs still', 'Half reps: full hang at the bottom'], easy: 'Jump up and lower slowly for 3–5 s (negatives), or just hang', hard: 'Pause at the top' },
  hipstretch: { mus: 'Hip flexors: helps posture', setup: 'Kneel on one knee (use a towel), other foot in front.', pts: ['Squeeze the glute of the back leg', 'Shift your hips forward gently', 'Stay tall', 'Switch sides halfway'], err: ['Arching your lower back: tuck your hips under'], easy: '', hard: '' },
  child: { mus: 'Back and hips: relax', setup: 'Kneel, sit back on your heels, reach your arms forward.', pts: ['Let your chest sink toward the floor', 'Breathe slowly into your back'], err: [], easy: '', hard: '' },
};

const STAGES = [[30, 30], [35, 25], [40, 20], [40, 15], [45, 15], [50, 10]];
const SESS = {
  A: { name: 'Strength', moves: ['squat', 'PUSH', 'bridge', 'plank', 'superman', 'PULL'] },
  B: { name: 'Athletic', moves: ['lunge', 'PUSH', 'deadbug', 'climber', 'birddog', 'PULL'] },
  C: { name: 'Power', moves: ['JUMP', 'PUSH', 'wallsit', 'highknee', 'calf', 'plank'] },
  Q: { name: 'Quick 7', note: 'One fast round, no warm-up. For busy days.', moves: ['highknee', 'squat', 'PUSH', 'plank', 'lunge', 'climber', 'bridge'] },
  M: { name: 'Posture & mobility', note: 'Slow and controlled. Good on rest days.', moves: ['birddog', 'deadbug', 'superman', 'bridge', 'hipstretch', 'child'] },
};
const ROT = ['A', 'B', 'C'];
const stage = () => S.work.stage || 1;
const hasEq = e => (P.equip || []).includes(e);
function resolveMove(m) {
  const st = stage(), exp = P.exp || 'new';
  if (m === 'PUSH') return (exp === 'new' && st < 3) || (exp === 'some' && st < 2) ? (hasEq('bench') ? 'incline' : 'kneepush') : 'pushup';
  if (m === 'PULL') return hasEq('bar') ? 'pullup' : null;
  if (m === 'JUMP') return exp === 'new' && st < 3 ? 'squat' : 'jumpsquat';
  return m;
}
export const nextId = () => ROT[(S.work.next || 0) % ROT.length];
export function build(id) {
  const s = SESS[id], quick = id === 'Q', mob = id === 'M';
  const [W, R] = quick ? [30, 10] : mob ? [40, 15] : STAGES[stage() - 1];
  const rounds = quick ? 1 : mob ? 2 : ({ 15: 2, 25: 3, 35: 4 })[P.trainLen] || 3;
  const moves = s.moves.map(resolveMove).filter(Boolean);
  const segs = [], push = o => segs.push(o);
  if (!quick) {
    push({ k: 'intro', dur: 6, ex: mob ? moves[0] : 'march', pk: 'warm' });
    if (!mob) {
      const warm = [['march', 30, 'March in place', 1], ['squat', 30, 'Slow squats', 0.7], ['lunge', 30, 'Easy lunges', 0.8]];
      warm.forEach(([ex, d, name, speed], i) => { push({ k: 'warm', dur: d, ex, name, speed, pk: 'warm' }); push({ k: 'gap', dur: i < 2 ? 4 : 8, ex: i < 2 ? warm[i + 1][0] : moves[0], pk: 'warm' }); });
    }
  } else push({ k: 'intro', dur: 6, ex: moves[0], pk: 'set' });
  for (let r = 1; r <= rounds; r++) {
    const fin = rounds > 1 && r === rounds && !mob;
    moves.forEach((ex, i) => {
      push({ k: 'work', dur: W, ex, round: r, rounds, i, n: moves.length, pk: fin ? 'finisher' : 'set', speed: mob ? 0.8 : 1 });
      const lastOfRound = i === moves.length - 1;
      if (!lastOfRound) push({ k: 'rest', dur: R, ex: moves[i + 1], pk: fin ? 'finisher' : 'set' });
      else if (r < rounds) push({ k: 'rest', dur: 45, ex: moves[0], why: 'round', pk: 'set' });
    });
  }
  if (!quick) {
    push({ k: 'gap', dur: 6, ex: 'hipstretch', pk: 'cool' });
    push({ k: 'cool', dur: 40, ex: 'hipstretch', name: 'Hip flexor stretch', note: 'Switch legs halfway', pk: 'cool', speed: 1 });
    push({ k: 'cool', dur: 30, ex: 'child', name: 'Child’s pose', pk: 'cool', speed: 1 });
  }
  let t = 0;
  for (const x of segs) { x.t0 = t; t += x.dur; }
  segs.push({ k: 'done', dur: 0, t0: t, pk: 'cool' });
  return { id, name: s.name, W, R, rounds, moves, segs, total: t };
}
export const workoutTitle = () => `Workout: ${SESS[nextId()].name}`;
export const workoutMin = () => Math.round(build(nextId()).total / 60);

// ---------- tab ----------
export function renderTrain() {
  const id = nextId(), b = build(id), td = isTrainDay(today()), m = monday(today());
  const doneDays = new Set(S.work.log.map(l => l.date));
  const dots = [0, 1, 2, 3, 4, 5, 6].map(i => { const k = addDays(m, i); return `<i class="${doneDays.has(k) ? 'on' : (P.trainDays || []).includes(weekday(k)) ? 'plan' : ''}" title="${DAY_SHORT[weekday(k)]}"></i>`; }).join('');
  const thisWeek = S.work.log.filter(l => l.date >= m).length, planned = (P.trainDays || []).length;
  const weeks = [];
  for (let w = 7; w >= 0; w--) { const ws = addDays(m, -7 * w), we = addDays(ws, 7); weeks.push({ label: w === 0 ? 'now' : w % 2 === 0 ? `-${w}w` : '', v: S.work.log.filter(l => l.date >= ws && l.date < we).length, tip: `Week of ${niceDate(ws, { month: 'short', day: 'numeric' })}`, now: w === 0 }); }
  const tests = S.work.tests;
  const tl = (key, unit, title) => tests.length ? line(tests.map(x => ({ label: niceDate(x.date, { month: 'short', day: 'numeric' }), v: x[key] || 0 })), { min: 0, fmt: v => `${v}${unit}`, title }) : '';
  const recent = S.work.log.slice(-5).reverse();
  $('v-train').innerHTML = `<div class="hello"><p class="eyebrow">Level ${stage()} of 6 · ${plural(S.work.log.length, 'workout')} done</p><h1>Train</h1></div>
  <div class="card nextw"><canvas class="fig" data-ex="${b.moves[0]}"></canvas>
    <p class="eyebrow">${td ? 'Today’s workout' : 'Next workout'}</p><h2>${esc(b.name)}</h2>
    <p class="sub">${b.moves.length} moves · ${b.rounds} rounds · ${b.W} s on, ${b.R} s rest · about ${Math.round(b.total / 60)} min</p>
    <button class="primary big" data-act="wstart" data-sid="${id}">${ICON.play} Start workout</button>
    <button class="ghost" data-act="wpreview" data-sid="${id}">See the moves</button></div>
  <div class="card"><h3>This week · ${thisWeek} of ${planned}</h3><div class="wdots">${dots}</div><p class="sub" style="margin-top:8px">Filled: done. Dashed: your workout days. Rest days matter: muscles grow while you recover.</p></div>
  <h2 class="h2">Other sessions</h2><div class="slist">
    ${['A', 'B', 'C', 'Q', 'M'].filter(x => x !== id).map(x => { const bb = build(x); return `<button class="sbtn" data-act="wpreview" data-sid="${x}"><canvas class="fig" data-ex="${bb.moves[0]}"></canvas><div><b>${esc(bb.name)}</b><span>${esc(SESS[x].note || `${bb.moves.length} moves · ${bb.rounds} rounds`)} · ${Math.round(bb.total / 60)} min</span></div></button>`; }).join('')}
  </div>
  <div class="card"><h3>Fitness test</h3><p class="sub">Every two weeks: max push-ups, squats in 60 seconds and your longest plank. The best way to see yourself get stronger.</p>
    ${tests.length ? `<p style="margin-top:8px">Last: <b>${tests[tests.length - 1].push}</b> push-ups · <b>${tests[tests.length - 1].squat}</b> squats · <b>${fmtTime(tests[tests.length - 1].plank)}</b> plank</p>` : ''}
    <div class="sh-acts"><button class="secondary" data-act="wtest">${tests.length ? 'Do the test again' : 'Take the test'}</button></div>
    ${tests.length > 1 ? `<h3 class="h3">Push-ups</h3>${tl('push', '', 'Push-ups')}<h3 class="h3">Squats in 60 s</h3>${tl('squat', '', 'Squats')}<h3 class="h3">Plank (seconds)</h3>${tl('plank', 's', 'Plank seconds')}` : ''}</div>
  <h2 class="h2">Moves</h2><div class="exgrid">${Object.keys(INFO).filter(k => k !== 'march').map(k => `<button class="exb" data-act="wex" data-ex="${k}"><canvas class="fig" data-ex="${k}"></canvas>${esc(EX[k].name)}<small>${esc(INFO[k].mus)}</small></button>`).join('')}</div>
  <h2 class="h2">History</h2><div class="card"><h3>Workouts per week</h3>${columns(weeks, { goal: planned, goalLabel: `goal ${planned}`, title: 'Workouts', max: Math.max(planned, ...weeks.map(w => w.v)) })}
    ${recent.length ? recent.map(l => `<div class="wlog"><b>${esc(SESS[l.sid]?.name || 'Workout')}</b><span>${esc(niceDate(l.date, { weekday: 'short', month: 'short', day: 'numeric' }))} · ${l.min} min · ${esc(l.rpe || '')}</span></div>`).join('') : '<p class="sub">Your workouts will show here.</p>'}</div>`;
  animateAll($('v-train'));
}

// ---------- sheets ----------
ACT.wpreview = el => {
  const b = build(el.dataset.sid);
  const d = sheet(`<p class="eyebrow">${b.rounds} rounds · ${b.W} s on · ${b.R} s rest · ~${Math.round(b.total / 60)} min</p><h2 class="sh-title">${esc(b.name)}</h2>
    ${SESS[b.id].note ? `<p class="sub">${esc(SESS[b.id].note)}</p>` : ''}
    <div class="slist" style="margin-top:12px">${b.moves.map(m => `<button class="sbtn" data-act="wex" data-ex="${m}"><canvas class="fig" data-ex="${m}"></canvas><div><b>${esc(EX[m].name)}</b><span>${esc(target(m, b.W, 1))}</span></div></button>`).join('')}</div>
    <div class="sh-acts"><button class="primary big" data-act="wstart" data-sid="${b.id}">${ICON.play} Start</button></div>`);
  animateAll(d);
};
ACT.wex = el => {
  const k = el.dataset.ex, I = INFO[k] || {};
  const d = sheet(`<div class="exsheet"><canvas class="fig" data-ex="${k}"></canvas></div><p class="eyebrow">${esc(I.mus || '')}</p><h2 class="sh-title">${esc(EX[k].name)}</h2>
    <p class="how">${esc(I.setup || '')}</p><h3 class="h3">Form</h3><ol class="plain pts">${(I.pts || []).map(x => `<li>${esc(x)}</li>`).join('')}</ol>
    ${I.err?.length ? `<h3 class="h3">Common mistakes</h3><ul class="plain">${I.err.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    ${I.easy ? `<p class="sub" style="margin-top:12px"><b>Easier:</b> ${esc(I.easy)}</p>` : ''}${I.hard ? `<p class="sub"><b>Harder:</b> ${esc(I.hard)}</p>` : ''}
    <p class="sub" style="margin-top:12px">Sharp pain means stop. Burning muscles are normal; pain in joints is not.</p>`);
  animateAll(d);
};
function target(ex, W, speed = 1) {
  const e = EX[ex];
  if (e.hold) return 'Hold strong, breathe';
  const n = Math.max(1, Math.floor(W / cycleOf(ex, speed)));
  return e.alt ? `Aim for about ${n} reps, alternating sides` : `Aim for about ${n} reps`;
}

// ---------- the player ----------
let R = null, mus = null;
function audioSession(on) { try { if (navigator.audioSession) navigator.audioSession.type = on ? 'playback' : 'auto'; } catch {} }
const segAt = t => { const s = R.b.segs; let i = R.i; while (i < s.length - 1 && t >= s[i + 1].t0) i++; while (i > 0 && t < s[i].t0) i--; return i; };
function moodAt(t) {
  if (!R) return { m: 'done', pi: 0 };
  const s = R.b.segs, i = Math.min(s.length - 1, Math.max(0, (() => { let j = 0; while (j < s.length - 1 && t >= s[j + 1].t0) j++; return j; })())), x = s[i], nx = s[i + 1];
  const m = x.k === 'done' ? 'done' : x.k === 'intro' ? 'intro' : x.k === 'gap' ? 'gap' : x.k === 'rest' ? (x.dur <= 5 ? 'gap' : 'rest') : x.k === 'cool' ? 'rest' : x.pk === 'finisher' ? 'burn' : 'work';
  const pi = x.pk === 'warm' ? 0 : x.pk === 'cool' ? 3 : x.pk === 'finisher' ? 2 : 1;
  return { m, toEnd: x.t0 + x.dur - t, nextWork: !!nx && ['work', 'warm'].includes(nx.k), pi, pk: x.pk, sk: R.b.id === 'M' ? 'D' : R.b.id };
}
ACT.wstart = el => { document.querySelectorAll('dialog.sheet[open]').forEach(d => d.close()); startSession(el.dataset.sid); };
export function startNext() { startSession(nextId()); }
function startSession(id) {
  const b = build(id), set = settings();
  const a = audio();
  try { if (a && !mus) mus = createMusic(a); } catch { mus = null; }
  try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch {}
  R = { b, el: 0, i: 0, playing: false, last: 0, said: new Set(), raf: 0, done: false };
  if (mus) { mus.begin({ seed: (Math.random() * 2 ** 31) | 0, moodAt }); mus.set({ style: set.music, vol: set.musicVol }); }
  const d = sheet(`<div class="rn-top"><div class="rn-prog"><i id="rn-pb"></i></div>
      <button class="icon" id="rn-music" data-act="rnMusic" aria-label="Music">${ICON.music}</button><button class="icon" id="rn-voice" data-act="rnVoice" aria-label="Voice">${ICON.voice}</button></div>
    <div class="rn-stage"><canvas id="rn-fig" class="fig"></canvas><span class="rn-phase" id="rn-phase">GET READY</span></div>
    <div class="rn-info"><p class="rn-sub" id="rn-sub"></p><h2 class="rn-name" id="rn-name"></h2><p class="rn-target" id="rn-target"></p>
      <div class="rn-time" id="rn-time">0:00</div><p class="rn-cue" id="rn-cue"></p><p class="rn-next" id="rn-next"></p></div>
    <div class="rn-ctl"><button class="icon" data-act="rnBack" aria-label="Previous">${ICON.back}</button><button class="play" id="rn-play" data-act="rnPlay" aria-label="Pause">${ICON.pause}</button><button class="icon" data-act="rnSkip" aria-label="Next">${ICON.skip}</button></div>`,
    { cls: 'full runner', label: b.name, onClose: stopSession });
  d.dataset.busy = '1';
  R.d = d;
  syncOpts();
  play(true);
}
function syncOpts() {
  const s = settings();
  $('rn-music')?.classList.toggle('off', s.music === 'off');
  $('rn-voice')?.classList.toggle('off', !s.voice);
  const m = $('rn-music'); if (m) m.setAttribute('aria-label', `Music: ${STYLES.find(x => x[0] === s.music)?.[1] || 'Off'}`);
}
function play(on) {
  if (!R) return;
  R.playing = on;
  $('rn-play').innerHTML = on ? ICON.pause : ICON.play;
  $('rn-play').setAttribute('aria-label', on ? 'Pause' : 'Play');
  keepAwake(on);
  if (on) { audioSession(settings().music !== 'off'); mus?.start(R.el); R.last = performance.now(); if (!R.raf) R.raf = requestAnimationFrame(tick); }
  else { mus?.stop(); try { speechSynthesis.cancel(); } catch {} }
}
function stopSession() {
  if (!R) return;
  cancelAnimationFrame(R.raf); mus?.stop(); keepAwake(false); audioSession(false);
  try { speechSynthesis.cancel(); } catch {}
  R = null;
}
ACT.rnPlay = () => play(!R.playing);
ACT.rnSkip = () => { const s = R.b.segs, i = segAt(R.el); jump(s[Math.min(s.length - 1, i + 1)].t0); };
ACT.rnBack = () => { const s = R.b.segs, i = segAt(R.el); jump(R.el - s[i].t0 > 2 || i === 0 ? s[i].t0 : s[i - 1].t0); };
function jump(t) { R.el = t; R.said = new Set([...R.said].filter(k => Number(k.split(':')[0]) < segAt(t))); try { speechSynthesis.cancel(); } catch {} if (R.playing) mus?.start(t); render(); }
ACT.rnMusic = () => {
  const s = settings(), i = STYLES.findIndex(x => x[0] === s.music);
  s.music = STYLES[(i + 1) % STYLES.length][0]; saveSettings(s);
  mus?.set({ style: s.music });
  if (s.music === 'off') { mus?.stop(); audioSession(false); } else if (R?.playing) { audioSession(true); mus?.start(R.el); }
  toast(`Music: ${STYLES.find(x => x[0] === s.music)[1]}`, { ms: 1200 });
  syncOpts();
};
ACT.rnVoice = () => { const s = settings(); s.voice = !s.voice; saveSettings(s); if (!s.voice) try { speechSynthesis.cancel(); } catch {} syncOpts(); toast(s.voice ? 'Voice on' : 'Voice off', { ms: 1000 }); };
document.addEventListener('visibilitychange', () => { if (document.hidden && R?.playing) play(false); });

function talk(key, text) {
  if (!R || R.said.has(key)) return;
  R.said.add(key);
  const u = say(text);
  if (u && mus) { u.onstart = () => mus.duck(true, 1 + text.length * 0.08); u.onend = u.onerror = () => mus.duck(false); }
}
function tick(ts) {
  if (!R) return;
  R.raf = 0;
  if (R.playing) {
    const dt = Math.min(0.25, (ts - R.last) / 1000);
    R.el += dt;
    mus?.pump(R.el);
  }
  R.last = ts;
  render();
  if (R && R.playing && !R.done) R.raf = requestAnimationFrame(tick);
}
const CUES = { start: ['Let’s go!', 'Go!', 'Start!', 'Work!'], ten: ['Ten seconds!', 'Ten more!', 'Ten left, push!'], half: ['Halfway.', 'Halfway there.', 'Keep that form.'] };
const pk = a => a[(Math.random() * a.length) | 0];
function render() {
  if (!R) return;
  const b = R.b, i = segAt(R.el), x = b.segs[i]; R.i = i;
  if (x.k === 'done') return finish();
  const left = x.t0 + x.dur - R.el, inSeg = R.el - x.t0;
  const nx = b.segs.slice(i + 1).find(s => s.k === 'work' || s.k === 'warm' || s.k === 'cool');
  const showEx = x.k === 'rest' || x.k === 'gap' || x.k === 'intro' ? (x.ex || nx?.ex) : x.ex;
  const fig = $('rn-fig');
  draw(fig, showEx, inSeg, { speed: (x.k === 'rest' || x.k === 'gap' || x.k === 'intro') ? 0.6 : (x.speed || 1), still: !R.playing && false });
  $('rn-pb').style.width = (R.el / b.total * 100) + '%';
  $('rn-time').textContent = fmtTime(Math.ceil(left - 1e-3));
  const ph = $('rn-phase');
  const name = x.name || EX[showEx]?.name || '';
  if (x.k === 'work') {
    ph.textContent = 'WORK'; ph.className = 'rn-phase';
    $('rn-sub').textContent = `Round ${x.round} of ${x.rounds} · Move ${x.i + 1} of ${x.n}${x.pk === 'finisher' ? ' · Last round, empty the tank' : ''}`;
    $('rn-name').textContent = name; $('rn-target').textContent = target(x.ex, x.dur, x.speed);
    const pts = INFO[x.ex]?.pts || [];
    $('rn-cue').textContent = pts.length ? pts[Math.floor(inSeg / 8) % pts.length] : '';
    $('rn-next').textContent = nx && nx !== x ? `Next: ${nx.name || EX[nx.ex].name}` : '';
    talk(i + ':go', `${name}. ${pk(CUES.start)}`);
    if (x.dur >= 30 && inSeg >= x.dur / 2) talk(i + ':half', pts.length ? pts[(i + x.round) % pts.length] : pk(CUES.half));
    if (left <= 10.2 && x.dur >= 25) talk(i + ':ten', pk(CUES.ten));
  } else if (x.k === 'warm' || x.k === 'cool') {
    ph.textContent = x.k === 'warm' ? 'WARM-UP' : 'COOL-DOWN'; ph.className = 'rn-phase rest';
    $('rn-sub').textContent = x.k === 'warm' ? 'Loosen up, easy pace' : 'Breathe slowly';
    $('rn-name').textContent = name; $('rn-target').textContent = x.note || (x.k === 'warm' ? 'Follow the figure' : 'Hold and relax');
    $('rn-cue').textContent = ''; $('rn-next').textContent = nx && nx !== x ? `Next: ${nx.name || EX[nx.ex].name}` : '';
    talk(i + ':go', x.k === 'warm' ? `Warm-up. ${name}.` : `${name}. ${x.note || 'Breathe slowly.'}`);
    if (x.note && inSeg >= x.dur / 2) talk(i + ':half', 'Switch legs.');
  } else {
    const restLike = x.k === 'rest';
    ph.textContent = x.k === 'intro' ? 'GET READY' : restLike ? (x.why === 'round' ? 'ROUND REST' : 'REST') : 'NEXT UP'; ph.className = 'rn-phase rest';
    const up = b.segs.slice(i + 1).find(s => s.k === 'work' || s.k === 'warm' || s.k === 'cool');
    $('rn-sub').textContent = x.why === 'round' ? `Round ${up?.round || ''} next. Drink some water.` : 'Up next';
    $('rn-name').textContent = up ? (up.name || EX[up.ex].name) : '';
    $('rn-target').textContent = up?.k === 'work' ? target(up.ex, up.dur, up.speed) : '';
    $('rn-cue').textContent = up && INFO[up.ex]?.setup ? INFO[up.ex].setup : '';
    $('rn-next').textContent = '';
    if (x.k === 'intro') talk(i + ':in', `Get ready. ${up ? (up.name || EX[up.ex].name) : ''} first.`);
    else if (restLike) talk(i + ':rest', `Rest. Next: ${up ? (up.name || EX[up.ex].name) : ''}.`);
    if (up && left <= 3.05 && left > 0) { const n = Math.ceil(left); if (!R.said.has(i + ':b' + n)) { R.said.add(i + ':b' + n); beep(n === 1 ? 660 : 520, 0.1); } }
  }
  if (x.k === 'work' && left <= 3.05 && left > 0) { const n = Math.ceil(left); if (!R.said.has(i + ':b' + n)) { R.said.add(i + ':b' + n); beep(n === 1 ? 990 : 740, 0.1); } }
}
function finish() {
  if (R.done) return;
  R.done = true; R.playing = false; mus?.stop(); keepAwake(false);
  const b = R.b, min = Math.max(1, Math.round(R.el / 60));
  talk('end', 'Workout done. Great work.');
  delete R.d.dataset.busy;
  // it counts now, even if he closes without rating it
  R.log = { date: today(), sid: b.id, min, rpe: '', stage: stage() };
  S.work.log.push(R.log);
  if (ROT.includes(b.id)) S.work.next = ((S.work.next || 0) + 1) % ROT.length;
  did('workout', { extra: 25 });
  body(R.d).innerHTML = `<div style="text-align:center;padding-top:20px"><div class="obmark" style="margin:0 auto 12px">${ICON.trophy}</div><p class="eyebrow">Workout done</p><h2 class="sh-title">${esc(b.name)}</h2></div>
    <div class="sum"><div><b>${min}</b><span>minutes</span></div><div><b>${b.moves.length}</b><span>moves</span></div><div><b>${b.rounds}</b><span>rounds</span></div></div>
    <h3 class="h3">How hard was it?</h3><p class="sub">Your program adjusts to this.</p>
    <div class="rpe"><button data-act="rnRpe" data-v="easy">Easy<small>could do a lot more</small></button><button data-act="rnRpe" data-v="good">Good<small>tough but doable</small></button>
    <button data-act="rnRpe" data-v="hard">Hard<small>barely finished</small></button><button data-act="rnRpe" data-v="too">Too hard<small>couldn’t keep form</small></button></div>`;
}
ACT.rnRpe = el => {
  if (!R?.log) return;
  const v = el.dataset.v, b = R.b, main = ROT.includes(b.id);
  R.log.rpe = v;
  if (main) {
    const atStage = S.work.log.filter(l => ROT.includes(l.sid) && l.stage === stage()).length;
    const old = stage();
    if (v === 'too') S.work.stage = Math.max(1, old - 1);
    else if ((v === 'easy' && atStage >= 2) || (v === 'good' && atStage >= 3)) S.work.stage = Math.min(6, old + 1);
    if (S.work.stage !== old) setTimeout(() => toast(S.work.stage > old ? `Level up: workouts are now level ${S.work.stage}` : `Workouts eased to level ${S.work.stage}`, { kind: 'rank' }), 600);
  }
  const d = R.d;
  stopSession(); d.close();
  save();
};

// ---------- fitness test ----------
export function openTest() {
  const d = sheet(`<p class="eyebrow">Fitness test</p><h2 class="sh-title">How strong are you today?</h2><p class="sub">Warm up first (march, a few squats). Rest 2 minutes between tests. Perfect form only: reps with bad form don’t count.</p>
    <div class="card"><h3>1. Max push-ups</h3><p class="sub">As many as you can with a straight body, chest to a fist above the floor. ${P.exp === 'new' ? 'Knee push-ups are fine for your first test: write that in your head and stay consistent.' : ''}</p>
      <label class="fld"><span>Reps</span><input id="ft-push" type="number" inputmode="numeric" min="0" max="200"></label></div>
    <div class="card"><h3>2. Squats in 60 seconds</h3><p class="sub">Full squats, thighs at least parallel.</p><button class="secondary" data-act="ftTimer" data-s="60" data-for="ft-squat">Start 60 s timer</button>
      <label class="fld"><span>Reps</span><input id="ft-squat" type="number" inputmode="numeric" min="0" max="200"></label></div>
    <div class="card"><h3>3. Plank hold</h3><p class="sub">Forearm plank, straight line. Stop when your hips sag.</p><button class="secondary" data-act="ftWatch" data-for="ft-plank">Start stopwatch</button>
      <label class="fld"><span>Seconds</span><input id="ft-plank" type="number" inputmode="numeric" min="0" max="900"></label></div>
    <div class="sh-acts"><button class="primary" data-act="ftSave">Save results</button></div>`);
  d.querySelectorAll('[data-act="ftTimer"],[data-act="ftWatch"]').forEach(b => b.dataset.label = b.textContent);
}
ACT.wtest = () => openTest();
let ftT = null;
ACT.ftTimer = el => {
  if (ftT) { clearInterval(ftT.id); ftT.el.textContent = ftT.el.dataset.label; const same = ftT.el === el; ftT = null; if (same) return; }
  const end = Date.now() + Number(el.dataset.s) * 1000; beep(880, 0.15); say('Go!');
  ftT = { el, id: setInterval(() => { const l = (end - Date.now()) / 1000; if (!el.isConnected) return clearInterval(ftT.id); el.textContent = `${Math.ceil(l)} s · tap to stop`; if (l <= 0) { clearInterval(ftT.id); ftT = null; el.textContent = 'Time! Enter your reps'; beep(660, 0.4); say('Time!'); } }, 200) };
};
ACT.ftWatch = el => {
  if (ftT) { clearInterval(ftT.id); const s = Math.round((Date.now() - ftT.start) / 1000); const same = ftT.el === el; ftT.el.textContent = ftT.el.dataset.label; if (same) { const i = $(el.dataset.for); if (i) i.value = s; } ftT = null; if (same) return; }
  const start = Date.now(); beep(880, 0.15);
  ftT = { el, start, id: setInterval(() => { if (!el.isConnected) return clearInterval(ftT.id); el.textContent = `${fmtTime((Date.now() - start) / 1000)} · tap when you stop`; }, 250) };
};
ACT.ftSave = el => {
  const d = el.closest('dialog'), v = id => Math.max(0, Math.round(Number(d.querySelector('#' + id).value) || 0));
  const r = { date: today(), push: v('ft-push'), squat: v('ft-squat'), plank: v('ft-plank') };
  if (!r.push && !r.squat && !r.plank) return void toast('Enter at least one result');
  const prev = S.work.tests[S.work.tests.length - 1];
  S.work.tests.push(r);
  if (ftT) { clearInterval(ftT.id); ftT = null; }
  d.close();
  did('fit_test', { extra: 20 });
  if (prev) { const up = [['push', 'push-ups'], ['squat', 'squats'], ['plank', 's plank']].filter(([k]) => r[k] > prev[k]).map(([k, w]) => `+${r[k] - prev[k]} ${w}`); if (up.length) setTimeout(() => toast(`Stronger: ${up.join(', ')}`, { kind: 'rank' }), 800); }
};
