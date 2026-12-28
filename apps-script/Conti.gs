/**
 * Conti.gs — modulo Conti: movimenti e calcoli.
 *
 * Regole:
 *  - Tipi di movimento: Ordinaria (entra nel margine), Investimento (muove la
 *    cassa ma non il margine), Prelievo (soldi presi dal titolare: esce dalla
 *    cassa, non entra nel margine).
 *  - I fondi si riempiono da soli: ogni mese, dal mese di Inizio, il fondo
 *    accantona la sua rata finché non raggiunge l'obiettivo. Non servono
 *    movimenti di accantonamento.
 *  - Un'uscita con il campo Fondo compilato è "pagata da quel fondo": il saldo
 *    del fondo scende (e dal mese dopo riprende a riempirsi con la rata).
 *  - Cassa libera = cassa totale − saldi dei fondi.
 *
 * I calcoli sono in funzioni "pure" (calcola...) che non toccano il foglio:
 * si possono provare anche fuori da Google.
 */

function azioniConti_() {
  return {
    'conti.riepilogo': { ruoli: ['admin'], fn: contiRiepilogo_ },
    'conti.aggiungiMovimento': { ruoli: ['admin'], fn: contiAggiungiMovimento_ }
  };
}

// ---------- Azioni ----------

function contiRiepilogo_() {
  return calcolaRiepilogo_({
    movimenti: leggiTabella_('Movimenti'),
    fondi: leggiTabella_('Fondi'),
    categorie: leggiTabella_('Categorie'),
    cicli: leggiTabella_('Cicli'),
    impostazioni: leggiImpostazioni_(),
    oggi: oggiIso_()
  });
}

function contiAggiungiMovimento_(p) {
  return conBlocco_(function () {
    var categorie = leggiTabella_('Categorie');
    var fondi = leggiTabella_('Fondi');
    var cicli = leggiTabella_('Cicli');
    var mov = validaMovimento_(p, categorie, fondi);

    // Idempotenza: se l'app rimanda lo stesso movimento (rete ballerina), non si duplica.
    var esistente = leggiTabella_('Movimenti').filter(function (m) { return m.id === mov.id; })[0];
    if (!esistente) {
      if (p.foto) mov.linkFattura = salvaFattura_(p.foto, mov);
      mov.ciclo = cicloPerData_(cicli, mov.data) || leggiImpostazioni_().CicloAttivo || '';
      mov.creatoIl = adessoIso_();
      aggiungiRiga_('Movimenti', mov);
    }
    return { movimento: esistente || mov, riepilogo: contiRiepilogo_() };
  });
}

function validaMovimento_(p, categorie, fondi) {
  var m = {
    id: String(p.id || Utilities.getUuid()).slice(0, 40),
    data: dataIso_(p.data),
    direzione: String(p.direzione || ''),
    importo: cent_(numero_(p.importo)),
    categoria: String(p.categoria || '').trim(),
    tipo: String(p.tipo || 'Ordinaria'),
    fondo: String(p.fondo || '').trim(),
    descrizione: String(p.descrizione || '').trim().slice(0, 500),
    fonte: String(p.fonte || 'Manuale'),
    linkFattura: String(p.linkFattura || ''),
    rifBanca: String(p.rifBanca || '')
  };
  if (!m.data) errore_('Data non valida');
  if (DIREZIONI.indexOf(m.direzione) < 0) errore_('Direzione non valida');
  if (!(m.importo > 0)) errore_("L'importo deve essere maggiore di zero");
  if (TIPI_MOVIMENTO.indexOf(m.tipo) < 0) errore_('Tipo non valido');
  if (FONTI.indexOf(m.fonte) < 0) errore_('Fonte non valida');
  if (m.tipo === 'Prelievo' && m.direzione !== 'Uscita') errore_('Un prelievo è sempre un’uscita');

  if (m.categoria) {
    var ok = categorie.some(function (c) { return c.nome === m.categoria && c.direzione === m.direzione; });
    if (!ok) errore_('Categoria "' + m.categoria + '" non valida per una ' + m.direzione.toLowerCase());
  } else if (m.tipo !== 'Prelievo') {
    errore_('Scegli una categoria');
  }
  if (m.fondo) {
    if (m.direzione !== 'Uscita') errore_('Solo le uscite possono essere pagate da un fondo');
    if (!fondi.some(function (f) { return f.nome === m.fondo; })) errore_('Fondo "' + m.fondo + '" inesistente');
  }
  return m;
}

// ---------- Calcoli (funzioni pure) ----------

/** "aaaa-mm" + n mesi */
function aggiungiMesi_(mese, n) {
  var a = Number(mese.slice(0, 4)), m = Number(mese.slice(5, 7)) - 1 + n;
  a += Math.floor(m / 12);
  m = ((m % 12) + 12) % 12;
  return a + '-' + ('0' + (m + 1)).slice(-2);
}

/** Numero di mesi da meseA a meseB ("aaaa-mm"); 0 se uguali. */
function mesiTra_(meseA, meseB) {
  return (Number(meseB.slice(0, 4)) - Number(meseA.slice(0, 4))) * 12 +
    (Number(meseB.slice(5, 7)) - Number(meseA.slice(5, 7)));
}

/** Nome del ciclo che contiene la data (dall'inizio alla fine del vuoto). */
function cicloPerData_(cicli, iso) {
  var c = cicli.filter(function (x) { return x.inizio && x.fineVuoto && x.inizio <= iso && iso <= x.fineVuoto; })[0];
  return c ? c.nome : '';
}

/**
 * Situazione del ciclo a una certa data.
 * Il mese di produzione si conta all'indietro dalla fine produzione:
 * con 19 mesi e fine a giugno 2028, dicembre 2026 è il mese 1.
 */
function calcolaStatoCiclo_(ciclo, oggi) {
  if (!ciclo) return null;
  var mese = oggi.slice(0, 7);
  var meseFineProd = ciclo.fineProduzione.slice(0, 7);
  var meseFineVuoto = ciclo.fineVuoto.slice(0, 7);
  var mesiProd = Math.max(1, Math.round(ciclo.mesiProduzione || 0) || (mesiTra_(ciclo.inizio.slice(0, 7), meseFineProd) + 1));
  var mesiVuoto = Math.max(0, mesiTra_(meseFineProd, meseFineVuoto));
  var stato = { nome: ciclo.nome, capi: ciclo.capi, mesiProduzione: mesiProd, mesiVuoto: mesiVuoto };
  if (oggi < ciclo.inizio) {
    stato.fase = 'prima';
  } else if (oggi <= ciclo.fineProduzione) {
    stato.fase = 'produzione';
    stato.mese = Math.min(mesiProd, Math.max(1, mesiProd - mesiTra_(mese, meseFineProd)));
  } else if (oggi <= ciclo.fineVuoto) {
    stato.fase = 'vuoto';
    stato.mese = Math.max(1, mesiTra_(meseFineProd, mese));
  } else {
    stato.fase = 'concluso';
  }
  return stato;
}

/**
 * Simula mese per mese un fondo: all'inizio di ogni mese entra la rata
 * (senza superare l'obiettivo), poi si tolgono le uscite pagate dal fondo.
 * Il saldo non scende sotto zero: la parte eccedente è pagata dalla cassa libera.
 */
function calcolaFondo_(fondo, movimenti, oggi) {
  var meseOggi = oggi.slice(0, 7);
  var utilizzi = {};
  movimenti.forEach(function (m) {
    if (m.direzione === 'Uscita' && m.fondo === fondo.nome) {
      var k = m.data.slice(0, 7);
      utilizzi[k] = (utilizzi[k] || 0) + m.importo;
    }
  });
  var saldo = 0, accantonato = 0, usato = 0;
  var obiettivo = Math.max(0, fondo.obiettivo || 0);
  var rata = Math.max(0, fondo.rataMensile || 0);
  if (fondo.attivo && fondo.inizio) {
    var mese = fondo.inizio.slice(0, 7);
    for (var i = 0; mese <= meseOggi && i < 600; i++, mese = aggiungiMesi_(mese, 1)) {
      var quota = Math.min(rata, Math.max(0, obiettivo - saldo));
      saldo += quota; accantonato += quota;
      var u = utilizzi[mese] || 0;
      var tolto = Math.min(saldo, u);
      saldo -= tolto; usato += tolto;
    }
  }
  saldo = cent_(saldo);
  var raggiuntoIl = null;
  if (saldo >= obiettivo) raggiuntoIl = 'raggiunto';
  else if (fondo.attivo && rata > 0) raggiuntoIl = aggiungiMesi_(meseOggi, Math.ceil((obiettivo - saldo) / rata));
  return {
    nome: fondo.nome,
    colore: fondo.colore || '#2E6B4E',
    obiettivo: obiettivo,
    rataMensile: rata,
    attivo: !!fondo.attivo,
    saldo: saldo,
    accantonato: cent_(accantonato),
    usato: cent_(usato),
    pct: obiettivo > 0 ? Math.min(100, Math.round(saldo / obiettivo * 1000) / 10) : 0,
    raggiuntoIl: raggiuntoIl
  };
}

/** Totali di un insieme di movimenti. */
function totaliMovimenti_(movs) {
  var t = { entrate: 0, uscite: 0, entrateOrdinarie: 0, usciteOrdinarie: 0, investimenti: 0, prelievi: 0 };
  movs.forEach(function (m) {
    if (m.direzione === 'Entrata') {
      t.entrate += m.importo;
      if (m.tipo === 'Ordinaria') t.entrateOrdinarie += m.importo;
    } else {
      t.uscite += m.importo;
      if (m.tipo === 'Ordinaria') t.usciteOrdinarie += m.importo;
      if (m.tipo === 'Investimento') t.investimenti += m.importo;
      if (m.tipo === 'Prelievo') t.prelievi += m.importo;
    }
  });
  Object.keys(t).forEach(function (k) { t[k] = cent_(t[k]); });
  return t;
}

/** Riepilogo per la Home. */
function calcolaRiepilogo_(d) {
  var imp = d.impostazioni;
  var oggi = d.oggi;
  var mese = oggi.slice(0, 7);
  var movs = d.movimenti.filter(function (m) { return m.data && m.importo > 0; });

  // Cassa: saldo iniziale + tutti i movimenti dalla data di partenza
  var partenza = imp.DataSaldoIniziale || '0000-00-00';
  var movCassa = movs.filter(function (m) { return m.data >= partenza && m.data <= oggi; });
  var tCassa = totaliMovimenti_(movCassa);
  var cassaTotale = cent_((imp.SaldoIniziale || 0) + tCassa.entrate - tCassa.uscite);

  // Fondi
  var fondi = d.fondi.map(function (f) { return calcolaFondo_(f, movCassa, oggi); });
  var totaleFondi = cent_(fondi.reduce(function (s, f) { return s + f.saldo; }, 0));
  var cassaLibera = cent_(cassaTotale - totaleFondi);

  // Mese corrente
  var movMese = movs.filter(function (m) { return m.data.slice(0, 7) === mese; });
  var t = totaliMovimenti_(movMese);
  var margine = cent_(t.entrateOrdinarie - t.usciteOrdinarie);
  var marginePct = t.entrateOrdinarie > 0 ? Math.round(margine / t.entrateOrdinarie * 1000) / 10 : null;
  var soglia = imp.SogliaMarginePct || 0;

  var perCategoria = {};
  movMese.forEach(function (m) {
    if (m.direzione === 'Uscita' && m.tipo === 'Ordinaria') {
      perCategoria[m.categoria] = (perCategoria[m.categoria] || 0) + m.importo;
    }
  });
  var uscitePerCategoria = Object.keys(perCategoria).map(function (k) {
    return {
      nome: k,
      importo: cent_(perCategoria[k]),
      pctEntrate: t.entrateOrdinarie > 0 ? Math.round(perCategoria[k] / t.entrateOrdinarie * 1000) / 10 : null
    };
  }).sort(function (a, b) { return b.importo - a.importo; });

  // Ciclo
  var nomeCiclo = imp.CicloAttivo || cicloPerData_(d.cicli, oggi);
  var ciclo = d.cicli.filter(function (c) { return c.nome === nomeCiclo; })[0] || d.cicli[0];
  var statoCiclo = calcolaStatoCiclo_(ciclo, oggi);

  // Avvisi
  var avvisi = [];
  if (marginePct !== null && marginePct < soglia) {
    avvisi.push({ tipo: 'margine', testo: 'Margine del mese al ' + marginePct.toLocaleString('it-IT') + '%, sotto la soglia del ' + soglia + '%' });
  }
  // Entrate a budget (es. soccida) non ancora registrate dopo il giorno indicato
  var giornoAvviso = imp.GiornoAvvisoEntrate || 0;
  if (giornoAvviso > 0 && Number(oggi.slice(8, 10)) > giornoAvviso && statoCiclo &&
      (statoCiclo.fase === 'produzione' || statoCiclo.fase === 'vuoto')) {
    d.categorie.forEach(function (c) {
      var budget = statoCiclo.fase === 'vuoto' ? c.budgetVuoto : c.budgetMensile;
      if (c.direzione !== 'Entrata' || !(budget > 0)) return;
      var presente = movMese.some(function (m) { return m.direzione === 'Entrata' && m.categoria === c.nome; });
      if (!presente) {
        avvisi.push({ tipo: 'entrata', testo: c.nome + ' di ' + NOMI_MESI[Number(mese.slice(5, 7)) - 1] +
          ' non ancora registrata (a budget ' + euroTesto_(budget) + ')' });
      }
    });
  }
  if (cassaLibera < 0) {
    avvisi.push({ tipo: 'cassa', testo: 'La cassa non copre i fondi: mancano ' + Math.round(-cassaLibera) + ' €' });
  }

  var ultimi = movs.slice().sort(function (a, b) {
    return a.data === b.data ? (b.creatoIl > a.creatoIl ? 1 : -1) : (b.data > a.data ? 1 : -1);
  }).slice(0, 5).map(movimentoPerApp_);

  return {
    oggi: oggi,
    mese: mese,
    ciclo: statoCiclo,
    cassa: {
      totale: cassaTotale,
      libera: cassaLibera,
      fondi: totaleFondi,
      variazioneMese: cent_(t.entrate - t.uscite)
    },
    meseCorrente: {
      entrate: t.entrateOrdinarie,
      uscite: t.usciteOrdinarie,
      investimenti: t.investimenti,
      prelievi: t.prelievi,
      margine: margine,
      marginePct: marginePct,
      soglia: soglia,
      uscitePerCategoria: uscitePerCategoria
    },
    fondi: fondi,
    ultimi: ultimi,
    avvisi: avvisi,
    // dati che servono al modulo "Nuovo movimento", così funziona anche dalla cache
    config: {
      categorie: d.categorie.map(function (c) { return { nome: c.nome, direzione: c.direzione }; }),
      fondi: fondi.filter(function (f) { return f.attivo; }).map(function (f) { return { nome: f.nome, colore: f.colore, saldo: f.saldo }; })
    }
  };
}

/** 6500 → "6.500 €" (Intl in italiano non raggruppa le migliaia sotto 10.000) */
function euroTesto_(n) {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' €';
}

var NOMI_MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];

function movimentoPerApp_(m) {
  return {
    id: m.id, data: m.data, direzione: m.direzione, importo: m.importo,
    categoria: m.categoria, tipo: m.tipo, fondo: m.fondo, descrizione: m.descrizione,
    ciclo: m.ciclo, fonte: m.fonte, linkFattura: m.linkFattura
  };
}
