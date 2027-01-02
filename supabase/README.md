# Anatomin online (Supabase)

Konten, Fortschritt-Abgleich zwischen Geräten, Freunde und Rangliste laufen über ein
Supabase-Projekt („Anatomia“, Region Frankfurt, kostenloser Tarif).

- `schema.sql`: Tabellen, Regeln (Row Level Security) und Funktionen der Datenbank.
  Eingespielt über die Management-API als Migration `anatomia_init`.
- Die App spricht den Server mit der Bibliothek `supabase.js` (supabase-js 2.118.0, MIT)
  an. Sie wird erst geladen, wenn jemand ein Konto benutzt.
- In `index.html` stehen die Adresse des Projekts und der **öffentliche** Schlüssel
  (`sb_publishable_…`). Der darf in der App stehen: Was ein Konto lesen und ändern darf,
  regeln die Datenbank-Regeln. Geheime Schlüssel (`sb_secret_…`) gehören nie in die App.

## Was gespeichert wird

| Tabelle | Inhalt | Wer darf lesen |
| --- | --- | --- |
| `profiles` | Spitzname, Freundescode, Gruppe (`grp`), in der weltweiten Rangliste zeigen (`public`) | nur man selbst (andere sehen den Namen über die Ranglisten) |
| `progress` | der ganze Lernfortschritt als JSON, mit Revision | nur man selbst |
| `friends` | Freundschaften (in beide Richtungen) | nur man selbst |
| `friend_requests` | Freundschaftsanfragen (von, an, wann), bis sie angenommen, abgelehnt oder zurückgezogen sind | niemand direkt, nur über die Funktionen |
| `blocks` | wer wen blockiert hat | niemand direkt, nur über die Funktionen |
| `name_reports` | gemeldete Spitznamen (wer, wen, welchen Namen, wann) | niemand |
| `stats` | XP gesamt, XP der Woche, Serie, Avatar (`look`: Aussehen und Kleidung) – bei jedem Abgleich aus dem Fortschritt berechnet | niemand direkt, nur über die Ranglisten |
| `duels` | Duelle: wer gegen wen, Thema, die zehn Fragen (nur die Kürzel der Karten), was jeder erreicht hat, ob die Taler abgeholt sind – ein Monat | niemand direkt, nur über die Funktionen |
| `teams` | gemeinsame Challenges: wer mit wem, Art, Ziel, Tage, Taler, von wann bis wann – zwei Monate | niemand direkt, nur über die Funktionen |

Funktionen: `add_friend(code)` (schickt eine Freundschaftsanfrage; hat die andere Person mich schon angefragt, gilt das als Ja), `friend_requests()` (die Anfragen an mich und von mir), `answer_friend(id, yes)` (annehmen: beide werden Freunde; ablehnen: die Anfrage verschwindet), `remove_friend(id)` (Freund entfernen, auch eine offene Anfrage in beide Richtungen zurückziehen), `leaderboard(week_start, today)`
(Spitzname, XP gesamt, XP der Woche, Serie und Avatar von mir und meinen Freunden),
`global_board(period, lim)` (weltweite Rangliste: wie viele dabei sind, mein Platz, die ersten 50;
Woche ab Montag nach deutscher Zeit), `group_board(period)` (die Gruppen – Medizinstudium,
Ärztinnen & Ärzte, Zahnmedizin, Pflege, Physiotherapie, Rettungsdienst, andere Gesundheitsberufe,
Selbststudium – nach XP pro Person, die gelernt hat; dazu mein Platz in meiner Gruppe),
`delete_account()`, `block_user(id)`, `unblock_user(id)`, `blocked_users()`.

Mit Freunden (Abschnitt 11 in `schema.sql`): `versus()` (alle meine Duelle und gemeinsamen Challenges, jeweils aus meiner
Sicht), `duel_lessons(id)` (die Lektionen, die wir beide schon gemacht haben: danach fragt das Duell), `duel_start(id, topic, qs)`,
`duel_play(duel, res)` (mein Ergebnis, einmal), `duel_take(duel)` (die Taler, einmal: gewonnen 25, unentschieden 15, verloren 5,
die andere Person hat nicht rechtzeitig gespielt 10), `duel_drop(duel)`, `team_start(id, kind, size)`, `team_answer(team, yes, today)`,
`team_take(team)`, `team_drop(team)`.

- Duell: zehn Fragen, für beide dieselben, drei Tage Zeit. Am Server liegen nur die Kürzel der Karten, die Texte schreibt jedes
  Gerät in seiner Sprache. Die Punkte der anderen Person kommen erst, wenn man selbst gespielt hat. Höchstens drei offene mit
  derselben Person.
- Gemeinsame Challenge: zusammen XP sammeln (`xp`) oder an denselben Tagen lernen (`days`), in drei Größen (`team_size`). Sie läuft
  ab dem Tag, an dem die andere Person annimmt; gezählt wird aus den Fortschritten der beiden (`log`, `xlog`), höchstens 5000 XP am Tag. Einmal
  erreicht ist erreicht. Eine gleichzeitig mit derselben Person.
- Wer die Freundschaft beendet, blockiert oder das Konto löscht, löscht damit auch diese Einträge.
- Kennt ein Server diese Funktionen nicht, zeigt die App davon nichts (`CLOUD.vsOff`).

In den Ranglisten „Weltweit“ und „Gruppen“ steht nur, wer mitmacht (`profiles.public`, bei neuen Konten aus, bis man es
ankreuzt; `public_at`: wann man sich entschieden hat, leer: noch nicht gefragt, dann fragt die App dort einmal). Wer nicht
mitmacht, sieht aber den eigenen Platz.

Blockieren: Beide sind keine Freunde mehr, sehen sich nicht mehr in den Ranglisten und können sich keine Anfrage schicken
(der Code der anderen Person gilt dann als unbekannt). Die Plätze der anderen ändern sich dadurch nicht.

Der Avatar: Die App speichert die Figur (männlich/weiblich), die Pose (elf zur Wahl, zum Beispiel stehen, winken,
jubeln oder Peace: `avPose`), Hautfarbe, Augen, Frisur, Haarfarbe, Bart
und die angezogenen Sachen aus dem Shop im Fortschritt (`avBody`, `avSkin`, `avTop`, …). Ein Kleidungsstück in einer anderen
Farbe hat ihr Kürzel hinter dem Namen (`hoodie--re`: rot). `avatar_of(d)` nimmt daraus nur die
bekannten Teile, jeder ein kurzer Name aus Kleinbuchstaben, Ziffern und Bindestrichen; die
Ranglisten (`leaderboard`, `global_board`, `group_board`) geben ihn als `look` mit. Was die App
nicht kennt, zeichnet sie in der Grundform.

Spitznamen: Beleidigungen, Schimpfwörter, obszöne Wörter und Nazi-Begriffe sind als Name nicht erlaubt,
auf Deutsch, Englisch, Spanisch, Schwedisch und Norwegisch – auch mit Ziffern statt Buchstaben (`4rschl0ch`),
mit Punkten, Leerzeichen oder doppelten Buchstaben dazwischen oder in einem längeren Namen versteckt.
`name_bad(n)` prüft das; der Trigger `profile_name_ok` speichert so einen Namen nicht (Fehler
`name_not_allowed`), bei der Anmeldung wird daraus „Anatomie-Fan“. Die App prüft dieselbe Liste schon
vor dem Senden (`nameBad`). Die Wortliste steht an beiden Stellen und muss gleich bleiben.

## Abgleich

Jedes Gerät merkt sich den zuletzt mit dem Konto abgestimmten Stand. Beim Abgleich wird
zusammengeführt: XP und Taler addieren die Änderungen beider Geräte, Bestwerte behalten den
besseren, Listen (Käufe, Tage) behalten, was eine Seite hinzugefügt hat, bei einer
Karteikarte gilt die Wiederholung, die früher fällig ist. Ein neues Gerät ohne Fortschritt
übernimmt den Stand des Kontos, ein Konto ohne Fortschritt den des Geräts; haben beide welchen,
fragt die App einmal.

## Ohne Konto

Beim ersten Start wählt man: Konto anlegen, anmelden oder ohne Konto ausprobieren. Ohne Konto geht
alles Lernen, der Fortschritt bleibt auf dem Gerät, und die App ruft den Server nicht auf.
Ranglisten, Gruppen und Freunde sind gesperrt (auch am Server: Die Funktionen sind nur für
Angemeldete freigegeben). Eine Karte unter „Lernen“, eine Empfehlung nach jeder dritten Lektion und alle
drei Tage ein Fenster erinnern daran, dass ein Konto den Fortschritt sichert (`guestTips` in
index.html). Wer dann ein Konto anlegt, nimmt seinen Fortschritt mit.

## Mails

Bestätigungs- und Passwort-Mails gehen seit dem 1. Januar 2027 über Resend raus, Absender „Anatomin“
`noreply@anatomin.app` (in Supabase unter Authentication → Emails → SMTP eingetragen). Davor war es
das Gmail-Konto der App. Wer sie verschickt, steht auch in `datenschutz.html`, Punkt 7. Die Texte stehen
in der Auth-Einstellung des Projekts (Authentication → Emails → Templates): Die App gibt beim
Registrieren die Sprache mit, die Vorlagen wählen danach.

**Grenzen:** Supabase verschickt über einen eigenen SMTP-Zugang zuerst höchstens 30 Mails in der Stunde
(Authentication → Rate Limits), Resend im kostenlosen Paket 100 am Tag und 3000 im Monat; die Meldungen
zählen dort mit. Darüber sagt die App „Gerade zu viele Versuche“, und neue Nutzer bekommen keinen Code.
Vor dem Start im App Store beides anheben.

**Bestätigungs-Mail** („Confirm sign up“): Neue Konten müssen ihre E-Mail-Adresse bestätigen, mit
einem Code. Die Vorlage liegt hier in `mails/`, in allen acht Sprachen: `confirm-sign-up.subject.txt`
gehört in „Subject“, `confirm-sign-up.html` in „Body“ (als Quelltext). Nach einer Änderung prüft
`go run tests/mails.go` beides so, wie der Server es zusammensetzt; danach von Hand in Supabase einfügen.

- Der Betreff beginnt mit dem Code. So steht er schon in der Mitteilung am Handy, und das iPhone kann
  ihn über der Tastatur vorschlagen: Dafür ist er die einzige Zahl der Mail, steht allein in seiner
  Zeile und gleich nach dem Wort „Bestätigungscode“.
- Die App zeigt das Feld dafür sofort nach „Konto anlegen“ (`CodeStep` in index.html) und auch beim
  Anmelden mit einer Adresse, die noch nicht bestätigt ist.
- Der Link in der Mail geht genauso (ältere Fassungen der App kennen nur ihn). Er öffnet die App im
  Browser mit einer Begrüßung, ein abgelaufener mit einem Hinweis.
- Code und Link gelten eine Stunde (`CODE_LIFE`), einen neuen schickt der Server frühestens nach
  60 Sekunden (`CODE_WAIT`). Der Code hat mindestens sechs Ziffern (`CODE_LEN`, „Email OTP length“ beim
  Anbieter „Email“); mit bis zu zehn kommt die App auch zurecht.

**Passwort-Mail** („Reset password“): ein Link, er öffnet das Formular für ein neues Passwort. Ihre
Vorlage gibt es in fünf Sprachen (`{{ if eq .Data.lang "en" }}`). Für Französisch, Italienisch und
Polnisch meldet die App deshalb `lang: "en"`, die Sprache der App steht daneben in `ui`.

## Meldungen

Das Fähnchen oben rechts (Lernkarten, Fragen, Fälle, Karteikarten, Bildatlas, Eselsbrücken,
Prüfung) und „Etwas melden“ in den Einstellungen öffnen ein Fenster: Grund (optional) und Text.
Die App schickt die Meldung an die Funktion `report` (`functions/report/index.ts`) mit dem, was
der Bildschirm zeigt: Lektion, Karte n von N oder Frage n von N mit Antworten (die gewählte und
die richtige), Fall, Bild, den Text des Bildschirms, App-Version, Sprache und Gerätetyp. Ohne
Internet wartet die Meldung auf dem Gerät und geht später raus.

Zu einer Meldung aus einer Lernkarte, einer Frage oder dem Bildatlas schickt die App ein Bild der Ansicht mit, so wie
sie auf dem Bildschirm stand (Ausschnitt und Zoom, Beschriftung in der gewählten Sprache, markierte Struktur), als JPEG
(`shot`). Die Funktion speichert es nicht (die Spalte `ctx` nimmt höchstens 20 KB): Es geht als eingebettetes Bild
(`cid:ansicht`) mit der E-Mail dieser Meldung mit, oben unter „So sah es in der App aus“, darunter die Bilddatei.
Lehnt Resend das Bild ab, geht die E-Mail ohne Bild; eine Meldung, die erst später gemailt wird, geht ohne Bild.

Die Funktion speichert jede Meldung in der Tabelle `reports` (nur der Server liest sie) und
schickt sie per E-Mail über Resend an anatomia.lernen@gmail.com, sobald unter Edge Functions →
Secrets der Schlüssel `RESEND_API_KEY` eingetragen ist; Meldungen von vorher gehen mit der
nächsten raus. Grenzen: 10 Meldungen pro Stunde und Gerät (gezählt über eine Prüfsumme der
IP-Adresse), höchstens 90 E-Mails am Tag. Die Adresse zum Schreiben auf den Seiten der App ist eine
andere: support@anatomin.app, von Cloudflare an dasselbe Postfach weitergeleitet. Bereitstellen:
`supabase functions deploy report --no-verify-jwt`.

Wer etwas meldet, wird weder gespeichert noch gemailt (kein Konto, kein Spitzname). Die App ruft die Funktion in
Frankfurt auf (`forceFunctionRegion=eu-central-1`).

**Spitznamen melden** (in der Rangliste auf eine Person tippen, nur mit Konto): Die Meldung (`kind: "name"`) zählt je Konto
einmal (`report_name`). Ab drei Konten ersetzt der Server den Namen sofort durch „Anatomie-Fan“. Vorher kommt eine E-Mail
mit einem Knopf, der den Namen ersetzt (ein Link mit einem Schlüssel, den nur die Funktion erzeugen kann). Ein Konto ganz
löschen: im Supabase-Dashboard unter Authentication → Users.

## Wie lange etwas bleibt

Jede Nacht räumt `tidy()` auf (pg_cron, Auftrag `anatomia-tidy`): Prüfsummen der IP-Adresse nach einem Tag, Meldungen nach
einem Jahr, Konten mit nie bestätigter E-Mail-Adresse nach 30 Tagen. So steht es auch in der Datenschutzerklärung
(`datenschutz.html`). Die E-Mails im Postfach löscht niemand von selbst: spätestens nach einem Jahr von Hand löschen.

## Noch offen

- Anmeldung mit Google (Google-Cloud-Projekt) und Apple (Apple-Entwicklerkonto).
- Tägliche Erinnerung per Push.
