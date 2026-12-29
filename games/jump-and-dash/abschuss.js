// ── Der Abschuss: vom Loch durch das Rohr in die Kanone und zurück nach oben ──────────────────────────────────────
// Ein kleiner Film am Ende jeder Runde. Die Kamera steht in level11.js (SCHUSS, SCHLUSS), hier bewegen sich Roboter und Kanone.
// Kopfüber ins Loch → bäuchlings durchs Glasrohr gesaugt → er landet auf dem Abzug, duckt sich, drei Lampen → Schuss, Flug, Salto, Landung.
import { THREE } from './gl.js';
import { Glow } from './kit.js';
import { clamp, smooth } from './path.js';
import * as T from './flipperteile.js';
import { FILM, imFilm } from './level11.js';

const { sin, cos, exp, max, PI } = Math, ss = (x, a, b) => smooth(clamp((x - a) / (b - a))), wurf = (b, a, e, h) => b > a && b < e ? h * 4 * (b - a) / (e - a) * (1 - (b - a) / (e - a)) : 0;
export const LAMPEN = [1, 1.7, 2.4], LOS = 3.1; // Schläge der drei Lampen und des Schusses
const hex = c => [1, 3, 5].map(i => (parseInt(c.slice(i, i + 2), 16) / 255) ** 2);
const RINGE = ['#ff2f8a', '#ffb01a', '#28c4ff'];

// Haltung des Roboters: st geht an robot.js, dazu Versatz nach hinten (z), Höhe (y) und Rolle um die eigene Längsachse
export function haltung(b, still) {
  if (!imFilm(b)) return null; const st = { run: 1, flug: 0, hocke: 0 }, o = { st, y: 0, z: 0, rolle: 0 };
  if (b >= FILM[0]) {
    o.y = wurf(b, 102.2, 103.7, 3); if (b < 103.7) st.flip = clamp((b - 102.3) / 1.3) || 1e-4; // Salto ins Loch
    st.rolling = b >= 103.6 && b < 104.7; st.flug = ss(b, 104.6, 105) * (1 - ss(b, 109.5, 109.8)); if (st.flug) { st.run = 0; o.y = 1.1 * st.flug + .15 * sin(b * 4); if (!still) o.rolle = 2 * PI * (ss(b, 105, 106.4) + ss(b, 107.2, 108.6)); } if (b >= 109.7) { o.y = wurf(b, 109.7, 110.8, 2.2); st.flip = b < 110.8 ? clamp((b - 109.7) / 1.05) || 1e-4 : 0; st.run = 0; st.rolling = false; }
    if (b > 111) { st.wave = ss(b, 111, 111.4); st.happy = true; }
  } else if (b < LOS) {
    st.run = 0; st.wave = 1 - ss(b, .3, .8); st.happy = b < .9; st.hocke = ss(b, .8, 1.5); o.z = zug(b); if (b > 2.3) { const k = still ? 0 : (b - 2.3) * .05; o.x = sin(b * 90) * k; o.y = max(0, cos(b * 113) * k); }
  } else {
    st.run = 0; st.flug = ss(b, LOS, LOS + .35) * (1 - ss(b, 11.7, 12.2)); st.hocke = 1 - ss(b, LOS, LOS + .15); o.z = zug(b); o.y = 1.25 * ss(b, LOS, LOS + .8) * (1 - ss(b, 11.6, 13.2)) + .16 * sin(b * 4) * st.flug;
    if (!still) for (const [a, e, v] of [[4.7, 5.7, 1], [7.2, 8.2, -1], [9.6, 10.8, 1]]) if (b > a) o.rolle = b < e ? v * 2 * PI * ss(b, a, e) : 0;
    if (b > 11.8) { const u = clamp((b - 11.8) / 1.5); o.y += wurf(b, 11.8, 13.3, 2.4); st.flip = u < 1 ? u || 1e-4 : 0; st.run = u >= 1 ? 1 : 0; }
  }
  return o;
}
// Wie weit der Abzug zurückgezogen ist: langsam, in drei Rucken, dann schnellt er vor
const zug = b => b < LOS ? 1.1 * LAMPEN.reduce((s, l) => s + ss(b, l - .1, l + .3), 0) : 3.3 * exp(-(b - LOS) * 9);

export function schussbau(w) { // w = Flipper
  const P = w.bahnen.bumper, S0 = w.start = P.B(LOS), hin = (k, s, fn, x = 0, y = 0) => { k.push(); k.m.copy(w.matrix('bumper', s, x, y)); fn(); k.pop(); }, chrom = k => k.set('#eef2f8', { g: 1 }), nacht = k => k.set('#170d2c', { g: .85 }), gold = k => k.set('#ffc53a', { g: 1, e: .1 }), neon = (k, c, ph = 0, e = .9) => k.set(c, { e, g: .4, p: .7, ph });
  w.kanone = new THREE.Group(); w.auffahrt = new THREE.Group(); w.oben.add(w.kanone, w.auffahrt); // nur beim Abschuss sichtbar
  // Die Kanone: Bett, dicke Rippen, die nach vorn weiter werden, Längsholme mit Lauflicht
  w.kit(w.kanone, k => {
    hin(k, S0 - 5, () => { nacht(k).rbox(0, -.5, 0, 12.4, 1.3, 26, .4, 1); gold(k); for (const v of [-1, 1]) k.rbox(v * 6.1, .3, 0, .7, .9, 26, .25, 1); for (let i = 0; i < 9; i++) for (const v of [-1, 1]) neon(k, i % 2 ? '#ffb01a' : '#ff2f6e', i / 9).box(v * 5.2, .16, 11 - i * 2.7, .9, .08, 1.5); });
    for (let i = 0; i < 7; i++) { const s = S0 + 9 + i * 7.5, R = 6 + i * .22; hin(k, s, () => { chrom(k).ring(0, 1.6, 0, R + .5, [.55, .9], 40, 0, -.32, PI + .32, true); gold(k).ring(0, 1.6, .55, R + .62, .2, 40, 7, -.32, PI + .32); neon(k, RINGE[i % 3], -i / 7).ring(0, 1.6, .5, R + .12, .15, 40, 6, -.3, PI + .3).ring(0, 1.6, -.5, R + .12, .1, 40, 6, -.3, PI + .3); for (const v of [-1, 1]) { nacht(k).rbox(v * (R + .5), .2, 0, 1.5, 1.8, 2, .2, 1); gold(k).cyl(v * (R + .5), 1.25, 0, .5, .3, 'y', 14); } for (let j = 1; j < 8; j++) { const a = j / 8 * PI; gold(k).ball(cos(a) * (R + .95), 1.6 + sin(a) * (R + .95), 0, .24, 8); } });
      if (i) for (const a of [.12, .5, .88]) { const p = q => w.ort('bumper', S0 + 9 + q * 7.5, cos(a * PI) * (6.5 + q * .22), 1.6 + sin(a * PI) * (6.5 + q * .22)); chrom(k).beam(p(i - 1), p(i), .3, 8); neon(k, RINGE[(i + 1) % 3], -i / 7).beam(w.ort('bumper', S0 + 9 + i * 7.5 - 7.5, cos(a * PI) * (6.1 + i * .22 - .22), 1.6 + sin(a * PI) * (6.1 + i * .22 - .22)), w.ort('bumper', S0 + 9 + i * 7.5, cos(a * PI) * (6.1 + i * .22), 1.6 + sin(a * PI) * (6.1 + i * .22)), .12, 5); } }
    // Startampel: zwei Masten, die Lampen kommen in schusszug()
    hin(k, S0 + 5, () => { for (const v of [-1, 1]) { chrom(k).cyl(v * 4.7, 2.4, 0, .16, 4.8, 'y', 10); nacht(k).rbox(v * 4.7, 3.2, .1, 1.25, 3.5, .5, .2, 2); gold(k).ring(v * 4.7, 5.2, 0, .3, .09, 16, 6); for (let i = 0; i < 3; i++) chrom(k).ring(v * 4.7, 2.15 + i * 1.05, .38, .43, .06, 20, 6); } });
  }, 60000);
  // Entlang der Abschussbahn: Schwingen aus Licht, dahinter eine Rückwand mit Zacken. In der Kurve oben steht außen eine hohe Bande
  w.kit(w.auffahrt, k => {
    for (let s = S0 + 70, i = 0; s < P.s.bogen - 6; s += 12, i++) for (const v of [-1, 1]) hin(k, s, () => { const c = RINGE[Math.floor(i / 4) % 3]; k.push().move(v * 8.8, 0, 0).turn('z', -v * .38); nacht(k).rbox(0, 1.7, 0, .4, 3.6, 5.2, .1, 1); chrom(k).box(0, 3.55, 0, .55, .2, 5.6); for (const q of [-1, 1]) { neon(k, c, -i / 4).push().move(-v * .24, 1.7, q * .1 - .4).turn('x', q * .8).box(0, q * .95, 0, .08, 2.3, .42).pop(); } k.pop(); });
    const aussen = w.ort('bumper', P.s.bogen + 100, 6, 0)[1] > w.ort('bumper', P.s.bogen + 100, -6, 0)[1] ? 1 : -1; let alt = null; for (let s = P.s.bogen - 4, i = 0; s <= P.s.feld + 4; s += 7, i++) { const q = [[5.6, .2], [7.4, 1.6], [8.4, 4], [8.5, 6.2]].map(([x, y]) => w.ort('bumper', s, aussen * x, y)); if (alt) { for (let j = 1; j < 4; j++) chrom(k).beam(alt[j], q[j], .22, 5); neon(k, RINGE[(i >> 2) % 3], -i / 8).beam(alt[0], q[0], .16, 5); } if (i % 2) { gold(k); for (let j = 1; j < 4; j++) k.beam(q[j - 1], q[j], .2, 5); } if (alt) { neon(k, i % 2 ? '#ffb01a' : '#ff2f8a', -i / 6).beam(alt[1], [0, 1, 2].map(e => (q[2][e] + alt[2][e]) / 2), .15, 5).beam([0, 1, 2].map(e => (q[2][e] + alt[2][e]) / 2), alt[3], .15, 5); } alt = q; }
  }, 90000);
  // Das große Tor, durch das er zurück aufs Feld springt
  const tor = P.B(12.5); w.kit(w.oben, k => hin(k, tor, () => { gold(k).ring(0, 2.4, 0, 7.4, .5, 48, 10); chrom(k).ring(0, 2.4, .5, 6.8, .2, 48, 8); neon(k, '#ff2f8a', 0).ring(0, 2.4, 0, 6.75, .13, 48, 6); neon(k, '#28c4ff', .5).ring(0, 2.4, 0, 8.05, .13, 48, 6); for (let j = 0; j < 16; j++) { const a = j / 16 * 2 * PI; if (sin(a) < -.6) continue; k.push().move(0, 2.4, 0).turn('z', a - PI / 2); neon(k, j % 2 ? '#ffb01a' : '#fff0cf', j / 8).move(0, 8.3, 0).turn('z', PI / 4).box(0, 0, 0, .95, .95, .3).pop(); } }), 20000);
  for (let j = 0; j < 40; j++) { const a = j / 40 * 2 * PI; w.lampe('oben', w.ort('bumper', tor, cos(a) * 7.4, 2.4 + sin(a) * 7.4), j % 2 ? '#fff0cf' : '#ff5aa8', 1.8, 2, j / 10, .15); }
  // Ringe auf dem Weg nach oben: sie leuchten auf, wenn er hindurchfliegt
  w.ringe = []; for (let s = S0 + 96, i = 0; s < P.s.feld - 30; s += 62, i++) w.ringe.push({ s, m: w.matrix('bumper', s, 0, 1.8), c: hex(RINGE[i % 3]).map(Math.sqrt), k: 0 });
  w.pool('schussring', T.schussring, 9); w.pool('ampel', k => k.set('#ffffff', { e: 1, g: .5 }).ball(0, 0, 0, .4, 14), 6);
  { const g = new Glow(); for (let i = 0; i < 6; i++) { const a = i / 6 * PI, x = cos(a), y = sin(a); g.band([0, 0, .5], [0, 0, 1.6], [x * .12, y * .12, 0], [x * .5, y * .5, 0], '#ffb04a', .05, .3).band([0, 0, 1.6], [0, 0, 9], [x * .5, y * .5, 0], [x * .1, y * .1, 0], '#ff7a22', .3, 0); } w.pool('schweif', null, 1, w.group, w.glow, g.finish()); }
}
// Jeder Takt
export function schusszug(w, g, dt, b, z, still) {
  const P = w.P, A = w.m1, X = w.m2, M = w.m3 ??= new THREE.Matrix4(), L = w.bahnen.bumper, s = g.s ?? 0;
  w.kanone.visible = b < 7 || b > 100; w.auffahrt.visible = b < 14.4 && s < L.s.feld + 22 || b > 100; if (!(b < 15 || b > 100)) return; const oben = w.oben.visible;
  if (oben) {
    // Abzug: Teller hinter dem Roboter, die Wendel staucht sich beim Ziehen
    if (b < 15 || b > 110.7) { const v = b > 100 ? 16 * (1 - ss(b, 110.9, 111.8)) : zug(b), t = b > 100 ? s : b < LOS ? L.B(b) : w.start; w.matrix('bumper', t, 0, .95, A); // schiebt sich nach der Landung von hinten an ihn heran
      X.copy(A).multiply(M.makeTranslation(0, 0, 1.15 + v)).multiply(M.makeScale(.5, .5, .6)); P.teller.add(X); X.multiply(M.makeTranslation(0, 0, 1.2)).multiply(M.makeScale(1.05, 1.05, max(2, 17 - v * 2.6))); P.spirale.add(X); }
    // Ampel: rot, rot, rot, dann alles grün
    for (let i = 0; i < 3; i++) for (const v of [-1, 1]) { const an = b > LOS && b < 8 ? 2 : b < LOS && b >= LAMPEN[i] ? 1 : 0, q = an === 1 ? exp(-(b - LAMPEN[i]) * 3) : 0; w.matrix('bumper', w.start + 5, v * 4.7, 2.15 + i * 1.05, A); A.multiply(M.makeTranslation(0, 0, .36)).multiply(M.makeScale(1 + q * .5, 1 + q * .5, .6)); P.ampel.add(A, ...(an === 2 ? [.3, 1, .45] : an ? [1, .2 + q * .5, .16 + q * .5] : [.16, .05, .08]), an ? 1 : .15); }
    for (const r of w.ringe) { const d = r.s - s, da = b < 14 && d < 0; if (da && !r.durch && b > LOS) { r.durch = true; r.k = 1; if (g.state === 'play' && !still) g.kick = max(g.kick || 0, .3); } if (b > 100) r.durch = false; r.k *= exp(-3 * dt); if (d < -60 || d > 470) continue; const q = 1 + r.k * .35; X.copy(r.m).multiply(M.makeRotationZ(z * (still ? 0 : .8) + r.s)).multiply(M.makeScale(7 * q, 7 * q, 7)); P.schussring.add(X, ...r.c, .75 + 1.2 * r.k + .4 * exp(-4 * ((b * 2 - r.s * .01) % 1 + 1) % 1)); }
  }
  const f = g.pose?.st.flug || 0; if (f > .02) { X.copy(g.robot.root.matrix).multiply(M.makeTranslation(0, .75, -1)).multiply(M.makeRotationZ(z * 9)).multiply(M.makeScale(f, f, f * (1 + .15 * sin(z * 50)))); P.schweif.add(X, 1, 1, 1, f * .8); }
}
