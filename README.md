# Ricettario

App web senza installazioni né costi: basta pubblicare questa cartella su un sito HTTPS.

- `index.html`, `style.css`, `app.js`: interfaccia
- `logic.js`: date, quantità, somma degli ingredienti, lettura del testo copiato da un sito
- `foto.js`: foto ridotte e salvate in IndexedDB (`ricettario-foto`), comprese nella copia
- `data.js`: ricette di partenza e parole che decidono i reparti
- `sw.js`: uso senza internet. **A ogni pubblicazione cambiare `VERSIONE` (e `APP` in `app.js`)**, altrimenti i telefoni restano alla versione vecchia.

I dati restano nel telefono (`localStorage`, chiave `ricettario`). Se cambia l'indirizzo del sito, i dati non seguono: prima salvare una copia dalle impostazioni.
Il timer dell'iPhone usa un Comando rapido chiamato "Timer ricetta" (istruzioni nell'app).
`foto-tiramisu.jpg`: da github.com/ronaldl29/public-domain-recipes, pubblico dominio (Unlicense).
Caratteri: Caprasimo e Figtree, licenza SIL Open Font License.
