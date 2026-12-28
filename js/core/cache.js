// cache.js — memoria locale del telefono (localStorage)
// Serve a mostrare subito gli ultimi dati, anche senza rete.
// In fase 3 qui si aggiungerà la coda dei movimenti da inviare quando torna la rete.

const PREFISSO = 'ga.cache.';

export function leggi(chiave) {
  try {
    const v = localStorage.getItem(PREFISSO + chiave);
    return v ? JSON.parse(v) : null; // { dati, salvatoIl }
  } catch {
    return null;
  }
}

export function scrivi(chiave, dati) {
  try {
    localStorage.setItem(PREFISSO + chiave, JSON.stringify({ dati, salvatoIl: Date.now() }));
  } catch {
    // memoria piena o modalità privata: si va avanti senza cache
  }
}

export function svuota() {
  Object.keys(localStorage)
    .filter((k) => k.startsWith(PREFISSO))
    .forEach((k) => localStorage.removeItem(k));
}

export function elimina(chiave) {
  try { localStorage.removeItem(PREFISSO + chiave); } catch { /* niente */ }
}
