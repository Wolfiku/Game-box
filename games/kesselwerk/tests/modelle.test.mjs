// ── Kesselwerk: Tests der Modelle ────────────────────────────────────────────
//   node --test games/kesselwerk/tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { model, BELT_TOP } from '../models.js';

test('Der Gurt ist auf Geraden und in beiden Kurven geschlossen', () => {
  for (const [name, s] of [['band', 0], ['band1', -1], ['band2', 1]]) for (const lite of [false, true]) {
    const g = model(name, lite), P = g.attributes.position, I = g.index.array, T = [];
    for (let i = 0; i < I.length; i += 3) { const v = [0, 1, 2].map(j => [P.getX(I[i + j]), P.getY(I[i + j]), P.getZ(I[i + j])]); if (v.every(p => Math.abs(p[1] - BELT_TOP) < 0.002)) T.push(v); }
    // Von oben gesehen muss jeder Punkt der Fläche in einem Dreieck liegen, dessen Vorderseite oben ist
    const side = (p, q, x, z) => (q[2] - p[2]) * (x - p[0]) - (q[0] - p[0]) * (z - p[2]);
    let open = 0, all = 0;
    for (let x = -0.49; x < 0.5; x += 0.03) for (let z = -0.49; z < 0.5; z += 0.03) {
      if ((s ? Math.abs(Math.hypot(x - s * 0.5, z + 0.5) - 0.5) : Math.abs(x)) > 0.31) continue;
      all++; if (!T.some(([a, b, c]) => side(a, b, c[0], c[2]) > 1e-7 && side(a, b, x, z) >= -1e-6 && side(b, c, x, z) >= -1e-6 && side(c, a, x, z) >= -1e-6)) open++;
    }
    assert.ok(all > 300); assert.equal(open, 0, `${name}${lite ? ' (fern)' : ''}: ${open} von ${all} Punkten offen`);
  }
});
