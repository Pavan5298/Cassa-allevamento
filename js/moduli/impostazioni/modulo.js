// Modulo Impostazioni: parametri di base, collegamento allo script.
export default {
  id: 'impostazioni',
  rotte: [
    { percorso: '/impostazioni', carica: () => import('./impostazioni.js'), intero: true },
  ],
};
