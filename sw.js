// Gør appen brugbar uden net, når den er lagt på hjemmeskærmen.
// Appens egne filer: hent nyeste, når der er net, ellers brug den gemte kopi.
// Skrifter fra Google: gem første gang og brug kopien derefter.
const CACHE = 'app2-v2';
const CORE = [
  './', './index.html', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png', './apple-touch-icon.png',
  './css/app.css',
  './js/main.js', './js/store.js', './js/data.js', './js/util.js', './js/lists.js', './js/comp.js', './js/photos.js', './js/progress.js',
  './js/views/welcome.js', './js/views/home.js', './js/views/daily.js', './js/views/future.js', './js/views/goal.js', './js/views/journal.js',
  './js/views/entry.js', './js/views/lockin.js', './js/views/stats.js', './js/views/principles.js', './js/views/start.js',
  './js/views/settings.js', './js/views/calendar.js', './js/i18n.js',
  ...['en', 'sv', 'nb', 'de', 'nl', 'fr', 'es', 'it', 'pt'].map(l => `./js/i18n/${l}.js`),
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const font = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (font) {
    e.respondWith(caches.open(CACHE).then(async c => (await c.match(req)) || fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; })));
    return;
  }
  if (url.origin !== location.origin) return;
  e.respondWith(
    fetch(req)
      .then(r => { if (r.ok) caches.open(CACHE).then(c => c.put(req, r.clone())); return r; })
      .catch(async () => (await caches.match(req, { ignoreSearch: true })) || caches.match('./index.html')),
  );
});
