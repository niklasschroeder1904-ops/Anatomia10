# The recorded names

The app's own voices are recordings: the names of the lessons and pictures, spoken by artificial voices. They sound the same on
every device, and an iPhone's browser plays them on silent, too, where the voice it has for web pages stays mute. This folder is
how they were made. In the settings one of them is chosen, or the device's voice.

A name without a recording is no error: the device's voice speaks it. Names that were changed or added since can be recorded
with steps 1 to 4; only what is missing is made.

## What is in `stimme/`

- `klar/`, `sanft/`, `mann/`: one folder for each voice; `norsk/`: the Norwegian words, for which there is only one voice. The
  iPhone app has `klar` and `norsk` with it and gets the others from the website when they are chosen.
- `<set>.<version>.json`: `{"p": [[name, packets, name, packets, …], …]}`, one list per pack, in the order of the lessons.
- `<set>-<pack>.<version>.bin`: the names of a pack one after the other, as bare Opus packets (mono, 20 ms, 40 bytes each,
  16 kbit/s). `oggOf` and `cafOf` in `index.html` put a file around them.
- Sets: `la-de`, `la-en`, … Latin as it is said in German, English, …; `de`, `en`, … the names in the language itself.
- The version is `REC_V` in `index.html` and in `sw.js`; raise it when names are recorded anew.

## Voices

- [Supertonic 3](https://huggingface.co/Supertone/supertonic-3) (Supertone Inc., OpenRAIL-M; what it says belongs to whoever
  lets it speak): `klar` is its voice F3, `sanft` F5, `mann` M1. Norwegian Latin is read without a language (`na`).
- [Piper](https://github.com/OHF-Voice/piper1-gpl) with the voice `no_NO-talesyntese-medium` (recordings of the National
  Library of Norway, CC0) for the Norwegian words.

## Steps

1. `node namen.js` with the page on port 8813: every text the app can say, and how Latin is respelled for a voice (`sayAs`).
2. `REC=<store> aufnehmen.py <set> <voice>`: speaks each name, lets a second program (a recogniser that writes down sounds)
   listen and compares with how the name should sound (`ziel.py`); up to six takes, the best one stays in the store.
3. `REC=<store> fertig.py <folder of the voice> <version> <set> …`: cuts, packs, writes the lists.
4. The test: every name of the lessons and pictures is in the lists; `.github/workflows/stimme.yml` plays some in Safari.

How a name should sound: Latin by rules for each language (`laut.py`, stress in `betonung.py`); German words from Wiktionary,
compounds put together from their parts (`wort_de.py`, own list `hand_de.txt`); Swedish and Norwegian from the NST
dictionaries (CC0); English from the CMU dictionary; the rest and Spanish by eSpeak NG. The dictionaries and models are not in
the repository.
