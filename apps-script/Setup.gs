/**
 * Setup.gs — struttura del Google Sheet e dati iniziali.
 *
 * Se un foglio manca viene creato con intestazioni e dati di partenza.
 * Se a un foglio esistente manca una colonna, viene aggiunta in fondo:
 * così le versioni future dell'app possono aggiungere campi senza perdere dati.
 *
 * Dopo aver incollato lo script, esegui UNA VOLTA la funzione "setup"
 * dall'editor (serve anche a dare le autorizzazioni).
 */

// Aumentare questo numero quando cambia lo SCHEMA: al primo accesso
// successivo lo script ricontrolla fogli e colonne da solo.
var VERSIONE_STRUTTURA = '3';

var TIPI_MOVIMENTO = ['Ordinaria', 'Investimento', 'Prelievo'];
var DIREZIONI = ['Entrata', 'Uscita'];
var FONTI = ['Banca', 'Contanti', 'Manuale'];
var RUOLI = ['admin', 'dipendente'];

var EURO = '#,##0.00 [$€-410]';

var SCHEMA = {
  Movimenti: [
    { titolo: 'ID', chiave: 'id', tipo: 'testo' },
    { titolo: 'Data', chiave: 'data', tipo: 'data' },
    { titolo: 'Direzione', chiave: 'direzione', tipo: 'testo' },
    { titolo: 'Importo', chiave: 'importo', tipo: 'numero', formato: EURO },
    { titolo: 'Categoria', chiave: 'categoria', tipo: 'testo' },
    { titolo: 'Tipo', chiave: 'tipo', tipo: 'testo' },
    { titolo: 'Fondo', chiave: 'fondo', tipo: 'testo' },        // se compilato: uscita pagata da quel fondo
    { titolo: 'Descrizione', chiave: 'descrizione', tipo: 'testo' },
    { titolo: 'Ciclo', chiave: 'ciclo', tipo: 'testo' },
    { titolo: 'Fonte', chiave: 'fonte', tipo: 'testo' },
    { titolo: 'LinkFattura', chiave: 'linkFattura', tipo: 'testo' },
    { titolo: 'CreatoIl', chiave: 'creatoIl', tipo: 'testo' },
    { titolo: 'RifBanca', chiave: 'rifBanca', tipo: 'testo' }   // impronta della riga dell'estratto conto: evita doppioni
  ],
  Categorie: [
    { titolo: 'Nome', chiave: 'nome', tipo: 'testo' },
    { titolo: 'Direzione', chiave: 'direzione', tipo: 'testo' },
    { titolo: 'BudgetMensile', chiave: 'budgetMensile', tipo: 'numero', formato: EURO },
    { titolo: 'BudgetVuoto', chiave: 'budgetVuoto', tipo: 'numero', formato: EURO },
    { titolo: 'ParoleChiave', chiave: 'paroleChiave', tipo: 'testo' }
  ],
  Cicli: [
    { titolo: 'Nome', chiave: 'nome', tipo: 'testo' },
    { titolo: 'Inizio', chiave: 'inizio', tipo: 'data' },
    { titolo: 'FineProduzione', chiave: 'fineProduzione', tipo: 'data' },
    { titolo: 'FineVuoto', chiave: 'fineVuoto', tipo: 'data' },
    { titolo: 'Capi', chiave: 'capi', tipo: 'numero' },
    { titolo: 'MesiProduzione', chiave: 'mesiProduzione', tipo: 'numero' },
    { titolo: 'CostoFineCiclo', chiave: 'costoFineCiclo', tipo: 'numero', formato: EURO }
  ],
  Fondi: [
    { titolo: 'Nome', chiave: 'nome', tipo: 'testo' },
    { titolo: 'Obiettivo', chiave: 'obiettivo', tipo: 'numero', formato: EURO },
    { titolo: 'RataMensile', chiave: 'rataMensile', tipo: 'numero', formato: EURO },
    { titolo: 'Inizio', chiave: 'inizio', tipo: 'data' },
    { titolo: 'Colore', chiave: 'colore', tipo: 'testo' },
    { titolo: 'Attivo', chiave: 'attivo', tipo: 'bool' }
  ],
  Impostazioni: [
    { titolo: 'Chiave', chiave: 'chiave', tipo: 'testo' },
    { titolo: 'Valore', chiave: 'valore', tipo: 'grezzo' },
    { titolo: 'Descrizione', chiave: 'descrizione', tipo: 'testo' }
  ],
  // Entrate e uscite previste una tantum (pollina, contributi, assicurazione annuale…)
  Previsioni: [
    { titolo: 'Mese', chiave: 'mese', tipo: 'data' },
    { titolo: 'Direzione', chiave: 'direzione', tipo: 'testo' },
    { titolo: 'Categoria', chiave: 'categoria', tipo: 'testo' },
    { titolo: 'Importo', chiave: 'importo', tipo: 'numero', formato: EURO },
    { titolo: 'Nota', chiave: 'nota', tipo: 'testo' }
  ],
  Utenti: [
    { titolo: 'Nome', chiave: 'nome', tipo: 'testo' },
    { titolo: 'Ruolo', chiave: 'ruolo', tipo: 'testo' },
    { titolo: 'Token', chiave: 'token', tipo: 'testo' }
  ]
};

var DATI_INIZIALI = {
  Categorie: [
    { nome: 'Affitto', direzione: 'Uscita', budgetMensile: 1800, budgetVuoto: 0, paroleChiave: 'affitto, canone' },
    { nome: 'Energia', direzione: 'Uscita', budgetMensile: 700, budgetVuoto: 700, paroleChiave: 'enel, energia, luce, elettric, gas' },
    { nome: 'Personale', direzione: 'Uscita', budgetMensile: 800, budgetVuoto: 800, paroleChiave: 'stipendio, salario, inps, busta paga, competenze' },
    { nome: 'Acqua', direzione: 'Uscita', budgetMensile: 100, budgetVuoto: 100, paroleChiave: 'acqua, acquedotto' },
    { nome: 'Deratizzazione', direzione: 'Uscita', budgetMensile: 100, budgetVuoto: 100, paroleChiave: 'derattizz, deratizz, disinfest' },
    { nome: 'Manutenzione', direzione: 'Uscita', budgetMensile: 105, budgetVuoto: 105, paroleChiave: 'manutenz, ricambi, ferramenta' },
    { nome: 'Fine ciclo', direzione: 'Uscita', budgetMensile: 0, budgetVuoto: 0, paroleChiave: '' },
    { nome: 'Assicurazione', direzione: 'Uscita', budgetMensile: 125, budgetVuoto: 125, paroleChiave: 'assicuraz, polizza' },
    { nome: 'Smaltimento capi', direzione: 'Uscita', budgetMensile: 42, budgetVuoto: 42, paroleChiave: 'smaltimento, carcasse' },
    { nome: 'Tasse', direzione: 'Uscita', budgetMensile: 42, budgetVuoto: 42, paroleChiave: 'f24, agenzia entrate, imu, tributi' },
    { nome: 'Altro', direzione: 'Uscita', budgetMensile: 0, budgetVuoto: 0, paroleChiave: '' },
    { nome: 'Soccida', direzione: 'Entrata', budgetMensile: 6500, budgetVuoto: 0, paroleChiave: 'soccida' },
    { nome: 'Pollina', direzione: 'Entrata', budgetMensile: 0, budgetVuoto: 0, paroleChiave: 'pollina' },
    { nome: 'Contributi', direzione: 'Entrata', budgetMensile: 0, budgetVuoto: 0, paroleChiave: 'contribut, agea, psr' },
    { nome: 'Altro', direzione: 'Entrata', budgetMensile: 0, budgetVuoto: 0, paroleChiave: '' }
  ],
  Cicli: [
    { nome: 'Ciclo 2026-28', inizio: '2026-11-26', fineProduzione: '2028-06-30', fineVuoto: '2028-08-31', capi: 15000, mesiProduzione: 19, costoFineCiclo: 7500 }
  ],
  Fondi: [
    { nome: 'Fondo vuoto', obiettivo: 8000, rataMensile: 425, inizio: '2026-12-01', colore: '#2E6B4E', attivo: true },
    { nome: 'Imprevisti', obiettivo: 10000, rataMensile: 500, inizio: '2026-12-01', colore: '#3E7CB1', attivo: true }
  ],
  Impostazioni: [
    { chiave: 'SaldoIniziale', valore: 4000, descrizione: 'Saldo del conto alla data di partenza (€)' },
    { chiave: 'DataSaldoIniziale', valore: '2026-12-01', descrizione: 'Data da cui partono i conti' },
    { chiave: 'SogliaMarginePct', valore: 35, descrizione: 'Sotto questa % di margine mensile compare un avviso' },
    { chiave: 'CicloAttivo', valore: 'Ciclo 2026-28', descrizione: 'Nome del ciclo mostrato in Home' },
    { chiave: 'CartellaFattureDrive', valore: '', descrizione: 'ID cartella Drive per le foto fatture (fase 2)' },
    { chiave: 'GiornoAvvisoEntrate', valore: 10, descrizione: 'Dopo questo giorno del mese la Home avvisa se un’entrata a budget (es. soccida) non è ancora registrata' },
    { chiave: 'ParoleChiavePrelievo', valore: 'plurifonds, fondo pensione', descrizione: 'Import estratto conto: parole che indicano un prelievo del titolare' }
  ],
  Utenti: [
    { nome: 'Titolare', ruolo: 'admin', token: '' }
  ]
};

// Impostazioni: quali chiavi sono date o numeri (il foglio è chiave/valore).
var TIPI_IMPOSTAZIONI = {
  SaldoIniziale: 'numero',
  DataSaldoIniziale: 'data',
  SogliaMarginePct: 'numero',
  CicloAttivo: 'testo',
  CartellaFattureDrive: 'testo',
  ParoleChiavePrelievo: 'testo',
  GiornoAvvisoEntrate: 'numero'
};

/** Da eseguire a mano una volta dall'editor di Apps Script. */
function setup() {
  assicuraStruttura_(true);
  var token = PropertiesService.getScriptProperties().getProperty('TOKEN');
  Logger.log('Struttura pronta. Token impostato: ' + (token ? 'sì' : 'NO — aggiungi la proprietà TOKEN'));
}

/** Controlla fogli e colonne; con forza=true ignora la versione salvata. */
function assicuraStruttura_(forza) {
  var props = PropertiesService.getScriptProperties();
  if (!forza && props.getProperty('VERSIONE_STRUTTURA') === VERSIONE_STRUTTURA) return;

  var ss = SpreadsheetApp.getActive();
  ss.setSpreadsheetTimeZone(TZ);

  Object.keys(SCHEMA).forEach(function (nome) {
    var titoli = SCHEMA[nome].map(function (c) { return c.titolo; });
    var sh = ss.getSheetByName(nome);
    if (!sh) {
      sh = ss.insertSheet(nome);
      sh.getRange(1, 1, 1, titoli.length).setValues([titoli]).setFontWeight('bold');
      sh.setFrozenRows(1);
      var iniziali = DATI_INIZIALI[nome];
      if (iniziali && iniziali.length) {
        if (nome === 'Impostazioni') scriviImpostazioniGrezze_(iniziali);
        else scriviTabella_(nome, iniziali);
      }
      sh.autoResizeColumns(1, titoli.length);
    } else {
      var presenti = sh.getLastColumn() ? intestazioni_(sh).map(String) : [];
      titoli.forEach(function (t) {
        if (presenti.indexOf(t) < 0) {
          var col = sh.getLastColumn() + 1;
          sh.getRange(1, col).setValue(t).setFontWeight('bold');
          presenti.push(t);
        }
      });
    }
  });

  // Elimina il foglio vuoto creato di default da Google ("Foglio1" / "Sheet1").
  ['Foglio1', 'Sheet1', 'Foglio 1'].forEach(function (n) {
    var sh = ss.getSheetByName(n);
    if (sh && sh.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(sh);
  });

  props.setProperty('VERSIONE_STRUTTURA', VERSIONE_STRUTTURA);
}

/** Scrive il foglio Impostazioni rispettando il tipo di ciascuna chiave. */
function scriviImpostazioniGrezze_(righe) {
  var sh = foglio_('Impostazioni');
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).clearContent();
  var valori = righe.map(function (r) {
    var tipo = TIPI_IMPOSTAZIONI[r.chiave];
    var v = tipo === 'data' && r.valore ? isoInData_(r.valore) : r.valore;
    return [r.chiave, v, r.descrizione || ''];
  });
  sh.getRange(2, 1, valori.length, 3).setValues(valori);
  valori.forEach(function (v, i) {
    if (TIPI_IMPOSTAZIONI[v[0]] === 'data') sh.getRange(i + 2, 2).setNumberFormat('dd/mm/yyyy');
  });
}

/** Legge le impostazioni come oggetto { SaldoIniziale: 4000, ... } con i tipi giusti. */
function leggiImpostazioni_() {
  var out = {};
  leggiTabella_('Impostazioni').forEach(function (r) {
    var tipo = TIPI_IMPOSTAZIONI[r.chiave];
    var v = r.valore;
    if (tipo === 'numero') { v = numero_(v); if (isNaN(v)) v = 0; }
    else if (tipo === 'data') v = dataIso_(v);
    else v = eData_(v) ? dataIso_(v) : String(v === null || v === undefined ? '' : v).trim();
    out[r.chiave] = v;
  });
  // valori predefiniti se qualcuno cancella una riga
  DATI_INIZIALI.Impostazioni.forEach(function (d) {
    if (out[d.chiave] === undefined) out[d.chiave] = d.valore;
  });
  return out;
}

/** Salva le impostazioni mantenendo le descrizioni esistenti. */
function salvaImpostazioni_(nuove) {
  var esistenti = leggiTabella_('Impostazioni');
  var descr = {};
  esistenti.forEach(function (r) { descr[r.chiave] = r.descrizione; });
  var correnti = leggiImpostazioni_();
  Object.keys(nuove).forEach(function (k) { correnti[k] = nuove[k]; });
  var righe = Object.keys(correnti).map(function (k) {
    var d = DATI_INIZIALI.Impostazioni.filter(function (x) { return x.chiave === k; })[0];
    return { chiave: k, valore: correnti[k], descrizione: descr[k] || (d ? d.descrizione : '') };
  });
  scriviImpostazioniGrezze_(righe);
}
