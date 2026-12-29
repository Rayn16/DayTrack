// The website's offline copy. Network first, so a new version shows right away; the saved copy is only for when there's no internet.
const CACHE = 'daytrack-6';
const FILES = ['./', 'app.css', 'app.js', 'ar.js', 'body.js', 'core.js', 'data.js', 'gwen.js', 'i18n.js', 'screens.js', 'store.js', 'walk.js', 'icon.svg', 'icon.png', 'manifest.json',
  ...['arabic-400', 'arabic-500', 'arabic-600', 'barlow-400', 'barlow-500', 'barlow-600', 'condensed-500', 'condensed-600'].map(f => `fonts/${f}.woff2`)];

addEventListener('install', e => { skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); });
addEventListener('activate', e => e.waitUntil(caches.keys().then(all => Promise.all(all.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  const { origin, pathname } = new URL(e.request.url);
  if (e.request.method !== 'GET' || origin !== location.origin || pathname.startsWith('/.netlify/')) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }, () => caches.match(e.request, { ignoreSearch: true })));
});
