// Saarthi service worker — built for slow and patchy connections.
//
// - Pages: network first, so a new deploy always shows; the saved app shell is
//   used only when the phone is offline.
// - /assets/*: file names carry a content hash, so they never change — cache first.
// - Fonts and work photos: cache first, photos capped so the phone doesn't fill up.
// - Everything else (Firestore, Auth, uploads) is never touched.
//
// Bump VERSION to drop every cache on the next visit.
const VERSION = "v5";
const SHELL = `sg-shell-${VERSION}`;
const ASSETS = `sg-assets-${VERSION}`;
const PHOTOS = `sg-photos-${VERSION}`;
const KEEP = [SHELL, ASSETS, PHOTOS];
const MAX_PHOTOS = 120;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.add("/")).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => !KEEP.includes(k)).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

const isPhoto = (url) =>
  (url.hostname === "firebasestorage.googleapis.com" || url.port === "9199") &&
  /work_updates|profile-pictures/.test(decodeURIComponent(url.pathname));

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;

  if (req.mode === "navigate") {
    const network = fetch(req);
    // Keep the offline shell fresh without letting a cache failure hide a live page.
    if (sameOrigin && url.pathname === "/") {
      event.waitUntil(
        network.then((res) => {
          if (!res.ok) return;
          const copy = res.clone();
          return caches.open(SHELL).then((cache) => cache.put("/", copy));
        }).catch(() => {})
      );
    }
    event.respondWith(
      network.catch(async () => (await caches.match("/")) || Response.error())
    );
    return;
  }

  if ((sameOrigin && url.pathname.startsWith("/assets/")) || url.hostname === "fonts.gstatic.com") {
    event.respondWith(cacheFirst(ASSETS, req));
    return;
  }
  if (url.hostname === "fonts.googleapis.com") {
    event.respondWith(staleWhileRevalidate(ASSETS, req));
    return;
  }
  if (isPhoto(url)) {
    event.respondWith(cacheFirst(PHOTOS, req, MAX_PHOTOS));
  }
});

async function cacheFirst(name, req, max) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === "opaque") {
    await cache.put(req, res.clone());
    if (max) trim(cache, max);
  }
  return res;
}

async function staleWhileRevalidate(name, req) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  const fresh = fetch(req)
    .then((res) => {
      if (res.ok) cache.put(req, res.clone());
      return res;
    })
    .catch(() => hit);
  return hit || fresh;
}

async function trim(cache, max) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}
