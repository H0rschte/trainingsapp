'use strict';
/* Offline-Cache, nur aktiv wenn die App über https läuft (z.B. GitHub Pages) – unter file:// gibt es keinen Service Worker.
   Nach Änderungen an der App VERSION erhöhen, sonst sieht das Handy weiter die alte Fassung. */
const VERSION = 'trainingsapp-5';
const FILES = ['./', 'index.html', 'style.css', 'data.js', 'db.js', 'recovery.js', 'body.js', 'app.js', 'manifest.webmanifest',
  'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  'vendor/fonts/inter-latin-wght-normal.woff2', 'vendor/fonts/inter-latin-ext-wght-normal.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
/* Erst Netz (damit Updates ankommen), ohne Netz aus dem Cache */
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(r => {
    const copy = r.clone();
    caches.open(VERSION).then(c => c.put(e.request, copy));
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
