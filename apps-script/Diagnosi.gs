/**
 * Diagnosi.gs — controlli da eseguire a mano dall'editor in caso di problemi.
 * Non mostra mai il token intero: solo lunghezza, primi e ultimi caratteri.
 *
 * Uso: scegli "diagnosiToken" nel menu a tendina in alto e premi Esegui,
 * poi leggi il "Log di esecuzione" in basso.
 */
function diagnosiToken() {
  var props = PropertiesService.getScriptProperties();
  var chiavi = props.getKeys();
  Logger.log('Proprietà script trovate in QUESTO progetto: ' + JSON.stringify(chiavi));

  var t = props.getProperty('TOKEN');
  if (t === null) {
    var simile = chiavi.filter(function (k) { return k.trim().toUpperCase() === 'TOKEN'; })[0];
    Logger.log(simile
      ? 'TOKEN NON trovato, ma c\'è "' + simile + '": il nome deve essere esattamente TOKEN (maiuscolo, senza spazi).'
      : 'TOKEN NON trovato in questo progetto.');
  } else {
    var avvisi = [];
    if (t !== t.trim()) avvisi.push('ha spazi o a capo all\'inizio o alla fine');
    if (/[^\x21-\x7E]/.test(t.trim())) avvisi.push('contiene caratteri speciali (lettere accentate, trattini lunghi, virgolette tipografiche o spazi)');
    Logger.log('TOKEN trovato: ' + t.length + ' caratteri, inizia con "' + t.slice(0, 3) + '", finisce con "' + t.slice(-3) + '".');
    Logger.log(avvisi.length ? 'ATTENZIONE: il token ' + avvisi.join(' e ') + '.' : 'Il token non contiene caratteri problematici.');
  }

  Logger.log('Ultimo controllo: in questo editor apri "Esegui il deployment → Gestisci deployment" e confronta ' +
    'l\'URL dell\'app web con quello inserito nell\'app sul telefono. Devono essere identici: se sono diversi, ' +
    'l\'app sta chiamando un altro progetto.');
}
