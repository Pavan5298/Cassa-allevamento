// Importa estratto conto: scegli il file CSV della banca, controlla le categorie proposte, conferma.

import { chiama } from '../../core/api.js';
import * as cache from '../../core/cache.js';
import { html, icona, monta, toast } from '../../core/ui.js';
import { chiudi } from '../../core/router.js';
import { euro, euroAuto, dataBreve } from '../../core/formato.js';
import { leggiCsvBanca, decodifica } from './csv-banca.js';

const TIPI = ['Ordinaria', 'Investimento', 'Prelievo'];

export async function mostra(el) {
  // fase: scegli | analisi | conferma | salvataggio
  let fase = 'scegli';
  let file = null;      // { nome, saldoBanca, dataSaldo, scartate }
  let anteprima = null; // risposta dello script
  let righe = [];       // righe con le scelte dell'utente
  let errore = '';

  const contabili = () => righe.filter((r) => r.includi);

  function disegna() {
    const y = window.scrollY;
    monta(el, html`
      <div class="testata-modale">
        <button type="button" class="btn-icona piatto" data-azione="chiudi" aria-label="Chiudi">${icona('chiudi')}</button>
        <h1>Importa estratto conto</h1>
      </div>
      ${fase === 'scegli' || fase === 'analisi' ? vistaScegli() : vistaConferma()}`);
    if (fase === 'conferma' || fase === 'salvataggio') window.scrollTo(0, y);
  }

  function vistaScegli() {
    return html`
      ${errore ? html`<div class="avviso">${icona('avviso')}<span>${errore}</span></div>` : ''}
      <div class="card">
        <p>Scarica dall'home banking la lista movimenti in formato <b>CSV</b> e sceglila qui. Puoi caricare anche periodi già importati: le righe già presenti vengono riconosciute e saltate.</p>
        <label class="btn btn-primario" style="margin-top:16px;cursor:pointer">
          ${icona('importa')}<span>${fase === 'analisi' ? 'Analisi in corso…' : 'Scegli il file'}</span>
          <input type="file" accept=".csv,.txt,text/csv,text/plain" class="sr-only" data-file ${fase === 'analisi' ? 'disabled' : ''}>
        </label>
        <p class="aiuto" style="margin-top:12px">Su iPhone il file scaricato di solito è in <b>File → Download</b>.</p>
      </div>`;
  }

  function vistaConferma() {
    const sel = contabili();
    const entrate = sel.filter((r) => r.direzione === 'Entrata').reduce((s, r) => s + r.importo, 0);
    const uscite = sel.filter((r) => r.direzione === 'Uscita').reduce((s, r) => s + r.importo, 0);
    const daControllare = sel.filter((r) => !r.classificata && r.tipo !== 'Prelievo').length;
    const conteggi = righe.reduce((o, r) => { o[r.stato] = (o[r.stato] || 0) + 1; return o; }, {});

    // confronto con il saldo della banca: cassa dell'app dopo l'import
    let confronto = '';
    if (file.saldoBanca !== null) {
      const effetto = sel
        .filter((r) => r.data >= anteprima.dataSaldoIniziale && r.data <= anteprima.oggi)
        .reduce((s, r) => s + (r.direzione === 'Entrata' ? r.importo : -r.importo), 0);
      const dopo = Math.round((anteprima.cassaTotale + effetto) * 100) / 100;
      const diff = Math.round((file.saldoBanca - dopo) * 100) / 100;
      confronto = Math.abs(diff) < 0.01
        ? html`<div class="avviso info">${icona('ok')}<span>Dopo l'import la cassa dell'app (${euro(dopo, { decimali: true })}) coincide con il saldo della banca.</span></div>`
        : html`<div class="avviso">${icona('avviso')}<span>Dopo l'import la cassa dell'app sarà ${euro(dopo, { decimali: true })}, la banca dice ${euro(file.saldoBanca, { decimali: true })} (differenza ${euro(diff, { decimali: true, segno: true })}). Se mancano movimenti esclusi di proposito, correggi il saldo iniziale in Impostazioni.</span></div>`;
    }

    return html`
      <div class="card">
        <div class="card-titolo"><h2>${file.nome}</h2></div>
        <p class="piccolo secondario">
          ${righe.length} movimenti nel file${conteggi.importato ? ` · ${conteggi.importato} già importati` : ''}${conteggi.forseDoppione ? ` · ${conteggi.forseDoppione} forse già inseriti a mano` : ''}${conteggi.primaDellaPartenza ? ` · ${conteggi.primaDellaPartenza} prima della data di partenza` : ''}
        </p>
        <div class="riquadri" style="margin:12px 0 0">
          <div class="riquadro"><div class="etichetta">Da importare</div><div class="valore num">${sel.length}</div></div>
          <div class="riquadro"><div class="etichetta">Entrate</div><div class="valore num entrata">${euro(entrate)}</div></div>
          <div class="riquadro"><div class="etichetta">Uscite</div><div class="valore num uscita">${euro(uscite)}</div></div>
        </div>
      </div>
      ${confronto}
      ${daControllare ? html`<div class="avviso">${icona('avviso')}<span>${daControllare} movimenti senza categoria riconosciuta (bordo arancio): sceglila tu. Per la prossima volta aggiungi una parola della descrizione alle parole chiave della categoria, in Impostazioni.</span></div>` : ''}

      <ul class="lista-import">${righe.map(vistaRiga)}</ul>

      <div class="barra-salva">
        <button type="button" class="btn btn-primario" data-azione="importa" ${!sel.length || fase === 'salvataggio' ? 'disabled' : ''}>
          ${icona('ok')}<span>${fase === 'salvataggio' ? 'Importazione…' : `Importa ${sel.length} moviment${sel.length === 1 ? 'o' : 'i'}`}</span>
        </button>
      </div>`;
  }

  function vistaRiga(r, i) {
    const entrata = r.direzione === 'Entrata';
    const bloccata = r.stato === 'importato';
    const categorie = anteprima.categorie.filter((c) => c.direzione === r.direzione);
    const tipi = TIPI.filter((t) => !entrata || t !== 'Prelievo');
    return html`
      <li class="riga-import ${r.includi ? '' : 'esclusa'}">
        <div class="testa">
          <label class="interruttore">
            <input type="checkbox" data-i="${i}" data-campo="includi" ${r.includi ? 'checked' : ''} ${bloccata ? 'disabled' : ''} aria-label="Importa questo movimento">
            <span class="num">${dataBreve(r.data)}</span>
          </label>
          <span class="importo num ${entrata ? 'entrata' : 'uscita'}">${entrata ? '+' : '−'}${euroAuto(r.importo)}</span>
        </div>
        <p class="descr">${r.descrizione}</p>
        ${r.nota ? html`<p class="nota-import">${r.nota}</p>` : ''}
        ${bloccata ? '' : html`
          <div class="riga-campi">
            <label class="campo-etichettato"><span>Categoria</span>
              <select class="campo ${!r.classificata && r.tipo !== 'Prelievo' ? 'da-controllare' : ''}" data-i="${i}" data-campo="categoria" ${r.tipo === 'Prelievo' ? 'disabled' : ''}>
                ${r.tipo === 'Prelievo'
                  ? html`<option value="" selected>— (fuori margine)</option>`
                  : categorie.map((c) => html`<option value="${c.nome}" ${c.nome === r.categoria ? 'selected' : ''}>${c.nome}</option>`)}
              </select>
            </label>
            <label class="campo-etichettato"><span>Tipo</span>
              <select class="campo" data-i="${i}" data-campo="tipo">
                ${tipi.map((t) => html`<option value="${t}" ${t === r.tipo ? 'selected' : ''}>${t}</option>`)}
              </select>
            </label>
          </div>`}
      </li>`;
  }

  async function analizza(f) {
    errore = '';
    fase = 'analisi';
    disegna();
    try {
      if (f.size > 2 * 1024 * 1024) throw new Error('File troppo grande: esporta un periodo più breve');
      const letto = leggiCsvBanca(decodifica(await f.arrayBuffer()));
      anteprima = await chiama('conti.anteprimaImport', { righe: letto.righe }, { timeout: 60000 });
      file = { nome: f.name, saldoBanca: letto.saldoBanca, dataSaldo: letto.dataSaldo, scartate: letto.scartate };
      righe = anteprima.righe.map((r) => ({
        ...r,
        includi: r.stato === 'nuovo',
        categoria: r.tipo === 'Prelievo' ? '' : r.categoria || (anteprima.categorie.find((c) => c.direzione === r.direzione)?.nome ?? ''),
      }));
      fase = 'conferma';
    } catch (e) {
      errore = e.message;
      fase = 'scegli';
    }
    disegna();
  }

  async function importa() {
    const sel = contabili();
    fase = 'salvataggio';
    disegna();
    try {
      const r = await chiama('conti.importaMovimenti', {
        movimenti: sel.map((x) => ({
          rifBanca: x.rifBanca, data: x.data, direzione: x.direzione, importo: x.importo,
          categoria: x.tipo === 'Prelievo' ? '' : x.categoria, tipo: x.tipo, descrizione: x.descrizione,
        })),
      }, { timeout: 60000 });
      cache.scrivi('riepilogo', r.riepilogo);
      ['movimenti', 'grafici', 'ciclo'].forEach(cache.elimina);
      toast(`${r.importati} movimenti importati${r.saltati ? `, ${r.saltati} già presenti` : ''}`);
      chiudi('/home');
    } catch (e) {
      fase = 'conferma';
      disegna();
      toast(e.message, 'errore');
    }
  }

  el.addEventListener('change', (ev) => {
    const t = ev.target;
    if (t.matches('[data-file]') && t.files[0]) return analizza(t.files[0]);
    if (t.dataset.i === undefined) return;
    const r = righe[Number(t.dataset.i)];
    if (t.dataset.campo === 'includi') r.includi = t.checked;
    if (t.dataset.campo === 'categoria') { r.categoria = t.value; r.classificata = true; }
    if (t.dataset.campo === 'tipo') {
      r.tipo = t.value;
      if (r.tipo !== 'Prelievo' && !r.categoria) {
        r.categoria = anteprima.categorie.find((c) => c.direzione === r.direzione)?.nome ?? '';
      }
    }
    disegna();
  });

  el.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-azione]');
    if (!b) return;
    if (b.dataset.azione === 'chiudi') {
      if (fase === 'conferma' && contabili().length && !confirm('Uscire senza importare?')) return;
      chiudi('/home');
    }
    if (b.dataset.azione === 'importa') importa();
  });

  disegna();
}
