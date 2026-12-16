# Byte-Land — Style Guide („Byte-artiger Cosy Style“)

Dieses Dokument definiert die visuelle Sprache, Farbpalette, Typografie, Tile-/Insel-Optik, Sprite-Konzepte, Animationen und das UI-Layout für **Byte-Land** (`games/byte-land/`).

---

## 1. Design-Philosophie: Byte-artig + Cosy

**Byte-Land** verbindet den klaren, taktilen Charme von Pixel- und Voxel-Blöcken (**byte-artig**) mit einer warmen, entschleunigten Wohlfühl-Atmosphäre (**cosy**):

- **Knackige Blöcke, weiche Kanten:** Statt harter, greller Neon-Gitter oder reiner `#000000`-Outlines nutzen wir warme Dunkelbraun-Rahmen (`#3A2E2A` / `#5B4636`), leichte Pixel-Fasen (Highlights oben, Voxel-Tiefe unten) und `crispEdges`-Pixelgrafik.
- **Schwebende Mini-Welt:** Das 5×5-Spielfeld (später erweiterbar) ruht als greifbare, mehrschichtige Voxel-Insel in ruhigem, sonnigem Lagunenwasser.
- **Lebendige Mini-Fabrik ohne Stress:** Kleine Items wandern sichtbar von Gebäude zu Gebäude, Öfen puffen winzige Dampfwölkchen, Marktstände wippen beim Verkauf – alles begleitet von sanften Popups und optionalem, leisem Web-Audio.
- **Ruhiges HUD (kein Excel-Dashboard):** Keine endlosen Tabellen oder blinkenden Zahlenwände. Nur das Nötigste ist permanent sichtbar; Details erscheinen kontextbezogen in kompakten Kärtchen.

---

## 2. Farbpalette (Hex-Codes)

### 2.1 Himmel & Wasser (Hintergrund)
| Verwendung | Name | Hex-Code | Hinweis |
| :--- | :--- | :--- | :--- |
| Himmel oben | Soft Cloud | `#EBF6FA` | Sanfter Verlauf nach unten |
| Himmel unten / Horizont | Morning Sky | `#D4EEF7` | Trifft auf das Wasser |
| Wasser hell (Inselrand) | Cozy Sea | `#7EC4CF` | Ruhiges Lagunenblau |
| Wasser tief | Deep Lagoon | `#5CA7C6` | Hintergrund-Gradient unten |
| Wasser-Schaum / Reflexe | Sea Foam | `#F4FBFD` | Dezente Pixel-Wellen um die Insel |

### 2.2 Schwebende Byte-Insel & Terrain
| Verwendung | Name | Hex-Code | Hinweis |
| :--- | :--- | :--- | :--- |
| Gras-Tile A (hell) | Meadow Mint | `#9AD8A6` | Schachbrett-Muster für Grid-Lesbarkeit |
| Gras-Tile B (dunkel) | Sage Grass | `#88CA95` | Schachbrett-Muster für Grid-Lesbarkeit |
| Gras-Oberkante (Highlight) | Sunlit Sprout | `#B8E8BF` | 2–3px Pixel-Kante oben |
| Insel-Erde (Voxel-Front) | Terracotta Earth | `#C78B63` | Sichtbarer Blockrand unter dem Gras |
| Insel-Erde Schatten | Clay Shadow | `#9E6644` | Seitliche/untere Abstufung |
| Insel-Sockel tief | Deep Umber | `#754930` | Unterste Voxel-Kante |
| Wasser-Schatten unter Insel | Lagoon Shade | `rgba(45, 95, 118, 0.28)` | Sanfter Schlagschatten |

### 2.3 UI-Flächen & Typografie
| Verwendung | Name | Hex-Code | Hinweis |
| :--- | :--- | :--- | :--- |
| Panel / Card Hintergrund | Warm Cream | `#FFF9F0` | Hauptfarbe für HUD-Pills & Karten |
| Sekundäre Fläche / Slots | Soft Sand | `#F3E7D6` | Inactive Tabs, leere Slots |
| Panel-Border (innen) | Biscuit Border | `#D8C3A8` | Dezente Trennlinien |
| Panel-Border (Pixel-Rahmen) | Warm Umber | `#5B4636` | `2px` Rahmen + `0 3px 0 #5B4636` Pixel-Schatten |
| Text primär | Espresso Ink | `#3A2E2A` | Hoher Kontrast, trotzdem warm |
| Text sekundär | Muted Cocoa | `#7A6659` | Beschreibungen, Untertitel |

### 2.4 Materialien, Gebäude & Feedback-Akzente
| Verwendung | Name | Hex-Code |
| :--- | :--- | :--- |
| Holz / Sägewerk | Warm Timber | `#B87A4B` / Highlight `#D99B66` |
| Kupfer / Schmelze | Cozy Copper | `#D87A4A` / Glut `#FF7B54` |
| Stein / Erz / Mine | Pebble Slate | `#7B848C` / Highlight `#9BA4AC` |
| Byte-Tech / Quarz / Mint | Byte Mint | `#68C7B7` / Hell `#A3E4D7` |
| Gold / Coins / Markt | Warm Gold | `#F4B942` / Glanz `#FFE082` |
| Markt-Markise / Akzent | Coral Berry | `#E87A5D` |
| Status: OK / Bauen möglich | Meadow Green | `#58B368` |
| Status: Fehler / Abriss | Terracotta Red | `#E06D53` |

---

## 3. Typografie

Da Gamebox-Spiele direkt lokal ohne zwingende externe Abhängigkeiten laufen sollten, definieren wir robuste System-Fallbacks mit optionalem Pixel-Charakter:

- **Byte-/Display-Schrift (Titel, Zahlen, Coin-Counter, Badges):**
  ```css
  font-family: 'Silkscreen', 'Press Start 2P', ui-monospace, 'Cascadia Mono', 'Courier New', monospace;
  font-variant-numeric: tabular-nums;
  ```
  *Hinweis:* `tabular-nums` verhindert, dass sich der Coin-Zähler beim Hochzählen horizontal verschiebt.
- **UI-Leseschrift (Tooltips, Gebäude-Infos, Aufträge, Tutorial):**
  ```css
  font-family: 'Nunito', 'Quicksand', 'Segoe UI', system-ui, -apple-system, sans-serif;
  ```
- **Größen-Hierarchie:**
  - Spieltitel / Modal-Header: `20px–24px` (Display, bold)
  - HUD-Werte (Coins, Bytes/s): `16px–20px` (Display, `tabular-nums`)
  - Kartentitel / Buttons: `13px–14px` (UI-Font, bold `700`)
  - Fließtext / Tooltips: `12px–13px` (UI-Font, `500–600`)
  - Mini-Badges / Kosten-Pills: `11px` (Display/UI, bold)

---

## 4. Kachel- & Insel-Optik (5×5 Grid auf schwebender Byte-Insel)

### 4.1 Perspektive & Grundaufbau
- **2.5D Top-Down-Voxel-Look:** Das Raster ist ein klares, quadratisches Grid (keine schwer bedienbare Schräg-Isometrie), erhält aber durch einen **mehrstufigen Voxel-Insel-Sockel** (`14–18px` Terracotta-Erdkante unter der untersten Tile-Reihe + Pixel-Schatten im Wasser) echte räumliche Tiefe.
- **Insel-Schweben:** Die gesamte Insel-Plattform hat eine sehr sanfte, beruhigende Schwebe-Animation (`4s ease-in-out infinite`, ±3–4px vertikal), sofern `prefers-reduced-motion` nicht aktiv ist.
- **Dynamische Tile-Größe:** Das Grid passt sich automatisch an die Inselgröße an, damit die Insel immer vollständig ohne Scrollen ins Spielfeld passt:
  - `5×5`: ca. `72px–84px` pro Kachel
  - `6×6`: ca. `62px–70px` pro Kachel
  - `7×7`: ca. `54px–60px` pro Kachel
  - `9×9`: ca. `42px–48px` pro Kachel

### 4.2 Kachel-Zustände & Lesbarkeit
1. **Leeres Gras-Feld:**
   - Alternierendes Schachbrett (`#9AD8A6` / `#88CA95`) mit leichter Oberkanten-Fase.
   - Gelegentliche subtile Pixel-Deko (winzige 2×2-Blümchen oder Grashalme, rein dekorativ, ca. auf 20–30 % der leeren Felder).
2. **Tippen, Auswählen & Touch-Drag-Vorschau (kein Hover-Zwang!):**
   - **Kein Hover erforderlich:** Alle Infos, Vorschauen und Aktionen funktionieren rein durch Antippen oder Wischen (Touch-First). Auf Desktop funktioniert Hover zusätzlich als Bonus.
   - **Tippen auf leeres Feld:** Baut das aktuell gewählte Gebäude sofort in der aktiven Richtung (oder hebt Auswahl auf).
   - **Wischen/Ziehen (Swipe-to-Build) für Förderbänder:** Wenn `Förderband` aktiv ist und der Finger über mehrere Felder zieht, leuchten die überstrichenen Felder in warmem Gold (`#F4B942`) / Mint (`#68C7B7`) als **verbundener Pfad** mit Live-Richtungspfeilen auf, bevor beim Loslassen (oder direkt pro Feld) gebaut wird.
   - **Ketten-Highlight bei Auswahl:** Beim Antippen eines Gebäudes leuchten kompatible Nachbarfelder auf:
     - **Input-Verbindung:** Mint-Rahmen (`#68C7B7`)
     - **Output-Verbindung:** Gold-Rahmen (`#F4B942`)
     - **Ungültig / blockiert:** Sanftes Rot (`#E06D53`)
3. **Belegtes Feld:**
   - Gebäude steht auf einem kleinen, zum Typ passenden Fundament (Holzplanken, Steinplatte oder Sand-Basis).
   - Dezenter, immer lesbarer Richtungs-Indikator (kleiner Pixel-Pfeil am Ausgangsrand) für Gebäude mit Output-Richtung.
   - Bei aktivem Produktions-Stau (Output voll): kleines, sanft pulsierendes Amber-Symbol (`!`), niemals aggressiv blinkend.
4. **Erweiterungs-Vorschau (wenn Insel vergrößerbar):**
   - Optional um die Insel herum schwimmende, halbtransparente Pixel-Bojen oder gestrichelte Wasser-Umrisse bei Hover über den „Insel erweitern“-Button.

---

## 5. Gebäude-Visuals, Icons & Sprite-Konzept

### 5.1 Technische Empfehlung: Crisp Inline-SVG Pixel-Art
Für maximale Schärfe auf allen Bildschirmen (und null externe Bild-Ladefehler) sollten Gebäude, Items und Icons als **Inline-SVGs auf einem `16×16`- oder `24×24`-Pixelraster** mit `shape-rendering="crispEdges"` umgesetzt werden (alternativ pixelgenau auf HTML5 Canvas).
Vorteil von Inline-SVG: Einzelne Elemente (z.B. Schornstein, Sägeblatt, Markise, LED) lassen sich direkt per CSS animieren!

### 5.2 Visuelle Archetypen nach Kategorie
Jede Kategorie hat eine sofort erkennbare Silhouette und Farbfamilie:

1. **Abbau / Rohstoffe (Erdig & Organisch):**
   - *Holzfäller / Baumschule:* Kleine Holzhütte mit schrägem Dach + 1–2 Pixel-Tannen daneben.
   - *Steinbruch / Erz-Mine:* Grauer Felsen mit dunklem Stollenbogen, hölzernen Stützbalken und kleinem Erz-Glitzern.
   - *Quarz- / Byte-Grube:* Heller Sandstein-Krater mit leuchtenden Mint-Kristallspitzen (`#68C7B7`).
2. **Verarbeitung / Schmelze (Warm & Handwerklich):**
   - *Sägewerk:* Helles Holzdach, sichtbare kleine Kreissäge / Wasserrad-Optik (dreht sich beim Arbeiten).
   - *Schmelzofen:* Backstein-/Terracotta-Kuppel mit kleinem Schornstein und glühendem Ofenmaul (`#FF7B54`).
   - *Werkstatt / Schmiede:* Holz-Stein-Kombi mit kleinem Amboss oder Kupferdach.
3. **High-Tech / Byte-Veredelung (Mint & Kupfer):**
   - *Chip-Presse / Byte-Fabrik:* Kompakter Cream-Mint-Block mit Kupfer-Spulen und sanft pulsierender Status-LED (`#68C7B7`).
4. **Verkauf & Export (Einladend & Lebhaft):**
   - *Marktstand:* Gestreifte Stoff-Markise (`#FFF9F0` + `#E87A5D`), kleine Auslage davor, winziges wippendes Fähnchen.
   - *Byte-Shop / Export-Dock:* Goldener Akzent-Rahmen (`#F4B942`), kleines Kassen-/Terminal-Display oder Mini-Boot am Inselrand.
5. **Logistik / Förderbänder / Puffer:**
   - *Förderband (Auto-Verbindend & Upgradebar Lv. 1–3):* Siehe Abschnitt **5.4** für das vollständige Verbindungs- und Tier-System.
   - *Förder-Brücke:* Kreuzungsfreie Holz-/Kupfer-Überführung (`N↔S` und `W↔O` klar durch Über-/Unterführung getrennt).
   - *Lager-Puffer (Byte-Lager):* Kleine Holzkiste mit Füllstands-Balken (3–4 Pixel-Pips).

### 5.4 Auto-verbindende & upgradebare Förderbänder (Lv. 1–3)

Förderbänder dürfen nicht wie isolierte Einzelpfeile wirken, sondern verbinden sich **optisch und logisch nahtlos** über Kachelgrenzen hinweg (`16×16` SVG bis ganz an den Tile-Rand gezeichnet, sodass benachbarte Segmente lückenlos anschließen):

1. **Verbindungs-Formen (Auto-Tiling nach Nachbar-Eingängen & Output-Richtung):**
   - **Gerade (`straight`):** Durchgehendes Band von gegenüberliegendem Eingang zu Ausgang.
   - **90°-Kurve (`corner-left` / `corner-right`):** Saubere abgerundete/abgeschrägte Pixel-Ecke, wenn genau ein seitlicher Nachbar (Band oder Gebäude-Output) einleitet und der Ausgang 90° abbiegt.
   - **T-Einmündung (`t-junction`):** Hauptband + seitlich einmündender Arm mit kleinem Pixel-Übergang, wenn zwei Eingänge zusammenlaufen.
   - **Kreuz-Einmündung (`cross`):** Wenn aus drei Seiten angeliefert wird.
   - **Gebäude-Ports:** Gebäude-Ein- und Ausgänge docken optisch direkt an die Band-Schiene an (kleiner `2px` Holz-/Kupfer-Steg am Tile-Rand).

2. **Tier-Visuals für Förderband Lv. 1 / Lv. 2 / Lv. 3:**
   | Stufe | Material & Schiene | Band-Farbe & Chevrons | Animations- & Badge-Optik |
   | :--- | :--- | :--- | :--- |
   | **Lv. 1** (Standard) | Warm Timber (`#B87A4B`) | Soft Sand (`#D8C3A8`), dunkle Chevrons (`#5B4636`) | Ruhiges Tempo, kein Level-Pip (oder `Lv1` dezent) |
   | **Lv. 2** (Kupfer-Mint) | Cozy Copper (`#D87A4A`) | Mint-Gleitband (`#A3E4D7`), leuchtende Chevrons (`#3A8E80`) | ~1,6× schnellere Chevron-Animation + kleines `Lv2`-Badge (`#68C7B7`) |
   | **Lv. 3** (Gold-Turbo) | Espresso Umber (`#5B4636`) + Gold-Rand (`#F4B942`) | Gold-Byteband (`#FFE082`), Doppel-Chevrons (`#E87A5D` / `#FFF9F0`) | ~2,5× schnelle Chevron-Animation, sanfter Pixel-Glanz + `Lv3`-Gold-Badge |

*Hinweis:* Auch bei `Förder-Brücke` zeigen `Lv2`/`Lv3`-Badges (Mint/Gold) und eine leicht aufgehellte Brückenschiene die Ausbaustufe klar an.

### 5.3 Sichtbare Ressourcen-Items auf Förderbändern & Brücken
Gegenstände auf `Förderband` (`item`) und `Förder-Brücke` (`nsItem`, `ewItem`) sind **dauerhaft sichtbar** und gleiten entsprechend ihrem Transport-Fortschritt (`prog / cycle`) über die Schiene:

- **Größe (Responsive für 5×5 bis 9×9 Mobile/Desktop):**
  `clamp(11px, 26% der Tile-Größe, 16px)` (immer gut lesbar ohne die Schiene zu verdecken).
- **Cosy-Pixel-Chip-Optik:**
  - Quadratischer/leicht abgerundeter Pixel-Block (`border: 2px solid #3A2E2A`, `border-radius: 3px`, `box-shadow: inset 2px 2px 0 <accent>, 0 2px 0 rgba(58, 46, 42, 0.35)`).
  - **Unterscheidbarkeit:** Rohstoffe & Zwischenprodukte nutzen ihre Materialfarbe + Accent-Highlight; Endprodukte (`furniture`, `tart`, `tools`, `chip`, `bot`) erhalten zusätzlich einen kleinen hellen Pixel-Kern/Glanzpunkt (`4×4px` in `#FFF9F0` bzw. `#FFE082`), damit veredelte Waren sofort von Rohstoffen unterscheidbar sind.
- **Position & Bewegung:**
  - **Förderband:** Wandert entlang der aktuellen Band-Richtung (`dir`) von der Eingangs- zur Ausgangsseite (z.B. `-30%` bis `+30%` um die Kachelmitte, interpoliert über `prog / cycle`). Bei Stau (`jammed`) ruht das Item gut sichtbar am Ausgangsende (`+24%`).
  - **Förder-Brücke:** `nsItem` fährt auf der oberen N↔S-Spur (höherer `z-index`), `ewItem` fährt auf der unteren W↔O-Spur — beide können gleichzeitig sichtbar kreuzen.

---

## 6. Cozy Animations-, Partikel- & Audio-Vorgaben

### 6.1 Mikro-Animationen (CSS / JS)
- **Bau-Pop:** Beim Platzieren `scale(0.65) -> scale(1.08) -> scale(1)` in `220ms cubic-bezier(0.34, 1.56, 0.64, 1)`.
- **Takt-Squish:** Wenn ein Gebäude einen Zyklus abschließt, kurzes `scale(1.04, 0.95) -> scale(1, 1)` (`160ms`).
- **Rauch & Funken:** Schmelzöfen lassen alle ~1.5s 1–2 kleine `4×4px` Cream-Pixel (`#FFF9F0`, `opacity: 0.7 -> 0`) nach oben driften.
- **Winkender Verkauf:** Marktstände lassen bei Verkauf ihre Markise/Flagge kurz wippen und spawnen ein schwebendes Popup.
- **Floating Popups:** `+5`, `+18` (mit winzigem Coin-/Byte-Icon) driften `22px` nach oben und blenden in `850ms` aus.

### 6.2 Optionales Web-Audio-Feedback (abschaltbar)
- Standardmäßig dezent und über einen Button in der Top-Leiste sofort stummschaltbar (Zustand in `localStorage` merken).
- Synthetisiert über Web Audio API (keine MP3-Dateien nötig, extrem geringe Lautstärke `gain <= 0.08`):
  - **Bauen:** Warmer Holz-Plopp (`triangle`, kurzer Pitch-Drop).
  - **Drehen / UI-Klick:** Sanftes Holz-Ticken.
  - **Verkauf:** Weicher Doppel-Chime (`sine`, Quinte aufwärts).
  - **Insel erweitern / Meilenstein:** Kurzer freundlicher 3-Ton-Arpeggio.

---

## 7. UI-Layout-Vorgaben (Mobile / Tablet & Touch-First)

Das gesamte Spiel nutzt `100dvh` ohne Seiten-Scrollen (`touch-action: none` auf dem Spielfeld-Grid beim Band-Ziehen, damit der Browser beim Wischen nicht scrollt). **Alle interaktiven Buttons, Tabs und Aktionsflächen haben mindestens `44×44px` Touch-Target** (besser `48px` im Bau-Dock und Inspektor).

### 7.1 Portrait- & Landscape-Anpassung
- **Portrait (Smartphone hochkant, primär Einhand-/Daumen-Bedienung):**
  - **Oben (Kompakte Top-HUD, max. 52–56px):** Links `5×5` + Expand-Badge, Mitte `💰 Bytes (+/s)` + `🐚 +5B`-Button, Rechts nur die wichtigsten Icon-Buttons (`📜`, `🏆`, `🔊`, `?`) mit min. `44×44px` Tippfläche.
  - **Mitte (Insel-Bühne):** Die schwebende Insel füllt die verfügbare Breite/Höhe optimal aus (`tile-size` dynamisch per `ResizeObserver`/Viewport berechnet, damit 5×5 bis 9×9 immer komplett sichtbar bleibt).
  - **Unten (Daumen-freundliches Bau-Dock):**
    - Große, leicht erreichbare Kategorie-Tabs (`Abbau`, `Verarbeitung`, `Verkauf`, `Logistik`), direkt daneben gut sichtbare Touch-Buttons: **Drehen (`↻`)**, **Abriss (`🗑`)** und **Abbrechen (`✕`)**.
    - Horizontal scrollbare Baukarten (`scroll-snap-type: x proximity`, Touch-freundliche `min-height: 54px`).
- **Tablet & Desktop / Landscape:**
  - Insel zentriert; auf breiteren Screens (`>= 900px`) kann der **Inspektor** rechts schwebend erscheinen, auf schmalen Screens öffnet er als **kompaktes Bottom-Sheet** direkt über dem Bau-Dock (mit klarem Schließen-Griff/Button).

### 7.2 Bottom-Sheets & Drawer (statt winziger Desktop-Popups)
- **Inspektor (Bottom-Sheet auf Mobile / Side-Card auf Tablet+):**
  - Zeigt Gebäude-Icon, Name, Level, Status (Input/Output/Tempo) und **große `44–48px`-Touch-Buttons** für `Upgrade`, `↻ Drehen` und `🗑 Abriss` (mit sichtbarer Rückerstattung).
- **Aufträge, Byte-Tech, Meilensteine, Hilfe & Insel-Ausbau:**
  - Öffnen als sauberes **Bottom-Sheet / Modal-Drawer** (`border-radius: 16px 16px 0 0` auf Mobile) mit großem `✕`-Button (`44×44px`), bequemen `48px`-Listenzeilen und klarer Touch-Scrollbarkeit.

### 7.3 Pixel-Card-Styling
- Alle UI-Karten nutzen `background: #FFF9F0`, `border: 2px solid #5B4636`, `border-radius: 10px` (weiches Pixel-Gefühl) und `box-shadow: 0 3px 0 #5B4636` (taktile Button-Tiefe).

---

## 8. Checkliste für die Abnahme (Style Review)

Bei der späteren Überprüfung von `games/byte-land/` prüft `@style-designer` insbesondere:
- [ ] Warme, gemütliche Farbpalette eingehalten (kein kaltes Neon/Schwarz-Grau-Dashboard).
- [ ] Schwebende 5×5-Insel mit Voxel-Tiefe im Wasser/Himmel deutlich erkennbar.
- [ ] **Touch-First & Mobile/Tablet:** `100dvh` ohne Seiten-Scrollen, alle Buttons/Tabs ≥ `44px`, Bottom-Sheet-Inspektor/Modals auf Mobile, kein Hover-Zwang.
- [ ] **Auto-verbindende & upgradebare Laufbänder:** Gerade, Kurven & T-Einmündungen schließen nahtlos an Nachbarn/Gebäude an; Lv. 1 / Lv. 2 / Lv. 3 sind visuell sofort unterscheidbar.
- [ ] Alle Gebäude haben eigene, klar unterscheidbare Pixel-/Voxel-Visuals und Richtungsanzeigen.
- [ ] Sichtbarer Ressourcenfluss (animierte Items/Partikel) + Bau-/Verkaufs-Popups vorhanden.
- [ ] Ruhiges, aufgeräumtes HUD ohne Überladung; Sound-Toggle funktioniert.
