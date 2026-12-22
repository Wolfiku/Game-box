// ── Kesselwerk: Belastungstest ───────────────────────────────────────────────
// Füllt alle fünf Bereiche bis auf das letzte Feld und misst, was die Fabrik an Rechenzeit kostet.
//   node games/kesselwerk/tests/last.mjs [Datei für den Spielstand]
import { newGame, isBeltLike } from '../sim.js';
import * as D from '../data.js';
import { writeFileSync } from 'node:fs';

export function volle() {
  const s = newGame(5); s.s.money = 1e15; s.s.gears = 1e6; s.s.areas = D.AREAS.map(a => a.id); s.s.research = [...D.RESEARCH_IDS]; s.s.tut = 9; s.changed();
  const kinds = D.MACHINE_IDS.filter(t => D.MACHINES[t].size === 2 && D.MACHINES[t].kind !== 'miner'); let k = 0;
  for (const a of D.AREAS) for (let z = a.z; z + 2 < a.z + a.h; z += 3) {
    for (let x = a.x; x + 1 < a.x + a.w; x += 2) { const t = D.depositAt(x, z) && D.depositAt(x + 1, z + 1) && D.depositAt(x, z).good !== 'golderz' ? 'schaufel' : kinds[k++ % kinds.length]; const r = s.build(t, x, z); if (r.b) { r.b.l = 1 + k % 5; if (r.b.def.recipes) r.b.r = r.b.def.recipes[k % r.b.def.recipes.length]; } }
    for (let x = a.x; x < a.x + a.w; x++) s.build('band', x, z + 2, 1);
  }
  for (const b of s.b.values()) if (b.t === 'band') for (let i = 0; i < 4; i++) b.items.push({ k: (b.x * 7 + b.z * 3 + i) & 31, p: 1 - i * 0.25, f: 1, m: 0, o: -1 });
  for (const b of s.b.values()) if (b.inv && b.rec) for (const g in b.rec.in) b.inv[g] = 500;
  s.changed(); return s;
}
if (process.argv[1]?.endsWith('last.mjs')) {
  const s = volle(), items = [...s.b.values()].reduce((n, b) => n + (isBeltLike(b.t) ? b.items.length : 0), 0); if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(s.save()));
  s.run(20); const t = performance.now(); s.run(60); const ms = (performance.now() - t) / 600;
  console.log(`${s.machines.length} Maschinen, ${s.belts.length} Bänder, ${items} Waren: ${ms.toFixed(3)} ms je Takt, 10 Takte je Sekunde`);
  if (s.machines.length < 250 || items < 2000 || ms > 5) { console.log('FEHLER  zu langsam oder zu klein'); process.exit(1); } console.log('ok');
}
