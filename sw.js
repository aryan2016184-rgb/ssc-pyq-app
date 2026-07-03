// SSC PYQ Portal Pro — Service Worker
// Bump this on every deploy to force clients to pick up the new app shell.
const CACHE_VERSION = 'v1.0.0';
const CACHE_NAME = `ssc-pyq-pro-${CACHE_VERSION}`;

// Core app-shell files, cached on install so the app opens offline.
const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png'
];

// ---- INSTALL: pre-cache the app shell ----
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

// ---- ACTIVATE: clean up old caches ----
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith('ssc-pyq-pro-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// ---- FETCH ----
// Navigation requests (loading the app itself): network-first, falling back
// to the cached shell when offline, so users always get the latest build
// when online but the app still opens with no signal.
//
// Everything else same-origin: cache-first, then network, then cache the result.
//
// Cross-origin requests (Firebase SDK, Google Fonts, Firestore/Auth calls):
// pass straight through to the network — these are dynamic/auth-sensitive
// and shouldn't be served stale from cache.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);

  if (req.method !== 'GET') return;

  // Let cross-origin requests (Firebase, Google Fonts, Firestore, Auth) go straight to network.
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      });
    })
  );
});

// Allow the page to trigger an immediate update (e.g. from an "Update available" toast).
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});
