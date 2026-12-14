/* Sadaya (Supabase) — service worker untuk mode offline. NAIKKAN VERSION setiap kali berkas di folder ini diganti. */
const VERSION = 'sadaya-2.0.0-20261213';
const SHELL = ['./', './index.html', './supabase.js', './supa-api.js', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('sadaya-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  // Panggilan ke Supabase (database, login, berkas, Edge Function) TIDAK pernah di-cache.
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  // hanya berkas aplikasi di folder ini (bukan API apa pun yang kebetulan satu domain)
  if (!url.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
  // config.js selalu diambil dari jaringan dulu agar perubahan alamat/kunci langsung berlaku
  if (url.pathname.endsWith('/config.js')) {
    e.respondWith(fetch(req).then((r) => { const c = r.clone(); caches.open(VERSION).then((x) => x.put(req, c)); return r; }).catch(() => caches.match(req)));
    return;
  }
  e.respondWith(caches.open(VERSION).then(async (cache) => {
    const key = req.mode === 'navigate' ? './index.html' : req;
    const hit = await cache.match(key, { ignoreSearch: true });
    const net = fetch(req).then((r) => { if (r && r.ok) cache.put(key, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
