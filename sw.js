/* Seite: zuerst aus dem Netz, damit Updates sofort ankommen. Ohne Netz oder nach 3 Sekunden aus dem Speicher. */
const CACHE = 'haushaltsbuch-v2';
const ASSETS = ['./', './index.html', './manifest.json', './hanken-grotesk.woff2', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(ASSETS.map((a) => c.add(new Request(a, { cache: 'reload' })).catch(() => {})))));
});

self.addEventListener('activate', (e) => {
  const ready = (async () => {
    const old = (await caches.keys()).filter((k) => k.startsWith('haushaltsbuch') && k !== CACHE);
    await Promise.all(old.map((k) => caches.delete(k)));
    await self.clients.claim();
    return old.includes('haushaltsbuch-pwa-v1');
  })();
  e.waitUntil(ready);
  /* Einmalig: noch offene Fenster der alten App durch die neue ersetzen. Erst nach dem Aktivieren, sonst wartet beides aufeinander. */
  ready.then(async (legacy) => { if (legacy) for (const w of await self.clients.matchAll({ type: 'window' })) w.navigate(w.url).catch(() => {}); });
});

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE), saved = () => cache.match('./index.html');
      const net = fetch(e.request, { cache: 'no-cache' }).then((r) => { if (r.ok) cache.put('./index.html', r.clone()); return r; });
      net.catch(() => {});
      const slow = new Promise((ok) => setTimeout(() => ok(null), 3000));
      try { return (await Promise.race([net, slow])) || (await saved()) || (await net); } catch (err) { return (await saved()) || Response.error(); }
    })());
    return;
  }
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => { if (r.ok) { const k = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, k)); } return r; })));
});
