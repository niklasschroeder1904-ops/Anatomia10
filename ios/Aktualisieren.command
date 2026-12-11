#!/bin/bash
# Aktualisieren.command: gets the newest Anatomia and opens it in Xcode. Double-click it in the Finder (or run
# "bash ios/Aktualisieren.command" in the Terminal), then press ▶︎ in Xcode.
#
# Your own settings, the team (your Apple ID in Xcode) and the app's bundle ID, live in ios/Local.xcconfig. That file is
# yours alone and not in git, so Xcode's project file stays as it is in the repository and "git pull" always works. Both
# parts of the app take them from there: the app and its Live Activity (AnatomiaWidgets, the app's bundle ID with
# ".widgets"). The first time, this script finds your team by itself: in the project file (where Xcode put it so far),
# in Xcode's list of your Apple IDs, or in your developer certificate. It keeps a copy in
# ~/Library/Application Support/Anatomia, so a new copy of the repository gets the same settings.
# ANATOMIA_NUR_EINRICHTEN=1: the settings only (the check at GitHub): Xcode left alone, no pull, nothing opened.

# the project file is UTF-8 and may hold anything: sed and grep take it byte by byte
export LC_ALL=C
NUR=${ANATOMIA_NUR_EINRICHTEN:-}

fail() {
  echo
  echo "!! $1"
  echo "Schick ein Foto von diesem Fenster, dann gibt es Hilfe."
  exit 1
}

# the repository: around this script, else where the Terminal is (run as "bash <(git show ...)")
START=$PWD
ROOT=
GIT=1
for d in "$(dirname "$0")" "$START"; do
  r=$(cd "$d" 2>/dev/null && git rev-parse --show-toplevel 2>/dev/null)
  if [ -n "$r" ] && [ -f "$r/ios/Anatomia.xcodeproj/project.pbxproj" ]; then ROOT=$r; break; fi
done
if [ -z "$ROOT" ]; then
  # a copy from a ZIP: no git, the settings only
  r=$(cd "$(dirname "$0")/.." 2>/dev/null && pwd)
  if [ -n "$r" ] && [ -f "$r/ios/Anatomia.xcodeproj/project.pbxproj" ]; then ROOT=$r; GIT=0; fi
fi
[ -n "$ROOT" ] || fail "Der Ordner mit Anatomia wurde nicht gefunden. Bitte dieses Skript aus dem Ordner ios des Repos starten."
cd "$ROOT" || exit 1

# Xcode closed first: open, it would write its old copy of the project file back over the new one
if [ -z "$NUR" ] && pgrep -x Xcode >/dev/null 2>&1; then
  echo "Xcode wird geschlossen (sonst schreibt es seinen alten Stand der Projektdatei zurück) ..."
  osascript -e 'tell application "Xcode" to quit' >/dev/null 2>&1
  i=0
  while pgrep -x Xcode >/dev/null 2>&1 && [ $i -lt 120 ]; do sleep 1; i=$((i + 1)); done
  pgrep -x Xcode >/dev/null 2>&1 && fail "Xcode ist noch offen. Bitte Xcode beenden und dieses Skript noch einmal starten."
fi

PROJ=ios/Anatomia.xcodeproj/project.pbxproj
LOCAL=ios/Local.xcconfig
SAVE="$HOME/Library/Application Support/Anatomia/Local.xcconfig"
if [ ! -f "$LOCAL" ]; then
  # what Xcode put into the project file so far: the team chosen under Signing & Capabilities, a bundle ID of its own
  team=$(sed -nE 's/.*DEVELOPMENT_TEAM = "?([A-Z0-9]{10})"?;.*/\1/p' "$PROJ" | head -n 1)
  bid=$(sed -nE 's/.*PRODUCT_BUNDLE_IDENTIFIER = "?([A-Za-z0-9.-]+)"?;.*/\1/p' "$PROJ" | grep -v '\.widgets$' | head -n 1)
  if [ -z "$team" ] && [ -f "$SAVE" ]; then
    cp "$SAVE" "$LOCAL" && echo "Deine Einstellungen von vorher sind wieder da (ios/Local.xcconfig)."
  else
    if [ -z "$bid" ] && [ -f "$SAVE" ]; then
      bid=$(sed -nE 's/^ANATOMIA_BUNDLE_ID *= *([A-Za-z0-9.-]+).*/\1/p' "$SAVE" | head -n 1)
    fi
    if [ -z "$team" ]; then
      # Xcode's list of the teams of your Apple IDs (Xcode -> Settings -> Accounts)
      teams=$(defaults read com.apple.dt.Xcode 2>/dev/null | sed -nE 's/.*teamID = "?([A-Z0-9]{10})"?;.*/\1/p' | sort -u)
      if [ -n "$teams" ] && [ "$(printf '%s\n' "$teams" | wc -l | tr -d ' ')" = 1 ]; then
        team=$teams
      elif [ -n "$teams" ] && [ -z "$NUR" ]; then
        echo "Xcode kennt mehrere Teams:"
        defaults read com.apple.dt.Xcode 2>/dev/null | awk '
          /teamID = / { v = $0; sub(/.*teamID = "?/, "", v); sub(/"?;.*/, "", v); id = v }
          /teamName = / { n = $0; sub(/.*teamName = "?/, "", n); sub(/"?;.*/, "", n); if (id != "") { print "  " id "  " n; id = "" } }' | sort -u
        read -r -p "Welches Team? Die 10 Zeichen vorn eintippen, dann Enter: " team
        team=$(printf '%s' "$team" | tr -d ' ' | tr '[:lower:]' '[:upper:]')
        printf '%s' "$team" | grep -Eq '^[A-Z0-9]{10}$' || team=
      fi
    fi
    if [ -z "$team" ] && command -v security >/dev/null 2>&1; then
      # the developer certificate Xcode made for you: its "OU" is your team
      team=$(security find-certificate -a -c "Apple Development" -p 2>/dev/null | openssl x509 -noout -subject 2>/dev/null |
        sed -nE 's/.*OU ?= ?([A-Z0-9]{10}).*/\1/p' | head -n 1)
    fi
    if [ -z "$team" ]; then
      echo "Dein Team (deine Apple-ID in Xcode) wurde nicht gefunden. Einmalig so:"
      echo "  1. In Xcode links auf „Anatomia“ (blaues Projekt) -> Target „Anatomia“ -> Signing & Capabilities"
      echo "     -> bei „Team“ deine Apple-ID wählen. (Steht sie nicht da: Xcode -> Settings -> Accounts -> „+“.)"
      echo "  2. Xcode beenden und dieses Skript noch einmal starten."
      [ -z "$NUR" ] && open ios/Anatomia.xcodeproj >/dev/null 2>&1
      exit 1
    fi
    {
      echo "// Nur für dich, nicht in git (geschrieben von Aktualisieren.command): dein Team und die Bundle ID der App."
      echo "// Die Live-Aktivität (AnatomiaWidgets) bekommt dieselbe Bundle ID mit .widgets dahinter."
      echo "// Meldet Xcode, dass die Bundle ID schon vergeben ist: unten etwas Eigenes eintragen, z. B. de.deinname.anatomia"
      echo "DEVELOPMENT_TEAM = $team"
      echo "ANATOMIA_BUNDLE_ID = ${bid:-de.anatomia.app}"
    } > "$LOCAL" || fail "ios/Local.xcconfig ließ sich nicht schreiben."
    echo "Eingerichtet: Team $team, Bundle ID ${bid:-de.anatomia.app} (in ios/Local.xcconfig)."
  fi
fi
mkdir -p "$(dirname "$SAVE")" 2>/dev/null && cp "$LOCAL" "$SAVE" 2>/dev/null

if [ "$GIT" = 1 ]; then
  # a pull that stopped halfway (a conflict): back to before it
  if git rev-parse -q --verify MERGE_HEAD >/dev/null 2>&1; then git merge --abort >/dev/null 2>&1; fi
  # the project file as it is in the repository: what Xcode wrote into it is in ios/Local.xcconfig now
  if ! git diff --quiet HEAD -- ios/Anatomia.xcodeproj 2>/dev/null; then
    echo "Xcodes Projektdatei wird auf den Stand im Repository gesetzt (deine Einstellungen stehen in ios/Local.xcconfig) ..."
    git checkout HEAD -- ios/Anatomia.xcodeproj || fail "Die Projektdatei ließ sich nicht zurücksetzen."
  fi
  if [ -z "$NUR" ]; then
    echo "Die neueste Version wird geholt ..."
    git pull --ff-only || fail "„git pull“ hat nicht geklappt (die Meldung steht oben)."
  fi
elif [ -z "$NUR" ]; then
  echo "Dieser Ordner kommt aus einem ZIP (ohne git): Eine neue Version gibt es als neues ZIP."
  echo "Dort einfach dieses Skript wieder starten, deine Einstellungen kommen mit."
fi

if [ -z "$NUR" ]; then
  open ios/Anatomia.xcodeproj
  echo
  echo "Fertig. In Xcode oben dein iPhone wählen und ▶︎ drücken."
fi
