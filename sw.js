const OFFLINE_CACHE = 'smartlog-offline-v2.8.11';
const OFFLINE_URL = './offline.html';
const APP_SHELL_URL = './index.html';
const FALLBACK_HTML = '<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline — Smart Log</title><body style="margin:0;min-height:100dvh;display:grid;place-items:center;font-family:system-ui,sans-serif;text-align:center;padding:32px;background:#121218;color:#f4f4f8"><div><h1 style="margin:0 0 8px">Ooops! Koneksi Terputus</h1><p style="color:#9898ad;margin:0 0 20px">Periksa Wi-Fi atau data seluler Anda, lalu coba muat ulang.</p><button onclick="location.reload()" style="padding:12px 28px;border-radius:99px;border:0;background:#6a47e0;color:#fff;font-weight:700;cursor:pointer">Coba Lagi</button></div><script>window.addEventListener("online",()=>location.reload());</script></body></html>';

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(OFFLINE_CACHE);
      await Promise.allSettled([
        cache.add(new Request(OFFLINE_URL, { cache: 'reload' })),
        cache.add(new Request(APP_SHELL_URL, { cache: 'reload' }))
      ]);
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
  if (event.request.mode !== 'navigate') return;
  event.respondWith((async () => {
    const reqUrl = new URL(event.request.url);
    const isRootShell = reqUrl.pathname.endsWith('/') || reqUrl.pathname.endsWith('/index.html');
    try {
      const netRes = await fetch(event.request);
      if (netRes && netRes.ok && isRootShell) {
        try {
          const cache = await caches.open(OFFLINE_CACHE);
          cache.put(APP_SHELL_URL, netRes.clone());
        } catch (ce) {}
      }
      return netRes;
    } catch (err) {
      try {
        const cache = await caches.open(OFFLINE_CACHE);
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