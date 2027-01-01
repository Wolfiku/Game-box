// ── Welt 2, Level 5: Badedorf, heißer Fluss, Sinterterrassen, Wasserwirbel, Regenbogensee, Wasserring, großes Badehaus, Dampfsturm, Schwefelfeld, Heizröhre ─
import { THREE, M, U, TEX as T, rng } from './gl.js';
import { Kit, Pool } from './kit.js';
import { newFrame, smooth, clamp, curve } from './path.js';
import { Gischt } from './staudamm.js';
import { setLook } from './look.js';
import { sheet, ss, fbm, vn } from './offen.js';
import { L as PARK, Lampen } from './parklicht.js';
import { Schnee, Schneeverkehr, stufen, kamm, brocken2 } from './schneewelt.js';
import { E, flocken } from './schneelicht.js';
import { W9 } from './falllicht.js';
import { W13 } from './quellenlicht.js';
import * as F from './fahrzeuge.js';
import * as Z from './schneeteile.js';
import * as K9 from './fallteile.js';
import * as K10 from './hoehlteile.js';
import * as Q from './quellteile.js';

const { PI, SCHNEE } = Z, { sin, cos, abs, max, min, hypot } = Math, G13 = W13.gemein, GRUEN = [.25, 1, .55], HEISS = [1.5, .12, .05], WEISS = [.80, .95, 1];
const im = (z, b) => b > z[0] && b < z[1], da = (z, b, v, n) => ss(b, z[0] - v, z[0]) * (1 - ss(b, z[1], z[1] + n)), takt = beat => Math.exp(-3.2 * (((beat % 1) + 1) % 1));
const LACK = [[.80, .16, .10], [.10, .42, .46], [.88, .62, .16], [.16, .30, .58], [.86, .82, .72]], LAUB = [[.92, .22, .07], [.95, .48, .08], [.80, .12, .09], [.95, .66, .14]], FALL = 1.3, FLUSSY = -1.05, SEEY = -5.2;

// ── Hindernisse ───────────────────────────────────────────────────────────────
export class Quellverkehr extends Schneeverkehr {
  constructor(scene, path, data) {
    super(scene, path, data); const P = this.pools, neu = (name, fn, n, mat = M.frei) => { const k = new Kit(3000); fn(k); if (P[name]) { this.group.remove(P[name].mesh); P[name].mesh.geometry.dispose(); } P[name] = new Pool(k.geometry(), n, mat); this.group.add(P[name].mesh); };
    neu('boot', Q.boot, 30); neu('zier', Q.bootZier, 30); neu('stapel', Q.stapel, 14); neu('zuberx', Q.zuberX, 12); neu('sinter', Q.sinterX, 14); neu('schwefel', Q.schwefelX, 14); neu('J', Q.zaun(6.9), 6); neu('j', Q.zaun(2.05), 8); neu('R', Q.vorhang, 5); neu('b', Q.staemme, 3); neu('mund', Q.mund('#ff3a1a'), 14); neu('mundg', Q.mund('#3aff8a'), 12); neu('absprung', K10.absprung, 4); neu('sprungpfeil', K10.sprungpfeil, 4);
    const g = new THREE.CylinderGeometry(1, .62, 1, 14, 10, true); g.translate(0, .5, 0); P.strahl = new Pool(g, 34, W13.saeule); P.strahl.mesh.renderOrder = 5; this.group.add(P.strahl.mesh);
  }
  vor(data) {
    super.vor(data); const L = this.path.level; for (const o of data.obstacles) { const i = o.beat * 7 + o.lane * 5 | 0, b = o.beat; o.heiss = false; if (o.type === 'x') o.pool = im(L.schwefel, b) ? i % 3 ? 'schwefel' : 'sinter' : im(L.terrassen, b) || im(L.see, b) || b > 308 ? i % 4 ? 'sinter' : 'zuberx' : im(L.rohr2, b) ? 'stapel' : i % 2 ? 'zuberx' : 'stapel'; }
    data.decks.forEach((d, i) => { d.bahn = L.bahnen.find(q => d.beat >= q[0] && d.beat < q[1]); d.farbe = LACK[(i * 2) % 5]; d.halt = this.path.B(d.bahn[1]); d.sprung = data.decks.some(e => e.lane === d.lane && e.beat > d.end && e.beat < d.end + 1.2); });
  }
  // Boote: mehrere Kähne hintereinander. Beim Landen tauchen sie ein, im Sturm schaukeln sie stärker und kentern hinter dem Roboter
  wagen(d, X, s, time) {
    const P = this.pools, A = this.a, n = max(1, Math.round(d.len / Q.BL)), L = d.len / n, g = this.spiel, wild = d.beat > 200, auf = g && g.state === 'play' && s > d.s && s < d.s + d.len && abs(g.x - d.x) < .8 && g.y - g.ground < .06 && g.ground > .1; if (auf && !d.auf) d.t0 = time; d.auf = auf; const u = time - d.t0, puls = takt((g?.t ?? 0) * 128 / 60); d.top = d.oben - (u >= 0 && u < 1.4 ? .17 * Math.exp(-3.4 * u) * abs(sin(u * 7)) : 0);
    const weg = min(0, d.halt - d.s - d.len);
    for (let i = 0; i < n; i++) {
      const q = d.s + weg + i * L, w = wild ? max(0, (s - q - L - 1) / 22) : 0; if (q - s < -40 || q - s > 300 || w > 1.5) continue; const v = i % 2 ? 1 : -1;
      this.place(q + L / 2, d.x, d.top + .03 * sin(time * 2.3 + i + d.beat) - 2.6 * w * w, X).multiply(A.makeRotationZ(v * (.9 * w + (wild ? .028 : .012) * sin(time * 1.7 + i)))).multiply(A.makeRotationX(.3 * w * w)).multiply(A.makeTranslation(0, 0, L / 2)).multiply(A.makeScale(1, 1, (L - .1) / Q.BL)); P.boot.add(X, ...d.farbe, 1); P.zier.add(X);
      const G = g?.world?.gischt; if (G && abs(q - s) < 90 && Math.random() < .05) G.add(g.world.ort(q + L, d.x + (Math.random() - .5) * 2.4, FLUSSY), [(Math.random() - .5) * 3, 1.6 + Math.random() * 2, (Math.random() - .5) * 3], .5, 1.8, .6, .35, 7);
    }
    if (d.s - s < 75 && d.s > s - 3) { this.place(d.s, d.x, d.top, X); P.kante.add(X); }
    const e = d.s + d.len; if (d.sprung && e > s - 3 && e - s < 75) { this.place(e, d.x, d.top, X); P.absprung.add(X, 1, 1, 1, .5 + .25 * puls); X.multiply(A.makeTranslation(0, 1.25 + .22 * puls, -1.6)); P.sprungpfeil.add(X, 1, 1, 1, .65 + .3 * puls); }
    return true;
  }
  strahl(X, r, h, c, a = 1) { this.b.copy(X).multiply(this.a.makeScale(r, h, r)); this.pools.strahl.add(this.b, ...c, a); }
  extra(o, X, k, now) {
    const P = this.pools; if (o.type !== 'o') return super.extra(o, X, k, now);
    // Geysir: von weitem roter Ring und brodelnder Stummel, gut eine Sekunde vorher schießt er hoch
    const t = now - (o.T - FALL), auf = smooth(t / .22), zu = 1 - smooth((t - 1.9) / .5), h = .9 + .35 * abs(sin(now * 9 + o.s0)) + 7.2 * auf * zu; P.mund.add(X); P.gx.add(X, 1, 1, 1, k * (.9 + .5 * auf)); P.ziel.add(X, 1, 1, 1, k * (.8 + .35 * sin(now * 14))); this.strahl(X, .72 + .34 * auf, h, HEISS, 1); this.strahl(X, .30 + .1 * auf, h * .8, [1, .62, .4], .7);
    if (t > 0 && !o.knall) { o.knall = 1; const g = this.spiel, G = g?.world?.gischt, e = X.elements; if (G) for (let j = 0; j < 4; j++) G.add([e[12] + e[4] * 6, e[13] + e[5] * 6, e[14] + e[6] * 6], [(Math.random() - .5) * 6, 2 + Math.random() * 3, (Math.random() - .5) * 6], 1.6, 4.5, 1.2, .3, 3); if (g?.state === 'play' && o.lane === 1) g.sound.sfx('zisch', .35); } else if (t < -.2) o.knall = 0;
    return true;
  }
  update(s, time, beat, show) { this.jetzt = beat; super.update(s, time, beat, show); }
}

// ── Welt ──────────────────────────────────────────────────────────────────────
export class Quellen extends Schnee {
  constructor(scene, path, data) { super(scene, path, data); this.sl = [path.B(166), 1e9]; this.dampf = []; this.geys = []; this.raeder = []; this.bader = []; this.ze = new THREE.Vector3(); this.y0 = path.hall(path.hOf(path.B(147)), newFrame()).p[1] + SEEY; }
  bo(s, x, y) { const P = this.path, h = P.hall(P.hOf(s), this.fh), l = hypot(h.t[0], h.t[2]), rx = -h.t[2] / l, rz = h.t[0] / l; if (s > this.sl[0]) { const q = P.slot(s), i = q | 0, p = P.mix(P.A, i, q - i, this.ax ??= [0, 0, 0]); x += (p[0] - h.p[0]) * h.r[0] + (p[1] - h.p[1]) * h.r[1] + (p[2] - h.p[2]) * h.r[2]; } return [h.p[0] + rx * x, h.p[1] + y, h.p[2] + rz * x]; }
  ort(s, x, y) { return this.world(s, x, y); }
  innen(b) { return da(this.L.haus, b, .1, .1); }
  // Wie tief steckt man auf einer Insel? > 0: Insel, < 0: See
  imSee(s) { return min(s - this.seeA, this.seeB - s); }
  insel(s, a) { let d = -1e9; for (const [p, q] of this.inseln) d = max(d, min(s - p, q - s)); return min(d, 99) - max(0, a - 6.6); }
  // Höhe neben der Bahn, Art des Bodens (0 Schnee, 1 Moos, 2 Sinter, 3 Schwefel) und Tiefe (unter Wasser)
  gel(b, s, x) {
    const a = abs(x), v = x > 0 ? 1 : -1, q = x > 0 ? 3 : 9, n = fbm(x * .021 + 40, s * .021 + 9, 4) - .47, f = vn(x * .11 + 7, s * .11) - .5, k = kamm(x * .034 + 5, s * .034 + 2, 3); let tief = 0, art = curve([[0, 0], [30, .1], [38, .95], [60, 1.1], [67, 2], [97, 2.05], [131, 2], [177, 2], [182, 1.1], [216, .8], [250, 1.2], [258, 3], [320, 3]], b);
    let y = -.12 + ss(a, 4.4, 9) * (.35 + f * .8) + ss(a, 24, 70) * n * 15 + ss(a, 9, 24) * k * 1.6;
    if (b < 34) y += ss(a, 30, 150) * (40 + 30 * k); if (b > 97 && b < 99.4) y += ss(a, 9, 46) * (30 + 24 * k) * ss(b, 97.4, 99); if (b > 123.6 && b < 127) y += ss(a, 9, 60) * (26 + 30 * k);
    // Sinterterrassen: eine Seite steigt in flachen Becken an, die andere fällt ab
    if (b > 62.5 && b < 99) { const u = ss(b, 63.4, 66), hang = ss(a, 6, 120) * (v * sin(s * .009 + 1) * 26 + 10) + n * 13 * ss(a, 6, 30), st = 2.1, z = hang / st, i = Math.floor(z), h = (i + ss(z - i, .70, .96)) * st; y += (-.12 + h * ss(a, 5.4, 9) - y) * u * (1 - ss(b, 97, 99)); }
    // Regenbogensee mit Inseln
    const e = this.imSee(s); if (e > -60) { const ufer = 118 + 46 * (fbm(s * .012, q, 3) - .5), rel = this.y0 - this.bo(s, 0, 0)[1], i = this.insel(s, a) + 3.2 * (vn(x * .22, s * .22) - .4) * ss(a, 5, 8), d = max(0, -i), st = d / 2.5, j = Math.floor(st), h = -.12 - (j + ss(st - j, .55, .95)) * 1.15, bett = rel - 2.5 + ss(a, ufer - 30, ufer + 8) * 5 + ss(a, ufer, ufer + 130) * (34 + 30 * k), u = ss(e, -3, 1); y += (max(bett, h) - y) * (a < 5 ? ss(e, -1, .4) : u); tief = min(tief, h < rel && a < ufer ? -4 * u : 0); }
    if (b > 178.4 && b < 184.2) y += ss(a, 12, 110) * (30 + 30 * k) * ss(b, 178.4, 181); if (b > 218 && b < 227) y += ss(a, 12, 90) * (34 + 36 * k);
    const hi = this.innen(b); if (hi) { const u = hi * (1 - ss(a, 20, 30)); y = y * (1 - u) - .75 * u; }
    // Fluss: Ufer, das an den Enden als Bucht um die Anleger greift
    for (const [i, w] of this.wl.entries()) { const d = min(s - w[0], w[1] - s) + (a - 4.2) * .95; if (d < -4) continue; const eng = i ? 15 : 19, hw = eng + 13 * vn(s * .018, q) + 3 * (vn(s * .09, q + 5) - .5), drin = ss(d, -3.5, 2.5) * (1 - ss(a, hw - 4, hw + 1.4)); y = y * (1 - ss(a, hw + 1, hw + 10) * .4) + ss(a, hw + 3, hw + 14) * (i ? 15 : 7) * ss(d, 0, 20) * (.5 + vn(s * .03, q + 2)) + ss(a, hw + 16, hw + 110) * (i ? 40 : 26) * (.7 + k); y += (-4.4 - y) * drin; tief = min(tief, -4 * drin); }
    if (b > 255 && b < 288) y += ss(a, 10, 34) * k * 7 + ss(a, 50, 200) * (26 + 40 * k) - ss(a, 9, 40) * 1.2;
    if (b > 286.4 && b < 288.6) y += ss(a, 9, 46) * (26 + 24 * k) * ss(b, 286.6, 288.2); if (b > 307) y += ss(a, 10, 70) * (22 + 30 * k) * (1 - .8 * ss(b, 310, 316));
    const ra = curve(this.path.radius, s); if (ra > 0) y -= ra + 3.6 * ss(ra, 2, 6) * (1 - ss(a, 12, 40));
    if (b > 317) { const d = s - this.kante - ss(a, 5, 18) * (13 * (vn(x * .055, 3) - .55) + 5 * (vn(x * .17, 8) - .5)) + 1.5; if (d > -9) { y = y * (1 - ss(d, 0, 26)) - stufen(d, 102, vn(x * .06, 21), vn(x * .05, 31)); tief = min(tief, -ss(d, 0, 2) * 3); } }
    return this.spalten(y, art, tief, s, x, a, q, k);
  }
  *build() {
    const P = this.path, L = this.L, B = b => this.B(b), D = this.data; this.marke = 'c'; let n = 0; this.kante = P.total + 47; this.wl = L.water.map(w => w.map(B)); const H = D.huepfer, F1 = D.flights[0], F2 = D.flights[1];
    this.seeA = F1.a + 3; this.seeB = B(163.6); this.inseln = []; { let p = F1.b - 6; for (const h of H) { this.inseln.push([p, h.a + .4]); p = h.b - .6; } this.inseln.push([p, 1e9]); }
    this.loch = [{ ...F2, gross: 1 }]; const ecke = (a, b) => ({ a, b, beat: 1, weich: 1 }); this.nur = [ecke(F1.a, F1.b), ...H.map(h => ecke(h.a, h.b)), ...this.wl.map(w => ecke(w[0], w[1]))];
    const stil = b => b < 33.9 ? 4 : b < 98.6 ? 5 : b < 124.6 ? 1 : b < 178.8 ? 5 : b < 227 ? 4 : b < 288 ? 5 : b < 308 ? 2 : 3, enden = [-9.6, 33.9, 98.6, 124.6, 178.8, 288, 308].map(B);
    for (const [a0, b0] of this.spans()) { const e1 = min(b0, this.kante - 3), cut = [a0, ...enden.filter(q => q > a0 + 1 && q < e1 - 1), e1]; if (a0 > e1) continue; for (let i = 1; i < cut.length; i++) for (let q = cut[i - 1]; q < cut[i] - .1; q += 72) { const e = min(cut[i], q + 72), st = stil(this.beat((q + e) / 2)); this.road(q, e, st); this.chunks.at(-1).mesh.material = E.bahn; this.saum13(q, e, st); if (++n % 6 === 0) yield n / 300; } }
    this.raender13(); yield .30; this.gelaende(-30, 64); yield .38; this.gelaende(64, 99.3); yield .44; this.gelaende(124.2, 200); yield .52; this.gelaende(200, 287.9); yield .58; this.gelaende(308.1, 340); yield .62;
    this.modelle13(); this.dorf(); yield .67; this.fluesse(); yield .72; this.terrassen(); yield .76; this.roehren(); yield .81; this.see(); yield .85; this.badehaus(); yield .90; this.schwefel(); yield .94; this.ende(); this.himmel13(); yield 1;
  }
  gelaende(b0, b1) { const L0 = this.loch; this.loch = [...L0, ...this.nur]; const g = this.spalten; this.spalten = function (...q) { const l = this.loch; this.loch = L0; const r = Schnee.prototype.spalten.apply(this, q); this.loch = l; return r; }; super.gelaende(b0, b1); delete this.spalten; void g; this.loch = L0; for (const c of this.chunks) if (c.mesh.material === E.boden) c.mesh.material = W13.boden; }
  modelle13() {
    this.gischt = new Gischt(this.group, 220); this.flocken = flocken(1300); this.group.add(this.flocken); const m = (n, fn, z, mat) => this.modellP(n, fn, z, mat);
    m('affe', Q.affe, 40); m('bader', Q.bader, 60); m('zuber', Q.zuber, 24); m('rad', Q.wasserrad, 8); m('gans', K9.gans, 14); m('fluegel', K9.gansfluegel, 28); m('absprung', K10.absprungBreit, 4); m('pfeil', K10.sprungpfeil, 14); m('kante1', K10.absprung, 2); m('mundg', Q.mund('#3aff8a'), 12); m('lampion', k => Q.ballon(k, 0, 0, 0, .6, '#ff9a3c', true), 60);
    const g = new THREE.CylinderGeometry(1, .55, 1, 14, 10, true); g.translate(0, .5, 0); const p = this.pool.strahl = new Pool(g, 40, W13.saeule); p.mesh.renderOrder = 5; this.group.add(p.mesh);
  }
  // ── Rand der Bahn ───────────────────────────────────────────────────────────
  saum13(q0, q1, st) {
    const k = new Kit(4000), l = new Lampen(), len = q1 - q0, z = -len / 2, b = this.beat((q0 + q1) / 2), r = rng(Math.abs(q0 | 0) + 3), innen = im(this.L.haus, b), loop = im(this.L.rad, b), every = (step, fn) => { for (let q = Math.ceil(q0 / step) * step; q < q1 - .1; q += step) fn(-(q - q0), Math.round(q / step), q); }; k.seg = 8;
    if (st === 4) { k.set('#3a2418', { l: T.kiste, uv: .3 }); for (const x of [-1, 1]) k.box(x * 3.62, -.16, z, .34, .5, len, 'fb'); k.set('#b8321c', { g: .5 }); for (const x of [-1, 1]) k.box(x * 3.62, .14, z, .16, .1, len, 'fb'); every(innen ? 12 : 11, (q, i, s) => { for (const x of [-1, 1]) { k.set('#3a2418', { l: T.kiste, uv: .5 }).box(x * 4.0, .5, q, .22, 2.2, .22); k.set('#b8321c').box(x * 4.0, 1.64, q, .34, .1, .34); Q.ballon(k, x * 4.0, 2.02, q, .26, '#ff9a3c', true); l.add(...this.world(s, x * 4.0, 2.02), '#ff9a4a', 1.1, i / 4, .5, .6); } }); if (b < 34) { k.set(SCHNEE, { g: .3, l: T.fels, uv: .3 }); every(3, (q, i) => { for (const x of [-1, 1]) brocken2(k, x * (4.9 + r() * .4), -.3, q, 1.3 + r() * .7, .5 + r() * .4, 3.2 + r(), i * 2 + x); }); } }
    else if (st === 5 && !loop) { every(2.5, (q, i) => { for (const x of [-1, 1]) { k.set(b > 256 ? i % 4 ? '#8a7a50' : '#d8b42c' : i % 5 ? '#d8c4a2' : '#c8803a', { l: T.fels, uv: .3, g: .4 }); brocken2(k, x * (3.95 + r() * .25), -.06, q, .9 + r() * .5, .42 + r() * .4, 2.5 + r(), i * 2 + x); } }); every(10, (q, i, s) => { for (const x of [-1, 1]) l.add(...this.world(s, x * 4, .7), b > 256 ? '#ffb03a' : '#4ff0e0', 1, i / 4, 1, .4); }); }
    else if (st === 3) { k.set('#38322f', { l: T.fels, uv: .3, g: .4 }); every(2.6, (q, i) => { for (const x of [-1, 1]) brocken2(k, x * (3.95 + r() * .3), -.05, q, .9 + r() * .7, .6 + r() * .4, 2.6 + r(), i + x); }); every(9, (q, i, s) => { for (const x of [-1, 1]) if (s < this.kante - 12) { k.group(x * 4.1, .1, q, () => Z.fackel(k)); l.add(...this.world(s, x * 4.1, 2.3), '#ff8a3a', 1.5, i / 4, 1, .5); } }); }
    else { k.set(st === 2 ? '#7a3a1c' : '#9fd8dc', { g: .9, l: T.blech, uv: .2 }); for (const x of [-1, 1]) k.box(x * 3.62, -.2, z, .34, .66, len, 'fb'); every(4, (q, i, s) => { for (const x of [-1, 1]) l.add(...this.world(s, x * 3.62, .3), st === 2 ? i % 2 ? '#ff6a1a' : '#ffc14a' : i % 2 ? '#7ffff0' : '#5fb8ff', .8, s / 40, 1, .3); }); }
    if (k.n) this.add(k.finish(this.E, q0), M.werk, q0, q1, 420); this.lampen(l, q0, q1, 700);
  }
  // Kanten: gelb = selbst abspringen, grün = Geysir wirft einen hoch
  raender13() {
    const r = rng(5); this.slabs = []; const st = (s, d, farbe, e, stein) => { const k = new Kit(1500); k.set(farbe, { e, p: .4 }).box(0, -.1, d * .02, 6.9, .2, .08); k.set(farbe, { e: e * .5 }).box(0, .012, d * .6, 6.8, .02, .9, 'u'); for (let j = 0; j < 9; j++) { k.set(stein && j % 4 === 1 ? '#c8803a' : stein || '#5b3a22', { l: stein ? T.fels : T.kiste, uv: .3, g: .4 }); brocken2(k, (j - 4) * .86, -.95 - r() * .4, d * (.3 + r() * .4), 1.2 + r() * .4, 1.3 + r(), 1.4 + r(), j); } this.add(k.finish(this.E, s), M.werk, s - 3, s + 3, 420); };
    for (const f of this.data.flights) { st(f.a, 1, F.YELLOW, .9, '#d8c4a2'); st(f.b, -1, '#ff8a2a', .4, '#d8c4a2'); } for (const h of this.data.huepfer) { st(h.a, 1, '#3aff8a', .9, '#d8c4a2'); st(h.b, -1, '#3aff8a', .3, '#d8c4a2'); } for (const w of this.wl) { st(w[0], 1, '#3a2418', .0, '#d8c4a2'); st(w[1], -1, '#ffc078', .5, '#d8c4a2'); }
    const k = new Kit(300); Z.platte(k); this.slabP = new Pool(k.geometry(), 24, M.frei); this.group.add(this.slabP.mesh); this.wege.a.slabs = this.slabs; this.wege.a.slabP = this.slabP;
  }
  felder(b0, b1, fn, je = 12, view = 460) { const s0 = this.B(b0), s1 = this.B(b1), n = Math.round((s1 - s0) / je), L = (s1 - s0) / n; for (let i = 0; i < n; i += 3) { const k = new Kit(9000), l = new Lampen(), q0 = s0 + i * L, m = min(3, n - i); k.seg = 6; for (let j = 0; j < m; j++) fn(k, l, -(j + .5) * L, i + j, L, (x, y, z) => this.world(q0 - z, x, y)); this.add(k.finish(this.E, q0), M.werk, q0, q0 + m * L, view); this.lampen(l, q0, q0 + m * L, view); } }
  streu(fn, L, ...q) { super.streu(fn, L.map(l => Array.isArray(l[3]) ? [l[0], l[1], l[3], l[2]] : l), ...q); }
  // Wie sitztS, aber die Farbe folgt als letzter Eintrag: [Stelle, Lage, Farbe, Tiefe]
  bunt(...q) { const [s, m, , t] = this.sitztS(...q); return [s, m, t]; }
  // Dampfquelle am Boden
  dampfe(s, x, y, h, b, gr = 1) { this.dampf.push({ s, p: this.bo(s, x, y), h, b, gr }); }
  lichtsaeule(b, x, y, c, h = 6) { const p = this.bo(this.B(b), x, y); this.saeulen.push({ s: this.B(b), w: 'c', a: [p[0], p[2], p[1], p[1] + h], c }); }
  // Große Geysire neben der Bahn: brechen nacheinander im Takt aus
  geysir(b, x, h = 15, c = WEISS, g = 1, je = 4) { const s = this.B(b), y = this.gel(b, s, x); if (y[2] < -1) return; this.geys.push({ s, m: this.stand(s, x, y[0]).multiply(this.m9.makeScale(g, g, g)), h, c, g, je, ph: (b * 7 + abs(x)) % je }); this.kegel_.push([s, this.stand(s, x, y[0] - .1).multiply(this.m9.makeScale(g, g, g)), null, 0]); }

  // ── Badedorf ────────────────────────────────────────────────────────────────
  dorf() {
    const B = b => this.B(b), r = rng(31), H = [[], [], []], He = [[], [], []], Ba = [], Bb = [], La = [], Ah = [], T0 = [], T1 = [], Fi = [], W = [], Af = []; this.kegel_ = []; this.affen = Af; this.wannen = W;
    for (let b = -2.4, i = 0; b < 33; b += 1.02, i++) for (const v of [-1, 1]) { const x = v * (13.6 + r() * 3.4); H[(i * 2 + (v > 0 ? 1 : 0)) % 3].push(this.sitzt(b + (v > 0 ? .5 : 0), x, .92 + r() * .24, -v * PI / 2 + (r() - .5) * .3, .3)); if (r() < .9) He[r() * 3 | 0].push(this.sitzt(b + r() * .5, v * (29 + r() * 9), 1 + r() * .3, -v * (1.2 + r() * .6), .6)); if (r() < .6) He[r() * 3 | 0].push(this.sitzt(b + r(), v * (48 + r() * 22), 1.1 + r() * .4, -v * (1.2 + r() * .6), .8)); }
    for (const [i, L] of H.entries()) { const a = [[2, 3, 1][i], ['#24474a', '#5a2a22', '#2c3a56'][i], true]; this.streu(Q.haus(...a), L, 165, 60); this.streu(Q.haus(...a, true), He[i], 240, 90); }
    for (let s = B(-3); s < B(33.4); s += 4.4) { const b = this.beat(s); for (const v of [-1, 1]) { if (r() < .42) { W.push([s, v * (6.5 + r() * .9), r()]); } else if (r() < .5) Ba.push(this.sitztS(s, b, v * (7.6 + r() * 1.2), .62, r() * 6, .1)); if (r() < .3) Ah.push([...this.bunt(s, b, v * (8.6 + r()), .62 + r() * .3, r() * 6, .1), LAUB[r() * 4 | 0]]); if (r() < .7) (r() < .5 ? T0 : T1).push(this.sitztS(s, b, v * (74 + r() * 70), 1 + r() * .8, r() * 6, .4)); if (r() < .4) Fi.push(this.sitztS(s, b, v * (6 + r() * 2), .3 + r() * .3, r() * 6, .2)); } }
    // Am Fluss, im Dampfsturm und hinter dem Looping stehen wieder Häuser, Bäume, Laternen
    const ufer = (b0, b1, je, haus) => { for (let s = B(b0); s < B(b1); s += je) { const b = this.beat(s); for (const v of [-1, 1]) { let x = 10; while (x < 60 && this.gel(b, s, v * x)[2] < -.4) x += 1.5; if (r() < haus) Bb.push(this.sitztS(s, b, v * (x + 9 + r() * 3), .95 + r() * .2, -v * PI / 2 + (r() - .5) * .4, .8)); if (r() < .7) Ah.push([...this.bunt(s + 4, b, v * (x + 3 + r() * 4), .8 + r() * .6, r() * 6, .3), LAUB[r() * 4 | 0]]); if (r() < .6) Ba.push(this.sitztS(s + 7, b, v * (x + 1.6 + r() * 5), .9 + r() * .3, r() * 6, .2)); if (r() < .7) La.push(this.sitztS(s + 2, b, v * (x + 1.2), 1.1, 0, .1)); if (r() < .8) Fi.push(this.sitztS(s + r() * 8, b, v * (x - .5 + r() * 2), .5 + r() * .8, r() * 6, .5)); for (let j = 0; j < 3; j++) if (r() < .7) (r() < .5 ? T0 : T1).push([...this.bunt(s + r() * je, b, v * (x + 24 + r() * 80), 1 + r() * .9, r() * 6, .4), [.95, .95, .7]]); if (r() < .5) this.dampfe(s, v * (x - 6), FLUSSY, 4, [b - 9, b + 3], 1.6); } } };
    ufer(33.6, 63.6, 13, .62); ufer(179, 184, 14, .4); ufer(218.8, 255, 15, .42); this.streu(Q.haus(2, '#24474a', false), Bb, 320, 90);
    this.streu(Q.bambus, Ba, 170, 80); this.streu(Q.ahorn, Ah, 330); this.streu(Z.tanne(0), T0, 380, 150); this.streu(Z.tanne(1), T1, 380, 150); this.streu(Z.findling('#6b6a68'), Fi, 260); this.streu(Q.steinlampe, La, 260);
    const [g, l] = this.baue((k, l) => Q.tor(k, l)); for (const b of [3.4, 8.9, 14, 19.8, 25.2, 32.2, 182.4, 219, 224.6]) this.modell(g, this.stand(B(b), 0, 0), B(b), 8, 560, l);
    for (const [b, x] of [[1, 9], [5, -9], [10, 9], [15, -9], [20, 9], [25, -9], [30, 9], [39, 14], [46, -14], [53, 14], [60, -14], [181, 9], [221, 9], [230, 13], [238, -13], [246, 13], [253, -13]]) this.lichtsaeule(b, x, 0, [1.1, .50, .18, 3.4]);
  }
  // ── Flüsse ──────────────────────────────────────────────────────────────────
  fluesse() {
    const B = b => this.B(b); for (const [i, w] of this.wl.entries()) { for (let q = w[0] - 46; q < w[1] + 46; q += 80) { const e = min(w[1] + 46, q + 80), n = Math.ceil((e - q) / 5) + 1; this.add(sheet(n, 9, (j, c) => { const s = q + (e - q) * j / (n - 1), x = (c / 8 * 2 - 1) * 42; return [...this.bo(s, x, FLUSSY), x, s]; }), W13.fluss, q, e, 900); } void i; }
    const [g, l] = this.baue((k, l) => Q.bogen(k, l)); for (const b of [40.8, 48.2, 55.6, 231.4, 240.2, 249]) this.modell(g, this.stand(B(b), 0, -1), B(b), 30, 620, l);
    for (const [b, v, w] of [[37.4, 1, 9], [42.6, -1, 11], [46, 1, 8], [51.2, -1, 12], [57.4, 1, 10], [61, -1, 9], [228.6, -1, 11], [234, 1, 12], [237.4, -1, 9], [243.6, 1, 13], [247, -1, 10], [252.6, 1, 11]]) this.wasserfall(B(b), v, b, w);
    for (const [b, x] of [[38.8, 15], [44.4, -15], [53.4, 15], [59, -15], [233, -13], [245.6, 13]]) this.raeder.push({ s: B(b), m: this.stand(B(b), x, 1.6, PI / 2), v: x > 0 ? 1 : -1 });
  }
  wasserfall(s, v, b, breite, hoch = 30) {
    const Pk = []; let W = 8; while (W < 60 && this.gel(b, s, v * W)[2] < -.5) W += 1; for (let a = W + 34; a > W - 3; a -= 1.2) { const y = this.gel(b, s, v * a)[0]; if (y > hoch) continue; Pk.push([a - 1.5, y + .9]); if (y < -1.4) break; } if (Pk.length < 4) return; const n = Pk.length; let L = 0; const Lg = Pk.map((p, i) => L += i ? hypot(p[0] - Pk[i - 1][0], p[1] - Pk[i - 1][1]) : 0);
    this.add(sheet(n, 7, (i, j) => [...this.bo(s + (j / 6 - .5) * breite * (.8 + .4 * i / n), v * (Pk[i][0] - 1.3 * sin(j / 6 * PI)), Pk[i][1]), j / 6, Lg[i]]), W9.schleier, s - breite, s + breite, 620, 4); for (let i = 0; i < 2; i++) this.dampfe(s, v * (Pk[n - 1][0] - 2), -1, 5, [b - 9, b + 2], 1.8);
  }
  // ── Sinterterrassen ─────────────────────────────────────────────────────────
  terrassen() {
    const B = b => this.B(b), r = rng(77), Ah = [], Fi = [], La = [], Ba = [], H = []; for (let b = 64.6, i = 0; b < 98; b += .5, i++) for (const v of [-1, 1]) { const s = B(b); if (r() < .30) Ah.push([...this.bunt(s, b, v * (11 + r() * 50), .8 + r() * .7, r() * 6, .2), LAUB[r() * 4 | 0]]); if (r() < .5) Fi.push(this.sitztS(s, b, v * (7 + r() * 30), .4 + r() * .8, r() * 6, .4)); if (i % 5 === (v > 0 ? 0 : 2)) La.push(this.sitztS(s, b, v * 6.4, 1.1, 0, .1)); if (r() < .22) Ba.push(this.sitztS(s, b, v * (13 + r() * 30), .9, r() * 6, .2)); if (r() < .13 && b < 96) H.push(this.sitztS(s, b, v * (26 + r() * 22), 1, -v * 1.4, .7)); if (i % 4 === (v > 0 ? 1 : 3)) this.geysir(b, v * (11 + r() * 9), 13 + r() * 9, WEISS, .9 + r() * .5); if (r() < .4) this.dampfe(s, v * (9 + r() * 20), .3, 3.4, [b - 8, b + 2], 1.2); }
    for (const [b, x] of [[67, 12], [72, -12], [77, 12], [82, -12], [87, 12], [92, -12]]) this.lichtsaeule(b, x, 0, [.10, .8, .75, 4], 4); this.terrDeko = [Ah, Fi, La, Ba, H];
  }
  // ── Wasserwirbel und Heizröhre ──────────────────────────────────────────────
  roehren() {
    const B = b => this.B(b), P = this.path, N = 36, R = 8, f = newFrame(), h = newFrame(); this.rohrS = [];
    for (const [nr, b0, b1, mat, FA] of [[0, 99, 124.5, W13.wirbel, ['#7ffff0', '#5fb8ff']], [1, 287.8, 308.3, W13.kupfer, ['#ffb03a', '#ff5a1a']]]) {
      const a = B(b0), e = B(b1), mitte = s => { P.hall(P.hOf(s), h); P.at(s, f); const k = 6.2 - curve(P.radius, s), q = P.slot(s), i0 = q | 0, ax = nr ? P.mix(P.A, i0, q - i0, [0, 0, 0]) : [...h.p]; return { p: ax.map((v, i) => v + h.u[i] * (k > .01 ? k : 0)), r: [...h.r], u: [...h.u] }; }; this.rohrS.push([a, e]);
      for (let s = a; s < e; s += 60) { const q = min(e, s + 60), n = Math.ceil((q - s) / 4) + 1; this.add(sheet(n, N + 1, (i, j) => { const z = s + (q - s) * i / (n - 1), o = mitte(z), w = j / N * 2 * PI, k = R * (nr ? 1 : 1 + .06 * (vn(cos(w) * 2 + 5, sin(w) * 2 + z * .12) - .5)); return [...o.p.map((v, c) => v + (o.r[c] * cos(w) + o.u[c] * sin(w)) * k), j / N, z]; }), mat, s, q, 700); }
      for (const [s, v] of [[a, 1], [e, -1]]) { const o = mitte(s), M1 = 72, K1 = 22, S0 = this.stand(s).elements.slice(), G = sheet(K1 + 1, M1 + 1, (i, j) => { const w = (j % M1) / M1 * 2 * PI, u = i / K1, k = R * (1 + .03 * sin(w * 5)) + (i ? 1.0 + 92 * u ** 1.7 : 0), X = cos(w) * k, Y = sin(w) * k, g = kamm(X * .040 + 11, Y * .030 + s * .01, 4), q = v * (-1.6 * ss(u, 0, .12) + stufen(k - R - 2, 30, vn(X * .06, 5), vn(Y * .05, 9)) * .55 + ss(k, 12, 40) * g * 13 + ss(k, 30, 95) * 14); return [o.p[0] + o.r[0] * X - S0[8] * q, max(o.p[1] + Y, o.p[1] - 10 - 60 * u) + ss(k, 24, 80) * g * 24, o.p[2] + o.r[2] * X - S0[10] * q, X, Y]; }), art = new Float32Array(G.attributes.position.count * 2); for (let i = 0; i < art.length; i += 2) art[i] = nr ? 3 : 2; G.setAttribute('art', new THREE.BufferAttribute(art, 2)); G.computeVertexNormals(); this.add(G, W13.boden, s - 6, s + 6, 760); const l = new Lampen(); for (let i = 0; i < 40; i++) { const w = i / 40 * 2 * PI; l.add(...o.p.map((c, j) => c + (o.r[j] * cos(w) + (j === 1 ? sin(w) : 0)) * (R + .25)), FA[i % 2], 1.5, i / 8, 1, .2); } this.lampen(l, s - 6, s + 6, 700); }
      for (let b = b0 + 2; b < b1 - .8; b += 2) { const o = mitte(B(b)), l = new Lampen(); for (let i = 0; i < 30; i++) { const w = i / 30 * 2 * PI; l.add(...o.p.map((c, j) => c + (o.r[j] * cos(w) + o.u[j] * sin(w)) * (R - .4)), FA[(b - b0) % 4 ? 0 : 1], .9, b / 8, 2, .15); } this.lampen(l, B(b) - 2, B(b) + 2, 420); }
    }
  }
  regenbogen(s, R, y = -2, d = 7) { this.add(sheet(41, 3, (i, j) => { const w = i / 40 * PI, q = R + (j - 1) * d / 2; return [...this.bo(s, cos(w) * q, y + sin(w) * q), i / 40, j / 2]; }), W9.bogen, s, s, 900, 6); }
  // ── Regenbogensee und Wasserring ────────────────────────────────────────────
  see() {
    const B = b => this.B(b), P = this.path, r = rng(5), a = this.seeA - 30, e = this.seeB + 30, m = (a + e) / 2, n = 44, W = 190; this.add(sheet(n + 1, 31, (i, j) => { const s = a + (e - a) * i / n, x = (j / 30 * 2 - 1) * W, p = this.bo(s, x, 0); p[1] = this.y0; const u = (s - m) / ((e - a) / 2); return [...p, hypot(abs(x) / 104, u * u * .8), Math.atan2(x / 104, u) / 2 / PI]; }), W13.see, a, e, 1100); const Ah = [], Fi = [];
    for (let b = 131; b < 166; b += .8) for (const v of [-1, 1]) { const s = B(b); if (this.gel(b, s, v * 8.4)[2] > -.5) { if (r() < .5) Ah.push([...this.bunt(s, b, v * (7.4 + r()), .5 + r() * .3, r() * 6, .1), LAUB[r() * 4 | 0]]); if (r() < .7) Fi.push(this.sitztS(s, b, v * (6.4 + r() * 2), .3 + r() * .4, r() * 6, .2)); } for (let x = 104; x < 190; x += 12 + r() * 12) if (r() < .7) Ah.push([...this.bunt(s, b, v * x, 1.5 + r(), r() * 6, .4), LAUB[r() * 4 | 0]]); if (r() < .55) this.seegeysir(s, v * (20 + r() * 60), 16 + r() * 18, 1.5 + r() * 1.1); if (r() < .6) this.dampfe(s, v * (14 + r() * 40), this.y0 - this.bo(s, 0, 0)[1], 4, [b - 9, b + 2], 2.4); }
    for (let b = 124.9; b < 126.9; b += .16) for (const v of [-1, 1]) { const s = B(b); if (r() < .7) Ah.push([...this.bunt(s, b, v * (8 + r() * 22), .8 + r() * .8, r() * 6, .2), LAUB[r() * 4 | 0]]); if (r() < .6) Fi.push(this.sitztS(s, b, v * (6.4 + r() * 20), .5 + r(), r() * 6, .3)); } for (const [b, x] of [[125.2, 12], [125.5, -13], [126.1, 15], [126.4, -11]]) this.geysir(b, x, 18, WEISS, 1.1);
    for (const b of [136.2, 147.4, 157]) this.regenbogen(B(b), 44 + b % 9, SEEY, 9);
    // Der Looping führt um einen stehenden Ring aus Wasser
    const [b0, b1] = this.L.rad, a1 = B(b0), e1 = B(b1), N = 56, k = new Kit(9000), l = new Lampen(), pts = Array.from({ length: N + 1 }, (_, i) => this.world(a1 + (e1 - a1) * i / N, 0, 0)), M0 = this.stand((a1 + e1) / 2), ob = pts.reduce((p, q) => q[1] > p[1] ? q : p), un = this.bo((a1 + e1) / 2, 0, 0)[1], z = [(pts[0][0] + pts[N][0]) / 2, (ob[1] + un) / 2, (pts[0][2] + pts[N][2]) / 2], R = min(...pts.map(p => hypot(p[0] - z[0], p[1] - z[1], p[2] - z[2])));
    M0.setPosition(...z); M0.multiply(this.m9.makeRotationY(PI / 2)); const to = new THREE.TorusGeometry(R * .62, R * .15, 20, 72); this.add(to, W13.ring, a1 - 20, e1 + 20, 900).matrix.copy(M0); this.ringM = { m: M0, R, s: (a1 + e1) / 2, z };
    for (let i = 0; i < N; i++) { const s = a1 + (e1 - a1) * i / N, q = a1 + (e1 - a1) * (i + 1) / N; for (const x of [-1, 1]) { k.set('#d8c4a2', { g: .5, l: T.fels, uv: .2 }).beam(this.world(s, x * 3.9, -.6), this.world(q, x * 3.9, -.6), .7); k.set('#2ee0d8', { e: .6, p: .3 }).beam(this.world(s, x * 3.9, -.18), this.world(q, x * 3.9, -.18), .14); l.add(...this.world(s, x * 4.4, 0), i % 2 ? '#5ffff0' : '#ffb45a', 1.5, i / 10, 1, .2); } }
    this.add(k.geometry(), M.werk, a1 - 20, e1 + 20, 900); this.lampen(l, a1 - 20, e1 + 20, 1100); this.terrDeko[0].push(...Ah); this.terrDeko[1].push(...Fi); for (const b of [133, 143, 153, 160]) this.lichtsaeule(b, 11, SEEY, [.10, .8, .75, 4], 4);
  }
  seegeysir(s, x, h, g) { const y = this.y0 - this.bo(s, 0, 0)[1]; this.geys.push({ s, m: this.stand(s, x, y - .2).multiply(this.m9.makeScale(g, g, g)), h, c: WEISS, g, je: 4, ph: (s * .13) % 4 }); }
  // ── Das große Badehaus ──────────────────────────────────────────────────────
  badehaus() {
    const B = b => this.B(b), [a, e] = this.L.haus, W = 17, r = rng(8), C = ['#b8321c', '#1f5f66', '#d99a2a', '#2c3a66'];
    this.felder(a + .1, e - .1, (k, l, z, i, L, w) => {
      k.set('#6a4630', { l: T.kiste, uv: .2, g: .6 }); for (const v of [-1, 1]) { k.box(v * 5.1, -.5, z, 2.4, .5, L, 'fb').box(v * 16.2, -.4, z, 2.4, .7, L, 'fb'); k.set('#8b8378', { l: T.fels, uv: .3 }).box(v * 6.5, -.3, z, .5, .7, L, 'fb').box(v * 14.9, -.3, z, .5, .7, L, 'fb').box(v * 10.7, -.3, z + L / 2, 8, .7, .6); k.set('#1fb8b4', { e: .30, g: 1 }).box(v * 10.7, -.5, z, 8, .1, L, 'fb'); k.set('#6a4630', { l: T.kiste, uv: .2, g: .6 }); }
      for (const v of [-1, 1]) { k.set('#5a2a1e', { l: T.kiste, uv: .2 }).box(v * W, 5, z, .5, 11, L, 'fb'); k.set('#ffc27a', { e: .42 }).box(v * (W - .28), 3.6, z, .08, 3, L - 3.4).box(v * (W - .28), 8.4, z, .08, 1.8, L - 3.4); k.set('#2a1810'); for (let j = -3; j <= 3; j++) k.box(v * (W - .34), 3.6, z + j * (L - 3.4) / 6, .1, 3, .12); for (const y of [3, 4.2, 8.4]) k.box(v * (W - .34), y, z, .1, .1, L - 3.4); k.set('#a82a18', { g: .6 }).box(v * 7.2, 5.4, z + L / 2, .8, 12, .8).box(v * (W - .6), 5.4, z + L / 2, .8, 12, .8); k.set('#e0a83a', { g: .9, e: .1 }).box(v * 7.2, 9.4, z + L / 2, 1.1, .4, 1.1).box(v * 7.2, .4, z + L / 2, 1.1, .5, 1.1); k.set('#3a2418', { l: T.kiste, uv: .3 }).box(v * 12, 6.2, z, 10, .3, 1.6).box(v * 7.2, 6.3, z, .5, .5, L, 'fb'); k.set('#b8321c', { g: .5 }).box(v * 7.2, 7.3, z, .12, .12, L, 'fb'); for (let j = 0; j < 4; j++) k.box(v * 7.2, 6.9, z + (j - 1.5) * L / 4, .1, .9, .1);
        k.push().move(v * 8.6, 13.4, z).turn('z', -v * .24); k.set('#4a2c1c', { l: T.kiste, uv: .2 }).box(0, 0, 0, W + 2, .3, L, 'fb').pop(); k.set(C[(i + (v > 0 ? 1 : 0)) % 4], { g: .3 }).box(v * 7.2, 4.6, z, .08, 2.6, 2.2); k.set('#f2e6cc', { e: .15 }).ring(v * 7.14, 4.6, z, .1, .1, 4, 4); Q.ballon(k, v * 4.9, 7.6, z, .62, i % 2 ? '#ff7a3a' : '#ffae4a'); k.set('#1b1a1e').box(v * 4.9, 9.6, z, .05, 2.8, .05); l.add(...w(v * 4.9, 7.6, z), '#ff9a4a', 2.4, i / 5, .5, .6); k.set('#ffc27a', { e: .5 }); }
      k.set('#a82a18', { g: .6 }).box(0, 10.8, z + L / 2, 15, .8, .8); k.set('#e0a83a', { g: .9, e: .15 }).box(0, 11.3, z + L / 2, 15.2, .14, .9); k.light(0, 8, z, '#ffa050', 7, 22); for (const v of [-1, 1]) k.light(v * 11, 1, z, '#30d8d0', 3, 10);
    });
    for (let b = a + .6; b < e - .4; b += .42) for (const v of [-1, 1]) { const s = B(b); if (r() < .8) this.bader.push({ s, m: this.stand(s, v * (7.8 + r() * 6), -.55, r() * 6), a: r() < .35 }); if (r() < .6) this.dampfe(s, v * 10.5, -.3, 2.6, [a - 2, e], 1.1); }
    for (const b of [188, 193.4, 198.6, 204, 209]) for (const v of [-1, 1]) this.raeder.push({ s: B(b), m: this.stand(B(b), v * 13.4, 2.6, PI / 2), v: v * .8, kl: .9 });
    for (const [b, v] of [[a, 1], [e, -1]]) { const s = B(b), [g, l] = this.baue((k, l) => { for (const q of [-1, 1]) { k.set('#5a2a1e', { l: T.kiste, uv: .14 }).box(q * 12.6, 5, 0, 14, 13, 1); k.set('#ffc27a', { e: .55 }); for (const x of [8.2, 12, 15.8]) for (const y of [3.4, 7.6]) k.box(q * x, y, v * .5, 2.3, 2.3, .1); k.set('#a82a18', { g: .6 }).box(q * 5.8, 5, v * .3, .9, 12, 1.2); } k.set('#5a2a1e', { l: T.kiste, uv: .14 }).box(0, 11, 0, 13, 3.4, 1); k.set('#0d3a52', { g: .2 }); for (let i = 0; i < 8; i++) k.box((i - 3.5) * 1.3, 8.4, v * .5, 1.24, 1.9, .08); k.set('#e0a83a', { e: .35, g: .9 }).rbox(0, 11.2, v * .7, 5, 2, .3, .2, 2); k.set('#3a1410').ring(0, 11.2, v * .9, .6, .12, 20, 6); k.set('#24474a', { l: T.welle, uv: .2, g: .6 }); for (const q of [-1, 1]) { k.push().move(q * 10, 14, 0).turn('z', -q * .24).box(0, 0, 0, 22, .6, 6).pop(); k.push().move(q * 22, 11.9, 0).turn('z', q * .2).box(0, 0, 0, 4, .5, 6).pop(); k.push().move(q * 6, 18.4, 0).turn('z', -q * .3).box(0, 0, 0, 14, .6, 6).pop(); } k.set('#5a2a1e', { l: T.kiste, uv: .14 }).box(0, 16, 0, 12, 4, 2); k.set('#ffc27a', { e: .55 }); for (const x of [-3.6, 0, 3.6]) k.box(x, 16.2, v * 1.05, 2.2, 1.8, .1); for (let i = 0; i < 16; i++) { const x = (i - 7.5) * 2; Q.ballon(k, x, 9.9 - abs(x) * .04, v * 1.3, .42); l.add(x, 9.9 - abs(x) * .04, v * 1.5, '#ff9a4a', 1.8, i / 16, 1, .5); } }); this.modell(g, this.stand(s, 0, 0), s, 8, 620, l); }
    for (const b of [186, 191, 196, 201, 206]) this.lichtsaeule(b, (b % 2 ? 1 : -1) * 7, 0, [1.3, .58, .2, 4]);
  }
  // ── Schwefelfeld ────────────────────────────────────────────────────────────
  schwefel() {
    const B = b => this.B(b), r = rng(91), [Ah, Fi, La, Ba, H] = this.terrDeko, To = [], Sp = []; for (let b = 257.4, i = 0; b < 287; b += .5, i++) for (const v of [-1, 1]) { const s = B(b); if (r() < .34) To.push(this.sitztS(s, b, v * (9 + r() * 14), 1 + r() * .7, r() * 6, .1)); if (r() < .8) Fi.push(this.sitztS(s, b, v * (7 + r() * 40), .5 + r() * 1.3, r() * 6, .5)); if (r() < .5) Sp.push(this.sitztS(s, b, v * (22 + r() * 60), 1 + r() * 1.5, r() * 6, 1)); if (i % 3 === (v > 0 ? 0 : 1)) this.geysir(b, v * (11 + r() * 12), 14 + r() * 12, [1, .82, .45], 1 + r() * .6); if (r() < .6) this.dampfe(s, v * (8 + r() * 22), .3, 4, [b - 8, b + 2], 1.6); }
    for (let b = 309; b < 319.6; b += .5) for (const v of [-1, 1]) { const s = B(b); if (r() < .7) Sp.push(this.sitztS(s, b, v * (10 + r() * 40), .8 + r() * 1.3, r() * 6, 1)); if (r() < .6) Fi.push(this.sitztS(s, b, v * (6.5 + r() * 12), .4 + r() * .7, r() * 6, .4)); }
    for (const b of [261, 267, 273, 279, 285]) this.lichtsaeule(b, b % 2 ? 11 : -11, 0, [1.2, .7, .12, 4], 4); this.streu(Q.schlammtopf, To, 300); this.streu(Z.saeulen, Sp, 460, 150); this.streu(Q.ahorn, Ah, 420, 150); this.streu(Z.findling('#9a8a70'), Fi, 280); this.streu(Q.steinlampe, La, 260); this.streu(Q.bambus, Ba, 260); this.streu(Q.haus(1, '#5a2a22', false), H, 420, 200); this.streu(Q.kegel, this.kegel_, 380);
  }
  // ── Ende: Ein letztes Bad mit Blick auf den Vulkan ──────────────────────────
  ende() {
    this.schlussK = [[0, 0, 3.2, 49, 0, 1.6, 35, 0], [2.3, 0, 4.3, 7.6, 0, 2.6, -30, 0], [2.8, 0, 4.3, 7.6, 0, 2.6, -30, 0], [30, 0, 4.3, 7.6, 0, 2.6, -30, 0]]; const Ka = this.kante, M0 = this.endeM = this.stand(Ka - 7), B = b => this.B(b), [tg, tl] = this.baue((k, l) => Q.tor(k, l)); for (const b of [309.4, 311.4, 313.4, 315.4, 317.4, 319.4]) this.modell(tg, this.stand(B(b), 0, 0), B(b), 8, 560, tl); this.modell(tg, this.stand(Ka - 30), Ka - 30, 8, 900, tl);
    const [g, l] = this.baue((k, l) => { k.push().move(0, 0, -3.4).scale(2.3, 1.05, 2.3); Q.zuber(k); k.pop(); k.set('#6a4630', { l: T.kiste, uv: .3 }).box(0, -.15, -2, 13, .4, 9); for (const v of [-1, 1]) { k.push().move(v * 4.6, .05, -3.4); Q.steinlampe(k); k.pop(); l.add(v * 4.6, 1.64, -3.4, '#ffb45a', 2, 0, .5, .7); k.push().move(v * 3.9, .1, -1.6).scale(.6, .6, .6); Q.zuber(k); k.pop(); } k.light(0, 2, -3, '#ffa050', 6, 12); }); this.modell(g, M0, Ka - 7, 14, 900, l);
    this.endAffen = [[-1.5, .62, -4.1, -.5], [1.5, .62, -4.1, .5], [-3.4, .05, -4.9, .3], [3.5, .05, -5, -.3]]; for (let i = 0; i < 5; i++) { const p = new THREE.Vector3((i - 2) * .9, 1, -3.4).applyMatrix4(M0); this.dampf.push({ s: Ka - 8, p: p.toArray(), h: 2.2, b: [312, 1e9], gr: .7, ruhig: 1 }); }
    const lf = new Lampen(), r = rng(12), pt = (d, x, y) => new THREE.Vector3(x, y, -d).applyMatrix4(M0).toArray(); for (let i = 0; i < 90; i++) { const d = 120 + r() * 520, x = (r() - .5) * 420; lf.add(...pt(d, x, -60 + r() * 6), ['#ff6a1a', '#ffb45a', '#ff3a0a', '#ffd27a'][i % 4], 3 + r() * 5, i / 9, .5, .5); } this.lampen(lf, Ka - 200, Ka + 300, 1400);
  }
  schluss(g, s, beat) {
    const S = super.schluss(g, s, beat), o = g.o, M0 = this.endeM, A = this.m9, weg = this.kante - 7 - this.path.total, u = clamp(o / 2), sp = clamp((o - 2.25) / .6), um = smooth((o - 3.1) / .7);
    S.m.copy(M0).multiply(A.makeTranslation(g.x * (1 - smooth(o / 1.2)), sp < 1 ? .1 * (sp > 0) + 2.1 * 4 * sp * (1 - sp) * .9 + .34 * sp : .34 + .03 * sin(o * 2), weg * (1 - u) ** 2 - 3.4 * sp)).multiply(A.makeRotationY(PI * um)); S.lauf = 1 - smooth((o - 1.5) / .5); S.winkt = o > 4.2 && o < 8.4 ? 1 : 0; S.sitz = 0;
    if (sp >= 1 && !this.platsch) { this.platsch = 1; g.sound.sfx('floss'); const p = new THREE.Vector3(0, 1, -3.4).applyMatrix4(M0); for (let i = 0; i < 26; i++) this.gischt.add([p.x, p.y, p.z], [(Math.random() - .5) * 7, 3 + Math.random() * 4, (Math.random() - .5) * 7], .5, 1.6, .9, .6, 11); } else if (sp < 1) this.platsch = 0; return S;
  }
  himmel13() {
    this.dome(); this.sky.material = E.himmel; const P = this.path, dir = b => { const t = P.hall(P.hOf(this.B(b)), this.f).t; return Math.atan2(t[0], -t[2]); }, a = dir(147) + .42, h = .24; this.sonneA = new THREE.Vector3(sin(a), h, -cos(a)).normalize(); this.vulkanAz = dir(319) * 180 / PI + 2; this.saeulen.sort((p, q) => p.s - q.s);
  }

  // ── Jedes Bild ──────────────────────────────────────────────────────────────
  update(g, dt, s, beat, cam, still) {
    const A = this.m3, X = this.m5, z = g.time, L = this.L, P = this.path, po = this.pool, G = E.gemein, hin = min(s, P.total), C = q => curve(q, beat), puls = takt(beat), B = b => this.B(b); g.things.spiel = g; void still;
    const r1 = im([101, 121.6], beat), r2 = im([290, 305.6], beat), rohr = r1 || r2, tl = this.rohrS[r1 ? 0 : 1], loop = im(L.rad, beat), haus = im([185, 211], beat);
    for (const c of this.chunks) { const m = c.mesh; m.visible = c.b > hin - (loop ? 300 : 75) && c.a < s + (rohr || haus ? min(c.view, 420) : beat < 31 ? min(c.view, 250) : c.view) && !(rohr && (c.b < tl[0] - 4 || c.a > tl[1] + 240)) && !(beat < 97 && c.a > this.rohrS[0][1] - 4) && !(beat > 125 && beat < 285 && c.a > this.rohrS[1][1] - 4) && !(beat < 184 && c.a > B(213) && c.view < 1e3); }
    const K0 = L.looks; let i = 1; while (i < K0.length - 1 && beat > K0[i][0]) i++; setLook(K0[i - 1][1], K0[i][1], clamp((beat - K0[i - 1][0]) / (K0[i][0] - K0[i - 1][0])), 0, this.sonneA); U.uBlitz.value = 0;
    const st = C([[0, .12], [34, .16], [60, .2], [97, .1], [130, .1], [184, .1], [217, .7], [226, 1], [250, 1], [258, .3], [320, .1]]); G.uSicht.value = C([[0, 1], [212, 1], [222, .4], [250, .4], [258, 1]]); G.uSturm.value = st * .5; G.uStern.value = C([[0, 1], [34, .9], [62, .35], [96, 0], [214, 0], [250, 0], [290, .6], [320, .8]]); G.uPolar.value = C([[0, .7], [34, .45], [62, 0]]); G.uSonne.value = C([[62, 0], [84, .6], [128, 1], [182, 1], [186, 0]]); G.uGlut.value = C([[0, .12], [62, .1], [96, 0], [250, 0], [262, .45], [288, .7], [320, 1]]) * (.94 + .08 * sin(z * 2.3) * sin(z * 1.1)); G.uBruch.value = 0; G.uVulkan.value.set(this.vulkanAz, C([[0, 3], [250, 5], [308, 13], [320, 15]])); G.uMenge.value = C([[0, .30], [34, .2], [60, .05], [70, 0], [214, 0], [224, .5], [252, .4], [260, .05], [310, .1]]); G.uWind.value.set(1.4 + 9 * st, -2 - 2 * st, 1 + 5 * st); W9.gemein.uDurch.value.set(.10, .30, .32); W9.gemein.uBogen.value = C([[128, 0], [133, .9], [160, .9], [165, 0]]); PARK.gemein.uPx.value = (g.post?.rt?.height || 800) / 2;
    G13.uFluss.value = (G13.uFluss.value + dt * g.slow * C([[0, 11], [200, 11], [220, 24]])) % 7200; G13.uWild.value = C([[0, .15], [200, .15], [222, 1]]);
    this.sky.position.copy(cam); this.sky.visible = !(im([102, 121], beat) || im([290.6, 305], beat)); this.flocken.visible = !haus && !rohr && G.uMenge.value > .01;
    { const S = G.uSaeule.value, SF = G.uSaeuleF.value; let j = 0; for (const q of this.saeulen) { if (j > 7) break; if (q.s < s - 26 || rohr || q.s > s + 420) continue; S[j].set(...q.a); SF[j].set(...q.c); j++; } for (; j < 8; j++) SF[j].set(0, 0, 0, 1); }
    this.crumble(g, s); for (const p of Object.values(po)) p.begin(); if (beat < (this.last ?? 0) - 1) this.gischt.clear(); this.last = beat;
    const strahl = (m, r, h, c, a = 1) => { X.copy(m).multiply(A.makeScale(r, h, r)); po.strahl.add(X, ...c, a); };
    // Geysire neben der Bahn: jeder hat seinen Schlag. Kurz vorher brodelt es
    if (!rohr && !haus) for (const q of this.geys) { if (q.s < s - 14 || q.s > s + 250) continue; const t = (((beat - q.ph) % q.je) + q.je) % q.je, h = t < 1.6 ? smooth(t / .3) * (1 - smooth((t - .9) / .7)) : 0, v = t > q.je - .6 ? .08 * abs(sin(z * 20)) : .03; strahl(q.m, .55 + .5 * h, q.h / q.g * (h + v) + (q.g ? 2.1 : 0), q.c, .9); if (h > .5 && Math.random() < dt * 9) { const e = q.m.elements; this.gischt.add([e[12], e[13] + q.h * .9, e[14]], [(Math.random() - .5) * 5, 1, (Math.random() - .5) * 5], 2.4, 7, 1.6, .28, 4); } }
    // Grüne Geysire an den Inselkanten: werfen den Roboter zur nächsten Insel
    for (const h of this.data.huepfer) { if (h.a < s - 3 || h.a > s + 170) continue; const t = beat - h.beat, auf = t > -.25 ? 1 - smooth((t - .5) / 1.2) : 0; for (const x of [-2.3, 0, 2.3]) { const m = this.things0(g, h.a - 1, x, 0); po.mundg.add(m); strahl(m, .7 + .35 * auf, 1.5 + .7 * puls + 7 * auf, GRUEN, .9); m.copy(this.things0(g, h.a - 1, x, 3.3 + .35 * puls)).multiply(A.makeScale(1.2, 1.2, 1.2)); if (t < 0) po.pfeil.add(m, .2, 1, .5, .6 + .3 * puls); }
      if (t > 0 && t < .5 && !h.nass) { h.nass = 1; for (let j = 0; j < 10; j++) this.gischt.add(this.world(h.a, g.x + (Math.random() - .5) * 2, .5), [(Math.random() - .5) * 7, 6 + Math.random() * 6, (Math.random() - .5) * 7], .8, 3, 1, .45, 12); } else if (t < 0) h.nass = 0; }
    // Gelbe Kanten: abspringen
    for (const q of this.data.flights) if (q.a > s - 4 && q.a < s + 95) { X.copy(this.things0(g, q.a, 0, 0)); po.absprung.add(X, 1, 1, 1, .5 + .25 * puls); for (const x of [-2.3, 0, 2.3]) { X.copy(this.things0(g, q.a + .5, x, 1.5 + .25 * puls)).multiply(A.makeScale(1.15, 1.15, 1.15)); po.pfeil.add(X, 1, 1, 1, .6 + .3 * puls); } }
    for (const [i, w] of this.wl.entries()) if (w[0] > s - 4 && w[0] < s + 110) { const x = (this.data.decks.find(d => d.beat === L.water[i][0]).lane - 1) * 2.3; X.copy(this.things0(g, w[0], x, 0)); po.kante1.add(X, 1, 1, 1, .5 + .25 * puls); X.copy(this.things0(g, w[0] + .5, x, 1.5 + .25 * puls)).multiply(A.makeScale(1.25, 1.25, 1.25)); po.pfeil.add(X, 1, 1, 1, .7 + .3 * puls); }
    // Wasserräder, Badegäste, Affen
    for (const q of this.raeder) { if (q.s < hin - 14 || q.s > s + 260 || rohr) continue; X.copy(q.m).multiply(A.makeRotationZ(z * q.v)); if (q.kl) X.multiply(A.makeScale(q.kl, q.kl, q.kl)); po.rad.add(X); }
    if (beat < 36) for (const [j, [q, x, v]] of this.wannen.entries()) { if (q < s - 8 || q > s + 95) continue; const b = this.beat(q); X.copy(this.stand(q, x, this.gel(b, q, x)[0] - .1, v * 6)); po.zuber.add(X); X.copy(this.stand(q, x, this.gel(b, q, x)[0] + .42 + .05 * sin(z * 2 + j), x > 0 ? -1.2 : 1.2)).multiply(A.makeScale(.86, .86, .86)); (v < .6 ? po.affe : po.bader).add(X); if (Math.random() < dt * 1.2) this.gischt.add(this.bo(q, x, 1.2), [0, 1.6, 0], .6, 2.4, 1.6, .2, 0); }
    if (beat > 176 && beat < 213) for (const [j, q] of this.bader.entries()) { if (q.s < s - 8 || q.s > s + 130) continue; X.copy(q.m).multiply(A.makeTranslation(0, .05 * sin(z * 1.8 + j), 0)).multiply(A.makeRotationZ(.08 * sin(z * 2.1 + j))); (q.a ? po.affe : po.bader).add(X); }
    if (beat > 306) for (const [j, [x, y, d, w]] of this.endAffen.entries()) { X.copy(this.endeM).multiply(A.makeTranslation(x, y + .04 * sin(z * 2 + j), d)).multiply(A.makeRotationY(w + .2 * sin(z * .8 + j))).multiply(A.makeScale(.95, .95, .95)); po.affe.add(X); }
    // Gänse über dem See
    if (beat > 126 && beat < 184) for (let j = 0; j < 13; j++) { const v = j % 2 ? 1 : -1, r = (j + 1) >> 1, q = s + 58 + 10 * sin(z * .21) - r * 3.4; if (q > B(183)) continue; X.copy(this.stand(q, 19 + v * r * 2.6 + 5 * sin(z * .27), 13 + 1.4 * sin(z * .8 + j * .3))).multiply(A.makeScale(1.4, 1.4, 1.4)); po.gans.add(X); const fl = .6 * sin(z * 7.4 + j * .7); for (const w of [-1, 1]) { this.m7.copy(X); if (w < 0) this.m7.multiply(A.makeRotationY(PI)); this.m7.multiply(A.makeTranslation(.14, .08, 0)).multiply(A.makeRotationZ(fl)); po.fluegel.add(this.m7); } }
    // Papierlaternen steigen über Dorf und Fluss in den Himmel
    if (beat < 62 || beat > 306) for (let j = 0; j < 42; j++) { const v = j % 2 ? 1 : -1, q = s + ((j * 41 - s) % 330 + 330) % 330 - 6, h = ((z * 1.3 + j * 7.7) % 46); if (beat < 62 && q > B(64) || q > this.kante + 130) continue; X.copy(this.stand(q, v * (9 + (j * 13) % 44) + 2 * sin(z * .4 + j), 5 + h, j)); const k = min(1, h / 5) * min(1, (46 - h) / 8); X.multiply(A.makeScale(k, k * 1.2, k)); po.lampion.add(X, 1, 1, 1, .34); }
    for (const q of this.dampf) if (!rohr && beat > q.b[0] && beat < q.b[1] && q.s > s - 6 && q.s < s + 190 && Math.random() < dt * (q.ruhig ? 1.6 : 2.2)) this.gischt.add([q.p[0] + (Math.random() - .5) * 5 * q.gr, q.p[1], q.p[2] + (Math.random() - .5) * 5 * q.gr], [(Math.random() - .5) * 2 + st * 4, q.h * (.5 + Math.random() * .5), (Math.random() - .5) * 2], 1.5 * q.gr, 5.5 * q.gr, 2, .2, .6);
    for (const p of Object.values(po)) p.end(); this.gischt.update(dt * g.slow); g.sound.roar(['play', 'title', 'outro'].includes(g.state) ? C([[0, .1], [30, .2], [36, .6], [62, .5], [68, .3], [98, .5], [122, .6], [130, .3], [176, .3], [186, .2], [212, .4], [224, .9], [252, .9], [262, .5], [288, .6], [308, .4], [320, .2]]) : 0);
  }
  things0(g, s, x, y) { return g.things.place(s, x, y, this.m8); }
}
