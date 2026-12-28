/**
 * Ciclo.gs — schermata Ciclo: budget contro reale per categoria, € a capo,
 * proiezione della cassa fino alla fine del vuoto.
 *
 * Regole (le stesse dei Grafici):
 *  - budget di un mese per categoria = BudgetMensile (produzione) o BudgetVuoto (vuoto)
 *    + previsioni una tantum di quel mese; il costo di fine ciclo è diviso sui mesi di vuoto
 *    e attribuito alla categoria "Fine ciclo" (se non esiste, a una voce con quel nome);
 *  - reale = movimenti Ordinaria dentro i mesi del ciclo;
 *  - proiezione di una categoria = reale dei mesi chiusi + per il mese in corso il maggiore
 *    tra reale e budget + budget dei mesi futuri.
 */

var NOME_FINE_CICLO = 'Fine ciclo';

function azioniCiclo_() {
  return { 'conti.ciclo': { ruoli: ['admin'], fn: cicloDati_ } };
}

function cicloDati_() {
  var imp = leggiImpostazioni_();
  var cicli = leggiTabella_('Cicli');
  var ciclo = cicli.filter(function (c) { return c.nome === imp.CicloAttivo; })[0] || cicli[0];
  if (!ciclo) errore_('Nessun ciclo impostato');
  return calcolaCiclo_({
    ciclo: ciclo,
    movimenti: leggiTabella_('Movimenti'),
    categorie: leggiTabella_('Categorie'),
    previsioni: leggiTabella_('Previsioni'),
    oggi: oggiIso_(),
    riepilogo: contiRiepilogo_(),
    fondiGrezzi: leggiTabella_('Fondi')
  });
}

/** Budget e reale per categoria e per mese del ciclo. */
function categorieCiclo_(d) {
  var ciclo = d.ciclo;
  var meseOggi = d.oggi.slice(0, 7);
  var mesi = mesiDelCiclo_(ciclo);
  var primo = mesi[0].mese, ultimo = mesi[mesi.length - 1].mese;
  var mesiVuoto = mesi.filter(function (m) { return m.fase === 'vuoto'; }).length;
  var fineCicloMese = mesiVuoto ? (ciclo.costoFineCiclo || 0) / mesiVuoto : 0;

  var righe = {};
  var riga = function (dir, nome) {
    var k = dir + '|' + nome;
    if (!righe[k]) righe[k] = { nome: nome, direzione: dir, prod: 0, vuoto: 0, extra: {}, reale: {} };
    return righe[k];
  };
  d.categorie.forEach(function (c) {
    if (c.direzione !== 'Entrata' && c.direzione !== 'Uscita') return;
    var r = riga(c.direzione, c.nome);
    r.prod = c.budgetMensile || 0;
    r.vuoto = c.budgetVuoto || 0;
  });
  if (fineCicloMese > 0) riga('Uscita', NOME_FINE_CICLO).fineCiclo = fineCicloMese;
  d.previsioni.forEach(function (p) {
    var k = p.mese.slice(0, 7);
    var r = riga(p.direzione, p.categoria);
    r.extra[k] = (r.extra[k] || 0) + (p.importo || 0);
  });
  d.movimenti.forEach(function (m) {
    if (!m.data || m.tipo !== 'Ordinaria' || m.data > d.oggi) return;
    var k = m.data.slice(0, 7);
    if (k < primo || k > ultimo) return;
    var r = riga(m.direzione, m.categoria || 'Altro');
    r.reale[k] = (r.reale[k] || 0) + m.importo;
  });

  var budgetMese = function (r, m) {
    return (m.fase === 'vuoto' ? r.vuoto + (r.fineCiclo || 0) : r.prod) + (r.extra[m.mese] || 0);
  };

  return {
    mesi: mesi,
    righe: Object.keys(righe).map(function (k) {
      var r = righe[k];
      var t = { budgetCiclo: 0, budgetFinora: 0, realeFinora: 0, proiezione: 0, budgetMesi: {} };
      mesi.forEach(function (m) {
        var b = budgetMese(r, m), re = r.reale[m.mese] || 0;
        t.budgetMesi[m.mese] = b;
        t.budgetCiclo += b;
        if (m.mese <= meseOggi) { t.budgetFinora += b; t.realeFinora += re; }
        t.proiezione += m.mese < meseOggi ? re : m.mese === meseOggi ? Math.max(re, b) : b;
      });
      return {
        nome: r.nome, direzione: r.direzione,
        budgetCiclo: cent_(t.budgetCiclo), budgetFinora: cent_(t.budgetFinora),
        realeFinora: cent_(t.realeFinora), proiezione: cent_(t.proiezione),
        realeMeseCorrente: cent_(r.reale[meseOggi] || 0), budgetMeseCorrente: cent_(t.budgetMesi[meseOggi] || 0),
        budgetMesi: t.budgetMesi
      };
    })
  };
}

function calcolaCiclo_(d) {
  var ciclo = d.ciclo;
  var meseOggi = d.oggi.slice(0, 7);
  var capi = ciclo.capi || 0;
  var cc = categorieCiclo_(d);
  var mesi = cc.mesi;
  var ultimo = mesi[mesi.length - 1].mese;

  var somma = function (dir, campo) {
    return cent_(cc.righe.filter(function (r) { return r.direzione === dir; })
      .reduce(function (s, r) { return s + r[campo]; }, 0));
  };
  var aCapo = function (n) { return capi > 0 ? Math.round(n / capi * 100) / 100 : null; };
  var blocco = function (campo) {
    var e = somma('Entrata', campo), u = somma('Uscita', campo), mg = cent_(e - u);
    return { entrate: e, uscite: u, margine: mg, pct: e > 0 ? Math.round(mg / e * 1000) / 10 : null,
      entrateCapo: aCapo(e), usciteCapo: aCapo(u), margineCapo: aCapo(mg) };
  };

  var categorie = cc.righe
    .filter(function (r) { return r.budgetCiclo > 0 || r.realeFinora > 0; })
    .map(function (r) {
      var scarto = cent_(r.realeFinora - r.budgetFinora);
      return {
        nome: r.nome, direzione: r.direzione,
        budgetCiclo: r.budgetCiclo, budgetFinora: r.budgetFinora, realeFinora: r.realeFinora,
        proiezione: r.proiezione, scarto: scarto,
        // scarto "a sfavore": uscite sopra budget o entrate sotto budget
        sfavorevole: r.direzione === 'Uscita' ? scarto > 0.5 : scarto < -0.5,
        pct: r.budgetFinora > 0 ? Math.round(r.realeFinora / r.budgetFinora * 1000) / 10 : null,
        proiezioneCapo: aCapo(r.proiezione), budgetCapo: aCapo(r.budgetCiclo)
      };
    })
    .sort(function (a, b) { return b.budgetCiclo - a.budgetCiclo || b.realeFinora - a.realeFinora; });

  // --- Proiezione di cassa: dal mese in corso alla fine del vuoto
  var rie = d.riepilogo;
  var cassa = rie.cassa.totale;
  var fondi = rie.fondi.map(function (f) {
    return { nome: f.nome, saldo: f.saldo, attivo: f.attivo, rata: f.rataMensile, obiettivo: f.obiettivo };
  });
  var inizioFondo = {};
  (d.fondiGrezzi || []).forEach(function (f) { inizioFondo[f.nome] = (f.inizio || '').slice(0, 7); });
  var totFondi = function () { return cent_(fondi.reduce(function (s, f) { return s + f.saldo; }, 0)); };

  var proiezioneCassa = [];
  if (meseOggi <= ultimo) {
    // resto del mese in corso: quanto manca al budget, se manca qualcosa
    var restoE = 0, restoU = 0;
    cc.righe.forEach(function (r) {
      var manca = Math.max(0, r.budgetMeseCorrente - r.realeMeseCorrente);
      if (r.direzione === 'Entrata') restoE += manca; else restoU += manca;
    });
    var faseOggi = (mesi.filter(function (m) { return m.mese === meseOggi; })[0] || {}).fase || 'prima';
    cassa = cent_(cassa + restoE - restoU);
    proiezioneCassa.push({ mese: meseOggi, fase: faseOggi, conto: cassa, fondi: totFondi(), corrente: true,
      entrate: cent_(restoE), uscite: cent_(restoU) });

    mesi.filter(function (m) { return m.mese > meseOggi; }).forEach(function (m) {
      var e = 0, u = 0;
      cc.righe.forEach(function (r) { if (r.direzione === 'Entrata') e += r.budgetMesi[m.mese]; else u += r.budgetMesi[m.mese]; });
      cassa = cent_(cassa + e - u);
      fondi.forEach(function (f) {
        var inizio = inizioFondo[f.nome] || '';
        if (f.attivo && (!inizio || inizio <= m.mese)) f.saldo = cent_(f.saldo + Math.min(f.rata, Math.max(0, f.obiettivo - f.saldo)));
      });
      proiezioneCassa.push({ mese: m.mese, fase: m.fase, conto: cassa, fondi: totFondi(), entrate: cent_(e), uscite: cent_(u) });
    });
  }

  var minimo = proiezioneCassa.reduce(function (min, p) { return !min || p.conto < min.conto ? p : min; }, null);
  var primoVuoto = mesi.filter(function (m) { return m.fase === 'vuoto'; })[0];
  var vuoto = null;
  if (primoVuoto) {
    var deficit = 0;
    cc.righe.forEach(function (r) {
      mesi.forEach(function (m) {
        if (m.fase !== 'vuoto') return;
        deficit += (r.direzione === 'Uscita' ? 1 : -1) * r.budgetMesi[m.mese];
      });
    });
    var primaDelVuoto = proiezioneCassa.filter(function (p) { return p.mese < primoVuoto.mese; }).pop();
    vuoto = {
      inizio: primoVuoto.mese,
      mesi: mesi.filter(function (m) { return m.fase === 'vuoto'; }).length,
      usciteNette: cent_(deficit),
      contoInizio: primaDelVuoto ? primaDelVuoto.conto : null,
      fondiInizio: primaDelVuoto ? primaDelVuoto.fondi : null
    };
  }

  return {
    stato: calcolaStatoCiclo_(ciclo, d.oggi),
    ciclo: { nome: ciclo.nome, capi: capi, inizio: ciclo.inizio, fineProduzione: ciclo.fineProduzione, fineVuoto: ciclo.fineVuoto,
      costoFineCiclo: ciclo.costoFineCiclo || 0 },
    oggi: d.oggi,
    mesi: mesi.map(function (m) { return { mese: m.mese, fase: m.fase }; }),
    totali: { budget: blocco('budgetCiclo'), proiezione: blocco('proiezione'), finora: blocco('realeFinora'), budgetFinora: blocco('budgetFinora') },
    categorie: categorie,
    cassa: {
      oggi: { conto: rie.cassa.totale, fondi: rie.cassa.fondi, libera: rie.cassa.libera },
      mesi: proiezioneCassa,
      minimo: minimo,
      fine: proiezioneCassa.length ? proiezioneCassa[proiezioneCassa.length - 1] : null,
      vuoto: vuoto
    }
  };
}
