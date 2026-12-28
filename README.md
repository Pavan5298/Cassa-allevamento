# Cassa allevamento

App per iPhone (PWA) che registra entrate e uscite dell'allevamento e mostra cassa, margine e salvadanai.

- **Dati:** un Google Sheet sul Drive dell'allevamento. È l'archivio: se l'app si rompe, i dati restano lì.
- **Collegamento:** uno script Google (Apps Script) collegato allo sheet, che fa da "API".
- **App:** questa cartella, pubblicata gratis su GitHub Pages all'indirizzo **https://cassa.pavanallevamenti.com** e installata sull'iPhone.
- **Costo:** 0 €.

Stato: **Fase 3** — **Ciclo** (budget contro reale, € a capo, cassa prevista fino al vuoto), Home, Nuovo movimento, import dell'estratto conto (CSV), **Movimenti** (lista, modifica, eliminazione), **foto fattura su Drive**, **Grafici**, **previsioni una tantum**, avviso entrate mancanti.

---

## Installazione (una volta sola, circa 30 minuti più l'attesa del DNS)

### 1. Crea il Google Sheet

1. Accedi a Google **con l'account dell'allevamento** e apri [sheets.new](https://sheets.new).
2. Rinomina il file, ad esempio `Cassa allevamento`.
3. Non serve creare fogli o colonne: lo script li crea da solo al punto 4.

### 2. Incolla lo script

1. Nel foglio: menu **Estensioni → Apps Script**. Si apre l'editor in una nuova scheda.
   > Se compare **"Impossibile aprire il file in questo momento"**, il browser ha più account Google aperti e sta usando quello sbagliato. Apri una finestra **in incognito**, entra solo con l'account dell'allevamento e riprova. Per una soluzione definitiva: esci da tutti gli account e rientra **per primo** con quello dell'allevamento.
2. Rinomina il progetto (in alto a sinistra), ad esempio `API Cassa allevamento`.
3. Nel file `Codice.gs` che trovi già, cancella tutto e incolla il contenuto di [`apps-script/Main.gs`](apps-script/Main.gs). Poi rinomina il file in `Main` (tre puntini accanto al nome → Rinomina).
4. Con il **+** accanto a "File" → **Script**, crea gli altri file e incolla in ciascuno il contenuto corrispondente:
   - `Util` ← [`apps-script/Util.gs`](apps-script/Util.gs)
   - `Setup` ← [`apps-script/Setup.gs`](apps-script/Setup.gs)
   - `Conti` ← [`apps-script/Conti.gs`](apps-script/Conti.gs)
   - `Impostazioni` ← [`apps-script/Impostazioni.gs`](apps-script/Impostazioni.gs)
   - `Importa` ← [`apps-script/Importa.gs`](apps-script/Importa.gs)
   - `Movimenti` ← [`apps-script/Movimenti.gs`](apps-script/Movimenti.gs)
   - `Fatture` ← [`apps-script/Fatture.gs`](apps-script/Fatture.gs)
   - `Grafici` ← [`apps-script/Grafici.gs`](apps-script/Grafici.gs)
   - `Ciclo` ← [`apps-script/Ciclo.gs`](apps-script/Ciclo.gs)
   - `Diagnosi` ← [`apps-script/Diagnosi.gs`](apps-script/Diagnosi.gs) (serve solo in caso di problemi col token)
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

> Se l'app risponde **"Token non valido"**: nell'editor esegui la funzione `diagnosiToken` (file `Diagnosi`) e leggi il registro in basso. Dice se il TOKEN c'è, quanti caratteri ha, se contiene spazi o caratteri speciali, e ricorda di controllare che l'URL nell'app sia quello di questo progetto.

> Se un giorno il token finisce in mani sbagliate, cambialo qui: da quel momento il vecchio non funziona più. Poi reinseriscilo nell'app.

### 4. Crea i fogli (esegui `setup`)

1. Nell'editor apri il file `Setup`, scegli la funzione **`setup`** nel menu a tendina in alto e premi **Esegui**.
2. Google chiede le autorizzazioni: **Rivedi autorizzazioni** → scegli l'account dell'allevamento.
3. Compare "Google non ha verificato questa app": è normale, l'app è tua. Premi **Avanzate → Vai a API Cassa allevamento (non sicura)** → **Consenti**.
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

1. Su GitHub apri il repository `Cassa-allevamento` → **Settings → Pages**.
2. In **Build and deployment**: Source **Deploy from a branch**, Branch **main**, cartella **/ (root)** → **Save**.
3. Dopo uno o due minuti l'app risponde su `https://pavan5298.github.io/Cassa-allevamento/`. Aprila una volta per controllare che funzioni, ma **non installarla ancora sull'iPhone**: dal punto 7 l'indirizzo definitivo sarà `https://cassa.pavanallevamenti.com`.

Il repository può restare pubblico: nel codice non ci sono né l'URL dello script né il token.

### 7. Collega il dominio cassa.pavanallevamenti.com (Cloudflare)

Segui l'ordine indicato. Se colleghi il dominio su GitHub (punto 7.3) prima di creare il record su Cloudflare (punto 7.1), l'app resta irraggiungibile finché il DNS non è pronto.

**7.1 Record DNS su Cloudflare**

1. Vai su [dash.cloudflare.com](https://dash.cloudflare.com) e apri il dominio **pavanallevamenti.com**.
2. Menu a sinistra **DNS → Records** → **Add record**.
3. Compila:
   - Type: **CNAME**
   - Name: `cassa`
   - Target: `pavan5298.github.io` (senza `https://` e senza il nome del repository)
   - Proxy status: **DNS only**. Clicca sulla nuvola arancione finché diventa **grigia**. Se resta arancione, GitHub non riesce a creare il certificato HTTPS.
   - TTL: Auto
4. **Save**.

**7.2 Verifica del dominio su GitHub** (consigliata: impedisce ad altri account GitHub di usare i tuoi sottodomini)

1. Su GitHub: foto profilo in alto a destra → **Settings** → nel menu a sinistra **Pages** (sezione "Code, planning, and automation").
2. **Add a domain** → scrivi `pavanallevamenti.com` → **Add domain**.
3. GitHub mostra un record **TXT** con un nome del tipo `_github-pages-challenge-pavan5298` e un valore (una stringa di lettere e numeri). Lascia la pagina aperta.
4. Su Cloudflare: **DNS → Records → Add record**:
   - Type: **TXT**
   - Name: incolla il nome mostrato da GitHub **senza** `.pavanallevamenti.com` finale (Cloudflare lo aggiunge da solo)
   - Content: incolla il valore
   - **Save**
5. Torna su GitHub e premi **Verify**. Se non passa subito, riprova dopo 10–15 minuti.

**7.3 Dominio sul repository**

1. Repository `Cassa-allevamento` → **Settings → Pages** → **Custom domain**.
2. Scrivi `cassa.pavanallevamenti.com` → **Save**. GitHub aggiunge da solo un file `CNAME` al repository: è normale, non cancellarlo.
3. Attendi che compaia **"DNS check successful"** (di solito pochi minuti, al massimo qualche ora).
4. Spunta **Enforce HTTPS**. Se la casella è grigia, il certificato non è ancora pronto: riprova più tardi (può volerci fino a un giorno).
5. Prova: `https://cassa.pavanallevamenti.com` deve aprire l'app con il lucchetto. Il vecchio indirizzo `github.io` ora porta automaticamente qui.

**Se qualcosa non va**
- *"DNS check unsuccessful"* o *"improperly configured"*: controlla che il CNAME punti a `pavan5298.github.io` e che la nuvola sia **grigia**.
- *Enforce HTTPS non si attiva dopo 24 ore*: su Cloudflare, in **DNS → Records**, cerca eventuali record di tipo **CAA**. Se ce ne sono, aggiungine uno con tag "Only allow specific hostnames" e valore `letsencrypt.org`. In alternativa, su GitHub togli il dominio, salva, rimettilo e salva.
- Le impostazioni **SSL/TLS** di Cloudflare non contano: con la nuvola grigia Cloudflare fa solo da DNS.

### 8. Installa l'app sull'iPhone

1. Apri **Safari** (non Chrome) e vai su `https://cassa.pavanallevamenti.com`.
2. Tocca **Condividi** (quadrato con freccia) → **Aggiungi alla schermata Home** → **Aggiungi**. Sotto l'icona comparirà "Cassa".
3. **Apri l'app dall'icona sulla Home**, non da Safari. Su iPhone l'app installata ha una memoria separata da Safari, quindi indirizzo e token vanno inseriti qui.
4. Al primo avvio si apre **Impostazioni → Collegamento**: incolla l'URL del punto 5 e il token del punto 3 → **Salva e prova collegamento**. Deve comparire "Collegato come Titolare".
5. Controlla i parametri (saldo iniziale, fondi, categorie) e torna in Home.

Se avevi già installato l'app dall'indirizzo `github.io`, eliminala dalla Home e reinstallala dal nuovo indirizzo: per l'iPhone è un'app diversa, quindi URL e token vanno reinseriti.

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

## Import dell'estratto conto

1. Dall'home banking scarica la **lista movimenti in CSV** del periodo che vuoi registrare.
2. Nell'app, in Home, card *Ultimi movimenti* → **Importa dalla banca** → **Scegli il file** (su iPhone di solito è in *File → Download*).
3. Controlla le proposte:
   - la categoria è scelta con le **parole chiave** di ogni categoria (Impostazioni → Categorie). Le righe con il **bordo arancio** non sono state riconosciute: scegli tu la categoria;
   - le uscite che contengono una delle **parole chiave dei prelievi** (Impostazioni → Cassa e margine) vengono proposte come Prelievo;
   - le righe **già importate** sono bloccate. Quelle **forse già inserite a mano** (stesso importo entro 5 giorni) e quelle **precedenti alla data di partenza** sono escluse, ma puoi rimettere la spunta.
4. In alto l'app confronta la cassa dopo l'import con il **saldo contabile** del file: se coincidono, sei in pari con la banca.
5. **Importa**. I movimenti vengono salvati con Fonte = Banca.

Ricaricare lo stesso file, o un periodo che si sovrappone, non crea doppioni.

**Per non correggere ogni volta:** quando una riga non viene riconosciuta, aggiungi alla categoria giusta una parola della descrizione della banca (es. il nome del fornitore) in Impostazioni → Categorie → Parole chiave. Le parole chiave stanno solo nel tuo Google Sheet, non nel codice pubblico.

**Movimenti che non vuoi registrare** (es. quelli del ciclo precedente): non importarli e imposta come saldo iniziale il saldo della banca del giorno prima del primo movimento che registri.

## Movimenti, fatture, grafici

- **Movimenti**: un mese alla volta (frecce), filtri per tipo e categoria. Tocca un movimento per modificarlo o eliminarlo. Anche i movimenti in Home si toccano.
- **Foto fattura**: in Nuovo/Modifica movimento → *Foto fattura*. La foto viene ridotta sul telefono (circa 300 KB) e salvata su Google Drive nella cartella *Fatture Cassa allevamento*, divisa per mese. La cartella si crea da sola al primo caricamento. Eliminando un movimento la foto resta su Drive.
- **Grafici**: margine del ciclo (proiezione e budget, € a capo), entrate e uscite mese per mese (pieno = reale, chiaro = previsto, tratteggio = previsto nei mesi passati, fondo grigio = vuoto), dove vanno i soldi per categoria. Tocca un mese per il dettaglio.
- **Previsto** di un mese = budget mensile delle categorie (nel vuoto: budget nel vuoto + costo fine ciclo diviso sui mesi di vuoto) + le **previsioni una tantum** di quel mese (Impostazioni → Previsioni una tantum).
- **Avviso entrate mancanti**: dopo il giorno indicato (Impostazioni → Cassa e margine, predefinito 10), la Home avvisa se un'entrata con budget mensile (es. Soccida) non è ancora registrata nel mese.

## Schermata Ciclo

- **Avanzamento**: mese di produzione o di vuoto, giorni a fine produzione.
- **€ a capo**: entrate, uscite e margine divisi per i capi del ciclo: finora, a fine ciclo (proiezione) e da budget.
- **Cassa prevista**: dal conto di oggi somma, mese per mese, il previsto fino alla fine del vuoto (budget categorie, costo fine ciclo, previsioni una tantum). La linea tratteggiata è la parte nei fondi. Il riquadro verde/arancio dice se i fondi a inizio vuoto coprono le uscite nette del vuoto. Investimenti e prelievi futuri non sono previsti.
- **Budget contro reale** per categoria, dall'inizio del ciclo a oggi (compreso il budget intero del mese in corso): la tacca nera è il budget, la parte a righe è lo sforamento.
- **Proiezione di fine ciclo** (uguale in Grafici e Ciclo): reale dei mesi chiusi; per il mese in corso, categoria per categoria, il maggiore tra reale e budget; budget per i mesi futuri.

## Aggiornare lo script dopo una modifica

1. Nell'editor Apps Script reincolla **tutti** i file della cartella `apps-script/` (crea quelli nuovi con **+ → Script**).
2. Salva.
3. **Esegui il deployment → Gestisci deployment → matita → Versione: Nuova versione → Esegui il deployment.** L'URL resta lo stesso.
4. Non serve rieseguire `setup`: al primo accesso lo script aggiunge da solo fogli, colonne e impostazioni nuove.
   **Eccezione:** se una modifica usa un servizio Google nuovo (es. Drive per le fatture), esegui una volta `setup` dall'editor per dare il permesso, poi fai il deployment.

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
js/moduli/conti/                   Home, Nuovo/Modifica movimento, Movimenti, Grafici, Ciclo, Importa estratto conto (csv-banca.js)
js/moduli/impostazioni/            Impostazioni
apps-script/                       script Google: Main (ingresso + token), Setup (fogli), Util, Conti, Impostazioni, Importa, Movimenti, Fatture, Grafici, Ciclo, Diagnosi
```

**Aggiungere un modulo** (es. calendario lavori):
1. `js/moduli/calendario/modulo.js` con le sue schermate (ogni schermata dichiara i ruoli che la vedono: `ruoli: ['admin', 'dipendente']`);
2. aggiungerlo a `MODULI` in `js/app.js` e i suoi file all'elenco in `sw.js`;
3. un file `apps-script/Calendario.gs` con `azioniCalendario_()`, aggiunto a `elencoAzioni_()` in `Main.gs`.

**Utenti e ruoli.** Oggi c'è un solo utente: il token principale (proprietà `TOKEN`) ha ruolo `admin`. Il foglio **Utenti** (Nome | Ruolo | Token) è predisposto per un dipendente con ruolo `dipendente`, che vedrà solo il calendario quando esisterà.

**Dopo ogni modifica ai file dell'app** aumenta `VERSIONE` in `sw.js` (es. `cassa-v3`), altrimenti l'iPhone continua a usare la copia salvata. L'app aggiornata si vede alla seconda apertura.
