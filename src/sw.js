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

/*
 * "Tell me when a new edition is out". There is no server to push from, so this relies on the
 * browser's periodic background sync (installed Chrome and Edge, Android and desktop; iOS has
 * none). The page tells the worker the newest edition it has shown ("seen"); on each periodic
 * check the worker reads index.json and, if a newer edition has been published, shows a
 * notification. Without the permission or the sync, nothing here runs.
 */
const META = 'dt-meta';

self.addEventListener('message', (e) => {
  if (e.data?.type !== 'seen' || typeof e.data.date !== 'string') return;
  e.waitUntil(caches.open(META).then((c) => c.put('latest', new Response(e.data.date))));
});

async function checkForEdition() {
  const meta = await caches.open(META);
  const known = await meta.match('latest').then((r) => (r ? r.text() : ''));
  const res = await fetch(new URL('issues/index.json', self.registration.scope), { cache: 'no-cache' });
  if (!res.ok) return;
  const list = (await res.json()).filter((x) => x && x.date && Date.parse(x.publishedAt) <= Date.now()).sort((a, b) => (a.date < b.date ? 1 : -1));
  const top = list[0];
  if (!top) return;
  await meta.put('latest', new Response(top.date));
  if (!known || top.date <= known) return;
  await self.registration.showNotification('The Daily Token', {
    body: top.headline,
    tag: `edition-${top.date}`,
    icon: new URL('icons/icon-192.png', self.registration.scope).href,
    data: { date: top.date },
  });
}

self.addEventListener('periodicsync', (e) => {
  if (e.tag === 'dt-edition') e.waitUntil(checkForEdition().catch(() => {}));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(`./#/issue/${e.notification.data?.date ?? ''}`, self.registration.scope).href;
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((all) => {
      const open = all[0];
      if (open) return open.navigate(url).then((c) => (c || open).focus());
      return self.clients.openWindow(url);
    }),
  );
});
