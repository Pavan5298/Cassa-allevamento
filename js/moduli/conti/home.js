// Home: cassa, mese corrente, salvadanai, ultimi movimenti.
// Mostra subito gli ultimi dati salvati sul telefono, poi li aggiorna dallo script.

import { chiama } from '../../core/api.js';
import * as cache from '../../core/cache.js';
import { html, grezzo, icona, monta } from '../../core/ui.js';
import { vai } from '../../core/router.js';
import { euro, euroAuto, percentuale, nomeMese, meseBreve, dataBreve, quando } from '../../core/formato.js';

export async function mostra(el) {
  let attivo = true;
  let stato = { aggiornando: true, errore: null };

  const disegna = () => {
    if (!attivo) return;
    const salvato = cache.leggi('riepilogo');
    monta(el, salvato ? vista(salvato.dati, { ...stato, salvatoIl: salvato.salvatoIl }) : scheletro(stato));
  };

  const aggiorna = async () => {
    stato = { aggiornando: true, errore: null };
    disegna();
    try {
      const dati = await chiama('conti.riepilogo');
      cache.scrivi('riepilogo', dati);
      stato = { aggiornando: false, errore: null };
    } catch (e) {
      stato = { aggiornando: false, errore: e };
      if (e.tipo === 'auth' || e.tipo === 'config') {
        vai('/impostazioni?errore=' + encodeURIComponent(e.message));
        return;
      }
    }
    disegna();
  };

  el.addEventListener('click', (ev) => {
    const voce = ev.target.closest('[data-id]');
    if (voce) { vai(`/modifica?id=${encodeURIComponent(voce.dataset.id)}&da=%2Fhome`); return; }
    const b = ev.target.closest('[data-azione]');
    if (!b) return;
    if (b.dataset.azione === 'aggiorna') aggiorna();
    if (b.dataset.azione === 'impostazioni') vai('/impostazioni');
    if (b.dataset.azione === 'nuovo') vai('/nuovo');
    if (b.dataset.azione === 'importa') vai('/importa');
    if (b.dataset.azione === 'movimenti') vai('/movimenti');
  });

  // Quando si riapre l'app dal multitasking, i dati si aggiornano da soli
  const allaVisibilita = () => { if (document.visibilityState === 'visible') aggiorna(); };
  document.addEventListener('visibilitychange', allaVisibilita);

  // Se i dati sono appena arrivati (es. dopo un salvataggio) non serve richiederli di nuovo
  const recenti = cache.leggi('riepilogo');
  if (recenti && Date.now() - recenti.salvatoIl < 15000) { stato = { aggiornando: false, errore: null }; disegna(); }
  else aggiorna();

  return () => {
    attivo = false;
    document.removeEventListener('visibilitychange', allaVisibilita);
  };
}

// ---------- Viste ----------

function testata(d) {
  const c = d?.ciclo;
  let sopra = '';
  if (c) {
    if (c.fase === 'produzione') sopra = `${c.nome} · mese ${c.mese} di ${c.mesiProduzione}`;
    else if (c.fase === 'vuoto') sopra = `${c.nome} · vuoto, mese ${c.mese} di ${c.mesiVuoto}`;
    else if (c.fase === 'prima') sopra = `${c.nome} · non ancora iniziato`;
    else sopra = `${c.nome} · concluso`;
  }
  return html`
    <header class="testata">
      <div>
        <div class="sopra">${sopra || ' '}</div>
        <h1>Cassa allevamento</h1>
        <div class="sotto">${d ? nomeMese(d.mese) : ''}</div>
      </div>
      <button class="btn-icona" data-azione="impostazioni" aria-label="Impostazioni">${icona('impostazioni')}</button>
    </header>`;
}

function statoDati(s) {
  if (s.aggiornando) return html`<div class="stato-dati"><span class="gira" style="display:inline-flex">${icona('aggiorna')}</span><span>Aggiornamento…</span></div>`;
  if (s.errore) {
    const motivo = s.errore.tipo === 'rete' ? 'Offline' : 'Errore';
    return html`<button class="stato-dati btn-testo" style="width:100%" data-azione="aggiorna">${icona('nuvola')}<span>${motivo} · dati di ${quando(s.salvatoIl)} · tocca per riprovare</span></button>`;
  }
  return html`<button class="stato-dati btn-testo" style="width:100%" data-azione="aggiorna"><span>Aggiornato ${quando(s.salvatoIl)}</span></button>`;
}

function vista(d, s) {
  const m = d.meseCorrente;
  const sottoSoglia = m.marginePct !== null && m.marginePct < m.soglia;
  const extra = [];
  if (m.investimenti) extra.push(`investimenti ${euro(m.investimenti)}`);
  if (m.prelievi) extra.push(`prelievi ${euro(m.prelievi)}`);

  return html`
    ${testata(d)}
    ${statoDati(s)}
    ${d.avvisi.map((a) => html`<div class="avviso">${icona('avviso')}<span>${a.testo}</span>${a.tipo === 'entrata' ? html`<button class="btn-testo" data-azione="nuovo">Registra</button>` : ''}</div>`)}

    <section class="card-scura" aria-label="Cassa">
      <div class="etichetta">Cassa libera</div>
      <div class="valore num">${euro(d.cassa.libera)}</div>
      <div class="riga">
        <span class="pillola ${d.cassa.variazioneMese >= 0 ? 'pos' : 'neg'} num">${euro(d.cassa.variazioneMese, { segno: true })} questo mese</span>
        <span>Conto <b class="num">${euro(d.cassa.totale)}</b></span>
        <span>Nei fondi <b class="num">${euro(d.cassa.fondi)}</b></span>
      </div>
    </section>

    <section class="riquadri" aria-label="Mese corrente">
      <div class="riquadro">
        <div class="etichetta">Entrate</div>
        <div class="valore num entrata">${euro(m.entrate)}</div>
      </div>
      <div class="riquadro">
        <div class="etichetta">Uscite</div>
        <div class="valore num uscita">${euro(m.uscite)}</div>
      </div>
      <div class="riquadro ${sottoSoglia ? 'allarme' : ''}">
        <div class="etichetta">Margine</div>
        <div class="valore num ${sottoSoglia ? 'uscita' : ''}">${percentuale(m.marginePct)}</div>
        <div class="nota num">${euro(m.margine)}</div>
      </div>
    </section>
    ${extra.length ? html`<p class="piccolo secondario" style="margin:-4px 4px 12px">Fuori dal margine: ${extra.join(' · ')}</p>` : ''}

    <section class="card" aria-label="Salvadanai">
      <div class="card-titolo"><h2>Salvadanai</h2></div>
      ${d.fondi.length ? d.fondi.map(fondo) : html`<p class="vuoto-lista">Nessun fondo. Aggiungili dalle impostazioni.</p>`}
    </section>

    <section class="card" aria-label="Ultimi movimenti">
      <div class="card-titolo"><h2>Ultimi movimenti</h2>
        <span class="azioni-card"><button class="link" data-azione="importa">Importa dalla banca</button><button class="link" data-azione="movimenti">Tutti</button></span></div>
      ${d.ultimi.length
        ? html`<ul class="lista">${d.ultimi.map((m) => movimento(m, { tocco: true }))}</ul>`
        : html`<p class="vuoto-lista">Ancora nessun movimento. Usa il + per registrare il primo.</p>`}
    </section>

    <button class="fab" data-azione="nuovo" aria-label="Nuovo movimento">${icona('piu')}</button>`;
}

function fondo(f) {
  let dettaglio;
  if (!f.attivo) dettaglio = 'In pausa';
  else if (f.raggiuntoIl === 'raggiunto') dettaglio = 'Obiettivo raggiunto';
  else if (f.raggiuntoIl) dettaglio = `Rata ${euroAuto(f.rataMensile)}/mese · obiettivo a ${meseBreve(f.raggiuntoIl)}`;
  else dettaglio = 'Nessuna rata impostata';
  if (f.usato > 0) dettaglio += ` · usati ${euro(f.usato)}`;
  return html`
    <div class="fondo">
      <div class="testa">
        <span class="nome"><span class="pallino" style="background:${f.colore}"></span>${f.nome}</span>
        <span class="cifre num">${euro(f.saldo)} <span class="di">/ ${euro(f.obiettivo)}</span></span>
      </div>
      <div class="barra" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${f.pct}" aria-label="${f.nome}">
        <span style="width:${Math.max(f.pct, f.saldo > 0 ? 2 : 0)}%;background:${f.colore}"></span>
      </div>
      <div class="dettaglio">${dettaglio}</div>
    </div>`;
}

export function movimento(m, { tocco = false, senzaData = false } = {}) {
  const entrata = m.direzione === 'Entrata';
  const ico = m.tipo === 'Prelievo' ? 'prelievo' : m.tipo === 'Investimento' ? 'investimento' : entrata ? 'entrata' : 'uscita';
  const titolo = m.categoria || m.tipo;
  const parti = senzaData ? [] : [dataBreve(m.data)];
  if (m.descrizione) parti.push(m.descrizione);
  if (m.tipo !== 'Ordinaria' && m.categoria) parti.push(m.tipo);
  if (m.fondo) parti.push(`da ${m.fondo}`);
  if (m.fonte === 'Contanti') parti.push('contanti');
  if (m.linkFattura) parti.push('fattura');
  return html`
    <li class="mov${tocco ? ' toccabile' : ''}" ${tocco ? grezzo(`data-id="${m.id}" role="button" tabindex="0"`) : ''}>
      <span class="ico ${entrata ? 'entrata' : 'uscita'}">${icona(ico)}</span>
      <span class="testo">
        <span class="titolo">${titolo}</span>
        ${parti.length ? html`<span class="sottotitolo">${parti.join(' · ')}</span>` : ''}
      </span>
      <span class="importo num ${entrata ? 'entrata' : 'uscita'}">${entrata ? '+' : '−'}${euroAuto(m.importo)}</span>
    </li>`;
}

function scheletro(s) {
  const blocco = (h, extra = '') => html`<div class="scheletro" style="height:${h}px;${extra}"></div>`;
  if (s.errore) {
    return html`
      ${testata(null)}
      <div class="card segnaposto">
        ${icona('nuvola')}
        <h2>Dati non disponibili</h2>
        <p>${s.errore.message}</p>
        <p style="margin-top:16px"><button class="btn btn-secondario" data-azione="aggiorna">Riprova</button></p>
      </div>`;
  }
  return html`
    ${testata(null)}
    ${blocco(150, 'border-radius:20px;margin-bottom:12px')}
    <div class="riquadri">${blocco(72)}${blocco(72)}${blocco(72)}</div>
    ${blocco(170, 'border-radius:18px;margin-bottom:12px')}
    ${blocco(220, 'border-radius:18px')}`;
}
