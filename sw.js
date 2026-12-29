'use strict';
/* Parking Mania — service worker. The game's own files come from the network first, so a new
   release shows up on the next load, and fall back to the cache with no connection. The 3D
   library and the web fonts never change at their URLs, so they come from the cache first.
   Bump VERSION when the list below changes.                                                  */
const VERSION = 'pm-v3';
const SHELL = [
  './', 'site.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
  'js/core.js', 'js/i18n.js', 'js/textures.js', 'js/cars.js', 'js/props.js', 'js/world.js', 'js/terrain.js',
  'js/buildings.js', 'js/streetlife.js', 'js/scenario.js', 'js/drive.js', 'js/wheel.js', 'js/editor.js', 'js/main.js',
  'community/assets/preview.js'
];
const LIBS = ['https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'];
const SLOW = 4000;      // on a crawling connection, give up waiting and serve the cached copy
const ROOT = new URL('./', location).pathname;      // /Parking-Mania/ on GitHub Pages

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then(async (c) => {
    await c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })));
    await Promise.all(LIBS.map(u => c.add(u).catch(() => { })));      // the page fetches it again if this misses
    await self.skipWaiting();
  }));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('pm-') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

/* no-cache: revalidate past the browser's own HTTP cache (Pages keeps files 10 minutes), so the
   page and its scripts never come from two different releases. A failed answer, a 404 included,
   loses to a good cached copy.                                                                  */
async function networkFirst(e, req, key) {
  const c = await caches.open(VERSION);
  const cached = await c.match(key || req, { ignoreSearch: true });
  const net = fetch(req, { cache: 'no-cache' }).then((res) => {
    if (res.ok && res.type === 'basic') e.waitUntil(c.put(key || req, res.clone()));
    return !res.ok && cached ? cached : res;
  });
  if (!cached) return net;
  const slow = new Promise(res => setTimeout(() => res(cached), SLOW));
  return Promise.race([net.catch(() => cached), slow]);
}

/* Ask in cors mode, so a failed answer shows as one and is never kept. */
async function cacheFirst(e, req) {
  const c = await caches.open(VERSION);
  const hit = await c.match(req, { ignoreVary: true });
  if (hit) return hit;
  let res;
  try { res = await fetch(new Request(req.url, { mode: 'cors', credentials: 'omit' })); } catch (err) { return fetch(req); }
  if (res.ok) e.waitUntil(c.put(req, res.clone()));
  return res;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.mode === 'navigate') {
    // only the game page itself; ?lang=en and ?lang=vi are the same page. Anything else opened in a tab goes straight through
    if (url.origin === location.origin && (url.pathname === ROOT || url.pathname === ROOT + 'index.html')) e.respondWith(networkFirst(e, req, './'));
    return;
  }
  if (url.origin === location.origin) { e.respondWith(networkFirst(e, req)); return; }
  if (/^(cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)$/.test(url.hostname)) e.respondWith(cacheFirst(e, req));
});
