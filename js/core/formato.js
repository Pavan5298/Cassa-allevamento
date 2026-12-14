// formato.js — formattazione di importi, percentuali e date in italiano

// Formattazione fatta a mano: Intl in italiano non mette il punto nei numeri a 4 cifre ("6500")
function raggruppa(n, decimali) {
  const [intera, dec] = Math.abs(n).toFixed(decimali).split('.');
  return intera.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (dec ? ',' + dec : '');
}
const fmtNum = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 1 }); // per le percentuali

const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const MESI_BREVI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];

/** 1234.5 → "1.235 €" (decimali: true → "1.234,50 €"); segno: true → "+1.235 €" */
export function euro(n, { decimali = false, segno = false } = {}) {
  if (n === null || n === undefined || isNaN(n)) return '—';
  const s = raggruppa(n, decimali ? 2 : 0) + ' €';
  if (n < 0 && s !== raggruppa(0, decimali ? 2 : 0) + ' €') return '−' + s;
  return (segno && n > 0 ? '+' : '') + s;
}

/** Importo con decimali solo se servono: 1800 → "1.800 €", 12.5 → "12,50 €" */
export function euroAuto(n, opzioni = {}) {
  return euro(n, { ...opzioni, decimali: Math.round(n * 100) % 100 !== 0 });
}

export function percentuale(n) {
  if (n === null || n === undefined || isNaN(n)) return '—';
  return fmtNum.format(n) + '%';
}

export function numero(n) {
  return raggruppa(n, Number.isInteger(n) ? 0 : 1);
}

/** "2026-12-14" → "14 dic" (con anno se diverso da quello corrente) */
export function dataBreve(iso) {
  if (!iso) return '';
  const [a, m, g] = iso.split('-').map(Number);
  const anno = a !== new Date().getFullYear() ? ' ' + a : '';
  return `${g} ${MESI_BREVI[m - 1]}${anno}`;
}

/** "2026-12" → "Dicembre 2026" */
export function nomeMese(mese) {
  if (!mese) return '';
  const [a, m] = mese.split('-').map(Number);
  const n = MESI[m - 1];
  return n.charAt(0).toUpperCase() + n.slice(1) + ' ' + a;
}

/** "2027-09" → "set 2027" */
export function meseBreve(mese) {
  const [a, m] = mese.split('-').map(Number);
  return `${MESI_BREVI[m - 1]} ${a}`;
}

/** Data di oggi in formato "aaaa-mm-gg" secondo l'ora del telefono */
export function oggiIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Interpreta un importo scritto a mano: "1.234,50", "1234.5", "12,5" → numero (NaN se non valido) */
export function leggiImporto(testo) {
  let s = String(testo ?? '').trim().replace(/[\s€]/g, '');
  if (!s) return NaN;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  if (!/^\d+(\.\d+)?$/.test(s)) return NaN;
  return Math.round(Number(s) * 100) / 100;
}

/** Ora relativa per "dati aggiornati": "adesso", "5 min fa", "ieri 18:30"… */
export function quando(timestamp) {
  const diff = (Date.now() - timestamp) / 60000;
  if (diff < 1) return 'adesso';
  if (diff < 60) return `${Math.round(diff)} min fa`;
  const d = new Date(timestamp);
  const ora = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const oggi = new Date(); oggi.setHours(0, 0, 0, 0);
  if (d >= oggi) return `oggi ${ora}`;
  if (d >= new Date(oggi - 86400000)) return `ieri ${ora}`;
  return `${d.getDate()} ${MESI_BREVI[d.getMonth()]} ${ora}`;
}
