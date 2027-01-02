const CACHE_NAME = "fittracker-v7.3.3";
const ASSETS = [
  "./",
  "./index.html",
  "./comidas.html",
  "./ejercicios.html",
  "./entrenar.html",
  "./style.css",
  "./app.js",
  "./manifest.json",
  "./cloud-sync.js",
  "./exercises.json"
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).catch(
        () => new Response("", { status: 503, statusText: "Offline" })
      );
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const destino = event.notification.data?.url || "./entrenar.html";
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((lista) => {
      for (const cliente of lista) {
        if ("focus" in cliente) {
          if ("navigate" in cliente) cliente.navigate(destino);
          return cliente.focus();
        }
      }
      return clients.openWindow(destino);
    })
  );
});

