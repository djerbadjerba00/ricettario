/* Cambiare VERSIONE a ogni pubblicazione: è ciò che fa arrivare gli aggiornamenti. */
const VERSIONE = 'ricettario-10';
const FILES = ['./', 'index.html', 'style.css', 'data.js', 'logic.js', 'foto.js', 'app.js', 'foto-tiramisu.jpg', 'manifest.webmanifest',
  'fonts/caprasimo.woff2', 'fonts/figtree.woff2', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(
  caches.open(VERSIONE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('ricettario-') && k !== VERSIONE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'aggiorna') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSIONE).then(async c =>
    (await c.match(e.request, { ignoreSearch: true })) ||
    (e.request.mode === 'navigate' && await c.match('index.html')) || fetch(e.request)));
});
