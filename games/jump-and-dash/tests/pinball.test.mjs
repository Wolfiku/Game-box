// Pinball: Alle Wege treffen sich, jede gewürfelte Runde ist lösbar, und man sieht früh genug, was kommt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bahnen, bahn, formen, runde, waehle, wuerfel, tempo, fern, imFilm, FORK, WEGE, RUNDE, TEILUNG } from '../level11.js';
import { TREFFB, LOCHB } from '../flipperbahn.js';
import { teiler } from '../gabel.js';
import { haltung } from '../abschuss.js';
import { stadt, saeuleFrei } from '../flipper.js';
import { newFrame, BEAT } from '../path.js';

const B = bahnen(), W = Object.keys(WEGE), ALLE = W.flatMap(w => formen(w).map(a => [w, a, bahn(B, w, a)])), nah = (a, b, e, t) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < e, `${t}: ${a} / ${b}`));
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), n = a => { const l = Math.hypot(...a); return a.map(v => v / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

test('Die drei Wege liegen vor der Gabel und nach dem Treffpunkt genau aufeinander', () => { for (const b of [1, 8, 15, FORK - 1.5, TREFFB + 1, 96, 106, RUNDE - .1]) for (const [w, a, P] of ALLE) nah(P.at(P.B(b), newFrame()).p, B[W[0]].at(B[W[0]].B(b), newFrame()).p, .05, w + a + ' ' + b); });
test('Jede Runde ist schneller, aber mit Obergrenze', () => { for (let r = 1; r < 30; r++) assert.ok(tempo(r + 1) >= tempo(r)); assert.ok(tempo(2) > tempo(1) && tempo(99) <= 1.8); });
test('Gewürfelte Reihen: genug Abstand und immer eine Lösung', () => {
  for (const nr of [1, 2, 4, 7, 12]) for (let i = 0; i < 12; i++) for (const w of W) { const { alle } = runde(nr, wuerfel(nr * 100 + i), B, { weg: w }); for (const a in alle) { let last = -9; for (const r of alle[a].rows) { assert.ok(r.beat - last >= 1.49, `Runde ${nr} ${w}${a}: ${last} → ${r.beat}`); last = r.beat; assert.ok([...r.code].some(c => c !== 'x' && c !== 'X'), `${r.code} ist zu`); } } }
});
test('Die Maschine wählt meist Bumper-Stadt oder Rampe, den Keller nur selten und nie dreimal dasselbe', () => {
  const r = wuerfel(3), v = [], n = {}; for (let i = 0; i < 3000; i++) { const w = waehle(r, v); assert.ok(!(v.at(-1) === w && v.at(-2) === w)); v.push(w); n[w] = (n[w] || 0) + 1; } assert.ok(n.keller > 60 && n.keller < 300, `Keller ${n.keller}`); assert.ok(Math.abs(n.bumper - n.rampe) < 300);
});
test('Abzweigungen: davor liegt in allen Formen dasselbe, dahinter gehen die Bahnen auseinander und kommen genau wieder zusammen', () => {
  for (const w of ['bumper', 'rampe']) TEILUNG[w].forEach(([s, j], i) => { const P = bahn(B, w, '00'), Q = bahn(B, w, i ? '01' : '10'), o = (R, b) => R.at(R.B(b), newFrame()).p; nah(o(P, s - 1.2), o(Q, s - 1.2), .3, `${w} davor`); nah(o(P, j + 1), o(Q, j + 1), .6, `${w} danach`); assert.ok(Math.hypot(...o(P, (s + j) / 2).map((v, k) => v - o(Q, (s + j) / 2)[k])) > 25, `${w} getrennt`);
    for (let d = 0; d < 60; d += 3) { const a = P.s['s' + (i + 1)] + d, [l, r] = teiler(P, Q, [1, 1, 1]).rand(a); assert.ok(l <= .1 && r >= -.1, `${w} ${d}: ${l} ${r}`); } });
  for (const w of ['bumper', 'rampe']) { const { alle } = runde(3, wuerfel(5), B, { weg: w }), S = TEILUNG[w][0][0], f = a => JSON.stringify([alle[a].obstacles.filter(o => o.beat < S).map(o => [o.beat, o.x, +o.s0.toFixed(1)]), alle[a].kugeln.filter(k => k.beat < S).map(k => k.beat)]); for (const a in alle) assert.equal(f(a), f('00')); }
});
test('Die Wege kommen sich nirgends zu nahe', () => {
  for (const [w, a, P] of ALLE) { const q = i => [0, 1, 2].map(k => P.P[i * 3 + k]); for (let i = Math.round(P.s.gabel / P.ds); i < P.s.treff / P.ds; i += 5) for (let j = i + 60; j < P.s.treff / P.ds; j += 5) { if ([[P.s.auf - 20, P.s.looping + 20]].some(([x, y]) => i * P.ds > x && j * P.ds < y)) continue; // in den Loopings selbst liegt die Ausfahrt neben der Einfahrt
      const A = q(i), C = q(j), h = Math.hypot(A[0] - C[0], A[2] - C[2]); if (h < 8) assert.ok(Math.abs(A[1] - C[1]) > 7.5 || Math.abs(P.T[i * 3 + 1]) > .5 || Math.abs(P.T[j * 3 + 1]) > .5 || P.U[i * 3 + 1] < .8 || P.U[j * 3 + 1] < .8, `${w}${a} bei ${i} und ${j}: ${h.toFixed(1)} m, Höhe ${A[1].toFixed(1)} und ${C[1].toFixed(1)}`); } }
});
test('Kein Bumper steht in der Abschussbahn, und Säulen in einer Bahn werden erkannt', () => {
  const P = B.bumper, f = newFrame(); for (const [x, z, R] of stadt(B)) for (let s = 40; s < P.s.bogen; s += 4) { P.at(s, f); assert.ok(Math.hypot(f.p[0] - x, f.p[2] - z) > R + 4, `Bumper ${x}/${z}`); }
  for (const [w, a, Q] of ALLE) for (let s = Q.s.gabel + 40; s < Q.s.treff; s += 40) { Q.at(s, f); if (f.p[1] > -5) assert.ok(!saeuleFrei(B, f.p[0], f.p[2], f.p[1] + 6), `${w}${a} ${s}`); }
});
test('Der Film: Haltung ohne Sprünge, danach steht der Roboter wieder normal', () => {
  assert.equal(haltung(20), null); let v = null; for (let b = LOCHB - 1; b < RUNDE + 14; b += .02) { const h = haltung(b % RUNDE); if (v && h) { assert.ok(Math.abs(h.y - v.y) < .35, `Höhe springt bei ${b % RUNDE}: ${v.y} → ${h.y}`); assert.ok(Math.abs(h.z - v.z) < .8, `Abzug springt bei ${b % RUNDE}`); } v = h; } assert.ok(imFilm(5) && imFilm(LOCHB) && !imFilm(FORK));
  const K = B.bumper.level.camera, [a, e] = [K[0], K.at(-1)]; assert.deepEqual(a.slice(1), e.slice(1));
});
test('Die Bahn ist in Runde 1 mindestens 1,4 s vorher frei zu sehen', () => {
  const bu = stadt(B);
  for (const [w, form, P] of ALLE) { const K = P.level.camera, key = b => { for (let i = 1; i < K.length; i++) if (b < K[i][0]) { let f = (b - K[i - 1][0]) / (K[i][0] - K[i - 1][0]); f = f * f * (3 - 2 * f); return K[i].map((v, j) => K[i - 1][j] + (v - K[i - 1][j]) * f); } return [...K.at(-1)]; };
    for (let b = 17; b < 102; b += .5) { if (WEGE[w].frei.some(([a, e]) => b > a && b < e) || WEGE[w].looping && +form[1] === 0 && b >= 73 && b < 82) continue; let da = 0;
      for (let d = .3; d < 5; d += .1) { const now = b - d, k = key(now), z = fern(1, now), s = P.B(now), c = P.at(s - k[1] - z[0], newFrame()), l = P.at(s + k[4] + z[2], newFrame()), C = c.p.map((v, i) => v + c.u[i] * (k[2] + z[1])), ax = n(sub(l.p.map((v, i) => v + l.u[i] * k[9]), C)), ri = n(cross(ax, c.u)), up = cross(ri, ax), a = 390 / 760, ty = Math.tan((Math.min(86, 2 * Math.atan(Math.tan(.405) / a) * 57.3) + k[6] * .62) * Math.PI / 360), T = P.at(P.B(b), newFrame()), D = sub(T.p.map((v, i) => v + T.u[i] * 1.2), C), t = dot(D, ax);
        if (t <= 0 || Math.abs(dot(D, ri) / t / ty / a) > .97 || Math.abs(dot(D, up) / t / ty) > .97) break; let frei = true; for (const [x, y, R] of bu) for (let u = 0; u < 1; u += 1 / 60) { const h = C[1] + D[1] * u; if (h > 0 && h < R * .84 && Math.hypot(C[0] + D[0] * u - x, C[2] + D[2] * u - y) < R) frei = false; } if (!frei) break; da = d * BEAT / tempo(1); }
      assert.ok(da >= 1.4, `${w}${form}, Schlag ${b}: ${da.toFixed(2)} s`); } }
});
