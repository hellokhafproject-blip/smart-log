const OFFLINE_CACHE = 'smartlog-offline-v3';
const OFFLINE_URL = './offline.html';

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(OFFLINE_CACHE)
      .then(cache => cache.add(new Request(OFFLINE_URL, { cache: 'reload' })))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== OFFLINE_CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.mode !== 'navigate') return;
  event.respondWith((async () => {
    try {
      return await fetch(event.request);
    } catch (err) {
      const cache = await caches.open(OFFLINE_CACHE);
      const cached = await cache.match(OFFLINE_URL, { ignoreSearch: true });
      return cached || new Response('<!doctype html><meta charset="utf-8"><title>Offline</title><body style="font-family:sans-serif;text-align:center;padding:40px;background:#0f0e17;color:#fff"><h2>Koneksi Terputus</h2><p>Periksa Wi-Fi atau data seluler Anda lalu muat ulang.</p></body>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }
  })());
});