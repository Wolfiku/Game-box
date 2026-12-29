// ── Die Gabelung: Die Maschine wählt, wohin es geht ───────────────────────────────────────────────────────────────
// Drei Tore mit Schild und Wahrzeichen (Bumper, Silberkugel, Zahnrad). Das Licht springt zwischen ihnen hin und her und bleibt bei
// einem stehen, dann rollt sich die Bahn bis zu diesem Tor aus. Die Wege zu den anderen beiden bleiben zu.
import { THREE } from './gl.js';
import { WEGE } from './level11.js';
import { FL } from './flipperlicht.js';
import { newFrame, clamp, smooth } from './path.js';

const { sin, cos, abs, max, min, PI } = Math, W = 3.45, D3 = W / 3, ss = (x, a, b) => smooth(clamp((x - a) / (b - a))), lerp = (a, b, f) => a + (b - a) * f;
const WEG = Object.keys(WEGE), hex = c => [1, 3, 5].map(i => (parseInt(c.slice(i, i + 2), 16) / 255) ** 2), GOLD = hex('#ffb01a'), FARBE = WEG.map(w => hex(WEGE[w].farbe));
const CHROM = '#eef2f8', NACHT = '#170d2c';
export const VOR = 112, LANG = 48, TOR = 47, WAHL = [19, 23.2]; // Pfeile davor, Länge des Stücks bis zum Tor, Ort der Tore, Schläge der Auslosung

// Aussehen der Bahn für strasse(): Kanten, Farben der drei Spuren, Stärke der Weichenpfeile
export const vorne = g => ({ rand: () => [-W, W, 1, 1], farbe: () => [GOLD, GOLD, GOLD], kraft: s => ss(s - g, -VOR, -30) });
export const zweig = (weg, g) => { const c = FARBE[WEG.indexOf(weg)]; return { rand: () => [-W, W, 1, 1], farbe: () => [c, c, c], kraft: s => 1 - ss(s - g, 26, LANG) }; };
// Abzweigung: Wo sich zwei Bahnen noch überdecken, reicht jede nur bis zur Mitte dazwischen. So entsteht ein sauberes Y
export const teiler = (P, Q, farbe) => { const a = newFrame(), b = newFrame(); return { farbe: () => [farbe, farbe, farbe], kraft: () => -3, rand: s => { P.at(s, a); let m = 1e9, v = 0; const von = Math.max(P.s.gabel, s - 60); for (let q = von; q < von + 120; q++) { for (const u of s > (P.s.j2 + P.s.s2) / 2 ? [q - P.s.treff + Q.s.treff] : s > (P.s.j1 + P.s.s1) / 2 ? [q - P.s.j1 + Q.s.j1] : [q]) { Q.at(u, b); const d = [0, 1, 2].map(i => b.p[i] - a.p[i]), l = Math.hypot(...d); if (l < m) { m = l; v = d[0] * a.r[0] + d[1] * a.r[1] + d[2] * a.r[2]; } } } const h = m / 2, k = ss(h, W, W + .7), x = min(W, h + .05); return v > 0 ? [-W, x, 1, k] : [-x, W, k, 1]; } }; };

// Öffnung im Spielfeld, links und rechts von der Bahn, d Meter hinter der Gabel
const oeffnung = d => [W + .55 + 6.6 * ss(d, 34, 58), W + .55 + 6.6 * ss(d, 22, 46)];
// Umriss eines Lochs als offene Linie [x, z]: links hinunter, rund um das tiefe Ende, rechts zurück. aus = Ausfahrt, dort liegt das tiefe Ende vorn
export function lochlinie(P, aus) {
  const f = newFrame(), L = [], R = [], g = P.s.gabel, z = P.s.treff, S = []; for (let s = aus ? P.s.b2 : g + 20; s < (aus ? z + 10 : P.s.b1); s += 2) { P.at(s, f); if (f.p[1] > -15 && f.p[1] < -.1) S.push(s); }
  if (aus) S.reverse(); S.forEach(s => { P.at(s, f); const [a, b] = aus ? [1, 1].map(() => lerp(W + .6, 10.6, ss(z - s, 14, 46))) : oeffnung(s - g); L.push([f.p[0] - f.r[0] * a, f.p[2] - f.r[2] * a]); R.push([f.p[0] + f.r[0] * b, f.p[2] + f.r[2] * b]); });
  P.at(S.at(-1), f); const v = aus ? -1 : 1, h = 10.6, l = Math.hypot(f.t[0], f.t[2]); for (let i = 1; i < 12; i++) { const w = i / 12 * PI - PI / 2; L.push([f.p[0] + f.r[0] * sin(w) * h + f.t[0] / l * cos(w) * h * v, f.p[2] + f.r[2] * sin(w) * h + f.t[2] / l * cos(w) * h * v]); }
  return [...L, ...R.reverse()];
}
// Leuchtlinien, die auf dem Feld neben der Bahn herlaufen und mit ihr auseinandergehen
export function linien(B) { const f = newFrame(), o = []; for (const [w, v] of [['bumper', -1], ['keller', 1]]) for (let j = 0; j < 4; j++) { const P = B[w], L = []; for (let d = -70; d < 62; d += 3) { P.at(P.s.gabel + d, f); const x = v * (v > 0 && d > 14 ? max(8, oeffnung(d)[1] + 3) + j * 3 : 8 + j * 3); L.push([f.p[0] + f.r[0] * x, f.p[2] + f.r[2] * x]); } o.push(L); } return o; }

export function gabelbau(w) { // w = Flipper
  const B = w.bahnen, g = B.bumper.s.gabel, viereck = (k, a, b, c, d) => { const u = b.map((v, i) => v - a[i]), t = d.map((v, i) => v - a[i]), n = [u[1] * t[2] - u[2] * t[1], u[2] * t[0] - u[0] * t[2], u[0] * t[1] - u[1] * t[0]]; k.room(8, 12); for (const s of [1, -1]) { const o = k.n; for (const p of [a, b, c, d]) k.v(...p, n[0] * s, n[1] * s, n[2] * s, 0, 0); s > 0 ? (k.tri(o, o + 1, o + 2), k.tri(o, o + 2, o + 3)) : (k.tri(o, o + 2, o + 1), k.tri(o, o + 3, o + 2)); } };
  const auf = (p, y) => [p[0], y, p[2]], ort = (weg, d, x, y = 0) => w.ort(weg, g + d, x, y);
  // Kragen um beide Löcher: Schacht, Rand aus Lack, Leuchtkante mit Lampen
  w.kit(w.oben, k => { for (const L of [lochlinie(B.keller), lochlinie(B.keller, 1)]) { const n = L.length, out = L.map((p, i) => { const a = L[max(0, i - 1)], b = L[min(n - 1, i + 1)], x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z) || 1; return [z / l, -x / l]; }), m = [L.reduce((a, p) => a + p[0], 0) / n, L.reduce((a, p) => a + p[1], 0) / n], i0 = n >> 2, v = (L[i0][0] - m[0]) * out[i0][0] + (L[i0][1] - m[1]) * out[i0][1] > 0 ? 1 : -1, br = i => .25 + .75 * min(1, min(i, n - 1 - i) / 6), q = (i, o, y) => [L[i][0] + out[i][0] * o * br(i) * v, y, L[i][1] + out[i][1] * o * br(i) * v];
    for (let i = 1; i < n; i++) { const j = i - 1; k.set(i % 4 < 2 ? '#ffc21a' : NACHT, { g: .7, e: i % 4 < 2 ? .1 : 0 }); viereck(k, q(j, .15, .30), q(i, .15, .30), q(i, 1.25, .22), q(j, 1.25, .22)); k.set(NACHT, { g: .8 }); viereck(k, q(j, 1.25, .22), q(i, 1.25, .22), q(i, 1.6, -.1), q(j, 1.6, -.1)); viereck(k, q(j, .15, -3.4), q(i, .15, -3.4), q(i, .15, .3), q(j, .15, .3)); k.set('#9dff3a', { e: .9, g: .4, p: .5, ph: i / 12 }).beam(q(j, .1, .3), q(i, .1, .3), .2, 5); } } }, 40000);
  // Unterbau der Rampe: ein fester Keil bis zum Tor, mit Rippen aus Licht
  const halb = () => W + .36; w.kit(w.gabeln.rampe, k => { for (let d = 8; d < TOR; d += 3) { const e = min(TOR, d + 3); for (const v of [-1, 1]) { const a = ort('rampe', d, v * halb(d), -.12), b = ort('rampe', e, v * halb(e), -.12); k.set('#33135c', { g: .85, e: .03 }); viereck(k, auf(a, -.4), auf(b, -.4), b, a); k.set('#35d6ff', { e: .75, g: .4, p: .7, ph: d / 24 }).beam(a, b, .05 + .11 * ss(d, 8, 20), 5); if (a[1] > 1.4) k.set(v < 0 ? '#ff3d7f' : '#9dff3a', { e: .7, g: .4, p: .7, ph: d / 24 }).beam([a[0] + v * .08, .2, a[2]], [b[0] + v * .08, a[1] - .8, b[2]], .14, 5); } } const [a, b] = [-1, 1].map(v => ort('rampe', TOR, v * halb(TOR), -.12)); k.set('#33135c', { g: .85 }); viereck(k, auf(a, -.4), auf(b, -.4), b, a); });
  // Zunge zwischen Bumper-Stadt und Rampe
  const lk = d => ort('bumper', d, W + .5), rk = d => ort('rampe', d, -halb(d) - .1); w.kit(w.oben, k => { const D = []; for (let d = 34; d <= 50; d += 3) { const a = auf(lk(d), .42), b = auf(rk(min(d, TOR)), .42); if (b[0] - a[0] > .3) D.push([a, b]); } D.forEach(([a, b], i) => { if (!i) return; const [c, e] = D[i - 1]; k.set('#2a0f46', { g: .9 }); viereck(k, c, e, b, a); viereck(k, auf(c, -.1), c, a, auf(a, -.1)); k.set(CHROM, { g: 1 }).beam(c, a, .16, 6); if (b[0] - a[0] > 1.2) { const m = [(c[0] + e[0]) / 2, .56, (c[2] + e[2]) / 2]; k.set('#ffd45a', { e: .9, g: .4, p: .7, ph: -i / 6 }).beam(auf(a, .5), m, .2, 5).beam(m, auf(b, .5), .2, 5); } }); });
  { const d = 43, a = lk(d), b = rk(d), R = (b[0] - a[0]) * .36; w.zunge = [(a[0] + b[0]) / 2, (a[2] + b[2]) / 2, max(1.2, R)]; }
  // Geländer außen: führen von der geraden Bahn nach links und rechts hinaus
  w.kit(w.oben, k => { for (const [weg, v, c] of [['bumper', -1, '#ff3d7f'], ['keller', 1, '#9dff3a']]) { let alt = null; for (let d = -56; d <= TOR + 2; d += 6) { const x = v < 0 ? -(6 + 2.4 * ss(d, -8, -56)) : max(6 + 2.4 * ss(d, -8, -56), d > 14 ? oeffnung(d)[1] + 2.3 : 0), p = auf(ort(weg, d, x), 2.5); if (alt) { k.set(CHROM, { g: 1 }).beam(alt, p, .34, 6); k.set(c, { e: .85, g: .4, p: .6, ph: d / 40 }).beam(auf(alt, 1.5), auf(p, 1.5), .2, 5).beam(auf(alt, .55), auf(p, .55), .2, 5); } k.set(CHROM, { g: 1 }).cyl(p[0], 1.3, p[2], .24, 2.6, 'y', 7); w.lampe('oben', auf(p, 2.95), c, 1.9, 1, -d / 24, .3); alt = p; } } });
  // Die drei Tore
  const f = newFrame(), rahmen = (weg, dreh, y = 0) => { B[weg].at(g + TOR, f); const a = Math.atan2(f.t[0], -f.t[2]) * dreh; return new THREE.Matrix4().makeRotationY(-a).setPosition(f.p[0], f.p[1] + y, f.p[2]); }, in_ = (k, M, fn) => { k.push(); k.m.copy(M); fn(); k.pop(); };
  w.tore = WEG.map((weg, i) => { const c = WEGE[weg].farbe, bahn = w.matrix(weg, g + TOR, 0, 0), steh = rahmen(weg, 1), schild = rahmen(weg, .3), zu = w.oben, hs = [13.6, 13.9, 12.6][i], v = new THREE.Vector3();
    w.kit(zu, k => {
      if (i === 0) in_(k, steh, () => { for (const s of [-1, 1]) { k.set('#fff4dc', { g: .8, e: .14 }).cyl(s * 6.2, 2, 0, 1.15, 5.4, 'y', 18); for (let j = 0; j < 4; j++) k.set(c, { e: .9, g: .4, p: .7, ph: j / 4 }).cyl(s * 6.2, .4 + j * 1.25, 0, 1.22, .34, 'y', 18, 1.22, false); k.set(CHROM, { g: 1 }).cyl(s * 6.2, 4.9, 0, 1.45, .5, 'y', 20); k.set('#d8102c', { g: .85, e: .12 }).cyl(s * 6.2, -.4, 0, 1.7, .9, 'y', 20); } k.set('#fff4dc', { g: .8, e: .14 }).ring(0, 5, 0, 6.2, .85, 30, 10, 0, PI); for (let j = 0; j < 9; j++) { const a = (j + .5) / 9 * PI; k.set('#d8102c', { g: .85, e: .16 }).ring(0, 5, 0, 6.2, .9, 3, 10, a - .09, a + .09); } });
      if (i === 1) { in_(k, bahn, () => { k.set(CHROM, { g: 1 }).ring(0, 2.6, .5, 6.1, .42, 40, 10).ring(0, 2.6, -.7, 5.5, .3, 40, 8); for (let j = 0; j < 12; j++) { const a = j / 12 * 2 * PI; k.beam([cos(a) * 6.1, 2.6 + sin(a) * 6.1, .5], [cos(a) * 5.5, 2.6 + sin(a) * 5.5, -.7], .16, 5); } }); }
      if (i === 2) in_(k, bahn, () => { k.set('#d8a24a', { g: 1 }).ring(0, 2.4, 0, 6.6, [1.1, 1.1], 40, 0, 0, 2 * PI, true); for (let j = 0; j < 20; j++) { const a = j / 20 * 2 * PI; k.group(cos(a) * 7.5, 2.4 + sin(a) * 7.5, 0, () => k.turn('z', a).box(0, 0, 0, 1.1, 1.15, 1)); } k.set('#3a2408', { g: .8 }); for (let j = 0; j < 20; j++) { const a = (j + .5) / 20 * 2 * PI; k.cyl(cos(a) * 6.6, 2.4 + sin(a) * 6.6, .58, .2, .14, 'z', 8); } });
      in_(k, schild, () => { k.set(CHROM, { g: 1 }); for (const s of [-1, 1]) k.beam([s * 3.4, [9.6, 7.2, 8.4][i], -.3], [s * 3.4, hs, -.3], .4, 7); k.set(NACHT, { g: .85 }).rbox(0, hs, -.25, 10.4, 5.9, .5, .3, 2); k.set(c, { e: .95, g: .4 }).rbox(0, hs, -.4, 10.9, 6.4, .3, .3, 1); });
    });
    const an = (x, y, z) => v.set(x, y, z).applyMatrix4(schild).toArray(), m = schild.elements; w.bild('tor' + i, an(0, hs, .08), [m[0] * 4.85, m[1] * 4.85, m[2] * 4.85], [0, 2.65, 0], 1, 2 + i); // puls ab 2: Helligkeit folgt der Wahl
    if (!i) w.bild('kappe0', an(0, hs + 5.4, 2.62), [m[0] * 2.3, m[1] * 2.3, m[2] * 2.3], [0, 2.3, 0], 1, 2);
    for (let j = 0; j < 30; j++) { const u = j / 30 * 4, e = u % 1, h = u < 1 ? [e * 2 - 1, 1] : u < 2 ? [1, 1 - e * 2] : u < 3 ? [1 - e * 2, -1] : [-1, e * 2 - 1]; w.lampe('oben', an(h[0] * 5.3, hs + h[1] * 3.05, .2), j % 2 ? '#fff0cf' : c, 1.25, 1, j / 10, .2); }
    const kreis = (i ? bahn : steh).clone().multiply(new THREE.Matrix4().makeTranslation(0, [5, 2.6, 2.4][i], [.95, .1, .62][i])), r = [6.2, 5.2, 5.9][i]; if (i) for (let j = 0; j < 36; j++) { const a = j / 36 * 2 * PI; w.lampe('oben', v.set(cos(a) * (r + .1), sin(a) * (r + .1), .4).applyMatrix4(kreis).toArray(), c, 1, 1, j / 12, .15); }
    return { c: FARBE[i].map(Math.sqrt), kreis: kreis.multiply(new THREE.Matrix4().makeScale(r, r, r)), kopf: an(0, hs + [5.4, 5.6, 5.7][i], 0), dreh: schild };
  });
  w.pool('torring', k => { k.set('#ffffff', { e: 1, g: .4 }).ring(0, 0, 0, 1, .045, 44, 6); }, 8); w.pool('torrad', w.T.zahnrad, 2); w.pool('riegel', k => k.set('#ffffff', { e: 1, g: .4 }).box(0, 0, 0, 2, 2, 2), 4);
}
// Jeder Takt: gewählter Weg leuchtet, Wahrzeichen bewegen sich
export function gabelzug(w, g, dt, b, beat, z) {
  const los = b > WAHL[0] && b < WAHL[1], u0 = (b - WAHL[0]) / (WAHL[1] - WAHL[0]), ziel = WEG.indexOf(g.path.weg), L = los ? (ziel + 13 - Math.floor(13 * (1 - (1 - min(1, u0 * 1.02)) ** 1.7))) % 3 : b >= WAHL[1] && b < 40 ? ziel : -1, U = FL.uWahl.value; // erst schnell, dann langsamer, am Ende steht das Licht beim Ziel
  if (L !== w.licht && los) g.sound.sfx('tap'); if (L !== w.licht && !los && L >= 0) { g.sound.sfx('walze'); g.sound.sfx('star', .6); FL.uWucht.value = max(FL.uWucht.value, .6); } w.licht = L;
  ['x', 'y', 'z'].forEach((q, i) => { U[q] += ((L < 0 ? .5 : i === L ? 1 : los ? .2 : .08) - U[q]) * (1 - Math.exp(-(los ? 26 : 13) * dt)); });
  const G = g.path.s.gabel; w.bis.value = b < WAHL[1] ? G - 1 : b < 60 ? G + 60 * ss(b, WAHL[1], WAHL[1] + 1.1) : 1e9; for (const q of WEG) w.gabeln[q].visible = q === g.path.weg && (b > WAHL[1] && b < 60);
  if (b < 13 || b > 32 || !w.oben.visible) return; const P = w.P, A = w.m1, X = w.m2, T = w.tore, k = [U.x, U.y, U.z], pu = Math.exp(-4 * (beat % 1)); w.kopf ??= new THREE.Matrix4();
  T.forEach((t, i) => { P.torring.add(t.kreis, ...t.c, .45 + .85 * k[i] + .3 * pu * k[i]); if (k[i] > .7 && !los) { const u = beat * .5 % 1; A.copy(t.kreis).multiply(X.makeScale(1 - u * .55, 1 - u * .55, 1)); P.torring.add(A, ...t.c, .9 * (1 - u) * k[i]); }
    if (!los && L >= 0 && i !== L) for (const v of [-1, 1]) { const h = ss(b, WAHL[1], WAHL[1] + .7); A.copy(t.kreis).multiply(X.makeRotationZ(v * PI / 4)).multiply(X.makeScale(.95 * h, .06, .04)); P.riegel.add(A, 1, .12, .1, .9); } });
  const s = i => 1 + .16 * k[i] * pu + .12 * k[i], kopf = (i, r) => w.kopf.copy(T[i].dreh).setPosition(...T[i].kopf).multiply(X.makeScale(r, r, r));
  { const r = 2.75 + .2 * pu * k[0]; A.copy(kopf(0, r)).multiply(X.makeRotationX(PI / 2)); P.bumper.add(A, 1, .184, .43, .7 + .9 * k[0]); }
  { const r = 1.75 * s(1); A.copy(kopf(1, r)).multiply(X.makeRotationX(-z * 5)); P.kugel.add(A, 2.2, 2.6, 3); for (let q = 0; q < 2; q++) { A.copy(kopf(1, r * 1.45)).multiply(X.makeRotationY(z * 2 + q * PI / 2)).multiply(X.makeRotationX(.5)); P.torring.add(A, ...T[1].c, .4 + .7 * k[1]); } }
  { const r = 2.35 * s(2); A.copy(kopf(2, r)).multiply(X.makeRotationZ(-z * (1 + 1.6 * k[2]))); P.torrad.add(A, ...T[2].c, .7 + .6 * k[2]); }
  { const [x, zz, R] = w.zunge; A.makeScale(R, R, R).setPosition(x, .42, zz); P.bumper.add(A, 1, .67, .1, 1 + pu); }
}
