// Nuovo movimento: schermata a tutto schermo con importo grande, categorie e tipo a chip.

import { chiama, nuovoId } from '../../core/api.js';
import * as cache from '../../core/cache.js';
import { html, icona, monta, toast, vibra } from '../../core/ui.js';
import { chiudi } from '../../core/router.js';
import { leggiImporto, oggiIso, euro } from '../../core/formato.js';

const TIPI = [
  { valore: 'Ordinaria', etichetta: 'Ordinaria', aiuto: 'Spesa o incasso di gestione: entra nel margine.' },
  { valore: 'Investimento', etichetta: 'Investimento', aiuto: 'Muove la cassa ma non entra nel margine del ciclo (es. mangiatoie nuove).' },
  { valore: 'Prelievo', etichetta: 'Prelievo', aiuto: 'Soldi presi dal titolare: esce dalla cassa, non entra nel margine.' },
];

export async function mostra(el) {
  let config = cache.leggi('riepilogo')?.dati?.config;
  if (!config) {
    monta(el, html`<div class="stato-dati">Caricamento categorie…</div>`);
    try {
      const dati = await chiama('conti.riepilogo');
      cache.scrivi('riepilogo', dati);
      config = dati.config;
    } catch (e) {
      monta(el, html`
        <div class="testata-modale">
          <button class="btn-icona piatto" data-chiudi aria-label="Chiudi">${icona('chiudi')}</button>
          <h1>Nuovo movimento</h1>
        </div>
        <div class="card segnaposto">${icona('nuvola')}<h2>Serve la connessione</h2><p>${e.message}</p></div>`);
      el.querySelector('[data-chiudi]').addEventListener('click', () => chiudi('/home'));
      return;
    }
  }

  const s = {
    id: nuovoId(),
    direzione: 'Uscita',
    importo: '',
    categoria: '',
    tipo: 'Ordinaria',
    fondo: '',
    fonte: 'Manuale',
    descrizione: '',
    data: oggiIso(),
    salvataggio: false,
  };

  monta(el, html`
    <div class="testata-modale">
      <button class="btn-icona piatto" data-chiudi aria-label="Chiudi">${icona('chiudi')}</button>
      <h1>Nuovo movimento</h1>
    </div>

    <div class="selettore" role="group" aria-label="Direzione">
      <button type="button" class="uscita" data-direzione="Uscita">Uscita</button>
      <button type="button" class="entrata" data-direzione="Entrata">Entrata</button>
    </div>

    <label class="importo-grande" data-importo-box>
      <span class="sr-only">Importo in euro</span>
      <input id="importo" inputmode="decimal" autocomplete="off" placeholder="0" enterkeyhint="done" aria-label="Importo">
      <span class="valuta">€</span>
    </label>

    <div class="gruppo" data-sezione="categoria">
      <span class="etichetta">Categoria</span>
      <div class="chips" data-chips="categoria"></div>
    </div>

    <div class="gruppo">
      <span class="etichetta">Tipo</span>
      <div class="chips" data-chips="tipo"></div>
      <p class="aiuto" data-aiuto-tipo></p>
    </div>

    <div class="gruppo" data-sezione="fondo">
      <span class="etichetta">Pagata da un fondo?</span>
      <div class="chips" data-chips="fondo"></div>
    </div>

    <div class="gruppo">
      <span class="etichetta">Pagamento</span>
      <div class="chips" data-chips="fonte">
        <button type="button" class="chip" data-valore="Manuale">Conto</button>
        <button type="button" class="chip" data-valore="Contanti">Contanti</button>
      </div>
    </div>

    <div class="gruppo">
      <label class="campo-etichettato">
        <span>Descrizione</span>
        <input class="campo" id="descrizione" maxlength="500" autocomplete="off" placeholder="Facoltativa">
      </label>
      <label class="campo-etichettato">
        <span>Data</span>
        <input class="campo" id="data" type="date" required>
      </label>
    </div>

    <div class="barra-salva">
      <button type="button" class="btn btn-primario" data-salva>${icona('ok')}<span>Salva</span></button>
    </div>`);

  const $ = (q) => el.querySelector(q);
  const inImporto = $('#importo');
  const inDescr = $('#descrizione');
  const inData = $('#data');
  inData.value = s.data;

  function chips(nome, voci) {
    const box = el.querySelector(`[data-chips="${nome}"]`);
    monta(box, html`${voci.map((v) => html`
      <button type="button" class="chip" data-valore="${v.valore}" aria-pressed="${String(s[nome] === v.valore)}">
        ${v.colore ? html`<span class="pallino" style="background:${v.colore}"></span>` : ''}${v.etichetta}
      </button>`)}`);
  }

  function aggiorna() {
    const uscita = s.direzione === 'Uscita';
    const prelievo = s.tipo === 'Prelievo';
    const classe = uscita ? 'uscita' : 'entrata';

    el.querySelectorAll('[data-direzione]').forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.direzione === s.direzione)));
    $('[data-importo-box]').className = 'importo-grande ' + classe;

    // categorie della direzione scelta
    const cat = config.categorie.filter((c) => c.direzione === s.direzione);
    if (!cat.some((c) => c.nome === s.categoria)) s.categoria = '';
    chips('categoria', cat.map((c) => ({ valore: c.nome, etichetta: c.nome })));
    $('[data-chips="categoria"]').className = 'chips ' + classe;
    $('[data-sezione="categoria"]').hidden = prelievo;

    // tipi: il prelievo è solo in uscita
    const tipi = TIPI.filter((t) => uscita || t.valore !== 'Prelievo');
    chips('tipo', tipi);
    $('[data-aiuto-tipo]').textContent = TIPI.find((t) => t.valore === s.tipo).aiuto;

    // fondi: solo per le uscite che non sono prelievi
    const mostraFondi = uscita && !prelievo && config.fondi.length > 0;
    if (!mostraFondi) s.fondo = '';
    $('[data-sezione="fondo"]').hidden = !mostraFondi;
    if (mostraFondi) {
      chips('fondo', [{ valore: '', etichetta: 'No' },
        ...config.fondi.map((f) => ({ valore: f.nome, etichetta: `${f.nome} (${euro(f.saldo)})`, colore: f.colore }))]);
    }

    el.querySelectorAll('[data-chips="fonte"] .chip').forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.valore === s.fonte)));

    const btn = $('[data-salva]');
    btn.className = 'btn btn-primario ' + classe;
    btn.disabled = s.salvataggio;
    btn.querySelector('span').textContent = s.salvataggio ? 'Salvataggio…' : 'Salva';
  }

  el.addEventListener('click', (ev) => {
    const t = ev.target.closest('button');
    if (!t) return;
    if (t.matches('[data-chiudi]')) return chiudi('/home');
    if (t.matches('[data-salva]')) return salva();
    if (t.dataset.direzione) {
      s.direzione = t.dataset.direzione;
      if (s.direzione === 'Entrata' && s.tipo === 'Prelievo') s.tipo = 'Ordinaria';
      vibra();
      return aggiorna();
    }
    const gruppo = t.closest('[data-chips]')?.dataset.chips;
    if (gruppo) {
      s[gruppo] = t.dataset.valore;
      if (gruppo === 'tipo' && s.tipo === 'Prelievo') s.categoria = '';
      vibra();
      aggiorna();
    }
  });

  // Importo: accetta solo cifre e una virgola/punto
  inImporto.addEventListener('input', () => {
    const pulito = inImporto.value.replace(/[^\d.,]/g, '');
    if (pulito !== inImporto.value) inImporto.value = pulito;
    s.importo = pulito;
  });
  inDescr.addEventListener('input', () => { s.descrizione = inDescr.value; });
  inData.addEventListener('change', () => { s.data = inData.value; });

  async function salva() {
    const importo = leggiImporto(s.importo);
    if (!(importo > 0)) { toast('Inserisci un importo valido', 'errore'); inImporto.focus(); return; }
    if (s.tipo !== 'Prelievo' && !s.categoria) { toast('Scegli una categoria', 'errore'); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s.data)) { toast('Inserisci la data', 'errore'); return; }

    s.salvataggio = true;
    aggiorna();
    try {
      const risultato = await chiama('conti.aggiungiMovimento', {
        id: s.id,
        data: s.data,
        direzione: s.direzione,
        importo,
        categoria: s.tipo === 'Prelievo' ? '' : s.categoria,
        tipo: s.tipo,
        fondo: s.fondo,
        descrizione: s.descrizione.trim(),
        fonte: s.fonte,
      });
      cache.scrivi('riepilogo', risultato.riepilogo);
      toast(`${s.direzione} di ${euro(importo, { decimali: importo % 1 !== 0 })} salvata`);
      chiudi('/home');
    } catch (e) {
      s.salvataggio = false;
      aggiorna();
      toast(e.tipo === 'rete' ? 'Nessuna rete: movimento NON salvato, riprova' : e.message, 'errore');
    }
  }

  aggiorna();
  inImporto.focus();
}
