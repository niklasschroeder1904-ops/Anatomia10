# Anatomin als iPhone-App (Xcode)

Die App heißt **Anatomin**. Projekt, Ordner und Bundle-ID tragen weiter den früheren Namen Anatomia. Das sieht
niemand, der die App benutzt, und so bleiben Fortschritt und Einstellungen beim Aktualisieren erhalten.

Das Xcode-Projekt verpackt die Web-App in eine echte iPhone/iPad-App. Beim Bauen werden
`index.html`, die Übersetzungen, alle Bilder und 3D-Modelle und die Aufnahmen der ersten Stimme aus dem
Hauptordner des Repos in die App kopiert – die App läuft danach komplett offline. Nur wer in den Einstellungen eine
der anderen Stimmen wählt oder auf Französisch, Italienisch oder Polnisch lernt, lädt die Aufnahmen beim ersten Anhören
von der Webseite; sie bleiben dann in der App. (Mit allen Sprachen wäre die App größer als 200 MB. Ab da fragt der App
Store nach, bevor er sie über das Mobilfunknetz lädt. Die Prüfung bei GitHub zeigt, wie groß sie gepackt ist.)

Was die App kann, was Safari nicht kann:

- **Eigene Vibrationsmuster** für jede Funktion (Tabelle unten). Safari erlaubt Webseiten auf
  dem iPhone keine Vibration, nur einen einzelnen Tick.
- **Erinnerungen fürs Lernen** mit dem Maskottchen (die Figur von „Alle“ auf der Startseite) und
  ein **Countdown auf dem Sperrbildschirm** (Live-Aktivität, auch in der Dynamic Island) – mehr dazu
  unten.
- Ein **Widget** für den Home-Bildschirm und den Sperrbildschirm mit Serie, fälligen Karten, nächster Lektion und
  Prüfung – mehr dazu unten.
- **Vorgelesene Namen auch bei „lautlos“**, mit einer Stimme der App oder der Stimme des iPhones; Musik wird dafür
  kurz leiser. Im Browser geht das nur mit den Stimmen der App, und Musik hält dabei an.
- Sonst ist alles gleich wie im Browser (gleiche Lektionen, gleiches Aussehen).

## Vorbereitung (vor dem Termin am Mac)

- **Xcode** aus dem Mac App Store laden (kostenlos). Der Download ist groß (mehrere GB),
  also früh starten. Der Mac braucht ein aktuelles macOS, damit das neueste Xcode läuft –
  Xcode muss zur iOS-Version des iPhones passen.
- Eine **Apple-ID** reicht (kostenlos). Ein bezahlter Entwickler-Account (99 €/Jahr) ist nur
  für den App Store nötig.
- iPhone und Kabel mitnehmen.
- **Fortschritt sichern** (siehe unten), damit er in die App kommt.

## Schritt für Schritt am Mac

1. Xcode einmal öffnen, Lizenz bestätigen; wenn Xcode fragt, die **iOS**-Komponenten laden.
2. Repo holen (Terminal):
   ```
   git clone https://github.com/niklasschroeder1904-ops/Anatomia10.git
   ```
   oder auf GitHub „Code → Download ZIP“ und entpacken. Wichtig: das **ganze** Repo,
   nicht nur den Ordner `ios`.
3. `ios/Anatomia.xcodeproj` doppelklicken (öffnet Xcode).
4. Xcode → Settings → **Accounts** → „+“ → Apple-ID anmelden. Danach Xcode beenden.
5. Im Finder im Ordner `ios` **Aktualisieren.command** doppelklicken. Es sucht dein Team (deine
   Apple-ID), trägt es für die App und ihre Widgets ein und öffnet Xcode. Findet es das Team
   nicht, steht im Fenster, was zu tun ist: einmal in Xcode das Team wählen, dann das Skript noch
   einmal starten. (Aus einem ZIP heraus fragt macOS vielleicht, ob es das Skript öffnen darf:
   Rechtsklick → Öffnen.)
   Meldet Xcode, dass die Bundle ID vergeben ist: `ios/Local.xcconfig` mit TextEdit öffnen und bei
   `ANATOMIA_BUNDLE_ID` etwas Eigenes eintragen, z. B. `de.deinname.anatomia`.
6. iPhone per Kabel anschließen, am iPhone „Diesem Computer vertrauen“.
   Dann am iPhone den **Entwicklermodus** einschalten: Einstellungen → Datenschutz & Sicherheit →
   Entwicklermodus (der Punkt erscheint erst, nachdem das iPhone einmal mit Xcode verbunden war),
   iPhone startet neu.
7. In Xcode oben das eigene iPhone als Ziel wählen und ▶︎ drücken (⌘R). Das erste Bauen
   dauert ein paar Minuten.
8. Beim ersten Mal am iPhone: Einstellungen → Allgemein → **VPN & Geräteverwaltung** →
   den Entwickler (eigene Apple-ID) → „Vertrauen“. Danach startet die App.

Nur ausprobieren ohne iPhone: oben einen Simulator wählen (z. B. „iPhone 16“) und ▶︎ drücken.
Im Simulator vibriert nichts.

Mit kostenloser Apple-ID läuft die App **7 Tage**. Danach iPhone anschließen und in Xcode
wieder ▶︎ drücken – der Fortschritt bleibt erhalten (solange die App nicht gelöscht wird).

**Neue Version holen:** `ios/Aktualisieren.command` doppelklicken (schließt Xcode, holt mit `git pull`
die neueste Version und öffnet Xcode wieder), dann ▶︎ drücken. Aus einem ZIP: neues ZIP laden und
dort das Skript starten, deine Einstellungen kommen mit.

**Team und Bundle ID** stehen in `ios/Local.xcconfig`. Die Datei gibt es nur bei dir (nicht in git),
und sie gilt für beide Teile der App: die App selbst und den Teil mit Widget und Live-Aktivität
(**AnatomiaWidgets**, er bekommt die Bundle ID der App mit `.widgets` dahinter). Darum bleibt Xcodes Projektdatei so, wie sie
im Repo ist, und `git pull` klappt immer. In Xcode unter Signing & Capabilities also nichts ändern:
Das schriebe es wieder in die Projektdatei. Ist es doch passiert, räumt `Aktualisieren.command` das
beim nächsten Mal auf.

## Erinnerungen und Countdown auf dem Sperrbildschirm

Solange die Lektion des Tages fehlt, erinnert das Maskottchen an die Serie: morgens freundlich,
abends immer drängender (über 160 verschiedene Texte in allen acht Sprachen). Voreingestellt sind bis zu 6 Erinnerungen
am Tag, die letzte gegen 23:30 Uhr. Wer möchte, nimmt nur 3 oder „hartnäckig“ mit bis zu 11, kurz vor Mitternacht alle
paar Minuten. Die Uhrzeiten sind nicht fest: Jede Erinnerung kommt ungefähr zu ihrer Zeit, tagsüber bis zu einer halben
Stunde früher oder später, vor Mitternacht nur wenige Minuten – jeden Tag etwas anders.

Nach der ersten Lektion fragt die App einmal: **„Wann willst du morgen lernen?“** Mit einer festen Zeit kommt jeden Tag
eine Erinnerung auf die Minute genau dann, mit eigenen Texten, und 20 Minuten davor und danach keine andere. Die Zeit
bleibt auf dem Gerät und lässt sich in den Einstellungen ändern. Ohne feste Zeit gilt: Lernst du meistens um
dieselbe Zeit, kommt eine davon dann.

Jeder Text hat sein eigenes Bild: das Maskottchen in einer passenden Haltung, vor Morgensonne, blauem Himmel,
Abendrot, Nacht oder rotem Alarm (88 Bilder in `Anatomia/Mitteilungen`), und die App hat vier eigene Töne
(`Anatomia/Klang`). Manche Texte sind persönlich: die nächste Lektion mit Namen, ein Level oder Thema kurz
vor dem Ziel, sonntags am Abend die Woche in Zahlen – mit einem Wochenziel, was noch fehlt oder dass es geschafft ist. Ist die Lektion gemacht, verschwinden die Erinnerungen
des Tages samt rotem Punkt am App-Symbol. Fällt ein Tag aus, rettet ein Serien-Schutz die Serie,
sonst kommen Nachrichten zum Neustart und später zum Wiederkommen. Jede Erinnerung hat die Knöpfe
„Jetzt lernen“ (führt direkt in die nächste Lektion) und „In 30 Min. erinnern“.

Jeden dritten Tag gegen Mittag kommt eine **kleine Frage** („Stimmt das?“) aus den Lektionen, die du schon
gemacht hast: Mitteilung gedrückt halten, „Stimmt“ oder „Stimmt nicht“ antippen, und die Auflösung kommt sofort.
Richtig gibt 5 XP beim nächsten Öffnen der App. Die Serie braucht trotzdem eine Lektion. Mehr als eine Frage am Tag
kommt nie, auch wenn du zwischendurch etwas umstellst. Wer keine möchte, schaltet unter Einstellungen → Erinnerungen die
**„Fragen in den Mitteilungen“** aus: Dann kommen nur die normalen Erinnerungen, genauso viele wie sonst.

Wer ohne Konto lernt, bekommt außerdem alle drei Tage am frühen Nachmittag den Hinweis, dass ein Konto
den Fortschritt sichert. Er hat den Knopf „Konto anlegen“ und keinen roten Punkt; ein Tipp darauf öffnet
in der App das Formular. Mit Konto kommt er nicht mehr.

Mit Konto kommt dafür höchstens einmal am Tag (gegen 17:15 Uhr) ein Wort von den Freunden: ein Duell oder eine
Einladung wartet, Halbzeit einer gemeinsamen Challenge, ihr letzter Tag. Ein Tipp darauf öffnet die Seite „Duelle &
Challenges“. Die App weiß davon, was sie beim letzten Öffnen gesehen hat (es gibt keinen Push-Dienst).

Ab etwa 22 Uhr zeigt eine **Live-Aktivität** auf dem Sperrbildschirm und in der Dynamic Island, wie
lange die Serie noch Zeit hat (Countdown bis Mitternacht), mit einem Satz des Maskottchens, der jeden Tag ein
anderer ist, und dem Knopf „Jetzt lernen“ in die nächste Lektion. In der letzten Stunde wird sie rot. Ist die
Lektion gemacht, zeigt sie 2 Minuten lang „Geschafft!“ und verschwindet dann. Nach Mitternacht sagt sie bis 00:05, was
aus der Serie wurde: verloren oder von einem Serien-Schutz gerettet.

**Ab iOS 26 kommt sie jeden Abend von selbst**, auch wenn die App zu ist: Bei jedem Öffnen plant die App sie für
die nächsten zwei Abende und nimmt den Abend wieder heraus, sobald die Lektion des Tages gemacht ist. (Mehr passen nicht:
iOS lässt einer App nur fünf Live-Aktivitäten gleichzeitig, und jeder Abend braucht zwei.) Dafür muss die App mit Xcode 26
oder neuer gebaut sein.

**„Puh, gerettet!“ und „Serie verloren“ stehen nur fünf Minuten** (ab iOS 26): Beenden kann eine Live-Aktivität nur die App
selbst, und die ist um Mitternacht zu. Deshalb plant sie diesen Satz als eigene Karte mit ein. Sie erscheint um 0:00 ohne
Ton, der Bildschirm leuchtet dabei kurz auf. iOS weckt dabei die App im Hintergrund, und die räumt den Countdown weg und
beendet die Karte für 00:05. Wer die App vorher im App-Umschalter nach oben weggewischt hat, für den weckt iOS sie auf einem
echten iPhone wahrscheinlich nicht (im Simulator schon). Dann bleibt ab 00:05 nur ein schmaler Streifen („❄️ 5 Tage“)
stehen, bis man die App öffnet oder ihn wegwischt. Vor iOS 26 steht der Satz, bis man die App öffnet.

„Serie gerettet!“ in der App selbst gibt es nur einmal, und das wartet, bis man sie öffnet: Im Hintergrund lädt die App ihre
Seite nicht, und eine Seite, die noch offen ist, sieht erst nach dem neuen Tag, wenn sie wieder auf dem Bildschirm ist.

**Vor iOS 26:** Sie startet, sobald die App nach 22 Uhr geöffnet wird und die Lektion noch fehlt. Damit sie auch
ohne die App kommt, gibt es die Aktion **„Countdown starten“** für die Kurzbefehle-App (ab iOS 17). Einmalig
einrichten:

1. Kurzbefehle-App öffnen (in Anatomin: Einstellungen → Erinnerungen → „Kurzbefehle öffnen“).
2. Unten „Automation“ → „+“ (bzw. „Neue Automation“) → **„Tageszeit“**: 22:00, „Täglich“,
   **„Sofort ausführen“** → „Weiter“.
3. Als Aktion **„Countdown starten“** von Anatomin wählen → „Fertig“.

Die Aktion zeigt den Countdown nur, solange die Lektion des Tages fehlt, mit der Serie und den Texten
vom letzten Öffnen der App (die App plant sie für zwei Wochen im Voraus). Ist die Lektion schon gemacht,
tut sie nichts. Wer will, wählt eine andere Uhrzeit: Ein Countdown, den die Automation früher startet,
bleibt bis Mitternacht.

In der App unter **Einstellungen → Erinnerungen**: an/aus, die feste Lernzeit, wie hartnäckig (sanft: 3 am Tag, normal: 6,
hartnäckig: bis zu 11; „normal“ ist voreingestellt), der Ton (Herzschlag, iPhone-Ton, lautlos), kleine Fragen an/aus, Countdown
an/aus und **„Beispiel ansehen“** (eine Erinnerung nach 5 Sekunden, jedes Mal eine andere, und ein Countdown für eine
Viertelstunde, danach fünf Minuten lang, was aus der Serie geworden wäre).

Nach der ersten geschafften Lektion kommt zuerst die Frage nach der Lernzeit. Danach zeigt eine Seite, was kommt: die Erinnerungen, die Warnung als Live-Aktivität und die
kleinen Fragen. Erst nach ihrem Knopf „Weiter“ fragt iOS, ob Anatomin Mitteilungen senden darf – „Erlauben“ wählen. Die Seite
kommt nur einmal, und nur, solange iOS noch nicht gefragt hat.

Die Live-Aktivität steckt in einem zweiten Teil der App, **AnatomiaWidgets**. Team und Bundle ID
bekommt sie aus `ios/Local.xcconfig`, wie die App (siehe oben): In Xcode ist dafür nichts einzustellen.

## Widget

Das Widget zeigt die Serie, das Maskottchen und wie viele Karten fällig sind. Es gibt es klein und mittelgroß für den
Home-Bildschirm und in drei Formen für den Sperrbildschirm. Das mittlere zeigt dazu die nächste Lektion und den
Prüfungstermin; ein Tipp auf die fälligen Karten startet gleich das Wiederholen.

- **Farbe und Maskottchen gehen mit dem Tag:** ruhig, solange noch Zeit ist, orange ab 18 Uhr, rot mit Countdown ab
  22 Uhr, grün, sobald die Lektion des Tages gemacht ist. Das Maskottchen hat 52 Posen und zeigt jeden Tag eine andere;
  auch die Live-Aktivität wechselt sie ab.
- **Hinzufügen:** Finger auf eine freie Stelle des Home-Bildschirms halten → oben links „Bearbeiten“ → „Widget
  hinzufügen“ → nach Anatomin suchen. Sperrbildschirm: Finger darauf halten → „Anpassen“ → „Widgets hinzufügen“.
- **Woher es seine Zahlen hat:** Die App plant beim Öffnen und nach jeder Lektion zwei Wochen im Voraus und legt den Plan
  in einen Ordner, den sie mit dem Widget teilt (App Group `group.<Team>.<Bundle ID>`, `ios/Signing.xcconfig`). Xcode
  meldet die App Group beim ersten Bauen selbst bei Apple an, auch mit einer kostenlosen Apple-ID. Bleibt die App länger
  als zwei Wochen zu, bittet das Widget darum, sie zu öffnen.
- **Prüfen ohne iPhone:** GitHub fotografiert das Widget bei jeder Änderung in allen Größen, Stimmungen, Posen und Sprachen
  („iPhone-App prüfen“ → Artifacts → „widget-bilder“).

## In den App Store

Alles dafür steht in [APPSTORE.md](APPSTORE.md): die Schritte, die Antworten auf Apples Fragen und fertige Texte in allen
acht Sprachen. Die rechtlichen Seiten (Impressum, Datenschutz, Nutzungsbedingungen, Quellen, Hilfe) liegen im Hauptordner
als eigene Dateien (`impressum.html` …). Die App zeigt sie selbst an, und unter der Adresse der Webversion sind sie öffentlich.

## Fortschritt aus Safari in die App holen

Die App speichert getrennt von Safari. So kommt der Fortschritt hinüber:

1. In Safari (Web-App): **Einstellungen → Fortschritt sichern** → „In Dateien sichern“ →
   z. B. „Auf meinem iPhone“ → Sichern.
2. In der App: **Einstellungen → Fortschritt laden** → die Datei
   `anatomia-fortschritt-….json` wählen → bestätigen. Die App startet neu, mit allem:
   XP, Taler, Serie, Sterne, Wiederholungen, Einstellungen.

Das geht genauso in die andere Richtung und zwischen zwei Geräten (z. B. iPhone → iPad).
Achtung: Laden **ersetzt** den Fortschritt auf dem Gerät.

## Die Vibrationen

Jedes Muster läuft im Takt mit dem Ton und mit dem, was sich auf dem Bildschirm bewegt.

| Moment | So fühlt es sich an |
| --- | --- |
| Start der App | ein leiser Herzschlag, wenn das Herz zum ersten Mal schlägt |
| Richtige Antwort | zwei Tipper aufwärts, mit jeder richtigen in Folge kräftiger |
| 5, 10, 15 richtig hintereinander | ein Anlauf mit immer mehr Funken |
| Falsche Antwort | zwei dumpfe Schläge, der zweite sinkt ab |
| Ein Herz verloren | danach ein Herzschlag; beim letzten Herz schneller und doppelt |
| Herzen aufgebraucht | das Herz wird langsamer, dann eine Nulllinie |
| Runde geschafft | vier Töne, ein Schlag für jeden Stern, dann Konfetti |
| Erste Runde des Tages (Serie +1) | die Flamme wächst, zündet und flackert |
| Neue Stufe erreicht | schwillt an, ein Schlag, Feuerwerk |
| Taler abgeholt | die Münzen fliegen heraus und fallen klimpernd in den Beutel |
| Eine Truhe kommt | sie schlägt auf und hüpft noch einmal nach; beim Schütteln klappern die Münzen darin |
| Holztruhe | zwei dumpfe Schläge und ein Knarren |
| Silbertruhe | drei klare Schläge aufwärts, dann klingt es nach |
| Goldtruhe | ein Wirbel, immer schneller und lauter, ein schwerer Schlag mit Echo, dann prasseln die Münzen |
| Kristalltruhe | nur sie hat das: ein Herz schlägt, alles schwillt an, bis es platzt, drei Glockentöne, Glitzer, der leiser wird, und ein letzter Herzschlag |
| Kleidungsstück in einer Truhe | ein Anlauf und ein Schlag; ein seltenes zwei, ein legendäres mit Feuerwerk |
| Taler für Platz 1 bis 5 | drei Stufen (Platz 4 und 5: eine), jede mit einem kräftigeren Schlag, Trommelwirbel, Landung auf dem Podest, dann regnet es Taler |
| Erfolg abgeholt | ein Stempel |
| Karteikarte | Umdrehen, „Gewusst“ (aufwärts), „Nochmal“ (dumpf); beim Wischen ein Klick, sobald Loslassen zählt |
| Im Shop | Kasse; Anziehen: Reißverschluss; zu wenig Taler: Kopfschütteln |
| Lektion oder Thema freigeschaltet | Schlüssel, dann ein Riegel für jede Lektion |
| Joker, Buchstabe | ein Schimmern aufwärts |
| Freunde | Anfrage verschickt, neuer Freund mit Herzschlag, Abklatschen, Faust, Umarmung |
| 3D-Modelle | beim Drehen rastet es alle 15 Grad ein; Anschlag ganz nah und ganz fern |
| Zeitprüfung | die letzten zehn Sekunden ticken, am Ende klingelt es |
| Knöpfe, Schalter, Leiste unten | ein leichter Tick |

In der App unter **Einstellungen → Vibration**: aus- und einschalten, sanft, normal oder
kräftig, und Muster zum Ausprobieren. Ein iPad kann nicht vibrieren, dort fehlt die Karte.
Vibriert am iPhone gar nichts: Einstellungen → Töne & Haptik → **Systemhaptik** und
Einstellungen → Bedienungshilfen → Tippen → **Vibration** einschalten.

Die Muster stehen in `index.html` (`HAP_SETS`), jedes als Liste von Schlägen: ein Tipper ist
`[Zeit, Stärke, Schärfe]`, ein Summen `[Zeit, Stärke, Schärfe, Länge, Stärke am Ende, Schärfe am
Ende]` (Zeiten in Sekunden, alles andere von 0 bis 1; Schärfe 0 ist dumpf, 1 ein harter Klick).
Die iPhone-App spielt sie mit Core Haptics (`Haptics` in `WebAppView.swift`). Android-Handys
bekommen aus derselben Liste An- und Aus-Zeiten (`hapMs`).

## Prüfung bei GitHub

Bei jeder Änderung im Ordner `ios/` baut GitHub die App auf einem Mac und startet sie
im iPhone-Simulator in jeder ihrer acht Sprachen: GitHub → **Actions** →
„iPhone-App prüfen“. Die Bildschirmfotos liegen dort unter „Artifacts“. Ein grüner Haken
heißt: Der Swift-Code lässt sich bauen, und die App zeigt die Web-App. Vorher prüft sie
`Aktualisieren.command` auf dem Mac: Ein Team und eine Bundle ID, die Xcode in die Projektdatei
geschrieben hat, landen in `ios/Local.xcconfig` und gelten dann für beide Teile der App.

## Technik

- `Anatomia/WebAppView.swift`: das Fenster mit der Web-App (WKWebView). Die Dateien kommen
  aus dem Ordner „Web“ in der App (Adresse `anatomia://app/`). Dazu:
  - `HapticBridge` („haptic“) und `Haptics`: spielen die Vibrationen der Seite mit Core Haptics.
  - `ShareBridge` („share“): öffnet das Teilen-Menü von iOS, für die Sicherungsdatei (`{ name, text }`) und für ein Bild
    der Seite (die Karte mit Figur, Serie und Stufe):
    `{ image: "data:image/png;base64,…", name: "anatomin-serie-12.png", title: "…", text: "…", url: "https://…" }`
    - Bilder gehen nur, wenn `window.__anaShare` mindestens 2 ist. Die Seite muss vorher nachsehen: Eine ältere App würde den
      Text in eine Datei mit dem Namen des Bildes schreiben.
    - Das Bild geht allein hinaus, als Datei mit diesem Namen. Mit einem Text oder Link daneben kann Instagram im Menü fehlen,
      und WhatsApp schickt oft nur eins von beiden. Was alle sehen sollen, steht deshalb auf dem Bild selbst: das Symbol und
      der Name der App. `title` steht oben im
      Menü und ist der Betreff einer Mail. Nur „Kopieren“, Threads und Bluesky bekommen das Bild ohne Datei: Die beiden Apps
      können eine Datei für einen Link halten und zeigen dann ihren Speicherort als Text.
    - `text` und `url` werden nur geteilt, wenn das Bild nicht zu gebrauchen ist: kaputt, größer als 12 MB oder kein PNG oder
      JPEG.
    - Ist das Menü wieder zu, ruft die App `window.__anaShared({ ok: true, type: "com.apple.UIKit.activity.Mail" })` auf.
      `type` ist das Ziel, leer heißt: ohne Auswahl geschlossen. Bleibt das Menü nach dem Teilen offen, kommt die Antwort
      erst, wenn es zu ist, mit dem letzten Ziel, das geklappt hat. Auf `ok` ist kein Verlass: Manche Apps melden auch nach
      „Abbrechen“, es sei geteilt. Eine Belohnung darf also nicht daran hängen.
    - Solange das Menü offen ist, tut ein zweiter Tipp auf „Teilen“ nichts und bekommt auch keine Antwort. Die Bilddatei
      löscht die App eine Minute, nachdem das Menü zu ist.
    - `AnatomiaTests/ShareTests.swift` prüft bei GitHub, was ohne Menü geht: das Lesen des Bildes, den Dateinamen, was die
      Ziele bekommen, die Antwort und die Sätze für die Fotos (`InfoPlist.strings`).
  - `TalerStore` („store“, eigene Datei): Taler für echtes Geld über den App Store. Ausgeschaltet, siehe `APPSTORE.md`,
    Abschnitt 8. `AnatomiaTests` prüft die Käufe ohne Geld („Taler-Kasse prüfen“ bei GitHub, in Xcode Product → Test).
  - `NameVoice` („voice“, eigene Datei): liest die Namen vor, als Aufnahme einer Stimme der App (Ordner `stimme/`) oder mit
    der Stimme des iPhones. Alles mit Ton macht darin `Speaker`, in einer eigenen Warteschlange neben dem Hauptthread: iOS lässt
    den, der Ton will, warten, bis er bereit ist, und auf dem Hauptthread stünde so lange die ganze Seite still. Ist die
    Karte inzwischen weg (die Seite schickt dann `{}`) oder ein anderer Name gewünscht, wird der wartende nicht mehr gesagt: Er
    käme über der nächsten Frage und verriete womöglich die Antwort.
  - `SplashBridge` („splash“): die App ist auf dem Bildschirm, die Ladeanimation geht.
  - `Coordinator`: zeigt `alert()`/`confirm()` der Seite als iOS-Dialoge (sonst würde z. B.
    „Prüfung abbrechen?“ nie gefragt).
- Start: Der Startbildschirm von iOS ist das Blau der Ladeanimation (Farbe `LaunchBackground`
  in `Assets.xcassets`, hell und dunkel, eingetragen in `Info.plist`). Danach zeigt `Anatomia/SplashView.swift` die
  Ladeanimation: das App-Symbol in groß. Gesicht und Schädel rasten ein, das Gehirn pocht mit der Herzlinie, das Auge
  blinzelt (wie in der Web-App). Die App zeichnet sie selbst: Die Web-Ansicht könnte sie nur zwischen den großen
  Skripten der Seite zeichnen, sie würde beim Laden stehen bleiben. Hell oder dunkel wie zuletzt in der App
  eingestellt (`AppLook`, die Seite meldet es mit „theme“). Sobald die App auf dem Bildschirm ist, meldet die Seite das
  („splash“, `SplashBridge`) und die Animation blendet aus. iOS merkt sich den Startbildschirm: Zeigt
  die App nach dem Update noch den alten, hilft einmal das iPhone neu zu starten (nicht die App
  löschen – das löscht den Fortschritt).
- Build-Phase „Copy web app“: kopiert `*.html`, `*.js`, Bilder und `*.glb` aus dem Hauptordner.
- `Anatomia/CountdownIntent.swift`: die Aktion „Countdown starten“ für die Kurzbefehle-App
  (`LiveActivityIntent`, ab iOS 17): startet den Countdown des Tages, wie ihn die Seite zuletzt geplant
  hat (`StreakActivityController.startSaved`, die Tage speichert `Reminders` beim letzten Plan). Ihr Name steht je Sprache in
  `Anatomia/*.lproj/Localizable.strings`, was man zu Siri sagt, in `AppShortcuts.strings`. `python3 tests/texts.py` prüft, dass
  die Einstellungen in der App sie genauso nennen.
- `AnatomiaTests/plan.json` und `widgets.json`: Pläne, die die Seite selbst gemacht hat, in jeder Sprache. Ändern sich Texte
  oder Felder, macht `node tests/ios-plans.js` sie neu (wie das geht: `tests/README.md`).
- `Signing.xcconfig`: die Grundlage beider Targets (Team, Bundle ID `ANATOMIA_BUNDLE_ID`, bei
  AnatomiaWidgets mit `.widgets`). Sie liest `Local.xcconfig` ein, wenn es die Datei gibt.
- `Aktualisieren.command`: schließt Xcode, schreibt beim ersten Mal `Local.xcconfig` (das Team aus
  der Projektdatei, aus Xcodes Konten oder aus dem Entwickler-Zertifikat; eine Kopie liegt in
  `~/Library/Application Support/Anatomia`), setzt die Projektdatei auf den Stand im Repo, holt mit
  `git pull --ff-only` die neueste Version und öffnet Xcode.
- `Anatomia/Info.plist`: nennt die Sprachen der Web-App (Deutsch, Englisch, Spanisch, Schwedisch,
  Norwegisch, Französisch, Italienisch, Polnisch). Nur dann meldet die Web-Ansicht der App die Sprache des iPhones, und die App
  startet von selbst in dieser Sprache. Dazu der Satz, mit dem iOS fragt, ob die App ein Bild in den Fotos sichern darf
  (`NSPhotoLibraryAddUsageDescription`). Ohne ihn fehlt „Bild sichern“ im Teilen-Menü. In den anderen Sprachen steht er in
  `Anatomia/*.lproj/InfoPlist.strings`, `python3 tests/texts.py` prüft, dass keine fehlt. Den Rest der Info.plist erzeugt Xcode.
