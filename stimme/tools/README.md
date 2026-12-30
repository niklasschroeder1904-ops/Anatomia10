# The recorded names

The app's own voices are recordings: the names of the lessons and pictures, spoken by artificial voices. They sound the same on
every device, and an iPhone's browser plays them on silent, too, where the voice it has for web pages stays mute. This folder is
how they were made. In the settings one of them is chosen, or the device's voice.

A name without a recording is no error: the device's voice speaks it. Names that were changed or added since can be recorded
with steps 1 to 7; only what is missing is made.

## What is in `stimme/`

- `klar/`, `sanft/`, `mann/`: one folder for each voice; `norsk/`: the Norwegian words, for which there is only one voice. The
  iPhone app has `klar` and `norsk` with it and gets the others from the website when they are chosen.
- `<set>.<version>.json`: `{"p": [[name, packets, name, packets, …], …]}`, one list per pack, in the order of the lessons.
- `<set>-<pack>.<version>.bin`: the names of a pack one after the other, as bare Opus packets (mono, 20 ms, 40 bytes each,
  16 kbit/s). `oggOf` and `cafOf` in `index.html` put a file around them.
- Sets: `la-de`, `la-en`, … Latin as it is said in German, English, …; `de`, `en`, … the names in the language itself.
- The version is `REC_V` in `index.html` and in `sw.js`, and the number in `version.json`; raise all three when names are recorded
  anew. An iPhone app that was not updated since does not find the files of its own version on the website any more: it reads the
  new number in `version.json` and goes on with that.
- A few names that are only added need no new version: `nachtrag.py` puts them in one more pack at the end of each list (step 8).
  The app asks for a list once more when a name is not in the one it kept.

## Voices

- [Supertonic 3](https://huggingface.co/Supertone/supertonic-3) (Supertone Inc., OpenRAIL-M; what it says belongs to whoever
  lets it speak): `klar` is its voice F3, `sanft` F5, `mann` M1. Norwegian Latin is read without a language (`na`).
- [Piper](https://github.com/OHF-Voice/piper1-gpl) with the voice `no_NO-talesyntese-medium` (recordings of the National
  Library of Norway, CC0) for the Norwegian words.

## Steps

1. `node namen.js` with the page on port 8813: every text the app can say, and how Latin is respelled for a voice (`sayAs`).
2. `REC=<store> aufnehmen.py <set> <voice>`: speaks each name, lets a second program (a recogniser that writes down sounds)
   listen and compares with how the name should sound (`ziel.py`); up to six takes, the best one stays in the store.
3. `REC=<store> zweite.py <set> <voice>`: a second round for names the voice reads wrongly however often it speaks them (the
   *ch* of "trachea" in English, the *qu* of "Querfortsatz" in German, the *sk* of "skelettet" in Swedish): written another
   way, or read by a neighbouring language. `worte.py <store> <set>` lists the words, `laute_falsch.py <store> <set>` the sounds
   that go wrong again and again.
4. `REC=<store> feinschliff.py <set> <voice>`: short names the recogniser is not sure of are heard by a second listener that
   knows the language (Whisper); where neither understands them, the voice speaks them a dozen times more. `einzeln.py` does the
   same for one name and ways of writing it given by hand ("Aorta" was "Auta").
5. `vergleich.py <set> <from> <to>`: the three voices against each other, as they sound after packing. What the second listener
   understands from one voice but not from another is spoken anew by that other one (done for all sets). What stays unclear was
   written by hand in several ways: `hand.py hand.txt`.
6. `REC=<store> fertig.py <folder of the voice> <version> <set> …`: cuts, packs, writes the lists.
7. The test: every name of the lessons and pictures is in the lists; `.github/workflows/stimme.yml` plays some in Safari.
8. For names added later: steps 1 to 5, then `REC=<store> nachtrag.py <folder of the voice> <version> <set> …` in place of 6. All
   other packs stay as they are, and nobody loads them again.

How a name should sound: Latin by rules for each language (`laut.py`, stress in `betonung.py`); German words from Wiktionary,
compounds put together from their parts (`wort_de.py`, own list `hand_de.txt`); Swedish and Norwegian from the NST
dictionaries (CC0); English from the CMU dictionary; the rest and Spanish by eSpeak NG. The dictionaries and models are not in
the repository.
