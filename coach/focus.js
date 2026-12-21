// Focus tab: focus timer (with phone-down mode), breathing, screen time log and the Screen Time setup guide.
import { P, S, save, did, count, today } from './plan.js';
import { $, esc, addDays, DAY_SHORT, weekday, niceDate, settings, saveSettings } from './store.js';
import { ACT, sheet, body, toast, ICON, say, beep, ding, burst, keepAwake, fmtTime, audio, plural } from './ui.js';
import { ring, columns } from './charts.js';
import { createMusic } from '../music.js';

const PRESETS = [15, 25, 45, 60];
const short = k => niceDate(k, { month: 'short', day: 'numeric' });
const clock = (t, add = 0) => { const [h, m] = String(t || '22:00').split(':').map(Number); const x = (h * 60 + m + add + 1440) % 1440; return new Date(2000, 0, 1, Math.floor(x / 60), x % 60).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); };
const hm = m => m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`;
const focusOn = k => S.focus.log.filter(x => x.date === k).reduce((s, x) => s + x.min, 0);

// ---------- the tab ----------
export function renderFocus() {
  const k = today(), pick = S.seen.fmin || 25;
  const week = []; for (let i = 6; i >= 0; i--) { const dk = addDays(k, -i); week.push({ label: DAY_SHORT[weekday(dk)][0], v: focusOn(dk), tip: short(dk), now: i === 0 }); }
  const wk = week.reduce((s, x) => s + x.v, 0), total = S.n.focusMin || 0, blocks = S.focus.log.filter(x => x.full).length;
  const scr = S.focus.screen || {}, sk = Object.keys(scr).sort().slice(-7);
  const yday = addDays(k, -1), ylog = scr[yday];
  $('v-focus').innerHTML = `<div class="hello"><p class="eyebrow">Focus and calm</p><h1>Focus</h1></div>
  <div class="card fcard">
    <div class="fring">${ring(0, { size: 210, stroke: 12 })}<div class="t"><b>${pick}:00</b><span>focus block</span></div></div>
    <div class="presets" role="group" aria-label="Minutes">${PRESETS.map(m => `<button data-act="fPick" data-m="${m}" class="${m === pick ? 'on' : ''}" aria-pressed="${m === pick}">${m}</button>`).join('')}</div>
    <button class="primary big" data-act="fOpen">Start a focus block</button>
    <p class="sub" style="margin-top:8px">Homework, reading, a project, practice. Phone-down mode only counts time while your phone lies face down.</p>
  </div>
  <div class="stats"><div class="stat"><b>${hm(focusOn(k))}</b><span>today</span></div><div class="stat"><b>${hm(wk)}</b><span>this week</span></div><div class="stat"><b>${blocks}</b><span>full blocks</span></div></div>
  <div class="card"><p class="eyebrow">Focus minutes · last 7 days</p>${columns(week, { goal: 25, goalLabel: '25 min', fmt: v => v + ' min', title: 'Focus minutes' })}
    ${total ? `<p class="sub">${hm(total)} of focus in total.</p>` : ''}</div>

  <h2 class="h2">Breathing</h2>
  <div class="bcards">${Object.entries(BREATH).map(([id, b]) => `<button class="bcard" data-act="bOpen" data-b="${id}"><b>${esc(b.name)}</b><span>${esc(b.use)}</span></button>`).join('')}</div>

  <h2 class="h2">Screen time</h2>
  <div class="card">
    <p class="sub">Settings → Screen Time shows how long you were on your phone yesterday. Log it here to watch it come down.</p>
    <div class="water" style="margin:10px 0"><button data-act="scrStep" data-v="-15" aria-label="15 minutes less">−</button><b id="scr-v">${hm(ylog ?? S.seen.scrLast ?? 180)}</b><button data-act="scrStep" data-v="15" aria-label="15 minutes more">+</button></div>
    <button class="secondary" data-act="scrSave">${ylog != null ? 'Update' : 'Save'} yesterday’s total</button>
    ${sk.length ? `<h3 class="h3">Daily screen time</h3>${columns(sk.map(d => ({ label: DAY_SHORT[weekday(d)][0], v: Math.round(scr[d] / 6) / 10, tip: short(d) })), { goal: 2, goalLabel: '2 h', fmt: v => v + ' h', title: 'Screen time (hours)' })}
      <p class="sub">Up to 2 hours a day of fun screen time is the usual advice for your age. Homework doesn’t count.</p>` : ''}
    <button class="ghost" data-act="tool" data-tool="screentime">${ICON.phone} Set up Screen Time limits</button>
  </div>

  <h2 class="h2">When it’s hard</h2>
  <div class="acc">${TIPS.map(([q, a]) => `<details><summary>${esc(q)}</summary><div><p class="how">${esc(a)}</p></div></details>`).join('')}</div>`;
}
const TIPS = [
  ['I can’t make myself start', 'Tell yourself you’ll do just 2 minutes. Starting is the hardest part; once you’re going, keep going. Write the very first step on paper (“open the book to page 40”) and do only that.'],
  ['My phone keeps pulling me in', 'Put it in another room, or use phone-down mode. Turn off notifications for games and social apps: most “quick checks” start with a buzz.'],
  ['Homework takes forever', 'One subject at a time, timer on. Do the hardest part first while your brain is fresh. 25 minutes on, 5 minutes off.'],
  ['I get nervous before tests or games', 'Three slow “physiological sighs”: two breaths in through the nose, one long breath out. It calms your body in under a minute. It’s in Breathing above.'],
  ['I can’t fall asleep', 'Screens off 45 minutes before bed, the same bedtime every night, and try 4-7-8 breathing in bed. If your mind races, write tomorrow’s to-do list first.'],
];

ACT.fPick = el => { S.seen.fmin = Number(el.dataset.m); save(true); renderFocus(); };
ACT.fOpen = () => openFocus();
ACT.bOpen = el => openBreathe(el.dataset.b);
ACT.scrStep = el => { const v = $('scr-v'); const cur = Number(v.dataset.m ?? (S.focus.screen?.[addDays(today(), -1)] ?? S.seen.scrLast ?? 180)); const n = Math.max(0, Math.min(16 * 60, cur + Number(el.dataset.v))); v.dataset.m = n; v.textContent = hm(n); };
ACT.scrSave = () => {
  const v = $('scr-v'), m = Number(v.dataset.m ?? (S.focus.screen?.[addDays(today(), -1)] ?? S.seen.scrLast ?? 180));
  (S.focus.screen ||= {})[addDays(today(), -1)] = m; S.seen.scrLast = m;
  const ks = Object.keys(S.focus.screen).sort(); if (ks.length > 120) delete S.focus.screen[ks[0]];
  save(); toast(`Saved: ${hm(m)} yesterday`);
};

// ---------- focus runner ----------
let F = null, fMus = null;
const fMusic = () => settings().focusMusic || 'lofi';
function audioSession(on) { try { if (navigator.audioSession) navigator.audioSession.type = on ? 'playback' : 'auto'; } catch {} }
export function openFocus(min = S.seen.fmin || 25) {
  if (F) return;
  F = { min, label: S.seen.flabel || '', mode: S.seen.fmode === 'down' ? 'down' : 'normal', phase: 'ready', el: 0, last: 0, pickups: 0, raf: 0, started: false, o: { raw: null, down: false, since: 0, last: 0 } };
  const d = sheet('', { cls: 'full runner', label: 'Focus block', onClose: closeFocus });
  F.d = d;
  drawFocus();
}
function drawFocus() {
  const d = F.d, b = body(d), canTilt = 'DeviceOrientationEvent' in window;
  if (F.phase === 'ready') {
    delete d.dataset.busy;
    b.innerHTML = `<p class="eyebrow">Focus block</p><h2 class="sh-title">Get set up</h2>
      <div class="presets" role="group" aria-label="Minutes">${PRESETS.map(m => `<button data-act="fMin" data-m="${m}" class="${m === F.min ? 'on' : ''}" aria-pressed="${m === F.min}">${m} min</button>`).join('')}</div>
      <label class="fld"><span>What are you working on?</span><input id="f-label" maxlength="40" placeholder="e.g. Math homework" value="${esc(F.label)}" autocomplete="off"></label>
      ${canTilt ? `<div class="fld"><span>Mode</span><div class="seg" id="f-mode"><button type="button" data-v="down" class="${F.mode === 'down' ? 'on' : ''}">${ICON.phone} Phone down</button><button type="button" data-v="normal" class="${F.mode === 'normal' ? 'on' : ''}">Normal timer</button></div>
        <p class="sub" style="margin-top:6px">Phone down: put the phone face down on the table. The timer runs only while it stays there, and counts every pick-up. Keep this app open.</p></div>` : ''}
      <div class="fld"><span>Background music</span><div class="seg" id="f-mus">${[['lofi', 'Lo-fi'], ['house', 'Chill house'], ['off', 'Off']].map(([v, l]) => `<button type="button" data-v="${v}" class="${fMusic() === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>
      <ul class="tips plain"><li>Water and everything you need on the desk</li><li>Notifications off, or the phone in another room</li><li>One task only</li></ul>
      <div class="sh-acts"><button class="primary big" data-act="fGo">Start ${F.min}-minute focus</button></div>`;
    return;
  }
  if (F.phase === 'done' || F.phase === 'brkdone') {
    delete d.dataset.busy;
    const brk = F.phase === 'brkdone';
    b.innerHTML = `<div class="fdone"><p class="eyebrow">${brk ? 'Break over' : 'Focus block done'}</p><h2 class="sh-title">${brk ? 'Ready for another round?' : `${F.min} minutes of focus${F.label ? `: ${esc(F.label)}` : ''}`}</h2>
      ${brk ? '' : `<p class="how">${F.mode === 'down' ? (F.pickups ? `You picked the phone up ${plural(F.pickups, 'time')}. Try to beat that next time.` : 'Zero pick-ups. That’s real focus.') : 'Nice work. Stand up, drink some water, look out of a window.'}</p>`}
      <div class="sh-acts">${brk ? `<button class="primary big" data-act="fAgain">Start another ${F.min}-minute block</button>` : '<button class="primary big" data-act="fBreak">Take a 5-minute break</button>'}<button class="ghost" data-close>Done</button></div></div>`;
    return;
  }
  d.dataset.busy = '1';
  const brk = F.phase === 'break';
  b.innerHTML = `<div class="rn-top"><p class="rn-sub" style="flex:1">${brk ? 'Break' : esc(F.label || 'Focus block')}</p>${brk ? '' : `<button class="icon${fMusic() === 'off' ? ' off' : ''}" id="f-musbtn" data-act="fMusic" aria-label="Music">${ICON.music}</button>`}</div>
    <div class="fstage${F.mode === 'down' && !brk ? ' down' : ''}"><div class="fring big">${ring(0, { size: 250, stroke: 14 })}<div class="t"><b id="f-time">${fmtTime(F.min * 60)}</b><span id="f-st"></span></div></div>
    <p class="rn-cue" id="f-cue"></p></div>
    <div class="rn-ctl">${F.mode === 'down' && !brk ? '' : `<button class="play" id="f-play" data-act="fPause" aria-label="Pause">${ICON.pause}</button>`}</div>
    <div class="sh-acts"><button class="ghost" data-act="fEnd">${brk ? 'Skip the break' : 'End early'}</button></div>`;
  tick();
}
ACT.fMin = el => { F.min = Number(el.dataset.m); F.label = $('f-label')?.value || ''; syncReady(); drawFocus(); };
function syncReady() {
  const m = F.d.querySelector('#f-mode button.on'), mu = F.d.querySelector('#f-mus button.on'), l = F.d.querySelector('#f-label');
  if (m) F.mode = m.dataset.v;
  if (mu) { const s = settings(); s.focusMusic = mu.dataset.v; saveSettings(s); }
  if (l) F.label = l.value.trim();
  S.seen.fmode = F.mode; S.seen.flabel = F.label; S.seen.fmin = F.min; save(true);
}
ACT.fGo = async () => {
  syncReady();
  if (F.mode === 'down') {
    // iPhone asks for motion access: this has to happen right after the tap
    try {
      const rp = window.DeviceOrientationEvent?.requestPermission;
      if (typeof rp === 'function' && (await rp.call(DeviceOrientationEvent)) !== 'granted') { F.mode = 'normal'; toast('No motion access, so the timer just runs. You can allow it in Settings.'); }
    } catch { F.mode = 'normal'; }
  }
  startMusicCtx();
  F.phase = 'run'; F.el = 0; F.last = Date.now(); F.started = F.mode === 'normal'; F.goAt = Date.now();
  if (F.mode === 'down') addEventListener('deviceorientation', onTilt);
  keepAwake(true);
  drawFocus();
  say(F.mode === 'down' ? 'Put your phone face down to start the timer.' : `Focus for ${F.min} minutes. Go.`);
  loop();
};
function startMusicCtx() {
  const a = audio();
  try { if (a && !fMus) fMus = createMusic(a); } catch { fMus = null; }
  if (fMus) { fMus.begin({ seed: (Math.random() * 2 ** 31) | 0, moodAt: () => ({ m: 'gap', pi: 0, pk: 'cool', toEnd: 99 }) }); fMus.set({ style: fMusic(), vol: settings().musicVol * 0.7 }); }
}
function musicOn(on) {
  if (!fMus) return;
  if (on && fMusic() !== 'off') { audioSession(true); fMus.set({ style: fMusic() }); fMus.start(F.el); } else fMus.stop(0.3);
}
function onTilt(e) {
  if (!F || e.beta == null) return;
  const now = Date.now(), down = Math.abs(e.beta) > 150 && Math.abs(e.gamma ?? 0) < 35;
  F.o.last = now;
  if (down !== F.o.raw) { F.o.raw = down; F.o.since = now; }
}
function loop() { cancelAnimationFrame(F.raf); const f = () => { if (!F) return; tick(); if (['run', 'paused', 'break'].includes(F.phase)) F.raf = requestAnimationFrame(f); }; F.raf = requestAnimationFrame(f); }
function tick() {
  if (!F) return;
  const now = Date.now(), dt = Math.min(6 * 3600, (now - F.last) / 1000); F.last = now;
  const brk = F.phase === 'break', total = brk ? 300 : F.min * 60;
  let st = '', cue = '';
  if (F.phase === 'run' && F.mode === 'down') {
    // settle the tilt reading: face down for 0.8 s counts as down, face up for 1.5 s counts as a pick-up
    if (F.o.raw != null && F.o.raw !== F.o.down && now - F.o.since > (F.o.raw ? 800 : 1500)) {
      F.o.down = F.o.raw;
      if (F.o.down && !F.started) { F.started = true; beep(660, 0.15, 0.08); say('Timer started. Good luck.'); musicOn(true); }
      else if (F.o.down) { beep(660, 0.15, 0.08); musicOn(true); }
      else if (F.started) { F.pickups++; beep(330, 0.3, 0.1); musicOn(false); }
    }
    if (!F.o.last && now - F.goAt > 3000) {   // no sensor readings at all: fall back to a normal timer
      F.mode = 'normal'; F.started = true; removeEventListener('deviceorientation', onTilt);
      toast('This phone didn’t share its tilt, so the timer just runs.'); drawFocus(); return;
    }
    if (F.o.down) { F.el += dt; st = 'phone down · running'; cue = F.pickups ? `${plural(F.pickups, 'pick-up')} so far` : ''; }
    else if (!F.started) { st = 'waiting'; cue = 'Put your phone face down to start'; }
    else { st = 'paused'; cue = 'Phone picked up. Put it back face down to keep going.'; }
  } else if (F.phase === 'run' || brk) {
    if (!F.mstarted) { F.mstarted = true; if (!brk) musicOn(true); }
    F.el += dt; st = brk ? 'break' : 'focus';
    cue = brk ? 'Stand up, stretch, drink water. No scrolling.' : F.el < 8 ? 'One task. Phone away. Go.' : '';
  } else if (F.phase === 'paused') { st = 'paused'; cue = 'Tap play to keep going'; }
  const left = Math.max(0, total - F.el);
  const t = F.d.querySelector('#f-time'); if (t) t.textContent = fmtTime(Math.ceil(left));
  const s = F.d.querySelector('#f-st'); if (s) s.textContent = st;
  const c = F.d.querySelector('#f-cue'); if (c && c.textContent !== cue) c.textContent = cue;
  const fg = F.d.querySelector('.ring-fg'); if (fg) { const L = Number(fg.getAttribute('stroke-dasharray')); fg.setAttribute('stroke-dashoffset', L * (1 - Math.min(1, F.el / total))); }
  if (left <= 0 && (F.phase === 'run' || brk)) brk ? endBreak() : finishFocus();
}
ACT.fPause = () => {
  if (!F) return;
  if (F.phase === 'run') { F.phase = 'paused'; musicOn(false); keepAwake(false); }
  else if (F.phase === 'paused') { F.phase = 'run'; F.last = Date.now(); musicOn(true); keepAwake(true); loop(); }
  const p = F.d.querySelector('#f-play'); if (p) { p.innerHTML = F.phase === 'run' ? ICON.pause : ICON.play; p.setAttribute('aria-label', F.phase === 'run' ? 'Pause' : 'Play'); }
  tick();
};
ACT.fMusic = () => {
  const order = ['lofi', 'house', 'off'], s = settings(); s.focusMusic = order[(order.indexOf(fMusic()) + 1) % 3]; saveSettings(s);
  toast(s.focusMusic === 'off' ? 'Music off' : `Music: ${s.focusMusic === 'lofi' ? 'Lo-fi' : 'Chill house'}`);
  F.d.querySelector('#f-musbtn')?.classList.toggle('off', s.focusMusic === 'off');
  musicOn(F.phase === 'run' && (F.mode === 'normal' || F.o.down));
};
ACT.fEnd = () => {
  if (F.phase === 'break') return endBreak(true);
  if (!confirm('End this focus block early?')) return;
  F.d.close();
};
function logFocus(full) {
  const m = Math.floor(F.el / 60);
  if (m < 5) return 0;
  S.focus.log.push({ date: today(), min: m, label: F.label, pickups: F.pickups, mode: F.mode, full });
  if (S.focus.log.length > 500) S.focus.log.splice(0, S.focus.log.length - 500);
  count('focusMin', m);
  return m;
}
function finishFocus() {
  F.phase = 'done'; F.el = F.min * 60;
  stopSensors(); musicOn(false); keepAwake(false);
  ding(true); burst(); say(`Focus block done. ${F.min} minutes. Nice work.`, { interrupt: true });
  logFocus(true);
  if (F.min >= 25) did('focus_block', { extra: 20 }); else did('focus_short', { extra: 10 });
  F.logged = true;
  drawFocus();
}
ACT.fBreak = () => { F.phase = 'break'; F.el = 0; F.last = Date.now(); keepAwake(true); drawFocus(); loop(); };
function endBreak(skip = false) {
  F.phase = 'brkdone'; keepAwake(false);
  if (!skip) { ding(); say('Break over.'); }
  drawFocus();
}
ACT.fAgain = () => { F.phase = 'ready'; F.el = 0; F.pickups = 0; F.logged = false; F.mstarted = false; F.o = { raw: null, down: false, since: 0, last: 0 }; drawFocus(); };
function stopSensors() { removeEventListener('deviceorientation', onTilt); }
function closeFocus() {
  if (!F) return;
  cancelAnimationFrame(F.raf); stopSensors(); musicOn(false); keepAwake(false); audioSession(false);
  try { speechSynthesis.cancel(); } catch {}
  if (!F.logged && (F.phase === 'run' || F.phase === 'paused')) { const m = logFocus(false); if (m) { save(); toast(`${m} minutes of focus saved`); } }
  F = null;
  renderFocus();
}
// the screen lock is dropped when the app is hidden: take it again on return
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (F && ['run', 'break'].includes(F.phase)) { keepAwake(true); tick(); }
  if (B && B.phase === 'run') { keepAwake(true); B.last = Date.now(); }
});

// ---------- breathing ----------
const BREATH = {
  box: { name: 'Box', use: 'Calm and steady', how: 'In through your nose for 4, hold 4, out for 4, hold 4. Used by athletes before big moments.', steps: [['in', 4], ['hold', 4], ['out', 4], ['hold2', 4]] },
  sigh: { name: 'Sigh', use: 'Fastest calm-down', how: 'Two breaths in through the nose (a big one, then a short top-up), then one long, slow breath out through the mouth.', steps: [['in', 2.5], ['top', 1], ['out', 6], ['rest', 1.5]] },
  b478: { name: '4-7-8', use: 'Wind down for sleep', how: 'In through your nose for 4, hold for 7, out through your mouth for 8. Great in bed. 4 to 8 rounds is plenty.', steps: [['in', 4], ['hold', 7], ['out', 8]], maxRounds: 8 },
};
const PHASE = { in: ['Breathe in', 'In through your nose'], top: ['Top up', 'One more sip of air'], hold: ['Hold', 'Stay relaxed'], hold2: ['Hold', 'Empty and still'], out: ['Breathe out', 'Slowly, all the way'], rest: ['Rest', ''] };
let B = null;
export function openBreathe(kind) {
  if (B) return;
  if (!kind || !BREATH[kind]) {
    const k0 = S.seen.bkind || 'sigh';
    const d = sheet(`<p class="eyebrow">Breathing</p><h2 class="sh-title">Pick a breath</h2>
      <div class="bcards">${Object.entries(BREATH).map(([id, b]) => `<button class="bcard" data-act="bPick" data-b="${id}"><b>${esc(b.name)}</b><span>${esc(b.use)}</span></button>`).join('')}</div>
      <p class="sub" style="margin-top:12px">Not sure? Start with Sigh: it works in under a minute.</p>`, { label: 'Breathing' });
    return d;
  }
  const b = BREATH[kind], cyc = b.steps.reduce((s, x) => s + x[1], 0);
  const mins = S.seen.bmin || 3, d = sheet('', { cls: 'full runner', label: b.name + ' breathing', onClose: closeBreath });
  B = { kind, b, cyc, mins, d, phase: 'ready', el: 0, last: 0, raf: 0, pi: -1, round: 0 };
  drawBreath();
}
ACT.bPick = el => { const k = el.dataset.b; el.closest('dialog').close(); S.seen.bkind = k; save(true); openBreathe(k); };
const roundsFor = (B0, m) => Math.max(2, Math.min(B0.b.maxRounds || 99, Math.round(m * 60 / B0.cyc)));
function drawBreath() {
  const d = B.d, bd = body(d), b = B.b;
  if (B.phase === 'ready') {
    delete d.dataset.busy;
    bd.innerHTML = `<p class="eyebrow">Breathing</p><h2 class="sh-title">${esc(b.name)} breathing</h2><p class="how">${esc(b.how)}</p>
      <div class="presets" role="group" aria-label="Length">${[1, 3, 5].map(m => `<button data-act="bMin" data-m="${m}" class="${m === B.mins ? 'on' : ''}" aria-pressed="${m === B.mins}">${m} min</button>`).join('')}</div>
      <p class="sub center">${roundsFor(B, B.mins)} rounds · about ${fmtTime(roundsFor(B, B.mins) * B.cyc)}</p>
      <ul class="tips plain"><li>Sit or lie down, shoulders relaxed</li><li>Follow the circle: it grows as you breathe in</li><li>Feeling dizzy? Stop and breathe normally</li></ul>
      <div class="sh-acts"><button class="primary big" data-act="bGo">Start</button></div>`;
    return;
  }
  if (B.phase === 'done') {
    delete d.dataset.busy;
    bd.innerHTML = `<div class="fdone"><p class="eyebrow">Done · ${roundsFor(B, B.mins)} rounds</p><h2 class="sh-title">Notice how you feel now</h2>
      <p class="how">Slower heart, looser shoulders. Use this before a test, a game, a hard conversation, or in bed.</p>
      <div class="sh-acts"><button class="primary big" data-act="bAgain">Go again</button><button class="ghost" data-close>Done</button></div></div>`;
    return;
  }
  d.dataset.busy = '1';
  bd.innerHTML = `<div class="rn-top"><p class="rn-sub" style="flex:1">${esc(b.name)} breathing</p><span class="rn-sub" id="b-left"></span></div>
    <div class="breath"><div class="bcirc" id="b-c"></div><span class="bphase" id="b-ph">Get ready</span></div>
    <div class="rn-info"><div class="rn-time" id="b-t">3</div><p class="rn-cue" id="b-cue">Sit comfortably</p></div>
    <div class="rn-ctl"><button class="play" id="b-play" data-act="bPause" aria-label="Pause">${ICON.pause}</button></div>`;
}
ACT.bMin = el => { B.mins = Number(el.dataset.m); S.seen.bmin = B.mins; save(true); drawBreath(); };
ACT.bGo = () => {
  audio(); B.phase = 'run'; B.el = -3; B.last = Date.now(); B.pi = -1; keepAwake(true);
  try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch {}
  drawBreath(); bLoop();
};
ACT.bAgain = () => { B.phase = 'ready'; B.el = 0; drawBreath(); };
ACT.bPause = () => {
  if (B.phase === 'run') { B.phase = 'paused'; keepAwake(false); try { speechSynthesis.cancel(); } catch {} }
  else if (B.phase === 'paused') { B.phase = 'run'; B.last = Date.now(); B.pi = -1; keepAwake(true); bLoop(); }
  const p = B.d.querySelector('#b-play'); if (p) { p.innerHTML = B.phase === 'run' ? ICON.pause : ICON.play; p.setAttribute('aria-label', B.phase === 'run' ? 'Pause' : 'Play'); }
};
function bLoop() { cancelAnimationFrame(B.raf); const f = () => { if (!B || B.phase !== 'run') return; bTick(); if (B && B.phase === 'run') B.raf = requestAnimationFrame(f); }; B.raf = requestAnimationFrame(f); }
function bTick() {
  const now = Date.now(); B.el += Math.min(2, (now - B.last) / 1000); B.last = now;
  const d = B.d, rounds = roundsFor(B, B.mins), total = rounds * B.cyc;
  const c = d.querySelector('#b-c'), ph = d.querySelector('#b-ph'), t = d.querySelector('#b-t'), cue = d.querySelector('#b-cue'), left = d.querySelector('#b-left');
  if (!c) return;
  if (B.el < 0) { t.textContent = Math.ceil(-B.el); return; }
  if (B.el >= total) return finishBreath();
  const r = Math.floor(B.el / B.cyc), into = B.el - r * B.cyc;
  let acc = 0, i = 0; while (i < B.b.steps.length - 1 && into >= acc + B.b.steps[i][1]) { acc += B.b.steps[i][1]; i++; }
  const [k, dur] = B.b.steps[i], rem = dur - (into - acc), idx = r * 10 + i;
  if (idx !== B.pi) {
    B.pi = idx;
    const scale = k === 'in' ? 1.85 : k === 'top' ? 2.1 : k === 'out' || k === 'rest' ? 1 : null;
    if (scale != null) { c.style.transitionDuration = (rem) + 's'; c.style.transform = `scale(${scale})`; }
    ph.textContent = PHASE[k][0]; cue.textContent = PHASE[k][1];
    beep(k === 'in' || k === 'top' ? 523 : k === 'out' ? 392 : 440, 0.18, 0.05);
    if (r < 2 && k !== 'rest') say(PHASE[k][0], { interrupt: true });
    else if (r === 2 && i === 0) say('Keep following the circle.', { interrupt: true });
  }
  t.textContent = Math.max(1, Math.ceil(rem));
  left.textContent = `Round ${r + 1} of ${rounds}`;
}
function finishBreath() {
  B.phase = 'done'; keepAwake(false); ding();
  count('breathe'); did('breathe', { extra: 10 });
  drawBreath();
}
function closeBreath() { if (!B) return; cancelAnimationFrame(B.raf); keepAwake(false); try { speechSynthesis.cancel(); } catch {} B = null; }

// ---------- Screen Time setup guide ----------
export function openScreenTime() {
  const bed = P?.bed || '22:00', wake = P?.wake || '07:00';
  sheet(`<p class="eyebrow">One-time setup · 5 minutes</p><h2 class="sh-title">Make your phone work for you</h2>
    <p class="how">These iPhone settings do the hard part for you, so you don’t have to rely on willpower.</p>
    <div class="acc">
      <details open><summary>1. Limit the apps that eat your day</summary><div><ol class="plain list2"><li>Open <b>Settings → Screen Time → App Limits</b>.</li><li>Tap <b>Add Limit</b>, tick <b>Social</b> (and <b>Games</b> if they’re a problem), tap <b>Next</b>.</li><li>Pick a time, like <b>1 hour</b> a day, and tap <b>Add</b>.</li></ol></div></details>
      <details><summary>2. Downtime at night</summary><div><ol class="plain list2"><li><b>Settings → Screen Time → Downtime</b>.</li><li>Turn on <b>Scheduled</b>.</li><li>Set it from <b>${esc(clock(bed, -45))}</b> to <b>${esc(clock(wake))}</b>. Only calls and the apps you allow work then.</li></ol></div></details>
      <details><summary>3. Silence the buzzing</summary><div><ol class="plain list2"><li><b>Settings → Notifications</b>: turn off notifications for games and social apps.</li><li>Or make a <b>Homework</b> Focus: <b>Settings → Focus → +</b>, allow only family, and turn it on when you work.</li></ol></div></details>
      <details><summary>4. Move social apps off your Home Screen</summary><div><p class="how">Press and hold the app, tap <b>Remove App → Remove from Home Screen</b>. It stays in the App Library, but you won’t open it on autopilot.</p></div></details>
      <details><summary>5. Grayscale trick</summary><div><ol class="plain list2"><li><b>Settings → Accessibility → Display &amp; Text Size → Color Filters</b>: turn on, choose <b>Grayscale</b>.</li><li>Then <b>Settings → Accessibility → Accessibility Shortcut → Color Filters</b>.</li><li>Triple-click the side button to switch color on and off. Gray apps are a lot less tempting.</li></ol></div></details>
    </div>
    <p class="sub">If a parent manages your Screen Time through Family Sharing, some of these are set from their phone. Ask them to set it up with you.</p>
    <div class="sh-acts"><button class="primary big" data-act="scrDone">I’ve set it up</button></div>`, { cls: 'full', label: 'Screen Time setup' });
}
ACT.scrDone = el => { el.closest('dialog').close(); did('screen_setup', { extra: 20 }); };
