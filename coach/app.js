// Glow Coach: tabs, header, setup quiz, settings and updates.
import { QUIZ, AREAS, AREA_IDS, areaScores, overallOf, levelInfo, GOAL_AREA, GOALS } from './data.js';
import { K, ls, dkey, $, esc, settings, saveSettings, wipeAll, DAY_SHORT } from './store.js';
import { P, S, load, setProfile, hooks, onChange, renderPlan, streak, openTool as planTool } from './plan.js';
import { ACT, sheet, toast, ICON, closeAll } from './ui.js';
import { renderTrain, startNext, openTest, workoutTitle, workoutMin } from './train.js';
import { renderTools, openToolSheet } from './tools.js';
import { renderFocus, openBreathe, openScreenTime, openFocus } from './focus.js';
import { renderCoach } from './chat.js';
import { STYLES } from '../music.js';

export const APP_VERSION = '1.0';
const TABS = [['plan', 'Plan'], ['train', 'Train'], ['tools', 'Tools'], ['focus', 'Focus'], ['coach', 'Coach']];
const RENDER = { plan: renderPlan, train: renderTrain, tools: renderTools, focus: renderFocus, coach: renderCoach };
let tab = ls.get('gcoach.tab', 'plan'), shownDay = dkey();

hooks.workoutTitle = workoutTitle;
hooks.workoutMin = workoutMin;
hooks.openTool = t => {
  if (t === 'workout') return startNext();
  if (t === 'test') return openTest();
  if (t === 'focus') { show('focus'); return openFocus(); }
  if (t === 'breathe') return openBreathe();
  if (t === 'screentime') return openScreenTime();
  if (t === 'glow') return glowSheet();
  return openToolSheet(t);
};
ACT.tool2 = el => planTool(el.dataset.tool);

// ---------- shell ----------
function header() {
  const li = levelInfo(S.xp), s = streak();
  $('hdr').innerHTML = `<button class="rankchip" data-act="me" style="--rc:${li.rank.c}" aria-label="Rank ${esc(li.label)}, ${li.into} of ${li.need} XP">
      <i class="rbadge">${ICON.trophy}</i><span class="rtxt"><b>${esc(li.label)}</b><span class="xpbar"><i style="width:${li.pct * 100}%"></i></span></span></button>
    <span class="streak${s ? ' on' : ''}" aria-label="${s} day streak">${ICON.flame}<b>${s}</b></span>
    <button class="icon" data-act="settings" aria-label="Settings">${ICON.gear}</button>`;
}
function tabsBar() {
  $('tabs').innerHTML = TABS.map(([id, l]) => `<button data-act="tab" data-tab="${id}" class="${id === tab ? 'on' : ''}" aria-current="${id === tab ? 'page' : 'false'}">${ICON[id]}<span>${l}</span></button>`).join('');
}
export function show(t) {
  if (!RENDER[t]) t = 'plan';
  const changed = t !== tab;
  tab = t; ls.set('gcoach.tab', t); document.body.dataset.tab = t;
  for (const [id] of TABS) $('v-' + id).hidden = id !== t;
  tabsBar();
  RENDER[t]();
  if (changed) window.scrollTo(0, 0);
}
ACT.tab = el => show(el.dataset.tab);
function refresh() { header(); if (tab !== 'coach') RENDER[tab](); }

// ---------- setup quiz ----------
let A = {}, step = 0, redo = false;
function steps() { return QUIZ.filter(q => !(q.id === 'top' && (A.goals || []).length < 2)); }
function startQuiz(again = false) {
  redo = again;
  A = again ? { ...P } : { goals: [], trainDays: [1, 3, 5], equip: ['none'], hard: [] };
  step = again ? 1 : 0;
  document.body.classList.add('quiz');
  $('ob').hidden = false;
  drawStep();
}
function drawStep() {
  const list = steps(), q = list[step], pct = step / (list.length - 1);
  const ob = $('ob');
  const back = step > 0 && q.type !== 'build' && q.type !== 'result' ? `<button class="icon" data-act="qback" aria-label="Back">${ICON.back}</button>` : '<span></span>';
  let inner = '', foot = '';
  const opts = typeof q.opts === 'function' ? q.opts(A) : q.opts;
  if (q.type === 'intro') {
    inner = `<div class="obhero"><div class="obmark">${ICON.trophy}</div><p class="eyebrow">Glow Coach</p><h1>Your private confidence coach</h1>
      <ul class="obl"><li><b>A daily plan</b> for looks, body, social skills, mindset and focus, built from your answers and adapting as you go.</li>
      <li><b>Levels, ranks and streaks</b> so every day counts.</li><li><b>Workouts, outfit and posture checks, voice practice</b>, focus tools and a coach to talk to.</li>
      <li><b>Private:</b> everything stays on this phone.</li></ul></div>`;
    foot = `<button class="primary big" data-act="qnext">Build my plan</button><p class="sub center">About 3 minutes · 30 quick questions</p>`;
  } else if (q.type === 'text') {
    inner = `<h2 class="q">${esc(q.q)}</h2><p class="sub">${esc(q.sub || '')}</p><input id="q-in" class="bigin" maxlength="20" autocomplete="off" placeholder="${esc(q.ph)}" value="${esc(A[q.id] || '')}">`;
    foot = `<button class="primary big" data-act="qnext">Continue</button>`;
  } else if (q.type === 'one' || q.type === 'scale') {
    inner = `<h2 class="q">${esc(q.q)}</h2>${q.sub ? `<p class="sub">${esc(q.sub)}</p>` : ''}${q.type === 'scale' ? `<p class="eyebrow">${esc(AREAS[q.area].name)}</p>` : ''}
      <div class="opts${q.type === 'scale' ? ' scale' : ''}">${opts.map(([v, l]) => `<button class="opt${String(A[q.id]) === v ? ' on' : ''}" data-act="qpick" data-v="${esc(v)}">${q.type === 'scale' ? `<i>${esc(v)}</i>` : ''}${esc(l)}</button>`).join('')}</div>`;
  } else if (q.type === 'many') {
    const cur = new Set(A[q.id] || []);
    inner = `<h2 class="q">${esc(q.q)}</h2><p class="sub">${esc(q.sub || 'Pick any.')}</p><div class="opts">${opts.map(([v, l]) => `<button class="opt multi${cur.has(v) ? ' on' : ''}" data-act="qmany" data-v="${esc(v)}"><i>${ICON.check}</i>${esc(l)}</button>`).join('')}</div>`;
    foot = `<button class="primary big" data-act="qnext" ${cur.size ? '' : 'disabled'}>Continue</button>`;
  } else if (q.type === 'days') {
    const cur = new Set(A.trainDays || []);
    inner = `<h2 class="q">${esc(q.q)}</h2><p class="sub">${esc(q.sub)}</p><div class="daypick">${[1, 2, 3, 4, 5, 6, 0].map(d => `<button class="${cur.has(d) ? 'on' : ''}" data-act="qday" data-v="${d}">${DAY_SHORT[d]}</button>`).join('')}</div>
      <p class="sub center" id="q-dn">${cur.size} day${cur.size === 1 ? '' : 's'} a week</p>`;
    foot = `<button class="primary big" data-act="qnext" ${cur.size ? '' : 'disabled'}>Continue</button>`;
  } else if (q.type === 'time') {
    inner = `<h2 class="q">${esc(q.q)}</h2>${q.sub ? `<p class="sub">${esc(q.sub)}</p>` : ''}<input id="q-in" type="time" class="bigin time" value="${esc(A[q.id] || q.def)}">`;
    foot = `<button class="primary big" data-act="qnext">Continue</button>`;
  } else if (q.type === 'build') {
    inner = `<div class="building"><h2 class="q">Building your plan…</h2><ol class="bl">${['Reading your answers', 'Scoring your five areas', 'Picking your daily challenges', 'Setting up your workouts', 'Building your first week'].map((t, i) => `<li style="--i:${i}">${ICON.check}<span>${t}</span></li>`).join('')}</ol></div>`;
    setTimeout(() => { if (steps()[step]?.type === 'build') { step++; drawStep(); } }, 3300);
  } else if (q.type === 'result') {
    const a = areaScores(A), ov = overallOf(a), sorted = AREA_IDS.slice().sort((x, y) => a[x] - a[y]);
    const focusA = [...new Set([GOAL_AREA[A.top || (A.goals || [])[0]], sorted[0], sorted[1]].filter(Boolean))].slice(0, 2), strong = sorted[sorted.length - 1];
    inner = `<p class="eyebrow">Your starting point</p><h2 class="q">Confidence profile</h2>
      <div class="ovbig"><b>${ov}</b><span>/100</span></div><p class="sub center">Built from your own answers, not compared with anyone. Your weekly check-ins move it.</p>
      <div class="card">${AREA_IDS.map(k => `<div class="abar"><span class="an">${esc(AREAS[k].name)}</span><span class="av">${a[k]}</span><span class="atrack"><i style="width:${a[k]}%"></i></span></div>`).join('')}</div>
      <div class="card"><p><b>Strongest:</b> ${esc(AREAS[strong].name)}. Build on it.</p><p><b>Your plan starts with:</b> ${focusA.map(k => esc(AREAS[k].name)).join(' and ')}.</p>
      <p><b>You start as:</b> Rookie I. Every task, workout and challenge earns XP.</p></div>`;
    foot = `<button class="primary big" data-act="qdone">${redo ? 'Update my plan' : 'Start my plan'}</button>`;
  }
  ob.innerHTML = `<div class="obtop">${back}<div class="obprog"><i style="width:${pct * 100}%"></i></div>${redo && q.type !== 'result' && q.type !== 'build' ? `<button class="icon" data-act="qclose" aria-label="Close">${ICON.x}</button>` : '<span></span>'}</div>
    <div class="obbody" data-type="${q.type}">${inner}</div><div class="obfoot">${foot}</div>`;
  ob.scrollTop = 0;
  const inp = $('q-in'); if (inp && q.type === 'text') setTimeout(() => inp.focus(), 300);
}
function readInput() {
  const q = steps()[step], inp = $('q-in');
  if (inp && (q.type === 'text' || q.type === 'time')) A[q.id] = inp.value.trim() || (q.type === 'time' ? q.def : '');
}
ACT.qnext = () => { readInput(); if (step < steps().length - 1) { step++; drawStep(); } };
ACT.qback = () => { readInput(); step = Math.max(0, step - 1); drawStep(); };
ACT.qclose = () => { $('ob').hidden = true; document.body.classList.remove('quiz'); };
ACT.qpick = el => {
  const q = steps()[step]; A[q.id] = el.dataset.v;
  el.parentElement.querySelectorAll('.opt').forEach(b => b.classList.toggle('on', b === el));
  setTimeout(() => { if (steps()[step] === q) { step++; drawStep(); } }, 220);
};
ACT.qmany = el => {
  const q = steps()[step], v = el.dataset.v, cur = new Set(A[q.id] || []);
  const excl = (q.id === 'hard' && v === 'none') || (q.id === 'equip' && v === 'none');
  if (cur.has(v)) cur.delete(v); else { if (excl) cur.clear(); else if (q.id === 'hard' || q.id === 'equip') cur.delete('none'); cur.add(v); }
  if (q.id === 'equip' && !cur.size) cur.add('none');
  A[q.id] = [...cur];
  if (q.id === 'goals' && A.top && !cur.has(A.top)) delete A.top;
  drawStep();
};
ACT.qday = el => {
  const v = Number(el.dataset.v), cur = new Set(A.trainDays || []);
  cur.has(v) ? cur.delete(v) : cur.add(v);
  A.trainDays = [...cur].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  drawStep();
};
ACT.qdone = () => {
  if (!A.top || !(A.goals || []).includes(A.top)) A.top = (A.goals || [])[0] || 'mind';
  const areas = areaScores(A);
  const prof = { ...A, areas: redo && P?.areas && S?.checkins?.length ? P.areas : areas, created: P?.created || Date.now(), done: true, v: 1 };
  if (redo) prof.areasQuiz = areas;
  setProfile(prof, !redo || !S);
  $('ob').hidden = true; document.body.classList.remove('quiz');
  header(); show(redo ? tab : 'plan');
  toast(redo ? 'Plan updated' : 'Your plan is ready. Let’s go!');
};

// ---------- settings ----------
ACT.settings = () => {
  const s = settings();
  const tones = [['hype', 'Hype'], ['calm', 'Calm'], ['straight', 'Straight']], lens = [['15', '15 min'], ['25', '25 min'], ['35', '35 min']], times = [['10', '10 min'], ['20', '20'], ['30', '30'], ['45', '45+']];
  const seg = (id, list, cur) => `<div class="seg" id="${id}">${list.map(([v, l]) => `<button type="button" data-v="${v}" class="${String(cur) === v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  sheet(`<h2 class="sh-title">Settings</h2>
    <label class="fld"><span>Name</span><input id="st-name" maxlength="20" value="${esc(P.name || '')}" autocomplete="off"></label>
    <div class="fld"><span>Coach style</span>${seg('st-tone', tones, P.tone || 'hype')}</div>
    <div class="fld"><span>Time for your plan each day</span>${seg('st-time', times, P.time || '20')}</div>
    <div class="fld"><span>Workout days</span><div class="seg days" id="st-days">${[1, 2, 3, 4, 5, 6, 0].map(d => `<button type="button" data-v="${d}" class="${(P.trainDays || []).includes(d) ? 'on' : ''}">${DAY_SHORT[d]}</button>`).join('')}</div></div>
    <div class="fld"><span>Workout length</span>${seg('st-len', lens, P.trainLen || '25')}</div>
    <div class="fld"><span>Workout music</span><select id="st-music">${STYLES.map(([v, l]) => `<option value="${v}" ${s.music === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
    <label class="fld rng"><span>Music volume</span><input id="st-vol" type="range" min="0.1" max="1" step="0.05" value="${s.musicVol}"></label>
    <label class="tgl"><input type="checkbox" id="st-voice" ${s.voice ? 'checked' : ''}><span>Spoken coaching during workouts and breathing</span></label>
    <label class="tgl"><input type="checkbox" id="st-sound" ${s.sound ? 'checked' : ''}><span>Sounds</span></label>
    <div class="sh-acts"><button class="primary" data-act="saveSettings">Save</button></div>
    <h3 class="h3">More</h3>
    <div class="sh-acts"><button class="secondary" data-act="redoQuiz">Redo the setup quiz</button><button class="secondary" data-act="checkUpdate">Check for updates</button>
    <button class="ghost danger" data-act="wipe">Delete everything</button></div>
    <p class="sub">Glow Coach ${APP_VERSION}. Your answers, photos, recordings and progress stay on this phone. Deleting the app from your Home Screen deletes them too.</p>`, { label: 'Settings' });
};
ACT.saveSettings = el => {
  const d = el.closest('dialog'), s = settings();
  const on = id => d.querySelector(`#${id} .on`)?.dataset.v;
  const days = [...d.querySelectorAll('#st-days .on')].map(b => Number(b.dataset.v));
  const prof = { ...P, name: d.querySelector('#st-name').value.trim(), tone: on('st-tone') || P.tone, time: on('st-time') || P.time, trainLen: on('st-len') || P.trainLen, trainDays: days.length ? days : P.trainDays };
  setProfile(prof, false);   // today's plan rebuilds if nothing is ticked yet
  s.music = d.querySelector('#st-music').value; s.musicVol = Number(d.querySelector('#st-vol').value);
  s.voice = d.querySelector('#st-voice').checked; s.sound = d.querySelector('#st-sound').checked;
  saveSettings(s);
  d.close(); refresh(); toast('Saved');
};
ACT.redoQuiz = el => { el.closest('dialog').close(); startQuiz(true); };
ACT.wipe = async () => {
  if (!confirm('Delete all your answers, progress, photos and recordings from this phone? This can’t be undone.')) return;
  await wipeAll();
  try { for (const k of await caches.keys()) if (k.startsWith('gcoach-app-')) await caches.delete(k); } catch {}
  location.reload();
};
function glowSheet() {
  sheet(`<h2 class="sh-title">Face and posture routine</h2>
    <p class="how">Your face and neck training lives in the <b>Glowmetry</b> app. Open it from your Home Screen, do today’s routine, then come back and tick this task.</p>
    <h3 class="h3">No time? The 2-minute posture reset</h3>
    <ol class="plain"><li><b>10 chin tucks.</b> Glide your head straight back (make a double chin), hold 2 seconds. Eyes level.</li>
    <li><b>10 wall slides.</b> Back, head and arms against a wall, slide your arms up and down slowly.</li>
    <li><b>30 s doorway stretch.</b> Forearms on the door frame, step through until you feel your chest stretch.</li></ol>`);
}

// ---------- updates ----------
let reg = null, hadCtl = !!navigator.serviceWorker?.controller, pendingReload = false, hiddenAt = 0;
const busyNow = () => !!document.querySelector('dialog[open]') || document.body.classList.contains('quiz');
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => { reg = r; r.update().catch(() => {}); }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadCtl) { hadCtl = true; return; }
    if (busyNow()) pendingReload = true; else location.reload();
  });
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); return; }
  if (pendingReload && !busyNow()) return location.reload();
  if (hiddenAt && Date.now() - hiddenAt > 60000) reg?.update().catch(() => {});
  if (P?.done && dkey() !== shownDay) { shownDay = dkey(); refresh(); }
});
document.addEventListener('close', () => { if (pendingReload && !busyNow()) setTimeout(() => !busyNow() && location.reload(), 300); }, true);
ACT.checkUpdate = async el => {
  el.disabled = true; el.textContent = 'Checking…';
  try { await reg?.update(); } catch {}
  try { for (const k of await caches.keys()) if (k.startsWith('gcoach-app-')) await caches.delete(k); } catch {}
  location.reload();
};

// ---------- start ----------
onChange(refresh);
if (load()) { header(); show(tab); }
else { startQuiz(false); }
window.__coach = { P: () => P, S: () => S };
