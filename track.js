// Face training routine and sleep log, with their progress charts. Everything is saved on this device only.
import { openPlayer, initPlayer, demoSVG, PLAY_ICON } from './move.js';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
};
const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
// train.v1 held the earlier full-body workouts; listed so "Delete all my data" clears it too.
export const TRACK_KEYS = { face:'glowmetry.face.v1', sleep:'glowmetry.sleep.v1', train:'glowmetry.train.v1' };

// Daily face routine. dose: [level 1, level 2, level 3]. Honest "why" for each: none of these change bone.
const FACE = [
  { id:'tuck', name:'Chin tucks', dose:['10 × 3 s hold', '12 × 5 s hold', '15 × 8 s hold'], plan:[[10,3],[12,5],[15,8]],
    how:'Sit or stand tall. Glide your head straight back, like making a double chin, with your eyes level. Hold, then relax.',
    why:'Strengthens the neck muscles that hold your head back over your shoulders, which shows a cleaner jaw and neck line, especially from the side.' },
  { id:'wall', name:'Wall head hold', dose:['2 × 20 s', '2 × 30 s', '2 × 45 s'], plan:[[2,20],[2,30],[2,45]],
    how:'Heels a few centimetres from a wall. Back and the back of your head touch it, chin level, not up. Breathe normally.',
    why:'Teaches what upright posture feels like, so it becomes your normal.' },
  { id:'tongue', name:'Tongue posture', dose:['1 min', '2 min', '3 min'], plan:[60,120,180],
    how:'Lips closed, teeth lightly together or just apart. Rest your whole tongue gently on the roof of your mouth, tip just behind your front teeth. Breathe through your nose. No pushing.',
    why:'This is the normal resting position: lips closed, jaw relaxed. It won\'t reshape bone, and pressing hard only strains the jaw.' },
  { id:'nose', name:'Nose breathing', dose:['2 min', '3 min', '4 min'], plan:[120,180,240],
    how:'Lips closed. Breathe in through your nose for 4 seconds, out for 6.',
    why:'Mouth breathing leaves the lips apart and the jaw hanging in photos. If your nose is often blocked, ask a parent about a doctor: allergies are common and treatable.' },
  { id:'cheek', name:'Cheek lifts', dose:['10 × 3 s', '12 × 5 s', '15 × 5 s'], plan:[[10,3],[12,5],[15,5]],
    how:'Smile with your lips closed and lift your cheeks up toward your eyes. Hold, then relax.',
    why:'Works the smile muscles for a fuller, more natural smile.' },
  { id:'smile', name:'Eye smile', dose:['5 reps', '8 reps', '10 reps'], plan:[[5,3],[8,3],[10,3]],
    how:'Use the front camera. Relax your mouth and slightly lift your lower eyelids, as if something just made you laugh. Hold 3 seconds.',
    why:'The confident look in photos comes from the eyes. It\'s a photo skill, and practice works.' },
  { id:'jaw', name:'Jaw release', dose:['30 s', '45 s', '60 s'], plan:[30,45,60],
    how:'Find the muscle at the back of your jaw (it bulges when you clench). Rub it in small circles with your fingertips and let your jaw hang loose.',
    why:'A clenched jaw makes the face look tense. A relaxed one looks calmer and more confident.' },
  { id:'neck', name:'Neck stretch', dose:['20 s each side', '30 s each side', '30 s each side'], plan:[20,30,30],
    how:'Sit tall and drop one ear toward your shoulder while the other shoulder stays down. Gentle, never forced.',
    why:'Loosens the neck so your head sits upright without effort.' },
  { id:'depuff', name:'Morning de-puff', dose:['1 min', '1 min', '1 min'], plan:[60,60,60],
    how:'Splash your face with cold water. Then, with clean hands and a little moisturiser, sweep from the middle of your face out to your ears and down your neck.',
    why:'Moves fluid that collects overnight, so the face looks less puffy for a while. Enough sleep and less salty food help most.' },
];
const NEED = 7;                 // ticks for a day to count
const LEVELS = [0, 10, 25];     // complete days needed for levels 1, 2, 3

let hooks = { tick() {} };
const log = () => store.get(TRACK_KEYS.face, {});
const fullDays = L => Object.keys(L).filter(k => (L[k] || []).length >= NEED).sort();
const levelOf = n => n >= LEVELS[2] ? 2 : n >= LEVELS[1] ? 1 : 0;
function weekStart(d) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; }
function dayStreak(days) {
  const set = new Set(days), d = new Date(); let n = 0;
  if (!set.has(localDay(d))) d.setDate(d.getDate() - 1);
  while (set.has(localDay(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

export function renderTrain() {
  const L = log(), today = L[localDay()] || [], full = fullDays(L), lv = levelOf(full.length);
  const ws = localDay(weekStart(new Date()));
  $('train-big').innerHTML = `<div><b>${full.filter(k => k >= ws).length}/7</b>days this week</div><div><b>${dayStreak(full)}</b>day streak</div><div><b>${lv + 1}</b>level</div>`;
  $('lvl-note').textContent = lv < 2
    ? `Level ${lv + 1}. Holds get longer at level ${lv + 2}, after ${LEVELS[lv + 1]} complete days (${LEVELS[lv + 1] - full.length} to go).`
    : 'Level 3, the top level. Keep the streak going.';
  $('face-count').textContent = `${today.length}/${FACE.length}`;
  $('face-list').innerHTML = FACE.map(f => `<div class="frow"><label class="habit"><input type="checkbox" id="f-${f.id}" data-f="${f.id}"${today.includes(f.id) ? ' checked' : ''}><span>${esc(f.name)}<small>${esc(f.dose[lv])}</small></span></label><button type="button" class="pl" data-play="${f.id}" aria-label="Play ${esc(f.name.toLowerCase())} demo">${PLAY_ICON}</button></div>`).join('');
  $('face-how').innerHTML = FACE.map(f => `<section><button type="button" class="demo" data-play="${f.id}" aria-label="Play ${esc(f.name.toLowerCase())} demo">${demoSVG(f.id)}<span class="demo-play">${PLAY_ICON}Play</span></button><p class="kicker">${esc(f.dose[lv])}</p><h3>${esc(f.name)}</h3><p>${esc(f.how)}</p><p class="muted">${esc(f.why)}</p></section>`).join('');
}

export function renderSleep() {
  const v = store.get(TRACK_KEYS.sleep, {})[localDay()];
  $('sl-v').textContent = v == null ? '–' : `${v} h`;
}
function bumpSleep(d) {
  const s = store.get(TRACK_KEYS.sleep, {}), k = localDay();
  s[k] = Math.min(13, Math.max(3, (s[k] ?? 8 - d) + d));
  store.set(TRACK_KEYS.sleep, s); renderSleep();
}

function vbars(items, max, target) {
  return `<div class="vb">${items.map(i => `<div class="vbc"><span class="vbv">${i.v ?? ''}</span><div class="vbt"><i style="height:${i.v ? Math.max(4, Math.min(100, i.v / max * 100)).toFixed(0) : 0}%"${target != null && i.v >= target ? ' class="hit"' : ''}></i></div><span class="vbl">${esc(i.label)}</span></div>`).join('')}</div>`;
}

export function renderTrackProgress() {
  const L = log(), full = new Set(fullDays(L)), ws = weekStart(new Date()), weeks = [];
  for (let i = 7; i >= 0; i--) {
    const a = new Date(ws); a.setDate(a.getDate() - 7 * i);
    let n = 0; for (let j = 0; j < 7; j++) { const d = new Date(a); d.setDate(d.getDate() + j); if (full.has(localDay(d))) n++; }
    weeks.push({ label: a.toLocaleDateString(undefined, { month:'numeric', day:'numeric' }), v: n });
  }
  const counts = {}; for (const f of FACE) counts[f.id] = 0;
  for (let i = 0; i < 28; i++) { const d = new Date(); d.setDate(d.getDate() - i); for (const id of L[localDay(d)] || []) if (id in counts) counts[id]++; }
  const sl = store.get(TRACK_KEYS.sleep, {}), nights = [];
  for (let i = 9; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); nights.push({ label: String(d.getDate()), v: sl[localDay(d)] ?? null }); }
  const logged = nights.filter(n => n.v != null);
  const avg = logged.length ? (logged.reduce((s, n) => s + n.v, 0) / logged.length).toFixed(1) : null;
  $('track-prog').innerHTML = `
    <section><h3>Face training days per week</h3><p class="muted">A day counts at ${NEED} of ${FACE.length}. Goal: 5 or more. Weeks start on Monday.</p>${vbars(weeks, 7, 5)}</section>
    <section><h3>Each exercise, last 28 days</h3><p class="muted">Days each one was ticked.</p>${FACE.map(f => `<div class="hb"><span>${esc(f.name)}</span><div class="b"><i style="width:${(counts[f.id] / 28 * 100).toFixed(0)}%"></i></div><b>${counts[f.id]}</b></div>`).join('')}</section>
    <section><h3>Sleep, last 10 nights</h3><p class="muted">${avg ? `Average ${avg} hours. Goal: 8 to 10.` : 'Log sleep on the Plan tab each morning.'}</p>${vbars(nights, 12, 8)}</section>`;
}

function setFace(id, on) {
  const L = log(), k = localDay(), set = new Set(L[k] || []);
  on ? set.add(id) : set.delete(id);
  L[k] = [...set]; store.set(TRACK_KEYS.face, L);
  if (set.size >= NEED) hooks.tick('posture');
  renderTrain();
}

export function initTrack(h) {
  hooks = h;
  initPlayer();
  $('face-list').addEventListener('change', e => {
    const id = e.target.dataset.f; if (!id) return;
    setFace(id, e.target.checked);
    $('f-' + id)?.focus();
  });
  $('v-train').addEventListener('click', e => {
    const b = e.target.closest('[data-play]'); if (!b) return;
    const f = FACE.find(x => x.id === b.dataset.play); if (!f) return;
    const lv = levelOf(fullDays(log()).length), opener = b.dataset.play;
    openPlayer({ ...f, dose: f.dose[lv] }, lv, {
      ticked: () => (log()[localDay()] || []).includes(f.id),
      onTick: () => setFace(f.id, true),
      opener,
    });
  });
  $('sl-m').addEventListener('click', () => bumpSleep(-0.5));
  $('sl-p').addEventListener('click', () => bumpSleep(0.5));
  renderSleep();
}
