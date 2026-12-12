// Service worker di Experiences (2.6, per Google Play e per l'app installata)
// - pagine: prima la rete, se manca si usa l'ultima copia salvata, altrimenti la pagina offline
// - file dell'app (_next/static, icone, immagini): dalla copia salvata, sono file che non cambiano
// - tutto il resto (Supabase, mappe, ricerca, percorsi) passa diretto: dati e accesso non vengono mai salvati qui
// Quando cambi questo file, aumenta VERSION: le copie vecchie vengono cancellate.
const VERSION = "exp-2.6-1";
const PAGES = `${VERSION}-pages`;
const ASSETS = `${VERSION}-assets`;
const OFFLINE = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(ASSETS).then((c) => c.addAll([OFFLINE, "/icon-192.png", "/icon-512.png"])).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const isAsset = (url) =>
  url.pathname.startsWith("/_next/static/") ||
  url.pathname.startsWith("/maplibre/") ||
  url.pathname.startsWith("/data/") ||
  /\.(png|svg|webp|jpg|ico|woff2?)$/.test(url.pathname);

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Supabase, mappe e servizi esterni: mai in cache
  if (url.pathname.startsWith("/api/") || url.pathname === "/sw.js") return;

  // apertura di una pagina: rete, poi copia salvata, poi pagina offline.
  // Le pagine sono "gusci" uguali per ogni ?id=…: se ne tiene una copia per percorso (/place, /trip…),
  // così la cache non cresce a ogni scheda aperta. Le risposte arrivate da un redirect non si salvano:
  // Chrome le rifiuterebbe se usate più tardi per aprire una pagina.
  if (req.mode === "navigate") {
    const key = url.origin + url.pathname;
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && !res.redirected && res.type === "basic") { const copy = res.clone(); caches.open(PAGES).then((c) => c.put(key, copy)); }
          return res;
        })
        .catch(async () => (await caches.match(key, { cacheName: PAGES })) || (await caches.match(url.origin + "/", { cacheName: PAGES })) || caches.match(OFFLINE))
    );
    return;
  }

  // file statici: copia salvata, altrimenti rete (e si salva)
  if (isAsset(url)) {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok && res.type === "basic") { const copy = res.clone(); caches.open(ASSETS).then((c) => c.put(req, copy)); }
        return res;
      }))
    );
  }
});
