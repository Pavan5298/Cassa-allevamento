/**
 * Fatture.gs — salvataggio delle foto delle fatture su Google Drive.
 *
 * Le foto vanno nella cartella indicata in Impostazioni → CartellaFattureDrive.
 * Se è vuota, al primo caricamento lo script crea "Fatture Cassa allevamento"
 * nel Drive dell'account e ne salva l'ID. Dentro, una sottocartella per mese (2026-12, 2027-01…).
 *
 * Usa DriveApp: dopo aver incollato questo file bisogna rieseguire "setup" dall'editor
 * per dare allo script il permesso di scrivere su Drive.
 */

var MAX_FOTO_BYTE = 8 * 1024 * 1024;

/** foto = { base64, mime }. Restituisce il link al file su Drive. */
function salvaFattura_(foto, mov) {
  var mime = String(foto.mime || 'image/jpeg');
  if (!/^image\/(jpeg|png|heic|heif|webp)$/.test(mime) && mime !== 'application/pdf') errore_('Formato della foto non supportato');
  var dati = Utilities.base64Decode(String(foto.base64 || ''));
  if (!dati.length) errore_('Foto vuota');
  if (dati.length > MAX_FOTO_BYTE) errore_('Foto troppo grande (massimo 8 MB)');

  var cartella = cartellaMese_(mov.data.slice(0, 7));
  var est = mime === 'application/pdf' ? 'pdf' : mime.split('/')[1].replace('jpeg', 'jpg');
  var nome = [mov.data, (mov.categoria || mov.tipo), String(mov.importo).replace('.', ',') + 'EUR']
    .join('_').replace(/[^\w,.\-àèéìòù]+/gi, '-') + '.' + est;
  var file = cartella.createFile(Utilities.newBlob(dati, mime, nome));
  file.setDescription((mov.descrizione || '') + ' — movimento ' + mov.id);
  return file.getUrl();
}

function cartellaPrincipale_() {
  var id = leggiImpostazioni_().CartellaFattureDrive;
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (e) { /* cartella cancellata: se ne crea una nuova */ }
  }
  var nuova = DriveApp.createFolder('Fatture Cassa allevamento');
  salvaImpostazioni_({ CartellaFattureDrive: nuova.getId() });
  return nuova;
}

function cartellaMese_(mese) {
  var principale = cartellaPrincipale_();
  var it = principale.getFoldersByName(mese);
  return it.hasNext() ? it.next() : principale.createFolder(mese);
}
