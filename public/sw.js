// Sokoni's service worker: works offline with what you've seen, and shows push notifications.
//
// Caching (never anything under /api or /auth, never personal pages):
// - /_next/static: cache first (file names change with every build).
// - Photos under /uploads: stale-while-revalidate, the newest PHOTO_LIMIT kept.
// - Public pages (home, listings, products, shops, profiles, categories): network
//   first; the last copy is shown when there's no connection. The cache is cleared
//   on sign-out (lib/pwa.ts), since pages carry the signed-in person's shell.
// - Anything else offline: /offline.html.
//
// Registered by components/pwa/service-worker.tsx. Served with Cache-Control:
// no-cache (next.config.ts), so a new version is picked up on the next visit.
// In development (?dev=1) it only handles push: caching would fight hot reload.

const VERSION = "v1";
const STATIC = `sokoni-static-${VERSION}`;
const PAGES = "sokoni-pages";
const PHOTOS = "sokoni-photos";
const PAGE_LIMIT = 40;
const PHOTO_LIMIT = 200;
const DEV = new URL(self.location.href).searchParams.has("dev");
const PUBLIC_PAGE = /^\/(?:$|listing\/|product\/|s\/|profile\/|listings\/)/;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC)
      .then((cache) => cache.addAll(["/offline.html", "/icons/icon-192.png", "/icons/badge-96.png"]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("sokoni-static-") && k !== STATIC).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function trim(cacheName, limit) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (const key of keys.slice(0, Math.max(0, keys.length - limit))) await cache.delete(key);
}

/** One cache entry per page, whatever tracking parameters the link carried. */
function pageKey(url) {
  const clean = new URL(url);
  clean.searchParams.delete("source");
  return clean.href;
}

async function pageFromNetwork(request, url) {
  try {
    const response = await fetch(request);
    if (response.ok && response.type === "basic" && !response.redirected && PUBLIC_PAGE.test(url.pathname)) {
      const copy = response.clone();
      caches
        .open(PAGES)
        .then((cache) => cache.put(pageKey(url), copy))
        .then(() => trim(PAGES, PAGE_LIMIT));
    }
    return response;
  } catch {
    return (await caches.match(pageKey(url), { cacheName: PAGES })) || (await caches.match("/offline.html"));
  }
}

async function photo(request) {
  const cache = await caches.open(PHOTOS);
  const cached = await cache.match(request);
  const fresh = fetch(request)
    .then((response) => {
      if (response.ok) cache.put(request, response.clone()).then(() => trim(PHOTOS, PHOTO_LIMIT));
      return response;
    })
    .catch(() => cached);
  return cached || fresh;
}

async function staticAsset(request) {
  const cached = await caches.match(request, { cacheName: STATIC });
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    const copy = response.clone();
    caches.open(STATIC).then((cache) => cache.put(request, copy));
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  if (DEV) return;
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")) return;
  // Client-side navigations fetch React Server Component payloads; let Next handle those (it falls back to a full load).
  if (request.headers.get("RSC") || url.searchParams.has("_rsc")) return;

  if (request.mode === "navigate") return event.respondWith(pageFromNetwork(request, url));
  if (url.pathname.startsWith("/uploads/")) return event.respondWith(photo(request));
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) return event.respondWith(staticAsset(request));
});

// ---------------------------------------------------------------- push

/** Only paths on this site: a push can't send someone elsewhere. */
function safePath(href) {
  return typeof href === "string" && href.startsWith("/") && !href.startsWith("//") && !href.startsWith("/\\") ? href : "/notifications";
}

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "Sokoni", body: event.data ? event.data.text() : "" };
  }
  const href = safePath(data.href);
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      // Someone is looking at Sokoni right now: the open page updates itself live, so don't buzz.
      if (windows.some((w) => w.focused && w.visibilityState === "visible")) return;
      await self.registration.showNotification(data.title || "Sokoni", {
        body: data.body || "",
        icon: "/icons/icon-192.png",
        badge: "/icons/badge-96.png",
        tag: data.tag,
        renotify: Boolean(data.tag),
        data: { href },
        lang: data.lang,
      });
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const href = safePath(event.notification.data && event.notification.data.href);
  event.waitUntil(
    (async () => {
      const target = new URL(href, self.location.origin).href;
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const open = windows.find((w) => new URL(w.url).origin === self.location.origin);
      if (open) {
        await open.focus();
        return open.navigate(target).catch(() => self.clients.openWindow(target));
      }
      return self.clients.openWindow(target);
    })(),
  );
});

// The browser rotated the subscription: hand the new one to the API (same-origin, with the session cookie).
self.addEventListener("pushsubscriptionchange", (event) => {
  const key = event.oldSubscription && event.oldSubscription.options.applicationServerKey;
  if (!key) return;
  event.waitUntil(
    self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }).then((sub) => {
      const json = sub.toJSON();
      return fetch("/api/me/push-subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys }),
      });
    }),
  );
});
