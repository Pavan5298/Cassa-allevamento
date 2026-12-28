/**
 * Main.gs — punto di ingresso dell'API.
 *
 * L'app manda una POST con corpo JSON (Content-Type text/plain per evitare
 * il controllo CORS preliminare):  { token, action, payload }
 * e riceve:  { ok: true, dati: ... }  oppure  { ok: false, errore, codice }.
 *
 * Ogni modulo (Conti, Impostazioni, in futuro Calendario...) dichiara le sue
 * azioni in una funzione azioniXxx_() e va aggiunto all'elenco qui sotto.
 */

function elencoAzioni_() {
  return Object.assign({},
    azioniSistema_(),
    azioniConti_(),
    azioniImpostazioni_(),
    azioniImporta_(),
    azioniMovimenti_(),
    azioniGrafici_(),
    azioniCiclo_()
    // in futuro: azioniCalendario_(), azioniDocumenti_()
  );
}

function azioniSistema_() {
  return {
    'sistema.ping': {
      ruoli: RUOLI,
      fn: function (payload, utente) {
        return { utente: utente.nome, ruolo: utente.ruolo, ora: adessoIso_() };
      }
    }
  };
}

function doPost(e) {
  var risposta;
  try {
    var richiesta = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    assicuraStruttura_(false);
    var utente = autentica_(richiesta.token);
    var azione = elencoAzioni_()[richiesta.action];
    if (!azione) errore_('Azione sconosciuta: ' + richiesta.action, 'AZIONE');
    if (azione.ruoli.indexOf(utente.ruolo) < 0) errore_('Non autorizzato per questa funzione', 'RUOLO');
    risposta = { ok: true, dati: azione.fn(richiesta.payload || {}, utente) };
  } catch (err) {
    if (err instanceof ErroreUtente) {
      risposta = { ok: false, errore: err.message, codice: err.codice };
    } else {
      console.error(err && err.stack ? err.stack : err);
      risposta = { ok: false, errore: 'Errore interno: ' + (err && err.message ? err.message : err), codice: 'INTERNO' };
    }
  }
  return ContentService.createTextOutput(JSON.stringify(risposta))
    .setMimeType(ContentService.MimeType.JSON);
}

/** Aprendo l'indirizzo nel browser si vede solo che l'API è attiva: nessun dato senza token. */
function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ ok: true, messaggio: 'API Cassa allevamento attiva' }))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Il token principale (titolare, ruolo admin) sta nelle Proprietà dello script
 * con nome TOKEN. In futuro altri utenti potranno avere un token nel foglio Utenti.
 */
function autentica_(token) {
  token = String(token || '').trim();
  if (!token) errore_('Token mancante', 'AUTH');
  // trim: uno spazio o un a capo copiato per sbaglio nelle Proprietà script non deve bloccare l'accesso
  var principale = String(PropertiesService.getScriptProperties().getProperty('TOKEN') || '').trim();
  if (!principale) {
    errore_('Questo script non ha la proprietà TOKEN. Controlla che l\'URL nell\'app sia quello del progetto ' +
      'in cui hai impostato il token (Esegui il deployment → Gestisci deployment).', 'AUTH');
  }
  if (token === principale) {
    var titolare = leggiTabella_('Utenti').filter(function (u) { return !u.token; })[0];
    return { nome: titolare ? titolare.nome : 'Titolare', ruolo: 'admin' };
  }
  var u = leggiTabella_('Utenti').filter(function (x) { return x.token && x.token === token; })[0];
  if (u && RUOLI.indexOf(u.ruolo) >= 0) return { nome: u.nome, ruolo: u.ruolo };
  Utilities.sleep(500); // rallenta i tentativi a caso
  errore_('Token non valido', 'AUTH');
}

/** Esegue fn con il blocco dello script, per evitare scritture sovrapposte. */
function conBlocco_(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) errore_('Server occupato, riprova tra qualche secondo', 'OCCUPATO');
  try { return fn(); } finally { lock.releaseLock(); }
}
