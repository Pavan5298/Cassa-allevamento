// Ciclo: avanzamento del ciclo, € a capo, proiezione della cassa fino alla fine del vuoto,
// budget contro reale per categoria.

import { chiama } from '../../core/api.js';
import * as cache from '../../core/cache.js';
import { html, grezzo, icona, monta } from '../../core/ui.js';
import { vai } from '../../core/router.js';
import { euro, percentuale, nomeMese, meseBreve, dataBreve, quando } from '../../core/formato.js';

const COLORI = { conto: '#2E6B4E', fondi: '#3E7CB1', griglia: '#E4E7E1', testo2: '#5B665F', vuoto: '#F3F4EF' };
const MESI_INIZIALI = ['G', 'F', 'M', 'A', 'M', 'G', 'L', 'A', 'S', 'O', 'N', 'D'];

const euroCapo = (n) => (n === null || n === undefined ? '—' : euro(n, { decimali: true }));
const compatto = (n) => {
  const a = Math.abs(n);
  const s = a >= 1000 ? `${String(Math.round(a / 100) / 10).replace('.', ',')}k` : String(Math.round(a));
  return (n < 0 ? '−' : '') + s;
};
function tacche(min, max) {
  const campo = Math.max(1, max - min);
  const quarto = campo / 4;
  const pot = Math.pow(10, Math.floor(Math.log10(quarto)));
  const passo = [1, 2, 2.5, 5, 10].map((k) => k * pot).find((p) => p >= quarto);
  return { passo, basso: Math.floor(min / passo) * passo, alto: Math.ceil(max / passo) * passo };
}

/** Linee della cassa prevista: conto e soldi nei fondi, con fondo grigio sui mesi di vuoto. */
function graficoCassa(mesi, larghezzaDisponibile, selezionato) {
  const n = mesi.length;
  const SX = 44, DX = 14, SU = 14, ALT = 170, GIU = 32;
  const passoX = Math.max(26, (larghezzaDisponibile - SX - DX) / Math.max(1, n - 1));
  const larghezza = Math.round(SX + DX + passoX * Math.max(1, n - 1));
  const valori = mesi.flatMap((m) => [m.conto, m.fondi]);
  const { passo, basso, alto } = tacche(Math.min(0, ...valori), Math.max(...valori));
  const y = (v) => SU + ALT - ((v - basso) / (alto - basso)) * ALT;
  const x = (i) => SX + i * passoX;
  const base = SU + ALT;
  let s = '';

  const iVuoto = mesi.findIndex((m) => m.fase === 'vuoto');
  if (iVuoto >= 0) {
    const x0 = x(iVuoto) - passoX / 2;
    s += `<rect x="${x0}" y="0" width="${larghezza - x0}" height="${base + GIU}" fill="${COLORI.vuoto}"/>`;
    s += `<text x="${x0 + 6}" y="${SU}" font-size="11" font-weight="600" fill="${COLORI.testo2}" dominant-baseline="hanging">Vuoto</text>`;
  }
  for (let v = basso; v <= alto + 0.01; v += passo) {
    const zero = Math.abs(v) < 0.01;
    s += `<line x1="${SX}" x2="${larghezza - DX / 2}" y1="${y(v)}" y2="${y(v)}" stroke="${zero ? '#9AA39C' : COLORI.griglia}" stroke-width="1"/>`;
    s += `<text x="${SX - 6}" y="${y(v)}" font-size="11" fill="${COLORI.testo2}" text-anchor="end" dominant-baseline="middle">${compatto(v)}</text>`;
  }
  mesi.forEach((m, i) => {
    const [anno, mm] = m.mese.split('-').map(Number);
    const forte = m.mese === selezionato;
    if (n <= 12 || i % 2 === 0 || forte || i === n - 1) {
      s += `<text x="${x(i)}" y="${base + 14}" font-size="11" text-anchor="middle" fill="${forte ? '#17211C' : COLORI.testo2}" font-weight="${forte ? 700 : 400}">${MESI_INIZIALI[mm - 1]}</text>`;
    }
    if (mm === 1 || i === 0) s += `<text x="${x(i)}" y="${base + 28}" font-size="10" text-anchor="middle" fill="${COLORI.testo2}">${anno}</text>`;
  });
  const linea = (campo) => mesi.map((m, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(m[campo]).toFixed(1)}`).join('');
  const iSel = mesi.findIndex((m) => m.mese === selezionato);
  if (iSel >= 0) s += `<line x1="${x(iSel)}" x2="${x(iSel)}" y1="${SU}" y2="${base}" stroke="#17211C" stroke-opacity=".25" stroke-width="1"/>`;
  s += `<path d="${linea('fondi')}" fill="none" stroke="${COLORI.fondi}" stroke-width="2" stroke-dasharray="5 3" stroke-linejoin="round" stroke-linecap="round"/>`;
  s += `<path d="${linea('conto')}" fill="none" stroke="${COLORI.conto}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
  if (iSel >= 0) {
    const m = mesi[iSel];
    s += `<circle cx="${x(iSel)}" cy="${y(m.fondi)}" r="4" fill="${COLORI.fondi}" stroke="#fff" stroke-width="2"/>`;
    s += `<circle cx="${x(iSel)}" cy="${y(m.conto)}" r="4.5" fill="${COLORI.conto}" stroke="#fff" stroke-width="2"/>`;
  }
  // aree di tocco, larghe quanto un mese
  mesi.forEach((m, i) => {
    s += `<rect x="${x(i) - passoX / 2}" y="0" width="${passoX}" height="${base + GIU}" fill="transparent" data-mese="${m.mese}" style="cursor:pointer"><title>${nomeMese(m.mese)}</title></rect>`;
  });
  return `<svg width="${larghezza}" height="${base + GIU}" viewBox="0 0 ${larghezza} ${base + GIU}" role="img" aria-label="Cassa prevista fino alla fine del vuoto">${s}</svg>`;
}

function rigaCategoria(c) {
  const entrata = c.direzione === 'Entrata';
  const pct = c.budgetFinora > 0 ? Math.min(160, (c.realeFinora / c.budgetFinora) * 100) : (c.realeFinora > 0 ? 160 : 0);
  const sopra = pct > 100;
  const stato = c.budgetFinora === 0 && c.realeFinora === 0 ? 'da venire'
    : Math.abs(c.scarto) < 1 ? 'in linea'
      : c.sfavorevole ? (entrata ? 'sotto budget' : 'sopra budget') : (entrata ? 'sopra budget' : 'sotto budget');
  return html`
    <li class="cat-ciclo">
      <div class="intestazione">
        <span class="nome">${c.nome}</span>
        <span class="num"><b>${euro(c.realeFinora)}</b> <span class="secondario">/ ${euro(c.budgetFinora)}</span></span>
      </div>
      <div class="traccia-budget ${entrata ? 'entrata' : 'uscita'}">
        <span class="pieno" style="width:${Math.min(100, pct) / 1.6}%"></span>
        ${sopra ? html`<span class="oltre" style="left:${100 / 1.6}%;width:${(pct - 100) / 1.6}%"></span>` : ''}
        <span class="segno-budget" style="left:${100 / 1.6}%"></span>
      </div>
      <div class="piede-cat">
        <span class="${c.sfavorevole ? 'sfavorevole' : ''}">${c.sfavorevole ? icona('avviso') : ''}${stato}${Math.abs(c.scarto) >= 1 ? ` · ${euro(c.scarto, { segno: true })}` : ''}</span>
        <span class="secondario">fine ciclo ${euro(c.proiezione)} · ${euroCapo(c.proiezioneCapo)}/capo</span>
      </div>
    </li>`;
}

export async function mostra(el) {
  let attivo = true;
  let stato = { aggiornando: true, errore: null };
  let direzione = 'Uscita';
  let selezionato = null;

  function disegna() {
    if (!attivo) return;
    const salvato = cache.leggi('ciclo');
    monta(el, salvato ? vista(salvato.dati, salvato.salvatoIl) : html`
      <header class="testata"><div><h1>Ciclo</h1></div></header>
      ${stato.errore
        ? html`<div class="card segnaposto">${icona('nuvola')}<h2>Dati non disponibili</h2><p>${stato.errore.message}</p>
            <p style="margin-top:16px"><button class="btn btn-secondario" data-azione="aggiorna">Riprova</button></p></div>`
        : html`<div class="scheletro" style="height:140px;border-radius:18px;margin-bottom:12px"></div><div class="scheletro" style="height:300px;border-radius:18px"></div>`}`);
  }

  function vista(d, salvatoIl) {
    const st = d.stato || {};
    const mesiTot = d.mesi.length;
    const iOggi = d.mesi.findIndex((m) => m.mese === d.oggi.slice(0, 7));
    const avanzamento = st.fase === 'concluso' ? 100 : iOggi < 0 ? 0 : Math.round(((iOggi + 0.5) / mesiTot) * 100);
    const faseTesto = st.fase === 'produzione' ? `Produzione · mese ${st.mese} di ${st.mesiProduzione}`
      : st.fase === 'vuoto' ? `Vuoto · mese ${st.mese} di ${st.mesiVuoto}`
        : st.fase === 'prima' ? `Inizia il ${dataBreve(d.ciclo.inizio)}` : 'Ciclo concluso';
    const giorni = Math.max(0, Math.round((new Date(d.ciclo.fineProduzione) - new Date(d.oggi)) / 86400000));
    const t = d.totali;
    const cs = d.cassa;
    if (!selezionato || !cs.mesi.some((m) => m.mese === selezionato)) selezionato = cs.mesi[0]?.mese || null;
    const sel = cs.mesi.find((m) => m.mese === selezionato);
    const cat = d.categorie.filter((c) => c.direzione === direzione);
    const statoTesto = stato.aggiornando ? 'Aggiornamento…'
      : stato.errore ? `Offline · dati di ${quando(salvatoIl)}` : `Aggiornato ${quando(salvatoIl)}`;
    const larg = Math.max(300, (el.clientWidth || 360) - 32);
    const v = cs.vuoto;
    const copertura = v && v.fondiInizio !== null ? v.fondiInizio - v.usciteNette : null;

    return html`
      <header class="testata"><div><h1>Ciclo</h1><p class="sottotitolo">${/^ciclo/i.test(d.ciclo.nome) ? d.ciclo.nome : 'Ciclo ' + d.ciclo.nome} · ${euro(d.ciclo.capi).replace(' €', '')} capi</p></div></header>

      <section class="card" aria-label="Avanzamento">
        <div class="avanzamento-testa">
          <b>${faseTesto}</b>
          ${st.fase === 'produzione' ? html`<span class="secondario piccolo">${giorni} giorni a fine produzione</span>` : ''}
        </div>
        <div class="avanzamento" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${avanzamento}" aria-label="Avanzamento del ciclo">
          <span style="width:${avanzamento}%"></span>
          ${d.mesi.findIndex((m) => m.fase === 'vuoto') >= 0 ? html`<i style="left:${(d.mesi.findIndex((m) => m.fase === 'vuoto') / mesiTot) * 100}%"></i>` : ''}
        </div>
        <div class="avanzamento-date piccolo secondario">
          <span>${meseBreve(d.mesi[0].mese)}</span><span>fine produzione ${dataBreve(d.ciclo.fineProduzione)}</span><span>${meseBreve(d.mesi[mesiTot - 1].mese)}</span>
        </div>
      </section>

      <section class="card" aria-label="Euro a capo">
        <div class="card-titolo"><h2>€ a capo</h2></div>
        <table class="tabella-capo">
          <thead><tr><th></th><th>Finora</th><th>Fine ciclo</th><th>Budget</th></tr></thead>
          <tbody>
            <tr><td>Entrate</td><td class="num">${euroCapo(t.finora.entrateCapo)}</td><td class="num">${euroCapo(t.proiezione.entrateCapo)}</td><td class="num secondario">${euroCapo(t.budget.entrateCapo)}</td></tr>
            <tr><td>Uscite</td><td class="num">${euroCapo(t.finora.usciteCapo)}</td><td class="num">${euroCapo(t.proiezione.usciteCapo)}</td><td class="num secondario">${euroCapo(t.budget.usciteCapo)}</td></tr>
            <tr class="totale"><td>Margine</td><td class="num">${euroCapo(t.finora.margineCapo)}</td><td class="num"><b>${euroCapo(t.proiezione.margineCapo)}</b></td><td class="num secondario">${euroCapo(t.budget.margineCapo)}</td></tr>
          </tbody>
        </table>
        <p class="aiuto">Fine ciclo = reale dei mesi chiusi + previsto dei mesi che mancano. Margine a fine ciclo ${euro(t.proiezione.margine)} (${percentuale(t.proiezione.pct)}), da budget ${euro(t.budget.margine)} (${percentuale(t.budget.pct)}).</p>
      </section>

      ${cs.mesi.length ? html`
      <section class="card" aria-label="Cassa prevista">
        <div class="card-titolo"><h2>Cassa prevista</h2></div>
        <section class="riquadri interni">
          <div class="riquadro"><div class="etichetta">Più bassa</div><div class="valore num ${cs.minimo.conto < 0 ? 'uscita' : ''}">${euro(cs.minimo.conto)}</div><div class="nota">${meseBreve(cs.minimo.mese)}</div></div>
          <div class="riquadro"><div class="etichetta">Inizio vuoto</div><div class="valore num">${v && v.contoInizio !== null ? euro(v.contoInizio) : '—'}</div><div class="nota">${v ? meseBreve(v.inizio) : ''}</div></div>
          <div class="riquadro"><div class="etichetta">Fine ciclo</div><div class="valore num ${cs.fine.conto < 0 ? 'uscita' : ''}">${euro(cs.fine.conto)}</div><div class="nota">${meseBreve(cs.fine.mese)}</div></div>
        </section>
        <div class="legenda">
          <span><i style="background:${COLORI.conto}"></i>Conto</span>
          <span><i class="linea-trat" style="border-color:${COLORI.fondi}"></i>Di cui nei fondi</span>
        </div>
        <div class="scorri-grafico">${grezzo(graficoCassa(cs.mesi, larg, selezionato))}</div>
        ${sel ? html`
          <div class="dettaglio-mese">
            <div class="titolo-dettaglio"><b>${nomeMese(sel.mese)}</b><span class="secondario piccolo">${sel.corrente ? 'fine mese in corso' : sel.fase === 'vuoto' ? 'vuoto · previsto' : 'previsto'}</span></div>
            <div class="riga-dettaglio"><span class="voce">${sel.corrente ? 'Entrate ancora attese' : 'Entrate previste'}</span><span></span><span class="num">${euro(sel.entrate)}</span></div>
            <div class="riga-dettaglio"><span class="voce">${sel.corrente ? 'Uscite ancora attese' : 'Uscite previste'}</span><span></span><span class="num">${euro(sel.uscite)}</span></div>
            <div class="riga-dettaglio totale"><span class="voce"><span class="pallino" style="background:${COLORI.conto}"></span>Conto a fine mese</span><span></span><span class="num">${euro(sel.conto)}</span></div>
            <div class="riga-dettaglio"><span class="voce"><span class="pallino" style="background:${COLORI.fondi}"></span>Nei fondi · libera ${euro(sel.conto - sel.fondi)}</span><span></span><span class="num">${euro(sel.fondi)}</span></div>
          </div>` : ''}
        ${v ? html`
          <div class="avviso ${copertura !== null && copertura < 0 ? '' : 'info'}" style="margin:12px 0 0">
            ${icona(copertura !== null && copertura < 0 ? 'avviso' : 'salvadanaio')}
            <span>Il vuoto (${v.mesi} mesi) costa ${euro(v.usciteNette)} al netto delle entrate. A inizio vuoto nei fondi sono previsti ${euro(v.fondiInizio)}${copertura === null ? '' : copertura >= 0 ? ': lo coprono.' : `: ne mancano ${euro(-copertura)}, pagati dalla cassa libera.`}</span>
          </div>` : ''}
        <p class="aiuto">Parte dalla cassa di oggi (${euro(cs.oggi.conto)}) e somma il previsto: budget delle categorie, costo di fine ciclo e previsioni una tantum. Non contiene investimenti né prelievi futuri. I fondi crescono di rata in rata; l'uso dei fondi nel vuoto non è sottratto dalla linea blu.</p>
      </section>` : ''}

      <section class="card" aria-label="Budget contro reale">
        <div class="card-titolo"><h2>Budget contro reale</h2></div>
        <div class="selettore" role="group" aria-label="Direzione">
          <button type="button" class="uscita" data-dir="Uscita" aria-pressed="${String(direzione === 'Uscita')}">Uscite</button>
          <button type="button" class="entrata" data-dir="Entrata" aria-pressed="${String(direzione === 'Entrata')}">Entrate</button>
        </div>
        <p class="piccolo secondario" style="margin:0 0 10px">Dall'inizio del ciclo a oggi, compreso il budget intero del mese in corso. La tacca segna il budget.</p>
        ${cat.length ? html`<ul class="lista-cat-ciclo">${cat.map(rigaCategoria)}</ul>` : html`<p class="secondario piccolo">Nessuna categoria.</p>`}
      </section>

      <button type="button" class="stato-dati btn-testo" style="width:100%" data-azione="aggiorna">${statoTesto}</button>`;
  }

  async function aggiorna() {
    stato = { aggiornando: true, errore: null };
    disegna();
    try {
      cache.scrivi('ciclo', await chiama('conti.ciclo'));
      stato = { aggiornando: false, errore: null };
    } catch (e) {
      stato = { aggiornando: false, errore: e };
      if (e.tipo === 'auth' || e.tipo === 'config') { vai('/impostazioni?errore=' + encodeURIComponent(e.message)); return; }
    }
    disegna();
  }

  el.addEventListener('click', (ev) => {
    const mese = ev.target.closest('[data-mese]');
    if (mese) {
      const box = el.querySelector('.scorri-grafico');
      const sx = box?.scrollLeft;
      selezionato = mese.dataset.mese; disegna();
      const nuovo = el.querySelector('.scorri-grafico');
      if (nuovo && sx !== undefined) nuovo.scrollLeft = sx;
      return;
    }
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.dir) { direzione = b.dataset.dir; disegna(); }
    if (b.dataset.azione === 'aggiorna') aggiorna();
  });

  const recenti = cache.leggi('ciclo');
  if (recenti && Date.now() - recenti.salvatoIl < 15000) { stato = { aggiornando: false, errore: null }; disegna(); }
  else aggiorna();

  return () => { attivo = false; };
}
