const worker = /** @type {ServiceWorkerGlobalScope} */ (
  /** @type {unknown} */ (self)
);
const key = "tempo27-v6";
worker.oninstall = (e) =>
  e.waitUntil(
    caches
      .open(key)
      .then((c) =>
        c.addAll([
          "./",
          "index.html",
          "app.js",
          "motion.js",
          "ridge.svg",
          "192.png",
          "512.png",
          "app.webmanifest",
        ]),
      ),
  );
worker.onfetch = (e) => {
  if (e.request.url.startsWith(worker.registration.scope))
    e.respondWith(
      caches
        .open(key)
        .then((c) => c.match(e.request))
        .then((r) => r || fetch(e.request)),
    );
};
