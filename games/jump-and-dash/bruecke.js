// ── Die Brücke: Meer, Türme, Seile, Klappbrücke, Frachter, Tragseil, Sturm, Ufer ─
// Gebaut wird entlang der Strecke. Zwei Rahmen: E folgt der Fahrbahn mit jeder Neigung, up() steht immer senkrecht.
import { THREE, M, U, TEX as T, rng } from './gl.js';
import { Kit, Glow, Pool } from './kit.js';
import { newFrame, curve, smooth, clamp, BEAT } from './path.js';
import { LANE, crawler, saw, drone, blades, nut, pool, spot } from './things.js';
import * as F from './fahrzeuge.js';
import { letterGeo } from './fx.js';
import { setLook } from './look.js';

const PI = Math.PI, W = 3.45, SEA = -46, ROT = '#c8452c', STEEL = '#667078', DARK = '#23282e', STEIN = '#9a9184', WARM = '#ffcf8e';
const ss = (x, a, b) => smooth((x - a) / (b - a)), r0 = rng(77), G = Array.from({ length: 4096 }, r0);
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = smooth(x - i), b = smooth(y - j), g = (p, q) => G[((q & 63) << 6) | (p & 63)]; return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b; };
const fbm = (x, y, n) => { let v = 0, a = .5; for (let i = 0; i < n; i++) { v += vn(x, y) * a; x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; a /= 2; } return v; };

// ── Fahrzeuge, Hindernisse, Muttern ───────────────────────────────────────────
export class Traffic {
  constructor(scene, path, data) {
    const glow = M.glow.clone(); glow.uniforms = M.glow.uniforms; glow.polygonOffset = true; glow.polygonOffsetFactor = -8; glow.polygonOffsetUnits = -400;
    this.path = path; this.data = data; this.f = newFrame(); this.group = new THREE.Group(); scene.add(this.group); const model = (fn, max) => { const k = new Kit(3000); fn(k); return new Pool(k.geometry(), max); }, shine = (g, max = 16, m = glow) => new Pool(g, max, m);
    this.pools = {
      dark: shine(F.shade(), 34, M.dunkel), j: model(F.fence(2.05), 8), J: model(F.fence(6.9), 6), R: model(F.board(6.9), 6), x: model(F.sign, 18), c: model(crawler, 6), saw: model(saw, 12), d: model(drone, 6), blade: model(blades, 12), nut: model(nut, 90),
      T: model(F.ramp, 3), t0: model(F.truck('#d9d3c4', '#c8452c'), 4), t1: model(F.truck('#2f6f86', '#e9b52e'), 4), t2: model(F.truck('#7a8f4a', '#e8e2d2', T.blech), 4), a: model(F.car, 12), v: model(F.van, 5), L: model(F.wrong, 5),
      gj: shine(pool(F.YELLOW, 2.3)), gJ: shine(pool(F.YELLOW, 8)), gd: shine(pool(F.CYAN, 2.3)), gR: shine(pool(F.CYAN, 8)), gx: shine(pool(F.RED, 2.6), 24), hl: shine(F.beams(.62), 12), hL: shine(F.beams(1.2), 6), tl: shine(F.tails(), 14)
    };
    for (const p of Object.values(this.pools)) this.group.add(p.mesh); this.t = new THREE.Matrix4(); this.a = new THREE.Matrix4(); this.b = new THREE.Matrix4();
    const kinds = ['t0', 't1', 't2']; data.decks.forEach((d, i) => { d.pool = d.type === 'T' ? 'T' : kinds[i % 3]; }); const C = [[1, .20, .16], [.16, .42, 1], [1, .78, .18], [.9, .9, .92], [.2, .75, .5], [.95, .42, .12]]; data.obstacles.forEach((o, i) => { o.col = C[(i * 7) % 6]; });
  }
  place(s, x, y, m = new THREE.Matrix4()) { const { p, t, u, r } = this.path.at(s, this.f); return m.set(r[0], u[0], -t[0], p[0] + r[0] * x + u[0] * y, r[1], u[1], -t[1], p[1] + r[1] * x + u[1] * y, r[2], u[2], -t[2], p[2] + r[2] * x + u[2] * y, 0, 0, 0, 1); }
  update(s, time, beat, show = true) {
    const P = this.pools, X = this.t, A = this.a, B = this.b, sin = Math.sin; for (const p of Object.values(P)) p.begin();
    const dark = (m, w, l, z = 0) => { B.copy(m).multiply(A.makeTranslation(0, 0, z)).multiply(A.makeScale(w, 1, l)); P.dark.add(B); };
    if (show) {
      for (const d of this.data.decks) { const e = d.s - s; if (e < -d.len - 14 || e > 300) continue; this.place(d.s + d.len / 2, d.x, 0, X).multiply(A.makeTranslation(0, 0, d.len / 2)); dark(X, 1, d.len); X.multiply(A.makeScale(1, 1, d.len / F.LEN)); P[d.pool].add(X); P.tl.add(X, 1, .5, .5, .7); }
      for (const o of this.data.obstacles) {
        const d = o.s - s; if (d < -18 || d > 290 || o.gone) continue; const k = clamp((d + 14) / 14); this.place(o.s, o.x, o.h || 0, X); const col = o.col;
        if (o.type === 'c') { X.multiply(A.makeTranslation(0, Math.abs(sin(time * 13 + o.s0)) * .07, 0)); P.c.add(X); for (const x of [-1, 1]) { B.copy(X).multiply(A.makeTranslation(x * .72, .4, .5)).multiply(A.makeRotationZ(time * 16 * x)); P.saw.add(B); } P.gj.add(o.m ??= this.place(o.s, o.x, 0), 1, 1, 1, k); }
        else if (o.type === 'd') { P.gd.add(X, 1, 1, 1, k); X.multiply(A.makeTranslation(sin(time * 2.4 + o.s0) * .12, 1.95 + sin(time * 4 + o.s0) * .07, 0)); P.d.add(X); for (const x of [-1, 1]) { B.copy(X).multiply(A.makeTranslation(x * .82, .38, 0)).multiply(A.makeRotationY(time * 40 * x)); P.blade.add(B); } }
        else if (o.type === 'a' || o.type === 'w') { dark(X, .94, 4.4); P.a.add(X, col[0], col[1], col[2], 1); const w = o.type === 'w'; P.hl.add(X, 1, 1, 1, w ? .6 : 1); P.gx.add(X, 1, 1, 1, k * (w ? .8 : 1.15)); }
        else if (o.type === 'L') { dark(X, 1.05, 15); P.L.add(X); P.hL.add(X); P.gx.add(X, 1, 1, 1, k * 1.15); }
        else if (o.type === 'v') { dark(X, 1, 4.6); P.v.add(X, col[0] * .5 + .5, col[1] * .5 + .5, col[2] * .5 + .5, 1); P.tl.add(X); P.gx.add(X, 1, 1, 1, k); }
        else if (o.type === 'x') { dark(X, 1, 1.4); P.x.add(X); P.gx.add(X, 1, 1, 1, k); }
        else { const n = o.wide ? o.type.toUpperCase() : 'j'; P[n].add(X); P['g' + n].add(X, 1, 1, 1, k); }
      }
      for (const n of this.data.nuts) { const d = n.s - s; if (n.got || d < -8 || d > 190) continue; this.place(n.s, n.x, n.y, X).multiply(A.makeRotationY(time * 3.2 + n.s0 * .11)); P.nut.add(X); }
    }
    for (const p of Object.values(P)) p.end();
  }
}

// ── Welt ──────────────────────────────────────────────────────────────────────
export class Bridge {
  constructor(scene, path, data) {
    this.path = path; this.data = data; this.L = path.level; this.group = new THREE.Group(); scene.add(this.group); this.chunks = []; this.f = newFrame(); this.g = newFrame(); this.E = (s, f) => path.at(s, f); const L = this.L, h = b => path.hOf(path.B(b));
    // Fahrbahn unter dem Tragseil: gleicher Grundriss, Höhe gleichmäßig von einem Ende zum anderen
    const [c0, c1] = L.cable, h0 = this.h0 = h(c0), h1 = this.h1 = h(c1), y0 = path.at(path.B(c0), this.f).p[1], y1 = path.at(path.B(c1), this.f).p[1];
    this.under = (q, f) => { path.hall(q, f); f.p[1] = y0 + (y1 - y0) * smooth((q - h0) / (h1 - h0)); f.t[1] = 0; const l = Math.hypot(f.t[0], f.t[2]); f.t[0] /= l; f.t[2] /= l; f.u[0] = f.u[2] = 0; f.u[1] = 1; f.r[0] = -f.t[2]; f.r[1] = 0; f.r[2] = f.t[0]; return f; };
  }
  up(s, m = new THREE.Matrix4(), dy = 0) { const { p, t } = this.path.at(s, this.f), l = Math.hypot(t[0], t[2]), x = t[0] / l, z = t[2] / l; return m.set(-z, 0, -x, p[0], 0, 1, 0, p[1] + dy, x, 0, -z, p[2], 0, 0, 0, 1); }
  add(geo, mat, a, b, view = 460, order = 0) { const m = new THREE.Mesh(geo, mat); m.matrixAutoUpdate = false; m.renderOrder = order; m.visible = false; this.group.add(m); this.chunks.push({ mesh: m, a, b, view }); return m; }
  world(s, x, y) { const { p, u, r } = this.path.at(s, this.f); return [0, 1, 2].map(i => p[i] + r[i] * x + u[i] * y); }

  *build() {
    const P = this.path, B = b => P.B(b), L = this.L, cuts = [...this.data.gaps, ...this.data.flights].map(g => [g.a, g.b]).sort((a, b) => a[0] - b[0]), [ca, cb] = L.cable.map(B), [la, lb] = L.shore.map(B);
    // Stücke zwischen den Löchern
    const spans = []; let s = P.sMin; for (const [a, b] of cuts) { spans.push([s, a]); s = b; } spans.push([s, P.sMax - 1]); let n = 0;
    for (const [a, b] of spans) for (let q = a; q < b - .1; q += 72) { const e = Math.min(b, q + 72); this.road(q, e); const mid = (q + e) / 2; if (e <= ca || q >= cb) this.deck(this.E, q, e, q > lb - 1 || e < la + 40 ? 'land' : mid > B(L.truss[0]) && mid < B(L.truss[1]) ? 'fach' : mid > B(L.basc[0]) && mid < B(L.basc[1]) ? 'klapp' : 'frei'); if (++n % 4 === 0) yield n / 100; }
    for (let q = this.h0; q < this.h1; q += 80) this.deck(this.under, q, Math.min(this.h1, q + 80), 'unten');
    yield .72; this.edges(); this.cableRun(ca, cb); yield .78; this.suspension(); this.bascule(); yield .84; this.plaza(); this.land(la, 1); this.land(lb, -1); yield .92; this.sea(); this.ship(); this.islands(); this.life(); yield 1;
  }
  road(s0, s1) {
    const n = Math.max(1, Math.ceil((s1 - s0) / 1.5)), P = [], N = [], V = [], TN = [], I = [], f = this.f, Q = [-W, -W / 2, 0, W / 2, W], c = [...Q.slice(1).flatMap((x, i) => [[Q[i], 0, 0, 1, 1], [x, 0, 0, 1, 1]]), [W, 0, 1, 0, 0], [W, -.42, 1, 0, 0], [W, -.42, 0, -1, 0], [-W, -.42, 0, -1, 0], [-W, -.42, -1, 0, 0], [-W, 0, -1, 0, 0]];
    for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0) * i / n; this.path.at(s, f); for (const [x, y, a, b, top] of c) { for (let q = 0; q < 3; q++) { P.push(f.p[q] + f.r[q] * x + f.u[q] * y); N.push(f.r[q] * a + f.u[q] * b); } V.push(x, s); TN.push(...(top ? [76, 82, 90, 255] : [84, 90, 98, 0])); } if (i) for (let q = 0, m = c.length; q < m; q += 2) { const a = (i - 1) * m + q, b = i * m + q; I.push(a, a + 1, b, a + 1, b + 1, b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2)); g.setAttribute('tone', new THREE.BufferAttribute(new Uint8Array(TN), 4, true)); g.setIndex(I); g.computeBoundingSphere(); this.add(g, M.strasse, s0, s1, 620);
  }
  // Ein Stück Brücke neben und unter der Fahrbahn. frame: Rahmen-Funktion, q0…q1 Bereich darauf
  deck(frame, q0, q1, art) {
    const k = new Kit(9000), g = new Glow(), L = q1 - q0, z = -L / 2, land = art === 'land', col = art === 'fach' ? '#3c6a70' : ROT; k.seg = 12; const every = (step, fn, off = 0) => { for (let q = Math.ceil((q0 - off) / step) * step + off; q < q1 - .3; q += step) fn(-(q - q0), Math.round((q - off) / step)); };
    if (art === 'unten') { k.set('#3a3f46', { l: T.bahn, uv: .125, g: .5 }).box(0, -.2, z, 6.9, .4, L, 'fbu'); k.set('#ffa04a', { e: .5 }); for (const x of [-3.35, 3.35]) k.box(x, .02, z, .09, .02, L, 'fbu'); every(8, q => { for (const x of [-1.15, 1.15]) k.set('#d8d2c4', { e: .1 }).box(x, .02, q, .1, .02, 3, 'u'); }); }
    if (land) { k.set('#8a7d68', { l: T.beton, uv: .1, g: .2 }).box(0, -.7, z, 11, 1.2, L, 'fbu'); every(4, q => { for (const x of [-1, 1]) k.set(STEEL, { g: .7 }).box(x * 4.3, .3, q, .14, 1, .14); }); k.set('#aab2b8', { g: .85 }); for (const x of [-1, 1]) k.box(x * 4.2, .66, z, .08, .34, L, 'fb'); }
    else {
      k.set('#7c8084', { l: T.beton, uv: .14, g: .45 }); for (const x of [-1, 1]) k.box(x * 5.05, -.14, z, 3.1, .52, L, 'fbu'); k.set('#33393f', { l: T.blech, uv: .1, g: .4 }).box(0, -.8, z, 12.9, .3, L, 'fbt');
      k.set(col, { l: T.blech, uv: .12, g: .55 }); for (const x of [-1, 1]) { k.box(x * 6.75, -.25, z, .32, 1.1, L, 'fb'); k.box(x * 6.5, -3.9, z, .55, .55, L, 'fb'); }
      every(9, (q, i) => { const e = Math.min(9, L + q); k.set(col, { l: T.blech, uv: .12, g: .5 }).box(0, -1.3, q, 12.8, .8, .5); k.box(0, -3.9, q, 12.6, .4, .4); for (const x of [-1, 1]) { k.box(x * 6.5, -2.3, q, .34, 3, .34); if (e > 4) k.beam([x * 6.5, i % 2 ? -.8 : -3.8, q], [x * 6.5, i % 2 ? -3.8 : -.8, q - e], .26); } });
      // Geländer mit Lichtband
      every(3, q => { for (const x of [-1, 1]) k.set(STEEL, { g: .6 }).box(x * 6.55, .72, q, .09, 1.16, .09, 'u'); }); for (const x of [-1, 1]) { k.set('#9aa3aa', { g: .85 }).box(x * 6.55, 1.32, z, .16, .1, L, 'fb'); k.set(STEEL, { g: .6 }).box(x * 6.55, .8, z, .05, .06, L, 'fb'); k.set(WARM, { e: .55 }).box(x * 6.46, .5, z, .05, .07, L, 'fb'); }
    }
    if (art === 'fach') every(15, q => { // Fachwerk: Rahmen fliegen im Takt vorbei
      k.set(col, { l: T.blech, uv: .12, g: .55 }); for (const x of [-1, 1]) { k.box(x * 6.9, 6.4, q, .7, 14, .8); k.beam([x * 6.9, .4, q], [x * 6.9, 13, q - 7.5], .36); k.beam([x * 6.9, 13, q - 7.5], [x * 6.9, .4, q - 15], .36); k.box(x * 6.9, 13.2, q - 7.5, .6, .6, 15, 'fb'); k.beam([x * 6.9, 9.6, q], [x * 3.6, 13, q], .4); }
      k.box(0, 13.2, q, 14.4, .9, .9); k.beam([-6.9, 13.2, q], [6.9, 13.2, q - 15], .3); k.beam([6.9, 13.2, q], [-6.9, 13.2, q - 15], .3); k.set('#fff0cf', { e: .9 }).box(0, 12.6, q, 5, .16, .3); k.light(0, 11.6, q, '#ffdca0', 5, 24); g.band([0, 12.5, q], [0, .2, q], [2.4, 0, 0], [5.6, 0, 0], '#ffd9a0', .14, 0);
    }); else every(land ? 48 : 36, (q, i) => { // Laternen, abwechselnd links und rechts
      const x = i % 2 ? 1 : -1, X = x * (land ? 5 : 6.3); k.set(DARK, { g: .6 }).box(X, 3.9, q, .2, 7.6, .2); k.beam([X, 7.6, q], [X - x * 2.4, 8.1, q], .16); k.set('#fff2d8', { e: 1 }).box(X - x * 2.4, 7.98, q, 1.1, .12, .34); k.light(X - x * 2.4, 7.4, q, WARM, 5, 17); g.band([X - x * 2.4, 7.9, q], [X - x * 2.9, .1, q], [.3, 0, 0], [3, 0, 0], WARM, .2, 0); g.disc([X - x * 2.4, 7.9, q + .1], [1.1, 0, 0], [0, 1.1, 0], WARM, .5);
    }, 9);
    if (art === 'klapp') { k.set(ROT, { l: T.blech, uv: .1, g: .5 }); for (const x of [-1, 1]) k.box(x * 5.2, -2.6, z, 1, 3.4, L, 'fb'); every(6, q => { for (const x of [-1, 1]) k.set('#ff3b2e', { e: 1, p: .8 }).box(x * 3.72, .14, q, .16, .12, .5); }); }
    const E = frame === this.E, sOf = q => E ? q : this.path.sOf(q); this.add(k.finish(frame, q0), M.werk, sOf(q0), sOf(q1), E ? 520 : 760); if (g.i.length) this.add(g.finish(frame, q0), M.glow, sOf(q0), sOf(q1), 330, 5);
  }
  // Ränder der Löcher: Warnstreifen, gebogene Eisen, gelbes Licht
  edges() {
    const slabs = this.slabs = [], r = rng(5);
    for (const [i, c] of [...this.data.gaps, ...this.data.flights].entries()) {
      const big = i >= this.data.gaps.length, k = new Kit(1500); for (const [s, d] of [[c.a, 1], [c.b, -1]]) { k.push().move(0, 0, -(s - c.a)); k.set('#ffc21a', { l: T.warn, uv: .3, g: .4, e: d > 0 ? .45 : .1 }).box(0, .012, d * .6, 6.8, .02, 1.2, 'u'); k.set(d > 0 ? F.YELLOW : '#ff8a2a', { e: .9, p: .4 }).box(0, -.1, d * .02, 6.9, .2, .06); k.set('#4b433c', { l: T.beton, g: .3 }); for (let j = 0; j < 9; j++) k.box((j - 4) * 1.5 + r() * .5, -.4 - r() * .3, -d * r() * .7, .8 + r() * .7, .7, 1 + r()); k.set('#8a5c42', { g: .5 }); for (let j = 0; j < (big ? 0 : 12); j++) { const x = (j - 5.5) * 1.1; k.beam([x, -.3, 0], [x + r() - .5, -.7 - r() * 1.1, -d * (1 + r() * 1.3)], .08); } k.pop(); }
      const w = c.b - c.a; this.add(k.finish(this.E, c.a), M.werk, c.a, c.b, 420); const mid = new Glow(); mid.band([-3.6, .05, 1.2], [3.6, .05, 1.2], [0, 0, 5], [0, 0, 5], F.YELLOW, .5, .5); this.add(mid.finish(this.E, c.a), M.glow, c.a, c.b, 420, 5);
      if (!big) { const n = Math.ceil(w / 3.3); for (let a = 0; a < n; a++) for (const x of [-1, 1]) slabs.push({ s: c.a + (a + .5) * w / n, x: x * 1.72, k: w / n / 3.3, off: a * .10 + r() * .16, r: [r() - .5, r() - .5, r() - .5], gap: c }); }
    }
    const k = new Kit(200); F.slab(k); this.slabP = new Pool(k.geometry(), 24); this.group.add(this.slabP.mesh);
  }
  // Das dicke Tragseil: die Bahn windet sich außen herum
  cableRun(ca, cb) {
    const P = this.path, hall = (h, f) => P.hall(h, f), a = P.hOf(P.B(133.2)), b = P.hOf(P.B(170.4)), top = P.hOf(P.B(this.L.pylon));
    for (let q = a; q < b; q += 60) {
      const k = new Kit(6000), L = Math.min(60, b - q), hi = (k.seg = 5, k); hi.set('#5d6a72', { l: T.blech, uv: .16, g: .75 }).cyl(0, 0, -L / 2, 3.1, L, 'z', 18, 3.1, false);
      for (let j = 0; j < 7; j++) { let p = null; for (let z = 0; z <= L + .01; z += 3) { const w = j / 7 * 2 * PI + (q + z) * .055, c = [Math.cos(w) * 3.12, Math.sin(w) * 3.12, -z]; if (p) k.set(j ? '#74838b' : '#ffb45a', j ? { g: .85 } : { e: .75, p: .5, ph: -(q + z) / 40 }).beam(p, c, j ? .5 : .24, 6); p = c; } }
      for (let z = (Math.ceil(q / 15) * 15) - q; z < L; z += 15) { k.set(ROT, { l: T.blech, g: .6 }).ring(0, 0, -z, 3.45, [.9, 1.5], 20, 0, 0, PI * 2, true); k.light(0, 6, -z, WARM, 3, 14); }
      this.add(k.finish(hall, q), M.werk, P.sOf(q), P.sOf(q + L), 700);
    }
    // Halter zwischen Seil und Bahn, Leuchtstäbe am Rand
    const h2 = P.B(133.4), h3 = P.B(170.2); for (let s = h2; s < h3; s += 96) { const k = new Kit(3000), e = Math.min(h3, s + 96); for (let q = s; q < e; q += 8) { const z = -(q - s); k.set('#3d464d', { g: .6, l: T.blech }).box(0, -.7, z, 6.4, .5, .6); for (const x of [-1, 1]) { k.beam([x * 2.8, -.7, z], [x * .9, -2.6, z], .34); k.set('#39424a', { g: .6 }).box(x * 3.62, .3, z, .1, .9, .1); k.set('#8fe9ff', { e: .9, p: .5, ph: q / 64 }).box(x * 3.62, .8, z, .16, .2, .5); k.set('#3d464d', { g: .6, l: T.blech }); } } this.add(k.finish(this.E, s), M.werk, s, e, 460); }
    // Hänger bis hinunter zur Fahrbahn
    const k = new Kit(6000); k.set('#8d979e', { g: .7 }); k.seg = 60; const A = newFrame(), D = newFrame(); for (let q = a + 24; q < b - 24; q += 16) { P.hall(q, A); this.under(q, D); if (A.p[1] - D.p[1] < 9 || Math.abs(q - top) < 22) continue; for (const x of [-1, 1]) k.beam([0, 1, 2].map(i => A.p[i] + D.r[i] * x * 3.2), [0, 1, 2].map(i => D.p[i] + D.r[i] * x * 6.6), .22); } this.add(k.geometry(), M.werk, ca, cb, 900);
    // Pfeiler: ein hohes A, das Seil liegt auf der Spitze
    P.hall(top, A); this.under(top, D); const y0 = A.p[1], m = this.up(P.B(this.L.pylon), new THREE.Matrix4()); m.setPosition(...A.p); const t = new Kit(9000), H = y0 - SEA + 6, lx = y => 4.4 + 17 * ((-y) / H); t.seg = 14; t.lights.length = 0; t.push(); t.m.multiply(m);
    for (const x of [-1, 1]) { t.set(ROT, { l: T.blech, uv: .07, g: .5 }).beam([x * lx(-3), -3, 0], [x * lx(-H * .55), -H * .55, 0], 4.2); t.beam([x * lx(-H * .55), -H * .55, 0], [x * lx(-H), -H, 0], 5.6); t.set('#ffb070', { e: .55 }).beam([x * (lx(-6) - 2.3), -6, 0], [x * (lx(-H * .54) - 2.3), -H * .54, 0], .3); for (let y = -14; y > -H; y -= 14) t.light(x * (lx(y) - 6), y, 6, '#ff9a50', 7, 24); t.set(STEIN, { l: T.beton, uv: .06, g: .2 }).cyl(x * lx(-H), -H + 4, 0, 11, 10, 'y', 20); }
    const yd = D.p[1] - y0; for (const y of [-12, -34, -62, yd - 6]) if (y > yd - 8) t.set(ROT, { l: T.blech, uv: .07, g: .5 }).box(0, y, 0, 2 * lx(y), 3.4, 3); t.set('#8a4030', { l: T.blech, g: .6 }).box(0, -4.6, 0, 11, 3.4, 8); t.set(DARK, { g: .6 }).box(0, -3.4, 0, 8, .8, 10); t.set('#ff3b2e', { e: 1, p: .8 }); for (const x of [-1, 1]) t.ball(x * 6.4, -2.2, 0, .8, 12);
    t.pop(); this.add(t.geometry(), M.werk, ca - 60, cb, 2400); this.beacon = [m.clone()];
    // Unfall unten auf der Fahrbahn: deshalb geht es übers Seil weiter
    const w = new Kit(9000), q0 = P.hOf(P.B(133)); [[-1.6, 6, .5, 1], [1.7, 9, -.7, 0], [-.4, 15, 1.4, 1], [2, 21, .3, 0], [-2.2, 25, -.4, 1]].forEach(([x, z, a, big]) => w.group(x, 0, -z, () => { w.turn('y', a); big ? F.truck('#8a4a34', '#3a3f45')(w) : (w.set('#ffffff'), F.van(w)); })); w.light(0, 3, -12, '#ff7a20', 14, 26); w.light(0, 3, -24, '#ff7a20', 10, 22); this.add(w.finish(this.under, q0), M.werk, ca - 40, cb, 420);
    const fire = new Glow(); for (const [x, z, q] of [[-1, 9, 5], [1.5, 16, 7], [-2, 25, 5.5]]) { fire.disc([x, q * .4, -z], [q * .7, 0, 0], [0, q, 0], '#ff7a1e', .95, 16); fire.disc([x, q * .3, -z + .1], [q * .35, 0, 0], [0, q * .6, 0], '#ffd070', .9, 14); } this.fire = this.add(fire.finish(this.under, q0), M.glow, ca - 40, cb, 420, 6); this.under(q0 + 14, this.f); this.fireAt = [...this.f.p];
  }
  tower(s, H = 66, view = 2200) {
    const k = new Kit(9000), m = this.up(s); k.seg = 14; k.push(); k.m.multiply(m); const y0 = SEA - m.elements[13], O = { l: T.blech, uv: .07, g: .5 };
    for (const x of [-1, 1]) { const X = x * 10; k.set(ROT, O); k.box(X, (y0 - 6 - 3) / 2, 0, 4.6, -3 - y0 + 6, 5.6); k.box(X, H * .25 - 1, 0, 3.8, H * .5 + 4, 4.6); k.box(X, H * .75, 0, 3, H * .5, 3.8); k.box(X, H + .8, 0, 4, 1.8, 4.8); k.set('#a63420', O); for (const z of [-1, 1]) { k.box(X, H * .25, z * 2.34, 1.6, H * .5 - 4, .2); k.box(X, H * .75, z * 1.94, 1.2, H * .5 - 4, .2); } k.set(WARM, { e: .5 }).box(x * 8.05, H * .3, 0, .1, H * .4, .5); k.set('#ff3b2e', { e: 1, p: .8 }).ball(X, H + 2.6, 0, .8, 12); k.set(STEIN, { l: T.beton, uv: .06, g: .2 }).cyl(X, y0 + 2, 0, 8, 12, 'y', 20); for (const y of [6, 22, 40]) k.light(x * 6, y, 7, '#ff9a50', 6, 22); }
    k.set(ROT, O); for (const [y, h] of [[-5.6, 3], [19, 4], [H * .56, 3.4], [H * .78, 3], [H - 2, 3.4]]) { k.box(0, y, 0, 17, h, 3); k.set('#a63420', O); for (let i = -2; i <= 2; i++) k.box(i * 3, y, 1.55, 1.8, h - 1.2, .16); k.set(ROT, O); } for (const a of [-1, 1]) { k.beam([a * 8, y0 + 8, 0], [-a * 8, -8, 0], 1.2); }
    k.pop(); this.add(k.geometry(), M.werk, s - 6, s + 6, view);
  }
  // Hängebrücken: geschwungene Seile von Turm zu Turm, daran die Fahrbahn
  suspension() {
    const P = this.path, H = 66; this.L.towers.forEach((pair, n) => {
      const [a, b] = pair.map(q => P.B(q)), tail = n ? 150 : 250, y = s => s < a ? 3 + (H - 3) * clamp((s - a + tail) / tail) ** 1.7 : s > b ? 3 + (H - 3) * clamp((b + tail - s) / tail) ** 1.7 : 8 + (H - 8) * (Math.abs(s - (a + b) / 2) / ((b - a) / 2)) ** 2; for (const s of [a, b]) this.tower(s, H);
      const at = (s, x) => { const h = y(s), m = this.up(s, this.m1 ??= new THREE.Matrix4()).elements, X = x * (6.8 + 3.2 * h / H); return [m[12] + m[0] * X, m[13] + h, m[14] + m[2] * X]; };
      for (let q = a - tail; q < b + tail; q += 120) { const k = new Kit(4000), e = Math.min(q + 120, b + tail); k.seg = 90; for (const x of [-1, 1]) { let p = null; for (let s = q; s <= e + .1; s += 10) { const c = at(Math.min(s, e), x); if (p) k.set('#7d3527', { g: .6 }).beam(p, c, .55, 7); p = c; } for (let s = Math.ceil(q / 12) * 12; s < e; s += 12) { if (Math.abs(s - a) < 8 || Math.abs(s - b) < 8 || y(s) < 5 || (n && (s * 7) % 5 < 1)) continue; const c = at(s, x), d = this.world(s, x * 6.7, 0); k.set('#8d979e', { g: .7 }).beam(d, c, .13); if (s % 24 === 0) k.set('#fff0cf', { e: .9 }).ball(c[0], c[1] - .3, c[2], .26, 8); } } this.add(k.geometry(), M.werk, q, e, 1300); }
    });
    // Stützpfeiler auf den übrigen Stücken
    const free = s => !this.L.towers.some(([a, b]) => s > P.B(a) - 60 && s < P.B(b) + 60) && !(s > P.B(105) && s < P.B(122.5)) && !(s > P.B(130) && s < P.B(174)); for (let s = P.B(3); s < P.B(247.5); s += 88) if (free(s)) { const k = new Kit(900), m = this.up(s), y0 = SEA - m.elements[13] - 6; k.seg = 18; k.push(); k.m.multiply(m); k.set(STEIN, { l: T.beton, uv: .06, g: .25 }); for (const x of [-1, 1]) k.box(x * 5, (y0 - 4.2) / 2, 0, 2.6, -4.2 - y0, 3.4); k.box(0, -5.4, 0, 14.6, 2.4, 4); k.box(0, y0 * .55, 0, 9, 2, 2); k.pop(); this.add(k.geometry(), M.werk, s - 4, s + 4, 1100); }
  }
  bascule() { // Klappbrücke: zwei Paar Türme aus Stein, dazwischen gehen die Hälften auf
    const P = this.path; for (const [b, d] of [[this.L.basc[0], 1], [this.L.basc[1], -1]]) {
      const s = P.B(b), k = new Kit(9000), m = this.up(s), y0 = SEA - m.elements[13] - 5; k.seg = 12; k.push(); k.m.multiply(m);
      for (const x of [-1, 1]) { const X = x * 13; k.set(STEIN, { l: T.ziegel, uv: .07, g: .25 }).box(X, (y0 + 30) / 2, 0, 9, 30 - y0, 11); k.set('#b9ae9c', { l: T.beton, uv: .1, g: .3 }); for (const y of [-6, 9, 21, 30]) k.box(X, y, 0, 10, 1.2, 12); k.set('#2f5560', { l: T.welle, uv: .2, g: .6 }).push().move(X, 30.6, 0).turn('y', PI / 4).lathe([[7.4, 0], [0, 13]], 4).pop(); k.set('#ffce6a', { g: 1, e: .2 }).cyl(X, 44.6, 0, .14, 4, 'y', 8).ball(X, 46.6, 0, .5, 10);
        k.set('#ffc56e', { e: .72 }); for (const y of [3, 14, 25]) for (const z of [-2.6, 2.6]) { k.box(X - x * 4.52, y, z, .1, 3.4, 1.5); k.box(X + z * .8, y, 5.52, 1.5, 3.4, .1); } k.light(X - x * 8, 8, 4, WARM, 7, 24); k.light(X - x * 7, 20, 7, WARM, 5, 22);
        k.set(DARK, { g: .5 }).rbox(x * 5.4, 3.3, 6.2 * d, 1, 2.6, .5, .14, 2); k.set('#ff2a2a', { e: 1, p: 1, ph: x > 0 ? .5 : 0 }).cyl(x * 5.4, 3.9, 6.5 * d, .34, .14, 'z', 16); k.set('#ff2a2a', { e: 1, p: 1, ph: x > 0 ? 0 : .5 }).cyl(x * 5.4, 2.8, 6.5 * d, .34, .14, 'z', 16); }
      k.set(STEIN, { l: T.ziegel, uv: .07, g: .25 }).box(0, y0 / 2 - 5, 0, 18, -y0 - 10, 12); k.pop(); this.add(k.geometry(), M.werk, s - 8, s + 8, 1800);
    }
  }
  plaza() { // Mautstelle: der Start liegt noch an Land
    const s = -28, k = new Kit(9000), m = this.up(s); k.push(); k.m.multiply(m); k.set('#d8d2c6', { l: T.beton, uv: .12, g: .4 }); for (const x of [-1, 1]) for (const z of [-3, 3]) k.box(x * 5.6, 3, z, .7, 7, .7); k.set(ROT, { l: T.blech, uv: .1, g: .6 }).rbox(0, 7.2, 0, 19, 1.3, 10, .3, 2); k.set('#fff0cf', { e: .85 }); for (const x of [-2.3, 0, 2.3]) k.box(x, 6.5, 0, .5, .08, 7); k.box(0, 7.2, 5.02, 18, .12, .06);
    for (const x of [-1, 1]) { k.set('#e6dfd0', { g: .5 }).rbox(x * 6.4, 1.6, 0, 2.2, 3.4, 5, .2, 2); k.set('#ffd694', { e: .55 }).rbox(x * 5.28, 2, 0, .08, 1.3, 3.4, .03, 1); k.light(x * 3, 5.6, 0, '#ffe3b0', 6, 16); k.set('#ffffff', { l: T.warn, uv: .4 }).box(x * 4.4, .5, 3.6, .7, 1.1, .7); } k.pop(); this.add(k.geometry(), M.werk, s - 10, s + 10, 300);
    const two = new THREE.Mesh(letterGeo('2', .0038, [255, 108, 26], [205, 90, 84]), M.werk); two.matrixAutoUpdate = false; two.matrix.copy(m).multiply(new THREE.Matrix4().makeTranslation(0, 9.5, 2)); this.group.add(two); this.chunks.push({ mesh: two, a: s - 10, b: s + 10, view: 300 });
    this.arms = [-1, 1].map(x => { const a = new Kit(400); a.set('#ffc21a', { l: T.warn, uv: .4, g: .4, e: .15 }).rbox(-x * 1.95, 0, 0, 3.7, .2, .12, .05, 1); a.set('#ff2a2a', { e: 1, p: .8 }).cyl(-x * 3.7, .02, 0, .12, .16, 'z', 12); const q = new THREE.Mesh(a.geometry(), M.werk); q.matrixAutoUpdate = false; this.group.add(q); q.x = x; q.at = m.clone().multiply(new THREE.Matrix4().makeTranslation(x * 4.1, 1.05, -4.4)); return q; });
  }
  // Land an beiden Enden. dir 1: Anfang (Land hinter der Kante), -1: Ziel
  land(edge, dir) {
    const m = this.up(edge), road = d => d <= 0 ? 0 : this.path.at(edge - dir * d, this.g).p[1] - m.elements[13], n = 70, w = 62, len = 1020, P = [], TN = [], S = [], L = [], V = [], I = [], y0 = SEA - m.elements[13], v = new THREE.Vector3(), h = (x, d) => { const q = fbm(x * .013 + dir * 9, d * .013, 4) - .47, cliff = ss(d + q * 46, -9, 9), far = Math.abs(x), hill = ss(far + q * 50, 22, 210) * (26 + 230 * ss(far, 60, 460) * (.35 + fbm(x * .006 + 4, d * .006 + dir, 4))); return (y0 - 14) + (-1.15 + road(Math.min(d, 220)) + hill - y0 + 14) * cliff + (cliff > .03 && cliff < .97 ? (fbm(x * .08, d * .08, 3) - .45) * 13 : 0); };
    for (let i = 0; i <= n; i++) for (let j = 0; j <= w; j++) { const u = i / n, d = -34 + (len + 34) * u ** 1.75, a = (j / w * 2 - 1), x = Math.sign(a) * (Math.abs(a) ** 1.9 * 520 + Math.abs(a) * 10); P.push(x, h(x, d), dir * d); V.push(x * .03, d * .03); }
    for (let i = 0; i < n; i++) for (let j = 0; j < w; j++) { const q = i * (w + 1) + j; dir > 0 ? I.push(q, q + w + 1, q + 1, q + 1, q + w + 1, q + w + 2) : I.push(q, q + 1, q + w + 1, q + 1, q + w + 2, q + w + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2)); g.setIndex(I); g.computeVertexNormals(); const N = g.attributes.normal.array, mix = (a, b, f) => a.map((q, i) => q + (b[i] - q) * f);
    for (let i = 0; i < P.length; i += 3) { const flat = ss(N[i + 1], .72, .9), q = fbm(P[i] * .03, P[i + 2] * .03, 3); let c = mix([112, 98, 88], [140, 122, 104], q); c = mix(c, mix([84, 104, 52], [128, 122, 62], ss(q, .35, .62)), flat * ss(P[i + 1], y0 * .6, -4)); TN.push(...c, 0); S.push(20, T.fels * 17, 0, 0); L.push(0, 0, 0, 255); }
    for (const [k, a] of [['tone', TN], ['surf', S], ['lit', L]]) g.setAttribute(k, new THREE.BufferAttribute(new Uint8Array(a), 4, true)); const e = new THREE.Mesh(g, M.werk); e.matrixAutoUpdate = false; e.matrix.copy(m); e.frustumCulled = false; e.visible = false; this.group.add(e); this.chunks.push({ mesh: e, a: dir > 0 ? edge - 500 : edge, b: dir > 0 ? edge + 20 : edge + 2000, view: 1500 });
    // Bäume
    const t = new Kit(); t.set('#4c6c3a', { g: .15, l: T.fels, uv: .3 }); for (const [y, R, q] of [[1.2, 2.1, 3.6], [3.2, 1.6, 3.2], [5, 1.05, 3]]) t.push().move(0, y, 0).lathe([[R, 0], [0, q]], 7, false).pop(); t.set('#4a382c').cyl(0, .6, 0, .3, 1.6, 'y', 6); const pool = new Pool(t.geometry(), 420), X = new THREE.Matrix4(), r = rng(31 + dir); pool.begin();
    for (let i = 0; i < 5000 && pool.n < 420; i++) { const x = (r() * 2 - 1) * 240, d = 12 + r() ** 1.5 * (dir > 0 ? 200 : 800); if (Math.abs(x) < 11 || fbm(x * .02 + 3, d * .02, 3) < .44) continue; const y = h(x, d); if (Math.hypot(h(x + 3, d) - y, h(x, d + 3) - y) / 3 > .9) continue; const s = .9 + r() * 1.6, q = .75 + r() * .5; X.makeRotationY(r() * 6).scale(v.set(s, s * (1 + r() * .4), s)).setPosition(x, y - .4, dir * d); X.premultiply(m); pool.add(X, q * (r() < .25 ? 1.4 : 1), q, q * .9, 1); } pool.end(); pool.mesh.instanceMatrix.needsUpdate = true; pool.mesh.visible = false; this.group.add(pool.mesh); this.chunks.push({ mesh: pool.mesh, a: dir > 0 ? edge - 260 : edge, b: dir > 0 ? edge : edge + 2000, view: 900 });
  }
  sea() {
    const P = [], I = [], R = 34, A = 40; for (let i = 0; i <= R; i++) for (let j = 0; j < A; j++) { const q = 7000 * (i / R) ** 2.6, a = j / A * 2 * PI; P.push(Math.cos(a) * q, 0, Math.sin(a) * q); } for (let i = 0; i < R; i++) for (let j = 0; j < A; j++) { const a = i * A + j, b = i * A + (j + 1) % A; I.push(a, b, a + A, b, b + A, a + A); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I);
    this.water = new THREE.Mesh(g, M.meer); this.water.frustumCulled = false; this.group.add(this.water); this.sky = new THREE.Mesh(new THREE.SphereGeometry(6000, 32, 20), M.sturm); this.sky.frustumCulled = false; this.sky.renderOrder = -5; this.group.add(this.sky);
    // Blitze: verästelte Bänder
    const r = rng(19); this.bolts = [0, 1, 2].map(() => { const g = new Glow(), arm = (x, y, z, w, n) => { for (let i = 0; i < n; i++) { const X = x + (r() - .5) * 26, Y = y - 9 - r() * 12; g.band([x, y, z], [X, Y, z], [w, 0, 0], [w * .92, 0, 0], '#cfe2ff', 1, 1); if (n > 6 && r() < .4) arm(X, Y, z, w * .45, 4); x = X; y = Y; w *= .94; } }; arm(0, 190, 0, 1.5, 17); g.disc([0, 170, -1], [120, 0, 0], [0, 80, 0], '#88a8ff', .35, 20); const m = new THREE.Mesh(g.finish(), M.glowFrei); m.matrixAutoUpdate = false; m.frustumCulled = false; m.visible = false; m.renderOrder = 4; this.group.add(m); return m; });
  }
  ship() { // Frachter, für den die Klappbrücke aufgeht. Er fährt quer (entlang x) unter dem Sprung durch
    const k = new Kit(16000), r = rng(8); k.seg = 24; const n = 26, len = 190, half = 14; // Rumpf aus Spanten
    const wide = u => half * Math.min(1, (1 - Math.abs(u) ** 5)) * (u > .6 ? 1 - ((u - .6) / .4) ** 2 * .94 : 1); k.set('#22384a', { l: T.blech, uv: .05, g: .5 }); for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const a = i / n * 2 - 1, b = (i + 1) / n * 2 - 1, A = [a * len / 2, 0, s * wide(a)], B = [b * len / 2, 0, s * wide(b)]; for (const [y, h, c] of [[-3, 6, '#8c2f26'], [3, 15, '#22384a']]) { k.set(c, { l: T.blech, uv: .05, g: .5 }); s > 0 ? k.face([A[0], y, A[2]], [B[0] - A[0], 0, B[2] - A[2]], [0, h, 0], 1, 2) : k.face([B[0], y, B[2]], [A[0] - B[0], 0, A[2] - B[2]], [0, h, 0], 1, 2); } }
    k.set('#6d3a30', { l: T.blech, uv: .1 }).box(0, 17, 0, len * .86, 1, half * 1.9); const C = ['#c8452c', '#2f6f86', '#d8a52a', '#7a8f4a', '#d9d3c4', '#4a5a8a']; for (let x = -34; x < 74; x += 13.4) for (let z = -2; z <= 2; z++) { const q = 2 + (r() * 3 | 0); for (let y = 0; y < q; y++) k.set(C[r() * 6 | 0], { l: T.welle, uv: .16, g: .4 }).box(x, 20.2 + y * 5.1, z * 5.2, 12.6, 5, 5, y < q - 1 ? 'tu' : 'u'); }
    k.set('#e9e4d8', { l: T.blech, uv: .1, g: .5 }).box(-62, 33, 0, 17, 32, 24); k.box(-60, 51, 0, 13, 5, 30); k.set('#ffd88a', { e: .75 }); for (const y of [24, 30, 36, 42]) for (let z = -9; z <= 9; z += 3) k.box(-53.4, y, z, .2, 1.7, 1.8); k.box(-53.4, 51.6, 0, .2, 2, 27); k.set(ROT, { g: .5 }).cyl(-74, 53, 0, 3.6, 18, 'y', 20, 3); k.set('#f0ead8').cyl(-74, 58, 0, 3.5, 3, 'y', 20, 3.4); k.set('#c9d0d6', { g: .7 }).cyl(-60, 60, 0, .5, 18, 'y', 10); k.box(-60, 64, 0, .5, .5, 9); k.set('#ff3b2e', { e: 1, p: .7 }).ball(-60, 69.4, 0, .9, 12); k.set('#c9d0d6', { g: .7 }).cyl(84, 28, 0, .5, 22, 'y', 10); k.set('#ffffff', { e: 1 }).ball(84, 39.5, 0, .7, 10); for (const x of [-46, -10, 24, 60]) k.light(x, 48, 0, '#ffe0b0', 12, 44);
    const s = this.path.B(114.3), m = this.shipAt = this.up(s); m.elements[13] = SEA; this.boat = new THREE.Mesh(k.geometry(), M.werk); this.boat.matrixAutoUpdate = false; this.group.add(this.boat); this.chunks.push({ mesh: this.boat, a: s - 100, b: s + 100, view: 1500 });
  }
  islands() { // Felsinseln und Segelboote geben der Weite Tiefe
    const geo = seed => { const P = [], I = [], TN = [], S = [], L = [], V = [], R = 22, A = 34; for (let i = 0; i <= R; i++) for (let j = 0; j <= A; j++) { const q = i / R * 1.15, a = j / A * 2 * PI, x = Math.cos(a) * q, z = Math.sin(a) * q, d = q + (fbm(x * 2 + seed * 7 + 5, z * 2 + 5, 4) - .47) * .8, y = ss(d, .95, .35) * (.45 + fbm(x * 3 + seed, z * 3 + 9, 4) * .75) - .06; P.push(x, y, z); V.push(x * 6, z * 6); } for (let i = 0; i < R; i++) for (let j = 0; j < A; j++) { const q = i * (A + 1) + j; I.push(q, q + 1, q + A + 1, q + 1, q + A + 2, q + A + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2)); g.setIndex(I); g.computeVertexNormals(); const N = g.attributes.normal.array; let up = 0; for (let i = 1; i < N.length; i += 3) up += N[i]; if (up < 0) { g.setIndex(I.reverse()); g.computeVertexNormals(); } for (let i = 0; i < P.length; i += 3) { const f = ss(g.attributes.normal.array[i + 1], .62, .85) * ss(P[i + 1], .05, .16); TN.push(118 - 34 * f, 106 - 4 * f, 96 - 44 * f, 0); S.push(20, T.fels * 17, 0, 0); L.push(0, 0, 0, 255); } for (const [k, a] of [['tone', TN], ['surf', S], ['lit', L]]) g.setAttribute(k, new THREE.BufferAttribute(new Uint8Array(a), 4, true)); return g; };
    const G3 = [1, 2, 3].map(geo), r = rng(64); let i = 0; for (let s = 260; s < this.path.total - 200; s += 215, i++) { const side = i % 2 ? 1 : -1, x = side * (210 + r() * 420), q = 60 + r() * 120, m = this.up(s).multiply(new THREE.Matrix4().makeTranslation(x, 0, 0)); m.elements[13] = SEA; m.multiply(new THREE.Matrix4().makeRotationY(r() * 6)).multiply(new THREE.Matrix4().makeScale(q, q * (.7 + r() * .8), q)); const e = this.add(G3[i % 3], M.werk, s - q, s + q, 1700); e.matrix.copy(m); if (i === 3 || i === 15) this.light(m, s); }
  }
  light(m, s) { // Leuchtturm mit kreisendem Strahl
    const k = new Kit(2000), x = m.elements[12], y = SEA + Math.hypot(m.elements[4], m.elements[5], m.elements[6]) * .62, z = m.elements[14]; k.push().move(x, y - 14, z); for (let i = 0; i < 6; i++) k.set(i % 2 ? '#c8452c' : '#f0ead8', { g: .4 }).cyl(0, i * 6.4 + 3.2, 0, 4.4 - i * .4, 6.4, 'y', 20, 4 - i * .4, false); k.set(DARK, { g: .6 }).cyl(0, 38.8, 0, 3.4, .8, 'y', 20); k.set('#fff2c8', { e: 1 }).cyl(0, 41, 0, 1.5, 3.6, 'y', 16); k.set('#c8452c', { g: .5 }).cyl(0, 44, 0, 2.4, 2.4, 'y', 20, .2); k.pop(); this.add(k.geometry(), M.werk, s - 60, s + 60, 1700);
    const g = new Glow(); for (const q of [-1, 1]) for (const w of [[0, 1, 0], [0, 0, 1]]) g.band([0, 0, 0], [q * 260, -10, 0], w.map(v => v * 1.5), w.map(v => v * 24), '#fff0c0', .5, 0); const e = this.add(g.finish(), M.glowFrei, s - 60, s + 60, 1500, 5); (this.rays ??= []).push([e, [x, y - 14 + 41, z]]);
  }
  life() { // Möwen und Segelboote
    const g = new Kit(300); g.set('#f4f0e8', { g: .2 }).hull(0, 0, 0, [[.02, .5, -.07], [.13, .42, 0], [.02, .5, .08]], 2, 10); for (const s of [-1, 1]) { g.face([0, .05, .2], [s * .7, .34, 0], [0, 0, -.42 * s], 1, 1); g.face([s * .7, .39, .16], [s * .8, -.12, .16], [0, 0, -.3 * s], 1, 1); g.face([0, .04, s > 0 ? .2 : -.22], [s * .7, .34, 0], [0, 0, .42 * (s > 0 ? -1 : 1) * -1], 1, 1); } this.gulls = new Pool(g.geometry(), 26, this.zwei ??= (() => { const m = M.werk.clone(); m.uniforms = M.werk.uniforms; m.side = THREE.DoubleSide; return m; })()); this.group.add(this.gulls.mesh);
    const b = new Kit(400); b.set('#f2ece0', { g: .5 }).hull(0, 0, 0, [[1, 3.6, -.6], [1.5, 4.4, .9]], 2.4, 14); b.set('#7a5238').box(0, .95, 0, 2, .1, 6); b.set('#c9d0d6').cyl(0, 6.4, .3, .1, 11, 'y', 6); b.set('#fff6e4', { e: .08 }); for (const s of [1, -1]) { b.room(6, 6); for (const [p, q, t] of [[[0, 1.6, .5], [0, 1.6, 4.4], [0, 11.6, .5]], [[0, 1.6, 0], [0, 10.4, 0], [0, 1.6, -3.8]]]) { const i = [p, q, t].map(c => b.v(...c, s, 0, 0, 0, 0)); s > 0 ? b.tri(i[0], i[2], i[1]) : b.tri(i[0], i[1], i[2]); } } this.sails = new Pool(b.geometry(), 22); this.group.add(this.sails.mesh); const r = rng(12); this.boats = Array.from({ length: 22 }, (_, i) => { const s = 120 + i * 92, m = this.up(s).multiply(new THREE.Matrix4().makeTranslation((i % 2 ? 1 : -1) * (60 + r() * 260), 0, 0)); m.elements[13] = SEA; return { s, m: m.multiply(new THREE.Matrix4().makeRotationY(r() * 6)).multiply(new THREE.Matrix4().makeScale(1.6, 1.6, 1.6)), v: 1.5 + r() * 2, p: r() * 6 }; });
  }

  // Jedes Bild. hit: Funken und Ton für fallende Platten und Blitze
  update(g, dt, s, beat, cam, still) {
    const wide = 1 + 1.6 * ss(beat, 146, 150) * ss(beat, 158, 154), lo = s - 150 * (beat > 146 && beat < 157 ? 4 : 1); for (const c of this.chunks) c.mesh.visible = c.b > lo && c.a < s + c.view * wide;
    this.water.position.set(cam.x, SEA, cam.z); this.sky.position.copy(cam);
    // Licht nach Schlägen
    const K = this.L.looks; let i = 1; while (i < K.length - 1 && beat > K[i][0]) i++; this.sun ??= (() => { const { t } = this.path.at(this.path.B(254), newFrame()), a = Math.atan2(-t[0], -t[2]) - .06; return new THREE.Vector3(-Math.sin(a), .115, -Math.cos(a)).normalize(); })(); setLook(K[i - 1][1], K[i][1], clamp((beat - K[i - 1][0]) / (K[i][0] - K[i - 1][0])), 0, this.sun);
    // Blitze
    const L = this.L.blitz; let n = -1; while (n < L.length - 1 && beat >= L[n + 1]) n++; const age = n < 0 ? 9 : (beat - L[n]) * BEAT, F1 = age < 1.2 && beat < 240 ? Math.exp(-age * 5.5) * (.6 + .4 * Math.cos(age * 46)) : 0;
    if (n !== this.bolt) { this.bolt = n; if (age < .3) { const side = n % 2 ? 1 : -1, x = side * (90 + (n * 53) % 110), q = this.up(Math.min(this.path.total, s + 300)).multiply(this.m2 ??= new THREE.Matrix4()); q.multiply(new THREE.Matrix4().makeTranslation(x, 0, 0)); this.bolts.forEach((b, j) => { b.on = j === n % 3; if (b.on) { q.elements[13] = Math.max(-20, cam.y - 90); b.matrix.copy(q); b.matrixWorldNeedsUpdate = true; } }); U.uBlitzD.value.set(q.elements[12] - cam.x, 120, q.elements[14] - cam.z).normalize(); g.sound.sfx('donner', Math.abs(x) < 130 ? 1 : .7); if (!still) g.shake = Math.max(g.shake, .22); } }
    U.uBlitz.value = still ? F1 * .15 : F1; this.bolts.forEach(b => { b.visible = !!b.on && age < .34; }); U.uSky.value.x += F1 * .30 * (still ? .2 : 1); U.uSky.value.y += F1 * .38 * (still ? .2 : 1); U.uSky.value.z += F1 * .56 * (still ? .2 : 1);
    // Schranke an der Mautstelle
    const up = smooth((g.t - this.path.t0 + .4) / .7), A = this.m3 ??= new THREE.Matrix4(); for (const a of this.arms) { a.visible = s < 60; a.matrix.copy(a.at).multiply(A.makeRotationZ(-a.x * up * 1.35)); a.matrixWorldNeedsUpdate = true; }
    // Frachter fährt quer
    if (this.boat.visible) { this.boat.matrix.copy(this.shipAt).multiply(A.makeTranslation(62 + (beat - 114.3) * 2.4, Math.sin(g.time * .6) * .5, 0)); this.boat.matrixWorldNeedsUpdate = true; }
    for (const [m, p] of this.rays || []) if (m.visible) { m.matrix.makeRotationY(g.time * .8).setPosition(...p); m.matrixWorldNeedsUpdate = true; }
    if (this.fire.visible) { if (Math.random() < dt * 14 && beat > 120 && beat < 140) g.flare(this.fireAt, .8); }
    // Platten brechen kurz vor dem Roboter weg
    const S = this.slabP; S.begin(); for (const q of this.slabs) { const d = q.s - s; if (d < -30 || d > 300) continue; const t = (g.t - (q.gap.beat * BEAT - 1.55 + q.off)); if (t > 2.6) continue; const f = Math.max(0, t); if (t > 0 && !q.down) { q.down = true; if (q.gap.fell !== true) { q.gap.fell = true; g.sound.sfx('bruch'); g.shake = Math.max(g.shake, .5); } } if (t < 0) q.down = q.gap.fell = false; const { p, t: T1, u, r } = this.path.at(q.s, this.f), M1 = this.m4 ??= new THREE.Matrix4(); M1.set(r[0], u[0], -T1[0], p[0] + r[0] * q.x, r[1], u[1], -T1[1], p[1] + r[1] * q.x - 13 * f * f, r[2], u[2], -T1[2], p[2] + r[2] * q.x, 0, 0, 0, 1); if (f) M1.multiply(A.makeRotationX(q.r[0] * f * 3)).multiply(A.makeRotationZ(q.r[1] * f * 4)); M1.multiply(A.makeScale(1, 1, q.k)); S.add(M1, 1, 1, 1, 1); } S.end();
    // Möwen fliegen ein Stück mit, Boote schaukeln
    const H = this.gulls; H.begin(); if (beat < 130 || beat > 246) for (let j = 0; j < 22; j++) { const q = this.up(s + 26 + (j * 37) % 170 + Math.sin(g.time * .3 + j) * 9, this.m5 ??= new THREE.Matrix4()); q.multiply(A.makeTranslation((j % 2 ? 1 : -1) * (12 + (j * 13) % 34) + Math.sin(g.time * .5 + j * 2) * 5, 5 + (j * 7) % 17 + Math.sin(g.time * .8 + j) * 2, 0)).multiply(A.makeRotationZ(Math.sin(g.time * .7 + j) * .3)); q.multiply(A.makeScale(1.5, 1.5 * Math.sin(g.time * (7 + j % 3) + j * 1.7), 1.5)); H.add(q); } H.end();
    const Y = this.sails; Y.begin(); for (const b of this.boats) { if (b.s < s - 160 || b.s > s + 900) continue; const q = this.m6 ??= new THREE.Matrix4(); q.copy(b.m).multiply(A.makeTranslation(0, 0, -g.time * b.v % 90)).multiply(A.makeRotationZ(.12 + Math.sin(g.time * 1.1 + b.p) * .07)); Y.add(q); } Y.end();
  }
}
export { spot, LANE };
