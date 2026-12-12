/* CommonGround service worker.
 *
 * Pages: network first, so a new deploy is picked up at once, falling back to
 * the saved copy when the park's signal drops. Scripts and styles: cache
 * first, since their file names change with every build. API answers and
 * in-page data requests are never touched.
 */
const VERSION = "cg-1";
const PAGES = `${VERSION}-pages`;
const RUNTIME = `${VERSION}-runtime`;
const CORE = ["/", "/buy", "/places", "/signal", "/connect", "/spaces", "/found", "/profile", "/tour"];
const NETWORK_TIMEOUT_MS = 4500;

self.addEventListener("install", (event) => {
  event.waitUntil(warmUp());
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (!name.startsWith(VERSION)) await caches.delete(name);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // In-page data requests belong to the network. Serving a stale one breaks navigation.
  if (url.pathname.startsWith("/api/") || request.headers.get("RSC") || url.searchParams.has("_rsc")) return;

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(request));
  } else if (request.mode === "navigate") {
    event.respondWith(networkFirst(request));
  }
});

/** Saves the main pages and, best effort, the scripts and styles they reference. */
async function warmUp() {
  const pages = await caches.open(PAGES);
  const runtime = await caches.open(RUNTIME);
  const assets = new Set();
  await Promise.all(
    CORE.map(async (path) => {
      try {
        const response = await fetch(path, { cache: "reload" });
        if (!response.ok) return;
        await pages.put(path, response.clone());
        const html = await response.text();
        for (const match of html.matchAll(/\/_next\/static\/[\w./-]+/g)) assets.add(match[0]);
      } catch {
        // Offline right now: whatever is already saved stays available.
      }
    }),
  );
  await Promise.all(
    [...assets].map(async (asset) => {
      if (await runtime.match(asset)) return;
      try {
        const response = await fetch(asset, { cache: "reload" });
        if (response.ok) await runtime.put(asset, response);
      } catch {
        // Will be cached the first time it is loaded normally.
      }
    }),
  );
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    const runtime = await caches.open(RUNTIME);
    await runtime.put(request, response.clone());
  }
  return response;
}

async function networkFirst(request) {
  try {
    const network = fetch(request);
    const timedOut = new Promise((_, reject) => setTimeout(() => reject(new Error("slow network")), NETWORK_TIMEOUT_MS));
    const response = await Promise.race([network, timedOut]);
    if (response.ok) {
      const pages = await caches.open(PAGES);
      await pages.put(request, response.clone());
    }
    return response;
  } catch {
    const saved = await caches.match(request);
    if (saved) return saved;
    const home = await caches.match("/");
    if (home) return home;
    return new Response(
      "<!doctype html><html lang='en'><meta charset='utf-8'><meta name='viewport' content='width=device-width'><title>Offline · CommonGround</title><body style='font:16px system-ui;background:#faf5ea;color:#1e2a23;padding:2rem'><h1>You are offline</h1><p style='max-width:34rem'>CommonGround keeps what you add on this device. Reconnect once and open the app again so its pages can be saved for next time.</p></body></html>",
      { headers: { "Content-Type": "text/html; charset=utf-8" } },
    );
  }
}
