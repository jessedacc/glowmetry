// Offline support. App files: network first, so a fresh open always gets the latest version; cached copy when offline.
// The face models, engine and fonts are pinned versions that never change: cache first, in a cache that survives app updates.
const APP_CACHE = 'glowmetry-app-v10';
const PIN_CACHE = 'glowmetry-pinned-v1';
const APP = ['./', 'index.html', 'app.js', 'scanner.js', 'analyze.js', 'worker.js', 'measure.js', 'mesh.js', 'metrics.js', 'skin.js', 'mp.js', 'db.js',
  'coach.js', 'advice.js', 'report.js', 'face3d.js', 'train.js', 'program.js', 'player.js', 'moves.js', 'rig.js', 'form.js', 'exsheet.js', 'music.js', 'lines.js',
  'features.js', 'studio.js', 'atlas.js', 'answers.js', 'ask.js',
  'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
const PINNED = ['https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/', 'https://storage.googleapis.com/mediapipe-models/', 'https://fonts.gstatic.com/'];
const pinned = url => PINNED.some(p => url.startsWith(p));

self.addEventListener('install', e => {
  e.waitUntil(caches.open(APP_CACHE).then(c => c.addAll(APP.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const pin = await caches.open(PIN_CACHE);
    for (const key of await caches.keys()) {
      // only this app's own old copies: other apps on this site (Glow Coach) keep theirs
      if (key === APP_CACHE || key === PIN_CACHE || !key.startsWith('glowmetry-app-')) continue;
      // keep model files an older version already downloaded, so nobody downloads them twice
      try {
        const old = await caches.open(key);
        for (const req of await old.keys()) if (pinned(req.url)) { const res = await old.match(req); if (res) await pin.put(req, res); }
      } catch {}
      await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = req.url;
  // Glow Coach (coach/) has its own worker; leave its pages alone
  if (new URL(url).pathname.startsWith(new URL('coach/', self.registration.scope).pathname)) return;
  if (pinned(url)) {
    e.respondWith(caches.open(PIN_CACHE).then(c => c.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok) c.put(req, res.clone());
      return res;
    }))));
    return;
  }
  if (new URL(url).origin === location.origin || url.startsWith('https://fonts.googleapis.com/')) {
    // no-cache: always ask the server (a cheap "not modified" when nothing changed), so an update shows on the next open
    const fresh = new URL(url).origin === location.origin ? fetch(req, { cache: 'no-cache' }) : fetch(req);
    e.respondWith(fresh.then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(APP_CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || (req.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
  }
});
