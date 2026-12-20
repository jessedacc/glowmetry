// The exercise guide sheet: a looping animated demo of one move plus its full form guide.
// Opens from the exercise library, from any move in a session card, and from the player's "Form" button.
import { MOVES } from './moves.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let cur = null;

const GROUP = { warm: 'Warm-up', post: 'Posture', neck: 'Neck strength', cool: 'Stretch', face: 'Face' };

export function openExercise(id, { dose = '', onPlay = null, onClose = null } = {}) {
  const m = MOVES[id], f = m.form || {}, dlg = $('ex');
  if (cur?.raf) cancelAnimationFrame(cur.raf);
  cur = { id, t0: performance.now(), onClose, raf: 0 };
  $('ex-h').textContent = m.name;
  $('ex-svg').setAttribute('viewBox', m.vb);
  $('ex-svg').setAttribute('aria-label', `Animation: ${m.name}, showing the right form`);
  $('ex-stage').classList.toggle('close', !!m.close);
  $('ex-play').hidden = !onPlay;
  $('ex-play').onclick = onPlay ? () => { closeSheet(); onPlay(); } : null;
  const list = (xs, cls) => xs?.length ? `<ul class="${cls}">${xs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
  $('ex-body').innerHTML = `
<p class="ex-meta"><span class="tag">${esc(GROUP[m.group] || '')}</span> ${esc(f.target || '')}</p>
${dose ? `<p class="ex-dose"><b>Your dose</b>${esc(dose)}</p>` : ''}
${f.why ? `<p>${esc(f.why)}</p>` : ''}
<h3>Setup</h3><p>${esc(m.setup)}</p>
${f.steps?.length ? `<h3>How to do it</h3><ol class="ex-steps">${f.steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}
${f.points?.length ? `<h3>Form checkpoints</h3>${list(f.points, 'ex-ok')}` : ''}
${f.mistakes?.length ? `<h3>Common mistakes</h3><ul class="ex-bad">${f.mistakes.map(([a, b]) => `<li><span class="x">${esc(a)}</span><span class="v">${esc(b)}</span></li>`).join('')}</ul>` : ''}
<div class="ex-grid">
  ${f.breathe ? `<div><h4>Breathing</h4><p>${esc(f.breathe)}</p></div>` : ''}
  ${f.feel ? `<div><h4>You should feel it</h4><p>${esc(f.feel)}</p></div>` : ''}
  ${f.easier ? `<div><h4>Easier</h4><p>${esc(f.easier)}</p></div>` : ''}
  ${f.harder ? `<div><h4>Harder</h4><p>${esc(f.harder)}</p></div>` : ''}
</div>
${f.stop ? `<p class="ex-stop"><b>Stop if</b> ${esc(f.stop)}</p>` : ''}`;
  if (!dlg.open) dlg.showModal ? dlg.showModal() : dlg.setAttribute('open', '');
  $('ex').querySelector('.sheet-body').scrollTop = 0;
  loop();
}

// The demo: reps cycle at the move's beat, holds go in, hold and out, timed moves just run.
function loop() {
  if (!cur) return;
  const m = MOVES[cur.id], t = (performance.now() - cur.t0) / 1000;
  let st;
  if (m.kind === 'reps') {
    const tp = m.tempo || [1, 1, 2, 0], T = Math.max(1, tp.reduce((a, x) => a + x, 0)) + 0.5, c = t % T;
    const [a, b, d] = tp, rep = Math.floor(t / T);
    const u = c < a ? c / a : c < a + b ? 1 : c < a + b + d ? 1 - (c - a - b) / d : 0;
    const ph = c < a ? 'up' : c < a + b ? 'top' : c < a + b + d ? 'down' : 'bottom';
    st = { u, ph, t, k: 0.5, side: 1, rep, hard: ph === 'top' };
  } else if (m.kind === 'hold') {
    const c = t % 7, u = c < 1.5 ? c / 1.5 : c < 6 ? 1 : 1 - (c - 6);
    st = { u: Math.max(0, Math.min(1, u)), ph: c >= 1.5 && c < 6 ? 'hold' : 'in', t, k: 0.5, side: Math.floor(t / 7) % 2 ? -1 : 1, rep: 0, hard: c >= 1.5 && c < 6 };
  } else st = { u: 0.5, ph: 'flow', t: t % 20, k: 0.5, side: 1, rep: 0, hard: false };
  $('ex-svg').innerHTML = m.draw(st);
  cur.raf = requestAnimationFrame(loop);
}

function closeSheet() {
  const dlg = $('ex');
  if (dlg.open) dlg.close ? dlg.close() : dlg.removeAttribute('open');
}

export function initExercise() {
  const dlg = $('ex');
  $('ex-x').addEventListener('click', closeSheet);
  dlg.addEventListener('close', () => {
    if (!cur) return;
    cancelAnimationFrame(cur.raf);
    const done = cur.onClose; cur = null;
    done?.();
  });
  dlg.addEventListener('click', e => { if (e.target === dlg) closeSheet(); });
}
