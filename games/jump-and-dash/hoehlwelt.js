// ── Welt 2, Level 3: Stollen, Kristalldom, Loren-Mine, Kaleidoskop, Leuchtplatten, Glimmwurm, Kristallorgel, Druse, Einsturz, Polarnacht ─
// Die Höhle ist ein geschlossener Schlauch: gel() ist der Boden, huelle() die Wand samt Decke. In den Seen steht dasselbe Netz noch einmal kopfüber,
// darum spiegelt das Wasser wirklich die ganze Höhle.
import { THREE, M, U, TEX as T, rng } from './gl.js';
import { Kit, Glow, Pool } from './kit.js';
import { newFrame, smooth, clamp, curve } from './path.js';
import { Gischt } from './staudamm.js';
import { setLook } from './look.js';
import { sheet, ss, fbm, vn } from './offen.js';
import { L as PARK, Lampen } from './parklicht.js';
import { Schnee, beide, stufen, kamm, brocken2 } from './schneewelt.js';
import { Eisfall, Fallverkehr } from './fallwelt.js';
import { E, Pulver, flocken } from './schneelicht.js';
import { W9 } from './falllicht.js';
import { W10 } from './kristalllicht.js';
import * as F from './fahrzeuge.js';
import * as Z from './schneeteile.js';
import * as K10 from './hoehlteile.js';

const { PI, WARM, SCHNEE, PL } = Z, { sin, cos, abs, max, min, hypot } = Math, G10 = W10.gemein, CYAN = '#7fe8ff', LILA = '#b08cff', ROSA = '#ff8ae0', MINT = '#8affd8', GOLD = '#ffc46a', AUS = 271.4, SEE = -1.15;
const C1 = [.08, .56, .92], C2 = [.44, .20, .95], C3 = [.95, .20, .62], C4 = [.12, .88, .56], C5 = [1, .50, .10], BUNT = [C1, C2, C3, C4];
// Halbe Breite und Höhe der Höhle nach Schlägen
const BR = [[-30, 13], [0, 13], [9, 17], [19, 14], [28.5, 15], [34, 60], [55, 60], [60.4, 15], [63, 12.6], [70, 13], [73, 25], [80, 25], [83.4, 13], [90, 12.6], [94, 16], [98, 17], [121, 16], [126.4, 28], [130, 40], [154, 40], [159, 25], [183, 27], [187, 46], [191, 48], [195, 56], [225, 56], [229.4, 48], [238, 46], [241, 17], [256.6, 18], [260, 42], [265, 40], [268.4, 14], [274, 18]];
const HO = [[-30, 14], [0, 15], [9, 20], [19, 16], [28.5, 17], [34, 46], [55, 46], [60.4, 16], [63, 12.4], [70, 12.8], [73, 23], [80, 23], [83.4, 13], [90, 12.6], [94, 16], [98, 17], [121, 17], [126.4, 28], [130, 38], [154, 38], [159, 25], [183, 27], [187, 42], [191, 44], [195, 44], [225, 44], [229.4, 48], [238, 46], [241, 19], [256.6, 20], [260, 36], [265, 34], [268.4, 14], [274, 18]];
const FT = [0, .05, .11, .18, .27, .38, .51, .66, .83, 1], MB = 42, W0 = .045;
const AUSSEN = beide([4.3, 5, 6, 7.4, 9, 11, 13.4, 16.4, 20, 24.6, 30, 37, 46, 57, 72, 90, 115, 150, 200, 270, 360, 480]);
const im = (z, b) => b > z[0] && b < z[1];

// ── Hindernisse ───────────────────────────────────────────────────────────────
export class Hoehlenverkehr extends Fallverkehr {
  constructor(scene, path, data) {
    super(scene, path, data); const P = this.pools, neu = (name, fn, n) => { const k = new Kit(3000); fn(k); if (P[name]) { this.group.remove(P[name].mesh); P[name].mesh.geometry.dispose(); } P[name] = new Pool(k.geometry(), n, M.frei); this.group.add(P[name].mesh); };
    neu('x', K10.klotz, 16); neu('lorex', K10.lorePark, 12); neu('J', K10.schranke(6.9), 6); neu('j', K10.schranke(2.05), 8); neu('R', K10.stuetztor(6.9), 6); neu('r1', K10.stuetztor(2.3), 4); neu('a', K10.lore, 8); neu('b', K10.drusenkugeln, 3); neu('o', K10.tropfstein, 8); neu('wurzel', K10.wurzel, 8); neu('scholle', K10.leuchtplatte, 36);
  }
  vor(data) { super.vor(data); const C = [[.62, .30, .16], [.20, .42, .55], [.50, .20, .34]]; let n = 0; for (const o of data.obstacles) { if (o.type === 'x') { const i = o.beat * 7 + o.lane * 5 | 0; o.pool = im(this.path.level.mine, o.beat) && i % 3 ? 'lorex' : 'x'; } if (o.type === 'a') o.col = C[n++ % 3]; } data.decks.forEach(d => { d.hell = 0; }); }
  // Leuchtplatten: Beim Betreten gehen sie an, dahinter kippen sie weg und verlöschen
  wagen(d, X, s, time) {
    const P = this.pools, A = this.a, B = this.b, n = max(1, Math.round(d.len / PL)), L = d.len / n, g = this.spiel, auf = g && g.state === 'play' && s > d.s && s < d.s + d.len && abs(g.x - d.x) < .8 && g.y - g.ground < .06 && g.ground > .1; if (auf && !d.auf) d.t0 = time; d.auf = auf; const u = time - d.t0, puls = Math.exp(-3.2 * (((g?.t ?? 0) * 128 / 60) % 1)); d.top = d.oben - (u >= 0 && u < 1.4 ? .14 * Math.exp(-3.4 * u) * abs(sin(u * 7)) : 0);
    for (let i = 0; i < n; i++) {
      const q = d.s + i * L, w = max(0, (s - q - L - .5) / 20); if (q - s < -46 || q - s > 300 || w > 1.7) continue; const v = i % 2 ? 1 : -1, lauf = d.t0 > 0 && u < 3 ? Math.exp(-pow2((u * 46 - i * L) / 9)) + (auf ? .8 : 0) : 0, hell = .42 + .18 * puls + .42 * min(1.2, lauf);
      this.place(q + L / 2, d.x, d.top + .03 * sin(time * 1.9 + i + d.beat) * (w ? 1 : .6) - 2.6 * w * w, X).multiply(A.makeRotationZ(v * (.5 * w + .01 * sin(time * 1.3 + i)))).multiply(A.makeRotationX(.7 * w * w)).multiply(A.makeTranslation(0, 0, L / 2)); B.copy(X).multiply(A.makeScale(1, 1, (L - .12) / PL)); const k = max(.15, 1 - w); P.scholle.add(B, 1, 1, 1, hell * k); if (w < .3) P.unten.add(B, .8, 1, 1.2, .9 + .3 * lauf); if (!i) P.kante.add(X);
    }
    return true;
  }
  extra(o, X, k, now) {
    const P = this.pools, A = this.a;
    if (o.type === 'a') return false; // Lore: gezeichnet wie ein Wagen, mit roten Lichtern
    if (o.type === 'o') { const t = now - (o.T - 1.3); if (t < -.62) { P.gx.add(X, 1, 1, 1, k * .8); P.ziel.add(X, 1, 1, 1, k * (.75 + .35 * sin(now * 14))); const nah = max(0, 1 - (-.62 - t) / 1.4); X.multiply(A.makeTranslation(.07 * nah * sin(now * 40), 11.6, 0)).multiply(A.makeRotationY(o.s0)); P.o.add(X); X.multiply(A.makeTranslation(0, 3.4, 0)); P.wurzel.add(X); return true; } }
    return super.extra(o, X, k, now);
  }
}
const pow2 = v => v * v;

// ── Welt ──────────────────────────────────────────────────────────────────────
export class Hoehle extends Eisfall {
  constructor(scene, path, data) { super(scene, path, data); this.KL = {}; this.pfeifen = []; this.wurm = []; this.quallen = []; this.kipp = []; this.staub = []; }
  bo(s, x, y) { return Schnee.prototype.bo.call(this, s, x, y); }
  see(b) { return ss(b, this.L.dom[0] + 1, this.L.dom[0] + 1.8) * (1 - ss(b, 57.4, 58.4)) + ss(b, 194.2, 195) * (1 - ss(b, 226.6, 227.4)); }
  weite(b, s, v) { return curve(BR, b) * (.82 + .36 * vn(s * .026, v > 0 ? 3 : 9)) + 1.4 * (vn(s * .13, v > 0 ? 13 : 19) - .4); }
  hoch(b, s) { return curve(HO, b) * (.92 + .20 * vn(s * .021, 31)); }
  // Wand und Decke: a = 0 rechts unten, PI/2 oben, PI links unten
  huelle(b, s, a) {
    const c = cos(a), S = sin(a), v = c > 0 ? 1 : -1, W = this.weite(b, s, v), H = this.hoch(b, s), A = min(8, W * .17), y0 = H * abs(S) ** .72, n = fbm(a * 4.6 + 5, s * .043, 4) - .47, k = kamm(a * 3.4 + 2, s * .036, 3), l = y0 * .17 + 1.2 * vn(s * .028, a * 1.5 + 5), lage = (l - Math.floor(l)) ** 2, g = A * (1.7 * n + .9 * k) + lage * min(2.4, W * .07);
    let x = v * W * abs(c) ** .72 + c * g, y = y0 + S * g; const nah = im([242, 256], b) || im([62, 92], b) ? 11.4 : 10.8, r = hypot(x / 9.7, y / nah); if (r < 1) { x /= r; y /= r; } return [x, y];
  }
  // Boden neben der Bahn: [Höhe, Kristall, Tiefe]
  gel(b, s, x) {
    const a = abs(x), q = x > 0 ? 3 : 9, f = vn(x * .11 + 7, s * .11) - .5, n = fbm(x * .021 + 40, s * .021 + 9, 4) - .47, k = kamm(x * .034 + 5, s * .034 + 2, 3);
    if (b > AUS) return this.draussenH(b, s, x, a, q, n, f, k);
    const W = this.weite(b, s, x), u = clamp((a - 4.4) / max(4, W - 4.4)); let y = -.12 + ss(a, 4.5, 8.5) * (.25 + f * .9) + (1 - ss(W, 28, 36)) * (.9 * ss(a - 8.2 - 3 * vn(s * .07, q), 0, .9) + 1.5 * ss(a - 11.4 - 4 * vn(s * .05, q + 5), 0, 1.2)) * ss(b, -30, -20) + ss(u, .35, 1) ** 1.5 * (1.4 + W * .11 + 5 * max(0, k)) + ss(a, 9, 26) * n * 7, art = .3 * ss(u, .5, 1), tief = 0;
    if (b > 95 && b < 123.2) y -= curve(this.path.radius, s); // An den Enden der Röhre sinkt die Bahn, der Boden geht mit
    const se = this.see(b); if (se > 0) { y += (-.12 - 3.6 * ss(a, 4.5, 6.2) - y) * se; }
    const P = this.path, p0 = this.pl ??= this.L.platten.map(q => P.B(q)), d = min(s - p0[0], p0[1] - s); if (d > -14) { const rand = d - ss(a, 5, 14) * (9 * (vn(x * .09, 4) - .5) + 5) * (d < 9 ? 1 : 0), h = 74 * ss(rand, 0, 2) * .55 + 74 * .45 * ss(rand, 1, 11); y = y * (1 - ss(rand, 0, 3)) - h; if (h > 1) { y += ss(d, 14, 40) * (ss(a, 12, 40) * (18 + 26 * k) + 9 * n); art = .5; } tief = min(0, y); }
    return Eisfall.prototype.spalten.call(this, y, art, tief, s, x, a, q, k);
  }
  draussenH(b, s, x, a, q, n, f, k) { // Schnee vor dem Berg, dann die Klippe und tief unten der Gletscher
    const K = this.kante, W = 13 + 8 * vn(s * .03, q) + 34 * ss(b, 274, 283), d = a - W - 3 * (vn(s * .2, q + 7) - .4); let y = -.12 + ss(a, 4.4, 9) * (.4 + f * .8) + ss(a, 8, 40) * n * 6, art = 0; if (d > -3) y += stufen(d, 46 + n * 30, vn(s * .045 + 9, x * .03 + q), vn(s * .05 + x * .02, q + 11)) * (1 - ss(s, K - 70, K + 20)) + ss(d, 30, 130) * (20 + 50 * max(-.2, k)) * (1 - ss(s, K - 60, K + 30));
    const e = s - K - ss(a, 5, 18) * (10 * (vn(x * .055, 3) - .55) + 5 * (vn(x * .17, 8) - .5)) + 1.5; if (e > -8) { const tal = -stufen(e, 74, vn(x * .06, 21), vn(x * .05, 31)); y = y * (1 - ss(e, 0, 24)) + tal + ss(e, 20, 60) * (ss(a, 60 + 30 * vn(s * .008, q), 300) * (120 + 110 * k + 60 * n) + n * 8); art = ss(e, 14, 34) * (1 - ss(a, 44, 86)) * .95; } return [y, art, min(0, e > 0 ? y : 0)];
  }

  // ── Netze ───────────────────────────────────────────────────────────────────
  netz(S, zeile, mat, view, { stueck = 18, skip, an = 4, rund = 0 } = {}) {
    const n = S.length; let Z0 = [zeile(S[0] - 3), zeile(S[0])]; for (let a = 0; a < n - 1;) {
      const e = min(n - 1, a + stueck); while (Z0.length < e - a + 3) { const i = a + Z0.length - 1; Z0.push(zeile(i >= n ? S[n - 1] + 3 : S[i])); }
      const N = Z0[1].length, P = [], NN = [], V = [], A = [], I = []; for (let i = a; i <= e; i++) for (let j = 0; j < N; j++) { const z = i - a + 1, R = Z0[z], c = R[j], l = R[rund ? (j + N - 1) % N : max(0, j - 1)], r = R[rund ? (j + 1) % N : min(N - 1, j + 1)], v = Z0[z - 1][j], h = Z0[z + 1][j], u = [r[0] - l[0], r[1] - l[1], r[2] - l[2]], w = [h[0] - v[0], h[1] - v[1], h[2] - v[2]], o = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], m = hypot(...o); P.push(c[0], c[1], c[2]); if (m > 1e-6) NN.push(o[0] / m, o[1] / m, o[2] / m); else NN.push(0, 1, 0); V.push(c[3], c[4]); for (let q = 0; q < an; q++) A.push(c[5 + q]); }
      for (let i = 0; i < e - a; i++) for (let j = 0; j < N - (rund ? 0 : 1); j++) { if (skip?.(Z0[i + 1], Z0[i + 2], j)) continue; const q = i * N + j, t = i * N + (j + 1) % N; I.push(q, t, q + N, t, t + N, q + N); }
      if (I.length) { const g = new THREE.BufferGeometry(); for (const [m, d, k] of [['position', P, 3], ['normal', NN, 3], ['uv', V, 2], ['art', A, an]]) g.setAttribute(m, new THREE.Float32BufferAttribute(d, k)); g.setIndex(I); g.computeBoundingSphere(); this.add(g, mat, S[a], S[e], view); } Z0 = Z0.slice(e - a); a = e;
    }
  }
  reihen(s0, s1, ecken, weit) {
    const R = [], nah = s => this.kluft.some(g => s > g.a - 12 && s < g.b + 12) || this.loch.some(g => s > g.a - (g.gross ? 40 : 12) && s < g.b + (g.gross ? 40 : 12)) || this.L.platten.some(q => abs(s - this.B(q)) < 16); for (let s = s0; s < s1; s += nah(s) ? 2.4 : weit) R.push(s); R.push(s1); for (const e of ecken) if (e > s0 && e < s1) R.push(e); R.sort((a, b) => a - b); const last = [];
    return R.filter((s, i) => { const p = this.bo(s, 0, 0); if (!i || i === R.length - 1 || ecken.includes(s) || hypot(p[0] - last[0], p[2] - last[2]) > .45) { last[0] = p[0]; last[2] = p[2]; return true; } return false; });
  }
  hoehle(s0, s1) {
    const nf = FT.length * 2, ecken = [...this.loch, ...this.L.platten.map(q => ({ a: this.B(q), b: this.B(q) }))].flatMap(g => g.a === g.b ? [g.a - .2, g.a + 1.6, g.a - 1.6, g.a + .2] : [g.a - .8, g.a + 1.4, g.b - 1.4, g.b + .8]);
    const zeile = s => { const b = this.beat(s), z = [], L = this.huelle(b, s, PI - W0), R = this.huelle(b, s, W0); for (let j = 0; j < nf; j++) { const v = j < nf / 2 ? -1 : 1, t = FT[v < 0 ? nf / 2 - 1 - j : j - nf / 2], w = abs(v < 0 ? L[0] : R[0]), x = v * (4.3 + (w - 4.3) * t), [y, art] = this.gel(b, s, x); z.push([...this.bo(s, x, y), x, s, art, min(y, 0), 0, y]); } for (let j = 0; j < MB; j++) { const a = W0 + (PI - 2 * W0) * j / (MB - 1), [x, y] = this.huelle(b, s, a); z.push([...this.bo(s, x, y), x, s, .3 + .4 * ss(sin(a), .3, .9), 0, 1, y]); } z.see = this.see(b); return z; };
    const S = this.reihen(s0, s1, ecken, 3.6); this.netz(S, zeile, W10.fels, 660, { rund: 1, skip: (a, b, j) => a.see > .5 && b.see > .5 && (j < nf / 2 - 3 || j > nf / 2 + 1) && j < nf - 1 });
    const T0 = S.filter(s => this.see(this.beat(s)) > .02); if (T0.length > 3) this.netz(T0.filter((_, i) => !(i % 2) || i === T0.length - 1), s => { const b = this.beat(s), z = []; for (let j = 0; j < MB; j += 1) { const a = W0 + (PI - 2 * W0) * j / (MB - 1), [x, y] = this.huelle(b, s, a), k = 2 * SEE - (j && j < MB - 1 ? y : SEE - .5); z.push([...this.bo(s, x, k), x, s, .3 + .4 * ss(sin(a), .3, .9), 0, 1, y]); } return z; }, W10.fels, 560);
  }
  // Seespiegel in Stücken, je Seite einer
  seen() { for (const [b0, b1] of [[32.2, 58.2], [194.4, 227.2]]) for (let s = this.B(b0); s < this.B(b1); s += 90) { const e = min(this.B(b1), s + 90), n = Math.ceil((e - s) / 9) + 1, X = [0, .03, .08, .16, .3, .5, .75, 1]; for (const v of [-1, 1]) this.add(sheet(n, 8, (i, j) => { const z = s + (e - s) * i / (n - 1), w = abs(this.huelle(this.beat(z), z, v > 0 ? W0 : PI - W0)[0]) + 5, x = v * (4.7 + (w - 4.7) * X[j]); return [...this.bo(z, x, SEE), x, z]; }), W10.see, s, e, 620, 3); } }

  // ── Kristalle ───────────────────────────────────────────────────────────────
  // name: Form · m: Lage · c: Farbe · glut: wie stark er von selbst leuchtet · see: auch gespiegelt
  kr(name, s, m, c, glut = .5, see = 0) { const q = (this.KL[name] ??= []); q.push([s, m, c, glut]); if (see) { const y = this.bo(s, 0, SEE)[1], r = new THREE.Matrix4().set(1, 0, 0, 0, 0, -1, 0, 2 * y, 0, 0, 1, 0, 0, 0, 0, 1); q.push([s, r.multiply(m), c.map(v => v * .8), glut * .8]); } }
  setze(view = 310, je = 100) {
    const Fo = this.formen ??= { b0: K10.busch(1, 8), b1: K10.busch(2, 7, 1.3, 5.4), b2: K10.busch(5, 9, 2.1, 3.6), n: K10.kristallGeo([[0, -.6, 0, 5.4, .55, .06, 0], [.8, -.6, .2, 3.4, .36, -.22, 1], [-.7, -.6, .3, 2.7, .32, .3, 2]]), r: K10.riese(), k: K10.balken() };
    for (const [name, L] of Object.entries(this.KL)) { const S = {}; for (const q of L) (S[Math.floor(q[0] / je)] ??= []).push(q); for (const [i, l] of Object.entries(S)) { const g = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(Fo[name].attributes)) g.setAttribute(n, a); const p = new Pool(g, l.length, W10.kristall); p.begin(); for (const [, m, c, e] of l) p.add(m, c[0], c[1], c[2], e); p.end(); this.group.add(p.mesh); p.mesh.visible = false; const lang = name === 'r' || name === 'k' ? 60 : 0; this.chunks.push({ mesh: p.mesh, a: i * je - lang, b: i * je + je + lang, view: lang ? 620 : view, w: 'c' }); } } this.KL = {};
  }
  // Lage auf Boden, Wand oder Decke. Die Spitze zeigt in die Höhle
  boden(s, x, g, dreh = 0, tief = .2) { const b = this.beat(s), h = this.gel(b, s, x); return h[2] < -1.5 ? null : this.stand(s, x, h[0] - tief, dreh).multiply(this.m9.makeScale(g, g, g)); }
  anHuelle(s, a, g, dreh = 0, raus = .4) { const [x, y] = this.huelle(this.beat(s), s, a), m = this.stand(s, x + cos(a) * raus, y + sin(a) * raus).multiply(this.m9.makeRotationZ(Math.atan2(cos(a), -sin(a)))); return m.multiply(this.m9.makeRotationY(dreh)).multiply(this.m9.makeScale(g, g, g)); }
  balkenM(p, q, r, mehr = 0) { const a = new THREE.Vector3(...p), b = new THREE.Vector3(...q), e = b.clone().sub(a).normalize().multiplyScalar(mehr); a.sub(e); b.add(e); const d = b.clone().sub(a), l = d.length(); return new THREE.Matrix4().compose(a.add(b).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(r, l, r)); }

  *build() {
    const P = this.path, B = b => this.B(b), D = this.data, L = this.L; this.marke = 'c'; let n = 0; this.kante = P.total + 47; this.kluft = D.flights; this.loch = [...D.gaps.map(g => ({ ...g })), ...D.flights.map(g => ({ ...g, gross: 1 }))];
    const enden = [L.mine[0], L.mine[1], L.rohr[0] + 1.6, L.rohr[1] - .8, 230.6, 237].map(B), stil = b => im(L.mine, b) ? 1 : im([L.rohr[0] + 1.6, L.rohr[1] - .8], b) ? 2 : 0;
    for (const [a0, b0] of this.spans()) { const e1 = min(b0, this.kante - 3), cut = [a0, ...enden.filter(q => q > a0 + 1 && q < e1 - 1), e1]; if (a0 > e1) continue; for (let i = 1; i < cut.length; i++) for (let q = cut[i - 1]; q < cut[i] - .1; q += 72) { const e = min(cut[i], q + 72), st = stil(this.beat((q + e) / 2)); this.road(q, e, st); this.chunks.at(-1).mesh.material = W10.bahn; this.chunks.at(-1).view = 700; this.saum10(q, e, st); if (++n % 6 === 0) yield n / 300; } }
    this.raender(); for (const g of this.kluft) this.absprung(g); yield .3; const T0 = [P.sMin + 2, ...[8, 20, 31, 40, 50, 60, 72, 84, L.rohr[0] + 1.7].map(B)], T1 = [B(L.rohr[1] - .9), ...[130, 140, 150, 160, 170, 180, 190, 200, 210, 220, 230, 242, 254, 264, AUS].map(B)]; for (const T of [T0, T1]) for (let i = 1; i < T.length; i++) { this.hoehle(T[i - 1], T[i]); yield .3 + .3 * (T === T1 ? .4 + .6 * i / T.length : .4 * i / T.length); }
    this.seen(); this.draussen(); yield .62; this.modelle(); yield .64; this.stollen(); yield .67; this.dom(); yield .70; this.mine(); yield .75; this.kaleidoskop(); yield .79; this.platten(); yield .82; this.wurmgang(); yield .86; this.orgel(); yield .89; this.druse(); yield .91; this.einsturz(); yield .93; this.setze(); yield .97; this.ende(); this.himmel10(); yield 1;
  }
  saum10(q0, q1, stil) {
    const k = new Kit(3000), l = new Lampen(), len = q1 - q0, every = (step, fn) => { for (let q = Math.ceil(q0 / step) * step; q < q1 - .1; q += step) fn(-(q - q0), Math.round(q / step), q); }, r = rng(abs(q0 | 0) + 3), b = this.beat((q0 + q1) / 2), frei = b > 230.6 && b < 237, draussen = b > AUS; k.seg = 8;
    if (stil === 2 || frei) { k.set('#5d6fb0', { g: 1, e: .08 }); for (const x of [-1, 1]) k.box(x * 3.62, -.16, -len / 2, .34, .5, len, 'fb'); every(3.6, (q, i, s) => { for (const x of [-1, 1]) l.add(...this.world(s, x * 3.62, .2), [CYAN, ROSA, MINT, LILA][(i + (x > 0 ? 2 : 0)) & 3], .7, s / 40, 1, .3); }); }
    else if (stil === 1) { k.set('#7f8a94', { g: .9 }); for (const x of [-1, 1]) for (const d of [-.55, .55]) k.box(x * 5.7 + d, -.02, -len / 2, .1, .14, len, 'fbu'); every(1.6, (q, i) => { k.set(i % 2 ? '#5b4029' : '#4a3422', { l: T.kiste, uv: .5 }); for (const x of [-1, 1]) k.box(x * 5.7, -.12, q, 1.9, .12, .42, 'u'); }); k.set('#3a3550', { g: .4, l: T.fels, uv: .3 }); every(3.1, (q, i) => { for (const x of [-1, 1]) brocken2(k, x * (4.05 + r() * .2), -.12, q, .8 + r() * .5, .4 + r() * .3, 1.8 + r(), i * 2 + x); }); every(12, (q, i, s) => { for (const x of [-1, 1]) { k.group(x * 4.15, 0, q, () => Z.laterne(k)); l.add(...this.world(s, x * 4.15, 1.75), '#ffc078', 1.3, i / 4, .5, .55); } }); }
    else { every(2.5, (q, i, s) => { for (const x of [-1, 1]) { k.set(draussen ? SCHNEE : i % 2 ? '#454062' : '#363250', { g: .4, l: T.fels, uv: .3 }); brocken2(k, x * (4.05 + r() * .3), -.08, q, 1.0 + r() * .7, .5 + r() * .45, 2.7 + r(), i * 2 + x); if (r() < .52) { const c = BUNT[(i + (x > 0 ? 1 : 0)) & 3], g = .13 + r() * .10; this.kr('b1', s, new THREE.Matrix4().makeTranslation(...this.world(s, x * (4.2 + r() * .3), .02)).multiply(this.dreh(s)).multiply(this.m9.makeRotationY(r() * 6)).multiply(this.m9.makeScale(g, g * 1.1, g)), c, .8); } } }); every(5, (q, i, s) => { for (const x of [-1, 1]) l.add(...this.world(s, x * 3.72, .1), i % 2 ? CYAN : LILA, .55, s / 88, .5, .25); }); }
    if (k.n) this.add(k.finish(this.E, q0), M.werk, q0, q1, 420); this.lampen(l, q0, q1, 600);
  }
  dreh(s) { const m = this.stand(s, 0, 0); m.elements[12] = m.elements[13] = m.elements[14] = 0; return m; }
  modelle() {
    const neu = (name, geo, n, mat) => { const p = new Pool(geo, n, mat); this.group.add(p.mesh); return this.pool[name] = p; };
    this.modellP('puff', k => { k.set('#8a86b0', { g: .2, l: T.fels, uv: .3, e: .02 }); brocken2(k, 0, 0, 0, 1.7, 1.5, 1.6, 3); }, 10); this.modellP('brocken', k => { k.set('#4a4663', { g: .5, l: T.fels, uv: .3 }); brocken2(k, 0, 0, 0, 3, 3.4, 2.8, 4); k.set(CYAN, { g: 1, e: .7 }); brocken2(k, .9, .9, .5, 1, 1.6, 1, 6); }, 30); this.modellP('hauer', K10.hauer, 20); this.modellP('hacke', K10.hacke, 20); this.modellP('lore', K10.lore, 12); this.modellP('glied', K10.glied, 84); this.modellP('kopf', K10.kopf, 4); this.modellP('rad', K10.foerderrad, 4);
    neu('orgel', K10.saeule(), 760, W10.kristall); neu('turm', K10.riese(), 9, W10.kristall); neu('qualle', K10.qualle(), 34, W10.haut); this.gischt = new Gischt(this.group, 160); this.pulver = new Pulver(this.group, 84); this.flocken = flocken(900); this.group.add(this.flocken);
  }

  // Bewuchs für einen Abschnitt: Büschel am Boden, an den Wänden und an der Decke
  bewuchs(b0, b1, { je = 5, farben = BUNT, boden = .7, wand = .8, decke = .6, g = [.5, .8], glut = .5, unten = 6.6, see = 0, pilz = .4 } = {}) {
    const Pi = [], St = [], r = rng(b0 * 13 | 0), Fo = ['b0', 'b1', 'b2', 'n'], B = b => this.B(b); for (let s = B(b0); s < B(b1); s += je) { const b = this.beat(s), W = min(this.weite(b, s, 1), this.weite(b, s, -1)); for (const v of [-1, 1]) {
      const c = () => farben[r() * farben.length | 0], G = () => g[0] + g[1] * r() * r(); for (let i = 0; i < 2; i++) if (r() < boden) { const x = v * (unten + r() * max(.5, W - unten - 1.5)), m = this.boden(s + r() * je, x, G() * (abs(x) < 9 ? .7 : 1.15), r() * 6); if (m) this.kr(Fo[r() * 4 | 0], s, m, c(), glut); } if (pilz) for (const [L, q, g0] of [[Pi, pilz, .45], [St, .5, .55]]) if (r() < q) { const x = v * (unten + .4 + r() * max(.5, W - unten - 1)), m = this.boden(s + r() * je, x, g0 + r() * .6 + abs(x) * .02, r() * 6, .1); if (m) L.push([s, m]); }
      if (r() < wand) { const a = .12 + r() * .75, q = G(); this.kr(Fo[r() * 3 | 0], s, this.anHuelle(s + r() * je, v > 0 ? a : PI - a, q, r() * 6), c(), glut, see); } if (r() < decke) { const a = 1.0 + r() * .56, q = min(G(), (this.hoch(b, s) - 8.5) / 6); if (q > .2) this.kr(Fo[r() * 4 | 0], s, this.anHuelle(s + r() * je, v > 0 ? a : PI - a, q, r() * 6), c(), glut, see); } } } if (Pi.length) this.streu(K10.pilze, Pi, 330); if (St.length) this.streu(K10.stalagmit, St, 360);
  }
  lichter(L) { for (const [b, x, y, c, k = 1, h = 7] of L) this.licht(this.B(b), x, y, c, k, h); }

  // ── Stollen: hinter dem Eisfall geht es in den Berg ─────────────────────────
  stollen() {
    const B = b => this.B(b), g = new Glow(); this.bewuchs(-3, 30.5, { je: 4.6, farben: [C1, C1, C2, C4], g: [.42, .75] }); for (const v of [-1, 1]) for (let s = -78; s < -8; s += 7) { this.kr('b0', s, this.boden(s, v * (7.5 + (s * 7 % 3 + 3) * .6), .7, s) ?? this.stand(s, v * 8, 0), abs(s) % 2 > 1 ? C1 : C2, .6); this.kr('b2', s, this.anHuelle(s, v > 0 ? .5 : PI - .5, .8, s), C1, .6); }
    // Eisvorhang hinter dem Start
    this.add(sheet(16, 25, (i, j) => { const x = (j / 24 - .5) * 36, y = i / 15 * 22 - 1; return [...this.bo(-86 - 3 * sin(j / 24 * PI) + 1.6 * (vn(x * .7, y * .12) - .5), x, y), j / 24, y]; }), W9.vorhang, -92, -78, 500); for (let i = 0; i < 6; i++) g.band(this.bo(-83, (i - 2.5) * 4.4, 13), this.bo(-58 + i * 2, (i - 2.5) * 3.2, .1), [.5, 0, 0], [1.5, 0, 0], '#bfeaff', .16, .02); this.add(g.finish(), M.glow, -90, -50, 300, 6);
    // Große Kristalle, die schräg aus der Wand über die Bahn ragen
    const r = rng(4); for (const [b, v] of [[3.6, 1], [7.4, -1], [11, 1], [14.6, -1], [18.4, 1], [22, -1], [25.6, 1]]) { const s = B(b), a = .7 + r() * .3; for (let i = 0; i < 3; i++) { const [x, y] = this.huelle(b, s, a + i * .12), p = this.bo(s + i * 1.6, v * (abs(x) + 1.5), y + 1), q = this.bo(s + i * 1.6 + 5 - r() * 9, v * (3.4 - i * 2.4 + r()), 10.6 + i * 1.5); this.kr('r', s, this.stab(p, q, .75 - i * .14), [C1, C2, C4][i], .5); } }
    this.lichter([[-3, 8, 0, [.20, .60, .85], 1], [3, -9, 0, [.10, .55, .85]], [7, 10, 0, [.35, .22, .85]], [11, -10, 0, [.08, .60, .75]], [15, 9, 0, [.30, .25, .90]], [19, -9, 0, [.08, .55, .85]], [23, 9, 0, [.10, .70, .60]], [27, -9, 0, [.32, .24, .90]]]);
  }
  stab(p, q, r) { const a = new THREE.Vector3(...p), d = new THREE.Vector3(...q).sub(a), l = d.length(); return new THREE.Matrix4().compose(a, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(r, l, r)); }

  // ── Kristalldom: Riesenkristalle kreuz und quer über dem Spiegelsee ─────────
  dom() {
    const B = b => this.B(b), r = rng(27), See = (b, s, x, g, c, art) => { const m = this.stand(s, x, SEE - .9, r() * 6).multiply(this.m9.makeScale(g, g * (.8 + r() * .5), g)); this.kr(art, s, m, c, .5, 1); };
    for (let s = B(32.6); s < B(58.4); s += 6.4) { const b = this.beat(s); for (const v of [-1, 1]) { const W = this.weite(b, s, v); if (r() < .75) See(b, s, v * (8.4 + r() * 9), .45 + r() * .7, BUNT[r() * 3 | 0], ['b0', 'b1', 'b2', 'n'][r() * 4 | 0]); if (r() < .7) See(b, s, v * (18 + r() * max(2, W - 22)), 1 + r() * 1.7, BUNT[r() * 4 | 0], ['b0', 'b1', 'n'][r() * 3 | 0]); if (r() < .6) { const a = .12 + r() * .8; this.kr('b0', s, this.anHuelle(s, v > 0 ? a : PI - a, 1.5 + r() * 1.6, r() * 6), BUNT[r() * 4 | 0], .5, 1); } if (r() < .5) { const a = .95 + r() * .6; this.kr('b1', s, this.anHuelle(s, v > 0 ? a : PI - a, 1.6 + r() * 1.8, r() * 6), BUNT[r() * 4 | 0], .5, 1); } } }
    // Balken von Wand zu Wand. Über der Bahn bleiben mindestens elf Meter frei
    for (let i = 0; i < 30; i++) { const b = 33.8 + i * .82, s = B(b), v = i % 2 ? 1 : -1, a0 = .05 + r() * .5, a1 = .75 + r() * .75, lang = (r() - .5) * 46, [x0, y0] = this.huelle(b, s, v > 0 ? a0 : PI - a0), s1 = s + lang, quer = r() < .62, [x1, y1] = this.huelle(this.beat(s1), s1, (quer ? -v : v) > 0 ? a1 : PI - a1), u = clamp(x0 / (x0 - x1)), mitte = y0 + (y1 - y0) * u, R = 1.3 + r() * 1.8; if (quer && mitte < 11 + R) continue; const p = this.bo(s, x0 * 1.04, y0 - 1), q = this.bo(s1, x1 * 1.04, y1 + 1); this.kr('k', (s + s1) / 2, this.balkenM(p, q, R, 16), [C1, C2, [.62, .70, .95], C3, [.55, .8, .95]][i % 5], .32, 1); }
    // Flache Balken, die halb im Wasser liegen
    for (let i = 0; i < 12; i++) { const b = 34 + i * 2, s = B(b), v = i % 2 ? -1 : 1, x = v * (15 + r() * 14), R = 1.1 + r() * 1.2, d = r() * .8 + .2; this.kr('k', s, this.balkenM(this.bo(s - 15, x - v * 4, SEE - 1), this.bo(s + 15, x + v * 14 * d, 3 + r() * 9), R), [C1, C4, C2][i % 3], .4, 1); }
    for (let i = 0; i < 15; i++) this.quallen.push({ s: B(33 + i * 1.75), x: (i % 2 ? 1 : -1) * (9 + (i * 7 % 17)), y: 5 + (i * 5 % 11), g: .9 + (i * .618 % 1) * 1.6, i, c: BUNT[i % 3] });
    this.lichter([[32, 14, 0, [.15, .55, .95], 1.2, 12], [36, -16, 0, [.45, .25, .95], 1.3, 14], [40, 18, 0, [.10, .70, .85], 1.3, 14], [44, -18, 0, [.80, .25, .65], 1.2, 14], [48, 18, 0, [.12, .60, .95], 1.3, 14], [52, -18, 0, [.45, .25, .95], 1.3, 14], [56, 14, 0, [.10, .75, .75], 1.2, 12]]);
  }

  // ── Loren-Mine der Roboter ──────────────────────────────────────────────────
  mine() {
    const B = b => this.B(b), r = rng(15), Ra = [], l = new Lampen(), Ki = []; this.hauer = []; for (let s = B(61.6), i = 0; s < B(93); s += 14, i++) { const b = this.beat(s); if (b > 71 && b < 82) continue; Ra.push([s, this.stand(s, 0, -.2)]); for (const x of [-3.4, 3.4]) l.add(...this.bo(s, x, 6.85), '#ffc078', 2.6, i / 4, .5, .6); }
    this.streu(K10.rahmen, Ra, 420); for (let s = B(62.4), i = 0; s < B(92.6); s += 11, i++) for (const v of [-1, 1]) { const b = this.beat(s), W = this.weite(b, s, v), x = v * min(W - 1.6, 9.2 + (b > 72 && b < 81 ? 4 + r() * 5 : 0)); if (r() < .62) this.hauer.push({ s: s + 4, x, y: this.gel(b, s + 4, x)[0], v, i: i * 2 + v }); else Ki.push([s + 4, this.stand(s + 4, x, this.gel(b, s + 4, x)[0], r() * 6).multiply(this.m9.makeScale(1.2, 1.2, 1.2))]); }
    this.streu(k => { k.set('#b98a54', { l: T.kiste, uv: .7 }).box(-.4, .45, 0, .9, .9, .9).box(.6, .4, .2, .8, .8, .8).box(0, 1.2, .1, .8, .7, .8); k.set(CYAN, { g: 1, e: .7 }); for (let i = 0; i < 5; i++) k.push().move(-.3 + i * .16, 1.4, .1).turn('z', (i - 2) * -.2).lathe([[.09, 0], [.1, .5], [0, .8]], 6).pop(); }, Ki, 300);
    this.bewuchs(60.4, 95.6, { je: 6.4, farben: [C5, C5, C4, C1], boden: .25, wand: .55, decke: .3, g: [.32, .45], unten: 9.6 }); this.raeder = [[74, 15, 9.5], [76.4, -15.5, 9.5], [79, 15.5, 9.5]].map(([b, x, y]) => ({ s: B(b), x, y }));
    // Gerüste, Rampen und Seile in der großen Halle
    this.stueck(B(71.6), B(81.6), 480, (k, l2) => { for (let i = 0; i < 9; i++) { const b = 72.4 + i, s = B(b); for (const v of [-1, 1]) { const x = v * (12.5 + (i % 3)); k.set('#6b4a30', { l: T.kiste, uv: .4 }); for (const [dx, dz] of [[-1.6, -3], [1.6, -3], [-1.6, 3], [1.6, 3]]) k.beam(this.bo(s + dz, x + dx, -.5), this.bo(s + dz, x + dx * .8, 13), .34); for (const h of [4.4, 8.8, 13]) { k.set('#5b4029', { l: T.kiste, uv: .4 }); for (let j = -1; j <= 1; j++) k.beam(this.bo(s - 3.6, x + j * 1.1, h), this.bo(s + 3.6, x + j * 1.1, h), 1); k.set('#a8642e').beam(this.bo(s - 3.6, x - v * 1.7, h + 1), this.bo(s + 3.6, x - v * 1.7, h + 1), .1); l2.add(...this.bo(s, x - v * 1.7, h - .5), '#ffc078', 2.4, i / 5, .5, .6); } k.set('#6b4a30').beam(this.bo(s + 3, x, 4.4), this.bo(s + B(1) - B(0) - 3, v * (12.5 + ((i + 1) % 3)), 8.8), .5); } k.set('#22272d'); if (i % 2) k.beam(this.bo(s, -15, 14.6), this.bo(s, 15, 14.6), .1); } });
    this.lampen(l, B(61), B(93), 600); this.lichter([[62, 7, 0, [1, .55, .18], .9], [65, -7, 0, [1, .50, .16], .9], [68.4, 7, 0, [1, .55, .18], .9], [72, -11, 0, [1, .50, .16], 1.1, 10], [75.4, 12, 0, [1, .55, .20], 1.2, 12], [79, -12, 0, [1, .50, .16], 1.2, 12], [83, 7, 0, [1, .55, .18], .9], [87, -7, 0, [1, .50, .16], .9], [91, 7, 0, [.8, .5, .4], .9]]);
  }

  // ── Kaleidoskop: Röhre aus Spiegeln, die Bahn läuft einmal ganz herum ───────
  kaleidoskop() {
    const B = b => this.B(b), P = this.path, a = B(this.L.rohr[0]), e = B(this.L.rohr[1]), N = 48, R = 8.7, f = newFrame(), h = newFrame(), mitte = s => { P.hall(P.hOf(s), h); P.at(s, f); const k = 6.2 - curve(P.radius, s); return { p: h.p.map((v, i) => v + h.u[i] * (k > .01 ? k : 0)), r: [...h.r], u: [...h.u] }; }; this.gang = [a, e];
    for (let s = a; s < e; s += 65) { const q = min(e, s + 65), n = Math.ceil((q - s) / 3.25) + 1; this.add(sheet(n, N + 1, (i, j) => { const z = s + (q - s) * i / (n - 1), o = mitte(z), w = (floorS(j / 8) + (j % 8) / 8) * PI / 3, k = R; return [...o.p.map((v, c) => v + (o.r[c] * cos(w) + o.u[c] * sin(w)) * k), w / (2 * PI), z]; }), W10.kalei, s, q, 760); }
    // Kristallkranz an beiden Enden
    for (const [s, v] of [[a, 1], [e, -1]]) { const o = mitte(s), l = new Lampen(), t = this.path.at(s, f).t; for (let i = 0; i < 40; i++) { const w = i / 40 * 2 * PI, d = o.r.map((c, j) => c * cos(w) + o.u[j] * sin(w)), p = o.p.map((c, j) => c + d[j] * 8.4), q = p.map((c, j) => c + d[j] * (3.4 + 2.6 * (i * .618 % 1)) - t[j] * v * (2 + 2 * (i * .38 % 1))); this.kr('r', s, this.stab(p, q, .6 + .4 * (i * .618 % 1)), BUNT[i % 4], .7); if (i % 2) l.add(...o.p.map((c, j) => c + d[j] * 8.5 - t[j] * v * .5), [CYAN, LILA, ROSA, MINT][(i >> 1) % 4], 1.5, i / 10, 1, .2); }
      this.lampen(l, s - 5, s + 5, 700); const S0 = (this.beat(s)); this.netz([s - .01, s + .01], q => { const z = []; for (let j = 0; j <= 48; j++) { const w = j / 48 * 2 * PI, oo = o.p.map((c, i) => c + (o.r[i] * cos(w) + o.u[i] * sin(w)) * (q < s ? 8.6 : 34)); z.push([...oo, j, s + oo[1], .8, 0, 1, oo[1]]); } return z; }, W10.fels, 700, { stueck: 2 }); void S0; }
  }

  // ── Leuchtplatten über dem Abgrund ──────────────────────────────────────────
  platten() {
    const B = b => this.B(b), r = rng(33); this.bewuchs(122.4, 127.4, { je: 5, farben: [C1, C2, C4] }); this.bewuchs(128, 156, { je: 8, boden: 0, wand: .8, decke: .8, g: [1, 1.6], farben: [C2, C3, C1] });
    // Kristallsäulen wachsen aus der Tiefe, Balken ragen in den Raum
    for (let s = B(129); s < B(155.4); s += 9) for (const v of [-1, 1]) { const b = this.beat(s), W = this.weite(b, s, v), x = v * (11 + r() * (W - 13)), y = this.gel(b, s, x)[0]; if (y > -20) continue; const o = -2 - r() * 24 + (abs(x) > 18 ? r() * 26 : 0); this.kr('r', s, this.stab(this.bo(s, x, y - 2), this.bo(s + r() * 8 - 4, x + r() * 6 - 3, o), 1.6 + r() * 2.2), BUNT[r() * 3 | 0], .5); if (r() < .7) { const q = this.stand(s + 4, v * (7.5 + r() * 14), y + 2, r() * 6), g = 2.4 + r() * 3; this.kr('b0', s, q.multiply(this.m9.makeScale(g, g, g)), BUNT[r() * 4 | 0], .9); } }
    for (let i = 0; i < 12; i++) this.quallen.push({ s: B(129 + i * 2.2), x: (i % 2 ? 1 : -1) * (8 + (i * 7 % 13)), y: -4 + (i * 5 % 14), g: 1.2 + (i * .618 % 1) * 1.8, i: i + 30, c: BUNT[(i + 1) % 3] });
    this.lichter([[126, -10, 0, [.20, .50, .95]], [130, 12, -24, [.60, .25, .95], 1.4, 30], [134, -12, -24, [.15, .60, .95], 1.4, 30], [138.6, 12, -24, [.85, .25, .70], 1.4, 30], [143, -12, -24, [.50, .28, .95], 1.4, 30], [148, 12, -24, [.12, .65, .95], 1.4, 30], [153, -12, -24, [.60, .25, .95], 1.4, 30]]);
  }

  // ── Gang des Glimmwurms ─────────────────────────────────────────────────────
  wurmgang() {
    const B = b => this.B(b); this.bewuchs(156.4, 185, { je: 6, farben: [C4, C1, C5, C4], g: [.5, 1.1] }); this.bewuchs(191.4, 194, { je: 6, farben: [C4, C1] }); const X = 27, bogen = (b, v, H, D = 4.6, x0 = X) => { const s = B(b); this.wurm.push({ von: b - 6.5, bis: b + 5, n: 34, je: .125, gr: 1.75, s, fn: t => { const w = PI * (t - (b - 4.8)) / D; return w < -.35 || w > PI + .35 ? null : [s + 5 * cos(w), v * x0 * cos(w), -6 + (H + 6) * max(-1, sin(w) * 1.0)]; } }); // Löcher, aus denen er kommt
      for (const q of [-1, 1]) for (let i = 0; i < 7; i++) { const w = i / 7 * 2 * PI, a = .30 + .16 * sin(w), z = s + 4 * cos(w) * 1.1; this.kr('b0', s, this.anHuelle(z, q > 0 ? a : PI - a, .9, w), [C4, C5][i % 2], .8); } this.staub.push({ s, x: v * 21, b: b - 4.4 }, { s, x: -v * 21, b: b - .7 }); };
    bogen(161.6, 1, 16); bogen(166, -1, 15); bogen(170.4, 1, 17); bogen(181.2, -1, 16, 4.2);
    // Er schwimmt ein Stück neben dem Roboter her und springt mit ihm über die Schlucht
    this.wurm.push({ von: 171.5, bis: 194, n: 32, je: .115, gr: 1.55, s: 0, fn: t => { if (t < 172 || t > 192.5) return null; const s = B(t) + 30, auf = ss(t, 172, 173.6), sp = clamp((t - 184.4) / 5.2), w = sp * PI; return [s, -(12.6 + 2.2 * sin(t * .9)) * (1 - ss(sp, 0, 1)) + 14 * ss(sp, 0, 1), -9 + 13 * auf + 2 * sin(t * 1.35) * (1 - ss(sp, 0, .2)) + 15 * sin(w) - 34 * ss(sp, .8, 1.4) - (t > 189.6 ? (t - 189.6) * 9 : 0)]; } }); this.staub.push({ s: B(172.6) + 30, x: -12, b: 172.4 });
    this.lichter([[158, 10, 0, [.12, .75, .60]], [162, -11, 0, [.10, .60, .85]], [166, 11, 0, [.90, .55, .18], .9], [170, -11, 0, [.12, .75, .60]], [174, 11, 0, [.10, .60, .85]], [178, -11, 0, [.90, .55, .18], .9], [182, 11, 0, [.12, .75, .60]], [186, -13, 0, [.14, .70, .80], 1.2, 12], [190, 13, -10, [.60, .30, .90], 1.3, 16]]);
  }

  // ── Kristallorgel: Pfeifen, die im Takt aus dem See wachsen ─────────────────
  orgel() {
    const B = b => this.B(b), r = rng(61); for (let s = B(195), i = 0; s < B(226.8); s += 7.2, i++) for (const v of [-1, 1]) for (let j = 0; j < 4; j++) { const x = v * (9.6 + j * 5.2 + (i % 2) * 1.6 + r()); this.pfeifen.push({ s, p: this.bo(s + j * .9, x, 0), h: 2.4 + j * 3.6 + 3 * vn(i * .5, j), a: 1.6 + j * 1.1, r: .62 + j * .20, j, i, c: [C1, C2, C3, C5][j] }); }
    for (let s = B(194.4); s < B(227); s += 8) for (const v of [-1, 1]) { const a = .10 + r() * .8; this.kr('b0', s, this.anHuelle(s, v > 0 ? a : PI - a, 1.4 + r() * 1.5, r() * 6), BUNT[r() * 4 | 0], .5, 1); if (r() < .7) { const a2 = .95 + r() * .6; this.kr('b1', s, this.anHuelle(s, v > 0 ? a2 : PI - a2, 1.6 + r() * 1.8, r() * 6), BUNT[r() * 4 | 0], .5, 1); } }
    // Hängende Riesenpfeifen als Bögen über der Bahn
    for (const b of [198.4, 204.6, 211, 217.4, 223.6]) { const s = B(b); for (let i = 0; i <= 14; i++) { const w = .28 + i / 14 * (PI - .56), x = cos(w) * 25, y = 4 + sin(w) * 27, [hx, hy] = this.huelle(b, s, w); this.kr('r', s, this.stab(this.bo(s, hx * 1.05, hy + 1), this.bo(s, x * .82, y * .82 + 3 * sin(i * 1.7)), 1.1), BUNT[i % 4], .55, 1); } }
    for (let i = 0; i < 12; i++) this.quallen.push({ s: B(196 + i * 2.6), x: (i % 2 ? 1 : -1) * (7.5 + (i * 7 % 9)), y: 14 + (i * 5 % 9), g: 1.1 + (i * .618 % 1) * 1.4, i: i + 60, c: BUNT[i % 4] });
    this.lichter([[194, 14, 0, [.20, .50, .95], 1.2, 14], [198, -16, 0, [.80, .22, .70], 1.3, 14], [202, 16, 0, [.12, .60, .95], 1.3, 14], [206, -16, 0, [.95, .50, .15], 1.1, 14], [210, 16, 0, [.50, .25, .95], 1.3, 14], [214, -16, 0, [.12, .65, .95], 1.3, 14], [218, 16, 0, [.80, .22, .70], 1.3, 14], [222, -16, 0, [.12, .60, .95], 1.3, 14], [226, 14, 0, [.50, .25, .95], 1.2, 14]]);
  }

  // ── Looping durch eine Riesendruse ──────────────────────────────────────────
  druse() {
    const B = b => this.B(b), a = B(230.7), e = B(236.9), l = new Lampen(), r = rng(9); for (let i = 2; i < 96; i++) { const s = a + (e - a) * i / 98, q = (i * .618) % 1; for (const v of [-1, 1]) { if (v > 0 ? s < a + 46 : s > e - 46) continue; const p = this.world(s, v * 4.6, -.5), t = this.world(s + 1.5, v * (6.4 + q * 2.6), 2.2 + q * 4); this.kr('r', s, this.stab(p, t, .42 + q * .4), BUNT[(i + (v > 0 ? 1 : 0)) % 4], .7); if (i % 2) this.kr('b2', s, this.stand(s, 0, 0).setPosition(...this.world(s, v * 6, -1.2)).multiply(this.m9.makeScale(.8, .8, .8)), BUNT[i % 3], .6); if (i % 2) l.add(...this.world(s, v * 4.4, .5), [CYAN, ROSA, GOLD, LILA][i % 4], 1.6, i / 12, 1, .2); } }
    this.lampen(l, a - 20, e + 20, 900); this.bewuchs(227.6, 239.6, { je: 5.8, g: [1.4, 2.4], wand: 1, decke: 1, boden: .5, unten: 12 }); for (let i = 0; i < 34; i++) { const w = .15 + r() * 2.84, s = a - 30 + r() * 60; this.kr('b0', s, this.anHuelle(s, w, 2.4 + r() * 2.2, r() * 6), BUNT[r() * 4 | 0], .6); } this.lichter([[229.4, 14, 2, [.90, .30, .75], 1.4, 16], [231.6, -14, 2, [.15, .60, .95], 1.4, 20], [236, 14, 2, [.95, .60, .20], 1.3, 20], [237.6, -14, 2, [.50, .28, .95], 1.3, 14]]);
  }

  // ── Einsturz ────────────────────────────────────────────────────────────────
  einsturz() {
    const B = b => this.B(b); this.bewuchs(239.4, 258, { je: 6.4, farben: [C3, C5, C2], g: [.4, .7] }); this.bewuchs(258, 266, { je: 7, farben: [C3, C5], boden: 0, g: [.9, 1.4] }); this.bewuchs(266, 271, { je: 4.6, farben: [C1, C4, C1], g: [.4, .6] });
    for (const [b, v] of [[241.8, 1], [245.4, -1], [247.6, 1], [250.6, -1], [254.2, 1], [256.4, -1], [259.6, 1], [264, -1]]) { const s = B(b), W = this.weite(b, s, v); this.kipp.push({ b, s, v, x: v * min(W - 1, 24), y: 3, c: [C3, C5, C2, C1][this.kipp.length % 4], da: 0 }); }
    this.lichter([[241, 9, 0, [1, .30, .30]], [244.6, -9, 0, [.95, .45, .15]], [248.2, 9, 0, [.90, .25, .55]], [252, -9, 0, [1, .42, .16]], [255.6, 9, 0, [.90, .25, .45]], [259.6, -12, 0, [1, .42, .16], 1.1, 12], [263, 12, -10, [.80, .28, .75], 1.3, 16], [267, -8, 0, [.20, .60, .80]], [270.4, 8, 0, [.25, .75, .80], 1.1]]);
  }

  // ── Draußen: Polarnacht, Klippe, Gletscherbahn ──────────────────────────────
  draussen() {
    const B = b => this.B(b), K = this.kante, S = []; for (let s = B(AUS); s < K + 560;) { S.push(s); s += s < K - 20 ? 4.4 : s < K + 40 ? 2.8 : 4 + (s - K - 40) * .10; } const X = AUSSEN; this.netz(S, s => { const b = min(this.beat(min(s, K)), 300); return X.map(x => { const [y, art, tief] = this.gel(max(b, AUS + .01), s, x); return [...this.bo(min(s, K), x, y).map((v, i) => s > K ? v + this.fh.t[i] * (s - K) * (i === 1 ? 0 : 1) : v), x, s, art, tief]; }); }, E.boden, 1500, { an: 2, stueck: 16 });
    const r = rng(8), T0 = [], T1 = [], Fi = []; for (let s = B(272.2); s < K - 4; s += 5) { const b = this.beat(s); for (const v of [-1, 1]) { for (let i = 0; i < 2; i++) if (r() < .6) (r() < .5 ? T0 : T1).push([...this.sitztS(s, b, v * (14 + r() * 60), .6 + r() * .6, r() * 6, .4), [.85, .9, 1]]); if (r() < .3) Fi.push(this.sitztS(s, b, v * (8 + r() * 16), .5 + r() * .9, r() * 6, .5)); if (r() < .55) { const x = v * (6.8 + r() * 12), g = .3 + r() * .6; this.kr(['b0', 'b1', 'b2'][r() * 3 | 0], s, this.stand(s, x, this.gel(b, s, x)[0] - .1, r() * 6).multiply(this.m9.makeScale(g, g, g)), BUNT[r() * 4 | 0], .7); } } }
    this.streu(Z.tanne(0), T0, 460); this.streu(Z.tanne(1), T1, 460); this.streu(Z.findling('#4d5a70'), Fi, 380); this.lichter([[274, -10, 0, [.10, .42, .40], .7], [278, 10, 0, [.18, .24, .60], .7], [282, -10, 0, [.10, .42, .40], .7], [286, 10, 0, [1, .55, .20], .8]]);
  }
  ende() {
    this.schlussK = [[0, 0, 3.2, 47, 0, 1.6, 33, 0], [1.9, 0, 3.8, 13.4, 0, 4.2, -30, 0], [24, 0, 3.8, 13.4, 0, 4.2, -30, 0]]; const K = this.kante, [g, l] = this.baue((k, l) => K10.station(k, l)); this.modell(g, this.stand(K - 27, 0, -.1), K - 27, 14, 900, l);
    // Trageseile hinunter ins Tal, zwei Masten, die Kabine fährt von unten herauf
    const pt = (d, x, y) => { const p = this.bo(K, x, y), t = this.fh.t; const lg = hypot(t[0], t[2]); return [p[0] + t[0] / lg * d, p[1], p[2] + t[2] / lg * d]; }, seil = d => d < 170 ? 6.4 - 15 * d / 170 - 22 * (d / 170) * (1 - d / 170) : -8.6 - 34 * (d - 170) / 220 - 30 * ((d - 170) / 220) * (1 - (d - 170) / 220); this.seil = seil; this.ptE = pt; const k = new Kit(3000); k.set('#1c2026', { g: .6 }); for (const x of [-4.6, 4.6]) { k.beam(pt(-30, x, 6.4), pt(0, x, 6.4), .13); for (let d = 0; d < 390; d += 13) k.beam(pt(d, x, seil(d)), pt(d + 13, x, seil(d + 13)), .13); } this.add(k.geometry(), M.werk, K - 60, K + 200, 1200);
    for (const d of [170, 390]) { const km = new Kit(2000); K10.mast(km); const m = this.stand(K, 0, 0); const f = this.gel(299, K + d, 0)[0], q = (seil(d) - f) / 26.4; m.setPosition(...pt(d, 0, f)).multiply(this.m9.makeScale(1.6, q, 1.6)); const lm = new Lampen(); lm.add(0, 27.2, 0, '#ff2a20', 3, 0, .5, .1); this.modell(km.geometry(), m, K, 60, 1200, lm); }
    const [kg, kl] = this.baue((k, l) => K10.kabine(k, l)); const m0 = this.stand(K, 0, 0); this.kabinen = [-1, 1].map(v => this.fahr(kg, kl, 266, 1e9, (X, b, z) => { const o = this.outroO ?? 0, d = v < 0 ? 4 + 230 * (1 - smooth(clamp((o - 1.2) / 6.6))) ** 1.2 + .3 : 40 + 120 * smooth(clamp(o / 14)); X.copy(m0).setPosition(...pt(d, v * 4.6, seil(d) - 6.7)); X.multiply(this.m9.makeRotationZ(.03 * sin(z * 1.3 + v))); }));
    // Ferne Lichter im Tal, leuchtende Kristalle an der Klippe
    const lf = new Lampen(), r = rng(12); for (let i = 0; i < 46; i++) { const d = 120 + r() * 360, x = (r() - .5) * 180; lf.add(...pt(d, x, this.gel(299, K + d, x)[0] + 2), [CYAN, MINT, LILA, GOLD][i % 4], 2 + r() * 3, i / 9, .5, .5); } this.lampen(lf, K - 200, K + 300, 1400); for (const v of [-1, 1]) for (let i = 0; i < 5; i++) { const x = v * (10.4 + i * 3.2), g = .8 + r() * 1.2; this.kr(['b0', 'b1'][i % 2], K - 10, this.stand(K - 4 - r() * 12, x, this.gel(299, K - 6, x)[0] - .3, r() * 6).multiply(this.m9.makeScale(g, g, g)), BUNT[i % 4], .8); } this.setze(900);
    const d0 = (b, X, H, g, d, y0, v) => this.wurm.push({ von: b - 1, bis: b + 16, n: 38, je: .15, gr: g, s: K, outro: 1, fn: t => { const w = PI * (t - b) / 8; return w < -.3 || w > PI + .3 ? null : pt(d + 14 * cos(w), v * X * cos(w), y0 + H * sin(w)); } }); for (let i = 0; i < 12; i++) d0(296 + i * 13, 56, 112, 4.4, 118, -74, i % 2 ? 1 : -1);
  }
  himmel10() { this.dome(); this.sky.material = E.himmel; const t = this.path.hall(this.path.hOf(this.B(288)), this.f).t, w = Math.atan2(t[0], -t[2]); this.vulkanAz = w * 180 / PI + 24; const az = w - .5, h = .32; this.sonneA = new THREE.Vector3(sin(az), h, -cos(az)).normalize(); this.endeM = this.stand(this.kante - 5); this.saeulen.sort((a, b) => a.s - b.s); }

  // ── Film vor dem Lauf: Flug durch den Dom und den Stollen bis zum Roboter ───
  auftakt(v, asp) { this.filmK ??= (B => [[0, B(54), -22, 24, B(44), 6, 10], [.9, B(47.6), 10, 15, B(38), -6, 12], [1.8, B(40), -9, 7, B(31), 0, 9], [2.7, B(32), 0, 9, B(24), 0, 7], [3.5, B(23), 2, 8, B(15), -1, 6], [4.2, B(13), -2, 7.4, B(5), 0, 5], [4.9, B(4), 0, 7, 0, 0, 3], [5.5, 34, 1.4, 5, -44, 0, 1.4], [6.0, -30, 2.3, 1.9, -51, 0, 1.2], [6.7, -53.5, 3, 1.7, -51.5, 0, 1.1]].map(k => [k[0], this.bo(k[1], k[2], k[3]), this.bo(k[4], k[5], k[6]), k[1]]))(b => this.B(b)); return super.auftakt(v, asp); }

  // ── Jedes Bild ──────────────────────────────────────────────────────────────
  update(g, dt, s, beat, cam, still) {
    const A = this.m3, X = this.m5, z = g.time, L = this.L, P = this.path, po = this.pool, G = E.gemein, outro = g.state === 'outro' && beat >= L.beats, o = outro ? g.o : 0, film = g.vor > 0, B = b => this.B(b), hin = film ? this.filmS ?? s : min(s, P.total), fb = film ? this.beat(hin) : beat, C = K => curve(K, fb), spiel = g.state === 'play' && !film; g.things.spiel = g; this.jetzt = beat; this.outroO = o;
    const innen = !film && beat > 99.4 && beat < 117.6, tl = this.gang; for (const c of this.chunks) c.mesh.visible = film ? c.b > hin - 520 && c.a < hin + (L.vorfilm - g.vor > 5.5 ? 560 : 60) : c.b > hin - (beat > 229 && beat < 240 ? 160 : 75) && c.a < s + (innen ? min(c.view, 420) : c.view) && !(innen && (c.b < tl[0] - 4 || c.a > tl[1] + 260)) && !(beat < 94 && beat > 60 && c.a > tl[1] + 60);
    const K0 = L.looks; let i = 1; while (i < K0.length - 1 && fb > K0[i][0]) i++; setLook(K0[i - 1][1], K0[i][1], clamp((fb - K0[i - 1][0]) / (K0[i][0] - K0[i - 1][0])), 0, this.sonneA); U.uBlitz.value = 0;
    const FA = [[0, C1, C2, [1, 1, 1.05], -.05], [28, C1, C2, [1, 1, 1.05], .02], [34, C1, C2, [.95, 1, 1.15], .16], [57, C2, C3, [1, .95, 1.15], .18], [63, C5, C4, [1.45, 1.05, .80], -.06], [91, C5, C3, [1.45, 1.05, .80], -.04], [98, C1, C3, [1, 1, 1], .3], [122, C2, C1, [1, .95, 1.1], .1], [130, C2, C3, [1, .92, 1.15], .16], [155, C1, C2, [1, 1, 1.05], .1], [160, C4, C1, [.90, 1.10, 1.0], .0], [186, C4, C2, [.95, 1.08, 1.05], .08], [194, C1, C3, [1, .95, 1.15], .16], [226, C3, C1, [1, .95, 1.15], .2], [231, C3, C2, [1.05, .95, 1.1], .62], [238, C2, C5, [1.05, .95, 1.05], .5], [242, C5, C3, [1.2, .95, .95], .0], [262, C3, C2, [1.1, .95, 1], .06], [268, C4, C1, [.95, 1.05, 1.1], .0], [288, C4, C1, [.95, 1.05, 1.1], .0]]; { let j = 1; while (j < FA.length - 1 && fb > FA[j][0]) j++; const a = FA[j - 1], b = FA[j], u = smooth(clamp((fb - a[0]) / (b[0] - a[0]))), m = (v, p, q, f = 1) => v.set(...[0, 1, 2].map(i => (p[i] + (q[i] - p[i]) * u) * f)); m(G10.uAder.value, a[1], b[1], 1.5); m(G10.uAder2.value, a[2], b[2], 1.5); m(G10.uStein.value, a[3], b[3]); G10.uDruse.value = a[4] + (b[4] - a[4]) * u; }
    G10.uKraft.value = (film ? .8 : 1) * C([[0, .85], [34, 1], [63, .75], [98, 1], [130, 1.05], [194, 1.15], [231, 1.2], [242, .8], [268, .9], [276, .4], [288, .4]]) * (still ? .6 : 1);
    const raus = !film && beat > 262, st = .15; G.uSicht.value = 1; G.uSturm.value = st; G.uStern.value = 1; G.uPolar.value = raus ? C([[262, .9], [274, 1.15], [288, 1.2]]) : .10; G.uSonne.value = 0; G.uGlut.value = raus ? .35 * (.92 + .10 * sin(z * 2.3) * sin(z * 1.1)) : 0; G.uBruch.value = 0; G.uVulkan.value.set(this.vulkanAz, 5); G.uMenge.value = film ? .2 : C([[0, .10], [31, .16], [60, .16], [63, .1], [95, .06], [98, 0], [120, 0], [126, .16], [240, .2], [268, .2], [276, .5], [288, .5]]); G.uWind.value.set(.8, raus ? -2.6 : .7, .6); W9.gemein.uDurch.value.set(.30, .62, .9); PARK.gemein.uPx.value = (g.post?.rt?.height || 800) / 2;
    this.sky.position.copy(cam); this.sky.visible = raus; this.flocken.visible = !innen;
    // Glimmwurm: Der Kopf läuft die Kurve entlang, jedes Glied folgt ihm nach
    for (const p of Object.values(po)) p.begin(); let nahW = null, nahD = 1e9; const Q = this.qq ??= { a: new THREE.Vector3(), b: new THREE.Vector3(), u: new THREE.Vector3(0, 1, 0), m: new THREE.Matrix4(), s: new THREE.Vector3() }; if (!film && (beat > 150 && beat < 196 || outro)) for (const w of this.wurm) { if (beat < w.von || beat > w.bis || !!w.outro !== outro) continue; for (let j = 0; j < w.n; j++) { const t = beat - j * w.je, p = w.fn(t), q = p && w.fn(t + .05); if (!q) continue; const a = w.outro ? p : this.bo(p[0], p[1], p[2]), b = w.outro ? q : this.bo(q[0], q[1], q[2]); Q.a.set(...a); Q.b.set(...b); X.lookAt(Q.a, Q.b, Q.u).setPosition(Q.a); const dick = j ? w.gr * (1.06 - .72 * (j / w.n) ** 2.2) * (1 + .06 * sin(j * .9 - z * 9)) : w.gr; X.multiply(A.makeScale(dick, dick, dick * (j ? 1.22 : 1))); (j ? po.glied : po.kopf).add(X, 1, 1, 1, j ? .7 + .7 * Math.exp(-3 * ((beat - j * .09) % 1 + 1) % 1) : 1); const d = Q.a.distanceTo(cam); if (d < nahD && a[1] > cam.y - 30) { nahD = d; nahW = a; } } }
    { const S = G.uSaeule.value, SF = G.uSaeuleF.value, nmax = nahW ? 7 : 8; let j = 0; for (const q of this.saeulen) { if (j >= nmax) break; if (q.s < hin - (film ? 200 : 26)) continue; S[j].set(...q.a); SF[j].set(...q.c); j++; } for (; j < 8; j++) SF[j].set(0, 0, 0, 1); if (nahW) { S[7].set(nahW[0], nahW[2], nahW[1] - 2, nahW[1] + 2); SF[7].set(.10, .60, .62, 6); } }
    this.crumble(g, s); if (beat < (this.last ?? 0) - 1) { this.gischt.clear(); for (const q of this.kipp) q.da = 0; for (const q of this.staub) q.da = 0; this.beben = 0; } this.last = beat; this.pulver.begin();
    const weg = (p, n, v, w, gr = 1, al = .5, fall = 9) => { for (let j = 0; j < n; j++) this.gischt.add([p[0] + (Math.random() - .5) * w, p[1] + (Math.random() - .5) * w * .3, p[2] + (Math.random() - .5) * w], [v[0] + (Math.random() - .5) * w, v[1] * (.5 + Math.random() * .7), v[2] + (Math.random() - .5) * w], 1.3 * gr, 5 * gr, 1.3, al, fall); };
    if (spiel) for (const q of this.staub) { if (beat > q.b && beat < q.b + 1 && !q.da) { q.da = 1; weg(this.bo(q.s, q.x, 6), 10, [0, 2, 0], 9, 1.3, .30, 6); g.sound.sfx('smash', .6); g.shake = max(g.shake, .35); } else if (beat < q.b) q.da = 0; }
    // Quallen schweben auf und ab
    for (const q of this.quallen) if (q.s > hin - (film ? 420 : 20) && q.s < hin + 360) { X.copy(this.stand(q.s + 3 * sin(z * .2 + q.i), q.x + 1.6 * sin(z * .33 + q.i * 2), q.y + 1.8 * sin(z * .5 + q.i * 1.3))).multiply(A.makeRotationZ(.16 * sin(z * .4 + q.i))).multiply(A.makeScale(q.g, q.g, q.g)); po.qualle.add(X, q.c[0], q.c[1], q.c[2], (q.i * .37) % 1); }
    // Mine: hämmernde Roboter, Loren auf den Nebengleisen, Förderräder
    if (!film && beat > 44 && beat < 95) { for (const q of this.hauer) if (q.s > hin - 14 && q.s < hin + 240) { const t = (beat * .5 + q.i * .25) % 1, hieb = t < .7 ? smooth(t / .7) : 1 - smooth((t - .7) / .16); X.copy(this.stand(q.s, q.x, q.y, -q.v * PI / 2)).multiply(A.makeScale(1.25, 1.25, 1.25)).multiply(A.makeTranslation(0, .05 * hieb, 0)); po.hauer.add(X, 1, 1, 1, 1); X.multiply(A.makeTranslation(0, 1.25, -.1)).multiply(A.makeRotationX(.2 + 1.5 * hieb)); po.hacke.add(X); } for (let j = 0; j < 10; j++) { const v = j % 2 ? 1 : -1, Q2 = 260, u = ((z * (v > 0 ? 13 : -24) + j * 52) % Q2 + Q2) % Q2, q = s - 20 + (v > 0 ? u : u); if (q < B(62) || q > B(91.6)) continue; X.copy(this.stand(q, v * 5.7, .02, v > 0 ? 0 : PI)).multiply(A.makeTranslation(0, .02 * sin(q * 4), 0)); po.lore.add(X, ...[[.62, .30, .16], [.20, .42, .55], [.50, .20, .34]][j % 3], 1); } for (const q of this.raeder) if (q.s > hin - 20 && q.s < hin + 380) { X.copy(this.stand(q.s, q.x, q.y, .0)).multiply(A.makeRotationZ(z * .9)); po.rad.add(X); } }
    // Orgel: Bei jedem Schlag läuft eine Welle vom Roboter aus durch die Pfeifen, auch im Spiegelbild
    if (!film && beat > 178 && beat < 229) for (const q of this.pfeifen) { const d = q.s - s; if (d < -22 || d > 330) continue; const f = ((beat - max(0, d) / 95 - q.j * .12) % 1 + 1) % 1, h = q.h + q.a * 2.6 * Math.exp(-3.4 * f) * (((q.i + Math.floor(beat - max(0, d) / 95)) * 7 + q.j * 3) % 5 > 1 ? 1 : .35), y = this.hoeheSee ??= this.bo(B(210), 0, SEE)[1]; X.makeScale(q.r, h, q.r).setPosition(q.p[0], y, q.p[2]); const e = .30 + 1.1 * Math.exp(-3.4 * f); po.orgel.add(X, q.c[0], q.c[1], q.c[2], e); X.makeScale(q.r, -h, q.r).setPosition(q.p[0], y, q.p[2]); po.orgel.add(X, q.c[0] * .8, q.c[1] * .8, q.c[2] * .8, e * .8); }
    // Einsturz: Riesenkristalle kippen über die Bahn, neben ihr regnet es Steine
    if (!film && beat > 232 && beat < 268) { for (const q of this.kipp) { if (q.s < s - 40 || q.s > s + 300) continue; const t = clamp((s + 112 - q.s) / 74, 0, 1.3), w = min(1.02, 1.02 * t * t) + (t > 1 ? .03 * Math.exp(-(t - 1) * 16) * sin(t * 40) : 0) - .12 * (1 - min(1, t)); X.copy(this.stand(q.s, q.x, q.y)).multiply(A.makeRotationZ(q.v * w)).multiply(A.makeTranslation(0, -3, 0)).multiply(A.makeScale(1.9, 30, 1.9)); po.turm.add(X, ...q.c, .6 + .5 * min(1, t)); if (t >= 1 && !q.da) { q.da = 1; weg(this.bo(q.s, -q.x * .6, 14), 8, [0, 1, 0], 9, 1.4, .34, 8); if (spiel) { g.sound.sfx('smash', .8); g.sound.sfx('donner', .5); g.shake = max(g.shake, .45); } } else if (t < .6) q.da = 0; }
      for (let j = 0; j < 22; j++) { const v = j % 2 ? 1 : -1, T1 = 1.5 + (j % 5) * .16, t = ((z / T1 + j * .618) % 1) * T1, q = Math.floor((s + 26 + j * 8.7) / 9) * 9 + (j * 5 % 9), x = v * (7.4 + (j * 7 % 8)), b = this.beat(q); if (b < 239.6 || b > 258) continue; const H = 15, y = H - 13 * t * t * 1.4, bo = this.gel(b, q, x)[0]; if (y < bo - 1) continue; const gr = .22 + (j * .618 % 1) * .4; X.copy(this.stand(q, x, max(y, bo))).multiply(A.makeRotationX(z * 3 + j)).multiply(A.makeRotationZ(z * 2 + j)).multiply(A.makeScale(gr, gr, gr)); po.brocken.add(X); }
      if (beat > 239 && spiel) { g.shake = max(g.shake, beat < 258 ? .10 : 0); if (!this.beben) { this.beben = 1; g.sound.sfx('donner', 1.2); g.sound.sfx('bruch'); g.shake = .9; } } if (beat > 239 && beat < 258 && Math.random() < dt * 12) weg(this.bo(s + 20 + Math.random() * 60, (Math.random() < .5 ? -1 : 1) * (6 + Math.random() * 6), 12), 1, [0, -3, 0], 3, 1.1, .22, 3); }
    for (const q of this.mob) { const an = !film && beat > q.von && beat < q.bis; q.m.visible = an; if (q.p) q.p.visible = an; if (!an) continue; q.fn(q.m.matrix, beat, z); q.m.matrixWorldNeedsUpdate = true; if (q.p) { q.p.matrix.copy(q.m.matrix); q.p.matrixWorldNeedsUpdate = true; } }
    for (const p of Object.values(po)) p.end(); this.pulver.end(cam); this.gischt.update(dt * g.slow); g.sound.roar(['play', 'title', 'outro'].includes(g.state) ? outro ? .25 : C([[0, .25], [30, .10], [60, .14], [96, .06], [130, .22], [156, .18], [190, .2], [226, .1], [240, .5], [260, .6], [270, .3], [288, .25]]) : 0); void F; void Kit;
  }
}
const floorS = v => Math.floor(v + 1e-9);
