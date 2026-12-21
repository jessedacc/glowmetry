// Content for Glow Coach: the setup quiz, the task library, daily challenges, ranks and achievements.
export const AREAS = {
  look: { name: 'Looks & style', short: 'Looks' },
  body: { name: 'Body & energy', short: 'Body' },
  social: { name: 'Social', short: 'Social' },
  mind: { name: 'Mindset', short: 'Mindset' },
  focus: { name: 'Focus & discipline', short: 'Focus' },
};
export const AREA_IDS = Object.keys(AREAS);
export const GOAL_AREA = { look: 'look', style: 'look', skin: 'look', body: 'body', posture: 'body', sleep: 'body', social: 'social', mind: 'mind', focus: 'focus' };

const AGREE = [['1', 'Not at all'], ['2', 'A little'], ['3', 'Sometimes'], ['4', 'Mostly'], ['5', 'Totally']];
export const GOALS = [['look', 'Look better'], ['style', 'Dress better'], ['skin', 'Clearer skin'], ['body', 'Get stronger and fitter'], ['posture', 'Better posture'],
  ['social', 'Talk to people with confidence'], ['mind', 'Believe in myself more'], ['focus', 'Focus and discipline'], ['sleep', 'Sleep and energy']];

// The setup quiz. type: intro | text | one | many | scale | days | time | build | result
export const QUIZ = [
  { id: 'hello', type: 'intro' },
  { id: 'name', type: 'text', q: 'What should your coach call you?', sub: 'A first name or nickname. You can skip this.', ph: 'Nickname' },
  { id: 'age', type: 'one', q: 'How old are you?', sub: 'Your plan follows what’s safe and useful at your age.', opts: [['12', '12 or under'], ['13', '13'], ['14', '14'], ['15', '15'], ['16', '16'], ['17', '17'], ['18', '18 or over']] },
  { id: 'goals', type: 'many', q: 'What do you want to level up?', sub: 'Pick everything that matters to you.', opts: GOALS },
  { id: 'top', type: 'one', q: 'If you could only fix one this month?', sub: 'Your plan leans this way first.', opts: P => GOALS.filter(g => (P.goals || []).includes(g[0])) },
  { id: 'r_photo', type: 'scale', area: 'look', q: 'I like how I look in photos.', opts: AGREE },
  { id: 'r_style', type: 'scale', area: 'look', q: 'I know what clothes look good on me.', opts: AGREE },
  { id: 'r_body', type: 'scale', area: 'body', q: 'I feel strong and fit.', opts: AGREE },
  { id: 'r_energy', type: 'scale', area: 'body', q: 'I have good energy most days.', opts: AGREE },
  { id: 'r_talk', type: 'scale', area: 'social', q: 'Talking to new people feels easy.', opts: AGREE },
  { id: 'r_group', type: 'scale', area: 'social', q: 'I speak up in groups and in class.', opts: AGREE },
  { id: 'r_self', type: 'scale', area: 'mind', q: 'I believe in myself.', opts: AGREE },
  { id: 'r_bounce', type: 'scale', area: 'mind', q: 'When something goes wrong, I bounce back fast.', opts: AGREE },
  { id: 'r_disc', type: 'scale', area: 'focus', q: 'I do the things I plan to do.', opts: AGREE },
  { id: 'r_phone', type: 'scale', area: 'focus', q: 'My phone doesn’t run my day.', opts: AGREE },
  { id: 'sleep', type: 'one', q: 'How much do you usually sleep?', opts: [['5.5', 'Under 6 hours'], ['6.5', '6–7 hours'], ['7.5', '7–8 hours'], ['8.5', '8–9 hours'], ['9.5', '9+ hours']] },
  { id: 'screen', type: 'one', q: 'Screen time on a normal day?', sub: 'Settings → Screen Time shows the real number.', opts: [['1', 'Under 2 hours'], ['3', '2–4 hours'], ['5', '4–6 hours'], ['7', '6+ hours']] },
  { id: 'skin', type: 'one', q: 'Your skincare right now?', opts: [['none', 'Nothing yet'], ['wash', 'I wash my face'], ['routine', 'Wash and moisturizer'], ['full', 'A full routine']] },
  { id: 'skinType', type: 'one', q: 'Your skin is mostly…', opts: [['oily', 'Oily or shiny'], ['dry', 'Dry or tight'], ['combo', 'Oily nose and forehead, dry cheeks'], ['acne', 'Breaks out a lot'], ['fine', 'Pretty normal']] },
  { id: 'exDays', type: 'one', q: 'How often do you exercise or play sport?', opts: [['0', 'Hardly ever'], ['1.5', '1–2 days a week'], ['3.5', '3–4 days a week'], ['5', '5+ days a week']] },
  { id: 'exp', type: 'one', q: 'Workout experience?', opts: [['new', 'New to it'], ['some', 'I’ve done some'], ['reg', 'I train regularly']] },
  { id: 'equip', type: 'many', q: 'What can you use for workouts?', sub: 'Bodyweight always works.', opts: [['none', 'Just my bodyweight'], ['bar', 'A pull-up bar'], ['bench', 'A sturdy chair, step or bench']] },
  { id: 'trainDays', type: 'days', q: 'Which days can you work out?', sub: 'Three days with a rest day between is a great start.' },
  { id: 'trainLen', type: 'one', q: 'How long per workout?', opts: [['15', 'About 15 minutes'], ['25', 'About 25 minutes'], ['35', 'About 35 minutes']] },
  { id: 'group', type: 'one', q: 'In a group conversation you usually…', opts: [['lead', 'Do a lot of the talking'], ['join', 'Join in sometimes'], ['listen', 'Mostly listen'], ['avoid', 'Stay quiet or stay away']] },
  { id: 'hard', type: 'many', q: 'What feels hardest right now?', sub: 'Pick any. Your daily challenges start here.', opts: [['start', 'Starting conversations'], ['eye', 'Eye contact'], ['speak', 'Speaking up in class'], ['photos', 'Being in photos'], ['crush', 'Talking to someone I like'], ['comp', 'Comparing myself to others'], ['motiv', 'Staying motivated'], ['phone', 'Getting off my phone'], ['none', 'None of these']] },
  { id: 'wake', type: 'time', q: 'When do you wake up on school days?', def: '07:00' },
  { id: 'bed', type: 'time', q: 'When do you want to be asleep?', sub: 'At your age, 8–10 hours of sleep is the goal.', def: '22:00' },
  { id: 'time', type: 'one', q: 'How much time a day for your plan?', opts: [['10', '10 min · easy start'], ['20', '20 min · steady'], ['30', '30 min · serious'], ['45', '45+ min · all in']] },
  { id: 'tone', type: 'one', q: 'How should your coach talk to you?', opts: [['hype', 'Hype me up'], ['calm', 'Calm and chill'], ['straight', 'Straight talk, no fluff']] },
  { id: 'build', type: 'build' },
  { id: 'result', type: 'result' },
];

// Scores from his own answers, 0–100 per area. No made-up averages: this is his starting point.
const r = v => (Number(v || 3) - 1) / 4 * 100;
export function areaScores(P) {
  const sleepS = Math.max(0, Math.min(100, (Number(P.sleep || 7.5) - 5.5) / 3.5 * 100));
  const exS = Math.min(100, Number(P.exDays || 1.5) / 4 * 100);
  const screenS = { 1: 100, 3: 70, 5: 40, 7: 15 }[P.screen] ?? 60;
  const skinS = { none: 10, wash: 40, routine: 75, full: 100 }[P.skin] ?? 40;
  const groupS = { lead: 95, join: 70, listen: 40, avoid: 15 }[P.group] ?? 50;
  const out = {
    look: Math.round(0.8 * (r(P.r_photo) + r(P.r_style)) / 2 + 0.2 * skinS),
    body: Math.round(0.6 * (r(P.r_body) + r(P.r_energy)) / 2 + 0.2 * exS + 0.2 * sleepS),
    social: Math.round(0.75 * (r(P.r_talk) + r(P.r_group)) / 2 + 0.25 * groupS),
    mind: Math.round((r(P.r_self) + r(P.r_bounce)) / 2),
    focus: Math.round(0.7 * (r(P.r_disc) + r(P.r_phone)) / 2 + 0.3 * screenS),
  };
  return out;
}
export const overallOf = a => Math.round(AREA_IDS.reduce((s, k) => s + (a[k] ?? 0), 0) / AREA_IDS.length);

const hhmm = (t, addMin = 0) => {
  const [h, m] = String(t || '22:00').split(':').map(Number);
  let x = (h * 60 + m + addMin + 1440) % 1440;
  const H = Math.floor(x / 60), M = x % 60;
  return new Date(2000, 0, 1, H, M).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
};
const minor = P => Number(P.age || 13) < 18;

const SKIN_AM = {
  oily: 'Rinse with a gentle foaming cleanser, then an oil-free gel moisturizer. SPF 30+ if you’ll be outside. Don’t scrub hard: it makes oil worse.',
  dry: 'Rinse with lukewarm water (no cleanser needed in the morning), then a creamy moisturizer. SPF 30+ if you’ll be outside.',
  combo: 'Gentle cleanser, then a light moisturizer (a bit more on your cheeks). SPF 30+ if you’ll be outside.',
  acne: 'Gentle cleanser, oil-free moisturizer, oil-free SPF 30+. Hands off your face, no popping. If spots are painful or leave marks, tell a parent: a doctor can prescribe things that really work.',
  fine: 'Rinse or gentle cleanser, light moisturizer, SPF 30+ if you’ll be outside.',
};
const SKIN_PM = {
  acne: 'Wash with a benzoyl peroxide 2.5–5% face wash (leave it on for a minute, then rinse), or a gentle cleanser plus a BP spot gel. Start every other night, it can dry skin. It bleaches fabric, so use a white towel and pillowcase. Then oil-free moisturizer.',
  def: 'Wash off the day (sweat, dirt, sunscreen) with a gentle cleanser, pat dry, then moisturizer. Two minutes. Change your pillowcase every week.',
};

// The task library. a: area, s: slot (am, mid, eve), xp, min: minutes, every: days between repeats, tool: what the Open button does.
export const TASKS = {
  bed: { a: 'focus', s: 'am', xp: 5, min: 1, t: 'Make your bed', how: 'Do it right after you get up. First win of the day, done in a minute.' },
  water_am: { a: 'body', s: 'am', xp: 5, min: 1, t: 'Drink a glass of water', how: 'Before breakfast. Your body wakes up a little dehydrated; water helps energy and skin.' },
  skin_am: { a: 'look', s: 'am', xp: 10, min: 3, t: 'Morning skincare', how: P => SKIN_AM[P.skinType] || SKIN_AM.fine },
  groom: { a: 'look', s: 'am', xp: 5, min: 3, t: 'Fresh start: shower or wash, deodorant, hair', how: 'Deodorant every day (put it on dry skin), brush your teeth for 2 minutes, and style your hair the way you like it. Clean and put-together beats everything else.' },
  posture_am: { a: 'body', s: 'am', xp: 10, min: 2, t: 'Posture reset (2 min)', how: '10 chin tucks (glide your head straight back, hold 2 s), 10 wall slides (back and arms against a wall, slide arms up and down), 30 s doorway chest stretch.', tool: 'glow' },
  intent: { a: 'mind', s: 'am', xp: 10, min: 2, t: 'Set today’s intention', how: 'Write one thing that would make today a win, and one way you want to act (calm, bold, kind…).', tool: 'journal:intent' },
  no_phone_am: { a: 'focus', s: 'am', xp: 10, min: 0, every: 1, t: 'No phone for 30 minutes after waking', how: 'Get ready first, scroll later. Starting the day on your own terms makes the rest of it easier.' },
  protein_bf: { a: 'body', s: 'am', xp: 10, min: 5, every: 2, t: 'Breakfast with protein', how: 'Eggs, yogurt, milk, peanut butter toast, or leftovers. Protein keeps you full and helps muscles grow.', tool: 'fuel' },

  workout: { a: 'body', s: 'mid', xp: 40, min: 25, t: 'Workout', how: 'Follow today’s session in the Train tab. Good form first, then effort.', tool: 'workout' },
  move: { a: 'body', s: 'mid', xp: 15, min: 20, t: 'Move for 20+ minutes', how: 'Walk, bike, shoot hoops, kick a ball, dance. Anything that gets you breathing harder. Rest days are for easy movement, not the couch.' },
  social: { a: 'social', s: 'mid', xp: 25, min: 5, t: 'Daily challenge', how: '' },
  focus_block: { a: 'focus', s: 'mid', xp: 20, min: 25, t: 'Focus block: 25 minutes', how: 'Homework or a goal, phone in another room or face down. Use the Focus tab timer.', tool: 'focus' },
  homework_first: { a: 'focus', s: 'mid', xp: 15, min: 0, every: 2, t: 'Homework before games or social media', how: 'Get the must-do done first. Free time feels better when nothing is hanging over you.' },
  steps: { a: 'body', s: 'mid', xp: 10, min: 20, every: 2, t: 'Walk 20 minutes', how: 'Outside if you can. Daylight helps you sleep better tonight.' },
  sport: { a: 'body', s: 'mid', xp: 15, min: 30, every: 3, t: 'Play a sport or game outside', how: '30 minutes of something fun and active, ideally with friends. Counts double: body and social.' },
  outfit_check: { a: 'look', s: 'mid', xp: 20, min: 3, every: 4, t: 'Outfit check', how: 'Take a full-body photo of today’s outfit and get it rated: colors, fit, contrast and posture, with fixes.', tool: 'outfit' },
  voice_practice: { a: 'social', s: 'mid', xp: 20, min: 3, every: 3, t: 'Voice practice (1 minute)', how: 'Talk for a minute on a prompt. You get real feedback on volume, pace, pauses and expression.', tool: 'voice' },
  posture_scan: { a: 'body', s: 'mid', xp: 25, min: 3, every: 14, t: 'Posture scan', how: 'A side photo, standing relaxed. Tracks how far your head sits forward. Do it every two weeks.', tool: 'posture' },
  fit_test: { a: 'body', s: 'mid', xp: 30, min: 10, every: 14, t: 'Fitness test', how: 'Max push-ups, squats in 60 seconds and a plank hold. Every two weeks, so you can see yourself get stronger.', tool: 'test' },
  fuel_log: { a: 'body', s: 'eve', xp: 10, min: 2, every: 1, t: 'Log today’s meals', how: 'Tap what was on your plate. No calories, just balance: protein, plants and water.', tool: 'fuel' },
  water_day: { a: 'body', s: 'mid', xp: 10, min: 0, every: 2, t: 'Drink 6–8 glasses of water', how: 'Carry a bottle. Pale yellow pee means you’re doing it right.', tool: 'fuel' },
  veg: { a: 'body', s: 'mid', xp: 10, min: 0, every: 3, t: 'Eat two different vegetables today', how: 'Any kind counts. Skin, energy and growth all run on this stuff.', tool: 'fuel' },
  call: { a: 'social', s: 'mid', xp: 15, min: 5, every: 5, t: 'Call someone (not text)', how: 'A friend, grandparent, cousin. Five minutes. Talking out loud is a skill, and calls build it fast.' },
  compliment: { a: 'social', s: 'mid', xp: 10, min: 1, every: 3, t: 'Give a genuine compliment', how: 'About something they did or chose (a shot, a drawing, a jacket), not their body. Say it, smile, move on.' },
  photo_practice: { a: 'look', s: 'mid', xp: 15, min: 5, every: 6, t: 'Photo practice', how: 'Take 5 photos in daylight facing a window. Chin slightly forward and down, shoulders back, a real smile that reaches your eyes. Keep your favorite: that’s your angle.' },
  hair_try: { a: 'look', s: 'am', xp: 10, min: 5, every: 7, t: 'Try a new way to style your hair', how: 'A little matte clay or cream on dry hair, worked from back to front. Or ask your barber what suits your face shape next time.' },
  read: { a: 'mind', s: 'eve', xp: 10, min: 10, every: 2, t: 'Read 10 pages', how: 'Any book you like. Reading makes you a better talker and a better thinker.' },
  learn: { a: 'mind', s: 'mid', xp: 15, min: 15, every: 3, t: 'Practice a skill for 15 minutes', how: 'Guitar, drawing, coding, a sport move, cooking. Being good at something is real confidence.' },
  hard_thing: { a: 'mind', s: 'mid', xp: 20, min: 10, every: 4, t: 'Do one thing you’ve been avoiding', how: 'The message you haven’t sent, the chore, the question you didn’t ask. Small and done beats big and planned.' },
  breathe: { a: 'mind', s: 'eve', xp: 10, min: 3, every: 2, t: 'Breathing: 3 minutes', how: 'Slow breathing calms nerves fast. Use it before tests, games or anything that makes you nervous.', tool: 'breathe' },
  visualize: { a: 'mind', s: 'eve', xp: 10, min: 2, every: 3, t: 'Picture tomorrow going well', how: 'Close your eyes for two minutes. See yourself walking in tall, saying hi, handling the hard part. Athletes do this before big games.' },
  thanks: { a: 'mind', s: 'eve', xp: 10, min: 2, every: 4, t: 'Thank someone', how: 'Tell a parent, coach or friend one specific thing you’re grateful for. It makes both of you feel good.' },
  stretch: { a: 'body', s: 'eve', xp: 10, min: 5, every: 2, t: 'Stretch for 5 minutes', how: 'Hip flexors, hamstrings, chest. Helps posture and recovery after workouts.' },
  desk: { a: 'focus', s: 'eve', xp: 10, min: 5, every: 3, t: 'Reset your space (5 min)', how: 'Clear your desk, put clothes away. A clean space makes starting things easier.' },
  plan_tmrw: { a: 'focus', s: 'eve', xp: 10, min: 2, every: 2, t: 'Plan tomorrow’s top 3', how: 'Write the three things that matter most tomorrow. Decide tonight, act tomorrow.', tool: 'journal:plan' },
  lay_out: { a: 'look', s: 'eve', xp: 10, min: 3, every: 3, t: 'Lay out tomorrow’s outfit', how: 'Pick it the night before: clean, fits well, max three colors. Mornings get easier and you look sharper.' },
  shoes: { a: 'look', s: 'eve', xp: 10, min: 5, every: 7, t: 'Clean your shoes', how: 'A damp cloth with a little soap on the soles and sides. Clean shoes upgrade any outfit.' },
  nails: { a: 'look', s: 'eve', xp: 5, min: 3, every: 7, t: 'Trim and clean your nails', how: 'Short and clean. People notice hands more than you think.' },
  phone_out: { a: 'focus', s: 'eve', xp: 15, min: 0, every: 2, t: 'Phone charges outside your bed', how: 'Across the room or outside the bedroom. Best sleep hack there is.' },
  screen_setup: { a: 'focus', s: 'eve', xp: 30, min: 5, once: true, t: 'Set up Screen Time limits', how: 'A one-time setup that blocks the apps that eat your day. The Focus tab has the steps.', tool: 'screentime' },
  skin_pm: { a: 'look', s: 'eve', xp: 10, min: 3, t: 'Evening skincare', how: P => SKIN_PM[P.skinType] || SKIN_PM.def },
  screens_off: { a: 'body', s: 'eve', xp: 15, min: 0, t: P => `Screens off by ${hhmm(P.bed, -45)}`, how: P => `Phone down 45 minutes before sleep, lights low. ${minor(P) ? 'At your age you need 8–10 hours: sleep is when your body grows and recovers.' : 'Aim for 8 hours.'}` },
  wins: { a: 'mind', s: 'eve', xp: 10, min: 2, t: 'Write 3 wins from today', how: 'Three things that went well, even small ones. Your brain starts noticing what you do right.', tool: 'journal:wins' },
  glow_routine: { a: 'look', s: 'eve', xp: 20, min: 13, every: 1, t: 'Face routine in Glowmetry', how: 'Your daily face and neck routine in the Glowmetry app.', tool: 'glow' },
  checkin: { a: 'mind', s: 'eve', xp: 40, min: 2, t: 'Weekly check-in', how: 'Rate each area again. Your profile updates and next week’s plan adjusts.', tool: 'checkin' },
};

// Daily challenges, three tiers. cat matches the "hardest" answers.
export const CHALLENGES = [
  { id: 'c_hi3', tier: 1, cat: 'start', t: 'Say hi to three people and use their names', tip: '“Hey Sam.” Names make people feel noticed, and it’s an easy first step.' },
  { id: 'c_eye3', tier: 1, cat: 'eye', t: 'Hold eye contact while someone talks to you (3 times)', tip: 'Look at one eye, then the other, then their mouth. Look away now and then; it’s normal.' },
  { id: 'c_thank', tier: 1, cat: 'eye', t: 'Thank someone and look at them while you say it', tip: 'A cashier, a teacher, a bus driver. Eye contact plus “thanks” is confidence in two seconds.' },
  { id: 'c_smile', tier: 1, cat: 'start', t: 'Smile and nod at three people you pass', tip: 'A small smile, not a grin. Notice how many smile back.' },
  { id: 'c_askq', tier: 1, cat: 'speak', t: 'Ask a teacher one question', tip: 'After class counts. Teachers like curious students, and it gets easier each time.' },
  { id: 'c_order', tier: 1, cat: 'speak', t: 'Order or ask for something yourself', tip: 'At a shop, canteen or restaurant. Speak clearly and look at them.' },
  { id: 'c_family', tier: 1, cat: 'start', t: 'Ask someone at home about their day, and ask a follow-up', tip: '“What was the best part?” Then really listen. Follow-up questions are the secret of good talkers.' },
  { id: 'c_volume', tier: 1, cat: 'speak', t: 'Say one thing today a bit louder and slower than usual', tip: 'Confident people aren’t loud, they’re clear. Slow down and finish your sentences.' },
  { id: 'c_compl', tier: 1, cat: 'comp', t: 'Notice one thing you did well today and say it out loud', tip: 'You’d tell a friend. Tell yourself too.' },
  { id: 'c_weekend', tier: 2, cat: 'start', t: 'Ask a classmate about their weekend and ask one follow-up', tip: '“Anything fun this weekend?” Then: “How was it?” or “What happened?”' },
  { id: 'c_class', tier: 2, cat: 'speak', t: 'Answer or ask one question in class', tip: 'Wrong answers are fine. Speaking up is the skill you’re training.' },
  { id: 'c_new', tier: 2, cat: 'start', t: 'Talk to someone you don’t usually talk to', tip: 'Comment on something you share: the class, the game, the lunch line. Then ask a question.' },
  { id: 'c_opinion', tier: 2, cat: 'speak', t: 'Share your opinion in a group conversation', tip: '“I think…” and a reason. You don’t have to win, just be in it.' },
  { id: 'c_invite', tier: 2, cat: 'start', t: 'Invite someone to join you', tip: 'Lunch, a game, walking to class. Inviting is the fastest way to make friends.' },
  { id: 'c_story', tier: 2, cat: 'speak', t: 'Tell a short story about your day at dinner', tip: 'Beginning, middle, a funny or surprising bit. Thirty seconds is enough.' },
  { id: 'c_eye_group', tier: 2, cat: 'eye', t: 'In a group, look at different people as you talk', tip: 'Spread your eye contact around the group. You’ll look like a natural leader.' },
  { id: 'c_crush1', tier: 2, cat: 'crush', t: 'Say hi to someone you like and ask them one easy question', tip: 'About something they’re into or something you share. Keep it light and friendly. That’s it, that’s the win.' },
  { id: 'c_photo', tier: 2, cat: 'photos', t: 'Be in one group photo and don’t hide', tip: 'Stand tall, chin slightly forward and down, real smile. Nobody looks at you as closely as you do.' },
  { id: 'c_nocomp', tier: 2, cat: 'comp', t: 'Mute or unfollow one account that makes you feel worse', tip: 'If it makes you compare yourself and feel bad, it’s not helping. Your feed, your rules.' },
  { id: 'c_intro', tier: 3, cat: 'start', t: 'Introduce yourself to someone new', tip: '“Hey, I’m ___.” Then ask their name and something easy. Smile, eye contact, done.' },
  { id: 'c_first', tier: 3, cat: 'speak', t: 'Volunteer to go first at something', tip: 'Reading out loud, a drill, a game. Going first gets nerves over with and people respect it.' },
  { id: 'c_plan', tier: 3, cat: 'start', t: 'Organize a plan with friends', tip: 'Pick a game, a sport or a hangout, a time and a place, and send it. Leaders make plans.' },
  { id: 'c_explain', tier: 3, cat: 'speak', t: 'Explain something you know well to someone for 2 minutes', tip: 'A game, a sport rule, a skill. Teaching is the best speaking practice there is.' },
  { id: 'c_club', tier: 3, cat: 'start', t: 'Ask about joining a club, team or activity', tip: 'New groups mean new friends and something you’re good at.' },
  { id: 'c_disagree', tier: 3, cat: 'speak', t: 'Disagree politely and explain why', tip: '“I see it differently, because…” Calm voice, no need to win.' },
  { id: 'c_crush2', tier: 3, cat: 'crush', t: 'Have a real conversation with someone you like', tip: 'Ask about what they like, listen, share something about you. Be friendly and be yourself. No lines, no games.' },
  { id: 'c_help', tier: 3, cat: 'comp', t: 'Help someone without being asked', tip: 'Carry something, explain homework, include someone who’s alone. Kindness is the most attractive thing there is.' },
];

// Ranks: five levels each. Original names.
export const RANKS = [
  { name: 'Rookie', c: '#9aa1b9' }, { name: 'Contender', c: '#d08a4a' }, { name: 'Challenger', c: '#c9d1e3' }, { name: 'Elite', c: '#ffcf40' },
  { name: 'Prime', c: '#46c2ff' }, { name: 'Apex', c: '#a78bfa' }, { name: 'Legend', c: '#ff5c8a' },
];
export const xpToNext = L => 100 + 25 * (L - 1);
export function levelInfo(xp) {
  let L = 1, base = 0;
  while (xp >= base + xpToNext(L)) { base += xpToNext(L); L++; }
  const ri = Math.min(RANKS.length - 1, Math.floor((L - 1) / 5));
  const tier = ri === RANKS.length - 1 ? `Lv ${L}` : ['I', 'II', 'III', 'IV', 'V'][(L - 1) % 5];
  const need = xpToNext(L), into = xp - base;
  return { L, rank: RANKS[ri], ri, tier, label: `${RANKS[ri].name} ${tier}`, into, need, pct: into / need };
}

// Achievements. check(S, x) gets the state and a few derived numbers.
export const ACH = [
  { id: 'first', t: 'First step', d: 'Complete your first task', xp: 20, check: (S, x) => x.tasks >= 1 },
  { id: 'perfect', t: 'Perfect day', d: 'Finish every task in a day', xp: 50, check: (S, x) => x.perfect >= 1 },
  { id: 'streak3', t: 'Heating up', d: '3-day streak', xp: 30, check: (S, x) => x.best >= 3 },
  { id: 'streak7', t: 'One week strong', d: '7-day streak', xp: 75, check: (S, x) => x.best >= 7 },
  { id: 'streak14', t: 'Locked in', d: '14-day streak', xp: 120, check: (S, x) => x.best >= 14 },
  { id: 'streak30', t: 'Unbreakable', d: '30-day streak', xp: 250, check: (S, x) => x.best >= 30 },
  { id: 'social5', t: 'Ice breaker', d: '5 daily challenges done', xp: 50, check: S => (S.n.social || 0) >= 5 },
  { id: 'social25', t: 'People person', d: '25 daily challenges done', xp: 150, check: S => (S.n.social || 0) >= 25 },
  { id: 'work1', t: 'First sweat', d: 'Finish a workout', xp: 30, check: S => S.work.log.length >= 1 },
  { id: 'work10', t: 'Ten down', d: '10 workouts', xp: 100, check: S => S.work.log.length >= 10 },
  { id: 'work30', t: 'Machine', d: '30 workouts', xp: 250, check: S => S.work.log.length >= 30 },
  { id: 'test1', t: 'Baseline', d: 'Do a fitness test', xp: 30, check: S => S.work.tests.length >= 1 },
  { id: 'focus60', t: 'Deep focus', d: '60 minutes of focus blocks', xp: 40, check: S => (S.n.focusMin || 0) >= 60 },
  { id: 'focus600', t: 'Deep worker', d: '10 hours of focus blocks', xp: 200, check: S => (S.n.focusMin || 0) >= 600 },
  { id: 'breathe5', t: 'Calm under pressure', d: '5 breathing sessions', xp: 40, check: S => (S.n.breathe || 0) >= 5 },
  { id: 'outfit1', t: 'Fit check', d: 'Rate your first outfit', xp: 30, check: S => S.hist.outfit.length >= 1 },
  { id: 'outfit8', t: 'Style eye', d: '8 outfit checks', xp: 80, check: S => S.hist.outfit.length >= 8 },
  { id: 'posture1', t: 'Stand tall', d: 'Do a posture scan', xp: 30, check: S => S.hist.posture.length >= 1 },
  { id: 'voice1', t: 'Found my voice', d: 'Finish a voice practice', xp: 30, check: S => S.hist.voice.length >= 1 },
  { id: 'voice10', t: 'Smooth talker', d: '10 voice practices', xp: 100, check: S => S.hist.voice.length >= 10 },
  { id: 'fuel7', t: 'Fueled', d: 'Log meals on 7 days', xp: 60, check: S => Object.values(S.fuel).filter(f => f.logged).length >= 7 },
  { id: 'check1', t: 'Honest look', d: 'Do a weekly check-in', xp: 30, check: S => S.checkins.length >= 1 },
  { id: 'check4', t: 'Month of growth', d: '4 weekly check-ins', xp: 120, check: S => S.checkins.length >= 4 },
  { id: 'custom', t: 'Made it mine', d: 'Add your own task', xp: 20, check: S => S.custom.length >= 1 },
  { id: 'lvl5', t: 'Leveling up', d: 'Reach level 5', xp: 50, check: (S, x) => x.L >= 5 },
  { id: 'elite', t: 'Elite', d: 'Reach the Elite rank', xp: 150, check: (S, x) => x.L >= 16 },
];

// How the coach sounds.
export const TONE = {
  hype: { done: ['Let’s go!', 'Easy work.', 'That’s how it’s done.', 'Big move.', 'Stacking wins!'], perfect: 'PERFECT DAY. You did every single thing. That’s rare. Respect.', streak: n => `${n}-day streak. You’re on fire.`, hi: ['Let’s get it', 'Ready to level up', 'Big day ahead'] },
  calm: { done: ['Nice.', 'Good work.', 'One more down.', 'Steady progress.', 'Well done.'], perfect: 'Every task done today. Quietly impressive.', streak: n => `${n} days in a row. Keep the rhythm.`, hi: ['Good to see you', 'One step at a time', 'Here’s today'] },
  straight: { done: ['Done.', 'Next.', 'Good. Keep moving.', 'That’s one.', 'Logged.'], perfect: 'All tasks done. That’s the standard. Repeat tomorrow.', streak: n => `${n}-day streak. Don’t break it.`, hi: ['Let’s work', 'No excuses today', 'Here’s the plan'] },
};

export const resolve = (v, P) => typeof v === 'function' ? v(P) : v;
