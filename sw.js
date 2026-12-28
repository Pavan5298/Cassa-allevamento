// sw.js — service worker: salva i file dell'app sul telefono così si apre subito,
// anche con poca rete. I dati (chiamate allo script Google) NON passano da qui.
//
// IMPORTANTE: a ogni modifica dei file dell'app aumentare VERSIONE,
// altrimenti i telefoni continuano a usare la copia vecchia.

const VERSIONE = 'cassa-v7';

const FILE = [
  './',
  './index.html',
  './manifest.json',
  './css/base.css',
  './css/componenti.css',
  './icons/icon.svg',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './js/app.js',
  './js/core/api.js',
  './js/core/cache.js',
  './js/core/formato.js',
  './js/core/icone.js',
  './js/core/router.js',
  './js/core/ui.js',
  './js/core/immagini.js',
  './js/moduli/conti/modulo.js',
  './js/moduli/conti/home.js',
  './js/moduli/conti/nuovo-movimento.js',
  './js/moduli/conti/in-arrivo.js',
  './js/moduli/conti/importa.js',
  './js/moduli/conti/csv-banca.js',
  './js/moduli/conti/movimenti.js',
  './js/moduli/conti/grafici.js',
  './js/moduli/impostazioni/modulo.js',
  './js/moduli/impostazioni/impostazioni.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSIONE).then((c) => c.addAll(FILE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((chiavi) => Promise.all(chiavi.filter((k) => k !== VERSIONE && k !== VERSIONE + '-font').map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // File dell'app: prima la copia salvata, poi la rete
  if (url.origin === location.origin) {
    e.respondWith(
      caches.match(req, { ignoreSearch: true }).then((salvato) =>
        salvato || fetch(req).catch(() => (req.mode === 'navigate' ? caches.match('./index.html') : Response.error())))
    );
    return;
  }

  // Caratteri Google: copia salvata subito, aggiornata in background
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(
      caches.open(VERSIONE + '-font').then(async (c) => {
        const salvato = await c.match(req);
        const rete = fetch(req).then((r) => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(() => salvato);
        return salvato || rete;
      })
    );
  }
  // tutto il resto (script Google) va in rete normalmente
});
