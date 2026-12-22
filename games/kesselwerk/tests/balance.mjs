// ── Kesselwerk: Balancing ────────────────────────────────────────────────────
// Ein Bot spielt das echte Spiel: Er baut Bänder, Rohre, Arme und Maschinen auf dem Raster, forscht,
// beliefert die Stadt und die Große Maschine. Jeder Handgriff kostet ihn Zeit wie einen Menschen.
//   node games/kesselwerk/tests/balance.mjs [--ende] [--patent] [--start N] [--still]
// Ohne Schalter: bis zum ersten sinnvollen Patent. --ende: weiter, bis die Große Maschine läuft.
// --patent: danach Neustart mit Patenten. --start: anderer Zufall.
import { Sim, newGame, MISSING, RUN, FULL, uncell } from '../sim.js';
import * as D from '../data.js';

const { RECIPES, GOODS, MACHINES, RESEARCH } = D;
const argv = process.argv.slice(2), still = argv.includes('--still');
const DX = [0, 1, 0, -1], DZ = [-1, 0, 1, 0];
const hm = t => `${Math.floor(t / 3600)}:${String(Math.floor(t / 60) % 60).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const num = n => n >= 1e9 ? (n / 1e9).toFixed(1) + ' Mrd' : n >= 1e6 ? (n / 1e6).toFixed(1) + ' Mio' : Math.round(n).toLocaleString('de-DE');

// Lager und Zuführungen je Bereich. Um jedes Lager passen vier Maschinen, je mit einem Arm hin und einem zurück
const PLAN = {
  alt: { lager: [[9, 6], [16, 3], [13, 12]], miner: [[3, 3], [3, 5], [3, 9], [3, 11]], ore: ['kohle', 'kohle', 'kupfererz', 'kupfererz'], belts: [[[5, 3], [5, 7], [8, 7]], [[5, 12], [5, 7]]] },
  mine: { lager: [[-11, 6], [-2, 4], [-11, 10], [-2, 10]], big: true, miner: [[-17, 4], [-14, 4], [-17, 1], [-14, 1], [-17, 8], [-14, 8], [-9, 1], [-6, 1], [-9, 6], [-6, 6], [-9, 11], [-5, 11]], ore: ['kohle', 'kohle', 'kohle', 'kohle', 'eisenerz', 'eisenerz', 'zinkerz', 'zinkerz', 'kupfererz', 'kupfererz', 'quarzsand', 'golderz'],
    small: [[-17, 5], [-15, 5], [-13, 5], [-17, 9], [-15, 9], [-13, 9], [-9, 2], [-7, 2], [-5, 2], [-9, 6], [-7, 6], [-5, 6], [-9, 11]], smallOre: ['kohle', 'kohle', 'kohle', 'eisenerz', 'eisenerz', 'eisenerz', 'zinkerz', 'zinkerz', 'zinkerz', 'kupfererz', 'kupfererz', 'kupfererz', 'quarzsand'],
    belts: [[[-17, 7], [-12, 7]], [[-17, 11], [-12, 11]], [[-17, 0], [-11, 0], [-11, 5]], [[-9, 4], [-3, 4]], [[-9, 5], [-3, 5]], [[-9, 10], [-2, 10]]] },
  guss: { lager: [[24, 3], [34, 3], [24, 11], [34, 11]] },
  uhr: { lager: [[4, 19], [14, 19], [4, 25], [14, 25]] },
  werft: { lager: [[24, 19], [34, 19], [24, 27], [38, 27]] }
};

// Plätze für die großen Maschinen, damit dort nichts Kleines landet: [x, z, Größe]
const BIG = [[37, 11, 3], [20, 27, 3], [27, 27, 3], [37, 19, 3], [30, 19, 3], [32, 27, 5]];

export class Bot {
  constructor(sim, log = () => {}) { this.sim = sim; this.log = log; this.marks = []; this.lastBuy = sim.s.playTime; this.gaps = []; this.stat = new Map(); this.wait = 0; this.reserve = 0; }
  get t() { return this.sim.s.playTime; }
  mark(text) { this.marks.push([this.t, text]); this.log(`${hm(this.t)}  ${text.padEnd(46)} ${num(this.sim.s.money).padStart(10)} Taler  ${num(this.sim.rate).padStart(9)} / s`); }
  // Zeit vergeht: nebenbei wird geschaufelt, eingesammelt und beobachtet, welche Maschine worauf wartet
  spend(sec) {
    for (let i = 0; i < sec; i++) {
      const s = this.sim.s;
      if ((s.depot.kohle || 0) < Math.min(60, this.sim.cap) && this.t < 5400) { this.sim.shovel(); this.sim.shovel(); }
      if (this.t % 7 === 0 && this.t < 3600) this.sim.turnValve();
      this.sim.run(1);
      if (this.t % 20 === 0) for (const f of [...s.finds]) this.sim.collect(f.id);
      for (const b of this.sim.machines) { let q = this.stat.get(b.id); if (!q) this.stat.set(b.id, q = { run: 0, full: 0, dry: 0, miss: {} }); for (const k of ['run', 'full', 'dry']) q[k] *= 0.96; for (const k in q.miss) q.miss[k] *= 0.96; if (b.state === RUN) q.run += 0.04; else if (b.state === FULL) q.full += 0.04; else if (b.state === MISSING) q.miss[b.miss] = (q.miss[b.miss] || 0) + 0.04; else q.dry += 0.04; if (b.state === RUN && b.use && b.P < 0.85) q.dry += 0.02; }
      this.sim.events.length = 0;
    }
  }
  bought() { const g = this.t - this.lastBuy; if (g > 120) this.gaps.push([Math.round(g), hm(this.t)]); this.lastBuy = this.t; }

  // ── Bauen ──
  build(t, x, z, d = 0, opt = {}) {
    if (this.sim.s.money < this.sim.cost(t)) return null;
    const r = this.sim.build(t, x, z, d, opt);
    if (r.b && t === 'lager') r.b.keep = false;
    if (r.b) { this.spend(t === 'band' ? 1 : 4); this.bought(); }
    return r.b || null;
  }
  belt(path) {
    const end = path[path.length - 1]; if (Object.values(PLAN).some(p => p.lager.some(([x, z]) => x === end[0] && z === end[1])) && this.sim.at(...end)?.t !== 'lager') return false;
    const cells = [];
    path.forEach(([x, z], i) => { if (!i) return cells.push([x, z]); let [a, b] = path[i - 1]; while (a !== x || b !== z) { a += Math.sign(x - a); b += Math.sign(z - b); cells.push([a, b]); } });
    const r = this.sim.applyBelt(this.sim.planBelt(cells));
    if (r.ok) this.spend(5);
    return r.ok;
  }
  pipeTo(b) { // Rohr vom Gebäude zum nächsten Rohr des Hauptnetzes
    const S = this.sim, near = (o, x, z) => x >= o.x - 1 && x <= o.x + o.size && z >= o.z - 1 && z <= o.z + o.size;
    const nets = S.nets.filter(n => n !== b.net && (n.boilers.length || n.pumps.length)); if (!nets.length) return;
    let best = null;
    for (const n of nets) for (const p of [...n.pipes.map(uncell), ...[...n.boilers, ...n.pumps].map(q => [q.x - 1, q.z, q])]) { const d = Math.abs(p[0] - b.x + 1) + Math.abs(p[1] - b.z); if (!best || d < best[0]) best = [d, p]; }
    if (!best) return;
    const open = (x, z) => { const a = D.areaAt(x, z); return a && S.s.areas.includes(a.id); };
    let [x, z] = open(b.x - 1, b.z) ? [b.x - 1, b.z] : [b.x + b.size, b.z]; const path = [[x, z]], [tx, tz] = best[1];
    while (x !== tx) { x += Math.sign(tx - x); path.push([x, z]); } while (z !== tz) { z += Math.sign(tz - z); path.push([x, z]); }
    const plan = S.planPipe(path); if (plan.error) return;
    if (S.applyPipe(plan).ok !== false) this.spend(3);
  }
  // Freier Platz an einem Lager für eine Maschine dieser Größe
  slot(size, only) {
    const S = this.sim;
    for (const a of only ? [only] : S.s.areas) for (const [lx, lz] of PLAN[a].lager) {
      const L = S.at(lx, lz), spots = [[lx + 3, lz, 1], [lx - 1 - size, lz, 3], [lx, lz + 3, 2], [lx, lz - 1 - size, 0]];
      for (const [x, z, d] of spots) {
        let free = true; for (let i = 0; i < size && free; i++) for (let k = 0; k < size && free; k++) { const q = D.areaAt(x + i, z + k); if (!q || !S.s.areas.includes(q.id) || S.at(x + i, z + k) || D.depositAt(x + i, z + k) || BIG.some(([p, q, n]) => size < n && x + i >= p && x + i < p + n && z + k >= q && z + k < q + n) || this.taken(x + i, z + k)) free = false; }
        const arms = d === 1 ? [[lx + 2, lz], [lx + 2, lz + 1]] : d === 3 ? [[lx - 1, lz], [lx - 1, lz + 1]] : d === 2 ? [[lx, lz + 2], [lx + 1, lz + 2]] : [[lx, lz - 1], [lx + 1, lz - 1]];
        if (!free || arms.some(([p, q]) => S.at(p, q) || this.taken(p, q))) continue;
        return { x, z, d, arms, lager: L, at: [lx, lz] };
      }
    }
    return null;
  }
  taken(x, z) { return (this.keep ||= new Set(Object.values(PLAN).flatMap(p => [...p.lager.flatMap(([a, b]) => [[a, b], [a + 1, b], [a, b + 1], [a + 1, b + 1]]), ...(p.belts || []).flatMap(path => { const o = []; path.forEach(([x, z], i) => { let [a, b] = i ? path[i - 1] : [x, z]; o.push([a, b]); while (a !== x || b !== z) { a += Math.sign(x - a); b += Math.sign(z - b); o.push([a, b]); } }); return o; })]).map(String))).has(x + ',' + z) && this.sim.has('f3'); }
  // Maschine mit Armen ans Lager stellen
  place(t, recipe) {
    const S = this.sim, def = MACHINES[t], s = this.slot(def.size, def.only || (def.kind === 'boiler' || t === 'kran' || t === 'saege' ? 0 : 0)); if (!s || !S.available(t)) return null;
    const need = S.cost(t) + (s.lager ? 0 : S.cost('lager')) + 2 * S.cost('arm') + 60; if (S.s.money < need) return null;
    if (!s.lager && !this.build('lager', ...s.at)) return null;
    const b = this.build(t, s.x, s.z, 0, { r: recipe }); if (!b) return null;
    if (def.kind !== 'miner' && def.kind !== 'crane') this.build('arm', ...s.arms[0], s.d);
    if (def.kind !== 'boiler') this.build('arm', ...s.arms[1], (s.d + 2) % 4);
    if (def.steam || def.kind === 'boiler') this.pipeTo(b);
    if (!this.seen?.has(t)) { (this.seen ||= new Set()).add(t); this.mark('Erste Maschine: ' + def.name); }
    return b;
  }
  room(t) { const def = MACHINES[t]; return this.slot(def.size, def.only || 0); }

  // ── Anfang wie im Tutorial ──
  start() {
    const S = this.sim; this.spend(8);
    for (let i = 0; i < 5; i++) { S.stamp(); this.spend(1); }
    this.spend(4); S.sellDepot('kupferblech', 99); this.spend(3); S.upgradeHand('h_presse'); this.mark('Erste Aufwertung: Handpresse'); this.bought();
    this.spend(2); while ((S.s.depot.kupfer || 0) >= 1) { S.stamp(); this.spend(1); } S.sellDepot('kupferblech', 99);
    this.build('schaufel', 3, 3); this.mark('Erstes Schaufelwerk'); this.belt([[5, 4], [5, 8], [15, 8], [16, 8], [16, 7]]); this.mark('Kohle läuft über das Band');
    const until = (cond, fn) => { let g = 0; while (!cond() && g++ < 3000) { if ((S.s.depot.kohle || 0) >= 60 || S.s.areas.length === 1 && S.s.research.includes('a1') && S.s.depot.kohle > 40) S.sellDepot('kohle', S.s.depot.kohle - 42); fn?.(); this.spend(1); } };
    const cash = n => until(() => S.s.money >= n);
    cash(S.cost('schaufel') + 4); this.build('schaufel', 3, 9); this.belt([[5, 10], [5, 9], [5, 8]]);
    cash(S.cost('ofen')); S.erase([[9, 8], [10, 8]]); this.build('ofen', 9, 8); this.mark('Schmelzofen steht');
    cash(60); this.tryResearch('a1');
    for (const [k, l] of [['schaufel', 2], ['ofen', 2], ['schaufel', 2]]) { const b = [...S.b.values()].find(q => q.t === k && q.l < l && (k !== 'schaufel' || q.r === 'kupfererz')); if (b) { cash(S.upgradeCost(b).money); S.upgrade(b.id); this.spend(2); this.bought(); this.mark(`${b.def.name} auf Stufe ${b.l}`); } }
    const want = ['a1', 'a2', 'f1', 'f2', 'd1', 'f3'];
    for (const id of want) { if (S.has(id)) continue; const r = RESEARCH[id]; until(() => S.researchState(id) === 'ready', () => { const nb = r.g.kupferblech || 0; if ((S.s.depot.kupferblech || 0) < nb && (S.s.depot.kupfer || 0) >= 1 + (r.g.kupfer || 0)) S.stamp(); if ((S.s.depot.kupferblech || 0) > nb + 6) S.sellDepot('kupferblech', S.s.depot.kupferblech - nb); this.cheapUp(id); }); this.tryResearch(id); }
    // Mit dem Lager wird umgebaut. Abriss gibt alles zurück
    cash(S.cost('lager') + 300); S.erase([...S.b.values()].filter(b => b.t === 'band' || b.t === 'ofen' || b.t === 'schaufel').map(b => [b.x, b.z])); this.spend(20);
    this.build('lager', 9, 6); for (const p of PLAN.alt.belts) this.belt(p);
    this.miners('alt'); this.place('ofen', 'kupfer'); this.mark('Umbau auf Lager und Greifarme'); this.shop();
  }
  cheapUp() { // im Anfang: was sich in vier Minuten bezahlt macht
    const S = this.sim, b = S.machines.filter(q => q.l < 4 && (q.t !== 'schaufel' || q.r === 'kupfererz' || q.l < 2)).sort((p, q) => S.upgradeCost(p).money - S.upgradeCost(q).money)[0], c = b && S.upgradeCost(b);
    if (c && !c.gears && S.s.money >= c.money && c.money < S.rate * 200) { S.upgrade(b.id); this.spend(2); this.bought(); }
  }
  tryResearch(id) { if (!this.sim.doResearch(id)) return false; this.spend(3); this.bought(); this.mark('Forschung: ' + RESEARCH[id].name); return true; }
  miners(a) {
    const P = PLAN[a], S = this.sim; if (!P.miner) return;
    P.miner.forEach(([x, z], i) => { const t = P.big ? 'foerderturm' : 'schaufel'; if (!S.at(x, z) && S.available(t) && this.wantOre(P.ore[i])) { const b = this.build(t, x, z); if (b && MACHINES[t].steam) this.pipeTo(b); } });
  }
  wantOre(g) { return g !== 'golderz' || this.sim.has('c9'); }
  shop() { // Arme vom Lager auf die Rampe. Ohne Filter verkaufen sie den wertvollsten Überschuss
    const S = this.sim; for (const [x, z] of [[16, 5], [17, 5]]) if (S.at(16, 3)?.t === 'lager' || this.build('lager', 16, 3)) if (!S.at(x, z)) this.build('arm', x, z, 2);
  }
  filters() {
    const S = this.sim, keep = this.wants(), l = Object.keys(S.s.depot).filter(g => (S.s.depot[g] || 0) > Math.min(S.cap * 0.55, (keep[g] || 0) + 25)).sort((a, b) => GOODS[b].v - GOODS[a].v);
    if (l[0] && this.t % 60 < 10) for (const g of l) if ((S.s.depot[g] || 0) > S.cap * 0.8) S.sellDepot(g, S.s.depot[g] - S.cap * 0.55);
  }

  // ── Laufender Betrieb ──
  wants() { // Waren, die für Forschung, Große Maschine und Aufträge liegen bleiben
    const S = this.sim, w = {}, add = (g, n) => { w[g] = Math.max(w[g] || 0, n); };
    for (const id of D.RESEARCH_IDS) if (['open', 'ready'].includes(S.researchState(id))) for (const [g, n] of Object.entries(RESEARCH[id].g)) add(g, n);
    if (S.s.areas.includes('guss')) for (const [g, n] of Object.entries(S.grandWant())) add(g, n - (S.s.grand.have[g] || 0));
    return w;
  }
  makers(g) { return this.sim.machines.filter(b => b.rec?.out === g); }
  typeFor(g) { const S = this.sim; for (const t of D.MACHINE_IDS) { const def = MACHINES[t]; if (def.recipes?.some(k => RECIPES[k].out === g && S.recipeOpen(k)) && S.available(t)) return [t, def.recipes.find(k => RECIPES[k].out === g)]; if (def.picks?.includes(g) && S.available(t) && (g !== 'flachs' || S.has('e5'))) return [t, g]; } return null; }
  // Verbessere die Versorgung mit einer Ware: Engpass suchen und dort ausbauen
  improve(g, depth = 0, seen = new Set()) {
    if (depth > 7 || seen.has(g)) return null; seen.add(g);
    const S = this.sim, list = this.makers(g);
    if (!list.length) {
      if (GOODS[g].t === 'roh' && !['holz', 'flachs'].includes(g)) return this.mineFor(g);
      const t = this.typeFor(g); if (!t) return null;
      return this.room(t[0]) ? { cost: S.cost(t[0]) + 200, go: () => this.place(...t), what: 'Neu: ' + MACHINES[t[0]].name + ' (' + GOODS[g].name + ')', key: 'n' + t[0] } : this.switchTo(t) || this.makeRoom(t);
    }
    // Woran hängt es?
    const miss = {}; let dry = 0, run = 0; for (const b of list) { const q = this.stat.get(b.id); if (!q) continue; dry += q.dry; run += q.run; for (const k in q.miss) miss[k] = (miss[k] || 0) + q.miss[k]; }
    if (dry > list.length * 0.25) { const s = this.steam(); if (s) return s; }
    const worst = Object.entries(miss).sort((a, b) => b[1] - a[1])[0];
    if (worst && worst[1] > list.length * 0.3 && (S.s.depot[worst[0]] || 0) < 20 + S.reserve(worst[0])) return this.improve(worst[0], depth + 1, seen);
    return this.grow(list, g);
  }
  grow(list, g) {
    const S = this.sim, up = list.map(b => [b, S.upgradeCost(b)]).filter(([, c]) => c && c.gears <= S.s.gears).sort((a, b) => a[1].money - b[1].money)[0];
    const raw = GOODS[g].t === 'roh' && !['holz', 'flachs'].includes(g), t = raw ? null : this.typeFor(g), more = raw ? this.mineFor(g) : t && list.length < (this.finals().slice(0, 3).includes(g) ? 3 : 7) && this.room(t[0]) ? { cost: S.cost(t[0]) + 200, go: () => this.place(...t), what: 'Noch einmal: ' + MACHINES[t[0]].name, key: 'n' + t[0] } : t && list.length < 7 && !this.finals().slice(0, 3).includes(g) ? this.makeRoom(t) : null;
    if (up && (!more || up[1].money < more.cost * 2)) return { cost: up[1].money, go: () => { if (S.upgrade(up[0].id)) { this.spend(2); this.bought(); return true; } }, what: `${up[0].def.name} auf Stufe ${up[0].l + 1}`, key: up[0].id };
    return more;
  }
  mineFor(g) {
    const S = this.sim;
    for (const a of S.s.areas) { const P = PLAN[a]; if (!P.miner) continue;
      if (P.small && !S.available('foerderturm')) { for (let i = 0; i < P.small.length; i++) if (P.smallOre[i] === g && !S.at(...P.small[i])) return { cost: S.cost('schaufel'), go: () => this.build('schaufel', ...P.small[i]), what: 'Schaufelwerk ' + GOODS[g].name, key: 'm' + g }; continue; }
      // Förderturm ersetzt die Schaufelwerke an derselben Stelle
      if (P.small) { for (let i = 0; i < P.miner.length; i++) { const [x, z] = P.miner[i]; if (P.ore[i] !== g || S.at(x, z)?.t === 'foerderturm' || S.at(x + 1, z + 2)?.t === 'foerderturm') continue; return { cost: S.cost('foerderturm'), go: () => { const old = new Set(); for (let k = 0; k < 9; k++) { const q = S.at(x + k % 3, z + (k / 3 | 0)); if (q?.t === 'schaufel') old.add(q); } for (const q of old) S.remove(q.id); const b = this.build('foerderturm', x, z); if (b) { this.pipeTo(b); if (!this.tower) { this.tower = 1; this.mark('Erste Maschine: Förderturm'); } return true; } }, what: 'Förderturm ' + GOODS[g].name, key: 'm' + g }; } continue; }
      for (let i = 0; i < P.miner.length; i++) if (P.ore[i] === g && !S.at(...P.miner[i])) { const t = P.big ? 'foerderturm' : 'schaufel'; if (S.available(t)) return { cost: S.cost(t), go: () => { const b = this.build(t, ...P.miner[i]); if (b) { if (b.def.steam) this.pipeTo(b); return true; } }, what: 'Förderung ' + GOODS[g].name, key: 'm' + g }; } }
    return null;
  }
  steam() {
    const S = this.sim, net = S.nets.filter(n => n.boilers.length).sort((a, b) => b.boilers.length - a.boilers.length)[0];
    if (!net) return this.room('kessel') ? { cost: S.cost('kessel') + S.cost('pumpe') + 200, go: () => { const k = this.place('kessel'); return k && this.pump(k); }, what: 'Kessel und Pumpe', key: 'kessel' } : null;
    if (net.water < 0.99 || !net.pumps.length) { const p = net.pumps.map(b => [b, S.upgradeCost(b)]).filter(([, c]) => c && c.gears <= S.s.gears).sort((a, b) => a[1].money - b[1].money)[0]; return p ? { cost: p[1].money, go: () => { if (S.upgrade(p[0].id)) { this.spend(2); this.bought(); return true; } }, what: 'Pumpe ausbauen', key: 'pu' } : { cost: S.cost('pumpe'), go: () => this.pump(net.boilers[0]), what: 'Noch eine Pumpe', key: 'pn' }; }
    if (net.boilers.some(b => b.state === MISSING)) return this.grow(this.makers('kohle'), 'kohle');
    const k = net.boilers.map(b => [b, S.upgradeCost(b)]).filter(([, c]) => c && c.gears <= S.s.gears).sort((a, b) => a[1].money - b[1].money)[0];
    if (k && (k[1].money < S.cost('kessel') * 3 || net.boilers.length > 4)) return { cost: k[1].money, go: () => { if (S.upgrade(k[0].id)) { this.spend(2); this.bought(); return true; } }, what: 'Kessel ausbauen', key: 'ku' };
    return this.room('kessel') ? { cost: S.cost('kessel') + 200, go: () => this.place('kessel'), what: 'Noch ein Kessel', key: 'kn' } : k ? { cost: k[1].money, go: () => S.upgrade(k[0].id), what: 'Kessel ausbauen', key: 'ku' } : null;
  }
  pump(k) { // irgendein freies Feld, das keinen Platz wegnimmt
    const S = this.sim; for (const [x, z] of [[18, 14], [18, 8], [6, 14], [8, 14], [18, 10], [0, 14], [2, 14], [0, 0], [2, 0], [4, 0], [38, 7], [38, 0], [30, 7]]) if (!S.check('pumpe', x, z)) { const b = this.build('pumpe', x, z); if (b) this.pipeTo(b); return b; }
    return null;
  }
  // Kein Platz mehr: die wertloseste doppelte Maschine weicht
  switchTo(t) { // kein Platz: eine gleiche Maschine stellt auf das neue Rezept um
    const S = this.sim, w = this.wants(), k = t[1]; const out = r => RECIPES[r]?.out || r;
    const b = S.machines.filter(q => q.t === t[0] && q.r !== k).sort((p, q) => (S.s.depot[out(q.r)] || 0) / ((w[q.r] || 1) + 50) - (S.s.depot[out(p.r)] || 0) / ((w[p.r] || 1) + 50))[0];
    if (!b || this.t - (this.lastSwitch || -999) < 240) return null;
    return { cost: 0, what: `${b.def.name}: ${GOODS[b.r].name} zu ${GOODS[k].name}`, key: 's' + t[0], go: () => { this.lastSwitch = this.t; S.setRecipe(b.id, k); this.stat.delete(b.id); this.spend(3); return true; } };
  }
  makeRoom(t) {
    const S = this.sim, def = MACHINES[t[0]]; if (this.t - (this.lastRoom || -999) < 120) return null;
    const weak = S.machines.filter(b => b.def.kind === 'maker' && b.size >= def.size && this.makers(b.rec?.out).length > 1).map(b => [b, (this.stat.get(b.id)?.run || 0) * D.LEVEL_SPEED[b.l] / Math.max(...this.makers(b.rec.out).map(q => D.LEVEL_SPEED[q.l]))]).sort((a, b) => a[1] - b[1])[0];
    if (!weak) return null;
    return { cost: S.cost(t[0]) + 200, what: weak[0].def.name + ' weicht für ' + def.name, key: 'r' + t[0], go: () => { this.lastRoom = this.t; const b = weak[0]; S.erase([[b.x, b.z], ...S.arms.filter(q => { const dx = q.x < b.x ? b.x - q.x : q.x - b.x - b.size + 1, dz = q.z < b.z ? b.z - q.z : q.z - b.z - b.size + 1; return Math.max(dx, dz) === 1; }).map(q => [q.x, q.z])]); this.spend(4); return this.place(...t); } };
  }
  finals() { // verkäufliche Spitzenwaren, beste Wertschöpfung zuerst
    const S = this.sim; return Object.keys(RECIPES).filter(k => S.recipeOpen(k) && this.typeFor(k) && S.goodOpen(k)).sort((a, b) => this.worth(b) - this.worth(a));
  }
  worth(k) { const r = RECIPES[k]; return (GOODS[k].v * r.n - Object.entries(r.in).reduce((v, [g, n]) => v + GOODS[g].v * n, 0)) / r.t; }
  goals() {
    const S = this.sim, f = this.finals(), w = this.wants(), low = Object.keys(w).filter(g => (S.s.depot[g] || 0) < w[g] && (RECIPES[g] ? this.typeFor(g) : true)).sort((a, b) => GOODS[a].v - GOODS[b].v);
    const missing = low.filter(g => !this.makers(g).length);
    const g = f.filter(k => (S.s.depot[k] || 0) < S.cap * 0.6);
    return [...missing, ...g.slice(0, 2), ...low.slice(0, 4)];
  }
  step() {
    const S = this.sim, s = S.s; this.filters(); this.shop();
    if (this.t % 30 < 6) { if (s.big && Object.entries(s.big.g).every(([g, n]) => (s.depot[g] || 0) + (s.big.have[g] || 0) >= n)) { S.deliverBig(); this.big = (this.big || 0) + 1; } for (const o of [...s.orders]) if ((s.depot[o.g] || 0) >= o.n - o.have) S.deliverOrder(o.id); for (const p in s.story) { const o = S.storyOf(p); if (o?.open && Object.entries(o.part.g).every(([g, n]) => (s.depot[g] || 0) + (o.have[g] || 0) >= n)) { const r = S.deliverStory(p); if (r?.done) { this.stories = (this.stories || 0) + 1; this.spend(3); } } } }
    if (s.areas.includes('guss')) { const r = S.deliverGrand(); if (r?.done) this.mark('Große Maschine: ' + D.GRAND_STAGES[s.grand.stage - 1].name); }
    for (const h in s.plans) if (S.buildHelper(h)) { if (!this.help) { this.help = 1; this.mark('Erster Helfer: ' + D.HELPERS[h].name); } const only = D.HELPERS[h].only, b = S.machines.filter(q => !q.h && (!only || only.includes(q.t)) && (q.def.kind === 'maker' || only)).sort((p, q) => q.l * (GOODS[q.rec?.out]?.v || 1) - p.l * (GOODS[p.rec?.out]?.v || 1))[0]; if (b && !S.helperAt(h)) S.assign(b.id, h); }
    if (s.areas.includes('guss') && S.count('lager') < 8 && s.money > S.cost('lager') * 12) for (const a of s.areas) for (const p of PLAN[a].lager) if (!S.at(...p) && s.money > S.cost('lager') * 12) this.build('lager', ...p);
    // Bereich öffnen, sobald bezahlbar
    const a = S.nextArea();
    if (a && s.money >= S.areaCost(a.id)) { S.openArea(a.id); this.mark('Bereich offen: ' + a.name); this.bought(); this.spend(10); if (PLAN[a.id].belts) for (const p of PLAN[a.id].belts) this.belt(p); if (PLAN[a.id].belts) for (const p of PLAN[a.id].lager.slice(0, 2)) this.build('lager', ...p); return; }
    for (const q of s.areas) for (const p of PLAN[q].belts || []) if (S.at(...p[0])?.t !== 'band' && s.money > 60) this.belt(p);
    // Forschung: günstige sofort, Freischaltungen zuerst
    const res = D.RESEARCH_IDS.filter(id => S.researchState(id) === 'ready').sort((p, q) => S.researchCost(p) / (RESEARCH[p].fx.unlock ? 4 : 1) - S.researchCost(q) / (RESEARCH[q].fx.unlock ? 4 : 1));
    if (res.length) { this.tryResearch(res[0]); return; }
    if (PLAN.mine.belts && s.areas.includes('mine')) for (const p of PLAN.mine.lager) if (!S.at(...p) && s.money > S.cost('lager') * 2) this.build('lager', ...p);
    // Die günstigste offene Forschung vormerken, damit ihre Waren liegen bleiben
    const pin = D.RESEARCH_IDS.filter(id => S.researchState(id) === 'open' && S.researchCost(id) < Math.max(s.money, S.rate * 900) && Object.keys(RESEARCH[id].g).every(g => this.makers(g).length)).sort((p, q) => S.researchCost(p) / (RESEARCH[p].fx.unlock ? 4 : 1) - S.researchCost(q) / (RESEARCH[q].fx.unlock ? 4 : 1))[0];
    if (pin && s.pin !== pin) S.pin(pin);
    // Engpässe
    const saving = a && s.money > S.areaCost(a.id) * 0.35 && (S.areaCost(a.id) - s.money) / Math.max(1, S.rate) < 420;
    const idle = D.RESEARCH_IDS.filter(id => S.researchState(id) === 'open' && Object.entries(RESEARCH[id].g).every(([g, n]) => (s.depot[g] || 0) >= n)).map(id => S.researchCost(id)).sort((p, q) => p - q)[0];
    let done = 0; const tried = new Set();
    for (const g of this.goals()) {
      const o = this.improve(g); if (!o || tried.has(o.key)) continue; tried.add(o.key);
      if (s.money < o.cost) continue;
      if (saving && o.cost > S.rate * 40) continue;
      if (idle && s.money - o.cost < idle && o.cost > S.rate * 60 && o.cost > s.money * 0.02 && (idle - s.money) / Math.max(1, S.rate) < 240) continue;
      if (o.go()) { this.log2?.(hm(this.t), o.what); done++; if (done >= 2) break; }
    }
    if (!done) this.spend(4);
  }
  run(until, max = 12 * 3600) { if (!this.sim.has('f3')) this.start(); let last = 0; while (this.t < max && !until(this)) { this.step(); this.spend(2); if (this.t - last > 1800) { last = this.t; this.mark(`Zwischenstand, ${this.sim.machines.length} Maschinen, Umsatz ${num(this.sim.s.earned)}`); } } }
}

if (process.argv[1]?.endsWith('balance.mjs')) {
  const zahl = (n, d) => argv.includes(n) ? Number(argv[argv.indexOf(n) + 1]) : d;
  const sim = newGame(zahl('--start', 7)), bot = new Bot(sim, still ? undefined : console.log); if (argv.includes('--viel')) bot.log2 = (...a) => console.log('   ', ...a);
  const max = zahl('--max', argv.includes('--ende') ? 12 : 8) * 3600, ende = argv.includes('--ende'), enough = 5; let fail = 0;
  const check = (ok, text) => { console.log(ok ? 'ok     ' : 'FEHLER ', text); if (!ok) fail = 1; };
  bot.run(() => sim.patentGain() >= enough, max); const first = bot.t, gaps = [...bot.gaps].sort((a, b) => b[0] - a[0]);
  bot.mark(`${sim.patentGain()} Patente möglich`);
  console.log('Längste Pausen ohne Kauf:', gaps.slice(0, 8).map(([g, t]) => `${g} s vor ${t}`).join(', '));
  check(bot.marks[0][0] < 60, `erste Aufwertung nach ${bot.marks[0][0]} s`);
  check(sim.patentGain() >= enough && first > 3 * 3600 && first < 6 * 3600, `erstes sinnvolles Patent nach ${hm(first)}, ohne eine Sekunde Leerlauf gespielt`);
  check(gaps[0][0] < 600, `längste Durststrecke ${gaps[0][0]} s`);
  if (argv.includes('--patent')) { // Neustart mit Patenten: Der zweite Anlauf muss deutlich schneller sein
    const earned = sim.s.earned, took = sim.s.playTime; sim.prestige(); for (const k of ['kapital', 'norm', 'marke', 'norm']) sim.buyPatent(k);
    const again = new Bot(sim, still ? undefined : console.log), t0 = sim.s.playTime; again.run(() => sim.s.earned >= earned, t0 + max); const dt = sim.s.playTime - t0;
    check(sim.s.earned >= earned && dt < took * 0.8, `zweiter Anlauf bis zum selben Umsatz: ${hm(dt)} statt ${hm(took)}`);
  }
  if (ende) { bot.run(() => sim.s.grand.stage >= 6, max); check(sim.s.grand.stage >= 6, `Große Maschine läuft nach ${hm(bot.t)}, ohne ein einziges Patent`); }
  process.exit(fail);
}
