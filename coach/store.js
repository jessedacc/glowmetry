// Glow Coach storage: small things in localStorage, photos in IndexedDB. Nothing leaves the phone.
export const K = { profile: 'gcoach.profile.v1', state: 'gcoach.state.v1', settings: 'gcoach.settings.v1', chat: 'gcoach.chat.v1' };
export const ls = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};

// Dates are local calendar days, 'YYYY-MM-DD'.
const pad = n => String(n).padStart(2, '0');
export const dkey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return dkey(d); };
export const daysBetween = (a, b) => Math.round((fromKey(b) - fromKey(a)) / 864e5);
export const weekday = k => fromKey(k).getDay();                       // 0 Sunday … 6 Saturday
export const monday = k => addDays(k, -((weekday(k) + 6) % 7));
export const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const niceDate = (k, opts = { weekday: 'long', month: 'short', day: 'numeric' }) => fromKey(k).toLocaleDateString(undefined, opts);

export const DEF_SETTINGS = { voice: true, music: 'auto', musicVol: 0.7, sound: true };
export const settings = () => ({ ...DEF_SETTINGS, ...(ls.get(K.settings) || {}) });
export const saveSettings = s => ls.set(K.settings, s);

export function freshState(today = dkey()) {
  return {
    v: 1, start: today, xp: 0, lvl: 2, lvlDate: today,
    days: {},            // date -> { plan: [ids], done: {id: xp}, bonus, streakXp }
    custom: [],          // { id, t, s, days: [0-6] }
    ach: {},             // id -> date
    checkins: [],        // { date, r: {area: 0-100}, win }
    journal: {},         // date -> { intent, wins }
    n: {},               // counters
    hist: { outfit: [], posture: [], voice: [] },
    fuel: {},            // date -> { meals: {b:[], l:[], d:[], s:[]}, water }
    work: { log: [], stage: 1, tests: [], next: 0 },
    focus: { log: [] },
    seen: {},
  };
}

// ---- IndexedDB for photos ----
let dbP = null;
function open() {
  return (dbP ||= new Promise((res, rej) => {
    const r = indexedDB.open('gcoach', 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('blobs')) r.result.createObjectStore('blobs'); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => { dbP = null; rej(r.error); };
  }));
}
async function tx(mode, fn) {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction('blobs', mode), s = t.objectStore('blobs');
    let out; const r = fn(s); if (r) r.onsuccess = () => { out = r.result; };
    t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
  });
}
export const putBlob = (key, blob) => tx('readwrite', s => s.put(blob, key)).catch(() => {});
export const getBlob = key => tx('readonly', s => s.get(key)).catch(() => null);
export const delBlob = key => tx('readwrite', s => s.delete(key)).catch(() => {});
export async function wipeAll() {
  for (const k of Object.values(K)) ls.del(k);
  try { (await open()).close(); } catch {}
  dbP = null;
  await new Promise(r => { const q = indexedDB.deleteDatabase('gcoach'); q.onsuccess = q.onerror = q.onblocked = () => r(); });
}

// Small helpers shared by every screen
export const $ = id => document.getElementById(id);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export function rng(seed) {   // small seeded random (mulberry32)
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
