/* =============================================
   MAYA MART – service-worker.js
   Pages, JS and CSS: network first, so every update reaches customers
   straight away; the cached copy is used only when offline.
   Images and fonts: cache first, for speed.
   Change CACHE_NAME whenever this file's caching rules change.
   ============================================= */

const CACHE_NAME = 'maya-mart-v4';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/css/style.css',
  '/js/extras.js',
  '/js/catalog.js',
  '/js/app.js',
  '/js/reviews.js',
  '/dukan.html',
  '/css/dukan.css',
  '/js/parse.js',
  '/js/dukan.js',
  '/icons/logo-white.webp',
  '/manifest.json',
];

// Install: cache the basic shell for offline use
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

// Activate: delete old caches (this removes the stuck v1 files)
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

function putInCache(request, response) {
  if (request.method === 'GET' && response && response.status === 200) {
    const clone = response.clone();
    caches.open(CACHE_NAME).then(cache => cache.put(request, clone));
  }
  return response;
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Google Sheets data → network only (live prices and stock)
  if (url.hostname === 'docs.google.com' || url.hostname.endsWith('script.google.com') || url.hostname.endsWith('googleusercontent.com')) {
    event.respondWith(fetch(req).catch(() => new Response('', { status: 503 })));
    return;
  }

  const sameOrigin = url.origin === self.location.origin;
  const isAppFile = req.mode === 'navigate' ||
    (sameOrigin && /\.(html|js|css|json)$/i.test(url.pathname));

  // Site files → network first, fall back to cache when offline
  if (isAppFile) {
    event.respondWith(
      fetch(req)
        .then(res => putInCache(req, res))
        .catch(() =>
          caches.match(req).then(cached =>
            cached || (req.mode === 'navigate' ? caches.match('/index.html') : undefined)
          )
        )
    );
    return;
  }

  // Images, fonts, icons → cache first, fall back to network
  event.respondWith(
    caches.match(req).then(cached => cached || fetch(req).then(res => putInCache(req, res)))
  );
});
