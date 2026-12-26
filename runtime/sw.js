// runtime/sw.js — the service worker of an offline application.  tools/pwa.mjs writes BUILD (a hash of the files), FRESH and FILES above this text.
//
// The files of the build are fetched once and served from the cache.  A new build is a new worker: it fetches its own cache beside the old
// one and takes over when the page asks for it (or when the last tab is closed).  Requests that are not a GET of this origin, and files that
// are not part of the build, go to the network as if there were no worker.
//
// FRESH (tools/site.mjs): the network answers first and the files of the build only without it, and a new worker takes over at once.
const PREFIX = `app:${self.registration.scope}:`;
const CACHE = PREFIX + BUILD;

self.addEventListener("install", (event) =>
    event.waitUntil(caches.open(CACHE)
        .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: "reload" }))))
        .then(() => FRESH && self.skipWaiting())));

self.addEventListener("activate", (event) =>
    event.waitUntil(caches.keys()
        .then((names) => Promise.all(names.filter((name) => name.startsWith(PREFIX) && name !== CACHE).map((name) => caches.delete(name))))
        .then(() => self.clients.claim())));

self.addEventListener("message", (event) => { if (event.data === "skipWaiting") self.skipWaiting(); });

self.addEventListener("fetch", (event) => {
    const { request } = event;
    if (request.method !== "GET" || new URL(request.url).origin !== location.origin) return;
    const cached = () => caches.open(CACHE).then((cache) => cache.match(request, { ignoreSearch: request.mode === "navigate" }));
    event.respondWith(FRESH
        ? fetch(request).catch(async () => (await cached()) ?? Response.error())
        : cached().then((hit) => hit ?? fetch(request)));
});
