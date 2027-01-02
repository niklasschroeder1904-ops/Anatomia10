# Anatomin in den App Store bringen

Schritt für Schritt, mit den fertigen Texten und Antworten für **App Store Connect** (appstoreconnect.apple.com).
Stand der Regeln: Dezember 2026.

## 1. Apple-Entwicklerkonto

- Beim **Apple Developer Program** anmelden: developer.apple.com/programs/enroll, 99 € im Jahr, als Einzelperson
  („Individual“). Nötig sind ein Apple-Account mit Zwei-Faktor-Anmeldung und **Volljährigkeit** (sonst meldet ein
  Elternteil sich an). Der echte Name steht später als Anbieter im App Store.
- In App Store Connect unter **Geschäftliches** den Vertrag für kostenlose Apps annehmen.
- **Händlerstatus (EU, DSA):** Die App verkauft Taler, also „Händler“ angeben. Apple zeigt dann Anschrift (oder
  Postfach), Telefonnummer und E-Mail auf der App-Store-Seite (Abschnitt 8).

## 2. App hochladen (am Mac, Xcode 26 oder neuer)

1. `ios/Aktualisieren.command` doppelklicken und in Xcode unter Settings → Accounts das bezahlte Team wählen.
2. Oben als Ziel **Any iOS Device (arm64)** wählen, dann **Product → Archive**.
3. **Distribute App → App Store Connect → Upload.** Die Frage nach Verschlüsselung kommt nicht (steht in der Info.plist:
   nur die Verschlüsselung von iOS). Die Datenschutz-Datei (`PrivacyInfo.xcprivacy`) ist dabei.
4. Für jede weitere Version im App Store vorher in `ios/Signing.xcconfig` die Zahl bei `MARKETING_VERSION` erhöhen (gilt
   für die App und die Live-Aktivität). Die Build-Nummer zählt Xcode beim Hochladen selbst weiter („Manage Version and
   Build Number“ angehakt lassen).

## 3. App in App Store Connect anlegen

Apps → **+** → Neue App: iOS, Name **Anatomin**, Hauptsprache Deutsch, Bundle-ID wie in `ios/Local.xcconfig`, SKU z. B. `anatomin-1`.

| Feld | Eintrag |
| --- | --- |
| Kategorie | Bildung |
| Preis | kostenlos |
| Verfügbarkeit | alle Länder außer China (Festland; dort ist eine Registrierung nötig) |
| Datenschutz-URL | https://niklasschroeder1904-ops.github.io/Anatomia10/datenschutz.html |
| Support-URL | https://niklasschroeder1904-ops.github.io/Anatomia10/hilfe.html |
| Marketing-URL | https://niklasschroeder1904-ops.github.io/Anatomia10/ |
| Lizenzvertrag | Apples Standard (nichts ändern) |
| Rechte an Inhalten | „Ja, enthält Inhalte Dritter“ und „Ja, ich habe die Rechte“ (freie Lizenzen, siehe lizenzen.html) |
| Medizinprodukt | Nein, in keinem Land |
| Copyright | Jahr und dein Name |

**Bildschirmfotos:** liegen fertig in `ios/App-Store-Bilder/`, für jede der acht Sprachen ein Ordner, darin `iphone`
(6,9 Zoll, 1320 × 2868) und `ipad` (13 Zoll, 2064 × 2752) mit je zehn Bildern. In App Store Connect bei der Version unter
**Vorschauen und Screenshots** oben rechts die Sprache wählen, dann das iPhone oder das iPad, und alle zehn Bilder auf
einmal hineinziehen. Die Reihenfolge ist die der Nummern (01 bis 10); die ersten drei sieht man schon in der Suche. Für
kleinere Geräte verkleinert Apple sie selbst. Es sind echte Fotos der App mit erfundenen Namen; wie sie entstehen, steht
in `ios/bilder/README.md`.

## 4. App-Datenschutz (Fragebogen)

„Ja, wir erfassen Daten.“ Für jede Zeile: Zweck **App-Funktionalität**, **nicht** zum Tracking.

| Datenart | mit der Person verknüpft? | was es ist |
| --- | --- | --- |
| Kontaktinformationen → E-Mail-Adresse | ja |  |
| Kontakte → Kontakte | ja | die Freundesliste in der App; dein Telefonbuch wird nicht gelesen |
| Benutzerinhalte → Gameplay-Inhalte | ja | der Lernfortschritt, Duelle und gemeinsame Challenges |
| Kennungen → Benutzer-ID | ja | Spitzname und Kontonummer |
| Benutzerinhalte → Kundensupport | nein | Fehlermeldungen |

**Käufe** gehören nicht in die Liste: Was gekauft wurde, bleibt auf dem Gerät und geht nicht an uns.

Dasselbe steht in `PrivacyInfo.xcprivacy` und in `datenschutz.html`. Ändert sich etwas, alle drei anpassen.

## 5. Altersfreigabe (Fragebogen)

Ergebnis: **13+**.

| Frage | Antwort | Warum |
| --- | --- | --- |
| Elternkontrollen (Parental Controls) | Nein |  |
| Altersprüfung (Age Assurance) | Nein |  |
| Uneingeschränkter Webzugriff (Unrestricted Web Access) | Nein |  |
| Nutzergenerierte Inhalte (User-Generated Content) | Ja | nur die Spitznamen in den Ranglisten |
| Soziale Medien (Social Media) | Nein |  |
| Nachrichten und Chat (Messaging and Chat) | Nein |  |
| Standort teilen (Shared Location) | Nein |  |
| Werbung (Advertising) | Nein |  |
| Vulgäre Sprache oder derber Humor | Nie |  |
| Horror- oder Gruselthemen | Nie |  |
| Alkohol, Tabak oder Drogen | Selten | kommen in ein paar klinischen Fällen vor |
| Dating und Beziehungen | Nein |  |
| Medizinische oder Behandlungsinformationen | Selten | klinische Fälle zum Üben |
| Gesundheits- oder Wellnessthemen | Nein |  |
| Anzügliche Themen | Nie |  |
| Sexuelle Inhalte oder Nacktheit | Selten | anatomische Zeichnungen, auch der Geschlechtsorgane |
| Explizite sexuelle Inhalte | Nie |  |
| Gewalt (alle Arten) und Waffen | Nie |  |
| Glücksspiel und simuliertes Glücksspiel | Nein / Nie |  |
| Wettbewerbe (Contests) | Häufig | die Ranglisten, Duelle und gemeinsame Challenges |
| Lootboxen | Nein |  |

## 6. Für die Prüfung durch Apple

Unter „App-Prüfungsinformationen“: dein Name, deine Telefonnummer, deine E-Mail (sieht nur Apple) und ein **Testkonto**.
Das Testkonto vorher in der App anlegen und bestätigen, zum Beispiel mit `…+apple@gmail.com` am eigenen Postfach. Das
Passwort gehört nur in App Store Connect, nicht in dieses Repo. In das Feld „Anmerkungen“:

```
Anatomin is an education app for learning anatomy. It is not a medical device: it gives no diagnoses and no treatment advice (see Terms of use in the app and the note under every clinical case).

No account is needed: on the first screen tap "Try it without an account" ("Ohne Konto ausprobieren"). All lessons work offline, the content is part of the app.

An account is only needed to sync progress and for friends and leaderboards. Test account: see the sign-in information above. Account deletion: Profile > Settings > Delete account (at the bottom).

The only content from users is the nickname on the leaderboards. New accounts are not listed until they choose to join. Offensive words are filtered. Tap a person on a leaderboard to report the name or to block the person. After three reports a name is replaced automatically, and we review every report. Contact: Profile > Settings > Help and contact.

In-app purchases: four consumable packages of coins ("Taler") for the avatar shop. Profile > Shop > "+" next to the number of coins. All lessons are free, and coins are also earned by learning. A signed-in account is not needed to buy.

Native features: local notifications with the mascot, a Live Activity countdown (lock screen and Dynamic Island), a widget for the Home Screen and the Lock Screen (streak, cards due, next lesson, exam), a Shortcuts action ("Start countdown"), haptic patterns, share sheet.

Pictures and 3D models are used under free licences (OpenStax CC BY 4.0, BodyParts3D CC BY 4.0, Z-Anatomy CC BY-SA 4.0, W. Spalteholz 1903 public domain): Profile > Settings > Sources and licences.
```

## 7. Texte

Apple zählt die Schlüsselwörter in Bytes (ä, é, ł zählen doppelt) und nimmt nur Wörter ab drei Buchstaben. Der Name der App
gehört nicht hinein, „Anatomie“ schon: Danach suchen die meisten.

### Deutsch

Untertitel (30 von 30 Zeichen):

```
Muskeln, Knochen & Nerven üben
```

Schlüsselwörter (100 von 100 Bytes):

```
anatomie,medizin,studium,pflege,physiotherapie,latein,skelett,organe,herz,gehirn,quiz,atlas,physikum
```

Beschreibung:

```
Anatomin hilft dir, Anatomie Schritt für Schritt zu lernen: mit beschrifteten Bildern, 3D-Modellen und kurzen Fragen.

WAS DICH ERWARTET
• 479 Lektionen mit rund 2.500 Strukturen: Knochen, Gelenke, Muskeln, Gefäße, Nerven, Organe und Gehirn
• Über 200 Abbildungen im Bildatlas, mit Suche und Selbsttest
• 3D-Modelle zum Drehen und Vergrößern
• Jeder Name zum Anhören, mit drei Stimmen zur Auswahl
• Über 300 erfundene klinische Fälle zum Üben
• Physikum-Training: 160 eigene Fragen im Prüfungsstil, dazu eine Probeprüfung auf Zeit
• Karteikarten, die wiederkommen, bevor du sie vergisst
• Eselsbrücken, Prüfungsmodus und ein Fehlerbuch für alles, was noch nicht sitzt

SO BLEIBST DU DRAN
• Serie, Taler und Erfolge
• Erinnerungen mit dem Maskottchen und ein Countdown auf dem Sperrbildschirm
• Dein eigener Avatar
• Mit Konto: Freunde, Duelle, gemeinsame Challenges, Gruppen und Ranglisten. Ob du mitmachst, entscheidest du.

IN DEINER SPRACHE
App und Begriffe auf Deutsch, Englisch, Spanisch, Französisch, Italienisch, Polnisch, Schwedisch und Norwegisch, dazu die lateinischen Namen.

SOFORT LOSLEGEN
Du brauchst kein Konto, und nach dem Laden geht das Lernen auch ohne Internet. Keine Werbung, kein Tracking. Kaufen musst du nichts; wer mag, kann Taler für den Shop kaufen.

Für Studium, Ausbildung und alle, die wissen wollen, wie der Körper aufgebaut ist.

Anatomin ist nur zum Lernen da und ersetzt keinen ärztlichen Rat. Frag bei Beschwerden immer eine Ärztin oder einen Arzt.
```

### Englisch

Untertitel (29 von 30 Zeichen):

```
Muscles, bones & nerves daily
```

Schlüsselwörter (100 von 100 Bytes):

```
anatomy,medicine,student,nursing,physio,latin,skeleton,organs,heart,brain,quiz,atlas,flashcards,body
```

Beschreibung:

```
Anatomin helps you learn anatomy step by step: with labelled pictures, 3D models and short questions.

WHAT YOU GET
• 479 lessons with around 2,500 structures: bones, joints, muscles, vessels, nerves, organs and the brain
• More than 200 pictures in the picture atlas, with search and self-test
• 3D models to turn and zoom
• Hear every name, with three voices to choose from
• More than 300 made-up clinical cases for practice
• Physikum training: 160 questions of our own in the style of the German preclinical exam, plus a timed mock exam
• Flashcards that come back before you forget them
• Memory aids, exam mode and an error log for everything that does not stick yet

HOW YOU KEEP GOING
• Streak, coins and achievements
• Reminders from the mascot and a countdown on the lock screen
• Your own avatar
• With an account: friends, duels, team challenges, groups and leaderboards. You decide whether to join.

IN YOUR LANGUAGE
App and terms in English, German, Spanish, French, Italian, Polish, Swedish and Norwegian, plus the Latin names.

START RIGHT AWAY
You do not need an account, and once downloaded, learning also works without internet. No ads, no tracking. You never have to buy anything; if you like, you can buy coins for the shop.

For students, trainees and everyone who wants to know how the body is built.

Anatomin is for learning only and does not replace medical advice. If you have symptoms, always ask a doctor.
```

### Spanisch

Untertitel (26 von 30 Zeichen):

```
Músculos, huesos y nervios
```

Schlüsselwörter (97 von 100 Bytes):

```
anatomía,medicina,enfermería,fisioterapia,latín,esqueleto,órganos,corazón,cerebro,quiz,atlas
```

Beschreibung:

```
Anatomin te ayuda a aprender anatomía paso a paso: con imágenes rotuladas, modelos 3D y preguntas cortas.

QUÉ TE ESPERA
• 479 lecciones con unas 2.500 estructuras: huesos, articulaciones, músculos, vasos, nervios, órganos y cerebro
• Más de 200 imágenes en el atlas, con búsqueda y autoevaluación
• Modelos 3D para girar y ampliar
• Escucha cada nombre, con tres voces para elegir
• Más de 300 casos clínicos inventados para practicar
• Entrenamiento Physikum: 160 preguntas propias al estilo del examen preclínico alemán y un simulacro con reloj
• Tarjetas que vuelven antes de que las olvides
• Trucos para memorizar, modo examen y un registro de errores para lo que aún no dominas

ASÍ NO TE RINDES
• Racha, monedas y logros
• Recordatorios de la mascota y una cuenta atrás en la pantalla de bloqueo
• Tu propio avatar
• Con cuenta: amigos, duelos, retos en equipo, grupos y clasificaciones. Tú decides si participas.

EN TU IDIOMA
App y términos en español, alemán, inglés, francés, italiano, polaco, sueco y noruego, además de los nombres en latín.

EMPIEZA ENSEGUIDA
No necesitas cuenta y, una vez descargada, también puedes aprender sin internet. Sin publicidad y sin seguimiento. No tienes que comprar nada; si quieres, puedes comprar monedas para la tienda.

Para estudiantes y para todas las personas que quieren saber cómo está hecho el cuerpo.

Anatomin sirve solo para aprender y no sustituye el consejo médico. Si tienes molestias, consulta siempre a un médico.
```

### Französisch

Untertitel (30 von 30 Zeichen):

```
Muscles, os et nerfs à réviser
```

Schlüsselwörter (96 von 100 Bytes):

```
anatomie,médecine,infirmier,kiné,latin,squelette,organes,coeur,cerveau,quiz,atlas,fiches,corps
```

Beschreibung:

```
Anatomin t'aide à apprendre l'anatomie pas à pas : avec des images légendées, des modèles 3D et des questions courtes.

CE QUI T'ATTEND
• 479 leçons avec environ 2 500 structures : os, articulations, muscles, vaisseaux, nerfs, organes et cerveau
• Plus de 200 illustrations dans l'atlas, avec recherche et auto-test
• Des modèles 3D à tourner et à agrandir
• Chaque nom à écouter
• Plus de 300 cas cliniques fictifs pour t'exercer
• Entraînement au Physikum : 160 questions maison dans le style de l'examen préclinique allemand, et un examen blanc chronométré
• Des cartes mémoire qui reviennent avant que tu les oublies
• Astuces mémo, mode examen et un carnet d'erreurs pour tout ce qui n'est pas encore acquis

POUR GARDER LE RYTHME
• Série, pièces et succès
• Des rappels de la mascotte et un compte à rebours sur l'écran verrouillé
• Ton propre avatar
• Avec un compte : amis, duels, défis communs, groupes et classements. C'est toi qui décides si tu participes.

DANS TA LANGUE
L'app et les termes en français, allemand, anglais, espagnol, italien, polonais, suédois et norvégien, avec les noms latins.

COMMENCE TOUT DE SUITE
Pas besoin de compte, et une fois l'app téléchargée, tu peux apprendre même sans internet. Pas de publicité, pas de suivi. Tu n'as rien à acheter ; si tu veux, tu peux acheter des pièces pour la boutique.

Pour les études, la formation et toutes les personnes qui veulent savoir comment le corps est fait.

Anatomin sert uniquement à apprendre et ne remplace pas un avis médical. En cas de symptômes, demande toujours l'avis d'un médecin.
```

### Italienisch

Untertitel (29 von 30 Zeichen):

```
Ripassa muscoli, ossa e nervi
```

Schlüsselwörter (98 von 100 Bytes):

```
anatomia,medicina,infermieristica,fisioterapia,latino,scheletro,organi,cuore,cervello,quiz,atlante
```

Beschreibung:

```
Anatomin ti aiuta a imparare l'anatomia passo dopo passo: con figure etichettate, modelli 3D e domande brevi.

COSA TI ASPETTA
• 479 lezioni con circa 2.500 strutture: ossa, articolazioni, muscoli, vasi, nervi, organi e cervello
• Più di 200 figure nell'atlante, con ricerca e autotest
• Modelli 3D da ruotare e ingrandire
• Ogni nome da ascoltare
• Più di 300 casi clinici inventati per esercitarti
• Allenamento al Physikum: 160 domande originali nello stile dell'esame preclinico tedesco e un esame di prova a tempo
• Flashcard che tornano prima che tu le dimentichi
• Trucchi di memoria, modalità esame e un quaderno degli errori per tutto ciò che non sai ancora bene

COSÌ NON MOLLI
• Serie, monete e obiettivi
• I promemoria della mascotte e un conto alla rovescia sulla schermata di blocco
• Il tuo avatar personale
• Con un account: amici, duelli, sfide di squadra, gruppi e classifiche. Decidi tu se partecipare.

NELLA TUA LINGUA
App e termini in italiano, tedesco, inglese, spagnolo, francese, polacco, svedese e norvegese, più i nomi latini.

INIZIA SUBITO
Non ti serve un account e, una volta scaricata l'app, puoi imparare anche senza internet. Niente pubblicità, niente tracciamento. Non devi comprare nulla; se vuoi, puoi acquistare monete per il negozio.

Per lo studio, la formazione e tutte le persone che vogliono sapere com'è fatto il corpo.

Anatomin serve solo per imparare e non sostituisce il parere medico. In caso di disturbi, chiedi sempre a un medico.
```

### Polnisch

Untertitel (29 von 30 Zeichen):

```
Poznaj mięśnie, kości i nerwy
```

Schlüsselwörter (93 von 100 Bytes):

```
anatomia,medycyna,studia,fizjoterapia,łacina,szkielet,narządy,serce,mózg,quiz,atlas,fiszki
```

Beschreibung:

```
Anatomin pomaga uczyć się anatomii krok po kroku: z opisanymi ilustracjami, modelami 3D i krótkimi pytaniami.

CO CIĘ CZEKA
• 479 lekcji z około 2500 strukturami: kości, stawy, mięśnie, naczynia, nerwy, narządy i mózg
• Ponad 200 ilustracji w atlasie, z wyszukiwarką i sprawdzianem
• Modele 3D do obracania i powiększania
• Każda nazwa do odsłuchania
• Ponad 300 fikcyjnych przypadków klinicznych do ćwiczeń
• Trening do Physikum: 160 własnych pytań w stylu niemieckiego egzaminu przedklinicznego i egzamin próbny na czas
• Fiszki, które wracają, zanim je zapomnisz
• Mnemotechniki, tryb egzaminu i zeszyt błędów na wszystko, co jeszcze sprawia trudność

TAK UTRZYMASZ RYTM
• Passa, monety i osiągnięcia
• Przypomnienia od maskotki i odliczanie na ekranie blokady
• Własny awatar
• Z kontem: znajomi, pojedynki, wspólne wyzwania, grupy i rankingi. O udziale decydujesz ty.

W TWOIM JĘZYKU
Aplikacja i terminy po polsku, niemiecku, angielsku, hiszpańsku, francusku, włosku, szwedzku i norwesku, a do tego nazwy łacińskie.

ZACZNIJ OD RAZU
Nie potrzebujesz konta, a po pobraniu aplikacji można uczyć się także bez internetu. Bez reklam, bez śledzenia. Niczego nie musisz kupować; jeśli chcesz, możesz kupić monety do sklepu.

Na studia, do szkoły i dla każdego, kto chce wiedzieć, jak zbudowane jest ciało.

Anatomin służy tylko do nauki i nie zastępuje porady lekarskiej. W razie dolegliwości zawsze skonsultuj się z lekarzem.
```

### Schwedisch

Untertitel (27 von 30 Zeichen):

```
Muskler, skelett och nerver
```

Schlüsselwörter (97 von 100 Bytes):

```
anatomi,medicin,läkare,sjuksköterska,fysioterapi,latin,organ,hjärta,hjärna,quiz,atlas,kroppen
```

Beschreibung:

```
Appen Anatomin hjälper dig att lära dig anatomi steg för steg: med bilder med namn, 3D-modeller och korta frågor.

DET HÄR FÅR DU
• 479 lektioner med omkring 2 500 strukturer: skelett, leder, muskler, kärl, nerver, organ och hjärna
• Mer än 200 bilder i bildatlasen, med sökning och självtest
• 3D-modeller att vrida och zooma
• Lyssna på varje namn, med tre röster att välja mellan
• Mer än 300 påhittade kliniska fall att öva på
• Physikum-träning: 160 egna frågor i stil med det tyska prekliniska provet och ett övningsprov på tid
• Kort som kommer tillbaka innan du glömmer dem
• Minnesregler, provläge och en fellogg för allt som inte sitter än

SÅ HÅLLER DU I GÅNG
• Svit, mynt och prestationer
• Påminnelser från maskoten och en nedräkning på låsskärmen
• Din egen avatar
• Med konto: vänner, dueller, gemensamma utmaningar, grupper och topplistor. Du bestämmer om du är med.

PÅ DITT SPRÅK
App och begrepp på svenska, tyska, engelska, spanska, franska, italienska, polska och norska, plus de latinska namnen.

BÖRJA DIREKT
Du behöver inget konto, och när appen är nedladdad kan du lära dig även utan internet. Ingen reklam, ingen spårning. Du behöver inte köpa något; den som vill kan köpa mynt till butiken.

För studenter och alla som vill veta hur kroppen är uppbyggd.

Appen Anatomin är bara till för att lära sig och ersätter inte råd från läkare. Fråga alltid en läkare om du har besvär.
```

### Norwegisch

Untertitel (26 von 30 Zeichen):

```
Muskler, knokler og nerver
```

Schlüsselwörter (99 von 100 Bytes):

```
anatomi,medisin,student,sykepleie,fysioterapi,latin,skjelett,organer,hjerte,hjerne,quiz,atlas,kropp
```

Beschreibung:

```
Anatomin hjelper deg med å lære anatomi steg for steg: med bilder med navn, 3D-modeller og korte spørsmål.

DETTE FÅR DU
• 479 leksjoner med rundt 2500 strukturer: knokler, ledd, muskler, kar, nerver, organer og hjernen
• Mer enn 200 bilder i bildeatlaset, med søk og selvtest
• 3D-modeller du kan snu og forstørre
• Hør hvert navn lest opp
• Mer enn 300 oppdiktede kliniske kasus å øve på
• Physikum-trening: 160 egne spørsmål i stil med den tyske prekliniske eksamenen og en prøveeksamen på tid
• Kort som kommer tilbake før du glemmer dem
• Huskeregler, eksamensmodus og en feilbok for alt som ikke sitter ennå

SLIK HOLDER DU DET GÅENDE
• Dager på rad, mynter og prestasjoner
• Påminnelser fra maskoten og en nedtelling på låseskjermen
• Din egen avatar
• Med konto: venner, dueller, felles utfordringer, grupper og topplister. Du bestemmer om du blir med.

PÅ DITT SPRÅK
App og begreper på norsk, tysk, engelsk, spansk, fransk, italiensk, polsk og svensk, i tillegg til de latinske navnene.

BEGYNN MED EN GANG
Du trenger ingen konto, og når appen er lastet ned, kan du lære også uten internett. Ingen reklame, ingen sporing. Du trenger ikke å kjøpe noe; den som vil, kan kjøpe mynter til butikken.

For studenter og alle som vil vite hvordan kroppen er bygd opp.

Anatomin er bare til for å lære og erstatter ikke råd fra lege. Spør alltid en lege hvis du har plager.
```

## 8. Taler verkaufen

Die Kasse ist **eingeschaltet**. Sie erscheint in der iPhone- und iPad-App, sobald Apple die Pakete freigegeben hat. Startest
du die App aus Xcode, siehst du Testpakete aus `ios/Taler.storekit`, ohne echtes Geld.

**Ausprobieren:** die App wie immer aus Xcode auf dem iPhone starten, dann Shop → oben rechts auf das **+**. Fehlt das +:
in Xcode Product → Scheme → Edit Scheme → Run → Options → StoreKit Configuration → `Taler.storekit` wählen.

**Vor dem Hochladen zu erledigen:**

1. **Händlerstatus.** Mit Käufen bist du nach EU-Recht in der Regel „Händler“. Dann zeigt Apple in den 27 EU-Ländern
   **Anschrift** (oder Postfach), **Telefonnummer** und **E-Mail** öffentlich auf der App-Store-Seite. Als E-Mail die
   Support-Adresse aus dem Impressum der App nehmen, nicht die eigene. Ohne geprüfte Angaben nimmt Apple die App in der EU
   nicht an. App Store Connect → Geschäftliches → Vereinbarungen → Compliance.
2. **Gewerbe und Steuern.** Wer dauerhaft und mit Gewinnabsicht verkauft, muss in der Regel ein **Gewerbe anmelden** und
   die Einnahmen beim Finanzamt angeben. Frag vorher bei Gewerbeamt oder Steuerberatung nach, auch zur
   Kleinunternehmerregelung und zu Leistungen an Apple in Irland.
3. **Vertrag für bezahlte Apps** (Paid Apps Agreement): App Store Connect → Geschäftliches → Vereinbarungen. Danach
   Bankkonto und Steuerformular (für Deutschland meist W-8BEN) ausfüllen. Der Vertrag lässt sich nicht zurücknehmen.
4. **Small Business Program:** einmal anmelden (developer.apple.com/app-store/small-business-program), dann behält Apple
   15 % statt 30 %.

In der EU verkauft **Apple** im eigenen Namen: Apple nimmt das Geld ein, führt die Mehrwertsteuer ab und kümmert sich um
Widerruf und Erstattung. Einen eigenen Widerrufsknopf braucht die App deshalb nicht.

**Pakete anlegen:** Apps → Anatomin → Monetarisierung → In-App-Käufe → **+** → **Verbrauchbar**. Die Produkt-IDs müssen genau so
heißen, die Preise bestimmst du. Die App zeigt immer den Preis aus dem App Store.

| Produkt-ID | Referenzname | Preis (Vorschlag) |
| --- | --- | --- |
| `anatomin.taler.200` | 200 Taler | 0,49 € |
| `anatomin.taler.500` | 500 Taler | 0,99 € |
| `anatomin.taler.1200` | 1200 Taler | 1,99 € |
| `anatomin.taler.3500` | 3500 Taler | 4,99 € |

Anzeigename und Beschreibung je Sprache (Zahl anpassen):

| Sprache | Anzeigename | Beschreibung |
| --- | --- | --- |
| Deutsch | 200 Taler | Für den Shop in der App |
| Englisch | 200 coins | For the shop in the app |
| Spanisch | 200 monedas | Para la tienda de la app |
| Französisch | 200 pièces | Pour la boutique de l'app |
| Italienisch | 200 monete | Per il negozio dell'app |
| Polnisch | 200 monet | Do sklepu w aplikacji |
| Schwedisch | 200 mynt | För butiken i appen |
| Norwegisch | 200 mynter | Til butikken i appen |

Für die Prüfung verlangt Apple zu jedem Paket ein Bildschirmfoto der Kasse (aus dem Test in Xcode). Die ersten Pakete
reichst du zusammen mit einer neuen App-Version ein: auf der Seite der Version unter „In-App-Käufe“ auswählen.

**Impressum:** Bekommst du vom Finanzamt eine Umsatzsteuer-Identifikationsnummer oder eine
Wirtschafts-Identifikationsnummer, gehört sie in `impressum.html` (acht Sprachen).

**Wieder ausschalten:** in `index.html` bei `KASSE_LIVE` aus `!0` ein `!1` machen und die Texte in `nutzung.html`,
`impressum.html`, `datenschutz.html`, `hilfe.html` und hier in Abschnitt 7 zurücknehmen. Gekaufte Taler bleiben.

## 9. Danach: deine Pflichten

- **Meldungen zu Spitznamen** zügig ansehen (kommen per E-Mail, ein Knopf ersetzt den Namen).
- **Anfragen zu Daten** (Auskunft, Löschung) innerhalb eines Monats beantworten.
- **E-Mails mit Meldungen** im Postfach spätestens nach einem Jahr löschen.
- Zieht die Anschrift um oder ändert sich die E-Mail: `impressum.html`, `datenschutz.html`, `nutzung.html` und
  `hilfe.html` anpassen (je acht Sprachen).
- Kommen Werbung, Käufe oder neue Dienste dazu: Datenschutzerklärung, Datenschutz-Fragebogen, Altersfreigabe und
  Händlerstatus neu prüfen.

Diese Anleitung ist sorgfältig recherchiert, aber keine Rechtsberatung.
