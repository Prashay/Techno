/* Techno: cross-origin isolation for the Jarvis voice page.
   GitHub Pages cannot send COOP/COEP headers, and Moonshine's WebAssembly speech engine needs them
   (it uses threads via SharedArrayBuffer). This service worker adds the headers to responses for
   ai-prep.html only (the Jarvis page registers it with that scope). "credentialless" lets fonts and CDN files
   keep loading without extra CORP headers. */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.cache === 'only-if-cached' && r.mode !== 'same-origin') return;
  e.respondWith(fetch(r).then(function (res) {
    if (res.status === 0) return res;   // opaque cross-origin response: pass through unchanged
    var h = new Headers(res.headers);
    if (r.mode === 'navigate') {
      h.set('Cross-Origin-Opener-Policy', 'same-origin');
      h.set('Cross-Origin-Embedder-Policy', 'credentialless');
    }
    h.set('Cross-Origin-Resource-Policy', 'cross-origin');
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
  }).catch(function (err) { return Response.error(); }));
});
