// Offline-first, quick to launch. The game is one ~1.3MB page: the old worker fetched it from the network
// on every launch with no time limit, so a weak signal meant a long black screen. Now the page is asked
// for again (the HTTP cache revalidates it cheaply), but if the network has not answered within
// NET_WAIT the cached copy is served at once and the fresh one is stored for the next launch.
// Offline, the cached copy is served straight away. Only this site's own files are handled.
const CACHE = 'sword-dragon-v15';
const FILES = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-180.png'];
const NET_WAIT = 2500;
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
// old caches are dropped (each held a full copy of the game)
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k.indexOf('sword-dragon-') === 0).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(caches.open(CACHE).then(cache => cache.match(req).then(cached => {
    const net = fetch(req).then(r => { if (r && r.ok) cache.put(req, r.clone()); return r; });
    e.waitUntil(net.catch(() => {})); // keep the worker alive to store the fresh copy
    if (!cached) return net;
    const late = new Promise(res => setTimeout(() => res(cached), NET_WAIT));
    return Promise.race([net.catch(() => cached), late]);
  })));
});
