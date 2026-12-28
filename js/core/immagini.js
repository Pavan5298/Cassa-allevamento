// immagini.js — riduce le foto prima dell'invio: una foto dell'iPhone (3–5 MB)
// diventa un JPEG di circa 200–400 KB, ancora leggibile per una fattura.

export async function comprimiFoto(file, { lato = 1800, qualita = 0.72 } = {}) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, ko) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => ko(new Error('Immagine non leggibile'));
      i.src = url;
    });
    const scala = Math.min(1, lato / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.round(img.naturalWidth * scala), h = Math.round(img.naturalHeight * scala);
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const dataUrl = canvas.toDataURL('image/jpeg', qualita);
    return { mime: 'image/jpeg', base64: dataUrl.split(',')[1], anteprima: dataUrl };
  } finally {
    URL.revokeObjectURL(url);
  }
}
