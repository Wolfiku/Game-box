// ── Kesselwerk: Ziele ────────────────────────────────────────────────────────
// Die ersten Schritte sind das Tutorial, danach führt immer ein nahes Ziel weiter.
// at: worauf der Zeiger zeigt, prog: [Stand, Ziel], open: Fenster, das beim Antippen aufgeht

import * as D from './data.js';
import { DX, DZ } from './sim.js';

const st = (s, k) => s.s.stats[k] || 0,
  made = (s, g) => s.s.made[g] || 0,
  count = (s, t) => s.count(t);
const lvl = s => s.machines.reduce((m, b) => Math.max(m, b.l), 0);
export const TUTORIAL = [
  {
    text: 'Stanze 5 Kupferbleche an der Handpresse',
    tip: 'Tippe auf die Handpresse. Jeder Schlag macht aus einem Barren ein Blech.',
    at: ['hand', 'h_presse'],
    prog: s => [st(s, 'stamp'), 5]
  },
  {
    text: 'Verkauf die Bleche an der Laderampe',
    tip: 'Tippe auf die Laderampe mit der gestreiften Markise und verkaufe alles.',
    at: ['type', 'rampe'],
    prog: s => [st(s, 'sold') ? 1 : 0, 1]
  },
  {
    text: 'Verbessere die Handpresse',
    tip: 'Ein längerer Hebel, doppelt so viele Bleche. Tippe die Presse an und bau sie aus.',
    at: ['hand', 'h_presse'],
    prog: s => [s.s.hand.h_presse, 1]
  },
  {
    text: 'Stell ein Schaufelwerk auf die Kohle',
    tip: 'Unter Bauen findest du das Schaufelwerk. Es gräbt von allein.',
    at: ['build', 'schaufel'],
    prog: s => [count(s, 'schaufel'), 1]
  },
  {
    text: 'Zieh ein Förderband vom Schaufelwerk zur Laderampe',
    tip: 'Wähle das Band und zieh mit dem Finger. Zwei Finger bewegen die Kamera.',
    at: ['tool', 'belt'],
    prog: s => [s.rate > 0 || s.earnNow > 0 ? 1 : 0, 1]
  }
];
const near = [
  ['Baue einen Schmelzofen', s => [count(s, 'ofen'), 1], 'build', 'Er braucht Kupfererz und Kohle. Beides darf auf demselben Band liegen.'],
  [
    'Fördere Kupfererz mit einem Schaufelwerk',
    s => [s.machines.some(b => b.def.kind === 'miner' && b.r === 'kupfererz') ? 1 : 0, 1],
    'build',
    'Das Kupferfeld liegt unter der Kohle, an der Westwand.'
  ],
  ['Schmilz 20 Kupferbarren', s => [made(s, 'kupfer'), 20], null, 'Führe Erz und Kohle in den Ofen und seine Barren zur Rampe.'],
  ['Baue ein Schaufelwerk auf Stufe 2 aus', s => [lvl(s) - 1, 1], null, 'Tippe eine Maschine an und wähle Ausbauen.'],
  [
    'Forsche: Schwielen',
    s => [s.has('a1') ? 1 : 0, 1],
    'forschung',
    'Forschung kostet Taler und Waren aus dem Bestand. Jedes dritte Stück legt die Laderampe dafür zurück.'
  ],
  ['Baue einen Dampfkessel', s => [count(s, 'kessel'), 1], 'build', 'Der Kessel braucht Kohle und Wasser. Leg ihm ein Kohleband an.'],
  ['Baue eine Wasserpumpe', s => [count(s, 'pumpe'), 1], 'build', 'Direkt neben dem Kessel braucht sie nicht einmal ein Rohr.'],
  ['Baue eine Stanzpresse und versorge sie mit Dampf', s => [count(s, 'presse'), 1], 'build', 'Verbinde Kessel und Presse mit Rohren. Das alte Ventil hilft auch.'],
  ['Stanze 50 Kupferbleche', s => [made(s, 'kupferblech'), 50], null, 'Von Hand oder mit der Presse, beides zählt.'],
  ['Erfülle einen Auftrag', s => [st(s, 'orders'), 1], 'auftraege', 'Die Stadt wartet. Aufträge bringen Taler, Zahnräder und Ansehen.'],
  ['Forsche: Greifarm', s => [s.has('f2') ? 1 : 0, 1], 'forschung', 'Arme heben Waren direkt von Maschine zu Maschine.'],
  ['Forsche: Lager mit Rohrpost', s => [s.has('f3') ? 1 : 0, 1], 'forschung', 'Mit Lager und Greifarmen versorgst du jede Maschine aus dem Bestand.'],
  ['Baue ein Lager', s => [count(s, 'lager'), 1], 'build', 'Alle Lager teilen sich denselben Bestand.'],
  [
    'Lass einen Greifarm vom Lager zur Laderampe verkaufen',
    s => [s.arms.some(b => s.at(b.x - DX[b.d], b.z - DZ[b.d])?.t === 'lager' && s.at(b.x + DX[b.d], b.z + DZ[b.d])?.t === 'rampe') ? 1 : 0, 1],
    'build',
    'Er verkauft von allein den wertvollsten Überschuss. Den Rest behält das Lager.'
  ],
  ['Sammle 3 Fundstücke ein', s => [st(s, 'finds'), 3], null, 'Goldene Zahnräder und blaue Rollen liegen irgendwo im Werk.'],
  ['Baue Kupferrohre auf der Ziehbank', s => [made(s, 'rohr'), 20], null, 'Die Ziehbank braucht Kupferblech und Kupferbarren.'],
  ['Öffne die Kohlemine', s => [s.s.areas.includes('mine') ? 1 : 0, 1], 'bereiche', 'Eisen, Zink und Sand warten im Berg.'],
  ['Schmilz 50 Eisenbarren', s => [made(s, 'eisen'), 50], null, 'Stell am Schmelzofen das Rezept um.'],
  ['Baue deinen ersten Helfer', s => [Object.keys(s.s.helpers).length, 1], 'helfer', 'Jedes sechste Fundstück ist ein Bauplan.'],
  ['Öffne die Gießerei', s => [s.s.areas.includes('guss') ? 1 : 0, 1], 'bereiche', 'Messing, Stahl und Glas bringen richtig Geld.'],
  ['Gieße 100 Messing', s => [made(s, 'messing'), 100], null, 'Zwei Kupfer und ein Zink ergeben drei Messing.'],
  ['Baue 50 Gaslaternen', s => [made(s, 'laterne'), 50], null, 'Montagewerk: Glas, Rohr und Kupferblech.'],
  ['Gib der Großen Maschine ihr Fundament', s => [Math.min(1, s.s.grand.stage), 1], 'grand', 'Träger, Bleche und Bolzen für den Hof.'],
  ['Öffne die Uhrmacherei', s => [s.s.areas.includes('uhr') ? 1 : 0, 1], 'bereiche', 'Zahnräder, Linsen und Uhrwerke.'],
  ['Baue 30 Uhrwerke', s => [made(s, 'uhrwerk'), 30], null, 'Zahnräder und Stahlfedern auf den Uhrmachertisch.'],
  ['Öffne die Luftschiffwerft', s => [s.s.areas.includes('werft') ? 1 : 0, 1], 'bereiche', 'Hinter dem größten Tor der Stadt.'],
  ['Melde dein erstes Patent an', s => [s.s.prestiges, 1], 'patent', 'Ein Neustart mit dauerhaften Vorteilen. Je mehr du verdient hast, desto mehr Patente.'],
  ['Baue ein Luftschiff', s => [made(s, 'luftschiff'), 1], null, 'Hüllen, Propeller, Motoren und ein sehr großes Dock.']
];
export function nearGoal(sim, fmt) {
  const t = TUTORIAL[sim.s.tut];
  if (t) {
    const [a, b] = t.prog(sim);
    return { ...t, have: a, need: b, tutorial: true };
  }
  // Was vor dem zuletzt geöffneten Bereich lag, ist überholt
  let from = 0;
  near.forEach(([, prog, open], i) => {
    if (open === 'bereiche') {
      const [a, b] = prog(sim);
      if (a >= b) from = i;
    }
  });
  for (const [text, prog, open, tip] of near.slice(from)) {
    const [a, b] = prog(sim);
    if (a < b) return { text, have: a, need: b, open, tip };
  }
  // Danach: die günstigste offene Forschung, sonst die Große Maschine
  const list = D.RESEARCH_IDS.filter(id => ['open', 'ready'].includes(sim.researchState(id))).sort((a, b) => sim.researchCost(a) - sim.researchCost(b));
  if (list.length) {
    const c = sim.researchCost(list[0]);
    return { text: 'Forsche: ' + D.RESEARCH[list[0]].name, have: Math.min(sim.s.money, c), need: c, open: 'forschung', tip: D.RESEARCH[list[0]].text, money: true };
  }
  const g = sim.s.grand.stage;
  return {
    text: g < 6 ? `Große Maschine: ${D.GRAND_STAGES[g].name}` : `Überdruck ${sim.s.grand.over + 1}`,
    ...sum(sim),
    open: 'grand',
    tip: 'Liefere die Teile in den Hof.'
  };
}
const sum = sim => {
  const w = sim.grandWant(),
    h = sim.s.grand.have;
  let a = 0,
    b = 0;
  for (const g in w) {
    a += (h[g] || 0) / w[g];
    b++;
  }
  return { have: Math.round((a / b) * 100), need: 100, percent: true };
};
export function farGoal(sim) {
  const a = sim.nextArea(),
    p = D.RESEARCH[sim.s.pin];
  if (p) {
    const l = Object.entries(p.g).map(([g, n]) => Math.min(1, (sim.s.depot[g] || 0) / n));
    l.push(Math.min(1, sim.s.money / sim.researchCost(sim.s.pin)));
    return { text: 'Vorgemerkt: ' + p.name, k: l.reduce((x, y) => x + y, 0) / l.length, open: 'forschung' };
  }
  if (sim.s.grand.stage >= 6) return { text: 'Überdruck in der Großen Maschine', k: sum(sim).have / 100, open: 'grand' };
  if (a && !nearGoal(sim).text.endsWith(a.name)) return { text: `${a.name} öffnen`, k: Math.min(1, sim.s.money / sim.areaCost(a.id)), open: 'bereiche' };
  return { text: `Große Maschine: ${D.GRAND_STAGES[sim.s.grand.stage].name}`, k: sum(sim).have / 100, open: 'grand' };
}
