// The plan: turns the scan and the answers into specific, safe things to do, most important first.
// Written for a young teen: what you control now, honest about what only growth (or a professional) changes.
const has = (a, v) => Array.isArray(a) && a.includes(v);
const any = (a, ...v) => Array.isArray(a) && v.some(x => a.includes(x));
const r1 = v => Math.round(v * 10) / 10;
const sgn = v => (v >= 0 ? '+' : '−') + Math.abs(r1(v));

// ---------- hair ----------
export const CUTS = {
  crop: { name: 'Textured crop', short: 'short faded or tapered sides, a textured top pushed forward, short choppy fringe',
    ask: 'A low taper (or a #2 on the sides and back), about 5 cm on top, point-cut for texture, pushed forward into a short choppy fringe. Natural neckline.',
    style: ['Towel-dry until damp.', 'A few sprays of sea-salt spray, or a pea of texture powder at the roots.', 'Blow-dry forward and slightly to the side with your fingers.', 'Pea-sized matte clay rubbed warm in your palms, then pinch pieces into texture.'] },
  quiff: { name: 'Textured quiff', short: 'tapered sides, longer top styled up and back with texture',
    ask: 'A #2 or #3 on the sides with a taper, 6–8 cm on top, longest at the front, texturised so it lifts. Square or tapered neckline.',
    style: ['Damp hair, a little sea-salt spray or mousse.', 'Blow-dry the front up and back with a brush or fingers (this is what makes the height).', 'Matte clay or paste, worked from the back to the front, then lift the front.'] },
  sidepart: { name: 'Short side part', short: 'neat side part, short tapered sides, a bit of length on top',
    ask: 'A #3 on the sides with a taper, 5–7 cm on top, cut to fall into a natural side part (find where your hair splits on its own).',
    style: ['Comb the part in while damp.', 'Blow-dry the top over to the side.', 'A little cream or clay for a soft hold, not gel shine.'] },
  fringe: { name: 'Textured fringe / curtains', short: 'longer, textured top falling forward or parted in the middle, scissor-cut sides',
    ask: 'Scissor-cut sides (no skin fade), about 8–12 cm on top, textured fringe falling forward or into a middle part, sides just covering the tops of the ears.',
    style: ['Blow-dry the fringe forward, then split it with your fingers if you want curtains.', 'Light sea-salt spray for grip; skip heavy products.', 'Trim the fringe every 4–5 weeks so it doesn\'t sit in your eyes.'] },
  crew: { name: 'Crew cut', short: 'short all round with a little more length at the front',
    ask: 'A #2 or #3 on the sides tapered at the neck, 3–5 cm on top, slightly longer at the front so you can push it up or to the side.',
    style: ['Almost zero effort. A little matte paste pushed up at the front if you like.'] },
  curly: { name: 'Curly top with a taper', short: 'natural curls on top, tapered sides',
    ask: 'A low or mid taper on the sides, 5–8 cm of curls on top, cut dry or with curls in mind (ask if they cut curly hair), weight taken out so it sits round, not like a triangle.',
    style: ['Don\'t brush it dry: only detangle in the shower with conditioner in.', 'On soaking-wet hair, rake through a curl cream, then scrunch.', 'Let it air-dry, or use a diffuser on low. Don\'t touch it until it\'s dry.', 'Refresh day 2 with a spray of water.'] },
  coily: { name: 'High top or twists with a taper', short: 'coily texture on top with a clean taper',
    ask: 'A taper or temple fade (or a scissor taper if fades aren\'t allowed), 3–6 cm on top shaped round or high, a crisp but natural line-up.',
    style: ['Moisturise every day: leave-in or a light cream, then a little oil to seal.', 'Use a sponge or comb for twists, or a soft brush for waves.', 'Sleep on a satin pillowcase or wear a durag so it stays moisturised.'] },
  flow: { name: 'Mid-length flow', short: 'grown out to the ears or past, layered so it moves',
    ask: 'Keep the length (tops of the ears or longer), long layers to take out weight, a soft fringe; clean up around the ears and neck only.',
    style: ['Needs a cut every 8–10 weeks to keep the shape.', 'Air-dry with a little sea-salt spray, or blow-dry back and to the side.', 'Tuck behind the ears for a cleaner look.'] },
  buzz: { name: 'Buzz cut with a taper', short: 'short all over, tapered at the sides and neck',
    ask: 'A #3 or #4 on top, a #1–#2 taper on the sides and neck, natural or slightly squared line at the front.',
    style: ['Nothing to style. Keep it fresh every 3 weeks.'] },
};
function pickCuts(scan, a) {
  const m = scan?.metrics || {}, v = k => m[k]?.v;
  const shape = scan?.shape?.shape || 'oval', type = a.hair_type || 'straight', thick = a.hair_thick || 'medium';
  const s = { crop: 1, quiff: 1, sidepart: 0.7, fringe: 0.6, crew: 0.6, curly: 0, coily: 0, flow: 0.3, buzz: 0.2 };
  const add = (k, x) => { s[k] += x; };
  // face shape
  ({ oval: () => { add('quiff', .4); add('crop', .3); add('fringe', .2); },
    round: () => { add('quiff', 1.2); add('sidepart', .8); add('crop', -.2); add('fringe', -.8); add('buzz', -.8); add('flow', -.5); },
    square: () => { add('crew', .8); add('quiff', .5); add('sidepart', .5); add('buzz', .5); },
    oblong: () => { add('crop', 1.2); add('fringe', 1); add('quiff', -1.2); add('flow', .4); add('buzz', -.4); },
    heart: () => { add('fringe', .9); add('crop', .7); add('flow', .4); add('quiff', -.3); },
    diamond: () => { add('crop', 1); add('fringe', .9); add('quiff', -.2); } }[shape] || (() => {}))();
  // forehead height (only with a clear hairline)
  if (v('thirds_um') != null) { if (v('thirds_um') > 1.12) { add('crop', .6); add('fringe', .6); add('quiff', -.4); add('buzz', -.5); } else if (v('thirds_um') < 0.9) { add('quiff', .4); add('sidepart', .3); add('fringe', -.3); } }
  if (scan?.hair && scan.hair.top != null && scan.hair.top < 0.08 && a.hair_len !== 'buzz') add('quiff', .2);
  // hair type and thickness
  if (type === 'curly') { add('curly', 2.4); add('quiff', -.6); add('sidepart', -.6); }
  if (type === 'coily') { add('coily', 3); add('buzz', .8); for (const k of ['quiff', 'sidepart', 'fringe', 'flow', 'crop']) add(k, -1.5); }
  if (type === 'wavy') { add('fringe', .3); add('flow', .5); add('curly', .6); }
  if (thick === 'fine') { add('crop', .4); add('crew', .3); add('flow', -.6); add('fringe', -.3); }
  if (thick === 'thick') { add('quiff', .2); add('flow', .3); add('fringe', .3); }
  if (a.hair_issues && has(a.hair_issues, 'cowlick')) { add('crop', .3); add('sidepart', -.3); }
  // rules & taste
  if (a.hair_rules === 'short') { add('flow', -2); add('fringe', -1); add('crew', .5); add('sidepart', .5); }
  if (a.hair_rules === 'nofade') { add('buzz', -.3); }
  ({ clean: () => { add('crew', .8); add('sidepart', .8); add('buzz', .3); }, textured: () => { add('crop', .8); add('quiff', .6); },
    flow: () => { add('flow', 1.2); add('fringe', 1); }, curls: () => { add('curly', 1); add('coily', .4); } }[a.hair_vibe] || (() => {}))();
  const ranked = Object.entries(s).sort((x, y) => y[1] - x[1]).map(([k]) => k);
  return { main: ranked[0], alt: ranked[1], shape };
}
const AVOID = {
  round: 'Avoid round, heavy fringes and very short all-round cuts: they make a round face look rounder.',
  oblong: 'Avoid tall quiffs and pompadours: height makes a long face look longer. Avoid skin-tight sides too.',
  square: 'Avoid very boxy, flat-top shapes; a little texture on top softens it.',
  heart: 'Avoid lots of height plus very tight sides: it makes the top of the head look wide.',
  diamond: 'Avoid slicked-back styles that show the narrow forehead and temples.',
  oval: 'Most cuts work. Just avoid covering your whole forehead with a heavy, straight fringe.',
};

// ---------- colours ----------
function palette(scan, a) {
  const tone = scan?.skin?.tone, hair = scan?.hair?.color;
  let under = tone?.under || 'neutral';
  if (a.veins === 'green' && under === 'cool') under = 'neutral'; else if (a.veins === 'blue' && under === 'warm') under = 'neutral';
  else if (a.veins === 'green') under = 'warm'; else if (a.veins === 'blue') under = 'cool';
  const contrast = tone && hair ? Math.abs(tone.L - hair[0]) : null;
  const hi = contrast != null && contrast > 38;
  const good = { warm: ['olive', 'camel', 'cream', 'rust', 'forest green', 'warm navy', 'chocolate brown'], cool: ['navy', 'charcoal', 'cool grey', 'white', 'icy blue', 'burgundy', 'emerald'], neutral: ['navy', 'grey', 'white', 'olive', 'denim blue', 'black', 'soft green'] }[under];
  const skip = { warm: 'stark icy pastels next to your face', cool: 'orange, mustard and khaki next to your face', neutral: 'neon colours next to your face' }[under];
  return { under, hi, contrast, good, skip, metal: a.metals || (under === 'warm' ? 'gold' : under === 'cool' ? 'silver' : 'either') };
}

// ---------- the plan ----------
export function buildPlan(scan, a = {}) {
  const m = scan?.metrics || {}, v = k => m[k]?.v, q = scan?.quality || {};
  const age = +(a.age || 13), teen = age < 18;
  const skin = scan?.skin, hair = scan?.hair, smile = scan?.smile, post = scan?.posture, rest = scan?.resting;
  const wins = [], sections = [];
  const sec = (id, title, lead, cards, score) => { sections.push({ id, title, lead, cards, score }); };

  // ===== HAIR =====
  const cuts = pickCuts(scan, a), C = CUTS[cuts.main], C2 = CUTS[cuts.alt];
  {
    const cards = [];
    const why = [];
    if (cuts.shape) why.push(`your face reads as <b>${cuts.shape}</b>`);
    if (v('thirds_um') != null) why.push(`your forehead is ${v('thirds_um') > 1.12 ? 'on the tall side' : v('thirds_um') < 0.9 ? 'on the short side' : 'balanced'} (${r1(v('thirds_um'))}× the middle third)`);
    if (a.hair_type) why.push(`${a.hair_type} hair`);
    cards.push({ h: `Your cut: ${C.name}`, tag: 'Best match', p: `${C.short[0].toUpperCase() + C.short.slice(1)}. Picked because ${why.join(', ') || 'it suits most faces'}.`,
      box: { title: 'Show this to the barber', text: C.ask } });
    cards.push({ h: 'How to style it (2 minutes)', list: C.style });
    cards.push({ h: `Also works: ${C2.name}`, p: `${C2.short[0].toUpperCase() + C2.short.slice(1)}.`, box: { title: 'Ask for', text: C2.ask } });
    cards.push({ h: 'Avoid', p: AVOID[cuts.shape] || AVOID.oval });
    const care = [];
    if (has(a.hair_issues, 'greasy')) care.push('Greasy fast: wash every day or every other day with a gentle shampoo, conditioner on the ends only, and don\'t touch it all day.');
    if (has(a.hair_issues, 'frizz') || a.hair_type === 'curly' || a.hair_type === 'coily') care.push('Dry or curly: shampoo 2–3 times a week, conditioner every wash, and a leave-in or curl cream.');
    if (has(a.hair_issues, 'dandruff')) care.push('Flakes: an anti-dandruff shampoo with zinc pyrithione or ketoconazole, left on 3–5 minutes, twice a week.');
    if (has(a.hair_issues, 'cowlick')) care.push('Cowlick: blow-dry it while damp in the opposite direction first, then the way you want it. A slightly longer length there helps it lie flat; tell the barber where it is.');
    if (has(a.hair_issues, 'thin')) care.push(teen ? 'Worried about thinning: at your age it\'s rarely real hair loss. Don\'t use hair-loss products without a doctor. Ask a doctor if you see patches or a lot of shedding.' : 'Worried about thinning: see a doctor before using any hair-loss products.');
    if (!has(a.hair_products, 'dryer') && a.hair_len !== 'buzz' && a.hair_type !== 'coily') care.push('Use a hair dryer for 60 seconds. It\'s the biggest single upgrade for volume and shape.');
    if (a.hair_cut === '10' || a.hair_cut === '99') care.push('Book cuts every 4–6 weeks. The shape is what makes a cut look expensive, and it\'s gone after 2 months.');
    if (care.length) cards.push({ h: 'Hair care for you', list: care });
    if (hair?.colorName) cards.push({ h: 'Colour', p: `Your hair reads as ${hair.colorName}. ${teen ? 'Skip dyes and bleach for now: they damage hair and many schools don\'t allow them.' : ''}` });
    const score = 9 + (a.hair_vibe === 'unsure' ? 1 : 0) + (has(a.goals, 'hair') ? 3 : 0) + (a.hair_cut === '99' ? 1 : 0);
    sec('hair', 'Hair', 'The quickest visible change. A cut that suits your face shape plus 2 minutes of styling.', cards, score);
    wins.push({ sec: 'hair', score, title: `Get a ${C.name.toLowerCase()}`, why: 'Fastest glow-up there is: one barber visit.' });
  }

  // ===== SKIN =====
  {
    const type = a.skin_type || (skin ? (skin.shineC > 4 ? 'oily' : skin.shineT > 4 ? 'combo' : 'normal') : 'normal');
    const acne = a.acne || (skin ? (skin.spots >= 8 ? 'regular' : skin.spots >= 3 ? 'few' : 'none') : 'few');
    const sens = a.sensitive === 'yes';
    const am = [], pm = [], weekly = [], cards = [];
    const cleanser = type === 'dry' ? 'a creamy, fragrance-free cleanser (or just water in the morning)' : type === 'oily' ? 'a gentle gel cleanser' : 'a gentle, fragrance-free cleanser';
    const moist = type === 'oily' ? 'an oil-free gel moisturiser' : type === 'dry' ? 'a thicker cream with ceramides' : 'a light, fragrance-free moisturiser';
    am.push(`Rinse or wash with ${cleanser}.`);
    am.push(`${moist[0].toUpperCase() + moist.slice(1)}.`);
    am.push('Sunscreen SPF 30+ every day, even when cloudy (a fluid "for face" one won\'t feel greasy). It stops spot marks going dark.');
    pm.push(`Wash with ${cleanser}${a.sports && !has(a.sports, 'none') ? ', and always after sport' : ''}.`);
    const treat = [];
    if (acne === 'few' || acne === 'regular') {
      treat.push(`Benzoyl peroxide 2.5–5% (wash or gel): weeks 1–2, once a day on the spot-prone areas${a.acne_where ? ' (' + a.acne_where.filter(x => x !== 'back').join(', ') + ')' : ''}. It bleaches towels and pillowcases, so use white ones.`);
      if (acne === 'regular') treat.push('From week 3: adapalene 0.1% gel at night (it\'s sold for ages 12+). A pea-sized amount for the whole face, every other night at first, then nightly. Moisturiser after. The first 4–6 weeks can get a bit worse before it gets better: that\'s normal.');
      if (sens) treat.push('Your skin is sensitive: start every treatment at 2–3 nights a week and use the 2.5% strength.');
      pm.push(acne === 'regular' ? 'Treatment (see below).' : 'Benzoyl peroxide on spot-prone areas.');
    }
    if (a.blackheads === 'yes' || a.blackheads === 'bit') { weekly.push('2–3 times a week: a salicylic acid 2% cleanser or gel on your nose and chin for blackheads (not on the same night as adapalene at first).'); }
    pm.push(`${moist[0].toUpperCase() + moist.slice(1)}.`);
    if (has(a.routine, 'scrub')) cards.push({ h: 'Swap the scrub', p: 'Gritty scrubs make spots and redness worse. Salicylic acid does the same job gently.' });
    if (has(a.routine, 'soap')) cards.push({ h: 'No body soap on your face', p: 'It strips the skin, which makes it oilier and more irritated. A cheap face wash is fine.' });
    cards.push({ h: 'Morning (2 min)', list: am });
    cards.push({ h: 'Night (2 min)', list: pm });
    if (treat.length) cards.push({ h: 'Spot treatment', list: treat, tag: 'Most important' });
    if (weekly.length) cards.push({ h: 'A few times a week', list: weekly });
    if (acne === 'bad' || a.marks === 'dents' || (acne === 'regular' && a.doctor !== 'yes')) {
      cards.push({ h: 'See a doctor', tag: acne === 'bad' || a.marks === 'dents' ? 'Do this' : 'If no better in 12 weeks',
        p: `${acne === 'bad' ? 'Lots of spots or painful lumps under the skin need a doctor: prescription treatments work far better than shop products and stop scars forming.' : a.marks === 'dents' ? 'Small dents are scars forming. A doctor can treat the acne properly so no more form.' : 'If breakouts aren\'t clearly better after 12 weeks of the routine, a doctor (GP or dermatologist) has stronger options.'} Bring ${a.parent === 'no' ? 'an adult you trust' : 'a parent'} along.` });
    }
    const extra = [];
    extra.push('Hands off. Picking spreads bacteria and turns a spot that lasts 3 days into a mark that lasts 3 months.');
    extra.push('Change your pillowcase twice a week and wipe your phone screen.');
    if (skin && skin.dark > 6 || a.circles === 'often') extra.push(`Under-eye darkness${skin ? ` (read ${r1(skin.dark)} brightness points darker than your cheeks)` : ''}: mostly sleep, allergies and genetics. Sleep 9 hours, treat hay fever (a pharmacist can help), and 1 minute of cold water or a cold spoon in the morning for puffiness.`);
    if (skin && skin.redness > 6) extra.push('Your cheeks read on the red side. Fragrance-free products and sunscreen calm it; hot showers on the face make it worse.');
    extra.push('Lip balm with SPF in your pocket. Dry, cracked lips are very noticeable.');
    cards.push({ h: 'Habits that show', list: extra });
    if (skin) cards.push({ h: 'What your scan saw', p: `Clarity <b>${Math.round(skin.clarity)}/100</b>, texture ${r1(skin.texture)}, blotchiness ${r1(skin.blotch)}, ${Math.round(skin.spots)} red spot${Math.round(skin.spots) === 1 ? '' : 's'}, shine ${skin.shineT > 4 ? 'on the T-zone' : 'low'}. Lighting changes these, so compare scans taken in the same spot at the same time of day.` });
    const score = 6 + ({ none: 0, few: 2, regular: 5, bad: 7 }[acne] || 0) + (has(a.goals, 'skin') ? 3 : 0) + (skin && skin.clarity < 70 ? 2 : 0);
    sec('skin', 'Skin', `${type === 'oily' ? 'Oily' : type === 'dry' ? 'Dry' : type === 'combo' ? 'Combination' : 'Normal'} skin${acne !== 'none' ? `, ${acne === 'few' ? 'occasional' : acne === 'regular' ? 'regular' : 'heavy'} breakouts` : ''}. Simple and consistent beats lots of products: about 12 weeks to see the full effect.`, cards, score);
    wins.push({ sec: 'skin', score, title: acne === 'none' ? 'Sunscreen + moisturiser daily' : acne === 'bad' ? 'Get your acne treated properly' : 'Start the 2-step spot routine', why: acne === 'none' ? 'Keeps skin even and stops marks.' : 'Clear skin changes how your whole face reads.' });
  }

  // ===== JAW, NECK & POSTURE =====
  {
    const cards = [];
    const flags = any(a.flags, 'dizzy', 'tingle', 'headaches') || a.neck_pain === 'often';
    cards.push({ h: 'The honest bit', p: 'No exercise changes the shape of your jaw bone. What makes a jawline look sharp: (1) head and neck posture, (2) a stronger neck framing the jaw, (3) healthy body fat, (4) growth: your jaw grows a lot between now and 18, and (5) hair and, later, facial hair. You control the first three right now.' });
    if (post && !post.error) cards.push({ h: `Your posture: ${post.grade}`, tag: post.grade === 'good' ? 'Nice' : 'Fix this', p: `Head-forward angle <b>${Math.round(post.fha)}°</b> (ear in front of the shoulder line; under 12° is good). ${post.grade === 'good' ? 'Keep it that way with the daily routine.' : 'Forward head posture softens the jaw-neck angle in every photo. Chin tucks and the neck program fix it in about 6–8 weeks.'}` });
    else cards.push({ h: 'Check your posture', p: 'Add a side photo (in Train → Tests) to measure your head-forward angle. It\'s one of the few things that changes your profile fast.' });
    cards.push({ h: 'Your training plan', tag: flags ? 'Gentle only' : 'In the Train tab', p: flags ? 'Because of what you told me, the hard neck work is locked until a doctor or physio says it\'s fine. You still get the daily posture and face routine.' : `A 12-week neck and posture program: ${Math.min(4, Math.max(1, a.days?.length || 3))} hard circuit sessions a week (${a.level === 'max' ? 'Max level' : a.level === 'easy' ? 'starting easier' : 'Hard level'}) with short rests, burnout sets and finishers, plus a daily 10-minute face and posture routine. Every session is a follow-along video, and every exercise has a full form guide. A stronger neck (it grows quickly with training) makes the jaw look wider and sharper.` });
    if (v('convexity') != null && q.sideOK && v('convexity') < 162) cards.push({ h: 'Profile', p: `Your profile angle is ${Math.round(v('convexity'))}°: the chin sits back a bit, which is common before the lower jaw finishes growing. Posture and nose breathing help it look its best. An orthodontist can check your bite and growth.` });
    if (any(a.jaw, 'click', 'pain')) cards.push({ h: 'Jaw clicking or pain', p: 'No gum-chewing "jaw workouts" (they overload the joint). Ask a dentist to check it.' });
    cards.push({ h: 'Tongue and lips at rest', p: 'Lips closed, teeth slightly apart, tongue resting gently on the roof of your mouth, breathing through your nose. This is the healthy resting position. Don\'t push hard or "mew" with force: gentle is the point.' });
    const fha = post && !post.error ? post.fha : null;
    const score = 7 + (has(a.goals, 'jaw') ? 4 : 0) + (has(a.goals, 'neck') ? 3 : 0) + (fha != null && fha > 15 ? 3 : 0);
    sec('jaw', 'Jawline, neck & posture', 'What actually sharpens a jawline at your age, and what doesn\'t.', cards, score);
    wins.push({ sec: 'jaw', score, title: flags ? 'Daily posture routine (gentle)' : 'Start the 12-week neck program', why: 'Posture and a stronger neck are the jawline changes you control now.' });
  }

  // ===== SLEEP & BODY =====
  {
    const cards = [], sleep = +(a.sleep || 8);
    const need = teen ? '9 hours (8–10)' : '8 hours';
    cards.push({ h: `Sleep: ${need}`, tag: sleep <= 7 ? 'Biggest easy win' : sleep === 8 ? 'Close' : 'Good', p: `${sleep <= 7 ? 'You said under 8 hours. ' : ''}Most growth hormone is released in deep sleep. Short sleep shows up as puffy eyes, dark circles, more spots and less muscle growth. Same bedtime every night, even weekends.`,
      list: [a.phone_bed === 'always' || a.phone_bed === 'some' ? 'Phone charges outside your room (or across it). This one change usually adds 30–60 minutes of sleep.' : 'Keep the phone out of bed, like you do.', 'Bright light in the morning (go outside or open the curtains) makes you sleepy earlier at night.', 'No caffeine (energy drinks, cola, coffee) after lunch.'] });
    const food = ['Protein at every meal: eggs, chicken, fish, beans, yoghurt, milk. Muscles (neck included) are built from it.', 'Fruit or veg with most meals.', `Water: ${a.water === 'low' ? 'you said under 4 glasses. Aim for 6–8, more on sport days.' : '6–8 glasses, more on sport days.'}`];
    if (has(a.food, 'nobreak')) food.unshift('Eat breakfast. Growing on an empty stomach until lunch means less energy and more cravings later.');
    if (has(a.food, 'junk')) food.push('Swap sugary drinks for water or milk first. That alone helps skin and energy.');
    if (teen) food.push('No dieting, no skipping meals for a "sharper jaw", no supplements (protein powders, creatine, "test boosters"). Your body needs the fuel to grow.');
    cards.push({ h: 'Food', list: food });
    const body = [];
    if (a.body === 'tall') body.push('Height is mostly genetic. You reach your full potential with sleep, food and activity; no pills or stretches add height.');
    if (a.body === 'fat') body.push(teen ? 'Fat loss at your age: more sport and moving, fewer sugary drinks and snacks, but never cutting meals. Growth also lengthens you out.' : 'A small calorie deficit with high protein, plus training.');
    if (a.body === 'muscle' || has(a.goals, 'body')) body.push('Bodyweight training is perfect at your age: push-ups, pull-ups, squats, lunges, 3 times a week, good form first. Pull-ups and rows build the back and shoulders that give the "V" shape.');
    if (!a.sports || has(a.sports, 'none')) body.push('Pick a sport or activity you enjoy for 1 hour, 3 times a week. It\'s good for skin, sleep, mood and posture.');
    if (body.length) cards.push({ h: 'Body', list: body });
    const score = 5 + (sleep <= 7 ? 5 : 0) + (a.phone_bed === 'always' ? 2 : 0) + (has(a.goals, 'body') ? 2 : 0);
    sec('life', 'Sleep, food & body', 'The boring stuff that changes your face more than any trick.', cards, score);
    if (sleep <= 8) wins.push({ sec: 'life', score, title: sleep <= 7 ? 'Get 9 hours of sleep' : 'Add 30–60 min of sleep', why: 'Less puffiness and dark circles, clearer skin, more growth.' });
  }

  // ===== SMILE & TEETH =====
  {
    const cards = [];
    const ortho = a.braces === 'maybe' || any(a.teeth, 'crowded', 'overbite', 'underbite', 'gaps') || (v('eline_u') != null && q.sideOK && v('eline_u') > -2);
    if (a.braces === 'now') cards.push({ h: 'Braces', p: 'Wear your elastics exactly as told. It\'s the difference between 18 months and 30. Clean around the brackets well; white marks around them are permanent.' });
    else if (ortho) cards.push({ h: 'Get an orthodontist check', tag: 'High impact', p: `${a.braces === 'maybe' ? 'Your dentist already mentioned it. ' : ''}Straighter teeth and a good bite change your smile, your profile and even your jawline. Your age is the best time: some bite problems can only be guided while you\'re still growing. Talk to ${a.parent === 'no' ? 'an adult you trust' : 'your parents'} about a check-up.` });
    if (smile) {
      const L = [];
      L.push(`Your smile widens your mouth by ${Math.round(smile.widthGain)}% and lifts the corners ${r1(Math.max(0, smile.lift))} mm.`);
      if (Math.abs(smile.liftDiff) > 1) L.push(`Your ${smile.liftDiff > 0 ? 'left' : 'right'} corner lifts ${r1(Math.abs(smile.liftDiff))} mm more. In photos, lead with that side. The Train tab has a mirror drill to even it out.`);
      L.push(smile.eyeSquint > 10 ? `Your eyes join in (they narrow ${Math.round(smile.eyeSquint)}%): a real, warm smile. Keep it.` : 'Your eyes barely change when you smile, which can look forced. Smile by thinking of something funny, so your cheeks lift and your eyes narrow a little.');
      if (smile.gap < 2) L.push('You smile mostly with lips closed. A slight teeth-showing smile usually photographs friendlier; practise in the mirror.');
      cards.push({ h: 'Your smile read', list: L });
    }
    const care = ['Brush 2 minutes twice a day with fluoride toothpaste, and floss or use interdental brushes.', 'Water instead of sugary or fizzy drinks protects teeth and their colour.'];
    if (has(a.teeth, 'yellow')) care.push(teen ? 'Yellowish: a whitening toothpaste is okay, but skip whitening strips and gels until your dentist says so (they\'re not for under-18s in many places). A dentist clean removes most stains.' : 'Yellowish: ask your dentist about whitening.');
    if (a.mouth_breath === 'often') care.push('Mouth breathing: tell a doctor or dentist. A blocked nose or big adenoids can be treated, and nose breathing matters for how your face develops.');
    cards.push({ h: 'Teeth', list: care });
    if (rest && rest.frown > 0.25 || v('corners') != null && v('corners') < -3.5) cards.push({ h: 'Your resting face', p: 'At rest your mouth corners sit low, which can read as annoyed when you\'re not. Practise a relaxed face with lips together and a tiny lift at the corners: the "almost smile".' });
    const score = 4 + (ortho ? 4 : 0) + (has(a.goals, 'smile') ? 3 : 0) + (a.smile_conf === 'avoid' ? 2 : 0) + (a.mouth_breath === 'often' ? 2 : 0);
    sec('smile', 'Smile & teeth', 'Teeth and smile are a top-three thing people notice.', cards, score);
    if (ortho) wins.push({ sec: 'smile', score, title: 'Orthodontist check-up', why: 'Your age is the best time to fix bite and crowding.' });
  }

  // ===== EYES & BROWS =====
  {
    const cards = [];
    const brow = a.brows === 'uni' ? 'Tidy the gap between your brows only: tweeze a few hairs, or ask the barber for a quick brow clean-up. Never shape the top line.' : a.brows === 'bushy' ? 'Trim the longest hairs with small scissors after brushing them up, and tidy between them. Keep them thick: full, straight brows look masculine.' : a.brows === 'thin' ? 'Leave them alone to grow fully for 3 months; brush them up and across. Don\'t pluck.' : 'Leave them full. Brush them up and across with a clean toothbrush and a tiny bit of clear gel or soap if they stick out.';
    cards.push({ h: 'Brows', p: brow });
    cards.push({ h: 'The "squinch"', p: `In photos, raise your lower eyelids slightly, as if the sun is a little bright. It makes eyes look confident and focused.${v('tilt') != null ? ` Your tilt is ${sgn(v('tilt'))}°; the squinch helps any tilt.` : ''} Practise it in the Train tab.` });
    if (a.glasses === 'squint') cards.push({ h: 'Get an eye test', tag: 'Do this', p: 'Squinting at the board or screen often means you need glasses. It also causes headaches and frowning lines.' });
    if (a.glasses === 'glasses' || a.glasses === 'squint') {
      const frames = { round: 'rectangular or square frames', square: 'round or oval frames', oblong: 'taller frames or classic aviators', heart: 'frames wider at the bottom, or thin rimless ones', diamond: 'oval or slightly cat-eye shapes, or browline frames', oval: 'almost any frame; try a slightly squarer one' }[scan?.shape?.shape || 'oval'];
      cards.push({ h: 'Glasses frames', p: `For your face shape: ${frames}. The frame should be about as wide as your face at the temples, with your eyes near the centre of each lens.${v('ipd_mm') ? ` Your pupil distance measured about ${Math.round(v('ipd_mm'))} mm (±${Math.round(m.ipd_mm.ci)}); an optician will measure it exactly.` : ''}` });
    }
    if (a.allergy === 'often' || a.allergy === 'season') cards.push({ h: 'Allergies', p: 'Hay fever causes dark, puffy "allergic shiners" under the eyes and a blocked nose (mouth breathing). A pharmacist or doctor can suggest a daily antihistamine or nasal spray.' });
    const score = 3 + (has(a.goals, 'eyes') ? 3 : 0) + (a.glasses === 'squint' ? 3 : 0) + (a.circles === 'often' ? 2 : 0);
    sec('eyes', 'Eyes & brows', 'Small tweaks that change how sharp your eyes look.', cards, score);
  }

  // ===== STYLE & GROOMING =====
  {
    const cards = [], pal = palette(scan, a);
    cards.push({ h: 'Your colours', p: `${pal.under[0].toUpperCase() + pal.under.slice(1)} undertone${pal.contrast != null ? `, ${pal.hi ? 'high' : 'medium-low'} contrast between your hair and skin` : ''}. Best near your face: <b>${pal.good.join(', ')}</b>. Skip: ${pal.skip}.${pal.hi ? ' High contrast suits strong combinations like navy and white or black and grey.' : ' Lower contrast suits tonal outfits: shades of one colour, earthy mixes.'}`, chips: pal.good });
    const fit = ['Shoulder seams sit on the edge of your shoulders, not halfway down your arm.', 'T-shirt sleeves end mid-biceps; the hem covers your belt line, no lower.', 'Trousers: slightly tapered, no pooling on top of your shoes.', 'Plain, clean basics (white, grey, navy tees; dark jeans; clean white trainers) look better than loud logos.'];
    if (a.clothes === 'baggy') fit.unshift('Baggy clothes hide your shape and make you look smaller. One size down, or a "regular fit" instead of oversized, is a big change.');
    cards.push({ h: 'Fit beats brands', list: fit });
    const groom = [];
    groom.push('Shower daily (and after sport). Puberty makes sweat smell stronger.');
    groom.push(a.deo === 'daily' ? 'Deodorant every day: you\'ve got it.' : 'Deodorant every morning on dry skin. Antiperspirant if you sweat a lot.');
    if (a.facial_hair === 'fuzz' || a.facial_hair === 'patchy') groom.push('Moustache fuzz looks messier than clean skin. An electric trimmer or a simple razor with shaving gel takes it off in a minute; shaving doesn\'t make it grow back thicker. Ask a parent to show you the first time.');
    if (a.facial_hair === 'shave') groom.push('Shave with the grain after a warm shower, use a sharp blade and gel, then moisturiser. Red bumps mean shave less closely or use a trimmer.');
    groom.push('Nails short and clean. Fresh breath: brush your tongue too.');
    groom.push('Fragrance is optional: one or two sprays at most, on the chest. Less is more.');
    cards.push({ h: 'Grooming', list: groom });
    cards.push({ h: 'Metals & accessories', p: `${pal.metal === 'gold' ? 'Gold' : pal.metal === 'silver' ? 'Silver' : 'Gold or silver'} tones suit you. A simple watch or one bracelet is enough.` });
    const score = 4 + (has(a.goals, 'style') ? 4 : 0) + (a.clothes === 'baggy' ? 2 : 0) + (a.facial_hair === 'fuzz' ? 2 : 0) + (a.deo === 'no' ? 3 : 0);
    sec('style', 'Style & grooming', 'Clean, fitted, the right colours. People read this before they read your face.', cards, score);
    if (a.deo === 'no' || a.facial_hair === 'fuzz') wins.push({ sec: 'style', score, title: a.deo === 'no' ? 'Daily deodorant + shower' : 'Shave the moustache fuzz', why: 'Small thing, big difference in how you come across.' });
    else if (a.clothes === 'baggy') wins.push({ sec: 'style', score, title: 'Clothes that fit', why: 'Fitted basics make you look taller and broader.' });
  }

  // ===== PHOTOS =====
  {
    const cards = [], L = [];
    const sy = scan?.sym;
    let side = null;
    if (sy) {
      // positive eyeLevel/mouthLevel: the person's left sits higher. A higher, more open side usually photographs better.
      const score = (sy.eyeLevel || 0) * 0.6 + (sy.mouthLevel || 0) * 0.8 + (smile ? smile.liftDiff * 0.6 : 0);
      if (Math.abs(score) > 0.5) side = score > 0 ? 'left' : 'right';
    }
    if (side) L.push(`Your ${side} side: your ${side === 'left' ? 'left' : 'right'} eye and mouth corner sit a little higher${smile && Math.abs(smile.liftDiff) > 1 ? ' and your smile lifts more on that side' : ''}. Turn that side a little toward the camera.${a.best_side && a.best_side !== 'unsure' && a.best_side !== side ? ` (You picked your ${a.best_side}. Try both and compare.)` : ''}`);
    L.push('Stop using the front camera at arm\'s length for photos you care about. At 30 cm a camera makes your nose look up to 30% bigger and your jaw narrower. Use the back camera at 2× from 1.5–2 m, or ask a friend.');
    L.push('Face a window. Overhead light makes dark circles and shadows under your brows.');
    L.push('Push your forehead and chin slightly forward and down, toward the camera ("turtle out"). It defines the jawline and hides any double chin. Then the squinch and a small smile.');
    L.push('Camera at eye level or slightly above. From below, everyone looks worse.');
    L.push('Stand tall, shoulders back and down: posture shows in every photo.');
    cards.push({ h: 'How to take a good photo of you', list: L });
    const score = 3 + (has(a.goals, 'photos') ? 4 : 0) + (a.selfie === 'front' ? 2 : 0);
    sec('photos', 'Photos', 'Most "bad faces" are bad cameras. These fix it today.', cards, score);
    if (has(a.goals, 'photos') || a.selfie === 'front') wins.push({ sec: 'photos', score, title: 'Back camera, 2×, window light', why: 'Your face, minus the lens distortion.' });
  }

  // ===== MINDSET =====
  {
    const cards = [];
    cards.push({ h: 'No rating here, on purpose', p: 'Apps and forums that rate faces out of 10 are mostly guesswork, and they change nothing. Everything in this plan is either something you can do or something to track as you grow. Your face will change a lot between 13 and 18.' });
    if (a.feel === 'down' || a.mirror === 'high') cards.push({ h: 'Look after your head too', tag: 'Important', p: 'If you feel down about your looks most days, check the mirror for a long time, avoid photos or skip meals, tell a parent, a school counsellor or a doctor. It\'s very common and it gets better with help. The plan works better when you\'re not stressed about it.' });
    cards.push({ h: 'How often to scan', p: `Once a month is plenty: same place, same light, same time of day. Your daily job is the habits; the scan just shows the slow changes.${a.mirror === 'high' ? ' Try to limit mirror checks to morning and night.' : ''}` });
    sec('mind', 'Mindset', 'Glow-ups are slow and boring. That\'s why most people quit.', cards, 2 + (a.feel === 'down' ? 6 : 0));
  }

  sections.sort((x, y) => y.score - x.score);
  // mindset always last; skin/hair ordering by score
  const mi = sections.findIndex(s => s.id === 'mind'); if (mi >= 0) sections.push(...sections.splice(mi, 1));
  wins.sort((x, y) => y.score - x.score);

  const habits = [
    { id: 'skin_am', label: 'Morning skin: wash, moisturise, SPF' },
    { id: 'skin_pm', label: 'Night skin routine' },
    { id: 'face', label: 'Daily face & posture routine (Train)' },
    { id: 'sleep', label: teen ? '9 hours of sleep, phone out of bed' : '8 hours of sleep' },
    { id: 'water', label: '6–8 glasses of water' },
    { id: 'protein', label: 'Protein with every meal' },
    { id: 'teeth', label: 'Teeth 2×2 minutes + floss' },
    { id: 'hair', label: 'Style your hair (2 min)' },
  ];
  const skip = [
    ['Hard "mewing" and chin-tuck clenching', 'Pushing the tongue or jaw with force can cause jaw pain. Gentle tongue rest is all you need.'],
    ['Bone smashing or tapping your face', 'It injures bone and nerves. It does not reshape anything.'],
    ['Jawline trainers, mastic gum, chewing for hours', 'They overload the jaw joint (TMJ) and can cause clicking and pain.'],
    ['Face yoga promises', 'Fine for relaxing, but it won\'t change face shape.'],
    ['Dieting or skipping meals for a "sharper jaw"', 'Your body needs the fuel to grow. Under-eating stunts muscle and makes skin worse.'],
    ['Supplements, peptides, "test boosters", steroids', 'Dangerous for growing bodies, and some are illegal. They can stop growth early.'],
    ['DIY peels, high-percentage acids, toothpaste on spots', 'Burns and dark marks that last months.'],
    ['Skin-lightening creams, tanning beds', 'Some contain mercury or steroids; tanning beds raise skin cancer risk.'],
    ['Hair-loss drugs without a doctor', 'Not for teens unless a doctor prescribes them.'],
    ['Rating apps and "mogging" videos', 'Built to make you feel worse so you keep watching.'],
  ];
  const timeline = [
    ['Today', 'Haircut booked, back-camera photos, sunscreen, phone out of the bedroom tonight.'],
    ['Week 1–2', 'Sleep and water make eyes look less puffy. Posture starts to feel normal.'],
    ['Week 4–6', 'Skin routine starts to show (spots may get a little worse first). Head-forward posture visibly better.'],
    ['Week 8–12', 'Clearer skin, a thicker, stronger neck (often 1–2 cm), better photos. Rescan to compare.'],
    ['Years 13–18', 'The big one: your jaw, chin, nose and cheekbones grow and mature. The habits make sure you show it.'],
  ];
  return { wins: wins.slice(0, 5), sections, habits, skip, timeline, cut: cuts, palette: palette(scan, a), teen };
}
