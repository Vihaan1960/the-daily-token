/*
 * Offline copy for the installed web app. The build prepends VERSION and FILES (vite.config.ts).
 * The app itself comes from the cache; editions come from the network, with the cache for offline.
 */
const SHELL = `dt-shell-${VERSION}`;
const ISSUES = 'dt-issues';

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(FILES)));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('dt-shell-') && k !== SHELL).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function networkFirst(request, name, fallback) {
  const cache = await caches.open(name);
  try {
    const res = await fetch(request);
    if (res.ok) await cache.put(fallback ?? request, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(fallback ?? request);
    if (hit) return hit;
    throw err;
  }
}

async function cacheFirst(request) {
  const hit = await caches.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) await (await caches.open(SHELL)).put(request, res.clone());
  return res;
}

self.addEventListener('fetch', (e) => {
  const { request } = e;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.includes('/issues/')) e.respondWith(networkFirst(request, ISSUES));
  else if (request.mode === 'navigate') e.respondWith(networkFirst(request, SHELL, './'));
  else e.respondWith(cacheFirst(request));
});
