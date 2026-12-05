var CACHE = "report-v3";
var SHELL = ["elem.html", "mid.html", "app.js?v=3", "app.css?v=3", "elem-192.png", "mid-192.png", "elem.webmanifest", "mid.webmanifest"];
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  // 네트워크 먼저(항상 최신), 안 되면 저장본
  e.respondWith(fetch(e.request.url, { cache: "no-cache" }).then(function (r) {
    var copy = r.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, copy); }); return r;
  }).catch(function () { return caches.match(e.request, { ignoreSearch: false }).then(function (m) { return m || caches.match(e.request, { ignoreSearch: true }); }); }));
});
