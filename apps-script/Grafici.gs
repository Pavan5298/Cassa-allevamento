/**
 * Grafici.gs — numeri per la schermata Grafici (e in futuro per la schermata Ciclo).
 *
 * Previsto di ogni mese del ciclo:
 *  - in produzione: somma dei BudgetMensile delle categorie;
 *  - nel vuoto: somma dei BudgetVuoto + costo di fine ciclo diviso sui mesi di vuoto;
 *  - più le previsioni una tantum di quel mese (foglio Previsioni).
 * Reale: solo movimenti di tipo Ordinaria (investimenti e prelievi non sono margine).
 */

function azioniGrafici_() {
  return { 'conti.grafici': { ruoli: ['admin'], fn: graficiDati_ } };
}

function graficiDati_() {
  var imp = leggiImpostazioni_();
  var cicli = leggiTabella_('Cicli');
  var ciclo = cicli.filter(function (c) { return c.nome === imp.CicloAttivo; })[0] || cicli[0];
  if (!ciclo) errore_('Nessun ciclo impostato');
  return calcolaGrafici_({
    ciclo: ciclo,
    movimenti: leggiTabella_('Movimenti'),
    categorie: leggiTabella_('Categorie'),
    previsioni: leggiTabella_('Previsioni'),
    oggi: oggiIso_()
  });
}

/** Elenco dei mesi del ciclo: prima quelli di produzione, poi quelli di vuoto. */
function mesiDelCiclo_(ciclo) {
  var fineProd = ciclo.fineProduzione.slice(0, 7);
  var mesiProd = Math.max(1, Math.round(ciclo.mesiProduzione || 1));
  var primo = aggiungiMesi_(fineProd, -(mesiProd - 1));
  var mesiVuoto = Math.max(0, mesiTra_(fineProd, ciclo.fineVuoto.slice(0, 7)));
  var out = [];
  for (var i = 0; i < mesiProd + mesiVuoto; i++) {
    out.push({ mese: aggiungiMesi_(primo, i), fase: i < mesiProd ? 'produzione' : 'vuoto', numero: i < mesiProd ? i + 1 : i - mesiProd + 1 });
  }
  return out;
}

function calcolaGrafici_(d) {
  var ciclo = d.ciclo;
  var meseOggi = d.oggi.slice(0, 7);
  var mesi = mesiDelCiclo_(ciclo);
  var mesiVuoto = mesi.filter(function (m) { return m.fase === 'vuoto'; }).length;
  var primo = mesi[0].mese, ultimo = mesi[mesi.length - 1].mese;

  var budget = { produzione: { Entrata: 0, Uscita: 0 }, vuoto: { Entrata: 0, Uscita: 0 } };
  d.categorie.forEach(function (c) {
    if (!budget.produzione.hasOwnProperty(c.direzione)) return;
    budget.produzione[c.direzione] += c.budgetMensile || 0;
    budget.vuoto[c.direzione] += c.budgetVuoto || 0;
  });
  var fineCicloMese = mesiVuoto ? (ciclo.costoFineCiclo || 0) / mesiVuoto : 0;

  var unaTantum = {};
  d.previsioni.forEach(function (p) {
    var k = p.mese.slice(0, 7);
    unaTantum[k] = unaTantum[k] || { Entrata: 0, Uscita: 0 };
    if (unaTantum[k].hasOwnProperty(p.direzione)) unaTantum[k][p.direzione] += p.importo || 0;
  });

  var reali = {};
  var perCategoriaCiclo = {}, perCategoriaMese = {};
  d.movimenti.forEach(function (m) {
    if (!m.data || m.tipo !== 'Ordinaria') return;
    var k = m.data.slice(0, 7);
    if (k < primo || k > ultimo) return;
    reali[k] = reali[k] || { Entrata: 0, Uscita: 0 };
    reali[k][m.direzione] += m.importo;
    if (m.direzione === 'Uscita') {
      perCategoriaCiclo[m.categoria] = (perCategoriaCiclo[m.categoria] || 0) + m.importo;
      if (k === meseOggi) perCategoriaMese[m.categoria] = (perCategoriaMese[m.categoria] || 0) + m.importo;
    }
  });

  var tot = { previstoCiclo: { e: 0, u: 0 }, realeFinora: { e: 0, u: 0 }, previstoFinora: { e: 0, u: 0 }, proiezione: { e: 0, u: 0 } };
  var righe = mesi.map(function (m) {
    var b = budget[m.fase];
    var t = unaTantum[m.mese] || { Entrata: 0, Uscita: 0 };
    var prev = {
      entrate: cent_(b.Entrata + t.Entrata),
      uscite: cent_(b.Uscita + t.Uscita + (m.fase === 'vuoto' ? fineCicloMese : 0))
    };
    var trascorso = m.mese <= meseOggi;
    var r = reali[m.mese] || { Entrata: 0, Uscita: 0 };
    var reale = trascorso ? { entrate: cent_(r.Entrata), uscite: cent_(r.Uscita) } : null;

    tot.previstoCiclo.e += prev.entrate; tot.previstoCiclo.u += prev.uscite;
    if (trascorso) {
      tot.realeFinora.e += reale.entrate; tot.realeFinora.u += reale.uscite;
      tot.previstoFinora.e += prev.entrate; tot.previstoFinora.u += prev.uscite;
    }

    return { mese: m.mese, fase: m.fase, numero: m.numero, corrente: m.mese === meseOggi, previsto: prev, reale: reale };
  });

  var margine = function (x) {
    var mg = cent_(x.e - x.u);
    return { entrate: cent_(x.e), uscite: cent_(x.u), margine: mg, pct: x.e > 0 ? Math.round(mg / x.e * 1000) / 10 : null };
  };
  var dove = function (perCat, entrate) {
    return Object.keys(perCat).map(function (k) {
      return { nome: k, importo: cent_(perCat[k]), pct: entrate > 0 ? Math.round(perCat[k] / entrate * 1000) / 10 : null };
    }).sort(function (a, b) { return b.importo - a.importo; });
  };
  // proiezione per categoria (come nella schermata Ciclo): nel mese in corso conta il maggiore tra reale e budget
  tot.proiezione = { e: 0, u: 0 };
  categorieCiclo_(d).righe.forEach(function (r) {
    if (r.direzione === 'Entrata') tot.proiezione.e += r.proiezione; else tot.proiezione.u += r.proiezione;
  });
  var entrateMese = (reali[meseOggi] || { Entrata: 0 }).Entrata;
  var capi = ciclo.capi || 0;
  var proiezione = margine(tot.proiezione);

  return {
    ciclo: { nome: ciclo.nome, capi: capi },
    mesi: righe,
    margine: {
      previstoCiclo: margine(tot.previstoCiclo),
      realeFinora: margine(tot.realeFinora),
      previstoFinora: margine(tot.previstoFinora),
      proiezione: proiezione,
      euroPerCapoProiezione: capi > 0 ? Math.round(proiezione.margine / capi * 100) / 100 : null,
      euroPerCapoPrevisto: capi > 0 ? Math.round((tot.previstoCiclo.e - tot.previstoCiclo.u) / capi * 100) / 100 : null
    },
    doveVanno: {
      mese: { mese: meseOggi, entrate: cent_(entrateMese), voci: dove(perCategoriaMese, entrateMese) },
      ciclo: { entrate: cent_(tot.realeFinora.e), voci: dove(perCategoriaCiclo, tot.realeFinora.e) }
    }
  };
}
