/* ==========================================================================
   Byte-Land 2.0 — Cosy Insel-Fabrik
   Vanilla JS, kein Build-Schritt, Spielstand in localStorage
   ========================================================================== */

(() => {
  'use strict';

  const SAVE_KEY = 'byteland_save_v1';
  const SAVE_VERSION = 3;

  const DIRS = [
    { dx: 0, dy: -1, name: 'Norden' },
    { dx: 1, dy: 0, name: 'Osten' },
    { dx: 0, dy: 1, name: 'Süden' },
    { dx: -1, dy: 0, name: 'Westen' }
  ];
  const opposite = (d) => (d + 2) % 4;

  // ── Stellschrauben für den Spielfluss ─────────────────────────────────────
  const START_BYTES = 120;
  const COST_GROWTH = 1.15;        // jedes weitere gleiche Produktionsgebäude wird teurer
  const LEVEL_SPEED   = [0, 1, 1.3, 1.6, 2, 2.5, 3, 3.6, 4.3, 5.1, 6];      // Tempo je Level 1–10
  const UPGRADE_FACTOR = [0, 0, 2, 5, 12, 30, 70, 160, 350, 750, 1600];      // mal Grundpreis
  const MIN = 60, HOUR = 3600;
  const UPGRADE_TIME  = [0, 0, MIN, 5 * MIN, 20 * MIN, HOUR, 3 * HOUR, 6 * HOUR, 12 * HOUR, 20 * HOUR, 36 * HOUR];
  const NUDGE = 0.2;               // Anteil eines Takts pro Antippen
  const RUSH_SPEED = 3;
  const RUSH_SECONDS = 15;
  const RUSH_FILL_PER_SEC = 1;     // ~100 s bis voll, Antippen beschleunigt
  const RUSH_FILL_PER_NUDGE = 0.8;
  const CRATE_GAP = [40, 70];
  const DELIVERY_GAP = [40, 70];
  const DELIVERY_SECONDS = 60;
  const DELIVERY_FROM_GOAL = 6;
  const RATE_WINDOW = 20;
  const OFFLINE_FULL = 10 * MIN;   // so lange voller Ertrag, danach der Anteil des Tresors

  // Insel-Zentrum: gibt vor, wie hoch gebaut werden darf (Gebäude höchstens Zentrum + 1)
  const CENTER = [null, {},
    { cost: 3000,   time: 2 * MIN },   { cost: 30000,  time: HOUR },      { cost: 250000, time: 4 * HOUR },
    { cost: 1.5e6,  time: 22 * HOUR }, { cost: 8e6,    time: 34 * HOUR }, { cost: 30e6,   time: 46 * HOUR },
    { cost: 90e6,   time: 58 * HOUR }, { cost: 250e6,  time: 72 * HOUR }
  ];
  // Tresor: sammelt, während du weg bist
  const VAULT = [null,
    { hours: 12, share: 0.15 },
    { hours: 14, share: 0.18, cost: 20000, time: 30 * MIN,  center: 2 },
    { hours: 16, share: 0.21, cost: 400000, time: 6 * HOUR, center: 4 },
    { hours: 20, share: 0.25, cost: 6e6,   time: 16 * HOUR, center: 6 },
    { hours: 24, share: 0.3,  cost: 80e6,  time: 30 * HOUR, center: 8 }
  ];
  const CREWS = [null, {}, { cost: 4000, center: 1 }, { cost: 400000, center: 4 }];

  // Handelsschiff: heute beladen, morgen mit Bauplänen zurück
  const SHIP_FROM_GOAL = 7;
  const SHIP_TIME = 16 * HOUR;
  const SHIP_LOAD_SECONDS = 240;   // so viel Verkauf dieser Ware passt in die Kisten
  const DAILY_FROM_GOAL = 5;
  const TICKET_SECONDS = HOUR;     // ein Zeitgutschein verkürzt eine Baustelle

  // ── 1. Spieldaten ─────────────────────────────────────────────────────────
  const RESOURCES = {
    wood:      { name: 'Holz',           val: 2,    color: '#B87A4B' },
    ore:       { name: 'Roherz',         val: 8,    color: '#7B848C' },
    quartz:    { name: 'Rohquarz',       val: 15,   color: '#68C7B7' },
    berry:     { name: 'Beeren',         val: 6,    color: '#E87A5D' },
    planks:    { name: 'Bretter',        val: 10,   color: '#D99B66' },
    copper:    { name: 'Kupfer',         val: 45,   color: '#D87A4A' },
    wafer:     { name: 'Wafer',          val: 120,  color: '#A3E4D7' },
    furniture: { name: 'Möbel',          val: 60,   color: '#9E6644', end: true },
    tart:      { name: 'Beeren-Tarte',   val: 80,   color: '#F4B942', end: true },
    tools:     { name: 'Werkzeug',       val: 220,  color: '#9BA4AC', end: true },
    chip:      { name: 'Byte-Chip',      val: 900,  color: '#3A8E80', end: true },
    bot:       { name: 'Helper-Bot',     val: 4500, color: '#68C7B7', end: true }
  };

  const TERRAIN_BONUSES = {
    forest: { name: 'Waldlichtung',     icon: 'tree', cls: 'bonus-forest' },
    ore:    { name: 'Erzader',          icon: 'rocks', cls: 'bonus-ore' },
    quartz: { name: 'Quarzsand',        icon: 'crystals', cls: 'bonus-quartz' },
    berry:  { name: 'Fruchtbare Wiese', icon: 'bush', cls: 'bonus-berry' }
  };

  const BUILDINGS = {
    // Abbau
    lumberjack:   { name: 'Holzfäller',    cat: 'extract', cost: 30,    cycle: 3, output: 'wood',   bonusTerrain: 'forest', desc: 'Fällt Bäume. +25 % Tempo auf der Waldlichtung.' },
    berry_garden: { name: 'Beeren-Garten', cat: 'extract', cost: 600,   cycle: 3, output: 'berry',  bonusTerrain: 'berry',  desc: 'Erntet süße Beeren. +25 % Tempo auf der fruchtbaren Wiese.' },
    mine:         { name: 'Erzmine',       cat: 'extract', cost: 2500,  cycle: 4, output: 'ore',    bonusTerrain: 'ore',    desc: 'Fördert Roherz. +25 % Tempo auf der Erzader.' },
    quarry:       { name: 'Quarz-Grube',   cat: 'extract', cost: 15000, cycle: 5, output: 'quartz', bonusTerrain: 'quartz', desc: 'Baut Quarz ab. +25 % Tempo auf Quarzsand.' },

    // Fabriken
    sawmill:     { name: 'Sägewerk',       cat: 'process', cost: 150,    cycle: 3, tier: 1, inputs: { wood: 2 },             output: 'planks',    desc: 'Läuft voll mit zwei Holzfällern.' },
    carpentry:   { name: 'Schreinerei',    cat: 'process', cost: 450,    cycle: 6, tier: 2, inputs: { planks: 2 },           output: 'furniture', desc: 'Macht aus Brettern gemütliche Möbel.' },
    bakery:      { name: 'Bäckerei',       cat: 'process', cost: 1000,   cycle: 6, tier: 2, inputs: { berry: 2, wood: 1 },   output: 'tart',      desc: 'Backt Tarte aus Beeren, geheizt wird mit Holz.' },
    smelter:     { name: 'Schmelzofen',    cat: 'process', cost: 5000,   cycle: 4, tier: 1, inputs: { ore: 2 },              output: 'copper',    desc: 'Läuft voll mit zwei Erzminen.' },
    workshop:    { name: 'Werkstatt',      cat: 'process', cost: 11000,  cycle: 4, tier: 2, inputs: { copper: 1, planks: 1 },output: 'tools',     desc: 'Braucht Kupfer und Bretter gleichzeitig.' },
    refinery:    { name: 'Raffinerie',     cat: 'process', cost: 28000,  cycle: 5, tier: 1, inputs: { quartz: 2 },           output: 'wafer',     desc: 'Läuft voll mit zwei Quarz-Gruben.' },
    chip_fab:    { name: 'Chip-Fabrik',    cat: 'process', cost: 60000,  cycle: 5, tier: 3, inputs: { wafer: 1, copper: 1 }, output: 'chip',      desc: 'Presst Wafer und Kupfer zu Byte-Chips.' },
    bot_factory: { name: 'Bot-Fabrik', cat: 'process', cost: 250000, cycle: 6, tier: 3, inputs: { chip: 1, tools: 1 },   output: 'bot',       desc: 'Das teuerste Gut der Insel: Helper-Bots.' },

    // Verkauf
    market: { name: 'Marktstand',  cat: 'sell', cost: 40,    short: 'Verkauft alles',            desc: 'Verkauft jedes Gut sofort zum Grundpreis.' },
    cafe:   { name: 'Cosy-Café',   cat: 'sell', cost: 2500,  short: '+40 % Beeren & Tarte',      desc: 'Zahlt +40 % auf Beeren und Beeren-Tarte (mit Rezeptbuch +70 %).' },
    dock:   { name: 'Export-Dock', cat: 'sell', cost: 18000, short: '+35 % auf alles, am Rand',  desc: 'Zahlt +35 % auf alles (mit Lizenz +60 %). Nur am Inselrand baubar.', coastOnly: true },

    // Logistik
    conveyor: { name: 'Förderband',    cat: 'logistics', cost: 5,   cycle: 0.5, upgradeCosts: { 2: 30, 3: 90 },   levelCycles: { 1: 0.5, 2: 0.3, 3: 0.15 }, short: 'Ziehen zum Verlegen',     desc: 'Verbindet sich automatisch. Nimmt von drei Seiten an.' },
    bridge:   { name: 'Förder-Brücke', cat: 'logistics', cost: 40,  cycle: 0.5, upgradeCosts: { 2: 120, 3: 350 }, levelCycles: { 1: 0.5, 2: 0.3, 3: 0.15 }, short: 'Kreuzt zwei Linien',      desc: 'Zwei Linien kreuzen sich, ohne sich zu mischen.', rotatable: false },
    storage:  { name: 'Byte-Lager',    cat: 'logistics', cost: 250, short: 'Sammelt & verteilt',      desc: 'Puffert jedes Gut einzeln und versorgt alle Fabriken daneben. In Pfeilrichtung gibt es auch an Bänder und Märkte ab.' },
    pavilion: { name: 'Cosy-Pavillon', cat: 'logistics', cost: 8000, short: '+20 % für Nachbarn',     desc: 'Die vier Gebäude direkt daneben arbeiten +20 % schneller.', rotatable: false },

    // Nur mit Bauplan vom Handelsschiff
    windmill:   { name: 'Windmühle',  cat: 'logistics', cost: 50000,  short: '+25 % für alle 8 Felder', desc: 'Alle acht Felder rundherum arbeiten +25 % schneller. Zählt zusätzlich zum Pavillon.', rotatable: false, plan: true },
    lighthouse: { name: 'Leuchtturm', cat: 'logistics', cost: 100000, short: 'Schiff schneller, am Rand', desc: 'Das Handelsschiff ist ein Drittel schneller zurück, und es treibt doppelt so viel Treibgut vorbei. Einer reicht. Nur am Inselrand baubar.', rotatable: false, coastOnly: true, plan: true },
    bazaar:     { name: 'Handelshaus', cat: 'sell', cost: 500000, short: '+80 % auf alles', desc: 'Zahlt +80 % auf jedes Gut und darf überall stehen.', plan: true }
  };
  for (const [id, def] of Object.entries(BUILDINGS)) {
    def.id = id;
    def.makes = def.cat === 'extract' || def.cat === 'process';
    def.rotatable = def.rotatable !== false && def.cat !== 'sell';
    def.upgradable = def.makes || !!def.upgradeCosts;
  }

  const PLANS = [
    { id: 'windmill',   cost: [5] },
    { id: 'lighthouse', cost: [8] },
    { id: 'bazaar',     cost: [15] },
    { id: 'handbook',   cost: [4, 8, 12], name: 'Bau-Handbuch', desc: 'Jede Stufe macht alle neuen Bauzeiten 10 % kürzer.' },
    { id: 'fame',       cost: [], repeat: 10, name: 'Guter Ruf', desc: 'Jede Stufe bringt +5 % auf alle Verkäufe. Beliebig oft.' } // Dauerziel, wenn alles andere da ist
  ];

  const planCost = (p, level) => p.cost[level] ?? p.repeat;

  const CATEGORIES = [
    { id: 'extract', name: 'Abbau', icon: 'pickaxe' },
    { id: 'process', name: 'Fabrik', icon: 'gear' },
    { id: 'sell', name: 'Verkauf', icon: 'coin' },
    { id: 'logistics', name: 'Logistik', icon: 'arrow' }
  ];

  const EXPANSIONS = {
    6: { cost: 1500,   time: MIN,       center: 1 },
    7: { cost: 60000,  time: 8 * HOUR,  center: 3 },
    8: { cost: 3e6,    time: 34 * HOUR, center: 5 },
    9: { cost: 120e6,  time: 48 * HOUR, center: 8 }
  };

  const TECHS = [
    { id: 'tech_oil',       name: 'Fließband-Öl',      cost: 400,    desc: 'Bänder und Brücken laufen doppelt so schnell.' },
    { id: 'tech_tools',     name: 'Scharfe Äxte',      cost: 1200,   desc: 'Alle Abbau-Gebäude arbeiten +20 % schneller.' },
    { id: 'tech_hands',     name: 'Flinke Hände',      cost: 2500,   desc: 'Anschubsen wirkt doppelt so stark.' },
    { id: 'tech_trade',     name: 'Handelsgeschick',   cost: 5000,   desc: 'Alle Verkaufsstellen zahlen +15 %.' },
    { id: 'tech_logistics', name: 'Große Regale',      cost: 8000,   desc: 'Byte-Lager fassen 25 statt 10 Stück pro Gut.' },
    { id: 'tech_gastro',    name: 'Rezeptbuch',        cost: 12000,  desc: 'Das Café zahlt +70 % statt +40 %.' },
    { id: 'tech_double',    name: 'Doppel-Schicht',    cost: 30000,  desc: '15 % Chance, dass eine Fabrik gleich zwei Stück liefert.' },
    { id: 'tech_furnace',   name: 'Kompakt-Öfen',      cost: 60000,  desc: 'Sägewerk, Schmelzofen und Raffinerie +25 % Tempo.' },
    { id: 'tech_export',    name: 'Übersee-Lizenz',    cost: 120000, desc: 'Das Export-Dock zahlt +60 % statt +35 %.' },
    { id: 'tech_quantum',   name: 'Byte-Übertaktung',  cost: 400000, desc: 'Chip- und Bot-Fabrik +25 % Tempo.' }
  ];

  // Der rote Faden: ein Ziel nach dem anderen, jedes schaltet Neues frei.
  // want = Gebäude, das im Shop hervorgehoben wird
  const START_UNLOCKS = ['lumberjack', 'market', 'conveyor'];
  const GOALS = [
    { title: 'Baue einen Holzfäller',       hint: 'Wähle ihn im Shop und tippe auf das Feld mit dem Baum.',             build: 'lumberjack', target: 1, reward: 10, want: 'lumberjack' },
    { title: 'Stell einen Marktstand daneben', hint: 'Direkt nebenan verbindet er sich von selbst.',                  build: 'market', target: 1, reward: 10, want: 'market' },
    { title: 'Verkaufe 5 Holz',             hint: 'Tippe den Holzfäller an. Anschubsen macht ihn schneller!',         sold: ['wood'], target: 5, reward: 30 },
    { title: 'Baue einen zweiten Holzfäller', hint: 'Zu weit weg? Zieh mit dem Finger ein Band bis zum Markt.',       build: 'lumberjack', target: 2, reward: 50, want: 'lumberjack' },
    { title: 'Verkaufe 20 Holz',            hint: 'Danach kommt die erste Fabrik.',                                   sold: ['wood'], target: 20, reward: 90, unlock: ['sawmill'] },
    { title: 'Säge 6 Bretter',              hint: 'Zwei Holzfäller ins Sägewerk, das Sägewerk zum Markt.',            made: ['planks'], target: 6, reward: 200, want: 'sawmill', unlock: ['carpentry', 'bridge'] },
    { title: 'Verkaufe 5 Möbel',            hint: 'Sägewerk → Schreinerei → Markt. Möbel bringen 60 B!',              sold: ['furniture'], target: 5, reward: 500, want: 'carpentry', unlock: ['berry_garden', 'bakery', 'storage'] },
    { title: 'Vergrößere auf 6×6',          hint: 'Tippe oben auf die Inselgröße und schick den Bautrupp los.',                                   size: 6, target: 6, reward: 600 },
    { title: 'Verkaufe 8 Beeren-Tarten',    hint: 'Die Bäckerei braucht Beeren und Holz.',                            sold: ['tart'], target: 8, reward: 1200, want: 'bakery', unlock: ['cafe', 'mine', 'smelter'] },
    { title: 'Werte ein Gebäude auf',       hint: 'Gebäude antippen und den Bautrupp losschicken. Dauert eine Minute.',                           level: 2, target: 2, reward: 1000 },
    { title: 'Schmelze 10 Kupfer',          hint: 'Zwei Erzminen versorgen einen Schmelzofen.',                       made: ['copper'], target: 10, reward: 4000, want: 'smelter', unlock: ['workshop', 'pavilion'] },
    { title: 'Verkaufe 15 Werkzeug',        hint: 'Kupfer und Bretter treffen sich in der Werkstatt.',                sold: ['tools'], target: 15, reward: 9000, want: 'workshop', unlock: ['dock'] },
    { title: 'Vergrößere auf 7×7',          hint: 'Dafür braucht dein Insel-Zentrum Level 3.',                                  size: 7, target: 7, reward: 12000, unlock: ['quarry', 'refinery'] },
    { title: 'Stelle 100 Wafer her',         hint: 'Zwei Quarz-Gruben versorgen eine Raffinerie.',                     made: ['wafer'], target: 100, reward: 25000, want: 'refinery', unlock: ['chip_fab'] },
    { title: 'Verkaufe 150 Byte-Chips',      hint: 'Am Export-Dock gibt es +35 %.',                                    sold: ['chip'], target: 150, reward: 70000, want: 'chip_fab', unlock: ['bot_factory'] },
    { title: 'Vergrößere auf 8×8',          hint: 'Platz für die Bot-Fabrik. Braucht Insel-Zentrum Level 5.',                                    size: 8, target: 8, reward: 80000 },
    { title: 'Verkaufe 200 Helper-Bots',     hint: 'Chip + Werkzeug = 4.500 B pro Stück.',                             sold: ['bot'], target: 200, reward: 150000, want: 'bot_factory' },
    { title: 'Vergrößere auf 9×9',          hint: 'Die größte Insel, die Byte-Land kennt. Braucht Insel-Zentrum Level 8.',                           size: 9, target: 9, reward: 500000 },
    { title: 'Verkaufe 2.500 Helper-Bots',    hint: 'Oder starte eine neue Insel und sammle Sterne.',                sold: ['bot'], target: 2500, reward: 2000000, want: 'bot_factory' },
    { title: 'Insel-Zentrum auf Level 9',    hint: 'Das höchste Level. Danach darf jedes Gebäude auf Level 10.',       center: 9, target: 9, reward: 50e6 },
    { title: 'Ein Gebäude auf Level 10',     hint: 'Das Beste, was ein Bautrupp bauen kann.',                         level: 10, target: 10, reward: 100e6 }
  ];
  const PRESTIGE_SIZE = 8;

  const ACHIEVEMENTS = [
    { id: 'ach_first_chain', name: 'Insel-Gründer',          reward: 50,      desc: 'Das erste Zwischenprodukt hergestellt.' },
    { id: 'ach_furniture',   name: 'Heimwerker',             reward: 100,     desc: 'Die ersten Möbel verkauft.' },
    { id: 'ach_bakery',      name: 'Meister-Bäcker',         reward: 1000,    desc: '25 Beeren-Tarten gebacken.' },
    { id: 'ach_rush',        name: 'Im Rausch',              reward: 300,     desc: 'Zum ersten Mal den Byte-Rausch gezündet.' },
    { id: 'ach_delivery',    name: 'Eilbote',                reward: 2500,    desc: '5 Eilaufträge geschafft.' },
    { id: 'ach_crates',      name: 'Strandläufer',           reward: 1500,    desc: '10 Kisten aus dem Wasser gefischt.' },
    { id: 'ach_tight_fit',   name: 'Platz-Sparer',           reward: 800,     desc: '20 Felder gleichzeitig bebaut.' },
    { id: 'ach_splitter',    name: 'Knoten-Löser',           reward: 2000,    desc: '3 Byte-Lager gleichzeitig auf der Insel.' },
    { id: 'ach_upgrade3',    name: 'Hochleistung',           reward: 4000,    desc: 'Ein Gebäude auf Level 5 gebracht.' },
    { id: 'ach_chip',        name: 'Chip-Pionier',           reward: 10000,   desc: 'Den ersten Byte-Chip hergestellt.' },
    { id: 'ach_bot',         name: 'Bot-Meister',            reward: 40000,   desc: 'Den ersten Helper-Bot verkauft.' },
    { id: 'ach_expand_9',    name: 'Insel-Metropole',        reward: 300000,  desc: 'Die Insel auf 9×9 vergrößert.' },
    { id: 'ach_tech_all',    name: 'Tech-Guru',              reward: 200000,  desc: 'Alle Byte-Techs erforscht.' },
    { id: 'ach_rich',        name: 'Byte-Millionär',         reward: 250000,  desc: '5 Millionen Bytes auf einer Insel verdient.' }
  ];

  // ── 2. Pixel-Art ──────────────────────────────────────────────────────────
  function svgWrap(body, vb = 16) {
    return `<svg class="bldg-svg" viewBox="0 0 ${vb} ${vb}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
  }

  // [x, y, breite, höhe, farbe] auf 10×10
  const RES_ART = {
    wood:      [[1,3,8,5,'#754930'],[2,4,7,3,'#B87A4B'],[1,4,2,3,'#F0CFA0']],
    ore:       [[2,3,6,6,'#4E555C'],[1,5,8,3,'#4E555C'],[3,4,4,4,'#9BA4AC'],[6,6,2,2,'#D87A4A']],
    quartz:    [[4,1,3,8,'#3A8E80'],[2,4,6,5,'#3A8E80'],[5,2,1,6,'#DFFBF5'],[3,5,2,3,'#A3E4D7'],[6,5,1,3,'#68C7B7']],
    berry:     [[4,1,3,2,'#3F8F50'],[2,3,6,5,'#B8432E'],[3,3,4,4,'#E87A5D'],[3,4,1,1,'#FFE1D6'],[4,8,2,1,'#B8432E']],
    planks:    [[1,2,8,3,'#9E6644'],[2,3,6,1,'#F0C48E'],[1,6,8,3,'#9E6644'],[2,7,6,1,'#F0C48E']],
    copper:    [[2,3,6,5,'#8E4522'],[1,5,8,3,'#8E4522'],[3,4,4,2,'#FFAD7A'],[2,6,6,1,'#D87A4A']],
    wafer:     [[2,1,6,8,'#2F7267'],[1,2,8,6,'#2F7267'],[2,2,6,6,'#A3E4D7'],[4,2,1,6,'#68C7B7'],[2,4,6,1,'#68C7B7']],
    furniture: [[2,1,2,8,'#754930'],[2,5,6,2,'#D99B66'],[7,6,1,3,'#754930'],[3,2,1,3,'#E87A5D']],
    tart:      [[1,5,8,3,'#B8783A'],[2,8,6,1,'#8A5526'],[2,3,6,2,'#F4B942'],[3,3,2,1,'#D6452B'],[6,4,1,1,'#D6452B']],
    tools:     [[4,4,2,5,'#9E6644'],[2,1,6,3,'#4E555C'],[3,2,4,1,'#C9D1D8'],[7,2,2,2,'#4E555C']],
    chip:      [[2,2,6,6,'#2A2220'],[3,3,4,4,'#68C7B7'],[4,4,2,2,'#F4B942'],[1,3,1,1,'#9BA4AC'],[1,6,1,1,'#9BA4AC'],[8,3,1,1,'#9BA4AC'],[8,6,1,1,'#9BA4AC']],
    bot:       [[4,0,2,2,'#E87A5D'],[1,2,8,6,'#3A8E80'],[2,3,6,4,'#A3E4D7'],[3,4,1,2,'#2A2220'],[6,4,1,2,'#2A2220'],[2,8,2,1,'#3A8E80'],[6,8,2,1,'#3A8E80']]
  };
  const resIcon = (id) =>
    `<svg class="res-icon" viewBox="0 0 10 10" shape-rendering="crispEdges" aria-hidden="true">${
      RES_ART[id].map(([x, y, w, h, c]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`).join('')}</svg>`;


  // Oberflächen-Icons: 12×12 Pixel, ein Buchstabe = eine Farbe, Punkt = durchsichtig
  const ICON_COLORS = {
    k: '#3A2E2A', w: '#FFF9F0', g: '#F4B942', G: '#FFE082', o: '#C98A1E', r: '#E87A5D', R: '#B8432E',
    n: '#6CC07C', N: '#3F8F50', b: '#9E6644', B: '#D99B66', l: '#D3DAE0', s: '#9BA4AC', S: '#6B747C',
    c: '#68C7B7', C: '#C9F3EA', t: '#3A8E80', d: '#2F5F9E', D: '#5B93D6'
  };
  const ICON_ART = {
    plan: [
      '...kkkkkk...',
      '.kkkggggkkk.',
      '.kBkkkkkkBk.',
      '.kBwwwwwwBk.',
      '.kBwNwkkwBk.',
      '.kBwwwwwwBk.',
      '.kBwNwkkwBk.',
      '.kBwwwwwwBk.',
      '.kBwrwkkwBk.',
      '.kBwwwwwwBk.',
      '.kBBBBBBBBk.',
      '.kkkkkkkkkk.'
    ],
    help: [
      '...kkkkkk...',
      '..kttttttk..',
      '.kttwwwwttk.',
      '.ktwwttwwtk.',
      '.kttttwwttk.',
      '.ktttwwtttk.',
      '.kttttttttk.',
      '.ktttwwtttk.',
      '.ktttwwtttk.',
      '..kttttttk..',
      '...kkkkkk...',
      '............'
    ],
    bolt: [
      '.......kkk..',
      '......kggk..',
      '.....kggk...',
      '....kggk....',
      '...kgggkkk..',
      '..kggggggk..',
      '..kkkgggk...',
      '....kggk....',
      '...kggk.....',
      '..kggk......',
      '..kkk.......',
      '............'
    ],
    trash: [
      '....kkkk....',
      '.kkkkkkkkkk.',
      '.kssssssssk.',
      '.kkkkkkkkkk.',
      '..kllllllk..',
      '..klkllklk..',
      '..klkllklk..',
      '..klkllklk..',
      '..klkllklk..',
      '..kllllllk..',
      '..kkkkkkkk..',
      '............'
    ],
    close: [
      '............',
      '.kk......kk.',
      '.kkk....kkk.',
      '..kkk..kkk..',
      '...kkkkkk...',
      '....kkkk....',
      '....kkkk....',
      '...kkkkkk...',
      '..kkk..kkk..',
      '.kkk....kkk.',
      '.kk......kk.',
      '............'
    ],
    trophy: [
      '..kkkkkkkk..',
      'kkkGggggokkk',
      'k.kGggggok.k',
      'k.kGggggok.k',
      '.kkGggggokk.',
      '...kggggk...',
      '....kggk....',
      '.....kk.....',
      '....kook....',
      '...kbbbbk...',
      '...kkkkkk...',
      '............'
    ],
    lock: [
      '....kkkk....',
      '...kssssk...',
      '...kskksk...',
      '...kskksk...',
      '..kkkkkkkk..',
      '..kllllllk..',
      '..kllkkllk..',
      '..kllkkllk..',
      '..kllllllk..',
      '..kssssssk..',
      '..kkkkkkkk..',
      '............'
    ],
    star: [
      '.....kk.....',
      '....kGGk....',
      '....kGgk....',
      'kkkkkGgkkkkk',
      'kGGGGggggggk',
      '.kGggggggok.',
      '..kggggggk..',
      '..kggggggk..',
      '.kgggkkgggk.',
      '.kggk..kggk.',
      '.kkk....kkk.',
      '............'
    ],
    hourglass: [
      '..kkkkkkkk..',
      '..kBBBBBBk..',
      '...kwwwwk...',
      '...kggggk...',
      '....kggk....',
      '.....kk.....',
      '....kwgk....',
      '...kwggwk...',
      '...kggggk...',
      '..kBBBBBBk..',
      '..kkkkkkkk..',
      '............'
    ],
    hammer: [
      '............',
      '..kkkkkkkk..',
      '.klllllssSk.',
      '.klllllssSk.',
      '.kkkkbBkkkk.',
      '....kBbk....',
      '....kBbk....',
      '....kBbk....',
      '....kBbk....',
      '....kBbk....',
      '....kkkk....',
      '............'
    ],
    vault: [
      '.kkkkkkkkkk.',
      '.kssssssssk.',
      '.ksllllllsk.',
      '.kslkkkklsk.',
      '.kslkggklsk.',
      '.kslkggkggk.',
      '.kslkggklsk.',
      '.kslkkkklsk.',
      '.ksllllllsk.',
      '.kSSSSSSSSk.',
      '.kkkkkkkkkk.',
      '..kk....kk..'
    ],
    blueprint: [
      '............',
      '.kkkkkkkkkk.',
      'kDDDDDDDDDDk',
      'kDwwwwwwwwDk',
      'kDwDDwDDDwDk',
      'kDwDDwDDDwDk',
      'kDwwwwwDDwDk',
      'kDwDDDDDDwDk',
      'kDwwwwwwwwDk',
      'kdddddddddDk',
      '.kkkkkkkkkk.',
      '............'
    ],
    house: [
      '.....kk.....',
      '....krrk....',
      '...krrrrk...',
      '..krrrrrrk..',
      '.kRRRRRRRRk.',
      '.kkwwwwwwkk.',
      '..kwggwwwk..',
      '..kwggwkkk..',
      '..kwwwwkbk..',
      '..kwwwwkbk..',
      '..kkkkkkkk..',
      '............'
    ],
    shell: [
      '............',
      '...kkkkkk...',
      '..kwrwrwrk..',
      '.kwrrwrrwrk.',
      '.krwrwrwrwk.',
      '.krwrwrwrwk.',
      '..kwrwrwrk..',
      '...kwrwrk...',
      '....kwrk....',
      '...kBBBBk...',
      '...kkkkkk...',
      '............'
    ],
    check: [
      '............',
      '.........kk.',
      '........knnk',
      '.......knnk.',
      '.kk...knnk..',
      'knnk.knnk...',
      '.knnknnk....',
      '..knnnk.....',
      '...knk......',
      '....k.......',
      '............',
      '............'
    ],
    arrow: [
      '............',
      '.....kk.....',
      '.....kkk....',
      '.....kkkk...',
      '.kkkkkkkkk..',
      '.kkkkkkkkkk.',
      '.kkkkkkkkkk.',
      '.kkkkkkkkk..',
      '.....kkkk...',
      '.....kkk....',
      '.....kk.....',
      '............'
    ],
    jam: [
      '....kkkk....',
      '....kkkk....',
      '....kkkk....',
      '....kkkk....',
      '....kkkk....',
      '....kkkk....',
      '.....kk.....',
      '............',
      '....kkkk....',
      '....kkkk....',
      '....kkkk....',
      '............'
    ],
    blocked: [
      '............',
      '....kk...RR.',
      '....kkk..RR.',
      '....kkkk.RR.',
      'kkkkkkkk.RR.',
      'kkkkkkkk.RR.',
      'kkkkkkkk.RR.',
      'kkkkkkkk.RR.',
      '....kkkk.RR.',
      '....kkk..RR.',
      '....kk...RR.',
      '............'
    ],
    tree: [
      '.....kk.....',
      '....knnk....',
      '...knnNNk...',
      '....knNk....',
      '...knnNNk...',
      '..knnnNNNk..',
      '...kknNkk...',
      '..knnnNNNk..',
      '.knnnnNNNNk.',
      '.kkkkkkkkkk.',
      '....kbbk....',
      '....kkkk....'
    ],
    rocks: [
      '............',
      '....kkkk....',
      '...kllssk...',
      '..kllssssk..',
      '..klsssgsk..',
      '.kllsssssSk.',
      '.klssgssSSk.',
      '.klsssssSSk.',
      '.kSSSSSSSSk.',
      '..kkkkkkkk..',
      '............',
      '............'
    ],
    crystals: [
      '............',
      '....ttt.....',
      '...tCCct....',
      '...tCCct....',
      '...tCCct.tt.',
      '.ttCCcttCct.',
      '.tCtCCctCct.',
      'tCctCCctCct.',
      'tCctCCctCct.',
      'tccttcctcct.',
      '.tttttttttt.',
      '............'
    ],
    bush: [
      '............',
      '...kkkkkk...',
      '..knnnnnNk..',
      '.knnrrnnnNk.',
      '.knnrrnnNNk.',
      'knnnnnnrrnNk',
      'knrrnnnrrNNk',
      'knrrnnnnNNNk',
      '.kNNNNNNNNk.',
      '..kkkkkkkk..',
      '............',
      '............'
    ],
    pickaxe: [
      '............',
      '..kkkkkkk...',
      '.klllssskk..',
      '..kkkksssk..',
      '....kBkksk..',
      '...kBbk.ksk.',
      '..kBbk..ksk.',
      '.kBbk...ksk.',
      'kBbk.....k..',
      'kkk.........',
      '............',
      '............'
    ],
    gear: [
      '.....kk.....',
      '.kk.kssk.kk.',
      '.kskssssksk.',
      '..kssssssk..',
      '.ksskkkkssk.',
      'ksssk..ksssk',
      'ksssk..ksssk',
      '.ksskkkkssk.',
      '..kssssssk..',
      '.kskssssksk.',
      '.kk.kssk.kk.',
      '.....kk.....'
    ],
    coin: [
      '...kkkkkk...',
      '..kGGggggk..',
      '.kGGkkkgggk.',
      '.kGgkggkgok.',
      '.kGgkkkggok.',
      '.kGgkggkgok.',
      '.kGgkkkggok.',
      '.kgggggggok.',
      '..kggggook..',
      '...kkkkkk...',
      '............',
      '............'
    ]
  };
  const iconCache = {};
  function uiIcon(name) {
    if (!iconCache[name]) {
      const rects = ICON_ART[name].map((row, y) => [...row.matchAll(/([a-zA-Z])\1*/g)].map(m =>
        `<rect x="${m.index}" y="${y}" width="${m[0].length}" height="1" fill="${ICON_COLORS[m[1]]}"/>`).join('')).join('');
      iconCache[name] = `<svg class="ui-icon" viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
    }
    return iconCache[name];
  }
  // Pfeil zeigt von Haus aus nach Osten (Richtung 1)
  const arrowIcon = (dir) => `<span class="arrow-icon" style="transform:rotate(${(dir - 1) * 90}deg)">${uiIcon('arrow')}</span>`;

  // Jedes Level bekommt eine eigene Sockelfarbe, ab 4 Ecktürme, ab 7 mit Dach, auf 10 ein goldenes Banner
  const LEVEL_TRIM = [0, 0, '#9E6644', '#9BA4AC', '#D87A4A', '#68C7B7', '#3F8F50', '#5B8DB8', '#9A6BB0', '#E87A5D', '#F4B942'];
  function levelArt(level) {
    if (level < 2) return '';
    const c = LEVEL_TRIM[level], box = (x, y, w, h, f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/>`;
    let s = box(0, 13, 16, 3, '#3A2E2A') + box(1, 13, 14, 2, c);
    if (level >= 4) s += [0, 13].map(x => box(x, 8, 3, 6, '#3A2E2A') + box(x + 1, 9, 1, 5, c)).join('');
    if (level >= 7) s += [0, 13].map(x => box(x, 6, 3, 2, c) + box(x + 1, 5, 1, 1, c)).join('');
    if (level >= 10) s += box(5, 12, 6, 3, '#3A2E2A') + box(6, 12, 4, 2, '#FFE082');
    return s;
  }
  const buildingArt = (b) => getBuildingSVG(b.type, b.dir).replace('</svg>', () => levelArt(b.level) + '</svg>');

  function getBuildingSVG(type, dir = 1) {
    switch (type) {
      case 'lumberjack':
        return svgWrap(`
          <rect x="2" y="12" width="12" height="3" fill="#B87A4B"/>
          <rect x="2" y="6" width="7" height="7" fill="#D99B66"/>
          <rect x="1" y="4" width="9" height="3" fill="#754930"/>
          <rect x="4" y="9" width="2" height="4" fill="#3A2E2A"/>
          <rect x="11" y="9" width="2" height="4" fill="#754930"/>
          <rect x="9" y="5" width="6" height="5" fill="#58B368"/>
          <rect x="10" y="2" width="4" height="3" fill="#9AD8A6"/>
        `);
      case 'mine':
        return svgWrap(`
          <rect x="1" y="12" width="14" height="3" fill="#7B848C"/>
          <rect x="2" y="4" width="12" height="9" fill="#9BA4AC"/>
          <rect x="4" y="2" width="8" height="3" fill="#7B848C"/>
          <rect x="5" y="7" width="6" height="6" fill="#3A2E2A"/>
          <rect x="4" y="6" width="8" height="2" fill="#B87A4B"/>
          <rect x="3" y="8" width="2" height="2" fill="#D87A4A"/>
          <rect x="11" y="6" width="2" height="2" fill="#F4B942"/>
        `);
      case 'quarry':
        return svgWrap(`
          <rect x="1" y="11" width="14" height="4" fill="#D8C3A8"/>
          <rect x="2" y="8" width="12" height="4" fill="#F3E7D6"/>
          <rect x="4" y="9" width="8" height="3" fill="#7A6659"/>
          <rect x="3" y="4" width="3" height="6" fill="#68C7B7"/>
          <rect x="4" y="3" width="1" height="2" fill="#A3E4D7"/>
          <rect x="10" y="3" width="3" height="7" fill="#68C7B7"/>
          <rect x="11" y="2" width="1" height="2" fill="#FFF9F0"/>
        `);
      case 'berry_garden':
        return svgWrap(`
          <rect x="1" y="11" width="14" height="4" fill="#754930"/>
          <rect x="2" y="5" width="5" height="7" fill="#58B368"/>
          <rect x="8" y="4" width="6" height="8" fill="#58B368"/>
          <rect x="3" y="6" width="2" height="2" fill="#E87A5D"/>
          <rect x="5" y="9" width="2" height="2" fill="#E87A5D"/>
          <rect x="9" y="5" width="2" height="2" fill="#E87A5D"/>
          <rect x="11" y="8" width="2" height="2" fill="#E87A5D"/>
        `);
      case 'sawmill':
        return svgWrap(`
          <rect x="1" y="12" width="14" height="3" fill="#B87A4B"/>
          <rect x="2" y="6" width="11" height="6" fill="#FFF9F0"/>
          <rect x="1" y="3" width="13" height="3" fill="#D99B66"/>
          <rect x="9" y="8" width="5" height="5" fill="#9BA4AC"/>
          <rect x="10" y="9" width="3" height="3" fill="#FFF9F0"/>
          <rect x="3" y="9" width="4" height="3" fill="#B87A4B"/>
        `);
      case 'smelter':
        return svgWrap(`
          <rect x="1" y="12" width="14" height="3" fill="#7B848C"/>
          <rect x="10" y="2" width="3" height="6" fill="#7B848C"/>
          <rect x="3" y="5" width="10" height="8" fill="#D87A4A"/>
          <rect x="4" y="3" width="6" height="3" fill="#9E6644"/>
          <rect x="6" y="8" width="4" height="5" fill="#3A2E2A"/>
          <rect x="7" y="9" width="2" height="3" fill="#FF7B54"/>
        `);
      case 'refinery':
        return svgWrap(`
          <rect x="1" y="12" width="14" height="3" fill="#7B848C"/>
          <rect x="2" y="5" width="12" height="8" fill="#FFF9F0"/>
          <rect x="3" y="3" width="10" height="2" fill="#68C7B7"/>
          <rect x="4" y="7" width="3" height="4" fill="#68C7B7"/>
          <rect x="9" y="7" width="3" height="4" fill="#A3E4D7"/>
          <rect x="11" y="1" width="2" height="3" fill="#F4B942"/>
        `);
      case 'carpentry':
        return svgWrap(`
          <rect x="1" y="12" width="14" height="3" fill="#754930"/>
          <rect x="2" y="6" width="12" height="7" fill="#D99B66"/>
          <rect x="1" y="4" width="14" height="3" fill="#B87A4B"/>
          <rect x="4" y="8" width="4" height="4" fill="#FFF9F0"/>
          <rect x="9" y="9" width="3" height="3" fill="#F4B942"/>
        `);
      case 'bakery':
        return svgWrap(`
          <rect x="1" y="12" width="14" height="3" fill="#D8C3A8"/>
          <rect x="2" y="6" width="12" height="7" fill="#FFF9F0"/>
          <rect x="1" y="4" width="14" height="3" fill="#E87A5D"/>
          <rect x="3" y="4" width="3" height="3" fill="#FFF9F0"/>
          <rect x="9" y="4" width="3" height="3" fill="#FFF9F0"/>
          <rect x="5" y="9" width="6" height="4" fill="#FF7B54"/>
          <rect x="11" y="1" width="2" height="3" fill="#C78B63"/>
        `);
      case 'workshop':
        return svgWrap(`
          <rect x="1" y="12" width="14" height="3" fill="#7B848C"/>
          <rect x="2" y="6" width="12" height="7" fill="#F3E7D6"/>
          <rect x="2" y="4" width="12" height="2" fill="#D87A4A"/>
          <rect x="4" y="8" width="5" height="3" fill="#3A2E2A"/>
          <rect x="5" y="11" width="3" height="2" fill="#3A2E2A"/>
          <rect x="10" y="8" width="2" height="4" fill="#B87A4B"/>
        `);
      case 'chip_fab':
        return svgWrap(`
          <rect x="1" y="12" width="14" height="3" fill="#5B4636"/>
          <rect x="2" y="4" width="12" height="9" fill="#FFF9F0"/>
          <rect x="3" y="5" width="10" height="7" fill="#3A2E2A"/>
          <rect x="5" y="7" width="6" height="3" fill="#68C7B7"/>
          <rect x="4" y="3" width="2" height="2" fill="#F4B942"/>
          <rect x="10" y="3" width="2" height="2" fill="#F4B942"/>
        `);
      case 'bot_factory':
        return svgWrap(`
          <rect x="1" y="12" width="14" height="3" fill="#5B4636"/>
          <rect x="2" y="3" width="12" height="10" fill="#A3E4D7"/>
          <rect x="4" y="5" width="8" height="6" fill="#3A2E2A"/>
          <rect x="5" y="7" width="2" height="2" fill="#F4B942"/>
          <rect x="9" y="7" width="2" height="2" fill="#F4B942"/>
          <rect x="7" y="1" width="2" height="2" fill="#E87A5D"/>
        `);
      case 'market':
        return svgWrap(`
          <rect x="2" y="12" width="12" height="3" fill="#B87A4B"/>
          <rect x="3" y="7" width="1" height="6" fill="#754930"/>
          <rect x="12" y="7" width="1" height="6" fill="#754930"/>
          <rect x="1" y="3" width="14" height="4" fill="#E87A5D"/>
          <rect x="3" y="3" width="2" height="4" fill="#FFF9F0"/>
          <rect x="7" y="3" width="2" height="4" fill="#FFF9F0"/>
          <rect x="11" y="3" width="2" height="4" fill="#FFF9F0"/>
          <rect x="4" y="9" width="8" height="3" fill="#F4B942"/>
        `);
      case 'cafe':
        return svgWrap(`
          <rect x="1" y="12" width="14" height="3" fill="#D8C3A8"/>
          <rect x="2" y="6" width="12" height="7" fill="#FFF9F0"/>
          <rect x="1" y="3" width="14" height="3" fill="#E87A5D"/>
          <rect x="5" y="8" width="6" height="4" fill="#68C7B7"/>
          <rect x="11" y="9" width="2" height="2" fill="#F4B942"/>
        `);
      case 'dock':
        return svgWrap(`
          <rect x="1" y="11" width="14" height="4" fill="#B87A4B"/>
          <rect x="2" y="6" width="7" height="6" fill="#FFF9F0"/>
          <rect x="2" y="4" width="7" height="2" fill="#F4B942"/>
          <rect x="10" y="3" width="2" height="8" fill="#754930"/>
          <rect x="10" y="3" width="5" height="3" fill="#5CA7C6"/>
        `);
      case 'conveyor': {
        const rot = (dir - 1) * 90;
        return svgWrap(`
          <g transform="rotate(${rot} 8 8)">
            <rect x="0" y="4" width="16" height="8" fill="#B87A4B"/>
            <rect x="0" y="5" width="16" height="6" fill="#D8C3A8"/>
            <rect x="3" y="6" width="2" height="4" fill="#5B4636"/>
            <rect x="5" y="7" width="1" height="2" fill="#5B4636"/>
            <rect x="9" y="6" width="2" height="4" fill="#5B4636"/>
            <rect x="11" y="7" width="1" height="2" fill="#5B4636"/>
          </g>
        `);
      }
      case 'bridge': {
        const lvl = arguments[2] || 1;
        const rail = lvl === 3 ? '#F4B942' : (lvl === 2 ? '#68C7B7' : '#B87A4B');
        const deck = lvl === 3 ? '#FFE082' : (lvl === 2 ? '#A3E4D7' : '#D8C3A8');
        const ewRail = lvl === 3 ? '#5B4636' : (lvl === 2 ? '#D87A4A' : '#754930');
        const ewDeck = lvl === 3 ? '#F4B942' : (lvl === 2 ? '#68C7B7' : '#D87A4A');
        return svgWrap(`
          <rect x="5" y="0" width="6" height="16" fill="${rail}"/>
          <rect x="6" y="0" width="4" height="16" fill="${deck}"/>
          <rect x="0" y="5" width="16" height="6" fill="${ewRail}"/>
          <rect x="0" y="6" width="16" height="4" fill="${ewDeck}"/>
          <rect x="5" y="5" width="6" height="6" fill="#FFF9F0"/>
          <rect x="6" y="6" width="4" height="4" fill="#F4B942"/>
        `);
      }
      case 'storage':
        return svgWrap(`
          <rect x="2" y="3" width="12" height="11" fill="#B87A4B"/>
          <rect x="3" y="4" width="10" height="9" fill="#D99B66"/>
          <rect x="4" y="6" width="8" height="2" fill="#5B4636"/>
          <rect x="4" y="10" width="2" height="2" fill="#68C7B7"/>
          <rect x="7" y="10" width="2" height="2" fill="#F4B942"/>
          <rect x="10" y="10" width="2" height="2" fill="#58B368"/>
        `);
      case 'pavilion':
        return svgWrap(`
          <rect x="2" y="12" width="12" height="3" fill="#D8C3A8"/>
          <rect x="3" y="6" width="2" height="6" fill="#FFF9F0"/>
          <rect x="11" y="6" width="2" height="6" fill="#FFF9F0"/>
          <rect x="1" y="4" width="14" height="3" fill="#68C7B7"/>
          <rect x="4" y="2" width="8" height="2" fill="#F4B942"/>
          <rect x="7" y="8" width="2" height="3" fill="#FF7B54"/>
        `);
      case 'windmill':
        return svgWrap(`
          <rect x="4" y="13" width="8" height="2" fill="#5B4636"/>
          <rect x="5" y="6" width="6" height="8" fill="#FFF9F0"/>
          <rect x="9" y="6" width="2" height="8" fill="#D8C3A8"/>
          <rect x="4" y="4" width="8" height="3" fill="#E87A5D"/>
          <rect x="7" y="11" width="2" height="3" fill="#754930"/>
          <path d="M1 0h2v1h1v1h1v1h1v1h1v1h2V4h1V3h1V2h1V1h1V0h2v2h-1v1h-1v1h-1v1h-1v1h-1v1h1v1h1v1h1v1h1v1h1v2h-2v-1h-1v-1h-1v-1h-1V9H9V8H7v1H6v1H5v1H4v1H3v1H1v-2h1v-1h1V9h1V8h1V7h1V6H5V5H4V4H3V3H2V2H1Z" fill="#D99B66"/>
          <rect x="7" y="5" width="2" height="2" fill="#3A2E2A"/>
        `);
      case 'lighthouse':
        return svgWrap(`
          <rect x="2" y="13" width="12" height="2" fill="#7B848C"/>
          <rect x="4" y="11" width="8" height="2" fill="#9BA4AC"/>
          <rect x="5" y="5" width="6" height="6" fill="#FFF9F0"/>
          <rect x="5" y="5" width="6" height="2" fill="#E87A5D"/>
          <rect x="5" y="9" width="6" height="2" fill="#E87A5D"/>
          <rect x="4" y="4" width="8" height="1" fill="#3A2E2A"/>
          <rect x="6" y="2" width="4" height="2" fill="#FFE082"/>
          <rect x="5" y="1" width="6" height="1" fill="#B8432E"/>
          <rect x="7" y="0" width="2" height="1" fill="#B8432E"/>
        `);
      case 'bazaar':
        return svgWrap(`
          <rect x="1" y="13" width="14" height="2" fill="#5B4636"/>
          <rect x="2" y="6" width="12" height="7" fill="#FFF9F0"/>
          <rect x="1" y="4" width="14" height="3" fill="#2F5F9E"/>
          <rect x="4" y="2" width="8" height="2" fill="#5B93D6"/>
          <rect x="7" y="0" width="2" height="2" fill="#F4B942"/>
          <rect x="1" y="7" width="2" height="1" fill="#F4B942"/><rect x="5" y="7" width="2" height="1" fill="#F4B942"/><rect x="9" y="7" width="2" height="1" fill="#F4B942"/><rect x="13" y="7" width="2" height="1" fill="#F4B942"/>
          <rect x="7" y="9" width="2" height="4" fill="#754930"/>
          <rect x="3" y="9" width="3" height="2" fill="#68C7B7"/>
          <rect x="10" y="9" width="3" height="2" fill="#68C7B7"/>
        `);
      default:
        return '';
    }
  }

  // Handelsschiff auf 24×20, geladene Kisten stehen sichtbar an Deck; auf See bleibt nur die Boje
  function shipSVG(status, crates = 0) {
    const r = (x, y, w, h, f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/>`;
    let s = '';
    if (status === 'sea') {
      s = r(11, 5, 2, 3, '#3A2E2A') + r(10, 8, 4, 2, '#E87A5D') + r(9, 10, 6, 3, '#FFF9F0') + r(8, 13, 8, 4, '#E87A5D') + r(5, 17, 14, 1, '#F4FBFD');
    } else {
      s = r(11, 1, 1, 12, '#3A2E2A') + r(12, 2, 7, 8, '#FFF9F0') + r(12, 4, 7, 2, '#E87A5D') + r(12, 8, 7, 1, '#E87A5D') + r(19, 3, 1, 6, '#FFF9F0') + r(7, 1, 4, 2, '#F4B942');
      for (let i = 0; i < crates; i++) s += r(3 + i * 3, 10, 3, 3, '#754930') + r(3 + i * 3, 10, 2, 2, '#D99B66');
      s += r(1, 13, 22, 1, '#3A2E2A') + r(1, 14, 21, 2, '#B87A4B') + r(2, 16, 19, 1, '#9E6644') + r(3, 17, 16, 1, '#754930') + r(20, 11, 2, 2, '#754930') + r(5, 14, 1, 1, '#FFE082') + r(9, 14, 1, 1, '#FFE082') + r(13, 14, 1, 1, '#FFE082') + r(17, 14, 1, 1, '#FFE082') + r(0, 18, 24, 1, '#F4FBFD');
    }
    return `<svg viewBox="0 0 24 20" shape-rendering="crispEdges" aria-hidden="true">${s}</svg>`;
  }

  function getConveyorSVG(x, y, b) {
    const lvl = b.level || 1;
    const outDir = b.dir;
    const rail = lvl === 3 ? '#5B4636' : (lvl === 2 ? '#D87A4A' : '#B87A4B');
    const railHi = lvl === 3 ? '#F4B942' : rail;
    const belt = lvl === 3 ? '#FFE082' : (lvl === 2 ? '#A3E4D7' : '#D8C3A8');
    const chev = lvl === 3 ? '#E87A5D' : (lvl === 2 ? '#3A8E80' : '#5B4636');

    // Determine which sides feed into (x, y)
    const inputs = [];
    for (let side = 0; side < 4; side++) {
      if (side === outDir) continue;
      const nx = x + DIRS[side].dx;
      const ny = y + DIRS[side].dy;
      if (!inBounds(nx, ny)) continue;
      const nb = state.grid[ny][nx];
      if (!nb) continue;
      const ndef = BUILDINGS[nb.type];
      const oppSide = (side + 2) % 4; // direction pointing from neighbor into (x,y)
      if ((ndef.rotatable && nb.dir === oppSide) || nb.type === 'bridge') {
        inputs.push(side);
      }
    }
    if (inputs.length === 0) {
      inputs.push((outDir + 2) % 4); // default straight from back
    }

    let parts = '';
    const drawArm = (side) => {
      if (side === 0) return `<rect x="4" y="0" width="8" height="9" fill="${railHi}"/><rect x="5" y="0" width="6" height="9" fill="${belt}"/>`;
      if (side === 1) return `<rect x="7" y="4" width="9" height="8" fill="${railHi}"/><rect x="7" y="5" width="9" height="6" fill="${belt}"/>`;
      if (side === 2) return `<rect x="4" y="7" width="8" height="9" fill="${railHi}"/><rect x="5" y="7" width="6" height="9" fill="${belt}"/>`;
      return `<rect x="0" y="4" width="9" height="8" fill="${railHi}"/><rect x="0" y="5" width="9" height="6" fill="${belt}"/>`;
    };

    for (const s of inputs) parts += drawArm(s);
    parts += drawArm(outDir);
    // Center junction pad
    parts += `<rect x="4" y="4" width="8" height="8" fill="${rail}"/><rect x="5" y="5" width="6" height="6" fill="${belt}"/>`;

    // Flow chevrons pointing in outDir
    const rot = (outDir - 1) * 90;
    const extraChev = lvl === 3
      ? `<rect x="2" y="6" width="1" height="4" fill="#FFF9F0"/><rect x="13" y="6" width="1" height="4" fill="#FFF9F0"/>`
      : '';
    parts += `
      <g transform="rotate(${rot} 8 8)">
        <rect x="4" y="6" width="2" height="4" fill="${chev}"/>
        <rect x="6" y="7" width="1" height="2" fill="${chev}"/>
        <rect x="9" y="6" width="2" height="4" fill="${chev}"/>
        <rect x="11" y="7" width="1" height="2" fill="${chev}"/>
        ${extraChev}
      </g>
    `;
    return svgWrap(parts);
  }

  // ── 3. Ton ────────────────────────────────────────────────────────────────
  const AudioEngine = {
    ctx: null,
    unlocked: false, // Browser erlauben Ton erst nach der ersten Berührung
    lastSell: 0,
    combo: 0,

    tone(freq, endFreq, dur, type = 'triangle', gainVal = 0.06, delay = 0) {
      if (!this.unlocked) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!this.ctx) this.ctx = new AC();
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    },
    build()  { this.tone(260, 140, 0.09, 'triangle', 0.08); },
    rotate() { this.tone(420, 360, 0.04, 'triangle', 0.04); },
    nudge()  { const f = 300 + Math.random() * 60; this.tone(f, f * 1.5, 0.05, 'square', 0.015); },
    // Verkäufe kurz hintereinander klettern eine Tonleiter hoch
    sell() {
      const now = performance.now();
      if (now - this.lastSell < 90) return;
      this.combo = now - this.lastSell < 1300 ? Math.min(9, this.combo + 1) : 0;
      this.lastSell = now;
      const step = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21][this.combo];
      const f = 440 * Math.pow(2, step / 12);
      this.tone(f, f, 0.09, 'sine', 0.035);
    },
    crate()   { [659, 880, 1175].forEach((f, i) => this.tone(f, f, 0.1, 'sine', 0.05, i * 0.06)); },
    rush()    { this.tone(180, 900, 0.45, 'sawtooth', 0.035); this.fanfare(0.2); },
    fanfare(delay = 0) { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, i === 3 ? 0.28 : 0.1, 'triangle', 0.06, delay + i * 0.08)); }
  };

  // ── 4. Zustand ────────────────────────────────────────────────────────────
  const rand = ([a, b]) => a + Math.random() * (b - a);
  const emptyGrid = (size) => Array.from({ length: size }, () => Array(size).fill(null));

  let state = createDefaultState();
  const ui = {
    activeCat: 'extract',
    selectedBuild: null,
    buildDir: 1,
    demolishMode: false,
    moving: null,
    selectedTile: null,
    hoverTile: null,
    tiles: [],
    tileSizePx: 76,
    press: null,
    dragPath: null,
    fresh: new Set(),
    sales: [],
    rate: 0,
    baseRate: 0,
    sessionStart: 0,
    rushLeft: 0,
    crateIn: 25,
    deliveryIn: 20,
    delivery: null,
    forageCooldown: 0,
    banners: [],
    bannerBusy: false,
    lastTick: performance.now(),
    lastSave: performance.now(),
    hudTimer: 0,
    smokeTimer: 0,
    hiddenAt: 0
  };

  function createDefaultState(stars = 0) {
    const terrain = emptyGrid(5);
    for (const [x, y, kind] of [[1, 1, 'forest'], [0, 3, 'forest'], [3, 1, 'ore'], [2, 4, 'ore'], [4, 0, 'quartz'], [4, 3, 'quartz'], [2, 2, 'berry']]) {
      terrain[y][x] = kind;
    }
    return {
      v: SAVE_VERSION,
      bytes: START_BYTES + stars * 300,
      totalBytesEarned: 0,
      stars,
      playTime: 0,
      lastSavedAt: Date.now(),
      gridSize: 5,
      terrain,
      grid: emptyGrid(5),
      techs: {},
      produced: {},
      sold: {},
      goalIdx: 0,
      rush: 0,
      deliveriesDone: 0,
      cratesCaught: 0,
      rushesUsed: 0,
      achievements: {},
      avgRate: 0,
      center: 1,
      crews: 1,
      jobs: [],        // laufende Arbeiten an Zentrum, Insel und Tresor; Gebäude merken sich ihre eigene
      vaultLevel: 1,
      vault: 0,        // wartet aufs Einsammeln
      ship: null,      // { status: port | sea | home, crates, start, end, full, reward }
      plans: 0,        // Baupläne zum Ausgeben
      planLevels: {},  // gekaufte Baupläne
      tickets: 0,      // Zeitgutscheine
      daily: null,     // { day, list }
      resRate: {},     // verkaufte Stück pro Sekunde je Gut, für Schiff und Tagesaufträge
      vaultSecs: 0     // so viel vom Fassungsvermögen ist schon verbraucht
    };
  }

  // Spielstände aus 1.x: Insel und Bytes bleiben, Ziele springen an die passende Stelle
  function adoptSave(parsed) {
    if (!parsed || !parsed.gridSize || !Array.isArray(parsed.grid) || !Array.isArray(parsed.terrain)) return false;
    state = Object.assign(createDefaultState(), parsed);
    if (parsed.v !== SAVE_VERSION) {
      state.v = SAVE_VERSION;
      if (state.techs.tech_recycle) { delete state.techs.tech_recycle; state.techs.tech_hands = true; }
      ['activeOrders', 'nextOrderIdx', 'endgameIdx', 'completedOrdersCount', 'soldAtDockEnd', 'lastIncomeAt'].forEach(k => delete state[k]);
      while (state.goalIdx < GOALS.length && goalProgress(GOALS[state.goalIdx]) >= GOALS[state.goalIdx].target) state.goalIdx++;
      // 2.0 → 2.1: aus 3 Leveln werden 10, das Tempo bleibt gleich (2 → 3, 3 → 5)
      let top = 1;
      forEachBuilding(b => {
        if (BUILDINGS[b.type].makes) b.level = [1, 1, 3, 5][b.level] || 1;
        if (BUILDINGS[b.type].makes) top = Math.max(top, b.level);
      });
      state.center = Math.max(1, top - 1, EXPANSIONS[state.gridSize]?.center || 1);
      state.crews = state.center >= 3 ? 2 : 1;
      if (parsed.expansionTargetSize > state.gridSize) {
        state.jobs = [{ kind: 'expand', to: parsed.expansionTargetSize, start: Date.now(), end: parsed.expansionEndTime || Date.now() }];
      }
      delete state.expansionEndTime;
      delete state.expansionTargetSize;
    }
    // Wer die Uhr zurückstellt, wartet trotzdem nie länger als die normale Bauzeit
    [...allJobs(), ...(state.ship?.status === 'sea' ? [state.ship] : [])].forEach(j => { if (j.start > Date.now()) { j.end -= j.start - Date.now(); j.start = Date.now(); } });
    ui.sessionStart = state.playTime;
    ui.sales = [];
    return true;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw || !adoptSave(JSON.parse(raw))) return;
      comeBack((Date.now() - (state.lastSavedAt || Date.now())) / 1000, true);
    } catch (e) {
      console.warn('Spielstand konnte nicht geladen werden:', e);
    }
  }

  function saveState() {
    try {
      state.lastSavedAt = Date.now();
      // Erst überschreiben, wenn diese Sitzung lang genug gemessen hat
      if (!state.avgRate || state.playTime - ui.sessionStart >= RATE_WINDOW) state.avgRate = ui.baseRate;
      const v = VAULT[state.vaultLevel];
      state.home = { // Startseite der Game-Box: Ertrag seit dem Speichern und Bautrupps
        full: OFFLINE_FULL, share: v.share, left: Math.max(0, v.hours * HOUR - state.vaultSecs), ends: allJobs().map(j => j.end), ship: state.ship && { status: state.ship.status, end: state.ship.end }
      };
      const goal = GOALS[state.goalIdx]; // zeigt die Startseite der Game-Box an
      state.goalNow = goal ? { title: goal.title, have: Math.min(goalProgress(goal), goal.target), target: goal.target } : null;
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Speichern fehlgeschlagen:', e);
    }
  }

  // Zurück auf der Insel: Tresor füllen, fertige Baustellen abschließen, alles in einem Fenster zeigen
  function comeBack(seconds, fromLoad = false) {
    const rate = state.avgRate || 0;
    const finished = finishJobs(fromLoad);
    if (shipReturns()) finished.push('Das Handelsschiff ist zurück');
    if (seconds >= 15 && seconds < 120 && rate > 0) {
      const earned = Math.floor(rate * seconds);
      if (earned > 0) { addBytes(earned); showToast(`Während du weg warst: +${fmt(earned)} B`, 'gold'); }
    } else if (seconds >= 120 && rate > 0) {
      const v = VAULT[state.vaultLevel];
      const used = Math.max(0, Math.min(seconds, v.hours * HOUR - state.vaultSecs));
      state.vaultSecs += used;
      state.vault += Math.floor(rate * (Math.min(used, OFFLINE_FULL) + Math.max(0, used - OFFLINE_FULL) * v.share));
    }
    if (state.vault < 1 && !(finished.length && seconds >= 120)) return;
    const full = state.vaultSecs >= VAULT[state.vaultLevel].hours * HOUR - 1;
    const free = freeCrews();
    $('offline-text').innerHTML = seconds >= 120 ? `Du warst <strong>${formatDuration(seconds * 1000)}</strong> weg.` : 'Dein Tresor wartet noch auf dich.';
    $('offline-vault').classList.toggle('hidden', state.vault < 1);
    setHTML('offline-earned', `${uiIcon('vault')}+${fmt(state.vault)} B`);
    $('offline-full').classList.toggle('hidden', !full);
    $('offline-done').innerHTML = finished.map(t => `<li>${uiIcon('check')}${t}</li>`).join('');
    $('offline-crews').textContent = free ? (free === 1 ? 'Ein Bautrupp ist frei.' : `${free} Bautrupps sind frei.`) : '';
    $('btn-collect').textContent = state.vault >= 1 ? 'Einsammeln' : 'Weiter';
    openModal('modal-offline');
  }

  function collectVault() {
    if (state.vault >= 1) { addBytes(state.vault); AudioEngine.fanfare(); }
    state.vault = 0;
    state.vaultSecs = 0;
    saveState();
  }

  function addBytes(amount) {
    state.bytes += amount;
    state.totalBytesEarned += amount;
  }

  function fmt(n) {
    const de = (v, digits) => v.toLocaleString('de-DE', { maximumFractionDigits: digits });
    if (n < 10 && n % 1) return de(n, 1);
    if (n < 10000) return de(Math.floor(n), 0);
    if (n < 1e6) return `${de(Math.floor(n / 100) / 10, 1)}K`;
    if (n < 1e9) return `${de(Math.floor(n / 1e4) / 100, 2)} Mio`;
    return `${de(Math.floor(n / 1e7) / 100, 2)} Mrd`;
  }

  // ── 5. Regeln ─────────────────────────────────────────────────────────────
  const inBounds = (x, y) => x >= 0 && y >= 0 && x < state.gridSize && y < state.gridSize;
  const isCoast = (x, y) => x === 0 || y === 0 || x === state.gridSize - 1 || y === state.gridSize - 1;
  const at = (x, y) => (inBounds(x, y) ? state.grid[y][x] : null);

  function forEachBuilding(fn) {
    for (let y = 0; y < state.gridSize; y++) {
      for (let x = 0; x < state.gridSize; x++) {
        if (state.grid[y][x]) fn(state.grid[y][x], x, y);
      }
    }
  }
  function countType(type) {
    let n = 0;
    forEachBuilding(b => { if (b.type === type) n++; });
    return n;
  }

  function getCost(type) {
    const def = BUILDINGS[type];
    if (!def.makes) return def.cost;
    const raw = def.cost * Math.pow(COST_GROWTH, countType(type));
    return raw < 100 ? Math.round(raw) : Math.round(raw / 5) * 5;
  }
  const maxLevel = (def) => (def.upgradeCosts ? 3 : 10);
  function getUpgradeCost(b) {
    const def = BUILDINGS[b.type];
    if (!def.upgradable || b.level >= maxLevel(def)) return null;
    return def.upgradeCosts ? def.upgradeCosts[b.level + 1] : def.cost * UPGRADE_FACTOR[b.level + 1];
  }
  const getRefund = (b) => b.paid ?? BUILDINGS[b.type].cost;

  function unlockedSet() {
    const set = new Set(START_UNLOCKS);
    GOALS.slice(0, state.goalIdx).forEach(g => (g.unlock || []).forEach(id => set.add(id)));
    PLANS.forEach(p => { if (state.planLevels[p.id] && BUILDINGS[p.id]) set.add(p.id); });
    forEachBuilding(b => set.add(b.type));
    return set;
  }

  function getLogisticsCycle(b) {
    return BUILDINGS[b.type].levelCycles[b.level] * (state.techs.tech_oil ? 0.5 : 1);
  }

  function hasPavilion(x, y) {
    return DIRS.some(d => at(x + d.dx, y + d.dy)?.type === 'pavilion');
  }

  function hasWindmill(x, y) {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (at(x + dx, y + dy)?.type === 'windmill') return true;
    return false;
  }
  const buildTime = (seconds) => Math.round(seconds * (1 - 0.1 * (state.planLevels.handbook || 0)));

  function getSpeed(x, y, b) {
    const def = BUILDINGS[b.type];
    let mult = LEVEL_SPEED[b.level];
    if (def.bonusTerrain && state.terrain[y][x] === def.bonusTerrain) mult *= 1.25;
    if (hasPavilion(x, y)) mult *= 1.2;
    if (hasWindmill(x, y)) mult *= 1.25;
    if (def.cat === 'extract' && state.techs.tech_tools) mult *= 1.2;
    if (def.tier === 1 && state.techs.tech_furnace) mult *= 1.25;
    if (def.tier === 3 && state.techs.tech_quantum) mult *= 1.25;
    return mult;
  }

  function getSellPrice(sellerType, resId) {
    let val = RESOURCES[resId].val;
    if (sellerType === 'cafe' && (resId === 'berry' || resId === 'tart')) val *= state.techs.tech_gastro ? 1.7 : 1.4;
    if (sellerType === 'dock') val *= state.techs.tech_export ? 1.6 : 1.35;
    if (sellerType === 'bazaar') val *= 1.8;
    if (state.techs.tech_trade) val *= 1.15;
    return val * (1 + state.stars * 0.1) * (1 + 0.05 * (state.planLevels.fame || 0));
  }

  const storageCap = () => (state.techs.tech_logistics ? 25 : 10);

  // Passt das Gut grundsätzlich zum Gebäude? (unabhängig davon, ob gerade Platz ist)
  function fits(b, resId) {
    if (!b) return false;
    const def = BUILDINGS[b.type];
    if (def.cat === 'extract' || ['pavilion', 'windmill', 'lighthouse'].includes(b.type)) return false;
    if (def.cat === 'process') return resId ? !!def.inputs[resId] : true;
    return true;
  }
  function hasRoom(b, resId, moveDir) {
    const def = BUILDINGS[b.type];
    if (def.cat === 'process') return (b.inBuf[resId] || 0) < 4;
    if (b.type === 'conveyor') return !b.item && b.dir !== opposite(moveDir);
    if (b.type === 'bridge') return moveDir % 2 === 0 ? !b.nsItem : !b.ewItem;
    if (b.type === 'storage') return (b.store[resId] || 0) < storageCap();
    return true;
  }
  // Wartet eine Fabrik länger auf eine andere Zutat als resId?
  const starvesForOther = (b, resId) => !!b && BUILDINGS[b.type].cat === 'process' && (b.idle || 0) > 4 &&
    Object.entries(BUILDINGS[b.type].inputs).some(([r, q]) => r !== resId && (b.inBuf[r] || 0) < q);
  // Auf einem gemischten Band würde ein überzähliges Gut die fehlende Zutat dahinter für immer blockieren.
  // Dann wird es aussortiert: Es wird angenommen, zählt aber nicht zum Vorrat.
  function clearsClog(x, y, b, resId, moveDir) {
    const from = at(x - DIRS[moveDir].dx, y - DIRS[moveDir].dy);
    if (!from || (from.type !== 'conveyor' && from.type !== 'bridge')) return false;
    if (b.type === 'storage') return DIRS.some(d => starvesForOther(at(x + d.dx, y + d.dy), resId));
    return starvesForOther(b, resId);
  }
  const canAccept = (x, y, resId, moveDir) => {
    const b = at(x, y);
    return fits(b, resId) && (hasRoom(b, resId, moveDir) || clearsClog(x, y, b, resId, moveDir));
  };

  function pushItem(fx, fy, tx, ty, resId, moveDir) {
    const b = state.grid[ty][tx];
    const def = BUILDINGS[b.type];
    if (b.type === 'conveyor') { b.item = { res: resId, prog: 0 }; return; }
    if (b.type === 'bridge') {
      b[moveDir % 2 === 0 ? 'nsItem' : 'ewItem'] = { res: resId, dir: moveDir, prog: 0 };
      return;
    }
    spawnItemGlideFX(fx, fy, tx, ty, resId);
    if (def.cat === 'process') { b.inBuf[resId] = Math.min(4, (b.inBuf[resId] || 0) + 1); return; }
    if (b.type === 'storage') { b.store[resId] = Math.min(storageCap(), (b.store[resId] || 0) + 1); return; }

    const earned = getSellPrice(b.type, resId);
    addBytes(earned);
    state.sold[resId] = (state.sold[resId] || 0) + 1;
    ui.sales.push({ t: state.playTime, amt: earned, base: earned / (ui.rushLeft > 0 ? RUSH_SPEED : 1), res: resId });
    onSold(resId, earned);
    if (ui.delivery && ui.delivery.res === resId) {
      ui.delivery.have++;
      if (ui.delivery.have >= ui.delivery.need) finishDelivery();
    }
    spawnPopupFX(tx, ty, `+${fmt(earned)}`);
    AudioEngine.sell();
  }

  // ── 6. Simulation ─────────────────────────────────────────────────────────
  function tryOutput(x, y, resId, dir) {
    const tx = x + DIRS[dir].dx, ty = y + DIRS[dir].dy;
    if (!canAccept(tx, ty, resId, dir)) return false;
    pushItem(x, y, tx, ty, resId, dir);
    return true;
  }

  const hasInputs = (b, def) => !def.inputs || Object.entries(def.inputs).every(([r, q]) => (b.inBuf[r] || 0) >= q);

  function finishCycle(b, def, x, y) {
    if (def.inputs) for (const [r, q] of Object.entries(def.inputs)) b.inBuf[r] -= q;
    const qty = def.inputs && state.techs.tech_double && Math.random() < 0.15 ? 2 : 1;
    for (let i = 0; i < qty && b.outBuf.length < 3; i++) {
      b.outBuf.push(def.output);
      state.produced[def.output] = (state.produced[def.output] || 0) + 1;
    }
  }

  function stepSimulation(dt) {
    state.playTime += dt;
    forEachBuilding((b, x, y) => {
      const def = BUILDINGS[b.type];
      if (def.makes) {
        b.jammed = b.outBuf.length >= 3;
        if (!b.jammed) {
          if (hasInputs(b, def)) {
            b.idle = 0;
            b.prog += dt * getSpeed(x, y, b) / def.cycle;
            if (b.prog >= 1) { b.prog = Math.min(b.prog - 1, 0.99); finishCycle(b, def, x, y); }
          } else {
            b.prog = 0;
            b.idle = (b.idle || 0) + dt;
          }
        }
        if (b.outBuf.length && tryOutput(x, y, b.outBuf[0], b.dir)) b.outBuf.shift();
      } else if (b.type === 'conveyor') {
        if (!b.item) return;
        b.item.prog = Math.min(1, b.item.prog + dt / getLogisticsCycle(b));
        if (b.item.prog >= 1) {
          const { res } = b.item;
          if (tryOutput(x, y, res, b.dir)) b.item = null;
        }
      } else if (b.type === 'bridge') {
        for (const lane of ['nsItem', 'ewItem']) {
          const item = b[lane];
          if (!item) continue;
          item.prog = Math.min(1, item.prog + dt / getLogisticsCycle(b));
          if (item.prog >= 1 && tryOutput(x, y, item.res, item.dir)) b[lane] = null;
        }
      } else if (b.type === 'storage') {
        b.outTimer = (b.outTimer || 0) + dt;
        if (b.outTimer < 0.15) return;
        b.outTimer = 0;
        for (let step = 0; step < 4; step++) {
          const dir = ((b.rrIdx || 0) + step) % 4;
          const target = at(x + DIRS[dir].dx, y + DIRS[dir].dy);
          // Fabriken werden ringsum versorgt, alles andere nur in Pfeilrichtung
          if (!target || (BUILDINGS[target.type].cat !== 'process' && dir !== b.dir)) continue;
          const res = Object.keys(b.store).find(r => b.store[r] > 0 && tryOutput(x, y, r, dir));
          if (res) { b.store[res]--; b.rrIdx = (dir + 1) % 4; break; }
        }
      }
    });
  }

  // Woran hakt es gerade? Wird als Blase über dem Gebäude gezeigt.
  function getProblem(b, x, y) {
    const def = BUILDINGS[b.type];
    if (!def.makes) return null;
    const d = DIRS[b.dir];
    if (!fits(at(x + d.dx, y + d.dy), def.output)) return { kind: 'noout', text: 'Kein Abnehmer in Pfeilrichtung' };
    if (b.jammed) return { kind: 'jam', text: 'Ausgang staut sich' };
    if ((b.idle || 0) > 3) {
      const missing = Object.entries(def.inputs).find(([r, q]) => (b.inBuf[r] || 0) < q)?.[0];
      if (missing) return { kind: 'starve', res: missing, text: `Wartet auf ${RESOURCES[missing].name}` };
    }
    return null;
  }

  // ── 7. Ziele, Rausch, Eilaufträge, Treibgut ───────────────────────────────
  function goalProgress(g) {
    const sum = (map, list) => list.reduce((n, r) => n + (map[r] || 0), 0);
    if (g.build) return countType(g.build);
    if (g.sold) return sum(state.sold, g.sold);
    if (g.made) return sum(state.produced, g.made);
    if (g.size) return state.gridSize;
    if (g.center) return state.center;
    if (g.level) { let max = 0; forEachBuilding(b => { max = Math.max(max, b.level); }); return max; }
    return 0;
  }

  function checkGoals() {
    const goal = GOALS[state.goalIdx];
    if (!goal || goalProgress(goal) < goal.target) return;
    state.goalIdx++;
    addBytes(goal.reward);
    (goal.unlock || []).forEach(id => ui.fresh.add(id));
    showBanner({ title: goal.title, reward: goal.reward, unlock: goal.unlock || [] });
    suggestForGoal();
    saveState();
    renderAll();
  }

  // Shop springt zur passenden Kategorie, wenn der Spieler gerade nichts baut
  function suggestForGoal() {
    const want = GOALS[state.goalIdx]?.want;
    if (want && !ui.selectedBuild) ui.activeCat = BUILDINGS[want].cat;
  }

  function checkAchievements() {
    let built = 0, storages = 0, lv5 = false;
    forEachBuilding(b => { built++; if (b.type === 'storage') storages++; if (b.level >= 5) lv5 = true; });
    const p = state.produced, s = state.sold;
    const done = {
      ach_first_chain: p.planks || p.copper || p.wafer,
      ach_furniture: s.furniture,
      ach_bakery: p.tart >= 25,
      ach_rush: state.rushesUsed > 0,
      ach_delivery: state.deliveriesDone >= 5,
      ach_crates: state.cratesCaught >= 10,
      ach_tight_fit: built >= 20,
      ach_splitter: storages >= 3,
      ach_upgrade3: lv5,
      ach_chip: p.chip,
      ach_bot: s.bot,
      ach_expand_9: state.gridSize >= 9,
      ach_tech_all: TECHS.every(t => state.techs[t.id]),
      ach_rich: state.totalBytesEarned >= 5e6
    };
    for (const a of ACHIEVEMENTS) {
      if (!done[a.id] || state.achievements[a.id]) continue;
      state.achievements[a.id] = true;
      addBytes(a.reward);
      showToast(`${a.name}: +${fmt(a.reward)} B`, 'gold', 'trophy');
    }
  }

  function startRush() {
    if (state.rush < 100 || ui.rushLeft > 0) return;
    state.rush = 0;
    state.rushesUsed++;
    countDaily('rush');
    ui.rushLeft = RUSH_SECONDS;
    document.body.classList.add('rush');
    AudioEngine.rush();
    renderRush();
  }

  function updateFlow(dt) {
    if (ui.rushLeft > 0) {
      ui.rushLeft -= dt;
      if (ui.rushLeft <= 0) { ui.rushLeft = 0; document.body.classList.remove('rush'); }
    } else if (ui.sales.length) {
      state.rush = Math.min(100, state.rush + dt * RUSH_FILL_PER_SEC);
    }
    if (ui.baseRate > 0) {
      ui.crateIn -= dt;
      if (ui.crateIn <= 0) { ui.crateIn = rand(CRATE_GAP) * (countType('lighthouse') ? 0.5 : 1); spawnCrate(); }
    }
    updateDelivery(dt);
  }

  function spawnCrate() {
    const el = document.createElement('button');
    el.className = 'crate';
    el.type = 'button';
    el.setAttribute('aria-label', 'Treibgut einsammeln');
    el.innerHTML = svgWrap('<rect x="2" y="4" width="12" height="9" fill="#754930"/><rect x="3" y="5" width="10" height="7" fill="#D99B66"/><rect x="3" y="8" width="10" height="1" fill="#754930"/><rect x="6" y="6" width="4" height="5" fill="#F4B942"/><rect x="7" y="7" width="2" height="2" fill="#754930"/><rect x="0" y="13" width="16" height="1" fill="#F4FBFD"/>');
    el.addEventListener('animationend', (e) => { if (e.target === el) el.remove(); });
    el.addEventListener('pointerdown', () => {
      const reward = Math.max(20, Math.round(ui.baseRate * 30));
      const box = el.getBoundingClientRect();
      addBytes(reward);
      state.cratesCaught++;
      countDaily('crate');
      state.rush = Math.min(100, state.rush + 20);
      AudioEngine.crate();
      floatText(box.left + box.width / 2, box.top, `+${fmt(reward)} B`);
      el.remove();
    });
    document.getElementById('water-lane').replaceChildren(el);
  }

  // Eilauftrag: etwas mehr, als die Insel von allein schafft – Anschubsen und Rausch helfen
  function updateDelivery(dt) {
    if (ui.delivery) {
      ui.delivery.left -= dt;
      if (ui.delivery.left <= 0) {
        ui.delivery = null;
        ui.deliveryIn = rand(DELIVERY_GAP);
        showToast('Eilauftrag verpasst. Der nächste kommt bald!', 'ok');
        renderDelivery();
      }
      return;
    }
    if (state.goalIdx < DELIVERY_FROM_GOAL || !ui.sales.length) return;
    ui.deliveryIn -= dt;
    if (ui.deliveryIn > 0) return;
    const sale = ui.sales[Math.floor(Math.random() * ui.sales.length)];
    const same = ui.sales.filter(s => s.res === sale.res);
    const perSecond = same.reduce((n, s) => n + s.base / s.amt, 0) / RATE_WINDOW;
    const need = Math.max(4, Math.round(perSecond * DELIVERY_SECONDS * 1.2));
    ui.delivery = { res: sale.res, need, have: 0, left: DELIVERY_SECONDS, reward: Math.round(need * sale.amt * 1.5) };
    AudioEngine.rotate();
    renderDelivery();
  }
  function finishDelivery() {
    const { reward } = ui.delivery;
    addBytes(reward);
    state.rush = Math.min(100, state.rush + 35);
    state.deliveriesDone++;
    countDaily('deliver');
    ui.delivery = null;
    ui.deliveryIn = rand(DELIVERY_GAP);
    showBanner({ title: 'Eilauftrag geschafft!', reward, unlock: [] });
    renderDelivery();
  }

  // ── 7b. Handelsschiff ─────────────────────────────────────────────────────
  function onSold(resId, earned) {
    countDaily('sell', 1, resId);
    countDaily('earn', earned);
    if (state.ship?.status !== 'port') return;
    const crate = state.ship.crates.find(c => c.res === resId && c.have < c.need);
    if (!crate) return;
    crate.have++;
    if (crate.have >= crate.need) {
      AudioEngine.crate();
      showToast(`Kiste voll: ${RESOURCES[crate.res].name}`, 'gold');
    }
  }

  const fullCrates = () => state.ship.crates.filter(c => c.have >= c.need).length;

  // Drei Kisten mit Waren, die gerade wirklich verkauft werden, das Wertvollste zuerst
  function packCrates(mix = false) {
    const rates = Object.entries(state.resRate).filter(([r, n]) => RESOURCES[r] && n > 0).sort((a, b) => RESOURCES[b[0]].val - RESOURCES[a[0]].val);
    if (!rates.length) return null;
    if (mix) rates.sort(() => Math.random() - 0.5);
    const pick = [0, 1, 2].map(i => rates[i % rates.length]);
    return pick.map(([res, n]) => ({ res, have: 0, need: Math.max(4, Math.round(n * SHIP_LOAD_SECONDS / pick.filter(p => p[0] === res).length)) }));
  }

  function dockShip(mix = false) {
    const crates = packCrates(mix);
    if (!crates) return false;
    state.ship = { status: 'port', crates };
    return true;
  }

  // Ist die Fahrt vorbei? Liefert true genau dann, wenn das Schiff gerade angekommen ist
  function shipReturns() {
    const s = state.ship;
    if (s?.status !== 'sea' || s.end > Date.now()) return false;
    s.status = 'home';
    return true;
  }

  function updateShip() {
    swapDeadCrates();
    if (shipReturns()) { AudioEngine.fanfare(); showToast('Das Handelsschiff ist zurück!', 'gold'); saveState(); }
    if (!state.ship && state.goalIdx >= SHIP_FROM_GOAL && dockShip()) {
      showBanner({ title: 'Ein Handelsschiff legt an! Tippe es an.', reward: 0, unlock: [] });
      saveState();
    }
  }

  // Umgebaut? Leere Kisten für Waren, die niemand mehr verkauft, bekommen etwas Aktuelles
  function swapDeadCrates() {
    if (state.ship?.status !== 'port' || state.playTime - ui.sessionStart < 60) return;
    for (const c of state.ship.crates) {
      if (c.have || state.resRate[c.res]) { c.idleAt = 0; continue; }
      c.idleAt = c.idleAt || state.playTime;
      if (state.playTime - c.idleAt < 30) continue;
      const used = state.ship.crates.map(x => x.res);
      const fresh = packCrates();
      if (fresh) Object.assign(c, fresh.find(n => !used.includes(n.res)) || fresh[0], { idleAt: 0 });
    }
  }

  function sendShip() {
    const full = fullCrates();
    if (!full || state.ship.status !== 'port') return;
    const seconds = SHIP_TIME * (countType('lighthouse') ? 2 / 3 : 1);
    state.ship = { status: 'sea', full, start: Date.now(), end: Date.now() + seconds * 1000, reward: Math.round((ui.baseRate || state.avgRate) * SHIP_LOAD_SECONDS * full) };
    AudioEngine.build();
    saveState();
    renderShip();
    renderShipModal();
  }

  function unloadShip() {
    const s = state.ship;
    if (s?.status !== 'home') return;
    state.plans += s.full;
    addBytes(s.reward);
    AudioEngine.fanfare();
    showToast(`${s.full === 1 ? 'Ein Bauplan' : `${s.full} Baupläne`} und +${fmt(s.reward)} B`, 'gold', 'blueprint');
    state.ship = null;
    dockShip();
    saveState();
    renderAll();
    renderShipModal();
  }

  function buyPlan(p) {
    const cost = planCost(p, state.planLevels[p.id] || 0);
    if (!cost || state.plans < cost) return;
    state.plans -= cost;
    state.planLevels[p.id] = (state.planLevels[p.id] || 0) + 1;
    if (BUILDINGS[p.id]) { ui.fresh.add(p.id); showBanner({ title: 'Neuer Bauplan!', reward: 0, unlock: [p.id] }); }
    else { AudioEngine.fanfare(); showToast(`${p.name} Stufe ${state.planLevels[p.id]}`, 'gold'); }
    saveState();
    renderAll();
    renderShipModal();
  }

  // ── 7c. Tagesaufträge ─────────────────────────────────────────────────────
  const QUEST_TEXT = {
    sell: q => `Verkaufe ${fmt(q.need)} ${RESOURCES[q.res].name}`,
    earn: q => `Verdiene ${fmt(q.need)} B`,
    nudge: q => `Schubse ${q.need}-mal ein Gebäude an`,
    rush: q => `Zünde ${q.need}-mal den Byte-Rausch`,
    crate: q => `Fische ${q.need} Kisten aus dem Wasser`,
    deliver: () => 'Schaffe einen Eilauftrag'
  };
  const questDone = (q) => q.have >= q.need;

  function countDaily(kind, n = 1, res) {
    for (const q of state.daily?.list || []) if (q.kind === kind && (!q.res || q.res === res)) q.have = Math.min(q.need, q.have + n);
  }

  const today = () => new Date(Date.now()).toLocaleDateString('sv-SE'); // JJJJ-MM-TT in Ortszeit

  function updateDaily() {
    if (state.goalIdx < DAILY_FROM_GOAL || (state.daily && state.daily.day >= today())) return;
    const sold = Object.entries(state.resRate).filter(([r, n]) => RESOURCES[r] && n > 0);
    if (!sold.length) return;
    // Fertiges von gestern geht nicht verloren
    state.daily?.list.filter(q => questDone(q) && !q.claimed).forEach(claimQuest);
    const rate = ui.baseRate || state.avgRate;
    const any = (list) => list.splice(Math.floor(Math.random() * list.length), 1)[0];
    const [res, perSec] = any(sold);
    const round = (n) => { const p = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1); return Math.max(1, Math.round(n / p) * p); };
    const small = [{ kind: 'nudge', need: 40 }, { kind: 'rush', need: 2 }, { kind: 'crate', need: 3 }];
    if (state.goalIdx >= DELIVERY_FROM_GOAL) small.push({ kind: 'deliver', need: 1 });
    const list = [any([{ kind: 'sell', res, need: Math.max(5, round(perSec * 180)) }, { kind: 'earn', need: round(rate * 240) }]), any(small), any(small)];
    const reward = Math.max(50, round(rate * 150));
    state.daily = { day: today(), list: list.map(q => ({ ...q, have: 0, reward, claimed: false })) };
    saveState();
  }

  function claimQuest(q) {
    if (!questDone(q) || q.claimed) return;
    q.claimed = true;
    addBytes(q.reward);
    AudioEngine.fanfare();
    if (state.daily.list.every(x => x.claimed)) {
      state.tickets++;
      showToast('Alle drei geschafft: 1 Zeitgutschein!', 'gold', 'hourglass');
    } else showToast(`Tagesauftrag: +${fmt(q.reward)} B`, 'gold');
    saveState();
    renderTopBar();
  }

  function useTicket(end) {
    const job = allJobs().find(j => j.end === end);
    if (!job || state.tickets < 1) return;
    state.tickets--;
    job.end -= TICKET_SECONDS * 1000;
    job.start -= TICKET_SECONDS * 1000;
    AudioEngine.build();
    finishJobs();
    saveState();
    renderAll();
  }

  // ── 8. Insel vergrößern & neue Insel ──────────────────────────────────────
  function formatDuration(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    const d = Math.floor(s / 86400), h = Math.floor(s / 3600), m = Math.floor(s / 60);
    if (d) return `${d} T ${h % 24} Std`;
    if (h) return m % 60 ? `${h} Std ${m % 60} Min` : `${h} Std`;
    if (m >= 10 || (m && s % 60 === 0)) return `${m} Min`;
    return `${m}:${String(s % 60).padStart(2, '0')}`;
  }

  // Jede Arbeit belegt einen Bautrupp, egal ob am Gebäude, am Zentrum, an der Insel oder am Tresor
  function allJobs() {
    const list = [...state.jobs];
    forEachBuilding(b => { if (b.job) list.push(b.job); });
    return list;
  }
  const freeCrews = () => Math.max(0, state.crews - allJobs().length);
  const runningJob = (kind) => state.jobs.find(j => j.kind === kind);
  const nextFree = () => Math.min(...allJobs().map(j => j.end)) - Date.now();

  const jobName = (j) => j.kind === 'center' ? `Insel-Zentrum Level ${j.to}`
    : j.kind === 'expand' ? `Insel ${j.to}×${j.to}`
    : j.kind === 'vault' ? `Tresor Level ${j.to}` : `${BUILDINGS[j.type].name} Level ${j.to}`;

  // Die drei Arbeiten im Insel-Zentrum: nächste Stufe oder null, wenn alles fertig ist
  function nextStep(kind) {
    const to = (kind === 'center' ? state.center : kind === 'vault' ? state.vaultLevel : state.gridSize) + 1;
    const step = (kind === 'center' ? CENTER : kind === 'vault' ? VAULT : EXPANSIONS)[to];
    return step ? { ...step, to } : null;
  }

  // Geld abziehen und Trupp losschicken; liefert die Arbeit oder null
  function sendCrew(kind, cost, seconds, to, type) {
    if (state.bytes < cost) { showToast(`Dafür fehlen noch ${fmt(cost - state.bytes)} B.`, 'err'); return null; }
    if (!freeCrews()) { showToast(`Alle Bautrupps arbeiten. Der nächste ist in ${formatDuration(nextFree())} frei.`, 'err'); return null; }
    state.bytes -= cost;
    AudioEngine.build();
    const job = { kind, to, start: Date.now(), end: Date.now() + buildTime(seconds) * 1000 };
    if (type) job.type = type;
    return job;
  }

  function startStep(kind) {
    const step = nextStep(kind);
    if (!step || runningJob(kind)) return;
    if ((step.center || 0) > state.center) { showToast(`Dafür braucht es das Insel-Zentrum auf Level ${step.center}.`, 'err'); return; }
    const job = sendCrew(kind, step.cost, step.time, step.to);
    if (!job) return;
    state.jobs.push(job);
    saveState();
    renderAll();
  }

  function hireCrew() {
    const next = CREWS[state.crews + 1];
    if (!next || next.center > state.center || state.bytes < next.cost) return;
    state.bytes -= next.cost;
    state.crews++;
    AudioEngine.fanfare();
    showToast('Ein neuer Bautrupp ist da!', 'gold');
    saveState();
    renderAll();
  }

  // Schließt alles ab, dessen Zeit um ist, und liefert die Namen
  function finishJobs(fromLoad = false) {
    const now = Date.now(), done = [];
    forEachBuilding((b, x, y) => {
      if (!b.job || b.job.end > now) return;
      b.level = b.job.to;
      done.push(jobName(b.job));
      delete b.job;
      if (!fromLoad) spawnPopupFX(x, y, `Level ${b.level}!`);
    });
    for (const j of state.jobs.filter(j => j.end <= now)) {
      state.jobs.splice(state.jobs.indexOf(j), 1);
      done.push(jobName(j));
      if (j.kind === 'center') state.center = j.to;
      else if (j.kind === 'vault') state.vaultLevel = j.to;
      else growIsland(j.to, fromLoad);
    }
    if (done.length && !fromLoad) {
      AudioEngine.fanfare();
      done.forEach(t => showToast(`Fertig: ${t}`, 'gold'));
      saveState();
      renderGridTiles();
      renderAll();
    }
    return done;
  }

  function growIsland(size, fromLoad) {
    const oldSize = state.gridSize;
    if (!(size > oldSize)) return;

    const shift = oldSize % 2 === 0 ? 1 : 0; // 6→7 und 8→9 wachsen nach oben links, damit alles mittig bleibt
    const grid = emptyGrid(size), terrain = emptyGrid(size);
    const fresh = [];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const ox = x - shift, oy = y - shift;
        if (ox >= 0 && oy >= 0 && ox < oldSize && oy < oldSize) {
          grid[y][x] = state.grid[oy][ox];
          terrain[y][x] = state.terrain[oy][ox];
        } else fresh.push([x, y]);
      }
    }
    // Von jeder Bodenart kommt mindestens ein Feld dazu
    Object.keys(TERRAIN_BONUSES).forEach(kind => {
      const [x, y] = fresh.splice(Math.floor(Math.random() * fresh.length), 1)[0];
      terrain[y][x] = kind;
    });
    Object.assign(state, { gridSize: size, grid, terrain });
    if (ui.selectedTile) ui.selectedTile = { x: ui.selectedTile.x + shift, y: ui.selectedTile.y + shift };
    ui.moving = null;
    cancelPress();
    if (!fromLoad) buildGridDOM(oldSize, shift);
  }

  const starsForNewIsland = () => Math.floor(Math.cbrt(state.totalBytesEarned / 2.5e6));

  function startNewIsland() {
    const gain = starsForNewIsland();
    if (state.gridSize < PRESTIGE_SIZE || gain < 1) return;
    const achievements = state.achievements;
    const { crews, plans, planLevels, tickets, daily, ship } = state;
    freshIsland(state.stars + gain, { crews, plans, planLevels, tickets, daily, ship: ship?.status === 'port' ? null : ship });
    state.achievements = achievements;
    saveState();
    AudioEngine.fanfare();
    showBanner({ title: `Neue Insel! Sterne insgesamt: ${state.stars}`, reward: 0, unlock: [] });
  }

  function freshIsland(stars, keep = {}) {
    state = Object.assign(createDefaultState(stars), keep);
    Object.assign(ui, {
      selectedTile: null, selectedBuild: null, demolishMode: false, moving: null, activeCat: 'extract',
      sales: [], rate: 0, baseRate: 0, sessionStart: 0, rushLeft: 0, delivery: null, crateIn: 25, deliveryIn: 20, banners: []
    });
    ui.fresh.clear();
    document.body.classList.remove('rush');
    closeModals();
    saveState();
    buildGridDOM();
    renderAll();
  }

  // ── 9. Bauen & Ausrichten ─────────────────────────────────────────────────
  // Zeigt das Gebäude an (x, y) in Richtung `side` auf uns?
  const feedsFrom = (x, y, side) => {
    const nb = at(x + DIRS[side].dx, y + DIRS[side].dy);
    return !!nb && BUILDINGS[nb.type].rotatable && nb.dir === opposite(side);
  };

  // Welches Gut kommt hier vorbei? Bänder werden bis zur Quelle zurückverfolgt.
  function traceResource(x, y, depth = 0) {
    const b = at(x, y);
    if (b) {
      const def = BUILDINGS[b.type];
      if (def.makes) return def.output;
      if (b.type !== 'conveyor') return null;
      if (b.item) return b.item.res;
    }
    if (depth > 20) return null;
    for (let side = 0; side < 4; side++) {
      if (feedsFrom(x, y, side)) return traceResource(x + DIRS[side].dx, y + DIRS[side].dy, depth + 1);
    }
    return null;
  }

  // Sinnvollste Ausgangsrichtung: erst passende Fabrik, dann Lager/Band, dann Verkauf
  function bestDir(x, y, type, fallback = ui.buildDir) {
    const def = BUILDINGS[type];
    const res = def.output || traceResource(x, y);
    let best = null, bestScore = 0;
    for (let d = 0; d < 4; d++) {
      const nb = at(x + DIRS[d].dx, y + DIRS[d].dy);
      if (!nb || feedsFrom(x, y, d) || !fits(nb, res)) continue;
      const cat = BUILDINGS[nb.type].cat;
      const score = (cat === 'process' ? 5 : cat === 'sell' ? 4 : 3) + (d === fallback ? 0.5 : 0);
      if (score > bestScore) { bestScore = score; best = d; }
    }
    if (best !== null) return best;
    if (type === 'conveyor') {
      for (let side = 0; side < 4; side++) if (feedsFrom(x, y, side)) return opposite(side);
    }
    return fallback;
  }

  // Nachbarn, die ins Leere zeigen, docken an das neue Gebäude an
  function connectNeighbors(x, y) {
    const b = state.grid[y][x];
    for (let side = 0; side < 4; side++) {
      const nx = x + DIRS[side].dx, ny = y + DIRS[side].dy;
      const nb = at(nx, ny);
      if (!nb || !BUILDINGS[nb.type].rotatable || nb.type === 'storage') continue;
      if (BUILDINGS[b.type].rotatable && b.dir === side) continue;
      const res = traceResource(nx, ny);
      const cur = at(nx + DIRS[nb.dir].dx, ny + DIRS[nb.dir].dy);
      if (cur !== b && !fits(cur, res) && fits(b, res)) nb.dir = opposite(side);
    }
  }

  function placeBuilding(x, y, type, dir = null, quiet = false) {
    const def = BUILDINGS[type];
    const cost = getCost(type);
    if (state.grid[y][x]) return false;
    if (def.coastOnly && !isCoast(x, y)) {
      showToast(`${def.name} braucht Wasser: Bau an den Rand.`, 'err');
      return false;
    }
    if (state.bytes < cost) {
      if (!quiet) showToast(`Dafür fehlen noch ${fmt(cost - state.bytes)} B.`, 'err');
      return false;
    }
    state.bytes -= cost;
    state.grid[y][x] = {
      type, dir: dir ?? (def.rotatable ? bestDir(x, y, type) : 1), level: 1, paid: cost, prog: 0,
      inBuf: {}, outBuf: [], store: {}, item: null, nsItem: null, ewItem: null, jammed: false, rrIdx: 0, idle: 0
    };
    connectNeighbors(x, y);
    ui.fresh.delete(type);
    AudioEngine.build();
    return true;
  }

  function commitBuild(x, y) {
    checkGoals();
    checkAchievements();
    saveState();
    renderGridTiles(x, y);
    renderAll();
  }

  function demolishAt(x, y) {
    const b = at(x, y);
    if (!b) return;
    // Viel Bauzeit steckt drin: erst nach dem zweiten Tippen abreißen
    if (b.job || (BUILDINGS[b.type].makes && b.level >= 3)) {
      if (ui.demolishSure?.b !== b || Date.now() - ui.demolishSure.at > 4000) {
        ui.demolishSure = { b, at: Date.now() };
        showToast(`${BUILDINGS[b.type].name} (Level ${b.level}) wirklich abreißen? Nochmal tippen.`, 'err');
        return;
      }
      if (Date.now() - ui.demolishSure.at < 350) return;
    }
    const refund = getRefund(b);
    state.bytes += refund;
    state.grid[y][x] = null;
    if (ui.selectedTile?.x === x && ui.selectedTile?.y === y) ui.selectedTile = null;
    AudioEngine.rotate();
    spawnPopupFX(x, y, `+${fmt(refund)}`);
    commitBuild();
  }

  function rotateAt(x, y) {
    const b = at(x, y);
    if (!b || !BUILDINGS[b.type].rotatable) return;
    b.dir = (b.dir + 1) % 4;
    AudioEngine.rotate();
    commitBuild();
  }

  function upgradeAt(x, y) {
    const b = at(x, y);
    const cost = b && getUpgradeCost(b);
    if (!cost || b.job) return;
    const belt = !BUILDINGS[b.type].makes;
    if (!belt && b.level > state.center) { openModal('modal-center'); return; }
    if (belt) { // Bänder gehen sofort, ohne Bautrupp
      if (state.bytes < cost) { showToast(`Dafür fehlen noch ${fmt(cost - state.bytes)} B.`, 'err'); return; }
      state.bytes -= cost;
      b.level++;
      AudioEngine.fanfare();
    } else {
      const job = sendCrew('building', cost, UPGRADE_TIME[b.level + 1], b.level + 1, b.type);
      if (!job) return;
      b.job = job;
    }
    b.paid = getRefund(b) + cost;
    commitBuild(x, y);
  }

  function moveTo(x, y) {
    const from = ui.moving;
    const b = at(from.x, from.y);
    ui.moving = null;
    if (!b || state.grid[y][x]) { renderGridTiles(); renderAll(); return; }
    if (BUILDINGS[b.type].coastOnly && !isCoast(x, y)) {
      showToast('Das Export-Dock braucht Wasser: Stell es an den Rand.', 'err');
      renderAll();
      return;
    }
    state.grid[from.y][from.x] = null;
    if (BUILDINGS[b.type].rotatable) b.dir = bestDir(x, y, b.type, b.dir);
    state.grid[y][x] = b;
    connectNeighbors(x, y);
    ui.selectedTile = { x, y };
    AudioEngine.build();
    commitBuild(x, y);
  }

  function nudgeAt(x, y) {
    const b = at(x, y);
    const def = BUILDINGS[b.type];
    if (!def.makes) return;
    if (b.jammed) return;
    if (!hasInputs(b, def)) {
      const missing = Object.entries(def.inputs).find(([r, q]) => (b.inBuf[r] || 0) < q)[0];
      spawnPopupFX(x, y, `${resIcon(missing)} fehlt`);
      return;
    }
    b.prog += NUDGE * (state.techs.tech_hands ? 2 : 1);
    if (b.prog >= 1) { b.prog = 0; finishCycle(b, def, x, y); }
    if (ui.rushLeft <= 0) state.rush = Math.min(100, state.rush + RUSH_FILL_PER_NUDGE);
    countDaily('nudge');
    AudioEngine.nudge();
    spawnSparkFX(x, y, RESOURCES[def.output].color);
  }


  // ── 10. Effekte ───────────────────────────────────────────────────────────
  const $ = (id) => document.getElementById(id);

  function updateTileSize() {
    const rect = document.querySelector('.island-viewport').getBoundingClientRect();
    const s = state.gridSize;
    const avail = Math.min(rect.width - 28, rect.height - 60);
    ui.tileSizePx = Math.max(28, Math.min(96, Math.floor((avail - (s - 1) * 2 - 14) / s)));
    document.documentElement.style.setProperty('--tile-size', `${ui.tileSizePx}px`);
    document.documentElement.style.setProperty('--grid-size', s);
  }

  const tileCenter = (x, y) => ({
    cx: x * (ui.tileSizePx + 2) + ui.tileSizePx / 2,
    cy: y * (ui.tileSizePx + 2) + ui.tileSizePx / 2
  });

  function addFX(cls, x, y, ms, html = '') {
    const layer = $('island-fx-layer');
    if (layer.childElementCount > 120) return null;
    const { cx, cy } = tileCenter(x, y);
    const el = document.createElement('div');
    el.className = cls;
    el.style.left = `${cx}px`;
    el.style.top = `${cy}px`;
    el.innerHTML = html;
    layer.appendChild(el);
    setTimeout(() => el.remove(), ms);
    return el;
  }
  function spawnItemGlideFX(fx, fy, tx, ty, resId) {
    const el = addFX('fx-item', fx, fy, 260, resIcon(resId));
    if (!el) return;
    const step = ui.tileSizePx + 2;
    el.animate(
      [{ transform: 'translate(-50%,-50%)' }, { transform: `translate(calc(-50% + ${(tx - fx) * step}px), calc(-50% + ${(ty - fy) * step}px))` }],
      { duration: 250, easing: 'ease-in', fill: 'forwards' }
    );
  }
  const spawnPopupFX = (x, y, html) => addFX('fx-popup', x, y, 900, html);
  const spawnSmokeFX = (x, y) => addFX('fx-smoke', x, y, 1120);
  function spawnSparkFX(x, y, color) {
    for (let i = 0; i < 4; i++) {
      const el = addFX('fx-spark', x, y, 380);
      if (!el) return;
      el.style.background = color;
      const a = Math.random() * Math.PI * 2, r = ui.tileSizePx * (0.35 + Math.random() * 0.25);
      el.animate(
        [{ transform: 'translate(-50%,-50%)', opacity: 1 }, { transform: `translate(${Math.cos(a) * r}px, ${Math.sin(a) * r}px)`, opacity: 0 }],
        { duration: 360, easing: 'ease-out', fill: 'forwards' }
      );
    }
  }
  function floatText(px, py, text) {
    const el = document.createElement('div');
    el.className = 'float-text';
    el.textContent = text;
    el.style.left = `${px}px`;
    el.style.top = `${py}px`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1100);
  }
  function showToast(msg, kind = 'ok', icon = '') {
    const wrap = $('toast-container');
    while (wrap.childElementCount > 2) wrap.firstChild.remove();
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.textContent = msg;
    if (icon) el.insertAdjacentHTML('afterbegin', uiIcon(icon));
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 3000);
  }

  function showBanner(data) {
    ui.banners.push(data);
    if (!ui.bannerBusy) nextBanner();
  }
  function nextBanner() {
    const data = ui.banners.shift();
    const el = $('goal-banner');
    if (!data) { ui.bannerBusy = false; return; }
    ui.bannerBusy = true;
    el.innerHTML = `
      <div class="gb-title">${data.title}</div>
      ${data.reward ? `<div class="gb-reward">+${fmt(data.reward)} B</div>` : ''}
      ${data.unlock.length ? `<div class="gb-unlocks">${data.unlock.map(id => `<span class="gb-unlock">${getBuildingSVG(id)}<em>${BUILDINGS[id].name}</em></span>`).join('')}</div>` : ''}`;
    el.classList.add('show');
    AudioEngine.fanfare();
    setTimeout(() => {
      el.classList.remove('show');
      setTimeout(nextBanner, 260);
    }, data.unlock.length ? 2900 : 1900);
  }

  // ── 11. Insel zeichnen ────────────────────────────────────────────────────
  function buildGridDOM(oldSize = 0, shift = 0) {
    updateTileSize();
    const gridEl = $('island-grid');
    gridEl.innerHTML = '';
    ui.tiles = [];
    for (let y = 0; y < state.gridSize; y++) {
      ui.tiles.push([]);
      for (let x = 0; x < state.gridSize; x++) {
        const tile = document.createElement('div');
        tile.dataset.x = x;
        tile.dataset.y = y;
        const isNew = oldSize && (x < shift || y < shift || x >= oldSize + shift || y >= oldSize + shift);
        if (isNew) tile.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: Math.random() * 350, fill: 'backwards' });
        tile.addEventListener('pointerdown', (e) => onTilePointerDown(e, x, y));
        tile.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { ui.hoverTile = { x, y }; updateHighlights(); } });
        tile.addEventListener('pointerleave', () => { if (ui.hoverTile) { ui.hoverTile = null; updateHighlights(); } });
        gridEl.appendChild(tile);
        ui.tiles[y].push(tile);
      }
    }
    renderGridTiles();
  }

  function renderGridTiles(popX = -1, popY = -1) {
    ui.tiles.forEach((row, y) => row.forEach((tile, x) => {
      const b = state.grid[y][x];
      const bonus = state.terrain[y][x];
      const cls = ['tile'];
      if ((x + y) % 2) cls.push('alt');
      if (bonus) cls.push(TERRAIN_BONUSES[bonus].cls);
      if (b && BUILDINGS[b.type].makes && (hasPavilion(x, y) || hasWindmill(x, y))) cls.push('pavilion-buffed');
      if (ui.selectedTile?.x === x && ui.selectedTile?.y === y) cls.push('selected');
      if (ui.moving?.x === x && ui.moving?.y === y) cls.push('moving');
      tile.className = cls.join(' ');

      let html = '';
      if (bonus) html += `<span class="terrain-badge ${b ? 'small' : ''}" title="${TERRAIN_BONUSES[bonus].name}">${uiIcon(TERRAIN_BONUSES[bonus].icon)}</span>`;
      else if (!b && (x * 7 + y * 13) % 5 === 0) html += '<span class="grass-deco"></span>';
      if (b) {
        const def = BUILDINGS[b.type];
        html += `<div class="bldg-wrap ${b.type === 'conveyor' ? 'conveyor-wrap' : ''} ${x === popX && y === popY ? 'just-built' : ''}">${
          b.type === 'conveyor' ? getConveyorSVG(x, y, b) : buildingArt(b)}</div>`;
        if (def.rotatable && b.type !== 'conveyor') html += `<span class="dir-arrow dir-${b.dir}">${arrowIcon(b.dir)}</span>`;
        if (b.level > 1 && b.type !== 'conveyor') html += `<span class="lvl-pip ${b.level >= 7 ? 'high' : b.level >= 4 ? 'mid' : ''}">${b.level}</span>`;
        if (b.job) html += `<span class="tile-job">${uiIcon('hammer')}<b></b></span>`;
        if (def.makes) html += '<div class="tile-prog"><div class="tile-prog-fill"></div></div>';
      }
      tile.innerHTML = html;
      tile._problem = null;
    }));
    updateHighlights();
    updateTiles(true);
  }

  function syncBeltItem(tile, lane, item, dir) {
    let el = tile.querySelector(`.${lane}`);
    if (!item) { el?.remove(); return; }
    if (!el) {
      el = document.createElement('div');
      el.className = `belt-item ${lane}`;
      tile.appendChild(el);
    }
    if (el.dataset.res !== item.res) {
      el.dataset.res = item.res;
      el.innerHTML = resIcon(item.res);
    }
    const pct = -50 + item.prog * 100;
    el.style.left = `${50 + DIRS[dir].dx * pct}%`;
    el.style.top = `${50 + DIRS[dir].dy * pct}%`;
  }

  function updateTiles(withProblems) {
    forEachBuilding((b, x, y) => {
      const tile = ui.tiles[y]?.[x];
      if (!tile) return;
      if (b.type === 'conveyor') { syncBeltItem(tile, 'conv-lane', b.item, b.dir); return; }
      if (b.type === 'bridge') {
        syncBeltItem(tile, 'ew-lane', b.ewItem, b.ewItem?.dir);
        syncBeltItem(tile, 'ns-lane', b.nsItem, b.nsItem?.dir);
        return;
      }
      const fill = tile.querySelector('.tile-prog-fill');
      if (fill) fill.style.transform = `scaleX(${Math.min(1, b.prog)})`;
      if (!withProblems) return;
      if (b.job) { const el = tile.querySelector('.tile-job b'), txt = formatDuration(b.job.end - Date.now()).replace(/ (Std|T) .*/, ' $1'); if (el && el.textContent !== txt) el.textContent = txt; }
      const problem = getProblem(b, x, y);
      const sig = problem ? problem.kind + (problem.res || '') : '';
      if (sig === (tile._problem || '')) return;
      tile._problem = sig;
      tile.querySelector('.problem')?.remove();
      if (problem) {
        const el = document.createElement('span');
        el.className = `problem ${problem.kind}`;
        el.title = problem.text;
        el.innerHTML = problem.kind === 'starve' ? resIcon(problem.res) : uiIcon(problem.kind === 'jam' ? 'jam' : 'blocked');
        tile.appendChild(el);
      }
    });
  }

  function updateHighlights() {
    const all = ui.tiles.flat();
    all.forEach(t => {
      t.classList.remove('hl-input', 'hl-output', 'hl-invalid', 'hl-good');
      t.querySelector('.preview')?.remove();
    });
    const type = ui.selectedBuild || (ui.moving && at(ui.moving.x, ui.moving.y)?.type);
    $('island-grid').classList.toggle('placing', !!type);
    $('island-grid').classList.toggle('demolishing', ui.demolishMode);
    const mark = (x, y, cls) => ui.tiles[y]?.[x]?.classList.add(cls);

    if (type) {
      const def = BUILDINGS[type];
      all.forEach((t, i) => {
        const x = i % state.gridSize, y = Math.floor(i / state.gridSize);
        if (state.grid[y][x]) return;
        if (def.bonusTerrain ? state.terrain[y][x] === def.bonusTerrain : def.coastOnly && isCoast(x, y)) t.classList.add('hl-good');
      });
      if (!ui.hoverTile || ui.dragPath) return;
      const { x, y } = ui.hoverTile;
      if (!inBounds(x, y)) return;
      if (state.grid[y][x] || (def.coastOnly && !isCoast(x, y))) { mark(x, y, 'hl-invalid'); return; }
      const dir = def.rotatable ? bestDir(x, y, type) : 1;
      const prev = document.createElement('div');
      prev.className = 'bldg-wrap preview';
      prev.innerHTML = getBuildingSVG(type, dir) + (def.rotatable ? `<span class="dir-arrow dir-${dir}">${arrowIcon(dir)}</span>` : '');
      ui.tiles[y][x].appendChild(prev);
      if (def.rotatable) mark(x + DIRS[dir].dx, y + DIRS[dir].dy, 'hl-output');
      return;
    }
    const sel = ui.selectedTile;
    const b = sel && at(sel.x, sel.y);
    if (!b) return;
    if (BUILDINGS[b.type].rotatable) mark(sel.x + DIRS[b.dir].dx, sel.y + DIRS[b.dir].dy, 'hl-output');
    for (let side = 0; side < 4; side++) {
      if (feedsFrom(sel.x, sel.y, side)) mark(sel.x + DIRS[side].dx, sel.y + DIRS[side].dy, 'hl-input');
    }
  }

  // ── 12. Oberfläche ────────────────────────────────────────────────────────
  function setText(id, text) {
    const el = $(id);
    if (el.textContent !== text) el.textContent = text;
  }

  function setHTML(id, html) {
    const el = $(id);
    if (el._html !== html) { el._html = html; el.innerHTML = html; }
  }

  function renderTopBar() {
    setText('bytes-display', fmt(state.bytes));
    setText('rate-display', `+${fmt(Math.round(ui.rate * 10) / 10)}/s`);
    $('rate-display').classList.toggle('hidden', ui.rate <= 0);
    setHTML('stars-display', `${uiIcon('star')}${state.stars}`);
    $('stars-display').classList.toggle('hidden', !state.stars);

    const free = freeCrews();
    const btn = $('btn-expand');
    btn.classList.toggle('can-afford', free > 0);
    btn.classList.toggle('building', !free);
    setText('island-size-label', `${state.gridSize}×${state.gridSize}`);
    setHTML('expand-cost-label', uiIcon('hammer') + (free ? `${free} von ${state.crews} frei` : formatDuration(nextFree())));
    $('expand-preview-ring').classList.toggle('hidden', !runningJob('expand'));

    const claimable = !!state.daily?.list.some(q => questDone(q) && !q.claimed);
    $('orders-badge').classList.toggle('hidden', !claimable && !TECHS.some(t => !state.techs[t.id] && state.bytes >= t.cost));
    $('btn-forage').classList.toggle('hidden', ui.rate > 0 || state.bytes >= 40);
  }

  function renderGoal() {
    const goal = GOALS[state.goalIdx];
    const card = $('goal-card');
    const sig = goal ? `${state.goalIdx}:${Math.min(goalProgress(goal), goal.target)}` : 'done';
    if (card.dataset.sig === sig) return;
    card.dataset.sig = sig;
    if (!goal) {
      card.innerHTML = '<div class="gc-title">Alle Ziele geschafft!</div><div class="gc-hint">Starte im Insel-Plan eine neue Insel für mehr Sterne.</div>';
      return;
    }
    const p = Math.min(goalProgress(goal), goal.target);
    const showCount = goal.target > 1 && !goal.size && !goal.level && !goal.center;
    card.innerHTML = `
      <div class="gc-title"><span>${goal.title}</span><span class="gc-reward">+${fmt(goal.reward)} B</span></div>
      <div class="gc-hint">${goal.hint}</div>
      ${showCount ? `<div class="gc-bar"><i style="transform:scaleX(${p / goal.target})"></i><b>${p} / ${goal.target}</b></div>` : ''}`;
  }

  function renderDelivery() {
    const el = $('delivery-card');
    const d = ui.delivery;
    el.classList.toggle('hidden', !d);
    if (!d) return;
    el.classList.toggle('urgent', d.left < 15);
    el.innerHTML = `
      <div class="dc-row">${resIcon(d.res)}<strong>Eilauftrag: ${d.have} / ${d.need} ${RESOURCES[d.res].name}</strong></div>
      <div class="dc-row dc-sub"><span>${Math.ceil(d.left)} s</span><span>+${fmt(d.reward)} B</span></div>
      <div class="dc-time"><i style="transform:scaleX(${Math.max(0, d.left / DELIVERY_SECONDS)})"></i></div>`;
  }

  function renderRush() {
    const btn = $('btn-rush');
    const active = ui.rushLeft > 0;
    const pct = active ? (ui.rushLeft / RUSH_SECONDS) * 100 : state.rush;
    btn.style.setProperty('--fill', `${pct.toFixed(1)}%`);
    btn.classList.toggle('ready', !active && state.rush >= 100);
    btn.classList.toggle('active', active);
    btn.disabled = active || state.rush < 100;
    btn.classList.toggle('hidden', state.goalIdx < 3);
    setText('rush-label', active ? `${RUSH_SPEED}× Tempo` : state.rush >= 100 ? 'Los!' : 'Rausch');
  }

  function recipeHTML(def, withTime = true) {
    if (!def.output) return def.short;
    const sec = `${def.cycle} s`;
    const inputs = def.inputs ? Object.entries(def.inputs).map(([r, q]) => `${q > 1 ? `<b>${q}</b>` : ''}${resIcon(r)}`).join('') + `<i>${uiIcon('arrow')}</i>` : '';
    return `${inputs}${resIcon(def.output)}<span>${fmt(RESOURCES[def.output].val)} B${withTime ? ` · ${sec}` : ""}</span>`;
  }

  function renderBuildDock() {
    const unlocked = unlockedSet();
    const want = GOALS[state.goalIdx]?.want;
    const byCat = (cat) => Object.values(BUILDINGS).filter(d => d.cat === cat);

    $('dock-tabs').replaceChildren(...CATEGORIES.map(cat => {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.className = `dock-tab ${ui.activeCat === cat.id ? 'active' : ''}`;
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', String(ui.activeCat === cat.id));
      const defs = byCat(cat.id);
      const isFresh = defs.some(d => ui.fresh.has(d.id)) || (want && BUILDINGS[want].cat === cat.id && ui.activeCat !== cat.id);
      tab.innerHTML = `${uiIcon(cat.icon)}${cat.name}${isFresh ? '<span class="notif-dot"></span>' : ''}`;
      tab.disabled = !defs.some(d => unlocked.has(d.id));
      tab.addEventListener('click', () => {
        byCat(ui.activeCat).forEach(d => ui.fresh.delete(d.id)); // gesehen
        ui.activeCat = cat.id;
        cancelTools();
      });
      return tab;
    }));

    const cards = [];
    const list = byCat(ui.activeCat).sort((a, b) => a.cost - b.cost);
    for (const def of list) {
      if (!unlocked.has(def.id)) continue;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'build-card';
      card.dataset.type = def.id;
      if (ui.selectedBuild === def.id) card.classList.add('selected');
      if (want === def.id && !ui.selectedBuild) card.classList.add('suggest');
      card.innerHTML = `
        <span class="bc-fill"></span>
        <span class="bc-icon">${getBuildingSVG(def.id, 1)}</span>
        <span class="bc-info">
          <span class="bc-name">${def.name}${ui.fresh.has(def.id) ? '<em>Neu</em>' : ''}</span>
          <span class="bc-sub">${recipeHTML(def, !def.inputs)}</span>
        </span>
        <span class="bc-cost">${fmt(getCost(def.id))} B</span>`;
      card.addEventListener('click', () => {
        const again = ui.selectedBuild === def.id;
        cancelTools(false);
        ui.selectedBuild = again ? null : def.id;
        ui.selectedTile = null;
        renderGridTiles();
        renderAll();
      });
      cards.push(card);
    }
    const locked = list.find(d => !unlocked.has(d.id) && (!d.plan || state.ship));
    if (locked) {
      const idx = GOALS.findIndex(g => (g.unlock || []).includes(locked.id));
      const card = document.createElement('div');
      card.className = 'build-card locked';
      card.innerHTML = `<span class="bc-icon">${getBuildingSVG(locked.id, 1)}</span><span class="bc-info"><span class="bc-name">${locked.name}</span><span class="bc-sub">${idx < 0 ? 'Bauplan vom Handelsschiff' : `Ziel: ${GOALS[idx].title}`}</span></span>`;
      cards.push(card);
    }
    const box = $('build-cards');
    const scroll = [box.scrollLeft, box.scrollTop];
    box.replaceChildren(...cards);
    [box.scrollLeft, box.scrollTop] = scroll;
    updateAffordable();
  }

  // Läuft laufend mit: Karten füllen sich, während du sparst
  function updateAffordable() {
    document.querySelectorAll('.build-card[data-type]').forEach(card => {
      const ratio = Math.min(1, state.bytes / getCost(card.dataset.type));
      card.classList.toggle('unaffordable', ratio < 1);
      card.querySelector('.bc-fill').style.transform = `scaleX(${ratio})`;
    });
  }

  function renderTools() {
    $('btn-tool-demolish').classList.toggle('active-tool', ui.demolishMode);
    const busy = ui.selectedBuild || ui.demolishMode || ui.moving;
    $('btn-tool-cancel').classList.toggle('hidden', !busy);
    setHTML('global-dir-arrow', arrowIcon(ui.buildDir));
    const hint = ui.moving ? 'Tippe auf ein freies Feld'
      : ui.demolishMode ? 'Antippen oder drüberwischen: volles Geld zurück'
      : ui.selectedBuild === 'conveyor' ? 'Mit dem Finger über die Felder ziehen'
      : ui.selectedBuild ? `${BUILDINGS[ui.selectedBuild].name}: Tippe auf ein freies Feld` : '';
    setText('tool-hint', hint);
    $('tool-hint').classList.toggle('hidden', !hint);
  }

  function renderInspector() {
    const card = $('inspector-card');
    const sel = ui.selectedTile;
    const b = sel && at(sel.x, sel.y);
    card.classList.toggle('hidden', !b);
    document.body.classList.toggle('inspecting', !!b);
    if (!b) return;
    const { x, y } = sel;
    const def = BUILDINGS[b.type];
    $('insp-icon').innerHTML = b.type === 'conveyor' ? getConveyorSVG(x, y, b) : buildingArt(b);
    setText('insp-name', def.name);
    setText('insp-meta', def.upgradable ? `Level ${b.level} von ${maxLevel(def)}` : def.short);
    setText('insp-desc', def.desc);
    updateInspectorLive();

    $('insp-upgrade').classList.toggle('hidden', !def.upgradable);
    $('insp-rotate').disabled = !def.rotatable;
    setText('insp-demolish', `Abriss +${fmt(getRefund(b))} B`);
  }

  function renderUpgradeButton(b, def) {
    const cost = getUpgradeCost(b);
    const row = (left, right = '') => setHTML('insp-upgrade', `<span>${left}</span><span>${right}</span>`);
    let off = true;
    if (b.job) row(`Ausbau auf Level ${b.job.to}`, `${uiIcon('hourglass')}${formatDuration(b.job.end - Date.now())}`);
    else if (!cost) row('Höchste Stufe erreicht');
    else if (!def.makes) {
      row(`Upgrade: +${Math.round((def.levelCycles[b.level] / def.levelCycles[b.level + 1] - 1) * 100)} % Tempo`, `${fmt(cost)} B`);
      off = state.bytes < cost;
    } else if (b.level > state.center) { row(`Braucht Insel-Zentrum Level ${b.level}`, 'Ansehen'); off = false; }
    else if (!freeCrews()) row('Kein Bautrupp frei', `${uiIcon('hourglass')}${formatDuration(nextFree())}`);
    else {
      const gain = Math.round((LEVEL_SPEED[b.level + 1] / LEVEL_SPEED[b.level] - 1) * 100);
      row(`Level ${b.level + 1}: +${gain} %<small>${uiIcon('hourglass')}${formatDuration(buildTime(UPGRADE_TIME[b.level + 1]) * 1000)}</small>`, `${fmt(cost)} B`);
      off = state.bytes < cost;
    }
    $('insp-upgrade').disabled = off;
  }

  function updateInspectorLive() {
    const sel = ui.selectedTile;
    const b = sel && at(sel.x, sel.y);
    if (!b) return;
    const def = BUILDINGS[b.type];
    renderUpgradeButton(b, def);
    let html = '';
    if (def.makes) {
      const sec = def.cycle / getSpeed(sel.x, sel.y, b);
      html += `<div class="insp-line">${recipeHTML({ ...def, cycle: sec.toLocaleString('de-DE', { maximumFractionDigits: 1 }) })}</div>`;
      if (def.inputs) html += `<div class="insp-line">Vorrat: ${Object.keys(def.inputs).map(r => `${resIcon(r)} ${b.inBuf[r] || 0}/4`).join(' &nbsp; ')}</div>`;
      const problem = getProblem(b, sel.x, sel.y);
      html += `<div class="insp-line ${problem ? 'warn' : 'good'}">${problem ? problem.text : 'Läuft. Antippen schubst an!'}</div>`;
    } else if (b.type === 'storage') {
      const items = Object.entries(b.store).filter(([, q]) => q > 0);
      html = `<div class="insp-line">${items.length ? items.map(([r, q]) => `${resIcon(r)} ${q}/${storageCap()}`).join(' &nbsp; ') : 'Noch leer'}</div>`;
    } else if (def.levelCycles) {
      html = `<div class="insp-line">${(1 / getLogisticsCycle(b)).toLocaleString('de-DE', { maximumFractionDigits: 1 })} Stück pro Sekunde</div>`;
    }
    const box = $('insp-status-box');
    if (box.dataset.html !== html) { box.dataset.html = html; box.innerHTML = html; }
    box.classList.toggle('hidden', !html);
  }

  function cardItem({ title, desc, done, action, disabled, onClick }) {
    const item = document.createElement('div');
    item.className = `card-item ${done ? 'done' : ''}`;
    item.innerHTML = `<div class="ci-main"><div class="ci-title">${title}</div><div class="ci-desc">${desc}</div></div>`;
    if (action) {
      const btn = document.createElement(onClick ? 'button' : 'span');
      btn.className = onClick ? 'cosy-btn primary' : 'bc-cost';
      btn.textContent = action;
      if (onClick) { btn.type = 'button'; btn.disabled = !!disabled; btn.addEventListener('click', onClick); }
      item.appendChild(btn);
    }
    return item;
  }

  function renderShip() {
    const s = state.ship;
    $('btn-ship').classList.toggle('hidden', !s);
    if (!s) return;
    const full = s.status === 'port' ? fullCrates() : s.full;
    setHTML('ship-art', shipSVG(s.status, full));
    setText('ship-label', s.status === 'sea' ? formatDuration(s.end - Date.now()).replace(/ Std .*/, ' Std') : s.status === 'home' ? 'Abholen' : `${full}/3 voll`);
    $('btn-ship').classList.toggle('call', s.status === 'home' || full === 3 && s.status === 'port');
  }

  function renderShipModal() {
    if ($('modal-ship').classList.contains('hidden')) return;
    const s = state.ship;
    const sig = JSON.stringify([s && [s.status, s.crates], state.plans, state.planLevels]);
    if (ui.shipSig !== sig) {
      ui.shipSig = sig;
      const box = $('ship-box');
      const full = s ? (s.status === 'port' ? fullCrates() : s.full) : 0;
      const plans = (n) => `${n} ${n === 1 ? 'Bauplan' : 'Baupläne'}`;
      if (!s) box.innerHTML = '<p>Das nächste Schiff legt an, sobald du wieder etwas verkaufst.</p>';
      else if (s.status === 'port') {
        box.innerHTML = `<p>Alles, was du jetzt verkaufst, füllt auch die Kisten. Jede volle Kiste bringt einen Bauplan und Bytes.</p>
          ${s.crates.map(c => `<div class="cargo ${c.have >= c.need ? 'full' : ''}">${resIcon(c.res)}<div><b>${RESOURCES[c.res].name}</b><i class="crew-bar"><u style="transform:scaleX(${c.have / c.need})"></u></i></div><span>${c.have >= c.need ? uiIcon('check') : `${fmt(c.have)} / ${fmt(c.need)}`}</span></div>`).join('')}
          <div class="ship-actions"><button id="btn-repack" class="cosy-btn secondary" type="button">Andere Waren</button><button id="btn-send" class="cosy-btn primary" type="button" ${full ? '' : 'disabled'}>${full ? `Losschicken: ${plans(full)}` : 'Erst eine Kiste füllen'}</button></div>`;
        $('btn-send').addEventListener('click', sendShip);
        $('btn-repack').addEventListener('click', (e) => {
          if (s.crates.some(c => c.have) && !e.target.dataset.armed) { e.target.dataset.armed = '1'; e.target.textContent = 'Kisten leeren?'; return; }
          if (dockShip(true)) { saveState(); renderShip(); renderShipModal(); }
        });
      } else if (s.status === 'sea') {
        box.innerHTML = `<p>Unterwegs mit ${s.full === 1 ? 'einer Kiste' : `${s.full} Kisten`}. Zurück in <b data-end="${s.end}"></b>.</p><i class="crew-bar"><u data-start="${s.start}" data-until="${s.end}"></u></i>`;
      } else {
        box.innerHTML = `<p>Das Schiff bringt ${plans(s.full)} und ${fmt(s.reward)} B mit.</p><button id="btn-unload" class="cosy-btn primary full-width" type="button">Ausladen</button>`;
        $('btn-unload').addEventListener('click', unloadShip);
      }
      setHTML('ship-picture', shipSVG(s ? s.status : 'sea', full));
      setHTML('plan-count', `${uiIcon('blueprint')}${state.plans}`);
      $('plan-list').replaceChildren(...PLANS.map(p => {
        const level = state.planLevels[p.id] || 0, def = BUILDINGS[p.id], cost = planCost(p, level);
        const item = cardItem({
          title: `${def ? getBuildingSVG(p.id) : uiIcon(p.repeat ? 'star' : 'hammer')}${def ? def.name : p.name}${p.cost.length !== 1 && level ? ` Stufe ${level}` : ''}`,
          desc: def ? def.desc : p.desc, done: !cost,
          action: cost ? String(cost) : 'Freigeschaltet', disabled: state.plans < cost, onClick: cost ? () => buyPlan(p) : null
        });
        if (cost) item.querySelector('button').innerHTML = uiIcon('blueprint') + cost;
        return item;
      }));
    }
    tickTimers('#modal-ship');
  }

  function renderDailyPanel() {
    if ($('modal-plan').classList.contains('hidden')) return;
    const d = state.daily, sig = JSON.stringify([d, state.tickets]);
    if (ui.dailySig === sig) return;
    ui.dailySig = sig;
    if (!d) { $('daily-panel').innerHTML = '<p class="daily-note">Tagesaufträge gibt es, sobald deine erste Fabrik läuft.</p>'; return; }
    const note = document.createElement('p');
    note.className = 'daily-note';
    note.innerHTML = `Alle drei bringen einen <b>Zeitgutschein</b>: 1 Stunde weniger Bauzeit. Du hast ${uiIcon('hourglass')}<b>${state.tickets}</b>. Einlösen im Insel-Zentrum.`;
    $('daily-panel').replaceChildren(note, ...d.list.map(q => {
      const done = questDone(q);
      const item = cardItem({
        title: `${q.claimed ? uiIcon('check') : ''}${QUEST_TEXT[q.kind](q)}`,
        desc: `${fmt(q.have)} / ${fmt(q.need)}<i class="crew-bar"><u style="transform:scaleX(${q.have / q.need})"></u></i>`,
        done: q.claimed, action: q.claimed ? 'Erledigt' : `+${fmt(q.reward)} B`,
        onClick: done && !q.claimed ? () => { claimQuest(q); renderDailyPanel(); } : null
      });
      return item;
    }));
  }

  function showPlanTab(panel) {
    document.querySelectorAll('.modal-tab').forEach(t => {
      t.classList.toggle('active', t.dataset.panel === panel);
      $(t.dataset.panel).classList.toggle('hidden', t.dataset.panel !== panel);
    });
  }

  function tickTimers(root) {
    document.querySelectorAll(`${root} [data-end]`).forEach(el => { el.textContent = formatDuration(el.dataset.end - Date.now()); });
    document.querySelectorAll(`${root} [data-start]`).forEach(el => {
      const { start, until } = el.dataset;
      el.style.transform = `scaleX(${Math.min(1, (Date.now() - start) / (until - start))})`;
    });
  }

  // Wird mehrmals pro Sekunde gerufen; neu gebaut nur, wenn sich außer den Restzeiten etwas ändert
  function renderCenterModal() {
    if ($('modal-center').classList.contains('hidden')) return;
    const free = freeCrews(), jobs = allJobs();
    const parts = ['center', 'expand', 'vault'].map(kind => ({ kind, step: nextStep(kind), job: runningJob(kind) }));
    const hire = CREWS[state.crews + 1];
    const sig = JSON.stringify([state.crews, state.tickets, state.center, state.gridSize, state.vaultLevel, jobs.map(j => j.end), hire && state.bytes >= hire.cost, parts.map(p => p.step && state.bytes >= p.step.cost)]);
    if (ui.centerSig !== sig) {
      ui.centerSig = sig;
      $('crew-list').innerHTML = Array.from({ length: CREWS.length - 1 }, (_, i) => {
        const job = jobs[i];
        if (i >= state.crews) return i > state.crews ? '' : `<div class="crew locked">${uiIcon('hammer')}<div><b>Neuer Trupp</b><span>${hire.center > state.center ? `ab Zentrum Level ${hire.center}` : 'Mehr gleichzeitig bauen'}</span></div><button id="btn-hire" class="cosy-btn primary" type="button" ${hire.center > state.center || state.bytes < hire.cost ? 'disabled' : ''}>${fmt(hire.cost)} B</button></div>`;
        return `<div class="crew ${job ? 'busy' : 'free'}">${uiIcon('hammer')}<div><b>${job ? jobName(job) : 'Trupp frei'}</b><span ${job ? `data-end="${job.end}"` : ''}>${job ? '' : 'Wartet auf Arbeit'}</span>${job ? `<i class="crew-bar"><u data-start="${job.start}" data-until="${job.end}"></u></i>` : ''}</div>${job && state.tickets ? `<button class="cosy-btn secondary btn-ticket" data-job="${job.end}" type="button">−1 Std (${state.tickets})</button>` : ''}</div>`;
      }).join('');
      $('btn-hire')?.addEventListener('click', hireCrew);
      document.querySelectorAll('.btn-ticket').forEach(el => el.addEventListener('click', () => useTicket(+el.dataset.job)));

      const v = VAULT[state.vaultLevel], vn = VAULT[state.vaultLevel + 1];
      const pct = (n) => `${Math.round(n * 100)} %`;
      const info = {
        center: ['house', `Insel-Zentrum Level ${state.center}`, state.center < CENTER.length - 1 ? `Nächstes Level: Gebäude bis Level ${state.center + 2}` : 'Höchstes Level erreicht'],
        expand: ['tree', `Insel ${state.gridSize}×${state.gridSize}`, parts[1].step ? `Nächste Größe: ${parts[1].step.to}×${parts[1].step.to}` : 'Größte Insel erreicht'],
        vault: ['vault', `Tresor Level ${state.vaultLevel}`, `Sammelt ${v.hours} Std, wenn du weg bist (${pct(v.share)} vom Tempo).${vn ? ` Danach ${vn.hours} Std und ${pct(vn.share)}.` : ''}`]
      };
      $('center-list').replaceChildren(...parts.map(({ kind, step, job }) => {
        const [icon, title, desc] = info[kind];
        const locked = step && (step.center || 0) > state.center;
        const item = cardItem({
          title: uiIcon(icon) + title,
          desc: desc + (job ? '<br><b>Wird gerade ausgebaut</b>' : locked ? `<br><b>Braucht Insel-Zentrum Level ${step.center}</b>` : step ? `<br><span class="ci-time">${uiIcon('hourglass')}${formatDuration(buildTime(step.time) * 1000)}</span>` : ''),
          action: job ? '…' : step ? `${fmt(step.cost)} B` : '', disabled: locked || !free || (step && state.bytes < step.cost),
          onClick: job || !step ? null : () => startStep(kind)
        });
        if (job) item.querySelector('.bc-cost').dataset.end = job.end;
        return item;
      }));
    }
    tickTimers('#modal-center');
  }

  function renderPlanModal() {
    renderAchievements();
    $('goals-panel').replaceChildren(...GOALS.slice(0, state.goalIdx + 4).map((g, i) => {
      const done = i < state.goalIdx;
      return cardItem({
        title: `${done ? uiIcon('check') : ''}${g.title}`,
        desc: i > state.goalIdx ? (g.unlock ? `Schaltet frei: ${g.unlock.map(id => BUILDINGS[id].name).join(', ')}` : 'Danach an der Reihe') : g.hint,
        done, action: `+${fmt(g.reward)} B`
      });
    }).reverse());

    $('tech-panel').replaceChildren(...TECHS.map(t => {
      const owned = !!state.techs[t.id];
      return cardItem({
        title: t.name, desc: t.desc, done: owned,
        action: owned ? 'Aktiv' : `${fmt(t.cost)} B`, disabled: state.bytes < t.cost,
        onClick: owned ? null : () => {
          if (state.bytes < t.cost) return;
          state.bytes -= t.cost;
          state.techs[t.id] = true;
          AudioEngine.fanfare();
          showToast(`Erforscht: ${t.name}`, 'gold');
          checkAchievements();
          saveState();
          renderPlanModal();
          renderAll();
        }
      });
    }));

    const gain = starsForNewIsland();
    const ready = state.gridSize >= PRESTIGE_SIZE && gain > 0;
    $('prestige-stars').innerHTML = `${uiIcon('star')}${state.stars}`;
    $('prestige-text').textContent = `Jeder Stern gibt dauerhaft +10 % auf alle Verkäufe und 300 B Startgeld. Insel, Insel-Zentrum, Tresor, Bytes und Techs beginnen von vorn. Erfolge, Bautrupps und Baupläne bleiben.`;
    const btn = $('btn-prestige');
    btn.disabled = !ready;
    btn.dataset.armed = '';
    btn.innerHTML = ready ? `Neue Insel starten: +${gain} ${uiIcon('star')}` : `Ab Inselgröße ${PRESTIGE_SIZE}×${PRESTIGE_SIZE} möglich`;
  }

  function renderAchievements() {
    $('achievements-panel').replaceChildren(...ACHIEVEMENTS.map(a => {
      const done = !!state.achievements[a.id];
      return cardItem({ title: `${uiIcon(done ? 'trophy' : 'lock')}${a.name}`, desc: a.desc, done, action: `+${fmt(a.reward)} B` });
    }));
  }

  function renderAll() {
    renderTopBar();
    renderGoal();
    renderBuildDock();
    renderTools();
    renderInspector();
    renderRush();
    renderCenterModal();
    renderShip();
    updateHighlights();
  }

  // ── 13. Eingabe ───────────────────────────────────────────────────────────
  function cancelTools(render = true) {
    ui.selectedBuild = null;
    ui.demolishMode = false;
    ui.moving = null;
    if (render) { renderGridTiles(); renderAll(); }
  }

  function dirBetween(a, b) {
    return DIRS.findIndex(d => d.dx === b.x - a.x && d.dy === b.y - a.y);
  }

  function cancelPress() {
    ui.press = null;
    ui.dragPath = null;
    renderDragPath();
  }

  function renderDragPath() {
    ui.tiles.flat().forEach(t => { t.classList.remove('drag-path'); t.querySelector('.drag-arrow')?.remove(); });
    const path = ui.dragPath;
    const label = $('drag-cost');
    label.classList.toggle('hidden', !path || path.length < 2);
    if (!path) return;
    path.forEach((pt, i) => {
      const dir = i < path.length - 1 ? dirBetween(pt, path[i + 1]) : i > 0 ? dirBetween(path[i - 1], pt) : ui.buildDir;
      const tile = ui.tiles[pt.y][pt.x];
      tile.classList.add('drag-path');
      tile.insertAdjacentHTML('beforeend', `<span class="drag-arrow">${arrowIcon(dir)}</span>`);
    });
    const belts = path.filter(p => !at(p.x, p.y)).length;
    const cost = belts * BUILDINGS.conveyor.cost;
    label.textContent = belts ? `${belts} ${belts === 1 ? 'Band' : 'Bänder'}: ${cost} B` : 'Verbinden';
    label.classList.toggle('err', cost > state.bytes);
  }

  function onTilePointerDown(e, x, y) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const b = at(x, y);
    if (ui.moving) { if (b) cancelTools(); else moveTo(x, y); return; }
    if (ui.demolishMode) { ui.press = { mode: 'demolish' }; demolishAt(x, y); return; }
    if (ui.selectedBuild === 'conveyor' && !b) {
      ui.press = { mode: 'belt', x, y };
      ui.dragPath = [{ x, y }];
      renderDragPath();
      return;
    }
    if (ui.selectedBuild && !b) {
      const type = ui.selectedBuild;
      if (placeBuilding(x, y, type)) {
        ui.selectedBuild = null;
        ui.hoverTile = null;
        commitBuild(x, y);
      }
      return;
    }
    if (!b) {
      if (ui.selectedTile) { ui.selectedTile = null; renderGridTiles(); renderInspector(); }
      return;
    }
    // Antippen schubst sofort an, Ziehen legt von hier aus ein Band
    if (BUILDINGS[b.type].makes) nudgeAt(x, y);
    ui.press = { mode: 'tap', x, y };
  }

  function onPointerMove(e) {
    if (!ui.press) return;
    const tile = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('#island-grid .tile');
    if (!tile) return;
    const pt = { x: Number(tile.dataset.x), y: Number(tile.dataset.y) };
    if (ui.press.mode === 'demolish') { demolishAt(pt.x, pt.y); return; }

    if (ui.press.mode === 'tap') {
      if (pt.x === ui.press.x && pt.y === ui.press.y) return;
      if (!BUILDINGS[at(ui.press.x, ui.press.y)?.type]?.rotatable) return;
      ui.press.mode = 'belt';
      ui.dragPath = [{ x: ui.press.x, y: ui.press.y }];
    }
    const path = ui.dragPath;
    const known = path.findIndex(p => p.x === pt.x && p.y === pt.y);
    if (known >= 0) {
      if (known < path.length - 1) { path.length = known + 1; renderDragPath(); }
      return;
    }
    // Schnelle Wischer überspringen Felder: Lücke Schritt für Schritt füllen
    let last = path[path.length - 1];
    while (last.x !== pt.x || last.y !== pt.y) {
      if (path.length > 1 && at(last.x, last.y)) break; // am Zielgebäude ist Schluss
      const dx = Math.sign(pt.x - last.x), dy = Math.sign(pt.y - last.y);
      last = dx ? { x: last.x + dx, y: last.y } : { x: last.x, y: last.y + dy };
      if (path.some(p => p.x === last.x && p.y === last.y)) break;
      path.push(last);
    }
    renderDragPath();
  }

  function onPointerUp() {
    const press = ui.press;
    const path = ui.dragPath;
    cancelPress();
    if (!press) return;
    if (press.mode === 'tap') {
      ui.selectedBuild = null;
      ui.selectedTile = { x: press.x, y: press.y };
      renderGridTiles();
      renderAll();
    } else if (press.mode === 'belt' && path) {
      layBelts(path);
    }
  }

  function layBelts(path) {
    let built = 0, lastBuilt = null;
    for (let i = 0; i < path.length; i++) {
      const pt = path[i];
      const next = path[i + 1];
      const existing = at(pt.x, pt.y);
      if (existing) {
        // Startgebäude dreht sich in Zugrichtung, das Ziel bleibt wie es ist
        if (i === 0 && next && BUILDINGS[existing.type].rotatable) existing.dir = dirBetween(pt, next);
        continue;
      }
      const straight = i > 0 ? dirBetween(path[i - 1], pt) : ui.buildDir;
      const dir = next ? dirBetween(pt, next) : bestDir(pt.x, pt.y, 'conveyor', straight);
      if (!placeBuilding(pt.x, pt.y, 'conveyor', dir, true)) {
        showToast('Für den Rest reichen deine Bytes nicht.', 'err');
        break;
      }
      built++;
      lastBuilt = pt;
    }
    if (!built) AudioEngine.rotate();
    commitBuild(lastBuilt?.x, lastBuilt?.y);
  }

  function closeModals() {
    if (!$('modal-offline').classList.contains('hidden')) { $('modal-offline').classList.add('hidden'); collectVault(); renderTopBar(); }
    document.querySelectorAll('.modal-backdrop').forEach(m => m.classList.add('hidden'));
  }
  function openModal(id) {
    closeModals();
    if (id === 'modal-plan') renderPlanModal();
    $(id).classList.remove('hidden');
    if (id === 'modal-center') { ui.centerSig = ''; renderCenterModal(); }
    if (id === 'modal-ship') { ui.shipSig = ''; renderShipModal(); }
    if (id === 'modal-plan') { ui.dailySig = ''; renderDailyPanel(); }
  }

  function bindEvents() {
    const on = (id, fn) => $(id).addEventListener('click', fn);
    window.addEventListener('pointerdown', () => { AudioEngine.unlocked = true; }, true);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', cancelPress);
    new ResizeObserver(updateTileSize).observe(document.querySelector('.island-viewport'));

    const rotateBuildDir = () => {
      ui.buildDir = (ui.buildDir + 1) % 4;
      AudioEngine.rotate();
      renderTools();
      updateHighlights();
    };
    const toggleDemolish = () => {
      const was = ui.demolishMode;
      cancelTools(false);
      ui.demolishMode = !was;
      ui.selectedTile = null;
      renderGridTiles();
      renderAll();
    };
    on('btn-global-rotate', rotateBuildDir);
    on('btn-tool-demolish', toggleDemolish);
    on('btn-tool-cancel', () => cancelTools());
    on('btn-expand', () => openModal('modal-center'));
    on('btn-rush', startRush);
    on('goal-card', () => { showPlanTab('goals-panel'); openModal('modal-plan'); });
    on('btn-ship', () => openModal('modal-ship'));
    on('btn-orders', () => { showPlanTab(state.daily ? 'daily-panel' : 'goals-panel'); openModal('modal-plan'); });
    on('btn-settings', () => openModal('modal-settings'));
    on('btn-forage', () => {
      if (ui.forageCooldown > 0) return;
      addBytes(5);
      ui.forageCooldown = 0.8;
      AudioEngine.sell();
      renderTopBar();
      updateAffordable();
    });

    document.querySelectorAll('.modal-tab').forEach(tab => tab.addEventListener('click', () => showPlanTab(tab.dataset.panel)));
    document.querySelectorAll('[data-close]').forEach(btn => btn.addEventListener('click', closeModals));
    document.querySelectorAll('.modal-backdrop').forEach(m => m.addEventListener('click', (e) => { if (e.target === m) closeModals(); }));

    on('insp-close', () => { ui.selectedTile = null; renderGridTiles(); renderInspector(); });
    on('insp-rotate', () => rotateAt(ui.selectedTile.x, ui.selectedTile.y));
    on('insp-demolish', () => demolishAt(ui.selectedTile.x, ui.selectedTile.y));
    on('insp-upgrade', () => upgradeAt(ui.selectedTile.x, ui.selectedTile.y));
    on('insp-move', () => {
      ui.moving = ui.selectedTile;
      ui.selectedTile = null;
      renderGridTiles();
      renderAll();
    });

    on('btn-prestige', (e) => {
      if (!e.target.dataset.armed) {
        e.target.dataset.armed = '1';
        e.target.textContent = 'Sicher? Nochmal tippen';
        return;
      }
      startNewIsland();
    });

    on('btn-export-save', () => {
      saveState();
      const box = $('save-json-box');
      box.classList.remove('hidden');
      $('btn-apply-import').classList.add('hidden');
      box.value = localStorage.getItem(SAVE_KEY) || '';
      box.select();
    });
    on('btn-import-save', () => {
      const box = $('save-json-box');
      box.classList.remove('hidden');
      $('btn-apply-import').classList.remove('hidden');
      box.value = '';
      box.focus();
    });
    on('btn-apply-import', () => {
      try {
        if (!adoptSave(JSON.parse($('save-json-box').value))) throw new Error('ungültig');
        ui.selectedTile = null;
        saveState();
        buildGridDOM();
        renderAll();
        closeModals();
        showToast('Spielstand geladen!', 'ok');
      } catch {
        showToast('Das ist kein gültiger Spielstand.', 'err');
      }
    });
    on('btn-reset-save', () => $('reset-confirm-box').classList.remove('hidden'));
    on('btn-reset-no', () => $('reset-confirm-box').classList.add('hidden'));
    on('btn-reset-yes', () => { $('reset-confirm-box').classList.add('hidden'); freshIsland(0); });

    window.addEventListener('keydown', (e) => {
      if (/TEXTAREA|INPUT/.test(e.target.tagName)) return;
      const key = e.key.toLowerCase();
      if (key === 'r') ui.selectedTile && !ui.selectedBuild ? rotateAt(ui.selectedTile.x, ui.selectedTile.y) : rotateBuildDir();
      else if (key === 'x') toggleDemolish();
      else if (key === ' ') { e.preventDefault(); startRush(); }
      else if (key === 'escape') { closeModals(); ui.selectedTile = null; cancelTools(); }
    });

    // Im Hintergrund steht das Spiel still – beim Zurückkommen wird die Zeit gutgeschrieben
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { saveState(); ui.hiddenAt = Date.now(); return; }
      ui.lastTick = performance.now();
      if (ui.hiddenAt) comeBack((Date.now() - ui.hiddenAt) / 1000);
      ui.hiddenAt = 0;
    });
    window.addEventListener('pagehide', saveState);
  }

  // ── 14. Hauptschleife ─────────────────────────────────────────────────────
  function updateRate() {
    const now = state.playTime;
    ui.sales = ui.sales.filter(s => now - s.t <= RATE_WINDOW);
    const elapsed = now - ui.sessionStart;
    if (elapsed < RATE_WINDOW && state.avgRate > 0) {
      ui.rate = ui.baseRate = state.avgRate;
      return;
    }
    const span = Math.max(5, Math.min(RATE_WINDOW, elapsed));
    ui.rate = ui.sales.reduce((n, s) => n + s.amt, 0) / span;
    ui.baseRate = ui.sales.reduce((n, s) => n + s.base, 0) / span;
    if (elapsed < RATE_WINDOW || !ui.sales.length) return;
    state.resRate = {};
    ui.sales.forEach(s => { state.resRate[s.res] = (state.resRate[s.res] || 0) + s.base / s.amt / span; });
  }

  // dt ist Echtzeit; im Rausch läuft die Simulation schneller als die Uhr
  function advance(dt) {
    const speed = ui.rushLeft > 0 ? RUSH_SPEED : 1;
    const before = state.playTime;
    for (let rest = dt * speed; rest > 1e-6; rest -= 0.05) stepSimulation(Math.min(rest, 0.05));
    state.playTime = before + dt;
    updateFlow(dt);
  }

  function gameLoop(now) {
    const dt = Math.min(2, Math.max(0, (now - ui.lastTick) / 1000));
    ui.lastTick = now;
    ui.forageCooldown = Math.max(0, ui.forageCooldown - dt);
    advance(dt);
    updateTiles(false);
    renderTopBar();
    renderRush();

    ui.hudTimer += dt;
    if (ui.hudTimer >= 0.25) {
      ui.hudTimer = 0;
      updateRate();
      finishJobs();
      updateTiles(true);
      renderCenterModal();
      updateShip();
      updateDaily();
      renderShip();
      renderShipModal();
      renderDailyPanel();
      checkGoals();
      checkAchievements();
      renderGoal();
      renderDelivery();
      updateAffordable();
      updateInspectorLive();
    }
    ui.smokeTimer += dt;
    if (ui.smokeTimer >= (ui.rushLeft > 0 ? 0.5 : 1.5)) {
      ui.smokeTimer = 0;
      forEachBuilding((b, x, y) => { if ((b.type === 'smelter' || b.type === 'bakery') && b.prog > 0.05) spawnSmokeFX(x, y); });
    }
    if (now - ui.lastSave >= 10000) { ui.lastSave = now; saveState(); }
    requestAnimationFrame(gameLoop);
  }

  // ── Start ─────────────────────────────────────────────────────────────────
  if (window.self !== window.top) document.body.classList.add('in-gamebox'); // Platz für das ✕ der Game-Box
  document.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = uiIcon(el.dataset.icon); });
  bindEvents();
  loadState();
  suggestForGoal();
  buildGridDOM();
  renderAll();
  requestAnimationFrame(gameLoop);
})();
