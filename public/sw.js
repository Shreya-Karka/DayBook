/*
 * Daybook's service worker (DB-227). It keeps the app usable as an
 * installed phone app when the connection drops, and nothing more.
 *
 * Privacy rule: it never stores pages or API answers, because those hold
 * someone's tickets and a phone can be shared. It caches only Next's
 * built files under /_next/static (the same for everyone, named by their
 * contents) and the app icons. When a page can't load, it shows a small
 * built-in "You're offline" page instead of the browser's error.
 */
const VERSION = "v1";
const STATIC_CACHE = `daybook-static-${VERSION}`;

self.addEventListener("install", (event) => {
  // The offline page shows the app icon, so keep it ready.
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.add("/icons/icon-192.png"))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith("daybook-") && name !== STATIC_CACHE)
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

/** Built files and icons only: never pages, never /api. */
function isCacheable(url) {
  return (
    url.origin === self.location.origin &&
    (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/"))
  );
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => offlinePage()));
    return;
  }

  if (isCacheable(url)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(STATIC_CACHE);
        const hit = await cache.match(request);
        if (hit) return hit;
        const response = await fetch(request);
        if (response.ok) await cache.put(request, response.clone());
        return response;
      })(),
    );
  }
});

const WORDS = {
  en: {
    lang: "en",
    title: "You're offline",
    text: "Daybook needs a connection to load your plan. Your saved work is safe. Check your Wi-Fi or mobile data, then try again.",
    retry: "Try again",
  },
  es: {
    lang: "es",
    title: "Estás sin conexión",
    text: "Daybook necesita conexión para cargar tu plan. Tu trabajo guardado está a salvo. Revisa tu Wi-Fi o datos móviles e inténtalo de nuevo.",
    retry: "Intentar de nuevo",
  },
};

function offlinePage() {
  const w = (self.navigator.language || "en").toLowerCase().startsWith("es") ? WORDS.es : WORDS.en;
  const html = `<!doctype html>
<html lang="${w.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#00463c">
<title>${w.title} · Daybook</title>
<style>
  :root { color-scheme: light dark; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px;
    font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
    background: #f6f3ea; color: #15241e; }
  main { max-width: 360px; text-align: center; }
  img { width: 64px; height: 64px; border-radius: 16px; }
  h1 { font-size: 24px; margin: 16px 0 8px; }
  p { color: #57625a; line-height: 1.5; margin: 0 0 24px; }
  button { min-height: 44px; padding: 0 20px; border: 0; border-radius: 999px;
    background: #00463c; color: #fff; font: inherit; font-weight: 600; cursor: pointer; }
  @media (prefers-color-scheme: dark) {
    body { background: #0d1513; color: #eef2e7; }
    p { color: #a2b1a7; }
    button { background: #c3ec63; color: #10260b; }
  }
</style>
</head>
<body>
<main>
  <img src="/icons/icon-192.png" alt="">
  <h1>${w.title}</h1>
  <p>${w.text}</p>
  <button type="button" onclick="location.reload()">${w.retry}</button>
</main>
</body>
</html>`;
  return new Response(html, {
    status: 503,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
