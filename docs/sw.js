// Red primero (para recibir mejoras), copia guardada si no hay señal.
const CACHE = 'jm-1';
const FILES = ['./', 'index.html', 'app.css', 'app.js', 'lib.js', 'pdf.js', 'manifest.webmanifest', 'img/logo.png', 'img/icon-192.png', 'img/icon-512.png',
  'fonts/antonio-latin-700-normal.woff2', 'fonts/league-spartan-latin-400-normal.woff2', 'fonts/league-spartan-latin-600-normal.woff2'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('jm-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy))); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
