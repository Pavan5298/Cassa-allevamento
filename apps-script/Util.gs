/**
 * Util.gs — funzioni di servizio comuni a tutti i moduli:
 * lettura/scrittura delle tabelle, date, numeri, ID.
 *
 * Le date viaggiano sempre come testo ISO "aaaa-mm-gg" tra script e app:
 * niente fusi orari da interpretare lato telefono.
 */

var TZ = 'Europe/Rome';

/** Restituisce il foglio con quel nome (o null). */
function foglio_(nome) {
  return SpreadsheetApp.getActive().getSheetByName(nome);
}

/** true se v è una data di JavaScript (anche se arriva dal foglio). */
function eData_(v) {
  return Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v.getTime());
}

/** Converte una data del foglio o un testo in "aaaa-mm-gg". Vuoto se non valida. */
function dataIso_(v) {
  if (v === null || v === undefined || v === '') return '';
  if (eData_(v)) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
  var s = String(v).trim();
  var m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return m[1] + '-' + m[2] + '-' + m[3];
  m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);
  if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  return '';
}

/** Da "aaaa-mm-gg" a oggetto Date (a mezzogiorno, per stare lontani dai cambi d'ora). */
function isoInData_(iso) {
  var p = iso.split('-').map(Number);
  return new Date(p[0], p[1] - 1, p[2], 12, 0, 0);
}

function oggiIso_() {
  return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
}

function adessoIso_() {
  return Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd'T'HH:mm:ss");
}

/** Numero da cella o testo; accetta anche "1.234,56". NaN se non valido. */
function numero_(v) {
  if (typeof v === 'number') return v;
  if (v === null || v === undefined || v === '') return NaN;
  var s = String(v).trim().replace(/\s|€/g, '');
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); // "3.000" = tremila
  return Number(s);
}

/** Booleano da cella: accetta Sì/Si/No, TRUE/FALSE, 1/0, x. */
function booleano_(v) {
  if (v === true || v === false) return v;
  return /^(s[iì]|true|1|x|vero)$/i.test(String(v).trim());
}

/** Arrotonda ai centesimi. */
function cent_(n) {
  return Math.round(n * 100) / 100;
}

/**
 * Legge un foglio e restituisce un array di oggetti usando lo schema
 * (vedi SCHEMA in Setup.gs). Le colonne sono trovate per nome di intestazione,
 * quindi riordinarle nel foglio non rompe nulla.
 */
function leggiTabella_(nome) {
  var sh = foglio_(nome);
  var colonne = SCHEMA[nome];
  if (!sh || sh.getLastRow() < 2) return [];
  var valori = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues();
  var intest = valori[0].map(function (h) { return String(h).trim(); });
  var indici = colonne.map(function (c) { return intest.indexOf(c.titolo); });
  var righe = [];
  for (var r = 1; r < valori.length; r++) {
    var riga = valori[r];
    if (riga.every(function (v) { return v === '' || v === null; })) continue;
    var obj = { _riga: r + 1 };
    colonne.forEach(function (c, i) {
      var v = indici[i] >= 0 ? riga[indici[i]] : '';
      obj[c.chiave] = convertiDaFoglio_(v, c.tipo);
    });
    righe.push(obj);
  }
  return righe;
}

function convertiDaFoglio_(v, tipo) {
  if (tipo === 'data') return dataIso_(v);
  if (tipo === 'numero') { var n = numero_(v); return isNaN(n) ? 0 : n; }
  if (tipo === 'bool') return booleano_(v);
  if (eData_(v)) return dataIso_(v);
  return v === null || v === undefined ? '' : String(v).trim();
}

function convertiPerFoglio_(v, tipo) {
  if (tipo === 'data') return v ? isoInData_(v) : '';
  if (tipo === 'bool') return v ? 'Sì' : 'No';
  if (v === undefined || v === null) return '';
  return v;
}

/** Trasforma un oggetto in una riga seguendo l'ordine delle intestazioni del foglio. */
function rigaDaOggetto_(nome, obj, intest) {
  var colonne = SCHEMA[nome];
  return intest.map(function (h) {
    var c = colonne.filter(function (x) { return x.titolo === String(h).trim(); })[0];
    return c ? convertiPerFoglio_(obj[c.chiave], c.tipo) : '';
  });
}

function intestazioni_(sh) {
  return sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
}

/** Aggiunge una riga in fondo al foglio. */
function aggiungiRiga_(nome, obj) {
  var sh = foglio_(nome);
  sh.appendRow(rigaDaOggetto_(nome, obj, intestazioni_(sh)));
  formattaDate_(nome, sh.getLastRow(), 1);
}

/** Aggiunge più righe in fondo al foglio con una sola scrittura (molto più veloce di appendRow in serie). */
function aggiungiRighe_(nome, oggetti) {
  if (!oggetti.length) return;
  var sh = foglio_(nome);
  var intest = intestazioni_(sh);
  var valori = oggetti.map(function (o) { return rigaDaOggetto_(nome, o, intest); });
  var da = sh.getLastRow() + 1;
  sh.getRange(da, 1, valori.length, intest.length).setValues(valori);
  formattaDate_(nome, da, valori.length);
}

/** Sovrascrive una riga esistente (numero di riga del foglio, come _riga di leggiTabella_). */
function aggiornaRiga_(nome, riga, obj) {
  var sh = foglio_(nome);
  var intest = intestazioni_(sh);
  sh.getRange(riga, 1, 1, intest.length).setValues([rigaDaOggetto_(nome, obj, intest)]);
  formattaDate_(nome, riga, 1);
}

/** Elimina una riga del foglio. */
function eliminaRiga_(nome, riga) {
  foglio_(nome).deleteRow(riga);
}

/** Impronta SHA-1 in esadecimale di un testo. */
function impronta_(testo) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_1, testo, Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + ((b + 256) % 256).toString(16)).slice(-2); }).join('');
}

/** Riscrive tutte le righe dati del foglio (intestazione esclusa). */
function scriviTabella_(nome, oggetti) {
  var sh = foglio_(nome);
  var intest = intestazioni_(sh);
  if (sh.getLastRow() > 1) {
    sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).clearContent();
  }
  if (!oggetti.length) return;
  var valori = oggetti.map(function (o) { return rigaDaOggetto_(nome, o, intest); });
  sh.getRange(2, 1, valori.length, intest.length).setValues(valori);
  formattaDate_(nome, 2, valori.length);
}

/** Applica il formato gg/mm/aaaa alle colonne data e € alle colonne importo. */
function formattaDate_(nome, rigaDa, quante) {
  var sh = foglio_(nome);
  var intest = intestazioni_(sh).map(String);
  SCHEMA[nome].forEach(function (c) {
    var col = intest.indexOf(c.titolo) + 1;
    if (col < 1) return;
    var range = sh.getRange(rigaDa, col, quante, 1);
    if (c.tipo === 'data') range.setNumberFormat('dd/mm/yyyy');
    if (c.formato) range.setNumberFormat(c.formato);
  });
}

/** Aggiorna una colonna in tutte le righe in cui vale "vecchio" (per le rinomine). */
function sostituisciInColonna_(nome, titolo, vecchio, nuovo) {
  var sh = foglio_(nome);
  if (!sh || sh.getLastRow() < 2) return 0;
  var col = intestazioni_(sh).map(String).indexOf(titolo) + 1;
  if (col < 1) return 0;
  var range = sh.getRange(2, col, sh.getLastRow() - 1, 1);
  var valori = range.getValues();
  var n = 0;
  valori.forEach(function (r) { if (String(r[0]).trim() === vecchio) { r[0] = nuovo; n++; } });
  if (n) range.setValues(valori);
  return n;
}

/** Errore "pulito" da mostrare all'utente nell'app. */
function ErroreUtente(messaggio, codice) {
  this.message = messaggio;
  this.codice = codice || 'DATI';
}

function errore_(messaggio, codice) {
  throw new ErroreUtente(messaggio, codice);
}
