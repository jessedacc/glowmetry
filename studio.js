// Brow & shave guide: the person's own photo, mirrored like a mirror, with the brow map, the only zones to clean,
// an "after" slider, shave direction arrows, and step-by-step cards that each show the step on his own face.
import { featureWork, readFeatures, decodeBlob } from './features.js';
import { getBlob, putScan } from './db.js';
import { faceLandmarker } from './mp.js';
import { readResult } from './scanner.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const r1 = v => Math.round(v * 10) / 10;
const PEACH = '#ff9b71', COBALT = '#8f9bff';

// ---------- the photo + landmarks the guides use ----------
const blobCanvas = decodeBlob;
// Which photo the guides read: the close-up if the scan kept one, else the straight-on photo.
export const detailKey = scan => scan.detailKey || (scan.stills?.close ? 'close' : scan.stills?.front ? 'front' : null);
// One of the scan's photos with its 478 landmarks. Landmarks are saved with the scan; older scans get them now.
export async function stillFor(scan, key) {
  if (!key || !scan?.stills?.[key]) return null;
  const blob = await getBlob(`${scan.id}:${key}`).catch(() => null);
  if (!blob) return null;
  const canvas = await blobCanvas(blob);
  let P = scan.lm?.[key]?.length === 478 ? scan.lm[key] : null, fresh = false;
  if (!P) {
    const lm = await faceLandmarker('IMAGE');
    const fr = readResult(lm.detect(canvas), canvas.width, canvas.height);
    if (!fr) return null;
    P = fr.p3.map(q => [r1(q[0]), r1(q[1])]);
    (scan.lm ||= {})[key] = P; fresh = true;
  }
  return { canvas, P, key, fresh };
}
export const detailFor = scan => stillFor(scan, detailKey(scan));
// Make sure a scan has its brow and facial-hair reads (older scans are read once and saved).
export async function ensureFeatures(scan) {
  if (scan.features?.v === 1 && scan.features.src === detailKey(scan)) return scan.features;
  const d = await detailFor(scan);
  if (!d) return null;
  scan.features = readFeatures(d.canvas, d.P);
  scan.features.src = d.key;
  await putScan(scan).catch(() => {});
  return scan.features;
}

// ---------- words for the reads ----------
const SIDE = { L: 'left', R: 'right' };
export function browWords(b, a = {}) {
  if (!b) return [];
  const out = [];
  const fw = { full: 'Full brows. Your job is only to keep them tidy.', medium: 'Medium fullness. Leave them alone for 3 months, brush them up every morning, and they\'ll look thicker.', light: 'On the light or sparse side. Grow them for 3–4 months (no plucking, no shaving the edges), then use tinted gel or a pencil for the gaps.' }[b.fullWord];
  out.push(['Fullness', `${b.fullWord} (${b.full}/100)`, fw]);
  out.push(['Between the brows', { hairy: 'hair to clean', some: 'a few hairs', clear: 'clean' }[b.uniWord],
    b.uniWord === 'hairy' ? 'There\'s hair in the shaded box. That box is the only place a razor goes.' : b.uniWord === 'some' ? 'A few hairs in the shaded box. A quick tidy every 2–3 weeks keeps it clean.' : 'Nothing to remove between your brows. Leave it.']);
  out.push(['Gap between brows', `${r1(b.gap)} mm`, b.gap < 16 ? 'Close together. Clean only inside the box; don\'t make the gap wider than that.' : b.gap > 30 ? 'Wide apart. Don\'t remove anything from the inner ends; a few pencil flicks there bring them in.' : 'A natural gap. Keep it.']);
  out.push(['Strays under the arch', b.strays >= 3 ? `${b.strays} spots` : 'few or none', b.strays >= 3 ? 'The dots below your brows may be stray hairs (or freckles: check in the mirror). Tweezers only, one at a time.' : 'Nothing obvious below your brows. Leave the lower edge alone.']);
  for (const k of ['L', 'R']) {
    const s = b[k]; if (!s) continue;
    if (s.tailShort > 3) out.push([`${SIDE[k][0].toUpperCase() + SIDE[k].slice(1)} brow tail`, `${r1(s.tailShort)} mm short`, `Your ${SIDE[k]} brow stops before the end line. Never shave the tail; let it grow, or extend it with a few light pencil strokes.`]);
    if (s.startOff < -5) out.push([`${SIDE[k][0].toUpperCase() + SIDE[k].slice(1)} brow start`, 'starts wide', `Your ${SIDE[k]} brow starts ${r1(-s.startOff)} mm outside the start line. Don't pluck the inner end.`]);
  }
  if (Math.abs(b.heightDiff) >= 1.5) out.push(['Height', `${b.heightDiff > 0 ? 'left' : 'right'} ${r1(Math.abs(b.heightDiff))} mm higher`, 'Totally normal: nobody\'s brows match. Don\'t try to even them out with a razor; keep both the same thickness.']);
  if (b.q === 'low') out.push(['Photo', 'unclear', 'Your brows were hard to see in this photo (light, fringe or angle), so use the lines but trust the mirror.']);
  if (a.brows === 'thin' && b.fullWord !== 'light') out.push(['You said', 'thin or patchy', 'The photo reads them fuller than you think. Still: grow them, and gel makes the most of what you have.']);
  return out;
}
export function hairWords(f, a = {}) {
  if (!f?.lip) return [];
  const L = { clear: 'looks clear', light: 'light fuzz', visible: 'visible fuzz' };
  const out = [['Upper lip', L[f.lip.word], f.lip.word === 'visible' ? 'Visible fuzz. Shaving or trimming it is one of the quickest clean-ups there is.' : f.lip.word === 'light' ? 'Light fuzz. Trim or shave it if it bugs you; it\'s also fine to leave it.' : 'Looks clear in this photo. If you can see fuzz in the mirror, the steps below still apply.']];
  if (f.chin) out.push(['Chin', L[f.chin.word], f.chin.word === 'clear' ? 'Nothing to shave yet.' : 'Some hair on the chin. Same steps as the lip, strokes downward.']);
  if (a.facial_hair === 'fuzz' && f.lip.word === 'clear') out.push(['You said', 'fuzz on my upper lip', 'Fine fuzz often doesn\'t show in photos. Go by the mirror: if you see it, use the steps.']);
  return out;
}

// ---------- drawing ----------
const dprOf = () => Math.min(2, devicePixelRatio || 1);
function maskCanvas(mask, w, h, rgb, alpha) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), d = g.createImageData(w, h);
  for (let i = 0; i < w * h; i++) if (mask[i]) { d.data[i * 4] = rgb[0]; d.data[i * 4 + 1] = rgb[1]; d.data[i * 4 + 2] = rgb[2]; d.data[i * 4 + 3] = alpha; }
  g.putImageData(d, 0, 0); return c;
}
// Draw `view` (crop coordinates) of `base` into canvas `cv`, mirrored. `after` shows to the right of `split` (0..1).
function paint(cv, base, view, { after = null, split = 1, masks = [], overlay = null, maxW = 900 } = {}) {
  const dpr = dprOf(), cssW = Math.min(cv.parentElement?.clientWidth || cv.clientWidth || 340, maxW);
  const W = Math.round(cssW * dpr), H = Math.round(W * view.h / view.w);
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const g = cv.getContext('2d'), k = W / view.w;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
  g.save(); g.translate(W, 0); g.scale(-1, 1);
  g.imageSmoothingQuality = 'high';
  g.drawImage(base, view.x, view.y, view.w, view.h, 0, 0, W, H);
  if (after && split < 1) { g.save(); g.beginPath(); g.rect(0, 0, W * (1 - split), H); g.clip(); g.drawImage(after, view.x, view.y, view.w, view.h, 0, 0, W, H); g.restore(); }
  for (const m of masks) g.drawImage(m, view.x, view.y, view.w, view.h, 0, 0, W, H);
  g.restore();
  const T = p => [W - (p[0] - view.x) * k, (p[1] - view.y) * k];
  overlay?.(g, T, k, dpr, W, H);
  if (after && split < 1) {
    const x = W * split;
    g.fillStyle = '#fff'; g.fillRect(x - dpr, 0, 2 * dpr, H);
    pill(g, 'Before', 8 * dpr, 8 * dpr, dpr, 'l'); pill(g, 'After', W - 8 * dpr, 8 * dpr, dpr, 'r');
  }
}
function pill(g, text, x, y, dpr, align = 'l', bg = '#000a', fg = '#fff') {
  g.font = `700 ${12 * dpr}px Archivo, system-ui, sans-serif`;
  const tw = g.measureText(text).width, pw = tw + 14 * dpr, ph = 22 * dpr, x0 = align === 'r' ? x - pw : align === 'c' ? x - pw / 2 : x;
  g.fillStyle = bg; g.beginPath(); g.roundRect ? g.roundRect(x0, y, pw, ph, ph / 2) : g.rect(x0, y, pw, ph); g.fill();
  g.fillStyle = fg; g.textBaseline = 'middle'; g.fillText(text, x0 + 7 * dpr, y + ph / 2 + 0.5);
}
function num(g, c, t, dpr, hot) {
  const r = 10 * dpr;
  g.fillStyle = hot ? PEACH : '#fff'; g.strokeStyle = '#000a'; g.lineWidth = 2 * dpr;
  g.beginPath(); g.arc(c[0], c[1], r, 0, 7); g.fill(); g.stroke();
  g.fillStyle = '#1b0d05'; g.font = `800 ${12 * dpr}px Archivo, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(t, c[0], c[1] + 0.5 * dpr); g.textAlign = 'start';
}
function pathOf(g, pts, T, close = true) { g.beginPath(); pts.forEach((p, i) => { const q = T(p); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); if (close) g.closePath(); }
function hatch(g, pts, T, dpr, col = PEACH) {
  g.save(); pathOf(g, pts, T); g.clip();
  g.fillStyle = col + '40'; g.fill();
  g.strokeStyle = col + 'cc'; g.lineWidth = 1.5 * dpr;
  const xs = pts.map(p => T(p)[0]), ys = pts.map(p => T(p)[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  for (let x = x0 - (y1 - y0); x < x1; x += 7 * dpr) { g.beginPath(); g.moveTo(x, y1); g.lineTo(x + (y1 - y0), y0); g.stroke(); }
  g.restore();
  g.strokeStyle = col; g.lineWidth = 2 * dpr; pathOf(g, pts, T); g.stroke();
}
function arrow(g, a, b, dpr, col = '#fff') {
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), hl = 9 * dpr;
  g.strokeStyle = '#000a'; g.lineWidth = 5 * dpr; g.lineCap = 'round';
  const draw = () => { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.moveTo(b[0], b[1]); g.lineTo(b[0] - hl * Math.cos(ang - 0.5), b[1] - hl * Math.sin(ang - 0.5)); g.moveTo(b[0], b[1]); g.lineTo(b[0] - hl * Math.cos(ang + 0.5), b[1] - hl * Math.sin(ang + 0.5)); g.stroke(); };
  draw(); g.strokeStyle = col; g.lineWidth = 2.5 * dpr; draw();
}

// ---------- brow drawing ----------
function browViews(bw) {
  const { side, w, h, ppm } = bw;
  const ys = ['R', 'L'].flatMap(k => [...side[k].up, ...side[k].lo].map(p => p[1]));
  const lids = ['R', 'L'].flatMap(k => side[k].lid.map(p => p[1]));
  const top = Math.max(0, Math.min(...ys) - 11 * ppm), bot = Math.min(h, Math.max(...lids) + 8 * ppm);
  const xs = ['R', 'L'].flatMap(k => [...side[k].poly.map(p => p[0]), side[k].lines.end[0]]);
  const bx0 = Math.max(0, Math.min(...xs) - 5 * ppm), bx1 = Math.min(w, Math.max(...xs) + 5 * ppm);
  const one = k => { const xk = side[k].poly.map(p => p[0]).concat([side[k].lines.end[0], side[k].lines.start[0]]); const x0 = Math.max(0, Math.min(...xk) - 7 * ppm), x1 = Math.min(w, Math.max(...xk) + 7 * ppm); return { x: x0, y: top, w: x1 - x0, h: bot - top }; };
  return { map: { x: 0, y: 0, w, h }, brows: { x: bx0, y: top, w: bx1 - bx0, h: bot - top }, L: one('L'), R: one('R') };
}
function browOverlay(bw, layers) {
  const { side, ppm, between } = bw;
  return (g, T, k, dpr) => {
    if (layers.lines) {
      for (const s of ['R', 'L']) {
        const S = side[s];
        for (const key of ['start', 'arch', 'end']) {
          const from = key === 'start' ? S.sA : S.A, hit = S.lines[key];
          const d = [hit[0] - from[0], hit[1] - from[1]], len = Math.hypot(d[0], d[1]) || 1, u = [d[0] / len, d[1] / len];
          const tip = [hit[0] + u[0] * 6 * ppm, hit[1] + u[1] * 6 * ppm];
          const a = T(from), b = T(tip), c = T(hit);
          g.setLineDash([6 * dpr, 5 * dpr]); g.lineWidth = 4 * dpr; g.strokeStyle = '#0008'; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
          g.lineWidth = 2 * dpr; g.strokeStyle = key === 'start' ? PEACH : '#fff'; g.stroke(); g.setLineDash([]);
          if (layers.labels !== false) num(g, c, { start: '1', arch: '2', end: '3' }[key], dpr, key === 'start');
          else { g.fillStyle = key === 'start' ? PEACH : '#fff'; g.beginPath(); g.arc(c[0], c[1], 4 * dpr, 0, 7); g.fill(); }
        }
      }
    }
    if (layers.between && between) hatch(g, between, T, dpr);
    if (layers.under) for (const s of ['R', 'L']) {
      const z = side[s].under; if (!z) continue;
      g.setLineDash([4 * dpr, 4 * dpr]); g.strokeStyle = '#fffc'; g.lineWidth = 1.5 * dpr; pathOf(g, z, T); g.stroke(); g.setLineDash([]);
    }
    if (layers.top) for (const s of ['R', 'L']) {
      const cols = side[s].cols; if (cols.length < 3) continue;
      g.strokeStyle = COBALT; g.lineWidth = 3 * dpr; g.beginPath();
      cols.forEach((c, i) => { const q = T([c.x, c.top]); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.stroke();
      const mid = cols[Math.floor(cols.length / 2)]; const q = T([mid.x, mid.top]);
      if (layers.labels !== false) pill(g, 'Top line: never cut', q[0], Math.max(6 * dpr, q[1] - 34 * dpr), dpr, 'c', COBALT, '#fff');
    }
  };
}
function browMasks(bw, layers) {
  const out = [];
  if (layers.keep) out.push(maskCanvas(bw.body, bw.w, bw.h, [143, 155, 255], 70));
  if (layers.strays) out.push(maskCanvas(bw.strayM, bw.w, bw.h, [255, 155, 113], 230));
  return out;
}

// ---------- facial-hair drawing ----------
function hairViews(hw) {
  const ys = hw.zone.map(p => p[1]), xs = hw.zone.map(p => p[0]), cy = hw.chin.map(p => p[1]);
  const x0 = Math.max(0, Math.min(...xs) - 6 * hw.ppm), x1 = Math.min(hw.w, Math.max(...xs) + 6 * hw.ppm);
  return { all: { x: 0, y: 0, w: hw.w, h: hw.h }, lip: { x: x0, y: Math.max(0, Math.min(...ys) - 5 * hw.ppm), w: x1 - x0, h: Math.max(...ys) - Math.min(...ys) + 11 * hw.ppm },
    chin: { x: x0, y: Math.max(0, Math.min(...cy) - 6 * hw.ppm), w: x1 - x0, h: Math.min(hw.h, Math.max(...cy) + 3 * hw.ppm) - Math.max(0, Math.min(...cy) - 6 * hw.ppm) } };
}
function hairOverlay(hw, layers) {
  return (g, T, k, dpr) => {
    if (layers.lip) hatch(g, hw.zone, T, dpr);
    if (layers.chin) hatch(g, hw.chin, T, dpr, COBALT);
    if (layers.arrows) {
      const p = hw.ppm, lip = hw.lip, mid = lip[5], cl = lip[0], cr = lip[10];
      const nose = hw.nose[2];
      const up = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      // middle: straight down; sides: down and out (with the grain)
      const m0 = up(nose, mid, 0.18), m1 = up(nose, mid, 0.85);
      arrow(g, T(m0), T(m1), dpr);
      for (const [corner, sgn] of [[cl, -1], [cr, 1]]) {
        const a = up(nose, corner, 0.35), b = [a[0] + sgn * 4 * p, a[1] + 5 * p];
        arrow(g, T(a), T(b), dpr);
      }
      if (layers.chin) {
        const c = hw.chin, top = up(c[0], c[7], 0.25), bot = up(c[0], c[7], 0.8);
        arrow(g, T(top), T(bot), dpr);
      }
    }
  };
}

// ---------- the sheet ----------
let state = null;
const BROW_STEPS = [
  { h: 'Map it', layers: { lines: true, labels: true }, view: 'map',
    p: 'Three lines from the side of your nose. 1: brows start here (straight up). 2: the highest point (through the outside of your iris). 3: the end (through the outer corner of your eye). Everything outside the start lines stays.' },
  { h: 'Brush up, trim only the tips', layers: { top: true, keep: true }, view: 'brows',
    p: 'Brush your brows straight up with a spoolie or a clean toothbrush. Any hair that sticks up above the blue line: snip just its tip with small, rounded scissors. Brush them back down. Never cut into the top line.' },
  { h: 'Between the brows: the only razor zone', layers: { between: true, lines: true, labels: false }, view: 'brows',
    p: 'Small brow razor with a safety guard, on clean, dry skin. Hold the skin tight with one hand and use short, light strokes in the direction the hair grows, only inside the shaded box. Or tweezers: one hair at a time. Stop 1–2 mm before each brow starts.' },
  { h: 'Strays under the arch: tweezers only', layers: { under: true, strays: true }, view: 'brows',
    p: 'No razor near your eyes. Only pull single hairs that sit clearly apart from the brow (the dots, if any), one at a time, after a warm shower. Leave every hair that\'s part of the brow\'s lower edge.' },
  { h: 'Set them (and fill gaps)', layers: { keep: false }, view: 'brows', fill: true,
    p: 'Clear brow gel, brushed up and slightly out. For thin spots: a brow pencil one shade lighter than your hair, in tiny hair-like flicks. This picture shows your brows with gaps filled.' },
];
const NEVER_BROW = ['Shave or pluck the top line: it\'s what makes brows look full.', 'Touch the tails (the outer ends).', 'Make the gap wider than the shaded box.', 'Use a razor under the brow or near the eye, or one without a guard.', 'Shave over a spot, a cut or irritated skin.', 'Shave "slits": they take 2–3 months to grow back and work against fuller brows.'];
const SHAVE = {
  trimmer: [
    ['Dry skin, trimmer on', 'A face trimmer or an electric trimmer with no guard. Clean, dry skin.'],
    ['Upper lip', 'Pull your upper lip down over your teeth to flatten it. Glide the trimmer gently, against the direction the hair grows (upward). No pressing.'],
    ['Corners and chin', 'Small sideways passes at the corners. Chin: push your lower lip over your bottom teeth, then glide upward.'],
    ['Finish', 'Rinse with cool water and use a fragrance-free moisturiser. Brush out and clean the trimmer.'],
  ],
  razor: [
    ['Warm up', 'Wash your face with warm water for a minute (or shave right after a shower). Warm, wet hair cuts easily.'],
    ['Gel', 'A thin layer of shaving gel or foam. Never shave dry.'],
    ['Middle first', 'Pull your upper lip down over your teeth so the skin is flat. Short, light strokes downward, from under your nose towards your lip. Rinse the blade after every few strokes.'],
    ['Then the sides', 'Strokes go down and slightly out towards the corners of your mouth: that\'s the way the hair grows (see the arrows).'],
    ['Chin (if needed)', 'Push your lower lip over your bottom teeth. Strokes downward. Go round the curve slowly.'],
    ['Finish', 'Rinse with cool water, pat dry, fragrance-free moisturiser. Skip aftershave with alcohol: it stings and dries the skin.'],
  ],
};
const SHAVE_SAFE = ['Ask a parent or an older brother/sister to watch the first time.', 'Use your own razor or trimmer only, and a fresh blade every 5–7 shaves.', 'Never press: let the blade glide. Pressing causes cuts and bumps.', 'A nick? Press a clean tissue on it for a few minutes. It stops by itself.', 'Red bumps afterwards mean shave less closely or use the trimmer instead.', 'Shaving doesn\'t make hair grow back thicker or darker. Regrowth just feels blunt.'];

function setTab(tab) {
  state.tab = tab;
  for (const b of document.querySelectorAll('#st-tabs [data-st]')) b.setAttribute('aria-selected', String(b.dataset.st === tab));
  $('st-h').textContent = tab === 'brows' ? 'Brow guide' : 'Shave guide';
  render();
}
function render() {
  if (!state?.work) return;
  const body = $('st-body');
  if (state.tab === 'brows') renderBrows(body); else renderHair(body);
}
const reads = words => `<ul class="st-reads">${words.map(([k, v, t]) => `<li><div><b>${esc(k)}</b><span class="tag">${esc(v)}</span></div><p>${esc(t)}</p></li>`).join('')}</ul>`;
function compareControls(id) {
  return `<div class="st-ctl"><div class="seg" role="group" aria-label="Show"><button data-mode="map" aria-pressed="${state.mode === 'map'}">Map</button><button data-mode="ab" aria-pressed="${state.mode === 'ab'}">Before / after</button></div>
  ${state.mode === 'ab' ? `<label class="st-slide"><span class="sr">Before and after</span><input type="range" id="${id}" min="0" max="100" value="${Math.round(state.split * 100)}"></label>` : ''}</div>`;
}
function bindCompare(body, redraw) {
  body.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => { state.mode = b.dataset.mode; render(); }));
  const sl = body.querySelector('.st-slide input');
  if (sl) sl.addEventListener('input', () => { state.split = sl.value / 100; redraw(); });
}
function renderBrows(body) {
  const { brows } = state.work, bw = brows.work, V = browViews(bw), sum = brows.summary;
  state.after ||= brows.after({ clean: true });
  state.afterFill ||= brows.after({ clean: true, fill: true });
  const words = browWords(sum, state.answers);
  body.innerHTML = `<p class="muted small">Your ${state.key === 'close' ? 'close-up' : 'straight-on'} photo, flipped like a mirror: your left brow is on the left.</p>
  <div class="st-view"><canvas id="st-main" aria-label="Your brows with the brow map"></canvas></div>
  ${state.mode === 'map' ? '<p class="st-legend"><i>1</i> Start <i>2</i> Arch <i>3</i> End <span>· shaded = the only area to clean</span></p>' : ''}
  ${compareControls('st-split')}
  ${state.mode === 'ab' ? `<label class="st-chk"><input type="checkbox" id="st-fill" ${state.fill ? 'checked' : ''}> Also fill thin spots (what a brow pencil does)</label>` : `<div class="st-chips" role="group" aria-label="Layers">${[['lines', 'Lines'], ['between', 'Clean zone'], ['keep', 'Your brows'], ['under', 'Under the arch']].map(([k, n]) => `<button class="chip" data-layer="${k}" aria-pressed="${!!state.layers[k]}">${n}</button>`).join('')}</div>`}
  <div class="seg st-zoom" role="group" aria-label="Zoom">${[['brows', 'Both'], ['L', 'Left'], ['R', 'Right'], ['map', 'With nose']].map(([k, n]) => `<button data-zoom="${k}" aria-pressed="${state.zoom === k}">${n}</button>`).join('')}</div>
  <h3>What your photo shows</h3>
  ${reads(words)}
  <h3>Step by step</h3>
  <ol class="st-steps">${BROW_STEPS.map((s, i) => `<li><div class="st-mini"><canvas data-step="${i}" aria-label="${esc(s.h)} on your photo"></canvas></div><div><b>${esc(s.h)}</b><p>${esc(s.p)}</p></div></li>`).join('')}</ol>
  <div class="st-never"><b>Never</b><ul>${NEVER_BROW.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
  <p class="muted small">After: rinse with cool water and use a dab of moisturiser. Wipe the razor with rubbing alcohol. Hair between the brows grows back in 1–3 weeks: repeat then. Growing them fuller takes 3–4 months of not plucking.</p>`;
  const draw = () => {
    const view = V[state.zoom] || V.brows, ab = state.mode === 'ab';
    paint($('st-main'), bw.R.c, view, ab ? { after: state.fill ? state.afterFill : state.after, split: state.split } : { masks: browMasks(bw, state.layers), overlay: browOverlay(bw, state.layers) });
  };
  draw();
  body.querySelectorAll('[data-step]').forEach(cv => {
    const s = BROW_STEPS[+cv.dataset.step], view = V[s.view];
    if (s.fill) paint(cv, state.afterFill, view, { overlay: null, maxW: 560 });
    else paint(cv, bw.R.c, view, { masks: browMasks(bw, s.layers), overlay: browOverlay(bw, s.layers), maxW: 560 });
  });
  bindCompare(body, draw);
  body.querySelector('#st-fill')?.addEventListener('change', e => { state.fill = e.target.checked; draw(); });
  body.querySelectorAll('[data-layer]').forEach(b => b.addEventListener('click', () => { state.layers[b.dataset.layer] = !state.layers[b.dataset.layer]; b.setAttribute('aria-pressed', String(!!state.layers[b.dataset.layer])); draw(); }));
  body.querySelectorAll('[data-zoom]').forEach(b => b.addEventListener('click', () => { state.zoom = b.dataset.zoom; body.querySelectorAll('[data-zoom]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); draw(); }));
}
function renderHair(body) {
  const { hair } = state.work, hw = hair.work, V = hairViews(hw), sum = hair.summary;
  const amt = w => w === 'visible' ? 1 : w === 'light' ? 0.6 : 0.3;
  state.hairAfter ||= hair.after({ lip: amt(sum.lip.word), chin: sum.chin.word === 'clear' ? 0 : amt(sum.chin.word) });
  const words = hairWords({ lip: sum.lip, chin: sum.chin }, state.answers);
  const tool = state.tool;
  body.innerHTML = `<p class="muted small">Your photo, flipped like a mirror. Shaded: where to shave. Arrows: the way the hair grows.</p>
  <div class="st-view"><canvas id="st-main" aria-label="Your upper lip and chin with the shave zones"></canvas></div>
  ${compareControls('st-split')}
  <div class="seg st-zoom" role="group" aria-label="Zoom">${[['lip', 'Upper lip'], ['all', 'Lip and chin']].map(([k, n]) => `<button data-zoom="${k}" aria-pressed="${state.hzoom === k}">${n}</button>`).join('')}</div>
  <h3>What your photo shows</h3>
  ${reads(words)}
  <h3>Pick your tool</h3>
  <div class="seg" role="group" aria-label="Tool"><button data-tool="trimmer" aria-pressed="${tool === 'trimmer'}">Trimmer (easiest)</button><button data-tool="razor" aria-pressed="${tool === 'razor'}">Razor (closest)</button></div>
  <p class="muted small">${tool === 'trimmer' ? 'Best for a first time: almost no chance of cuts or bumps, and fuzz looks gone.' : 'Closest result. Takes a bit more care; the steps below keep it safe.'}</p>
  <ol class="st-steps">${SHAVE[tool].map(([h, p], i) => `<li>${i === 0 ? `<div class="st-mini"><canvas data-hstep="lip" aria-label="Shave zone and direction on your upper lip"></canvas></div>` : i === SHAVE[tool].length - 2 && tool === 'razor' ? `<div class="st-mini"><canvas data-hstep="chin" aria-label="Chin zone"></canvas></div>` : ''}<div><b>${esc(h)}</b><p>${esc(p)}</p></div></li>`).join('')}</ol>
  <div class="st-never"><b>Stay safe</b><ul>${SHAVE_SAFE.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
  <p class="muted small">How often: when you can see it again, usually every 3–7 days. Fuzz grows slowly at first.</p>`;
  const draw = () => {
    const view = V[state.hzoom] || V.lip;
    if (state.mode === 'ab') paint($('st-main'), hw.R.c, view, { after: state.hairAfter, split: state.split });
    else paint($('st-main'), hw.R.c, view, { overlay: hairOverlay(hw, { lip: true, chin: state.hzoom === 'all', arrows: true }) });
  };
  draw();
  body.querySelectorAll('[data-hstep]').forEach(cv => {
    const which = cv.dataset.hstep;
    paint(cv, hw.R.c, which === 'chin' ? V.chin : V.lip, { overlay: hairOverlay(hw, { lip: which === 'lip', chin: which === 'chin', arrows: true }), maxW: 560 });
  });
  bindCompare(body, draw);
  body.querySelectorAll('[data-tool]').forEach(b => b.addEventListener('click', () => { state.tool = b.dataset.tool; render(); }));
  body.querySelectorAll('[data-zoom]').forEach(b => b.addEventListener('click', () => { state.hzoom = b.dataset.zoom; body.querySelectorAll('[data-zoom]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); draw(); }));
}

let wired = false;
function wire() {
  if (wired) return; wired = true;
  $('st-x').addEventListener('click', () => $('studio').close());
  $('studio').addEventListener('close', () => { state = null; $('st-body').innerHTML = ''; });
  $('st-tabs').addEventListener('click', e => { const b = e.target.closest('[data-st]'); if (b && state) setTab(b.dataset.st); });
  let t = 0; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { if ($('studio').open) render(); }, 150); });
}
// Open the guide for a scan. tab: 'brows' or 'shave'.
export async function openStudio(scan, tab = 'brows', answers = {}) {
  wire();
  state = { tab, mode: 'map', split: 0.5, layers: { lines: true, between: true, keep: false, under: false, strays: true }, zoom: 'brows', hzoom: 'lip', fill: false, tool: answers.facial_hair === 'shave' ? 'razor' : 'trimmer', answers };
  for (const b of document.querySelectorAll('#st-tabs [data-st]')) b.setAttribute('aria-selected', String(b.dataset.st === tab));
  $('st-h').textContent = tab === 'brows' ? 'Brow guide' : 'Shave guide';
  $('st-body').innerHTML = '<div class="st-load"><i></i><p>Reading your photo…</p></div>';
  if (!$('studio').open) $('studio').showModal();
  const mine = state;
  try {
    const d = scan ? await detailFor(scan) : null;
    if (state !== mine) return;
    if (!d) { $('st-body').innerHTML = '<p class="muted">This guide needs a scan with a straight-on photo. Do a scan first (Scan tab), then open it again.</p>'; return; }
    state.key = d.key;
    state.work = featureWork(d.canvas, d.P);
    const stale = scan.features?.v !== 1 || scan.features.src !== d.key;
    if (stale) { scan.features = readFeatures(d.canvas, d.P); scan.features.src = d.key; }
    if (d.fresh || stale) putScan(scan).catch(() => {});
    render();
  } catch (e) {
    console.error(e);
    if (state === mine) $('st-body').innerHTML = `<p class="muted">Couldn't read the photo (${esc(e.message || e)}). Try a new scan in good light.</p>`;
  }
}
