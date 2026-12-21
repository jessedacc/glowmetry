// The scan report: plan first, then every measurement, the 3D face, skin, smile, profile, accuracy and history.
import { CATALOG, GROUPS, BY_ID, FIXED_WORD, fmtVal, fmtNum, place } from './metrics.js';
import { ZONE_NAMES } from './skin.js';
import { QUESTIONS, SECTIONS, answerLabel } from './coach.js';
import { mountFace3D } from './face3d.js';
import { getBlob, ls, KEYS } from './db.js';
import { atlasHtml, mountAtlas } from './atlas.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const r1 = v => Math.round(v * 10) / 10;
// ± with at least one significant digit (0.004, not 0.00)
const fmtCI = (ci, d) => { let k = d; while (k < d + 2 && ci > 0 && Math.round(ci * 10 ** k) === 0) k++; return fmtNum(ci, k); };
const day = d => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const isoDay = d => { const x = new Date(d); x.setHours(12, 0, 0, 0); return x.toISOString().slice(0, 10); };
const today = () => isoDay(new Date());
let views = [], urls = [];

const SHAPES = {
  oval: 'M50 8C74 8 86 30 86 52C86 78 70 96 50 96C30 96 14 78 14 52C14 30 26 8 50 8Z',
  round: 'M50 10C75 10 88 30 88 54C88 80 72 94 50 94C28 94 12 80 12 54C12 30 25 10 50 10Z',
  square: 'M22 12H78Q86 12 86 22V70Q86 92 62 94H38Q14 92 14 70V22Q14 12 22 12Z',
  oblong: 'M50 4C70 4 80 22 80 40V70C80 88 66 98 50 98C34 98 20 88 20 70V40C20 22 30 4 50 4Z',
  heart: 'M14 26C14 14 30 8 50 10C70 8 86 14 86 26C86 52 70 80 50 96C30 80 14 52 14 26Z',
  diamond: 'M50 6C60 6 70 22 86 48C76 74 62 96 50 96C38 96 24 74 14 48C30 22 40 6 50 6Z',
};
export const shapeIcon = s => `<svg viewBox="0 0 100 100" class="shape-ic" aria-hidden="true"><path d="${SHAPES[s] || SHAPES.oval}"/></svg>`;

function card(c) {
  let h = `<div class="pc"><h4>${c.h}${c.tag ? ` <span class="tag">${esc(c.tag)}</span>` : ''}</h4>`;
  if (c.p) h += `<p>${c.p}</p>`;
  if (c.list) h += `<ul>${c.list.map(x => `<li>${x}</li>`).join('')}</ul>`;
  if (c.chips) h += `<div class="swatches">${c.chips.map(x => `<span>${esc(x)}</span>`).join('')}</div>`;
  if (c.box) h += `<div class="ask"><b>${esc(c.box.title)}</b><p>${esc(c.box.text)}</p><button class="mini copy" data-copy="${esc(c.box.text)}">Copy</button></div>`;
  return h + '</div>';
}

function bandBar(c, v, ci) {
  if (!c.sd) return '';
  const pos = z => Math.min(100, Math.max(0, (z + 3) / 6 * 100));
  const z = (v - c.mean) / c.sd, w = Math.max(1.5, ci / c.sd / 6 * 100 * 2);
  return `<span class="band" aria-hidden="true"><i class="typ"></i><i class="ci" style="left:${(pos(z) - w / 2).toFixed(1)}%;width:${w.toFixed(1)}%"></i><b style="left:${pos(z).toFixed(1)}%"></b></span>`;
}

function measurements(scan) {
  const M = scan.metrics, sideOK = scan.quality?.sideOK;
  let h = '';
  for (const [g, title] of GROUPS) {
    const rows = CATALOG.filter(c => c.g === g && M[c.id]);
    if (!rows.length) continue;
    h += `<h3 class="mg">${title}</h3><div class="mlist">`;
    for (const c of rows) {
      const { v, ci } = M[c.id], pl = place(c, v), tip = typeof c.tip === 'function' ? c.tip(pl.z) : '';
      const weak = c.side && !sideOK;
      h += `<details class="mrow${weak ? ' weak' : ''}"><summary><span class="mn">${esc(c.name)}</span><span class="mv">${fmtVal(c, v)} <small>±${fmtCI(ci, c.d)}</small></span>${bandBar(c, v, ci)}<span class="mw">${weak ? 'needs side views' : esc(pl.word)}</span></summary>
<div class="mx"><p>${esc(c.what)}</p>${tip ? `<p class="tip">${esc(tip)}</p>` : ''}<p class="muted small">${FIXED_WORD[c.fixed] || ''}${c.sd ? ` · typical ${fmtVal(c, c.mean - c.sd)} to ${fmtVal(c, c.mean + c.sd)}` : ''}</p></div></details>`;
    }
    h += '</div>';
  }
  if (M.thirds_um) h += `<p class="muted small">Upper third (hairline to brows) is ${r1(M.thirds_um.v)}× the middle third${scan.hair?.from ? `, from your ${scan.hair.from}` : ''}.</p>`;
  return h;
}

function skinPanel(scan) {
  const s = scan.skin;
  if (!s) return '<p class="muted">No straight-on photo was good enough for a skin read.</p>';
  const z = s.zones || {};
  const rows = Object.keys(ZONE_NAMES).filter(k => z[k]).map(k => `<tr><th>${ZONE_NAMES[k]}</th><td>${r1(z[k].texture)}</td><td>${r1(z[k].blotch)}</td><td>${Math.round(z[k].spots)}</td><td>${r1(z[k].a)}</td></tr>`).join('');
  return `<div class="skin-grid"><figure class="skin-fig" id="skin-fig"><div class="ph">Loading photo…</div></figure>
<div><div class="big-stat"><b>${Math.round(s.clarity)}</b><span>/100 skin clarity</span></div>
<ul class="kv"><li><span>Texture</span><b>${r1(s.texture)}</b></li><li><span>Blotchiness</span><b>${r1(s.blotch)}</b></li><li><span>Red spots</span><b>${Math.round(s.spots)}</b></li>
<li><span>Cheek redness</span><b>${r1(s.redness)}</b></li><li><span>Shine (T-zone / cheeks)</span><b>${r1(s.shineT)}% / ${r1(s.shineC)}%</b></li><li><span>Under-eye darkness</span><b>${r1(s.dark)}</b></li>
<li><span>Skin tone</span><b>${esc(s.tone?.name || '–')}, ${esc(s.tone?.under || '')} (ITA ${Math.round(s.tone?.ita ?? 0)}°)</b></li></ul>
<p class="muted small">Light: ${s.light?.ok ? 'good' : 'not ideal (reads are less reliable)'}. Lower texture, blotchiness and spots are clearer skin. Compare scans in the same place and light.</p></div></div>
<details class="more"><summary>By zone</summary><table class="zt"><thead><tr><th></th><th>Texture</th><th>Blotch</th><th>Spots</th><th>Red (a*)</th></tr></thead><tbody>${rows}</tbody></table></details>`;
}

function smilePanel(scan) {
  const s = scan.smile;
  if (!s) return '<p class="muted">The smile step was skipped.</p>';
  return `<ul class="kv"><li><span>Mouth widens</span><b>${Math.round(s.widthGain)}%</b></li><li><span>Corner lift</span><b>${r1(Math.max(0, s.lift))} mm</b></li>
<li><span>Left vs right lift</span><b>${Math.abs(s.liftDiff) < 0.6 ? 'even' : `${s.liftDiff > 0 ? 'left' : 'right'} +${r1(Math.abs(s.liftDiff))} mm`}</b></li>
<li><span>Eyes join in</span><b>${s.eyeSquint > 10 ? `yes (${Math.round(s.eyeSquint)}%)` : `a little (${Math.max(0, Math.round(s.eyeSquint))}%)`}</b></li><li><span>Teeth showing (lip gap)</span><b>${r1(s.gap)} mm</b></li></ul>
<p class="muted small">Left and right are yours (as other people see you, they're swapped).</p>`;
}

function accuracy(scan) {
  const q = scan.quality || {};
  const cis = ['jaw_cheek', 'fwhr', 'tilt', 'nose_w', 'gonial', 'face_w_mm'].filter(k => scan.metrics[k]).map(k => `${BY_ID[k].name} ±${fmtCI(scan.metrics[k].ci, BY_ID[k].d)}${BY_ID[k].x === '×' ? '' : BY_ID[k].x}`);
  return `<ul class="kv"><li><span>Frames used</span><b>${q.used ?? q.frames} of ${q.frames}</b></li>
<li><span>Head turn covered</span><b>left ${Math.round(q.yawL || 0)}°, right ${Math.round(q.yawR || 0)}°, up–down ${Math.round(q.pitchRange || 0)}°</b></li>
<li><span>Camera lens</span><b>${q.lensFromPhotos ? 'from each photo' : q.lensFlat ? 'typical value (turns too small to learn it)' : `self-calibrated (${r1((q.lensK || 0) * 100)}% of frame)`}</b></li>
<li><span>Fit error</span><b>${r1(q.rms || 0)} px</b></li><li><span>Work time</span><b>${r1((q.ms || 0) / 1000)} s</b></li></ul>
<p>How it works: every frame's head angle is found, then your face's 3D shape is rebuilt from all angles at once with real camera perspective (so the phone being close doesn't distort it), and scaled to millimetres with your iris, which is about 11.7 mm across in almost everyone. The <b>±</b> numbers are 95% ranges: the scan is re-measured six times with a different part left out each time, plus the face-mesh model's own error.</p>
<p class="muted small">Examples: ${cis.join(' · ')}. Limits: real sizes are ±4% (iris sizes vary), soft tissue moves with expression, and the face mesh is a model, not a medical scan.${q.sideOK ? '' : ' This scan had small head turns, so side-profile numbers are rough.'}</p>`;
}

function history(scan, all) {
  if (all.length < 2) return '<p class="muted">Your first scan. Next month, scan in the same spot and light to see what changed.</p>';
  const older = all.filter(s => s.id !== scan.id && s.date < scan.date)[0];
  const list = all.map(s => `<li class="${s.id === scan.id ? 'cur' : ''}"><button class="link" data-open="${s.id}">${day(s.date)}</button><span>${s.quality?.frames || '–'} frames${s.skin ? ` · clarity ${Math.round(s.skin.clarity)}` : ''}</span><button class="mini danger" data-del="${s.id}" aria-label="Delete scan from ${day(s.date)}">Delete</button></li>`).join('');
  let cmp = '';
  if (older) {
    const keys = ['face_w_mm', 'jaw_w_mm', 'face_h_mm', 'jaw_cheek', 'chin_h', 'corners', 'eye_open', 'sym'];
    const row = (name, a, b, d = 1, unit = '') => a == null || b == null ? '' : `<tr><th>${name}</th><td>${fmtNum(b, d)}${unit}</td><td>${fmtNum(a, d)}${unit}</td><td class="${a - b > 0 ? 'up' : a - b < 0 ? 'down' : ''}">${a - b >= 0 ? '+' : '−'}${fmtNum(Math.abs(a - b), d)}</td></tr>`;
    cmp = `<table class="zt cmp"><thead><tr><th>Since ${day(older.date)}</th><th>Then</th><th>Now</th><th>Change</th></tr></thead><tbody>
${row('Skin clarity', scan.skin?.clarity, older.skin?.clarity, 0)}${keys.map(k => row(BY_ID[k].name, scan.metrics[k]?.v, older.metrics[k]?.v, BY_ID[k].d, BY_ID[k].x === '×' ? '' : BY_ID[k].x)).join('')}
${row('Head-forward angle', scan.posture?.fha, older.posture?.fha, 0, '°')}</tbody></table><p class="muted small">Small changes inside the ± ranges are noise.</p>`;
  }
  return `<ul class="hist">${list}</ul>${cmp}`;
}

function answers(a) {
  if (!a || !Object.keys(a).length) return '<p class="muted">No answers yet.</p>';
  let h = '';
  for (const [sid, title] of SECTIONS) {
    const qs = QUESTIONS.filter(q => q.sec === sid && a[q.id] != null);
    if (!qs.length) continue;
    h += `<h4>${title}</h4><ul class="kv">${qs.map(q => `<li><span>${esc(typeof q.q === 'function' ? q.q({ scan: null, a }) : q.q)}</span><b>${esc(answerLabel(q.id, a[q.id]))}</b></li>`).join('')}</ul>`;
  }
  return h;
}

function habitsPanel(plan) {
  const H = ls.get(KEYS.habits, {}), t = today(), done = new Set(H[t] || []);
  let streak = 0; for (let d = new Date(); ; d.setDate(d.getDate() - 1)) { const k = isoDay(d); if ((H[k] || []).length >= 5) streak++; else if (k !== t) break; if (streak > 400) break; }
  return `<p class="muted">Tick them off today. 5 or more counts as a good day.${streak ? ` <b>${streak}-day streak.</b>` : ''}</p><div class="habits">${plan.habits.map(x => `<label class="hab"><input type="checkbox" data-hab="${x.id}" ${done.has(x.id) ? 'checked' : ''}><span>${esc(x.label)}</span></label>`).join('')}</div>`;
}

export function destroyReport() { views.forEach(v => v.destroy()); views = []; urls.forEach(u => URL.revokeObjectURL(u)); urls = []; }

export function renderReport(el, scan, plan, all, handlers) {
  destroyReport();
  const q = scan.quality || {}, a = scan.answers || {};
  const n = Object.keys(scan.metrics || {}).length;
  const typMM = ['face_w_mm', 'jaw_w_mm', 'ipd_mm', 'nose_w_mm'].map(k => scan.metrics[k]?.ci).filter(Number.isFinite);
  const wins = plan.wins.map((w, i) => `<li><a href="#p-${w.sec}"><b>${i + 1}</b><span><strong>${esc(w.title)}</strong>${esc(w.why)}</span></a></li>`).join('');
  el.innerHTML = `
<section class="rep-hero"><div class="wrap">
  <p class="eyebrow">${day(scan.date)} · ${q.frames || 0} frames · ${q.yawL > 20 && q.yawR > 20 ? '7 angles' : scan.mode === 'photos' ? 'photos' : 'front only'}</p>
  <div class="rep-top"><div class="rep-shape">${shapeIcon(scan.shape?.shape)}<div><span class="muted-i">Face shape</span><b>${esc(scan.shape?.shape || '–')}</b><span class="muted-i">close second: ${esc(scan.shape?.second || '–')}</span></div></div>
  <ul class="rep-stats"><li><b>${n}</b>measurements</li><li><b>±${typMM.length ? r1(typMM.reduce((x, y) => x + y, 0) / typMM.length) : '–'}</b>mm typical</li><li><b>${scan.skin ? Math.round(scan.skin.clarity) : '–'}</b>skin clarity</li></ul></div>
  ${a._partial || !Object.keys(a).length ? `<div class="nudge"><p><b>Finish the questions</b> for a plan that fits you: hair type, skin, sleep, training safety.</p><button class="primary" data-act="coach">Answer the questions</button></div>` : ''}
  <h2 class="wins-h">Your biggest wins</h2><ol class="wins">${wins}</ol>
  <div class="rep-actions"><button class="primary" data-act="new">New scan</button><button class="ghost" data-act="coach">${Object.keys(a).length ? 'Change answers' : 'Answer questions'}</button></div>
  <div class="rep-actions rep-guides"><button class="ghost" data-guide="brows">Brow guide</button><button class="ghost" data-guide="shave">Shave guide</button></div>
</div></section>
<nav class="rep-nav" aria-label="Report sections"><a href="#r-plan">Plan</a><a href="#r-feat">Features</a><a href="#r-habits">Daily</a><a href="#r-face">3D face</a><a href="#r-measure">Measurements</a><a href="#r-skin">Skin</a><a href="#r-smile">Smile</a><a href="#r-profile">Profile</a><a href="#r-skip">Skip these</a><a href="#r-acc">Accuracy</a><a href="#r-hist">History</a></nav>
<div class="wrap rep-body">
  <section id="r-plan"><h2>Your plan</h2><p class="muted">Most important first. Tap a section to open it.</p>
  ${plan.sections.map((s, i) => `<details class="plan" id="p-${s.id}" ${i < 2 ? 'open' : ''}><summary><h3>${esc(s.title)}</h3><p>${esc(s.lead)}</p></summary><div class="pcs">${s.cards.map(card).join('')}</div></details>`).join('')}
  </section>
  <section id="r-feat"><h2>Feature by feature</h2><p class="muted">Every part of your face on your own photo (flipped like a mirror): what the scan sees, and what you can safely do about it.</p><div id="atlas">${atlasHtml(scan, handlers.answers || a, plan)}</div></section>
  <section id="r-habits"><h2>Daily checklist</h2>${habitsPanel(plan)}</section>
  <section id="r-face"><h2>Your face in 3D</h2><p class="muted">Rebuilt from every angle of your scan. Drag to turn it.</p>
    <div class="f3"><canvas id="f3d" class="f3d" aria-label="3D model of your face, rotating"></canvas><div class="f3-btns"><button class="mini" data-view="front">Front</button><button class="mini" data-view="side">Side</button><button class="mini" data-view="spin">Spin</button></div></div>
    <div class="stills" id="stills"></div></section>
  <section id="r-measure"><h2>Every measurement</h2><p class="muted">Tap one for what it means and what you can do. The bar shows where you sit: the shaded middle is typical, the line is the ± range.</p>${measurements(scan)}</section>
  <section id="r-skin"><h2>Skin</h2>${skinPanel(scan)}</section>
  <section id="r-smile"><h2>Smile</h2>${smilePanel(scan)}</section>
  <section id="r-profile"><h2>Side profile</h2><p class="muted">Your rebuilt profile with the E-line (nose tip to chin).${q.sideOK ? '' : ' Needs a scan with head turns to be accurate.'}</p><canvas id="fprof" class="fprof" aria-label="Side view of your face with the E-line"></canvas>
    <ul class="kv">${['eline_u', 'eline_l', 'chin_vs_lip', 'convexity', 'gonial', 'nasolabial'].filter(k => scan.metrics[k]).map(k => `<li><span>${BY_ID[k].name}</span><b>${fmtVal(BY_ID[k], scan.metrics[k].v)} ±${fmtCI(scan.metrics[k].ci, BY_ID[k].d)}</b></li>`).join('')}</ul></section>
  <section id="r-skip"><h2>Skip these</h2><p class="muted">Popular in looksmaxxing circles. Not worth it, and some are harmful.</p><div class="skip">${plan.skip.map(([h, p]) => `<div><b>${esc(h)}</b><p>${esc(p)}</p></div>`).join('')}</div></section>
  <section id="r-time"><h2>What to expect</h2><ol class="timeline">${plan.timeline.map(([w, t]) => `<li><b>${esc(w)}</b><span>${esc(t)}</span></li>`).join('')}</ol></section>
  <section id="r-acc"><h2>How accurate is this?</h2>${accuracy(scan)}</section>
  <section id="r-hist"><h2>History</h2>${history(scan, all)}</section>
  <section id="r-ans"><h2>Your answers</h2>${answers(a)}<button class="ghost" data-act="coach">Change answers</button></section>
</div>`;

  // 3D face + profile
  if (scan.X) {
    const X = scan.X instanceof Float32Array ? scan.X : new Float32Array(scan.X);
    const v3 = mountFace3D(el.querySelector('#f3d'), X, { auto: true });
    views.push(v3);
    el.querySelector('.f3-btns').addEventListener('click', e => {
      const b = e.target.closest('[data-view]'); if (!b) return;
      if (b.dataset.view === 'front') v3.setView(0, 0); else if (b.dataset.view === 'side') v3.setView(-90, 0); else v3.setAuto(true);
    });
    const pr = mountFace3D(el.querySelector('#fprof'), X, {
      auto: false, yaw: -90, pitch: 0, interactive: false,
      overlay: (g, proj, S) => {
        const P = j => [X[3 * j], X[3 * j + 1], X[3 * j + 2]];
        const pog = [175, 199, 200, 18].map(P).sort((p, q2) => q2[2] - p[2])[0];
        const A = proj(P(1)), B = proj(pog);
        const dx = B[0] - A[0], dy = B[1] - A[1];
        g.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--peach').trim() || '#ff9b71';
        g.lineWidth = Math.max(2, S * 0.4); g.setLineDash([S * 2, S * 1.4]);
        g.beginPath(); g.moveTo(A[0] - dx * 0.15, A[1] - dy * 0.15); g.lineTo(B[0] + dx * 0.15, B[1] + dy * 0.15); g.stroke(); g.setLineDash([]);
        g.fillStyle = g.strokeStyle;
        for (const p of [A, B]) { g.beginPath(); g.arc(p[0], p[1], S * 1.1, 0, 6.283); g.fill(); }
      },
    });
    views.push(pr);
  }
  // photos
  (async () => {
    const box = el.querySelector('#stills');
    const keys = [['front', 'Straight'], ['left', 'Left turn'], ['right', 'Right turn'], ['smile', 'Smile']];
    let h = '';
    for (const [k, label] of keys) {
      if (!scan.stills?.[k]) continue;
      const b = await getBlob(`${scan.id}:${k}`).catch(() => null); if (!b) continue;
      const u = URL.createObjectURL(b); urls.push(u);
      h += `<figure><img src="${u}" alt="${label} photo from the scan"><figcaption>${label}</figcaption></figure>`;
      if (k === 'front' && scan.skin?.zoneGeom && scan.stills.frontSize) {
        const [W, H] = scan.stills.frontSize, Z = scan.skin.zoneGeom;
        const fig = el.querySelector('#skin-fig');
        if (fig) fig.innerHTML = `<div class="skin-img"><img src="${u}" alt="Your straight-on photo with the skin zones marked"><svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${Object.entries(Z).map(([zk, z]) => `<ellipse cx="${r1(z.c[0])}" cy="${r1(z.c[1])}" rx="${r1(z.rx)}" ry="${r1(z.ry)}"/><text x="${r1(z.c[0])}" y="${r1(z.c[1] + z.ry + W * 0.03)}">${esc((ZONE_NAMES[zk] || '').replace('Under right eye', 'Under R').replace('Under left eye', 'Under L'))}</text>`).join('')}</svg></div>`;
      }
    }
    box.innerHTML = h || '<p class="muted">No photos saved.</p>';
    const fig = el.querySelector('#skin-fig .ph'); if (fig) fig.textContent = 'Photo not saved.';
  })();

  // feature thumbnails (older scans get their brow and facial-hair reads here, once)
  const atlasEl = el.querySelector('#atlas');
  mountAtlas(atlasEl, scan, { getBlob }).then(changed => {
    if (!changed || !atlasEl.isConnected) return;
    atlasEl.innerHTML = atlasHtml(scan, handlers.answers || a, plan);
    mountAtlas(atlasEl, scan, { getBlob });
  }).catch(() => {});
  // guides and in-page links (delegated: the feature list can be redrawn)
  if (el._gh) el.removeEventListener('click', el._gh);
  el._gh = e => {
    const g = e.target.closest('[data-guide]');
    if (g) { handlers.guide?.(g.dataset.guide); return; }
    const l = e.target.closest('a.at-link');
    if (l) { const t = el.querySelector(l.getAttribute('href')); if (t) { e.preventDefault(); if (t.tagName === 'DETAILS') t.open = true; t.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }
  };
  el.addEventListener('click', el._gh);
  // interactions
  el.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => handlers[b.dataset.act]?.()));
  el.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => handlers.open?.(b.dataset.open)));
  el.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => handlers.del?.(b.dataset.del)));
  el.querySelectorAll('.copy').forEach(b => b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied'; } catch { b.textContent = 'Select & copy'; } }));
  el.querySelectorAll('[data-hab]').forEach(cb => cb.addEventListener('change', () => {
    const H = ls.get(KEYS.habits, {}), t = today(), s = new Set(H[t] || []);
    cb.checked ? s.add(cb.dataset.hab) : s.delete(cb.dataset.hab); H[t] = [...s]; ls.set(KEYS.habits, H);
  }));
  el.querySelectorAll('.rep-nav a, .wins a').forEach(a2 => a2.addEventListener('click', e => {
    const t = el.querySelector(a2.getAttribute('href')); if (!t) return; e.preventDefault();
    if (t.tagName === 'DETAILS') t.open = true;
    t.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));
}
