// Prüft den Staudamm ohne Browser: node --test games/jump-and-dash/tests/staudamm.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Path, BEAT, newFrame } from '../path.js';
import { LEVEL3 as L } from '../level3.js';
import { layout, spot } from '../things.js';

const path = new Path(L), data = layout(L, path), len = v => Math.hypot(...v), sub = (a, b) => a.map((x, i) => x - b[i]), wet = b => L.water.some(w => b > w[0] && b < w[1]);

test('Der Staudamm dauert 120 Sekunden', () => assert.equal(L.beats * BEAT, 120));

test('Jede Reihe ist schaffbar und lässt genug Zeit bis zur nächsten', () => {
  const rows = L.rows.filter(r => !/f/.test(r[1])); rows.forEach(([beat, code, line], i) => {
    assert.match(code, /^([_jrxcdo]{3}|ggg|FFF|bbb)$/, `Schlag ${beat}`); assert.ok(!'xo'.includes(code[line]), `Schlag ${beat}: die Ideallinie ist versperrt`);
    const next = rows[i + 1]; if (next) { assert.ok((next[0] - beat) * BEAT >= 1.1, `Schlag ${beat}: nur ${((next[0] - beat) * BEAT).toFixed(2)} s bis zur nächsten Reihe`); assert.ok(Math.abs(next[2] - line) * .55 < (next[0] - beat) * BEAT); }
  });
});

test('Die Flöße bilden einen Weg: überlappen oder springen', () => {
  const way = data.decks.filter(d => data.rows.some(r => r.beat === d.beat && r.line === d.lane)); assert.equal(way[0].beat, L.water[0][0]);
  way.forEach((d, i) => { const n = way[i + 1]; assert.ok(d.len > 18 && d.len < 100, `Floß ${d.beat}: ${d.len.toFixed(1)} lang`); const end = n ? n.beat : L.water[0][1], over = (d.end - end) * BEAT;
    if (over > 0) { assert.equal(Math.abs(n.lane - d.lane), 1, `Floß ${n.beat}`); assert.ok(over >= .45, `Floß ${n.beat}: nur ${over.toFixed(2)} s zum Wischen`); } else { assert.ok(-over > .15 && -over < .45, `Floß ${d.beat}: Lücke ${(-over).toFixed(2)} s`); if (n) assert.equal(n.lane, d.lane === 1 || n.type ? n.lane : d.lane); } });
  // Flöße derselben Spur fahren nie ineinander, solange man sie sieht
  for (let t = 165 * BEAT; t < 204 * BEAT; t += .1) for (let l = 0; l < 3; l++) { const q = data.decks.filter(d => d.lane === l).map(d => [spot(d, t), d.len, d.beat]).filter(d => d[0] + d[1] > path.S(t) - 5); for (let i = 1; i < q.length; i++) assert.ok(q[i][0] - q[i - 1][0] - q[i - 1][1] > -.5, `Floß ${q[i - 1][2]} und ${q[i][2]} bei Schlag ${(t / BEAT).toFixed(1)}: ${(q[i][0] - q[i - 1][0] - q[i - 1][1]).toFixed(1)}`); }
});

test('Die Strecke ist überall glatt', () => {
  let last = null; for (let s = path.B(-4); s < path.B(L.beats); s += .5) { const f = path.at(s, newFrame()), now = { p: [...f.p], u: [...f.u] }; assert.ok([...now.p, ...now.u].every(Number.isFinite)); if (last) { assert.ok(Math.abs(len(sub(now.p, last.p)) - .5) < .02, `Sprung bei ${s}`); assert.ok(len(sub(now.u, last.u)) < .12, `Knick bei ${s}`); } last = now; }
});

test('Es geht wirklich tief hinunter', () => { const y = b => path.at(path.B(b), newFrame()).p[1]; assert.ok(y(29) - y(66) > 500, `${(y(29) - y(66)).toFixed(0)}`); });

// Diese Zahl steht auch in orte.js, app.js und stats.js
test('Muttern', () => assert.equal(data.nuts.length, 420));
test('Keine Mutter schwebt über dem Wasser, ohne dass ein Floß oder Sprung dort ist', () => { for (const n of data.nuts) { const b = n.T / BEAT; if (!wet(b) || n.y > 1.6) continue; assert.ok(data.decks.some(d => b >= d.beat && b <= d.end && (d.lane - 1) * 2.3 === n.x), `Mutter bei ${b}`); } });
