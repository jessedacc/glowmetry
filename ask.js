// Ask tab: he types a question and gets the closest built-in answer, personalised from his scan where it helps,
// plus related answers and topics to browse. Matching runs on the phone (no chatbot, nothing sent anywhere).
import { QA, TOPICS, SUPPORT } from './answers.js';
import { ls, KEYS } from './db.js';
import { openStudio } from './studio.js';
import { CUTS } from './advice.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- words ----------
const PHRASES = [
  [/\bupper lips?\b/g, 'moustache'], [/\blip hairs?\b/g, 'moustache'], [/\bpeach ?fuzz\b/g, 'fuzz'], [/\bdark circles?\b/g, 'darkcircle'],
  [/\b(eye ?bags|bags under (my )?eyes)\b/g, 'darkcircle'], [/\bunder ?eyes?\b/g, 'undereye'], [/\bface fat\b/g, 'facefat'], [/\bdouble chin\b/g, 'doublechin'],
  [/\bhair ?line\b/g, 'hairline'], [/\bgrow taller\b/g, 'height'], [/\bstunt(s|ed|ing)?\b/g, 'stunt'], [/\bbody (odou?r|smell)\b/g, 'bodyodour'],
  [/\bbad breath\b/g, 'breath'], [/\brazor (bumps?|burn)\b/g, 'razorbump'], [/\bingrown( hairs?)?\b/g, 'razorbump'], [/\b(lifting weights|weight ?lifting)\b/g, 'lifting'],
  [/\bprotein (powder|shakes?)\b/g, 'proteinpowder'], [/\b(test|testosterone) boosters?\b/g, 'booster'], [/\bface shape\b/g, 'faceshape'],
  [/\bhunter eyes\b/g, 'canthal'], [/\bcanthal tilt\b/g, 'canthal'], [/\bbone ?smash(ing|ed)?\b/g, 'bonesmash'], [/\bjaw ?(line)? (trainers?|exercisers?)\b/g, 'jawtrainer'],
  [/\bmastic( gum)?\b/g, 'jawtrainer'], [/\b(eye)?brow slits?\b/g, 'slit'], [/\bnose job\b/g, 'nosejob'], [/\btech neck\b/g, 'techneck'], [/\bglow ?up\b/g, 'glowup'],
  [/\bpre ?workout\b/g, 'preworkout'], [/\bred ?bull\b/g, 'redbull'], [/\bt ?zone\b/g, 'tzone'], [/\bself ?esteem\b/g, 'insecure'],
];
const SYN = {
  eyebrow: 'brow', eyebrows: 'brow', brows: 'brow', mustache: 'moustache', mustaches: 'moustache', moustaches: 'moustache', tache: 'moustache', stache: 'moustache',
  pimple: 'acne', pimples: 'acne', zit: 'acne', zits: 'acne', spot: 'acne', spots: 'acne', breakout: 'acne', breakouts: 'acne', whitehead: 'acne', whiteheads: 'acne',
  shaving: 'shave', shaved: 'shave', shaves: 'shave', shaver: 'shave', razors: 'razor', trimmers: 'trimmer', trimming: 'trim', trimmed: 'trim',
  jawline: 'jaw', jaws: 'jaw', taller: 'height', tall: 'height', moisturizer: 'moisturiser', moisturize: 'moisturiser', moisturise: 'moisturiser',
  color: 'colour', colors: 'colour', colours: 'colour', odor: 'odour', hairs: 'hair', thicker: 'thick', fuller: 'full', bushier: 'bushy', growing: 'grow', grows: 'grow',
  grew: 'grow', growth: 'grow', lashes: 'eyelash', lash: 'eyelash', eyelashes: 'eyelash', monobrow: 'unibrow', blackheads: 'blackhead', pores: 'pore', frames: 'glasses',
  tooth: 'teeth', whiten: 'white', whitening: 'white', whiter: 'white', spf: 'sunscreen', sunblock: 'sunscreen', curls: 'curly', haircuts: 'haircut', barber: 'haircut',
  handsome: 'attractive', hot: 'attractive', cute: 'attractive', goodlooking: 'attractive', looksmax: 'looksmaxxing', mewing: 'mew', smelly: 'smell', sweating: 'sweat',
  pics: 'photo', pictures: 'photo', picture: 'photo', photos: 'photo', selfies: 'selfie', clothes: 'clothing', outfits: 'outfit', gym: 'lifting', weights: 'lifting', workout: 'training',
  wrinkle: 'wrinkles', cologne: 'cologne', perfume: 'cologne', fragrance: 'cologne', bacne: 'back', scars: 'marks', scar: 'marks', mark: 'marks', bald: 'balding', thinning: 'thin',
};
const STOP = new Set(('a an the i im i\'m my me mine to of and or for is are am be been do does did can could should would will how what whats what\'s why when which who ' +
  'in on at with it its it\'s this that these those your you get got make makes making any some there their way ways really very much more most so if just like want wanna ' +
  'need tips tip help please about from into out up down off over also too not no yes then than as by was were has have had being let lets know tell anyone someone thing things ' +
  'good better ever even still way guys guy bro dude ok okay').split(/\s+/));
function stem(w) {
  if (SYN[w]) return SYN[w];
  let s = w;
  if (s.length > 4 && s.endsWith('ies')) s = s.slice(0, -3) + 'y';
  else if (s.length > 5 && /(sh|ch|x|ss)es$/.test(s)) s = s.slice(0, -2);
  else if (s.length > 3 && s.endsWith('s') && !/(ss|us|is)$/.test(s)) s = s.slice(0, -1);
  else if (s.length > 6 && s.endsWith('ing')) s = s.slice(0, -3);
  return SYN[s] || s;
}
function norm(text) {
  let t = ' ' + String(text).toLowerCase().replace(/[’']/g, '\'').replace(/[^a-z0-9' ]+/g, ' ') + ' ';
  for (const [re, to] of PHRASES) t = t.replace(re, ' ' + to + ' ');
  return t;
}
export function tokens(text) {
  return norm(text).split(/\s+/).filter(w => w && !STOP.has(w) && w.replace(/'/g, '').length > 1).map(w => stem(w.replace(/'s$/, '').replace(/'/g, '')));
}

// ---------- index ----------
const FIELDS = [['q', 3], ['alt', 2.6], ['k', 2], ['a', 0.6]];
let IDX = null;
function build() {
  const df = new Map(), docs = QA.map((e, i) => {
    const w = new Map(), phr = [];
    for (const [f, wt] of FIELDS) {
      const texts = f === 'alt' ? e.alt || [] : [e[f] || ''];
      for (const t of texts) {
        const tk = tokens(t);
        if (f === 'q' || f === 'alt') phr.push(tk);
        for (const x of tk) w.set(x, Math.max(w.get(x) || 0, wt));
      }
    }
    for (const x of w.keys()) df.set(x, (df.get(x) || 0) + 1);
    return { i, w, phr };
  });
  const N = QA.length, idf = new Map();
  for (const [x, n] of df) idf.set(x, Math.log(1 + N / n));
  IDX = { docs, idf, vocab: [...df.keys()] };
}
// Small typos: one edit for short words, two for long ones. Also a word still being typed (prefix).
function lev(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]; let best = i;
    for (let j = 1; j <= b.length; j++) { cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); best = Math.min(best, cur[j]); }
    if (best > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}
function fix(t, last) {
  if (IDX.idf.has(t)) return t;
  if (t.length < 4) return null;
  const max = t.length >= 6 ? 2 : 1;
  let best = null, bd = 9;
  for (const v of IDX.vocab) {
    if (last && v.startsWith(t)) return v;
    const d = lev(t, v, max);
    if (d < bd || (d === bd && best && (IDX.idf.get(v) < IDX.idf.get(best)))) { bd = d; best = v; }
  }
  return bd <= max ? best : null;
}
export function search(text) {
  if (!IDX) build();
  const raw = tokens(text), q = [];
  raw.forEach((t, i) => { const f = fix(t, i === raw.length - 1); if (f && !q.includes(f)) q.push(f); });
  if (!q.length) return [];
  const total = q.reduce((s, t) => s + (IDX.idf.get(t) || 0), 0) || 1;
  const res = IDX.docs.map(d => {
    let s = 0, hit = 0;
    for (const t of q) { const w = d.w.get(t); if (w) { s += (IDX.idf.get(t) || 0) * w; hit++; } }
    if (!hit) return { e: QA[d.i], s: 0 };
    let bonus = 0;
    for (let i = 0; i + 1 < q.length; i++) if (d.phr.some(p => p.some((x, j) => x === q[i] && p[j + 1] === q[i + 1]))) bonus += 0.08;
    // prefer the answer whose own question is mostly what was asked
    const own = d.phr[0] || [], cover = own.length ? own.filter(x => q.includes(x)).length / own.length : 0;
    return { e: QA[d.i], s: s / (3 * total) + bonus + hit * 0.01 + cover * 0.1 };
  }).filter(r => r.s > 0).sort((a, b) => b.s - a.s);
  return res;
}
const DANGER = /\b(kill(ing)? my ?self|suicid\w*|self ?harm\w*|hurt(ing)? my ?self|cut(ting)? my ?self|want(ed)? to die|wanna die|end (it all|my life)|don'?t want to (live|be alive|be here)|better off dead|starv\w*|stop(ped)? eating|not eating|make my ?self (sick|throw up|puke)|throw(ing)? up after|purg\w*)\b/;

// ---------- view ----------
let getCtx = () => ({}), needScan = () => {};
const POPULAR = ['How do I shave my upper lip fuzz?', 'How do I make my eyebrows thicker?', 'Can I shave my eyebrows with a razor?', 'How do I get clear skin?', 'How do I get a sharper jawline?', 'Does lifting weights stunt growth?', 'How can I grow taller?', 'What haircut suits my face shape?'];
function ctx() {
  const c = getCtx() || {}, plan = c.plan;
  return { ...c, f: c.scan?.features || null, cut: plan?.cut?.main ? CUTS[plan.cut.main]?.name : null };
}
function card(e, c, { open = true } = {}) {
  let you = null; try { you = e.you?.(c) || null; } catch { you = null; }
  const topic = TOPICS.find(t => t[0] === e.t)?.[1] || '';
  const body = `<p class="ans-a">${esc(e.a)}</p>
${you ? `<div class="ans-you"><b>For you</b><p>${esc(you)}</p></div>` : ''}
${e.steps?.length ? `<h4>How to</h4><ol class="ans-steps">${e.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
${e.avoid?.length ? `<h4>Skip</h4><ul class="ans-avoid">${e.avoid.map(s => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}
${e.note ? `<p class="ans-note">${esc(e.note)}</p>` : ''}
${e.guide ? `<button class="primary ans-guide" data-guide="${e.guide}">${c.scan ? (e.guide === 'brows' ? 'Show me on my face: brow guide' : 'Show me on my face: shave guide') : 'Scan first to see it on your face'}</button>` : ''}`;
  return open ? `<article class="ans"><p class="ans-t">${esc(topic)}</p><h2>${esc(e.q)}</h2>${body}</article>`
    : `<details class="ans-rel"><summary>${esc(e.q)}</summary><div class="ans-in">${body}</div></details>`;
}
function support() {
  return `<article class="ans ans-help"><h2>${esc(SUPPORT.h)}</h2><p>${esc(SUPPORT.p)}</p><ul class="kv">${SUPPORT.lines.map(([w, n]) => `<li><span>${esc(w)}</span><b>${esc(n)}</b></li>`).join('')}</ul></article>`;
}
function topicsHtml() {
  return `<h3 class="ask-h">Browse by topic</h3><div class="ask-topics">${TOPICS.map(([id, n]) => `<button class="chip" data-topic="${id}">${esc(n)} <small>${QA.filter(e => e.t === id).length}</small></button>`).join('')}</div>`;
}
function home() {
  const recent = ls.get(KEYS.asks, []) || [];
  $('ask-out').innerHTML = `${recent.length ? `<h3 class="ask-h">Recent</h3><div class="ask-chips">${recent.map(r => `<button class="chip" data-q="${esc(r)}">${esc(r)}</button>`).join('')}</div>` : ''}
<h3 class="ask-h">Popular</h3><div class="ask-chips">${POPULAR.map(r => `<button class="chip" data-q="${esc(r)}">${esc(r)}</button>`).join('')}</div>
${topicsHtml()}
<p class="muted small ask-foot">Answers are built into the app and written for your age. They're general advice, not a doctor. For anything that hurts, spreads or worries you, ask a parent, pharmacist or doctor.</p>`;
}
function remember(q) {
  const r = (ls.get(KEYS.asks, []) || []).filter(x => x.toLowerCase() !== q.toLowerCase());
  r.unshift(q); ls.set(KEYS.asks, r.slice(0, 6));
}
function answer(text, { save = true } = {}) {
  const q = text.trim();
  if (!q) { home(); return; }
  const c = ctx(), danger = DANGER.test(norm(q)), res = search(q);
  const best = res[0], ok = best && best.s >= 0.3;
  const related = res.slice(ok ? 1 : 0, ok ? 5 : 4).filter(r => r.s >= 0.16);
  if (danger) {
    $('ask-out').innerHTML = support() + card(QA.find(e => e.q.startsWith('I feel ugly')), c, { open: false }) + topicsHtml();
    return;
  }
  let h = '';
  if (ok) h += card(best.e, c);
  else h += `<article class="ans"><h2>No exact answer for that yet</h2><p class="ans-a">${related.length ? 'These are the closest:' : 'Try fewer, simpler words (like "shave upper lip" or "thicker eyebrows"), or browse the topics below.'}</p>
<p class="ans-note">Still stuck? A barber knows hair and shaving, a pharmacist knows skin products, and a doctor or dentist the rest. A parent can help with all of them.</p></article>`;
  if (related.length) h += `<h3 class="ask-h">${ok ? 'Related' : 'Closest answers'}</h3>${related.map(r => card(r.e, c, { open: false })).join('')}`;
  h += topicsHtml();
  $('ask-out').innerHTML = h;
  if (save && ok) remember(q);
}
function browse(id) {
  const c = ctx(), name = TOPICS.find(t => t[0] === id)?.[1];
  $('ask-out').innerHTML = `<p><button class="link" data-home>‹ Back</button></p><h2 class="ask-topic-h">${esc(name)}</h2>${QA.filter(e => e.t === id).map(e => card(e, c, { open: false })).join('')}${topicsHtml()}`;
}
export function initAsk(getContext, onNeedScan) {
  getCtx = getContext; needScan = onNeedScan;
  $('ask-f').addEventListener('submit', e => { e.preventDefault(); $('ask-q').blur(); answer($('ask-q').value); });
  let t = 0;
  $('ask-q').addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { const v = $('ask-q').value; if (!v.trim()) home(); else if (v.trim().length > 3) answer(v, { save: false }); }, 350); });
  $('ask-out').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.q) { $('ask-q').value = b.dataset.q; answer(b.dataset.q); scrollTo({ top: 0, behavior: 'smooth' }); }
    else if (b.dataset.topic) { browse(b.dataset.topic); scrollTo({ top: 0, behavior: 'smooth' }); }
    else if (b.hasAttribute('data-home')) { $('ask-q').value = ''; home(); }
    else if (b.dataset.guide) { const c = ctx(); if (c.scan) openStudio(c.scan, b.dataset.guide === 'brows' ? 'brows' : 'shave', c.a || {}); else needScan(); }
  });
  home();
}
export function renderAsk() { if (!$('ask-q').value.trim()) home(); }
