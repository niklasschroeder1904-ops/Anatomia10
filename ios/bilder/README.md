# So entstehen die App-Store-Bilder

Die fertigen Bilder liegen in `ios/App-Store-Bilder/`. Sie zeigen echte Fotos der App aus Apples Simulator, mit einer
erfundenen Lernerin („Lena“) und erfundenen Freunden. Nichts davon kommt in die App oder auf den Server.

**1. Fotos.** GitHub macht sie auf einem Mac, sobald sich in einem Pull Request etwas in diesem Ordner ändert, oder von
Hand: auf GitHub unter **Actions → App-Store-Bilder → Run workflow**. Danach liegen sie dort unter „Artifacts“
(`fotos-iphone-de`, `fotos-ipad-de` und so weiter).

- `scenes.json` – welche Ansichten fotografiert werden.
- `auswahl.json` – für welche Geräte und Sprachen. Sollen nur einzelne Fotos neu gemacht werden, stehen unter `ansichten`
  ihre Namen (zum Beispiel `["09-avatar"]`); leer heißt: alle.
- `lena.json` – der erfundene Fortschritt und die Freunde.
- `scene.js` – ruft die Ansichten in der App auf. `inject.py` setzt das Skript nur für die Fotos in die Seite.
- `shoot.py` – startet auf dem Mac den Simulator und macht die Fotos.

**2. Rahmen, Überschriften und Avatare.** Die Fotos als `fotos/iphone/de/…` und `fotos/ipad/de/…` ablegen, die Seite mit
einem kleinen Webserver öffnen (`python3 -m http.server 8000`) und dann:

```
node ios/bilder/frame.js http://127.0.0.1:8000/index.html fotos fertig iphone,ipad de,en,es,sv,nb,fr,it,pl
python3 ios/bilder/jpeg.py fertig ios/App-Store-Bilder
```

- `texts.json` – die Überschriften in allen acht Sprachen.
- `looks.json` – Farbe und Avatar zu jedem Bild.
- `frame.js` – setzt alles zusammen (braucht Node mit Playwright). `jpeg.py` prüft die Größe und speichert ohne
  Transparenz, wie Apple es verlangt (braucht Python mit Pillow).
