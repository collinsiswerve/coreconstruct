const CACHE = 'coreconstruct-shell-v3';
const INSTALL_ASSETS = ['/favicon.svg', '/manifest.webmanifest', '/icons/app-192.png', '/icons/app-512.png', '/icons/app-maskable-512.png'];

function staticResponse(response, path) {
  if (!response.ok || response.redirected) return false;
  const type = response.headers.get('Content-Type') || '';
  if (path === '/manifest.webmanifest') return /(?:application|text)\/(?:manifest\+)?json\b/i.test(type);
  if (path.endsWith('.png')) return /^image\/png\b/i.test(type);
  if (path.endsWith('.svg')) return /^image\/svg\+xml\b/i.test(type);
  return !!type && !/^text\/html\b/i.test(type);
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE).catch(() => null);
    if (!cache) return;
    await Promise.all(INSTALL_ASSETS.map(async path => {
      try {
        const response = await fetch(new Request(new URL(path, self.location.origin), { credentials: 'include', cache: 'reload' }));
        if (staticResponse(response, path)) await cache.put(path, response);
      } catch { /* A temporary connection failure must not retain the old worker. */ }
    }));
  })());
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('coreconstruct-shell-') && key !== CACHE)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  // Records, documents, decisions and sign-in always go directly to the server.
  if (/^\/(?:api|portal|client|receipts|signin[^/]*|signout[^/]*|callback|join)(?:\/|$)/.test(url.pathname)) return;

  if (request.mode === 'navigate' && url.pathname === '/') {
    event.respondWith(fetch(request).then(async response => {
      if (response.ok && !response.redirected) await caches.open(CACHE).then(cache => cache.put('/', response.clone())).catch(() => {});
      return response;
    }).catch(async () => await caches.match('/') || new Response('Open CoreConstruct online once before using offline drafts.', {
      status: 503, headers: { 'Content-Type': 'text/plain' },
    })));
    return;
  }

  if (url.pathname === '/manifest.webmanifest') {
    // Fetch fresh metadata with the signed-in session; never retain a login page as a manifest.
    event.respondWith((async () => {
      const cache = await caches.open(CACHE).catch(() => null);
      try {
        const response = await fetch(new Request(request, { credentials: 'include', cache: 'no-cache' }));
        if (staticResponse(response, url.pathname)) await cache?.put(request, response.clone()).catch(() => {});
        else await cache?.delete(request).catch(() => {});
        return response;
      } catch {
        return await cache?.match(request) || new Response('Install metadata is unavailable offline.', { status: 503 });
      }
    })());
    return;
  }

  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/_next/') || INSTALL_ASSETS.includes(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE).catch(() => null);
      const cached = await cache?.match(request);
      if (cached && staticResponse(cached, url.pathname)) return cached;
      const response = await fetch(request);
      if (staticResponse(response, url.pathname)) await cache?.put(request, response.clone()).catch(() => {});
      return response;
    })());
  }
});
