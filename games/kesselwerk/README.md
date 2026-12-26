# Kesselwerk

Ein 3D-Fabrikspiel für die Game-Box. Du erbst ein stillgelegtes Werk in einer verregneten Stadt am Fuß des Gebirges und bringst es Maschine für Maschine wieder zum Laufen, bis im Hof die Große Maschine steht.

## Starten

Das Spiel ist gerade in der Game-Box versteckt (`"hidden": true` in `games/gamelist.json`). Zeile löschen, dann ist es wieder da. Direkt über die Adresse unten läuft es weiter.

Zwei Fenster, beide im Ordner des Repos:

```
cd server && cargo run --release
```

```
python3 -m http.server 8000
```

Dann `http://localhost:8000/?pwa=1` öffnen, anmelden und **Kesselwerk** wählen. Ohne Backend läuft das Spiel auch, der Stand bleibt dann nur auf dem Gerät. Zum Testen geht es auch direkt: `http://localhost:8000/games/kesselwerk/index.html`.

## Inhalt

- 5 Bereiche auf einem gemeinsamen Raster: Alte Halle, Kohlemine, Gießerei, Uhrmacherei, Luftschiffwerft
- 20 Maschinen mit je 5 sichtbaren Ausbaustufen, 40 Waren
- Förderbänder, Weichen, Kreuzungen, Greifarme, Rohre, Lager, Laderampen
- Dampf aus Kohle und Wasser. Zu wenig Druck bremst, zerstört aber nichts
- 60 Forschungen, 18 mechanische Helfer, 60 Erfolge, Geschichten von 6 Stadtbewohnern
- Großaufträge: drei Waren auf einmal, dafür ein Bauplan
- Baupläne: ganze Anlagen kopieren, drehen und wieder aufbauen
- Rundgang: zeigt alle Engpässe und springt hin
- Wochenziele, Fotomodus, Ertrag in Abwesenheit bis 8 Stunden
- Neues Patent: Neustart gegen dauerhafte Vorteile
- 4 Ranglisten: Umsatz, Leistung, Patente, Große Maschine

## Steuerung

| | Handy | Maus und Tastatur | Gamepad |
|---|---|---|---|
| Kamera schieben | ein Finger | ziehen, WASD, Pfeile | linker Stick |
| Zoomen | zwei Finger | Mausrad, + und -, Bild auf und ab | Schultertasten hinten |
| Drehen | zwei Finger drehen | rechte Maustaste, Q und E | rechter Stick |
| Auswählen, bauen | tippen | klicken, Enter | A |
| Zurück | Schließen | Escape | B |
| Bauen | Leiste | B | Y |
| Band, Rohr, Abriss | Knöpfe rechts | F, G, X | L1 wechselt durch |
| Drehen beim Bauen | Drehen | R | X |
| Rückgängig | Zurück | Strg+Z | R1 |
| Forschung, Aufträge, Helfer | Leiste | V, O, H | Steuerkreuz |
| Ausbauen | Ausbauen | U | im Fenster |

M und Start öffnen das Menü der Game-Box.

## Debug

`index.html?debug` blendet unter Werk ein Debug-Fenster ein: Ressourcen, Zeitraffer, Freischaltungen, Offline-Stunde. Die FPS-Anzeige steht in den Einstellungen. Stände, die damit verändert wurden, zählen nicht für die Ranglisten.

## Tests

```
node --test games/kesselwerk/tests/*.test.mjs
node games/kesselwerk/tests/balance.mjs --ende
node games/kesselwerk/tests/balance.mjs --patent
node games/kesselwerk/tests/last.mjs
node games/kesselwerk/tests/zufall.mjs
node games/kesselwerk/tests/bedienung.mjs maus
node games/kesselwerk/tests/spiel.mjs hoch
node games/kesselwerk/tests/andere-spiele.mjs
```

- `sim.test.mjs`: Produktionsketten, Dampf, Offline-Ertrag, Patent, Speichern, Baupläne
- `modelle.test.mjs`: der Gurt der Förderbänder ist auf Geraden und in beiden Kurven geschlossen
- `balance.mjs`: ein Bot spielt das echte Spiel bis zum ersten Patent, mit `--ende` bis zur Großen Maschine
- `last.mjs`: 250 Maschinen und 2.000 Waren auf den Bändern
- `zufall.mjs`: beschießt die Simulation mit zufälligen Befehlen und prüft Raster, Kasse und Speichern
- `bedienung.mjs`: `maus`, `tasten`, `pad`, `finger`, `momente`, `neben`, `wild`, `tablet` im echten Browser ohne Backend
- `spiel.mjs`: `hoch`, `quer`, `desktop`, kompletter Durchlauf aus der Game-Box mit Rust-Backend
- `andere-spiele.mjs`: alle übrigen Spiele starten und schließen

Die Browser-Tests brauchen Playwright und für `spiel.mjs` ein gebautes Backend (`cargo build --release`).

## Aufbau

`sim.js` rechnet mit festem Takt und eigenem Zufall und kennt weder DOM noch Three.js. Alle Zahlen stehen in `data.js`. `view.js` und `world.js` zeichnen nur, was die Simulation sagt. Mehr dazu in `PLAN.md`, `ART.md` und `DECISIONS.md`.
