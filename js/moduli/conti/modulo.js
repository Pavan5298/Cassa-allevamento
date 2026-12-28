// Modulo Conti: dichiara schermate e voci della barra in basso.

const inArrivo = (titolo, fase, testo) => () =>
  import('./in-arrivo.js').then((m) => m.segnaposto(titolo, fase, testo));

export default {
  id: 'conti',
  rotte: [
    { percorso: '/home', carica: () => import('./home.js'), tab: { etichetta: 'Home', icona: 'home', ordine: 10 } },
    { percorso: '/movimenti', carica: inArrivo('Movimenti', 'fase 2', 'Lista per mese con filtri, modifica ed eliminazione.'), tab: { etichetta: 'Movimenti', icona: 'lista', ordine: 20 } },
    { percorso: '/grafici', carica: inArrivo('Grafici', 'fase 2', 'Entrate e uscite per mese, dove vanno i soldi, margine del ciclo.'), tab: { etichetta: 'Grafici', icona: 'grafico', ordine: 30 } },
    { percorso: '/ciclo', carica: inArrivo('Ciclo', 'fase 3', 'Budget contro reale per categoria, € per capo, proiezione di cassa.'), tab: { etichetta: 'Ciclo', icona: 'ciclo', ordine: 40 } },
    { percorso: '/nuovo', carica: () => import('./nuovo-movimento.js'), intero: true },
    { percorso: '/importa', carica: () => import('./importa.js'), intero: true },
  ],
};
