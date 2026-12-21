// Small single-series SVG charts: columns and lines. Tap a mark for its value; every chart has a numbers table.
import { esc } from './store.js';

let tipEl = null;
function tip() {
  if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'ctip'; tipEl.hidden = true; document.body.appendChild(tipEl); }
  return tipEl;
}
document.addEventListener('pointerdown', e => {
  const svg = e.target.closest?.('svg[data-chart]');
  if (!svg) { if (tipEl) tipEl.hidden = true; return; }
  const marks = [...svg.querySelectorAll('[data-v]')];
  if (!marks.length) return;
  const r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal, x = (e.clientX - r.left) / r.width * vb.width;
  let best = null, bd = Infinity;
  for (const m of marks) { const d = Math.abs(Number(m.dataset.x) - x); if (d < bd) { bd = d; best = m; } }
  if (!best) return;
  svg.querySelectorAll('.hot').forEach(n => n.classList.remove('hot'));
  best.classList.add('hot');
  const t = tip();
  t.innerHTML = `<b>${esc(best.dataset.v)}</b><span>${esc(best.dataset.l)}</span>`;
  t.hidden = false;
  const mx = r.left + Number(best.dataset.x) / vb.width * r.width, my = r.top + Number(best.dataset.y) / vb.height * r.height;
  const w = t.offsetWidth;
  t.style.left = Math.max(8, Math.min(innerWidth - w - 8, mx - w / 2)) + 'px';
  t.style.top = Math.max(8, my - t.offsetHeight - 12 + scrollY) + 'px';
}, { passive: true });
addEventListener('scroll', () => { if (tipEl) tipEl.hidden = true; }, { passive: true });

const table = (rows, head) => `<details class="ctable"><summary>Numbers</summary><table><thead><tr><th>${esc(head[0])}</th><th>${esc(head[1])}</th></tr></thead><tbody>${
  rows.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}</tbody></table></details>`;

// data: [{ label, v (number|null), tip }]; max: top of the scale; goal: optional reference value with its label
export function columns(data, { max, goal, goalLabel = 'goal', fmt = v => String(v), title = 'Value', H = 120 } = {}) {
  const W = 320, top = 14, bottom = 22, ph = H - top - bottom, n = data.length;
  const band = W / n, bw = Math.min(24, band - 8);
  max = max || Math.max(1, ...data.map(d => d.v || 0), goal || 0);
  const y = v => top + ph - (v / max) * ph;
  let s = `<line class="axis" x1="0" x2="${W}" y1="${top + ph}" y2="${top + ph}"/>`;
  data.forEach((d, i) => {
    const cx = band * i + band / 2;
    if (d.v != null && d.v > 0) {
      const h = Math.max(2, (d.v / max) * ph), x0 = cx - bw / 2, y0 = top + ph - h, rr = Math.min(4, h);
      s += `<path class="mark" data-x="${cx}" data-y="${y0}" data-v="${esc(fmt(d.v))}" data-l="${esc(d.tip || d.label)}" d="M${x0},${top + ph}V${y0 + rr}Q${x0},${y0} ${x0 + rr},${y0}H${x0 + bw - rr}Q${x0 + bw},${y0} ${x0 + bw},${y0 + rr}V${top + ph}Z"/>`;
    } else {
      s += `<rect class="hit" data-x="${cx}" data-y="${top + ph}" data-v="${d.v == null ? '–' : esc(fmt(0))}" data-l="${esc(d.tip || d.label)}" x="${cx - band / 2}" y="${top}" width="${band}" height="${ph}" fill="transparent"/>`;
    }
    s += `<text class="lab${d.now ? ' now' : ''}" x="${cx}" y="${H - 6}" text-anchor="middle">${esc(d.label)}</text>`;
  });
  if (goal) s += `<line class="ref" x1="0" x2="${W}" y1="${y(goal)}" y2="${y(goal)}"/><text class="reflab" x="${W}" y="${y(goal) - 4}" text-anchor="end">${esc(goalLabel)}</text>`;
  return `<svg data-chart viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">${s}</svg>` + table(data.map(d => [d.tip || d.label, d.v == null ? '–' : fmt(d.v)]), ['', title]);
}

// points: [{ label, v, tip }] oldest first. Labels the last point; min/max fix the scale.
export function line(points, { min, max, fmt = v => String(v), title = 'Value', H = 120, goal, goalLabel = 'goal' } = {}) {
  const W = 320, top = 16, bottom = 22, left = 6, right = 34, ph = H - top - bottom, pw = W - left - right;
  if (!points.length) return '';
  const vs = points.map(p => p.v);
  min = min ?? Math.min(...vs); max = max ?? Math.max(...vs);
  if (max - min < 1e-9) { max += 1; min -= 1; }
  const n = points.length, x = i => left + (n === 1 ? pw / 2 : (i / (n - 1)) * pw), y = v => top + ph - ((v - min) / (max - min)) * ph;
  let s = `<line class="axis" x1="0" x2="${W}" y1="${top + ph}" y2="${top + ph}"/>`;
  if (goal != null) s += `<line class="ref" x1="0" x2="${W}" y1="${y(goal)}" y2="${y(goal)}"/><text class="reflab" x="${left}" y="${y(goal) - 4}">${esc(goalLabel)}</text>`;
  if (n > 1) s += `<polyline class="ln" points="${points.map((p, i) => `${x(i)},${y(p.v)}`).join(' ')}"/>`;
  points.forEach((p, i) => { s += `<circle class="dot" r="4" cx="${x(i)}" cy="${y(p.v)}" data-x="${x(i)}" data-y="${y(p.v)}" data-v="${esc(fmt(p.v))}" data-l="${esc(p.tip || p.label)}"/>`; });
  const last = points[n - 1];
  s += `<text class="endlab" x="${x(n - 1) + 8}" y="${y(last.v) + 4}">${esc(fmt(last.v))}</text>`;
  const first = points[0];
  s += `<text class="lab" x="${left}" y="${H - 6}">${esc(first.label)}</text>`;
  if (n > 1) s += `<text class="lab" x="${x(n - 1)}" y="${H - 6}" text-anchor="end">${esc(last.label)}</text>`;
  return `<svg data-chart viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">${s}</svg>` + table(points.map(p => [p.tip || p.label, fmt(p.v)]), ['', title]);
}

// A progress ring (one value, 0–1).
export function ring(p, { size = 92, stroke = 9, cls = '' } = {}) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, off = c * (1 - Math.max(0, Math.min(1, p)));
  return `<svg class="ring ${cls}" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true"><circle class="ring-bg" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}"/>` +
    `<circle class="ring-fg" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}" stroke-dasharray="${c}" stroke-dashoffset="${off}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>`;
}
