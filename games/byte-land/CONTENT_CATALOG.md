# Byte-Land — Content-Katalog & Content-Check

> **Stand 1.6.** Seit 2.0 sind Preise, Taktzeiten, Techs und Aufträge neu. Maßgeblich sind die Datentabellen in `game.js`, Überblick im GDD ganz oben.

**Status:** Finalisiert v1.6 (Langzeit-Daily-Idle-Skalierung & 15-Min-Neustart-Schutz, abgestimmt mit `@gamedesigner` `GDD.md` v1.6 — verbindliche Vorlage für `@developer`)  
**Basis:** `games/byte-land/GDD.md` (v1.6)  
**Ziel:** Lückenlose, abwechslungsreiche Langzeit-Progression von Minute 1 (`5×5`, `120 B` Startkapital für garantierte Starter-Linie) bis ins Late-Game (`9×9`) — massive Gebäude-/Upgrade-Kosten (`6×/25×`), günstige Laufbänder, 24h-Offline-First und 15-Min-Inaktivitäts-Neustartabfrage.

---

## 1. Content-Abnahme des GDD v1.1

### Abgedeckter Umfang
- **12 Ressourcen & 5 verzweigte Ketten:** Jede Kette nutzt mindestens einen Rohstoff aus einer anderen Kette mit (`Holz` in `Beeren-Tarte`, `Bretter` in `Werkzeug-Set`, `Kupferbarren` in `Byte-Chip`, `Werkzeug-Set + Byte-Chip` in `Helper-Bot`). Keine isolierten Einbahnstraßen.
- **19 funktionale Gebäude:** 4 Extraktoren, 3 Stufe-1-Raffinerien, 5 Stufe-2/3-Manufakturen, 4 Logistik-/Support-Gebäude (inkl. `Förder-Brücke` & `Cosy-Pavillon`), 3 Verkaufsstellen (`Marktstand`, `Cosy-Café`, `Export-Dock` mit Bestandsschutz).
- **5 Insel-Stufen (`5×5 → 6×6 → 7×7 → 8×8 → 9×9`):** Gleichmäßige Expansionskurve von 25 bis 81 Feldern.
- **10 Globale Tech-Upgrades:** Skalieren sauber von `150 B` bis `4.500 B` bis ins Late-Game.
- **15 Kampagnen-Aufträge + Endgame-Loop & 14 Meilensteine:** Durchgehende Zielstruktur von Minute 1 bis zur Vollautomatisierung.

---

## 2. Ressourcen-Katalog (12 Güter)

| ID | Name | Kategorie | Herkunft | Basis-Wert | Progression | Spielerischer Zweck (Kein Klon!) |
| :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `wood` | Holz | Rohstoff | Holzfäller | 1 B | Start (`5×5`) | Doppelrolle: Basis für `Bretter` UND Brennstoff/Zutat für `Beeren-Tarte`. |
| `ore` | Roherz | Rohstoff | Erzmine | 2 B | Early (`5×5`) | Einstieg in die Metall- und Elektronik-Linie. |
| `quartz` | Rohquarz | Rohstoff | Quarz-Grube | 2 B | Mid (`5×5/6×6`) | Teurerer Rohstoff für die späte High-Tech-Linie (gedrosselt gegen Rohstoff-Spam). |
| `berry` | Cosy-Beeren | Rohstoff | Beeren-Garten | 2 B | Early (`5×5`) | Schnelle, gemütliche Alternative zu Erz; triggert `Cosy-Café`-Synergie. |
| `planks` | Bretter | Zwischenprodukt | Sägewerk | 6 B | Start (`5×5`) | Erster Veredelungsschritt; verzweigt in `Byte-Möbel` und `Werkzeug-Set`. |
| `copper` | Kupferbarren | Zwischenprodukt | Schmelzofen | 10 B | Early/Mid | Zentraler Knotenpunkt: wird für `Werkzeug-Set` UND `Byte-Chip` benötigt. |
| `wafer` | Silizium-Wafer | Zwischenprodukt | Quarz-Raffinerie | 14 B | Mid (`6×6`) | Hochwertiges Zwischenprodukt für die Elektronik-Kette. |
| `furniture` | Byte-Möbel | Endprodukt | Schreinerei | 28 B | Early (`5×5`) | Erstes reines Endprodukt; belohnt frühe 3-Stufen-Kette auf `5×5`. |
| `tart` | Beeren-Tarte | Endprodukt | Bäckerei | 24 B | Early/Mid | Erste Cross-Chain (`Beeren + Holz`); stark im `Cosy-Café` (`30 B` bzw. `35 B`). |
| `tools` | Werkzeug-Set | Endprodukt | Werkstatt | 45 B | Mid (`6×6`) | Cross-Chain (`Kupfer + Bretter`); Endprodukt UND Vorstufe für `Helper-Bot`. |
| `chip` | Byte-Chip | Endprodukt | Chip-Fabrik | 75 B | Mid/Late | Cross-Chain (`Wafer + Kupfer`); stark am `Export-Dock` (`~101 B`), Vorstufe für `Helper-Bot`. |
| `bot` | Helper-Bot | High-End | Bot-Manufaktur | 260 B | Late (`7×7–9×9`) | Finale Fusions-Krönung (`Werkzeug-Set + Byte-Chip`); höchster Ertrag pro Feld. |

---

## 3. Gebäude-Katalog (19 Gebäude)

### 3.1 Abbau (Extraktoren)
| ID | Name | Output | Takt | Kosten | Bonus-Feld (+25 %) | Spielerischer Zweck |
| :--- | :--- | :--- | :---: | :---: | :--- | :--- |
| `lumberjack` | Holzfäller | 1× `wood` | 8,0 s | 35 B | Waldlichtung | Starter-Gebäude; versorgt gleichzeitig Sägewerk & Bäckerei. |
| `mine` | Erzmine | 1× `ore` | 10,0 s | 4.500 B | Erzader | Langsamer als Holzfäller, dafür höherer Wert pro Item für Metall/Tech. |
| `quarry` | Quarz-Grube | 1× `quartz` | 12,0 s | 14.000 B | Quarzsand | Teurer Mid-Game-Extraktor für die Chip-Produktion. |
| `berry_garden` | Beeren-Garten | 1× `berry` | 9,0 s | 5.500 B | Fruchtbare Wiese | Ermöglicht die Cosy-Back-Linie ohne Erz/Quarz. |

### 3.2 Schmelzen & Raffinerie (Stufe 1)
| ID | Name | Rezept | Takt | Kosten | Spielerischer Zweck |
| :--- | :--- | :--- | :---: | :---: | :--- |
| `sawmill` | Sägewerk | 2× `wood` → 1× `planks` | 8,0 s | 3.500 B | Erste Veredelung; komprimiert 2 Holz zu 1 Brett (spart Band-Kapazität). |
| `smelter` | Schmelzofen | 2× `ore` → 1× `copper` | 10,0 s | 11.000 B | Metall-Veredelung; Engpass-Gebäude, da Kupfer in 2 Ketten gebraucht wird. |
| `refinery` | Quarz-Raffinerie | 2× `quartz` → 1× `wafer` | 12,0 s | 28.000 B | High-Tech-Vorstufe; erfordert gute Zulieferung auf `6×6+`. |

### 3.3 Verarbeitung & Manufaktur (Stufe 2 & 3)
| ID | Name | Rezept | Takt | Kosten | Spielerischer Zweck |
| :--- | :--- | :--- | :---: | :---: | :--- |
| `carpentry` | Schreinerei | 2× `planks` → 1× `furniture` | 16,0 s | 8.500 B | Mono-Holz-Endprodukt; ideal für die erste volle Kette auf `5×5`. |
| `bakery` | Bäckerei | 2× `berry` + 1× `wood` → 1× `tart` | 18,0 s | 10.500 B | Erste 2-Zutaten-Logik (Beeren + Holz als Backofen-Brennstoff). |
| `workshop` | Werkstatt | 1× `copper` + 1× `planks` → 1× `tools` | 14,0 s | 24.000 B | Verbindet Holz- und Metall-Kette; liefert Endprodukt & Bot-Bauteil. |
| `chip_fab` | Chip-Fabrik | 1× `wafer` + 1× `copper` → 1× `chip` | 16,0 s | 55.000 B | Verbindet Quarz- und Metall-Kette; hoher Export-Wert. |
| `bot_factory` | Bot-Manufaktur | 1× `chip` + 1× `tools` → 1× `bot` | 24,0 s | 160.000 B | Endgame-Gebäude (Tier 4); belohnt perfekt vernetzte `7×7–9×9`-Inseln. |

### 3.4 Logistik & Support
| ID | Name | Funktion | Kosten | Status | Spielerischer Zweck |
| :--- | :--- | :--- | :---: | :--- | :--- |
| `conveyor` | Förderband | Selbstverbindendes Band (Gerade/Kurve/T-Stück), Lv. 1–3 (`0,50s → 0,30s → 0,15s`) | 10 B (Upgrades: 40 B / 120 B) | Kern | Bleibt bewusst günstig: überbrückt Lücken & skaliert bis ins Late-Game. |
| `storage` | Byte-Lager | Puffer (10 pro Typ) & Round-Robin-Splitter (Anti-Ping-Pong) | 600 B | Kern | Puffer gegen Staus ohne Head-of-Line-Blockade + teilt auf 2 Ketten auf. |
| `bridge` | Förder-Brücke | Kreuzt N↔S und W↔O unabhängig, Lv. 1–3 (`0,50s → 0,30s → 0,15s`) | 50 B (Upgrades: 150 B / 400 B) | Kern | Bleibt günstig: löst Kreuzungs-Knoten auf kompakten `5×5`/`6×6`-Layouts. |
| `pavilion` | Cosy-Pavillon | Bufft 4 orthogonale Nachbarn (+20 % Tempo) | 35.000 B | Kern | Taktisches Mid/Late-Game-Puzzleteil: „Opfere 1 Feld, um 4 zu boosten.“ |

### 3.5 Verkaufsstellen
| ID | Name | Effekt & Platzierung | Kosten | Spielerischer Zweck |
| :--- | :--- | :--- | :---: | :--- |
| `market` | Marktstand | 100 % Wert auf alle Items; überall baubar | 45 B | Starter-Verkauf für Tag 1 und enge Innen-Layouts. |
| `cafe` | Cosy-Café | 100 % Basis + **+25 %** auf `berry` & `tart`; überall baubar | 7.500 B | Spezial-Abnehmer für die Back-Kette; belohnt gezieltes Routing. |
| `dock` | Export-Dock | 100 % Basis + **+35 %** auf alle Güter; **nur Küstenfelder** (Bestandsschutz) | 20.000 B | Zwingt Logistik an den Inselrand; Hauptziel für `tools`, `chip`, `bot`. |

---

## 4. Insel-Erweiterungsstufen (5 Stufen, je 4h Bauzeit ab Stufe 1)

| Stufe | Raster | Felder | Zuwachs | Kosten | Bauzeit | Erwartete Spielphase |
| :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| 0 | `5×5` | 25 | — | Start | — | **Early-Game:** Holz-Kette, erste Bäckerei, Experimentieren mit Nachbarschafts-Übergabe |
| 1 | `6×6` | 36 | +11 | 80.000 B | 4 h | **Tag 2–3:** Erzmine + Werkstatt-Kette (`tools`), erstes Export-Dock |
| 2 | `7×7` | 49 | +13 | 350.000 B | 4 h | **Mid-Game:** Quarz-Raffinerie + Chip-Fabrik (`chip`), Splitter-Logistik |
| 3 | `8×8` | 64 | +15 | 1.200.000 B | 4 h | **Mid/Late:** Parallele Ketten, Vorbereitung auf Bot-Manufaktur |
| 4 | `9×9` | 81 | +17 | 4.000.000 B | 4 h | **Late-Game:** Vollautomatisierte `Helper-Bot`-Produktion & Optimierung |

---

## 5. Technologie-Baum / Globale Upgrades (10 Upgrades)

| ID | Name | Effekt | Kosten | Phase | Zweck |
| :--- | :--- | :--- | :---: | :--- | :--- |
| `tech_oil` | Fließband-Öl | Förderbänder & Brücken 2× so schnell (auf allen Band-Leveln 1–3) | 1.500 B | Tag 1–2 | Beseitigt frühe Transport-Engpässe. |
| `tech_tools` | Scharfe Äxte & Bohrer | Alle Extraktoren +20 % Tempo | 10.000 B | Tag 2 | Erhöht Rohstoff-Durchsatz ohne mehr Felder zu verbrauchen. |
| `tech_trade` | Handelsgeschick | Alle Verkaufsstellen zahlen +15 % Bytes | 25.000 B | Tag 2–3 | Globaler Einkommens-Boost für die `6×6`-Sparphase. |
| `tech_logistics` | Insel-Logistik | Byte-Lager-Kapazität steigt von 10 auf 25 pro Ressourcentyp | 40.000 B | Mid | Größere Puffer für komplexe Splitter-Netze. |
| `tech_gastro` | Cosy-Rezeptbuch | `Cosy-Café` zahlt +45 % statt +25 % auf Beeren & Tarten | 65.000 B | Mid | Macht die Back-Kette auch im Mid-Game konkurrenzfähig. |
| `tech_double` | Doppel-Schicht | 15 % Chance auf doppelten Output bei Verarbeitung | 120.000 B | Mid | Spannender Effizienz-Sprung bei Stufe 1–3 Gebäuden. |
| `tech_recycle` | Null-Verlust-Umbau | Abriss erstattet immer **100 %** der Baukosten | 180.000 B | Mid | Belohnt Spieler im Mid-Game mit völlig freiem Um-Designen. |
| `tech_furnace` | Kompakt-Öfen | Schmelzofen, Sägewerk & Raffinerie +25 % Tempo | 300.000 B | Mid/Late | Entlastet Stufe-1-Flaschenhälse vor `7×7`/`8×8`. |
| `tech_export` | Übersee-Lizenz | `Export-Dock` zahlt +50 % statt +35 % Bonus | 600.000 B | Late | Belohnt konsequentes Küsten-Routing im Late-Game. |
| `tech_quantum` | Byte-Übertaktung | Chip-Fabrik & Bot-Manufaktur +25 % Tempo | 1.200.000 B | Late | Beschleunigt die langsamsten High-End-Gebäude. |

---

## 6. Aufträge / Bestellungen (15 Kampagnen-Aufträge + Endgame-Loop)

Aufträge laufen sequenziell/parallel in max. **2–3 aktiven Slots** und geben sofortige Byte-Boni.

### Early-Game (Tag 1–2, `5×5`)
1. **Erste Holzlieferung:** Verkaufe `25× Holz` → **+40 B**
2. **Sauberes Sägewerk:** Produziere `40× Bretter` → **+1.200 B**
3. **Gemütlich eingerichtet:** Verkaufe `25× Byte-Möbel` → **+3.500 B**
4. **Beeren-Saison:** Verkaufe `40× Cosy-Beeren` (oder Tarten) → **+2.500 B**
5. **Café-Eröffnung:** Verkaufe `25× Beeren-Tarte` → **+6.500 B**

### Mid-Game (`6×6` bis `7×7`)
6. **Kupfer-Fieber:** Produziere `60× Kupferbarren` → **+12.000 B**
7. **Handwerker-Stolz:** Verkaufe `40× Werkzeug-Set` → **+25.000 B**
8. **Hafen-Anbindung:** Verkaufe `60× beliebige Endprodukte` am `Export-Dock` → **+40.000 B**
9. **Quarz-Schürfer:** Produziere `100× Rohquarz` → **+30.000 B**
10. **Silizium-Zeitalter:** Produziere `70× Silizium-Wafer` → **+55.000 B**

### Late-Game (`7×7` bis `9×9`)
11. **Byte-Boom:** Exportiere `60× Byte-Chip` → **+110.000 B**
12. **Voll-Auslastung:** Verdiene `500.000 Bytes` durch Verkäufe (kumulativ ab Annahme) → **+150.000 B**
13. **Erster Helfer:** Produziere `15× Helper-Bot` → **+250.000 B**
14. **Bot-Flotte:** Exportiere `40× Helper-Bot` → **+550.000 B**
15. **Groß-Industrie:** Produziere `100× Byte-Chip` & `100× Werkzeug-Set` → **+900.000 B**

### Endgame-Loop (nach Auftrag 15, wiederholbar)
Zufällig rotierende Großaufträge:
- **Export-Welle:** Verkaufe `80× Byte-Chip` → **+200.000 B**
- **Café-Festival:** Verkaufe `120× Beeren-Tarte` → **+140.000 B**
- **Bot-Großbestellung:** Exportiere `35× Helper-Bot` → **+480.000 B**

---

## 7. Meilensteine / Achievements (14 Stück)

| ID | Name | Kategorie | Bedingung | Bonus / Badge |
| :--- | :--- | :--- | :--- | :--- |
| `ach_first_chain` | Insel-Gründer | Produktion | Erste 2-stufige Kette aktiv (Zwischenprodukt erzeugt) | +500 B & Badge |
| `ach_furniture` | Cosy-Heimwerker | Produktion | Erste `Byte-Möbel` verkauft | +1.200 B & Badge |
| `ach_bakery` | Meister-Bäcker | Produktion | 25× `Beeren-Tarte` produziert | +4.500 B & Badge |
| `ach_chip` | Chip-Pionier | Produktion | Ersten `Byte-Chip` produziert | +15.000 B & Badge |
| `ach_bot` | Bot-Meister | Produktion | Ersten `Helper-Bot` verkauft | +80.000 B & Badge |
| `ach_tight_fit` | Platz-Sparer | Logistik | 20 Felder gleichzeitig auf der Insel bebaut | +3.500 B & Badge |
| `ach_splitter` | Knoten-Löser | Logistik | 3× `Byte-Lager` gleichzeitig auf der Insel aktiv | +4.500 B & Badge |
| `ach_upgrade3` | Hochleistungs-Takt | Logistik | Erstes Gebäude auf **Level 3** aufgewertet | +15.000 B & Badge |
| `ach_expand_6` | Erste Expansion | Expansion | Insel auf `6×6` vergrößert | +18.000 B & Badge |
| `ach_expand_8` | Insel-Architekt | Expansion | Insel auf `8×8` vergrößert | +120.000 B & Badge |
| `ach_expand_9` | Insel-Metropole | Expansion | Insel auf `9×9` vergrößert | +400.000 B & Badge |
| `ach_tech_all` | Tech-Guru | Meisterschaft | Alle 10 globalen Byte-Tech-Upgrades freigeschaltet | +250.000 B & Badge |
| `ach_rich` | Byte-Millionär? Fast! | Meisterschaft | `5.000.000 Bytes` Gesamt-Einnahmen erreicht | +350.000 B & Badge |
| `ach_orders_15` | Zuverlässiger Lieferant | Meisterschaft | Alle 15 Kampagnen-Aufträge abgeschlossen | +500.000 B & Gold-Badge |

---

## 8. Content-Verifikations-Checkliste (Abnahme v1.6)

Wird nach Umsetzung der v1.6-Vorgaben in `games/byte-land/` durch `@content-operator` geprüft:
- [ ] **Starter-Garantie:** `120 B` Startkapital (`Holzfäller 35 B` + `Marktstand 45 B` + bis zu 4× `Förderband 10 B`) bei Start & Neustart
- [ ] Alle **19 Gebäude** mit den massiven v1.6-Baukosten (`600 B – 160.000 B`, außer Starter & Laufbänder) & Produktions-Upgrades **`6× / 25×`** umgesetzt
- [ ] **Insel-Erweiterungen** (`80.000 / 350.000 / 1.200.000 / 4.000.000 B`, je 4h) & **Tech-Upgrades** (`1.500 – 1.200.000 B`) aktualisiert
- [ ] **Auftrags-System** (15 v1.6-Kampagnen-Aufträge + 3 Endgame-Aufträge) & **14 Meilensteine** (inkl. `5.000.000 B` bei `ach_rich`) aktualisiert
- [ ] **15-Minuten-Null-Einkommen-Modal:** `lastIncomeAt` persistiert, bei 15 Min (`900.000 ms`) ohne Verdienst erscheint das Neustart-Modal (`Ja, neu starten` / `Nein, weiterspielen`)
