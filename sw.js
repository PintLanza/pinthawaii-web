/* PintHawaii service worker — same-origin app shell only, no tracking.
   Never touches /api/ (shared votes, prices, contact form must always hit the network)
   and only handles GET. Cross-origin requests (OpenStreetMap tiles) go straight to the network.
   Precache is per-file: one missing URL must not fail the whole install. */
const CACHE = "pinthawaii-v6-live";
const SHELL = [
  "/",
  "/index.html",
  "/manifest.json",
  "/owner/",
  "/owner/index.html",
  "/owner/manifest.json",
  "/js/owner.js?v=971",
  "/js/owner-shell.js?v=940",
  "/css/styles.css?v=977",
  "/css/fonts.css?v=35",
  "/css/fonts/outfit-latin.woff2",
  "/css/fonts/fraunces-latin.woff2",
  "/js/installed.js?v=960",
  "/js/app-ios.js?v=960",
  "/js/android-tester.js?v=977",
  "/android/",
  "/es/android/",
  "/js/i18n.js?v=977",
  "/js/store.js?v=968",
  "/js/legal.js?v=978",
  "/js/app.js?v=977",
  "/js/nightout.js?v=960",
  "/js/journey951.js?v=971",
  "/css/journey951.css?v=960",
  "/css/nightout95.css?v=960",
  "/data/journey951.json?v=960",
  "/data/avatar-art.json?v=960",
  "/data/data.json?v=974",
  "/assets/icon-192.png",
  "/assets/icon-512.png",
  "/assets/icon-192-maskable.png",
  "/assets/icon-512-maskable.png",
  "/assets/apple-touch-icon.png",
  "/assets/logo.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(SHELL.map((url) => cache.add(url).catch(() => undefined)))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/admin/")) return;
  // Never cache a private owner link that still has the token in the URL.
  if (url.searchParams.has("t") || url.searchParams.has("token")) return;
  if (req.cache === "no-store" || req.cache === "reload") return;
  const ownerPage = url.pathname === "/owner" || url.pathname === "/owner/" || url.pathname === "/owner/index.html";
  const ignoreSearch = url.pathname === "/" || url.pathname === "/index.html" || ownerPage;
  // v95.1b: network-first for HTML pages (app shell + static pages) so a new release shows on the next load.
  const isHtml = req.mode === "navigate" || url.pathname === "/" || url.pathname.endsWith("/") || url.pathname.endsWith(".html");
  if (isHtml) {
    event.respondWith(
      fetch(req).then((res) => {
        const len = res && res.headers.get("content-length");
        if (res && res.ok && res.type === "basic" && !res.redirected && len !== "0") {
          const copy = res.clone();
          const putReq = ownerPage ? new Request(url.pathname.endsWith("/") || url.pathname.endsWith(".html") ? url.pathname : (url.pathname + "/"), { credentials: "same-origin" }) : req;
          caches.open(CACHE).then((cache) => cache.put(putReq, copy));
        }
        return res;
      }).catch(() => caches.match(req, { ignoreSearch: ignoreSearch }).then((c) => c || caches.match("/index.html")))
    );
    return;
  }
  event.respondWith(
    caches.match(req, { ignoreSearch: ignoreSearch }).then((cached) => {
      const fresh = fetch(req).then((res) => {
        const len = res && res.headers.get("content-length");
        if (res && res.ok && res.type === "basic" && !res.redirected && len !== "0") {
          const copy = res.clone();
          const putReq = ownerPage ? new Request(url.pathname.endsWith("/") || url.pathname.endsWith(".html") ? url.pathname : (url.pathname + "/"), { credentials: "same-origin" }) : req;
          caches.open(CACHE).then((cache) => cache.put(putReq, copy));
        }
        return res;
      }).catch(() => cached);
      return cached || fresh;
    })
  );
});
