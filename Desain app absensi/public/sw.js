// The export finalizer injects the exact content-hashed web assets, including fonts.
const CACHE = "nuvora-shell-BUILD_ID";
const ASSETS = /* PRECACHE */ [];
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const shell = await fetch("/", { cache: "reload" });
      if (!shell.ok) throw new Error("Shell unavailable");
      const html = await shell.clone().text();
      const discovered = [...html.matchAll(/(?:src|href)="(\/[^"<>]+)"/g)].map(
        (x) => x[1],
      );
      await cache.addAll([...new Set([...ASSETS, ...discovered])]);
      await cache.put("/", shell);
      await self.skipWaiting();
    })(),
  );
});
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith("nuvora-shell-") && key !== CACHE)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.pathname === "/connectivity.json" ||
    url.pathname.startsWith("/api/")
  )
    return;
  if (
    event.request.mode === "navigate" &&
    /^\/(assets|icons|_expo)\//.test(url.pathname)
  ) {
    event.respondWith(new Response(null, { status: 403 }));
    return;
  }
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      if (event.request.mode === "navigate") {
        try {
          const response = await fetch(event.request);
          if (response.ok) return response;
        } catch {}
        return (await cache.match("/")) || Response.error();
      }
      const cached = await cache.match(event.request);
      if (cached) return cached;
      return fetch(event.request);
    })(),
  );
});
