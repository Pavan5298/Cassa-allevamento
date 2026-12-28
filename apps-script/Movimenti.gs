/**
 * Movimenti.gs — elenco, modifica ed eliminazione dei movimenti.
 */

function azioniMovimenti_() {
  return {
    'conti.movimenti': { ruoli: ['admin'], fn: movimentiElenco_ },
    'conti.modificaMovimento': { ruoli: ['admin'], fn: movimentiModifica_ },
    'conti.eliminaMovimento': { ruoli: ['admin'], fn: movimentiElimina_ }
  };
}

/** Tutti i movimenti, dal più recente. Un ciclo intero sono poche centinaia di righe: si mandano tutti. */
function movimentiElenco_() {
  var movimenti = leggiTabella_('Movimenti')
    .filter(function (m) { return m.id && m.data; })
    .sort(function (a, b) {
      return a.data === b.data ? (b.creatoIl > a.creatoIl ? 1 : -1) : (b.data > a.data ? 1 : -1);
    })
    .map(movimentoPerApp_);
  return {
    movimenti: movimenti,
    categorie: leggiTabella_('Categorie').map(function (c) { return { nome: c.nome, direzione: c.direzione }; })
  };
}

function trovaMovimento_(id) {
  var m = leggiTabella_('Movimenti').filter(function (x) { return x.id === String(id || ''); })[0];
  if (!m) errore_('Movimento non trovato: forse è già stato eliminato. Aggiorna l’elenco.', 'NON_TROVATO');
  return m;
}

function movimentiModifica_(p) {
  return conBlocco_(function () {
    var vecchio = trovaMovimento_(p.id);
    var categorie = leggiTabella_('Categorie');
    var fondi = leggiTabella_('Fondi');
    var cicli = leggiTabella_('Cicli');
    var nuovo = validaMovimento_({
      id: vecchio.id,
      data: p.data, direzione: p.direzione, importo: p.importo, categoria: p.categoria,
      tipo: p.tipo, fondo: p.fondo, descrizione: p.descrizione,
      // un movimento importato dalla banca resta "Banca"; gli altri possono passare da Conto a Contanti
      fonte: vecchio.fonte === 'Banca' ? 'Banca' : p.fonte,
      linkFattura: p.rimuoviFattura ? '' : vecchio.linkFattura,
      rifBanca: vecchio.rifBanca
    }, categorie, fondi);
    if (p.foto) nuovo.linkFattura = salvaFattura_(p.foto, nuovo);
    nuovo.ciclo = cicloPerData_(cicli, nuovo.data) || vecchio.ciclo;
    nuovo.creatoIl = vecchio.creatoIl;
    aggiornaRiga_('Movimenti', vecchio._riga, nuovo);
    return { movimento: movimentoPerApp_(nuovo), riepilogo: contiRiepilogo_() };
  });
}

function movimentiElimina_(p) {
  return conBlocco_(function () {
    var m = trovaMovimento_(p.id);
    eliminaRiga_('Movimenti', m._riga);
    // la foto della fattura resta su Drive: è un documento, non si cancella insieme al movimento
    return { eliminato: m.id, riepilogo: contiRiepilogo_() };
  });
}
