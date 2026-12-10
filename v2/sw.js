// Offline: responde do cache na hora e atualiza em segundo plano (stale-while-revalidate).
const V = 'es20v2-1';
const SHELL = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/session.js', 'js/fsrs.js', 'js/check.js', 'js/gen.js', 'js/verbs.js', 'js/store.js', 'js/speech.js',
  'content/units.json', 'content/vocab.json', 'content/falsos.json', 'manifest.webmanifest', '../icon-180.png', '../icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.open(V).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(r => { if (r.ok && new URL(e.request.url).origin === location.origin) c.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
