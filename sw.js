// Offline support. App files: network first, cached copy when offline.
// The pinned face model, engine and library never change: cache first.
const CACHE = 'glowmetry-v4';
const APP = ['./', 'index.html', 'app.js', 'track.js', 'move.js', 'analysis.js', 'mesh.js', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
const PINNED = ['https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/', 'https://storage.googleapis.com/mediapipe-models/', 'https://fonts.gstatic.com/'];

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(APP)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = req.url;
  if (PINNED.some(p => url.startsWith(p))) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    })));
    return;
  }
  if (new URL(url).origin === location.origin || url.startsWith('https://fonts.googleapis.com/')) {
    e.respondWith(fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || caches.match('index.html'))));
  }
});
