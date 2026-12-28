// csv-banca.js — legge l'estratto conto esportato dall'home banking (CSV).
//
// Funziona con i formati più comuni delle banche italiane:
//  - colonne DARE / AVERE separate (es. DATA;VALUTA;DARE;AVERE;DIVISA;DESCRIZIONE_OPERAZIONE;CAUSALE_ABI)
//  - oppure una sola colonna IMPORTO con il segno meno per le uscite
// Separatore ; , o tabulazione, importi "1.234,56" o "1234.56", date gg/mm/aaaa o aaaa-mm-gg.
// Le righe di riepilogo (Saldo contabile, Disponibilità…) non sono movimenti: il saldo contabile
// viene tenuto da parte per il confronto con la cassa dell'app.

/** Decodifica il file: prima UTF-8, se non è valido Windows-1252 (molte banche esportano così). */
export function decodifica(buffer) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer).replace(/^\uFEFF/, '');
  } catch {
    return new TextDecoder('windows-1252').decode(buffer);
  }
}

/** Divide una riga CSV rispettando le virgolette. */
function dividi(riga, sep) {
  const celle = [];
  let cella = '', virgolette = false;
  for (let i = 0; i < riga.length; i++) {
    const c = riga[i];
    if (virgolette) {
      if (c === '"' && riga[i + 1] === '"') { cella += '"'; i++; }
      else if (c === '"') virgolette = false;
      else cella += c;
    } else if (c === '"') virgolette = true;
    else if (c === sep) { celle.push(cella.trim()); cella = ''; }
    else cella += c;
  }
  celle.push(cella.trim());
  return celle;
}

/** "1.234,56" | "-1234.56" | "(12,00)" | "" → numero o NaN */
export function numeroBanca(testo) {
  let s = String(testo ?? '').trim().replace(/[\s€]/g, '');
  if (!s) return NaN;
  let segno = 1;
  if (/^\(.*\)$/.test(s)) { segno = -1; s = s.slice(1, -1); }
  if (s.startsWith('-')) { segno = -segno; s = s.slice(1); }
  if (s.startsWith('+')) s = s.slice(1);
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  if (!/^\d+(\.\d+)?$/.test(s)) return NaN;
  return segno * Math.round(Number(s) * 100) / 100;
}

/** "23/12/2026" | "23-12-26" | "2026-12-23" → "2026-12-23" (vuoto se non è una data) */
export function dataBanca(testo) {
  const s = String(testo ?? '').trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/);
  if (!m) return '';
  const anno = m[3].length === 2 ? '20' + m[3] : m[3];
  const mese = Number(m[2]), giorno = Number(m[1]);
  if (mese < 1 || mese > 12 || giorno < 1 || giorno > 31) return '';
  return `${anno}-${String(mese).padStart(2, '0')}-${String(giorno).padStart(2, '0')}`;
}

const trova = (intest, prove) => {
  for (const re of prove) {
    const i = intest.findIndex((h) => re.test(h));
    if (i >= 0) return i;
  }
  return -1;
};

/**
 * Legge il testo del CSV.
 * Restituisce { righe: [{data, direzione, importo, descrizione, occorrenza}], saldoBanca, dataSaldo, scartate }
 * oppure lancia un Error con un messaggio comprensibile.
 */
export function leggiCsvBanca(testo) {
  const linee = testo.split(/\r\n|\n|\r/).filter((l) => l.trim() !== '');
  if (!linee.length) throw new Error('Il file è vuoto');

  // separatore: quello più presente nelle prime righe
  const campione = linee.slice(0, 10).join('\n');
  const sep = [';', '\t', ','].map((s) => [s, campione.split(s).length]).sort((a, b) => b[1] - a[1])[0][0];

  // riga di intestazione: la prima che contiene "data" e una colonna di importo
  let iIntest = -1, intest = [];
  for (let i = 0; i < Math.min(linee.length, 30); i++) {
    const celle = dividi(linee[i], sep).map((c) => c.toLowerCase());
    if (celle.some((c) => /^data/.test(c)) && celle.some((c) => /dare|avere|importo|addebit|accredit|uscite|entrate/.test(c))) {
      iIntest = i; intest = celle; break;
    }
  }
  if (iIntest < 0) throw new Error('Non trovo le intestazioni (DATA, DARE/AVERE o IMPORTO): è il file giusto?');

  const col = {
    data: trova(intest, [/^data( contabile| operazione| op\.?)?$/, /^data/]),
    dare: trova(intest, [/^dare$/, /addebit/, /^uscite/]),
    avere: trova(intest, [/^avere$/, /accredit/, /^entrate/]),
    importo: trova(intest, [/^importo/]),
    descrizione: trova(intest, [/descrizione/, /^dettagli/, /^causale$/, /^operazione$/]),
  };
  if (col.data < 0 || col.descrizione < 0 || (col.importo < 0 && (col.dare < 0 || col.avere < 0))) {
    throw new Error('Formato non riconosciuto: mancano le colonne di data, importo o descrizione');
  }

  const righe = [];
  let saldoBanca = null, dataSaldo = '', scartate = 0;
  const conteggio = new Map();

  for (const linea of linee.slice(iIntest + 1)) {
    const c = dividi(linea, sep);
    const descr = (c[col.descrizione] || '').replace(/\s+/g, ' ').trim();
    const data = dataBanca(c[col.data]);
    let importo;
    if (col.importo >= 0) importo = numeroBanca(c[col.importo]);
    else {
      const dare = numeroBanca(c[col.dare]), avere = numeroBanca(c[col.avere]);
      importo = !isNaN(avere) && avere !== 0 ? Math.abs(avere) : !isNaN(dare) && dare !== 0 ? -Math.abs(dare) : NaN;
      if (!isNaN(avere) && !isNaN(dare) && avere !== 0 && dare !== 0) importo = avere - dare;
    }

    // righe di riepilogo della banca
    if (/^saldo contabile/i.test(descr)) {
      if (!isNaN(importo)) { saldoBanca = importo; dataSaldo = data; }
      continue;
    }
    if (/^(saldo|disponibilit|totale)/i.test(descr)) continue;

    if (!data || isNaN(importo) || importo === 0) { scartate++; continue; }

    const direzione = importo > 0 ? 'Entrata' : 'Uscita';
    const valore = Math.abs(importo);
    // due movimenti identici nello stesso giorno sono entrambi validi: li distingue il numero di occorrenza
    const chiave = [data, direzione, valore.toFixed(2), descr].join('|');
    const occorrenza = (conteggio.get(chiave) || 0) + 1;
    conteggio.set(chiave, occorrenza);
    righe.push({ data, direzione, importo: valore, descrizione: descr, occorrenza });
  }

  if (!righe.length) throw new Error('Nel file non ci sono movimenti');
  righe.sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0));
  return { righe, saldoBanca, dataSaldo, scartate };
}
