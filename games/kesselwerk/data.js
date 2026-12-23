// ── Kesselwerk: Spieldaten ───────────────────────────────────────────────────
// Alle Zahlen des Spiels stehen hier. Wer am Balancing dreht, dreht nur an dieser Datei
// und lässt danach tests/balance.mjs laufen.

export const TICK = 10;                 // Takte pro Sekunde
export const MAX_LEVEL = 5;

// ── Bereiche ─────────────────────────────────────────────────────────────────
// x, z, w, h in Rasterfeldern. Alle liegen auf einem gemeinsamen Raster
export const AREAS = [
  { id: 'alt', name: 'Alte Halle', x: 0, z: 0, w: 20, h: 16, cost: 0,
    text: 'Hier stand die erste Presse der Stadt. Seit elf Jahren hat niemand mehr gefegt.' },
  { id: 'mine', name: 'Kohlemine', x: -18, z: 0, w: 18, h: 16, cost: 3000,
    text: 'Der Stollen führt tief in den Berg. Kohle, Eisen, Zink und Quarzsand, wenn man ihn wieder abstützt.' },
  { id: 'guss', name: 'Gießerei', x: 20, z: 0, w: 20, h: 16, cost: 60000,
    text: 'Messing, Stahl und Glas. Die Tiegel sind kalt, aber noch ganz.' },
  { id: 'uhr', name: 'Uhrmacherei', x: 0, z: 16, w: 20, h: 14, cost: 700000,
    text: 'Unter den Laken stehen Werkbänke, an denen einmal die besten Uhren des Landes entstanden.' },
  { id: 'werft', name: 'Luftschiffwerft', x: 20, z: 16, w: 24, h: 20, cost: 5e6,
    text: 'Das größte Tor der Stadt. Dahinter war einmal Platz für zwei Luftschiffe nebeneinander.' }
];
export const AREA = Object.fromEntries(AREAS.map(a => [a.id, a]));

// Vorkommen im Boden: nur hier fördern Schaufelwerk und Förderturm
export const DEPOSITS = [
  { area: 'alt', good: 'kohle', x: 1, z: 3, w: 4, h: 4 },
  { area: 'alt', good: 'kupfererz', x: 1, z: 9, w: 4, h: 4 },
  { area: 'mine', good: 'kohle', x: -17, z: 1, w: 6, h: 6 },
  { area: 'mine', good: 'eisenerz', x: -17, z: 8, w: 6, h: 6 },
  { area: 'mine', good: 'zinkerz', x: -9, z: 1, w: 6, h: 3 },
  { area: 'mine', good: 'kupfererz', x: -9, z: 6, w: 6, h: 3 },
  { area: 'mine', good: 'quarzsand', x: -9, z: 11, w: 3, h: 4 },
  { area: 'mine', good: 'golderz', x: -5, z: 11, w: 3, h: 4 }
];

// Das Fundament der Großen Maschine liegt im Hof
export const GRAND = { x: -15, z: 18, w: 12, h: 12 };

// ── Waren ────────────────────────────────────────────────────────────────────
// v: Verkaufspreis in Talern, a: ab welchem Bereich, t: Art
const g = (name, v, a, t, c) => ({ name, v, a, t, c });
export const GOODS = {
  kohle:       g('Kohle', 1, 'alt', 'roh', '#2b2d33'),
  kupfererz:   g('Kupfererz', 2, 'alt', 'roh', '#b0633c'),
  holz:        g('Holz', 9, 'alt', 'roh', '#8a5a34'),
  eisenerz:    g('Eisenerz', 5, 'mine', 'roh', '#8b5a4a'),
  zinkerz:     g('Zinkerz', 6, 'mine', 'roh', '#8fa3ab'),
  quarzsand:   g('Quarzsand', 5, 'mine', 'roh', '#dcc796'),
  golderz:     g('Golderz', 70, 'uhr', 'roh', '#c9a13a'),
  flachs:      g('Flachs', 60, 'werft', 'roh', '#a9b06a'),

  kupfer:      g('Kupferbarren', 14, 'alt', 'stoff', '#cf7040'),
  bretter:     g('Bretter', 26, 'alt', 'stoff', '#a9713f'),
  koks:        g('Koks', 7, 'mine', 'stoff', '#5b5f68'),
  eisen:       g('Eisenbarren', 34, 'mine', 'stoff', '#8d959c'),
  zink:        g('Zinkbarren', 38, 'mine', 'stoff', '#b9c9cf'),
  messing:     g('Messing', 75, 'guss', 'stoff', '#d9a441'),
  stahl:       g('Stahl', 170, 'guss', 'stoff', '#6f7f8c'),
  glas:        g('Glas', 42, 'guss', 'stoff', '#9fd3cf'),
  gold:        g('Feingold', 460, 'uhr', 'stoff', '#f2c14a'),
  segeltuch:   g('Segeltuch', 520, 'werft', 'stoff', '#e2d6b5'),

  kupferblech: g('Kupferblech', 29, 'alt', 'teil', '#d98050'),
  draht:       g('Kupferdraht', 19, 'alt', 'teil', '#d6733a'),
  rohr:        g('Kupferrohr', 74, 'alt', 'teil', '#c8693a'),
  blech:       g('Eisenblech', 78, 'mine', 'teil', '#9aa3aa'),
  bolzen:      g('Bolzen', 34, 'guss', 'teil', '#7d868d'),
  ventil:      g('Ventil', 520, 'guss', 'teil', '#b5453a'),
  kolben:      g('Kolben', 640, 'guss', 'teil', '#a7b0b6'),
  traeger:     g('Stahlträger', 760, 'guss', 'teil', '#55626d'),
  zahnrad:     g('Zahnrad', 260, 'uhr', 'teil', '#e0ae4c'),
  feder:       g('Stahlfeder', 330, 'uhr', 'teil', '#8f9ba5'),
  linse:       g('Linse', 270, 'uhr', 'teil', '#b8e6e2'),
  zifferblatt: g('Zifferblatt', 300, 'uhr', 'teil', '#f0e6cc'),

  laterne:     g('Gaslaterne', 420, 'guss', 'ware', '#ffb84d'),
  manometer:   g('Manometer', 2300, 'uhr', 'ware', '#e8dcc0'),
  uhrwerk:     g('Uhrwerk', 3600, 'uhr', 'ware', '#d9a441'),
  taschenuhr:  g('Taschenuhr', 14500, 'uhr', 'ware', '#f2c14a'),
  fernrohr:    g('Fernrohr', 2600, 'uhr', 'ware', '#b98436'),
  motor:       g('Dampfmotor', 21000, 'werft', 'ware', '#2f5d50'),
  automat:     g('Automat', 105000, 'werft', 'ware', '#c98f3a'),
  propeller:   g('Propeller', 3600, 'werft', 'ware', '#8a5a34'),
  huelle:      g('Ballonhülle', 13500, 'werft', 'ware', '#c4553f'),
  luftschiff:  g('Luftschiff', 900000, 'werft', 'ware', '#e6d5b0')
};
// Mehrzahl mit Gebinde, wo es hingehört: 40 Eimer Kohle, 12 Zahnräder
const MANY = {
  kohle: 'Eimer Kohle', kupfererz: 'Karren Kupfererz', holz: 'Stämme Holz', eisenerz: 'Karren Eisenerz', zinkerz: 'Karren Zinkerz',
  quarzsand: 'Eimer Quarzsand', golderz: 'Karren Golderz', flachs: 'Ballen Flachs', koks: 'Eimer Koks', messing: 'Barren Messing',
  stahl: 'Barren Stahl', glas: 'Scheiben Glas', gold: 'Barren Feingold', segeltuch: 'Bahnen Segeltuch', kupferblech: 'Kupferbleche',
  draht: 'Rollen Kupferdraht', rohr: 'Kupferrohre', blech: 'Eisenbleche', ventil: 'Ventile', zahnrad: 'Zahnräder',
  feder: 'Stahlfedern', linse: 'Linsen', zifferblatt: 'Zifferblätter', laterne: 'Gaslaternen', uhrwerk: 'Uhrwerke',
  taschenuhr: 'Taschenuhren', fernrohr: 'Fernrohre', motor: 'Dampfmotoren', automat: 'Automaten', huelle: 'Ballonhüllen',
  luftschiff: 'Luftschiffe'
};
export const many = (g, n = 2) => n === 1 ? GOODS[g].name : MANY[g] || GOODS[g].name;
export const GOOD_IDS = Object.keys(GOODS);
export const RARE = { roh: 'Rohstoff', stoff: 'Werkstoff', teil: 'Bauteil', ware: 'Ware' };

// ── Rezepte ──────────────────────────────────────────────────────────────────
// t: Sekunden auf Stufe 1, need: Forschung
const r = (out, n, inp, t, need) => ({ out, n, in: inp, t, need });
export const RECIPES = {
  kupfer:      r('kupfer', 1, { kupfererz: 2, kohle: 1 }, 4),
  eisen:       r('eisen', 1, { eisenerz: 2, kohle: 1 }, 5),
  zink:        r('zink', 1, { zinkerz: 2, kohle: 1 }, 5),
  gold:        r('gold', 1, { golderz: 3, koks: 2 }, 8, 'c9'),
  koks:        r('koks', 2, { kohle: 3 }, 5),
  messing:     r('messing', 3, { kupfer: 2, zink: 1 }, 6),
  stahl:       r('stahl', 1, { eisen: 2, koks: 2 }, 7, 'c6'),
  glas:        r('glas', 1, { quarzsand: 2, kohle: 1 }, 4),
  bretter:     r('bretter', 1, { holz: 1 }, 3),
  kupferblech: r('kupferblech', 1, { kupfer: 1 }, 3),
  draht:       r('draht', 2, { kupfer: 1 }, 3),
  rohr:        r('rohr', 1, { kupferblech: 1, kupfer: 1 }, 4),
  feder:       r('feder', 1, { stahl: 1 }, 4, 'd7'),
  blech:       r('blech', 1, { eisen: 1 }, 3),
  traeger:     r('traeger', 1, { stahl: 2 }, 6, 'c6'),
  bolzen:      r('bolzen', 3, { eisen: 1 }, 3),
  ventil:      r('ventil', 1, { messing: 2, rohr: 1 }, 6),
  kolben:      r('kolben', 1, { stahl: 1, messing: 1 }, 6, 'c6'),
  zahnrad:     r('zahnrad', 1, { messing: 1 }, 4),
  linse:       r('linse', 1, { glas: 2 }, 5),
  zifferblatt: r('zifferblatt', 1, { messing: 1, kupferblech: 1 }, 5),
  uhrwerk:     r('uhrwerk', 1, { zahnrad: 3, feder: 1 }, 10),
  taschenuhr:  r('taschenuhr', 1, { uhrwerk: 1, zifferblatt: 1, gold: 1 }, 14, 'c9'),
  manometer:   r('manometer', 1, { zifferblatt: 1, rohr: 1, feder: 1 }, 8, 'e3'),
  fernrohr:    r('fernrohr', 1, { linse: 2, rohr: 1, messing: 2 }, 8, 'e4'),
  segeltuch:   r('segeltuch', 1, { flachs: 3 }, 5),
  laterne:     r('laterne', 1, { glas: 1, rohr: 1, kupferblech: 1 }, 6),
  propeller:   r('propeller', 1, { bretter: 4, bolzen: 4, zahnrad: 1 }, 8, 'e8'),
  huelle:      r('huelle', 1, { segeltuch: 6, draht: 6 }, 12, 'e8'),
  motor:       r('motor', 1, { kolben: 2, ventil: 2, traeger: 1, bolzen: 6 }, 14, 'e6'),
  automat:     r('automat', 1, { uhrwerk: 2, motor: 1, blech: 4, draht: 8 }, 20, 'e7'),
  luftschiff:  r('luftschiff', 1, { huelle: 4, propeller: 2, motor: 4, manometer: 2, fernrohr: 1, traeger: 6 }, 60)
};

// ── Maschinen ────────────────────────────────────────────────────────────────
// kind: miner (Vorkommen), crane, boiler, pump, maker. steam: Verbrauch auf Stufe 1
export const MACHINES = {
  schaufel:  { name: 'Schaufelwerk', area: 'alt', cat: 'foerdern', size: 2, cost: 15, kind: 'miner', t: 2, steam: 0,
    text: 'Gräbt Kohle, Erz und Sand. Muss auf einem Vorkommen stehen. Braucht keinen Dampf.' },
  ofen:      { name: 'Schmelzofen', area: 'alt', cat: 'huette', size: 2, cost: 90, kind: 'maker', steam: 0, recipes: ['kupfer', 'eisen', 'zink', 'gold'],
    text: 'Macht aus Erz und Kohle Barren. Heizt mit der Kohle, die er bekommt.' },
  presse:    { name: 'Stanzpresse', area: 'alt', cat: 'mechanik', size: 2, cost: 260, kind: 'maker', steam: 2, recipes: ['kupferblech', 'blech', 'zifferblatt'],
    text: 'Schlägt Bleche und Zifferblätter aus dem vollen Metall.' },
  kessel:    { name: 'Dampfkessel', area: 'alt', cat: 'dampf', size: 2, cost: 160, kind: 'boiler', out: 12, water: 10, coal: 0.16,
    text: 'Verbrennt Kohle und Wasser zu Dampf. Je weniger Dampf gebraucht wird, desto sparsamer.' },
  pumpe:     { name: 'Wasserpumpe', area: 'alt', cat: 'dampf', size: 2, cost: 110, kind: 'pump', water: 24,
    text: 'Holt Wasser aus dem Fluss ins Rohrnetz. Eine Pumpe reicht für zwei Kessel gleicher Stufe.' },
  ziehbank:  { name: 'Ziehbank', area: 'alt', cat: 'mechanik', size: 2, cost: 700, kind: 'maker', steam: 2, need: 'd1', recipes: ['draht', 'rohr', 'feder'],
    text: 'Zieht Draht, Rohre und Federn in die Länge.' },
  kran:      { name: 'Güterkran', area: 'alt', cat: 'foerdern', size: 2, cost: 900, kind: 'crane', t: 3, steam: 2, need: 'a3', picks: ['holz', 'flachs'],
    text: 'Hebt Holz und Flachs vom Lastkahn. Kann überall stehen.' },
  saege:     { name: 'Sägewerk', area: 'alt', cat: 'mechanik', size: 2, cost: 800, kind: 'maker', steam: 2, need: 'e1', recipes: ['bretter'],
    text: 'Schneidet Stämme zu Brettern.' },
  foerderturm: { name: 'Förderturm', area: 'mine', cat: 'foerdern', size: 3, cost: 6000, kind: 'miner', t: 0.5, steam: 5, need: 'a5',
    text: 'Fördert viermal so schnell wie ein Schaufelwerk und kommt an Golderz heran.' },
  koksofen:  { name: 'Koksofen', area: 'mine', cat: 'huette', size: 2, cost: 2800, kind: 'maker', steam: 0, need: 'c2', recipes: ['koks'],
    text: 'Backt Kohle zu Koks. Ohne Koks kein Stahl.' },
  legierofen: { name: 'Legierofen', area: 'guss', cat: 'huette', size: 2, cost: 14000, kind: 'maker', steam: 3, need: 'c4', recipes: ['messing', 'stahl'],
    text: 'Verbindet Metalle zu Messing und Stahl.' },
  glasofen:  { name: 'Glasofen', area: 'guss', cat: 'huette', size: 2, cost: 9000, kind: 'maker', steam: 2, need: 'c5', recipes: ['glas'],
    text: 'Schmilzt Quarzsand zu klarem Glas.' },
  walzwerk:  { name: 'Walzwerk', area: 'guss', cat: 'mechanik', size: 2, cost: 11000, kind: 'maker', steam: 4, need: 'c7', recipes: ['traeger', 'blech'],
    text: 'Walzt Stahlträger und Bleche in einem Zug.' },
  drehbank:  { name: 'Drehbank', area: 'guss', cat: 'mechanik', size: 2, cost: 16000, kind: 'maker', steam: 3, need: 'd3', recipes: ['bolzen', 'ventil', 'kolben'],
    text: 'Dreht Bolzen, Ventile und Kolben auf Maß.' },
  fraese:    { name: 'Zahnradfräse', area: 'uhr', cat: 'mechanik', size: 2, cost: 120000, kind: 'maker', steam: 4, need: 'd4', recipes: ['zahnrad'],
    text: 'Fräst Zahn für Zahn aus Messing.' },
  optik:     { name: 'Optikschleiferei', area: 'uhr', cat: 'mechanik', size: 2, cost: 140000, kind: 'maker', steam: 3, need: 'd5', recipes: ['linse'],
    text: 'Schleift Glas, bis man damit den Mond lesen kann.' },
  uhrtisch:  { name: 'Uhrmachertisch', area: 'uhr', cat: 'montage', size: 2, cost: 260000, kind: 'maker', steam: 3, need: 'd6', recipes: ['uhrwerk', 'taschenuhr', 'manometer', 'fernrohr'],
    text: 'Zwei feine Arme setzen Uhrwerke, Uhren und Instrumente zusammen.' },
  webstuhl:  { name: 'Webstuhl', area: 'werft', cat: 'montage', size: 2, cost: 1.6e6, kind: 'maker', steam: 4, need: 'e5', recipes: ['segeltuch'],
    text: 'Webt Flachs zu Segeltuch, das keinen Tropfen durchlässt.' },
  montage:   { name: 'Montagewerk', area: 'guss', cat: 'montage', size: 3, cost: 30000, kind: 'maker', steam: 6, need: 'e2', recipes: ['laterne', 'propeller', 'huelle', 'motor', 'automat'],
    text: 'Baut große Waren aus vielen Teilen: Laternen, Motoren, Automaten.' },
  dock:      { name: 'Luftschiffdock', area: 'werft', cat: 'montage', size: 5, cost: 60e6, kind: 'maker', steam: 20, need: 'e9', only: 'werft', recipes: ['luftschiff'],
    text: 'Hier wächst ein ganzes Luftschiff heran. Steht nur in der Werft.' }
};
export const MACHINE_IDS = Object.keys(MACHINES);

// Alles, was Waren und Dampf bewegt
export const LOGISTICS = {
  band:    { name: 'Förderband', cat: 'logistik', size: 1, cost: 1, text: 'Mit dem Finger ziehen. Bänder verbinden sich von selbst.' },
  rohr:    { name: 'Rohrleitung', cat: 'dampf', size: 1, cost: 3, layer: 'rohr', text: 'Führt Wasser und Dampf. Liegt unter den Bändern und verbindet alles, was sie berührt.' },
  weiche:  { name: 'Weiche', cat: 'logistik', size: 1, cost: 40, need: 'f1', text: 'Verteilt Waren reihum. Mit Filter geht eine Ware geradeaus, der Rest zur Seite.' },
  kreuzung: { name: 'Kreuzung', cat: 'logistik', size: 1, cost: 8, text: 'Zwei Bänder kreuzen sich. Entsteht von selbst, wenn du ein Band quer über ein anderes ziehst.' },
  arm:     { name: 'Greifarm', cat: 'logistik', size: 1, cost: 60, grow: 1.02, need: 'f2', text: 'Hebt Waren von hinten nach vorne. Greift mehr auf einmal, je besser die Maschine daneben ausgebaut ist.' },
  lager:   { name: 'Lager', cat: 'logistik', size: 2, cost: 600, grow: 1.35, need: 'f3', text: 'Alle Lager teilen sich per Rohrpost einen Bestand. Maschinen direkt daneben liefern ohne Band und Arm hinein.' },
  rampe:   { name: 'Laderampe', cat: 'logistik', size: 2, cost: 250, grow: 1.6, text: 'Verkauft, was ankommt, sofort an die Stadt. Jedes dritte Stück wandert in den Lagerbestand, bis dort 60 liegen.' }
};
// Feste Arbeitsplätze in der Alten Halle
export const HAND = {
  h_kohle:  { name: 'Kohlenhaufen', size: 2, x: 6, z: 1, text: 'Antippen und schaufeln. Die Kohle landet im Lagerbestand.' },
  h_ventil: { name: 'Altes Ventil', size: 2, x: 9, z: 1, text: 'Jede Umdrehung lässt Restdampf ins Rohrnetz. Der Druck hält eine Weile.' },
  h_presse: { name: 'Handpresse', size: 2, x: 12, z: 1, text: 'Stanzt aus einem Kupferbarren ein Kupferblech. Mit Muskelkraft.' }
};
export const CATS = [
  ['foerdern', 'Fördern'], ['dampf', 'Dampf'], ['logistik', 'Transport'], ['huette', 'Hütte'], ['mechanik', 'Mechanik'], ['montage', 'Montage']
];
export const defOf = type => MACHINES[type] || LOGISTICS[type] || HAND[type];
export const COST_GROW = 1.14;          // jede weitere gleiche Maschine

// ── Ausbau ───────────────────────────────────────────────────────────────────
export const LEVEL_SPEED = [0, 1, 1.6, 2.6, 4.2, 7];
export const LEVEL_STEAM = [0, 1, 1.4, 2, 2.9, 4.2];
export const LEVEL_COST = [0, 0, 2.5, 9, 32, 120];   // mal Grundpreis
export const LEVEL_GEARS = [0, 0, 0, 0, 1, 3];       // seltene Zahnräder
export const LEVEL_NAME = ['', 'Alt, aber läuft', 'Mit Messingbeschlag', 'Mit Räderwerk', 'Doppelt befeuert', 'Meisterwerk'];
export const LOGI_LEVELS = { lager: 5, arm: 1, rampe: 1 };
export const LAGER_CAP = [0, 150, 400, 1000, 2500, 6000];
export const BASE_CAP = 100;            // Platz je Ware ohne ein einziges Lager

export const RAMP = { every: 3, upTo: 60 }; // die Laderampe legt jedes dritte Stück zurück, bis so viel da ist

export const BELT_SPEED = [1.8, 3.6, 6];   // Felder pro Sekunde
export const ARM_TIME = 1.5;            // Sekunden für einen Hub
export const ARM_STACK = [4, 2, 3, 5, 8, 12]; // so viel greift ein Arm auf einmal: ohne Maschine, dann je Stufe der Maschine daneben
export const IN_CAP = 3;                // so viele Rezepte im Voraus nimmt eine Maschine an

// ── Handarbeit ───────────────────────────────────────────────────────────────
// Kosten und Wirkung je Stufe, Stufe 0 ist der Anfang
export const HAND_LEVELS = {
  h_kohle:  { cost: [10, 60, 400, 6000], power: [1, 2, 4, 10, 30], names: ['Kohlenschippe', 'Breite Schaufel', 'Schubkarre', 'Kipplore', 'Dampfschaufel'] },
  h_ventil: { cost: [80, 600, 9000], power: [3, 6, 14, 40], names: ['Festes Handrad', 'Geöltes Handrad', 'Großes Speichenrad', 'Doppelventil'] },
  h_presse: { cost: [40, 300, 5000], power: [1, 2, 5, 15], names: ['Handhebel', 'Langer Hebel', 'Schwungrad', 'Fünffachstempel'] }
};
export const VALVE_SECONDS = 7;         // so lange hält eine Umdrehung den Druck
export const VALVE_MAX = 60;            // mehr Sekunden speichert das Netz nicht
export const CRANK = 0.12;              // Anteil eines Arbeitsgangs pro Ankurbeln

// ── Forschung ────────────────────────────────────────────────────────────────
// Sechs Zweige mit je zehn Einträgen. c: Taler, g: Waren aus dem Lager, a: Bereich, req: Vorgänger
export const BRANCHES = [['a', 'Förderung'], ['b', 'Dampf'], ['c', 'Hütte'], ['d', 'Mechanik'], ['e', 'Montage'], ['f', 'Handel']];
const n = (name, text, c, goods, fx, extra = {}) => ({ name, text, c, g: goods, fx, ...extra });
export const RESEARCH = {
  a1: n('Schwielen', 'Handarbeit bringt doppelt so viel.', 60, { kohle: 20 }, { hand: 2 }),
  a2: n('Geölte Ketten', 'Alle Förderer arbeiten 25 % schneller.', 220, { kupferblech: 5 }, { mine: 1.25 }),
  a3: n('Güterkran', 'Holt Holz vom Lastkahn.', 900, { kupferblech: 20 }, { unlock: 'kran' }),
  a4: n('Grubenlampen', 'Alle Förderer arbeiten 25 % schneller.', 5000, { rohr: 10, kohle: 60 }, { mine: 1.25 }, { a: 'mine' }),
  a5: n('Förderturm', 'Gräbt viermal so schnell und tiefer.', 9000, { eisen: 30, bretter: 20 }, { unlock: 'foerderturm' }, { a: 'mine' }),
  a6: n('Dampfbohrer', 'Alle Förderer arbeiten 40 % schneller.', 70000, { stahl: 20, rohr: 40 }, { mine: 1.4 }, { a: 'guss' }),
  a7: n('Doppelte Loren', '10 % der Förderung kommt doppelt an.', 240000, { traeger: 15, bolzen: 80 }, { mineDouble: 0.1 }, { a: 'guss' }),
  a8: n('Horchposten', 'Seltene Zahnräder tauchen 40 % öfter auf.', 1.8e6, { zahnrad: 40, linse: 20 }, { gears: 1.4 }, { a: 'uhr' }),
  a9: n('Tiefbohrung', 'Alle Förderer arbeiten 60 % schneller.', 22e6, { traeger: 120, kolben: 60 }, { mine: 1.6 }, { a: 'werft' }),
  a10: n('Geisterader', 'Weitere 20 % der Förderung kommen doppelt an.', 260e6, { automat: 5, fernrohr: 40 }, { mineDouble: 0.2 }, { a: 'werft' }),

  b1: n('Kesselstein lösen', 'Kessel liefern 20 % mehr Dampf.', 400, { kupferblech: 10 }, { steam: 1.2 }),
  b2: n('Dichte Muffen', 'Maschinen brauchen 10 % weniger Dampf.', 1400, { kupfer: 40 }, { use: 0.9 }),
  b3: n('Vorwärmer', 'Kessel verbrennen 25 % weniger Kohle.', 4500, { rohr: 15 }, { coal: 0.75 }),
  b4: n('Zweites Handrad', 'Das alte Ventil wirkt doppelt.', 12000, { eisen: 40 }, { valve: 2 }, { a: 'mine' }),
  b5: n('Große Pumpen', 'Pumpen fördern 50 % mehr Wasser.', 32000, { blech: 40, rohr: 30 }, { water: 1.5 }, { a: 'mine' }),
  b6: n('Überhitzer', 'Kessel liefern 35 % mehr Dampf.', 130000, { messing: 60, rohr: 50 }, { steam: 1.35 }, { a: 'guss' }),
  b7: n('Isolierte Rohre', 'Maschinen brauchen 15 % weniger Dampf.', 500000, { glas: 120, blech: 80 }, { use: 0.85 }, { a: 'guss' }),
  b8: n('Rauchgasfilter', 'Kessel verbrennen noch einmal 25 % weniger Kohle.', 2.6e6, { ventil: 40, koks: 200 }, { coal: 0.75 }, { a: 'uhr' }),
  b9: n('Hochdruck', 'Kessel liefern 50 % mehr Dampf.', 18e6, { manometer: 30, ventil: 80 }, { steam: 1.5 }, { a: 'werft' }),
  b10: n('Verbundkessel', 'Kessel liefern doppelt so viel Dampf.', 220e6, { motor: 20, manometer: 60 }, { steam: 2 }, { a: 'werft' }),

  c1: n('Heißere Öfen', 'Alle Öfen arbeiten 25 % schneller.', 600, { kohle: 80 }, { smelt: 1.25 }),
  c2: n('Koksofen', 'Backt Kohle zu Koks.', 8000, { eisen: 25 }, { unlock: 'koksofen' }, { a: 'mine' }),
  c3: n('Schlacke nutzen', '8 % der Schmelzen geben doppelt.', 20000, { eisen: 50, zink: 30 }, { smeltDouble: 0.08 }, { a: 'mine' }),
  c4: n('Legierofen', 'Verbindet Kupfer und Zink zu Messing.', 26000, { kupfer: 80, zink: 60 }, { unlock: 'legierofen' }, { a: 'guss' }),
  c5: n('Glasofen', 'Schmilzt Sand zu Glas.', 30000, { quarzsand: 100 }, { unlock: 'glasofen' }, { a: 'guss' }),
  c6: n('Stahl', 'Neue Rezepte: Stahl, Stahlträger und Kolben.', 90000, { koks: 100, eisen: 100 }, { unlock: 'stahl' }, { a: 'guss' }),
  c7: n('Walzwerk', 'Walzt Bleche und Stahlträger.', 45000, { eisen: 80, messing: 30 }, { unlock: 'walzwerk' }, { a: 'guss' }),
  c8: n('Frischwind', 'Alle Öfen arbeiten 40 % schneller.', 420000, { stahl: 60, glas: 80 }, { smelt: 1.4 }, { a: 'guss' }),
  c9: n('Feingold', 'Neue Rezepte: Feingold und Taschenuhren.', 3e6, { golderz: 60, uhrwerk: 10 }, { unlock: 'gold' }, { a: 'uhr' }),
  c10: n('Meisterguss', 'Öfen arbeiten 60 % schneller, 12 % geben doppelt.', 60e6, { stahl: 400, gold: 60 }, { smelt: 1.6, smeltDouble: 0.12 }, { a: 'werft' }),

  d1: n('Ziehbank', 'Zieht Draht und Rohre.', 500, { kupferblech: 12 }, { unlock: 'ziehbank' }),
  d2: n('Harte Stempel', 'Pressen, Bänke und Walzen arbeiten 25 % schneller.', 3200, { draht: 30, rohr: 8 }, { mech: 1.25 }),
  d3: n('Drehbank', 'Dreht Bolzen, Ventile und Kolben.', 55000, { eisen: 60, messing: 40 }, { unlock: 'drehbank' }, { a: 'guss' }),
  d4: n('Zahnradfräse', 'Fräst Zahnräder aus Messing.', 300000, { messing: 150, bolzen: 60 }, { unlock: 'fraese' }, { a: 'uhr' }),
  d5: n('Optikschleiferei', 'Schleift Linsen aus Glas.', 450000, { glas: 200 }, { unlock: 'optik' }, { a: 'uhr' }),
  d6: n('Uhrmachertisch', 'Baut Uhrwerke.', 600000, { zahnrad: 40, bretter: 60 }, { unlock: 'uhrtisch' }, { a: 'uhr' }),
  d7: n('Federstahl', 'Neues Rezept: Stahlfedern auf der Ziehbank.', 380000, { stahl: 80 }, { unlock: 'feder' }, { a: 'uhr' }),
  d8: n('Kugellager', 'Pressen, Bänke und Walzen arbeiten 40 % schneller.', 5e6, { zahnrad: 120, bolzen: 300 }, { mech: 1.4 }, { a: 'uhr' }),
  d9: n('Schablonen', '10 % der Bauteile kommen doppelt heraus.', 28e6, { zifferblatt: 120, feder: 120 }, { mechDouble: 0.1 }, { a: 'werft' }),
  d10: n('Feinmechanik', 'Pressen, Bänke und Walzen arbeiten 60 % schneller.', 180e6, { uhrwerk: 120, motor: 15 }, { mech: 1.6 }, { a: 'werft' }),

  e1: n('Sägewerk', 'Schneidet Holz zu Brettern.', 1200, { holz: 20 }, { unlock: 'saege' }),
  e2: n('Montagewerk', 'Baut Gaslaternen aus Glas, Rohr und Blech.', 80000, { eisen: 80, glas: 40, rohr: 40 }, { unlock: 'montage' }, { a: 'guss' }),
  e3: n('Manometer', 'Neues Rezept am Uhrmachertisch.', 1.5e6, { zifferblatt: 40, feder: 30 }, { unlock: 'manometer' }, { a: 'uhr' }),
  e4: n('Fernrohre', 'Neues Rezept am Uhrmachertisch.', 1.2e6, { linse: 40, messing: 100 }, { unlock: 'fernrohr' }, { a: 'uhr' }),
  e5: n('Webstuhl', 'Webt Segeltuch. Der Güterkran holt jetzt auch Flachs.', 6e6, { bretter: 200, draht: 300 }, { unlock: 'webstuhl' }, { a: 'werft' }),
  e6: n('Dampfmotor', 'Neues Rezept im Montagewerk.', 10e6, { kolben: 60, ventil: 60, traeger: 40 }, { unlock: 'motor' }, { a: 'werft' }),
  e7: n('Automaten', 'Neues Rezept: Maschinen, die Maschinen bauen.', 45e6, { motor: 12, uhrwerk: 60 }, { unlock: 'automat' }, { a: 'werft' }),
  e8: n('Hülle und Propeller', 'Zwei neue Rezepte im Montagewerk.', 25e6, { segeltuch: 80, bretter: 200 }, { unlock: 'huelle' }, { a: 'werft' }),
  e9: n('Luftschiffdock', 'Der Ort, an dem Luftschiffe entstehen.', 90e6, { motor: 10, huelle: 10, propeller: 10 }, { unlock: 'dock' }, { a: 'werft' }),
  e10: n('Serienfertigung', 'Alle Montagearbeiten laufen 60 % schneller.', 300e6, { automat: 12, luftschiff: 1 }, { build: 1.6 }, { a: 'werft' }),

  f1: n('Weiche', 'Teilt Bänder auf und filtert Waren.', 150, { kohle: 40 }, { unlock: 'weiche' }),
  f2: n('Greifarm', 'Hebt Waren von einer Maschine zur nächsten.', 700, { kupferblech: 15 }, { unlock: 'arm' }),
  f3: n('Lager mit Rohrpost', 'Alle Lager teilen sich einen Bestand.', 1200, { kupfer: 10, kupferblech: 15 }, { unlock: 'lager' }),
  f4: n('Gummierte Bänder', 'Förderbänder laufen deutlich schneller.', 15000, { bretter: 40, draht: 60 }, { belt: 1 }, { a: 'mine' }),
  f5: n('Handelskontor', 'Alle Waren bringen 15 % mehr.', 38000, { blech: 60, bretter: 50 }, { sell: 1.15 }, { a: 'mine' }),
  f6: n('Flinke Arme', 'Greifarme arbeiten doppelt so schnell.', 160000, { laterne: 20, bolzen: 100 }, { arm: 2 }, { a: 'guss' }),
  f7: n('Nachtschicht', 'Das Werk leistet 75 % statt 50 %, wenn du weg bist.', 900000, { laterne: 80, uhrwerk: 5 }, { offline: 0.25 }, { a: 'uhr' }),
  f8: n('Stammkunden', 'Alle Waren bringen 25 % mehr.', 4e6, { taschenuhr: 8, fernrohr: 20 }, { sell: 1.25 }, { a: 'uhr' }),
  f9: n('Stahlseilbänder', 'Förderbänder und Greifarme laufen noch schneller.', 35e6, { traeger: 200, motor: 8 }, { belt: 1, arm: 1.6 }, { a: 'werft' }),
  f10: n('Weltausstellung', 'Alle Waren bringen 50 % mehr.', 400e6, { luftschiff: 2, automat: 10 }, { sell: 1.5 }, { a: 'werft' })
};
export const RESEARCH_IDS = Object.keys(RESEARCH);
// Vorgänger: jeweils der Eintrag darüber im selben Zweig, dazu Ausnahmen
const REQ = { b1: [], c1: [], d1: [], e1: ['a3'], f1: [], a1: [], a3: ['a1'], f2: ['f1'], f3: ['f2'], c4: ['c1'], c5: ['c1'], c6: ['c2', 'c4'], c7: ['c4'], c8: ['c6'], d4: ['d3'], d5: ['d3', 'c5'], d6: ['d4'], d7: ['c6', 'd4'], d8: ['d6'], e2: ['e1', 'c5'], e3: ['d6', 'd7'], e4: ['d5', 'd6'], e5: ['e2'], e6: ['e5', 'c6'], e7: ['e6'], e8: ['e5'], e9: ['e6', 'e8', 'e3', 'e4'], c9: ['d6'], f8: ['f7', 'c9'], b4: ['b2'], b5: ['b3'] };
for (const id of RESEARCH_IDS) {
  const b = id[0], i = Number(id.slice(1));
  RESEARCH[id].req = REQ[id] || (i > 1 ? [b + (i - 1)] : []);
  RESEARCH[id].id = id;
  RESEARCH[id].a ||= 'alt';
}

// ── Helfer ───────────────────────────────────────────────────────────────────
// speed, double, steam (weniger Verbrauch), coal, out (mehr Dampf), aura (Tempo für Nachbarn, Umkreis r), gears
export const RARITY = {
  1: { name: 'Gewöhnlich', gears: 4, weight: 60, color: '#b9c3c2' },
  2: { name: 'Selten', gears: 10, weight: 28, color: '#6cc3b0' },
  3: { name: 'Meisterstück', gears: 24, weight: 10, color: '#e8b04a' },
  4: { name: 'Legendär', gears: 50, weight: 2, color: '#ff8a5c' }
};
export const HELPERS = {
  kaefer:   { name: 'Kolbenkäfer', r: 1, fx: { speed: 0.2 }, text: 'Klopft im Takt mit und hält ihn dabei etwas höher.' },
  oelkanne: { name: 'Ölkännchen', r: 1, fx: { steam: 0.3 }, text: 'Watschelt um die Maschine und lässt nichts quietschen.' },
  spatz:    { name: 'Rußspatz', r: 1, fx: { coal: 0.35 }, text: 'Pickt halb verbrannte Kohle aus der Asche.', only: ['kessel'] },
  maus:     { name: 'Schraubenmaus', r: 1, fx: { speed: 0.1, gears: 0.1 }, text: 'Findet jede verlorene Schraube, manchmal auch bessere Dinge.' },
  lurch:    { name: 'Lötlurch', r: 1, fx: { double: 0.07 }, text: 'Lötet aus Resten ab und zu ein zweites Stück.' },
  kroete:   { name: 'Ambosskröte', r: 1, fx: { double: 0.05, steam: 0.2 }, text: 'Bewegt sich ungern. Was auf ihr geschmiedet wird, hält.' },
  hund:     { name: 'Messinghund', r: 2, fx: { speed: 0.4 }, text: 'Bringt alles, was herunterfällt, sofort zurück.' },
  igel:     { name: 'Dampfigel', r: 2, fx: { out: 0.35, steam: 0.4 }, text: 'Hält Kessel heiß und Dichtungen dicht.' },
  fink:     { name: 'Taktfink', r: 2, fx: { aura: 0.12, r: 3 }, text: 'Pfeift den Takt für die ganze Nachbarschaft.' },
  katze:    { name: 'Kupferkatze', r: 2, fx: { double: 0.14 }, text: 'Landet immer auf den Füßen und immer auf zwei Teilen.' },
  maulwurf: { name: 'Grubenmaulwurf', r: 2, fx: { speed: 0.8 }, text: 'Kennt jede Ader beim Vornamen.', only: ['schaufel', 'foerderturm'] },
  dachs:    { name: 'Ofendachs', r: 2, fx: { speed: 0.6, double: 0.05 }, text: 'Gräbt sich in die Glut und schläft dort am besten.', only: ['ofen', 'koksofen', 'legierofen', 'glasofen'] },
  eule:     { name: 'Uhrwerkeule', r: 3, fx: { speed: 0.6, double: 0.1 }, text: 'Schläft nie, zählt aber mit.' },
  libelle:  { name: 'Messinglibelle', r: 3, fx: { speed: 0.7, gears: 0.15 }, text: 'Steht still in der Luft und sieht jedes lose Rädchen.' },
  butler:   { name: 'Eiserner Butler', r: 3, fx: { aura: 0.22, r: 4 }, text: 'Räuspert sich, und alle arbeiten ordentlicher.' },
  krake:    { name: 'Destillierkrake', r: 3, fx: { out: 1, coal: 0.5 }, text: 'Acht Arme, acht Ventile, kein Tropfen daneben.', only: ['kessel'] },
  geselle:  { name: 'Goldener Geselle', r: 4, fx: { speed: 1.2, double: 0.2 }, text: 'Das Meisterstück, an dem alle anderen gemessen werden.' },
  falke:    { name: 'Sturmfalke', r: 4, fx: { aura: 0.35, r: 5, speed: 0.5 }, text: 'Kreist über der Halle und treibt sie vor sich her.' }
};
export const HELPER_IDS = Object.keys(HELPERS);
export const HELPER_MAX = 5;
export const helperPower = level => 1 + 0.3 * (level - 1);

// ── Fundstücke ───────────────────────────────────────────────────────────────
export const FIND = { gap: [75, 140], max: 4, gears: [1, 2], planEvery: 6 }; // jedes sechste Fundstück ist ein Bauplan
// Großauftrag: drei Waren auf einmal, dafür doppelter Preis und ein Bauplan. Ab dem zweiten Bereich, immer nur einer
export const BIG = { gap: [800, 1200], first: 240, kinds: 3, work: 240, price: 2.6, fame: 3, gears: [3, 6] };
export const DEMAND = { gap: [200, 360], time: 90, factor: 2 };

// ── Ansehen: Aufträge heben den Ruf des Werks ────────────────────────────────
export const FAME = [0, 10, 25, 50, 90, 150, 240, 360, 520, 750, 1100, 1600, 2300, 3300, 4800];
export const FAME_TITLES = ['Ruine', 'Bastelbude', 'Kleine Werkstatt', 'Rauchender Schlot', 'Solider Betrieb', 'Gefragte Adresse', 'Stolz des Viertels', 'Bekannte Marke', 'Großer Arbeitgeber', 'Wahrzeichen', 'Hoflieferant', 'Weltruf', 'Wunder der Technik', 'Legende', 'Herz der Stadt'];
export const FAME_BONUS = 0.05;         // Verkaufspreis je Rang

// ── Neues Patent ─────────────────────────────────────────────────────────────
export const PATENT = { base: 8e6, pow: 0.5, bonus: 0.05, min: 1 };
export const patentsFor = earned => Math.floor(Math.max(0, earned / PATENT.base) ** PATENT.pow);
export const PATENTS = {
  marke:     { name: 'Markenrecht', text: 'Alle Waren bringen dauerhaft 25 % mehr.', max: 10, cost: l => 1 + l, fx: { sell: 0.25 } },
  norm:      { name: 'Normteile', text: 'Alle Maschinen arbeiten 15 % schneller.', max: 10, cost: l => 1 + l, fx: { speed: 0.15 } },
  kapital:   { name: 'Startkapital', text: 'Du beginnst mit mehr Talern: 3.000, dann jeweils das Achtfache.', max: 6, cost: l => 1 + l, fx: { start: 1 } },
  kesselp:   { name: 'Kesselpatent', text: 'Kessel liefern 25 % mehr Dampf.', max: 5, cost: l => 1 + l, fx: { steam: 0.25 } },
  wissen:    { name: 'Vorwissen', text: 'Forschung kostet 10 % weniger.', max: 7, cost: l => 1 + l, fx: { research: 0.1 } },
  grundbuch: { name: 'Grundbuch', text: 'Bereiche kosten 12 % weniger.', max: 6, cost: l => 1 + l, fx: { area: 0.12 } },
  nacht:     { name: 'Nachtwächter', text: 'Das Werk leistet 5 % mehr, wenn du weg bist.', max: 5, cost: () => 1, fx: { offline: 0.05 } },
  spuer:     { name: 'Spürnase', text: 'Seltene Zahnräder tauchen 25 % öfter auf.', max: 4, cost: l => 1 + l, fx: { gears: 0.25 } }
};
export const startMoney = level => level ? 3000 * 8 ** (level - 1) : 0;

export const OFFLINE = { hours: 8, eff: 0.5, min: 60 };

// ── Die Große Maschine ───────────────────────────────────────────────────────
export const GRAND_STAGES = [
  { name: 'Fundament', text: 'Träger und Bleche tragen, was kommt. Die Stadt bleibt stehen und schaut zu.', g: { traeger: 60, blech: 200, bolzen: 300 } },
  { name: 'Das Herz', text: 'Vier Kessel, ein Druck. Beim ersten Anheizen fallen in der ganzen Straße die Tassen vom Regal.', g: { rohr: 200, ventil: 80, stahl: 200 } },
  { name: 'Räderwerk', text: 'Achthundert Zähne greifen ineinander. Elise Federspiel zählt jeden einzelnen nach.', g: { zahnrad: 500, feder: 200, messing: 400 } },
  { name: 'Das Gedächtnis', text: 'Uhrwerke, die sich merken, wie ein guter Tag geht. Sie irren sich nur dienstags.', g: { uhrwerk: 100, manometer: 60, zifferblatt: 150 } },
  { name: 'Die Arme', text: 'Automaten nehmen ihren Platz ein. Einer winkt.', g: { automat: 40, motor: 80, draht: 2000 } },
  { name: 'Die Krone', text: 'Ein Luftschiff hebt die Laterne auf die Spitze. Danach fehlt nur noch dein Hebel.', g: { luftschiff: 12, laterne: 400, taschenuhr: 150, fernrohr: 120, gold: 400 } }
];
// Danach endlos: jeder weitere Überdruck bringt mehr Verkaufspreis
export const OVERDRIVE = { bonus: 0.1, goods: { automat: 10, taschenuhr: 20, luftschiff: 2 }, grow: 1.35 };

// ── Erfolge ──────────────────────────────────────────────────────────────────
// [Name, Beschreibung, Messwert, Ziel, seltene Zahnräder]. Jeder Erfolg hebt die Preise um 1 %
export const ACHIEVEMENTS = [
  ['Erster Dreck', 'Schaufle 10-mal Kohle.', 'shovel', 10, 1], ['Rußgesicht', 'Schaufle 100-mal Kohle.', 'shovel', 100, 2], ['Kohlentrimmer', 'Schaufle 1.000-mal Kohle.', 'shovel', 1000, 5],
  ['Aufgedreht', 'Dreh das alte Ventil 10-mal.', 'valve', 10, 1], ['Fester Griff', 'Dreh das alte Ventil 150-mal.', 'valve', 150, 3],
  ['Gestanzt', 'Stanze 10 Bleche von Hand.', 'stamp', 10, 1], ['Blechschädel', 'Stanze 200 Bleche von Hand.', 'stamp', 200, 3], ['Kurbelwelle', 'Kurble Maschinen 250-mal an.', 'crank', 250, 3],
  ['Kleingeld', 'Verdiene 100 Taler.', 'earned', 100, 1], ['Schwarze Zahlen', 'Verdiene 10.000 Taler.', 'earned', 1e4, 1], ['Gut betucht', 'Verdiene 1 Million Taler.', 'earned', 1e6, 3], ['Industriebaron', 'Verdiene 100 Millionen Taler.', 'earned', 1e8, 5], ['Geldspeicher', 'Verdiene 10 Milliarden Taler.', 'earned', 1e10, 10], ['Unanständig reich', 'Verdiene 1 Billion Taler.', 'earned', 1e12, 20],
  ['Es läuft', 'Verdiene 10 Taler pro Sekunde.', 'rate', 10, 1], ['Es läuft rund', 'Verdiene 1.000 Taler pro Sekunde.', 'rate', 1e3, 3], ['Es läuft von allein', 'Verdiene 100.000 Taler pro Sekunde.', 'rate', 1e5, 8], ['Es hört nicht mehr auf', 'Verdiene 10 Millionen Taler pro Sekunde.', 'rate', 1e7, 15],
  ['Kollege Maschine', 'Betreibe 5 Maschinen.', 'machines', 5, 1], ['Volle Halle', 'Betreibe 25 Maschinen.', 'machines', 25, 2], ['Maschinenpark', 'Betreibe 75 Maschinen.', 'machines', 75, 5], ['Dröhnender Boden', 'Betreibe 150 Maschinen.', 'machines', 150, 10],
  ['Fließband', 'Verlege 50 Felder Förderband.', 'belts', 50, 1], ['Bandsalat', 'Verlege 250 Felder Förderband.', 'belts', 250, 3], ['Klempner', 'Verlege 60 Felder Rohr.', 'pipes', 60, 1], ['Rohrkrepierer', 'Verlege 250 Felder Rohr.', 'pipes', 250, 3],
  ['Aufpoliert', 'Baue eine Maschine auf Stufe 2 aus.', 'maxLevel', 2, 1], ['Räderwerk', 'Baue eine Maschine auf Stufe 4 aus.', 'maxLevel', 4, 3], ['Meisterwerk', 'Baue eine Maschine auf Stufe 5 aus.', 'maxLevel', 5, 5], ['Zehn Meisterwerke', 'Besitze 10 Maschinen auf Stufe 5.', 'level5', 10, 12],
  ['Glück auf', 'Öffne die Kohlemine.', 'area_mine', 1, 2], ['Feuer frei', 'Öffne die Gießerei.', 'area_guss', 1, 3], ['Ticktack', 'Öffne die Uhrmacherei.', 'area_uhr', 1, 4], ['Leinen los', 'Öffne die Luftschiffwerft.', 'area_werft', 1, 6],
  ['Neugierig', 'Schließe 5 Forschungen ab.', 'research', 5, 1], ['Belesen', 'Schließe 20 Forschungen ab.', 'research', 20, 3], ['Gelehrt', 'Schließe 40 Forschungen ab.', 'research', 40, 6], ['Alles gewusst', 'Schließe alle 60 Forschungen ab.', 'research', 60, 15],
  ['Barrenweise', 'Stelle 500 Kupferbarren her.', 'made_kupfer', 500, 2], ['Eisern', 'Stelle 1.000 Eisenbarren her.', 'made_eisen', 1000, 3], ['Goldgelb', 'Stelle 1.000 Messing her.', 'made_messing', 1000, 3], ['Lichterkette', 'Stelle 200 Gaslaternen her.', 'made_laterne', 200, 3], ['Zahn um Zahn', 'Stelle 2.000 Zahnräder her.', 'made_zahnrad', 2000, 5], ['Zeit ist Geld', 'Stelle 100 Taschenuhren her.', 'made_taschenuhr', 100, 6], ['Es lebt', 'Stelle deinen ersten Automaten her.', 'made_automat', 1, 6], ['Jungfernflug', 'Baue dein erstes Luftschiff.', 'made_luftschiff', 1, 10], ['Flotte', 'Baue 25 Luftschiffe.', 'made_luftschiff', 25, 20],
  ['Sortiment', 'Stelle 20 verschiedene Waren her.', 'kinds', 20, 4], ['Alles im Angebot', 'Stelle alle 40 Waren her.', 'kinds', 40, 15],
  ['Auf Bestellung', 'Erfülle 5 Aufträge.', 'orders', 5, 1], ['Verlässlich', 'Erfülle 30 Aufträge.', 'orders', 30, 4], ['Lieferant der Stadt', 'Erfülle 100 Aufträge.', 'orders', 100, 10], ['Gute Nachbarn', 'Bring alle 6 Geschichten zu Ende.', 'stories', 6, 15],
  ['Glitzernd', 'Sammle 10 Fundstücke ein.', 'finds', 10, 2], ['Schatzsucher', 'Sammle 100 Fundstücke ein.', 'finds', 100, 8],
  ['Kleiner Helfer', 'Baue deinen ersten Helfer.', 'helpers', 1, 2], ['Belegschaft', 'Besitze 8 verschiedene Helfer.', 'helpers', 8, 6], ['Vollzählig', 'Besitze alle 18 Helfer.', 'helpers', 18, 20],
  ['Neues Patent', 'Melde zum ersten Mal ein Patent an.', 'prestiges', 1, 10], ['Die Große Maschine', 'Setz die Große Maschine in Gang.', 'grand', 6, 30]
].map(([name, text, stat, goal, gears], i) => ({ id: 'e' + i, name, text, stat, goal, gears }));
export const ACH_BONUS = 0.01;

// ── Wochenaufgaben ───────────────────────────────────────────────────────────
export const WEEKLY = [
  { text: 'Verkaufe Waren für {n} Taler', stat: 'earned', by: 'rate', time: 5400 },
  { text: 'Erfülle {n} Aufträge', stat: 'orders', n: 12 },
  { text: 'Sammle {n} Fundstücke ein', stat: 'finds', n: 20 },
  { text: 'Kurble Maschinen {n}-mal an', stat: 'crank', n: 150 },
  { text: 'Dreh das alte Ventil {n}-mal', stat: 'valve', n: 80 },
  { text: 'Beliefere {n}-mal gefragte Ware', stat: 'hotSold', n: 300 },
  { text: 'Baue {n} Maschinenstufen aus', stat: 'upgrades', n: 25 }
];
export const WEEKLY_GEARS = [6, 10, 16];

export const areaAt = (x, z) => AREAS.find(a => x >= a.x && x < a.x + a.w && z >= a.z && z < a.z + a.h) || null;
export const depositAt = (x, z) => DEPOSITS.find(d => x >= d.x && x < d.x + d.w && z >= d.z && z < d.z + d.h) || null;
