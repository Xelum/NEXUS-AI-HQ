# NEXUS AI HQ — v0.2 Workspace

Prototipo single-owner: ufficio 3D WebGL in prima persona con Three.js 0.160.1 via CDN, planimetria SVG interattiva, CEO ATLAS e analista NOVA. Non contiene credenziali. La planimetria resta utilizzabile anche in caso di errore WebGL o CDN.

## Avvio demo
Apri il sito da GitHub Pages o da un server statico locale (es. python -m http.server 8000). La demo usa risposte esplicitamente predefinite, non intelligenza artificiale. Premi Entra nell'ufficio: WASD/frecce per muoverti, mouse per guardarti intorno, E vicino a un agente, ESC per liberare il mouse. È disponibile anche trascinamento e controlli touch. La planimetria mostra gli stessi agenti e stati.

## GitHub Pages
1. Settings → Pages → Deploy from a branch → main / (root) → Save.
2. Apri l'URL pubblicato indicato da GitHub Pages. Il sito funziona in modalità demo senza backend.
3. Il repository è pubblico: non caricare dati riservati o chiavi.

## Motore AI reale, piano gratuito (da configurare)
1. Crea una chiave nel piano gratuito di Groq Console (https://console.groq.com/). Verifica quota, modelli attivi e condizioni attuali; non attivare piani a pagamento.
2. Crea un Worker sul piano gratuito Cloudflare (https://dash.cloudflare.com/). Sostituisci il codice con backend/worker.js e pubblica.
3. Nelle impostazioni Variables and Secrets del Worker aggiungi GROQ_API_KEY (segreto), ACCESS_TOKEN (segreto casuale lungo almeno 32 caratteri, diverso dalla chiave Groq), GROQ_MODEL (ID esatto di un modello chat disponibile nel tuo account), APP_ORIGIN (origine del sito, es. https://xelum.github.io, senza percorso né slash finale).
4. Sul sito premi Connessione AI e inserisci URL HTTPS del Worker e ACCESS_TOKEN. Il token è in memoria per la sessione, non nel repository. La verifica health controlla il gateway e la configurazione, non effettua una chiamata al modello.
5. Avvia un obiettivo: ATLAS pianifica → NOVA elabora → ATLAS revisiona. Ogni missione usa tre chiamate API. Il risultato è scaricabile come TXT. Nessun accesso web, email, acquisto o esecuzione di codice è abilitato.

## Limiti e sicurezza
- Demo locale: nessun server, risposte fisse. AI reale: necessita configurazione del Worker e quota disponibile. Non attivare piani a pagamento. Il provider può cambiare limiti.
- Il browser orchestra le tre chiamate: chiudendo la pagina la missione non è garantita. Stop interrompe il flusso client ma non può garantire annullamento della richiesta già inviata al provider.
- Solo l'ultimo report e il contatore sono conservati nel localStorage del browser; non inserire dati riservati. Il provider AI riceve l'obiettivo e gli output intermedi. Il token non viene salvato.
- Gateway per singolo proprietario: prima di un rilascio multiutente implementare autenticazione, rate limiting persistente, quote applicative, log e database. Il limite gratuito del provider non è un budget applicativo garantito.
- Renderer WebGL: geometrie, texture procedurali, luci e ombre; avatar procedurali, non fotorealistici. Collisioni semplificate con pareti e arredi principali; navigazione agenti a griglia. La vista 2D condivide coordinate, layout e stato. Nessun costo per asset o libreria; Three.js viene caricato da jsDelivr.
- Roadmap: coda server-side, persistenza D1, strumenti di ricerca con fonti, autorizzazioni e aggiunta dinamica di agenti.

## V0.3 — AurenXAU Lab
La divisione NOVA include un monitor M30 e portafoglio virtuale indicativo, separato dal motore conversazionale. Vedi [configurazione e metodologia](auren-lab/README.md). Il monitor cloud non è ancora attivo.
