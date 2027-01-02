const worker = /** @type {ServiceWorkerGlobalScope} */ (
  /** @type {unknown} */ (self)
);
const release = "23";
const key = "tempo27-v" + release;
const files = [
  "index.html",
  "app.css",
  "app.js",
  "core.js",
  "ui.js",
  "names.js",
  "planning.js",
  "garmin.js",
  "progress.js",
  "tiers.js",
  "training.js",
  "voice.js",
  "studio.js",
  "session.js",
  "motion.js",
  "barlow-600.woff2",
  "barlow-700.woff2",
  "voix.json",
  "voix.mp3",
  "192.png",
  "512.png",
  "app.webmanifest",
];
worker.oninstall = (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(key);
      // Revalidate all assets before replacing the working offline version.
      await cache.addAll(
        files.map(
          (file) =>
            new Request(new URL(file, worker.registration.scope), {
              cache: "reload",
            }),
        ),
      );
      await worker.skipWaiting();
    })(),
  );
worker.onactivate = (event) =>
  event.waitUntil(
    (async () => {
      await worker.clients.claim();
      for (const name of await caches.keys()) {
        if (/^tempo27-v[0-9]+$/.test(name) && name !== key)
          await caches.delete(name);
      }
    })(),
  );
worker.onmessage = (event) => {
  if (event.data === "tempo-version") event.ports[0]?.postMessage(release);
};
worker.onfetch = (event) => {
  const url = new URL(event.request.url),
    scope = worker.registration.scope;
  if (event.request.method !== "GET" || !url.href.startsWith(scope)) return;
  const file =
    url.pathname.slice(new URL(scope).pathname.length) || "index.html";
  if (!files.includes(file)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(key);
      return (await cache.match(new URL(file, scope))) || fetch(event.request);
    })(),
  );
};
