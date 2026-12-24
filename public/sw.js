const CACHE_NAME = 'tnpsc-prep-v1.0.3';
const PUBLIC_ASSETS = ['/offline.html', '/manifest.json', '/icons/icon-192.svg', '/icons/icon-512.svg', '/favicon.ico'];
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.add('/offline.html');
    await Promise.allSettled(PUBLIC_ASSETS.filter(p => p !== '/offline.html').map(p => cache.add(p)));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await Promise.all((await caches.keys()).filter(k => k.startsWith('tnpsc-prep-') && k !== CACHE_NAME).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/auth/')) return;
  if (request.mode === 'navigate') {
    // Never retain authenticated HTML, including private dashboard and exam pages.
    event.respondWith(fetch(request).catch(async () => {
      const cache = await caches.open(CACHE_NAME);
      return (await cache.match('/offline.html')) || new Response('Offline. Reconnect and retry.', { status: 503 });
    }));
    return;
  }
  if (url.pathname.startsWith('/_next/static/') || PUBLIC_ASSETS.includes(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok && !response.redirected && response.type === 'basic') {
        await cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    })());
  }
});
self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});
