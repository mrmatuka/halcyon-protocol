const prefix = 'kalandpolc-book:';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

async function offlineFetch(request) {
  try {
    return await fetch(request);
  } catch (error) {
    const names = (await caches.keys()).filter((name) => name.startsWith(prefix)).reverse();
    for (const name of names) {
      const cache = await caches.open(name);
      const lookup = request.mode === 'navigate' ? new URL(self.registration.scope).href : request;
      const match = await cache.match(lookup, { ignoreVary: true });
      if (match) return match;
    }
    throw error;
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method === 'GET' && request.url.startsWith(self.registration.scope)) {
    event.respondWith(offlineFetch(request));
  }
});
