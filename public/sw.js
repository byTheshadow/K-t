const CACHE_PREFIX = 'kt-shell-';
const CACHE_NAME = CACHE_PREFIX + 'v2';
const APP_ROOT = new URL('./', self.location.href).pathname;
const APP_SHELL = [APP_ROOT, `${APP_ROOT}manifest.webmanifest`];

self.addEventListener('install', (event) => {
  event.waitUntil(Promise.all([
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)),
    self.skipWaiting(),
  ]));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(Promise.all([
    caches.keys().then((keys) => Promise.all(
      keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map((key) => caches.delete(key)),
    )),
    self.clients.claim(),
  ]));
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const requestUrl = new URL(event.request.url);
  if (requestUrl.origin !== self.location.origin) return;
  const allowed = ['document', 'script', 'style', 'font', 'image', 'manifest'].includes(event.request.destination);
  if (!allowed) return;
  event.respondWith(
    fetch(event.request).then((response) => {
      if (response.ok) {
        const copy = response.clone();
        void caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
      }
      return response;
    }).catch(async () => (
      await caches.match(event.request)
      || (event.request.mode === 'navigate' ? caches.match(APP_ROOT) : undefined)
      || Response.error()
    )),
  );
});
