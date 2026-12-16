# Byte-Land — Game Design Document (GDD)

> ## Stand 2.0 (gilt vor allem, was weiter unten steht)
> Alle Zahlen stehen ab jetzt nur noch in den Datentabellen am Anfang von `game.js`
> (`RESOURCES`, `BUILDINGS`, `EXPANSIONS`, `TECHS`, `GOALS`). Die Abschnitte unten beschreiben 1.x
> und bleiben als Hintergrund stehen; Preise, Taktzeiten, Aufträge und Bauzeiten darin sind überholt.
>
> - **Spielfluss:** 19 Ziele nacheinander. Jedes schließt sich selbst ab, zahlt Bytes und schaltet oft neue Gebäude frei.
> - **Tempo:** Erste Fabrik nach unter 1 Minute, jede weitere Kette nach wenigen Minuten. Der Testbot braucht für alle Ziele gut 1 Stunde, Menschen eher 2 bis 3.
> - **Anschubsen:** Antippen bringt einen Produzenten 20 % eines Takts voran (40 % mit „Flinke Hände“).
> - **Byte-Rausch:** Leiste füllt sich beim Verkaufen und Anschubsen, dann 15 Sekunden dreifaches Tempo.
> - **Eilaufträge:** ab Ziel 7, 60 Sekunden, knapp über der normalen Leistung, ohne Strafe.
> - **Treibgut:** Kisten treiben vorbei und bringen etwa 30 Sekunden Einkommen.
> - **Abriss:** immer volle Rückzahlung. Gleiche Produktionsgebäude werden je Stück 15 % teurer.
> - **Offline:** 10 Minuten voll, danach halb, höchstens 8 Stunden.
> - **Neue Insel:** ab 8×8. Sterne = √(verdiente Bytes / 250.000), je Stern dauerhaft +10 % Verkaufspreis.
> - **Spielstand:** gleicher Schlüssel wie 1.x, alte Stände werden beim Laden übernommen.

**Version:** 1.6 (Massive Gebäudekosten & 6×/25× Upgrades + 15-Minuten-Null-Einkommen-Neustart-Abfrage)  
**Plattform:** Web (Gamebox — Vanilla HTML/CSS/JS, **Mobile & Tablet Touch-First**, Desktop-kompatibel)  
**Genre:** Cosy Island Factory / Idle-Strategie-Puzzle  
**Sprache:** Deutsch  
**Begleitdokumente:** `STYLE_GUIDE.md` (Optik & Touch-UI), `CONTENT_CATALOG.md` (vollständiger Content-Katalog)

---

## 1. High Concept & Vision

**Byte-Land** ist ein gemütliches („cosy“) Insel-Aufbau- und Produktionsketten-Spiel im Pixel-/Voxel-Byte-Look.  
Der Spieler startet auf einer kleinen, schwebenden **5×5-Insel** (25 Felder) mit begrenztem Platz und baut dort schrittweise eine verzweigte Industrie auf: Rohstoffe abbauen, veredeln, kombinieren und über Verkaufsstellen in **Bytes** (Währung) umwandeln.

Der taktische Reiz entsteht durch die **knappe Inselfläche**: Statt endlos Basisgebäude zu spammen, muss der Spieler Ausgänge klug ausrichten, Produktionsketten verdichten und später seine Insel Stück für Stück bis auf **9×9 Felder** vergrößern.

---

## 2. Kern-Loop (Core Gameplay Loop)

1. **Tippen & Wischen (Touch-First):** Gebäude auf dem 5×5-Inselraster per Tipp platzieren oder mit einem Fingerzug (**Drag-to-Belt**) zusammenhängende Förderband-Linien direkt über die Felder ziehen.
2. **Vernetzen:** Rohstoffe fließen automatisch an angrenzende Abnehmer oder über selbstverbindende, upgradebare Förderbänder, Förder-Brücken und Byte-Lager weiter.
3. **Veredeln & Verkaufen:** Verarbeitete Güter (z.B. Bretter, Möbel, Kupferbarren, Byte-Chips, Beeren-Tarten) erreichen Verkaufsstellen und generieren **Bytes**.
4. **Optimieren & Erfüllen:** Engpässe erkennen, Gebäude upgraden oder mit dem Cosy-Pavillon boosten, laufende **Aufträge** abschließen und **Byte-Tech-Upgrades** freischalten.
5. **Expandieren:** Mit angesparten Bytes die Insel erweitern (`5×5 → 6×6 → 7×7 → 8×8 → 9×9`), um Platz für komplexe, hochprofitable Late-Game-Ketten zu schaffen.

---

## 3. Insel-Mechanik & Logistik auf dem Raster

### 3.1 Das Start-Raster (5×5 = 25 Felder)
- **Alle 25 Felder sind bebaubar** (kein fester Spawn-Zwang, der Ketten blockiert).
- **Terrain-Boni (leichte Spezialisierung):** Auf der Startinsel gibt es vereinzelt markierte Bonus-Felder (je 2× Waldlichtung, 2× Erzader, 2× Quarzsand, 1× fruchtbare Wiese). Jeder Extraktor funktioniert auf *jedem* Feld, arbeitet auf einem passenden Bonus-Feld aber **+25 % schneller**.
- **Randfelder (Küste) & Bestandsschutz:** Die äußersten Felder des aktuellen Inselrandes zählen als Küstenfelder. Ein neues **Export-Dock** darf nur auf aktuellen Küstenfeldern gebaut werden. Wird ein bestehendes Export-Dock durch eine spätere Insel-Erweiterung zu einem Innenfeld, genießt es **Bestandsschutz** (bleibt als „Fracht-Terminal“ voll aktiv, bis es freiwillig abgerissen wird).

### 3.2 Logistik & Ressourcenfluss
Um auf einem kleinen 5×5-Raster taktisch spannend und zugleich komfortabel zu sein, nutzt Byte-Land ein **hybrides Fluss-System**:

1. **Ausgangsrichtung (N / O / S / W):**
   - Jedes Produktions- und Logistikgebäude hat genau eine Ausgangsrichtung (bei Platzierung wählbar oder automatisch ausgerichtet, danach jederzeit **kostenlos** per Touch-Button „Drehen“ — oder optional Taste `R` am Desktop — drehbar).
2. **Direkte Nachbarschafts-Übergabe:**
   - Zeigt der Ausgang von Gebäude A direkt auf ein angrenzendes Gebäude B, das den Output als Input akzeptiert (oder auf ein Lager/eine Verkaufsstelle), wird das Item **ohne Förderband** direkt übergeben.
   - Das verhindert, dass auf 5×5 die Hälfte der Insel nur aus Bändern besteht.
3. **Selbstverbindendes & upgradebares Förderband (`Conveyor`):**
   - **Auto-Verbindung (Logik & Optik):** Nimmt Items von **allen 3 Nicht-Ausgangs-Seiten** (Hinten, Links, Rechts) an und gibt sie in seine Ausgangsrichtung weiter. Dadurch entstehen automatisch **Geraden, 90°-Kurven und T-Zusammenführungen**, die sich nahtlos an benachbarte Bänder sowie Gebäude-Ein- und Ausgänge anschließen.
   - **Intelligente Ausrichtung beim Verlegen:** Beim Tippen neben ein bestehendes Band oder einen Gebäude-Ausgang/-Eingang übernimmt das neue Band automatisch die sinnvolle Flussrichtung. Beim **Wischen/Ziehen (Drag-to-Belt)** wird die gesamte gezogene Linie fortlaufend ausgerichtet (das Vorgänger-Band zeigt jeweils auf das nächste gezogene Feld, das Endstück auf ein angrenzendes kompatibles Ziel).
   - **Upgradebar (Lv. 1 → Lv. 2 → Lv. 3):** Geschwindigkeit steigt von **0,50 s/Feld** (Lv. 1) über **0,30 s/Feld** (Lv. 2) auf **0,15 s/Feld** (Lv. 3), um Engpässe auf Hauptachsen zu lösen.
4. **Förder-Brücke (`Bridge`):**
   - Ermöglicht das **kreuzungsfreie Überqueren** zweier unabhängiger Linien (Nord↔Süd über Ost↔West), ohne dass sich Items vermischen. Ebenfalls auf **Lv. 1 → Lv. 2 → Lv. 3** (`0,50 s → 0,30 s → 0,15 s/Feld`) upgradebar.
5. **Byte-Lager / Splitter (`Buffer & Splitter`):**
   - Speichert Items **getrennt nach Ressourcentyp** (max. **10 Items pro Typ**, steigerbar auf **25 pro Typ** durch Tech *Insel-Logistik*) — dadurch gibt es **keine Head-of-Line-Blockade**, falls ein einzelner Typ vollläuft.
   - Nimmt von allen Seiten an und verteilt per **Round-Robin** an angrenzende **kompatible Verarbeitungsgebäude** (sofern dort Input-Platz frei ist).
   - **Anti-Ping-Pong- & Schutz-Regel:** An ein angrenzendes `Förderband`, eine `Förder-Brücke`, eine `Verkaufsstelle` oder ein zweites `Byte-Lager` gibt das Lager **nur dann** aus, wenn seine **Ausgangsrichtung** explizit auf dieses Zielfeld zeigt. So werden weder Zwischenprodukte versehentlich abverkauft noch Items zwischen zwei Lagern hin- und hergeschoben.
6. **Lokaler Gebäude-Puffer:**
   - Jedes verarbeitende Gebäude hat einen kleinen Eingangspuffer (max. **4 Items pro Zutat**) und einen Ausgangspuffer (max. **3 Items**). Ist der Ausgang voll, pausiert die Produktion sauber ohne Item-Verlust (visuell durch ein kleines „Stau“-Icon erkennbar).

### 3.3 Mobile- & Tablet-Steuerung (Touch-First, ohne Tastatur & Hover)
Byte-Land ist von Grund auf für **Einhand-/Daumen-Bedienung auf Smartphones & Tablets** (Portrait & Landscape, `100dvh` ohne Seiten-Scrollen) ausgelegt:
- **Keine Tastatur-Pflicht, kein Hover-only:** Alle Informationen, Bauvorschauen und Aktionen funktionieren rein per Touch (Desktop-Shortcuts wie `R` oder Mausrad sind nur optionale Extras).
- **Daumen-freundliche Bottom-Bar:** Unten liegt das Bau-Menü (Kategorien + Gebäude-Pills) inkl. schnellem **Richtungs-Umschalter („Drehen ↻“)** für das aktuell gewählte Bauwerk und dem Notfall-Button **„Strandgut“**.
- **Tippen zum Bauen / Auswählen:**
  - *Bau-Modus aktiv + leeres Feld antippen:* Platziert das Gebäude (bei Förderbändern mit automatischer Anschluss-Ausrichtung).
  - *Bestehendes Feld antippen:* Öffnet ein kompaktes **Bottom-Sheet / Kontext-Menü** mit großen Touch-Buttons (mind. 44–48 px) für **Drehen ↻**, **Upgrade ⬆**, **Abreißen 🗑** sowie Puffer- & Fluss-Anzeige. Ein zweiter Tipp auf „Drehen“ oder ein schneller Toggle im Kontext-Menü dreht sofort ohne Umwege.
- **Wischen/Ziehen über Felder (Drag-to-Belt):**
  - Ist `Förderband` (oder der spezielle **Band-Ziehen-Modus**) gewählt, verhindert `touch-action: none` auf dem Insel-Grid das Browser-Scrollen.
  - Der Spieler zieht den Finger einfach über mehrere Felder hinweg: Auf jedem überstrichenen leeren Feld wird automatisch ein `Förderband` platziert und seine Ausgangsrichtung (und die des Vorgängers) nahtlos entlang der Ziehrichtung ausgerichtet.
  - Optionales **Drag-to-Demolish**: Im Abriss-Modus kann man ebenfalls per Fingerzug mehrere unerwünschte Felder/Bänder am Stück entfernen.
- **Kompakter Top-HUD & Drawer:** Oben stehen nur Bytes, Bytes/s, Inselgröße und Buttons für **Aufträge**, **Byte-Tech**, **Meilensteine** & **Insel-Ausbau** (öffnen jeweils als wisch-/schließbares Bottom-Sheet).

---

## 4. Ressourcen-Übersicht

| Kategorie | Ressource | Herkunft | Basis-Verkaufswert |
| :--- | :--- | :--- | :---: |
| **Rohstoff** | Holz | Holzfäller | 1 Byte |
| **Rohstoff** | Roherz | Erzmine | 2 Bytes |
| **Rohstoff** | Rohquarz | Quarz-Grube | 2 Bytes |
| **Rohstoff** | Cosy-Beeren | Beeren-Garten | 2 Bytes |
| **Zwischenprodukt** | Bretter | Sägewerk | 6 Bytes |
| **Zwischenprodukt** | Kupferbarren | Schmelzofen | 10 Bytes |
| **Zwischenprodukt** | Silizium-Wafer | Quarz-Raffinerie | 14 Bytes |
| **Endprodukt** | Byte-Möbel | Schreinerei | 28 Bytes |
| **Endprodukt** | Beeren-Tarte | Bäckerei | 24 Bytes |
| **Endprodukt** | Werkzeug-Set | Werkstatt | 45 Bytes |
| **Endprodukt** | Byte-Chip | Chip-Fabrik | 75 Bytes |
| **High-End** | Helper-Bot | Bot-Manufaktur | 260 Bytes |

*(Hinweis: Rohstoffe und Zwischenprodukte können im Notfall oder Early-Game direkt verkauft werden, aber Veredelung steigert den Wert pro Sekunde und pro Feld massiv.)*

---

## 5. Gebäude-Kategorien & Werte

### 5.1 Abbau (Extraktoren)
| Gebäude | Produziert | Taktzeit | Baukosten | Besonderheit |
| :--- | :--- | :---: | :---: | :--- |
| **Holzfäller** | 1× Holz | 8,0 s | 35 Bytes | Starter-Gebäude (+25 % Tempo auf Waldlichtung) |
| **Erzmine** | 1× Roherz | 10,0 s | 4.500 Bytes | +25 % Tempo auf Erzader |
| **Quarz-Grube** | 1× Rohquarz | 12,0 s | 14.000 Bytes | +25 % Tempo auf Quarzsand |
| **Beeren-Garten** | 1× Cosy-Beeren | 9,0 s | 5.500 Bytes | +25 % Tempo auf fruchtbarer Wiese |

### 5.2 Schmelzen & Raffinerie (Stufe 1)
| Gebäude | Rezept (Input → Output) | Taktzeit | Baukosten |
| :--- | :--- | :---: | :---: |
| **Sägewerk** | 2× Holz → 1× Bretter | 8,0 s | 3.500 Bytes |
| **Schmelzofen** | 2× Roherz → 1× Kupferbarren | 10,0 s | 11.000 Bytes |
| **Quarz-Raffinerie** | 2× Rohquarz → 1× Silizium-Wafer | 12,0 s | 28.000 Bytes |

### 5.3 Verarbeitung & Manufaktur (Stufe 2 & 3)
| Gebäude | Rezept (Input → Output) | Taktzeit | Baukosten |
| :--- | :--- | :---: | :---: |
| **Schreinerei** | 2× Bretter → 1× Byte-Möbel | 16,0 s | 8.500 Bytes |
| **Bäckerei** | 2× Cosy-Beeren + 1× Holz → 1× Beeren-Tarte | 18,0 s | 10.500 Bytes |
| **Werkstatt** | 1× Kupferbarren + 1× Bretter → 1× Werkzeug-Set | 14,0 s | 24.000 Bytes |
| **Chip-Fabrik** | 1× Silizium-Wafer + 1× Kupferbarren → 1× Byte-Chip | 16,0 s | 55.000 Bytes |
| **Bot-Manufaktur** | 1× Byte-Chip + 1× Werkzeug-Set → 1× Helper-Bot | 24,0 s | 160.000 Bytes |

### 5.4 Logistik & Support
| Gebäude | Funktion | Baukosten | Upgrade-Stufen |
| :--- | :--- | :---: | :--- |
| **Förderband** | Selbstverbindendes Band (Gerade/Kurve/T-Stück), Lv. 1: 0,50 s/Feld | 10 Bytes | Lv. 2 (`40 B`): 0,30 s/Feld · Lv. 3 (`120 B`): 0,15 s/Feld |
| **Förder-Brücke** | Kreuzt N↔S und W↔O unabhängig ohne Vermischung, Lv. 1: 0,50 s/Feld | 50 Bytes | Lv. 2 (`150 B`): 0,30 s/Feld · Lv. 3 (`400 B`): 0,15 s/Feld |
| **Byte-Lager** | Puffer (10 pro Typ) & Round-Robin-Splitter (mit Anti-Ping-Pong-Regel) | 600 Bytes | — (Kapazität über Tech *Insel-Logistik* steigerbar) |
| **Cosy-Pavillon** | Support-Gebäude: beschleunigt alle 4 orthogonalen Nachbargebäude um **+20 %** | 35.000 Bytes | — |

### 5.5 Verkaufsstellen
| Gebäude | Funktion & Bonus | Baukosten |
| :--- | :--- | :---: |
| **Marktstand** | Verkauft jedes ankommende Item sofort zu 100 % Verkaufswert (Starter-Verkauf) | 45 Bytes |
| **Cosy-Café** | Verkauft alle Items, zahlt aber **+25 %** auf Cosy-Beeren & Beeren-Tarten | 7.500 Bytes |
| **Export-Dock** | Nur auf **Küstenfeldern** baubar (Bestandsschutz bei Expansion); zahlt **+35 %** auf alle Güter | 20.000 Bytes |

---

## 6. Verzweigte Produktionsketten

Um echte Industrie-Entscheidungen zu erzeugen, greifen die 4 Hauptketten (plus 1 Late-Game-Krönung) ineinander:

1. **Holz- & Möbel-Kette (Startkette):**  
   `Holzfäller` → `Sägewerk (Bretter)` → `Schreinerei (Byte-Möbel)` → `Marktstand`
2. **Cosy-Back-Kette (Frühe Verzweigung):**  
   `Beeren-Garten` + `Holzfäller (Holz)` → `Bäckerei (Beeren-Tarte)` → `Cosy-Café`
3. **Metall- & Werkzeug-Kette (Cross-Chain mit Holz):**  
   `Erzmine` → `Schmelzofen (Kupferbarren)` + `Sägewerk (Bretter)` → `Werkstatt (Werkzeug-Set)` → `Export-Dock`
4. **Quarz- & Chip-Kette (Cross-Chain mit Kupfer):**  
   `Quarz-Grube` → `Quarz-Raffinerie (Silizium-Wafer)` + `Schmelzofen (Kupferbarren)` → `Chip-Fabrik (Byte-Chip)` → `Export-Dock`
5. **High-End Bot-Kette (Late-Game Fusion):**  
   `Werkstatt (Werkzeug-Set)` + `Chip-Fabrik (Byte-Chip)` → `Bot-Manufaktur (Helper-Bot)` → `Export-Dock`

---

## 7. Wirtschafts-Balancing & Anti-Softlock-Schutz

### 7.1 Startwerte, Effizienz-Kurve & Daily-Idle-Nacht-Mathe
- **Startkapital (Starter-Garantie):** `120 Bytes`
- **Erster funktionaler Loop (Tag 1):** `Holzfäller` (35 B) + `Marktstand` (45 B) = **80 Bytes** (plus **40 B** Reserve für bis zu 4× `Förderband` à 10 B). Damit ist beim allerersten Start (und nach jedem Neustart) garantiert genug Geld für die erste Produktionslinie vorhanden.
- **Warum komplexe Ketten immer besser sind als Basis-Spam (auf Basis-Feldern ohne Tech):**
  - *Rohstoff-Spam (Holz):* 1× Holzfäller (`8,0 s`) + 1× Marktstand (2 Felder) → `0,125 × 1 B = 0,125 B/s` (**0,06 B/s pro Feld**).
  - *Rohstoff-Spam (Quarz-Cluster):* 4× Quarz-Grube (`12,0 s`) um 1× Marktstand (5 Felder) → `4 × 0,0833 × 2 B = 0,667 B/s` (**0,13 B/s pro Feld**).
  - *Veredelt (Byte-Möbel):* 2× Holzfäller + 1× Sägewerk (`8,0 s`) + 1× Schreinerei (`16,0 s` → `0,0625/s`) + 1× Marktstand (5 Felder) → `0,0625 × 28 B = 1,75 B/s` (**0,35 B/s pro Feld**).
  - *Veredelt (Beeren-Tarte am Cosy-Café):* 1× Beeren-Garten + 1× Holzfäller + 1× Bäckerei (`18,0 s` → `0,0556/s`) + 1× Cosy-Café (`+25 %`) (4 Felder) → `0,0556 × 24 B × 1,25 = 1,67 B/s` (**0,42 B/s pro Feld**).
  - *Cross-Chain (Werkzeug-Set am Export-Dock):* 2× Erzmine + 1× Schmelzofen + 1× Holzfäller + 1× Sägewerk + 1× Werkstatt (`14,0 s` → `0,0714/s`) + 1× Export-Dock (`+35 %`) (7 Felder) → `0,0714 × 45 B × 1,35 = 4,34 B/s` (**0,62 B/s pro Feld**).
  - *Cross-Chain (Byte-Chip am Export-Dock):* 2× Quarz-Grube + 1× Raffinerie + 2× Erzmine + 1× Schmelzofen + 1× Chip-Fabrik (`16,0 s` → `0,0625/s`) + 1× Export-Dock (8 Felder) → `0,0625 × 75 B × 1,35 = 6,33 B/s` (**0,79 B/s pro Feld**).
  - *High-End (Helper-Bot am Export-Dock):* Volle Fusion liefert **> 1,10 B/s pro Feld**.
- **Ziel-Mathe (Daily-Idle über mehrere Tage & Nächte, 100 % Offline-Effizienz):**
  - *Nacht 1 (2–3× Holzfäller → Markt, ~0,25–0,38 B/s):* ~**8.100 – 12.150 B** in 9h → reicht für `Sägewerk` (`3.500 B`) + `Schreinerei` (`8.500 B`) oder `Erzmine` (`4.500 B`) + Ausbau.
  - *Nacht 2–3 (Möbel + Erz/Kupfer, ~2,5–5 B/s):* ~**81.000 – 162.000 B** pro Nacht → finanziert `6×6`-Ausbau (`80.000 B`) sowie `Schmelzofen` (`11.000 B`) / `Werkstatt` (`24.000 B`) / `Export-Dock` (`20.000 B`).
  - *Late-Game (Chip & Bot-Linien):* ~**300.000 – 2.000.000+ B** pro Nacht → für `7×7–9×9`, `Chip-Fabrik` (`55.000 B`), `Bot-Manufaktur` (`160.000 B`) und `6× / 25×` Upgrades.

### 7.2 Anti-Softlock-Regeln
1. **Abriss-Rückerstattung:**
   - Abriss innerhalb von **10 Sekunden** nach Bau: **100 % Rückerstattung**.
   - Regulärer Abriss danach: **75 % Rückerstattung** (aufgerundet) — mit Tech *Null-Verlust-Umbau* dauerhaft **100 %**.
   - Gebäude drehen: **Immer 0 Bytes**.
2. **Notfall-Aktion („Strandgut sammeln“):**
   - Ein jederzeit verfügbarer Button im HUD („Strandgut sammeln“, **+5 Bytes, 2,5 s Cooldown**). Selbst bei 0 Bytes und komplett leerer Insel kann der Spieler sich auf Tag 1 einen neuen Holzfäller + Marktstand erarbeiten, ohne dass Klicken echte Produktion ersetzt.
3. **Verlustfreier Umbau:**
   - Beim Verschieben/Abreißen werden Gebäude sauber entfernt; das Spiel verhindert niemals den Abriss (kein „Abriss kostet Geld“).
4. **Automatische 15-Minuten-Null-Einkommen-Neustart-Abfrage:**
   - Der Zeitstempel `lastIncomeAt` wird beim Spielstart, bei jedem Neustart (`resetGame`) und bei jedem Byte-Verdienst (`> 0` Bytes) auf `Date.now()` gesetzt und im `localStorage` gespeichert.
   - Werden **15 Minuten (`900.000 ms`)** lang **0 Bytes** verdient (live oder beim Laden), öffnet sich automatisch ein Cosy-Modal: **„15 Minuten kein Einkommen – Willst du neu starten?“** mit zwei großen Touch-Buttons: **„Ja, neu starten“** (setzt Insel, Bytes `= 120` und `lastIncomeAt = Date.now()` zurück) und **„Nein, weiterspielen“** (schließt das Modal und setzt `lastIncomeAt = Date.now()`).

---

## 8. Upgrades & Progression

### 8.1 Gebäude-Upgrades (Lokal, pro Feld)
**Produktionsgebäude** können auf **Level 1 → Level 2 → Level 3** aufgewertet werden (massive Multiplikatoren für langfristiges Daily-Play):
- **Level 2:** +35 % Produktionsgeschwindigkeit (Kosten: **`6×` Basis-Baukosten**)
- **Level 3:** +75 % Produktionsgeschwindigkeit gesamt (Kosten: **`25×` Basis-Baukosten**)

**Logistik-Bänder (`Förderband` & `Förder-Brücke`)** bleiben bewusst günstig und haben eine eigene Durchsatz-Kurve (inkl. sichtbarer Tier-Optik Lv. 1–3):
- **Level 1:** `0,50 s/Feld` (2,0 Items/s) — Basis-Baukosten (`10 B` / `50 B`)
- **Level 2:** `0,30 s/Feld` (3,33 Items/s) — Kosten: `40 B` (Band) / `150 B` (Brücke)
- **Level 3:** `0,15 s/Feld` (6,67 Items/s) — Kosten: `120 B` (Band) / `400 B` (Brücke)
*(Kombiniert mit Tech `Fließband-Öl` verdoppelt sich das Tempo zusätzlich auf `0,25 s / 0,15 s / 0,08 s` pro Feld.)*

### 8.2 Globale Byte-Tech-Upgrades (10 Technologien)
Details und IDs siehe `CONTENT_CATALOG.md` (Abschnitt 5):
1. **Fließband-Öl** (`1.500 B`): Förderbänder & Brücken 2× so schnell (auf allen Band-Leveln 1–3)
2. **Scharfe Äxte & Bohrer** (`10.000 B`): Alle Extraktoren +20 % Tempo
3. **Handelsgeschick** (`25.000 B`): Alle Verkaufsstellen zahlen +15 % Bytes
4. **Insel-Logistik** (`40.000 B`): Byte-Lager-Kapazität steigt von 10 auf 25 pro Ressourcentyp
5. **Cosy-Rezeptbuch** (`65.000 B`): Cosy-Café zahlt +45 % statt +25 % auf Beeren & Tarten
6. **Doppel-Schicht** (`120.000 B`): 15 % Chance auf doppelten Output bei Verarbeitung
7. **Null-Verlust-Umbau** (`180.000 B`): Abriss erstattet immer 100 % der Baukosten
8. **Kompakt-Öfen** (`300.000 B`): Sägewerk, Schmelzofen & Quarz-Raffinerie +25 % Tempo
9. **Übersee-Lizenz** (`600.000 B`): Export-Dock zahlt +50 % statt +35 % Bonus
10. **Byte-Übertaktung** (`1.200.000 B`): Chip-Fabrik & Bot-Manufaktur +25 % Tempo

### 8.3 Insel-Erweiterungen (5 Stufen & 4-Stunden-Bauzeit)
Die Insel wächst schrittweise nach außen (gerade Sprünge `5→6`, `7→8` fügen 1 Spalte rechts & 1 Zeile unten an; ungerade Sprünge `6→7`, `8→9` fügen 1 Spalte links & 1 Zeile oben an inkl. Koordinaten-Shift, sodass die Insel optisch zentriert bleibt und alle bestehenden Gebäude erhalten bleiben):
- **Stufe 0 (Start):** `5×5` (25 Felder) — Freigeschaltet
- **Stufe 1:** `6×6` (36 Felder, +11 Felder) — **80.000 Bytes** (Bauzeit: **4 Stunden**)
- **Stufe 2:** `7×7` (49 Felder, +13 Felder) — **350.000 Bytes** (Bauzeit: **4 Stunden**)
- **Stufe 3:** `8×8` (64 Felder, +15 Felder) — **1.200.000 Bytes** (Bauzeit: **4 Stunden**)
- **Stufe 4:** `9×9` (81 Felder, +17 Felder) — **4.000.000 Bytes** (Bauzeit: **4 Stunden**)

**4h-Bauzeit-Mechanik (`4h = 14.400 s`):**
- Beim Start einer Erweiterung werden die Bytes sofort abgebucht und ein **Echtzeit-Timer** (`expansionEndTime = Date.now() + 4 * 3600 * 1000`) im `localStorage` gespeichert.
- Während der 4 Stunden läuft die bestehende Insel ganz normal weiter (man kann weiterbauen, optimieren und Bytes sammeln), aber die neuen Felder und das nächste Insel-Upgrade stehen erst nach Ablauf der 4h zur Verfügung.
- Sobald `Date.now() >= expansionEndTime` (live im Spiel oder direkt beim nächsten Öffnen nach Rückkehr), wird die Erweiterung automatisch abgeschlossen und mit einem freundlichen Popup/Toast gemeldet.

---

## 9. Aufträge & Meilensteine

### 9.1 Aufträge (Orders / Lieferungen)
Im HUD gibt es ein kompaktes Auftrags-Panel (max. 2–3 aktive Aufträge gleichzeitig). Die vollständige Kampagne umfasst **15 feste Aufträge** von Minute 1 bis zur `Helper-Bot`-Produktion sowie einen **wiederholbaren Endgame-Loop** (vollständige Liste und rebalancierte Mengen/Boni in `CONTENT_CATALOG.md`, Abschnitt 6).  
*Pacing-Leitlinie:* Frühe Aufträge liefern nur moderaten Rückenwind (ca. +30–150 B bei höheren Liefermengen), damit sie das Sparen auf Techs und die erste `6×6`-Expansion (`1.500 B`) sinnvoll unterstützen, aber nicht überspringen.

### 9.2 Meilensteine (Achievements)
**14 Meilensteine** über 4 Kategorien (Produktion, Logistik & Platz, Expansion, Meisterschaft) belohnen den Spieler mit Cosy-Badges und kleinen Byte-Boni (vollständige Liste in `CONTENT_CATALOG.md`, Abschnitt 7).

---

## 10. Save-System (`localStorage`)

- **Speicher-Key:** `byteland_save_v1`
- **Auto-Save:** Alle 10 Sekunden sowie sofort nach Bau, Abriss, Upgrade oder Insel-Erweiterung.
- **Gespeicherte Daten:**
  - Aktuelle Bytes, Gesamt-Bytes verdient, Spielzeit, Timestamps (`lastSavedAt`, `lastIncomeAt` für 15-Minuten-Null-Einkommen-Prüfung)
  - Inselgröße (`gridSize`), aktiver Ausbau-Timer (`expansionEndTime`, `expansionTargetSize`) & Terrain-Bonus-Map
  - Alle platzierten Gebäude (Typ, Position `(x, y)`, Richtung, Level, Puffer-Inhalt, Fortschritt)
  - Freigeschaltete Tech-Upgrades, aktuelle Aufträge & Fortschritt, Meilensteine
  - Einstellungen (Sound an/aus)
- **Offline-Fortschritt (Offline-First):** Beim Laden wird die vergangene Zeit berechnet (gedeckelt auf max. **24 Stunden = 86.400 s** zu **100 % Effizienz** basierend auf der durchschnittlichen Bytes/Sekunde-Rate der letzten aktiven Session, sodass das Haupteinkommen über Nacht zwischen den täglichen Logins entsteht) und mit einem freundlichen „Willkommen zurück!“-Popup gutgeschrieben.
- **Speicher-Verwaltung:** JSON-Export/Import-Möglichkeit + „Neues Spiel“ (mit doppelter Sicherheitsabfrage).

## Stand 2.1: Tagesrhythmus

Gedacht für etwa 10 Minuten am Tag. Gebremst wird über Bauzeit, nicht nur über Geld.

- **Bautrupps** (1 bis 3): Jede Arbeit an Gebäude, Insel-Zentrum, Insel oder Tresor belegt einen Trupp. Gebäude produzieren währenddessen weiter. Bänder werden sofort verbessert.
- **10 Level** je Produktionsgebäude, höchstens Insel-Zentrum + 1.
- **Insel-Zentrum** (Level 1 bis 9) gibt auch Inselgröße, Tresor und Bautrupps frei.
- **Tresor**: füllt sich offline 12 bis 24 Stunden lang mit 15 bis 30 % des Tempos.
- Simuliert mit 10 Minuten am Tag: 7×7 an Tag 3, 8×8 nach einer Woche, 9×9 nach drei Wochen, alles auf Level 10 nach gut 50 Tagen.
- Alle Werte stehen oben in game.js (UPGRADE_TIME, CENTER, VAULT, CREWS, EXPANSIONS).
- **Handelsschiff** (ab Ziel 8): Verkaufte Waren füllen drei Kisten, Fahrt 16 Stunden, jede volle Kiste bringt einen Bauplan und Bytes.
- **Baupläne** kaufen Windmühle, Leuchtturm, Handelshaus, Bau-Handbuch (Bauzeit) und Guter Ruf (ohne Obergrenze). Sie bleiben bei einer neuen Insel erhalten.
- **Tagesaufträge** (ab Ziel 6): drei pro Tag, neu um Mitternacht. Alle drei bringen einen Zeitgutschein (1 Stunde weniger Bauzeit). Fertige, nicht abgeholte werden gutgeschrieben.
