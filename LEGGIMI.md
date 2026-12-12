# Codice dell'app – Experiences

Web app Next.js (PWA) con globo 3D: si apre sul globo, zoomando diventa mappa piatta.

## Avviare l'app

Node.js è installato in `~/.local/node` (senza Homebrew). Da Terminale:

```bash
export PATH="$HOME/.local/node/bin:$PATH"
cd ~/Progetti/App/Experiences_2.6/04-app
npm install      # solo la prima volta (copia anche i confini dei paesi in public/data)
npm run dev      # poi apri http://localhost:3000
```

Al primo avvio chiede la registrazione (nome, cognome, email, conferma di avere almeno 16 anni). Per provarla subito: **Impostazioni → Carica dati di esempio** (i dati delle schermate di design).

**Dal telefono** (stessa rete Wi-Fi del Mac): avvia con `npx next dev -p 3000 -H 0.0.0.0` e apri `http://<indirizzo del Mac>:3000` (l'indirizzo si vede con `ipconfig getifaddr en0`). Senza HTTPS il telefono non offre la posizione GPS né il menu di condivisione: "Salva immagine" funziona comunque.

## Collegare Supabase (login e sincronizzazione)

Senza Supabase l'app funziona lo stesso, con i dati solo sul dispositivo. Per attivare il cloud:

1. Crea un progetto gratuito su https://supabase.com (regione consigliata: Europa).
2. **SQL Editor → New query**: incolla tutto `03-database/schema.sql` e premi **Run** (se l'avevi già eseguito con la 1.1, rieseguilo: aggiunge i campi della registrazione e le tabelle `categories` e `shares` senza toccare i dati). Crea tabelle, sicurezza (ognuno vede solo i propri dati) e il bucket privato `media` per le foto.
3. **Authentication → URL Configuration**: *Site URL* `http://localhost:3000` e, in *Redirect URLs*, aggiungi `http://localhost:3000/reset` (serve al link "Password dimenticata?"). Quando pubblicherai l'app, aggiungi anche il suo indirizzo e `…/reset`.
   **Authentication → Sign In / Providers → Email**: deve essere attivo (lo è di default). Con *Confirm email* attivo chi si registra riceve un link di conferma prima di poter entrare; imposta *Minimum password length* a 8.
4. Copia `.env.example` in `.env.local` e incolla *Project URL* e *Publishable key* (Project Settings → API). Riavvia `npm run dev`.
5. Nell'app: **registrati** con nome, cognome, data di nascita, email e **password** (oppure, se il profilo c'è già sul dispositivo, **Impostazioni → Account → Crea account**). Da lì in poi si rientra con **email e password**, da qualsiasi dispositivo: luoghi, visite, foto, percorsi, badge e obiettivi tornano a ogni accesso. I dati già presenti sul dispositivo vengono caricati nell'account.
   Password dimenticata: dalla schermata di accesso → *Password dimenticata?* → arriva un link che apre `/reset` per sceglierne una nuova. In **Impostazioni → Account** si può anche cambiare password. **Esci** invia le ultime modifiche, poi svuota il dispositivo (i dati restano nell'account).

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
| `app/` | Le schermate: `/welcome` registrazione e accesso, `/reset` nuova password, `/share-map` condividi la mappa, `/routes` percorsi, `/routes/record` registrazione GPS, `/routes/plan` percorso a tappe, `/route` scheda percorso, `/` globo, `/lists` elenchi paesi/città/luoghi, `/categories` categorie, `/share` condivisione, `/map` mappa, `/add` nuova visita, `/place` scheda luogo, `/trips` viaggi, `/stats` statistiche, `/badges`, `/goals` obiettivi, `/settings` impostazioni |
| `components/` | Globo/mappa (`MapView`, MapLibre GL con proiezione globe), barra di navigazione, riepilogo luogo, icone |
| `lib/db.js` | Archivio dei dati sul dispositivo (IndexedDB, versione 3: categorie personalizzate e percorsi). Le tabelle ricalcano `03-database/schema.sql` |
| `lib/routes.js` | Percorsi: lettura GPX/KML/GeoJSON, registrazione GPS, distanza, dislivello, semplificazione dei punti, esportazione GPX |
| `lib/categories.js` | Categorie predefinite (colori e icone delle schermate di design) e personalizzate |
| `lib/shareCard.js` | Immagine da condividere (storia 1080×1920 o post 1080×1080) disegnata sul dispositivo |
| `lib/supabase.js`, `lib/sync.js` | Accesso con email e password (o link via email) e sincronizzazione con Supabase (dati, foto e percorsi) |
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

- **1.3** – Account con **email e password**: registrazione, accesso, password dimenticata (`/reset`), cambio password, uscita che svuota il dispositivo. Rimane anche l'accesso con link via email
- **1.3** – **Percorsi** (Viaggi → Percorsi): trekking, moto, auto e bici. *Registra* traccia il percorso col GPS del telefono (con l'app aperta e lo schermo acceso); *Importa GPX* legge file GPX, KML o GeoJSON (Komoot, Strava, Wikiloc, Google Earth, navigatori). I percorsi compaiono come linee colorate su globo e mappa; ognuno ha distanza, durata, dislivello, profilo altimetrico, esportazione GPX e può stare in un viaggio. Nuovi badge *Motoviaggiatore* (1.000 km in moto) ed *Escursionista* (100 km a piedi)

- **1.3** – **Esci dall'account** in fondo alle Impostazioni: si torna alla pagina di registrazione (con l'account nel cloud i dati restano lì; senza account, uscire cancella i dati del dispositivo e lo chiede prima). Firma *S.I.* nella pagina iniziale e in Impostazioni
- **1.3** – **Condividi la mia mappa** (icona di condivisione sul globo): mappamondo con i paesi visitati e i percorsi, più gli elenchi scelti (paesi, città, ristoranti e altre categorie, percorsi) per **mese, anno o totale**; formato storia o post (`app/share-map`, `lib/mapCard.js`)
- **1.3** – "Nuova visita" diventa **"Nuova esperienza"**
- **1.3** – **Percorsi a tappe** (Percorsi → *Per punti*): fino a 10 tappe toccando la mappa o cercando un luogo; la linea segue le strade (servizio gratuito OSRM di FOSSGIS su OpenStreetMap: a piedi, bici, auto/moto) oppure va dritta. Le tappe si possono modificare dopo (*Modifica tappe*)

- **2.0** – **Sono qui** (globo e mappa, pulsante col mirino): legge la posizione attuale (una volta sola), mostra il puntino blu e propone i luoghi già nel tuo atlante vicini, i posti intorno da OpenStreetMap (Overpass API, gratuita) e "Questo punto"; si può fare subito una foto. Scelto il luogo si apre *Nuova esperienza* già compilata. Sul telefono serve l'app in HTTPS (Vercel)

- **2.0** – **Elimina account** (Impostazioni → Account): si conferma scrivendo ELIMINA/DELETE; cancella le foto dallo spazio `media`, poi la funzione `delete_my_account` del database elimina visite, luoghi solo suoi e l'utente (tutto il resto va a cascata), infine svuota il dispositivo. **Prima di pubblicare esegui `03-database/migrazione-2.0.sql` su Supabase**, altrimenti il pulsante dà errore
- **2.0** – **Informativa privacy e Termini d'uso** (`/privacy`, `/terms`, testi in `lib/legal.js`, inglese e italiano): leggibili anche prima di registrarsi, link nella registrazione e in fondo alle Impostazioni. **Bozza**: email di contatto già inserita (`CONTACT` in `lib/legal.js`); falla controllare da un professionista
- **2.0** – **Niente più data di nascita**: in registrazione si conferma solo di avere almeno 16 anni. Conferma ed ora di accettazione dei termini restano nei metadati dell'utente su Supabase (`age_16_confirmed`, `terms_accepted_at`). La migrazione svuota le date già salvate
- **2.1** – **Nuovo design (arancio, cartella `Prove design/01`)**: accento `#F2A65A`, pulsanti e + con sfumatura `#FFB873→#E08A3C`, testo sull'arancio `#2B1707`; turchese `#3DD6C4` solo per "sei qui", partenza e stadi; ristoranti `#FF7E6B`. Arancio anche per paesi visitati sul globo, gruppi di pin, chip e selettori attivi, primo contatore della home, anello dell'avatar, cartoline da condividere
- **2.1** – **Parte alta dello schermo cliccabile sul telefono**: con l'app installata la barra di stato è trasparente (`viewport-fit=cover`), quindi tutto in alto ora rispetta `safe-area-inset-top` (variabile CSS `--safe-t`): schermate, mappa, avvisi, finestre, percorso. Tasti tondi almeno 44×44 px
- **2.1** – **Globo**: "Condividi la mia mappa" è solo l'icona (con etichetta per lettori di schermo)
- **2.1** – **Condividi la mia mappa per continente**: Mondo, Europa, Asia, Africa, Nord America, Sud America, Oceania (`lib/continents.js`, per codice del paese). La cartolina inquadra il continente e gli elenchi mostrano solo i suoi luoghi e percorsi
- **2.1** – **Traguardi nella cartolina**: nuova sezione con i badge ottenuti nel periodo e gli obiettivi raggiunti
- **2.1** – **Viaggio a tappe** (`/trip`, `lib/itinerary.js`): da *Nuova esperienza* → chip **Viaggio** (o da Viaggi). Si crea il viaggio e si aggiungono le tappe: Partenza da, Volo, Treno, Auto, Nave, Arrivo a, Visita città, Museo, Ristorante, Hotel, Esperienza; ognuna con luogo, data, ora e nota. Cronologia per giorno, mappa del viaggio con le tratte e km; le tratte compaiono anche sul globo, i km dei voli entrano nelle statistiche. Ogni tappa è una visita normale (`details.step`, `time`, `order`): nessuna modifica al database
- **2.2** – **Percorsi da Nuova esperienza**: chip **Percorso** accanto a Viaggio, con tre scelte: Registra col GPS, Per punti, Importa GPX/KML/GeoJSON (l'import ora è in `lib/routes.js` → `importTrackFile`, usato anche da Percorsi)
- **2.2** – **Viaggi in tre schede**: Nuovi viaggi (in programma o in corso, con conto alla rovescia, in verde), Passati (con Percorsi ed esperienze fuori da un viaggio), Obiettivi (obiettivi da raggiungere e lista dei desideri). Ogni viaggio è una scheda compatta che apre `/trip`; il cestino del viaggio è dentro `/trip`
- **2.2** – **Globo per data**: pin e tratte verdi (`#5CCB7A`, variabile `--future`) per i viaggi in programma, arancioni per quelli passati, con legenda (`useAtlas({ byTime: true })`). La pagina Mappa resta colorata per categoria
- **2.2** – **Nuova o passata in base alla data**: in *Nuova esperienza* una data futura vuol dire "In programma" (niente stelle e prezzo, pulsante "Salva in programma"); stessa etichetta nelle tappe dei viaggi. Le esperienze in programma non contano in paesi, città, statistiche e badge finché la data non arriva (`isPlanned`/`pastVisits` in `lib/stats.js`; `allByPlace` per le schede dei luoghi). Nessuna modifica al database
- **2.2** – **Sicurezza**: intestazione *Content-Security-Policy* in `next.config.mjs` (l'app parla solo con sé stessa, Supabase, OpenFreeMap, Nominatim, Photon, Overpass e OSRM: **se aggiungi un servizio esterno va aggiunto lì**); l'import di un backup accetta solo foto contenute nel file (`data:image/...`), niente indirizzi esterni
- **2.2** – **Tutorial al primo avvio** (`components/Tour.js`): benvenuto, 6 passaggi che evidenziano globo, +, filtri, contatori, Viaggi e Statistiche, poi "I tuoi primi passi" (prima esperienza, viaggio in programma, obiettivo). Si vede una volta per dispositivo (`settings.tourDone`); si rivede da Impostazioni → "Rivedi il tutorial". `/trips?tab=goals` apre direttamente la scheda Obiettivi
- **2.3** – **Modifica viaggio e tappe**: in `/trip` matita per nome e date del viaggio e una matita per ogni tappa (tipo, luogo, data, ora, nota; voto e foto restano). Nello stesso giorno la "Partenza da" viene prima
- **2.3** – **Paese nei viaggi**: ogni scheda in Viaggi mostra bandiera e nome del paese (dove si arriva: senza la partenza e gli aeroporti di scalo; nomi da `Intl.DisplayNames`)
- **2.3** – **Aeroporti = scalo**: sul globo solo il puntino; il paese non si colora e non conta tra i paesi visitati (`computeStats` salta gli aeroporti per i paesi)
- **2.3** – **Nuova esperienza**: data con accanto lo stato ("Già fatta"/"In programma") e le 5 stelle su una riga a parte (prima le stelle coprivano la data sul telefono)
- **2.3** – **Globo**: in alto solo "Il mio atlante"; la legenda è cliccabile: solo nuovi viaggi, solo passati o entrambi (`useAtlas({ time })`)
- **2.3** – **Prove in locale**: `allowedDevOrigins` include `127.0.0.1`, così si può provare su http://127.0.0.1:3000 con dati separati da quelli di http://localhost:3000 (dove c'è l'account vero)
- **2.3** – **Paesi dei nuovi viaggi in verde** sul globo e sulla mappa: le mete dei viaggi in programma (conta anche l'aeroporto d'arrivo, non la "Partenza da"); arancio i paesi già visitati. Se un punto sulla costa cade in mare sulla carta semplificata, `countryIdFor` cerca il paese lì vicino
- **2.3** – **Mappa**: stessa legenda cliccabile del globo (`components/TimeLegend.js`): nuovi, passati o entrambi; paesi e tratte colorati per data, i pin restano colorati per categoria
- **2.3** – **Correzioni del 10/12/2026**: *Nuova esperienza* chiede "Vuoi uscire senza salvare?" se c'è già qualcosa; in alto due pulsanti Viaggio a tappe / Nuovo percorso separati dalle categorie; 7 categorie subito e le altre dietro "Altre"; con chi, prezzo, viaggio e dettagli dietro "Aggiungi dettagli". Ricerca senza doppioni (stesso nome entro 1,5 km) e con monumenti/locali prima di fermate e strade (`dedupeResults` in `lib/geo.js`), indirizzo su due righe. La Mappa conta i luoghi come la home ("7 luoghi · 2 in programma") e si apre inquadrando tutti i luoghi. "I tuoi primi passi": il pulsante grande propone il primo passo non fatto. Crediti della mappa ridotti alla "i" e sempre sopra i pannelli in basso. Categorie create dall'utente con l'iniziale maiuscola
- **2.3** – **Prove in locale**: `allowedDevOrigins` include `127.0.0.1` (e `localhost.`); attenzione, se lì sei entrato col tuo account le prove toccano i dati veri
- **2.3** – **Mappa "pratica"** (`app/map/page.js`): sempre piatta (`MapView flat`, zoom minimo 3: mai il mondo intero). Si apre sul luogo richiesto, altrimenti sul viaggio in corso, altrimenti sulla zona con più luoghi; se la posizione è già permessa va dove sei (senza chiederla di nuovo). In basso l'elenco dei luoghi visibili, dal più vicino (a te o al centro della mappa), con distanza e data, che si aggiorna spostando la mappa; toccandone uno si apre la scheda. Crediti della mappa piatta in basso a sinistra
- **2.3** – **Impostazioni → "Come funziona l'app (rivedi il tour)"**: rimette il tour come non visto e torna al globo
- **2.4** – **Tema "Cielo" (design D · Spazio e cielo, `Prove design/02`)**: Impostazioni → Preferenze → Tema: Scuro (predefinito) o Cielo. Si salva nelle impostazioni del dispositivo (`settings.theme`) e mette `data-theme="sky"` su `<html>` (anche prima che la pagina parta, con un piccolo script nel layout). I colori sono variabili CSS in `globals.css` (blocco `[data-theme="sky"]`); niente più colori scuri scritti nei componenti. Globo: spazio blu con stelle, oceano e terre ricolorati (`skyGlobe` in `MapView.js`); Mappa piatta con la cartina chiara *positron* di OpenFreeMap. Su iPhone l'ora resta bianca: striscia blu notte dietro la barra di stato. La categoria "Altro" ora è grigio-azzurra (si vede su entrambi i temi)
- **2.5** – **Paesi attraversati e km per paese** (`lib/crossing.js`): per ogni percorso già fatto si controlla ogni mezzo km in quale paese si è (carta dei confini del globo, sul telefono) e si sommano i km; risultato ricordato in `localStorage` (`exp.crossing.v1`). I paesi solo attraversati (senza luoghi) sono arancio chiaro e più trasparenti su globo e mappa, con "Attraversati" nella legenda; in home "+N attraversati" sotto Paesi (il numero dei paesi visitati non cambia); in Statistiche la scheda "Km per paese"; nella scheda del percorso "Paesi attraversati" con i km. Non tocca il database
- **2.5** – **Badge da motociclista**: *Cacciatore di passi* (3 / 10 / 25 passi) e *Paesi in sella* (3 / 8 / 15 paesi con almeno 50 km in moto) a livelli; *Capo Nord* (percorso o luogo entro 3 km da Nordkapp) e *Grand Tour* (5 paesi in un viaggio in moto, o in un solo giro). I passi sono 79 (Alpi più Tourmalet, Aubisque, Transfăgărășan, Transalpina) in `lib/passes.js`, con coordinate controllate su OpenStreetMap; un passo è fatto se un percorso già fatto passa a meno di 800 m dal valico o se c'è un luogo visitato lì. Pagina **I miei passi** (`/passes`): fatti (con data e link al percorso) e da fare per paese; si apre dal livello *Cacciatore di passi* nei Badge
- **2.5** – **Import facile** (Impostazioni › I tuoi dati › *Importa da foto, Polarsteps, Google Maps*, pagina `/import`, logica in `lib/importers.js`). Tutto viene letto nel browser, poi si sceglie cosa tenere e si possono correggere i nomi. **Foto della galleria**: posizione e data dall'EXIF; le foto dello stesso giorno a meno di 1 km diventano un luogo; nome da OpenStreetMap (uno al secondo), oppure il nome del passo o di Nordkapp se la foto è lì; si possono raggruppare in un viaggio e allegare fino a 2 foto per luogo. **Polarsteps**: il .zip di «Scarica i miei dati» (letto senza librerie, anche ZIP64 di qualche GB) oppure trip.json + locations.json; ogni viaggio diventa viaggio + tappe (la prima è la partenza) + percorsi dalla traccia GPS, spezzata dove salta di oltre 30 km (voli, traghetti), con il tipo scelto (moto di default). **Google Maps**: *Saved Places.json* di Takeout (come visitati o da visitare), *Timeline.json* esportata dal telefono e i file mensili della vecchia *Semantic Location History* (casa e lavoro esclusi, un luogo per posto con la prima data). I luoghi già presenti vengono riconosciuti (stesso nome entro 400 m, o stesso punto) e non si creano visite doppie nello stesso giorno
- **2.5** – **Tour e presentazione allineati all'app** (12/12/2026): la presentazione usa schermate vere dell'app (dati di esempio, tema Cielo, la 06 col tema Scuro) in `public/landing/it` e `public/landing/en`, scelte in base alla lingua; le vecchie immagini ricostruite sono in `02-design/screenshot/ricostruite/`. Testi di tour e presentazione aggiornati: paesi attraversati (anche nella legenda del tour), badge da moto, import da foto/Polarsteps/Google, GPX/KML/GeoJSON, «Buongustaio» invece di «Foodie» in italiano, temi Cielo/Scuro. Nella pagina del percorso c'è la scheda **Passi** (passi lungo il percorso, porta a I miei passi). Dati di esempio nella lingua dell'app e con un giro in moto Milano–Stelvio–München. Correzioni trovate provando: pulsante «Aggiungi esperienza» che usciva dallo schermo nella scheda del luogo (ora «Sulla mappa» è un'icona), avatar con l'iniziale del nome, «1 percorso» e «1 esperienza» al singolare, «+3 crossed» più corto in inglese, andata/ritorno dei voli di esempio sempre nello stesso ordine

## Cosa manca (prossimi passi)
- Import degli aeroporti da OurAirports (`03-database/dati-esterni/airports.csv`): oggi gli aeroporti si trovano con la ricerca normale
- Modalità offline completa, mappa pubblica condivisa (fase 4)
- Registrazione dei percorsi con lo schermo spento: un'app web non può usare il GPS in secondo piano, servirà la versione per App Store / Google Play
- Accesso con Apple/Google (le schermate li prevedono: vanno prima attivati in Supabase → Authentication → Providers)
- Link pubblico ai traguardi (tabella `shares` pronta nello schema): oggi si condivide l'immagine

## Sicurezza (controllo del 29/11/2026)

- **Database**: ognuno vede e modifica solo i propri dati (Row Level Security su tutte le tabelle). Dalla 1.2 anche i **luoghi** sono visibili solo a chi li ha creati, visitati o messi nei desideri (nella 1.1 erano leggibili da tutti gli utenti registrati). Nome, cognome e data di nascita hanno limiti di lunghezza e una data non valida non blocca la registrazione. **Se hai già eseguito lo schema della 1.1, riesegui `03-database/schema.sql`.**
- **Accesso**: link via email; da "Accedi" un'email non registrata non crea un account vuoto, e il messaggio non rivela se l'email esiste. Anche chi ha già fatto l'accesso deve completare la registrazione.
- **App**: i testi inseriti (es. nomi delle categorie) sono mostrati come testo, mai eseguiti; intestazioni di sicurezza attive (l'app non può essere incorporata in altri siti; fotocamera e microfono disattivati).
- **Dipendenze**: `npm audit` senza vulnerabilità note.
- **Da sapere**: i dati del profilo stanno anche nel browser del dispositivo (come tutti i luoghi). Il server di sviluppo aperto sulla Wi-Fi (`-H 0.0.0.0`) va usato solo sulla rete di casa, non su Wi-Fi pubbliche. Per pubblicare l'app serve HTTPS (es. Vercel), che sblocca anche GPS e menu di condivisione sul telefono.

## Sicurezza – controllo della 1.3 (01/12/2026)

- **Supabase dal vivo, visto da un estraneo** (solo con la chiave pubblica, senza account): tutte le 14 tabelle restituiscono zero righe, lo spazio foto `media` è privato (non si elenca e non si apre con un link diretto), la struttura del database non è pubblica, la conferma dell'email è attiva.
- **Codice**: percorsi solo del proprietario (anche dentro un viaggio altrui non si possono inserire), limiti su nome, note e numero di punti rispettati dall'app; import GPX/KML/GeoJSON provato con file rotti, coordinate impossibili, "entity bomb", tentativo di leggere file del computer e nomi con codice HTML: tutto respinto o mostrato come semplice testo. `/reset` senza link valido non permette di cambiare password.
- **Corretto**: "Esci" senza account lasciava la coda delle modifiche da inviare (solo id, senza contenuti); un file chiamato solo `.gpx` dava un percorso senza nome che il database rifiutava.
- **Da controllare a mano in Supabase** (non verificabile da fuori): *Authentication → Sign In / Providers → Email → Minimum password length* = 8 (l'app lo chiede già, ma il server deve imporlo anche lui).
- **Da sapere**: il repository GitHub è **pubblico** (il codice si può leggere; non contiene chiavi segrete). In registrazione, se l'email esiste già l'app lo dice: comodo, ma rivela a chi prova che quell'email usa Experiences. Le tappe dei percorsi a tappe vengono inviate al servizio di calcolo strade OSRM (FOSSGIS) e le ricerche a Nominatim.

## Sicurezza – controllo della 2.1 (03/12/2026)

- **Supabase dal vivo** (controllato dall'interno con il collegamento Supabase, solo lettura): Row Level Security attiva su tutte le 14 tabelle, spazio foto `media` privato e accessibile solo nella propria cartella, nessuna data di nascita rimasta nei profili. La funzione `delete_my_account` è installata, non è richiamabile senza account e cancella solo chi la chiama; i luoghi condivisi con altri restano (senza autore).
- **Avvisi del controllo automatico di Supabase**: `handle_new_user` e `rls_auto_enable` risultano "richiamabili", ma sono funzioni-trigger e il database rifiuta di eseguirle direttamente: innocue. Resta disattivata la *protezione dalle password rubate* (Authentication → Passwords), disponibile solo nei piani a pagamento.
- **Provato nel browser** (profilo di prova locale, poi cancellato): registrazione bloccata senza "Ho almeno 16 anni", privacy e termini leggibili senza account, viaggio a tappe con tratta e km, cartolina per continente e traguardi, "Sono qui" (posizione simulata al Colosseo) con nuova esperienza precompilata. Nomi con codice HTML mostrati come testo.
- **Corretto**: in *Nuova esperienza* e nelle tappe del viaggio, svuotando il campo data la visita restava solo sul dispositivo (il database la rifiutava, senza avvisi) e si perdeva all'uscita. Ora una data vuota diventa oggi.
- **Da sapere**: con "Sono qui" la posizione viene inviata a Photon (komoot) o Overpass e a Nominatim per trovare i posti vicini (Photon mancava nell'informativa privacy: aggiunto); lo spazio `media` ora ha un limite (03/12/2026, impostato su Supabase): massimo 10 MB a file e solo immagini (`image/jpeg`, `png`, `webp`, `heic`, `heif`). L'app riduce già le foto in JPEG, quindi non cambia nulla per chi la usa.
- **2.6** – **Condividi una copia** (viaggi e percorsi): nella scheda del viaggio o del percorso *Condividi con un compagno* crea un link privato `/s?t=…` (token casuale, scade dopo 7 giorni, si può disattivare) da mandare su WhatsApp, email o altre app. Chi lo apre con un account vede l'anteprima e preme *Aggiungi al mio atlante*: riceve una copia sua (date, tappe, luoghi, percorsi GPS; voti, foto, prezzi e «con chi» mai; note solo se chi condivide lo sceglie) con «fatto con Marco». Senza account il link si ricorda e si riapre dopo l'accesso. Codice: `lib/copyLinks.js`, `components/CopyShare.js`, `app/s/page.js`; database: `03-database/migrazione-2.6.sql` (tabella `copy_links`, funzioni `open_copy_link` e `used_copy_link`, colonna `shared_by` su viaggi e percorsi). Riga aggiunta nell'informativa privacy (aggiornata al 12/12/2026)
- **2.6** – Correzione: i percorsi importati da Polarsteps e quello dei dati di esempio avevano origine `polarsteps`/`sample`, che il database rifiuta (ammette solo `gps`, `import`, `plan`): non si sarebbero sincronizzati. Ora sono `import`
- **2.6** – **Suggerimenti e problemi** (Impostazioni › *Aiutaci a migliorare*, pagina `/feedback`, `lib/feedback.js`): si sceglie Suggerimento / Non funziona / Altro, si scrive il messaggio (max 4000 caratteri) e si può aggiungere le informazioni tecniche (versione, browser, schermo, lingua, tema) e permettere una risposta via email. Con l'account nel cloud il messaggio va nella tabella `feedback` di Supabase (si legge dalla dashboard: Table editor › feedback; il campo `status` — new, seen, planned, done, wontfix — l'utente lo vede sotto «I tuoi messaggi»); senza account parte un'email a expi02@virgilio.it. Massimo 20 messaggi al giorno a testa. Riga aggiunta nell'informativa privacy
- **2.6** – **Condividi la mia mappa, nuovo design** (design 03 v3, `app/share-map/page.js` e stili `.sm-*` in `globals.css`): anteprima fissa in alto; passo 1 *Mappa* a cascata Mondo › Continente › Paese con il periodo (questo mese, quest'anno, sempre); passo 2 *Cosa mostrare* con Categorie e Luoghi scelti da fogli che salgono dal basso e le etichette togliibili. Provato nel browser il 12/12/2026
- **2.6** – **Testi legali rivisti** (12/12/2026, `lib/legal.js`): Resend indicato come servizio email, trasferimenti negli USA spiegati per fornitore, cosa si cancella con l'account (luoghi usati anche da altri restano senza collegamento), avviso che la traccia GPS condivisa può mostrare da dove si parte, risposta entro un mese (art. 12 GDPR), avviso in caso di violazione dei dati. `ADDRESS` (recapito postale del titolare) da compilare: finché è vuoto non viene mostrato. **Crediti della mappa** (OpenStreetMap, licenza ODbL) visibili per esteso all'apertura; sui telefoni si richiudono nella «i» dopo 6 secondi
