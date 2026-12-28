/**
 * Importa.gs — import dell'estratto conto (CSV della banca).
 *
 * Il telefono legge il file e manda le righe; lo script:
 *  1. (anteprima) propone categoria e tipo con le ParoleChiave delle categorie,
 *     riconosce le righe già importate e quelle forse già inserite a mano;
 *  2. (importa) salva le righe confermate, con Fonte = Banca.
 *
 * Ogni riga importata ha un'impronta (RifBanca) calcolata da data, direzione,
 * importo e descrizione originale: importare due volte lo stesso file non crea doppioni.
 */

function azioniImporta_() {
  return {
    'conti.anteprimaImport': { ruoli: ['admin'], fn: importaAnteprima_ },
    'conti.importaMovimenti': { ruoli: ['admin'], fn: importaMovimenti_ }
  };
}

function importaAnteprima_(p) {
  var righe = validaRigheBanca_(p.righe);
  var movimenti = leggiTabella_('Movimenti');
  var categorie = leggiTabella_('Categorie');
  var imp = leggiImpostazioni_();
  var proposte = calcolaAnteprimaImport_(righe, movimenti, categorie, imp, impronta_);
  var riepilogo = contiRiepilogo_();
  return {
    righe: proposte,
    cassaTotale: riepilogo.cassa.totale,
    dataSaldoIniziale: imp.DataSaldoIniziale,
    oggi: oggiIso_(),
    categorie: categorie.map(function (c) { return { nome: c.nome, direzione: c.direzione }; })
  };
}

function importaMovimenti_(p) {
  if (!Array.isArray(p.movimenti) || !p.movimenti.length) errore_('Nessun movimento da importare');
  if (p.movimenti.length > 1000) errore_('Troppi movimenti in una volta (massimo 1000)');
  return conBlocco_(function () {
    var categorie = leggiTabella_('Categorie');
    var fondi = leggiTabella_('Fondi');
    var cicli = leggiTabella_('Cicli');
    var imp = leggiImpostazioni_();
    var giaPresenti = {};
    leggiTabella_('Movimenti').forEach(function (m) { if (m.rifBanca) giaPresenti[m.rifBanca] = true; });

    var nuovi = [], saltati = 0, adesso = adessoIso_();
    p.movimenti.forEach(function (x, i) {
      if (!x.rifBanca || giaPresenti[x.rifBanca]) { saltati++; return; }
      var m;
      try {
        m = validaMovimento_({
          id: Utilities.getUuid(), data: x.data, direzione: x.direzione, importo: x.importo,
          categoria: x.categoria, tipo: x.tipo, descrizione: x.descrizione,
          fonte: 'Banca', rifBanca: x.rifBanca
        }, categorie, fondi);
      } catch (e) {
        if (e instanceof ErroreUtente) errore_('Riga ' + (i + 1) + ' (' + x.data + ', ' + x.importo + ' €): ' + e.message);
        throw e;
      }
      m.ciclo = cicloPerData_(cicli, m.data) || imp.CicloAttivo || '';
      m.creatoIl = adesso;
      giaPresenti[m.rifBanca] = true;
      nuovi.push(m);
    });
    aggiungiRighe_('Movimenti', nuovi);
    return { importati: nuovi.length, saltati: saltati, riepilogo: contiRiepilogo_() };
  });
}

function validaRigheBanca_(righe) {
  if (!Array.isArray(righe) || !righe.length) errore_('Il file non contiene movimenti');
  if (righe.length > 1000) errore_('Troppe righe in un file (massimo 1000): esporta un periodo più breve');
  return righe.map(function (r, i) {
    var x = {
      data: dataIso_(r.data),
      direzione: String(r.direzione || ''),
      importo: cent_(numero_(r.importo)),
      descrizione: String(r.descrizione || '').slice(0, 1000),
      occorrenza: Math.max(1, Math.round(numero_(r.occorrenza) || 1))
    };
    if (!x.data || DIREZIONI.indexOf(x.direzione) < 0 || !(x.importo > 0)) errore_('Riga ' + (i + 1) + ' del file non valida');
    return x;
  });
}

// ---------- Funzioni pure (provabili fuori da Google) ----------

/** Elenco di parole chiave da un testo "enel, luce,  gas" → ['enel','luce','gas'] */
function paroleChiave_(testo) {
  return String(testo || '').toLowerCase().split(/[,;\n]/)
    .map(function (s) { return s.trim(); })
    .filter(function (s) { return s.length >= 2; });
}

/**
 * Propone categoria e tipo per una descrizione della banca.
 * Vince la parola chiave più lunga trovata (più specifica). Se nessuna corrisponde: "Altro", da controllare.
 */
function classificaRiga_(descrizione, direzione, categorie, testoPrelievo) {
  var d = String(descrizione).toLowerCase();
  if (direzione === 'Uscita') {
    var p = paroleChiave_(testoPrelievo).filter(function (k) { return d.indexOf(k) >= 0; });
    if (p.length) return { tipo: 'Prelievo', categoria: '', classificata: true, parola: p[0] };
  }
  var migliore = null;
  categorie.forEach(function (c) {
    if (c.direzione !== direzione) return;
    paroleChiave_(c.paroleChiave).forEach(function (k) {
      if (d.indexOf(k) >= 0 && (!migliore || k.length > migliore.parola.length)) migliore = { categoria: c.nome, parola: k };
    });
  });
  if (migliore) return { tipo: 'Ordinaria', categoria: migliore.categoria, classificata: true, parola: migliore.parola };
  var altro = categorie.filter(function (c) { return c.direzione === direzione && c.nome === 'Altro'; })[0];
  return { tipo: 'Ordinaria', categoria: altro ? altro.nome : '', classificata: false, parola: '' };
}

/** Accorcia la descrizione della banca togliendo codici che non servono a capire la spesa. */
function pulisciDescrizione_(testo) {
  var s = String(testo || '')
    .replace(/\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b/g, '')                 // IBAN
    .replace(/\b[A-Z]{6}\d{2}[A-Z]\d{2}[A-Z]\d{3}[A-Z]\b/g, '')       // codice fiscale
    .replace(/ID\.?\s?MSG\.?:?\s*\S+/gi, '')
    .replace(/ID\.?\s?END TO END:?\s*\S+/gi, '')
    .replace(/ID Pag\s*\S+/gi, '')
    .replace(/\bTXI\s*\S+/gi, '')
    .replace(/Coordinate benef:?/gi, '')
    .replace(/RICON\.?\s?\d?\.?:?/gi, '·')
    .replace(/\s*-\s*SCT\b/gi, '')
    .replace(/^(DISPOSIZIONE|ACCREDITO|ADDEBITO)\s+BONIFICO\b/i, '')
    .replace(/\bA\s+fav\.?:?/gi, '')
    .replace(/^[\s·\-:]+/, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s*,\s*$/, '')
    .trim();
  return s.length > 160 ? s.slice(0, 157) + '…' : s;
}

/** Differenza in giorni tra due date ISO. */
function giorniTra_(a, b) {
  return Math.round((isoInDataPura_(b) - isoInDataPura_(a)) / 86400000);
}
function isoInDataPura_(iso) {
  var p = iso.split('-').map(Number);
  return Date.UTC(p[0], p[1] - 1, p[2]);
}

/**
 * Per ogni riga del file: impronta, stato e proposta di categoria.
 * Stati: nuovo | importato (già nel foglio) | forseDoppione (simile a un movimento inserito a mano)
 *        | primaDellaPartenza (prima della data del saldo iniziale: non conterebbe nella cassa)
 */
function calcolaAnteprimaImport_(righe, movimenti, categorie, imp, fnImpronta) {
  var rifPresenti = {};
  movimenti.forEach(function (m) { if (m.rifBanca) rifPresenti[m.rifBanca] = true; });
  var manuali = movimenti.filter(function (m) { return m.fonte !== 'Banca' && m.fonte !== 'Contanti'; });
  var usati = {};
  var partenza = imp.DataSaldoIniziale || '0000-00-00';

  return righe.map(function (r) {
    var rif = fnImpronta([r.data, r.direzione, r.importo.toFixed(2), r.descrizione, r.occorrenza].join('|'));
    var cl = classificaRiga_(r.descrizione, r.direzione, categorie, imp.ParoleChiavePrelievo);
    var out = {
      rifBanca: rif, data: r.data, direzione: r.direzione, importo: r.importo,
      descrizione: pulisciDescrizione_(r.descrizione),
      categoria: cl.categoria, tipo: cl.tipo, classificata: cl.classificata, parola: cl.parola,
      stato: 'nuovo', nota: ''
    };
    if (rifPresenti[rif]) {
      out.stato = 'importato'; out.nota = 'Già importato';
    } else {
      var simile = manuali.filter(function (m) {
        return !usati[m.id] && m.direzione === r.direzione && Math.abs(m.importo - r.importo) < 0.005 &&
          Math.abs(giorniTra_(m.data, r.data)) <= 5;
      })[0];
      if (simile) {
        usati[simile.id] = true;
        out.stato = 'forseDoppione';
        out.nota = 'Forse già inserito a mano il ' + simile.data.split('-').reverse().join('/') +
          (simile.categoria ? ' (' + simile.categoria + ')' : '');
      } else if (r.data < partenza) {
        out.stato = 'primaDellaPartenza';
        out.nota = 'Prima della data di partenza dei conti: non conterebbe nella cassa';
      }
    }
    return out;
  });
}
