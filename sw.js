// Guarda só os arquivos desta tela inicial. Os outros sites têm seus próprios service workers.
const CACHE = 'atletico-inicio-v5';
const ARQUIVOS = ['./', './index.html', './manifest.webmanifest', './favicon.png', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './escudo.webp'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('atletico-inicio-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  const escopo = new URL(self.registration.scope);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const caminho = url.pathname.slice(escopo.pathname.length);
  // Só responde pelos arquivos da tela inicial; deixa os outros sites em paz.
  if (caminho.includes('/')) return;
  e.respondWith(
    fetch(e.request).then(r => {
      const copia = r.clone();
      caches.open(CACHE).then(c => c.put(e.request, copia));
      return r;
    }).catch(() => caches.match(e.request).then(r => r || caches.match('./index.html')))
  );
});
