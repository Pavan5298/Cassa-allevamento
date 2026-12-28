// Nuovo movimento e Modifica movimento: schermata a tutto schermo con importo grande,
// categorie e tipo a chip, foto della fattura.
// Con il parametro ?id=… modifica un movimento esistente; ?da=… indica dove tornare.

import { chiama, nuovoId } from '../../core/api.js';
import * as cache from '../../core/cache.js';
import { html, icona, monta, toast, vibra } from '../../core/ui.js';
import { chiudi } from '../../core/router.js';
import { leggiImporto, oggiIso, euro, dataBreve } from '../../core/formato.js';
import { comprimiFoto } from '../../core/immagini.js';

const TIPI = [
  { valore: 'Ordinaria', etichetta: 'Ordinaria', aiuto: 'Spesa o incasso di gestione: entra nel margine.' },
  { valore: 'Investimento', etichetta: 'Investimento', aiuto: 'Muove la cassa ma non entra nel margine del ciclo (es. mangiatoie nuove).' },
  { valore: 'Prelievo', etichetta: 'Prelievo', aiuto: 'Soldi presi dal titolare: esce dalla cassa, non entra nel margine.' },
];

/** Cerca il movimento nei dati salvati sul telefono, altrimenti lo chiede allo script. */
async function trovaMovimento(id) {
  const daCache = cache.leggi('movimenti')?.dati?.movimenti?.find((m) => m.id === id)
    || cache.leggi('riepilogo')?.dati?.ultimi?.find((m) => m.id === id);
  if (daCache) return daCache;
  const dati = await chiama('conti.movimenti');
  cache.scrivi('movimenti', dati);
  const m = dati.movimenti.find((x) => x.id === id);
  if (!m) throw new Error('Movimento non trovato: forse è stato eliminato');
  return m;
}

export async function mostra(el, parametri = {}) {
  const modifica = Boolean(parametri.id);
  const ritorno = parametri.da || (modifica ? '/movimenti' : '/home');
  const titolo = modifica ? 'Modifica movimento' : 'Nuovo movimento';

  let config = cache.leggi('riepilogo')?.dati?.config;
  let originale = null;
  try {
    if (!config) {
      monta(el, html`<div class="stato-dati">Caricamento…</div>`);
      const dati = await chiama('conti.riepilogo');
      cache.scrivi('riepilogo', dati);
      config = dati.config;
    }
    if (modifica) originale = await trovaMovimento(parametri.id);
  } catch (e) {
    monta(el, html`
      <div class="testata-modale">
        <button class="btn-icona piatto" data-chiudi aria-label="Chiudi">${icona('chiudi')}</button>
        <h1>${titolo}</h1>
      </div>
      <div class="card segnaposto">${icona('nuvola')}<h2>Dati non disponibili</h2><p>${e.message}</p></div>`);
    el.querySelector('[data-chiudi]').addEventListener('click', () => chiudi(ritorno));
    return;
  }

  const daBanca = originale?.fonte === 'Banca';
  const s = originale
    ? {
      id: originale.id,
      direzione: originale.direzione,
      importo: String(originale.importo).replace('.', ','),
      categoria: originale.categoria,
      tipo: originale.tipo,
      fondo: originale.fondo || '',
      fonte: originale.fonte === 'Contanti' ? 'Contanti' : 'Manuale',
      descrizione: originale.descrizione || '',
      data: originale.data,
      linkFattura: originale.linkFattura || '',
    }
    : {
      id: nuovoId(), direzione: 'Uscita', importo: '', categoria: '', tipo: 'Ordinaria', fondo: '',
      fonte: 'Manuale', descrizione: '', data: oggiIso(), linkFattura: '',
    };
  s.foto = null;            // nuova foto scelta: { base64, mime, anteprima }
  s.rimuoviFattura = false;
  s.salvataggio = false;
  s.preparazioneFoto = false;

  // un movimento può fare riferimento a una categoria poi eliminata: la mostriamo comunque
  const categorie = [...config.categorie];
  if (originale?.categoria && !categorie.some((c) => c.nome === originale.categoria && c.direzione === originale.direzione)) {
    categorie.push({ nome: originale.categoria, direzione: originale.direzione });
  }

  monta(el, html`
    <div class="testata-modale">
      <button class="btn-icona piatto" data-chiudi aria-label="Chiudi">${icona('chiudi')}</button>
      <h1>${titolo}</h1>
    </div>

    ${daBanca ? html`<div class="avviso info">${icona('importa')}<span>Importato dalla banca. Puoi cambiare categoria, tipo e descrizione; se cambi importo o data, la cassa non corrisponderà più all'estratto conto.</span></div>` : ''}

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

    ${daBanca ? '' : html`
    <div class="gruppo">
      <span class="etichetta">Pagamento</span>
      <div class="chips" data-chips="fonte">
        <button type="button" class="chip" data-valore="Manuale">Conto</button>
        <button type="button" class="chip" data-valore="Contanti">Contanti</button>
      </div>
    </div>`}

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

    <div class="gruppo">
      <span class="etichetta">Fattura</span>
      <div data-fattura></div>
      <input type="file" accept="image/*" class="sr-only" data-file-foto tabindex="-1">
    </div>

    ${modifica ? html`<div class="gruppo"><button type="button" class="btn-testo pericolo" style="width:100%" data-elimina>${icona('cestino')} Elimina movimento</button></div>` : ''}

    <div class="barra-salva">
      <button type="button" class="btn btn-primario" data-salva>${icona('ok')}<span>Salva</span></button>
    </div>`);

  const $ = (q) => el.querySelector(q);
  const inImporto = $('#importo');
  const inDescr = $('#descrizione');
  const inData = $('#data');
  inImporto.value = s.importo;
  inDescr.value = s.descrizione;
  inData.value = s.data;

  function chips(nome, voci) {
    const box = el.querySelector(`[data-chips="${nome}"]`);
    monta(box, html`${voci.map((v) => html`
      <button type="button" class="chip" data-valore="${v.valore}" aria-pressed="${String(s[nome] === v.valore)}">
        ${v.colore ? html`<span class="pallino" style="background:${v.colore}"></span>` : ''}${v.etichetta}
      </button>`)}`);
  }

  function disegnaFattura() {
    const box = $('[data-fattura]');
    if (s.foto) {
      monta(box, html`
        <div class="fattura-anteprima">
          <img src="${s.foto.anteprima}" alt="Anteprima della fattura">
          <div><p class="piccolo">Foto pronta: verrà salvata su Drive insieme al movimento.</p>
            <button type="button" class="btn-testo pericolo" data-foto="togli">Togli foto</button></div>
        </div>`);
    } else if (s.linkFattura && !s.rimuoviFattura) {
      monta(box, html`
        <div class="chips">
          <a class="chip" href="${s.linkFattura}" target="_blank" rel="noopener">${icona('documento')} Vedi fattura</a>
          <button type="button" class="chip" data-foto="scegli">${icona('fotocamera')} Sostituisci</button>
          <button type="button" class="chip" data-foto="rimuovi">Scollega</button>
        </div>`);
    } else {
      monta(box, html`
        <button type="button" class="btn btn-secondario" data-foto="scegli" ${s.preparazioneFoto ? 'disabled' : ''}>
          ${icona('fotocamera')}<span>${s.preparazioneFoto ? 'Preparazione foto…' : 'Foto fattura'}</span>
        </button>
        ${s.rimuoviFattura ? html`<p class="aiuto">La foto verrà scollegata dal movimento (il file resta su Drive).</p>` : ''}`);
    }
  }

  function aggiorna() {
    const uscita = s.direzione === 'Uscita';
    const prelievo = s.tipo === 'Prelievo';
    const classe = uscita ? 'uscita' : 'entrata';

    el.querySelectorAll('[data-direzione]').forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.direzione === s.direzione)));
    $('[data-importo-box]').className = 'importo-grande ' + classe;

    const cat = categorie.filter((c) => c.direzione === s.direzione);
    if (!cat.some((c) => c.nome === s.categoria)) s.categoria = '';
    chips('categoria', cat.map((c) => ({ valore: c.nome, etichetta: c.nome })));
    $('[data-chips="categoria"]').className = 'chips ' + classe;
    $('[data-sezione="categoria"]').hidden = prelievo;

    const tipi = TIPI.filter((t) => uscita || t.valore !== 'Prelievo');
    chips('tipo', tipi);
    $('[data-aiuto-tipo]').textContent = TIPI.find((t) => t.valore === s.tipo).aiuto;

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
    btn.disabled = s.salvataggio || s.preparazioneFoto;
    btn.querySelector('span').textContent = s.salvataggio ? (s.foto ? 'Invio foto e salvataggio…' : 'Salvataggio…') : 'Salva';
    disegnaFattura();
  }

  el.addEventListener('click', async (ev) => {
    const t = ev.target.closest('button');
    if (!t) return;
    if (t.matches('[data-chiudi]')) return chiudi(ritorno);
    if (t.matches('[data-salva]')) return salva();
    if (t.matches('[data-elimina]')) return elimina();
    if (t.dataset.foto === 'scegli') return $('[data-file-foto]').click();
    if (t.dataset.foto === 'togli') { s.foto = null; return aggiorna(); }
    if (t.dataset.foto === 'rimuovi') { s.rimuoviFattura = true; return aggiorna(); }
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

  $('[data-file-foto]').addEventListener('change', async (ev) => {
    const f = ev.target.files[0];
    ev.target.value = '';
    if (!f) return;
    s.preparazioneFoto = true;
    aggiorna();
    try {
      s.foto = await comprimiFoto(f);
      s.rimuoviFattura = false;
    } catch (e) {
      toast(e.message, 'errore');
    }
    s.preparazioneFoto = false;
    aggiorna();
  });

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
    const payload = {
      id: s.id,
      data: s.data,
      direzione: s.direzione,
      importo,
      categoria: s.tipo === 'Prelievo' ? '' : s.categoria,
      tipo: s.tipo,
      fondo: s.fondo,
      descrizione: s.descrizione.trim(),
      fonte: s.fonte,
      foto: s.foto ? { base64: s.foto.base64, mime: s.foto.mime } : undefined,
      rimuoviFattura: s.rimuoviFattura,
    };
    try {
      const risultato = await chiama(modifica ? 'conti.modificaMovimento' : 'conti.aggiungiMovimento', payload,
        { timeout: s.foto ? 90000 : 25000 });
      cache.scrivi('riepilogo', risultato.riepilogo);
      cache.elimina('movimenti');
      cache.elimina('grafici');
      cache.elimina('ciclo');
      toast(modifica ? 'Movimento aggiornato' : `${s.direzione} di ${euro(importo, { decimali: importo % 1 !== 0 })} salvata`);
      chiudi(ritorno);
    } catch (e) {
      s.salvataggio = false;
      aggiorna();
      toast(e.tipo === 'rete' ? 'Nessuna rete: movimento NON salvato, riprova' : e.message, 'errore');
    }
  }

  async function elimina() {
    const descr = `${s.direzione.toLowerCase()} di ${euro(originale.importo, { decimali: originale.importo % 1 !== 0 })} del ${dataBreve(originale.data)}`;
    if (!confirm(`Eliminare l'${descr}?${daBanca ? '\nSe reimporti lo stesso estratto conto, tornerà come nuovo.' : ''}`)) return;
    s.salvataggio = true;
    aggiorna();
    try {
      const r = await chiama('conti.eliminaMovimento', { id: s.id });
      cache.scrivi('riepilogo', r.riepilogo);
      cache.elimina('movimenti');
      cache.elimina('grafici');
      cache.elimina('ciclo');
      toast('Movimento eliminato');
      chiudi(ritorno);
    } catch (e) {
      s.salvataggio = false;
      aggiorna();
      toast(e.message, 'errore');
    }
  }

  aggiorna();
  if (!modifica) inImporto.focus();
}
