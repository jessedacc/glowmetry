// What the coach says, in many versions, so no session sounds the same. pick() never repeats the last line it chose.
const last = new Map();
export function pick(key, list) {
  if (!list || !list.length) return '';
  let i = Math.floor(Math.random() * list.length);
  if (list.length > 1 && i === last.get(key)) i = (i + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length;
  last.set(key, i);
  return list[i];
}

export const V = {
  start: ['Let\'s get to work.', 'Here we go. Move with the beat.', 'Time to train.', 'Let\'s build that neck.', 'Phone down, focus up. Let\'s go.'],
  go: ['Go.', 'Let\'s go.', 'Start.', 'Begin.', 'Here we go.', 'And go.'],
  round: r => [`Round ${r}. Go.`, `Round ${r}. Let's work.`, `Round ${r}. Same form. Go.`, `Round ${r}. Make it count.`, `Round ${r}. Here we go.`],
  three: ['Three left.', 'Three more.', 'Last three. Stay smooth.', 'Three to go.'],
  last: ['Last one.', 'Final rep.', 'One more. Make it clean.', 'Last rep. Best one.'],
  half: ['Halfway.', 'Halfway there.', 'Half done. Same speed.'],
  praise: ['Good.', 'Strong.', 'Smooth.', 'That\'s it.', 'Clean reps.', 'Nice pace.', 'Keep that rhythm.', 'Stay on the beat.', 'Looking sharp.', 'Controlled. Good.'],
  target: ['Target! Keep going.', 'Target hit. Now push.', 'That\'s the target. The rest is bonus.', 'Target. Everything now is extra.'],
  record: n => [`New record! ${n}.`, `${n}. That's a new personal best.`, `Record broken. ${n}.`],
  recordTo: n => [`Record to beat: ${n}.`, `Your best is ${n}. Beat it.`, `${n} is the number to beat.`],
  hold: s => [`Hold ${s} seconds.`, `Lock it in. ${s} seconds.`, `${s} second hold. Breathe.`, `Hold it there. ${s}.`, `Brace. ${s} seconds.`],
  ten: ['Ten seconds.', 'Ten left. Stay tight.', 'Ten more. Don\'t drop it.', 'Ten seconds. Keep breathing.', 'Ten. Hold the position.'],
  halfHold: ['Halfway.', 'Halfway. Breathe.', 'Half done. Hold steady.', 'Halfway. Don\'t let it sag.'],
  rest: s => [`Rest ${s} seconds.`, `Nice. ${s} seconds rest.`, `Good round. Take ${s}.`, `${s} seconds. Breathe through your nose.`, `Shake it out. ${s} seconds.`, `Round done. ${s} seconds.`],
  restBurn: s => [`Rest ${s}. The last round is a burnout.`, `${s} seconds. Then a burnout: keep going while every rep is smooth, and stop at the first shaky one.`, `Take ${s}. Last round: strong, smooth reps.`],
  restDo: ['Breathe in through your nose.', 'Let your arms hang and relax.', 'Shoulders down, jaw loose.', 'Slow breaths. Bring your heart rate down.', 'Stay loose. Stay ready.', 'Roll your shoulders back.'],
  getSet: ['Get set.', 'Get ready.', 'Back in position.', 'Set up.', 'Here it comes.'],
  next: n => [`Next: ${n}.`, `Up next, ${n}.`, `${n}, next.`, `Now ${n}.`, `Switch to ${n}.`],
  switchSides: ['Switch sides.', 'Other side.', 'Swap sides.', 'Now the other side.'],
  partDone: p => [`${p} done.`, `That's the ${p.toLowerCase()}.`, `${p} finished.`, `${p}: complete.`],
  finish: ['Session complete. Great work.', 'Done. Another session in the bank.', 'Finished. This is how results are built.', 'That\'s it. Strong session.', 'Complete. Drink some water, you earned it.'],
  burnout: n => [`${n}. Burnout.`, `${n}. Burnout round.`, `${n}. Last round. Smooth reps only.`],
};

// Shown on screen during rests: something useful, not the same line every time.
export const REST_TIPS = [
  'Breathe in through your nose for 4, out for 6. Your heart rate drops faster.',
  'Shake out your shoulders and let your jaw hang loose.',
  'Neck muscles respond well to high reps. The burn is the signal to grow.',
  'Muscle is built while you sleep. 9 hours tonight makes this session count.',
  'Protein at every meal (eggs, milk, yoghurt, chicken, beans) helps the muscle come back bigger.',
  'Take a sip of water.',
  'Tap Easy when it is. That\'s how the program keeps up with you.',
  'Visible neck changes take 6 to 8 weeks of steady training. Keep showing up.',
  'Chin tucked on every rep: that\'s what trains the deep front neck muscles.',
  'Control the way down. The lowering half builds the most strength.',
  'Posture shows first: a taller, longer neck line in photos within a few weeks.',
  'Stay off your phone between rounds. Short rests are part of the workout.',
  'Burn is fine. Sharp pain means stop and tap Pain.',
  'Consistency beats intensity. Every session this week, every week.',
  'Tongue on the roof of your mouth, lips closed, breathe through your nose.',
  'Your tests every two weeks show progress before the mirror does.',
  'Stand tall between rounds: ears over shoulders.',
  'A thicker neck makes the jaw look sharper and the shoulders look wider.',
];
