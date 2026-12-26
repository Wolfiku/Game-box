// Prüft die Stadt ohne Browser: node --test games/jump-and-dash/tests/stadt.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Path, BEAT, newFrame } from '../path.js';
import { LEVEL4 as L } from '../level4.js';
import { layout, spot } from '../things.js';

const path = new Path(L), data = layout(L, path), len = v => Math.hypot(...v), sub = (a, b) => a.map((x, i) => x - b[i]), y = b => path.at(path.B(b), newFrame()).p[1];

test('Die Stadt dauert 120 Sekunden', () => assert.equal(L.beats * BEAT, 120));

test('Jede Reihe ist schaffbar und lässt genug Zeit bis zur nächsten', () => {
  L.rows.forEach(([beat, code, line], i) => {
    assert.match(code, /^([_jrxcdatTk]{3}|ggg|FFF)$/, `Schlag ${beat}`); assert.ok(!'xaLk'.includes(code[line]), `Schlag ${beat}: die Ideallinie ist versperrt`);
    const next = L.rows[i + 1]; if (next) { assert.ok((next[0] - beat) * BEAT >= .9, `Schlag ${beat}: nur ${((next[0] - beat) * BEAT).toFixed(2)} s bis zur nächsten Reihe`); assert.ok(Math.abs(next[2] - line) * .55 < (next[0] - beat) * BEAT); }
  });
});

test('In den Drehungen steht nie ein Hindernis', () => { for (const [a, b] of [...L.pitch.filter(p => Math.abs(p[2]) > 1), ...L.roll]) for (const [beat] of L.rows) assert.ok(beat < a || beat > b, `Schlag ${beat} in der Drehung ${a}–${b}`); });

test('Verkehr versperrt nie die Ideallinie', () => { for (const [beat, lane] of L.traffic) { const i = L.rows.findIndex(r => r[0] > beat), a = L.rows[i - 1], b = L.rows[i]; assert.ok(lane < Math.min(a?.[2] ?? 1, b[2]) || lane > Math.max(a?.[2] ?? 1, b[2]), `Schlag ${beat}`); } });

test('Von Wagen zu Wagen passt ein Sprung', () => data.decks.filter(d => !d.ramp).forEach(d => {
  const before = data.decks.filter(q => q.beat < d.beat).at(-1), gap = (d.beat - before.end) * BEAT; assert.ok(gap > .15 && gap < .45, `Schlag ${d.beat}: Lücke ${gap.toFixed(2)} s`); assert.ok(Math.abs(d.lane - before.lane) < 2); assert.ok(d.len > 13 && d.len < 26, `Wagen bei ${d.beat} ist ${d.len.toFixed(1)} lang`);
}));

test('Kein Fahrzeug fährt sichtbar durch ein anderes oder durch ein Hindernis', () => {
  const span = o => 'ramp' in o || o.v < 0 ? [o.s, o.s + o.len] : [o.s - .6, o.s + (o.len || 1)], all = [...data.decks, ...data.obstacles.filter(o => o.h !== 2.7)], bad = new Set();
  for (let t = 0; t < 120; t += 1 / 30) {
    const me = path.S(t), near = []; for (const o of all) { o.s = spot(o, t); if (o.s > me - 6 && o.s < me + 165) near.push([o, span(o)]); }
    for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) { const [a, A] = near[i], [b, B] = near[j]; if ((a.v || 0) === (b.v || 0) || !(a.wide || b.wide || a.lane === b.lane)) continue; const flat = o => o.type === 'a'; if ((a.type === 'r' && flat(b)) || (b.type === 'r' && flat(a))) continue; if (A[0] < B[1] && B[0] < A[1]) bad.add(`${a.type}${a.beat} durch ${b.type}${b.beat}`); }
    for (const [o] of near) if (o.v) for (const g of [...data.gaps, ...data.flights]) if (o.s < g.b && o.s + (o.len || 1) > g.a) bad.add(`${o.type}${o.beat} fährt über das Loch bei ${g.beat}`);
  }
  assert.deepEqual([...bad], []);
});

test('Die Strecke ist überall glatt', () => {
  let last = null; for (let s = path.B(-4); s < path.B(L.beats); s += .5) { const f = path.at(s, newFrame()), now = { p: [...f.p], u: [...f.u] }; assert.ok([...now.p, ...now.u].every(Number.isFinite)); if (last) { assert.ok(Math.abs(len(sub(now.p, last.p)) - .5) < .02, `Sprung bei ${s}`); assert.ok(len(sub(now.u, last.u)) < .12, `Knick bei ${s}`); } last = now; }
});

test('Es geht hoch hinauf und wieder hinunter', () => { assert.ok(y(66) - y(28) > 600); assert.ok(y(133) - y(166) > 550); });

// Diese Zahl steht auch in orte.js, app.js und stats.js
test('Muttern', () => assert.equal(data.nuts.length, 410));
