// Schermata provvisoria per le sezioni delle fasi successive.
import { html, icona, monta } from '../../core/ui.js';

export function segnaposto(titolo, fase, testo) {
  return {
    mostra(el) {
      monta(el, html`
        <header class="testata"><div><h1>${titolo}</h1></div></header>
        <div class="card segnaposto">
          ${icona('grafico')}
          <h2>In arrivo nella ${fase}</h2>
          <p>${testo}</p>
        </div>`);
    },
  };
}
