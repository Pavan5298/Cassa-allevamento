// app.js — avvio dell'app: registra i moduli, avvia la navigazione e il service worker.
//
// Per aggiungere un modulo futuro (calendario, documenti…):
//   1. crea js/moduli/<nome>/modulo.js con le sue rotte
//   2. aggiungilo all'elenco MODULI qui sotto
//   3. aggiungi i suoi file a sw.js e il suo file .gs allo script

import { avvia, registraModulo, impostaRuolo } from './core/router.js';
import { configurato, ruolo } from './core/api.js';
import conti from './moduli/conti/modulo.js';
import impostazioni from './moduli/impostazioni/modulo.js';

const MODULI = [conti, impostazioni];

impostaRuolo(ruolo());
MODULI.forEach(registraModulo);

// Primo avvio: senza indirizzo e token si va dritti alle impostazioni
if (!configurato() && !location.hash.startsWith('#/impostazioni')) {
  history.replaceState(null, '', '#/impostazioni?primo=1');
}

avvia({
  schermo: document.getElementById('schermo'),
  tabbar: document.getElementById('tabbar'),
  home: '/home',
});

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('Service worker non registrato', e));
}
