# Kesselwerk: Plan

## So funktioniert die Game-Box
- **Stack:** reines HTML, CSS und JavaScript ohne Build-Schritt. ES-Module direkt im Browser. Three.js r180 liegt in `vendor/three/`.
- **Registrieren:** Eintrag in `games/gamelist.json` (Name, Icon, Bild, Pfad, Akzentfarbe, `patchlogs`, `menuLook`, `scene`).
- **Starten:** `launchGame()` in `app.js` lädt `path` in ein iframe. `parent.GameBox` gibt dem Spiel Account und Bestenlisten.
- **Beenden:** Menüknopf der Box (`.game-menu-btn`, Aussehen per `data-look`) oder `postMessage({ gamebox: 'schliessen' })`. Das iframe geht auf `about:blank`, das Spiel speichert bei `pagehide`.
- **Speichern:** Spiele schreiben in `localStorage`. `core.js` lädt die in `GAME_KEYS` genannten Schlüssel über `/api/sync` ins Rust-Backend (SQLite, 1 MB je Wert, Konflikterkennung über `rev`).
- **Bestenlisten:** `BOARDS` in `server/src/db.rs` liest Zahlen direkt aus dem hochgeladenen Spielstand.
- **Statistik:** `SAVE_INFO` in `app.js` (Startseite) und `GAME_STATS` in `stats.js`.
- **Offline:** jede Datei muss in `FILES` in `sw.js` stehen.
- **Eingabe:** `nav.js` gehört die Taste M, Start am Gamepad und die Zurück-Taste. Alles andere gehört dem Spiel.
- **Ton:** über `ctx.destination`, die Box regelt die Lautstärke. `calm` heißt weniger Bewegung.

## Aufbau des Spiels
| Datei | Aufgabe |
|---|---|
| `data.js` | Alle Zahlen und Texte: Waren, Maschinen, Rezepte, Forschung, Helfer, Erfolge, Preise |
| `story.js` | Stadtbewohner und ihre Aufträge |
| `sim.js` | Simulation: fester Takt (10 pro Sekunde), eigener Zufall, kein DOM, kein Three.js |
| `kit.js` | Geometrie-Baukasten: Teile mit Farbe, Metall, Animation, gebackene Schatten |
| `models.js` | Alle Maschinen, Waren und Bauteile aus dem Baukasten |
| `shader.js` | Ein gemeinsamer Shader für alles, Texturen, Lichtkarte |
| `world.js` | Hallen, Stadt, Himmel, Wetter, Partikel |
| `view.js` | Kamera, Instanzen, Grafikstufen, Bildaufbau |
| `icons.js` | Alle Symbole als SVG |
| `ui.js` | Anzeigen und Menüs |
| `input.js` | Finger, Maus, Tastatur, Gamepad |
| `sound.js` | Musik und Geräusche |
| `game.js` | Start, Schleife, Speichern |
| `tests/` | Simulation, Balancing-Bot, Browser-Tests |

## Phasen
1. Durchstich in der Alten Halle, Speichern, Game-Box
2. Dampf, Ketten, Forschung, Bereiche, Helfer, Aufträge, Prestige, Große Maschine
3. Ton, Feinschliff, Balancing-Bot, Leistung
4. Ausbauliste
5. Schlussprüfung
