// Keeps the latest edition on the phone. A push downloads the new edition first and only then notifies.
const CACHE = 'world-brief', PAGE = new URL('./', self.location).href;
const FILES = [PAGE, 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
async function update() {
  const r = await fetch(PAGE, { cache: 'no-store' });
  if (!r.ok) throw new Error(r.status);
  await (await caches.open(CACHE)).put(PAGE, r.clone());
  return r;
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;
  if (e.request.mode === 'navigate') {
    const fresh = update();
    e.waitUntil(fresh.catch(() => {}));
    e.respondWith((async () => {
      const saved = await caches.match(PAGE);
      if (!saved) return fresh;
      // New edition if the network is quick, otherwise the saved one straight away.
      const slow = new Promise(r => setTimeout(r, 2500, saved.clone()));
      return Promise.race([fresh.catch(() => saved), slow]);
    })());
  } else e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
self.addEventListener('push', e => {
  let m = {}; try { m = e.data.json(); } catch {}
  e.waitUntil(update().catch(() => {}).then(() => self.registration.showNotification(m.title || 'Your World brief is ready', {
    body: m.body || 'Five stories, three minutes. Saved for offline.', icon: 'icon-192.png', tag: 'world-brief' })));
});
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.openWindow(PAGE)); });
