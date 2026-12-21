// Feature by feature: every part of the face, each on a crop of his own photo, with what the scan saw and what to do.
// Honest about what's set by bone and growth; actions are only things that are safe at his age.
import { BY_ID, fmtVal, place } from './metrics.js';
import { browWords, hairWords, detailFor, stillFor, ensureFeatures } from './studio.js';
import { cropUpright } from './features.js';
import { putScan } from './db.js';
import { CUTS } from './advice.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const r1 = v => Math.round(v * 10) / 10;
const met = (scan, id) => {
  const m = scan.metrics?.[id], c = BY_ID[id];
  if (!m || !c) return null;
  const weak = c.side && !scan.quality?.sideOK;
  return `${c.name}: <b>${fmtVal(c, m.v)}</b> (${weak ? 'rough: needs side views' : esc(place(c, m.v).word || 'measured')})`;
};

// ids: landmarks to frame in the thumbnail; m: margin (mm); up: extra room above (mm)
const FEATS = [
  { id: 'brows', name: 'Eyebrows', ids: [70, 300, 46, 276, 107, 336, 105, 334, 159, 386], m: 6, up: 4 },
  { id: 'eyes', name: 'Eyes & under-eyes', ids: [33, 133, 263, 362, 159, 386, 145, 374, 117, 346], m: 5 },
  { id: 'nose', name: 'Nose', ids: [6, 129, 358, 2, 98, 327, 4, 1], m: 6 },
  { id: 'lip', name: 'Upper lip & facial hair', ids: [61, 291, 2, 98, 327, 0, 17, 152], m: 6 },
  { id: 'lips', name: 'Lips & mouth', ids: [61, 291, 0, 17, 37, 267, 84, 314], m: 6 },
  { id: 'skin', name: 'Skin', ids: [10, 152, 234, 454], m: 3, wide: true },
  { id: 'jaw', name: 'Jaw & chin', ids: [172, 397, 152, 58, 288, 136, 365, 17], m: 6, wide: true },
  { id: 'fore', name: 'Forehead & hairline', ids: [10, 67, 297, 109, 338, 151, 70, 300], m: 6, up: 22, wide: true },
  { id: 'smile', name: 'Smile & teeth', still: 'smile' },
  { id: 'hair', name: 'Hair' },
  { id: 'neck', name: 'Neck & posture' },
];

function content(id, scan, a, plan) {
  const f = scan.features || {}, sk = scan.skin, hair = scan.hair, sm = scan.smile, post = scan.posture;
  const see = [], doit = []; let btn = null, link = null;
  switch (id) {
    case 'brows': {
      const w = browWords(f.brows, a);
      if (w.length) for (const [k, v] of w.slice(0, 4)) see.push(`${esc(k)}: <b>${esc(v)}</b>`); else see.push('Open the guide to read your brows.');
      const b = f.brows;
      if (!b || b.fullWord !== 'full') doit.push('Grow them for 3–4 months: no plucking, no shaving the edges.');
      doit.push('Brush up every morning; clear or tinted gel to hold them.');
      if (b?.uniWord && b.uniWord !== 'clear') doit.push('Clean only the shaded box between them (razor with a guard, or tweezers).');
      else doit.push('Nothing to remove between them. Snip only extra-long tips.');
      btn = ['brows', 'Open the brow guide'];
      break;
    }
    case 'eyes': {
      for (const k of ['tilt', 'eye_open', 'esr']) { const t = met(scan, k); if (t) see.push(t); }
      if (sk?.dark != null) see.push(`Under-eye darkness: <b>${r1(sk.dark)}</b> brightness points darker than your cheeks${sk.dark > 6 ? ' (noticeable)' : ' (mild)'}`);
      doit.push('Sleep 9 hours, same bedtime every night: the biggest change for tired-looking eyes.');
      if (sk?.dark > 6 || a.circles === 'often' || a.allergy === 'often' || a.allergy === 'season') doit.push('Blocked nose or itchy eyes? Hay-fever treatment (ask a pharmacist) clears "allergic shiners".');
      doit.push('Morning puffiness: cold water or a cold spoon for 1 minute.');
      doit.push('In photos, the "squinch": raise your lower lids a tiny bit. Eye shape itself is set by bone.');
      if (a.glasses === 'squint') doit.push('You squint at the board: get an eye test.');
      break;
    }
    case 'nose': {
      for (const k of ['nose_w', 'nose_len']) { const t = met(scan, k); if (t) see.push(t); }
      if (sk?.zones?.nose) see.push(`Shine on the nose: <b>${r1(sk.zones.nose.shine)}%</b>${sk.zones.nose.shine > 4 ? ' (oily)' : ''}`);
      if (a.blackheads === 'yes' || a.blackheads === 'bit') see.push('You said: blackheads on your nose');
      doit.push('Blackheads: salicylic acid 2% on the nose 2–3 times a week. No squeezing.');
      doit.push('Front cameras up close make noses look up to 30% bigger: use the back camera from 1.5–2 m.');
      doit.push('Your nose keeps growing and changing until about 17–18. Leave its shape alone: no taping, no "nose shaping" gadgets.');
      break;
    }
    case 'lip': {
      const w = hairWords(f, a);
      if (w.length) for (const [k, v] of w) see.push(`${esc(k)}: <b>${esc(v)}</b>`); else see.push('Open the guide to read your upper lip.');
      if (f.lip?.word === 'clear' && a.facial_hair !== 'fuzz') doit.push('Nothing to shave yet. When fuzz shows, a face trimmer is the easiest start.');
      else doit.push('A face trimmer (easiest) or a razor with gel: the guide shows exactly where and which way, on your own photo.');
      doit.push('Shaving doesn\'t make it grow back thicker or darker.');
      doit.push('First time: ask a parent or an older brother or sister to watch.');
      btn = ['shave', 'Open the shave guide'];
      break;
    }
    case 'lips': {
      for (const k of ['lip_full', 'lip_ratio', 'corners']) { const t = met(scan, k); if (t) see.push(t); }
      doit.push('Lip balm with SPF in the day, petroleum jelly at night. Don\'t lick or bite them.');
      if (scan.metrics?.corners?.v < -3.5 || scan.resting?.frown > 0.25) doit.push('Your corners sit low at rest: practise the relaxed "almost smile" (lips together, tiny lift).');
      doit.push('Lip shape is set by growth. Fillers and "lip plumping" aren\'t for teens.');
      break;
    }
    case 'skin': {
      if (sk) {
        see.push(`Clarity: <b>${Math.round(sk.clarity)}/100</b>`);
        see.push(`Red spots picked up: <b>${Math.round(sk.spots)}</b>`);
        see.push(`Shine, T-zone / cheeks: <b>${r1(sk.shineT)}% / ${r1(sk.shineC)}%</b>`);
        see.push(`Cheek redness: <b>${r1(sk.redness)}</b>${sk.redness > 6 ? ' (on the red side)' : ''}`);
      } else see.push('No skin read in this scan.');
      doit.push('Morning: gentle wash, moisturiser, SPF 30+. Night: wash, treatment if you need it, moisturiser.');
      doit.push('Hands off. Picking turns a 3-day spot into a 3-month mark.');
      link = ['#p-skin', 'Your full skin routine'];
      break;
    }
    case 'jaw': {
      for (const k of ['jaw_cheek', 'chin_h', 'gonial']) { const t = met(scan, k); if (t) see.push(t); }
      if (post?.fha != null) see.push(`Head-forward angle: <b>${Math.round(post.fha)}°</b> (${esc(post.grade)})`);
      doit.push('Posture: chin tucks and wall holds daily (Train tab). Fastest visible change to the jaw-neck line.');
      doit.push('A stronger neck frames the jaw: the neck program, smooth reps only.');
      doit.push('Eat enough and sleep 9 hours: your jaw grows a lot until about 18–20.');
      doit.push('Skip forceful mewing, gum "workouts", jaw trainers and bone smashing.');
      break;
    }
    case 'fore': {
      const tu = scan.metrics?.thirds_um;
      if (tu) see.push(`Forehead height: <b>${r1(tu.v)}×</b> the middle third (${tu.v > 1.12 ? 'on the tall side' : tu.v < 0.9 ? 'on the short side' : 'balanced'})`);
      if (hair?.covered != null) see.push(`Fringe covering the forehead: <b>${Math.round(hair.covered * 100)}%</b>`);
      if (sk?.zones?.forehead) see.push(`Forehead shine: <b>${r1(sk.zones.forehead.shine)}%</b>`);
      const cut = plan?.cut?.main ? CUTS[plan.cut.main] : null;
      if (cut) doit.push(`Your cut: ${cut.name.toLowerCase()} (${esc(cut.short)}).`);
      doit.push('Spots along the hairline: keep hair products off your forehead and wash your fringe daily.');
      doit.push('A hairline that moves back slightly in your teens is normal "maturing", not balding.');
      link = ['#p-hair', 'Your haircut and how to ask for it'];
      break;
    }
    case 'smile': {
      if (sm) {
        see.push(`Mouth widens by <b>${Math.round(sm.widthGain)}%</b>, corners lift <b>${r1(Math.max(0, sm.lift))} mm</b>`);
        see.push(Math.abs(sm.liftDiff) < 0.6 ? 'Left and right lift: <b>even</b>' : `<b>${sm.liftDiff > 0 ? 'Left' : 'Right'}</b> side lifts ${r1(Math.abs(sm.liftDiff))} mm more`);
        see.push(`Eyes join in: <b>${sm.eyeSquint > 10 ? 'yes' : 'a little'}</b>`);
      } else see.push('The smile step was skipped.');
      doit.push('Brush 2 minutes twice a day, floss, water instead of sugary drinks.');
      doit.push('Crowded or sticking-out teeth: an orthodontist check now (your age is the best time).');
      doit.push('Whitening strips and gels: not until your dentist says so.');
      link = ['#p-smile', 'Smile & teeth in your plan'];
      break;
    }
    case 'hair': {
      if (hair?.colorName) see.push(`Colour: <b>${esc(hair.colorName)}</b>`);
      if (scan.shape?.shape) see.push(`Face shape: <b>${esc(scan.shape.shape)}</b>`);
      const cut = plan?.cut?.main ? CUTS[plan.cut.main] : null, alt = plan?.cut?.alt ? CUTS[plan.cut.alt] : null;
      if (cut) see.push(`Best cut: <b>${esc(cut.name)}</b>${alt ? `, or ${esc(alt.name.toLowerCase())}` : ''}`);
      doit.push('60 seconds with a hair dryer is the biggest styling upgrade.');
      doit.push('A cut every 4–6 weeks keeps the shape.');
      doit.push('No dye or bleach for now.');
      link = ['#p-hair', 'Exactly what to ask the barber'];
      break;
    }
    case 'neck': {
      if (post?.fha != null) see.push(`Head-forward angle: <b>${Math.round(post.fha)}°</b> (${esc(post.grade)}; under 12° is good)`);
      else see.push('No posture photo yet: add one in Train → Tests.');
      doit.push('Daily face & posture routine (10 minutes), plus the neck program, in the Train tab.');
      doit.push('Screens at eye level. Shoulders back and down.');
      doit.push('Bodyweight and hand resistance only: no weights on the head, stop on pain.');
      break;
    }
  }
  return { see, doit, btn, link };
}

export function atlasHtml(scan, a = {}, plan = null) {
  return `<div class="atlas">${FEATS.map(F => {
    const c = content(F.id, scan, a, plan);
    const thumb = F.ids || (F.still && scan.stills?.[F.still]) ? `<div class="at-ph"><canvas data-thumb="${F.id}" aria-hidden="true"></canvas></div>` : '';
    return `<details class="at" id="f-${F.id}"><summary>${thumb}<span><b>${esc(F.name)}</b><small>${c.see[0] ? c.see[0].replace(/<[^>]+>/g, '') : ''}</small></span></summary>
<div class="at-in"><h4>What your scan sees</h4><ul>${c.see.map(x => `<li>${x}</li>`).join('')}</ul><h4>What to do</h4><ul class="at-do">${c.doit.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
${c.btn ? `<button class="primary at-btn" data-guide="${c.btn[0]}">${esc(c.btn[1])}</button>` : ''}${c.link ? `<p><a href="${c.link[0]}" class="at-link">${esc(c.link[1])} →</a></p>` : ''}</div></details>`;
  }).join('')}</div>`;
}

// Draw the thumbnails (and read brows/facial hair for older scans first). Returns true if the reads changed.
export async function mountAtlas(el, scan, { getBlob }) {
  let changed = false;
  if (scan.features?.v !== 1) { try { changed = !!(await ensureFeatures(scan)); } catch {} }
  // close-ups for the small features; the whole-face ones from the straight-on photo (a close-up can cut them off)
  let d = null, wide = null;
  try { d = await detailFor(scan); } catch {}
  try { wide = d && d.key === 'front' ? d : await stillFor(scan, 'front'); } catch {}
  if (d?.fresh || wide?.fresh) putScan(scan).catch(() => {});   // keep the landmarks found just now
  for (const F of FEATS) {
    const src = F.wide ? wide || d : d;
    if (!F.ids || !src) continue;
    const cv = el.querySelector(`[data-thumb="${F.id}"]`); if (!cv) continue;
    try { const t = cropUpright(src.canvas, src.P, F.ids, { m: F.m, up: F.up || 0, size: 240 }); cv.width = t.width; cv.height = t.height; cv.getContext('2d').drawImage(t, 0, 0); } catch {}
  }
  const sm = el.querySelector('[data-thumb="smile"]');
  if (sm && scan.stills?.smile) {
    const b = await getBlob(`${scan.id}:smile`).catch(() => null);
    if (b) { const bmp = await createImageBitmap(b); const k = 240 / Math.max(bmp.width, bmp.height); sm.width = Math.round(bmp.width * k); sm.height = Math.round(bmp.height * k); const g = sm.getContext('2d'); g.translate(sm.width, 0); g.scale(-1, 1); g.drawImage(bmp, 0, 0, sm.width, sm.height); }
  }
  return changed;
}
