const CACHE_NAME = 'esprits-fortnite-v8';
const CORE_ASSETS = [
  './',
  './index.html',
  './data.js',
  './themes.css',
  './arcade.js',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(CORE_ASSETS).catch((err) => {
        console.warn('Cache partiel lors de l\'installation :', err);
      });
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Ne pas mettre en cache les appels externes (Google Apps Script, API)
  if (url.origin !== self.location.origin) {
    return;
  }

  // Images (sprites, themes, maps) : cache-first pour la rapidité et le hors-ligne
  const isImage =
    url.pathname.includes('/sprites/') ||
    url.pathname.includes('/themes/') ||
    url.pathname.includes('/maps/') ||
    /\.(webp|png|jpg|jpeg|svg|gif)$/i.test(url.pathname);

  if (isImage) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return response;
        });
      })
    );
    return;
  }

  // Fichiers de code (HTML, JS, CSS, JSON) : network-first avec secours hors-ligne
  event.respondWith(
    fetch(req)
      .then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return response;
      })
      .catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html')))
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
