// Animated follow-along demos for the face routine. Each one is drawn in SVG and timed to the current level.
const $ = id => document.getElementById(id);
const lerp = (a, b, p) => a + (b - a) * p;
const ease = p => p < .5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
const r1 = n => Math.round(n * 10) / 10;
const SK = '#d99f78', SKD = '#bf835e', SKDD = '#9c6446', HAIR = '#2a2238', INK = '#1f1a2e', LIP = '#a9544a', TONGUE = '#de6f7c';
export const PLAY_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>';

// ---------- side view (facing right). Head coordinates are relative to the top of the neck. ----------
const HEAD_SIDE = `<path fill="${SK}" d="M-16 2C-30 -4 -44 -24 -43 -46C-42 -72 -20 -89 4 -89C26 -89 38 -76 39 -60C40 -54 39 -50 38 -47C40 -42 46 -34 50 -27C51 -25 49 -23 46 -23L40 -22C41 -19 42 -17 41 -15C40 -14 39 -13.5 38 -13C40 -12 40.5 -9 39 -7C37 -5 36 -4 36 -2C39 1 39 6 34 8C26 11 14 10 6 6Z"/>
<path d="M-5 -27C-4 -14 -1 -4 6 3" fill="none" stroke="${SKD}" stroke-width="1.6" stroke-linecap="round"/>
<ellipse cx="-3" cy="-40" rx="7" ry="11" fill="${SKD}"/><path d="M-3 -47C1 -45 1 -36 -3 -34" fill="none" stroke="${SKDD}" stroke-width="1.4"/>
<path d="M22 -50Q27 -53.5 32 -50Q27 -48 22 -50Z" fill="${INK}"/>
<path d="M19 -58Q27 -62 35 -58" fill="none" stroke="${HAIR}" stroke-width="2.6" stroke-linecap="round"/>
<path d="M41 -25.5Q43 -24 45 -24.5" fill="none" stroke="${SKDD}" stroke-width="1.3" stroke-linecap="round"/>`;
const HAIR_SIDE = `<path fill="${HAIR}" d="M-41 -32C-50 -62 -32 -95 4 -94C29 -93 45 -80 41 -61C34 -68 24 -71 12 -70C2 -69 -8 -64 -12 -55C-18 -54 -22 -49 -24 -41C-30 -41 -36 -38 -41 -32Z"/>`;
const MOUTH_SIDE = `<path d="M32 -13.6L38 -13" stroke="${LIP}" stroke-width="1.6" stroke-linecap="round"/>`;
const T_REST = [32,-12, 26,-19, 12,-21, 2,-17, -2,-15, -2,-10, 2,-7, 14,-5, 26,-7, 32,-10];
const T_UP = [33.5,-20, 27,-27.5, 11,-29, 0,-23, -3,-19, -2,-11, 2,-7, 14,-6, 27,-11, 33.5,-17];
function tongue(p) {
  const v = T_REST.map((a, i) => r1(lerp(a, T_UP[i], p)));
  // A see-through "lens" over the mouth, so the lips stay closed on the outside.
  return `<circle cx="15" cy="-17" r="23" fill="#fff" opacity=".45"/>
<path fill="#f5c9cd" d="M35 -21C26 -30 8 -30 -2 -23C-6 -18 -4 -10 2 -7C14 -4 28 -6 34 -9Z"/>
<path d="M34 -22C26 -29 10 -30 -1 -24" fill="none" stroke="#b8606c" stroke-width="1.8"/>
<path fill="${TONGUE}" d="M${v[0]} ${v[1]}C${v.slice(2, 8).join(' ')}C${v.slice(8, 14).join(' ')}C${v.slice(14, 20).join(' ')}Z"/>
<rect x="34" y="-21.5" width="3.2" height="7" rx="1.2" fill="#fff" stroke="#d8cfc4" stroke-width=".6"/><rect x="33.4" y="-14.2" width="3" height="6.5" rx="1.2" fill="#fff" stroke="#d8cfc4" stroke-width=".6"/>
<circle cx="15" cy="-17" r="23" class="mv-lens"/>`;
}
// Air drawn in and out of the nose: dots travel toward the nostril on the way in, away on the way out.
function air(dir, q) {
  let g = '';
  for (let i = 0; i < 4; i++) {
    let u = (q + i / 4) % 1; if (dir > 0) u = 1 - u;
    g += `<circle cx="${r1(46 + 26 * u)}" cy="${r1(-25 - 7 * u)}" r="${r1(1.6 + u)}" opacity="${r1(Math.sin(Math.PI * u) * .9)}"/>`;
  }
  return `<g class="mv-air">${g}</g>`;
}
function sideSVG(s) {
  const dx = s.dx || 0, dy = s.dy || 0, rot = s.rot || 0, sl = s.slouch || 0;
  const px = 96 + dx, py = 126 + dy, a = rot * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a);
  const W = (x, y) => [r1(px + x * c - y * sn), r1(py + x * sn + y * c)];
  const [nbx, nby] = W(-14, 0), [nfx, nfy] = W(4, 4), o = 8 * sl;
  let g = '';
  if (s.ring != null) g += `<circle cx="${r1(px)}" cy="${r1(py - 44)}" r="${r1(60 + 14 * s.ring)}" class="mv-ring"/>`;
  if (s.wall) g += '<rect x="0" y="0" width="52" height="200" class="mv-wall"/><path d="M52 0V200" class="mv-walle"/>';
  g += `<path class="mv-shirt" d="M54 200C54 186 ${r1(54 + 10 * sl)} 168 ${r1(66 + 10 * sl)} 161C${r1(72 + o)} 158 ${r1(78 + o)} 157 ${r1(82 + o)} 157L${r1(112 + o)} 157C${r1(132 + 6 * sl)} 158 146 170 150 200Z"/>`;
  g += `<path fill="${SKD}" d="M${nbx} ${nby}C${r1(nbx + 1)} ${r1(nby + 16)} ${r1(82 + o)} 146 ${r1(82 + o)} 160L${r1(112 + o)} 160C${r1(112 + o)} 148 ${r1(nfx + 2)} ${r1(nfy + 12)} ${nfx} ${nfy}Z"/>`;
  g += `<g transform="translate(${r1(px)} ${r1(py)}) rotate(${r1(rot)})">${HEAD_SIDE}${s.tongue != null ? tongue(s.tongue) : ''}${MOUTH_SIDE}${HAIR_SIDE}`;
  if (s.air) g += air(s.air.dir, s.air.q);
  if (s.tension) g += `<g class="mv-zz" opacity="${r1(s.tension)}"><path d="M22 -34l4 2.5-4 2.5 4 2.5-4 2.5"/><path d="M28 -16l4 2.5-4 2.5 4 2.5-4 2.5"/></g>`;
  g += '</g>';
  if (s.hand != null) {
    const t = s.handT || 0, hx = 104 + 2.6 * Math.cos(t * 5.2), hy = 112 + 2.6 * Math.sin(t * 5.2);
    g += `<g opacity="${r1(s.hand)}" transform="translate(${r1(hx)} ${r1(hy)}) rotate(-18)"><path d="M3 16L18 88" stroke="${SK}" stroke-width="15" stroke-linecap="round"/><path d="M3 16L18 88" stroke="${SKDD}" stroke-width="17" stroke-linecap="round" opacity=".25"/><g transform="scale(1.25)">${HAND}</g></g>`;
  }
  if (s.guide) g += `<path d="M${r1(96 + 50)} 70V146" class="mv-guide"/>`;   // where the chin started
  if (s.arrow) g += `<path class="mv-arw" opacity="${r1(s.arrow)}" d="M158 106H136M142 100L136 106L142 112"/>`;
  return g;
}

// ---------- front view. Head coordinates are relative to the base of the neck (100,156). ----------
const HAND = `<path fill="${SK}" stroke="${SKDD}" stroke-width="1" stroke-linejoin="round" d="M-9 2V-10a2.3 2.3 0 0 1 4.6 0V-1V-13a2.3 2.3 0 0 1 4.6 0V-1V-12a2.3 2.3 0 0 1 4.6 0V-1V-9a2.3 2.3 0 0 1 4.6 0V6C4.8 16 0 20-4 20C-9 20-12 14-12 10L-15 4C-16 1-12 0-10 3Z"/>`;
const FACE_FRONT = `<path fill="${SKD}" d="M-13 -40V6Q0 12 13 6V-40Z"/>
<ellipse cx="-36" cy="-70" rx="6" ry="11" fill="${SKD}"/><ellipse cx="36" cy="-70" rx="6" ry="11" fill="${SKD}"/>
<path fill="${SK}" d="M0 -111C22 -111 36 -96 36 -74C36 -56 32 -44 24 -34C16 -26 8 -24 0 -24C-8 -24 -16 -26 -24 -34C-32 -44 -36 -56 -36 -74C-36 -96 -22 -111 0 -111Z"/>
<path fill="${HAIR}" d="M-37 -72C-41 -104 -20 -119 2 -118C26 -117 41 -103 37 -72C34 -87 26 -97 12 -99C0 -95 -14 -97 -24 -93C-32 -89 -35 -81 -37 -72Z"/>
<path d="M-26 -85Q-18 -89 -9 -86M26 -85Q18 -89 9 -86" fill="none" stroke="${HAIR}" stroke-width="3" stroke-linecap="round"/>
<path d="M0 -72C-1 -64 -5 -57 -6 -53C-3 -50 3 -50 6 -53" fill="none" stroke="${SKDD}" stroke-width="1.5" stroke-linecap="round"/>
<path d="M-6 -27Q0 -25 6 -27" fill="none" stroke="${SKD}" stroke-width="1.4" stroke-linecap="round"/>`;
function eye(m, lid, crinkle) {
  // m = -1 for the eye on the viewer's left. lid 0..1 lifts the lower eyelid.
  const X = x => r1(m * x), ym = lerp(-71.5, -73.6, lid), c = r1(2 * ym + 74);
  return `<path d="M${X(25)} -74Q${X(17)} -80 ${X(9)} -74Q${X(17)} -69 ${X(25)} -74Z" fill="#fff"/>
<circle cx="${X(17)}" cy="-74.3" r="3.6" fill="#3b2a20"/><circle cx="${X(16)}" cy="-75.4" r="1" fill="#fff"/>
<path fill="${SK}" d="M${X(26.5)} -74Q${X(17)} ${c} ${X(7.5)} -74L${X(7.5)} -67L${X(26.5)} -67Z"/>
<path d="M${X(25)} -74Q${X(17)} ${c} ${X(9)} -74" fill="none" stroke="${SKD}" stroke-width="1.2"/>
<path d="M${X(25.5)} -74Q${X(17)} -80.5 ${X(8.5)} -74" fill="none" stroke="${INK}" stroke-width="1.7" stroke-linecap="round"/>
${crinkle ? `<path opacity="${r1(crinkle)}" d="M${X(28)} -76l${X(3.5)} -2M${X(28.5)} -73.5h${X(4)}M${X(28)} -71l${X(3.5)} 2" stroke="${SKDD}" stroke-width="1.1" stroke-linecap="round"/>` : ''}`;
}
const HAND_KEYS = [[11, -49, -25], [27, -57, 8], [37, -62, 22], [32, -38, 8], [20, -8, 0], [20, 10, 0]];
function hands(q) {
  // q 0..1 along one sweep: beside the nose, across the cheekbone, to the ear, down the jaw and neck.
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
function frontSVG(s) {
  const smile = s.smile || 0, lid = s.lid || 0, cheek = s.cheek || 0, crinkle = s.crinkle || 0, tilt = s.tilt || 0;
  const wc = r1(12 + 3 * smile), yc = r1(-39.6 - 3.4 * smile), cc = r1(-39.2 + 2.8 * smile);
  let g = '';
  if (s.ring != null) g += `<circle cx="100" cy="88" r="${r1(60 + 14 * s.ring)}" class="mv-ring"/>`;
  g += `<g transform="rotate(${r1(20 * tilt)} 100 156)"><g transform="translate(100 156)">${FACE_FRONT}`;
  g += `<ellipse cx="-22" cy="${r1(-55 - 3 * cheek)}" rx="7.5" ry="4.5" fill="#ff9b71" opacity="${r1(.12 + .4 * cheek)}"/><ellipse cx="22" cy="${r1(-55 - 3 * cheek)}" rx="7.5" ry="4.5" fill="#ff9b71" opacity="${r1(.12 + .4 * cheek)}"/>`;
  g += eye(-1, lid, crinkle) + eye(1, lid, crinkle);
  if (cheek > .05) g += `<path opacity="${r1(.6 * cheek)}" d="M-24 -66Q-17 -63 -10 -66M24 -66Q17 -63 10 -66" fill="none" stroke="${SKD}" stroke-width="1.2" stroke-linecap="round"/>`;
  g += `<ellipse cx="-3.6" cy="-52.3" rx="2.1" ry="1.2" fill="${SKDD}"/><ellipse cx="3.6" cy="-52.3" rx="2.1" ry="1.2" fill="${SKDD}"/>`;
  g += `<path d="M${-wc} ${yc}Q0 ${cc} ${wc} ${yc}" fill="none" stroke="${LIP}" stroke-width="2.6" stroke-linecap="round"/><path d="M-5 -34.6Q0 -33.2 5 -34.6" fill="none" stroke="${SKD}" stroke-width="1.2" stroke-linecap="round" opacity=".6"/>`;
  if (s.splash != null) g += splash(s.splash);
  if (s.hands != null) g += hands(s.hands);
  g += '</g></g>';
  g += '<path class="mv-shirt" d="M22 200C26 174 52 163 78 159Q100 167 122 159C148 163 174 174 178 200Z"/>';
  if (s.shoulder) { const x = tilt > 0 ? 56 : 144; g += `<path class="mv-arw" opacity="${r1(s.shoulder)}" d="M${x} 140V158M${x - 6} 152L${x} 158L${x + 6} 152"/>`; }
  return g;
}

// ---------- programs: a list of timed segments built from the level's numbers ----------
const seg = (kind, dur, from, to, cue, sub = '', extra = {}) => ({ kind, dur, from, to, cue, sub, ...extra });
function reps(n, h, [go, hold, rel]) {
  const out = [];
  for (let i = 1; i <= n; i++) {
    const sub = `Rep ${i} of ${n}`;
    out.push(seg('move', 1.2, 0, 1, go, sub), seg('hold', h, 1, 1, hold, sub, { count: 1 }), seg('release', 1, 1, 0, rel, sub));
    if (i < n) out.push(seg('rest', 1, 0, 0, rel, sub));
  }
  return out;
}
const SCENES = {
  tuck: { view: 'side', thumb: { p: 1, kind: 'move' },
    st: (p, x) => ({ dx: -10 * p, rot: 6 * p, guide: 1, arrow: x.kind === 'move' ? Math.sin(Math.PI * Math.min(1, x.k * 1.2)) : 0 }),
    prog: ([n, h]) => reps(n, h, ['Glide your head straight back', 'Hold, eyes level', 'Relax']) },
  wall: { view: 'side', thumb: { p: 1 },
    st: p => ({ wall: 1, dx: lerp(13, -1, p), dy: lerp(4, 0, p), rot: lerp(-8, 0, p), slouch: 1 - p }),
    prog: ([n, h]) => {
      const out = [];
      for (let i = 1; i <= n; i++) {
        const sub = `Set ${i} of ${n}`;
        out.push(seg('move', 3, 0, 1, 'Back and head to the wall', sub), seg('hold', h, 1, 1, 'Hold, chin level', sub, { count: 1 }), seg('release', 1.5, 1, 0, 'Step away and relax', sub));
        if (i < n) out.push(seg('rest', 10, 0, 0, 'Rest', sub, { count: 1 }));
      }
      return out;
    } },
  tongue: { view: 'side', thumb: { p: 1, t: 1 },
    st: (p, x) => { const k = (x.t % 6) / 6; return { tongue: p, air: k < .4 ? { dir: 1, q: k / .4 } : { dir: -1, q: (k - .4) / .6 } }; },
    prog: s => [seg('move', 2.5, 0, 1, 'Lift your tongue gently to the roof of your mouth'), seg('hold', s, 1, 1, 'Rest it there. Lips closed, breathe through your nose', '', { count: 1 })] },
  nose: { view: 'side', thumb: { p: .6, kind: 'in', k: .5 },
    st: (p, x) => ({ ring: p, air: { dir: x.kind === 'out' ? -1 : 1, q: (x.k * (x.kind === 'out' ? 1.5 : 2)) % 1 } }),
    prog: s => {
      const n = Math.round(s / 10), out = [];
      for (let i = 1; i <= n; i++) out.push(seg('in', 4, 0, 1, 'Breathe in through your nose', `Breath ${i} of ${n}`, { count: 1, lin: 1 }), seg('out', 6, 1, 0, 'Breathe out slowly, lips closed', `Breath ${i} of ${n}`, { count: 1, lin: 1 }));
      return out;
    } },
  cheek: { view: 'front', thumb: { p: 1 },
    st: p => ({ smile: p, cheek: p, lid: .3 * p }),
    prog: ([n, h]) => reps(n, h, ['Smile, lips closed, lift your cheeks', 'Hold', 'Relax']) },
  smile: { view: 'front', thumb: { p: 1 },
    st: p => ({ smile: .12 + .1 * p, lid: p, cheek: .35 * p, crinkle: p }),
    prog: ([n, h]) => reps(n, h, ['Lift your lower eyelids a little', 'Hold, mouth relaxed', 'Relax']) },
  jaw: { view: 'side', thumb: { p: .3, kind: 'hold' },
    st: (p, x) => ({ hand: x.kind === 'move' ? x.k : 1, handT: x.t, tension: 1 - p }),
    prog: s => [seg('move', 1.5, 0, 0, 'Find the muscle at the back of your jaw'), seg('hold', s, 0, 1, 'Small circles. Let your jaw hang loose', '', { count: 1, lin: 1 })] },
  neck: { view: 'front', thumb: { p: 1, side: 1 },
    st: (p, x) => ({ tilt: (x.side || 1) * p, shoulder: p }),
    prog: s => {
      const out = [];
      [[1, 'Left'], [-1, 'Right']].forEach(([side, name], i) => {
        const sub = `${name} side`;
        out.push(seg('move', 2, 0, 1, `${name} ear toward ${name.toLowerCase()} shoulder`, sub, { side }), seg('hold', s, 1, 1, 'Hold. Keep the other shoulder down', sub, { count: 1, side }), seg('release', 2, 1, 0, 'Back to the middle', sub, { side }));
        if (!i) out.push(seg('rest', 1, 0, 0, 'Back to the middle', sub, { side }));
      });
      return out;
    } },
  depuff: { view: 'front', thumb: { p: .3, kind: 'sweep' },
    st: (p, x) => x.kind === 'splash' ? { splash: x.t } : { hands: p },
    prog: s => {
      const n = Math.round((s - 8) / 4), out = [seg('splash', 8, 0, 0, 'Splash your face with cold water', '', { count: 1 })];
      for (let i = 1; i <= n; i++) out.push(seg('sweep', 4, 0, 1, 'Sweep out to the ears, then down the neck', `Sweep ${i} of ${n}`, { lin: 1 }));
      return out;
    } },
};

function render(id, p, x) {
  const sc = SCENES[id], s = sc.st(p, x);
  return sc.view === 'side' ? sideSVG(s) : frontSVG(s);
}
const thumbs = {};
export function demoSVG(id) {
  if (!thumbs[id]) {
    const t = SCENES[id].thumb;
    thumbs[id] = `<svg class="mvs" viewBox="0 12 200 188" aria-hidden="true" focusable="false">${render(id, t.p, { kind: t.kind || 'hold', k: t.k ?? .5, t: t.t || 0, side: t.side })}</svg>`;
  }
  return thumbs[id];
}

// ---------- player ----------
const SOUND = 'glowmetry.sound.v1';
let cur = null, audio = null, lock = null;
const soundOn = () => { try { return localStorage.getItem(SOUND) !== '0'; } catch { return true; } };
function beep(freq, len = .09, at = 0) {
  if (!audio || !soundOn()) return;
  try {
    const t = audio.currentTime + at, o = audio.createOscillator(), g = audio.createGain();
    o.type = 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.25, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len + .02);
  } catch {}
}
const TONE = { move: 660, hold: 880, in: 620, out: 500, sweep: 700, splash: 620 };
async function wake(on) {
  try {
    if (on && !lock && navigator.wakeLock && document.visibilityState === 'visible') { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); }
    if (!on && lock) { await lock.release(); lock = null; }
  } catch { lock = null; }
}
const fmt = s => s >= 60 ? `${Math.floor(s / 60)}:${String(Math.ceil(s % 60) === 60 ? 0 : Math.ceil(s % 60)).padStart(2, '0')}` : String(Math.ceil(s));
function locate(t) {
  let acc = 0;
  for (let i = 0; i < cur.segs.length; i++) {
    const s = cur.segs[i];
    if (t < acc + s.dur) return [i, (t - acc) / s.dur, acc + s.dur - t];
    acc += s.dur;
  }
  return [cur.segs.length - 1, 1, 0];
}
function draw() {
  const done = cur.el >= cur.total, [i, k, left] = locate(Math.min(cur.el, cur.total - 1e-6)), s = cur.segs[i];
  const p = done ? 0 : lerp(s.from, s.to, s.lin ? k : ease(k));
  $('mv-svg').innerHTML = render(cur.id, p, { kind: done ? 'rest' : s.kind, k, t: cur.el, side: s.side });
  if (done) {
    if (!cur.done) {
      cur.done = true; cur.playing = false; wake(false); beep(660, .12); beep(990, .2, .14);
      $('mv-cue').textContent = 'Done. Nice work.'; $('mv-sub').textContent = cur.f.name;
      $('mv-play').textContent = 'Again';
      const ticked = cur.opts.ticked();
      $('mv-tick').hidden = ticked; $('mv-ticked').hidden = !ticked;
    }
    $('mv-num').textContent = ''; $('mv-prog').style.width = '100%';
    return;
  }
  if (i !== cur.seg) {
    const prev = cur.segs[cur.seg];
    cur.seg = i;
    if (!prev || prev.cue !== s.cue || s.kind === 'sweep') { $('mv-cue').textContent = s.cue; if (TONE[s.kind]) beep(TONE[s.kind]); }
    $('mv-sub').textContent = s.sub || cur.f.dose;
  }
  $('mv-num').textContent = s.count ? fmt(left) : '';
  $('mv-prog').style.width = `${(cur.el / cur.total * 100).toFixed(1)}%`;
}
function tick(now) {
  if (!cur) return;
  if (cur.playing) cur.el += Math.min(.25, (now - cur.last) / 1000);
  cur.last = now;
  draw();
  cur.raf = cur.playing ? requestAnimationFrame(tick) : 0;
}
function play(on) {
  if (!cur) return;
  if (on && cur.done) { cur.el = 0; cur.seg = -1; cur.done = false; $('mv-tick').hidden = $('mv-ticked').hidden = true; }
  cur.playing = on;
  $('mv-play').textContent = on ? 'Pause' : 'Play';
  wake(on);
  if (on && !cur.raf) { cur.last = performance.now(); cur.raf = requestAnimationFrame(tick); }
}
export function openPlayer(f, lv, opts) {
  const dlg = $('mv');
  if (cur?.raf) cancelAnimationFrame(cur.raf);
  try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume?.(); } catch { audio = null; }
  const segs = [seg('ready', 2, 0, 0, 'Get ready', f.dose, { count: 1 }), ...SCENES[f.id].prog(f.plan[lv])];
  cur = { id: f.id, f, opts, segs, total: segs.reduce((a, s) => a + s.dur, 0), el: 0, seg: -1, playing: false, raf: 0, done: false };
  $('mv-title').textContent = f.name;
  $('mv-svg').setAttribute('aria-label', `Animated demonstration of ${f.name.toLowerCase()}`);
  $('mv-how').textContent = f.how;
  $('mv-tick').hidden = $('mv-ticked').hidden = true;
  $('mv-tick').textContent = `Tick off ${f.name.toLowerCase()} for today`;
  syncSound();
  if (!dlg.open) { if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); }
  draw();
  play(true);
}
function syncSound() { const on = soundOn(); $('mv-sound').setAttribute('aria-pressed', String(on)); $('mv-sound').textContent = on ? 'Sound on' : 'Sound off'; }
function stop() { if (cur?.raf) cancelAnimationFrame(cur.raf); cur = null; wake(false); }

export function initPlayer() {
  const dlg = $('mv');
  $('mv-x').addEventListener('click', () => dlg.close ? dlg.close() : (dlg.removeAttribute('open'), stop()));
  dlg.addEventListener('close', stop);
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });   // tap outside the sheet
  $('mv-play').addEventListener('click', () => play(!cur?.playing));
  $('mv-restart').addEventListener('click', () => { if (!cur) return; cur.el = 0; cur.seg = -1; cur.done = false; $('mv-tick').hidden = $('mv-ticked').hidden = true; play(true); draw(); });
  $('mv-sound').addEventListener('click', () => { try { localStorage.setItem(SOUND, soundOn() ? '0' : '1'); } catch {} syncSound(); });
  $('mv-tick').addEventListener('click', () => { if (!cur) return; cur.opts.onTick(); $('mv-tick').hidden = true; $('mv-ticked').hidden = false; $('mv-ticked').focus(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && cur?.playing) play(false); });
}
