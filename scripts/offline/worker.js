// Keeps a copy of the app on the phone, so that it opens without a connection. `pnpm build` writes public/sw.js from
// this file, with the list of that build's files above it: VERSION and FILES.

/* global VERSION, FILES */
const CACHE = `andagain-${VERSION}`;
const kept = new Set(FILES);

self.addEventListener("install", (event) => {
  // All or nothing, and fresh from the server. A newer version waits until the app is closed, so a page that is open
  // keeps the files it was made from.
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: "reload" })))),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const others = (await caches.keys()).filter((name) => name.startsWith("andagain-") && name !== CACHE);
      await Promise.all(others.map((name) => caches.delete(name)));
      // Also serves the page of the first visit.
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin || !kept.has(url.pathname)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      // By path alone: icons have a version behind a question mark.
      return (await cache.match(url.pathname)) ?? fetch(event.request);
    })(),
  );
});
