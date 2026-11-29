# Codice dell'app – Experiences

Web app Next.js (PWA) con globo 3D: si apre sul globo, zoomando diventa mappa piatta.

## Avviare l'app

Node.js è installato in `~/.local/node` (senza Homebrew). Da Terminale:

```bash
export PATH="$HOME/.local/node/bin:$PATH"
cd ~/Desktop/Claude/App/Experiences_1.2/04-app
npm install      # solo la prima volta (copia anche i confini dei paesi in public/data)
npm run dev      # poi apri http://localhost:3000
```

Al primo avvio chiede la registrazione (nome, cognome, data di nascita, email). Per provarla subito: **Impostazioni → Carica dati di esempio** (i dati delle schermate di design).

**Dal telefono** (stessa rete Wi-Fi del Mac): avvia con `npx next dev -p 3000 -H 0.0.0.0` e apri `http://<indirizzo del Mac>:3000` (l'indirizzo si vede con `ipconfig getifaddr en0`). Senza HTTPS il telefono non offre la posizione GPS né il menu di condivisione: "Salva immagine" funziona comunque.

## Collegare Supabase (login e sincronizzazione)

Senza Supabase l'app funziona lo stesso, con i dati solo sul dispositivo. Per attivare il cloud:

1. Crea un progetto gratuito su https://supabase.com (regione consigliata: Europa).
2. **SQL Editor → New query**: incolla tutto `03-database/schema.sql` e premi **Run** (se l'avevi già eseguito con la 1.1, rieseguilo: aggiunge i campi della registrazione e le tabelle `categories` e `shares` senza toccare i dati). Crea tabelle, sicurezza (ognuno vede solo i propri dati) e il bucket privato `media` per le foto.
3. **Authentication → URL Configuration**: *Site URL* `http://localhost:3000` (quando pubblicherai l'app, aggiungi anche il suo indirizzo).
4. Copia `.env.example` in `.env.local` e incolla *Project URL* e *Publishable key* (Project Settings → API). Riavvia `npm run dev`.
5. Nell'app: **Impostazioni → Account**, inserisci l'email e apri il link che arriva. I dati già presenti sul dispositivo vengono caricati nel cloud.

Come funziona: l'app scrive sempre prima sul dispositivo (va anche offline) e mette le modifiche in coda; la coda parte appena c'è rete e un utente collegato. All'accesso scarica i dati del cloud; se lo stesso elemento è stato cambiato su due dispositivi, vince la modifica più recente. Nome e lingua sono salvati nel profilo.

## Pubblicare online (GitHub + Vercel)

1. **GitHub**: con GitHub Desktop → *File → Add Local Repository* → scegli questa cartella `04-app` → *Create a repository* → *Publish repository* (puoi lasciarlo privato). `node_modules`, `.next` e `.env.local` restano fuori (sono in `.gitignore`).
2. **Vercel**: su vercel.com → *Add New → Project* → importa il repository. Se Vercel dice di collegare GitHub: *Account → Authentication → GitHub → Connect*; se chiede di installare l'integrazione GitHub: installa l'app Vercel su GitHub con accesso solo a *Experiences*. Controlla che *Application Preset* sia **Next.js** (a volte parte su "Other"), poi *Deploy*.
3. **Supabase** (se lo usi): in Vercel → *Settings → Environment Variables* aggiungi `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (gli stessi di `.env.local`), poi *Redeploy*. In Supabase → *Authentication → URL Configuration* metti l'indirizzo Vercel (es. `https://experiences.vercel.app`) come *Site URL* e aggiungilo ai *Redirect URLs*, altrimenti il link di accesso via email riporta a localhost.
4. **Dominio** (facoltativo): Vercel → *Settings → Domains* → aggiungi il dominio e segui le istruzioni DNS. Poi aggiorna anche la *Site URL* di Supabase.
5. **Sul telefono**: apri l'indirizzo, poi *Condividi → Aggiungi alla schermata Home* (iPhone) o *⋮ → Installa app* (Android). L'icona "Es" è in `public/apple-touch-icon.png`, `icon-192.png`, `icon-512.png`.

Ogni modifica pubblicata su GitHub (in GitHub Desktop: *Commit* → *Push*) aggiorna l'app online in un paio di minuti.

## Com'è fatta

| Cartella | Cosa contiene |
|---|---|
| `app/` | Le schermate: `/welcome` registrazione, `/` globo, `/lists` elenchi paesi/città/luoghi, `/categories` categorie, `/share` condivisione, `/map` mappa, `/add` nuova visita, `/place` scheda luogo, `/trips` viaggi, `/stats` statistiche, `/badges`, `/goals` obiettivi, `/settings` impostazioni |
| `components/` | Globo/mappa (`MapView`, MapLibre GL con proiezione globe), barra di navigazione, riepilogo luogo, icone |
| `lib/db.js` | Archivio dei dati sul dispositivo (IndexedDB, versione 2 con le categorie personalizzate). Le tabelle ricalcano `03-database/schema.sql` |
| `lib/categories.js` | Categorie predefinite (colori e icone delle schermate di design) e personalizzate |
| `lib/shareCard.js` | Immagine da condividere (storia 1080×1920 o post 1080×1080) disegnata sul dispositivo |
| `lib/supabase.js`, `lib/sync.js` | Login con link via email e sincronizzazione con Supabase (dati e foto) |
| `lib/stats.js` | Statistiche e regole dei badge (bronzo/argento/oro e speciali) |
| `lib/geo.js` | Paesi (Natural Earth), ricerca luoghi con Nominatim/OpenStreetMap, rotte dei voli |
| `lib/i18n.js` + `messages/` | Lingue: `en.json` e `it.json`, il codice usa solo chiavi, es. `t("home.title")` |

Servizi esterni gratuiti, senza chiavi: mappa OpenFreeMap (stile *dark*), ricerca e indirizzi Nominatim.

## Cosa fa già
- Globo 3D che ruota da solo finché non lo tocchi, paesi visitati colorati, pin per categoria raggruppati (cluster), rotte dei voli tra aeroporti dello stesso viaggio
- Nuova visita: cerca per nome, scegli sulla mappa o da una foto (legge il GPS e la data dai dati EXIF); campi specifici per categoria; voto, note, prezzo, con chi, viaggio, foto
- Scheda luogo con tutte le visite e voto medio; filtri per categoria, anno e voto sulla mappa
- Viaggi e cronologia, statistiche, badge con notifica allo sblocco, obiettivi con scadenza, lista dei desideri (pin dorati sul globo)
- Inglese/italiano dal selettore EN/IT; date e numeri formattati secondo la lingua
- Backup: esporta/importa un file JSON dalle Impostazioni
- **1.2** – Registrazione obbligatoria al primo avvio (nome, cognome, data di nascita, email; con Supabase arriva un link di conferma). Profilo modificabile in Impostazioni
- **1.2** – Contatori Paesi/Città/Luoghi cliccabili: elenco ordinabile; toccando un paese o una città si vedono i suoi luoghi
- **1.2** – Nuove categorie (pub e bar, caffè, negozi, hotel, musei, natura) e categorie personalizzate con nome, icona e colore (Impostazioni → Categorie, o "+ Nuova categoria" quando aggiungi una visita)
- **1.2** – Condivisione dei badge: immagine per storia o post, menu di condivisione del telefono (Instagram, WhatsApp, TikTok…), WhatsApp e X anche via link, salva immagine, copia testo

## Cosa manca (prossimi passi)
- Import degli aeroporti da OurAirports (`03-database/dati-esterni/airports.csv`): oggi gli aeroporti si trovano con la ricerca normale
- Import GPX, modalità offline, mappa pubblica condivisa (fase 4)
- Pagine dei Termini e dell'Informativa privacy (la casella in registrazione c'è, i testi no)
- Accesso con Apple/Google (le schermate li prevedono: vanno prima attivati in Supabase → Authentication → Providers)
- Link pubblico ai traguardi (tabella `shares` pronta nello schema): oggi si condivide l'immagine

## Sicurezza (controllo del 29/11/2026)

- **Database**: ognuno vede e modifica solo i propri dati (Row Level Security su tutte le tabelle). Dalla 1.2 anche i **luoghi** sono visibili solo a chi li ha creati, visitati o messi nei desideri (nella 1.1 erano leggibili da tutti gli utenti registrati). Nome, cognome e data di nascita hanno limiti di lunghezza e una data non valida non blocca la registrazione. **Se hai già eseguito lo schema della 1.1, riesegui `03-database/schema.sql`.**
- **Accesso**: link via email; da "Accedi" un'email non registrata non crea un account vuoto, e il messaggio non rivela se l'email esiste. Anche chi ha già fatto l'accesso deve completare la registrazione.
- **App**: i testi inseriti (es. nomi delle categorie) sono mostrati come testo, mai eseguiti; intestazioni di sicurezza attive (l'app non può essere incorporata in altri siti; fotocamera e microfono disattivati).
- **Dipendenze**: `npm audit` senza vulnerabilità note.
- **Da sapere**: i dati del profilo stanno anche nel browser del dispositivo (come tutti i luoghi). Il server di sviluppo aperto sulla Wi-Fi (`-H 0.0.0.0`) va usato solo sulla rete di casa, non su Wi-Fi pubbliche. Per pubblicare l'app serve HTTPS (es. Vercel), che sblocca anche GPS e menu di condivisione sul telefono.
