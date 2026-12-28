const VERSION = 'd4a1496a80b9';
const FILES = ["./","assets/index-DFvz8UJq.js","assets/App-D8TWoQUX.js","assets/game-UBLE-6hg.js","assets/App-CP2MT1ik.css","assets/index-lOHURbrl.css","assets/overpass-cyrillic-ext-wght-normal-fyyL7ZOh.woff2","assets/overpass-cyrillic-wght-normal-dWk476iz.woff2","assets/overpass-extra-wght-normal-DsJ9mije.woff2","assets/overpass-latin-ext-wght-normal-DkMkMsHI.woff2","assets/overpass-latin-wght-normal-CNJNDkcF.woff2","assets/overpass-vietnamese-wght-normal-D79REbZR.woff2","cloudline.png","credits.txt","manifest.webmanifest","data/airports.csv","icons/apple-touch-icon.png","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable-512.png","liveries/airasia/icon.svg","liveries/airasia/wordmark.svg","liveries/emirates/logo.svg","liveries/emirates/wordmark.svg","liveries/garuda-indonesia/icon.svg","liveries/garuda-indonesia/wordmark.svg","liveries/japan-airlines/icon.svg","liveries/japan-airlines/wordmark.svg","liveries/malaysia-airlines/icon.svg","liveries/malaysia-airlines/malaysia-flag.webp","liveries/malaysia-airlines/wordmark.svg","liveries/singapore-airlines/icon.svg","liveries/singapore-airlines/wordmark.svg"];
/* global VERSION, FILES -- vite.config.ts writes both above this when it builds. */
const PREFIX = 'aerorealm-', CACHE = PREFIX + VERSION;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name.startsWith(PREFIX) && name !== CACHE) await caches.delete(name);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope) || url.pathname.includes('/music/')) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // The page itself comes from the network when there is one, so an update shows the next time the game is opened.
    if (request.mode === 'navigate') {
      const quick = new AbortController(), timer = setTimeout(() => quick.abort(), 4000);
      try { return await fetch(request, { signal: quick.signal }); } catch { return (await cache.match('./', { ignoreVary: true })) ?? Response.error(); } finally { clearTimeout(timer); }
    }
    // Some servers say a file varies with who asks. Every file here is the same for everyone.
    return (await cache.match(request, { ignoreSearch: true, ignoreVary: true })) ?? fetch(request);
  })());
});
