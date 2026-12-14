// ui.js — piccoli strumenti per costruire l'interfaccia in sicurezza

import { icone } from './icone.js';

/** Segna un pezzo di HTML già sicuro (non verrà "escapato"). */
class Grezzo { constructor(s) { this.s = s; } toString() { return this.s; } }
export const grezzo = (s) => new Grezzo(s);

function esc(v) {
  if (v instanceof Grezzo) return v.s;
  if (Array.isArray(v)) return v.map(esc).join('');
  if (v === null || v === undefined || v === false) return '';
  return String(v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/**
 * Template HTML: html`<p>${testo}</p>` — i valori inseriti vengono "escapati"
 * (nessun rischio se una descrizione contiene < o "), tranne quelli prodotti
 * da html`` stesso o da grezzo().
 */
export function html(parti, ...valori) {
  let out = parti[0];
  valori.forEach((v, i) => { out += esc(v) + parti[i + 1]; });
  return new Grezzo(out);
}

export function icona(nome) {
  return grezzo(icone[nome] || '');
}

/** Inserisce HTML in un elemento. */
export function monta(el, contenuto) {
  el.innerHTML = String(contenuto);
}

let timerToast;
/** Messaggio breve in alto. tipo: 'ok' | 'errore' */
export function toast(testo, tipo = 'ok') {
  const el = document.getElementById('toast');
  monta(el, html`${icona(tipo === 'errore' ? 'avviso' : 'ok')}<span>${testo}</span>`);
  el.className = 'toast' + (tipo === 'errore' ? ' errore' : '');
  el.hidden = false;
  clearTimeout(timerToast);
  timerToast = setTimeout(() => { el.hidden = true; }, tipo === 'errore' ? 3500 : 1800);
  el.onclick = () => { clearTimeout(timerToast); el.hidden = true; }; // un tocco lo chiude subito
}

/** Leggera vibrazione dove supportata (su iPhone non fa nulla, ma non dà errore). */
export function vibra() {
  if (navigator.vibrate) navigator.vibrate(10);
}
