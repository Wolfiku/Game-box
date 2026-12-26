# Kesselwerk: Fortschritt

Startzeit laut `date`: **Di 22. Dez 2026, 17:37:02 UTC**
Regeln: ab 21:07 keine neuen Features, spätestens 22:07 fertig und committet.

| Uhrzeit | Phase | Stand |
|---|---|---|
| 17:37 | Analyse | Repo gelesen, Backend gebaut, 28 Tests grün, ein vorhandener Clippy-Hinweis in `chess.rs` |
| 17:43 | Ausgangslage | Alle 7 vorhandenen Spiele starten und schließen im Browser |
| 18:14 | Grafikbasis | Baukasten, Shader, 20 Maschinen in 5 Stufen, Alte Halle, Stadt, Tageszeiten, Wetter |
| 18:40 | Durchstich | Aus der Game-Box starten, Tutorial mit Tippen und Ziehen, Verkauf, Aufwertung, Speichern im Rust-Backend, zurück. `tests/spiel.mjs` prüft das |
| 18:58 | Balancing | Spielbot `tests/balance.mjs` spielt das echte Spiel. Erste Aufwertung nach 20 s, erstes sinnvolles Patent nach 3:50 bis 4:40 Stunden bei perfektem Spiel ohne Pause, Große Maschine erreichbar. Behoben: Bänder mit zwei Waren konnten verstopfen, Greifarme waren zu schwach für jede Ausbaustufe, das Lager kam zu spät. Neu: Forschung vormerken, Laderampe legt jedes dritte Stück zurück |
| 19:16 | Bedienung | `tests/bedienung.mjs` prüft Maus, Tastatur, Gamepad, zwei Finger, Offline-Ertrag, Finale, Patent, Baupläne, Fotomodus und App-Wechsel. Bänder werden zu sauberen Winkeln, die Bauvorschau sagt, was der Platz bringt. Ton war viel zu leise, jetzt angehoben |
| 19:24 | Komfort und Balancing | Rundgang mit allen Engpässen, alle gleichen Maschinen auf einmal ausbauen, Verkaufsarm nimmt selbst den wertvollsten Überschuss. Erstes sinnvolles Patent nach 3:17 bis 3:58 Stunden bei pausenlosem Spiel, der zweite Anlauf braucht etwa 40 % weniger Zeit |
| 19:33 | Robustheit | Zufallstest für die Simulation (`zufall.mjs`) und wilde Eingaben im Browser (`bedienung.mjs wild`). Zwei Fehler gefunden und behoben: Zurücknehmen konnte ins Minus führen, ein Bandzug über sich selbst stürzte ab. Arbeiter und Passanten beleben Werk und Straße |
| 19:44 | Schlussprüfung | Rust frisch gebaut, 29 Tests, Clippy auch mit Testcode sauber. Alle Browser-Tests bestanden, übrige Spiele starten. Dabei gefunden und behoben: Ein Ruckler machte aus sofortigem Wischen ein langes Drücken |
| 19:48 | Ausbauliste 4 | Großaufträge mit drei Waren, dazu Ambosskröte, Ofendachs und Messinglibelle. Balancing nachgeprüft: Große Maschine nach 4:54 und 5:15 Stunden |
| 19:50 | Feinschliff | Wetterleuchten mit Donner, Code von Oberfläche und Darstellung lesbar umformatiert |
| 19:57 | Fertig | Alle Tests nach dem Umformatieren wiederholt: Simulation 29, Bedienung in 7 Teilen, kompletter Durchlauf auf drei Geräten, übrige Spiele. Arbeitszeit seit 17:37: rund 2 Stunden 20 Minuten |
| 23.12., 17:50 | iPad, Hauptknöpfe, Oberflächen | Linkskurven der Förderbänder waren zur Hälfte offen, behoben und mit `modelle.test.mjs` abgesichert. Neue untere Leiste mit farbigen Bildern und Messingrad. Eigenes Layout für Tablets, `bedienung.mjs tablet` prüft sechs iPad-Größen auf Überlappung. Maserung, Schindeln, Stein und Gurt mit Pfeilrippen |
