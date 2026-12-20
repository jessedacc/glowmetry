// Every exercise: how to do it, what to watch for, and its animation (position u: 0 = start, 1 = end).
import { profileBody, frontBody, closeSide, closeFront, props, ease } from './rig.js';
import { FORM } from './form.js';

const lerp = (a, b, p) => a + (b - a) * p;
const mix = (A, B, u) => { const o = { ...A }; for (const k of Object.keys(B)) if (typeof B[k] === 'number' && typeof A[k] === 'number') o[k] = lerp(A[k], B[k], u); else if (u >= 0.5) o[k] = B[k]; return o; };
const cyc = (t, T) => (1 - Math.cos(2 * Math.PI * t / T)) / 2;      // 0→1→0 every T seconds
const effort = st => st.ph === 'hold' || st.ph === 'top' ? 0.75 + 0.25 * Math.sin(st.t * 6) : st.ph === 'up' || st.ph === 'down' ? 0.6 : 0.15;
const shake = st => (st.ph === 'hold' || st.ph === 'top') && st.hard ? st.t : 0;

// scenes
const STAND = { hip: [200, 205], torso: 0, sh: 4, el: 8, hipF: 0, knee: 0 };
const SEAT = { hip: [195, 200], torso: 0, hipF: 90, knee: 90, sh: 10, el: 60 };
const SUP_BED = { hip: [150, 192], torso: 90, face: -1, hipF: 55, knee: 105, sh: 20, el: 40 };
const PRO_BED = { hip: [115, 189], torso: 90, face: 1, hipF: 0, knee: 0, sh: -4, el: 0 };
const SUP_MAT = { hip: [175, 236], torso: 90, face: -1, hipF: 55, knee: 105, sh: 12, el: 30 };
const PRO_MAT = { hip: [150, 236], torso: 90, face: 1, hipF: 0, knee: 0, sh: -2, el: 0 };
const bedR = () => props.bed(20, 268, 202);
const VB_UP = '95 18 210 170', VB_BED = '0 60 400 240', VB_FULL = '0 0 400 300', VB_FRONT = '60 10 280 220', VB_MAT = '20 120 360 150';
const glowTo = (zone, st) => ({ zone, e: effort(st) });

export const MOVES = {
  // ---------- warm-up ----------
  nods: { name: 'Slow nods', group: 'warm', kind: 'timed', vb: VB_UP, period: 4,
    setup: 'Stand or sit tall.', cues: ['Chin down toward your chest, then look up to the ceiling', 'Slow and smooth, no bouncing', 'Breathe out on the way down'],
    draw: st => props.floor(300) + profileBody({ ...STAND, neck: lerp(-6, 22, cyc(st.t, 4)), head: lerp(-14, 14, cyc(st.t, 4)) }).svg },
  turns: { name: 'Look left and right', group: 'warm', kind: 'timed', vb: VB_FRONT, period: 5,
    setup: 'Stand or sit tall, shoulders relaxed.', cues: ['Turn to look over one shoulder, then the other', 'Keep your chin level', 'Go only as far as is comfortable'],
    draw: st => frontBody({ at: [200, 108], turn: Math.sin(2 * Math.PI * st.t / 5), armL: { sh: 8 }, armR: { sh: 8 } }).svg },
  tilts: { name: 'Ear to shoulder', group: 'warm', kind: 'timed', vb: VB_FRONT, period: 5,
    setup: 'Stand or sit tall, shoulders down.', cues: ['Lower one ear toward its shoulder, then the other', 'Shoulders stay down, don\'t lift them to meet your ear', 'Slow'],
    draw: st => frontBody({ at: [200, 108], tilt: 24 * Math.sin(2 * Math.PI * st.t / 5), armL: { sh: 8 }, armR: { sh: 8 } }).svg },
  rolls: { name: 'Shoulder rolls', group: 'warm', kind: 'timed', vb: VB_FRONT, period: 3,
    setup: 'Arms relaxed by your sides.', cues: ['Up toward your ears, back, then down', 'Big slow circles', 'Squeeze your shoulder blades at the back'],
    draw: st => frontBody({ at: [200, 108], shrug: cyc(st.t, 3), armL: { sh: 8 }, armR: { sh: 8 }, glow: { zone: 'traps', e: 0.3 * cyc(st.t, 3) } }).svg },

  // ---------- posture ----------
  chin_tuck: { name: 'Chin tucks', group: 'post', kind: 'reps', vb: VB_UP, tempo: [1, 1, 1, 0],
    setup: 'Stand tall, eyes level.', cues: ['Glide your head straight back, like making a double chin', 'Keep your eyes level, don\'t nod down', 'Feel the stretch at the base of your skull'],
    mistakes: ['Tipping the chin down instead of gliding back', 'Leaning the whole body back'],
    phase: { up: 'Glide back', top: 'Hold', down: 'Release', bottom: '' },
    draw: st => props.floor(300) + profileBody({ ...STAND, neck: lerp(16, -3, ease(st.u)), head: lerp(-12, 5, ease(st.u)), glow: st.u > 0.5 ? glowTo('front', st) : null }).svg + props.line([262, 92], [236, 92], st.ph === 'up' ? 1 : 0) },
  wall_hold: { name: 'Wall head hold', group: 'post', kind: 'hold', vb: '60 18 250 170',
    setup: 'Stand with your heels, bum and upper back against a wall.', cues: ['Tuck your chin and touch the back of your head to the wall', 'Eyes level, don\'t tip your head back', 'Breathe normally, shoulders down'],
    draw: st => props.wall(143) + props.floor(300) + profileBody({ ...STAND, hip: [170, 205], torso: lerp(4, 0, ease(st.u)), neck: lerp(18, -2, ease(st.u)), head: lerp(-12, 4, ease(st.u)), glow: st.u > 0.6 ? glowTo('front', st) : null }).svg },
  wall_angel: { name: 'Wall angels', group: 'post', kind: 'reps', vb: VB_FRONT, tempo: [1.5, 0.5, 1.5, 0],
    setup: 'Back flat against a wall, arms in a "goalpost": elbows at shoulder height, backs of your hands on the wall.', cues: ['Slide your arms up the wall into a Y', 'Keep elbows, wrists and lower back touching the wall', 'Slide down, squeezing your shoulder blades down'],
    phase: { up: 'Slide up', top: 'Reach', down: 'Pull down & squeeze', bottom: '' },
    draw: st => frontBody({ at: [200, 108], armL: { sh: lerp(80, 158, ease(st.u)), el: lerp(95, 18, ease(st.u)) }, armR: { sh: lerp(80, 158, ease(st.u)), el: lerp(95, 18, ease(st.u)) }, glow: st.ph === 'down' ? { zone: 'traps', e: 0.35 } : null }).svg },
  cobra: { name: 'Prone cobra hold', group: 'post', kind: 'hold', vb: VB_MAT,
    setup: 'Lie face down on the floor, arms by your sides, palms down.', cues: ['Lift your chest and arms a few centimetres', 'Thumbs up, squeeze your shoulder blades together and down', 'Chin tucked: eyes on the floor just in front of you'],
    draw: st => props.mat(20, 380, 240) + profileBody({ ...PRO_MAT, torso: lerp(90, 76, ease(st.u)), hipF: lerp(0, -14, ease(st.u)), neck: lerp(0, 3, ease(st.u)), head: 6, sh: lerp(-2, -24, ease(st.u)), glow: st.u > 0.5 ? glowTo('upperback', st) : null, shake: shake(st) }).svg },
  ytw: { name: 'Y-T-W raises', group: 'post', kind: 'reps', vb: '70 20 260 260', tempo: [1, 1, 1, 0],
    setup: 'Lie face down, forehead on a folded towel. Thumbs pointing up.', cues: ['Y: arms overhead in a Y. T: straight out to the sides. W: elbows pulled down to your ribs', 'Lift your arms a few centimetres, squeeze your shoulder blades', 'Don\'t lift your head or arch your back'],
    phase: { up: 'Lift & squeeze', top: 'Hold', down: 'Lower', bottom: '' },
    draw: st => {
      const shape = ['Y', 'T', 'W'][(st.rep ?? 0) % 3], lift = ease(st.u);
      const A = { Y: { sh: 150, el: 0 }, T: { sh: 92, el: 0 }, W: { sh: 55, el: 100 } }[shape];
      const body = frontBody({ at: [200, 92], back: true, legs: true, scale: 0.78, armL: A, armR: A, glow: lift > 0.4 ? { zone: 'midback', e: effort(st) } : null, fist: true });
      const shadow = `<g opacity="${(0.12 + 0.25 * lift).toFixed(2)}" transform="translate(${(5 * lift).toFixed(1)} ${(7 * lift).toFixed(1)})" style="filter:blur(2px)">${frontBody({ at: [200, 92], back: true, scale: 0.78, armL: A, armR: A }).svg.replace(/fill="[^"]+"/g, 'fill="#0b0d22"').replace(/stroke="(?!none)[^"]+"/g, 'stroke="#0b0d22"')}</g>`;
      return `<rect x="70" y="20" width="260" height="260" class="pr-matTop"/>${shadow}${body.svg}<text x="90" y="60" class="pr-lab">${shape}</text>`;
    } },
  thoracic: { name: 'Upper-back extension', group: 'post', kind: 'reps', vb: '70 18 260 200', tempo: [1.5, 1, 1.5, 0],
    setup: 'Sit on a chair with a backrest that reaches your shoulder blades. Hands behind your head, elbows forward.', cues: ['Lean back over the chair, opening your chest', 'Move from the upper back, not your lower back or neck', 'Breathe out as you lean back'],
    draw: st => props.chair(168, 200) + profileBody({ ...SEAT, torso: lerp(2, -12, ease(st.u)), neck: lerp(4, -8, ease(st.u)), head: 0, hands: { near: 'back', far: 'back' }, bend: 1, glow: st.u > 0.5 ? glowTo('upperback', st) : null }).svg },

  // ---------- neck strength ----------
  dnf: { name: 'Deep neck flexor hold', group: 'neck', kind: 'hold', vb: VB_MAT,
    setup: 'Lie on your back on the floor, knees bent.', cues: ['Nod your chin in first (make a double chin)', 'Then lift your head about 2 cm off the floor', 'Hold. Chin stays tucked: if it pokes up, stop the set'],
    mistakes: ['Chin poking up toward the ceiling', 'Lifting the head high instead of tucking'],
    draw: st => { const u = ease(st.u), nod = Math.min(1, u * 2), lift = Math.max(0, u * 2 - 1);
      return props.mat(20, 380, 240) + profileBody({ ...SUP_MAT, neck: lerp(0, 11, lift), head: lerp(0, 15, nod), glow: u > 0.3 ? glowTo('front', st) : null, shake: shake(st) }).svg; } },
  neck_curl: { name: 'Lying neck curls', group: 'neck', kind: 'reps', vb: VB_BED, tempo: [1, 1, 2, 0], risky: true, kit: 'bed',
    setup: 'Lie on your back on the bed, shoulders at the edge, head and neck off the side. Start with your head level with the bed.', cues: ['Tuck your chin, then curl your chin toward your chest', 'Control the way down (2 seconds): that\'s where the muscle grows', 'Stop at level with the bed. Don\'t let your head hang right back'],
    mistakes: ['Jerking the head up', 'Dropping the head down fast', 'Holding your breath'],
    phase: { up: 'Curl up', top: 'Squeeze', down: 'Lower slowly', bottom: '' },
    draw: st => bedR() + profileBody({ ...SUP_BED, neck: lerp(-8, 50, ease(st.u)), head: lerp(0, 18, ease(st.u)), glow: glowTo('front', st) }).svg + props.arrow(285, 170, 38, -35, 25, st.ph === 'up' ? 1 : 0) },
  neck_ext: { name: 'Lying neck extensions', group: 'neck', kind: 'reps', vb: VB_BED, tempo: [1, 1, 2, 0], risky: true, kit: 'bed',
    setup: 'Lie face down on the bed, shoulders at the edge, head off the side. Let your head lower gently, chin toward your chest.', cues: ['Lift your head until it\'s level with your body, maybe a little above', 'Look at the floor, not forward: don\'t crank your neck back', 'Lower under control for 2 seconds'],
    mistakes: ['Throwing the head back past level', 'Shrugging the shoulders'],
    phase: { up: 'Lift', top: 'Hold level', down: 'Lower slowly', bottom: '' },
    draw: st => bedR() + profileBody({ ...PRO_BED, neck: lerp(42, -6, ease(st.u)), head: lerp(8, 0, ease(st.u)), glow: glowTo('back', st) }).svg + props.arrow(270, 190, 42, 160, 100, st.ph === 'up' ? 1 : 0) },
  side_raise: { name: 'Lying side neck raises', group: 'neck', kind: 'reps', sides: true, switch: 5, vb: VB_BED, tempo: [1, 1, 2, 0], risky: true, kit: 'bed',
    setup: 'Lie on your side on the bed, shoulders at the edge, head off the side. Bottom arm under your chest, top hand on your hip.', cues: ['Lift your top ear toward the ceiling', 'Keep your face pointing forward, no turning', 'Lower under control until your head is level with your body'],
    phase: { up: 'Lift your ear', top: 'Hold', down: 'Lower slowly', bottom: '' },
    draw: st => bedR() + frontBody({ at: [262, 152], rot: 90, tilt: lerp(18, -30, ease(st.u)), legs: true, armL: { sh: 4, el: 0 }, hideR: true, glow: { zone: 'sideL', e: effort(st) } }).svg },
  iso_front: { name: 'Hand press: forward', group: 'neck', kind: 'hold', vb: '80 18 260 220',
    setup: 'Sit tall. Both palms on your forehead.', cues: ['Push your head forward into your hands', 'Your hands push back just as hard: nothing moves', 'Build up over 2 seconds, never jerk'],
    draw: st => props.chair(150, 202) + profileBody({ ...SEAT, hip: [160, 202], hands: { near: 'forehead', far: 'forehead' }, glow: glowTo('front', st), shake: shake(st), eyesShut: st.ph === 'hold' && st.hard }).svg },
  iso_back: { name: 'Hand press: backward', group: 'neck', kind: 'hold', vb: '80 18 260 220',
    setup: 'Sit tall. Hands clasped behind your head.', cues: ['Push your head back into your hands', 'Hands resist: nothing moves', 'Chin level, don\'t look up'],
    draw: st => props.chair(150, 202) + profileBody({ ...SEAT, hip: [160, 202], hands: { near: 'back', far: 'back' }, bend: 1, glow: glowTo('back', st), shake: shake(st) }).svg },
  iso_side: { name: 'Hand press: sideways', group: 'neck', kind: 'hold', sides: true, vb: VB_FRONT,
    setup: 'Sit tall. One palm flat on the side of your head above the ear.', cues: ['Push your head sideways into your hand', 'Hand resists: head stays straight', 'Keep both shoulders down'],
    draw: st => frontBody({ at: [200, 112], hands: st.side < 0 ? { L: 'templeL' } : { R: 'templeR' }, armL: { sh: 8 }, armR: { sh: 8 }, glow: { zone: st.side < 0 ? 'sideL' : 'sideR', e: effort(st) }, shake: shake(st) }).svg },
  towel_ext: { name: 'Towel neck extensions', group: 'neck', kind: 'reps', vb: '80 18 260 220', tempo: [1.5, 0.5, 2, 0], kit: 'towel',
    setup: 'Sit tall. Loop a towel behind your head and hold both ends in front.', cues: ['Pull the towel forward with your hands', 'Slowly tip your head back against it', 'Then let the towel bring your head forward, resisting all the way'],
    phase: { up: 'Head back, against the towel', top: 'Hold', down: 'Resist forward', bottom: '' },
    draw: st => props.chair(150, 202) + profileBody({ ...SEAT, hip: [160, 202], neck: lerp(26, -12, ease(st.u)), head: lerp(12, -4, ease(st.u)), towel: true, sh: 62, el: 30, fist: true, glow: glowTo('back', st) }).svg },
  shrug: { name: 'Backpack shrugs', group: 'neck', kind: 'reps', vb: VB_FULL, tempo: [1, 1, 1.5, 0], kit: 'bag',
    setup: 'Stand tall holding a loaded backpack by its straps, arms straight.', cues: ['Lift your shoulders straight up to your ears', 'Squeeze 1 second at the top', 'Lower under control. No rolling, no bending the arms'],
    phase: { up: 'Shrug up', top: 'Squeeze', down: 'Lower slowly', bottom: '' },
    draw: st => props.floor(296) + frontBody({ at: [200, 64], shrug: ease(st.u), legs: true, bag: true, fist: true, armL: { sh: 6 }, armR: { sh: 6 }, glow: { zone: 'traps', e: effort(st) } }).svg },

  curl_hold: { name: 'Neck curl hold', group: 'neck', kind: 'hold', vb: VB_BED, risky: true, kit: 'bed',
    setup: 'On your back on the bed, shoulders at the edge, head off the side.', cues: ['Tuck your chin, then curl your head up a little above the bed', 'Hold it there: chin tucked, eyes toward your knees', 'Keep breathing, don\'t hold your breath'],
    draw: st => MOVES.neck_curl.draw({ ...st, u: 0.6 * st.u }) },
  ext_hold: { name: 'Neck extension hold', group: 'neck', kind: 'hold', vb: VB_BED, risky: true, kit: 'bed',
    setup: 'Face down on the bed, shoulders at the edge, head off the side.', cues: ['Lift your head until it\'s level with your body', 'Hold it there, eyes on the floor', 'Shoulders down, away from your ears'],
    draw: st => MOVES.neck_ext.draw(st) },
  side_hold: { name: 'Side neck hold', group: 'neck', kind: 'hold', sides: true, switch: 5, vb: VB_BED, risky: true, kit: 'bed',
    setup: 'On your side on the bed, shoulders at the edge, head off the side.', cues: ['Lift your top ear until your head is level with your body', 'Hold it there, face pointing forward', 'Hips and shoulders stay still'],
    draw: st => MOVES.side_raise.draw({ ...st, u: 0.75 * st.u }) },
  curl_pulse: { name: 'Neck curl pulses', group: 'neck', kind: 'reps', pulse: true, vb: VB_BED, tempo: [0.5, 0, 0.5, 0], risky: true, kit: 'bed',
    setup: 'On your back on the bed, head off the side. Curl up to the top first.', cues: ['Small pulses at the top: a few centimetres down and back up', 'Chin stays tucked the whole time', 'Smooth, not jerky: one a second'],
    phase: { up: 'Pulse up', down: 'Small dip' },
    draw: st => MOVES.neck_curl.draw({ ...st, u: 0.55 + 0.45 * st.u }) },
  ext_pulse: { name: 'Neck extension pulses', group: 'neck', kind: 'reps', pulse: true, vb: VB_BED, tempo: [0.5, 0, 0.5, 0], risky: true, kit: 'bed',
    setup: 'Face down on the bed, head off the side. Lift your head level first.', cues: ['Small pulses around level: a few centimetres down and back up', 'Eyes on the floor, don\'t look forward', 'Smooth, not jerky: one a second'],
    phase: { up: 'Pulse up', down: 'Small dip' },
    draw: st => MOVES.neck_ext.draw({ ...st, u: 0.6 + 0.4 * st.u }) },

  // ---------- stretches ----------
  trap_stretch: { name: 'Side neck stretch', group: 'cool', kind: 'hold', sides: true, vb: VB_FRONT,
    setup: 'Sit tall. Hold the seat with one hand.', cues: ['Lower the other ear toward its shoulder', 'Rest that hand on your head, no pulling', 'Breathe slowly; feel it along the side of your neck'],
    draw: st => frontBody({ at: [200, 112], tilt: st.side * lerp(0, 26, ease(st.u)), hands: st.u > 0.5 ? (st.side > 0 ? { R: 'templeL' } : { L: 'templeR' }) : null, armL: { sh: 10 }, armR: { sh: 10 }, glow: st.u > 0.5 ? { zone: st.side > 0 ? 'sideL' : 'sideR', e: 0.4 } : null }).svg },
  pec_stretch: { name: 'Doorway chest stretch', group: 'cool', kind: 'hold', vb: VB_FRONT,
    setup: 'Stand in a doorway. Forearms on the frame, elbows at shoulder height.', cues: ['Step one foot through and lean forward gently', 'Feel the stretch across your chest', 'Chin tucked, ribs down'],
    draw: st => `<rect x="${(88 - 6 * ease(st.u)).toFixed(1)}" y="0" width="14" height="300" class="pr-bedb"/><rect x="${(298 + 6 * ease(st.u)).toFixed(1)}" y="0" width="14" height="300" class="pr-bedb"/>` + frontBody({ at: [200, lerp(108, 112, ease(st.u))], scale: lerp(1, 1.06, ease(st.u)), armL: { sh: 88, el: 90 }, armR: { sh: 88, el: 90 } }).svg },

  // ---------- face ----------
  tongue: { name: 'Tongue posture', group: 'face', kind: 'hold', vb: '0 12 200 188', close: true,
    setup: 'Lips closed, teeth lightly apart.', cues: ['Rest your whole tongue gently on the roof of your mouth, tip just behind your front teeth', 'Gentle: no pushing', 'Breathe through your nose'],
    draw: st => closeSide({ tongue: ease(st.u), air: { dir: (st.t % 6) < 2.4 ? 1 : -1, q: ((st.t % 6) < 2.4 ? (st.t % 6) / 2.4 : ((st.t % 6) - 2.4) / 3.6) % 1 } }) },
  swallow: { name: 'Correct swallow', group: 'face', kind: 'reps', vb: '0 12 200 188', close: true, tempo: [1, 1, 1, 0],
    setup: 'Sip of water in your mouth (optional), lips closed.', cues: ['Tongue up against the roof of your mouth', 'Swallow without your lips or cheeks squeezing', 'Teeth lightly together as you swallow'],
    phase: { up: 'Tongue up', top: 'Swallow', down: 'Relax', bottom: '' },
    draw: st => closeSide({ tongue: ease(st.u), swallow: st.ph === 'top' ? Math.sin(Math.PI * Math.min(1, st.k || 0)) : 0 }) },
  nose_breath: { name: 'Nose breathing', group: 'face', kind: 'timed', vb: '0 12 200 188', close: true, period: 10,
    setup: 'Sit tall, lips closed, tongue resting up.', cues: ['In through your nose for 4', 'Out through your nose for 6, slowly', 'Belly moves, shoulders stay still'],
    draw: st => { const k = st.t % 10, inhale = k < 4; return closeSide({ ring: inhale ? k / 4 : 1 - (k - 4) / 6, air: { dir: inhale ? 1 : -1, q: inhale ? (k / 4 * 2) % 1 : ((k - 4) / 6 * 1.5) % 1 }, tongue: 1 }); } },
  squinch: { name: 'The squinch', group: 'face', kind: 'reps', vb: '0 12 200 188', close: true, tempo: [1, 2, 1, 0],
    setup: 'Look into a mirror or the camera.', cues: ['Raise your lower eyelids slightly, as if the sun is a little bright', 'Upper lids stay where they are', 'Mouth relaxed: practise it with a tiny smile'],
    phase: { up: 'Lift the lower lids', top: 'Hold', down: 'Relax', bottom: '' },
    draw: st => closeFront({ smile: 0.12 + 0.1 * ease(st.u), lid: ease(st.u), cheek: 0.35 * ease(st.u), crinkle: ease(st.u) }) },
  smile_drill: { name: 'Even smile drill', group: 'face', kind: 'reps', vb: '0 12 200 188', close: true, tempo: [1, 2, 1, 0],
    setup: 'In front of a mirror.', cues: ['Smile slowly, lifting both corners evenly', 'Let your cheeks rise and your eyes narrow a little', 'If one side lifts more, lead with the other side'],
    phase: { up: 'Smile', top: 'Hold, both sides even', down: 'Relax', bottom: '' },
    draw: st => closeFront({ smile: ease(st.u), cheek: ease(st.u), lid: 0.3 * ease(st.u), crinkle: 0.5 * ease(st.u) }) },
  jaw_release: { name: 'Jaw release', group: 'face', kind: 'timed', vb: '0 12 200 188', close: true, period: 6,
    setup: 'Find the muscle at the back of your jaw (it bulges when you clench).', cues: ['Small slow circles with two fingers', 'Let your jaw hang a little loose, lips together', 'Great if you clench or grind'],
    draw: st => closeSide({ hand: Math.min(1, st.t * 2), handT: st.t, tension: Math.max(0, 1 - st.t / 20) }) },
  depuff: { name: 'Morning de-puff', group: 'face', kind: 'timed', vb: '0 12 200 188', close: true, period: 4,
    setup: 'Cold water at the sink.', cues: ['Splash your face with cold water', 'Then sweep from beside your nose, out across your cheekbones to your ears, then down your neck', 'Light pressure, like smoothing a sticker'],
    draw: st => st.t < 8 ? closeFront({ splash: st.t }) : closeFront({ hands: ((st.t - 8) % 4) / 4 }) },
};

// Moves that load the neck through range (locked when health answers say so).
export const RISKY = Object.entries(MOVES).filter(([, m]) => m.risky).map(([k]) => k);
// Gentler stand-ins when a move is locked or the kit is missing.
// The pulses have no safe stand-in, so they are left out.
export const SWAP = { neck_curl: 'dnf', neck_ext: 'iso_back', side_raise: 'iso_side', towel_ext: 'iso_back', shrug: 'rolls', curl_hold: 'dnf', ext_hold: 'iso_back', side_hold: 'iso_side' };
// Each move carries its full form guide (form.js).
for (const [id, m] of Object.entries(MOVES)) m.form = FORM[id] || {};
