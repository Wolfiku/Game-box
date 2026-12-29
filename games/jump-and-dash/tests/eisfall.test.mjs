// Prüft den Eisfall ohne Browser: node --test games/jump-and-dash/tests/eisfall.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Path, BEAT, newFrame } from '../path.js';
import { LEVEL6 } from '../level6.js';
import { LEVEL9 } from '../level9.js';
import { layout, spot } from '../things.js';

// Federsprünge heben von selbst ab: sie verlangen keine Eingabe und zählen nicht als Reihe
const fest = K => K.rows.filter(r => r[1] !== 'hhh');
const len = v => Math.hypot(...v), sub = (a, b) => a.map((x, i) => x - b[i]), wege = [['Der Eisfall', LEVEL9]].map(([name, L]) => { const path = new Path(L); return { name, L, path, data: layout(L, path) }; });

for (const { name, L, path, data } of wege) {
  test(`${name}: 135 Sekunden am Stück`, () => assert.equal(L.beats * BEAT, 135));

  test(`${name}: zweites Level von Welt 2, luftiger als der Hafen`, () => { const luft = K => { const Z = fest(K), d = Z.slice(1).map((r, i) => r[0] - Z[i][0]).filter(v => v < 2.2); return d.reduce((a, b) => a + b) / d.length; }; assert.ok(luft(L) >= luft(LEVEL6) + .05, `${luft(L).toFixed(2)} gegen ${luft(LEVEL6).toFixed(2)}`); });

  test(`${name}: jede Reihe ist schaffbar und lässt genug Zeit`, () => fest(L).forEach(([beat, code, line], i, Z) => {
    assert.ok(!'xaLkp'.includes(code[line]), `Schlag ${beat}: die Ideallinie ist versperrt`);
    const next = Z[i + 1]; if (next) { assert.ok((next[0] - beat) * BEAT >= .55, `Schlag ${beat}: nur ${((next[0] - beat) * BEAT).toFixed(2)} s bis zur nächsten Reihe`); assert.ok(Math.abs(next[2] - line) * .55 <= (next[0] - beat) * BEAT, `Schlag ${beat}: zu weit zur Seite`); }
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
  test(`${name}: Muttern`, () => assert.equal(data.nuts.length, 499));

  test(`${name}: kein Film vor dem Lauf`, () => assert.ok(!L.vorfilm));

  test(`${name}: nach jedem Federsprung liegt ein Landeplatz bereit`, () => { const H = data.huepfer; assert.equal(H.length, 4); H.forEach((h, i) => { if (H[i + 1]) assert.ok(H[i + 1].beat - h.end >= .5, `Schlag ${h.beat}`); assert.ok(!data.obstacles.some(o => o.beat > h.beat && o.beat <= h.end), `Schlag ${h.beat}: Hindernis in der Luft`); }); });
}

test('die Abfrage für den Schlitten heißt nur im Eisfall so, sonst verschwindet der Roboter', async () => {
  // Im Schneelevel hieß eine Funktion der Kulisse genauso: Der Roboter bekam unmögliche Werte und war unsichtbar
  const { readFileSync, readdirSync } = await import('node:fs'), ort = new URL('../', import.meta.url), da = readdirSync(ort).filter(f => f.endsWith('.js') && /^  schlittenSitz\(/m.test(readFileSync(new URL(f, ort), 'utf8')));
  assert.deepEqual(da, ['fallwelt.js']); assert.match(readFileSync(new URL('game.js', ort), 'utf8'), /world\.schlittenSitz\?\.\(beat\)/);
});
