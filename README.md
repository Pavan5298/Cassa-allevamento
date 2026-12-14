# Gestionale allevamento — Modulo Conti

App per iPhone (PWA) che registra entrate e uscite dell'allevamento e mostra cassa, margine e salvadanai.

- **Dati:** un Google Sheet sul Drive dell'allevamento. È l'archivio: se l'app si rompe, i dati restano lì.
- **Collegamento:** uno script Google (Apps Script) collegato allo sheet, che fa da "API".
- **App:** questa cartella, pubblicata gratis su GitHub Pages e installata sull'iPhone.
- **Costo:** 0 €.

Stato: **Fase 1** — Home, Nuovo movimento, Impostazioni, installazione su iPhone.

---

## Installazione (una volta sola, circa 20 minuti)

### 1. Crea il Google Sheet

1. Accedi a Google **con l'account dell'allevamento** e apri [sheets.new](https://sheets.new).
2. Rinomina il file, ad esempio `Conti allevamento`.
3. Non serve creare fogli o colonne: lo script li crea da solo al punto 4.

### 2. Incolla lo script

1. Nel foglio: menu **Estensioni → Apps Script**. Si apre l'editor in una nuova scheda.
2. Rinomina il progetto (in alto a sinistra), ad esempio `API Conti allevamento`.
3. Nel file `Codice.gs` che trovi già, cancella tutto e incolla il contenuto di [`apps-script/Main.gs`](apps-script/Main.gs). Poi rinomina il file in `Main` (tre puntini accanto al nome → Rinomina).
4. Con il **+** accanto a "File" → **Script**, crea altri quattro file e incolla in ciascuno il contenuto corrispondente:
   - `Util` ← [`apps-script/Util.gs`](apps-script/Util.gs)
   - `Setup` ← [`apps-script/Setup.gs`](apps-script/Setup.gs)
   - `Conti` ← [`apps-script/Conti.gs`](apps-script/Conti.gs)
   - `Impostazioni` ← [`apps-script/Impostazioni.gs`](apps-script/Impostazioni.gs)
5. Icona **ingranaggio** (Impostazioni progetto) a sinistra:
   - spunta **"Mostra il file manifest appsscript.json nell'editor"**;
   - **Fuso orario:** `(GMT+01:00) Roma`.
6. Torna nell'editor, apri `appsscript.json` e sostituisci il contenuto con [`apps-script/appsscript.json`](apps-script/appsscript.json).
7. Salva (icona dischetto o ⌘S).

### 3. Imposta il token (la "password" dell'app)

Il token è una stringa segreta lunga che l'app manda a ogni richiesta. Senza token giusto lo script non risponde con nessun dato.

1. Genera una stringa casuale di **almeno 32 caratteri**, con un generatore di password (es. quello del Portachiavi iCloud) oppure inventandola. Esempio di formato (**non usare questo**): `k7Hq2-vXp9mR4tLw8ZsN3yBc6Fj1DgAe`.
2. Impostazioni progetto (ingranaggio) → in fondo **Proprietà script** → **Aggiungi proprietà script**:
   - Proprietà: `TOKEN`
   - Valore: la tua stringa
3. **Salva proprietà script**.
4. Salva il token anche in un posto sicuro (Note protette, Portachiavi): ti servirà sull'iPhone.

> Se un giorno il token finisce in mani sbagliate, cambialo qui: da quel momento il vecchio non funziona più. Poi reinseriscilo nell'app.

### 4. Crea i fogli (esegui `setup`)

1. Nell'editor apri il file `Setup`, scegli la funzione **`setup`** nel menu a tendina in alto e premi **Esegui**.
2. Google chiede le autorizzazioni: **Rivedi autorizzazioni** → scegli l'account dell'allevamento.
3. Compare "Google non ha verificato questa app": è normale, l'app è tua. Premi **Avanzate → Vai a API Conti allevamento (non sicura)** → **Consenti**.
4. Nel registro in basso deve comparire `Struttura pronta. Token impostato: sì`.
5. Torna sul foglio: ora ci sono i fogli **Movimenti, Categorie, Cicli, Fondi, Impostazioni, Utenti**, già compilati con i dati di partenza.

### 5. Pubblica lo script come web app

1. Nell'editor: **Esegui il deployment → Nuovo deployment**.
2. Icona ingranaggio accanto a "Seleziona tipo" → **App web**.
3. Compila:
   - Descrizione: `Fase 1`
   - Esegui come: **Me** (il tuo account)
   - Chi ha accesso: **Chiunque**
4. **Esegui il deployment** e copia l'**URL dell'app web** (finisce con `/exec`).

"Chiunque" significa che chi conosce l'URL può *chiamare* lo script. Senza il token, però, riceve solo un errore: nessun dato esce.

**Quando aggiornerai lo script** (fasi successive): incolla i file nuovi, poi **Esegui il deployment → Gestisci deployment → matita → Versione: Nuova versione → Esegui il deployment**. Così l'URL resta lo stesso e non devi toccare l'app. Se invece fai "Nuovo deployment", l'URL cambia.

### 6. Pubblica l'app su GitHub Pages

1. Su GitHub apri il repository `cassa-allevamento` → **Settings → Pages**.
2. In **Build and deployment**: Source **Deploy from a branch**, Branch **main**, cartella **/ (root)** → **Save**.
3. Dopo uno o due minuti l'app è su **https://pavan5298.github.io/cassa-allevamento/**.

Il repository può restare pubblico: nel codice non ci sono né l'URL dello script né il token.

### 7. Installa l'app sull'iPhone

1. Apri **Safari** (non Chrome) e vai su `https://pavan5298.github.io/cassa-allevamento/`.
2. Tocca **Condividi** (quadrato con freccia) → **Aggiungi alla schermata Home** → **Aggiungi**.
3. **Apri l'app dall'icona sulla Home**, non da Safari. Su iPhone l'app installata ha una memoria separata da Safari, quindi indirizzo e token vanno inseriti qui.
4. Al primo avvio si apre **Impostazioni → Collegamento**: incolla l'URL del punto 5 e il token del punto 3 → **Salva e prova collegamento**. Deve comparire "Collegato come Titolare".
5. Controlla i parametri (saldo iniziale, fondi, categorie) e torna in Home.

Fatto. Per passare URL e token sull'iPhone senza riscriverli, puoi mandarteli in una nota condivisa e poi cancellarla.

---

## Come funzionano i conti

**Tipi di movimento**

| Tipo | Cassa | Margine | Esempio |
|---|---|---|---|
| Ordinaria | sì | sì | soccida, affitto, energia |
| Investimento | sì | no | mangiatoie nuove |
| Prelievo | esce | no | soldi presi dal titolare |

**Salvadanai (fondi).** Si riempiono da soli: dal mese indicato in "Accantona dal mese", ogni mese il fondo mette da parte la sua rata, finché non raggiunge l'obiettivo. Non serve registrare nessun movimento. Valori di partenza:

| Fondo | Obiettivo | Rata | Obiettivo raggiunto |
|---|---|---|---|
| Fondo vuoto | 8.000 € | 425 €/mese | giugno 2028 |
| Imprevisti | 10.000 € | 500 €/mese | luglio 2028 |

- **Usare un fondo:** quando registri un'uscita, scegli "Pagata da un fondo?". Il saldo del fondo scende e dal mese dopo la rata ricomincia a riempirlo.
- **Cassa libera** = soldi sul conto − soldi nei fondi. È il numero grande in Home.
- Mettere un fondo **in pausa** lo porta a zero: i suoi soldi tornano nella cassa libera.
- Cambiare **rata** o **mese di inizio** ricalcola anche i mesi passati.

**Cassa totale** = saldo iniziale + entrate − uscite, contando i movimenti dalla data del saldo iniziale in poi.

**Margine del mese** = entrate ordinarie − uscite ordinarie. Se scende sotto la soglia (35%), in Home compare un avviso.

> All'inizio di ogni mese l'avviso può comparire anche se va tutto bene: se l'affitto esce prima che entri la soccida, il margine parziale è basso. Va letto a fine mese.

**Ciclo.** "Mese X di 19" si conta all'indietro dalla fine produzione: con fine a giugno 2028, dicembre 2026 è il mese 1. Dopo la fine produzione la Home mostra "vuoto, mese X di 2".

## Regole di metodo (fuori dall'app)

- Ogni spesa passa dal conto aziendale; i contanti si registrano subito dal **+** (Pagamento: Contanti).
- Ogni lunedì 10 minuti: controlla che i movimenti della settimana ci siano tutti.
- Il Google Sheet si può consultare e correggere a mano. Non rinominare le intestazioni delle colonne.

---

## Struttura del progetto

```
index.html, manifest.json, sw.js   guscio dell'app, installazione, cache
icons/                             icone (iPhone usa apple-touch-icon.png)
css/                               base.css (colori, font) e componenti.css
js/app.js                          avvio: registra i moduli
js/core/                           parti comuni: api, router, cache, formato, ui, icone
js/moduli/conti/                   Home, Nuovo movimento (fase 2: Movimenti, Grafici; fase 3: Ciclo, import CSV)
js/moduli/impostazioni/            Impostazioni
apps-script/                       script Google: Main (ingresso + token), Setup (fogli), Util, Conti, Impostazioni
```

**Aggiungere un modulo** (es. calendario lavori):
1. `js/moduli/calendario/modulo.js` con le sue schermate (ogni schermata dichiara i ruoli che la vedono: `ruoli: ['admin', 'dipendente']`);
2. aggiungerlo a `MODULI` in `js/app.js` e i suoi file all'elenco in `sw.js`;
3. un file `apps-script/Calendario.gs` con `azioniCalendario_()`, aggiunto a `elencoAzioni_()` in `Main.gs`.

**Utenti e ruoli.** Oggi c'è un solo utente: il token principale (proprietà `TOKEN`) ha ruolo `admin`. Il foglio **Utenti** (Nome | Ruolo | Token) è predisposto per un dipendente con ruolo `dipendente`, che vedrà solo il calendario quando esisterà.

**Dopo ogni modifica ai file dell'app** aumenta `VERSIONE` in `sw.js` (es. `conti-v2`), altrimenti l'iPhone continua a usare la copia salvata. L'app aggiornata si vede alla seconda apertura.
