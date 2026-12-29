// Deixa o jogo funcionar sem internet. Ao mudar qualquer arquivo, aumente a versão.
const CACHE = 'quebra-espiral-v1';
const ARQUIVOS = ['./', './index.html', './manifest.webmanifest', './lilita-one.woff2', './icone-192.png', './icone-512.png',
  './js/three.min.js', './js/tower.js', './js/models.js', './js/world.js', './js/audio.js', './js/game.js'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('quebra-espiral-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request).then(r => {
      if (r.ok) { const copia = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copia)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
