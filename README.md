# Trainingsapp

Trainings eintragen, Trainingspläne anlegen und sehen, welche Muskeln noch Ruhe brauchen.
Läuft komplett im Browser: am PC per Doppelklick, auf dem iPhone als App vom Home-Bildschirm. Kein Konto, keine Cloud, offline nutzbar.

## Starten

1. Diesen Ordner nach `01_Projekte/` kopieren, z.B. als `01_Projekte/2026-11_Trainingsapp`.
   (Die Vorlage in `05_Vorlagen` bleibt unverändert.)
2. **PC:** `app/index.html` per Doppelklick öffnen, am besten in **Edge** oder **Chrome**.
3. **iPhone:** siehe [Aufs iPhone bringen](#aufs-iphone-bringen).
4. Zum Ausprobieren: *Daten & Sicherung → Beispielpläne laden*.

## Funktionen

| Bereich | Was geht |
|---|---|
| **Übersicht** | Umschalter **7 Tage / 30 Tage / Erholung**: 7 und 30 Tage färben das Schaubild nach muskulärer Belastung (gewichtete Sätze, Hoch ab 12 pro Woche, Mittel ab 6, Gering darunter). **Muskel-Schaubild** (vorne/hinten) in Ampelfarben: rot = belastet, orange = erholt sich, gelb = fast erholt, grün = bereit, grau = länger nicht trainiert. Muskel antippen → wann er wieder belastbar ist, wann er zuletzt dran war. **Vorschau-Regler**: zeigt den Körper in bis zu 5 Tagen. Darunter: welcher Plan heute „dran“ ist und alle Muskeln mit Restzeit. |
| **Training** | Leer oder aus einem Plan starten. Pro Satz Gewicht und Wiederholungen, pro Übung die **Anstrengung (RPE 5–10)**. Graue Vorschläge kommen aus dem Plan und vom letzten Mal, **✓** übernimmt sie. Ausdauer: Minuten + km, Mobility: Minuten. Das laufende Training wird ständig zwischengespeichert, auch wenn das Handy die Seite neu lädt. Zeit **von – bis** eintragen (Bis leer = beim Speichern, Knopf „Bis = jetzt“). Vergangene Trainings nachtragen: Von/Bis anpassen. |
| **Nach dem Speichern** | **Erholungsempfehlung** (wie lange Pause, was bis dahin geht, Hinweise bei langen Trainings oder vielen Trainings pro Woche) und Liste der trainierten Muskeln mit Zeitpunkt, ab dem sie wieder belastbar sind. |
| **Pläne** | Pläne mit Übungen, Sätzen und Wiederholungen (z.B. „8–10“). Zeigt, ob alle Hauptmuskeln erholt sind. Beispielpläne: Push, Pull, Beine, Ganzkörper, Ausdauer + Mobility. |
| **Verlauf** | Zeitraum **Heute / 7 Tage / 30 Tage / Alle** mit Kennzahlen (Trainings, Trainingszeit, Tage, Sätze, kg), Balken je Tag und Erholungsempfehlung je Training. Trainings mit Sätzen, bewegtem Gewicht und verursachter Ruhezeit. Bearbeiten, löschen, **als Plan speichern**. |
| **Übungen** | Katalog mit ca. 55 Übungen (Kraft, Ausdauer, Mobility) samt Haupt- und Nebenmuskeln, Bestwert und Anzahl. **Eigene Übungen** anlegen. |
| **Daten & Sicherung** | Sichern/Einspielen als JSON (mit Zusammenführen für den Abgleich Handy ↔ PC), Erholungstempo, Farbmodus, alles löschen. |

## So rechnet die App die Ruhezeit

Eine Faustregel, kein medizinisches Modell:

- Jeder Muskel hat eine **Grund-Erholungszeit**: Bauch/Unterarme 36 h, Arme/Schultern/Nacken/Waden 48 h, Brust/Latissimus/Adduktoren 60 h, Beine/Gesäß/unterer Rücken 72 h.
- **Belastung** = Anzahl Sätze × Anstrengung (RPE 8 = 1,0 · RPE 10 = 1,3 · RPE 6 = 0,7). **Nebenmuskeln zählen halb.**
- **5 harte Sätze = volle Grund-Erholungszeit.** Weniger Sätze entsprechend weniger, mehr Sätze flacher ansteigend bis zum 1,5-Fachen.
- **Ausdauer**: 15 Minuten zählen wie 0,25–0,6 Sätze (je nach Sportart). **Mobility** belastet nicht.
- Trainierst du einen Muskel, bevor er erholt ist, **addiert sich** die Restzeit.
- **Erholungstempo** (*Daten & Sicherung*): Schnell ×0,85 · Normal · Langsam ×1,2, z.B. bei wenig Schlaf.

Die Werte stehen in `app/data.js` (Grundzeiten, Übungen) und `app/recovery.js` (Formel) und lassen sich dort anpassen.

## Aufs iPhone bringen

**Eingerichtet:** Die App läuft unter **https://h0rschte.github.io/trainingsapp/**
(Repository: https://github.com/H0rschte/trainingsapp, öffentlich; nur Code, keine Trainingsdaten).

**Änderungen veröffentlichen:** In diesem Ordner committen und `git push`. Der Workflow `.github/workflows/pages.yml` stellt den Ordner `app/`
nach ca. 1 Minute neu bereit. Vorher in `app/sw.js` die `VERSION` erhöhen, sonst behält das iPhone die alte Fassung im Cache.
Die iPhone-App lädt die neue Fassung beim nächsten Start mit Internet.

### Allgemein

Am PC reicht der Doppelklick. Das iPhone kann eine lokale HTML-Datei aber nicht als App starten. Dafür muss der Ordner `app/` einmal **über https erreichbar** sein, zum Beispiel kostenlos über **GitHub Pages** oder **Netlify Drop** (Ordner `app` hochladen).
Hochgeladen wird **nur der Programmcode**. Deine Trainingsdaten bleiben auf dem jeweiligen Gerät.

1. Adresse in **Safari** öffnen → Teilen → **Zum Home-Bildschirm**.
2. Ab jetzt über das Symbol starten: Die App läuft ohne Safari-Leisten und auch **offline** im Studio.
3. Wichtig: Nur als Home-Bildschirm-App sind die Daten dauerhaft. In einem normalen Safari-Tab löscht iOS sie nach einigen Wochen ohne Nutzung.

Nach Änderungen am Code in `app/sw.js` die `VERSION` erhöhen, sonst zeigt das Handy weiter die alte Fassung.

## ⚠️ Wo liegen die Daten?

**Im Browser des jeweiligen Geräts** (IndexedDB), **nicht** in diesem Ordner. Handy und PC haben also zunächst getrennte Daten.

- **Sichern:** *Daten & Sicherung → Sicherung speichern*. Auf dem iPhone öffnet sich das Teilen-Menü → *In Dateien sichern* → iCloud Drive → `daten/backups/`. Am PC landet die Datei im Download-Ordner, von dort hierher verschieben.
- **Abgleich Handy ↔ PC:** Auf dem einen Gerät sichern, auf dem anderen *Sicherung einspielen*. Es wird **zusammengeführt**, nicht überschrieben: Neueres gewinnt, auf einem Gerät Gelöschtes wird auch auf dem anderen gelöscht.
- Die App erinnert nach 7 Tagen ohne Sicherung.

## Ordnerstruktur

```
Trainingsapp/
├── app/                    ← die Webseite (index.html öffnen)
│   ├── index.html
│   ├── style.css           ← Gestaltung (Tokens wie in der Lernapp + Ampelfarben)
│   ├── data.js             ← Muskelgruppen, Übungskatalog, Beispielpläne
│   ├── recovery.js         ← Erholungsmodell
│   ├── body.js             ← Muskel-Schaubild (SVG)
│   ├── db.js               ← Datenbank (IndexedDB)
│   ├── app.js              ← Oberfläche und Logik
│   ├── manifest.webmanifest, sw.js, icons/   ← nur für die iPhone-App (https)
│   └── vendor/fonts/       ← Schrift Inter (SIL Open Font License), lokal für offline
├── beispiele/              ← Beispiel-Sicherung zum Einspielen
├── daten/backups/          ← hier die Sicherungen ablegen
├── CLAUDE.md               ← Hinweise für Claude Code beim Weiterentwickeln
└── README.md
```

## Ideen für später

- Pausen-Timer zwischen den Sätzen (mit Vibration)
- Fortschritts-Diagramme pro Übung (Gewicht, geschätztes Maximalgewicht, Wochenvolumen)
- Schaubild umschaltbar auf **Wochenvolumen** (welche Muskeln kommen zu kurz?)
- Körpergewicht und Tagesform erfassen, Erholungstempo automatisch anpassen
- Automatischer Abgleich zwischen Geräten (bräuchte einen kleinen Server)
