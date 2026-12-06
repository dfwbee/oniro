/* Oniro service worker: app shell works offline after the first visit.
   Bump VERSION when you want every device to refresh its cache. */
const VERSION = 'oniro-v2';
const SHELL = [
  '/',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/assets/aistudio/Fela_Kuti_-_Water_no_get_enemy_01d14eef.m4a'
];
const FONT_HOSTS = /(^|\.)(fonts\.googleapis\.com|fonts\.gstatic\.com)$/;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function cacheable(res) {
  return res && (res.ok || res.type === 'opaque');
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  if (!sameOrigin && !FONT_HOSTS.test(url.hostname)) return;
  // Live data and big audio files always go to the network
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/ws')) return;
  
if (
  url.origin === self.location.origin &&
  url.pathname === '/assets/aistudio/Fela_Kuti_-_Water_no_get_enemy_01d14eef.m4a'
) {
  event.respondWith(
    caches.open(VERSION).then(async (cache) => {
      const cached = await cache.match(url.pathname);

      if (cached) return cached;

      const response = await fetch(req);

      if (response.ok) {
        await cache.put(url.pathname, response.clone());
      }

      return response;
    })
  );
  return;
}
  if (req.mode === 'navigate') {
    // Network first so updates arrive, fall back to the cached shell offline
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put('/', copy));
          return res;
        })
        .catch(() => caches.match('/'))
    );
    return;
  }

  // Everything else: serve from cache, refresh in the background
  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (cacheable(res)) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
