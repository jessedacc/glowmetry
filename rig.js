// SVG figure for the follow-along videos: a full body in profile or from the front, lying, sitting or standing,
// with props (bed, wall, backpack, towel), hands that hold onto the head (2-bone IK), muscle glow and effort shake.
// Plus the close-up heads used by the face drills.
const r1 = n => Math.round(n * 10) / 10;
const rad = d => d * Math.PI / 180;
const lerp = (a, b, p) => a + (b - a) * p;
export const ease = p => p < .5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
export const SK = '#d99f78', SKD = '#bf835e', SKDD = '#9c6446', HAIR = '#2a2238', INK = '#1f1a2e', LIP = '#a9544a', TONGUE = '#de6f7c';

// ---------- head art (side view facing right; origin = top of the neck; ~104 units chin to crown) ----------
const HEAD_SIDE = `<path fill="${SK}" d="M-16 2C-30 -4 -44 -24 -43 -46C-42 -72 -20 -89 4 -89C26 -89 38 -76 39 -60C40 -54 39 -50 38 -47C40 -42 46 -34 50 -27C51 -25 49 -23 46 -23L40 -22C41 -19 42 -17 41 -15C40 -14 39 -13.5 38 -13C40 -12 40.5 -9 39 -7C37 -5 36 -4 36 -2C39 1 39 6 34 8C26 11 14 10 6 6Z"/>
<path d="M-5 -27C-4 -14 -1 -4 6 3" fill="none" stroke="${SKD}" stroke-width="1.6" stroke-linecap="round"/>
<ellipse cx="-3" cy="-40" rx="7" ry="11" fill="${SKD}"/><path d="M-3 -47C1 -45 1 -36 -3 -34" fill="none" stroke="${SKDD}" stroke-width="1.4"/>
<path d="M22 -50Q27 -53.5 32 -50Q27 -48 22 -50Z" fill="${INK}"/>
<path d="M19 -58Q27 -62 35 -58" fill="none" stroke="${HAIR}" stroke-width="2.6" stroke-linecap="round"/>
<path d="M41 -25.5Q43 -24 45 -24.5" fill="none" stroke="${SKDD}" stroke-width="1.3" stroke-linecap="round"/>`;
const HAIR_SIDE = `<path fill="${HAIR}" d="M-41 -32C-50 -62 -32 -95 4 -94C29 -93 45 -80 41 -61C34 -68 24 -71 12 -70C2 -69 -8 -64 -12 -55C-18 -54 -22 -49 -24 -41C-30 -41 -36 -38 -41 -32Z"/>`;
const MOUTH_SIDE = `<path d="M32 -13.6L38 -13" stroke="${LIP}" stroke-width="1.6" stroke-linecap="round"/>`;
const EYE_SHUT = `<path d="M22 -50Q27 -48 32 -50" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>`;
// anchor points on the side head (art units)
const HEAD_PTS = { forehead: [37, -62], back: [-41, -52], temple: [10, -62], ear: [-3, -40], chin: [33, 7], crown: [0, -92], jaw: [-6, -6], top: [-20, -86] };

const HAND = `<path fill="${SK}" stroke="${SKDD}" stroke-width="1" stroke-linejoin="round" d="M-9 2V-10a2.3 2.3 0 0 1 4.6 0V-1V-13a2.3 2.3 0 0 1 4.6 0V-1V-12a2.3 2.3 0 0 1 4.6 0V-1V-9a2.3 2.3 0 0 1 4.6 0V6C4.8 16 0 20-4 20C-9 20-12 14-12 10L-15 4C-16 1-12 0-10 3Z"/>`;
const FIST = `<rect x="-9" y="-9" width="18" height="18" rx="7" fill="${SK}" stroke="${SKDD}" stroke-width="1"/>`;

// ---------- front head (origin = base of the neck; face spans to about -118) ----------
const FACE_FRONT_NECK = `<path fill="${SKD}" d="M-13 -40V6Q0 12 13 6V-40Z"/>`;
function frontHead(o = {}) {
  const turn = o.turn || 0, tx = r1(turn * 13), smile = o.smile || 0, lid = o.lid || 0, cheek = o.cheek || 0, crinkle = o.crinkle || 0;
  if (o.back) {
    return `<ellipse cx="-36" cy="-70" rx="6" ry="11" fill="${SKD}"/><ellipse cx="36" cy="-70" rx="6" ry="11" fill="${SKD}"/>
<path fill="${SK}" d="M0 -111C22 -111 36 -96 36 -74C36 -56 32 -44 24 -34C16 -26 8 -24 0 -24C-8 -24 -16 -26 -24 -34C-32 -44 -36 -56 -36 -74C-36 -96 -22 -111 0 -111Z"/>
<path fill="${HAIR}" d="M-37 -66C-42 -104 -20 -119 2 -118C26 -117 42 -103 37 -66C36 -54 30 -46 24 -44C10 -40 -10 -40 -24 -44C-30 -46 -36 -54 -37 -66Z"/>`;
  }
  const wc = r1(12 + 3 * smile), yc = r1(-39.6 - 3.4 * smile), cc = r1(-39.2 + 2.8 * smile);
  const eye = m => {
    const X = x => r1(m * x + tx), ym = lerp(-71.5, -73.6, lid), c = r1(2 * ym + 74);
    if (o.shut) return `<path d="M${X(25)} -74Q${X(17)} -71 ${X(9)} -74" fill="none" stroke="${INK}" stroke-width="1.7" stroke-linecap="round"/>`;
    return `<path d="M${X(25)} -74Q${X(17)} -80 ${X(9)} -74Q${X(17)} -69 ${X(25)} -74Z" fill="#fff"/>
<circle cx="${X(17)}" cy="-74.3" r="3.6" fill="#3b2a20"/><circle cx="${r1(X(17) - 1)}" cy="-75.4" r="1" fill="#fff"/>
<path fill="${SK}" d="M${X(26.5)} -74Q${X(17)} ${c} ${X(7.5)} -74L${X(7.5)} -67L${X(26.5)} -67Z"/>
<path d="M${X(25)} -74Q${X(17)} ${c} ${X(9)} -74" fill="none" stroke="${SKD}" stroke-width="1.2"/>
<path d="M${X(25.5)} -74Q${X(17)} -80.5 ${X(8.5)} -74" fill="none" stroke="${INK}" stroke-width="1.7" stroke-linecap="round"/>
${crinkle ? `<path opacity="${r1(crinkle)}" d="M${X(28)} -76l${r1(m * 3.5)} -2M${X(28.5)} -73.5h${r1(m * 4)}M${X(28)} -71l${r1(m * 3.5)} 2" stroke="${SKDD}" stroke-width="1.1" stroke-linecap="round"/>` : ''}`;
  };
  const earL = r1(-36 + Math.max(0, turn) * 4), earR = r1(36 + Math.min(0, turn) * 4);
  return `<ellipse cx="${earL}" cy="-70" rx="${r1(6 - Math.max(0, -turn) * 3)}" ry="11" fill="${SKD}"/><ellipse cx="${earR}" cy="-70" rx="${r1(6 - Math.max(0, turn) * 3)}" ry="11" fill="${SKD}"/>
<path fill="${SK}" d="M0 -111C22 -111 36 -96 36 -74C36 -56 32 -44 24 -34C16 -26 8 -24 0 -24C-8 -24 -16 -26 -24 -34C-32 -44 -36 -56 -36 -74C-36 -96 -22 -111 0 -111Z"/>
<path fill="${HAIR}" d="M-37 -72C-41 -104 -20 -119 2 -118C26 -117 41 -103 37 -72C34 -87 26 -97 12 -99C0 -95 -14 -97 -24 -93C-32 -89 -35 -81 -37 -72Z"/>
<g transform="translate(${tx} 0)"><path d="M-26 -85Q-18 -89 -9 -86M26 -85Q18 -89 9 -86" fill="none" stroke="${HAIR}" stroke-width="3" stroke-linecap="round"/></g>
<ellipse cx="${r1(-22 + tx)}" cy="${r1(-55 - 3 * cheek)}" rx="7.5" ry="4.5" fill="#ff9b71" opacity="${r1(.12 + .4 * cheek)}"/><ellipse cx="${r1(22 + tx)}" cy="${r1(-55 - 3 * cheek)}" rx="7.5" ry="4.5" fill="#ff9b71" opacity="${r1(.12 + .4 * cheek)}"/>
${eye(-1)}${eye(1)}
${cheek > .05 ? `<path opacity="${r1(.6 * cheek)}" d="M${r1(-24 + tx)} -66Q${r1(-17 + tx)} -63 ${r1(-10 + tx)} -66M${r1(24 + tx)} -66Q${r1(17 + tx)} -63 ${r1(10 + tx)} -66" fill="none" stroke="${SKD}" stroke-width="1.2" stroke-linecap="round"/>` : ''}
<path d="M${r1(tx * 1.3)} -72C${r1(tx * 1.3 - 1)} -64 ${r1(tx * 1.3 - 5)} -57 ${r1(tx * 1.3 - 6)} -53C${r1(tx * 1.3 - 3)} -50 ${r1(tx * 1.3 + 3)} -50 ${r1(tx * 1.3 + 6)} -53" fill="none" stroke="${SKDD}" stroke-width="1.5" stroke-linecap="round"/>
<g transform="translate(${tx} 0)"><path d="M${-wc} ${yc}Q0 ${cc} ${wc} ${yc}" fill="none" stroke="${LIP}" stroke-width="2.6" stroke-linecap="round"/><path d="M-5 -34.6Q0 -33.2 5 -34.6" fill="none" stroke="${SKD}" stroke-width="1.2" stroke-linecap="round" opacity=".6"/></g>`;
}

// ---------- vectors ----------
const dir = a => [Math.sin(rad(a)), -Math.cos(rad(a))];          // 0 = up, + = clockwise on screen
const add = (p, d, l) => [p[0] + d[0] * l, p[1] + d[1] * l];
const P = p => `${r1(p[0])} ${r1(p[1])}`;
function seg(a, b, w, col, extra = '') { return `<path d="M${P(a)}L${P(b)}" stroke="${col}" stroke-width="${r1(w)}" stroke-linecap="round" fill="none" ${extra}/>`; }
// two-bone IK: elbow position for shoulder s, target t; bend = +1/-1 picks the side
function ik(s, t, L1, L2, bend) {
  let dx = t[0] - s[0], dy = t[1] - s[1], d = Math.hypot(dx, dy);
  const max = L1 + L2 - 0.5; if (d > max) { t = [s[0] + dx / d * max, s[1] + dy / d * max]; dx = t[0] - s[0]; dy = t[1] - s[1]; d = max; }
  const a = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
  const base = Math.atan2(dy, dx) + bend * a;
  return { e: [s[0] + Math.cos(base) * L1, s[1] + Math.sin(base) * L1], t };
}
// local head point → world (head drawn at N, rotated by ang, mirrored by face, scale k)
function headPt(N, ang, face, k, pt) {
  const x = pt[0] * face * k, y = pt[1] * k, c = Math.cos(rad(ang)), s = Math.sin(rad(ang));
  return [N[0] + x * c - y * s, N[1] + x * s + y * c];
}

// ---------- the body in profile ----------
// pose: { hip:[x,y], torso (deg, 0 = up, + clockwise), face (+1 front to the right of the torso direction, -1 the other way),
//   neck, head (flexion toward the front, deg), sh, el (near arm flexion), sh2, el2 (far arm), hipF, knee (near leg), hipF2, knee2,
//   hands: { near: 'forehead'|'back'|'chin'|... | [x,y] world, far: ... }, eyesShut, glow: { zone, e }, shake }
const U = 46;                                   // one head height in scene units
const L = { neck: 0.42 * U, torso: 2.45 * U, ua: 1.3 * U, fa: 1.15 * U, th: 1.95 * U, sh: 1.85 * U };
const K_HEAD = U / 104;
export function profileBody(p) {
  const face = p.face ?? 1, k = K_HEAD;
  const at = p.torso ?? 0, an = at + face * (p.neck ?? 0), ah = an + face * (p.head ?? 0) + (p.shake ? Math.sin(p.shake * 50) * 0.6 : 0);
  // front normal: for face = +1 and the torso pointing up (d = [0,-1]) it is [1, 0]
  const H = p.hip, d = dir(at), nn = [face * (-d[1]), face * d[0]];
  const C7 = add(H, d, L.torso), N = add(C7, dir(an), L.neck);
  const SH = add(add(C7, d, -0.32 * U), nn, 0.12 * U);                       // shoulder joint
  const out = [];
  const shirt = 'var(--shirt, #2433f0)', shirt2 = 'var(--shirt2, #1820b8)', pants = 'var(--pants, #2a2f4a)', pants2 = 'var(--pants2, #1d2136)';
  const legs = (hipF, knee, col, colS, far) => {
    const th = add(H, dir(at + 180 - face * hipF), L.th), sh = add(th, dir(at + 180 - face * hipF + face * knee), L.sh);
    const ft = add(sh, dir(at + 180 - face * hipF + face * knee - face * 90), 0.62 * U);
    return seg(H, th, 0.62 * U, col) + seg(th, sh, 0.46 * U, col) + seg(sh, ft, 0.24 * U, far ? '#141626' : '#23263a') + seg(add(sh, dir(at + 180 - face * hipF + face * knee), -0.25 * U), sh, 0.36 * U, colS);
  };
  const handAt = (sh, el) => { const ua0 = at + 180 - face * sh, E = add(SH, dir(ua0), L.ua); return add(E, dir(ua0 - face * el), L.fa); };
  if (p.towel) p._hand = handAt(p.sh ?? 0, p.el ?? 0);
  const arm = (sh, el, col, far, hand) => {
    let E, T;
    const ua0 = at + 180 - face * sh;
    if (hand) {
      const tgt = Array.isArray(hand) ? hand : headPt(N, ah, face, k, HEAD_PTS[hand]);
      const r = ik(SH, tgt, L.ua, L.fa, (p.bend ?? 1) * face); E = r.e; T = r.t;
    } else { E = add(SH, dir(ua0), L.ua); T = add(E, dir(ua0 - face * el), L.fa); }
    const skin = far ? SKD : SK;
    return seg(E, T, 0.3 * U, skin) + seg(SH, E, 0.4 * U, col) + `<g transform="translate(${P(T)}) rotate(${r1(Math.atan2(T[1] - E[1], T[0] - E[0]) * 180 / Math.PI - 90)}) scale(${r1(0.9 * U / 40)})">${p.fist ? FIST : HAND}</g>`;
  };
  // far limbs first
  out.push(legs(p.hipF2 ?? p.hipF ?? 0, p.knee2 ?? p.knee ?? 0, pants2, '#3a3f58', true));
  if (!p.noFarArm) out.push(arm(p.sh2 ?? p.sh ?? 0, p.el2 ?? p.el ?? 0, shirt2, true, p.hands?.far));
  // torso (a soft capsule along hip→C7, chest forward)
  const T = (u, w) => add(add(H, d, L.torso * u), nn, w * U);
  const torso = `<path fill="${shirt}" d="M${P(T(0, -0.52))}C${P(T(0.3, -0.62))} ${P(T(0.72, -0.72))} ${P(T(0.95, -0.42))}Q${P(T(1.05, -0.05))} ${P(T(0.98, 0.32))}C${P(T(0.86, 0.66))} ${P(T(0.6, 0.7))} ${P(T(0.42, 0.56))}C${P(T(0.25, 0.5))} ${P(T(0.08, 0.6))} ${P(T(0, 0.5))}Z"/>`;
  out.push(legs(p.hipF ?? 0, p.knee ?? 0, pants, '#4a5070', false));
  out.push(seg(add(H, d, 0.08 * U), add(H, d, -0.1 * U), 0.95 * U, pants));
  out.push(seg(C7, add(C7, dir(an), L.neck * 1.05), 0.44 * U, SKD));
  out.push(torso);
  if (p.glow) out.push(glowProfile(p.glow, C7, N, an, face, H, d, nn));
  // head
  out.push(`<g transform="translate(${P(N)}) rotate(${r1(ah)}) scale(${r1(face * k * 1000) / 1000} ${r1(k * 1000) / 1000})">${HEAD_SIDE}${p.eyesShut ? `<path d="M22 -50Q27 -53.5 32 -50Q27 -48 22 -50Z" fill="${SK}"/>${EYE_SHUT}` : ''}${MOUTH_SIDE}${HAIR_SIDE}</g>`);
  if (p.towel) {
    // towel cups the back of the head and runs forward along the side of the neck to the hands
    const occ = headPt(N, ah, face, k, [-40, -36]), jaw = headPt(N, ah, face, k, [-4, 2]);
    const hand = p._hand || add(add(C7, dir(at), 0.1 * U), nn, 1.5 * U);
    out.push(`<path d="M${P(occ)}Q${P(jaw)} ${P(hand)}" stroke="#f1e6d0" stroke-width="${r1(0.24 * U)}" fill="none" stroke-linecap="round"/><path d="M${P(occ)}Q${P(headPt(N, ah, face, k, [-52, -20]))} ${P(headPt(N, ah, face, k, [-30, 4]))}" stroke="#e5d6b8" stroke-width="${r1(0.24 * U)}" fill="none" stroke-linecap="round"/>`);
  }
  out.push(arm(p.sh ?? 0, p.el ?? 0, shirt, false, p.hands?.near));
  return { svg: out.join(''), N, C7, SH, H, ah, head: pt => headPt(N, ah, face, k, pt) };
}
function glowProfile(g, C7, N, an, face, H, d, nn) {
  const e = Math.max(0, Math.min(1, g.e ?? 1)), op = r1(0.25 + 0.55 * e);
  const mid = [(C7[0] + N[0]) / 2, (C7[1] + N[1]) / 2], nd = dir(an), side = [face * -nd[1], face * nd[0]];
  const at = Math.atan2(nd[1], nd[0]) * 180 / Math.PI + 90;
  const zones = {
    front: add(mid, side, 0.2 * U), back: add(mid, side, -0.2 * U), neck: mid,
    upperback: add(add(C7, d, -0.55 * U), nn, -0.45 * U),
  };
  const c = zones[g.zone] || mid, rx = g.zone === 'upperback' ? 0.55 * U : 0.2 * U, ry = g.zone === 'upperback' ? 0.8 * U : 0.42 * U;
  return `<ellipse class="glow" cx="${r1(c[0])}" cy="${r1(c[1])}" rx="${r1(rx)}" ry="${r1(ry)}" transform="rotate(${r1(at)} ${r1(c[0])} ${r1(c[1])})" opacity="${op}"/>`;
}

// ---------- the body from the front (or back) ----------
// pose: { at:[x,y] base of the neck, rot (whole-figure rotation, deg), tilt (head side bend, + = toward the figure's left / screen right),
//   nod, turn (-1..1), shrug (0..1), armL/armR: { sh: abduction from hanging (deg), el: elbow bend (deg), fw: forward (0..1) }, back (seen from behind),
//   hands: { L: 'templeL'|..., R: ... }, glow: { zone: 'sideL'|'sideR'|'traps'|'midback', e }, legs: bool, lying: bool, scale }
export function frontBody(p) {
  const s = p.scale ?? 1, at = p.at, out = [];
  const sh = p.shrug || 0, tilt = (p.tilt || 0) + (p.shake ? Math.sin(p.shake * 50) * 0.6 : 0);
  const hw = 1.12 * U;                                       // half shoulder width
  const shY = -0.05 * U - sh * 0.34 * U;
  const SHL = [-hw, shY + 0.32 * U], SHR = [hw, shY + 0.32 * U];
  const shirt = p.back ? 'var(--shirt2, #1820b8)' : 'var(--shirt, #2433f0)';
  // torso
  const torsoH = 2.3 * U;
  out.push(`<path fill="${shirt}" d="M${-hw - 0.08 * U} ${r1(shY + 0.3 * U)}Q${-hw} ${r1(shY)} ${r1(-0.4 * U)} ${r1(shY - 0.06 * U)}L${r1(0.4 * U)} ${r1(shY - 0.06 * U)}Q${hw} ${r1(shY)} ${r1(hw + 0.08 * U)} ${r1(shY + 0.3 * U)}L${r1(0.82 * U)} ${r1(torsoH)}L${r1(-0.82 * U)} ${r1(torsoH)}Z"/>`);
  if (p.legs) out.push(`<path fill="var(--pants, #2a2f4a)" d="M${r1(-0.84 * U)} ${r1(torsoH - 0.1 * U)}H${r1(0.84 * U)}L${r1(0.78 * U)} ${r1(torsoH + 3.6 * U)}H${r1(0.12 * U)}L0 ${r1(torsoH + 0.7 * U)}L${r1(-0.12 * U)} ${r1(torsoH + 3.6 * U)}H${r1(-0.78 * U)}Z"/>`);
  if (p.glow && ['traps', 'midback'].includes(p.glow.zone)) {
    const e = p.glow.e ?? 1, op = r1(0.25 + 0.55 * e);
    out.push(p.glow.zone === 'traps' ? `<path class="glow" opacity="${op}" d="M${r1(-0.85 * U)} ${r1(shY + 0.1 * U)}Q${r1(-0.3 * U)} ${r1(shY - 0.32 * U)} 0 ${r1(-0.4 * U)}Q${r1(0.3 * U)} ${r1(shY - 0.32 * U)} ${r1(0.85 * U)} ${r1(shY + 0.1 * U)}Q0 ${r1(shY + 0.3 * U)} ${r1(-0.85 * U)} ${r1(shY + 0.1 * U)}Z"/>`
      : `<ellipse class="glow" opacity="${op}" cx="0" cy="${r1(0.7 * U)}" rx="${r1(0.75 * U)}" ry="${r1(0.55 * U)}"/>`);
  }
  // head (rotates around the base of the neck)
  const k = 0.5;
  const headG = `<g transform="rotate(${r1(tilt)}) translate(0 ${r1(-sh * 0.1 * U)}) scale(${r1(k * 1000) / 1000})">${FACE_FRONT_NECK}${frontHead({ back: p.back, turn: p.turn, smile: p.smile, shut: p.eyesShut })}</g>`;
  if (p.glow && /^side/.test(p.glow.zone)) {
    const e = p.glow.e ?? 1, sgn = p.glow.zone === 'sideR' ? 1 : -1;
    out.push(`<ellipse class="glow" opacity="${r1(0.25 + 0.55 * e)}" cx="${r1(sgn * 0.22 * U)}" cy="${r1(-0.32 * U)}" rx="${r1(0.15 * U)}" ry="${r1(0.42 * U)}" transform="rotate(${r1(tilt * 0.6)})"/>`);
  }
  out.push(headG);
  // arms
  const headPtF = (name) => {
    const pts = { templeL: [-38, -76], templeR: [38, -76], foreheadC: [0, -100], backC: [0, -84], chinC: [0, -26], cheekL: [-30, -50], cheekR: [30, -50] };
    const q = pts[name] || [0, -80], c = Math.cos(rad(tilt)), sn = Math.sin(rad(tilt));
    const x = q[0] * k, y = q[1] * k - sh * 0.1 * U;
    return [x * c - y * sn, x * sn + y * c];
  };
  const armF = (side, a) => {
    const S = side < 0 ? SHL : SHR, sgn = side;
    let E, T;
    const handT = p.hands?.[side < 0 ? 'L' : 'R'];
    if (handT) {
      const t = typeof handT === 'string' ? headPtF(handT) : handT;
      const r = ik(S, t, L.ua, L.fa, side < 0 ? 1 : -1); E = r.e; T = r.t;
    } else {
      const ab = a?.sh ?? 8, el = a?.el ?? 0;
      const ua = 180 - sgn * ab;                      // from hanging, abduct outward
      E = add(S, dir(ua), L.ua * (1 - 0.25 * (a?.fw || 0)));
      T = add(E, dir(ua - sgn * el), L.fa * (1 - 0.25 * (a?.fw || 0)));
    }
    const ang = Math.atan2(T[1] - E[1], T[0] - E[0]) * 180 / Math.PI - 90;
    return seg(E, T, 0.3 * U, SK) + seg(S, E, 0.4 * U, shirt) + `<g transform="translate(${P(T)}) rotate(${r1(ang)}) scale(${r1(sgn * 0.9 * U / 40 * 100) / 100} ${r1(0.9 * U / 40 * 100) / 100})">${p.fist ? FIST : HAND}</g>`;
  };
  if (!p.hideL) out.push(armF(-1, p.armL));
  if (!p.hideR) out.push(armF(1, p.armR));
  if (p.bag) {
    const hy = (SHL[1] + L.ua + L.fa) * 0.98;
    out.push(`<path d="M${r1(-0.75 * U)} ${r1(hy)}Q0 ${r1(hy - 0.5 * U)} ${r1(0.75 * U)} ${r1(hy)}" stroke="#3b3f5c" stroke-width="${r1(0.1 * U)}" fill="none"/><rect x="${r1(-0.95 * U)} " y="${r1(hy)}" width="${r1(1.9 * U)}" height="${r1(1.5 * U)}" rx="${r1(0.3 * U)}" fill="#e06a3c"/><rect x="${r1(-0.6 * U)}" y="${r1(hy + 0.45 * U)}" width="${r1(1.2 * U)}" height="${r1(0.6 * U)}" rx="${r1(0.15 * U)}" fill="#c4542b"/>`);
  }
  const g = `<g transform="translate(${P(at)}) rotate(${r1(p.rot || 0)}) scale(${s})">${out.join('')}</g>`;
  return { svg: g };
}

// ---------- close-up heads for the face drills ----------
const T_REST = [32, -12, 26, -19, 12, -21, 2, -17, -2, -15, -2, -10, 2, -7, 14, -5, 26, -7, 32, -10];
const T_UP = [33.5, -20, 27, -27.5, 11, -29, 0, -23, -3, -19, -2, -11, 2, -7, 14, -6, 27, -11, 33.5, -17];
function tongue(p) {
  const v = T_REST.map((a, i) => r1(lerp(a, T_UP[i], p)));
  return `<circle cx="15" cy="-17" r="23" fill="#fff" opacity=".45"/>
<path fill="#f5c9cd" d="M35 -21C26 -30 8 -30 -2 -23C-6 -18 -4 -10 2 -7C14 -4 28 -6 34 -9Z"/>
<path d="M34 -22C26 -29 10 -30 -1 -24" fill="none" stroke="#b8606c" stroke-width="1.8"/>
<path fill="${TONGUE}" d="M${v[0]} ${v[1]}C${v.slice(2, 8).join(' ')}C${v.slice(8, 14).join(' ')}C${v.slice(14, 20).join(' ')}Z"/>
<rect x="34" y="-21.5" width="3.2" height="7" rx="1.2" fill="#fff" stroke="#d8cfc4" stroke-width=".6"/><rect x="33.4" y="-14.2" width="3" height="6.5" rx="1.2" fill="#fff" stroke="#d8cfc4" stroke-width=".6"/>
<circle cx="15" cy="-17" r="23" class="mv-lens"/>`;
}
function air(dirn, q) {
  let g = '';
  for (let i = 0; i < 4; i++) { let u = (q + i / 4) % 1; if (dirn > 0) u = 1 - u; g += `<circle cx="${r1(46 + 26 * u)}" cy="${r1(-25 - 7 * u)}" r="${r1(1.6 + u)}" opacity="${r1(Math.sin(Math.PI * u) * .9)}"/>`; }
  return `<g class="mv-air">${g}</g>`;
}
// side close-up: viewBox 0 12 200 188
export function closeSide(s) {
  const dx = s.dx || 0, dy = s.dy || 0, rot = s.rot || 0;
  const px = 96 + dx, py = 126 + dy;
  let g = '';
  if (s.ring != null) g += `<circle cx="${r1(px)}" cy="${r1(py - 44)}" r="${r1(60 + 14 * s.ring)}" class="mv-ring"/>`;
  g += `<path class="mv-shirt" d="M54 200C54 186 54 168 66 161C72 158 78 157 82 157L112 157C132 158 146 170 150 200Z"/>`;
  const a = rad(rot), c = Math.cos(a), sn = Math.sin(a), W = (x, y) => [r1(px + x * c - y * sn), r1(py + x * sn + y * c)];
  const [nbx, nby] = W(-14, 0), [nfx, nfy] = W(4, 4);
  g += `<path fill="${SKD}" d="M${nbx} ${nby}C${r1(nbx + 1)} ${r1(nby + 16)} 82 146 82 160L112 160C112 148 ${r1(nfx + 2)} ${r1(nfy + 12)} ${nfx} ${nfy}Z"/>`;
  g += `<g transform="translate(${r1(px)} ${r1(py)}) rotate(${r1(rot)})">${HEAD_SIDE}${s.tongue != null ? tongue(s.tongue) : ''}${MOUTH_SIDE}${HAIR_SIDE}`;
  if (s.air) g += air(s.air.dir, s.air.q);
  if (s.swallow) g += `<path d="M2 ${r1(-2 + 8 * s.swallow)}q4 3 0 6" stroke="${SKDD}" stroke-width="2" fill="none" opacity="${r1(s.swallow)}"/>`;
  if (s.tension) g += `<g class="mv-zz" opacity="${r1(s.tension)}"><path d="M22 -34l4 2.5-4 2.5 4 2.5-4 2.5"/><path d="M28 -16l4 2.5-4 2.5 4 2.5-4 2.5"/></g>`;
  if (s.glow) g += `<ellipse class="glow" cx="${s.glow.x ?? -2}" cy="${s.glow.y ?? -14}" rx="${s.glow.rx ?? 10}" ry="${s.glow.ry ?? 14}" opacity="${r1(0.25 + 0.5 * (s.glow.e ?? 1))}"/>`;
  g += '</g>';
  if (s.hand != null) {
    const t = s.handT || 0, hx = 104 + 2.6 * Math.cos(t * 5.2), hy = 112 + 2.6 * Math.sin(t * 5.2);
    g += `<g opacity="${r1(s.hand)}" transform="translate(${r1(hx)} ${r1(hy)}) rotate(-18)"><path d="M3 16L18 88" stroke="${SK}" stroke-width="15" stroke-linecap="round"/><g transform="scale(1.25)">${HAND}</g></g>`;
  }
  if (s.arrow) g += `<path class="mv-arw" opacity="${r1(s.arrow)}" d="M158 106H136M142 100L136 106L142 112"/>`;
  return g;
}
const HAND_KEYS = [[11, -49, -25], [27, -57, 8], [37, -62, 22], [32, -38, 8], [20, -8, 0], [20, 10, 0]];
function sweepHands(q) {
  const n = HAND_KEYS.length - 1, f = Math.min(q * n, n - 1e-6), i = Math.floor(f), u = ease(f - i);
  const [x, y, r] = HAND_KEYS[i].map((v, j) => lerp(v, HAND_KEYS[i + 1][j], u));
  const op = r1(Math.min(1, q * 8, (1 - q) * 6));
  const one = m => `<g transform="translate(${r1(m * x)} ${r1(y)}) rotate(${r1(m * r)}) scale(${m * 1.15} 1.15)">${HAND}</g>`;
  return `<g opacity="${op}">${one(1)}${one(-1)}</g>`;
}
function splash(t) {
  const D = [[-30, -96], [-12, -106], [14, -102], [32, -90], [-42, -58], [42, -54], [0, -116], [-24, -44], [26, -40]];
  return `<g fill="#6cc0ff">${D.map(([x, y], i) => { const u = (t * 1.3 + i * .37) % 1; return `<ellipse cx="${x}" cy="${r1(y + 26 * u)}" rx="2" ry="3" opacity="${r1(1 - u)}"/>`; }).join('')}</g>`;
}
// front close-up: viewBox 0 12 200 188
export function closeFront(s) {
  const tilt = s.tilt || 0;
  let g = '';
  if (s.ring != null) g += `<circle cx="100" cy="88" r="${r1(60 + 14 * s.ring)}" class="mv-ring"/>`;
  g += `<g transform="rotate(${r1(20 * tilt)} 100 156)"><g transform="translate(100 156)">${FACE_FRONT_NECK}${frontHead({ smile: s.smile, lid: s.lid, cheek: s.cheek, crinkle: s.crinkle })}`;
  if (s.splash != null) g += splash(s.splash);
  if (s.hands != null) g += sweepHands(s.hands);
  g += '</g></g>';
  g += '<path class="mv-shirt" d="M22 200C26 174 52 163 78 159Q100 167 122 159C148 163 174 174 178 200Z"/>';
  if (s.shoulder) { const x = tilt > 0 ? 56 : 144; g += `<path class="mv-arw" opacity="${r1(s.shoulder)}" d="M${x} 140V158M${x - 6} 152L${x} 158L${x + 6} 152"/>`; }
  return g;
}

// ---------- props ----------
export const props = {
  floor: (y, x0 = -400, x1 = 800) => `<path d="M${x0} ${y}H${x1}" class="pr-floor"/>`,
  bed: (x0, x1, top, h = 34) => `<rect x="${x0}" y="${top}" width="${x1 - x0}" height="${h}" rx="8" class="pr-bed"/><rect x="${x0}" y="${top + h - 6}" width="${x1 - x0}" height="10" class="pr-bedb"/><rect x="${x0 + 10}" y="${top + h + 4}" width="10" height="${40}" class="pr-bedb"/><rect x="${x1 - 20}" y="${top + h + 4}" width="10" height="40" class="pr-bedb"/>`,
  mat: (x0, x1, y) => `<rect x="${x0}" y="${y}" width="${x1 - x0}" height="8" rx="4" class="pr-mat"/>`,
  wall: (x, y0 = -200, y1 = 400) => `<rect x="${x - 40}" y="${y0}" width="40" height="${y1 - y0}" class="pr-wall"/><path d="M${x} ${y0}V${y1}" class="pr-walle"/>`,
  chair: (x, seatY) => `<rect x="${x - 40}" y="${seatY}" width="80" height="10" rx="4" class="pr-bedb"/><rect x="${x - 40}" y="${seatY - 70}" width="10" height="80" rx="4" class="pr-bedb"/><rect x="${x - 36}" y="${seatY + 8}" width="8" height="${80}" class="pr-bedb"/><rect x="${x + 28}" y="${seatY + 8}" width="8" height="80" class="pr-bedb"/>`,
  arrow: (cx, cy, r, a0, a1, op = 1) => {
    const p0 = [cx + r * Math.sin(rad(a0)), cy - r * Math.cos(rad(a0))], p1 = [cx + r * Math.sin(rad(a1)), cy - r * Math.cos(rad(a1))];
    const sw = a1 > a0 ? 1 : 0, big = Math.abs(a1 - a0) > 180 ? 1 : 0;
    const tdir = a1 > a0 ? a1 + 90 : a1 - 90, t = dir(tdir), side = dir(tdir + 90);
    const h1 = [p1[0] - t[0] * 9 + side[0] * 6, p1[1] - t[1] * 9 + side[1] * 6], h2 = [p1[0] - t[0] * 9 - side[0] * 6, p1[1] - t[1] * 9 - side[1] * 6];
    return `<g class="pr-arrow" opacity="${r1(op)}"><path d="M${P(p0)}A${r} ${r} 0 ${big} ${sw} ${P(p1)}"/><path d="M${P(h1)}L${P(p1)}L${P(h2)}"/></g>`;
  },
  line: (a, b, op = 1) => `<path class="pr-arrow" opacity="${r1(op)}" d="M${P(a)}L${P(b)}"/>`,
};
