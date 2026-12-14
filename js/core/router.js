// router.js — navigazione tra le schermate tramite l'indirizzo (#/home, #/nuovo…)
//
// Ogni modulo dichiara le sue rotte:
//   { percorso: '/home', carica: () => import('./home.js'), tab: { etichetta, icona, ordine }, intero, ruoli }
// - carica: la schermata viene scaricata solo quando serve; deve esportare mostra(el, parametri)
//   che può restituire una funzione di pulizia chiamata all'uscita.
// - tab: se presente, la voce compare nella barra in basso.
// - intero: schermata a tutto schermo (senza barra in basso), es. "Nuovo movimento".
// - ruoli: chi può vederla (predefinito: solo admin).

import { html, icona, monta } from './ui.js';

const rotte = new Map();
let predefinita = '/home';
let pulizia = null;
let elSchermo, elTabbar;
let ruoloCorrente = 'admin';

export function registraModulo(modulo) {
  for (const r of modulo.rotte) {
    const ruoli = r.ruoli || ['admin'];
    if (!ruoli.includes(ruoloCorrente)) continue;
    rotte.set(r.percorso, { ...r, modulo: modulo.id });
  }
}

export function impostaRuolo(r) { ruoloCorrente = r; }

export function vai(percorso, { sostituisci = false } = {}) {
  const nuovo = '#' + percorso;
  if (location.hash === nuovo) { mostra(); return; }
  if (sostituisci) { history.replaceState(null, '', nuovo); mostra(); }
  else location.hash = nuovo;
}

/** Chiude una schermata a tutto schermo tornando a quella indicata (senza accumulare cronologia). */
export function chiudi(verso = predefinita) {
  vai(verso, { sostituisci: true });
}

export function avvia({ schermo, tabbar, home = '/home' }) {
  elSchermo = schermo;
  elTabbar = tabbar;
  predefinita = home;
  disegnaTabbar();
  window.addEventListener('hashchange', mostra);
  mostra();
}

function leggiIndirizzo() {
  const [percorso, query = ''] = location.hash.replace(/^#/, '').split('?');
  return { percorso: percorso || predefinita, parametri: Object.fromEntries(new URLSearchParams(query)) };
}

function disegnaTabbar() {
  const voci = [...rotte.entries()]
    .filter(([, r]) => r.tab)
    .sort((a, b) => a[1].tab.ordine - b[1].tab.ordine);
  monta(elTabbar, html`<div class="voci">${voci.map(([p, r]) =>
    html`<a href="#${p}" data-percorso="${p}">${icona(r.tab.icona)}<span>${r.tab.etichetta}</span></a>`)}</div>`);
}

let contatore = 0;
async function mostra() {
  const { percorso, parametri } = leggiIndirizzo();
  let rotta = rotte.get(percorso);
  if (!rotta) { vai(predefinita, { sostituisci: true }); return; }

  const mio = ++contatore;
  if (typeof pulizia === 'function') { try { pulizia(); } catch { /* niente */ } }
  pulizia = null;

  elTabbar.hidden = Boolean(rotta.intero);
  elSchermo.classList.toggle('intero', Boolean(rotta.intero));
  elTabbar.querySelectorAll('a').forEach((a) => {
    const attiva = a.dataset.percorso === percorso;
    a.classList.toggle('attiva', attiva);
    if (attiva) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });

  try {
    const pagina = await rotta.carica();
    if (mio !== contatore) return; // nel frattempo l'utente è andato altrove
    // contenitore nuovo per ogni schermata: i gestori di eventi della precedente spariscono con lei
    const box = document.createElement('div');
    elSchermo.replaceChildren(box);
    window.scrollTo(0, 0);
    pulizia = await pagina.mostra(box, parametri);
  } catch (e) {
    console.error(e);
    monta(elSchermo, html`<div class="segnaposto">${icona('avviso')}<h2>Errore</h2><p>${e.message}</p></div>`);
  }
}
