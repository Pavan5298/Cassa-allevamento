// Impostazioni: collegamento allo script e tutti i parametri di base
// (saldo iniziale, soglia, ciclo, fondi, categorie). I parametri stanno nel Google Sheet.

import { chiama, configurazione, configurato, salvaConfigurazione, salvaRuolo, ruolo, urlValido } from '../../core/api.js';
import * as cache from '../../core/cache.js';
import { html, grezzo, icona, monta, toast } from '../../core/ui.js';
import { chiudi } from '../../core/router.js';
import { leggiImporto, euro } from '../../core/formato.js';

const COLORI = ['#2E6B4E', '#3E7CB1', '#A65410', '#7A5BA6', '#B8913A', '#5B665F'];
const VERSIONE_APP = 'Fase 3';

// numero → testo per i campi ("1800", "12,5")
const testoNum = (n) => (n === null || n === undefined || n === '' ? '' : String(n).replace('.', ','));

export async function mostra(el, parametri) {
  const conn = configurazione();
  let dati = null;          // parametri letti dallo script
  let stato = configurato() ? 'caricamento' : 'nonconfigurato';
  let erroreCaricamento = parametri.errore || '';
  let sporco = false;
  let salvataggio = false;
  const aperte = new Set(configurato() ? [] : ['collegamento']);

  // ---------- Viste ----------

  const sezione = (id, titolo, riassunto, corpo) => html`
    <details class="sezione" data-sezione="${id}" ${aperte.has(id) ? 'open' : ''}>
      <summary><span>${titolo}</span><span class="riassunto">${riassunto}</span>${icona('avanti')}</summary>
      <div class="corpo">${corpo}</div>
    </details>`;

  const campo = (etichetta, attr, valore, extra = '') =>
    html`<label class="campo-etichettato"><span>${etichetta}</span>${input(attr, valore, extra)}</label>`;

  // attr ed extra sono attributi scritti nel codice (mai dati dell'utente): inseriti così come sono
  function input(attr, valore, extra) {
    return html`<input class="campo" ${grezzo(attr)} value="${valore ?? ''}" ${grezzo(extra)} autocomplete="off">`;
  }

  function vistaCollegamento() {
    return sezione('collegamento', 'Collegamento', configurato() ? 'Configurato' : 'Da fare', html`
      <label class="campo-etichettato"><span>Indirizzo dello script (URL della web app)</span>
        <input class="campo" id="url" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false"
          placeholder="https://script.google.com/macros/s/…/exec" value="${conn.url}">
      </label>
      <label class="campo-etichettato"><span>Token</span>
        <span class="campo-icona">
          <input class="campo" id="token" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" value="${conn.token}">
          <button type="button" class="btn-icona piatto" data-azione="mostra-token" aria-label="Mostra token">${icona('occhio')}</button>
        </span>
      </label>
      <p class="aiuto">Indirizzo e token restano solo su questo telefono. Li trovi seguendo il README.</p>
      <div style="margin-top:12px"><button type="button" class="btn btn-secondario" data-azione="prova">Salva e prova collegamento</button></div>`);
  }

  function vistaParametri() {
    if (stato === 'nonconfigurato') return '';
    if (stato === 'caricamento') return html`<div class="stato-dati">Caricamento parametri…</div>`;
    if (stato === 'errore') {
      return html`<div class="avviso">${icona('avviso')}<span>Parametri non caricati: ${erroreCaricamento}</span>
        <button type="button" class="btn-testo" data-azione="ricarica">Riprova</button></div>`;
    }
    const i = dati.impostazioni;
    const c = dati.ciclo;
    const uscite = dati.categorie.map((x, n) => ({ ...x, n })).filter((x) => x.direzione === 'Uscita');
    const entrate = dati.categorie.map((x, n) => ({ ...x, n })).filter((x) => x.direzione === 'Entrata');
    const totBudgetU = uscite.reduce((s, x) => s + (leggiImporto(x.budgetMensile) || 0), 0);
    const totBudgetE = entrate.reduce((s, x) => s + (leggiImporto(x.budgetMensile) || 0), 0);
    const totRate = dati.fondi.filter((f) => f.attivo).reduce((s, f) => s + (leggiImporto(f.rataMensile) || 0), 0);

    return html`
      ${sezione('cassa', 'Cassa e margine', `${euro(leggiImporto(i.saldoIniziale))} · soglia ${i.sogliaMarginePct}%`, html`
        <div class="riga-campi">
          ${campo('Saldo iniziale (€)', 'data-imp="saldoIniziale"', testoNum(i.saldoIniziale), 'inputmode="decimal"')}
          ${campo('Alla data', 'data-imp="dataSaldoIniziale"', i.dataSaldoIniziale, 'type="date"')}
        </div>
        ${campo('Soglia margine mensile (%)', 'data-imp="sogliaMarginePct"', testoNum(i.sogliaMarginePct), 'inputmode="decimal"')}
        <p class="aiuto">Sotto questa percentuale di margine la Home mostra un avviso.</p>
        ${campo('Parole chiave dei prelievi (import estratto conto)', 'data-imp="paroleChiavePrelievo"', i.paroleChiavePrelievo, 'placeholder="es. plurifonds, fondo pensione"')}
        <p class="aiuto">Le uscite che contengono una di queste parole vengono proposte come Prelievo.</p>
        ${campo('Avviso entrate mancanti dopo il giorno', 'data-imp="giornoAvvisoEntrate"', testoNum(i.giornoAvvisoEntrate), 'inputmode="numeric"')}
        <p class="aiuto">Passato questo giorno del mese, la Home avvisa se un'entrata a budget (es. la soccida) non è ancora registrata. 0 = nessun avviso.</p>`)}

      ${c ? sezione('ciclo', 'Ciclo attivo', c.nome, html`
        ${campo('Nome', 'data-ciclo="nome"', c.nome)}
        <div class="riga-campi">
          ${campo('Inizio', 'data-ciclo="inizio"', c.inizio, 'type="date"')}
          ${campo('Capi', 'data-ciclo="capi"', testoNum(c.capi), 'inputmode="numeric"')}
        </div>
        <div class="riga-campi">
          ${campo('Fine produzione', 'data-ciclo="fineProduzione"', c.fineProduzione, 'type="date"')}
          ${campo('Fine vuoto', 'data-ciclo="fineVuoto"', c.fineVuoto, 'type="date"')}
        </div>
        <div class="riga-campi">
          ${campo('Mesi di produzione', 'data-ciclo="mesiProduzione"', testoNum(c.mesiProduzione), 'inputmode="numeric"')}
          ${campo('Costo fine ciclo (€)', 'data-ciclo="costoFineCiclo"', testoNum(c.costoFineCiclo), 'inputmode="decimal"')}
        </div>
        <p class="aiuto">Il costo di fine ciclo è il previsto per i lavori nel vuoto (serve al confronto budget/reale).</p>`) : ''}

      ${sezione('fondi', 'Salvadanai', `${dati.fondi.length} · ${euro(totRate)}/mese`, html`
        ${dati.fondi.map((f, n) => html`
          <div class="voce-modificabile">
            ${campo('Nome', `data-fondo="${n}" data-campo="nome"`, f.nome)}
            <div class="riga-campi">
              ${campo('Obiettivo (€)', `data-fondo="${n}" data-campo="obiettivo"`, testoNum(f.obiettivo), 'inputmode="decimal"')}
              ${campo('Rata mensile (€)', `data-fondo="${n}" data-campo="rataMensile"`, testoNum(f.rataMensile), 'inputmode="decimal"')}
            </div>
            ${campo('Accantona dal mese', `data-fondo="${n}" data-campo="inizio"`, (f.inizio || '').slice(0, 7), 'type="month"')}
            <div class="campo-etichettato" style="margin-top:12px"><span>Colore</span>
              <div class="colori">${COLORI.map((col) => html`
                <button type="button" data-azione="colore" data-fondo="${n}" data-colore="${col}" style="background:${col}"
                  aria-pressed="${String(f.colore === col)}" aria-label="Colore ${col}"></button>`)}</div>
            </div>
            <div class="piede">
              <label class="interruttore"><input type="checkbox" data-fondo="${n}" data-campo="attivo" ${f.attivo ? 'checked' : ''}> Attivo</label>
              <button type="button" class="btn-testo pericolo" data-azione="elimina-fondo" data-fondo="${n}">Elimina</button>
            </div>
          </div>`)}
        <p class="aiuto">Ogni mese il fondo accantona da solo la rata, fino all'obiettivo. Un fondo in pausa conta zero e i suoi soldi tornano liberi. Cambiare rata o mese di inizio ricalcola anche i mesi passati.</p>
        <div style="margin-top:12px"><button type="button" class="btn btn-secondario" data-azione="aggiungi-fondo">${icona('piu')} Aggiungi fondo</button></div>`)}

      ${vistaPrevisioni()}

      ${sezione('uscite', 'Categorie di uscita', `${uscite.length} · budget ${euro(totBudgetU)}/mese`, vistaCategorie(uscite, 'Uscita'))}
      ${sezione('entrate', 'Categorie di entrata', `${entrate.length} · budget ${euro(totBudgetE)}/mese`, vistaCategorie(entrate, 'Entrata'))}

      <div class="barra-salva">
        <button type="button" class="btn btn-primario" data-azione="salva" ${salvataggio ? 'disabled' : ''}>
          ${icona('ok')}<span>${salvataggio ? 'Salvataggio…' : 'Salva impostazioni'}</span>
        </button>
      </div>`;
  }

  function vistaPrevisioni() {
    const lista = dati.previsioni || [];
    const totE = lista.filter((p) => p.direzione === 'Entrata').reduce((s, p) => s + (leggiImporto(p.importo) || 0), 0);
    const totU = lista.filter((p) => p.direzione === 'Uscita').reduce((s, p) => s + (leggiImporto(p.importo) || 0), 0);
    return sezione('previsioni', 'Previsioni una tantum', lista.length ? [totE ? `+${euro(totE)}` : '', totU ? `−${euro(totU)}` : ''].filter(Boolean).join(' · ') || `${lista.length}` : 'nessuna', html`
      <p class="aiuto" style="margin-top:0">Entrate e uscite che non arrivano ogni mese (pollina, contributi, assicurazione annuale…). Si sommano al budget del mese indicato nei Grafici.</p>
      ${lista.map((p, n) => {
        const cat = dati.categorie.filter((c) => c.direzione === p.direzione && c.nome);
        return html`
        <div class="voce-modificabile">
          <div class="riga-campi">
            ${campo('Mese', `data-prev="${n}" data-campo="mese"`, (p.mese || '').slice(0, 7), 'type="month"')}
            ${campo('Importo (€)', `data-prev="${n}" data-campo="importo"`, testoNum(p.importo), 'inputmode="decimal"')}
          </div>
          <div class="riga-campi">
            <label class="campo-etichettato"><span>Tipo</span>
              <select class="campo" data-prev="${n}" data-campo="direzione">
                <option value="Entrata" ${p.direzione === 'Entrata' ? 'selected' : ''}>Entrata</option>
                <option value="Uscita" ${p.direzione === 'Uscita' ? 'selected' : ''}>Uscita</option>
              </select></label>
            <label class="campo-etichettato"><span>Categoria</span>
              <select class="campo" data-prev="${n}" data-campo="categoria">
                ${cat.some((c) => c.nome === p.categoria) ? '' : html`<option value="" selected>Scegli…</option>`}
                ${cat.map((c) => html`<option value="${c.nome}" ${c.nome === p.categoria ? 'selected' : ''}>${c.nome}</option>`)}
              </select></label>
          </div>
          ${campo('Nota', `data-prev="${n}" data-campo="nota"`, p.nota, 'placeholder="es. vendita pollina capannone 2"')}
          <div class="piede"><span></span>
            <button type="button" class="btn-testo pericolo" data-azione="elimina-prev" data-prev="${n}">Elimina</button>
          </div>
        </div>`;
      })}
      <div style="margin-top:12px"><button type="button" class="btn btn-secondario" data-azione="aggiungi-prev">${icona('piu')} Aggiungi previsione</button></div>`);
  }

  function vistaCategorie(lista, direzione) {
    return html`
      ${lista.map((x) => html`
        <div class="voce-modificabile">
          ${campo('Nome', `data-cat="${x.n}" data-campo="nome"`, x.nome)}
          <div class="riga-campi">
            ${campo('Budget mensile (€)', `data-cat="${x.n}" data-campo="budgetMensile"`, testoNum(x.budgetMensile), 'inputmode="decimal"')}
            ${campo('Nel vuoto (€/mese)', `data-cat="${x.n}" data-campo="budgetVuoto"`, testoNum(x.budgetVuoto), 'inputmode="decimal"')}
          </div>
          ${campo('Parole chiave (import estratto conto)', `data-cat="${x.n}" data-campo="paroleChiave"`, x.paroleChiave, 'placeholder="es. enel, luce"')}
          <div class="piede"><span></span>
            <button type="button" class="btn-testo pericolo" data-azione="elimina-cat" data-cat="${x.n}">Elimina</button>
          </div>
        </div>`)}
      <p class="aiuto">Rinominando una categoria si aggiornano anche i movimenti già registrati.</p>
      <div style="margin-top:12px"><button type="button" class="btn btn-secondario" data-azione="aggiungi-cat" data-direzione="${direzione}">${icona('piu')} Aggiungi categoria</button></div>`;
  }

  function disegna() {
    const y = window.scrollY;
    monta(el, html`
      <div class="testata-modale">
        <button type="button" class="btn-icona piatto" data-azione="chiudi" aria-label="Indietro">${icona('indietro')}</button>
        <h1>Impostazioni</h1>
      </div>
      ${parametri.primo && !configurato() ? html`<div class="avviso info">${icona('ok')}<span>Primo avvio: inserisci l'indirizzo dello script e il token. I passaggi sono nel README.</span></div>` : ''}
      ${parametri.errore && stato !== 'pronto' ? html`<div class="avviso">${icona('avviso')}<span>${parametri.errore}</span></div>` : ''}
      ${vistaCollegamento()}
      ${vistaParametri()}
      ${sezione('telefono', 'Questo telefono', VERSIONE_APP, html`
        <p class="aiuto" style="margin-top:0">Cancella i dati salvati sul telefono per la visualizzazione rapida (non tocca il Google Sheet, né indirizzo e token).</p>
        <div style="margin-top:12px"><button type="button" class="btn btn-secondario" data-azione="svuota">Svuota dati salvati</button></div>`)}
    `);
    window.scrollTo(0, y);
  }

  // ---------- Dati ----------

  async function carica() {
    stato = 'caricamento';
    disegna();
    try {
      dati = await chiama('impostazioni.leggi');
      stato = 'pronto';
      sporco = false;
    } catch (e) {
      stato = 'errore';
      erroreCaricamento = e.message;
      if (e.tipo === 'auth') aperte.add('collegamento');
    }
    disegna();
  }

  async function provaCollegamento() {
    const url = el.querySelector('#url').value.trim();
    const token = el.querySelector('#token').value.trim();
    if (!urlValido(url)) { toast('L’indirizzo deve essere del tipo https://script.google.com/macros/s/…/exec', 'errore'); return; }
    if (token.length < 12) { toast('Il token deve avere almeno 12 caratteri', 'errore'); return; }
    const btn = el.querySelector('[data-azione="prova"]');
    btn.disabled = true; btn.textContent = 'Verifica in corso…';
    try {
      const r = await chiama('sistema.ping', {}, { config: { url, token } });
      const ruoloPrima = ruolo();
      salvaConfigurazione({ url, token });
      salvaRuolo(r.ruolo);
      conn.url = url; conn.token = token;
      cache.svuota();
      toast(`Collegato come ${r.utente}`);
      if (r.ruolo !== ruoloPrima) { location.reload(); return; }
      parametri.errore = '';
      aperte.delete('collegamento');
      carica();
    } catch (e) {
      toast(e.message, 'errore');
      btn.disabled = false; btn.textContent = 'Salva e prova collegamento';
    }
  }

  async function salva() {
    // conversione e controlli minimi; i controlli completi li fa lo script
    const num = (v, nome) => {
      const n = leggiImporto(v);
      if (isNaN(n)) throw new Error(`Valore non valido: ${nome}`);
      return n;
    };
    let payload;
    try {
      const i = dati.impostazioni;
      payload = {
        impostazioni: {
          saldoIniziale: num(i.saldoIniziale, 'saldo iniziale'),
          dataSaldoIniziale: i.dataSaldoIniziale,
          sogliaMarginePct: num(i.sogliaMarginePct, 'soglia margine'),
          paroleChiavePrelievo: i.paroleChiavePrelievo ?? '',
          giornoAvvisoEntrate: num(i.giornoAvvisoEntrate ?? 0, 'giorno avviso entrate'),
        },
        previsioni: (dati.previsioni || []).map((p, n) => {
          if (!/^\d{4}-\d{2}/.test(p.mese || '')) throw new Error(`Manca il mese nella previsione ${n + 1}`);
          if (!p.categoria) throw new Error(`Scegli la categoria nella previsione ${n + 1}`);
          return { ...p, mese: p.mese.slice(0, 7) + '-01', importo: num(p.importo, `importo della previsione ${n + 1}`) };
        }),
        ciclo: dati.ciclo ? {
          ...dati.ciclo,
          capi: num(dati.ciclo.capi, 'capi'),
          mesiProduzione: num(dati.ciclo.mesiProduzione, 'mesi di produzione'),
          costoFineCiclo: num(dati.ciclo.costoFineCiclo || 0, 'costo fine ciclo'),
          nomeOriginale: dati.ciclo.nomeOriginale ?? dati.ciclo.nome,
        } : undefined,
        fondi: dati.fondi.map((f) => ({
          ...f,
          obiettivo: num(f.obiettivo, `obiettivo di ${f.nome || 'un fondo'}`),
          rataMensile: num(f.rataMensile, `rata di ${f.nome || 'un fondo'}`),
          inizio: f.inizio && f.inizio.length === 7 ? f.inizio + '-01' : f.inizio,
        })),
        categorie: dati.categorie.map((c) => ({
          ...c,
          budgetMensile: num(c.budgetMensile || 0, `budget di ${c.nome || 'una categoria'}`),
          budgetVuoto: num(c.budgetVuoto || 0, `budget nel vuoto di ${c.nome || 'una categoria'}`),
        })),
      };
    } catch (e) {
      toast(e.message, 'errore');
      return;
    }

    salvataggio = true;
    disegna();
    try {
      const r = await chiama('impostazioni.salva', payload);
      dati = r.impostazioni;
      sporco = false;
      toast(r.movimentiAggiornati ? `Salvato · ${r.movimentiAggiornati} movimenti aggiornati` : 'Impostazioni salvate');
      // aggiorna la Home in background
      ['movimenti', 'grafici', 'ciclo'].forEach(cache.elimina);
      chiama('conti.riepilogo').then((d) => cache.scrivi('riepilogo', d)).catch(() => {});
    } catch (e) {
      toast(e.message, 'errore');
    }
    salvataggio = false;
    disegna();
  }

  // ---------- Eventi ----------

  el.addEventListener('toggle', (ev) => {
    const d = ev.target.closest?.('details[data-sezione]');
    if (!d) return;
    if (d.open) aperte.add(d.dataset.sezione); else aperte.delete(d.dataset.sezione);
  }, true);

  el.addEventListener('input', (ev) => {
    const t = ev.target;
    if (!dati) return;
    const valore = t.type === 'checkbox' ? t.checked : t.value;
    if (t.dataset.imp) dati.impostazioni[t.dataset.imp] = valore;
    else if (t.dataset.ciclo) {
      if (dati.ciclo.nomeOriginale === undefined) dati.ciclo.nomeOriginale = dati.ciclo.nome;
      dati.ciclo[t.dataset.ciclo] = valore;
    } else if (t.dataset.fondo) {
      const f = dati.fondi[t.dataset.fondo];
      if (t.dataset.campo === 'nome' && f.nomeOriginale === undefined) f.nomeOriginale = f.nome;
      f[t.dataset.campo] = valore;
    } else if (t.dataset.prev) {
      dati.previsioni[t.dataset.prev][t.dataset.campo] = valore;
    } else if (t.dataset.cat) {
      const c = dati.categorie[t.dataset.cat];
      if (t.dataset.campo === 'nome' && c.nomeOriginale === undefined) c.nomeOriginale = c.nome;
      c[t.dataset.campo] = valore;
    } else return;
    sporco = true;
  });
  el.addEventListener('change', (ev) => {
    if (ev.target.type === 'checkbox') ev.target.dispatchEvent(new Event('input', { bubbles: true }));
    // cambiando Entrata/Uscita di una previsione cambia l'elenco delle categorie
    if (ev.target.dataset.prev && ev.target.dataset.campo === 'direzione') {
      const p = dati.previsioni[ev.target.dataset.prev];
      p.direzione = ev.target.value;
      p.categoria = '';
      sporco = true;
      disegna();
    }
  });

  el.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-azione]');
    if (!b) return;
    const a = b.dataset.azione;
    if (a === 'chiudi') {
      if (sporco && !confirm('Ci sono modifiche non salvate. Uscire lo stesso?')) return;
      return chiudi('/home');
    }
    if (a === 'mostra-token') {
      const t = el.querySelector('#token');
      t.type = t.type === 'password' ? 'text' : 'password';
      return;
    }
    if (a === 'prova') return provaCollegamento();
    if (a === 'ricarica') return carica();
    if (a === 'salva') return salva();
    if (a === 'svuota') { cache.svuota(); toast('Dati sul telefono cancellati'); return; }
    if (a === 'colore') {
      dati.fondi[b.dataset.fondo].colore = b.dataset.colore;
      sporco = true;
      return disegna();
    }
    if (a === 'aggiungi-fondo') {
      const oggi = new Date();
      dati.fondi.push({
        nome: '', obiettivo: '', rataMensile: '', attivo: true,
        inizio: `${oggi.getFullYear()}-${String(oggi.getMonth() + 1).padStart(2, '0')}-01`,
        colore: COLORI[dati.fondi.length % COLORI.length],
      });
      sporco = true;
      return disegna();
    }
    if (a === 'elimina-fondo') {
      const f = dati.fondi[b.dataset.fondo];
      if (!confirm(`Eliminare il fondo "${f.nome || 'senza nome'}"? I soldi accantonati tornano nella cassa libera.`)) return;
      dati.fondi.splice(Number(b.dataset.fondo), 1);
      sporco = true;
      return disegna();
    }
    if (a === 'aggiungi-prev') {
      const d = new Date();
      dati.previsioni = dati.previsioni || [];
      dati.previsioni.push({ mese: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, direzione: 'Entrata', categoria: '', importo: '', nota: '' });
      aperte.add('previsioni');
      sporco = true;
      return disegna();
    }
    if (a === 'elimina-prev') {
      dati.previsioni.splice(Number(b.dataset.prev), 1);
      sporco = true;
      return disegna();
    }
    if (a === 'aggiungi-cat') {
      dati.categorie.push({ nome: '', direzione: b.dataset.direzione, budgetMensile: 0, budgetVuoto: 0, paroleChiave: '' });
      sporco = true;
      return disegna();
    }
    if (a === 'elimina-cat') {
      const c = dati.categorie[b.dataset.cat];
      if (!confirm(`Eliminare la categoria "${c.nome || 'senza nome'}"? I movimenti già registrati la mantengono.`)) return;
      dati.categorie.splice(Number(b.dataset.cat), 1);
      sporco = true;
      return disegna();
    }
  });

  if (stato === 'caricamento') carica(); else disegna();
}
