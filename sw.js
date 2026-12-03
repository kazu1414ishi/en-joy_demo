// sw.js — EN•joy Layer 2 Service Worker (enjoy-shell-v4-0-0)
const SHELL_CACHE = "enjoy-shell-v4-0-0";
const SHELL_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/base_common_tokens.css",
  "./css/base_common_layout.css",
  "./css/base_home_main.css",
  "./css/base_common_enchan.css",
  "./js/base_common_config.js",
  "./js/base_common_security.js",
  "./js/base_common_store.js",
  "./js/base_common_shell.js",
  "./js/base_common_enchan.js",
  "./js/base_home_main.js"
  "./css/base_community_main.css",
  "./js/base_community_main.js",
  "./css/base_season_main.css",
  "./js/base_season_main.js",
  "./css/base_marche_main.css",
  "./js/base_marche_main.js",
  "./css/base_enlab_main.css",
  "./js/base_enlab_main.js",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== SHELL_CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // キャッシュ絶対禁止（POST等・Supabase・Stripe・version.json・localhost）
  if (
    url.hostname === "localhost" ||
    url.hostname === "127.0.0.1" ||
    url.hostname.includes("supabase.co") ||
    url.hostname.includes("stripe.com") ||
    url.pathname.endsWith("/version.json")
  ) {
    return;
  }

  // HTML / JS / CSS / JSON はネットワーク優先（最新を確実に反映、オフライン時のみキャッシュ）
  const isCodeOrDoc =
    req.mode === "navigate" ||
    /\.(html|js|css|json)$/i.test(url.pathname);

  if (isCodeOrDoc) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === "basic") {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // 画像など静的アセットは Stale-While-Revalidate
  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === "basic") {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});