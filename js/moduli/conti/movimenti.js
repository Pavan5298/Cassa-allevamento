// Movimenti: lista per mese con filtri per tipo e categoria; un tocco apre la modifica.

import { chiama } from '../../core/api.js';
import * as cache from '../../core/cache.js';
import { html, icona, monta } from '../../core/ui.js';
import { vai } from '../../core/router.js';
import { euro, nomeMese, oggiIso, dataBreve, quando } from '../../core/formato.js';
import { movimento } from './home.js';

const TIPI = ['Tutti', 'Ordinaria', 'Investimento', 'Prelievo'];

const meseSuccessivo = (m, n) => {
  const [a, mm] = m.split('-').map(Number);
  const d = new Date(a, mm - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export async function mostra(el, parametri = {}) {
  let attivo = true;
  const f = {
    mese: /^\d{4}-\d{2}$/.test(parametri.mese || '') ? parametri.mese : oggiIso().slice(0, 7),
    tipo: TIPI.includes(parametri.tipo) ? parametri.tipo : 'Tutti',
    categoria: parametri.categoria || '',
  };
  let stato = { aggiornando: true, errore: null };

  function disegna() {
    if (!attivo) return;
    const salvato = cache.leggi('movimenti');
    monta(el, salvato ? vista(salvato.dati, salvato.salvatoIl) : html`
      <header class="testata"><div><h1>Movimenti</h1></div></header>
      ${stato.errore
        ? html`<div class="card segnaposto">${icona('nuvola')}<h2>Dati non disponibili</h2><p>${stato.errore.message}</p>
            <p style="margin-top:16px"><button class="btn btn-secondario" data-azione="aggiorna">Riprova</button></p></div>`
        : html`<div class="scheletro" style="height:300px;border-radius:18px"></div>`}`);
  }

  function vista(d, salvatoIl) {
    const mesiConDati = [...new Set(d.movimenti.map((m) => m.data.slice(0, 7)))].sort();
    const primo = mesiConDati[0] || f.mese;
    const ultimo = [oggiIso().slice(0, 7), mesiConDati[mesiConDati.length - 1] || ''].sort().pop();

    const delMese = d.movimenti.filter((m) => m.data.slice(0, 7) === f.mese);
    const filtrati = delMese.filter((m) =>
      (f.tipo === 'Tutti' || m.tipo === f.tipo) &&
      (!f.categoria || `${m.direzione}|${m.categoria}` === f.categoria));
    const entrate = filtrati.filter((m) => m.direzione === 'Entrata').reduce((s, m) => s + m.importo, 0);
    const uscite = filtrati.filter((m) => m.direzione === 'Uscita').reduce((s, m) => s + m.importo, 0);

    // categorie presenti nel mese (più quella filtrata, se nel mese non c'è)
    const opzioni = [...new Set(delMese.filter((m) => m.categoria).map((m) => `${m.direzione}|${m.categoria}`))];
    if (f.categoria && !opzioni.includes(f.categoria)) opzioni.push(f.categoria);
    opzioni.sort();

    // raggruppa per giorno
    const giorni = [];
    filtrati.forEach((m) => {
      const g = giorni[giorni.length - 1];
      if (g && g.data === m.data) g.voci.push(m); else giorni.push({ data: m.data, voci: [m] });
    });

    const statoTesto = stato.aggiornando ? 'Aggiornamento…'
      : stato.errore ? `Offline · dati di ${quando(salvatoIl)}` : `Aggiornato ${quando(salvatoIl)}`;

    return html`
      <header class="testata"><div><h1>Movimenti</h1></div></header>

      <div class="selettore-mese" role="group" aria-label="Mese">
        <button type="button" class="btn-icona" data-mese="-1" aria-label="Mese precedente" ${f.mese <= primo ? 'disabled' : ''}>${icona('indietro')}</button>
        <span class="nome-mese">${nomeMese(f.mese)}</span>
        <button type="button" class="btn-icona" data-mese="1" aria-label="Mese successivo" ${f.mese >= ultimo ? 'disabled' : ''}>${icona('avanti')}</button>
      </div>

      <div class="filtri">
        <div class="chips scorrevoli" role="group" aria-label="Tipo">
          ${TIPI.map((t) => html`<button type="button" class="chip" data-tipo="${t}" aria-pressed="${String(f.tipo === t)}">${t}</button>`)}
        </div>
        <select class="campo" data-categoria aria-label="Categoria">
          <option value="">Tutte le categorie</option>
          ${opzioni.map((o) => {
            const [dir, nome] = o.split('|');
            return html`<option value="${o}" ${o === f.categoria ? 'selected' : ''}>${nome} (${dir === 'Entrata' ? 'entrata' : 'uscita'})</option>`;
          })}
        </select>
      </div>

      <section class="riquadri" aria-label="Totali del mese">
        <div class="riquadro"><div class="etichetta">Movimenti</div><div class="valore num">${filtrati.length}</div></div>
        <div class="riquadro"><div class="etichetta">Entrate</div><div class="valore num entrata">${euro(entrate)}</div></div>
        <div class="riquadro"><div class="etichetta">Uscite</div><div class="valore num uscita">${euro(uscite)}</div></div>
      </section>
      <p class="aiuto" style="margin:-4px 4px 12px">Totali di tutti i tipi di movimento: il margine (solo Ordinaria) è in Home e in Grafici.</p>

      ${giorni.length
        ? html`<section class="card elenco-giorni">${giorni.map((g) => html`
            <h3 class="data-giorno">${dataBreve(g.data)}</h3>
            <ul class="lista">${g.voci.map((m) => movimento(m, { tocco: true, senzaData: true }))}</ul>`)}
          </section>`
        : html`<div class="card segnaposto"><h2>Nessun movimento</h2><p>${delMese.length ? 'Nessun movimento con questi filtri.' : 'In questo mese non ci sono movimenti.'}</p></div>`}

      <button type="button" class="stato-dati btn-testo" style="width:100%" data-azione="aggiorna">${statoTesto}</button>
      <button class="fab" data-azione="nuovo" aria-label="Nuovo movimento">${icona('piu')}</button>`;
  }

  async function aggiorna() {
    stato = { aggiornando: true, errore: null };
    disegna();
    try {
      cache.scrivi('movimenti', await chiama('conti.movimenti'));
      stato = { aggiornando: false, errore: null };
    } catch (e) {
      stato = { aggiornando: false, errore: e };
      if (e.tipo === 'auth' || e.tipo === 'config') { vai('/impostazioni?errore=' + encodeURIComponent(e.message)); return; }
    }
    disegna();
  }

  // l'indirizzo ricorda mese e filtri, così tornando dalla modifica si ritrova la stessa vista
  const indirizzo = () => {
    const q = new URLSearchParams({ mese: f.mese });
    if (f.tipo !== 'Tutti') q.set('tipo', f.tipo);
    if (f.categoria) q.set('categoria', f.categoria);
    return '/movimenti?' + q.toString();
  };
  const ricorda = () => history.replaceState(null, '', '#' + indirizzo());

  el.addEventListener('click', (ev) => {
    const voce = ev.target.closest('[data-id]');
    if (voce) { vai(`/modifica?id=${encodeURIComponent(voce.dataset.id)}&da=${encodeURIComponent(indirizzo())}`); return; }
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.mese) { f.mese = meseSuccessivo(f.mese, Number(b.dataset.mese)); f.categoria = ''; ricorda(); disegna(); }
    if (b.dataset.tipo) { f.tipo = b.dataset.tipo; ricorda(); disegna(); }
    if (b.dataset.azione === 'aggiorna') aggiorna();
    if (b.dataset.azione === 'nuovo') vai('/nuovo?da=' + encodeURIComponent(indirizzo()));
  });
  el.addEventListener('change', (ev) => {
    if (ev.target.matches('[data-categoria]')) { f.categoria = ev.target.value; ricorda(); disegna(); }
  });

  const recenti = cache.leggi('movimenti');
  if (recenti && Date.now() - recenti.salvatoIl < 15000) { stato = { aggiornando: false, errore: null }; disegna(); }
  else aggiorna();

  return () => { attivo = false; };
}
