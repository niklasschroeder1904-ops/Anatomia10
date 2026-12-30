# Das App-Symbol

Halb Gesicht, halb Schädel: das Maskottchen auf Blau. Gemacht mit Kling, ausgeschnitten und nachgearbeitet am 29. Dezember 2026.

`figur.png` ist die Figur allein, ohne Hintergrund (1024 × 1024). Daraus sind alle Formen gemacht:

| Datei | Wofür | Hintergrund (oben → unten) |
| --- | --- | --- |
| `ios/Anatomia/Assets.xcassets/AppIcon.appiconset/AppIcon-1024.png` | iPhone und App Store | `#3D78FF` → `#1C3FD0` |
| `…/AppIcon-1024-dunkel.png` | iPhone, dunkler Startbildschirm | `#1F3A8F` → `#0A1440` |
| `…/AppIcon-1024-getoent.png` | iPhone, getönter Startbildschirm (nur Grautöne, iOS färbt sie) | schwarz |
| `icon-v2-180.png`, `icon-v2-512.png` | Webseite, Browser, Startbildschirm im Web | wie iPhone |
| `icon-v2-maske-512.png` | Android, das runde Ecken selbst schneidet (Figur kleiner) | wie iPhone |

Der Ladebildschirm zeigt dieselbe Figur, in Ebenen zerlegt, damit das Auge sich bewegen kann: `SplashHead` (der Kopf ohne Iris),
`SplashIris` und `SplashLid` (das geschlossene Lid) in `ios/Anatomia/Assets.xcassets`; auf der Webseite stehen dieselben Bilder
kleiner direkt in `index.html` (`#ana-splash-css`). `startup/` ist sein erstes Bild in der Größe jedes iPhones und iPads.

Wird das Symbol geändert, bekommen die Dateien der Webseite einen neuen Namen (`icon-v3-…`): Browser behalten ein Symbol sonst lange.
Der Lauf „App-Symbol ansehen“ bei GitHub fotografiert das Symbol auf dem Startbildschirm eines iPhones.
