# Trainingsapp – Hinweise für Claude Code

Lokale Trainings-Webseite: Trainings eintragen, Pläne, Muskel-Schaubild mit Erholungsstand, Ruhezeit-Berechnung.
Nutzer arbeitet am PC (Windows, `app/index.html` per Doppelklick, file://) **und** auf dem iPhone (Home-Bildschirm-App über https).

## Feste Rahmenbedingungen
- **Kein Build-Schritt, keine Installation.** Auf dem PC gibt es weder Node noch Python noch Docker.
- Muss unter **file://** laufen: **keine ES-Module** (`type="module"`), kein `fetch()` auf lokale Dateien, nur klassische `<script src>`.
  Reihenfolge in index.html: data.js → db.js → recovery.js → body.js → app.js (globale Konstanten, kein Bundler).
- Manifest und Service Worker (`sw.js`) werden **nur über https/localhost** eingebunden (siehe `init()` in app.js). Nach Änderungen `VERSION` in sw.js erhöhen
  und neue Dateien in `FILES` eintragen.
- Oberfläche und Texte auf **Deutsch**. Handy zuerst denken: Trefferflächen ≥ 2,5rem, Eingabefelder ≥ 16px (sonst zoomt iOS), Safe Areas.

## Architektur
- `data.js` – `MUSCLES` (16 Gruppen, id/name/hours = Grund-Erholungszeit), `EXERCISES` (type kraft|ausdauer|mobility, p = Hauptmuskeln, s = Nebenmuskeln,
  unit 'sek', bw, load nur Ausdauer), `EXAMPLE_PLANS`. Muskel-IDs müssen zu den `data-m`-Flächen in body.js passen.
- `recovery.js` – `Recovery.state(workouts, exMap, at)` simuliert die Restzeit je Muskel chronologisch (lineares Abklingen, Addieren bei Vorbelastung,
  Deckel 1,75 × Grundzeit). Status: belastet ≥ 67 %, mittel ≥ 34 %, fast > 0, bereit (in den letzten 10 Tagen trainiert), frei.
  `planReadiness()` = Plan blockiert, solange ein Hauptmuskel ≥ 34 % hat. Erholungstempo in `localStorage.recoverySpeed`.
- `body.js` – SVG je Ansicht (viewBox 30 0 140 392 auf 200×400-Raster). Nur die linke Hälfte ist gezeichnet, die rechte gespiegelt.
  `Body.render(el, state, {highlight, onPick})`, `Body.paint()` färbt nur um (für den Vorschau-Regler).
- `db.js` – IndexedDB „trainingsapp“ v1, Stores workouts, plans, exercises (nur eigene, IDs `c-…`), deleted (Löschvermerke `store:id`).
  Schemaänderung → `VERSION` erhöhen, Stores in `onupgradeneeded` nur anlegen, wenn sie fehlen.
- `app.js` – ein `render<Bereich>()` pro Ansicht, Klicks zentral über `data-act` (switch im click-Listener), Eingaben über `input`-Listener.
  Laufendes Training = `draft` in `localStorage.draft` (überlebt Neuladen). Sätze: `kg/reps` = Eingabe, `pk/pr` = Vorschlag (Platzhalter), `done` = abgehakt;
  ein Satz zählt, wenn abgehakt oder Wdh. eingetragen (`Recovery.setCounts`). Beim Speichern werden Vorschläge übernommen und leere Sätze verworfen.
- **Abgleich Handy ↔ PC**: jeder Datensatz hat `updated`; Löschen immer über `removeRec()` (schreibt Löschvermerk). `importData()` führt zusammen:
  neueres `updated` gewinnt, Löschvermerke gewinnen gegen ältere Datensätze. Nie einfach überschreiben.
- Gestaltung wie die Lernapp (Skill `anthropic-skills:minimal-design-system`, ohne Tailwind/CDN): HSL-Tokens in `style.css`, schwarz-weiß.
  Farbe nur für den Erholungsstatus über `--rec-hot/-mid/-low/-ok/-none`; Klassen `.s-<status>` setzen `--c`, das Punkte, Balken und Muskelflächen nutzen.
  Neue Farben nur über Tokens, keine Hex-Werte in Komponenten. Handy (≤ 720px): Tab-Leiste unten (`nav.tabs`), „Daten“ über das Symbol oben rechts.

## Testen
Am Mac: `python3 -m http.server 8765 --directory app` und http://localhost:8765 öffnen (dann ist auch der Service Worker aktiv).
Testdaten lassen sich in der Konsole mit `DB.putMany('workouts', [...])` und anschließend `loadAll().then(render)` anlegen.
