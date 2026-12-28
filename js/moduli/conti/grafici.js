// Grafici: margine del ciclo, entrate e uscite mese per mese (reale e previsto), dove vanno i soldi.
// Grafici SVG disegnati a mano, senza librerie.

import { chiama } from '../../core/api.js';
import * as cache from '../../core/cache.js';
import { html, grezzo, icona, monta } from '../../core/ui.js';
import { vai } from '../../core/router.js';
import { euro, percentuale, nomeMese, meseBreve, quando } from '../../core/formato.js';

const COLORI = {
  entrata: '#2E6B4E', uscita: '#D98B3A',
  entrataPrev: '#A9C9B7', uscitaPrev: '#EBC9A4',
  griglia: '#E4E7E1', testo2: '#5B665F', vuoto: '#F3F4EF',
};

const MESI_INIZIALI = ['G', 'F', 'M', 'A', 'M', 'G', 'L', 'A', 'S', 'O', 'N', 'D'];

/** Numeri tondi per l'asse: 0, 2.000, 4.000… */
function tacche(max) {
  if (!(max > 0)) return { passo: 1000, top: 1000 };
  const quarto = max / 4;
  const pot = Math.pow(10, Math.floor(Math.log10(quarto)));
  const passo = [1, 2, 2.5, 5, 10].map((k) => k * pot).find((p) => p >= quarto);
  return { passo, top: Math.ceil(max / passo) * passo };
}
const compatto = (n) => (n >= 1000 ? `${String(n / 1000).replace('.', ',')}k` : String(n));

/** Colonna con estremità superiore arrotondata (4px) e base squadrata. */
function colonna(x, yBase, larg, alt, colore) {
  if (alt <= 0.5) return '';
  const r = Math.min(4, larg / 2, alt);
  const y = yBase - alt;
  return `<path d="M${x},${yBase}V${y + r}Q${x},${y} ${x + r},${y}H${x + larg - r}Q${x + larg},${y} ${x + larg},${y + r}V${yBase}Z" fill="${colore}"/>`;
}

function graficoMesi(mesi, selezionato) {
  const LARG_MESE = 40, ALT = 190, SU = 12, GIU = 34, SX = 40;
  const larghezza = SX + mesi.length * LARG_MESE + 8;
  const valori = mesi.flatMap((m) => [m.previsto.entrate, m.previsto.uscite, m.reale?.entrate || 0, m.reale?.uscite || 0]);
  const { passo, top } = tacche(Math.max(...valori));
  const y = (v) => SU + ALT - (v / top) * ALT;
  const base = SU + ALT;

  let svg = '';
  // fascia del vuoto sanitario
  const iVuoto = mesi.findIndex((m) => m.fase === 'vuoto');
  if (iVuoto >= 0) {
    const x0 = SX + iVuoto * LARG_MESE;
    svg += `<rect x="${x0}" y="0" width="${(mesi.length - iVuoto) * LARG_MESE}" height="${base + GIU}" fill="${COLORI.vuoto}"/>`;
    svg += `<text x="${x0 + 6}" y="${SU + 2}" font-size="11" font-weight="600" fill="${COLORI.testo2}" dominant-baseline="hanging">Vuoto</text>`;
  }
  // griglia e asse
  for (let v = 0; v <= top; v += passo) {
    svg += `<line x1="${SX}" x2="${larghezza}" y1="${y(v)}" y2="${y(v)}" stroke="${COLORI.griglia}" stroke-width="1"/>`;
    svg += `<text x="${SX - 6}" y="${y(v)}" font-size="11" fill="${COLORI.testo2}" text-anchor="end" dominant-baseline="middle">${compatto(v)}</text>`;
  }
  mesi.forEach((m, i) => {
    const x = SX + i * LARG_MESE;
    const larg = 12, gap = 2;
    const x1 = x + (LARG_MESE - (2 * larg + gap)) / 2;
    const reale = m.reale && !m.futuro;
    const e = reale ? m.reale.entrate : m.previsto.entrate;
    const u = reale ? m.reale.uscite : m.previsto.uscite;
    if (m.mese === selezionato) {
      svg += `<rect x="${x + 2}" y="${SU - 4}" width="${LARG_MESE - 4}" height="${ALT + 8}" rx="8" fill="#17211C" fill-opacity=".06"/>`;
    }
    svg += colonna(x1, base, larg, base - y(e), reale ? COLORI.entrata : COLORI.entrataPrev);
    svg += colonna(x1 + larg + gap, base, larg, base - y(u), reale ? COLORI.uscita : COLORI.uscitaPrev);
    // previsto come trattino sopra le colonne reali, per confronto
    if (reale) {
      svg += `<line x1="${x1 - 2}" x2="${x1 + larg + 2}" y1="${y(m.previsto.entrate)}" y2="${y(m.previsto.entrate)}" stroke="#17211C" stroke-width="1.5" stroke-dasharray="3 2"/>`;
      svg += `<line x1="${x1 + larg + gap - 2}" x2="${x1 + 2 * larg + gap + 2}" y1="${y(m.previsto.uscite)}" y2="${y(m.previsto.uscite)}" stroke="#17211C" stroke-width="1.5" stroke-dasharray="3 2"/>`;
    }
    const [anno, mm] = m.mese.split('-').map(Number);
    const forte = m.mese === selezionato || m.corrente;
    svg += `<text x="${x + LARG_MESE / 2}" y="${base + 14}" font-size="11" text-anchor="middle" fill="${forte ? '#17211C' : COLORI.testo2}" font-weight="${forte ? 700 : 400}">${MESI_INIZIALI[mm - 1]}</text>`;
    if (mm === 1 || i === 0) {
      svg += `<text x="${x + LARG_MESE / 2}" y="${base + 28}" font-size="10" text-anchor="middle" fill="${COLORI.testo2}">${anno}</text>`;
    }
    // area di tocco grande quanto il mese
    svg += `<rect x="${x}" y="0" width="${LARG_MESE}" height="${base + GIU}" fill="transparent" data-mese="${m.mese}" style="cursor:pointer"><title>${nomeMese(m.mese)}</title></rect>`;
  });
  svg += `<line x1="${SX}" x2="${larghezza}" y1="${base}" y2="${base}" stroke="#C9CEC6" stroke-width="1"/>`;

  return `<svg width="${larghezza}" height="${base + GIU}" viewBox="0 0 ${larghezza} ${base + GIU}" role="img" aria-label="Entrate e uscite per mese del ciclo">${svg}</svg>`;
}

function dettaglioMese(m) {
  if (!m) return '';
  const r = m.reale;
  const futuro = !r;
  const riga = (nome, reale, previsto, cls) => html`
    <div class="riga-dettaglio">
      <span class="voce"><span class="pallino" style="background:${cls === 'entrata' ? COLORI.entrata : COLORI.uscita}"></span>${nome}</span>
      ${futuro ? '' : html`<span class="num">${euro(reale)}</span>`}
      <span class="num secondario">${futuro ? '' : 'prev. '}${euro(previsto)}</span>
    </div>`;
  const margineReale = r ? r.entrate - r.uscite : null;
  const marginePrev = m.previsto.entrate - m.previsto.uscite;
  return html`
    <div class="dettaglio-mese">
      <div class="titolo-dettaglio">
        <b>${nomeMese(m.mese)}</b>
        <span class="secondario piccolo">${m.fase === 'vuoto' ? `vuoto, mese ${m.numero}` : `produzione, mese ${m.numero}`}${m.corrente ? ' · in corso' : futuro ? ' · previsto' : ''}</span>
      </div>
      ${riga('Entrate', r?.entrate, m.previsto.entrate, 'entrata')}
      ${riga('Uscite', r?.uscite, m.previsto.uscite, 'uscita')}
      <div class="riga-dettaglio totale">
        <span class="voce">Margine</span>
        ${futuro ? '' : html`<span class="num">${euro(margineReale)}</span>`}
        <span class="num secondario">${futuro ? '' : 'prev. '}${euro(marginePrev)}</span>
      </div>
    </div>`;
}

function barreCategorie(voci) {
  if (!voci.length) return html`<p class="secondario piccolo">Nessuna uscita ordinaria nel periodo.</p>`;
  const max = Math.max(...voci.map((v) => v.importo));
  return html`<ul class="barre-cat">${voci.map((v) => html`
    <li>
      <div class="intestazione"><span>${v.nome}</span><span class="num"><b>${euro(v.importo)}</b>${v.pct !== null ? html` <span class="secondario">· ${percentuale(v.pct)}</span>` : ''}</span></div>
      <div class="traccia"><span style="width:${Math.max(1, (v.importo / max) * 100)}%"></span></div>
    </li>`)}</ul>`;
}

export async function mostra(el) {
  let attivo = true;
  let stato = { aggiornando: true, errore: null };
  let selezionato = null;
  let periodo = 'mese';

  function disegna() {
    if (!attivo) return;
    const salvato = cache.leggi('grafici');
    const scorrimento = el.querySelector('.scorri-grafico')?.scrollLeft;
    monta(el, salvato ? vista(salvato.dati, salvato.salvatoIl) : html`
      <header class="testata"><div><h1>Grafici</h1></div></header>
      ${stato.errore
        ? html`<div class="card segnaposto">${icona('nuvola')}<h2>Dati non disponibili</h2><p>${stato.errore.message}</p>
            <p style="margin-top:16px"><button class="btn btn-secondario" data-azione="aggiorna">Riprova</button></p></div>`
        : html`<div class="scheletro" style="height:160px;border-radius:18px;margin-bottom:12px"></div><div class="scheletro" style="height:300px;border-radius:18px"></div>`}`);
    const box = el.querySelector('.scorri-grafico');
    if (!box) return;
    if (scorrimento !== undefined) box.scrollLeft = scorrimento;
    else {
      // al primo disegno porta in vista il mese in corso
      const sel = box.querySelector(`[data-mese="${selezionato}"]`);
      if (sel) box.scrollLeft = Math.max(0, Number(sel.getAttribute('x')) - box.clientWidth / 2);
    }
  }

  function vista(d, salvatoIl) {
    const mesi = d.mesi;
    if (!selezionato || !mesi.some((m) => m.mese === selezionato)) {
      selezionato = (mesi.find((m) => m.corrente) || mesi[0]).mese;
    }
    const mg = d.margine;
    const dv = periodo === 'mese' ? d.doveVanno.mese : d.doveVanno.ciclo;
    const iniziato = mesi.some((m) => m.reale);
    const statoTesto = stato.aggiornando ? 'Aggiornamento…'
      : stato.errore ? `Offline · dati di ${quando(salvatoIl)}` : `Aggiornato ${quando(salvatoIl)}`;
    const scarto = mg.realeFinora.margine - mg.previstoFinora.margine;

    return html`
      <header class="testata"><div><h1>Grafici</h1><p class="sottotitolo">${/^ciclo/i.test(d.ciclo.nome) ? d.ciclo.nome : 'Ciclo ' + d.ciclo.nome}</p></div></header>

      <section class="card" aria-label="Margine del ciclo">
        <div class="card-titolo"><h2>Margine del ciclo</h2></div>
        <div class="margine-ciclo">
          <div>
            <div class="etichetta">Proiezione fine ciclo</div>
            <div class="grande num">${euro(mg.proiezione.margine)}</div>
            <div class="piccolo secondario">${percentuale(mg.proiezione.pct)} delle entrate${mg.euroPerCapoProiezione !== null ? html` · ${euro(mg.euroPerCapoProiezione, { decimali: true })} a capo` : ''}</div>
          </div>
          <div>
            <div class="etichetta">Da budget</div>
            <div class="medio num">${euro(mg.previstoCiclo.margine)}</div>
            <div class="piccolo secondario">${percentuale(mg.previstoCiclo.pct)}${mg.euroPerCapoPrevisto !== null ? html` · ${euro(mg.euroPerCapoPrevisto, { decimali: true })} a capo` : ''}</div>
          </div>
        </div>
        ${iniziato ? html`
          <div class="riga-dettaglio finora">
            <span class="voce">Finora: reale ${euro(mg.realeFinora.margine)} contro ${euro(mg.previstoFinora.margine)} previsti</span>
            <span class="num ${scarto >= 0 ? 'entrata' : 'uscita'}"><b>${euro(scarto, { segno: true })}</b></span>
          </div>` : ''}
        <p class="aiuto">La proiezione usa il reale per i mesi chiusi, per il mese in corso il maggiore tra reale e previsto (per categoria), il previsto per i mesi futuri. Contano solo i movimenti Ordinaria.</p>
      </section>

      <section class="card" aria-label="Entrate e uscite per mese">
        <div class="card-titolo"><h2>Mese per mese</h2></div>
        <div class="legenda">
          <span><i style="background:${COLORI.entrata}"></i>Entrate</span>
          <span><i style="background:${COLORI.uscita}"></i>Uscite</span>
          <span><i style="background:${COLORI.entrataPrev}"></i><i style="background:${COLORI.uscitaPrev};margin-left:-4px"></i>Previste</span>
          <span><i class="tratteggio"></i>Previsto nei mesi passati</span>
        </div>
        <div class="scorri-grafico">${grezzo(graficoMesi(mesi, selezionato))}</div>
        ${dettaglioMese(mesi.find((m) => m.mese === selezionato))}
        <details class="tabella-mesi">
          <summary>Tabella di tutti i mesi</summary>
          <table>
            <thead><tr><th>Mese</th><th>Entrate</th><th>Uscite</th><th>Margine</th></tr></thead>
            <tbody>${mesi.map((m) => {
              const v = m.reale || m.previsto;
              return html`<tr class="${m.reale ? '' : 'previsto'}">
                <td>${meseBreve(m.mese)}${m.fase === 'vuoto' ? ' (vuoto)' : ''}</td>
                <td class="num">${euro(v.entrate)}</td><td class="num">${euro(v.uscite)}</td><td class="num">${euro(v.entrate - v.uscite)}</td></tr>`;
            })}</tbody>
          </table>
          <p class="aiuto">In grigio i mesi futuri, con i valori previsti.</p>
        </details>
      </section>

      <section class="card" aria-label="Dove vanno i soldi">
        <div class="card-titolo"><h2>Dove vanno i soldi</h2></div>
        <div class="selettore" role="group" aria-label="Periodo">
          <button type="button" data-periodo="mese" aria-pressed="${String(periodo === 'mese')}">${nomeMese(d.doveVanno.mese.mese)}</button>
          <button type="button" data-periodo="ciclo" aria-pressed="${String(periodo === 'ciclo')}">Ciclo finora</button>
        </div>
        <p class="piccolo secondario" style="margin:0 0 10px">Uscite ordinarie per categoria e percentuale sulle entrate (${euro(dv.entrate)}).</p>
        ${barreCategorie(dv.voci)}
      </section>

      <button type="button" class="stato-dati btn-testo" style="width:100%" data-azione="aggiorna">${statoTesto}</button>`;
  }

  async function aggiorna() {
    stato = { aggiornando: true, errore: null };
    disegna();
    try {
      cache.scrivi('grafici', await chiama('conti.grafici'));
      stato = { aggiornando: false, errore: null };
    } catch (e) {
      stato = { aggiornando: false, errore: e };
      if (e.tipo === 'auth' || e.tipo === 'config') { vai('/impostazioni?errore=' + encodeURIComponent(e.message)); return; }
    }
    disegna();
  }

  el.addEventListener('click', (ev) => {
    const mese = ev.target.closest('[data-mese]');
    if (mese) { selezionato = mese.dataset.mese; disegna(); return; }
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.periodo) { periodo = b.dataset.periodo; disegna(); }
    if (b.dataset.azione === 'aggiorna') aggiorna();
  });

  const recenti = cache.leggi('grafici');
  if (recenti && Date.now() - recenti.salvatoIl < 15000) { stato = { aggiornando: false, errore: null }; disegna(); }
  else aggiorna();

  return () => { attivo = false; };
}
