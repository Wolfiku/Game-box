// ── Kesselwerk: Zufallstest ──────────────────────────────────────────────────
// Beschießt die Simulation mit zufälligen Befehlen und prüft danach, dass nichts ins Minus rutscht,
// das Raster stimmt und ein geladener Stand genauso weiterläuft.
//   node games/kesselwerk/tests/zufall.mjs [Startwert] [Läufe]
import { Sim, newGame } from '../sim.js';
import * as D from '../data.js';
import { PERSON_IDS } from '../story.js';
const seed0 = +process.argv[2] || 1, N = +process.argv[3] || 6; let bad = 0;
for (let run = 0; run < N; run++) {
  let a = seed0 * 1000 + run; const r = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, I = n => Math.floor(r() * n), P = l => l[I(l.length)];
  let S = newGame(a), log = [];
  if (run % 3) { S.s.money = 10 ** (3 + run % 7); S.s.gears = 40; S.s.areas = D.AREAS.slice(0, 1 + run % 5).map(q => q.id); S.s.research = D.RESEARCH_IDS.slice(0, 10 + 10 * (run % 6)); for (const g of D.GOOD_IDS.slice(0, run * 4)) S.s.depot[g] = 90; S.changed(); }
  const T = [...D.MACHINE_IDS, ...Object.keys(D.LOGISTICS).filter(t => t !== 'rohr')], pt = () => { const q = P(S.openAreas()); return [q.x - 1 + I(q.w + 2), q.z - 1 + I(q.h + 2)]; }, any = () => P([...S.b.values()]);
  const path = () => { let [x, z] = pt(); const p = [[x, z]]; for (let i = 0, n = 1 + I(12), d = I(4); i < n; i++) { if (r() < .25) d = I(4); x += [0, 1, 0, -1][d]; z += [-1, 0, 1, 0][d]; p.push([x, z]); } return p; };
  const ops = { build: () => S.build(P(T), ...pt(), I(4)), belt: () => S.applyBelt(S.planBelt(S.smooth(path()))), pipe: () => S.applyPipe(S.planPipe(path())), route: () => { const p = S.route(pt(), pt()); if (p) S.applyBelt(S.planBelt(p)); }, erase: () => S.erase(path()), rm: () => S.remove(any().id), move: () => S.move(any().id, ...pt(), I(4)), rot: () => S.rotate(any().id), undo: () => S.undo(), undo2: () => { for (let i = 0; i < 5; i++) S.undo(); }, up: () => S.upgrade(any().id), upall: () => S.upgradeAll(P(D.MACHINE_IDS)), rec: () => { const b = any(), l = S.recipesOf(b); if (l.length) S.setRecipe(b.id, P(l)); }, flt: () => { const b = any(); if (b.t === 'arm' || b.t === 'weiche') S.setFilter(b.id, r() < .5 ? P(D.GOOD_IDS) : null); }, tog: () => S.toggle(any().id), help: () => S.assign(any().id, P(D.HELPER_IDS)), bh: () => S.buildHelper(P(D.HELPER_IDS)), crank: () => S.crank(any().id), sell: () => S.sellDepot(P(D.GOOD_IDS), I(2000)), res: () => S.doResearch(P(D.RESEARCH_IDS)), pin: () => S.pin(P(D.RESEARCH_IDS)), ord: () => { const o = S.s.orders[0]; if (o) r() < .5 ? S.deliverOrder(o.id) : S.dismissOrder(o.id); }, story: () => S.deliverStory(P(PERSON_IDS)), grand: () => S.deliverGrand(), big: () => r() < .3 ? S.dismissBig() : S.deliverBig(), newbig: () => S.s.big || S.newBig(), off: () => r() < .05 && S.offline(I(40000)), copy: () => { const [x, z] = pt(), l = S.copyLayout(x, z, x + I(10), z + I(10), 'x'); if (l && !l.error) { const p = S.planLayout(l, ...pt(), I(4)); if (p) S.applyLayout(p); } }, area: () => { const n = S.nextArea(); if (n) S.openArea(n.id); }, week: () => S.claimWeekly(I(3)), collect: () => S.s.finds[0] && S.collect(S.s.finds[0].id ?? 0), spend: () => { S.s.money = r() < .3 ? 0 : S.s.money; }, prest: () => r() < .01 && S.prestige(), pat: () => S.buyPatent(P(Object.keys(D.PATENTS))) };
  const K = Object.keys(ops), check = k => {
    const e = []; const num = (n, v) => { if (!Number.isFinite(v) || v < -1e-6) e.push(n + '=' + v); };
    num('money', S.s.money); num('gears', S.s.gears); num('fame', S.s.fame); for (const g in S.s.depot) num('depot.' + g, S.s.depot[g]);
    for (const b of S.b.values()) { for (let j = 0; j < b.size; j++) for (let i = 0; i < b.size; i++) if (S.at(b.x + i, b.z + j) !== b) e.push('grid ' + b.t + b.id); for (const g in b.inv || {}) num(b.t + '.inv.' + g, b.inv[g]); num(b.t + '.out', b.out || 0); num(b.t + '.prog', b.prog || 0); }
    let n = 0; const seen = new Set(); for (const b of S.grid) if (b && !seen.has(b)) { seen.add(b); n++; } if (n !== S.b.size) e.push(`Raster ${n} statt ${S.b.size}`);
    const H = new Set(); for (const b of S.b.values()) if (b.h) { if (H.has(b.h)) e.push('doppelter Helfer ' + b.h); H.add(b.h); }
    if (e.length) { console.log('FEHLER Lauf', seed0, run, 'nach', log.slice(-8).join(' '), e.slice(0, 4)); bad++; return false; } return true; };
  for (let i = 0; i < 1500; i++) {
    const k = P(K); log.push(k); try { ops[k](); } catch (x) { console.log('ABSTURZ', k, x.stack.split('\n').slice(0, 4).join(' | ')); bad++; break; }
    if (r() < .3) for (let t = 0, n = I(20); t < n; t++) S.tick(); if (!check(k)) break;
    if (i % 250 === 249) { S = new Sim(JSON.parse(JSON.stringify(S.save()))); if (!check('laden')) break; const t = new Sim(JSON.parse(JSON.stringify(S.save()))); S.run(20); t.run(20); if (Math.abs(S.s.money - t.s.money) > 1e-3 * Math.max(1, S.s.money)) { console.log('Abweichung nach Laden', run, i, S.s.money, t.s.money); bad++; } }
  }
}
console.log(`${bad ? 'FEHLER' : 'ok     '} ${N} Läufe mit je 1500 zufälligen Befehlen, ${bad} Fehler`);
process.exit(bad ? 1 : 0);
