// Prüft die heißen Quellen ohne Browser: node --test games/jump-and-dash/tests/quellen.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Path, BEAT, newFrame } from '../path.js';
import { LEVEL6 } from '../level6.js';
import { LEVEL7 } from '../level7.js';
import { LEVEL8 } from '../level8.js';
import { LEVEL9 } from '../level9.js';
import { LEVEL10 } from '../level10.js';
import { LEVEL12 } from '../level12.js';
import { LEVEL13 } from '../level13.js';
import { layout, spot } from '../things.js';

// Federsprünge heben von selbst ab: sie verlangen keine Eingabe und zählen nicht als Reihe
const fest = K => K.rows.filter(r => r[1] !== 'hhh');
const len = v => Math.hypot(...v), sub = (a, b) => a.map((x, i) => x - b[i]), wege = [['Die heißen Quellen', LEVEL13]].map(([name, L]) => { const path = new Path(L); return { name, L, path, data: layout(L, path) }; });

for (const { name, L, path, data } of wege) {
  test(`${name}: 150 Sekunden am Stück`, () => assert.equal(L.beats * BEAT, 150));

  test(`${name}: das dichteste Level bisher`, () => { const dicht = K => fest(K).length / K.beats; for (const K of [LEVEL6, LEVEL7, LEVEL8, LEVEL9, LEVEL10, LEVEL12]) assert.ok(dicht(L) > dicht(K) * 1.2, `${dicht(L).toFixed(2)} gegen ${K.name} ${dicht(K).toFixed(2)}`); });

  test(`${name}: jede Reihe ist schaffbar und lässt genug Zeit`, () => fest(L).forEach(([beat, code, line], i, Z) => {
    assert.ok(!'xaLkp'.includes(code[line]), `Schlag ${beat}: die Ideallinie ist versperrt`);
    const next = Z[i + 1]; if (next) { assert.ok((next[0] - beat) * BEAT >= .46, `Schlag ${beat}: nur ${((next[0] - beat) * BEAT).toFixed(2)} s bis zur nächsten Reihe`); assert.ok(Math.abs(next[2] - line) * .27 <= (next[0] - beat) * BEAT, `Schlag ${beat}: zu weit zur Seite`); }
  }));

  test(`${name}: nach jedem Sprung bleibt Zeit zum Landen`, () => fest(L).forEach(([beat, code, line], i, Z) => { const n = Z[i + 1]; if (n && 'jcbg'.includes(code[line]) && 'jcbgrd'.includes(n[1][n[2]])) assert.ok((n[0] - beat) * BEAT >= .69, `Schlag ${beat}: ${((n[0] - beat) * BEAT).toFixed(2)} s`); }));

  test(`${name}: von Boot zu Boot passt ein Sprung`, () => { const D = data.decks; D.forEach((d, i) => { // entweder überlappen sie sich (Schritt zur Seite) oder die Lücke ist kurz genug
    const v = D[i - 1]; if (!v || d.beat - v.end > 3) return; const gap = (d.beat - v.end) * BEAT; assert.ok(gap < .45, `Schlag ${d.beat}: Lücke ${gap.toFixed(2)} s`); assert.ok(Math.abs(d.lane - v.lane) < 2, `Schlag ${d.beat}`); if (d.lane !== v.lane && gap < 0) assert.ok(gap < -.25, `Schlag ${d.beat}: nur ${(-gap).toFixed(2)} s zum Wechseln`); }); });

  test(`${name}: kein Fahrzeug fährt durch ein anderes`, () => {
    const O = data.obstacles.filter(o => o.v < 0), bad = new Set(), rest = data.obstacles.filter(o => !o.v);
    for (let t = 0; t < 150; t += 1 / 30) { const me = path.S(t); for (const o of O) { const s = spot(o, t); if (s < me - 6 || s > me + 165) continue; for (const q of rest) if ((o.wide || q.wide || o.lane === q.lane) && q.s < s + (o.len || 1) && s < q.s + (q.len || 1)) bad.add(`${o.type}${o.beat} durch ${q.type}${q.beat}`); } }
    assert.deepEqual([...bad], []);
  });

  test(`${name}: die Strecke ist überall glatt`, () => {
    let last = null; for (let s = path.B(-4); s < path.B(L.beats); s += .5) { const f = path.at(s, newFrame()), now = { p: [...f.p], u: [...f.u] }; assert.ok([...now.p, ...now.u].every(Number.isFinite)); if (last) { assert.ok(Math.abs(len(sub(now.p, last.p)) - .5) < .02, `Sprung bei ${s}`); assert.ok(len(sub(now.u, last.u)) < .12, `Knick bei ${s}`); } last = now; }
  });

  // Diese Zahl steht auch in orte.js, app.js und stats.js
  test(`${name}: Muttern`, () => assert.equal(data.nuts.length, 616));

  test(`${name}: kein Film vor dem Lauf`, () => assert.ok(!L.vorfilm));


  test(`${name}: beide Rohrdrehungen und der Looping haben Hindernisse`, () => { for (const [a, b] of [...L.roll, ...L.loops]) assert.ok(fest(L).filter(r => r[0] > a && r[0] < b).length >= 4, `Schlag ${a} bis ${b}`); });
}
