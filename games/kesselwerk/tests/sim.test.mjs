// ── Kesselwerk: Tests der Simulation ─────────────────────────────────────────
//   node --test games/kesselwerk/tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, newGame, freshState, RUN, NO_STEAM, MISSING, NO_WATER, cell } from '../sim.js';
import * as D from '../data.js';
import { PEOPLE, SMALL } from '../story.js';

const rich = (areas = ['alt']) => { const s = newGame(7); s.s.money = 1e12; s.s.gears = 999; s.s.areas = [...areas]; s.s.research = [...D.RESEARCH_IDS]; s.changed(); return s; };
const lay = (s, path) => { const r = s.applyBelt(s.planBelt(path)); assert.ok(!r.error, r.error); };
const line = (x0, z0, x1, z1) => { const o = [[x0, z0]]; while (x0 !== x1 || z0 !== z1) { if (x0 !== x1) x0 += Math.sign(x1 - x0); else z0 += Math.sign(z1 - z0); o.push([x0, z0]); } return o; };
const ALL = D.AREAS.map(a => a.id);

test('Umfang der Spieldaten', () => {
  assert.equal(D.AREAS.length, 5); assert.equal(D.MACHINE_IDS.length, 20); assert.equal(D.GOOD_IDS.length, 40);
  assert.equal(D.RESEARCH_IDS.length, 60); assert.equal(D.HELPER_IDS.length, 18); assert.equal(D.ACHIEVEMENTS.length, 60); assert.equal(Object.keys(PEOPLE).length, 6);
});
test('Jede Ware lässt sich herstellen, jedes Rezept lohnt sich', () => {
  const raw = new Set([...D.DEPOSITS.map(d => d.good), ...D.MACHINES.kran.picks]);
  const got = new Set(raw);
  for (let i = 0; i < 10; i++) for (const r of Object.values(D.RECIPES)) if (Object.keys(r.in).every(g => got.has(g))) got.add(r.out);
  assert.deepEqual(D.GOOD_IDS.filter(g => !got.has(g)), []);
  const used = new Set(D.MACHINE_IDS.flatMap(m => D.MACHINES[m].recipes || []));
  assert.deepEqual(Object.keys(D.RECIPES).filter(r => !used.has(r)), []);
  for (const [k, r] of Object.entries(D.RECIPES)) assert.ok(D.GOODS[r.out].v * r.n > Object.entries(r.in).reduce((s, [g, n]) => s + D.GOODS[g].v * n, 0), k);
});
test('Forschung hat keine Sackgassen: jede Ware ist vorher herstellbar', () => {
  const areas = [], done = new Set(), goods = new Set();
  const can = () => {
    for (let i = 0; i < 12; i++) for (const m of D.MACHINE_IDS) {
      const d = D.MACHINES[m];
      if (!areas.includes(d.area) || (d.need && !done.has(d.need))) continue;
      if (d.kind === 'miner') for (const p of D.DEPOSITS) if (areas.includes(p.area) && (p.good !== 'golderz' || m === 'foerderturm')) goods.add(p.good);
      if (d.kind === 'crane') { goods.add('holz'); if (done.has('e5')) goods.add('flachs'); }
      for (const k of d.recipes || []) { const r = D.RECIPES[k]; if ((!r.need || done.has(r.need)) && Object.keys(r.in).every(g => goods.has(g))) goods.add(r.out); }
    }
  };
  for (const a of D.AREAS) {
    areas.push(a.id);
    for (let i = 0; i < 40; i++) { can(); for (const id of D.RESEARCH_IDS) { const r = D.RESEARCH[id]; if (areas.includes(r.a) && r.req.every(q => done.has(q)) && Object.keys(r.g).every(g => goods.has(g))) done.add(id); } }
    assert.deepEqual(D.RESEARCH_IDS.filter(id => D.RESEARCH[id].a === a.id && !done.has(id)), [], 'offen in ' + a.name);
  }
  assert.equal(goods.size, 40);
  for (const st of D.GRAND_STAGES) for (const g in st.g) assert.ok(goods.has(g));
  for (const p in PEOPLE) assert.ok(SMALL[p].length >= 3);
});

test('Schaufelwerk, Band und Rampe verdienen Geld', () => {
  const s = newGame(3);
  s.s.money = 100;
  assert.ok(s.build('schaufel', 3, 5, 0).b);
  lay(s, line(5, 6, 15, 6));
  const before = s.s.money;
  s.run(60);
  assert.ok(s.s.money > before + 15, String(s.s.money - before));
  assert.ok(s.rate > 0.2); // jedes dritte Stück wandert erst in den Bestand
});
test('Gleicher Start, gleiche Befehle, gleiches Ergebnis', () => {
  const play = () => { const s = newGame(42); s.s.money = 5000; s.build('schaufel', 3, 5); s.build('schaufel', 3, 9); s.build('ofen', 8, 7); lay(s, line(5, 6, 7, 7)); lay(s, line(5, 10, 7, 8)); lay(s, line(10, 7, 15, 7)); s.run(300); return JSON.stringify(s.save()); };
  assert.equal(play(), play());
});
test('Speichern und Laden mitten im Betrieb verändert nichts', () => {
  const s = newGame(5);
  s.s.money = 1000; s.build('schaufel', 3, 5); lay(s, line(5, 6, 15, 6)); s.run(23);
  const t = new Sim(JSON.parse(JSON.stringify(s.save())));
  s.run(100); t.run(100);
  assert.ok(Math.abs(s.s.money - t.s.money) <= 2, `${s.s.money} gegen ${t.s.money}`);
  assert.equal(s.b.size, t.b.size);
});
test('Schmelzofen braucht beides, zeigt was fehlt', () => {
  const s = rich();
  const { b } = s.build('ofen', 8, 7);
  s.run(1);
  assert.equal(b.state, MISSING); assert.equal(b.miss, 'kupfererz');
  b.inv = { kupfererz: 2 }; s.run(1); assert.equal(b.miss, 'kohle');
  b.inv.kohle = 1; s.run(10); assert.ok(b.out >= 1); assert.equal(b.og, 'kupfer');
});
test('Dampf: Ventil, Kessel, Wasser, Überlast drosselt nur', () => {
  const s = rich();
  s.s.research = []; s.changed();
  const p = s.build('presse', 9, 5).b;
  p.inv = { kupfer: 500 };
  s.run(2); assert.equal(p.state, NO_STEAM);
  s.applyPipe(s.planPipe(line(9, 3, 9, 4)));
  s.turnValve(); s.run(4);
  assert.equal(p.state, RUN); assert.ok(p.out > 0);
  p.out = 0; s.run(25); assert.equal(p.state, NO_STEAM);
  const k = s.build('kessel', 11, 5).b;
  k.inv = { kohle: 500 }; s.run(2); assert.equal(k.state, NO_WATER);
  s.build('pumpe', 13, 5); p.inv.kupfer = 500; p.out = 0; s.run(2);
  assert.equal(k.state, RUN); assert.equal(p.state, RUN);
  const more = [];
  for (let i = 0; i < 9; i++) { const q = s.build('presse', 1 + (i % 9) * 2, i < 9 ? 14 : 12).b; q.inv = { kupfer: 1e6 }; more.push(q); }
  s.applyPipe(s.planPipe([...line(9, 5, 9, 13)]));
  p.inv.kupfer = 1e6;
  for (const q of [...more, p]) q.def = { ...q.def };
  for (let i = 0; i < 30; i++) { s.run(1); for (const q of [...more, p]) q.out = 0; }
  assert.ok(p.net.P < 0.75 && p.net.P > 0.4, 'Druck ' + p.net.P);
  assert.equal(p.state, RUN); assert.equal(s.count('presse'), 10);
});
test('Weiche teilt gerecht, Filter sortiert, Kreuzung kreuzt', () => {
  const s = rich();
  lay(s, line(6, 6, 12, 6));
  lay(s, line(9, 4, 9, 9));
  assert.equal(s.at(9, 6).t, 'kreuzung');
  const a = s.at(6, 6), sold = {};
  const w = s.build('weiche', 13, 6, 1).b;
  s.build('rampe', 14, 6); s.build('rampe', 12, 7); s.build('rampe', 13, 4);
  const sell = s.sell.bind(s);
  s.sell = (g, n, auto, b) => { sold[b.id] ||= {}; sold[b.id][g] = (sold[b.id][g] || 0) + 1; return sell(g, n, auto, b); };
  for (let i = 0; i < 600; i++) { if (s.can(a, 'kohle', 1)) s.give(a, i % 2 ? 'kohle' : 'kupfer', 1); s.tick(); }
  const n = Object.values(sold).map(o => (o.kohle || 0) + (o.kupfer || 0));
  assert.equal(n.length, 3); assert.ok(Math.max(...n) - Math.min(...n) < 4, n.join());
  for (const k in sold) delete sold[k];
  s.setFilter(w.id, 'kohle'); s.run(8); for (const k in sold) delete sold[k];
  for (let i = 0; i < 600; i++) { if (s.can(a, 'kohle', 1)) s.give(a, i % 2 ? 'kohle' : 'kupfer', 1); s.tick(); }
  const front = sold[s.at(14, 6).id], side = sold[s.at(13, 7).id];
  assert.ok(front.kohle > 10 && !front.kupfer && side.kupfer > 5 && !side.kohle);
});
test('Greifarm versorgt eine Maschine aus dem Lager und räumt sie ab', () => {
  const s = rich();
  s.build('lager', 6, 6);
  const o = s.build('ofen', 9, 6).b;
  s.build('arm', 8, 6, 1); s.build('arm', 8, 7, 3);
  s.s.depot = { kupfererz: 100, kohle: 100 };
  s.run(120);
  assert.ok(s.s.depot.kupfer > 10, String(s.s.depot.kupfer)); assert.equal(o.r, 'kupfer');
});
test('Alle 40 Waren entstehen in laufenden Produktionsketten', () => {
  const s = rich(ALL);
  s.s.money = 1e15; s.s.made = {}; s.kinds.clear();
  // Je Rezept eine Maschine an einem Lager: Arm hinein, Arm heraus. Kessel und Pumpen hängen am selben Netz
  const jobs = [];
  for (const m of D.MACHINE_IDS) for (const r of D.MACHINES[m].recipes || []) jobs.push([m, r]);
  s.build('foerderturm', -17, 1); s.build('foerderturm', -17, 8); s.build('foerderturm', -9, 1); s.build('foerderturm', -9, 6); s.build('foerderturm', -9, 11); s.build('foerderturm', -5, 11);
  let lx = 0;
  for (const [x, z] of [[-14, 2], [-14, 9], [-6, 2], [-6, 7], [-2, 12]]) { assert.ok(s.build('arm', x, z, 1).b); assert.ok(s.build('lager', x + 1, z).b, `${x},${z}`); }
  s.build('arm', -10, 12, 3); s.build('lager', -12, 12);
  const spots = [[6, 5], [6, 8], [6, 11], [13, 11]];
  for (let z = 4; z <= 13; z += 3) for (let x = 20; x + 7 <= 40; x += 8) spots.push([x, z]);
  for (let z = 17; z <= 32; z += 3) for (let x = 0; x + 6 <= 20 && z <= 26; x += 7) spots.push([x, z]);
  for (let z = 17; z <= 26; z += 3) for (let x = 20; x + 7 <= 44; x += 8) spots.push([x, z]);
  for (const [m, r] of jobs) {
    if (m === 'dock') continue;
    const size = D.MACHINES[m].size, [x, z] = spots[lx++];
    assert.ok(s.build('lager', x, z).b); assert.ok(s.build('arm', x + 2, z, 1).b); assert.ok(s.build('arm', x + 2, z + 1, 3).b);
    const { b, error } = s.build(m, x + 3, z, 0, { r }); assert.ok(b, `${m} ${error}`); assert.equal(b.r, r);
    assert.equal(b.size, size);
  }
  const [x, z] = spots[lx++];
  s.build('lager', 20, 30); s.build('arm', 22, 30, 1); s.build('dock', 23, 30, 0); s.build('arm', 22, 31, 3);
  s.build('lager', x, z); s.build('kran', x + 3, z, 0, { r: 'holz' }); s.build('arm', x + 2, z, 3); s.build('kran', x + 5, z, 0, { r: 'flachs' });
  const [x2, z2] = spots[lx++];
  s.build('lager', x2, z2); s.build('kran', x2 + 3, z2, 0, { r: 'flachs' }); s.build('arm', x2 + 2, z2, 3);
  // Dampf und Greifarme sind hier nicht das Thema: ohne Verbrauch, flinke Arme, kleine Lager
  const refresh = s.refresh.bind(s); s.refresh = () => { refresh(); s.m.arm = 14; s.cap = 150; };
  const setup = s.setup.bind(s); s.setup = b => { setup(b); b.use = 0; if (b.def.kind !== 'maker' || b.def.cat === 'huette') b.base *= 6; }; s.changed();
  for (let i = 0; i < 200 && s.kinds.size < 40; i++) s.run(60);
  assert.deepEqual(D.GOOD_IDS.filter(g => !s.kinds.has(g)), []);
});
test('Bauen, Rückgängig, Abriss mit voller Erstattung', () => {
  const s = newGame(1);
  s.s.money = 1000;
  s.build('schaufel', 3, 5); s.upgrade([...s.b.values()].at(-1).id);
  lay(s, line(5, 6, 15, 6));
  s.applyPipe(s.planPipe(line(8, 8, 12, 8)));
  while (s.undo());
  assert.equal(s.s.money, 1000); assert.equal(s.count('band'), 0); assert.equal(s.pipes.size, 0);
  const { b } = s.build('schaufel', 3, 5); s.upgrade(b.id); s.remove(b.id);
  assert.equal(s.s.money, 1000);
  s.undo(); assert.equal(s.at(3, 5).l, 2);
  assert.match(s.build('schaufel', 9, 9).error, /Vorkommen/);
  assert.match(s.build('schaufel', -9, 2).error, /geschlossen/);
});
test('Bandzug: an Maschinen ansetzen, umlenken, einmünden', () => {
  const s = rich();
  s.s.research = []; s.changed();
  s.build('schaufel', 3, 5);
  lay(s, line(4, 6, 8, 6));
  assert.equal(s.at(5, 6).d, 1);
  lay(s, line(8, 6, 8, 9));
  assert.equal(s.at(8, 6).d, 2); assert.equal(s.at(8, 9).d, 2);
  lay(s, line(12, 8, 8, 8));
  assert.equal(s.at(9, 8).d, 3); assert.equal(s.at(8, 8).d, 2);
});
test('Offline-Ertrag: höchstens acht Stunden, halbe Leistung', () => {
  const s = newGame(9);
  s.s.money = 200; s.build('schaufel', 3, 5); lay(s, line(5, 6, 15, 6)); s.run(120);
  const t = new Sim(JSON.parse(JSON.stringify(s.save()))), m = t.s.money;
  assert.ok(Math.abs(t.rate - s.rate) < 0.01);
  assert.equal(t.offline(30), null);
  const r = t.offline(3600);
  assert.ok(Math.abs(r.money - t.rate * 1800) < 1); assert.ok(t.s.money > m);
  const long = t.offline(40 * 3600);
  assert.equal(long.seconds, 8 * 3600); assert.ok(long.capped);
});
test('Neues Patent: Reset, Boni bleiben', () => {
  const s = rich(ALL);
  s.s.earned = D.PATENT.base * 20; s.s.helpers = { hund: 2 }; s.s.fame = 60; s.s.grand.stage = 2;
  const n = s.patentGain();
  assert.ok(n >= 3);
  assert.equal(s.prestige(), n);
  assert.deepEqual(s.s.areas, ['alt']); assert.equal(s.s.research.length, 0); assert.equal(s.s.money, 0); assert.equal(s.s.patents, n);
  assert.equal(s.s.helpers.hund, 2); assert.equal(s.s.grand.stage, 2); assert.equal(s.count('rampe'), 1);
  const sell = s.m.sell;
  assert.ok(s.buyPatent('marke')); assert.ok(s.m.sell > sell); assert.ok(s.buyPatent('kapital')); assert.equal(s.s.money, D.startMoney(1));
  assert.equal(new Sim(freshState()).prestige(), 0);
});
test('Aufträge, Geschichten, Große Maschine', () => {
  const s = rich(ALL);
  s.cap = 1e6;
  for (const g of D.GOOD_IDS) s.s.depot[g] = 1e5;
  for (const p in PEOPLE) for (let i = 0; i < 6; i++) { const r = s.deliverStory(p); assert.ok(r.done && r.text); }
  assert.equal(s.metric('stories'), 6); assert.ok(s.rank() > 5); assert.equal(s.storyOf('ruth'), null);
  for (let i = 0; i < 6; i++) assert.ok(s.deliverGrand().done);
  assert.equal(s.s.grand.stage, 6); assert.ok(s.deliverGrand().done); assert.equal(s.s.grand.over, 1);
  s.s.made = { kupferblech: 500 }; s.newOrder();
  const o = s.s.orders[0], m = s.s.money; assert.ok(o.n >= 3); assert.ok(s.deliverOrder(o.id).done); assert.ok(s.s.money > m);
});
test('Helfer: Bauplan, Bau, Zuweisung, Nachbarschaft', () => {
  const s = rich();
  s.s.plans = { hund: 1, fink: 1, spatz: 1 };
  assert.ok(s.buildHelper('hund') && s.buildHelper('fink') && s.buildHelper('spatz'));
  const a = s.build('ofen', 8, 7).b, b = s.build('ofen', 10, 7).b, v = b.spd;
  assert.ok(s.assign(a.id, 'hund')); assert.ok(a.spd > v * 1.39);
  assert.ok(s.assign(a.id, 'fink')); assert.ok(b.spd > v); assert.equal(s.assign(a.id, 'spatz'), false);
});
test('Bauplan einer Anlage kopieren, drehen, einsetzen', () => {
  const s = rich();
  s.build('ofen', 8, 7); lay(s, line(10, 7, 12, 7)); s.applyPipe(s.planPipe(line(8, 9, 12, 9)));
  const l = s.copyLayout(8, 7, 12, 9, 'Test');
  assert.equal(l.parts.length, 4); assert.equal(l.pipes.length, 5);
  const plan = s.planLayout(l, 14, 10, 1);
  assert.equal(plan.bad, 0); assert.ok(s.applyLayout(plan).ok);
  assert.equal(s.count('ofen'), 2); assert.equal(s.at(16, 12).d, 2);
  s.undo(); assert.equal(s.count('ofen'), 1);
});
test('300 Maschinen und 2000 Waren rechnen schnell genug', () => {
  const s = rich(ALL);
  const types = ['ofen', 'presse', 'ziehbank', 'walzwerk', 'drehbank', 'fraese'];
  let m = 0;
  for (const a of D.AREAS) for (let z = a.z; z + 1 < a.z + a.h && m < 300; z += 3) for (let x = a.x; x + 1 < a.x + a.w && m < 300; x += 2) if (s.build(types[m % 6], x, z, 0, { quiet: true }).b) m++;
  for (const a of D.AREAS) for (let z = a.z + 2; z < a.z + a.h; z += 3) for (let x = a.x; x < a.x + a.w; x++) s.build('band', x, z, 1, { quiet: true });
  s.changed();
  let n = 0;
  for (const b of s.belts) if (b.t === 'band') while (b.items.length < 4 && n < 2000) { b.items.push({ k: n % 40, p: 0.99 - b.items.length * 0.25, f: 1, m: 0, o: -1 }); n++; }
  s.run(5);
  const t = performance.now(); s.run(20); const per = (performance.now() - t) / 200;
  console.log(`   ${m} Maschinen, ${n} Waren: ${per.toFixed(2)} ms je Takt`);
  assert.ok(per < 8);
});
test('Vorkommen und Bereiche liegen richtig', () => {
  for (const d of D.DEPOSITS) { const a = D.AREA[d.area]; assert.ok(d.x >= a.x && d.z >= a.z && d.x + d.w <= a.x + a.w && d.z + d.h <= a.z + a.h); }
  for (const a of D.AREAS) assert.ok(cell(a.x, a.z) >= 0 && cell(a.x + a.w - 1, a.z + a.h - 1) >= 0);
});
test('Bänder finden den Weg um Hindernisse', () => {
  const s = rich(), m = s.build('ofen', 6, 8, 0).b;
  const way = s.route([3, 8], [12, 8]); assert.ok(way); assert.deepEqual(way[0], [3, 8]); assert.deepEqual(way.at(-1), [12, 8]);
  for (let i = 1; i < way.length; i++) assert.equal(Math.abs(way[i][0] - way[i - 1][0]) + Math.abs(way[i][1] - way[i - 1][1]), 1);
  assert.ok(way.every(([x, z]) => s.at(x, z) !== m)); lay(s, way);
  const into = s.route([3, 12], [6, 8]); assert.equal(s.at(...into.at(-1)), m); assert.equal(s.route([3, 8], [30, 8]), null);
});

test('Gemischtes Band verstopft nicht, falsche Ware wird erkannt', () => {
  const s = newGame(4); s.s.money = 1e5;
  const o = s.build('ofen', 9, 6).b; s.build('rampe', 11, 6); lay(s, line(4, 6, 8, 6));
  for (let i = 0; i < 400; i++) { const b = s.at(4, 6); if (s.can(b, i % 3 ? 'kohle' : 'kupfererz', 1)) s.give(b, i % 3 ? 'kohle' : 'kupfererz', 1); s.run(1); }
  assert.ok(s.s.made.kupfer >= 20, 'nur ' + s.s.made.kupfer);
  assert.equal(s.wrong(o), null);
  s.give(s.at(4, 6), 'holz', 1); s.run(30);
  assert.equal(s.wrong(o), 'holz');
});
test('Maschine neben dem Lager liefert ohne Arm, vorgemerkte Ware bleibt liegen', () => {
  const s = newGame(4); s.s.money = 1e6; s.s.research = ['f1', 'f2', 'f3', 'd1']; s.changed();
  s.build('schaufel', 3, 3); s.build('lager', 5, 3); s.run(20);
  assert.ok(s.s.depot.kohle > 5);
  s.s.depot.kupfer = 30; s.build('arm', 7, 3, 1); s.build('presse', 8, 3); s.pin('f3'); s.s.research = ['f1', 'f2']; s.run(120);
  assert.ok(s.s.depot.kupfer >= D.RESEARCH.f3.g.kupfer, 'noch ' + s.s.depot.kupfer);
});

test('Schräg gezogene Bänder werden zu einem Winkel, Versatz und Umwege bleiben', () => {
  const s = newGame(4), turns = p => { let n = 0; for (let i = 2; i < p.length; i++) if ((p[i][0] === p[i - 1][0]) !== (p[i - 1][0] === p[i - 2][0])) n++; return n; };
  const stairs = [[6, 6]]; for (let i = 0; i < 4; i++) { const [x, z] = stairs.at(-1); stairs.push([x + 1, z], [x + 1, z + 1]); }
  const p = s.smooth(stairs); assert.equal(turns(p), 1); assert.equal(p.length, stairs.length); assert.deepEqual([p[0], p.at(-1)], [stairs[0], stairs.at(-1)]);
  const jog = [[6, 6], [7, 6], [7, 7], [8, 7]]; assert.deepEqual(s.smooth(jog), jog);
  const back = [[6, 6], [7, 6], [8, 6], [8, 7], [7, 7], [6, 7]]; assert.deepEqual(s.smooth(back), back);
  s.s.money = 1e5; s.build('ofen', 9, 6); s.build('ofen', 6, 9);
  const q = s.smooth(stairs); for (const [x, z] of q.slice(1, -1)) assert.ok(!s.at(x, z), 'durch eine Maschine');
});

test('Bauvorschau kennt Vorkommen, Rohranschluss und die Enden des Greifarms', () => {
  const s = newGame(4); s.s.money = 1e6;
  assert.equal(s.site('schaufel', 3, 3, 0).good, 'kohle');
  assert.equal(s.site('presse', 9, 9, 0).steam, false);
  s.applyPipe(s.planPipe([[8, 9]])); assert.equal(s.site('presse', 9, 9, 0).steam, true); assert.equal(s.site('presse', 9, 10, 0).steam, false);
  const o = s.build('ofen', 9, 9).b, a = s.site('arm', 11, 9, 1); assert.equal(a.from, o); assert.equal(a.to, null);
});

test('Rundgang findet Engpässe, gleiche Maschinen lassen sich gemeinsam ausbauen', () => {
  const s = newGame(4); s.s.money = 1e6; s.s.gears = 50;
  s.build('ofen', 9, 9); s.build('ofen', 12, 9); s.build('schaufel', 3, 3); s.run(60);
  const o = s.troubles(); assert.equal(o[0].t, 'ofen'); assert.equal(o[0].list.length, 2); assert.ok(o[0].load < 0.3); assert.ok(!o.some(q => q.t === 'schaufel'));
  const r = s.upgradeRow('ofen'), m = s.s.money; assert.equal(r.list.length, 2); assert.equal(s.upgradeAll('ofen'), 2); assert.equal(s.s.money, m - r.money);
  assert.ok(s.machines.filter(b => b.t === 'ofen').every(b => b.l === 2)); s.s.money = 0; assert.equal(s.upgradeAll('ofen'), 0);
});

test('Verkaufsarm nimmt den wertvollsten Überschuss und lässt Benötigtes liegen', () => {
  const s = newGame(4); s.s.money = 1e6; s.s.research = ['f1', 'f2', 'f3']; s.s.orders = []; s.changed();
  s.build('lager', 9, 9); s.build('arm', 11, 9, 1); s.build('rampe', 12, 9); assert.ok(s.build('presse', 9, 12).b);
  s.s.depot = { kohle: 100, kupfer: 100, kupferblech: 50 }; assert.equal(s.surplus(), 'kupferblech');
  for (let i = 0; i < 40; i++) { s.s.orders = []; s.run(10); } assert.equal(Math.floor(s.s.depot.kupferblech), 0); assert.equal(Math.floor(s.s.depot.kohle), s.spare('kohle')); assert.ok(s.spare('kohle') < 100);
  assert.ok(s.s.depot.kupfer >= Math.min(100, s.cap * 0.4), 'Zutat verkauft'); assert.ok(s.s.earned > 1000);
  s.s.depot.kupferblech = 30; s.s.orders = [{ id: 1, who: 'konrad', g: 'kupferblech', n: 30, have: 0, say: 0, money: 1, fame: 1, gears: 0, until: 1e9 }]; s.run(30); assert.equal(s.s.depot.kupferblech, 30);
});

test('Zurücknehmen führt nie ins Minus, ein Bandzug darf sich selbst kreuzen', () => {
  const s = rich(); s.build('ofen', 6, 6); const id = s.at(6, 6).id, paid = s.at(6, 6).paid; s.remove(id); s.s.money = paid - 1;
  assert.equal(s.undo(), false); assert.equal(s.s.money, paid - 1); s.s.money = paid; assert.ok(s.undo()); assert.equal(s.s.money, 0); assert.ok(s.at(6, 6));
  s.s.money = 1e5; const loop = [[2, 12], [3, 12], [4, 12], [5, 12], [6, 12], [6, 11], [6, 10], [5, 10], [4, 10], [4, 11], [4, 12], [4, 13], [4, 14]], p = s.planBelt(loop);
  assert.ok(s.applyBelt(p).ok); assert.equal(s.at(4, 12).t, 'kreuzung'); assert.equal(s.at(4, 14).d, 2);
  assert.ok(s.applyBelt(s.planBelt([[3, 11], [3, 12], [3, 13], [2, 13], [2, 12], [3, 12]])));
});

test('Großauftrag: drei Waren, Bauplan als Lohn, Überschussarm lässt sie liegen', () => {
  const s = rich(['alt', 'mine']); s.s.made = { kupferblech: 100, draht: 100, rohr: 100, kohle: 500 }; s.rate = 50; s.newBig();
  const o = s.s.big, g = Object.keys(o.g); assert.equal(g.length, 3); assert.ok(!g.includes('kohle')); assert.ok(g.every(k => o.g[k] >= 2 && o.g[k] <= s.cap));
  s.s.depot = { [g[0]]: 1 }; assert.ok(s.spare(g[0]) >= o.g[g[0]]); assert.equal(s.deliverBig().moved, 1); assert.ok(s.s.big);
  const t = new Sim(JSON.parse(JSON.stringify(s.save()))); assert.equal(t.s.big.have[g[0]], 1);
  for (const k of g) s.s.depot[k] = 9999; const money = s.s.money, plans = Object.keys(s.s.plans).length, r = s.deliverBig(); assert.ok(r.done && r.reward.got); assert.ok(s.s.money > money); assert.ok(Object.keys(s.s.plans).length > plans); assert.equal(s.s.big, null); assert.ok(s.s.nextBig > s.s.tick);
});
