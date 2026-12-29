// ── Spielregeln von Pinball: Runden, Punkte und die drei Ereignisse ───────────
// Runde geschafft: 1000 Punkte und eine Stufe schneller. Münzen zählen je Runde mehr.
// Multiball: drei Silberkugeln sammeln, dann räumen drei Riesenkugeln die Bahn frei.
// Jackpot: über die grüne Feder durch den Goldring, die Walzen entscheiden über den Gewinn.
// Neon-Fieber: Leiste mit Münzen füllen, dann liegt überall Geld und alles zählt dreifach.
import { bahnbau, runde, tempo, fern, wuerfel, wegLevel, WEGE, FORK, LOCHB, RUNDE, BEAT, AUFBAU } from './level11.js';
import { Flipper, Flipperverkehr, RUNDEN } from './flipper.js';
import { FL } from './flipperlicht.js';
import { advance, LANE } from './things.js';
import { symbol } from './flipperlicht.js';

const $ = id => document.getElementById(id), WEG = Object.keys(WEGE), { max, min, floor, random } = Math;
export const FIEBER_VOLL = 75, DAUER = 16; // Münzen bis zum Fieber, Dauer der Ereignisse in Schlägen
export const PREISE = [[1000, [3, 1, 4]], [2000, [1, 1, 1]], [5000, [2, 2, 2]], [7777, [0, 0, 0]]], CHANCE = [.40, .32, .19, .09];
export const zahl = n => String(floor(n)).replace(/\B(?=(\d{3})+$)/g, '.');
const bogen = (b, a, e) => b >= a && b < e;

export class Regel {
  constructor(g, bahn) { this.g = g; this.bahn = bahn; this.walze = [0, 0, 0]; this.fieber = this.multi = 0; this.el = Object.fromEntries(['punkte', 'runde', 'kugeln', 'fieber', 'ruf', 'walzen', 'wahl'].map(k => [k, $('pin-' + k)])); for (const [i, w] of [...this.el.walzen.children].entries()) { const c = w.firstElementChild, x = c.getContext('2d'); c.width = 96; c.height = 96 * 7; for (let j = 0; j < 7; j++) { x.fillStyle = '#fff6e6'; x.fillRect(0, j * 96, 96, 96); symbol(x, (j + i * 2) % 6, 48, j * 96 + 48, 34); } } }
  // Neuer Lauf
  start(seed = random() * 1e9) {
    const g = this.g, L = this.bahn; Object.assign(this, { nr: 1, punkte: 0, kugeln: 0, voll: 0, fieber: 0, multi: 0, muenzen: 0, jackpots: 0, tor: 0, unten: false, vorbei: 0, spin: 0, preis: null, nach: 0, rekordGezeigt: false, walze: [3, 1, 4], rnd: wuerfel(floor(seed)) }); this.naechste = this.weg_ = null;
    this.alle = runde(1, this.rnd, L); for (const w of WEG) this.setz(w, this.alle[w]); this.weg('bumper'); g.world.farbe(1); g.sound.runde?.(1); FL.uFieber.value = 0; g.things.multi = null; this.el.walzen.classList.remove('an'); this.el.ruf.className = ''; $('pin-ende').hidden = true; document.body.classList.remove('fieber'); this.hud(true);
  }
  setz(w, d) { this.g.things.setz(d, this.bahn[w]); }
  // Auf einen der drei Wege: bis zur Gabel sind alle gleich, nur Hindernisse und Münzen dahinter ändern sich
  weg(w) {
    const g = this.g, neu = this.alle[w], alt = g.data; if (alt?.weg && alt !== neu && alt.runde === neu.runde && this.weg_) { const N = new Set(alt.nuts.filter(n => n.got).map(n => floor(n.s0 * 4) + '|' + n.x)), O = new Set(alt.obstacles.filter(o => o.gone).map(o => o.beat + '|' + o.x)); for (const n of neu.nuts) if (n.s0 < this.bahn[w].s.gabel) n.got = N.has(floor(n.s0 * 4) + '|' + n.x) ? 1 : 0; for (const o of neu.obstacles) if (O.has(o.beat + '|' + o.x)) o.gone = true; for (let i = 0; i < alt.kugeln.length; i++) { const q = neu.kugeln.find(k => k.beat === alt.kugeln[i].beat && k.beat < FORK); if (q) q.weg = alt.kugeln[i].weg; } }
    this.weg_ = w; g.level = this.bahn[w].level; g.path = this.bahn[w]; g.data = neu; Object.assign(g.things, { path: g.path, data: neu }); g.sets.pinball.path = g.path; g.sets.pinball.data = neu; advance(neu, g.t); this.farbe?.(w);
  }
  get tempo() { return tempo(this.nr || 1); }
  fern(b) { return fern(this.nr || 1, b); }
  get faktor() { return this.fieber > 0 ? 3 : 1; }
  // Nach jedem Schritt der Uhr. Hier läuft die Bahn im Kreis
  schritt(d) {
    const g = this.g; let b = g.t / BEAT; if (b >= RUNDE) { g.t -= g.path.end; b = g.t / BEAT; if (g.sound.step !== null) g.sound.step -= RUNDE * 4; this.rundeNeu(); g.zone = 0; }
    const aktiv = bogen(b, AUFBAU - 2, LOCHB - .6), da = d / BEAT;
    const wahl = b > 19.5 && b < FORK ? g.lane : -1; if (wahl !== this.wahl_) { this.wahl_ = wahl; this.el.wahl.classList.toggle('an', wahl >= 0); if (wahl >= 0) [...this.el.wahl.children].forEach((e, i) => e.classList.toggle('an', i === wahl)); }
    if (b > 20 && b < FORK) { const w = WEG[g.lane]; if (w !== this.weg_) this.weg(w); }
    if (b >= FORK && !this.tor) { this.tor = 1; const w = WEG[g.lane]; if (w !== this.weg_) this.weg(w); this.ruf(WEGE[w].name, '', 'klein', WEGE[w].farbe); g.sound.sfx('portal'); g.kick = .8; FL.uWucht.value = .7; }
    if (b > 40 && !this.naechste) this.naechste = runde(this.nr + 1, this.rnd, this.bahn); // die nächste Runde schon würfeln, solange nichts eilt
    if (b >= LOCHB && b < RUNDE - 1 && !this.unten) { this.unten = true; this.plus(1000, true); this.ruf('+1.000', 'Runde geschafft', 'gross'); g.sound.sfx('kasse'); g.sound.sfx('sturz', .5); g.kick = 1; g.shake = .8; FL.uWucht.value = 1; this.funken(60, [8, 5, 1]); }
    // Neon-Fieber
    if (this.fieber > 0 && aktiv) { this.fieber -= da; if (this.fieber <= 0) { this.fieber = 0; this.voll = 0; document.body.classList.remove('fieber'); g.sound.sfx('stromaus', .4); this.hud(); } else this.el.fieber.firstElementChild.style.transform = `scaleX(${this.fieber / DAUER})`; }
    if (this.voll >= FIEBER_VOLL && !this.fieber && bogen(b, AUFBAU - 1, 82)) this.fieberAn(b);
    // Multiball
    if (this.kugeln >= 3 && !this.multi && bogen(b, AUFBAU - 1.6, 82)) this.multiAn();
    if (this.multi > 0) {
      if (aktiv) this.multi -= da; const s = g.path.S(g.t), T = g.things.multi; this.anlauf = min(1, this.anlauf + da / 2.5); const raus = this.multi < 2 ? (2 - this.multi) * 60 : 0;
      T.forEach((q, i) => { const alt = q.s; q.s = s - 6 + (24 + i * 7) * this.anlauf + raus; q.x = (i - 1) * LANE; const loch = g.data.gaps.find(c => q.s > c.a - 9 && q.s < c.b + 9), feder = g.data.huepfer.find(c => q.s > c.a && q.s < c.b); q.y = loch ? 4 * (1 - (2 * (q.s - loch.a + 9) / (loch.b - loch.a + 18) - 1) ** 2) : feder ? feder.hoch * 4 * ((q.s - feder.a) / (feder.b - feder.a)) * (1 - (q.s - feder.a) / (feder.b - feder.a)) : 0; if (aktiv) for (const o of g.data.obstacles) if (!o.gone && o.s < q.s + 1.5 && o.s > min(alt, s) - 1 && (o.wide || Math.abs(o.x - q.x) < 1)) { o.gone = true; this.plus(100 * this.nr); g.sound.sfx('smash', .7); g.shake = max(g.shake, .4); FL.uWucht.value = max(FL.uWucht.value, .5); for (let k = 0; k < 22; k++) g.burstAt(o.s, o.x + (random() - .5) * (o.wide ? 6 : 1), .4 + random() * 1.6, k % 2 ? [6, 6, 8] : [8, 3, 1], 15, .7); } });
      if (this.multi <= 0) { this.multi = 0; g.things.multi = null; }
    }
    // Feder zum Jackpot
    const f = g.data.feder; if (!f.weg && b >= f.beat && b < f.beat + .6 && !g.fly && g.y < 1.2 && Math.abs(g.x - f.x) < .9) { f.weg = 1; this.jackpot(f, b); }
    if (this.preis) { this.spin += da; const e = this.spin, [, S] = this.preis; for (let i = 0; i < 3; i++) { const halt = 2.4 + i * .8, w = e >= halt ? S[i] : S[i] + (halt - e) * 9; if (e >= halt && this.steht === i) { this.steht = i + 1; g.sound.sfx('walze'); g.shake = max(g.shake, .25); } this.walze[i] = w; } this.walzenBild(); if (e > 4.3) this.gewonnen(); }
    const k = this.g.data.kugeln; for (const q of k) if (!q.weg) { const e = q.s - g.path.S(g.t); if (e < 1.5 && e > -1.4 && Math.abs(q.x - g.x) < 1.15 && g.y < 2) { q.weg = 1; this.kugeln++; this.plus(250); g.sound.sfx('multi'); this.funken(24, [5, 6, 8]); if (this.kugeln < 3) this.ruf(this.kugeln + ' von 3', 'Silberkugeln', 'klein', '#cfe6ff'); this.hud(); } }
  }
  rundeNeu() {
    const g = this.g; this.nr++; this.tor = 0; this.unten = false; this.alle = this.naechste || runde(this.nr, this.rnd, this.bahn); this.naechste = null; for (const w of WEG) this.setz(w, this.alle[w]); this.weg_ = null; this.weg('bumper'); g.world.farbe(this.nr); g.sound.runde?.(this.nr); this.ruf('Runde ' + this.nr, 'Schneller!', 'gross'); FL.uWucht.value = .8; this.hud();
  }
  // Münze eingesammelt
  muenze() { this.muenzen++; if (!this.fieber) this.voll++; this.plus(10 * this.nr); }
  plus(n, fest) { this.punkte += n * (fest ? 1 : this.faktor); const r = this.g.mine.best || 0; if (!this.rekordGezeigt && r > 0 && this.punkte > r) { this.rekordGezeigt = true; this.ruf('Neuer Rekord!', '', 'klein', '#ffc53a'); this.g.sound.sfx('star'); } this.hud(); }
  fieberAn(b) {
    const g = this.g, P = g.path; this.fieber = DAUER; this.voll = 0; document.body.classList.add('fieber'); this.ruf('Neon-Fieber', 'Alles zählt dreifach', 'gross'); g.sound.sfx('stroman'); g.kick = 1; FL.uWucht.value = 1.2;
    // Münzen auf alle Spuren legen, aber nie in ein Hindernis und nicht dorthin, wo sich erst noch der Weg entscheidet
    const D = g.data, frei = (q, l) => !D.obstacles.some(o => !o.gone && (o.wide || o.lane === l) && Math.abs(o.beat - q) < (o.v ? 2 : .7)) && !D.nuts.some(n => Math.abs(n.s0 - P.B(q)) < 3 && n.x === (l - 1) * LANE) && !D.kugeln.some(k => Math.abs(k.beat - q) < .4) && ![...D.gaps, ...D.huepfer].some(h => q > h.beat - .7 && q < h.end + .4) && Math.abs(q - D.feder.beat) > .6 && !(q > FORK - 7 && q < FORK + 2.6 && b < FORK);
    for (let q = Math.ceil(b * 2 + 4) / 2; q < min(b + DAUER + 1, 86); q += .5) for (let l = 0; l < 3; l++) if (frei(q, l)) { const s = P.B(q), n = { s, s0: s, T: q * BEAT, v: 0, x: (l - 1) * LANE, y: .75, got: 0 }; n.m = g.things.place(s, n.x, n.y); D.nuts.push(n); }
  }
  multiAn() { const g = this.g, s = g.path.S(g.t); this.kugeln -= 3; this.multi = DAUER; this.anlauf = 0; g.things.multi = [0, 1, 2].map(i => ({ s: s - 6, x: (i - 1) * LANE, y: 0 })); this.ruf('Multiball', 'Bahn frei!', 'gross', '#cfe6ff'); g.sound.sfx('kanone'); g.kick = 1; g.shake = 1; FL.uWucht.value = 1.2; this.hud(); }
  jackpot(f, b) {
    const g = this.g; g.fly = { beat: b, end: f.end, hoch: 8.5 }; g.fly0 = max(0, g.y); g.slowed = true; g.rollT = 0; g.next = null; g.safe = (f.end - b) * BEAT + .35; g.kick = 1; g.sound.sfx('feder'); g.sound.sfx('start'); this.funken(50, [2, 8, 4]); for (const o of g.data.obstacles) if (o.beat > f.beat - .5 && o.beat < f.end + 1.1) o.gone = true; // dort, wo man landet, ist frei
    let q = random(), i = 0; while (q > CHANCE[i] && i < 3) q -= CHANCE[i++]; this.preis = [PREISE[i][0], i ? PREISE[i][1] : [3, 1, 4].map((v, k) => (v + k * floor(random() * 2)) % 6)]; if (!i && this.preis[1].every(v => v === this.preis[1][0])) this.preis[1][0] = (this.preis[1][0] + 1) % 6; this.spin = this.steht = 0; this.jackpots++; this.el.walzen.className = 'an'; this.ruf('Jackpot', '', 'klein', '#5dff8a');
  }
  walzenBild() { [...this.el.walzen.children].forEach((w, i) => { const y = ((this.walze[i] - i * 2) % 6 + 6) % 6; w.firstElementChild.style.transform = `translateY(${-y / 7 * 100}%)`; }); }
  gewonnen() { const [n] = this.preis, g = this.g; this.preis = null; this.plus(n, false); this.ruf('+' + zahl(n * this.faktor), n > 7000 ? 'Hauptgewinn!' : n > 1500 ? 'Drei Gleiche' : 'Trostpreis', n > 1500 ? 'gross' : 'klein'); g.sound.sfx('kasse'); this.funken(n > 1500 ? 90 : 30, [8, 6, 1.4]); FL.uWucht.value = n > 1500 ? 1.2 : .5; this.el.walzen.classList.add('fertig'); clearTimeout(this.uhrW); this.uhrW = setTimeout(() => { if (!this.preis) this.el.walzen.className = ''; }, 900); }
  funken(n, c) { const g = this.g; for (let i = 0; i < n; i++) g.burstAt((g.s ?? 0) + 2 + random() * 8, (random() - .5) * 7, random() * 3, i % 2 ? c : [6, 3, 6], 13, .8); }
  // Großer Ruf in der Bildmitte
  ruf(t, u = '', art = 'gross', f = '') { const e = this.el.ruf; e.innerHTML = ''; const b = document.createElement('b'), s = document.createElement('span'); b.textContent = t; s.textContent = u; e.append(b); if (u) e.append(s); e.style.setProperty('--f', f || 'var(--gold)'); e.className = ''; void e.offsetWidth; e.className = 'an ' + art; }
  hud(neu) {
    const e = this.el; e.punkte.textContent = zahl(this.punkte); e.runde.textContent = 'Runde ' + this.nr; [...e.kugeln.children].forEach((k, i) => k.classList.toggle('an', i < min(3, this.kugeln))); if (!this.fieber) e.fieber.firstElementChild.style.transform = `scaleX(${min(1, this.voll / FIEBER_VOLL)})`; if (neu) { e.kugeln.classList.remove('pop'); }
    this.g.world?.anzeige?.zeig([zahl(this.punkte), 32, 42], ['RUNDE ' + this.nr, 15, 13]);
  }
  // Getroffen: kurz TILT, dann die Abrechnung
  tilt() { this.el.wahl.classList.remove('an'); this.wahl_ = -1; const g = this.g, m = g.mine, alt = m.best || 0; this.neu = this.punkte > alt; m.best = max(alt, floor(this.punkte)); m.runde = max(m.runde || 0, this.nr); m.far = 0; m.done = m.done || m.tries; g.save.total += this.muenzen; g.store(); $('fail').innerHTML = '<b>TILT</b>'; $('fail').classList.add('on'); g.sound.sfx('tilt'); this.el.walzen.className = ''; this.el.ruf.className = ''; g.world.anzeige.zeig(['TILT', 44, 34]); }
  schluss() {
    const g = this.g, m = g.mine; this.vorbei = 1; g.screen('ende'); $('fail').classList.remove('on'); document.body.classList.remove('fieber'); this.fieber = 0; $('pe-punkte').textContent = zahl(this.punkte); $('pe-rekord').textContent = this.neu ? 'Neuer Rekord!' : 'Rekord: ' + zahl(m.best); $('pe-rekord').classList.toggle('neu', this.neu); $('pe-runde').textContent = 'Runde ' + this.nr; $('pe-muenzen').textContent = `${zahl(this.muenzen)} ${this.muenzen === 1 ? 'Münze' : 'Münzen'}`; $('pin-ende').hidden = false; if (this.neu) g.sound.sfx('kasse');
  }
}
// Baut alles für game.js: Bahnen, Welt, Hindernisse, Regeln
export function* bau(g) {
  const B = {}; yield* bahnbau(B); const erste = runde(1, wuerfel(1), B); yield 0; const world = new Flipper(g.scene, B); yield* world.build(); const things = new Flipperverkehr(g.scene, B.bumper, erste.bumper); yield 1;
  return { level: B.bumper.level, path: B.bumper, data: erste.bumper, world, things, points: [0], regel: new Regel(g, B) };
}
export { RUNDEN, wegLevel };
