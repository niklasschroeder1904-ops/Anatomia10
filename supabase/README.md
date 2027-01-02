# Anatomin online (Supabase)

Konten, Fortschritt-Abgleich zwischen Geräten, Freunde und Rangliste laufen über ein
Supabase-Projekt („Anatomia“, Region Frankfurt, kostenloser Tarif).

- `schema.sql`: Tabellen, Regeln (Row Level Security) und Funktionen der Datenbank.
  Eingespielt über die Management-API als Migration `anatomia_init`. Ein neuer Abschnitt wird für sich
  eingespielt, nie die ganze Datei noch einmal.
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
| `stats` | XP gesamt, XP der Woche, Serie, Avatar (`look`: Aussehen und Kleidung), die XP der letzten, dieser und der kommenden Wochen einzeln (`weeks`: für die Taler der Ranglisten; in kommenden Wochen steht nur etwas, wenn das Datum eines Geräts vorgeht) – bei jedem Abgleich aus dem Fortschritt berechnet | niemand direkt, nur über die Ranglisten |
| `duels` | Duelle: wer gegen wen, Thema, die zehn Fragen (nur die Kürzel der Karten), was jeder erreicht hat, ob die Taler abgeholt sind – ein Monat | niemand direkt, nur über die Funktionen |
| `teams` | gemeinsame Challenges: wer mit wem, Art, Ziel, Tage, Taler, von wann bis wann – zwei Monate | niemand direkt, nur über die Funktionen |
| `week_places` | Plätze mit Talern: wer in welcher Woche auf welcher Rangliste welchen Platz hatte, mit wie viel XP und unter wie vielen, die Taler und ob sie abgeholt sind – 60 Tage nach der Abrechnung | niemand direkt, nur über die Funktionen (jeder nur die eigenen) |
| `week_closed` | welche Wochen abgerechnet sind (nur der Montag der Woche, nichts über Personen) – bleibt | niemand |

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
mitmacht, sieht aber den eigenen Platz. Taler gibt es dafür nicht.

Blockieren: Beide sind keine Freunde mehr, sehen sich nicht mehr in den Ranglisten und können sich keine Anfrage schicken
(der Code der anderen Person gilt dann als unbekannt). Die Plätze der anderen ändern sich dadurch nicht.

Der Avatar: Die App speichert die Figur (männlich/weiblich), die Pose (elf zur Wahl, zum Beispiel stehen, winken,
jubeln oder Peace: `avPose`), Hautfarbe, Augen, Frisur, Haarfarbe, Bart
und die angezogenen Sachen aus dem Shop im Fortschritt (`avBody`, `avSkin`, `avTop`, …, auf dem Rücken `avBack`). Ein
Kleidungsstück in einer anderen Farbe hat ihr Kürzel hinter dem Namen (`hoodie--re`: rot). `avatar_of(d)` nimmt daraus nur die
bekannten Teile, jeder ein kurzer Name aus Kleinbuchstaben, Ziffern und Bindestrichen; die
Ranglisten (`leaderboard`, `global_board`, `group_board`) geben ihn als `look` mit. Was die App
nicht kennt, zeichnet sie in der Grundform.

Spitznamen: Beleidigungen, Schimpfwörter, obszöne Wörter und Nazi-Begriffe sind als Name nicht erlaubt,
auf Deutsch, Englisch, Spanisch, Schwedisch und Norwegisch – auch mit Ziffern statt Buchstaben (`4rschl0ch`),
mit Punkten, Leerzeichen oder doppelten Buchstaben dazwischen oder in einem längeren Namen versteckt.
`name_bad(n)` prüft das; der Trigger `profile_name_ok` speichert so einen Namen nicht (Fehler
`name_not_allowed`), bei der Anmeldung wird daraus „Anatomie-Fan“. Die App prüft dieselbe Liste schon
vor dem Senden (`nameBad`). Die Wortliste steht an beiden Stellen und muss gleich bleiben.

## Taler für die Ranglisten der Woche

Abschnitt 12 in `schema.sql`, seit dem 2. Januar 2027 am echten Projekt (Migration `week_prizes`). Wer am Ende einer Woche
(Montag bis Sonntag) auf Platz 1 bis 5 steht, bekommt Taler, auf jeder der drei Ranglisten für sich:

| Platz | 1 | 2 | 3 | 4 | 5 |
| --- | --- | --- | --- | --- | --- |
| Weltweit | 500 | 350 | 250 | 150 | 100 |
| in der eigenen Gruppe | 300 | 200 | 150 | 100 | 50 |
| unter Freunden | 150 | 100 | 75 | 50 | 25 |

- Abgerechnet wird jede Woche einmal, ab dem Montag danach um 12:00 Uhr deutscher Zeit. Bis dahin zählt noch, was jemand am
  Sonntag ohne Internet gelernt hat. Danach ändert sich an der Woche nichts mehr. Das erledigt ein Auftrag, der jeden Tag um
  12:07 Uhr nachsieht (pg_cron, `anatomia-week`), oder, wenn jemand schneller ist, der erste Aufruf von `week_prizes()`.
- Wer auf einer Rangliste steht, mit wie viel XP und auf welchem Platz, ist dasselbe wie in der App. Weltweit und in der
  Gruppe zählt nur, wer mitmacht (`profiles.public`). Unter Freunden zählen ich und alle meine Freunde, auch wer sonst nicht
  mitmacht. Wer blockiert ist, behält seinen Platz.
- Eine Rangliste zahlt nur, wenn mindestens drei Leute darauf 100 XP oder mehr haben. Taler bekommt, wer selbst 100 XP oder
  mehr hat und jemanden mit weniger XP unter sich: Der letzte Platz geht leer aus. Wer gleich viel XP hat, teilt sich den
  Platz, und jeder bekommt die vollen Taler.
- Konten, die erst nach der Woche angelegt wurden, zählen nicht. Gruppe, Freunde und „mitmachen“ gelten so, wie sie beim
  Abrechnen sind.

`week_prizes()` gibt einem Konto seine Plätze mit Talern zurück, offene und abgeholte (`weeks`), dazu, ab wann die letzte Woche
abgerechnet wird (`from`), ob das noch aussteht (`open`), und die Beträge (`pay`). `week_take(week)` gibt die Taler einer Woche
(ihr Montag) heraus, für alle Ranglisten zusammen und nur einmal: Von zwei Geräten bekommt sie nur das erste, das andere
bekommt `took`.

### Einspielen

Am echten Projekt ist das erledigt. Noch einmal nötig ist es nur, wenn sich der Abschnitt ändert, oder für ein neues Projekt.
Am echten Projekt nur nach dem Ja des Inhabers, und **nur diesen Abschnitt**, nie die ganze Datei. Die Abschnitte 1 bis 11
müssen schon da sein.

1. Den Abschnitt herausholen: `sed -n '/^-- ---- 12\. /,$p' supabase/schema.sql`
2. Alles auf einmal ausführen: im Dashboard unter SQL Editor einfügen und starten, oder über die Management-API als eigene
   Migration (`week_prizes`). Geht dabei etwas schief, bleibt nichts davon zurück. Ein zweites Mal schadet nicht: Abgerechnete
   Wochen und abgeholte Taler bleiben, wie sie sind.
3. Nachsehen, ob alles da ist (zwei Aufträge, und `weeks` ist bei allen gefüllt, die letzte oder diese Woche gelernt haben):

   ```sql
   select jobname, schedule from cron.job order by jobname;
   select count(*) as konten, count(*) filter (where weeks <> '{}') as mit_xp from public.stats;
   ```

4. Erst dann die App veröffentlichen, die die Taler zeigt. Findet sie die Funktionen trotzdem nicht (`PGRST202`):
   `notify pgrst, 'reload schema';`

Zurück geht es mit dem SQL, das bei der Migration steht. Danach sind alle Plätze und die noch nicht abgeholten Taler weg:
`select array_to_string(rollback, '') from supabase_migrations.schema_migrations where name = 'week_prizes';`

Beim Einspielen werden die Zahlen aller Konten einmal neu berechnet. So lange warten Abgleich und Ranglisten (auf einem
Testserver gut eine halbe Millisekunde je Konto, bei 50.000 Konten also etwa eine halbe Minute).

Die erste Abrechnung gilt der letzten Woche, auch wenn da noch niemand von den Talern wusste. Soll sie erst mit der laufenden
Woche anfangen, gleich nach dem Einspielen:

```sql
insert into public.week_closed (week) values (date_trunc('week', public.berlin_today())::date - 7) on conflict do nothing;
```

### Beträge ändern

In `week_coins()` die Zahlen ändern und nur diese Funktion neu einspielen. Eine längere Liste zahlt mehr Plätze, eine kürzere
weniger. Das gilt ab der nächsten Abrechnung, also schon für die laufende Woche; abgerechnete Wochen behalten ihre Taler. Die
App bekommt die Beträge mit `week_prizes()` (`pay`), sie stehen also nur hier.

### Eine Woche ansehen oder wiederholen

Im SQL Editor. Eine Woche heißt immer nach ihrem Montag.

```sql
-- welche Wochen abgerechnet sind, mit wie vielen Plätzen und Talern
select c.week, c.at, count(p.week) as plaetze, sum(p.coins) as taler, sum(p.coins) filter (where p.took) as abgeholt
  from public.week_closed c left join public.week_places p on p.week = c.week
 group by c.week, c.at order by c.week desc;

-- die Plätze einer Woche, weltweit und in den Gruppen
select p.board, p.grp, p.place, f.name, p.xp, p.n as von, p.coins, p.took
  from public.week_places p join public.profiles f on f.id = p.user_id
 where p.week = '2026-12-28' and p.board <> 'friends'
 order by p.board desc, p.grp, p.place, f.name;
```

Wiederholen nur, wenn beim Abrechnen etwas falsch war. Wer seine Taler der Woche schon abgeholt hat, behält sie und bekommt
nichts dazu. Gerechnet wird mit dem Fortschritt, den Gruppen und den Freunden von jetzt. Klappt es nicht, bleibt alles, wie
es war:

```sql
do $$
declare w date := '2026-12-28'; had uuid[];
begin
  with d as (delete from public.week_places p where p.week = w returning p.user_id, p.took)
  select array_agg(d.user_id) into had from d where d.took;
  delete from public.week_closed c where c.week = w;
  if not public.week_close(w) then raise exception 'not closed, nothing was changed'; end if;
  update public.week_places p set took = true where p.week = w and p.user_id = any (had);
end $$;
```

## Abgleich

Jedes Gerät merkt sich den zuletzt mit dem Konto abgestimmten Stand. Beim Abgleich wird
zusammengeführt: XP und Taler addieren die Änderungen beider Geräte, Bestwerte behalten den
besseren, Listen (Käufe, Tage) behalten, was eine Seite hinzugefügt hat, bei einer
Karteikarte gilt die Wiederholung, die früher fällig ist. Ein neues Gerät ohne Fortschritt
übernimmt den Stand des Kontos, ein Konto ohne Fortschritt den des Geräts; haben beide welchen,
fragt die App einmal.

Was es nur einmal gibt, zählt auch nur einmal, wenn zwei Geräte es ohne Verbindung beide gemacht haben: das Startgeschenk,
der Inhalt einer Truhe, ein Kauf, ein Serien-Schutz für denselben Tag. Das Wochenziel gilt so, wie es zuletzt eingestellt
wurde.

Jeder Stand, den ein Gerät hochlädt, trägt eine Nummer; die letzten zwölf stehen mit im Fortschritt (`ups`). Geht die Antwort
des Servers verloren oder wird die App währenddessen geschlossen, erkennt das Gerät daran beim nächsten Abgleich, dass sein
Stand schon angekommen ist, und rechnet nichts doppelt.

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
Die Plätze mit Talern (`week_places`) löscht `tidy()` 60 Tage nach der Abrechnung
(67 Tage nach dem Montag, mit dem die Woche begann), abgeholt oder nicht.

## Noch offen

- Abschnitt 12 in `schema.sql` (Taler für die Ranglisten der Woche, Avatar: Rücken) ist am echten Projekt noch nicht
  eingespielt.
- Anmeldung mit Google (Google-Cloud-Projekt) und Apple (Apple-Entwicklerkonto).
- Tägliche Erinnerung per Push.
