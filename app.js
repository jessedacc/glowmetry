import { MESH_V, MESH_E } from './mesh.js';
import { analyze, skinRead, harmony, band, METRICS, SHAPES } from './analysis.js';
import { initTrack, renderTrain, renderSleep, renderTrackProgress, TRACK_KEYS } from './track.js';

{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
};
const KEY = { scans:'glowmetry.scans.v1', ticks:'glowmetry.ticks.v1', style:'glowmetry.style.v1', grow:'glowmetry.grow.v1' };
// Under-18 mode (default on): hides the overall score, which mostly moves with growth at this age, and tailors the plan.
const growing = () => store.get(KEY.grow, true) !== false;
const OVAL = [10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];
const SMILE_HIT = ['thirds','lipchin','lips','mouth','nose'];
const SKIN = { id:'skin', name:'Skin evenness (beta)', lo:70, hi:100, min:30, max:100, fmt:v=>v.toFixed(0), low:'Uneven texture', high:'',
  about:'Texture and redness in both cheeks and the forehead. Light, filters and camera change it a lot; use it to compare your own scans, not against others.' };
const dist = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1]);
const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const fmtDate = t => new Date(t).toLocaleDateString(undefined, { month:'short', day:'numeric', year:'numeric' });

let scans = store.get(KEY.scans, []);
let cur = null;          // record on screen
let view = null;         // { img, cw, ch, pts } for the stage

// ---------- sample scan from the reference mesh ----------
function sampleRecord() {
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
  const pts = [];
  for (let i = 0; i < 468; i++) {
    const x = MESH_V[i*3], y = MESH_V[i*3+1], z = MESH_V[i*3+2];
    const lean = x > 0 ? 0.05 : 0;             // a touch of natural asymmetry
    pts.push([x * 40 + rnd() * 3 + lean * 40, y * 40 + rnd() * 3 + (x > 2 ? 1.4 : 0), -z * 40]);
  }
  const r = analyze(pts);
  const P = pts.map(p => [p[0], p[1]]);
  const crop = cropBox(P, null);
  return { id:'sample', sample:true, t:Date.now(), m:r.m, shape:r.shape, pose:r.pose, expr:false, fw:420,
    skin:{ score:78, light:150 }, cw:crop.cw, ch:crop.ch, pts:crop.pts };
}

// ---------- cropping & stage ----------
function cropBox(P, src) {
  const xs = OVAL.map(i => P[i][0]), ys = OVAL.map(i => P[i][1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const fw = maxX - minX, fh = maxY - minY;
  const ch = Math.max(fh * 1.55, fw * 1.81), cw = ch * 0.8;
  const x0 = (minX + maxX) / 2 - cw / 2, y0 = (minY + maxY) / 2 - fh * 0.04 - ch / 2;
  const outW = src ? Math.round(Math.min(720, Math.max(360, cw))) : 400, outH = Math.round(outW * 1.25), k = outW / cw;
  const pts = P.map(([x, y]) => [(x - x0) * k, (y - y0) * k]);
  if (!src) return { cw:outW, ch:outH, pts };
  const c = document.createElement('canvas'); c.width = outW; c.height = outH;
  const g = c.getContext('2d'); g.fillStyle = '#141cc0'; g.fillRect(0, 0, outW, outH);
  g.drawImage(src, x0, y0, cw, ch, 0, 0, outW, outH);
  return { cw:outW, ch:outH, pts, canvas:c };
}

function drawStage() {
  const cv = $('cv'), W = cv.clientWidth, H = cv.clientHeight;
  if (!W || !view) return;
  const dpr = window.devicePixelRatio || 1;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = getComputedStyle($('stage')).backgroundColor; g.fillRect(0, 0, W, H);
  const k = W / view.cw, P = view.pts.map(([x, y]) => [x * k, y * k]);
  if (view.img) { g.drawImage(view.img, 0, 0, W, H); g.fillStyle = 'rgba(10,14,110,.16)'; g.fillRect(0, 0, W, H); }
  if (!view.pts.length) return;
  if ($('opt-mesh').checked) {
    g.strokeStyle = view.img ? 'rgba(255,255,255,.34)' : 'rgba(255,255,255,.55)';
    g.lineWidth = view.img ? 0.6 : 0.8; g.beginPath();
    for (let e = 0; e < MESH_E.length; e += 2) { const a = P[MESH_E[e]], b = P[MESH_E[e+1]]; g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); }
    g.stroke();
  }
  if ($('opt-guides').checked) drawGuides(g, P, W);
}

function drawGuides(g, P, W) {
  const ax = [P[152][0] - P[10][0], P[152][1] - P[10][1]], al = Math.hypot(...ax), u = [ax[0]/al, ax[1]/al];
  let n = [-u[1], u[0]]; if (n[0] < 0) n = [-n[0], -n[1]];
  const hw = dist(P[234], P[454]) * 0.6;
  const seg = (a, b) => { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); };
  g.lineCap = 'round';
  g.setLineDash([4, 5]); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.2;
  seg(P[10], P[152]); seg(P[234], P[454]); seg(P[172], P[397]);
  g.setLineDash([]); g.strokeStyle = '#ff9b71'; g.lineWidth = 2;
  for (const i of [9, 2, 152]) seg([P[i][0] - n[0]*hw, P[i][1] - n[1]*hw], [P[i][0] + n[0]*hw, P[i][1] + n[1]*hw]);
  seg(P[33], P[133]); seg(P[362], P[263]);
  if (W < 240 || !cur) return;
  const fs = Math.max(13, Math.round(W / 30));
  g.font = `700 ${fs}px Archivo, system-ui, sans-serif`; g.textBaseline = 'middle';
  g.lineWidth = 4; g.strokeStyle = 'rgba(8,10,80,.75)'; g.fillStyle = '#fff';
  const tag = (t, a, b) => {
    const tw = g.measureText(t).width;
    const x = Math.min(W - tw - 6, (a[0] + b[0]) / 2 + n[0] * (hw + 8)), y = (a[1] + b[1]) / 2 + n[1] * (hw + 8);
    g.strokeText(t, x, y); g.fillText(t, x, y);
  };
  tag('1', P[9], P[2]); tag(cur.m.thirds.toFixed(2), P[2], P[152]);
}

const ro = new ResizeObserver(drawStage);
ro.observe($('stage'));
$('opt-mesh').addEventListener('change', drawStage);
$('opt-guides').addEventListener('change', drawStage);

// ---------- showing a record ----------
const skipOf = rec => rec.expr ? SMILE_HIT : [];
const scoreRec = rec => harmony(rec.m, skipOf(rec));

function show(rec, imgSrc) {
  cur = rec;
  const set = img => { view = { img, cw: rec.cw, ch: rec.ch, pts: rec.pts }; drawStage(); };
  if (imgSrc) set(imgSrc);
  else if (rec.img) { const im = new Image(); im.onload = () => set(im); im.src = rec.img; set(null); }
  else set(null);
  const g = growing();
  $('flag').textContent = rec.sample ? 'Sample scan · take a selfie to get yours' : `Scanned ${fmtDate(rec.t)}${rec.expr && !g ? ' · partial score (smiling)' : ''}`;
  $('score').textContent = g ? SHAPES[rec.shape] : scoreRec(rec);
  $('score').classList.toggle('word', g);
  $('score-label').textContent = g ? 'face shape' : 'harmony score';
  $('shape').textContent = g ? `${rec.m.sym.toFixed(0)}% symmetry · skin ${rec.skin.score}` : `${SHAPES[rec.shape]} face · ${rec.m.sym.toFixed(0)}% symmetry`;
  $('lead').textContent = leadText(rec);
  renderMetrics(rec); renderChecks(rec); renderPlan();
}

function leadText(rec) {
  if (growing()) {
    let s = 'Your face keeps changing until your late teens, so this is a snapshot, not a verdict. Skin, sleep, hair and fitness are where you can make a difference now (see Plan).';
    const prev = scans.filter(x => x.t < rec.t).pop();
    if (!rec.sample && prev) {
      const days = Math.round((rec.t - prev.t) / 864e5);
      if (days < 45) s += ` Last scan was ${days} day${days === 1 ? '' : 's'} before this one: every 2 to 3 months is enough to see real change.`;
    }
    return s;
  }
  const skip = skipOf(rec);
  const rated = METRICS.filter(m => !m.describe && !skip.includes(m.id));
  const inside = rated.filter(m => band(m, rec.m[m.id]) === 'in');
  const best = inside.map(m => [m, Math.abs(rec.m[m.id] - m.ideal) / m.tol]).sort((a, b) => a[1] - b[1]).slice(0, 2).map(x => x[0].name.toLowerCase());
  let s = `${inside.length} of ${rated.length} scored measurements sit in the typical range.`;
  if (best.length) s += ` Closest to classic proportions: ${best.join(' and ')}.`;
  if (rec.expr) s += ' Smiling, so lip and lower-face readings are left out.';
  return s;
}

function rangeRow(m, v, tag, tagIn) {
  const pct = x => ((Math.min(m.max, Math.max(m.min, x)) - m.min) / (m.max - m.min) * 100).toFixed(1);
  return `<div class="m">
    <div><div class="nm">${esc(m.name)} <span class="tag${tagIn ? ' in' : ''}">${esc(tag)}</span></div><div class="val">${esc(m.fmt(v))}</div></div>
    <div class="rng" aria-hidden="true"><div class="tr"></div><div class="ty" style="left:${pct(m.lo)}%;width:${(pct(m.hi) - pct(m.lo)).toFixed(1)}%"></div><div class="dot" style="left:${pct(v)}%"></div>
      <div class="ends"><span>${esc(m.id === 'sym' || m.id === 'skin' ? m.fmt(m.min) : m.low)}</span><span>${esc(m.id === 'sym' || m.id === 'skin' ? m.fmt(m.max) : m.high)}</span></div></div>
    <p class="about">${esc(m.about)}</p></div>`;
}

function renderMetrics(rec) {
  const skip = skipOf(rec);
  const rows = METRICS.map(m => {
    const v = rec.m[m.id], b = band(m, v);
    if (skip.includes(m.id)) return rangeRow(m, v, 'Smile affects this', false);
    return rangeRow(m, v, b === 'in' ? 'Typical' : (b === 'low' ? m.low : m.high) || 'Typical', b === 'in');
  });
  const sv = rec.skin.score, sb = band(SKIN, sv);
  rows.push(rangeRow(SKIN, sv, sb === 'in' ? 'Typical' : SKIN.low, sb === 'in'));
  rows.push(`<div class="m"><div><div class="nm">Face shape</div><div class="val">${esc(SHAPES[rec.shape])}</div></div><div></div><p class="about">From face length against cheek width, and jaw and forehead width against cheek width. Drives the hair and frame tips in Plan.</p></div>`);
  if (growing()) rows.unshift('<p class="grow-note">Still growing: between now and about 18 the jaw widens, the nose and chin grow and the face gets longer, so these numbers will shift on their own. Use them to get to know your face, not to judge it.</p>');
  $('metrics').innerHTML = rows.join('');
}

function renderChecks(rec) {
  const c = [];
  if (rec.sample) {
    c.push(['', 'This is a demo built from an average face map, so every reading is close to typical.']);
    c.push(['', 'For your own scan: face a window, hold the phone at eye level, relax your face and close your lips.']);
    c.push(['', 'Selfies at arm\'s length enlarge the nose. Prop the phone further away and use the timer, or have someone else take it.']);
  } else {
    const yaw = Math.abs(rec.pose.yaw), pitch = Math.abs(rec.pose.pitch), roll = Math.abs(rec.pose.roll);
    c.push(yaw <= 8 ? ['', `Facing the camera (turned ${yaw.toFixed(0)}°).`]
      : yaw <= 16 ? ['warn', `Head turned ${yaw.toFixed(0)}°. Corrected, but symmetry reads best facing straight on.`]
      : ['warn', `Head turned ${yaw.toFixed(0)}°. Too far to trust symmetry; retake facing the camera.`]);
    c.push(pitch <= 14 ? ['', `Chin level (${pitch.toFixed(0)}° up or down).`] : ['warn', `Chin tipped ${pitch.toFixed(0)}°. Hold the camera at eye level.`]);
    if (roll > 3) c.push(['', `Head tilted ${roll.toFixed(0)}° sideways. Straightened before measuring.`]);
    c.push(rec.expr ? ['warn', 'Smiling or lips apart. Lips, nose and lower-face readings are shown but left out of the score.'] : ['', 'Neutral expression, lips closed.']);
    c.push(rec.fw < 160 ? ['warn', `Face is only ${Math.round(rec.fw)} px wide. Move closer or use a sharper photo.`] : ['', `Face is ${Math.round(rec.fw)} px wide: enough detail.`]);
    const L = rec.skin.light;
    c.push(L < 70 ? ['warn', 'Photo is dark. Face a window or a lamp.'] : L > 220 ? ['warn', 'Photo is very bright. Step out of direct light.'] : ['', 'Exposure looks fine.']);
  }
  $('checks').innerHTML = c.map(([k, t]) => `<li class="${k}">${esc(t)}</li>`).join('');
}

// ---------- plan ----------
const HAIR = {
  oval:   { m:['Most cuts suit you: textured crop, side part, quiff or a medium flow.', 'Keep the sides a little shorter than the top to show off the balance.'], f:['Almost anything works: long layers, a lob, curtain bangs or a pixie.', 'Try a centre part; oval faces carry it well.'], g:'Most frame shapes work. Pick one about as wide as your face.' },
  round:  { m:['Height on top with shorter sides: quiff, pompadour or textured spikes.', 'Skip heavy straight fringes that cut the face in half.'], f:['Long layers that fall past the chin, side parts and volume at the crown.', 'Avoid blunt bobs that end right at the cheeks.'], g:'Angular or rectangular frames add structure.' },
  square: { m:['Softer texture: side part, textured fringe or a medium length.', 'A short, neat beard can soften or sharpen the jaw line.'], f:['Soft waves, side-swept bangs and layers around the jaw.', 'Avoid very straight, chin-length cuts that echo the jaw.'], g:'Round or oval frames soften strong angles.' },
  oblong: { m:['Don\'t add more height. A fringe, side sweep or medium length with some width at the sides.', 'A little beard fullness at the sides balances length.'], f:['Bangs, waves and shoulder-length cuts with volume at the sides.', 'Avoid very long, straight, flat hair.'], g:'Taller frames with decorative or thicker temples.' },
  heart:  { m:['Medium length with some fringe; keep the sides fuller lower down.', 'A light beard adds width at the jaw.'], f:['Chin-length bobs, side-swept bangs and volume around the jaw line.', 'Avoid lots of volume at the crown.'], g:'Bottom-heavy, round or rimless frames.' },
  diamond:{ m:['A fringe or textured top to widen the forehead.', 'Don\'t take the sides too short.'], f:['Side-swept bangs, chin-length bobs and tuck-behind-the-ear styles.', 'Some fullness at the forehead and jaw.'], g:'Oval, cat-eye or rimless frames.' },
};
const HABITS = [
  { id:'spf', t:'Sunscreen in the morning', d:'SPF 30 or higher, even when it\'s cloudy.' },
  { id:'wash', t:'Gentle cleanse, then moisturise', d:'Every night, and after sport.' },
  { id:'water', t:'Water through the day', d:'Keep a bottle with you.' },
  { id:'move', t:'Move for 30 minutes or more', d:'Sport, the gym, a walk: anything counts.' },
  { id:'posture', t:'Face routine', d:'7 of the 9 on the Train tab. Ticks itself when you get there.' },
  { id:'sleep', t:'Phone down 30 minutes before bed', d:'Sleep is the cheapest glow-up there is.' },
];
const SKIP = [
  ['Bone smashing', 'Tapping or hitting the face to "build" bone causes bruising, fractures and nerve damage. It does not reshape anything.'],
  ['Hard mewing for a new jaw', 'Gentle tongue posture is in the Train routine as a resting habit. Pressing hard to "push the jaw forward" has no good evidence behind it and strains the jaw. Don\'t clench or force it.'],
  ['Crash diets for a sharper jaw', '"Leanmaxxing" by under-eating harms energy, mood, skin and growth. Jaw definition comes with healthy training, sleep and time.'],
  ['Peptides, steroids and grey-market pills', 'Sold online as shortcuts, they carry real health risks and are never meant for teenagers.'],
  ['Rating your face against others', 'Rating forums and "mogging" videos compare people with filtered, well-lit adult models. Faces keep changing until the late teens, so a rating now says little about later.'],
  ['Jawline trainers and chewing gadgets', 'Silicone jaw trainers and hours of hard gum don\'t reshape the jaw, and they can strain the jaw joint and cause pain and clicking. The gentle Train routine is all the jaw needs.'],
  ['DIY acid peels and harsh scrubs', 'Strong acids at home burn and scar. For stubborn acne, a pharmacist, GP or dermatologist has treatments that work.'],
];

function style() { const v = store.get(KEY.style, 'm'); return ['m', 'f', 'b'].includes(v) ? v : 'm'; }

function renderPlan() {
  if (!cur) return;
  const rec = cur, st = style(), name = SHAPES[rec.shape].toLowerCase(), g = growing();
  // While growing, beard tips become "later" tips.
  const later = t => g && /beard/i.test(t) ? `Later, once facial hair comes in: ${t[0].toLowerCase()}${t.slice(1)}` : t;
  const h = { ...HAIR[rec.shape], m: HAIR[rec.shape].m.map(later) };
  $('plan-lead').textContent = (rec.sample
    ? `Built from the sample scan: ${name} face, skin evenness ${rec.skin.score}. Take a selfie and it rebuilds around you.`
    : `Built from your ${fmtDate(rec.t)} scan: ${name} face, skin evenness ${rec.skin.score}.`)
    + (g ? ' At your age, habits and growth do most of the work. This is how to help them along.' : rec.sample ? '' : ' Small daily habits move the needle more than anything on this page.');
  for (const k of ['m', 'f', 'b']) $('st-' + k).checked = k === st;
  const month = [['Week 1', 'Start the six daily habits. Aim for four a day.'], ['Week 2', `Get a cut that suits a ${name} face. Show the hair notes below to your barber or stylist.`],
    ['Week 3', 'Grooming: brows, facial hair, and frames if you wear glasses.'], ['Week 4', g ? 'Take a photo in the same spot and light to compare later. Rescan every 2 to 3 months, not every day.' : 'Rescan in the same spot and light, then compare in Progress.']];
  $('month').innerHTML = month.map(([w, t]) => `<li><b>${w}</b><span>${esc(t)}</span></li>`).join('');
  const li = a => a.map(x => `<li>${esc(x)}</li>`).join('');
  const hair = st === 'b' ? `<p style="margin:8px 0 0;font-weight:600">Masculine</p><ul>${li(h.m)}</ul><p style="margin:10px 0 0;font-weight:600">Feminine</p><ul>${li(h.f)}</ul>` : `<ul>${li(h[st])}</ul>`;
  const groom = [h.g];
  if (st !== 'f') groom.push(g ? 'Upper-lip fuzz is normal at your age. Leave it, or ask a parent to show you how to shave it properly with a fresh razor and shaving gel.' : 'Keep facial hair either clean-shaven or deliberately shaped; patchy in-between reads as unfinished.');
  if (st !== 'm') groom.push('Brush brows up and fill sparse spots lightly; follow your natural arch rather than thinning them.');
  groom.push('Tidy brows and a fresh haircut every 4 to 6 weeks are the fastest visible change.');
  const meas = [];
  const e = band(METRICS.find(m => m.id === 'eyes'), rec.m.eyes);
  if (e === 'high') meas.push('Wider-set eyes: frames with a darker or keyhole bridge draw the eyes in.');
  if (e === 'low') meas.push('Closer-set eyes: frames with a clear or thin bridge open up the space.');
  if (band(METRICS.find(m => m.id === 'thirds'), rec.m.thirds) === 'high' && !rec.expr) meas.push('Longer lower face: a bit of volume on top or at the sides keeps the face balanced.');
  if (rec.m.sym < 92) meas.push('Some asymmetry is normal. A side part on your fuller side and photos from your preferred side make the most of it.');
  if (!meas.length) meas.push('Your proportions are balanced, so focus on skin, hair and grooming; that\'s where visible change comes from.');
  const skinTips = g ? (rec.skin.score < 70
    ? ['Breakouts are part of puberty for most teens, and they\'re very treatable.', 'Wash morning and night with a gentle cleanser, then a light oil-free moisturiser. Sunscreen when you\'re outside.', 'For spots, a benzoyl peroxide wash or gel (2.5 to 5%) works well. Start every other day, and keep it off towels and pillowcases, because it bleaches them.', 'If acne is painful, leaving marks, or not better after 2 to 3 months, ask a parent to book a doctor. Prescription treatments work.', 'Don\'t pick or squeeze: that\'s what leaves marks.']
    : ['Skin reads fairly even. Keep it that way: gentle wash morning and night, light moisturiser, sunscreen when outside.', 'Breakouts often show up in the next few years. If spots appear, start a benzoyl peroxide wash early, and don\'t pick.'])
    : rec.skin.score < 70
    ? ['Your scan picked up uneven texture. Common, and very treatable.', 'Keep it simple: gentle cleanser, moisturiser, sunscreen. Add one active at a time, such as benzoyl peroxide or adapalene for breakouts, and give it 8 to 12 weeks.', 'Ask a pharmacist or doctor if acne is painful, leaves marks or isn\'t shifting.', 'Change pillowcases weekly and keep phone screens clean.']
    : ['Skin reads fairly even. Protect it: daily sunscreen is the best long-term skin habit there is.', 'Gentle cleanser at night, moisturiser after. More products usually means more irritation.', 'If a spot flares up, spot-treat it; don\'t pick.'];
  const body = g
    ? ['At 13 to 14 you need 8 to 10 hours of sleep. Growth hormone is released mostly in deep sleep, so this one matters most.', 'Sport or bodyweight training (push-ups, pull-ups, squats, planks) three times a week builds shape safely. Learn good form from a coach or PE teacher before lifting heavy.', 'Eat enough: three proper meals plus snacks, protein at each meal, and milk, yoghurt or other calcium for growing bones. Skipping meals slows growth.', 'No supplements: protein powder isn\'t needed, and creatine, pre-workouts and "test boosters" aren\'t for under-18s.']
    : ['Teens need 8 to 10 hours of sleep, adults 7 to 9. Under-slept faces look puffier and duller.', 'Strength training two or three times a week improves posture, shape and confidence.', 'Eat protein with every meal, plenty of fruit and veg, and don\'t skip meals.', 'Stand tall: posture changes how your face and jaw read in photos more than any exercise.'];
  const longGame = ['Changes on its own by about 18: the jaw widens, the nose and chin grow, cheekbones show more, and the face gets longer and leaner.', 'Yours to control: skin, hair, teeth, posture, fitness, sleep and clothes.', 'Teeth: if they\'re crowded or your bite looks off, ask a parent about a dentist or orthodontist check. The early teens are the most common time for braces.', 'Clothes that fit well make a bigger difference than any face trick. Stand tall in them.'];
  const cards = [
    ...(g ? [['Long game', 'What changes by itself, and what you control', `<ul>${li(longGame)}</ul>`]] : []),
    ['Hair', `Cuts for a ${name} face`, hair],
    ['Grooming', 'Frames, brows and facial hair', `<ul>${li(groom)}</ul>`],
    ['From your measurements', 'Small tweaks that suit you', `<ul>${li(meas)}</ul>`],
    ['Skin', 'A routine that fits in two minutes', `<ul>${li(skinTips)}</ul>`],
    ['Body', 'Sleep, training and food', `<ul>${li(body)}</ul>`],
    ['Photos', 'Look like yourself on camera', `<ul>${li(['Face a window; soft light from the front beats overhead light.', 'Camera at eye level or slightly above, held further away and zoomed in a little.', 'Relax your jaw, breathe out, then smile with your eyes.', 'Take ten and keep one. Everyone does.'])}</ul>`],
  ];
  $('plan-cards').innerHTML = cards.map(([k, t, b]) => `<section><p class="kicker">${esc(k)}</p><h3>${esc(t)}</h3>${b}</section>`).join('');
}

$('skip').innerHTML = SKIP.map(([t, d]) => `<section><h3>${esc(t)}</h3><p>${esc(d)}</p></section>`).join('');
for (const k of ['m', 'f', 'b']) $('st-' + k).addEventListener('change', () => { store.set(KEY.style, k); renderPlan(); });

// ---------- habits ----------
function renderHabits() {
  const ticks = store.get(KEY.ticks, {}), today = ticks[localDay()] || [];
  $('habits').innerHTML = HABITS.map(h => `<label class="habit"><input type="checkbox" id="h-${h.id}" data-h="${h.id}"${today.includes(h.id) ? ' checked' : ''}><span>${esc(h.t)}<small>${esc(h.d)}</small></span></label>`).join('');
  $('streak').textContent = streak(ticks);
}
function streak(ticks) {
  const d = new Date(); let n = 0;
  if ((ticks[localDay(d)] || []).length < 4) d.setDate(d.getDate() - 1);
  while ((ticks[localDay(d)] || []).length >= 4) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function tickHabit(id) {
  const ticks = store.get(KEY.ticks, {}), k = localDay(), set = new Set(ticks[k] || []);
  set.add(id); ticks[k] = [...set]; store.set(KEY.ticks, ticks);
  renderHabits();
}
$('habits').addEventListener('change', e => {
  const id = e.target.dataset.h; if (!id) return;
  const ticks = store.get(KEY.ticks, {}), k = localDay(), set = new Set(ticks[k] || []);
  e.target.checked ? set.add(id) : set.delete(id);
  ticks[k] = [...set]; store.set(KEY.ticks, ticks);
  $('streak').textContent = streak(ticks);
});

// ---------- progress ----------
let confirmDel = false;
function renderProgress() {
  const real = scans.length > 0;
  const now = Date.now(), day = 864e5;
  const list = real ? [...scans].reverse() : [{ t: now - 7*day, s: 84 }, { t: now - 14*day, s: 82 }, { t: now - 21*day, s: 81 }];
  const g = growing(), sc = r => r.s ?? (g ? r.skin.score : scoreRec(r));
  $('prog-sub').textContent = (real ? 'Every scan on this device, newest first.' : 'Sample history · your scans replace it.')
    + (g ? ' Bars show skin evenness, the part of a face scan you can actually change. Every 2 to 3 months is plenty.' : ' Same light and angle each time gives the fairest comparison.');
  const first = sc(list[list.length - 1]), last = sc(list[0]), diff = last - first, sign = diff > 0 ? '+' : '';
  $('prog-big').innerHTML = g
    ? `<div><b>${list.length}</b>${real ? 'scans' : 'sample scans'}</div><div><b>${streak(store.get(KEY.ticks, {}))}</b>day habit streak</div><div><b>${sign}${diff}</b>skin since first</div>`
    : `<div><b>${list.length}</b>${real ? 'scans' : 'sample scans'}</div><div><b>${last}</b>latest score</div><div><b>${sign}${diff}</b>since first</div>`;
  $('rows').innerHTML = list.map(r => `<div class="row">${r.img ? `<img src="${esc(r.img)}" alt="">` : '<div class="ph"></div>'}<div>${esc(fmtDate(r.t))}${r.shape ? `<br><small class="muted">${esc(SHAPES[r.shape])} · skin ${esc(r.skin.score)}</small>` : ''}</div><div class="b"><i class="${real ? '' : 's'}" style="width:${sc(r)}%"></i></div><strong>${sc(r)}</strong></div>`).join('');
  $('prog-hint').textContent = real && list.length === 1 ? (g ? 'Next scan in 2 to 3 months, in the same spot and light.' : 'Scan again in a week or two, in the same spot and light, to see a trend.') : '';
  const ticks = store.get(KEY.ticks, {}), d = new Date(), cells = [];
  d.setDate(d.getDate() - 27);
  for (let i = 0; i < 28; i++) {
    const n = (ticks[localDay(d)] || []).length;
    cells.push(`<div class="${n >= 4 ? 'hi' : ''}${i === 27 ? ' today' : ''}"${n ? ` style="background:rgba(36,51,240,${(0.15 + 0.85 * n / 6).toFixed(2)})"` : ''} title="${esc(fmtDate(d))}: ${n} of 6">${d.getDate()}</div>`);
    d.setDate(d.getDate() + 1);
  }
  $('cal').innerHTML = cells.join('');
  renderTrackProgress();
  const anyData = real || [KEY.ticks, ...Object.values(TRACK_KEYS)].some(k => { try { return localStorage.getItem(k) != null; } catch { return false; } });
  $('del-zone').innerHTML = !anyData ? '' : confirmDel
    ? `<span>Delete all scans, photos, face training, sleep and habit ticks from this device?</span><button type="button" class="primary" id="del-yes">Delete everything</button><button type="button" id="del-no">Keep</button>`
    : `<button type="button" id="del">Delete all my data</button>`;
}
$('del-zone').addEventListener('click', e => {
  const id = e.target.id;
  if (id === 'del') confirmDel = true;
  if (id === 'del-no') confirmDel = false;
  if (id === 'del-yes') {
    confirmDel = false; scans = [];
    try { for (const k of [KEY.scans, KEY.ticks, ...Object.values(TRACK_KEYS)]) localStorage.removeItem(k); } catch {}
    show(sampleRecord()); renderHabits(); renderSleep();
  }
  renderProgress();
});

// ---------- scanning ----------
// Pinned, official sources. The service worker keeps a copy so later scans work offline.
const LIB = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/';
const SRC = { bundle: LIB + 'vision_bundle.mjs', loader: LIB + 'wasm/vision_wasm_internal.js', wasm: LIB + 'wasm/vision_wasm_internal.wasm',
  model: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task' };
const BYTES = { model: 3758596, wasm: 14665716 };
let flP = null;
async function fetchBytes(url, onBytes) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} ${res.status}`);
  if (!res.body) { const b = new Uint8Array(await res.arrayBuffer()); onBytes(b.length); return b; }
  const rd = res.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onBytes(n); }
  const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
function landmarker() {
  if (flP) return flP;
  const got = { model: 0, wasm: 0 }, total = BYTES.model + BYTES.wasm;
  const tick = () => progress((got.model + got.wasm) / total, `Loading face model… ${((got.model + got.wasm) / 1048576).toFixed(1)} of ${(total / 1048576).toFixed(1)} MB`);
  flP = (async () => {
    const [{ FaceLandmarker }, model, wasm] = await Promise.all([
      import(SRC.bundle),
      fetchBytes(SRC.model, n => { got.model = n; tick(); }),
      fetchBytes(SRC.wasm, n => { got.wasm = n; tick(); }),
    ]);
    const opts = { baseOptions: { modelAssetBuffer: model, delegate: 'CPU' }, runningMode: 'IMAGE', numFaces: 1, outputFaceBlendshapes: true };
    // Hand the engine the bytes already downloaded (with progress) instead of letting it fetch them again.
    const wasmUrl = SRC.wasm, realFetch = window.fetch;
    window.fetch = function (input, init) {
      const u = typeof input === 'string' ? input : input?.url;
      if (u && new URL(u, document.baseURI).href === wasmUrl) return Promise.resolve(new Response(wasm, { headers: { 'Content-Type': 'application/wasm' } }));
      return realFetch.call(this, input, init);
    };
    try { return await FaceLandmarker.createFromOptions({ wasmLoaderPath: SRC.loader, wasmBinaryPath: wasmUrl }, opts); }
    finally { window.fetch = realFetch; }
  })();
  flP.catch(() => { flP = null; });
  return flP;
}
function progress(f, text) {
  $('bar').hidden = f == null; if (f != null) $('bar').firstElementChild.style.width = `${Math.round(f * 100)}%`;
  if (text != null) $('status').textContent = text;
}
async function loadImage(file) {
  let src;
  try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch {
    const url = URL.createObjectURL(file); src = new Image(); src.src = url;
    try { await src.decode(); } finally { URL.revokeObjectURL(url); }
  }
  const w = src.width || src.naturalWidth, h = src.height || src.naturalHeight, k = Math.min(1, 1600 / Math.max(w, h));
  const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return c;
}
function fail(msg) { const e = new Error(msg); e.user = true; return e; }

async function scan(file) {
  if (!file) return;
  $('stage').classList.add('busy'); $('b-cam').disabled = $('b-up').disabled = true;
  progress(null, 'Reading photo…');
  try {
    const img = await loadImage(file);
    // Show the photo (cover-cropped to the stage) while the model works.
    const pc = document.createElement('canvas'); pc.width = 400; pc.height = 500;
    const ck = Math.max(400 / img.width, 500 / img.height);
    pc.getContext('2d').drawImage(img, (400 - img.width * ck) / 2, (500 - img.height * ck) / 2, img.width * ck, img.height * ck);
    view = { img: pc, cw: 400, ch: 500, pts: [] }; drawStage();
    const fl = await landmarker();
    progress(null, 'Mapping 478 points…');
    await new Promise(r => setTimeout(r, 30));
    const res = fl.detect(img);
    if (!res.faceLandmarks?.length) throw fail('No face found. Try a front-facing photo in good light, with the whole face in frame.');
    const W = img.width, H = img.height;
    const pts = res.faceLandmarks[0].map(q => [q.x * W, q.y * H, q.z * W]);
    const r = analyze(pts);
    const P = pts.map(p => [p[0], p[1]]), fw = dist(P[234], P[454]);
    const skin = skinRead(img, P, fw);
    const bs = Object.fromEntries((res.faceBlendshapes?.[0]?.categories || []).map(c => [c.categoryName, c.score]));
    const smile = ((bs.mouthSmileLeft || 0) + (bs.mouthSmileRight || 0)) / 2;
    const crop = cropBox(P, img);
    // Smaller copy for history.
    const sw = 320, sh = 400, sk = sw / crop.cw, sc = document.createElement('canvas'); sc.width = sw; sc.height = sh;
    sc.getContext('2d').drawImage(crop.canvas, 0, 0, sw, sh);
    const rec = { id: String(Date.now()), t: Date.now(), m: r.m, shape: r.shape, pose: r.pose,
      expr: smile > 0.45 || r.mouthGap > 0.06 || (bs.jawOpen || 0) > 0.3, fw,
      skin: { score: skin.score, light: Math.round(skin.light) },
      cw: sw, ch: sh, pts: crop.pts.slice(0, 478).map(([x, y]) => [Math.round(x * sk * 10) / 10, Math.round(y * sk * 10) / 10]),
      img: sc.toDataURL('image/jpeg', 0.78) };
    scans.push(rec);
    while (scans.length > 40) scans.shift();
    while (!store.set(KEY.scans, scans) && scans.some(s => s.img)) { const o = scans.find(s => s.img); delete o.img; }
    show({ ...rec, cw: crop.cw, ch: crop.ch, pts: crop.pts }, crop.canvas);
    cur = rec;
    renderProgress();
    progress(null, '');
  } catch (e) {
    progress(null, e.user ? e.message : navigator.onLine === false && !flP ? 'The first scan needs internet to download the face model (about 18 MB, once).' : `Couldn't scan this photo (${e.message || e}). Try another one.`);
    if (!view?.pts?.length) show(cur || sampleRecord());
  } finally {
    $('stage').classList.remove('busy'); $('b-cam').disabled = $('b-up').disabled = false;
    $('bar').hidden = true;
  }
}
for (const [b, f] of [['b-cam', 'f-cam'], ['b-up', 'f-up']]) {
  $(b).addEventListener('click', () => { landmarker().catch(() => {}); $(f).click(); });
  $(f).addEventListener('change', e => { const file = e.target.files[0]; e.target.value = ''; scan(file); });
}

// ---------- settings ----------
$('opt-grow').checked = growing();
$('opt-grow').addEventListener('change', e => { store.set(KEY.grow, e.target.checked); show(cur); renderProgress(); });

// ---------- routing & start ----------
const VIEWS = ['scan', 'plan', 'train', 'progress', 'how'];
function route() {
  const v = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'scan';
  for (const x of VIEWS) $('v-' + x).hidden = x !== v;
  document.querySelectorAll('nav a').forEach(a => a.dataset.v === v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (v === 'progress') renderProgress();
  if (v === 'train') renderTrain();
  if (v === 'plan') { renderHabits(); renderSleep(); }
  if (v === 'scan') requestAnimationFrame(drawStage);
}
addEventListener('hashchange', () => { route(); scrollTo(0, 0); });

initTrack({ tick: tickHabit });
show(scans.length ? scans[scans.length - 1] : sampleRecord());
renderHabits(); renderProgress(); route();
// Ask the browser to keep saved scans even when storage runs low, and cache the app for offline use.
navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
