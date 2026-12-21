// Glowmetry 2: the shell. Two tabs (Scan, Train), the scan flow (camera or photos → analysis → coach → plan), settings.
import { LiveScan, photoScan, setVoice, unlockVoice } from './scanner.js';
import { analyze } from './analyze.js';
import { onProgress, release, downloadSizeMB } from './mp.js';
import { runCoach } from './coach.js';
import { buildPlan } from './advice.js';
import { renderReport, destroyReport } from './report.js';
import { putScan, getScan, allScans, delScan, putBlob, delBlobs, wipe, ls, KEYS, OLD_KEYS } from './db.js';
import { initTrain, render as renderTrain } from './train.js';
import { initPlayer, setMusicVolume } from './player.js';
import { STYLES } from './music.js';
import { initExercise } from './exsheet.js';
import { tests } from './program.js';
import { initAsk, renderAsk } from './ask.js';
import { openStudio, ensureFeatures } from './studio.js';

const $ = id => document.getElementById(id);
const settings = () => ({ voice: true, beeps: true, ...(ls.get(KEYS.settings, {}) || {}) });
const profile = () => ls.get(KEYS.profile, null);
let current = null, scans = [], working = false;

export const APP_VERSION = '2.4';

// ---------- updates ----------
// A new version takes over right after the app opens or comes back to the front.
// Reload into it straight away, unless a scan, the questions or a workout is in progress: then at the next safe moment.
const busyNow = () => document.body.classList.contains('locked') || document.body.classList.contains('pl-open') || !!document.querySelector('dialog[open]');
let pendingReload = false;
function reloadWhenFree() { if (busyNow()) pendingReload = true; else location.reload(); }
const checkUpdate = async () => { try { await (await navigator.serviceWorker.getRegistration())?.update(); } catch {} };

// ---------- tabs ----------
function show(tab, { scroll = true } = {}) {
  if (pendingReload && !busyNow()) { try { sessionStorage.setItem('glow.tab', tab); } catch {} location.reload(); return; }
  for (const t of ['scan', 'ask', 'train']) {
    $('v-' + t).hidden = t !== tab;
    $('tab-' + t).setAttribute('aria-selected', String(t === tab));
  }
  try { sessionStorage.setItem('glow.tab', tab); } catch {}
  if (tab === 'train') renderTrain();
  if (tab === 'ask') renderAsk();
  if (scroll) scrollTo(0, 0);
}
document.querySelector('.tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) show(b.dataset.tab); });

// ---------- overlays ----------
function overlay(id, on) {
  $(id).hidden = !on;
  document.body.classList.toggle('locked', ['cam', 'busy', 'chat'].some(x => !$(x).hidden));
}

// ---------- analysis screen ----------
const STAGE_NAMES = { model: 'Face model', photos: 'Reading your photos', hair: 'Hair & hairline', lens: 'Learning your camera lens', shape: '3D face from every angle', precision: 'Error ranges (6 re-measures)', skin: 'Skin', plan: 'Saving' };
const STAGE_W = { model: 3, photos: 3, hair: 1, lens: 3, shape: 3, precision: 6, skin: 1, plan: 0.5 };
let stageList = [], stageAt = {};
function busyStart(list, sub) {
  stageList = list; stageAt = {};
  $('stages').innerHTML = list.map(k => `<li data-s="${k}"><span>${STAGE_NAMES[k]}</span><small></small></li>`).join('');
  $('busy-sub').textContent = sub || '';
  $('busy-bar').style.width = '0%';
  overlay('busy', true);
}
function busyStage(k, p = 0, note) {
  if (!stageList.includes(k)) return;
  const idx = stageList.indexOf(k);
  stageList.forEach((s, i) => { if (i < idx) stageAt[s] = 1; });
  stageAt[k] = Math.max(stageAt[k] || 0, Math.min(1, p));
  for (const li of $('stages').children) {
    const s = li.dataset.s, done = stageAt[s] >= 1;
    li.className = done ? 'done' : s === k ? 'on' : '';
    if (s === k && note != null) li.querySelector('small').textContent = note;
    if (done) li.querySelector('small').textContent = '';
  }
  const tot = stageList.reduce((t, s) => t + STAGE_W[s], 0), have = stageList.reduce((t, s) => t + STAGE_W[s] * (stageAt[s] || 0), 0);
  $('busy-bar').style.width = `${(have / tot * 100).toFixed(1)}%`;
}

// ---------- camera scan ----------
let live = null, offProgress = null;
function camMsg(h, p, then) {
  $('cam-msg-h').textContent = h; $('cam-msg-p').textContent = p;
  $('cam-msg').hidden = false;
  $('cam-msg-b').onclick = () => { $('cam-msg').hidden = true; then?.(); };
  $('cam-msg-b').focus();
}
function stopProgress() { offProgress?.(); offProgress = null; $('cam-load').hidden = true; }
function closeCam() { live?.stop(); live = null; stopProgress(); overlay('cam', false); $('cam-msg').hidden = true; }
async function startCamera() {
  if (working || live) return;
  unlockVoice(); setVoice(settings().voice); syncCamVoice();
  if (!navigator.mediaDevices?.getUserMedia) { alert('The camera isn\'t available here. Open the app from its Home Screen icon (or in Safari), or use photos instead.'); return; }
  overlay('cam', true);
  $('cam').dataset.step = 'load';
  $('cam-title').textContent = 'Loading the face model';
  $('cam-say').textContent = `First time only: about ${downloadSizeMB(['wasm', 'face'])} MB. After that the scan works offline.`;
  $('cam-steps').innerHTML = ''; $('cam-q').innerHTML = ''; $('cam-hint').textContent = ''; $('cam-skip').hidden = true; $('cam-meter').hidden = true;
  $('cam-arc').style.strokeDasharray = '0 296';
  $('cam-load').hidden = false; $('cam-loadbar').style.width = '0%';
  offProgress = onProgress(p => { $('cam-loadbar').style.width = `${(p * 100).toFixed(1)}%`; });
  const scan = new LiveScan({
    onDone: cap => { live = null; stopProgress(); overlay('cam', false); release('faceVIDEO'); afterCapture(cap); },
    onCancel: () => closeCam(),
    onError: kind => {
      stopProgress();
      if (kind === 'denied') camMsg('Camera blocked', 'Allow the camera for this app and try again. On iPhone: Settings → Apps → Safari → Camera → Allow (or Ask). You can also use photos instead.', closeCam);
      else camMsg('The camera didn\'t start', 'Close other apps that use the camera and try again, or use photos instead.', closeCam);
    },
  });
  live = scan;
  try { await scan.start(); stopProgress(); }
  catch (e) {
    stopProgress();
    camMsg('Couldn\'t load the face model', navigator.onLine === false ? 'You\'re offline. The first scan needs internet once, to download the face model.' : `Something went wrong while loading (${e.message || e}). Check your connection and try again.`, closeCam);
  }
}
$('start-cam').addEventListener('click', startCamera);
$('cam-x').addEventListener('click', () => { if (live && $('cam').dataset.step !== 'setup' && $('cam').dataset.step !== 'load' && !confirm('Stop the scan? Nothing will be saved.')) return; closeCam(); });
$('cam-skip').addEventListener('click', () => live?.skip());
function syncCamVoice() { const on = settings().voice; $('cam-voice').textContent = on ? 'Voice on' : 'Voice off'; $('cam-voice').setAttribute('aria-pressed', String(on)); }
$('cam-voice').addEventListener('click', () => { const s = settings(); s.voice = !s.voice; ls.set(KEYS.settings, s); setVoice(s.voice); syncCamVoice(); syncSettings(); });

// ---------- photos ----------
$('photos').addEventListener('change', async e => {
  const files = [...(e.target.files || [])]; e.target.value = '';
  if (!files.length || working) return;
  if (files.length > 40) { alert('Pick up to 40 photos.'); return; }
  working = true;
  busyStart(['model', 'photos', 'hair', 'shape', 'precision', 'skin', 'plan'], `${files.length} photo${files.length === 1 ? '' : 's'}`);
  const off = onProgress(p => busyStage('model', p, `${Math.round(p * 100)}%`));
  let cap;
  try {
    cap = await photoScan(files, (i, n) => { busyStage('photos', (i - 1) / n, `${i} of ${n}`); });
  } catch (err) { off(); overlay('busy', false); working = false; alert('Couldn\'t read the photos: ' + (err.message || err)); return; }
  off(); release('faceIMAGE');
  if (cap.frames.length < 2 || !cap.stills.front.length) {
    overlay('busy', false); working = false;
    const n = cap.frames.length, sm = cap.smiles.length, sk = cap.skipped.length;
    alert(`Found ${n} relaxed photo${n === 1 ? '' : 's'}${sm ? `, ${sm} smiling (used only for the smile reading)` : ''}${sk ? `, ${sk} skipped (no clear face, eyes closed or mouth open)` : ''}. The measurements need at least 2 relaxed photos with a neutral face, including one looking straight at the camera.`);
    return;
  }
  busyStage('photos', 1);
  working = false;
  afterCapture(cap, true);
});

// ---------- analysis → save → coach → plan ----------
async function afterCapture(cap, keepScreen = false) {
  if (working) return; working = true;
  const n = cap.frames.length + cap.smiles.length;
  if (!keepScreen) busyStart(['hair', 'lens', 'shape', 'precision', 'skin', 'plan'], `${n} frames captured`);
  else $('busy-sub').textContent = `${n} usable photo${n === 1 ? '' : 's'}`;
  try {
    // photos carry their own lens, so the worker's lens stage shows as part of the 3D stage
    const res = await analyze(cap, (stage, p) => busyStage(stage === 'lens' && cap.mode === 'photos' ? 'shape' : stage, stage === 'lens' && cap.mode === 'photos' ? 0 : p ?? 0));
    release('hair');
    busyStage('plan', 0);
    const id = 's' + Date.now().toString(36);
    const front = cap.stills.front[res.skin?.still ?? 0] || cap.stills.front[0];
    const scan = {
      id, date: new Date().toISOString(), mode: cap.mode, v: 2,
      metrics: res.metrics, m: res.m, sym: res.sym, shape: res.shape, smile: res.smile, resting: res.resting, X: res.X, quality: res.quality,
      hair: res.hair, skin: res.skin, features: res.features, detailKey: res.detailKey, lm: res.lm,
      stills: { front: !!front, left: !!cap.stills.left, right: !!cap.stills.right, smile: !!cap.stills.smile, hair: !!cap.stills.hair, close: res.detailKey === 'close', frontSize: front ? [front.canvas.width, front.canvas.height] : null },
      answers: {}, posture: latestPosture(),
    };
    const blobs = { front: front?.blob, left: cap.stills.left?.blob, right: cap.stills.right?.blob, smile: cap.stills.smile?.blob, hair: cap.stills.hair?.blob, close: res.detailKey === 'close' ? cap.stills.close?.blob : null };
    for (const [k, b] of Object.entries(blobs)) if (b) await putBlob(`${id}:${k}`, b);
    await putScan(scan);
    busyStage('plan', 1);
    overlay('busy', false);
    working = false;
    const prev = profile();
    scan.answers = await coach(scan, prev ? 'quick' : 'full', prev);
    await putScan(scan);
    await showScan(scan);
    show('scan');
  } catch (err) {
    console.error(err);
    overlay('busy', false); working = false;
    alert('The analysis failed (' + (err.message || err) + '). Try the scan again in good light.');
  }
}
function latestPosture() {
  const T = tests().filter(t => t.fha != null), t = T[T.length - 1];
  return t ? { fha: t.fha, grade: t.grade || (t.fha < 12 ? 'good' : t.fha < 20 ? 'mild' : t.fha < 30 ? 'moderate' : 'marked'), sideOn: t.sideOn, date: t.date } : null;
}
async function coach(scan, mode, previous) {
  overlay('chat', true);
  try {
    const a = await runCoach({ scan, previous, mode });
    const clean = { ...a }; delete clean._partial;
    if (Object.keys(clean).length) ls.set(KEYS.profile, { ...(profile() || {}), ...clean });
    return a;
  } finally { overlay('chat', false); }
}

// ---------- report ----------
async function showScan(scan) {
  current = scan;
  scans = await allScans();
  const a = { ...(profile() || {}), ...(scan.answers || {}) };
  delete a._partial;
  scan.posture = latestPosture() || scan.posture;
  const plan = buildPlan(scan, a);
  $('scan-intro').hidden = true;
  renderReport($('report'), scan, plan, scans, {
    answers: a,
    guide: tab => openStudio(scan, tab === 'shave' ? 'shave' : 'brows', a),
    new: () => { destroyReport(); $('report').innerHTML = ''; current = null; showIntro(); scrollTo(0, 0); },
    coach: async () => {
      const ans = await coach(scan, 'full', a);
      if (!Object.keys(ans).some(k => k !== '_partial')) return;
      scan.answers = ans; await putScan(scan); await showScan(scan); scrollTo(0, 0);
    },
    open: async id => { const s = await getScan(id); if (s) { await showScan(s); scrollTo(0, 0); } },
    del: async id => {
      if (!confirm('Delete this scan and its photos?')) return;
      await delScan(id); await delBlobs(id + ':');
      scans = await allScans();
      if (!scans.length) { destroyReport(); $('report').innerHTML = ''; current = null; showIntro(); return; }
      await showScan(id === current?.id ? scans[0] : current);
    },
  });
  renderTrain();
}
function showIntro() {
  $('scan-intro').hidden = false;
  const old = ls.get('glowmetry.scans.v1', null);
  let h = old && old.length ? `<div class="old"><b>Scans from the old version</b><p class="muted small">The new scan uses a different, far more detailed method, so ${old.length === 1 ? 'the old scan' : `the ${old.length} old scans`} can't be shown here. Settings → Delete everything removes ${old.length === 1 ? 'it' : 'them'}.</p></div>` : '';
  if (scans.length) h += '<p><button class="link" id="back-report">Back to your latest scan</button></p>';
  $('old-note').innerHTML = h;
  $('back-report')?.addEventListener('click', () => { showScan(scans[0]); scrollTo(0, 0); });
}

// ---------- settings ----------
function syncSettings() {
  const s = settings(); $('s-voice').checked = s.voice; $('s-beeps').checked = s.beeps;
  $('s-music').value = s.music || 'auto';
  const v = Math.round((s.musicVol ?? 0.7) * 100); $('s-mvol').value = v; $('s-mvol-out').textContent = `${v}%`;
}
$('s-music').innerHTML = STYLES.map(([k, n]) => `<option value="${k}">${n}</option>`).join('');
$('s-music').addEventListener('change', e => { const s = settings(); s.music = e.target.value; ls.set(KEYS.settings, s); });
$('s-mvol').addEventListener('input', e => { const v = Number(e.target.value); $('s-mvol-out').textContent = `${v}%`; setMusicVolume(v / 100); });
$('gear').addEventListener('click', async () => {
  syncSettings();
  $('s-usage').textContent = `${scans.length} scan${scans.length === 1 ? '' : 's'} saved on this phone.`;
  $('set').showModal();
  try { const est = await navigator.storage?.estimate?.(); if (est?.usage) $('s-usage').textContent += ` The app uses about ${Math.max(1, Math.round(est.usage / 1048576))} MB, face models included.`; } catch {}
});
$('set-x').addEventListener('click', () => $('set').close());
$('s-ver').textContent = `Glowmetry ${APP_VERSION} · face and body models: MediaPipe (Apache 2.0)`;
$('s-update').addEventListener('click', async () => {
  if (!navigator.onLine) { $('s-update-out').textContent = 'You\'re offline. Connect to the internet, then try again.'; return; }
  $('s-update').disabled = true; $('s-update').textContent = 'Checking…';
  await checkUpdate();
  // drop the app's own cached files (never the face models), then load everything fresh
  try { for (const k of await caches.keys()) if (k.startsWith('glowmetry-app-')) await caches.delete(k); } catch {}
  location.reload();
});
$('set').addEventListener('click', e => { if (e.target === $('set')) $('set').close(); });
$('s-voice').addEventListener('change', e => { const s = settings(); s.voice = e.target.checked; ls.set(KEYS.settings, s); setVoice(s.voice); syncCamVoice(); });
$('s-beeps').addEventListener('change', e => { const s = settings(); s.beeps = e.target.checked; ls.set(KEYS.settings, s); });
$('s-wipe').addEventListener('click', async () => {
  if (!confirm('Delete every scan, photo, answer, workout log and test result from this phone? This can\'t be undone.')) return;
  destroyReport();
  await wipe();
  for (const k of [...Object.values(KEYS), ...OLD_KEYS]) ls.del(k);
  try { sessionStorage.clear(); } catch {}
  location.reload();
});

// ---------- start ----------
async function boot() {
  initPlayer();
  initExercise();
  initTrain(() => { const a = { ...(profile() || {}), ...(current?.answers || {}) }; delete a._partial; return a; });
  initAsk(() => {
    const a = { ...(profile() || {}), ...(current?.answers || {}) }; delete a._partial;
    let plan = null; try { plan = current ? buildPlan(current, a) : null; } catch {}
    return { scan: current, a, plan };
  }, () => show('scan'));
  try { scans = await allScans(); } catch { scans = []; }
  if (scans.length) await showScan(scans[0]); else showIntro();
  let tab = 'scan'; try { tab = sessionStorage.getItem('glow.tab') || 'scan'; } catch {}
  show(['train', 'ask'].includes(tab) ? tab : 'scan', { scroll: false });
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    let had = !!navigator.serviceWorker.controller;   // the very first install takes over without a reload
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) reloadWhenFree(); had = true; });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {});
    let hiddenAt = Date.now();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); return; }
      if (pendingReload && !busyNow()) { location.reload(); return; }
      if (Date.now() - hiddenAt > 60000) checkUpdate();
    });
  }
}
boot();
