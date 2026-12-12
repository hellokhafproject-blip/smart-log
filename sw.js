const OFFLINE_CACHE = 'smartlog-offline-v2.9.31';
const OFFLINE_URL = './offline.html';
const APP_SHELL_URL = './index.html';
const SORTIR_SHELL_URL = './sortir/index.html';
const CORE_ASSETS = [
  OFFLINE_URL,
  APP_SHELL_URL,
  SORTIR_SHELL_URL,
  './css/app.css',
  './js/device-profiler.js',
  './js/defaults.js',
  './js/calc-engine.js',
  './js/canvas-export.js',
  './js/ai-assistant.js'
];
const FALLBACK_HTML = '<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline — Smart Log</title><body style="margin:0;min-height:100dvh;display:grid;place-items:center;font-family:system-ui,sans-serif;text-align:center;padding:32px;background:#121218;color:#f4f4f8"><div><h1 style="margin:0 0 8px">Ooops! Koneksi Terputus</h1><p style="color:#9898ad;margin:0 0 20px">Periksa Wi-Fi atau data seluler Anda, lalu coba muat ulang.</p><button onclick="location.reload()" style="padding:12px 28px;border-radius:99px;border:0;background:#6a47e0;color:#fff;font-weight:700;cursor:pointer">Coba Lagi</button></div><script>window.addEventListener("online",()=>location.reload());</script></body></html>';

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(OFFLINE_CACHE);
      await Promise.allSettled(
        CORE_ASSETS.map(url => cache.add(new Request(url, { cache: 'reload' })))
      );
    } catch (e) {}
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== OFFLINE_CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const reqUrl = new URL(event.request.url);
  if (reqUrl.origin === self.location.origin && /(\/js\/[a-z0-9\-_]+\.js|\/css\/[a-z0-9\-_]+\.css)$/i.test(reqUrl.pathname)) {
    event.respondWith((async () => {
      try {
        const netRes = await fetch(event.request, { cache: 'no-cache' });
        if (netRes && netRes.ok) {
          try {
            const cache = await caches.open(OFFLINE_CACHE);
            cache.put(event.request, netRes.clone());
          } catch (ce) {}
        }
        return netRes;
      } catch (err) {
        const cache = await caches.open(OFFLINE_CACHE);
        const cached = await cache.match(event.request, { ignoreSearch: true });
        if (cached) return cached;
        return new Response('', { status: 503, statusText: 'Offline' });
      }
    })());
    return;
  }

  if (event.request.mode !== 'navigate') return;
  event.respondWith((async () => {
    const scopePath = new URL('./', self.location.href).pathname;
    const isSortirShell = reqUrl.pathname === scopePath + 'sortir/' || reqUrl.pathname === scopePath + 'sortir/index.html';
    const isRootShell = !isSortirShell && (
      reqUrl.pathname === scopePath ||
      reqUrl.pathname === scopePath + 'index.html' ||
      reqUrl.pathname === scopePath + 'smart-log-v2.html'
    );
    try {
      const netRes = await fetch(event.request, { cache: 'no-cache' });
      if (netRes && netRes.ok) {
        try {
          const cache = await caches.open(OFFLINE_CACHE);
          if (isSortirShell) cache.put(SORTIR_SHELL_URL, netRes.clone());
          else if (isRootShell) cache.put(APP_SHELL_URL, netRes.clone());
        } catch (ce) {}
      }
      return netRes;
    } catch (err) {
      try {
        const cache = await caches.open(OFFLINE_CACHE);
        if (isSortirShell) {
          const cachedSortir = await cache.match(SORTIR_SHELL_URL, { ignoreSearch: true });
          if (cachedSortir) return cachedSortir;
        }
        if (reqUrl.searchParams.get('offline') === '1') {
          const cachedShell = await cache.match(APP_SHELL_URL, { ignoreSearch: true });
          if (cachedShell) return cachedShell;
        }
        const cachedOffline = await cache.match(OFFLINE_URL, { ignoreSearch: true });
        if (cachedOffline) return cachedOffline;
      } catch (ce) {}
      return new Response(FALLBACK_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }
  })());
});
