// What every measurement means, how it is shown, and its typical range.
// Typical ranges are centred on MediaPipe's average adult face (measured the same way), so a growing face will drift.
import { BASE } from './measure.js';

export const GROUPS = [
  ['prop', 'Shape & proportions'],
  ['eyes', 'Eyes & brows'],
  ['nose', 'Nose'],
  ['mouth', 'Lips, mouth & chin'],
  ['profile', 'Side profile'],
  ['sym', 'Symmetry'],
  ['size', 'Real sizes'],
];

// fixed: 'bone' = set by your skeleton (and growth), 'soft' = soft tissue, slowly changeable, 'habit' = changes with habits, 'growth' = still changing a lot as you grow
// side: needs the turned-head part of the scan to be trustworthy.
const M = (id, g, name, o) => ({ id, g, name, mean: o.mean ?? BASE[id], ...o });
export const CATALOG = [
  M('thirds_ml', 'prop', 'Middle vs lower third', { sd: 0.07, d: 2, x: '×', fixed: 'growth', lo: 'longer lower third', hi: 'longer middle third',
    what: 'Brow-to-nose height divided by nose-to-chin height. Around 1 means the two thirds are even.',
    tip: z => z < -1 ? 'A longer lower face is a masculine trait. Keep some fullness at the sides of your hair rather than lots of height on top.'
      : z > 1 ? 'Your lower face is a little short for now. It usually lengthens the most between 13 and 18 as the jaw grows.' : 'Your middle and lower face are well balanced.' }),
  M('lower_split', 'prop', 'Upper lip vs lower lip + chin', { sd: 0.25, d: 2, x: '×', fixed: 'growth', lo: 'longer upper lip', hi: 'taller chin',
    what: 'Lips-to-chin height divided by nose-to-lips height. Classic faces sit near 2: the chin area is about twice the upper lip.',
    tip: z => z < -1 ? 'Your upper lip area is relatively long. A short, neat moustache area (no fuzz) keeps it clean; later, stubble balances it.' : z > 1 ? 'You have a tall chin area, which reads as strong in profile.' : 'Typical split between upper lip and chin.' }),
  M('fwhr', 'prop', 'Face width-to-height (fWHR)', { sd: 0.10, d: 2, x: '×', fixed: 'bone', lo: 'narrower, taller', hi: 'wider, more compact',
    what: 'Cheekbone width divided by the height from brows to upper lip. Higher reads as broader and more compact.',
    tip: z => z > 1 ? 'Wide upper face: short, clean sides with some height on top suit you.' : z < -1 ? 'Narrower upper face: avoid skin-tight sides; keep a little length at the sides for width.' : 'Typical width for your face height.' }),
  M('len_w', 'prop', 'Face length vs width', { sd: 0.06, d: 2, x: '×', fixed: 'growth', lo: 'shorter, wider', hi: 'longer',
    what: 'Brow-top-to-chin length divided by face width.',
    tip: z => z > 1 ? 'Longer face: don\'t stack hair high. A textured crop or fringe and fuller sides balance it.' : z < -1 ? 'Shorter, wider face: height on top and tighter sides make it look longer.' : 'Balanced length and width.' }),
  M('jaw_cheek', 'prop', 'Jaw width vs cheek width', { sd: 0.04, d: 2, x: '×', fixed: 'growth', lo: 'tapered (V-shape)', hi: 'wide, square jaw',
    what: 'Width at the jaw angles divided by cheek width. Jaws widen a lot during and after puberty.',
    tip: z => z > 1 ? 'Wide, square jaw: keep the sides short so it shows.' : z < -1 ? 'Tapered jaw: a stronger neck and, later, stubble add width low on the face. Avoid big volume at the temples.' : 'Typical jaw width.' }),
  M('fore_cheek', 'prop', 'Forehead vs cheek width', { sd: 0.03, d: 2, x: '×', fixed: 'bone', lo: 'narrow forehead', hi: 'wide forehead',
    what: 'Temple width divided by cheek width.', tip: z => z < -1 ? 'Narrower forehead: a fringe or forward texture widens the top of the face.' : z > 1 ? 'Wide forehead: some fringe or texture forward breaks it up.' : 'Typical forehead width.' }),
  M('chin_jaw', 'prop', 'Chin width vs jaw width', { sd: 0.05, d: 2, x: '×', fixed: 'growth', lo: 'pointed chin', hi: 'broad chin',
    what: 'How wide the chin is compared with the jaw angles.', tip: z => z < -1 ? 'Pointed chin: later, a short beard or chin stubble squares it off.' : z > 1 ? 'Broad, strong chin.' : 'Typical chin width.' }),
  M('midface', 'prop', 'Midface ratio', { sd: 0.07, d: 2, x: '×', fixed: 'bone', lo: 'longer midface', hi: 'compact midface',
    what: 'Pupil distance divided by the height from the pupils to the upper lip.', tip: () => 'Set by bone. Nose breathing and good posture help the middle of the face look its best as it grows.' }),
  M('esr', 'prop', 'Eye spacing vs face width', { sd: 0.015, d: 3, x: '×', fixed: 'bone', lo: 'close-set', hi: 'wide-set',
    what: 'Distance between pupils divided by face width.', tip: () => 'Set by bone, and very stable.' }),

  M('tilt', 'eyes', 'Canthal tilt', { sd: 3, d: 1, x: '°', fixed: 'bone', lo: 'outer corners lower', hi: 'outer corners higher',
    what: 'Angle from the inner to the outer eye corner. Positive means the outer corners sit higher.',
    tip: z => z < -1 ? 'For photos, a slight "squinch" (raise your lower eyelids a little) makes eyes look sharper whatever the tilt. Sleep and treating allergies cut the tired look.' : 'Good tilt. A slight squinch in photos makes your eyes look even sharper.' }),
  M('eye_ratio', 'eyes', 'Inner-corner gap vs eye width', { sd: 0.10, d: 2, x: '×', fixed: 'bone', lo: 'closer inner corners', hi: 'wider inner gap',
    what: 'Gap between the inner eye corners divided by the width of one eye.', tip: () => 'Set by bone.' }),
  M('eye_open', 'eyes', 'Eye openness at rest', { sd: 0.04, d: 2, x: '×', fixed: 'soft', lo: 'narrower, hooded', hi: 'wide open',
    what: 'Eye height divided by eye width with a relaxed face. Tiredness and allergies make it smaller.',
    tip: z => z < -1 ? 'Narrower opening reads as intense, which is fine. If it\'s from tiredness, 9 hours of sleep shows here first.' : z > 1 ? 'Wide-open eyes. In photos, a slight squinch looks more confident than wide eyes.' : 'Typical eye opening.' }),
  M('brow_gap', 'eyes', 'Brow-to-eye gap', { sd: 0.12, d: 2, x: '×', fixed: 'soft', lo: 'low-set brows', hi: 'high-set brows',
    what: 'Height of the brows above the upper eyelid, against eye width. Low brows read as intense.',
    tip: z => z > 1 ? 'Higher brows: keep them full and straight; never pluck the top edge.' : 'Keep your brows full. Only tidy the unibrow area and strays under the brow.' }),
  M('brow_arch', 'eyes', 'Brow arch', { sd: 0.06, d: 2, x: '×', fixed: 'soft', lo: 'straight', hi: 'arched',
    what: 'How much the middle of the brow rises above a straight line from start to tail.',
    tip: z => z > 1 ? 'Arched brows: brushing them straight across with a little clear gel flattens the arch.' : 'Straighter brows read as masculine. Brush them up and across.' }),
  M('eye_depth', 'eyes', 'Eye depth', { sd: 2, d: 1, x: ' mm', fixed: 'bone', side: 1, lo: 'prominent eyes', hi: 'deep-set eyes',
    what: 'How far the eyelids sit behind the brow ridge.',
    tip: z => z > 1 ? 'Deep-set eyes cast more shadow, so dark circles show more. Sleep, sunscreen and allergy care help.' : 'Typical eye depth.' }),

  M('nose_w', 'nose', 'Nose width vs eye gap', { sd: 0.08, d: 2, x: '×', fixed: 'growth', lo: 'narrow nose', hi: 'wide nose',
    what: 'Nostril width divided by the gap between the inner eye corners. Classic faces sit near 1.',
    tip: z => z > 1 ? 'Phone front cameras held close make noses look much bigger. Take photos with the back camera at 2× from further away.' : 'Typical nose width.' }),
  M('nose_len', 'nose', 'Nose length', { sd: 0.05, d: 2, x: '×', fixed: 'growth', lo: 'short nose', hi: 'long nose',
    what: 'Nose length (between the eyes to the nose base) against the middle third.', tip: () => 'Noses keep growing through the teen years.' }),
  M('nose_proj', 'nose', 'Nose projection', { sd: 0.06, d: 2, x: '×', fixed: 'growth', side: 1, lo: 'flatter', hi: 'more projected',
    what: 'How far the tip sticks out, against nose length.', tip: () => 'Set by growth. Shoot photos from a little further away so it isn\'t exaggerated.' }),
  M('nasolabial', 'nose', 'Nose–lip angle', { sd: 8, d: 0, x: '°', fixed: 'growth', side: 1, lo: 'tip points down', hi: 'tip turned up',
    what: 'Angle between the underside of the nose and the upper lip, from the side.', tip: () => 'Set by growth and teeth position.' }),
  M('nasofrontal', 'nose', 'Nose–forehead angle', { sd: 6, d: 0, x: '°', fixed: 'bone', side: 1, lo: 'deep bridge', hi: 'shallow bridge',
    what: 'Angle where the forehead meets the nose, from the side.', tip: () => 'Set by bone.' }),

  M('mouth_nose', 'mouth', 'Mouth width vs nose width', { sd: 0.10, d: 2, x: '×', fixed: 'growth', lo: 'narrow mouth', hi: 'wide mouth',
    what: 'Mouth width divided by nose width.', tip: () => 'Set by growth.' }),
  M('lip_ratio', 'mouth', 'Lower vs upper lip', { sd: 0.30, d: 2, x: '×', fixed: 'soft', lo: 'fuller upper lip', hi: 'fuller lower lip',
    what: 'Lower lip height divided by upper lip height. Around 1.5 is common.', tip: () => 'Lip balm with SPF keeps lips smooth; cracked lips look worse than any shape.' }),
  M('lip_full', 'mouth', 'Lip fullness', { sd: 0.07, d: 2, x: '×', fixed: 'soft', lo: 'thinner lips', hi: 'fuller lips',
    what: 'Total lip height divided by mouth width.', tip: () => 'Keep them hydrated. Don\'t lick or bite them.' }),
  M('corners', 'mouth', 'Mouth corners at rest', { sd: 2.5, d: 1, x: '°', fixed: 'habit', lo: 'corners down', hi: 'corners up',
    what: 'Angle of the mouth corners against the middle of the lips, relaxed. Down-turned corners read as grumpy.',
    tip: z => z < -0.7 ? 'Your resting corners sit a little low. A relaxed face with a tiny lift at the corners reads friendlier. It\'s a habit you can train.' : 'Neutral to upturned resting mouth. Friendly look.' }),
  M('chin_h', 'mouth', 'Chin height', { sd: 0.05, d: 2, x: '×', fixed: 'growth', lo: 'short chin', hi: 'tall chin',
    what: 'Height from the lower lip crease to the chin, against the lower third.', tip: z => z < -1 ? 'Short chin for now. The chin grows forward and down a lot during puberty.' : 'Typical chin height.' }),

  M('eline_u', 'profile', 'Upper lip vs E-line', { sd: 2.2, d: 1, x: ' mm', fixed: 'bone', side: 1, lo: 'behind the line', hi: 'in front of the line',
    what: 'From the side: distance of the upper lip from a line from nose tip to chin. Negative = behind it.',
    tip: z => z > 1.3 ? 'Lips sit forward of the nose-chin line, often because of teeth position. Ask a dentist or orthodontist; it\'s easiest to fix while you\'re growing.' : 'Typical lip position in profile.' }),
  M('eline_l', 'profile', 'Lower lip vs E-line', { sd: 2.2, d: 1, x: ' mm', fixed: 'bone', side: 1, lo: 'behind the line', hi: 'in front of the line',
    what: 'From the side: distance of the lower lip from the nose-chin line.', tip: z => z > 1.3 ? 'Lower lip sits forward; often teeth or bite. Worth an orthodontist check.' : 'Typical lower lip position.' }),
  M('convexity', 'profile', 'Profile convexity', { sd: 4, d: 0, x: '°', fixed: 'growth', side: 1, lo: 'more convex (chin back)', hi: 'straighter profile',
    what: 'Angle at the nose base between the brow and the chin, from the side. Lower = the chin sits further back.',
    tip: z => z < -1 ? 'Chin sits back a bit, very common at your age because the lower jaw grows later than the upper. Head-up posture, nose breathing and lips closed at rest show it at its best. An orthodontist can check your bite.' : 'Balanced profile.' }),
  M('chin_vs_lip', 'profile', 'Chin vs lower lip', { sd: 2.5, d: 1, x: ' mm', fixed: 'growth', side: 1, lo: 'chin behind lip', hi: 'chin forward',
    what: 'How far the chin point sits in front of (+) or behind (−) the lower lip crease.', tip: z => z < -1 ? 'Chin sits behind the lip line. Forward head posture makes this look worse; chin tucks and neck training help it read stronger.' : 'Good chin projection.' }),
  M('gonial', 'profile', 'Jaw angle', { sd: 6, d: 0, x: '°', fixed: 'growth', side: 1, lo: 'sharper, squarer', hi: 'steeper, softer',
    what: 'Angle at the back corner of the jaw (soft tissue). Lower = squarer.',
    tip: z => z > 0.7 ? 'Softer jaw angle. What actually sharpens how it looks: a stronger neck, upright posture, healthy body fat and the growth still to come.' : 'Defined jaw angle. Posture and a strong neck keep it on show.' }),

  M('sym', 'sym', 'Overall symmetry', { mean: 92, sd: 3, d: 0, x: '/100', fixed: 'bone', lo: 'less symmetric', hi: 'more symmetric',
    what: 'How closely the two halves of your face mirror each other. Nobody is 100; differences under 2 mm are invisible to others.',
    tip: () => 'Sleeping on one side, chewing on one side and always tilting your head one way can add small differences. Mix them up.' }),
  M('sym_eyes', 'sym', 'Eyes', { mean: 1.5, sd: 0.7, d: 1, x: ' mm', fixed: 'bone', lo: 'very even', hi: 'uneven', what: 'Average left/right mismatch of the eye outline.', tip: () => '' }),
  M('sym_brows', 'sym', 'Brows', { mean: 1.5, sd: 0.7, d: 1, x: ' mm', fixed: 'soft', lo: 'very even', hi: 'uneven', what: 'Average left/right mismatch of the brows. Brows are partly habit (raising one) and grooming.', tip: z => z > 1 ? 'One brow sits higher. Brush both the same way and avoid raising one out of habit.' : '' }),
  M('sym_mouth', 'sym', 'Mouth', { mean: 1.5, sd: 0.7, d: 1, x: ' mm', fixed: 'soft', lo: 'very even', hi: 'uneven', what: 'Average left/right mismatch of the lips at rest.', tip: () => '' }),
  M('sym_jaw', 'sym', 'Jaw', { mean: 1.5, sd: 0.7, d: 1, x: ' mm', fixed: 'bone', lo: 'very even', hi: 'uneven', what: 'Average left/right mismatch of the jawline.', tip: z => z > 1 ? 'Try to chew on both sides evenly.' : '' }),
  M('nose_dev', 'sym', 'Nose tip off-centre', { mean: 1.0, sd: 0.8, d: 1, x: ' mm', fixed: 'bone', lo: 'centred', hi: 'off-centre', what: 'How far the nose tip sits from your face\'s midline.', tip: () => '' }),
  M('chin_dev', 'sym', 'Chin off-centre', { mean: 1.0, sd: 0.8, d: 1, x: ' mm', fixed: 'bone', lo: 'centred', hi: 'off-centre', what: 'How far the chin point sits from the midline.', tip: () => '' }),

  M('ipd_mm', 'size', 'Pupil distance', { sd: 0, d: 1, x: ' mm', fixed: 'growth', what: 'Centre of one pupil to the other. Handy for glasses (an optician\'s reading is more exact).' }),
  M('face_w_mm', 'size', 'Face width', { sd: 0, d: 0, x: ' mm', fixed: 'growth', what: 'Side to side at the cheekbones, as the face mesh sees it.' }),
  M('jaw_w_mm', 'size', 'Jaw width', { sd: 0, d: 0, x: ' mm', fixed: 'growth', what: 'Between the jaw angles.' }),
  M('face_h_mm', 'size', 'Face height', { sd: 0, d: 0, x: ' mm', fixed: 'growth', what: 'Between the brows down to the chin.' }),
  M('nose_w_mm', 'size', 'Nose width', { sd: 0, d: 1, x: ' mm', fixed: 'growth', what: 'Across the nostrils.' }),
  M('mouth_w_mm', 'size', 'Mouth width', { sd: 0, d: 1, x: ' mm', fixed: 'growth', what: 'Corner to corner, relaxed.' }),
  M('eye_w_mm', 'size', 'Eye width', { sd: 0, d: 1, x: ' mm', fixed: 'bone', what: 'Inner to outer corner of one eye.' }),
];
export const BY_ID = Object.fromEntries(CATALOG.map(c => [c.id, c]));
export const FIXED_WORD = { bone: 'Set by bone', growth: 'Still growing', soft: 'Slowly changeable', habit: 'Changeable' };

export function fmtNum(v, d) { return Number.isFinite(v) ? v.toFixed(d).replace(/^-/, '−') : '–'; }
export function fmtVal(c, v) { return fmtNum(v, c.d) + (c.x === '×' ? '' : c.x); }

// Where a value sits against the typical range: z score and a plain word.
export function place(c, v) {
  if (!c.sd) return { z: 0, word: '' };
  const z = (v - c.mean) / c.sd, a = Math.abs(z);
  // for left/right differences, below average just means more even: no 'a bit'
  const word = a < 1 ? 'typical' : c.g === 'sym' && z < 0 ? c.lo : (a < 2 ? 'a bit ' : '') + (z < 0 ? c.lo : c.hi);
  return { z, word };
}
