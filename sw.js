// Lightweight Service Worker for MPPSC ITI Principal 2027 PWA
// - daily_ca.js: Network-first (always fetches fresh nightly CA when online, falls back offline)
// - Static app shell: Stale-while-revalidate (instant load + works offline)

const CACHE_NAME = 'mppsc-iti-2027-v4';
const APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './manifest.json',
  './data.js',
  './study_data.js',
  './sample_papers_data.js',
  './reels_part1.js',
  './reels_part2.js',
  './reels_part3.js',
  './reels_part4.js',
  './daily_ca.js',
  './app.js',
];

const NETWORK_FIRST_FILES = ['/daily_ca.js', '/index.html', '/app.js', '/styles.css', '/study_data.js', '/'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  const isFresh =
    url.pathname.endsWith('/mppsc-iti-2027-app/') ||
    NETWORK_FIRST_FILES.some((suffix) => suffix !== '/' && url.pathname.endsWith(suffix));

  // Always fetch fresh code & CA online; gracefully fall back to cache offline
  if (isFresh) {
    event.respondWith(
      fetch(event.request, { cache: 'no-store' })
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return res;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // Heavy static reels/data: fast from cache and refresh in background
  event.respondWith(
    caches.match(event.request).then((cached) => {
      const networkFetch = fetch(event.request)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
