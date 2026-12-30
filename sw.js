/* iBeer service worker — cache versionado.
   BUMP a versao (ibeer-v6, v3...) a CADA publicacao, senao o icone
   da tela inicial pode continuar mostrando a versao velha.
   Se mesmo assim ficar velho: apagar o icone da tela inicial e
   adicionar de novo pelo Safari (Compartilhar > Adicionar a Tela
   de Inicio).
   - Pagina: network-first revalidando (Pages manda max-age=600).
   - Assets: cache-first + atualiza em segundo plano; espuma so
     entra no cache quando a bebida e usada (sob demanda).
   - MP3: bypass total, audio nunca passa pelo worker. */
var CACHE = "ibeer-v6";
self.addEventListener("install", function (e) { self.skipWaiting(); });
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    var hadOld = ks.some(function (k) { return k !== CACHE; });
    return Promise.all(ks.filter(function (k) { return k !== CACHE; })
      .map(function (k) { return caches.delete(k); }))
      .then(function () { return self.clients.claim(); })
      .then(function () {
        if (!hadOld) return;
        return self.clients.matchAll({ type: "window" }).then(function (cs) {
          return Promise.all(cs.map(function (c) {
            try { return c.navigate(c.url).catch(function () {}); }
            catch (err) { return null; }
          }));
        });
      });
  }));
});
self.addEventListener("fetch", function (e) {
  var url = new URL(e.request.url);
  if (url.pathname.endsWith(".mp3")) return;
  var isPage = e.request.mode === "navigate" ||
    url.pathname.endsWith("/") || url.pathname.endsWith(".html");
  if (isPage) {
    e.respondWith(
      fetch(e.request.url, { cache: "no-cache", credentials: "same-origin" })
        .then(function (res) {
          if (res.ok) {
            var copy = res.clone();
            caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
          }
          return res;
        })
        .catch(function () { return caches.match(e.request); })
    );
    return;
  }
  e.respondWith(caches.match(e.request).then(function (hit) {
    var net = fetch(e.request).then(function (res) {
      if (res.ok) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
      }
      return res;
    }).catch(function () { return hit; });
    return hit || net;
  }));
});
