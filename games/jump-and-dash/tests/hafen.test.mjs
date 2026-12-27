// Prüft den Hafen und seinen Geheimweg ohne Browser: node --test games/jump-and-dash/tests/hafen.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Path, BEAT, newFrame } from '../path.js';
import { LEVEL6, LEVEL6B } from '../level6.js';
import { layout, spot } from '../things.js';

const len = v => Math.hypot(...v), sub = (a, b) => a.map((x, i) => x - b[i]), wege = [['Leuchtturm', LEVEL6], ['Schiff', LEVEL6B]].map(([name, L]) => { const path = new Path(L); return { name, L, path, data: layout(L, path) }; }), [A, B] = wege, fork = LEVEL6.fork;

for (const { name, L, path, data } of wege) {
  test(`${name}: 120 Sekunden`, () => assert.equal(L.beats * BEAT, 120));

  test(`${name}: jede Reihe ist schaffbar und lässt genug Zeit`, () => L.rows.forEach(([beat, code, line], i) => {
    assert.ok(!'xaLkp'.includes(code[line]), `Schlag ${beat}: die Ideallinie ist versperrt`);
    const next = L.rows[i + 1]; if (next) { assert.ok((next[0] - beat) * BEAT >= .55, `Schlag ${beat}: nur ${((next[0] - beat) * BEAT).toFixed(2)} s bis zur nächsten Reihe`); assert.ok(Math.abs(next[2] - line) * .55 <= (next[0] - beat) * BEAT, `Schlag ${beat}: zu weit zur Seite`); }
  }));

  test(`${name}: von Container zu Container passt ein Sprung`, () => { const D = data.decks; D.forEach((d, i) => { // entweder überlappen sie sich (Schritt zur Seite) oder die Lücke ist kurz genug
    const v = D[i - 1]; if (!v || d.beat - v.end > 3) return; const gap = (d.beat - v.end) * BEAT; assert.ok(gap < .45, `Schlag ${d.beat}: Lücke ${gap.toFixed(2)} s`); assert.ok(Math.abs(d.lane - v.lane) < 2, `Schlag ${d.beat}`); if (d.lane !== v.lane && gap < 0) assert.ok(gap < -.25, `Schlag ${d.beat}: nur ${(-gap).toFixed(2)} s zum Wechseln`); }); });

  test(`${name}: kein Fahrzeug fährt durch ein anderes`, () => {
    const O = data.obstacles.filter(o => o.v < 0), bad = new Set(), rest = data.obstacles.filter(o => !o.v);
    for (let t = 0; t < 120; t += 1 / 30) { const me = path.S(t); for (const o of O) { const s = spot(o, t); if (s < me - 6 || s > me + 165) continue; for (const q of rest) if ((o.wide || q.wide || o.lane === q.lane) && q.s < s + (o.len || 1) && s < q.s + (q.len || 1)) bad.add(`${o.type}${o.beat} durch ${q.type}${q.beat}`); } }
    assert.deepEqual([...bad], []);
  });

  test(`${name}: die Strecke ist überall glatt`, () => {
    let last = null; for (let s = path.B(-4); s < path.B(L.beats); s += .5) { const f = path.at(s, newFrame()), now = { p: [...f.p], u: [...f.u] }; assert.ok([...now.p, ...now.u].every(Number.isFinite)); if (last) { assert.ok(Math.abs(len(sub(now.p, last.p)) - .5) < .02, `Sprung bei ${s}`); assert.ok(len(sub(now.u, last.u)) < .12, `Knick bei ${s}`); } last = now; }
  });

  // Diese Zahl steht auch in orte.js, app.js und stats.js
  test(`${name}: Muttern`, () => assert.equal(data.nuts.length, 450));
}

test('Bis zur Gabelung sind beide Wege genau gleich', () => {
  assert.ok(fork / 256 > .5 && fork / 256 < .75);
  for (let b = -4; b <= fork + .5; b += .1) { const s = A.path.B(b); assert.ok(Math.abs(s - B.path.B(b)) < 1e-3, `Schlag ${b}`); assert.ok(len(sub(A.path.at(s, newFrame()).p, B.path.at(s, newFrame()).p)) < 1e-3, `Schlag ${b}`); }
  const vor = W => [W.data.obstacles.filter(o => o.beat < fork).map(o => [o.type, o.beat, o.lane]), W.data.nuts.filter(n => n.T / BEAT < fork - 2).map(n => [n.s0.toFixed(1), n.x, n.y.toFixed(2)])]; assert.deepEqual(vor(A), vor(B));
});

test('Nach der Gabelung ist alles anders', () => assert.notDeepEqual(A.L.rows.filter(r => r[0] > 162), B.L.rows.filter(r => r[0] > 162)));
