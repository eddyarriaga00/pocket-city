/* PocketCity's service worker: network first, the cache when offline, so you always get the newest build online and
   the last one you loaded still plays without a connection. */
const CACHE = 'pocketcity-v7';
const CORE = ['./', 'index.html', 'css/game.css', 'js/main.js', 'js/data.js', 'js/world.js', 'js/render.js', 'js/agents.js', 'js/assets.js', 'js/paint.js', 'js/input.js', 'js/ui.js', 'js/audio.js', 'js/fx.js', 'js/goals.js', 'js/sky.js', 'js/tutor.js', 'js/play.js',
  'assets/city.png', 'assets/city-glow.png', 'assets/city.json', 'assets/people.png', 'assets/people.json', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-180.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).catch(() => {}).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
const OURS = u => u.origin === self.location.origin || /^(fonts\.googleapis\.com|fonts\.gstatic\.com)$/.test(u.hostname);
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !/^https?:/.test(req.url) || !OURS(new URL(req.url))) return;
  const own = new URL(req.url).origin === self.location.origin;
  e.respondWith((own ? fetch(req.url, { cache: 'no-cache' }) : fetch(req)).then(res => {
    if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {}); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || Response.error())));
});
