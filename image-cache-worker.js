// Only public artwork belongs in this cache. Pages, scripts, API responses,
// room state, player identities and audio always follow their normal routes.
const cachePrefix = 'mystery-duel-images:' + self.registration.scope + ':';
const cacheName = cachePrefix + 'v1';
const imageRoots = ['cards/', 'characters/', 'ui/'].map(path =>
  new URL('visual/assets/' + path, self.registration.scope).href);
const pending = new Map();

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  try {
    for (const name of await caches.keys()) {
      if (name.startsWith(cachePrefix) && name !== cacheName) await caches.delete(name);
    }
  } catch {}
  await self.clients.claim();
})()));

function refresh(request, cache, cached) {
  if (!pending.has(request.url)) {
    const update = (async () => {
      const headers = new Headers(request.headers);
      if (cached) {
        const etag = cached.headers.get('ETag');
        const modified = cached.headers.get('Last-Modified');
        if (etag) headers.set('If-None-Match', etag);
        else if (modified) headers.set('If-Modified-Since', modified);
      }
      const response = await fetch(new Request(request, {
        headers, mode: 'same-origin', cache: cached ? 'no-store' : 'default',
      }));
      if (response.status === 304 && cached) return cached;
      if (response.status === 200 && response.headers.get('Content-Type')?.startsWith('image/')) {
        // Full storage or private mode must never prevent an image displaying.
        await cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    })().finally(() => pending.delete(request.url));
    pending.set(request.url, update);
  }
  return pending.get(request.url);
}

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || !imageRoots.some(root => request.url.startsWith(root)) ||
      !/\.(?:png|svg|jpe?g|webp)$/i.test(url.pathname)) return;
  event.respondWith((async () => {
    let cache, cached;
    try {
      cache = await caches.open(cacheName);
      cached = await cache.match(request);
    } catch {
      return fetch(request);
    }
    if (cached) {
      event.waitUntil(refresh(request, cache, cached).catch(() => {}));
      return cached;
    }
    return (await refresh(request, cache)).clone();
  })());
});
