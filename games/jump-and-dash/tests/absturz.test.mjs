// Prüft den Absturz im Schnee ohne Browser: node --test games/jump-and-dash/tests/absturz.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Path, BEAT, newFrame } from '../path.js';
import { LEVEL6 } from '../level6.js';
import { LEVEL7 } from '../level7.js';
import { LEVEL8 } from '../level8.js';
import { layout, spot } from '../things.js';

const len = v => Math.hypot(...v), sub = (a, b) => a.map((x, i) => x - b[i]), wege = [['Absturz im Schnee', LEVEL8]].map(([name, L]) => { const path = new Path(L); return { name, L, path, data: layout(L, path) }; });

for (const { name, L, path, data } of wege) {
  test(`${name}: 135 Sekunden am Stück`, () => assert.equal(L.beats * BEAT, 135));

  test(`${name}: Anfang von Welt 2, nicht dichter als der Flughafen`, () => { const luft = K => { const d = K.rows.slice(1).map((r, i) => r[0] - K.rows[i][0]).filter(v => v < 2.2); return d.reduce((a, b) => a + b) / d.length; }; assert.ok(luft(L) >= luft(LEVEL7) - .02, `${luft(L).toFixed(2)} gegen ${luft(LEVEL7).toFixed(2)}`); });

  test(`${name}: jede Reihe ist schaffbar und lässt genug Zeit`, () => L.rows.forEach(([beat, code, line], i) => {
    assert.ok(!'xaLkp'.includes(code[line]), `Schlag ${beat}: die Ideallinie ist versperrt`);
    const next = L.rows[i + 1]; if (next) { assert.ok((next[0] - beat) * BEAT >= .55, `Schlag ${beat}: nur ${((next[0] - beat) * BEAT).toFixed(2)} s bis zur nächsten Reihe`); assert.ok(Math.abs(next[2] - line) * .55 <= (next[0] - beat) * BEAT, `Schlag ${beat}: zu weit zur Seite`); }
  }));

  test(`${name}: von Scholle zu Scholle passt ein Sprung`, () => { const D = data.decks; D.forEach((d, i) => { // entweder überlappen sie sich (Schritt zur Seite) oder die Lücke ist kurz genug
    const v = D[i - 1]; if (!v || d.beat - v.end > 3) return; const gap = (d.beat - v.end) * BEAT; assert.ok(gap < .45, `Schlag ${d.beat}: Lücke ${gap.toFixed(2)} s`); assert.ok(Math.abs(d.lane - v.lane) < 2, `Schlag ${d.beat}`); if (d.lane !== v.lane && gap < 0) assert.ok(gap < -.25, `Schlag ${d.beat}: nur ${(-gap).toFixed(2)} s zum Wechseln`); }); });

  test(`${name}: kein Fahrzeug fährt durch ein anderes`, () => {
    const O = data.obstacles.filter(o => o.v < 0), bad = new Set(), rest = data.obstacles.filter(o => !o.v);
    for (let t = 0; t < 135; t += 1 / 30) { const me = path.S(t); for (const o of O) { const s = spot(o, t); if (s < me - 6 || s > me + 165) continue; for (const q of rest) if ((o.wide || q.wide || o.lane === q.lane) && q.s < s + (o.len || 1) && s < q.s + (q.len || 1)) bad.add(`${o.type}${o.beat} durch ${q.type}${q.beat}`); } }
    assert.deepEqual([...bad], []);
  });

  test(`${name}: die Strecke ist überall glatt`, () => {
    let last = null; for (let s = path.B(-4); s < path.B(L.beats); s += .5) { const f = path.at(s, newFrame()), now = { p: [...f.p], u: [...f.u] }; assert.ok([...now.p, ...now.u].every(Number.isFinite)); if (last) { assert.ok(Math.abs(len(sub(now.p, last.p)) - .5) < .02, `Sprung bei ${s}`); assert.ok(len(sub(now.u, last.u)) < .12, `Knick bei ${s}`); } last = now; }
  });

  // Diese Zahl steht auch in orte.js, app.js und stats.js
  test(`${name}: Muttern`, () => assert.equal(data.nuts.length, 522));
}
