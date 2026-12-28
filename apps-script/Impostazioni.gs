/**
 * Impostazioni.gs — lettura e salvataggio dei parametri di base dall'app:
 * saldo iniziale, soglia margine, ciclo attivo, fondi, categorie.
 *
 * Se rinomini una categoria, un fondo o il ciclo, i movimenti già registrati
 * vengono aggiornati con il nuovo nome (l'app manda il nome originale).
 */

function azioniImpostazioni_() {
  return {
    'impostazioni.leggi': { ruoli: ['admin'], fn: impostazioniLeggi_ },
    'impostazioni.salva': { ruoli: ['admin'], fn: impostazioniSalva_ }
  };
}

function impostazioniLeggi_() {
  var imp = leggiImpostazioni_();
  var cicli = leggiTabella_('Cicli');
  var ciclo = cicli.filter(function (c) { return c.nome === imp.CicloAttivo; })[0] || cicli[0] || null;
  return {
    impostazioni: {
      saldoIniziale: imp.SaldoIniziale,
      dataSaldoIniziale: imp.DataSaldoIniziale,
      sogliaMarginePct: imp.SogliaMarginePct,
      paroleChiavePrelievo: imp.ParoleChiavePrelievo || '',
      giornoAvvisoEntrate: imp.GiornoAvvisoEntrate
    },
    ciclo: ciclo && pulisci_(ciclo),
    fondi: leggiTabella_('Fondi').map(pulisci_),
    previsioni: leggiTabella_('Previsioni').map(pulisci_),
    categorie: leggiTabella_('Categorie').map(pulisci_)
  };
}

function pulisci_(o) {
  var c = {};
  Object.keys(o).forEach(function (k) { if (k !== '_riga') c[k] = o[k]; });
  return c;
}

function impostazioniSalva_(p) {
  return conBlocco_(function () {
    var rinomine = 0;

    // --- Impostazioni generali
    if (p.impostazioni) {
      var i = p.impostazioni;
      var saldo = numero_(i.saldoIniziale);
      var soglia = numero_(i.sogliaMarginePct);
      var data = dataIso_(i.dataSaldoIniziale);
      if (isNaN(saldo)) errore_('Saldo iniziale non valido');
      if (isNaN(soglia) || soglia < 0 || soglia > 100) errore_('Soglia margine non valida (0–100)');
      if (!data) errore_('Data del saldo iniziale non valida');
      var nuove = { SaldoIniziale: cent_(saldo), SogliaMarginePct: soglia, DataSaldoIniziale: data };
      if (i.paroleChiavePrelievo !== undefined) nuove.ParoleChiavePrelievo = String(i.paroleChiavePrelievo).trim();
      if (i.giornoAvvisoEntrate !== undefined) {
        var g = Math.round(numero_(i.giornoAvvisoEntrate));
        if (isNaN(g) || g < 0 || g > 28) errore_('Giorno avviso entrate non valido (0–28, 0 = nessun avviso)');
        nuove.GiornoAvvisoEntrate = g;
      }
      salvaImpostazioni_(nuove);
    }

    // --- Ciclo attivo
    if (p.ciclo) {
      var c = p.ciclo;
      var ciclo = {
        nome: String(c.nome || '').trim(),
        inizio: dataIso_(c.inizio),
        fineProduzione: dataIso_(c.fineProduzione),
        fineVuoto: dataIso_(c.fineVuoto),
        capi: Math.round(numero_(c.capi)),
        mesiProduzione: Math.round(numero_(c.mesiProduzione)),
        costoFineCiclo: cent_(numero_(c.costoFineCiclo) || 0)
      };
      if (!ciclo.nome) errore_('Il ciclo deve avere un nome');
      if (!ciclo.inizio || !ciclo.fineProduzione || !ciclo.fineVuoto) errore_('Date del ciclo non valide');
      if (!(ciclo.inizio < ciclo.fineProduzione && ciclo.fineProduzione <= ciclo.fineVuoto)) {
        errore_('Le date del ciclo devono essere in ordine: inizio, fine produzione, fine vuoto');
      }
      if (!(ciclo.capi > 0)) errore_('Numero di capi non valido');
      if (!(ciclo.mesiProduzione > 0)) errore_('Mesi di produzione non validi');

      var cicli = leggiTabella_('Cicli');
      var originale = String(c.nomeOriginale || ciclo.nome);
      if (originale !== ciclo.nome && cicli.some(function (x) { return x.nome === ciclo.nome; })) {
        errore_('Esiste già un ciclo con questo nome');
      }
      var trovato = false;
      cicli = cicli.map(function (x) {
        if (x.nome === originale) { trovato = true; return ciclo; }
        return x;
      });
      if (!trovato) cicli.push(ciclo);
      scriviTabella_('Cicli', cicli);
      if (originale !== ciclo.nome) rinomine += sostituisciInColonna_('Movimenti', 'Ciclo', originale, ciclo.nome);
      salvaImpostazioni_({ CicloAttivo: ciclo.nome });
    }

    // --- Fondi
    if (p.fondi) {
      var nomiFondi = {};
      var fondi = p.fondi.map(function (f) {
        var x = {
          nome: String(f.nome || '').trim(),
          obiettivo: cent_(numero_(f.obiettivo)),
          rataMensile: cent_(numero_(f.rataMensile)),
          inizio: dataIso_(f.inizio),
          colore: /^#[0-9a-f]{6}$/i.test(f.colore) ? f.colore : '#2E6B4E',
          attivo: f.attivo !== false,
          nomeOriginale: f.nomeOriginale ? String(f.nomeOriginale) : ''
        };
        if (!x.nome) errore_('Ogni fondo deve avere un nome');
        if (nomiFondi[x.nome]) errore_('Due fondi con lo stesso nome: ' + x.nome);
        nomiFondi[x.nome] = true;
        if (!(x.obiettivo > 0)) errore_('Obiettivo non valido per ' + x.nome);
        if (!(x.rataMensile >= 0)) errore_('Rata non valida per ' + x.nome);
        if (!x.inizio) errore_('Mese di inizio non valido per ' + x.nome);
        return x;
      });
      fondi.forEach(function (f) {
        if (f.nomeOriginale && f.nomeOriginale !== f.nome) {
          rinomine += sostituisciInColonna_('Movimenti', 'Fondo', f.nomeOriginale, f.nome);
        }
      });
      scriviTabella_('Fondi', fondi);
    }

    // --- Categorie
    if (p.categorie) {
      var chiavi = {};
      var categorie = p.categorie.map(function (c) {
        var x = {
          nome: String(c.nome || '').trim(),
          direzione: String(c.direzione || ''),
          budgetMensile: cent_(numero_(c.budgetMensile) || 0),
          budgetVuoto: cent_(numero_(c.budgetVuoto) || 0),
          paroleChiave: String(c.paroleChiave || '').trim(),
          nomeOriginale: c.nomeOriginale ? String(c.nomeOriginale) : ''
        };
        if (!x.nome) errore_('Ogni categoria deve avere un nome');
        if (DIREZIONI.indexOf(x.direzione) < 0) errore_('Direzione non valida per ' + x.nome);
        var k = x.direzione + '|' + x.nome;
        if (chiavi[k]) errore_('Categoria doppia: ' + x.nome + ' (' + x.direzione + ')');
        chiavi[k] = true;
        if (x.budgetMensile < 0 || x.budgetVuoto < 0) errore_('Budget negativo per ' + x.nome);
        return x;
      });
      categorie.forEach(function (c) {
        if (c.nomeOriginale && c.nomeOriginale !== c.nome) {
          rinomine += rinominaCategoria_(c.nomeOriginale, c.nome, c.direzione);
          if (!p.previsioni) {
            leggiTabella_('Previsioni').forEach(function (x) {
              if (x.categoria === c.nomeOriginale && x.direzione === c.direzione) { x.categoria = c.nome; aggiornaRiga_('Previsioni', x._riga, x); }
            });
          }
        }
      });
      scriviTabella_('Categorie', categorie);
    }

    // --- Previsioni una tantum
    if (p.previsioni) {
      var categorieValide = leggiTabella_('Categorie');
      // se nello stesso salvataggio una categoria è stata rinominata, le previsioni seguono il nuovo nome
      var nuovoNome = {};
      (p.categorie || []).forEach(function (c) {
        if (c.nomeOriginale && c.nomeOriginale !== c.nome) nuovoNome[c.direzione + '|' + c.nomeOriginale] = String(c.nome).trim();
      });
      var previsioni = p.previsioni.map(function (x, n) {
        var cat = String(x.categoria || '').trim();
        var y = {
          mese: dataIso_(String(x.mese || '').length === 7 ? x.mese + '-01' : x.mese),
          direzione: String(x.direzione || ''),
          categoria: nuovoNome[x.direzione + '|' + cat] || cat,
          importo: cent_(numero_(x.importo)),
          nota: String(x.nota || '').trim().slice(0, 200)
        };
        var nomeRiga = 'previsione ' + (n + 1) + (y.nota ? ' (' + y.nota + ')' : '');
        if (!y.mese) errore_('Mese non valido nella ' + nomeRiga);
        y.mese = y.mese.slice(0, 8) + '01';
        if (DIREZIONI.indexOf(y.direzione) < 0) errore_('Direzione non valida nella ' + nomeRiga);
        if (!(y.importo > 0)) errore_('Importo non valido nella ' + nomeRiga);
        if (!categorieValide.some(function (c) { return c.nome === y.categoria && c.direzione === y.direzione; })) {
          errore_('Categoria non valida nella ' + nomeRiga);
        }
        return y;
      }).sort(function (a, b) { return a.mese < b.mese ? -1 : a.mese > b.mese ? 1 : 0; });
      scriviTabella_('Previsioni', previsioni);
    }

    return { salvato: true, movimentiAggiornati: rinomine, impostazioni: impostazioniLeggi_() };
  });
}

/** Rinomina la categoria solo nei movimenti della stessa direzione ("Altro" esiste in entrambe). */
function rinominaCategoria_(vecchio, nuovo, direzione) {
  var sh = foglio_('Movimenti');
  if (!sh || sh.getLastRow() < 2) return 0;
  var intest = intestazioni_(sh).map(String);
  var colCat = intest.indexOf('Categoria'), colDir = intest.indexOf('Direzione');
  if (colCat < 0 || colDir < 0) return 0;
  var range = sh.getRange(2, 1, sh.getLastRow() - 1, intest.length);
  var valori = range.getValues();
  var n = 0;
  valori.forEach(function (r) {
    if (String(r[colCat]).trim() === vecchio && String(r[colDir]).trim() === direzione) { r[colCat] = nuovo; n++; }
  });
  if (n) sh.getRange(2, colCat + 1, valori.length, 1).setValues(valori.map(function (r) { return [r[colCat]]; }));
  return n;
}
