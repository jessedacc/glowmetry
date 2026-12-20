// The questions after a scan. Runs on the phone (no internet, no AI service): it adapts to the scan and to earlier answers.
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const has = (a, v) => Array.isArray(a) && a.includes(v);
const DAYS = [['1', 'Mon'], ['2', 'Tue'], ['3', 'Wed'], ['4', 'Thu'], ['5', 'Fri'], ['6', 'Sat'], ['0', 'Sun']];

export const SECTIONS = [
  ['you', 'You & your goals'], ['hair', 'Hair'], ['skin', 'Skin'], ['eyes', 'Eyes & brows'], ['smile', 'Smile & teeth'],
  ['neck', 'Neck, jaw & training'], ['life', 'Sleep & lifestyle'], ['style', 'Style & grooming'], ['photos', 'Photos & confidence'],
];

const r1 = v => Math.round(v * 10) / 10;
// Scan facts the coach mentions (only when they were measured).
function facts(scan) {
  const f = {}, m = scan?.metrics || {};
  const v = k => m[k]?.v;
  f.shape = scan?.shape?.shape;
  f.skin = scan?.skin;
  f.hair = scan?.hair;
  f.smile = scan?.smile;
  f.tilt = v('tilt'); f.corners = v('corners'); f.convex = v('convexity'); f.sideOK = scan?.quality?.sideOK;
  return f;
}

// type: one | many | days | num. opts: [value, label]. when(ctx) decides if it is asked. say(ctx) is the coach's lead-in.
export const QUESTIONS = [
  // ---------- you ----------
  { id: 'age', sec: 'you', type: 'one', q: 'First, how old are you?', opts: [['12', '12'], ['13', '13'], ['14', '14'], ['15', '15'], ['16', '16'], ['17', '17'], ['18', '18+']],
    say: c => c.scan ? `Scan done: ${c.scan.quality.frames} frames from ${c.scan.quality.yawL > 20 && c.scan.quality.yawR > 20 ? 'every angle' : 'the front'}. Now I need to know you a bit, so the plan fits your life. Tap an answer, or skip anything.` : 'A few questions so the plan fits your life. Tap an answer, or skip anything.' },
  { id: 'goals', sec: 'you', type: 'many', q: 'What do you most want to improve? Pick as many as you like.',
    opts: [['jaw', 'Jawline & face shape'], ['skin', 'Clear skin'], ['hair', 'Hair'], ['neck', 'Posture & neck'], ['smile', 'Smile & teeth'], ['eyes', 'Tired-looking eyes'], ['style', 'Style & clothes'], ['photos', 'How I look in photos'], ['body', 'Body & fitness'], ['conf', 'Confidence']] },
  { id: 'time', sec: 'you', type: 'one', q: 'How much time can you give this on a normal day?', opts: [['10', 'About 10 min'], ['20', '20 min'], ['30', '30 min'], ['45', '45+ min']] },
  { id: 'parent', sec: 'you', type: 'one', q: 'Is there a parent or guardian who can help with things like a dentist, a doctor or buying skincare?', opts: [['yes', 'Yes'], ['some', 'Sometimes'], ['no', 'Not really']] },

  // ---------- hair ----------
  { id: 'hair_type', sec: 'hair', type: 'one', q: 'What\'s your hair like when it dries on its own?', opts: [['straight', 'Straight'], ['wavy', 'Wavy'], ['curly', 'Curly'], ['coily', 'Coily / afro']],
    say: c => { const f = facts(c.scan); const bits = []; if (f.shape) bits.push(`your face shape reads as ${f.shape}`); if (f.hair?.colorName) bits.push(`hair colour ${f.hair.colorName}`); return `Hair is the fastest glow-up there is, so let's get it right.${bits.length ? ' From the scan: ' + bits.join(', ') + '.' : ''}`; } },
  { id: 'hair_thick', sec: 'hair', type: 'one', q: 'How thick is it?', opts: [['fine', 'Fine / thin strands'], ['medium', 'Medium'], ['thick', 'Thick / lots of it']] },
  { id: 'hair_len', sec: 'hair', type: 'one', q: 'How long is it right now on top?', opts: [['buzz', 'Buzzed'], ['short', 'Short (under 5 cm)'], ['medium', 'Medium (5–12 cm)'], ['long', 'Long (past the ears)']] },
  { id: 'hair_fringe', sec: 'hair', type: 'one', q: c => c.scan?.hair?.fringe ? 'Your hair covers a lot of your forehead in the scan. Do you usually wear it down like that?' : 'Do you usually wear your hair down over your forehead?', opts: [['yes', 'Yes, mostly'], ['some', 'Sometimes'], ['no', 'No, it\'s off my face']],
    when: c => c.a.hair_len !== 'buzz' },
  { id: 'hair_rules', sec: 'hair', type: 'one', q: 'Any school or family rules about hair?', opts: [['none', 'No rules'], ['short', 'Has to be short / neat'], ['nofade', 'No skin fades or designs'], ['other', 'Something else']] },
  { id: 'hair_vibe', sec: 'hair', type: 'one', q: 'Which look do you like most?', opts: [['clean', 'Clean & short'], ['textured', 'Textured & messy'], ['flow', 'Longer & flowy'], ['curls', 'Natural curls'], ['unsure', 'Not sure, pick for me']] },
  { id: 'hair_issues', sec: 'hair', type: 'many', q: 'Any of these?', opts: [['greasy', 'Gets greasy fast'], ['frizz', 'Dry or frizzy'], ['dandruff', 'Flakes / itchy scalp'], ['cowlick', 'Cowlick that won\'t sit'], ['thin', 'Worried it\'s thinning'], ['none', 'None of these']] },
  { id: 'hair_products', sec: 'hair', type: 'many', q: 'What do you use on it now?', opts: [['none', 'Nothing'], ['shampoo', 'Shampoo'], ['cond', 'Conditioner'], ['clay', 'Clay / paste / wax'], ['gel', 'Gel'], ['salt', 'Sea-salt spray'], ['cream', 'Curl or leave-in cream'], ['dryer', 'Hair dryer']] },
  { id: 'hair_cut', sec: 'hair', type: 'one', q: 'How often do you get it cut?', opts: [['3', 'Every 3–4 weeks'], ['6', 'Every 5–8 weeks'], ['10', 'Every 2–3 months'], ['99', 'Longer than that']] },

  // ---------- skin ----------
  { id: 'skin_type', sec: 'skin', type: 'one', q: 'By the middle of the day, your face is usually…', opts: [['oily', 'Shiny all over'], ['combo', 'Shiny on the forehead and nose only'], ['normal', 'Pretty normal'], ['dry', 'Tight, dry or flaky']],
    say: c => { const s = c.scan?.skin; if (!s) return 'Skin next.'; const bits = [`clarity read ${Math.round(s.clarity)}/100`]; if (s.spots >= 3) bits.push(`${Math.round(s.spots)} small red spots picked up`); if (s.shineT > 4) bits.push('some shine on your forehead and nose'); if (s.dark > 7) bits.push('some darkness under the eyes'); return `Skin next. Your scan: ${bits.join(', ')}. Light changes these reads, so tell me what you see day to day.`; } },
  { id: 'acne', sec: 'skin', type: 'one', q: 'Spots or acne?', opts: [['none', 'Basically none'], ['few', 'A few now and then'], ['regular', 'Regular breakouts'], ['bad', 'Lots, or painful lumps']] },
  { id: 'acne_where', sec: 'skin', type: 'many', q: 'Where do they show up most?', when: c => ['few', 'regular', 'bad'].includes(c.a.acne),
    opts: [['forehead', 'Forehead'], ['nose', 'Nose'], ['cheeks', 'Cheeks'], ['chin', 'Chin & jaw'], ['back', 'Back or chest']] },
  { id: 'blackheads', sec: 'skin', type: 'one', q: 'Blackheads or big-looking pores on your nose?', opts: [['yes', 'Yes'], ['bit', 'A bit'], ['no', 'No']] },
  { id: 'marks', sec: 'skin', type: 'one', q: 'Marks left behind after spots?', when: c => c.a.acne !== 'none', opts: [['red', 'Red or brown marks'], ['dents', 'Small dents / scars'], ['no', 'No']] },
  { id: 'sensitive', sec: 'skin', type: 'one', q: 'Do products ever sting, burn or make your face go red?', opts: [['yes', 'Yes'], ['some', 'Sometimes'], ['no', 'No']] },
  { id: 'routine', sec: 'skin', type: 'many', q: 'What\'s your routine right now?', opts: [['nothing', 'Nothing'], ['wash', 'Face wash'], ['moist', 'Moisturiser'], ['spf', 'Sunscreen'], ['treat', 'Acne treatment'], ['scrub', 'Scrubs'], ['soap', 'Body soap on my face']] },
  { id: 'doctor', sec: 'skin', type: 'one', q: 'Have you seen a doctor about your skin?', when: c => ['regular', 'bad'].includes(c.a.acne) || c.a.marks === 'dents', opts: [['yes', 'Yes, I\'m being treated'], ['before', 'Yes, but not now'], ['no', 'No']] },

  // ---------- eyes & brows ----------
  { id: 'glasses', sec: 'eyes', type: 'one', q: 'Glasses?', opts: [['no', 'No'], ['glasses', 'I wear glasses'], ['contacts', 'Contacts'], ['squint', 'No, but I squint at the board or screen']],
    say: c => { const t = c.scan?.metrics?.tilt?.v; return t != null ? `Eyes: your canthal tilt measured ${t >= 0 ? '+' : '−'}${Math.abs(r1(t))}°, eye openness ${c.scan.metrics.eye_open.v.toFixed(2)}.` : 'Eyes and brows.'; } },
  { id: 'circles', sec: 'eyes', type: 'one', q: 'Dark circles or puffy eyes?', opts: [['often', 'Often'], ['some', 'Sometimes'], ['no', 'Not really']] },
  { id: 'allergy', sec: 'eyes', type: 'one', q: 'Hay fever, a blocked nose or itchy eyes?', opts: [['often', 'Often'], ['season', 'In some seasons'], ['no', 'No']] },
  { id: 'brows', sec: 'eyes', type: 'one', q: 'Your eyebrows:', opts: [['fine', 'They\'re fine'], ['uni', 'Hairy between them'], ['bushy', 'Very bushy or messy'], ['thin', 'Thin or patchy']] },

  // ---------- smile & teeth ----------
  { id: 'braces', sec: 'smile', type: 'one', q: 'Braces?', opts: [['never', 'Never had them'], ['now', 'Wearing them now'], ['done', 'Had them'], ['maybe', 'Dentist said I might need them']],
    say: c => { const s = c.scan?.smile; if (!s) return 'Smile and teeth.'; return `Smile read: it widens your mouth ${Math.round(s.widthGain)}%, corners lift ${r1(Math.max(0, s.lift))} mm${Math.abs(s.liftDiff) > 1 ? `, the ${s.liftDiff > 0 ? 'left' : 'right'} side ${r1(Math.abs(s.liftDiff))} mm more` : ', evenly'}, and your eyes ${s.eyeSquint > 10 ? 'join in' : 'barely change'}.`; } },
  { id: 'teeth', sec: 'smile', type: 'many', q: 'Anything about your teeth?', when: c => c.a.braces !== 'now',
    opts: [['crowded', 'Crowded or crooked'], ['gaps', 'Gaps'], ['overbite', 'Top teeth stick out'], ['underbite', 'Bottom teeth in front'], ['yellow', 'Yellowish'], ['none', 'All good']] },
  { id: 'smile_conf', sec: 'smile', type: 'one', q: 'How do you feel about smiling in photos?', opts: [['love', 'I like my smile'], ['ok', 'It\'s okay'], ['avoid', 'I avoid smiling with teeth']] },
  { id: 'mouth_breath', sec: 'smile', type: 'one', q: 'When you\'re relaxed or asleep, do you breathe through your mouth?', opts: [['often', 'Often (lips apart)'], ['some', 'Sometimes'], ['no', 'No'], ['unsure', 'Not sure']] },
  { id: 'jaw', sec: 'smile', type: 'many', q: 'Any jaw stuff?', opts: [['click', 'Clicking'], ['pain', 'Pain when chewing'], ['clench', 'I clench or grind'], ['headache', 'Headaches'], ['none', 'None']] },

  // ---------- neck & training ----------
  { id: 'neck_pain', sec: 'neck', type: 'one', q: 'Neck pain?', opts: [['no', 'No'], ['stiff', 'Stiff sometimes'], ['often', 'Often, or sharp pain']],
    say: c => `Now the training plan. It's a hard 12-week neck and posture program, so I need to check it's safe for you first.${c.scan?.posture ? ` Your side photo showed a ${Math.round(c.scan.posture.fha)}° head-forward angle.` : ''}` },
  { id: 'injury', sec: 'neck', type: 'many', q: 'Ever had any of these?', opts: [['concussion', 'Concussion'], ['neck', 'Neck or back injury'], ['shoulder', 'Shoulder injury'], ['scoliosis', 'Scoliosis'], ['none', 'None']] },
  { id: 'flags', sec: 'neck', type: 'many', q: 'Do you ever get any of these?', opts: [['dizzy', 'Dizzy when moving my head'], ['tingle', 'Tingling or numb arms or hands'], ['headaches', 'Bad headaches'], ['none', 'None']] },
  { id: 'sports', sec: 'neck', type: 'many', q: 'Sports you do?', opts: [['football', 'American football / rugby'], ['soccer', 'Soccer'], ['basket', 'Basketball'], ['combat', 'Wrestling / martial arts'], ['gym', 'Gym'], ['run', 'Running'], ['swim', 'Swimming'], ['other', 'Other'], ['none', 'None right now']] },
  { id: 'kit', sec: 'neck', type: 'many', q: 'What can you use at home?', opts: [['bed', 'A bed or bench'], ['wall', 'A clear wall'], ['towel', 'A towel'], ['bag', 'A backpack + books'], ['band', 'Resistance band'], ['bar', 'Pull-up bar']], def: () => ['bed', 'wall', 'towel', 'bag'] },
  { id: 'days', sec: 'neck', type: 'days', q: 'Which days work for the neck circuits? About 20 minutes in week 1, building to 30–40 by the end. Pick 3 or 4, ideally with a rest day between.', def: () => ['1', '3', '5'] },
  { id: 'level', sec: 'neck', type: 'one', q: 'How hard do you want it?', opts: [['hard', 'Hard'], ['max', 'As hard as it can safely go'], ['easy', 'Start easier']] },

  // ---------- life ----------
  { id: 'sleep', sec: 'life', type: 'one', q: 'How much sleep do you usually get on school nights?', opts: [['6', 'Under 7 hours'], ['7', '7–8 hours'], ['8', '8–9 hours'], ['9', '9+ hours']],
    say: () => 'Some quick lifestyle ones. These matter more than people think: sleep alone changes skin, eyes and puffiness.' },
  { id: 'phone_bed', sec: 'life', type: 'one', q: 'Phone in bed before sleeping?', opts: [['always', 'Every night'], ['some', 'Sometimes'], ['no', 'No']] },
  { id: 'screens', sec: 'life', type: 'one', q: 'Screen time on a normal day (outside school)?', opts: [['2', 'Under 2 h'], ['4', '2–4 h'], ['6', '4–6 h'], ['8', '6+ h']] },
  { id: 'water', sec: 'life', type: 'one', q: 'Water per day?', opts: [['low', 'Under 4 glasses'], ['mid', '4–6 glasses'], ['high', '6+ glasses']] },
  { id: 'food', sec: 'life', type: 'many', q: 'Which sound like you?', opts: [['nobreak', 'I skip breakfast'], ['junk', 'Lots of junk or sugary drinks'], ['balanced', 'Pretty balanced'], ['picky', 'Picky eater'], ['lowprotein', 'Not much meat, eggs, fish or beans']] },
  { id: 'body', sec: 'life', type: 'one', q: 'Any body goal?', opts: [['muscle', 'Build muscle'], ['fat', 'Lose some fat'], ['tall', 'Get taller'], ['same', 'Happy as I am'], ['unsure', 'Not sure']] },

  // ---------- style ----------
  { id: 'facial_hair', sec: 'style', type: 'one', q: 'Facial hair?', opts: [['none', 'None yet'], ['fuzz', 'Fuzz on my upper lip'], ['patchy', 'Some hairs on chin / jaw'], ['shave', 'I already shave']],
    say: c => { const t = c.scan?.skin?.tone; return t ? `Style and grooming. Your skin tone reads ${t.name} with ${t.under} undertones; I'll use that for colours.` : 'Style and grooming.'; } },
  { id: 'veins', sec: 'style', type: 'one', q: 'In daylight, the veins on the inside of your wrist look…', opts: [['green', 'Greenish'], ['blue', 'Blue or purple'], ['both', 'A mix / can\'t tell']] },
  { id: 'clothes', sec: 'style', type: 'one', q: 'Your clothes usually fit…', opts: [['baggy', 'Big and baggy'], ['good', 'Pretty well'], ['tight', 'A bit tight'], ['dontcare', 'Never thought about it']] },
  { id: 'style_vibe', sec: 'style', type: 'one', q: 'Your style is closest to…', opts: [['street', 'Streetwear'], ['sporty', 'Sporty'], ['clean', 'Clean / smart casual'], ['skate', 'Skate / relaxed'], ['none', 'Whatever is clean']] },
  { id: 'deo', sec: 'style', type: 'one', q: 'Deodorant?', opts: [['daily', 'Every day'], ['some', 'Sometimes'], ['no', 'Not yet']] },

  // ---------- photos & confidence ----------
  { id: 'best_side', sec: 'photos', type: 'one', q: 'Which side of your face do you think looks better?', opts: [['left', 'My left'], ['right', 'My right'], ['unsure', 'No idea']],
    say: () => 'Last few.' },
  { id: 'selfie', sec: 'photos', type: 'one', q: 'Most photos of you are…', opts: [['front', 'Selfies with the front camera'], ['others', 'Taken by friends'], ['few', 'Hardly any']] },
  { id: 'mirror', sec: 'photos', type: 'one', q: 'Roughly how much time a day do you spend checking how you look?', opts: [['low', 'Under 15 min'], ['mid', '15–60 min'], ['high', 'Over an hour']] },
  { id: 'feel', sec: 'photos', type: 'one', q: 'Lately, how do you feel about your looks?', opts: [['good', 'Pretty good'], ['mixed', 'Up and down'], ['down', 'Pretty down']] },
];
const BY = Object.fromEntries(QUESTIONS.map(q => [q.id, q]));

// Short replies after some answers, so it feels like a conversation and you know it was heard.
function reply(id, v) {
  switch (id) {
    case 'age': return +v < 18 ? 'Got it. Your face will still change a lot in the next few years, so I\'ll focus on what you control and track your growth.' : null;
    case 'hair_vibe': return v === 'unsure' ? 'No problem. I\'ll pick the cut that suits your face shape best.' : null;
    case 'acne': return v === 'bad' ? 'That\'s worth a doctor visit. Prescription treatments work much better than shop products for that, and treating early prevents scars.' : v === 'regular' ? 'Regular breakouts respond well to the right two products. I\'ll keep it simple.' : null;
    case 'sensitive': return v === 'yes' ? 'I\'ll keep everything fragrance-free and gentle, and start treatments slowly.' : null;
    case 'mouth_breath': return v === 'often' ? 'Worth mentioning to a doctor or dentist: a blocked nose at your age can affect how the face grows. Nose breathing is in your daily routine too.' : null;
    case 'jaw': return has(v, 'click') || has(v, 'pain') ? 'Noted. No jaw-strength or chewing drills for you, and a dentist should check that clicking.' : null;
    case 'flags': return v?.some?.(x => x !== 'none') ? 'Thanks for telling me. Those need a doctor\'s OK before any neck strength training, so I\'ll lock the hard neck work and keep the gentle posture routine.' : null;
    case 'injury': return has(v, 'concussion') || has(v, 'neck') ? 'Okay. I\'ll start you at the easiest levels with no head-off-the-bed moves until a doctor or physio says it\'s fine.' : null;
    case 'neck_pain': return v === 'often' ? 'Sharp or frequent neck pain needs checking first. I\'ll only give you gentle holds for now.' : null;
    case 'level': return v === 'max' ? 'Max it is: an extra round on the circuits, more reps, shorter rests, and burnout sets from week 1. Stopping on any sharp pain is still the rule.' : null;
    case 'sleep': return +v <= 7 ? 'That\'s the biggest easy win in your whole plan. At your age you need 8–10 hours: more growth, clearer skin, less puffy eyes.' : null;
    case 'feel': return v === 'down' ? 'Thanks for being honest. Lots of people your age feel that way, and it usually gets better. If it\'s hanging around, talk to a parent, a school counsellor or a doctor. The plan here is about small habits, not fixing you.' : null;
    case 'mirror': return v === 'high' ? 'I\'ll keep your check-ins to once a day and a new scan every month or so. More checking tends to make people feel worse, not better.' : null;
    case 'days': return !Array.isArray(v) ? null : v.length > 4 ? `${v.length} days picked. Four is the most: the neck grows on the days between, so I'll use the first four.` : v.length < 3 ? `${v.length === 1 ? 'One day' : 'Two days'} works, but 3 or 4 a week gets results a lot faster.` : null;
  }
  return null;
}

// Quick re-check on later scans: only the things that change.
export const QUICK = ['acne', 'routine', 'hair_len', 'braces', 'neck_pain', 'flags', 'sleep', 'facial_hair', 'feel'];

// ---------- chat UI ----------
// Only one chat runs at a time: a newer one (or leaving) cancels the older one's pending replies.
let active = 0;
export function runCoach({ scan, previous, mode = 'full' }) {
  const me = ++active;
  return new Promise(res => {
    const resolve = v => { if (me === active) active++; res(v); };
    const live = () => me === active;
    const a = mode === 'full' ? {} : { ...(previous || {}) };
    const list = mode === 'quick' ? QUESTIONS.filter(q => QUICK.includes(q.id)) : QUESTIONS;
    const log = $('chat-log'), ans = $('chat-ans');
    let i = -1, history = [], seq = 0;
    const ctx = () => ({ scan, a });
    const asked = () => list.filter(q => !q.when || q.when(ctx()));
    const bubble = (html, who = 'coach') => { const d = document.createElement('div'); d.className = `msg ${who}`; d.innerHTML = html; log.appendChild(d); d.scrollIntoView({ block: 'end', behavior: 'smooth' }); return d; };
    const typing = () => new Promise(r => { if (!live()) return; const d = bubble('<i></i><i></i><i></i>', 'coach typing'); setTimeout(() => { d.remove(); r(); }, 420); });
    const progress = () => {
      const q = asked(), n = q.indexOf(list[i]);
      $('chat-bar').style.width = `${Math.round(Math.max(0, n) / q.length * 100)}%`;
      const sec = SECTIONS.find(s => s[0] === list[i]?.sec);
      $('chat-sec').textContent = sec ? sec[1] : '';
      $('chat-count').textContent = n >= 0 ? `${n + 1} / ${q.length}` : '';
    };
    const done = () => { if (!live()) return; ans.innerHTML = ''; bubble('That\'s everything. Building your plan now…'); setTimeout(() => resolve(a), 700); };
    const answerText = (q, v) => {
      if (q.type === 'days') return DAYS.filter(([k]) => v.includes(k)).map(d => d[1]).join(', ');
      if (Array.isArray(v)) return v.map(x => q.opts.find(o => o[0] === x)?.[1] || x).join(', ');
      return q.opts.find(o => o[0] === v)?.[1] || v;
    };
    async function ask(step) {
      const my = ++seq;
      let q;
      do { i += step; q = list[i]; } while (q && q.when && !q.when(ctx()));
      if (!q) return done();
      progress();
      const sayTxt = q.say?.(ctx());
      if (sayTxt && step > 0) { await typing(); if (my !== seq || !live()) return; bubble(esc(sayTxt)); }
      await typing(); if (my !== seq || !live()) return;
      bubble(esc(typeof q.q === 'function' ? q.q(ctx()) : q.q));
      render(q);
    }
    function commit(q, v) {
      if (!live()) return;
      a[q.id] = v; history.push(i);
      bubble(esc(answerText(q, v)), 'me');
      const r = reply(q.id, v);
      ans.innerHTML = '';
      const my = ++seq;
      if (r) typing().then(() => { if (my !== seq || !live()) return; bubble(esc(r)); ask(1); }); else ask(1);
    }
    function render(q) {
      const cur = a[q.id] ?? previous?.[q.id] ?? q.def?.(ctx());
      if (q.type === 'one') {
        ans.innerHTML = `<div class="opts">${q.opts.map(([v, l]) => `<button class="opt${cur === v ? ' was' : ''}" data-v="${esc(v)}">${esc(l)}</button>`).join('')}</div>`;
        ans.querySelectorAll('.opt').forEach(b => b.addEventListener('click', () => commit(q, b.dataset.v)));
      } else {
        const opts = q.type === 'days' ? DAYS : q.opts, sel = new Set(Array.isArray(cur) ? cur : []);
        ans.innerHTML = `<div class="opts many">${opts.map(([v, l]) => `<button class="opt${sel.has(v) ? ' on' : ''}" aria-pressed="${sel.has(v)}" data-v="${esc(v)}">${esc(l)}</button>`).join('')}</div><button class="primary ok">Done</button>`;
        ans.querySelectorAll('.opt').forEach(b => b.addEventListener('click', () => {
          const v = b.dataset.v;
          if (v === 'none' || v === 'nothing') sel.clear(); else { sel.delete('none'); sel.delete('nothing'); }
          sel.has(v) ? sel.delete(v) : sel.add(v);
          ans.querySelectorAll('.opt').forEach(x => { const on = sel.has(x.dataset.v); x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
        }));
        ans.querySelector('.ok').addEventListener('click', () => { if (!sel.size) return commit(q, q.type === 'days' ? ['1', '3', '5'] : ['none']); commit(q, [...sel]); });
      }
      ans.querySelector('.opt')?.focus({ preventScroll: true });
    }
    $('chat-skip').onclick = () => { const q = list[i]; if (!q || !live()) return; ans.innerHTML = ''; bubble('Skip', 'me'); history.push(i); ask(1); };
    $('chat-back').onclick = () => {
      if (!history.length) return;
      seq++; document.querySelectorAll('#chat-log .typing').forEach(d => d.remove());
      const to = history.pop(); delete a[list[to].id];
      // remove the bubbles after that question
      const msgs = [...log.querySelectorAll('.msg')];
      let cut = msgs.length; for (let k = msgs.length - 1; k >= 0; k--) { if (msgs[k].classList.contains('me')) { cut = k; break; } }
      for (let k = msgs.length - 1; k >= cut; k--) msgs[k].remove();
      i = to; progress(); render(list[i]);
    };
    $('chat-later').onclick = () => resolve({ ...a, _partial: true });
    log.innerHTML = ''; ans.innerHTML = '';
    ask(1);
  });
}
export const answerLabel = (id, v) => { const q = BY[id]; if (!q || v == null) return ''; if (q.type === 'days') return DAYS.filter(([k]) => v.includes(k)).map(d => d[1]).join(', '); if (Array.isArray(v)) return v.map(x => q.opts.find(o => o[0] === x)?.[1] || x).join(', '); return q.opts?.find(o => o[0] === v)?.[1] || String(v); };
