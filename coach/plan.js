// The Plan: who he is (profile), what he's done (state), today's tasks, XP, ranks, streaks, achievements and check-ins.
import { TASKS, CHALLENGES, AREAS, AREA_IDS, GOAL_AREA, overallOf, levelInfo, RANKS, xpToNext, ACH, TONE, resolve } from './data.js';
import { K, ls, dkey, addDays, daysBetween, weekday, monday, DAY_SHORT, niceDate, freshState, esc, rng, hash, clamp, $ } from './store.js';
import { columns, ring } from './charts.js';
import { ACT, sheet, body, toast, pop, burst, ding, ICON, plural } from './ui.js';

export let P = null, S = null;
export const hooks = {};          // openTool(tool), workoutTitle(), workoutMin()
const subs = new Set();
export const onChange = fn => subs.add(fn);
export function save(quiet = false) { ls.set(K.state, S); if (!quiet) subs.forEach(f => { try { f(); } catch (e) { console.error(e); } }); }
export function load() {
  P = ls.get(K.profile); S = ls.get(K.state);
  if (P && !S) S = freshState();
  if (S) {
    const f = freshState(S.start);
    for (const k of Object.keys(f)) if (S[k] == null) S[k] = f[k];
    S.hist = { ...f.hist, ...S.hist }; S.work = { ...f.work, ...S.work }; S.focus = { ...f.focus, ...S.focus };
  }
  return !!(P && P.done);
}
export function setProfile(p, fresh = false) {
  P = p; ls.set(K.profile, p);
  if (!S || fresh) S = freshState();
  else { const d = S.days[dkey()]; if (d && !Object.keys(d.done || {}).length) delete S.days[dkey()]; }   // today's plan rebuilds from the new answers
  ls.set(K.state, S);
}
export const today = () => dkey();
export const tone = () => TONE[P?.tone] || TONE.hype;
const pickOf = a => a[(Math.random() * a.length) | 0];
export const areasNow = () => (S.checkins.length ? S.checkins[S.checkins.length - 1].r : P.areas);

// ---------- building a day ----------
const SLOTS = [['am', 'Morning'], ['mid', 'Afternoon'], ['eve', 'Evening']];
const BUDGET = { 10: 6, 20: 8, 30: 10, 45: 12 };
export const isTrainDay = k => (P.trainDays || [1, 3, 5]).includes(weekday(k));
const goals = () => new Set(P.goals || []);
function sinceIn(id, k) {
  for (let i = 1; i <= 30; i++) { const d = S.days[addDays(k, -i)]; if (d?.plan?.includes(id)) return i; }
  return 99;
}
const everDone = id => Object.values(S.days).some(d => d.done && id in d.done);
function anchorList(k) {
  const G = goals(), A = P.areas;
  return ['social', isTrainDay(k) ? 'workout' : 'move', 'skin_pm', 'screens_off', 'skin_am', 'wins',
    (G.has('focus') || A.focus < 55) && 'focus_block', 'bed', (G.has('mind') || A.mind < 55) && 'intent', 'water_am', 'posture_am', 'groom'].filter(Boolean);
}
function growthOk(id) {
  const G = goals(), H = new Set(P.hard || []), A = P.areas;
  switch (id) {
    case 'glow_routine': return G.has('look') || G.has('posture');
    case 'photo_practice': return H.has('photos') || Number(P.r_photo) <= 3;
    case 'screen_setup': return !everDone('screen_setup') && (Number(P.screen) >= 5 || G.has('focus') || H.has('phone'));
    case 'posture_scan': return G.has('posture') || G.has('look') || G.has('body');
    case 'voice_practice': return G.has('social') || H.has('speak') || A.social < 65;
    case 'fuel_log': case 'protein_bf': case 'veg': case 'water_day': return G.has('body') || G.has('skin') || G.has('sleep') || G.has('look');
    case 'no_phone_am': case 'phone_out': return Number(P.screen) >= 3 || G.has('focus') || G.has('sleep') || H.has('phone');
    default: return true;
  }
}
function weight(id) {
  const t = TASKS[id], A = areasNow(), G = goals();
  let w = 1 + (100 - (A[t.a] ?? 50)) / 50;
  if ([...G].some(x => GOAL_AREA[x] === t.a)) w *= 1.6;
  if (GOAL_AREA[P.top] === t.a) w *= 1.5;
  if (t.tool && !t.tool.startsWith('journal')) w *= 1.25;
  if ((id === 'fit_test' || id === 'posture_scan' || id === 'outfit_check') && !everDone(id)) w *= 3;
  if (id === 'glow_routine') w *= 1.6;
  return w;
}
export function planFor(k) {
  const count = (BUDGET[P.time] || 8) + (S.lvl - 2);
  const anchors = anchorList(k), growthN = 2 + Math.floor((count - 6) / 2);
  const take = Math.max(3, Math.min(anchors.length, count - growthN));
  const plan = anchors.slice(0, take);
  const skip = new Set(['social', 'workout', 'move', 'checkin', ...plan]);
  const R = rng(hash(k + '|' + (P.created || '')));
  const pool = Object.keys(TASKS).filter(id => !skip.has(id) && (TASKS[id].every != null || TASKS[id].once || anchors.includes(id)) && growthOk(id)
    && sinceIn(id, k) >= (TASKS[id].every ?? 2) && !(TASKS[id].once && everDone(id)));
  while (plan.length < count && pool.length) {
    const ws = pool.map(weight), tot = ws.reduce((a, b) => a + b, 0);
    let x = R() * tot, i = 0;
    while (i < pool.length - 1 && (x -= ws[i]) > 0) i++;
    plan.push(pool.splice(i, 1)[0]);
  }
  const due = daysBetween(S.checkins.length ? S.checkins[S.checkins.length - 1].date : S.start, k) >= 7;
  if (due) plan.push('checkin');
  for (const c of S.custom) if (!c.days || c.days.includes(weekday(k))) plan.push('c:' + c.id);
  const order = id => SLOTS.findIndex(s => s[0] === (view(id, k)?.s || 'mid'));
  return plan.map((id, i) => [id, i]).sort((a, b) => order(a[0]) - order(b[0]) || a[1] - b[1]).map(x => x[0]);
}
function tierNow() { const s = P.areas.social, base = s < 35 ? 1 : s < 70 ? 2 : 3; return clamp(base + S.lvl - 2, 1, 3); }
function pickChallenge(k) {
  const tier = tierNow(), H = new Set(P.hard || []), R = rng(hash('ch' + k + (P.created || '')));
  const recent = new Set();
  for (let i = 1; i <= 14; i++) { const d = S.days[addDays(k, -i)]; if (d?.ch) recent.add(d.ch); }
  const ok = c => c.cat !== 'crush' || H.has('crush');
  let c = CHALLENGES.filter(x => x.tier === tier && ok(x) && !recent.has(x.id));
  if (!c.length) c = CHALLENGES.filter(x => x.tier === tier && ok(x));
  const ws = c.map(x => (H.has(x.cat) ? 3 : 1)), tot = ws.reduce((a, b) => a + b, 0);
  let x = R() * tot, i = 0;
  while (i < c.length - 1 && (x -= ws[i]) > 0) i++;
  return c[i].id;
}
function adapt(k) {
  if (daysBetween(S.lvlDate || S.start, k) < 3) return;
  let p = 0, d = 0, n = 0;
  for (let i = 1; i <= 7; i++) { const x = S.days[addDays(k, -i)]; if (x?.plan?.length) { p += x.plan.length; d += Object.keys(x.done || {}).length; n++; } }
  if (n < 3) return;
  const rate = d / p, nl = rate >= 0.85 ? Math.min(3, S.lvl + 1) : rate < 0.45 ? Math.max(1, S.lvl - 1) : S.lvl;
  if (nl !== S.lvl) { S.days[k] = { ...(S.days[k] || {}), note: nl > S.lvl ? 'up' : 'down' }; S.lvl = nl; S.lvlDate = k; }
}
export function ensureDay(k = today()) {
  if (S.days[k]?.plan) return S.days[k];
  adapt(k);
  const prev = S.days[k] || {};
  S.days[k] = { ...prev, plan: planFor(k), done: prev.done || {}, ch: prev.ch || pickChallenge(k) };
  save(true);
  return S.days[k];
}
export function view(id, k = today()) {
  if (id.startsWith('c:')) {
    const c = S.custom.find(x => x.id === id.slice(2));
    return c ? { id, t: c.t, how: 'Your own task. Tick it when it’s done.', a: c.a || 'mind', s: c.s || 'mid', xp: 10, min: 0, custom: true } : null;
  }
  const T = TASKS[id]; if (!T) return null;
  const v = { id, a: T.a, s: T.s, xp: T.xp, min: T.min, tool: T.tool, t: resolve(T.t, P), how: resolve(T.how, P) };
  if (id === 'social') {
    const c = CHALLENGES.find(x => x.id === S.days[k]?.ch) || CHALLENGES[0];
    Object.assign(v, { t: c.t, how: c.tip, xp: [0, 20, 25, 30][c.tier], tier: c.tier });
  }
  if (id === 'workout') { v.t = hooks.workoutTitle?.() || 'Workout'; v.min = hooks.workoutMin?.() || v.min; }
  return v;
}

// ---------- doing things ----------
const activeNeed = d => Math.ceil(0.7 * d.plan.length);
const isActive = d => !!(d?.plan?.length && Object.keys(d.done || {}).length >= activeNeed(d));
export function streak(k = today()) {
  let n = 0;
  for (let i = isActive(S.days[k]) ? 0 : 1; i < 4000; i++) { if (isActive(S.days[addDays(k, -i)])) n++; else break; }
  return n;
}
export function dayStats(k = today()) {
  const d = S.days[k];
  if (!d?.plan) return { done: 0, total: 0, pct: 0, xp: 0 };
  const plan = d.plan.filter(id => view(id, k));
  const done = plan.filter(id => id in d.done).length;
  const xp = Object.values(d.done).reduce((a, b) => a + b, 0) + (d.bonus || 0) + (d.streakXp || 0) + (d.extraXp || 0);
  return { done, total: plan.length, pct: plan.length ? done / plan.length : 0, xp };
}
const derived = () => ({ tasks: S.n.tasks || 0, perfect: S.n.perfect || 0, best: S.best || 0, L: levelInfo(S.xp).L });
export function checkAch() {
  const got = [];
  for (let pass = 0; pass < 4; pass++) {
    const x = derived(); let any = false;
    for (const a of ACH) if (!S.ach[a.id] && a.check(S, x)) { S.ach[a.id] = today(); S.xp += a.xp; got.push(a); any = true; }
    if (!any) break;
  }
  got.forEach(a => toast(`Achievement: ${a.t} · +${a.xp} XP`, { kind: 'ach' }));
  return got;
}
function after(before) {
  S.best = Math.max(S.best || 0, streak());
  checkAch();
  const now = levelInfo(S.xp);
  if (now.L > before.L) {
    if (now.ri > before.ri) { burst(); ding(true); toast(`New rank: ${now.label}`, { kind: 'rank', ms: 3400 }); }
    else { ding(true); toast(`Level up! ${now.label}`, { kind: 'rank' }); }
  }
  save();
}
export function toggle(id, el) {
  const k = today(), d = ensureDay(k), before = levelInfo(S.xp);
  if (!d.plan.includes(id)) return;
  if (d.done[id] != null) {
    S.xp -= d.done[id]; delete d.done[id];
    S.n.tasks = Math.max(0, (S.n.tasks || 0) - 1);
    if (id === 'social') S.n.social = Math.max(0, (S.n.social || 0) - 1);
    if (d.bonus && !d.plan.every(x => x in d.done)) { S.xp -= d.bonus; d.bonus = 0; S.n.perfect = Math.max(0, (S.n.perfect || 0) - 1); }
    if (d.streakXp && !isActive(d)) { S.xp -= d.streakXp; d.streakXp = 0; }
  } else {
    const v = view(id, k); if (!v) return;
    d.done[id] = v.xp; S.xp += v.xp;
    S.n.tasks = (S.n.tasks || 0) + 1;
    if (id === 'social') S.n.social = (S.n.social || 0) + 1;
    let msg = pickOf(tone().done);
    if (!d.streakXp && isActive(d)) { const s = streak(k); d.streakXp = Math.min(20, 2 * s); S.xp += d.streakXp; if (s >= 2) msg = tone().streak(s); }
    if (!d.bonus && d.plan.every(x => x in d.done)) { d.bonus = 30; S.xp += 30; S.n.perfect = (S.n.perfect || 0) + 1; msg = tone().perfect + ' +30 XP'; burst(); }
    pop(el, `+${v.xp} XP`); ding();
    toast(msg);
  }
  after(before);
}
// A tool finished: tick its task if it's on today's plan, otherwise a small bonus (once per tool per day).
export function did(id, { extra = 10, el } = {}) {
  const k = today(), d = ensureDay(k);
  if (d.plan.includes(id) && d.done[id] == null) { toggle(id, el); return true; }
  if (extra && !(d.extra ||= {})[id]) {
    const before = levelInfo(S.xp);
    d.extra[id] = 1; d.extraXp = (d.extraXp || 0) + extra; S.xp += extra;
    toast(`+${extra} XP`);
    after(before);
  } else save();
  return false;
}
export function count(key, by = 1) { S.n[key] = (S.n[key] || 0) + by; }

// ---------- the Plan tab ----------
const greet = () => { const h = new Date().getHours(); return h < 5 ? 'Late night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
const areaTag = a => `<span class="atag" style="--c:var(--c-${a})">${esc(AREAS[a]?.short || '')}</span>`;
function taskRow(id, k, ro = false) {
  const v = view(id, k); if (!v) return '';
  const d = S.days[k], done = d?.done && id in d.done;
  const meta = [AREAS[v.a]?.short, v.min ? `${v.min} min` : '', `+${v.xp} XP`].filter(Boolean).join(' · ');
  return `<div class="task${done ? ' done' : ''}" style="--c:var(--c-${v.a})">
    <button class="tick" ${ro ? 'disabled' : ''} data-act="tick" data-id="${esc(id)}" aria-pressed="${done}" aria-label="${done ? 'Undo' : 'Done'}: ${esc(v.t)}">${ICON.check}</button>
    <button class="tbody" data-act="task" data-id="${esc(id)}" data-k="${k}"><span class="tt">${esc(v.t)}</span><span class="tm">${esc(meta)}</span></button></div>`;
}
export function renderPlan() {
  const k = today(), d = ensureDay(k), st = dayStats(k), li = levelInfo(S.xp), s = streak(k);
  const name = P.name ? `, ${esc(P.name)}` : '';
  const ch = view('social', k), chDone = 'social' in d.done;
  const note = d.note === 'up' ? 'You smashed last week, so your plan just got a bit harder.' : d.note === 'down' ? 'Your plan got a little lighter. Win the small days, then build up.' : '';
  let html = `<div class="hello"><p class="eyebrow">${esc(niceDate(k))}</p><h1>${greet()}${name}</h1></div>
  <div class="card todaycard">
    <div class="ringwrap">${ring(st.pct, { size: 96 })}<div class="ringnum"><b>${Math.round(st.pct * 100)}%</b><span>today</span></div></div>
    <div class="todaytxt"><p><b>${st.done}</b> of ${st.total} tasks done</p><p><b>+${st.xp}</b> XP today</p>
      <p class="streakline">${ICON.flame}<span>${s ? `${plural(s, 'day')} streak` : 'Do 70% today to start a streak'}</span></p></div>
  </div>
  ${note ? `<p class="adapt">${esc(note)}</p>` : ''}
  <button class="card chcard${chDone ? ' done' : ''}" data-act="task" data-id="social" data-k="${k}">
    <span class="eyebrow">Daily challenge · Tier ${ch.tier} · +${ch.xp} XP</span>
    <span class="chtitle">${esc(ch.t)}</span><span class="chtip">${esc(ch.how)}</span>
    <span class="chstate">${chDone ? `${ICON.check} Done` : 'Tap for details'}</span></button>`;
  for (const [slot, label] of SLOTS) {
    const ids = d.plan.filter(id => id !== 'social' && (view(id, k)?.s || 'mid') === slot);
    if (!ids.length) continue;
    const n = ids.filter(id => id in d.done).length;
    html += `<section class="slot"><h2>${label}<span>${n}/${ids.length}</span></h2>${ids.map(id => taskRow(id, k)).join('')}</section>`;
  }
  html += `<button class="ghost add" data-act="addTask">${ICON.plus} Add your own task</button>`;
  html += weekStrip(k) + progress(k, li);
  $('v-plan').innerHTML = html;
}
function weekStrip(k) {
  const m = monday(k);
  let cells = '';
  for (let i = 0; i < 7; i++) {
    const dk = addDays(m, i), st = dayStats(dk), fut = dk > k, isT = dk === k;
    const pct = S.days[dk]?.plan ? st.pct : null;
    cells += `<button class="wday${isT ? ' now' : ''}${fut ? ' fut' : ''}" data-act="day" data-k="${dk}" aria-label="${esc(niceDate(dk))}${pct != null ? `: ${Math.round(pct * 100)}% done` : ''}">
      <span>${DAY_SHORT[weekday(dk)][0]}</span>${ring(pct ?? 0, { size: 34, stroke: 4, cls: pct == null ? 'empty' : '' })}<small>${fromDay(dk)}</small></button>`;
  }
  return `<div class="card week"><h2 class="h2">This week</h2><div class="wrow">${cells}</div></div>`;
}
const fromDay = k => Number(k.slice(8));
function progress(k, li) {
  const days = [];
  for (let i = 13; i >= 0; i--) {
    const dk = addDays(k, -i), st = dayStats(dk), has = !!S.days[dk]?.plan;
    days.push({ label: i % 2 === 0 ? DAY_SHORT[weekday(dk)][0] : '', v: has ? Math.round(st.pct * 100) : null, tip: niceDate(dk, { weekday: 'short', month: 'short', day: 'numeric' }), now: i === 0 });
  }
  const A0 = P.areas, A = areasNow();
  const bars = AREA_IDS.map(a => {
    const d = A[a] - A0[a];
    return `<div class="abar"><span class="an">${esc(AREAS[a].name)}</span><span class="av">${A[a]}${d ? `<em class="${d > 0 ? 'up' : 'dn'}">${d > 0 ? '+' : ''}${d}</em>` : ''}</span>
      <span class="atrack"><i style="width:${A[a]}%"></i>${S.checkins.length ? `<b class="start" style="left:${A0[a]}%" title="Start"></b>` : ''}</span></div>`;
  }).join('');
  const got = ACH.filter(a => S.ach[a.id]).length;
  const stat = (n, l) => `<div class="stat"><b>${n}</b><span>${l}</span></div>`;
  return `<section class="prog"><h2 class="h2">Progress</h2>
    <div class="card"><h3>Tasks done, last 14 days</h3><p class="sub">70% or more keeps your streak alive.</p>${columns(days, { max: 100, goal: 70, goalLabel: '70%', fmt: v => v + '%', title: 'Done' })}</div>
    <div class="card"><h3>Your areas <span class="ov">${overallOf(A)}<small>/100</small></span></h3><p class="sub">${S.checkins.length ? 'From your weekly check-ins. The mark shows where you started.' : 'From your setup answers. Your weekly check-in updates these.'}</p>${bars}</div>
    <div class="stats">${stat(S.n.tasks || 0, 'tasks done')}${stat(S.best || 0, 'best streak')}${stat(S.work.log.length, 'workouts')}${stat(Math.round((S.n.focusMin || 0) / 60 * 10) / 10, 'focus hours')}${stat(S.n.social || 0, 'challenges')}${stat(`${got}/${ACH.length}`, 'achievements')}</div>
    <button class="card achcard" data-act="ach"><span class="eyebrow">Achievements</span><span class="badges">${ACH.map(a => `<i class="${S.ach[a.id] ? 'on' : ''}" title="${esc(a.t)}">${ICON.trophy}</i>`).join('')}</span><span class="more">See all</span></button>
  </section>`;
}

// ---------- sheets ----------
ACT.tick = el => toggle(el.dataset.id, el);
ACT.task = el => openTask(el.dataset.id, el.dataset.k || today());
export function openTask(id, k = today()) {
  const v = view(id, k); if (!v) return;
  const d = S.days[k], done = d?.done && id in d.done, isToday = k === today();
  const tool = v.tool && isToday ? `<button class="primary" data-act="tool" data-tool="${esc(v.tool)}">${toolLabel(v.tool)}</button>` : '';
  const dlg = sheet(`<p class="eyebrow">${areaTagTxt(v.a)}${v.tier ? ` · Tier ${v.tier}` : ''} · +${v.xp} XP${v.min ? ` · ${v.min} min` : ''}</p>
    <h2 class="sh-title">${esc(v.t)}</h2><p class="how">${esc(v.how)}</p>
    <div class="sh-acts">${tool}${isToday ? `<button class="${tool ? 'secondary' : 'primary'}" data-act="tickClose" data-id="${esc(id)}">${done ? 'Mark not done' : 'Mark done'}</button>` : `<p class="sub">${k < today() ? (done ? 'Done on this day.' : 'Not done on this day.') : 'Coming up. Tasks can be ticked on the day.'}</p>`}
    ${v.custom && isToday ? `<button class="ghost danger" data-act="delCustom" data-id="${esc(id.slice(2))}">Delete this task</button>` : ''}</div>`, { label: v.t });
  return dlg;
}
const areaTagTxt = a => esc(AREAS[a]?.name || '');
const TOOL_LABEL = { workout: 'Start workout', focus: 'Open focus timer', outfit: 'Open outfit check', voice: 'Start voice practice', posture: 'Open posture scan', test: 'Start fitness test', fuel: 'Open fuel check', breathe: 'Start breathing', glow: 'How to do it', screentime: 'Show me how', checkin: 'Start check-in' };
const toolLabel = t => esc(t.startsWith('journal') ? 'Write it' : TOOL_LABEL[t] || 'Open');
ACT.tickClose = el => { const id = el.dataset.id; el.closest('dialog').close(); toggle(id, document.querySelector(`.tick[data-id="${CSS.escape(id)}"]`)); };
ACT.tool = el => { const t = el.dataset.tool; el.closest('dialog')?.close(); openTool(t); };
export function openTool(t) {
  if (t.startsWith('journal:')) return journal(t.split(':')[1]);
  if (t === 'checkin') return checkin();
  return hooks.openTool?.(t);
}
ACT.delCustom = el => {
  if (!confirm('Delete this task from your plan?')) return;
  const id = el.dataset.id; S.custom = S.custom.filter(c => c.id !== id);
  const d = S.days[today()];
  if (d?.plan) { d.plan = d.plan.filter(x => x !== 'c:' + id); if (d.done['c:' + id] != null) { S.xp -= d.done['c:' + id]; delete d.done['c:' + id]; } }
  el.closest('dialog').close(); save();
};
ACT.day = el => {
  const k = el.dataset.k;
  if (k === today()) return void window.scrollTo({ top: 0, behavior: 'smooth' });
  const fut = k > today(), plan = S.days[k]?.plan || (fut ? planFor(k) : null);
  const rows = plan ? plan.map(id => taskRow(id, k, true)).join('') : '<p class="sub">No plan was opened on this day.</p>';
  const st = dayStats(k);
  sheet(`<p class="eyebrow">${fut ? 'Preview' : `${st.done} of ${st.total} done · +${st.xp} XP`}</p><h2 class="sh-title">${esc(niceDate(k))}</h2>
    ${fut ? '<p class="sub">Your plan can still change before then: it adapts to how the week goes.</p>' : ''}<div class="dayrows">${rows}</div>`);
};

ACT.addTask = () => {
  const days = [1, 2, 3, 4, 5, 6, 0];
  sheet(`<h2 class="sh-title">Add your own task</h2><p class="sub">Something you want to do regularly: practice guitar, stretch, read, help at home.</p>
    <label class="fld"><span>Task</span><input id="ct-t" maxlength="60" placeholder="e.g. Practice guitar 15 min" autocomplete="off"></label>
    <div class="fld"><span>When</span><div class="seg" id="ct-s">${SLOTS.map(([s, l], i) => `<button type="button" data-v="${s}" class="${i === 1 ? 'on' : ''}">${l}</button>`).join('')}</div></div>
    <div class="fld"><span>Area</span><div class="seg wrap" id="ct-a">${AREA_IDS.map((a, i) => `<button type="button" data-v="${a}" class="${i === 3 ? 'on' : ''}">${esc(AREAS[a].short)}</button>`).join('')}</div></div>
    <div class="fld"><span>Days</span><div class="seg days" id="ct-d">${days.map(d => `<button type="button" data-v="${d}" class="on">${DAY_SHORT[d]}</button>`).join('')}</div></div>
    <div class="sh-acts"><button class="primary" data-act="saveTask">Add to my plan</button></div>`);
};
document.addEventListener('click', e => {
  const b = e.target.closest?.('.seg button'); if (!b) return;
  const seg = b.parentElement;
  if (seg.classList.contains('days') || seg.dataset.multi) b.classList.toggle('on');
  else { seg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }
});
ACT.saveTask = el => {
  const dlg = el.closest('dialog'), t = dlg.querySelector('#ct-t').value.trim();
  if (!t) { dlg.querySelector('#ct-t').focus(); return; }
  const s = dlg.querySelector('#ct-s .on')?.dataset.v || 'mid', a = dlg.querySelector('#ct-a .on')?.dataset.v || 'mind';
  const days = [...dlg.querySelectorAll('#ct-d .on')].map(b => Number(b.dataset.v));
  if (!days.length) return void toast('Pick at least one day');
  const c = { id: Date.now().toString(36), t, s, a, days };
  S.custom.push(c);
  const d = S.days[today()];
  if (d?.plan && days.includes(weekday(today()))) d.plan.push('c:' + c.id);
  dlg.close(); checkAch(); save(); toast('Added to your plan');
};

// Journal: intention, wins, tomorrow's plan
const JOURNAL = {
  intent: { task: 'intent', title: 'Today’s intention', fields: ['One thing that would make today a win', 'How I want to act today (calm, bold, kind…)'] },
  wins: { task: 'wins', title: '3 wins from today', fields: ['Win 1', 'Win 2', 'Win 3'] },
  plan: { task: 'plan_tmrw', title: 'Tomorrow’s top 3', fields: ['Most important', 'Second', 'Third'] },
};
function journal(kind) {
  const J = JOURNAL[kind], k = today(), have = S.journal[k]?.[kind] || [];
  const past = Object.entries(S.journal).filter(([dk, v]) => dk !== k && v[kind]?.some(Boolean)).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 5);
  sheet(`<h2 class="sh-title">${esc(J.title)}</h2>${J.fields.map((f, i) => `<label class="fld"><span>${esc(f)}</span><textarea rows="2" data-i="${i}" maxlength="300">${esc(have[i] || '')}</textarea></label>`).join('')}
    <div class="sh-acts"><button class="primary" data-act="saveJournal" data-kind="${kind}">Save</button></div>
    ${past.length ? `<h3 class="h3">Earlier</h3>${past.map(([dk, v]) => `<div class="jpast"><b>${esc(niceDate(dk, { weekday: 'short', month: 'short', day: 'numeric' }))}</b>${v[kind].filter(Boolean).map(x => `<p>${esc(x)}</p>`).join('')}</div>`).join('')}` : ''}
    <p class="sub">Saved only on this phone.</p>`);
}
ACT.saveJournal = el => {
  const dlg = el.closest('dialog'), kind = el.dataset.kind, vals = [...dlg.querySelectorAll('textarea')].map(t => t.value.trim());
  if (!vals.some(Boolean)) return void toast('Write at least one line');
  (S.journal[today()] ||= {})[kind] = vals;
  dlg.close();
  did(JOURNAL[kind].task, { extra: 0 });
  save();
};

// Weekly check-in
function checkin() {
  const A = areasNow();
  const q = { look: 'How do you feel about your looks and style?', body: 'How strong, fit and energetic do you feel?', social: 'How easy did talking to people feel?', mind: 'How much do you believe in yourself?', focus: 'How well did you stick to what you planned?' };
  sheet(`<p class="eyebrow">Weekly check-in</p><h2 class="sh-title">How did this week feel?</h2><p class="sub">Be honest. Nobody sees this but you. 1 is bad, 10 is great.</p>
    ${AREA_IDS.map(a => `<label class="fld rng"><span>${esc(q[a])}</span><input type="range" min="1" max="10" step="1" value="${Math.round(1 + A[a] / 100 * 9)}" data-a="${a}"><span class="rv"><small>1</small><output>${Math.round(1 + A[a] / 100 * 9)}</output><small>10</small></span></label>`).join('')}
    <label class="fld"><span>Biggest win this week</span><textarea id="ci-win" rows="2" maxlength="300"></textarea></label>
    <div class="sh-acts"><button class="primary" data-act="saveCheckin">Save check-in</button></div>`);
}
document.addEventListener('input', e => { const r = e.target.closest?.('.fld.rng input'); if (r) r.parentElement.querySelector('output').textContent = r.value; });
ACT.saveCheckin = el => {
  const dlg = el.closest('dialog'), r = {};
  dlg.querySelectorAll('input[type=range]').forEach(i => { r[i.dataset.a] = Math.round((Number(i.value) - 1) / 9 * 100); });
  const prev = areasNow();
  S.checkins.push({ date: today(), r, win: dlg.querySelector('#ci-win').value.trim() });
  dlg.close();
  const up = AREA_IDS.filter(a => r[a] > prev[a]).map(a => AREAS[a].short);
  did('checkin', { extra: 40 });
  if (up.length) toast(`Up this week: ${up.join(', ')}`);
  save();
};

ACT.ach = () => {
  sheet(`<h2 class="sh-title">Achievements</h2><p class="sub">${ACH.filter(a => S.ach[a.id]).length} of ${ACH.length} unlocked</p>
  <div class="achlist">${ACH.map(a => `<div class="ach${S.ach[a.id] ? ' on' : ''}"><i>${S.ach[a.id] ? ICON.trophy : ICON.lock}</i><div><b>${esc(a.t)}</b><span>${esc(a.d)} · +${a.xp} XP</span></div></div>`).join('')}</div>`);
};
ACT.me = () => {
  const li = levelInfo(S.xp);
  const ladder = RANKS.map((r, i) => {
    const from = i * 5 + 1, cur = li.ri === i;
    let xp = 0; for (let l = 1; l < from; l++) xp += xpToNext(l);
    return `<div class="rk${cur ? ' cur' : ''}${li.ri > i ? ' past' : ''}" style="--rc:${r.c}"><i></i><div><b>${esc(r.name)}</b><span>${i === RANKS.length - 1 ? `Level ${from}+` : `Levels ${from}–${from + 4}`} · ${xp.toLocaleString()} XP</span></div>${cur ? '<em>You</em>' : ''}</div>`;
  }).join('');
  sheet(`<p class="eyebrow">Your rank</p><h2 class="sh-title">${esc(li.label)}</h2>
    <div class="xpbig"><div class="xpbar"><i style="width:${li.pct * 100}%"></i></div><p class="sub">${li.into} / ${li.need} XP to level ${li.L + 1} · ${S.xp.toLocaleString()} XP total</p></div>
    <div class="ladder">${ladder}</div>
    <h3 class="h3">How you earn XP</h3><ul class="plain"><li>Every task has XP. Harder ones give more.</li><li>Do 70% of today’s tasks: streak bonus, up to +20.</li><li>Do every task: +30 perfect-day bonus.</li><li>Achievements give extra XP.</li><li>Your plan gets harder when you crush it, and lighter when you miss days.</li></ul>`);
};
