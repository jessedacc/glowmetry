// Shared UI pieces: click actions, sheets, toasts, the XP pop, a celebration burst and a soft chime.
import { $, esc, settings } from './store.js';

export const ACT = {};
document.addEventListener('click', e => {
  const el = e.target.closest?.('[data-act]');
  if (!el || el.disabled) return;
  const fn = ACT[el.dataset.act];
  if (fn) { e.preventDefault(); fn(el, e); }
});

// A sheet: a dialog that slides up. Returns the dialog; content lives in .sh-in.
export function sheet(html, { cls = '', onClose, label = '' } = {}) {
  const d = document.createElement('dialog');
  d.className = 'sheet ' + cls;
  if (label) d.setAttribute('aria-label', label);
  d.innerHTML = `<div class="sh-in"><div class="sh-bar"><span class="sh-grab"></span><button class="sh-x" data-close aria-label="Close">${ICON.x}</button></div><div class="sh-body">${html}</div></div>`;
  document.body.appendChild(d);
  d.showModal();
  document.body.classList.add('locked');
  d.addEventListener('close', () => {
    d.remove();
    if (!document.querySelector('dialog[open]')) document.body.classList.remove('locked');
    onClose?.();
  });
  d.addEventListener('cancel', e => { if (d.dataset.busy) e.preventDefault(); });
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) { if (!d.dataset.busy || confirm('Stop and close?')) d.close(); } });
  return d;
}
export const body = d => d.querySelector('.sh-body');
export const closeAll = () => document.querySelectorAll('dialog.sheet[open]').forEach(d => d.close());

let tq = Promise.resolve();
export function toast(msg, { kind = '', ms = 2600 } = {}) {
  tq = tq.then(() => new Promise(res => {
    const t = $('toast');
    t.className = 'toast show ' + kind;
    t.textContent = msg;
    setTimeout(() => { t.className = 'toast ' + kind; setTimeout(res, 220); }, ms);
  }));
}

export function pop(el, text) {
  if (!el?.getBoundingClientRect) return;
  const r = el.getBoundingClientRect(), p = document.createElement('div');
  p.className = 'xppop'; p.textContent = text;
  p.style.left = (r.left + r.width / 2) + 'px'; p.style.top = (r.top + scrollY - 6) + 'px';
  document.body.appendChild(p);
  setTimeout(() => p.remove(), 1000);
}

export function burst() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas'), x = c.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1);
  c.className = 'burst'; c.width = innerWidth * dpr; c.height = innerHeight * dpr;
  document.body.appendChild(c);
  const cols = ['#b8ff3c', '#46c2ff', '#ff7ab6', '#ffcf40', '#a78bfa', '#ffffff'];
  const ps = Array.from({ length: 90 }, () => ({ x: innerWidth / 2, y: innerHeight * 0.38, vx: (Math.random() - 0.5) * 11, vy: -Math.random() * 12 - 3, r: Math.random() * 360, vr: (Math.random() - 0.5) * 18, c: cols[(Math.random() * cols.length) | 0], s: 5 + Math.random() * 5 }));
  const t0 = performance.now();
  (function f(t) {
    const k = (t - t0) / 1400;
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of ps) { p.vy += 0.35; p.x += p.vx; p.y += p.vy; p.r += p.vr; x.save(); x.translate(p.x, p.y); x.rotate(p.r * Math.PI / 180); x.globalAlpha = Math.max(0, 1 - k); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); x.restore(); }
    if (k < 1) requestAnimationFrame(f); else c.remove();
  })(t0);
}

let ac = null;
export function audio() {
  try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch { ac = null; }
  return ac;
}
export function ding(up = false) {
  if (!settings().sound) return;
  const a = audio(); if (!a) return;
  const t = a.currentTime + 0.01;
  (up ? [660, 880, 1320] : [880, 1320]).forEach((f, i) => {
    const o = a.createOscillator(), g = a.createGain();
    o.type = 'sine'; o.frequency.value = f; o.connect(g); g.connect(a.destination);
    const s = t + i * 0.07;
    g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.12, s + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.32);
    o.start(s); o.stop(s + 0.34);
  });
}
export function beep(f = 880, d = 0.12, v = 0.15) {
  if (!settings().sound) return;
  const a = audio(); if (!a) return;
  const t = a.currentTime + 0.01, o = a.createOscillator(), g = a.createGain();
  o.type = 'sine'; o.frequency.value = f; o.connect(g); g.connect(a.destination);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.start(t); o.stop(t + d + 0.02);
}
export function say(text, { interrupt = false } = {}) {
  if (!settings().voice || !text || !window.speechSynthesis) return;
  try {
    if (interrupt) speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.05; u.lang = 'en-US';
    speechSynthesis.speak(u);
    return u;
  } catch {}
}
let lock = null;
export async function keepAwake(on) {
  try {
    if (on && !lock && navigator.wakeLock && document.visibilityState === 'visible') { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); }
    else if (!on && lock) { await lock.release(); lock = null; }
  } catch { lock = null; }
}

export const fmtTime = s => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const plural = (n, w, ws = w + 's') => `${n} ${n === 1 ? w : ws}`;

// Inline icons (stroke = currentColor)
const sv = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
export const ICON = {
  plan: sv('<path d="M9 6h11M9 12h11M9 18h11"/><path d="m3.5 6 1.5 1.5L7.5 5M3.5 12 5 13.5 7.5 11M3.5 18 5 19.5 7.5 17"/>'),
  train: sv('<path d="M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11"/>'),
  tools: sv('<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><circle cx="12" cy="10" r="2.5"/><path d="M8 17c.8-2 2.2-3 4-3s3.2 1 4 3"/>'),
  focus: sv('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>'),
  coach: sv('<path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.2A8 8 0 1 1 20 12Z"/><path d="M8.5 11h.01M12 11h.01M15.5 11h.01"/>'),
  gear: sv('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>'),
  x: sv('<path d="M6 6l12 12M18 6 6 18"/>'),
  check: sv('<path d="m5 12.5 4.5 4.5L19 7.5"/>', 'stroke-width="3"'),
  flame: sv('<path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-2.6 1.5-4.6 3.3-6.3.4 1.6 1.4 2.7 2.6 3.3-.3-3.4.9-6.3 3.4-8.3.2 3 1.6 4.8 3 6.5 1.3 1.6 2.7 3.2 2.7 5.4C20.5 18.6 16.9 21 12 21Z"/>'),
  play: sv('<path d="M7 4.5v15l12.5-7.5Z" fill="currentColor"/>'),
  pause: sv('<path d="M8 5v14M16 5v14" stroke-width="3.5"/>'),
  skip: sv('<path d="M5 5v14l10-7Z" fill="currentColor"/><path d="M19 5v14" stroke-width="2.5"/>'),
  back: sv('<path d="m15 5-7 7 7 7"/>'),
  plus: sv('<path d="M12 5v14M5 12h14"/>'),
  shirt: sv('<path d="m8 3-5 3 2 5 3-1v11h8V10l3 1 2-5-5-3a4 4 0 0 1-8 0Z"/>'),
  posture: sv('<circle cx="12" cy="4.5" r="2"/><path d="M12 7.5v7M12 14.5l-3 6.5M12 14.5l3 6.5M8 10.5h8"/>'),
  mic: sv('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>'),
  food: sv('<path d="M4 11h16a8 8 0 0 1-16 0Z"/><path d="M8 7.5c0-1.4 1-2 1-3.5M12 7.5c0-1.4 1-2 1-3.5M16 7.5c0-1.4 1-2 1-3.5"/>'),
  face: sv('<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5c1 1.2 2.1 1.7 3.5 1.7s2.5-.5 3.5-1.7M9 9.5h.01M15 9.5h.01"/>'),
  wind: sv('<path d="M3 8h10.5a2.5 2.5 0 1 0-2.5-2.5M3 12h15.5a2.5 2.5 0 1 1-2.5 2.5M3 16h7"/>'),
  phone: sv('<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>'),
  trophy: sv('<path d="M8 4h8v5a4 4 0 0 1-8 0Z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20.5h7M10 17h4l.5 3.5h-5Z"/>'),
  send: sv('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  music: sv('<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>'),
  voice: sv('<path d="M5 9v6h4l5 4V5L9 9Z"/><path d="M17.5 8.5a5 5 0 0 1 0 7"/>'),
  lock: sv('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  info: sv('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>'),
};
export { esc };
