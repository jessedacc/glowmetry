// Tools tab: outfit check, posture scan, voice practice and fuel check. Everything is analysed on the phone.
import { P, S, save, did, today } from './plan.js';
import { $, esc, putBlob, getBlob, delBlob, niceDate, addDays, DAY_SHORT, weekday } from './store.js';
import { ACT, sheet, body, toast, ICON, audio, fmtTime } from './ui.js';
import { line, columns } from './charts.js';
import { onProgress } from '../mp.js';
import { PROMPTS, canRecord, canDictate, startRecording, analyzeVoice } from './voice.js';

const short = k => niceDate(k, { month: 'short', day: 'numeric' });
const last = a => a[a.length - 1];
const fmtS = s => (Math.round(s * 10) / 10).toFixed(1);

export function renderTools() {
  const o = last(S.hist.outfit), p = last(S.hist.posture), v = last(S.hist.voice), f = fuelScore(today());
  const card = (tool, icon, color, title, desc, lastTxt) => `<button class="tcard" data-act="tool" data-tool="${tool}" style="--tc:${color}"><i class="ti">${ICON[icon]}</i><b>${title}</b><span>${desc}</span><span class="last">${lastTxt}</span></button>`;
  $('v-tools').innerHTML = `<div class="hello"><p class="eyebrow">Scans and practice</p><h1>Tools</h1></div>
  <div class="tgrid">
    ${card('outfit', 'shirt', 'var(--c-look)', 'Outfit check', 'Colors, fit, contrast and posture, scored with fixes.', o ? `Last: ${fmtS(o.score)}/10` : 'Try it')}
    ${card('posture', 'posture', 'var(--c-body)', 'Posture scan', 'Side photo. Measures how far your head sits forward.', p ? `Last: ${Math.round(p.fha)}° · ${({ good: 'good', mild: 'slight lean' }[p.grade] || 'leaning forward')}` : 'Try it')}
    ${card('voice', 'mic', 'var(--c-social)', 'Voice coach', 'Talk for a minute. Real feedback on pace, volume and expression.', v ? `Last: ${fmtS(v.score)}/10` : 'Try it')}
    ${card('fuel', 'food', 'var(--c-focus)', 'Fuel check', 'Tap what you ate. Balance, not calories.', f.meals ? `Today: ${f.score}/10` : 'Log today')}
    <button class="tcard wide" data-act="tool" data-tool="glow" style="--tc:var(--c-mind)"><i class="ti">${ICON.face}</i><div><b>Face scan and face training</b><span>In your Glowmetry app.</span></div></button>
  </div>
  <p class="sub" style="margin-top:14px">Photos and recordings are analysed on this phone and never uploaded. The first scan downloads the vision models once (about 25–40 MB), so use Wi-Fi.</p>`;
}
export function openToolSheet(t) { ({ outfit: outfitSheet, posture: postureSheet, voice: voiceSheet, fuel: fuelSheet })[t]?.(); }

// ---------- shared: model download progress ----------
function busy(d, title, sub = '') {
  body(d).innerHTML = `<div class="busy"><div class="spin"></div><b id="bz-t">${esc(title)}</b><p class="sub" id="bz-s">${esc(sub)}</p><div class="pbar" id="bz-pb" hidden><i></i></div></div>`;
}
function watchDownload(d) {
  let shown = false;
  return onProgress((p, have, total) => {
    const pb = d.querySelector('#bz-pb'); if (!pb) return;
    if (p < 1 && !shown) { shown = true; pb.hidden = false; }
    pb.firstElementChild.style.width = (p * 100) + '%';
    const s = d.querySelector('#bz-s'); if (s && p < 1) s.textContent = `Downloading the vision models, one time only: ${Math.round(have / 1048576)} of ${Math.round(total / 1048576)} MB`;
  });
}
const fileBtn = (label, act) => `<label class="primary big filebtn">${ICON.plus} ${esc(label)}<input type="file" accept="image/*" data-file="${act}"></label>`;
document.addEventListener('change', e => {
  const i = e.target.closest?.('input[data-file]'); if (!i || !i.files?.[0]) return;
  const f = i.files[0], d = i.closest('dialog'); i.value = '';
  if (i.dataset.file === 'outfit') runOutfit(d, f); else if (i.dataset.file === 'posture') runPosture(d, f);
});

// ---------- outfit ----------
function outfitSheet() {
  const h = S.hist.outfit.slice().reverse();
  const d = sheet(`<p class="eyebrow">Outfit check</p><h2 class="sh-title">Rate today’s outfit</h2>
    <ul class="tips plain"><li>Full body, head to shoes, facing the camera</li><li>Arms a little away from your sides</li><li>Good light, facing a window, plain background</li><li>A mirror selfie works, or ask someone to take it</li></ul>
    ${fileBtn('Take or choose a photo', 'outfit')}
    ${S.hist.outfit.length > 1 ? `<h3 class="h3">Your scores</h3>${line(S.hist.outfit.map(x => ({ label: short(x.date), v: x.score })), { min: 0, max: 10, fmt: fmtS, title: 'Outfit score' })}` : ''}
    ${h.length ? `<h3 class="h3">History</h3>${h.map(x => `<button class="hrow" data-act="outfitOld" data-id="${x.id}"><img alt="" data-blob="outfit:${x.id}"><div><b>${fmtS(x.score)}/10 · ${esc(x.verdict)}</b><span>${esc(short(x.date))} · ${esc((x.palette || []).slice(0, 3).map(c => c.name).join(', '))}</span></div></button>`).join('')}` : ''}`,
    { cls: 'full', label: 'Outfit check' });
  loadThumbs(d);
}
async function loadThumbs(d) {
  for (const img of d.querySelectorAll('img[data-blob]')) { const b = await getBlob(img.dataset.blob); if (b) img.src = URL.createObjectURL(b); }
}
async function runOutfit(d, file) {
  d.dataset.busy = '1';
  busy(d, 'Checking your outfit…', 'Finding your clothes, skin and hair');
  const off = watchDownload(d);
  try {
    const { analyzeOutfit } = await import('./outfit.js');
    const r = await analyzeOutfit(file, st => { const t = d.querySelector('#bz-s'); if (t && st === 'model') t.textContent = 'Loading the vision models'; if (t && st === 'find') t.textContent = 'Finding your clothes, skin and hair'; if (t && st === 'read') t.textContent = 'Reading colors, fit and posture'; });
    off(); delete d.dataset.busy;
    if (r.error) return outfitError(d, r.error);
    const id = Date.now().toString(36);
    const item = { id, date: today(), score: r.score, verdict: r.verdict, palette: r.palette, cats: Object.fromEntries(Object.entries(r.cats).map(([k, c]) => [k, c.s])), strengths: r.strengths, fixes: r.fixes, tryColors: r.tryColors, top: r.top, bottom: r.bottom };
    S.hist.outfit.push(item);
    await putBlob('outfit:' + id, r.thumb); await putBlob('outfitx:' + id, r.overlay);
    showOutfit(d, item, r);
    did('outfit_check', { extra: 15 });
  } catch (e) {
    off(); delete d.dataset.busy;
    console.error(e);
    body(d).innerHTML = `<h2 class="sh-title">That didn’t work</h2><p class="how">${navigator.onLine ? 'The scan hit a problem on this phone. Try another photo, or close the app fully and try again.' : 'The first scan needs internet to download the vision models. Connect to Wi-Fi and try again.'}</p>${fileBtn('Try another photo', 'outfit')}`;
  }
}
function outfitError(d, err) {
  const msg = { noperson: 'I couldn’t find a person in that photo. Stand further back so your whole body is in the shot.', noclothes: 'I couldn’t see enough of your clothes. Take a full-body photo, facing the camera, in good light.' }[err] || 'Something went wrong with that photo.';
  body(d).innerHTML = `<h2 class="sh-title">Let’s try another photo</h2><p class="how">${esc(msg)}</p>${fileBtn('Take or choose a photo', 'outfit')}`;
}
const CAT_NAME = { harmony: 'Color harmony', contrast: 'Contrast with your coloring', face: 'Color near your face', fit: 'Fit', simple: 'Clean and simple', posture: 'Posture', photo: 'Photo quality' };
function showOutfit(d, it, r = null) {
  const cats = r ? r.cats : null;
  body(d).innerHTML = `<p class="eyebrow">Outfit check · ${esc(short(it.date))}</p>
    <div class="score"><b>${fmtS(it.score)}</b><span>/10</span></div><p class="verdict">${esc(it.verdict)}</p>
    <div class="shot"><img alt="Your outfit, with everything except the clothes dimmed" data-blob="outfitx:${it.id}"></div>
    <h3 class="h3">Your colors</h3><div class="pal">${(it.palette || []).map(c => `<div><i style="background:${c.hex}"></i>${esc(c.name)} · ${c.share}%</div>`).join('')}</div>
    <h3 class="h3">Breakdown</h3><div class="cats">${Object.entries(it.cats).filter(([, s]) => s != null).map(([k, s]) => `<div class="cat"><b>${CAT_NAME[k]}</b><em>${fmtS(s)}</em>${cats?.[k]?.note ? `<p>${esc(cats[k].note)}</p>` : ''}<span class="atrack"><i style="width:${s * 10}%"></i></span></div>`).join('')}</div>
    ${it.strengths?.length ? `<h3 class="h3">What works</h3><ul class="plain list2">${it.strengths.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    ${it.fixes?.length ? `<h3 class="h3">Fixes</h3><ol class="plain list2">${it.fixes.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}
    <h3 class="h3">Colors that suit you</h3><p class="sub">From your skin and hair in this photo. Light changes colors, so take these as ideas.</p><div class="pal">${(it.tryColors || []).map(([n, hx]) => `<div><i style="background:${hx}"></i>${esc(n)}</div>`).join('')}</div>
    <p class="sub" style="margin-top:14px">This checks color, fit and photo basics. Style is personal: if you love it, wear it with confidence.</p>
    <div class="sh-acts">${fileBtn('Check another outfit', 'outfit')}<button class="ghost danger" data-act="outfitDel" data-id="${it.id}">Delete this check</button></div>`;
  loadThumbs(d);
}
ACT.outfitOld = el => { const it = S.hist.outfit.find(x => x.id === el.dataset.id); if (it) showOutfit(el.closest('dialog'), it); };
ACT.outfitDel = el => {
  if (!confirm('Delete this outfit check?')) return;
  const id = el.dataset.id; S.hist.outfit = S.hist.outfit.filter(x => x.id !== id); delBlob('outfit:' + id); delBlob('outfitx:' + id);
  el.closest('dialog').close(); save();
};

// ---------- posture ----------
function postureSheet() {
  const h = S.hist.posture.slice().reverse();
  const d = sheet(`<p class="eyebrow">Posture scan</p><h2 class="sh-title">How’s your posture?</h2>
    <ul class="tips plain"><li>Side-on to the camera, whole upper body in the photo (head to hips at least)</li><li>Stand normally and relaxed: don’t fix it for the photo</li><li>Someone else takes it, or prop the phone up and use the timer</li><li>Tight T-shirt, hair behind your ear</li></ul>
    ${fileBtn('Take or choose a side photo', 'posture')}
    ${S.hist.posture.length > 1 ? `<h3 class="h3">Head-forward angle</h3><p class="sub">Lower is better. Under 12° is good.</p>${line(S.hist.posture.map(x => ({ label: short(x.date), v: Math.round(x.fha) })), { min: 0, goal: 12, goalLabel: 'good', fmt: v => v + '°', title: 'Head-forward angle' })}` : ''}
    ${h.length ? `<h3 class="h3">History</h3>${h.map(x => `<button class="hrow" data-act="postOld" data-id="${x.id}"><img alt="" data-blob="posture:${x.id}"><div><b>${Math.round(x.fha)}° · ${esc(x.grade)}</b><span>${esc(short(x.date))}</span></div></button>`).join('')}` : ''}`,
    { cls: 'full', label: 'Posture scan' });
  loadThumbs(d);
}
async function runPosture(d, file) {
  d.dataset.busy = '1';
  busy(d, 'Measuring your posture…', 'Finding your ear, shoulder and hip');
  const off = watchDownload(d);
  try {
    const { postureFromPhoto } = await import('../analyze.js');
    const r = await postureFromPhoto(file);
    off(); delete d.dataset.busy;
    if (!r.error && r.sideOn === false) r.error = 'front';
    if (r.error) {
      body(d).innerHTML = `<h2 class="sh-title">Let’s try another photo</h2><p class="how">${r.error === 'front' ? 'This looks like a photo from the front. Posture is measured from the side: turn 90° so your shoulder points at the camera, arms relaxed.' : r.error === 'nobody' ? 'I couldn’t find a person. Make sure your head, shoulders and hips are in the photo.' : 'I couldn’t see your ear and shoulder clearly. Stand side-on, hair behind your ear, in good light.'}</p>${fileBtn('Take or choose a side photo', 'posture')}`;
      return;
    }
    const id = Date.now().toString(36);
    const it = { id, date: today(), fha: r.fha, trunk: r.trunk, grade: r.grade, sideOn: r.sideOn, pts: r.pts, w: r.w, h: r.h };
    S.hist.posture.push(it);
    await putBlob('posture:' + id, r.blob);
    showPosture(d, it);
    did('posture_scan', { extra: 15 });
  } catch (e) {
    off(); delete d.dataset.busy; console.error(e);
    body(d).innerHTML = `<h2 class="sh-title">That didn’t work</h2><p class="how">${navigator.onLine ? 'The scan hit a problem. Try another photo.' : 'The first scan needs internet to download the model. Connect to Wi-Fi and try again.'}</p>${fileBtn('Try another photo', 'posture')}`;
  }
}
const GRADE = { good: ['Good posture', 'Your head sits nicely over your shoulders. Keep it that way: phone at eye level, and keep training your upper back.'],
  mild: ['Slight head-forward', 'Your head sits a little in front of your shoulders. Very common, and very fixable in a few weeks.'],
  moderate: ['Head-forward posture', 'Your head sits clearly in front of your shoulders. This makes you look shorter and less confident in photos. Daily chin tucks fix it.'],
  marked: ['Strong head-forward posture', 'Your head is well in front of your shoulders. Do the routine below every day and re-scan in two weeks. If your neck hurts, tell a parent.'] };
function showPosture(d, it) {
  const g = GRADE[it.grade] || GRADE.mild, prev = S.hist.posture[S.hist.posture.indexOf(it) - 1];
  const delta = prev ? Math.round(it.fha - prev.fha) : null;
  body(d).innerHTML = `<p class="eyebrow">Posture scan · ${esc(short(it.date))}</p>
    <div class="score"><b>${Math.round(it.fha)}°</b><span>head forward</span></div><p class="verdict">${g[0]}${delta != null && delta !== 0 ? ` · ${delta < 0 ? `${-delta}° better` : `${delta}° worse`} than last time` : ''}</p>
    <div class="shot"><canvas id="ps-c"></canvas></div>
    <p class="how">${g[1]}</p>
    ${it.sideOn === false ? '<p class="sub">This photo doesn’t look fully side-on, so the angle is less exact. Next time turn fully sideways.</p>' : ''}
    ${it.trunk > 8 ? `<p class="sub">Your upper body also leans forward (${Math.round(it.trunk)}°). Stand tall: imagine a string pulling the top of your head up.</p>` : ''}
    <h3 class="h3">Fix it: 3 minutes a day</h3><ol class="plain list2"><li><b>Chin tucks, 2 × 10.</b> Glide your head straight back like making a double chin, hold 3 s.</li><li><b>Wall slides, 2 × 10.</b> Back and arms against a wall, slide up and down.</li><li><b>Doorway chest stretch, 2 × 30 s.</b></li><li><b>Phone at eye level.</b> Looking down at a phone is the main cause.</li></ol>
    <p class="sub">The Glowmetry app has a full neck and posture program. Re-scan every two weeks to see it change.</p>
    <div class="sh-acts">${fileBtn('New posture scan', 'posture')}</div>`;
  getBlob('posture:' + it.id).then(b => {
    const c = d.querySelector('#ps-c'); if (!b || !c) return;
    const img = new Image(); img.onload = () => {
      c.width = img.width; c.height = img.height; const g2 = c.getContext('2d'); g2.drawImage(img, 0, 0);
      const p = it.pts || {}, lw = Math.max(3, img.width / 150);
      // the side the measurement used: the one whose ear-shoulder angle matches the saved angle
      const ang = ([e, sh]) => { if (!p[e] || !p[sh] || !p[0]) return Infinity; const dir = Math.sign(p[0][0] - p[e][0]) || 1; return Math.atan2((p[e][0] - p[sh][0]) * dir, p[sh][1] - p[e][1]) * 180 / Math.PI; };
      const side = Math.abs(ang([7, 11]) - it.fha) <= Math.abs(ang([8, 12]) - it.fha) ? [7, 11, 23] : [8, 12, 24];
      const pts = side.map(i => p[i]).filter(Boolean);
      g2.strokeStyle = '#b8ff3c'; g2.lineWidth = lw; g2.lineCap = 'round';
      g2.beginPath(); pts.forEach((q, i) => i ? g2.lineTo(q[0], q[1]) : g2.moveTo(q[0], q[1])); g2.stroke();
      if (pts[1]) { g2.setLineDash([lw * 2, lw * 2]); g2.strokeStyle = '#ffffffcc'; g2.beginPath(); g2.moveTo(pts[1][0], pts[1][1]); g2.lineTo(pts[1][0], pts[1][1] - img.height * 0.25); g2.stroke(); g2.setLineDash([]); }
      g2.fillStyle = '#b8ff3c'; pts.forEach(q => { g2.beginPath(); g2.arc(q[0], q[1], lw * 1.6, 0, 7); g2.fill(); });
    };
    img.src = URL.createObjectURL(b);
  });
}
ACT.postOld = el => { const it = S.hist.posture.find(x => x.id === el.dataset.id); if (it) showPosture(el.closest('dialog'), it); };

// ---------- voice ----------
let vStop = null, vTimer = 0, vPrompt = PROMPTS[0], vBlobUrl = null;
function voiceSheet() {
  vPrompt = PROMPTS[(Math.random() * PROMPTS.length) | 0];
  const d = sheet('', { cls: 'full', label: 'Voice coach', onClose: () => { if (vStop) { const s = vStop; vStop = null; s().catch(() => {}); } clearInterval(vTimer); if (vBlobUrl) URL.revokeObjectURL(vBlobUrl); } });
  voiceIntro(d);
}
function voiceIntro(d) {
  const h = S.hist.voice;
  const dict = canDictate(), dOn = !!(S.seen.dictate && dict);
  body(d).innerHTML = `<p class="eyebrow">Voice coach</p><h2 class="sh-title">Talk for 30–60 seconds</h2>
    <div class="card"><p class="eyebrow">Your prompt</p><p class="prompt" id="v-prompt">${esc(vPrompt)}</p><button class="ghost" data-act="vShuffle">New prompt</button></div>
    ${canRecord() ? `<button class="mic" id="v-mic" data-act="vRec" aria-label="Start recording">${ICON.mic}</button><p class="center sub" id="v-state">Tap to start. Hold the phone like you’re reading a message.</p>
    <div class="meter"><i id="v-meter"></i></div>` : '<p class="how">This phone doesn’t allow recording here. Make sure the app has microphone access in Settings.</p>'}
    ${dict ? `<label class="tgl"><input type="checkbox" id="v-dict" ${dOn ? 'checked' : ''}><span>Also count words and filler words (“um”, “like”). This uses the iPhone’s dictation, which may send the audio to Apple.</span></label>` : ''}
    ${h.length > 1 ? `<h3 class="h3">Your scores</h3>${line(h.map(x => ({ label: short(x.date), v: x.score })), { min: 0, max: 10, fmt: fmtS, title: 'Voice score' })}` : ''}
    <p class="sub" style="margin-top:10px">The recording stays on this phone and isn’t saved after you close this.</p>`;
}
ACT.vShuffle = el => { let n; do n = PROMPTS[(Math.random() * PROMPTS.length) | 0]; while (n === vPrompt); vPrompt = n; $('v-prompt').textContent = n; };
ACT.vRec = async el => {
  const d = el.closest('dialog');
  if (vStop) return finishVoice(d);
  const dictEl = d.querySelector('#v-dict'), dictate = !!dictEl?.checked;
  S.seen.dictate = dictate; save(true);
  const ac = audio();
  if (!ac) return toast('Audio isn’t available on this phone');
  try {
    vStop = await startRecording(ac, { dictate, onLevel: l => { const m = d.querySelector('#v-meter'); if (m) m.style.width = (l * 100) + '%'; } });
  } catch (e) {
    vStop = null;
    body(d).insertAdjacentHTML('afterbegin', `<p class="how" style="color:var(--bad)">I couldn’t use the microphone. Check Settings → Glow Coach (or Safari) → Microphone, then try again.</p>`);
    return;
  }
  d.dataset.busy = '1';
  el.classList.add('rec'); el.setAttribute('aria-label', 'Stop recording');
  const t0 = Date.now();
  vTimer = setInterval(() => {
    const s = (Date.now() - t0) / 1000, st = d.querySelector('#v-state');
    if (st) st.textContent = s < 10 ? `Recording ${fmtTime(s)} · keep going` : `Recording ${fmtTime(s)} · tap to finish`;
    if (s >= 75) finishVoice(d);
  }, 250);
};
async function finishVoice(d) {
  if (!vStop) return;
  clearInterval(vTimer);
  const stop = vStop; vStop = null;
  busy(d, 'Listening back…', 'Measuring pace, volume, pauses and pitch');
  let rec;
  try { rec = await stop(); } catch { rec = null; }
  delete d.dataset.busy;
  if (!rec?.pcm) { body(d).innerHTML = `<h2 class="sh-title">I couldn’t get the recording</h2><p class="how">Try again. If it keeps failing, close the app fully and reopen it.</p><button class="primary big" data-act="vAgain">Try again</button>`; return; }
  await new Promise(r => setTimeout(r, 30));
  const res = analyzeVoice(rec.pcm, rec.sr, rec.dictationFailed ? '' : rec.transcript);
  if (rec.dictationFailed && S.seen.dictate) { S.seen.dictate = false; save(true); }
  if (vBlobUrl) URL.revokeObjectURL(vBlobUrl);
  vBlobUrl = rec.blob ? URL.createObjectURL(rec.blob) : null;
  if (res.error) {
    body(d).innerHTML = `<h2 class="sh-title">I couldn’t hear you</h2><p class="how">I picked up ${res.speech < 0.5 ? 'no speech' : `only ${Math.round(res.speech)} seconds of speech`}. Talk for at least 15 seconds, at normal volume, with the phone in front of you.</p>
      ${vBlobUrl ? `<audio controls src="${vBlobUrl}" style="width:100%;margin:10px 0"></audio>` : ''}<button class="primary big" data-act="vAgain">Try again</button>`;
    return;
  }
  const it = { date: today(), score: res.score, wpm: res.wpm, vol: res.vol, expr: res.expr, flow: Math.round(res.sc.flow * 10) / 10, dur: Math.round(res.span), prompt: vPrompt };
  S.hist.voice.push(it);
  did('voice_practice', { extra: 15 });
  const cls = s => s == null ? '' : s >= 8.5 ? 'ok' : s >= 7 ? 'meh' : 'low';
  const word = s => s == null ? 'not measured' : s >= 8.5 ? 'Great' : s >= 7 ? 'Okay' : 'Work on it';
  const fill = Object.entries(res.fillers).sort((a, b) => b[1] - a[1]).map(([w, n]) => `“${w}” × ${n}`).join(', ');
  body(d).innerHTML = `<p class="eyebrow">Voice coach · ${Math.round(res.span)} s</p><div class="score"><b>${fmtS(res.score)}</b><span>/10</span></div>
    <div class="mgrid">
      <div><span>Pace</span><b>${res.wpm} wpm</b><em class="${cls(res.sc.pace)}">${word(res.sc.pace)}${res.wpmFrom === 'estimate' ? ' · estimated' : ''}</em></div>
      <div><span>Volume</span><b>${res.vol} dB</b><em class="${cls(res.sc.volume)}">${word(res.sc.volume)}${res.trail > 6 ? ' · fades at the end' : ''}</em></div>
      <div><span>Expression</span><b>${res.expr == null ? '–' : res.expr + ' st'}</b><em class="${cls(res.sc.expr)}">${res.expr == null ? 'not enough voice to measure' : res.expr < 1.6 ? 'Flat' : res.expr < 2.4 ? 'A bit flat' : res.expr <= 5.5 ? 'Expressive' : 'Very animated'}</em></div>
      <div><span>Flow</span><b>${res.longP} long pauses</b><em class="${cls(res.sc.flow)}">${res.hes ? `${res.hes} “um”-like sounds` : 'Few hesitations'}</em></div>
    </div>
    ${res.words ? `<p class="sub">${res.words} words${fill ? ` · fillers: ${esc(fill)}` : ' · no filler words'}</p>` : ''}
    ${res.good.length ? `<h3 class="h3">What’s good</h3><ul class="plain list2">${res.good.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    <h3 class="h3">Next time</h3><ol class="plain list2">${res.tips.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
    ${vBlobUrl ? `<h3 class="h3">Listen back</h3><audio controls src="${vBlobUrl}" style="width:100%"></audio><p class="sub">Hearing yourself is the fastest way to improve.</p>` : ''}
    <p class="sub" style="margin-top:10px">Pace: 120–165 words a minute is easy to follow. Expression is how much your pitch moves, in semitones (st): 2.5–5 sounds lively.</p>
    <div class="sh-acts"><button class="primary big" data-act="vAgain">Go again</button></div>`;
}
ACT.vAgain = el => { vPrompt = PROMPTS[(Math.random() * PROMPTS.length) | 0]; voiceIntro(el.closest('dialog')); };

// ---------- fuel ----------
const FOOD = [['protein', 'Protein', 'eggs, meat, fish, beans, tofu'], ['dairy', 'Milk / yogurt / cheese', ''], ['veg', 'Vegetables', ''], ['fruit', 'Fruit', ''], ['grain', 'Whole grains', 'oats, brown rice, wholemeal'],
  ['carb', 'White bread / rice / pasta', ''], ['fat', 'Nuts, seeds, avocado', ''], ['fried', 'Fried or fast food', ''], ['sweet', 'Sweets or snacks', ''], ['soda', 'Soda', ''], ['energy', 'Energy drink', '']];
const MEALS = [['b', 'Breakfast'], ['l', 'Lunch'], ['d', 'Dinner'], ['s', 'Snacks']];
const dayF = k => (S.fuel[k] ||= { meals: { b: [], l: [], d: [], s: [] }, water: 0 });
export function fuelScore(k) {
  const f = S.fuel[k]; if (!f) return { score: 0, meals: 0 };
  const M = f.meals, main = ['b', 'l', 'd'];
  const meals = main.filter(m => M[m]?.length).length + (M.s?.length ? 1 : 0);
  const prot = main.filter(m => M[m]?.some(x => x === 'protein' || x === 'dairy')).length;
  const plants = Object.values(M).flat().filter(x => x === 'veg' || x === 'fruit').length;
  const junk = Object.values(M).flat().filter(x => ['fried', 'sweet', 'soda', 'energy'].includes(x)).length;
  let s = prot + Math.min(3, plants * 0.6) + Math.min(2, f.water / 4) + (M.b?.length ? 1 : 0) + (main.every(m => M[m]?.length) ? 1 : 0);
  s -= Math.max(0, junk - 2) * 0.5 + (Object.values(M).flat().includes('energy') ? 1 : 0);
  return { score: Math.max(0, Math.min(10, Math.round(s * 10) / 10)), meals, prot, plants, junk, water: f.water };
}
function fuelSheet() {
  const d = sheet('', { cls: 'full', label: 'Fuel check' });
  drawFuel(d);
}
function mealTip(list) {
  if (!list.length) return 'Tap what was on your plate';
  const has = x => list.includes(x), p = has('protein') || has('dairy'), pl = has('veg') || has('fruit'), c = has('grain') || has('carb');
  if (has('energy')) return 'Energy drinks aren’t safe for teens: too much caffeine. Water or milk instead.';
  if (p && pl && c) return 'Balanced plate ✓';
  const miss = [!p && 'protein', !pl && 'a fruit or vegetable', !c && 'some carbs for energy'].filter(Boolean);
  return `Add ${miss.join(' and ')} next time`;
}
function drawFuel(d) {
  const k = today(), f = dayF(k), sc = fuelScore(k);
  const week = []; for (let i = 6; i >= 0; i--) { const dk = addDays(k, -i), s = S.fuel[dk] ? fuelScore(dk) : null; week.push({ label: DAY_SHORT[weekday(dk)][0], v: s && s.meals ? s.score : null, tip: short(dk), now: i === 0 }); }
  body(d).innerHTML = `<p class="eyebrow">Fuel check · today</p><h2 class="sh-title">What did you eat?</h2>
    <div class="score"><b>${sc.score}</b><span>/10 balance</span></div>
    <p class="sub">Protein at ${sc.prot || 0} of 3 meals · ${sc.plants || 0} fruit and veg · ${f.water} glasses of water</p>
    ${MEALS.map(([m, name]) => `<div class="meal"><h3>${name}<span>${esc(mealTip(f.meals[m]))}</span></h3><div class="chips">${FOOD.map(([id, l, ex]) => `<button class="chip${f.meals[m].includes(id) ? ' on' : ''}" data-act="fuelTap" data-m="${m}" data-f="${id}" aria-pressed="${f.meals[m].includes(id)}" ${ex ? `title="${esc(ex)}"` : ''}>${esc(l)}</button>`).join('')}</div></div>`).join('')}
    <div class="meal"><h3>Water<span>goal 6–8 glasses</span></h3><div class="water"><button data-act="fuelWater" data-v="-1" aria-label="One less">−</button><b>${f.water}</b><button data-act="fuelWater" data-v="1" aria-label="One more">+</button></div></div>
    <div class="tips"><b>Growing teen basics</b><ul class="plain"><li>Eat enough: three meals, and snacks when you’re hungry. Never skip meals to look leaner.</li><li>Protein at every meal helps muscles grow after workouts.</li><li>Five fruit and veg a day: better skin and energy.</li><li>No supplements needed at your age. Real food does it.</li></ul></div>
    <h3 class="h3">Last 7 days</h3>${columns(week, { max: 10, fmt: v => v + '/10', title: 'Balance score' })}`;
}
ACT.fuelTap = el => {
  const d = el.closest('dialog'), k = today(), f = dayF(k), list = f.meals[el.dataset.m], id = el.dataset.f;
  const i = list.indexOf(id); if (i >= 0) list.splice(i, 1); else list.push(id);
  fuelDone(k); drawFuel(d); save(true);
};
ACT.fuelWater = el => { const d = el.closest('dialog'), k = today(), f = dayF(k); f.water = Math.max(0, Math.min(20, f.water + Number(el.dataset.v))); fuelDone(k); drawFuel(d); save(true); };
function fuelDone(k) {
  const f = S.fuel[k], sc = fuelScore(k), M = f.meals;
  const once = (flag, task) => { if (!f[flag]) { f[flag] = 1; did(task, { extra: 0 }); } };
  if (sc.meals >= 2) { f.logged = true; once('t_log', 'fuel_log'); }
  if (f.water >= 6) once('t_water', 'water_day');
  if (Object.values(M).filter(l => l.includes('veg')).length >= 2) once('t_veg', 'veg');
  if (M.b.some(x => x === 'protein' || x === 'dairy')) once('t_bf', 'protein_bf');
}
