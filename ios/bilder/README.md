# So entstehen die App-Store-Bilder

Die fertigen Bilder liegen in `ios/App-Store-Bilder/`. Sie zeigen echte Fotos der App aus Apples Simulator, mit einer
erfundenen Lernerin („Lena“) und erfundenen Freunden. Nichts davon kommt in die App oder auf den Server.

1. `scenes.json` – welche Ansichten fotografiert werden.
2. `lena.json` – der erfundene Fortschritt und die Freunde.
3. `scene.js` – ruft die Ansichten in der App auf (`inject.py` setzt das Skript nur für die Fotos in die Seite).
4. `shoot.py` – startet auf einem Mac den Simulator und macht die Fotos.

GitHub macht die Fotos von selbst, sobald sich in einem Pull Request etwas in diesem Ordner ändert, oder von Hand:
auf GitHub unter **Actions → App-Store-Bilder → Run workflow**. Nach etwa einer Dreiviertelstunde liegen sie dort unter
„Artifacts“.
