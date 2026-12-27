// Prüft den Freizeitpark ohne Browser: node --test games/jump-and-dash/tests/park.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Path, BEAT, newFrame } from '../path.js';
import { LEVEL5 as L } from '../level5.js';
import { layout, spot } from '../things.js';

const path = new Path(L), data = layout(L, path), len = v => Math.hypot(...v), sub = (a, b) => a.map((x, i) => x - b[i]), wet = b => L.water.some(w => b > w[0] && b < w[1]);

test('Der Freizeitpark dauert 120 Sekunden', () => assert.equal(L.beats * BEAT, 120));

test('Jede Reihe ist schaffbar und lässt genug Zeit bis zur nächsten', () => {
  const rows = L.rows.filter(r => !/[ft]/.test(r[1]) && !r[3]?.dach); rows.forEach(([beat, code, line], i) => {
    assert.match(code, /^([_jrxcdakT]{3}|FFF|bbb)$/, `Schlag ${beat}`); assert.ok(!'xka'.includes(code[line]), `Schlag ${beat}: die Ideallinie ist versperrt`);
    const next = rows[i + 1]; if (!next) return; const zeit = (next[0] - beat) * BEAT, weg = Math.abs(next[2] - line);
    // Ein Sprung oder eine Rolle dauert .62 s. Hinter einem Balken über die ganze Breite sieht man erst danach, was kommt
    const min = Math.max(.64, code === 'rrr' ? 1.3 : 0, weg > 1 ? 1.2 : 0); assert.ok(zeit >= min, `Schlag ${beat}: nur ${zeit.toFixed(2)} s bis zur nächsten Reihe`);
  });
});

test('Der Freizeitpark ist dicht: über 80 Reihen und fast jede verlangt etwas', () => {
  const rows = L.rows.filter(r => !/[ft]/.test(r[1])); assert.ok(rows.length > 80, `${rows.length}`); assert.ok(rows.filter(([, code, line], i) => /[^_]/.test(code[line]) || rows[i - 1]?.[2] !== line).length / rows.length > .9);
});

test('In Drehungen und Loopings steht nichts im Weg', () => { for (const [a, b] of [...L.roll, ...L.loops]) for (const r of L.rows) if (r[0] !== 54.2) assert.ok(r[0] < a - .9 || r[0] > b + .9, `Schlag ${r[0]} liegt in der Drehung ${a} bis ${b}`); });

test('Klaviertasten und Achterbahnwagen bilden einen Weg: überlappen oder springen', () => {
  for (const art of ['f', 't']) {
    const way = data.decks.filter(d => d.type.toLowerCase() === art && data.rows.some(r => r.beat === d.beat && r.line === d.lane)); assert.ok(way.length > 4);
    way.forEach((d, i) => { const n = way[i + 1]; assert.ok(d.len > 18 && d.len < 100, `Schlag ${d.beat}: ${d.len.toFixed(1)} lang`); if (!n) return; const over = (d.end - n.beat) * BEAT;
      if (over > 0) { assert.equal(Math.abs(n.lane - d.lane), 1, `Schlag ${n.beat}`); assert.ok(over >= .45, `Schlag ${n.beat}: nur ${over.toFixed(2)} s zum Wischen`); } else { assert.ok(-over > .15 && -over < .45, `Schlag ${d.beat}: Lücke ${(-over).toFixed(2)} s`); assert.ok(n.lane === d.lane || d.v === 0, `Schlag ${n.beat}: Sprung zur Seite`); } });
  }
  assert.ok(data.decks.filter(d => d.type === 'f').at(-1).end >= L.water[0][1]);
  for (let t = 110 * BEAT; t < 184 * BEAT; t += .1) for (let l = 0; l < 3; l++) { const q = data.decks.filter(d => d.lane === l).map(d => [spot(d, t), d.len, d.beat]).filter(d => d[0] + d[1] > path.S(t) - 5); for (let i = 1; i < q.length; i++) assert.ok(q[i][0] - q[i - 1][0] - q[i - 1][1] > -.5, `${q[i - 1][2]} und ${q[i][2]} bei Schlag ${(t / BEAT).toFixed(1)}`); }
});

test('Die Strecke ist überall glatt', () => {
  let last = null; for (let s = path.B(-4); s < path.B(L.beats); s += .5) { const f = path.at(s, newFrame()), now = { p: [...f.p], u: [...f.u] }; assert.ok([...now.p, ...now.u].every(Number.isFinite)); if (last) { assert.ok(Math.abs(len(sub(now.p, last.p)) - .5) < .03, `Sprung bei ${s}`); assert.ok(len(sub(now.u, last.u)) < .12, `Knick bei ${s}`); } last = now; }
});

test('Die Strecke kommt sich selbst nicht zu nahe und taucht nie in den Boden', () => {
  const P = []; for (let s = path.B(-4); s < path.B(L.beats); s += 4) P.push([s, [...path.at(s, newFrame()).p]]); for (const [s, p] of P) assert.ok(p[1] > -.4, `Strecke ${s.toFixed(0)}: Höhe ${p[1].toFixed(1)}`);
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) if (P[j][0] - P[i][0] > 60) assert.ok(len(sub(P[j][1], P[i][1])) > 11.5, `${P[i][0].toFixed(0)} und ${P[j][0].toFixed(0)}`);
});

// Diese Zahl steht auch in orte.js, app.js und stats.js
test('Muttern', () => assert.equal(data.nuts.length, 448));
test('Keine Mutter schwebt über dem Wasser, ohne dass eine Taste oder ein Sprung dort ist', () => { for (const n of data.nuts) { const b = n.T / BEAT; if (!wet(b) || n.y > 1.6) continue; assert.ok(data.decks.some(d => b >= d.beat && b <= d.end && (d.lane - 1) * 2.3 === n.x), `Mutter bei ${b}`); } });
