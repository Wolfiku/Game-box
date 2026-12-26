// Prüft das Level ohne Browser: node --test games/jump-and-dash/tests/level.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Path, BEAT, newFrame } from '../path.js';
import { LEVEL } from '../level1.js';
import { layout } from '../things.js';

const path = new Path(LEVEL), data = layout(LEVEL, path), len = v => Math.hypot(...v), sub = (a, b) => a.map((x, i) => x - b[i]);

test('Das Level dauert 120 Sekunden', () => assert.equal(LEVEL.beats * BEAT, 120));

test('Jede Reihe hat eine freie Ideallinie und genug Abstand zur nächsten', () => {
  LEVEL.rows.forEach(([beat, code, line], i) => {
    assert.match(code, /^[_jrxcds]{3}$/, `Schlag ${beat}`);
    assert.ok(!'xs'.includes(code[line]), `Schlag ${beat}: die Ideallinie steht vor einem Block`);
    const next = LEVEL.rows[i + 1];
    if (next) assert.ok((next[0] - beat) * BEAT >= 1.2, `Schlag ${beat}: weniger als 1,2 Sekunden bis zur nächsten Reihe`);
    else assert.ok(beat < LEVEL.gate);
  });
});

test('Die Strecke ist überall glatt', () => {
  let last = null;
  for (let s = path.B(-10); s < path.B(LEVEL.beats); s += .5) {
    const f = path.at(s, newFrame()), now = { p: [...f.p], u: [...f.u] };
    assert.ok([...now.p, ...now.u].every(Number.isFinite), `keine Zahl bei ${s}`);
    if (last) {
      assert.ok(Math.abs(len(sub(now.p, last.p)) - .5) < .02, `Sprung bei ${s}`);
      assert.ok(len(sub(now.u, last.u)) < .12, `Knick bei ${s}`);
    }
    last = now;
  }
});

// Diese Zahl steht auch in app.js und stats.js der Game-Box
test('397 Muttern', () => assert.equal(data.nuts.length, 397));
