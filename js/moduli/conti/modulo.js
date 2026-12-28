// Modulo Conti: dichiara schermate e voci della barra in basso.

export default {
  id: 'conti',
  rotte: [
    { percorso: '/home', carica: () => import('./home.js'), tab: { etichetta: 'Home', icona: 'home', ordine: 10 } },
    { percorso: '/movimenti', carica: () => import('./movimenti.js'), tab: { etichetta: 'Movimenti', icona: 'lista', ordine: 20 } },
    { percorso: '/grafici', carica: () => import('./grafici.js'), tab: { etichetta: 'Grafici', icona: 'grafico', ordine: 30 } },
    { percorso: '/ciclo', carica: () => import('./ciclo.js'), tab: { etichetta: 'Ciclo', icona: 'ciclo', ordine: 40 } },
    { percorso: '/nuovo', carica: () => import('./nuovo-movimento.js'), intero: true },
    { percorso: '/modifica', carica: () => import('./nuovo-movimento.js'), intero: true },
    { percorso: '/importa', carica: () => import('./importa.js'), intero: true },
  ],
};
