// Local storage for scans: IndexedDB (big things: scans, photos) and localStorage (small settings).
const NAME = 'glowmetry', VER = 1;
let dbP = null;
function open() {
  return (dbP ||= new Promise((res, rej) => {
    const r = indexedDB.open(NAME, VER);
    r.onupgradeneeded = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains('scans')) db.createObjectStore('scans', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('blobs')) db.createObjectStore('blobs');
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => { dbP = null; rej(r.error); };
  }));
}
async function tx(store, mode, fn) {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(store, mode), s = t.objectStore(store);
    let out; const r = fn(s); if (r) r.onsuccess = () => { out = r.result; };
    t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
  });
}
export const putScan = scan => tx('scans', 'readwrite', s => s.put(scan));
export const getScan = id => tx('scans', 'readonly', s => s.get(id));
export const allScans = async () => ((await tx('scans', 'readonly', s => s.getAll())) || []).sort((a, b) => b.date.localeCompare(a.date));
export const delScan = id => tx('scans', 'readwrite', s => s.delete(id));
export const putBlob = (key, blob) => tx('blobs', 'readwrite', s => s.put(blob, key));
export const getBlob = key => tx('blobs', 'readonly', s => s.get(key));
export async function delBlobs(prefix) {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction('blobs', 'readwrite'), s = t.objectStore('blobs');
    s.openCursor().onsuccess = e => { const c = e.target.result; if (!c) return; if (String(c.key).startsWith(prefix)) c.delete(); c.continue(); };
    t.oncomplete = () => res(); t.onerror = () => rej(t.error);
  });
}
export async function wipe() {
  try { (await open()).close(); } catch {}
  dbP = null;
  await new Promise(r => { const q = indexedDB.deleteDatabase(NAME); q.onsuccess = q.onerror = q.onblocked = () => r(); });
}

// Small things
export const ls = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};
export const KEYS = { profile: 'glow.profile.v2', settings: 'glow.settings.v2', train: 'glow.train.v2', log: 'glow.trainlog.v2', tests: 'glow.tests.v2', habits: 'glow.habits.v2', asks: 'glow.asks.v1' };
// Keys from the first version of the app (cleared by "Delete everything").
export const OLD_KEYS = ['glowmetry.scans.v1', 'glowmetry.ticks.v1', 'glowmetry.style.v1', 'glowmetry.grow.v1', 'glowmetry.face.v1', 'glowmetry.sleep.v1', 'glowmetry.train.v1', 'glowmetry.sound.v1'];
