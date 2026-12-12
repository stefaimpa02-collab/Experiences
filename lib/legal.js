// Testi legali (Informativa privacy e Termini d'uso) in inglese e italiano.
// BOZZA preparata con Claude il 01/12/2026, rivista il 12/12/2026: va fatta controllare da un professionista prima del lancio.
// Contatto privacy e punto di contatto (DSA): CONTACT. ADDRESS: recapito postale del titolare
// (D.Lgs. 70/2003 art. 7) — da compilare: finché è vuoto non viene mostrato.
// Se cambi i testi, aggiorna anche UPDATED.

export const OWNER = "Stefano Impagliatelli";
export const ADDRESS = ""; // es. "Via …, 00000 Città (XX), Italia"
export const CONTACT = "expi02@virgilio.it";
export const UPDATED = "2026-12-12";

const who = ADDRESS ? `${OWNER} (${ADDRESS})` : OWNER;

const privacyIt = {
  title: "Informativa privacy",
  intro: `Questa informativa spiega quali dati tratta Experiences, perché, con chi li condivide e quali diritti hai. In breve: i tuoi dati servono solo a far funzionare l'app. Niente pubblicità, niente profilazione, niente vendita di dati.`,
  sections: [
    ["Chi è il titolare", [
      `Il titolare del trattamento è ${who}, che sviluppa e gestisce Experiences. Per qualsiasi richiesta sulla privacy scrivi a ${CONTACT}.`,
    ]],
    ["Quali dati trattiamo", [
      `Dati dell'account: nome, cognome, email e password. La password è gestita dal servizio di autenticazione in forma cifrata: nessuno, nemmeno noi, può leggerla.`,
      `Quello che inserisci tu: luoghi, esperienze e visite (date, voti, note, prezzi, con chi eri), foto, viaggi, percorsi (tracce GPS o file GPX importati), categorie, obiettivi e badge. Nel campo "con chi" inserisci nomi di altre persone solo se sei sicuro che siano d'accordo.`,
      `Posizione: viene letta solo quando la chiedi tu, con "Sono qui" o registrando un percorso, e solo con l'app aperta. Non tracciamo la posizione in background.`,
      `Foto: data e coordinate contenute nella foto (EXIF) vengono lette sul tuo dispositivo per proporti luogo e data. Le foto caricate finiscono in uno spazio privato visibile solo a te.`,
      `Dati sul dispositivo: l'app salva nella memoria del browser i tuoi dati (per funzionare offline), le tue preferenze e il codice di accesso che ti mantiene collegato. Sono strumenti tecnici necessari al funzionamento, per cui non serve il tuo consenso. Non usiamo cookie di profilazione né strumenti di analisi.`,
      `Dati tecnici: i fornitori elencati sotto ricevono, come ogni servizio online, l'indirizzo IP e informazioni tecniche sulle richieste, che conservano nei loro registri.`,
      `Al momento della registrazione registriamo anche la conferma di avere almeno 16 anni e la data di accettazione dei Termini.`,
    ]],
    ["Perché e su quale base", [
      `Per fornirti il servizio che hai richiesto: creare e gestire l'account, salvare e sincronizzare i tuoi dati, mostrare mappa, statistiche e badge (esecuzione del contratto, art. 6.1.b GDPR).`,
      `Per la sicurezza dell'app, per prevenire abusi e per gestire le segnalazioni di contenuti illeciti (legittimo interesse, art. 6.1.f GDPR).`,
      `Per rispettare obblighi di legge, se presenti (art. 6.1.c GDPR).`,
      `Non usiamo i tuoi dati per pubblicità, marketing o decisioni automatizzate.`,
    ]],
    ["Con chi condividiamo i dati", [
      `Supabase (database, autenticazione e spazio foto), con i dati ospitati in un data center nell'Unione Europea.`,
      `Vercel (hosting dell'app), che riceve i dati tecnici delle richieste e può trattarli anche negli Stati Uniti.`,
      `Resend (invio delle email dell'app: conferma dell'account e recupero password), che riceve il tuo indirizzo email e il contenuto del messaggio. Invia dall'Unione Europea (Irlanda), ma è una società statunitense e può trattare i dati anche negli Stati Uniti.`,
      `OpenFreeMap (immagini della mappa): riceve l'indirizzo IP e la zona della mappa che stai guardando.`,
      `Servizi di OpenStreetMap: Nominatim riceve il testo delle ricerche di luoghi; Photon di komoot (Germania) e, se non risponde, Overpass API ricevono la tua posizione quando usi "Sono qui"; OSRM di FOSSGIS (Germania) riceve le tappe dei percorsi a tappe per calcolare la strada.`,
      `Gli altri utenti non vedono i tuoi dati. Escono dall'app solo le immagini o i contenuti che decidi tu di condividere.`,
      `"Suggerimenti e problemi" (Impostazioni): i messaggi che invii vengono salvati con il tuo account, insieme alle informazioni tecniche se le lasci attive (versione dell'app, browser, schermo, lingua, tema), solo per migliorare l'app e, se lo permetti, risponderti via email. Si cancellano con l'account.`,
      `"Condividi con un compagno": se lo scegli, una copia di un tuo viaggio o percorso (nome, date, tappe, luoghi e traccia GPS; le note solo se lo indichi tu) viene salvata con un link privato che scade dopo 7 giorni e che puoi disattivare prima. Chi riceve il link e ha un account può aggiungerla al suo atlante insieme al tuo nome di battesimo ("fatto con…"). Voti, foto, prezzi e "con chi" non vengono mai condivisi. Attenzione: la traccia GPS può mostrare da dove sei partito, per esempio casa tua. La copia aggiunta da un'altra persona appartiene a lei: se elimini il tuo account, la sua copia resta.`,
    ]],
    ["Trasferimenti fuori dall'UE", [
      `Alcuni fornitori (in particolare Vercel e Resend, e Supabase per l'assistenza tecnica) sono società statunitensi e possono trattare dati negli Stati Uniti. In questi casi il trasferimento avviene con le garanzie previste dal GDPR: la decisione di adeguatezza UE-USA (Data Privacy Framework) per i fornitori certificati, come Vercel, oppure le clausole contrattuali standard approvate dalla Commissione europea.`,
    ]],
    ["Per quanto tempo", [
      `Teniamo i tuoi dati finché hai l'account. Quando lo elimini (Impostazioni → Account → Elimina account), i tuoi dati, le foto, i messaggi inviati e i link di condivisione vengono cancellati subito dal database e dallo spazio foto.`,
      `Fa eccezione la scheda di un luogo che hai creato (nome, posizione, indirizzo) se anche altri utenti lo hanno salvato: resta per loro, ma senza più alcun collegamento a te.`,
      `I link "Condividi con un compagno" vengono cancellati subito se li disattivi; quelli scaduti vengono cancellati alla tua condivisione successiva o con l'eliminazione dell'account.`,
      `Eventuali copie di backup tecniche dei fornitori vengono sovrascritte nei normali cicli di backup. I registri tecnici dei fornitori seguono i loro tempi di conservazione.`,
    ]],
    ["I tuoi diritti", [
      `Puoi chiedere in ogni momento accesso, rettifica, cancellazione, limitazione e portabilità dei tuoi dati, e opporti al trattamento basato sul legittimo interesse.`,
      `Molte cose le fai da solo nell'app: modifichi nome e dati in Impostazioni, esporti tutto in un file in Impostazioni → Dati → Esporta, elimini l'account in Impostazioni → Account → Elimina account.`,
      `Per il resto scrivi a ${CONTACT}: rispondiamo entro un mese, prorogabile solo nei casi previsti dall'art. 12 GDPR (te lo diremo, spiegando il motivo). Hai anche diritto di presentare reclamo al Garante per la protezione dei dati personali (www.garanteprivacy.it).`,
    ]],
    ["Età minima", [
      `Experiences è riservata a chi ha almeno 16 anni. Se scopriamo che un account appartiene a una persona più giovane, lo eliminiamo.`,
    ]],
    ["Sicurezza", [
      `I dati viaggiano su connessione cifrata (HTTPS). Nel database ogni utente può leggere e modificare solo i propri dati, e lo spazio foto è privato. Nessun sistema è sicuro al 100%: scegli una password robusta e non usarla anche altrove. In caso di violazione dei dati che ti esponga a rischi elevati, ti avviseremo.`,
    ]],
    ["Modifiche", [
      `Se cambiamo questa informativa aggiorniamo la data qui sotto e, per i cambiamenti importanti, te lo segnaliamo nell'app.`,
    ]],
  ],
};

const privacyEn = {
  title: "Privacy policy",
  intro: `This policy explains what data Experiences processes, why, who it is shared with and what your rights are. In short: your data is used only to make the app work. No ads, no profiling, no selling of data.`,
  sections: [
    ["Who is responsible", [
      `The data controller is ${who}, who develops and runs Experiences. For any privacy request, write to ${CONTACT}.`,
    ]],
    ["What data we process", [
      `Account data: first name, last name, email and password. The password is handled by the authentication service in encrypted form: nobody, not even us, can read it.`,
      `What you add: places, experiences and visits (dates, ratings, notes, prices, who you were with), photos, trips, routes (GPS tracks or imported GPX files), categories, goals and badges. Only add other people's names in the "with whom" field if you are sure they are fine with it.`,
      `Location: it is read only when you ask for it, with "I'm here" or while recording a route, and only while the app is open. We never track your location in the background.`,
      `Photos: the date and coordinates stored in a photo (EXIF) are read on your device to suggest the place and date. Uploaded photos go to a private storage area that only you can access.`,
      `Data on your device: the app keeps in your browser's storage your data (so it works offline), your preferences and the sign-in token that keeps you logged in. These are technical tools the app needs in order to work, so your consent is not required. We use no tracking cookies and no analytics tools.`,
      `Technical data: like any online service, the providers listed below receive your IP address and technical information about requests, which they keep in their logs.`,
      `When you sign up we also record that you confirmed you are at least 16 and when you accepted the Terms.`,
    ]],
    ["Why and on what legal basis", [
      `To provide the service you asked for: creating and managing your account, saving and syncing your data, showing the map, stats and badges (performance of a contract, Art. 6(1)(b) GDPR).`,
      `To keep the app secure, prevent abuse and handle reports of illegal content (legitimate interest, Art. 6(1)(f) GDPR).`,
      `To comply with legal obligations, where they apply (Art. 6(1)(c) GDPR).`,
      `We do not use your data for advertising, marketing or automated decision-making.`,
    ]],
    ["Who we share data with", [
      `Supabase (database, authentication and photo storage), with data hosted in a data centre in the European Union.`,
      `Vercel (app hosting), which receives technical request data and may process it in the United States.`,
      `Resend (sending the app's emails: account confirmation and password reset), which receives your email address and the message content. It sends from the European Union (Ireland), but it is a US company and may also process data in the United States.`,
      `OpenFreeMap (map images): receives your IP address and the map area you are viewing.`,
      `OpenStreetMap services: Nominatim receives the text of your place searches; komoot's Photon (Germany) and, if it doesn't answer, the Overpass API receive your location when you use "I'm here"; FOSSGIS's OSRM (Germany) receives the stops of planned routes to calculate the road.`,
      `Other users cannot see your data. Only the images or content you choose to share ever leave the app.`,
      `"Suggestions and problems" (Settings): messages you send are stored with your account, together with technical information if you leave it on (app version, browser, screen, language, theme), only to improve the app and, if you allow it, to reply by email. They are deleted with your account.`,
      `"Share with a companion": if you choose to, a copy of one of your trips or routes (name, dates, stops, places and GPS track; notes only if you say so) is stored behind a private link that expires after 7 days and that you can turn off earlier. Whoever receives the link and has an account can add it to their atlas together with your first name ("done with…"). Ratings, photos, prices and "with whom" are never shared. Be aware that a GPS track can show where you started from, such as your home. A copy added by someone else belongs to them: if you delete your account, their copy stays.`,
    ]],
    ["Transfers outside the EU", [
      `Some providers (in particular Vercel and Resend, and Supabase for technical support) are US companies and may process data in the United States. In these cases transfers rely on the safeguards provided by the GDPR: the EU-US adequacy decision (Data Privacy Framework) for certified providers such as Vercel, or the standard contractual clauses approved by the European Commission.`,
    ]],
    ["How long we keep it", [
      `We keep your data for as long as you have an account. When you delete it (Settings → Account → Delete account), your data, photos, messages you sent and sharing links are removed immediately from the database and photo storage.`,
      `The one exception is the entry for a place you created (name, location, address) if other users have saved it too: it stays for them, but with no link to you any more.`,
      `"Share with a companion" links are deleted immediately if you turn them off; expired ones are deleted the next time you share or when you delete your account.`,
      `Any technical backup copies held by providers are overwritten in their normal backup cycles. Providers' technical logs follow their own retention periods.`,
    ]],
    ["Your rights", [
      `You can ask at any time to access, correct, delete, restrict or port your data, and object to processing based on legitimate interest.`,
      `Much of this you can do yourself in the app: edit your name and details in Settings, export everything to a file in Settings → Data → Export, and delete your account in Settings → Account → Delete account.`,
      `For anything else, write to ${CONTACT}: we reply within one month, extended only in the cases allowed by Art. 12 GDPR (we will tell you and explain why). You also have the right to lodge a complaint with a data protection authority — in Italy, the Garante per la protezione dei dati personali (www.garanteprivacy.it).`,
    ]],
    ["Minimum age", [
      `Experiences is only for people aged 16 or over. If we learn that an account belongs to someone younger, we will delete it.`,
    ]],
    ["Security", [
      `Data travels over an encrypted connection (HTTPS). In the database each user can only read and change their own data, and photo storage is private. No system is 100% secure: choose a strong password and don't reuse it elsewhere. If a data breach puts you at high risk, we will let you know.`,
    ]],
    ["Changes", [
      `If we change this policy we update the date below and, for important changes, let you know in the app.`,
    ]],
  ],
};

const termsIt = {
  title: "Termini d'uso",
  intro: `Questi termini regolano l'uso di Experiences, l'app per tenere traccia dei luoghi che hai visitato. Creando un account li accetti. Come trattiamo i tuoi dati è spiegato nell'Informativa privacy.`,
  sections: [
    ["Il servizio", [
      `Experiences ti permette di salvare luoghi, esperienze, foto e percorsi su una mappa e un globo, con statistiche, badge e obiettivi. Al momento il servizio è gratuito. Se in futuro introdurremo funzioni a pagamento, te lo diremo prima e non ti verrà addebitato nulla senza il tuo consenso.`,
    ]],
    ["Il tuo account", [
      `Per usare Experiences devi avere almeno 16 anni. Inserisci dati veri e tieni segreta la password: sei responsabile di quello che succede con il tuo account. Se pensi che qualcuno lo stia usando al posto tuo, cambia subito la password e scrivici.`,
    ]],
    ["I tuoi contenuti", [
      `Quello che inserisci (testi, foto, percorsi) resta tuo. Ci concedi solo il permesso di conservarlo, elaborarlo e mostrartelo, nella misura necessaria a far funzionare l'app. Quando condividi una copia con un'altra persona, le permetti di salvarla nel suo atlante.`,
      `Non caricare contenuti illegali, offensivi o che violano i diritti di altri, per esempio foto di persone che non vogliono essere riprese o immagini protette da diritto d'autore che non ti appartengono.`,
    ]],
    ["Uso corretto", [
      `Non usare l'app per scopi illeciti, non cercare di accedere ai dati di altri utenti e non sovraccaricare o aggirare i sistemi dell'app o dei servizi che usa.`,
      `Sicurezza prima di tutto: non usare l'app mentre guidi, vai in moto o in bici. Fermati prima di aggiungere un luogo o controllare un percorso.`,
      `Mappe, indirizzi, strade e percorsi calcolati provengono da servizi di terzi e possono essere imprecisi: non usarli come unico strumento di navigazione.`,
    ]],
    ["Segnalazioni e contenuti illeciti", [
      `Non controlliamo in anticipo i contenuti degli utenti. Se trovi in Experiences un contenuto che ritieni illecito (per esempio ricevuto con un link di condivisione), segnalacelo a ${CONTACT} indicando: il link o dove si trova il contenuto, perché lo ritieni illecito, e il tuo nome e la tua email (salvo che si tratti di abusi su minori). Ti confermiamo la ricezione.`,
      `Esaminiamo le segnalazioni con attenzione e senza ritardo e, se il contenuto è illecito o viola questi termini, possiamo rimuoverlo, disattivare un link o sospendere l'account. Comunichiamo la decisione sia a chi ha segnalato sia all'utente interessato, spiegandone i motivi; l'utente può rispondere e chiedere di rivedere la decisione scrivendo allo stesso indirizzo. Se un contenuto fa pensare a una minaccia per la vita o la sicurezza delle persone, informiamo le autorità.`,
    ]],
    ["Servizi di terzi", [
      `L'app usa dati e servizi di terzi, tra cui OpenStreetMap (© contributori di OpenStreetMap, licenza ODbL), OpenFreeMap, Nominatim, Photon (komoot), Overpass API e OSRM. Questi servizi hanno le loro regole e possono cambiare o interrompersi.`,
    ]],
    ["Disponibilità e backup", [
      `Facciamo del nostro meglio perché l'app funzioni bene, ma non possiamo garantire che sia sempre disponibile o priva di errori. Ti consigliamo di esportare ogni tanto un backup (Impostazioni → Dati → Esporta).`,
    ]],
    ["Responsabilità", [
      `Nei limiti consentiti dalla legge, non rispondiamo di danni indiretti o della perdita di dati dovuta a cause che non dipendono da noi. Restano sempre salvi i diritti che la legge riconosce ai consumatori.`,
    ]],
    ["Chiusura dell'account", [
      `Puoi eliminare il tuo account quando vuoi da Impostazioni → Account → Elimina account.`,
      `Possiamo sospendere o chiudere un account che viola questi termini o la legge. Ti avvisiamo spiegando il motivo, salvo che la legge lo vieti o che serva intervenire subito per proteggere altri utenti o il servizio, e puoi chiederci di rivedere la decisione.`,
    ]],
    ["Fine del servizio", [
      `Se un giorno decidessimo di chiudere Experiences, ti avviseremo nell'app e per email con almeno 30 giorni di anticipo, così da poter esportare i tuoi dati.`,
    ]],
    ["Modifiche ai termini", [
      `Possiamo aggiornare questi termini solo per giustificati motivi, come cambiamenti di legge, nuove funzioni o esigenze di sicurezza. Per i cambiamenti importanti ti avvisiamo nell'app almeno 15 giorni prima che entrino in vigore. Se non sei d'accordo, puoi eliminare l'account in qualsiasi momento, senza costi.`,
    ]],
    ["Legge applicabile e lingua", [
      `Questi termini sono regolati dalla legge italiana. Se sei un consumatore, è competente il giudice del luogo in cui risiedi e conservi le tutele previste dalla legge del tuo Paese.`,
      `I termini sono disponibili in italiano e in inglese. In caso di differenze prevale la versione italiana, salvo che l'altra sia più favorevole al consumatore.`,
    ]],
    ["Contatti", [
      `Experiences è sviluppata da ${who}. Per domande, segnalazioni e comunicazioni delle autorità (punto di contatto unico ai sensi del Regolamento UE 2022/2065, Digital Services Act) scrivi a ${CONTACT}, in italiano o in inglese.`,
    ]],
  ],
};

const termsEn = {
  title: "Terms of use",
  intro: `These terms govern your use of Experiences, the app for keeping track of the places you have visited. By creating an account you accept them. How we handle your data is explained in the Privacy policy.`,
  sections: [
    ["The service", [
      `Experiences lets you save places, experiences, photos and routes on a map and globe, with stats, badges and goals. The service is currently free. If paid features are introduced in the future, we will tell you beforehand and you will never be charged without your consent.`,
    ]],
    ["Your account", [
      `You must be at least 16 to use Experiences. Give accurate details and keep your password secret: you are responsible for what happens with your account. If you think someone else is using it, change your password straight away and contact us.`,
    ]],
    ["Your content", [
      `What you add (text, photos, routes) stays yours. You only give us permission to store, process and show it to you as far as needed to run the app. When you share a copy with someone else, you allow them to save it in their atlas.`,
      `Don't upload content that is illegal, offensive or infringes other people's rights, such as photos of people who don't want to be pictured or copyrighted images that aren't yours.`,
    ]],
    ["Fair use", [
      `Don't use the app for unlawful purposes, don't try to access other users' data, and don't overload or get around the systems of the app or the services it uses.`,
      `Safety first: don't use the app while driving, riding a motorbike or cycling. Stop before adding a place or checking a route.`,
      `Maps, addresses, roads and calculated routes come from third-party services and may be inaccurate: don't rely on them as your only navigation tool.`,
    ]],
    ["Reports and illegal content", [
      `We do not check users' content in advance. If you find content in Experiences that you believe is illegal (for example one received through a sharing link), report it to ${CONTACT}, stating: the link or where the content is, why you believe it is illegal, and your name and email (except for reports of child abuse). We will confirm that we received it.`,
      `We review reports carefully and without delay and, if the content is illegal or breaks these terms, we may remove it, turn off a link or suspend the account. We tell both the person who reported it and the user concerned what we decided and why; the user can reply and ask us to review the decision by writing to the same address. If content suggests a threat to people's life or safety, we inform the authorities.`,
    ]],
    ["Third-party services", [
      `The app uses third-party data and services, including OpenStreetMap (© OpenStreetMap contributors, ODbL licence), OpenFreeMap, Nominatim, Photon (komoot), the Overpass API and OSRM. These services have their own rules and may change or stop.`,
    ]],
    ["Availability and backups", [
      `We do our best to keep the app working well, but we cannot guarantee it will always be available or error-free. We recommend exporting a backup from time to time (Settings → Data → Export).`,
    ]],
    ["Liability", [
      `To the extent permitted by law, we are not liable for indirect damage or for data loss caused by things outside our control. Your statutory rights as a consumer are never affected.`,
    ]],
    ["Closing your account", [
      `You can delete your account at any time from Settings → Account → Delete account.`,
      `We may suspend or close an account that breaks these terms or the law. We will tell you why, unless the law forbids it or we must act at once to protect other users or the service, and you can ask us to review the decision.`,
    ]],
    ["End of the service", [
      `If we ever decide to shut Experiences down, we will tell you in the app and by email at least 30 days in advance, so you can export your data.`,
    ]],
    ["Changes to these terms", [
      `We may update these terms only for valid reasons, such as changes in the law, new features or security needs. For important changes we will let you know in the app at least 15 days before they take effect. If you don't agree, you can delete your account at any time, free of charge.`,
    ]],
    ["Governing law and language", [
      `These terms are governed by Italian law. If you are a consumer, the courts where you live have jurisdiction and you keep the protections given by the law of your country.`,
      `These terms are available in Italian and English. If the two differ, the Italian version prevails, unless the other one is more favourable to the consumer.`,
    ]],
    ["Contact", [
      `Experiences is developed by ${who}. For questions, reports and communications from authorities (single point of contact under Regulation (EU) 2022/2065, the Digital Services Act), write to ${CONTACT}, in Italian or English.`,
    ]],
  ],
};

export const LEGAL = {
  privacy: { en: privacyEn, it: privacyIt },
  terms: { en: termsEn, it: termsIt },
};
