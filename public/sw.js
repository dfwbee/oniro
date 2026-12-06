/* Oniro service worker: app shell works offline after the first visit.
   Bump VERSION when you want every device to refresh its cache. */
const VERSION = 'oniro-v2';
const AUDIO_CACHE = 'oniro-audio-v1';
// The Fela Kuti track: stored whole so it also plays offline (the synth fallback only plays if it is missing)
const AUDIO_URLS = ['/assets/aistudio/Fela_Kuti_-_Water_no_get_enemy_01d14eef.m4a'];
const SHELL = ['/', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png'];
const FONT_HOSTS = /(^|\.)(fonts\.googleapis\.com|fonts\.gstatic\.com)$/;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
  // Download the song in the background; a failure here must not block install
  event.waitUntil(
    caches
      .open(AUDIO_CACHE)
      .then((cache) => Promise.all(AUDIO_URLS.map((u) => cache.add(u).catch(() => {}))))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== VERSION && k !== AUDIO_CACHE).map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

function cacheable(res) {
  return res && (res.ok || res.type === 'opaque');
}

// Audio elements ask for byte ranges, so serve ranges out of the cached full file
function rangeFromCache(cached, rangeHeader) {
  return cached.arrayBuffer().then((buf) => {
    const size = buf.byteLength;
    const m = /bytes=(\d*)-(\d*)/.exec(rangeHeader || '');
    if (!m || (m[1] === '' && m[2] === '')) {
      return new Response(buf, {
        status: 200,
        headers: {
          'Content-Type': cached.headers.get('Content-Type') || 'audio/mp4',
          'Content-Length': String(size),
          'Accept-Ranges': 'bytes',
        },
      });
    }
    let start;
    let end;
    if (m[1] === '') {
      start = Math.max(0, size - Number(m[2]));
      end = size - 1;
    } else {
      start = Number(m[1]);
      end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
    }
    if (start >= size || start > end) {
      return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + size } });
    }
    const slice = buf.slice(start, end + 1);
    return new Response(slice, {
      status: 206,
      statusText: 'Partial Content',
      headers: {
        'Content-Type': cached.headers.get('Content-Type') || 'audio/mp4',
        'Content-Range': 'bytes ' + start + '-' + end + '/' + size,
        'Content-Length': String(slice.byteLength),
        'Accept-Ranges': 'bytes',
      },
    });
  });
}

function serveAudio(req, url) {
  return caches.open(AUDIO_CACHE).then((cache) =>
    cache.match(url.pathname).then((cached) => {
      if (cached) return rangeFromCache(cached, req.headers.get('range'));
      // Not stored yet: play from the network now and store the whole file for next time
      cache.add(url.pathname).catch(() => {});
      return fetch(req);
    })
  );
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin && AUDIO_URLS.includes(url.pathname)) {
    event.respondWith(serveAudio(req, url));
    return;
  }
  if (req.headers.has('range')) return;
  const sameOrigin = url.origin === self.location.origin;
  if (!sameOrigin && !FONT_HOSTS.test(url.hostname)) return;
  // Live data and big audio files always go to the network
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/ws')) return;
  if (/\.(m4a|mp3|wav|ogg)$/i.test(url.pathname)) return;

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