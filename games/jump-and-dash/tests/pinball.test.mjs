// Pinball: Alle Wege treffen sich, jede gewürfelte Runde ist lösbar, und man sieht früh genug, was kommt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bahnen, runde, wuerfel, tempo, fern, FORK, WEGE, RUNDE } from '../level11.js';
import { TREFFB } from '../flipperbahn.js';
import { saum, LANG } from '../gabel.js';
import { stadt } from '../flipper.js';
import { newFrame, BEAT } from '../path.js';

const B = bahnen(), W = Object.keys(WEGE), nah = (a, b, e, t) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < e, `${t}: ${a} / ${b}`));
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), n = a => { const l = Math.hypot(...a); return a.map(v => v / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

test('Die drei Wege liegen vor der Gabel und nach dem Treffpunkt genau aufeinander', () => { for (const b of [1, 8, 15, FORK - 1, TREFFB + 1, 80, 90, RUNDE - .1]) for (const w of W.slice(1)) nah(B[w].at(B[w].B(b), newFrame()).p, B[W[0]].at(B[W[0]].B(b), newFrame()).p, .05, w + ' ' + b); });
test('Jede Runde ist schneller, aber mit Obergrenze', () => { for (let r = 1; r < 30; r++) assert.ok(tempo(r + 1) >= tempo(r)); assert.ok(tempo(2) > tempo(1) && tempo(99) <= 1.8); });
test('Gewürfelte Reihen: genug Abstand und immer eine Lösung', () => {
  for (const nr of [1, 2, 4, 7, 12]) for (let i = 0; i < 12; i++) { const alle = runde(nr, wuerfel(nr * 100 + i), B); for (const w of W) { let last = -9; for (const r of alle[w].rows) { assert.ok(r.beat - last >= 1.49, `Runde ${nr} ${w}: ${last} → ${r.beat}`); last = r.beat; assert.ok([...r.code].some(c => c !== 'x' && c !== 'X'), `${r.code} ist zu`); } } }
});
test('Die Bahn ist in Runde 1 mindestens 1,5 s vorher frei zu sehen', () => {
  const bu = stadt(B);
  for (const w of W) { const P = B[w], K = P.level.camera, key = b => { for (let i = 1; i < K.length; i++) if (b < K[i][0]) { let f = (b - K[i - 1][0]) / (K[i][0] - K[i - 1][0]); f = f * f * (3 - 2 * f); return K[i].map((v, j) => K[i - 1][j] + (v - K[i - 1][j]) * f); } return [...K.at(-1)]; };
    for (let b = 17; b < 86; b += .5) { if (WEGE[w].frei.some(([a, e]) => b > a && b < e)) continue; let da = 0;
      for (let d = .3; d < 5; d += .1) { const now = b - d, k = key(now), z = fern(1, now), s = P.B(now), c = P.at(s - k[1] - z[0], newFrame()), l = P.at(s + k[4] + z[2], newFrame()), C = c.p.map((v, i) => v + c.u[i] * (k[2] + z[1])), ax = n(sub(l.p.map((v, i) => v + l.u[i] * k[9]), C)), ri = n(cross(ax, c.u)), up = cross(ri, ax), a = 390 / 760, ty = Math.tan((Math.min(86, 2 * Math.atan(Math.tan(.405) / a) * 57.3) + k[6] * .62) * Math.PI / 360), T = P.at(P.B(b), newFrame()), D = sub(T.p.map((v, i) => v + T.u[i] * 1.2), C), t = dot(D, ax);
        if (t <= 0 || Math.abs(dot(D, ri) / t / ty / a) > .97 || Math.abs(dot(D, up) / t / ty) > .97) break; let frei = true; for (const [x, y, R] of bu) for (let u = 0; u < 1; u += 1 / 60) { const h = C[1] + D[1] * u; if (h > 0 && h < R * .84 && Math.hypot(C[0] + D[0] * u - x, C[2] + D[2] * u - y) < R) frei = false; } if (!frei) break; da = d * BEAT / tempo(1); }
      assert.ok(da >= 1.5, `${w}, Schlag ${b}: ${da.toFixed(2)} s`); } }
});
test('Hinter der Gabel überlappen sich die Wege nicht, und auf der gewählten Spur ist immer Boden', () => {
  const ort = (w, d, x) => { const f = B[w].at(B[w].s.gabel + d, newFrame()); return [f.p[0] + f.r[0] * x, f.p[2] + f.r[2] * x]; };
  for (let d = 0; d <= LANG; d++) { const [b, r, k] = W.map(w => saum(w, d)); assert.ok(ort('bumper', d, b[1])[0] <= ort('rampe', d, r[0])[0] + .06, `links ${d}`); assert.ok(ort('rampe', d, r[1])[0] <= ort('keller', d, k[0])[0] + .06, `rechts ${d}`); [b, r, k].forEach(([l, e], i) => assert.ok(l <= (i - 1) * 2.3 - 1.1 && e >= (i - 1) * 2.3 + 1.1)); }
  for (const w of W) { const [l, r] = saum(w, B[w].B(FORK + 1.6) - B[w].s.gabel); assert.ok(l < -2.9 && r > 2.9, `${w} ist beim Freigeben breit genug: ${l} ${r}`); }
});
