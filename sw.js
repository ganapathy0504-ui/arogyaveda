// Offline support for the installed app: always try the network first (so posts are fresh),
// fall back to the last saved copy when offline. The admin console and other sites are never cached.
// Bump CACHE when the shell changes (it matches the ?v= strings in index.html); old caches are removed.
const CACHE = "arogyaveda-feat3";
const SHELL = ["./", "index.html", "style.css?v=feat3", "features.js?v=feat3", "settings.js", "posts.js", "instagram-posts.js", "tools.js", "images/logo.png"];
const OFFLINE = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline · Arogyaveda</title>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#f5ede0;color:#1c1f1d;font:17px/1.6 system-ui,sans-serif;text-align:center;padding:1.5rem;box-sizing:border-box">
<main><h1 style="font-family:Georgia,serif;font-weight:500;color:#1f3d2f">You're offline</h1><p>This page hasn't been saved on your device yet.<br>Check your connection and try again.</p>
<p><a href="./" style="display:inline-block;background:#1f3d2f;color:#fff;border-radius:999px;padding:.6rem 1.4rem;text-decoration:none">Try again</a></p></main></body></html>`;
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(SHELL.map(u => c.add(u)))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("arogyaveda-") && k !== CACHE).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url), nav = e.request.mode === "navigate";
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.endsWith("admin.html") || url.pathname.includes("/api/")) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r
    || (nav && new URL("./", self.registration.scope).pathname === url.pathname ? caches.match("index.html", { ignoreSearch: true }) : null)
    || (nav ? new Response(OFFLINE, { headers: { "Content-Type": "text/html; charset=utf-8" } }) : Response.error()))));
});
