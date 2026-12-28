// Modulo Conti: dichiara schermate e voci della barra in basso.

const inArrivo = (titolo, fase, testo) => () =>
  import('./in-arrivo.js').then((m) => m.segnaposto(titolo, fase, testo));

export default {
  id: 'conti',
  rotte: [
    { percorso: '/home', carica: () => import('./home.js'), tab: { etichetta: 'Home', icona: 'home', ordine: 10 } },
    { percorso: '/movimenti', carica: () => import('./movimenti.js'), tab: { etichetta: 'Movimenti', icona: 'lista', ordine: 20 } },
    { percorso: '/grafici', carica: () => import('./grafici.js'), tab: { etichetta: 'Grafici', icona: 'grafico', ordine: 30 } },
    { percorso: '/ciclo', carica: inArrivo('Ciclo', 'fase 3', 'Budget contro reale per categoria, € per capo, proiezione di cassa.'), tab: { etichetta: 'Ciclo', icona: 'ciclo', ordine: 40 } },
    { percorso: '/nuovo', carica: () => import('./nuovo-movimento.js'), intero: true },
    { percorso: '/modifica', carica: () => import('./nuovo-movimento.js'), intero: true },
    { percorso: '/importa', carica: () => import('./importa.js'), intero: true },
  ],
};
