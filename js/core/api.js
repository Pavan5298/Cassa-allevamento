// api.js — comunicazione con lo script Google (Apps Script)
//
// Indirizzo dello script e token NON stanno nel codice (il repository è pubblico):
// vengono chiesti al primo avvio e salvati solo su questo telefono.

const K_URL = 'ga.apiUrl';
const K_TOKEN = 'ga.token';
const K_RUOLO = 'ga.ruolo';

export class ErroreApi extends Error {
  /** tipo: 'rete' | 'auth' | 'server' | 'config' */
  constructor(messaggio, tipo, codice) {
    super(messaggio);
    this.tipo = tipo;
    this.codice = codice;
  }
}

export function configurazione() {
  return {
    url: localStorage.getItem(K_URL) || '',
    token: localStorage.getItem(K_TOKEN) || '',
  };
}

export function configurato() {
  const { url, token } = configurazione();
  return Boolean(url && token);
}

export function salvaConfigurazione({ url, token }) {
  localStorage.setItem(K_URL, url.trim());
  localStorage.setItem(K_TOKEN, token.trim());
}

export function ruolo() {
  return localStorage.getItem(K_RUOLO) || 'admin';
}

export function salvaRuolo(r) {
  localStorage.setItem(K_RUOLO, r);
}

/** Controlla che l'indirizzo sia quello di una web app di Apps Script. */
export function urlValido(url) {
  return /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec\/?$/.test(url.trim());
}

/**
 * Chiama un'azione dello script.  Esempio: await chiama('conti.riepilogo')
 * Restituisce i dati o lancia ErroreApi.
 */
export async function chiama(action, payload = {}, { timeout = 25000, config } = {}) {
  const { url, token } = config || configurazione();
  if (!url || !token) throw new ErroreApi('Collegamento non configurato', 'config');
  if (!navigator.onLine) throw new ErroreApi('Nessuna connessione', 'rete');

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  let risposta;
  try {
    const r = await fetch(url, {
      method: 'POST',
      // text/plain: così il browser non fa la richiesta preliminare CORS, che Apps Script non gestisce
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ token, action, payload }),
      redirect: 'follow',
      signal: ctrl.signal,
    });
    if (!r.ok) throw new ErroreApi(`Il server ha risposto ${r.status}`, 'server');
    risposta = await r.json();
  } catch (e) {
    if (e instanceof ErroreApi) throw e;
    if (e.name === 'AbortError') throw new ErroreApi('Il server non risponde (tempo scaduto)', 'rete');
    if (e instanceof SyntaxError) throw new ErroreApi('Risposta non valida: controlla l’indirizzo dello script e che sia pubblicato per “Chiunque”', 'server');
    throw new ErroreApi('Impossibile raggiungere il server', 'rete');
  } finally {
    clearTimeout(timer);
  }
  if (!risposta.ok) {
    const tipo = risposta.codice === 'AUTH' ? 'auth' : 'server';
    throw new ErroreApi(risposta.errore || 'Errore sconosciuto', tipo, risposta.codice);
  }
  return risposta.dati;
}

/** ID univoco per i nuovi movimenti (evita doppioni se un invio viene ripetuto). */
export function nuovoId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return 'm-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}
