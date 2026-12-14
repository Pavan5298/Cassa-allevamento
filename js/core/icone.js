// icone.js — icone SVG a tratto (stile uniforme, 24×24, spessore 1.8)

const t = (corpo) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${corpo}</svg>`;

export const icone = {
  home: t('<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h5v-6h4v6h5V9.5"/>'),
  lista: t('<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/>'),
  grafico: t('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
  ciclo: t('<path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v4h-4"/><path d="M12 8v4l3 2"/>'),
  piu: t('<path d="M12 5v14M5 12h14"/>'),
  chiudi: t('<path d="M6 6l12 12M18 6 6 18"/>'),
  indietro: t('<path d="M15 5l-7 7 7 7"/>'),
  avanti: t('<path d="M9 5l7 7-7 7"/>'),
  impostazioni: t('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.1-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 8.9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34H9a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V9a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.55 1z"/>'),
  entrata: t('<path d="M12 19V5M5 12l7 7 7-7"/>'),
  uscita: t('<path d="M12 5v14M5 12l7-7 7 7"/>'),
  avviso: t('<path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4M12 17.5v.01"/>'),
  ok: t('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  aggiorna: t('<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 4v5h-5"/>'),
  nuvola: t('<path d="M3 3l18 18"/><path d="M8.5 8.6A5 5 0 0 0 7 18h10a4 4 0 0 0 1.9-.48M21 15.5A4 4 0 0 0 17.5 10a5.5 5.5 0 0 0-7.3-4.1"/>'),
  occhio: t('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  cestino: t('<path d="M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3"/>'),
  salvadanaio: t('<path d="M19 10.5c0-3.6-3.1-6.5-7-6.5S5 6.9 5 10.5c0 2.1 1 3.9 2.6 5.1V19h3v-2h3v2h3v-3.4c.7-.5 1.3-1.2 1.8-1.9H21v-3.2h-2z"/><path d="M10 8h4"/>'),
  prelievo: t('<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>'),
  investimento: t('<path d="M4 20h16M6 16l4-4 3 3 6-7"/><path d="M15 8h4v4"/>'),
};
