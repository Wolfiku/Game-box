// ── Der Staudamm: Stausee, Mauer, Kraftwerk, Dammbruch, Schlucht, Stollen, Flut, Tor ─
// Die Strecke läuft immer in Richtung -z. Das Gelände ist darum eine einzige Höhenkarte: u = Abstand von der
// Strecke, d = -z. Alles Senkrechte (Mauer, Stollenmund, Fluttor) steht als eigener Körper davor.
import { THREE, M, U, TEX as T, rng } from './gl.js';
import { Kit, Glow, Pool } from './kit.js';
import { newFrame, curve, smooth, clamp, BEAT } from './path.js';
import { LANE, crawler, saw, drone, blades, nut, pool } from './things.js';
import * as F from './fahrzeuge.js';
import { letterGeo } from './fx.js';
import { setLook } from './look.js';
import { Open, ss, vn, fbm, sheet, paint, pine } from './offen.js';

const PI = Math.PI, BETON = '#b3aa9b', STEEL = '#69737b', DARK = '#23282e', ROOF = '#c8552c', WARM = '#ffcf8e', HOLZ = '#8a6242', ALARM = '#ff3020', TUBE = 12.3, SEE = -2.1;
const lerp3 = (a, b, f) => a.map((q, i) => q + (b[i] - q) * f);
const DREH = new THREE.Matrix4(), GR = new THREE.Vector3();
// Turmdach: Pyramide mit vier Seiten und Boden. w halbe Breite, h Höhe
const dach = (k, w, h) => { const l = Math.hypot(w, h), ny = w / l, no = h / l; for (const [x, z] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { k.room(3, 3); const q = [[-1, 0], [1, 0], [0, h]].map(([a, y]) => { const f = y ? 0 : w; return k.v(x * f + z * a * f, y, z * f - x * a * f, x * no, ny, z * no, a * w * .2, y * .24); }); k.tri(q[0], q[1], q[2]); } k.set('#6d4a35', { g: .1 }).box(0, -.15, 0, w * 2, .3, w * 2); };
const FALLZEIT = 1.5; // so lange vor dem Roboter schlägt ein Felsbrocken auf

// ── Hindernisse und Muttern ───────────────────────────────────────────────────
const floss = k => { // 6 m Floß aus Stämmen
  const r = rng(3); for (let i = 0; i < 6; i++) { const x = (i - 2.5) * .37; k.set(['#9a7048', '#7f5836', '#a87d54'][i % 3], { l: T.fels, uv: .3, g: .2 }).cyl(x, .1, -3 + (r() - .5) * .2, .195, 5.7, 'z', 9); k.set('#d9b586', { g: .1 }).cyl(x, .1, -.16, .16, .06, 'z', 9); }
  k.set('#5d4028', { g: .2 }); for (const z of [-1, -5]) k.rbox(0, .27, z, 2.24, .1, .34, .04, 1); k.set('#d8c8a0', { g: .1 }); for (const x of [-.95, .95]) for (const z of [-1, -5]) k.rbox(x, .28, z, .16, .16, .46, .05, 1);
};
const kante = k => { k.set(F.YELLOW, { e: .8 }).rbox(0, .3, -.1, 2.2, .1, .14, .04, 1); }; // vorderer Rand: gelb heißt springen
const stamm = k => { k.set('#7d5638', { l: T.fels, uv: .22, g: .15 }).cyl(0, 0, 0, .5, 7, 'x', 16); k.set('#d9b586', { g: .1 }); for (const s of [-1, 1]) k.cyl(s * 3.5, 0, 0, .43, .06, 'x', 16); k.set(F.YELLOW, { e: .62 }); for (const x of [-2.9, -1.15, 1.15, 2.9]) k.cyl(x, 0, 0, .535, .2, 'x', 16); k.set('#6a4830', { g: .1 }); for (const [x, a] of [[-2, 1], [.3, 3.4], [2.1, 5]]) k.beam([x, 0, 0], [x + .2, Math.cos(a) * .78, Math.sin(a) * .78], .15); };
const brocken = (fein = 3) => { const g = new THREE.IcosahedronGeometry(1.32, fein), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = [p.getX(i), p.getY(i), p.getZ(i)], n = 1 + (fbm(v[0] * 1.1 + 9, v[1] * 1.1 + v[2] * 1.7 + 5, 3) - .47) * .8; p.setXYZ(i, v[0] * n, v[1] * n * .92 + 1.05, v[2] * n); } g.computeVertexNormals(); return paint(g, (x, y, z) => { const q = .8 + fbm(x + 3, y + z, 3) * .55; return [132 * q, 112 * q, 100 * q]; }); };

export class Treibgut {
  constructor(scene, path, data) {
    const glow = M.glow.clone(); glow.uniforms = M.glow.uniforms; glow.polygonOffset = true; glow.polygonOffsetFactor = -8; glow.polygonOffsetUnits = -400;
    this.path = path; this.data = data; this.f = newFrame(); this.group = new THREE.Group(); scene.add(this.group); const model = (fn, max) => { const k = new Kit(3000); fn(k); return new Pool(k.geometry(), max); }, shine = (g, max = 16) => new Pool(g, max, glow);
    const ziel = new Glow(); ziel.disc([0, .05, 0], [1.5, 0, 0], [0, 0, 1.9], F.RED, .5, 20); for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI, b = a + .36, c = q => [Math.cos(q) * 1.35, .06, Math.sin(q) * 1.7]; ziel.band(c(a), c(b), [Math.cos(a) * .16, 0, Math.sin(a) * .2], [Math.cos(b) * .16, 0, Math.sin(b) * .2], F.RED, 1, 1); }
    const spur = new Glow(); spur.band([0, 1, 0], [0, 1.2, 1], [.9, 0, 0], [.5, 0, 0], '#ff7040', .55, 0);
    this.pools = {
      dark: new Pool(F.shade(), 24, M.dunkel), J: model(F.fence(6.9), 8), R: model(F.board(6.9), 8), x: model(F.sign, 18), c: model(crawler, 4), saw: model(saw, 8), d: model(drone, 4), blade: model(blades, 8), nut: model(nut, 90), b: model(stamm, 4), o: new Pool(brocken(), 10), f: model(floss, 80), fk: model(kante, 12),
      gJ: shine(pool(F.YELLOW, 8)), gj: shine(pool(F.YELLOW, 2.3)), gd: shine(pool(F.CYAN, 2.3)), gR: shine(pool(F.CYAN, 8)), gx: shine(pool(F.RED, 2.6), 24), ziel: shine(ziel.finish(), 10)
    };
    for (const p of Object.values(this.pools)) this.group.add(p.mesh); this.t = new THREE.Matrix4(); this.a = new THREE.Matrix4(); this.b = new THREE.Matrix4();
  }
  place(s, x, y, m = new THREE.Matrix4()) { const { p, t, u, r } = this.path.at(s, this.f); return m.set(r[0], u[0], -t[0], p[0] + r[0] * x + u[0] * y, r[1], u[1], -t[1], p[1] + r[1] * x + u[1] * y, r[2], u[2], -t[2], p[2] + r[2] * x + u[2] * y, 0, 0, 0, 1); }
  update(s, time, beat, show = true) {
    const P = this.pools, X = this.t, A = this.a, B = this.b, sin = Math.sin, now = beat * BEAT; for (const p of Object.values(P)) p.begin();
    const dark = (m, w, l) => { B.copy(m).multiply(A.makeScale(w, 1, l)); P.dark.add(B); };
    if (show) {
      for (const d of this.data.decks) { // Flöße: aus Stücken, die einzeln schaukeln
        const e = d.s - s; if (e < -d.len - 14 || e > 300) continue; const n = Math.max(1, Math.round(d.len / 6)), l = d.len / n; for (let i = 0; i < n; i++) { const q = d.s + i * l; if (q < s - 14 || q > s + 300) continue; const w = q * .16 - time * 3.1 + d.lane; this.place(q, d.x, sin(w) * .05, X).multiply(A.makeRotationZ(sin(w * .7 + d.lane) * .025)); if (!i) P.fk.add(X); P.f.add(X.multiply(A.makeScale(1, 1, l / 6))); }
        P.gj.add(this.place(d.s, d.x, .3, X), 1, 1, 1, clamp((e + 14) / 14) * .8);
      }
      for (const o of this.data.obstacles) {
        const d = o.s - s; if (d < -18 || d > 290 || o.gone) continue; const k = clamp((d + 14) / 14); this.place(o.s, o.x, 0, X);
        if (o.type === 'c') { X.multiply(A.makeTranslation(0, Math.abs(sin(time * 13 + o.s0)) * .07, 0)); P.c.add(X); for (const x of [-1, 1]) { B.copy(X).multiply(A.makeTranslation(x * .72, .4, .5)).multiply(A.makeRotationZ(time * 16 * x)); P.saw.add(B); } P.gj.add(o.m ??= this.place(o.s, o.x, 0), 1, 1, 1, k); }
        else if (o.type === 'd') { P.gd.add(X, 1, 1, 1, k); X.multiply(A.makeTranslation(sin(time * 2.4 + o.s0) * .12, 1.95 + sin(time * 4 + o.s0) * .07, 0)); P.d.add(X); for (const x of [-1, 1]) { B.copy(X).multiply(A.makeTranslation(x * .82, .38, 0)).multiply(A.makeRotationY(time * 40 * x)); P.blade.add(B); } }
        else if (o.type === 'o') { const t = now - (o.T - FALLZEIT), y = t < 0 ? 38 * t * t + 5 * -t : Math.max(0, sin(Math.min(1, t * 4.5) * PI) * .5); P.ziel.add(X, 1, 1, 1, k * (.75 + .35 * sin(time * 14))); if (t > -1.1) { if (t > 0) dark(X, 1.15, 1.8); X.multiply(A.makeTranslation(0, y, 0)).multiply(A.makeRotationY(o.s0)).multiply(A.makeRotationX(Math.min(0, t) * 5)); P.o.add(X); } }
        else if (o.type === 'b') { P.gJ.add(X, 1, 1, 1, k); dark(X, 3.4, 1.1); X.multiply(A.makeTranslation(0, .5 + Math.abs(sin(time * 9 + o.s0)) * .07, 0)).multiply(A.makeRotationX(-(o.s0 - o.s) / .5)); P.b.add(X); }
        else if (o.type === 'x') { dark(X, 1, 1.4); P.x.add(X); P.gx.add(X, 1, 1, 1, k); }
        else { const n = o.type.toUpperCase(); P[n].add(X); P['g' + n].add(X, 1, 1, 1, k); }
      }
      for (const n of this.data.nuts) { const d = n.s - s; if (n.got || d < -8 || d > 190) continue; this.place(n.s, n.x, n.y, X).multiply(A.makeRotationY(time * 3.2 + n.s0 * .11)); P.nut.add(X); }
    }
    for (const p of Object.values(P)) p.end();
  }
}

// Gischtwolken: Ringspeicher aus weichen Flecken
export class Gischt {
  constructor(group, max = 120) {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.setIndex(q.index); g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); const at = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.p = at('ip', 4); this.a = at('ia', 3); g.instanceCount = max; this.L = Array.from({ length: max }, () => ({ life: 0 })); this.i = 0; this.mesh = new THREE.Mesh(g, M.gischt); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; group.add(this.mesh);
  }
  add(p, v, size, grow, life, alpha, g = 9) { const o = this.L[this.i = (this.i + 1) % this.L.length]; o.p = [...p]; o.v = v; o.size = size; o.grow = grow; o.life = o.full = life; o.alpha = alpha; o.g = g; o.r = Math.random() * 6.3; o.z = Math.random(); o.w = Math.random() - .5; }
  update(dt) { this.L.forEach((o, i) => { if (o.life <= 0) { this.p.array[i * 4 + 3] = 0; this.a.array[i * 3] = 0; return; } o.life -= dt; const f = 1 - Math.max(0, o.life) / o.full; for (let k = 0; k < 3; k++) o.p[k] += o.v[k] * dt; o.v[1] -= o.g * dt; const q = 1 - .8 * dt; o.v[0] *= q; o.v[2] *= q; o.r += o.w * dt; this.p.array.set([...o.p, o.size + o.grow * f], i * 4); this.a.array.set([o.alpha * Math.min(1, f * 9) * (1 - f), o.r, o.z], i * 3); }); this.p.needsUpdate = this.a.needsUpdate = true; }
  clear() { for (const o of this.L) o.life = 0; }
}

// ── Welt ──────────────────────────────────────────────────────────────────────
export class Dam extends Open {
  constructor(scene, path, data) {
    super(scene, path, data); const L = this.L, B = b => path.B(b);
    // z → Seitenversatz, Höhe und Weg der Strecke
    this.tab = []; for (let s = path.sMin; s <= path.sMax; s += 3) { const { p } = path.at(s, this.f); this.tab.push([-p[2], p[0], p[1], s]); }
    this.sGate = B(250.2); this.dGate = this.von(this.sGate)[0]; this.d0 = this.von(B(L.stollen[0]))[0]; this.d1 = this.von(B(L.stollen[1]))[0]; this.crest = 604; this.foot = this.von(B(L.foot))[0];
    this.h0 = path.hOf(B(L.stollen[0])); this.h1 = path.hOf(B(L.stollen[1])); this.hall = (h, f) => path.hall(h, f); this.loch = [B(35.5), B(51)]; // Bruchstelle in der Mauer
    const a = this.d0, b = this.d1, g = this.dGate, K = (...k) => k;
    this.K = {
      floor: K([-900, -70], [this.crest + 6, -70], [this.crest + 34, -705], [a, -706], [b, -707], [b + 12, -750], [3560, -750], [3650, -740], [g - 8, -740], [g + 6, -712]),
      wide: K([-900, 230], [300, 190], [this.crest, 215], [this.crest + 34, 118], [1280, 96], [1470, 30], [1560, 21], [a - 40, 22], [a, 26], [b, 46], [b + 60, 118], [3420, 112], [3600, 32], [3900, 25], [4300, 32], [g - 20, 40], [g + 30, 60], [g + 260, 130], [9000, 150]),
      run: K([-900, 170], [560, 110], [this.crest + 34, 190], [1280, 170], [1470, 46], [a, 36], [b, 60], [3420, 80], [3600, 62], [g - 20, 62], [g + 200, 260], [9000, 300]),
      rise: K([-900, 120], [this.crest, 118], [this.crest + 34, 742], [1250, 610], [1470, 215], [a, 190], [b, 215], [3420, 165], [3600, 135], [g - 20, 128], [g + 60, 90], [g + 300, 46], [9000, 60]),
      far: K([-900, 330], [this.crest, 260], [this.crest + 34, 190], [1470, 260], [b, 320], [3600, 250], [g, 250], [9000, 380])
    };
  }
  von(s) { const { p } = this.path.at(s, this.f); return [-p[2], p[0], p[1]]; }
  bei(d) { const t = this.tab; let a = 0, b = t.length - 1; if (d <= t[0][0]) return t[0]; if (d >= t[b][0]) return t[b]; while (b - a > 1) { const m = a + b >> 1; t[m][0] <= d ? a = m : b = m; } const f = (d - t[a][0]) / (t[b][0] - t[a][0]); return t[a].map((v, i) => v + (t[b][i] - v) * f); }
  // Höhe des Geländes
  hoehe(u, d, y0 = this.bei(d)[2]) {
    const K = this.K, w = curve(K.wide, d), run = curve(K.run, d), a = Math.abs(u), side = u < 0 ? 40 : 0, narrow = ss(w, 90, 30), g = this.dGate;
    const n = fbm(u * .011 + side, d * .011, 4) - .47, e = a + n * (70 - 34 * narrow) * ss(a, 8, 40), wall = ss(e, w, w + run), floor = curve(K.floor, d); let y = floor + curve(K.rise, d) * (wall * .86 + .14 * ss(e, w + run * .7, w + run * 2.4));
    y += curve(K.far, d) * ss(e, w + run * .8, 820) * (.35 + fbm(u * .004 + side, d * .004 + 3, 4)); const m = wall * (1 - wall) * 4; y += (fbm(u * .06 + 7, d * .06, 3) - .45) * (3 + 26 * m) * ss(a, 7, 26); if (narrow) y += (vn(u * .05 + side, d * .021 + y * .03) - .5) * 22 * m * narrow;
    if (d > this.crest + 30 && d < 1500) y += 6 * ss(a + n * 30, 25, 41) * (1 - ss(d, 1360, 1470)); // Ufer im Kraftwerkstal
    const berg = ss(d, this.d0 + 1, this.d0 + 10) * ss(d, this.d1 + 1, this.d1 - 8); if (berg) y = y + (Math.max(y, -500 + (fbm(u * .012, d * .012, 4) - .4) * 70) - y) * berg;
    if (d > g - 5) { const f = ss(d, g - 5, g + 3); y = y + (y0 - 1.3 + ss(e, 16, 420) * (18 + 60 * fbm(u * .008 + 2, d * .008, 3)) + ss(e, 300, 820) * 260 * (.3 + fbm(u * .005 + side, d * .005, 4)) - y) * f; }
    return y;
  }
  at(u, d) { const q = this.bei(d); return [q[1] + u, this.hoehe(u, d, q[2]), -d]; }
  // Baukasten auf dem Boden: x quer, z entlang -Fahrtrichtung, y ab Höhe y
  spot(k, u, d, y, rot, fn) { const q = this.bei(d); k.push().move(q[1] + u, y ?? this.hoehe(u, d) - .5, -d).turn('y', rot); fn(k); k.pop(); }
  // Stück, das immer dann sichtbar ist, wenn die Kamera zwischen den Schlägen b0 und b1 ist
  show(geo, mat, b0, b1, order = 0) { const m = this.add(geo, mat, 0, 0, 0, order), c = this.chunks.at(-1); c.b0 = b0; c.b1 = b1; m.visible = false; return m; }

  *build() {
    const P = this.path, B = b => P.B(b), L = this.L; let n = 0;
    for (const [a, b] of this.spans()) for (let q = a; q < b - .1; q += 72) { const e = Math.min(b, q + 72); this.road(q, e); this.deck(q, e); if (++n % 6 === 0) yield n / 160; }
    yield* this.land(); yield .62; this.lake(); this.wall(); yield .7; this.crestWorks(); this.start(); yield .75; this.power(); yield .8; this.gorge(); yield* this.tube(); yield .86; this.flood(); this.town(); yield .92; this.forest(); this.gate(); yield .95; this.edges(); this.trees(); this.village(); this.dome(); this.bricks(); this.spray = new Gischt(this.group); yield 1;
  }

  // Was an und unter der Fahrbahn hängt, je Abschnitt
  deck(q0, q1) {
    const P = this.path, L = this.L, B = b => P.B(b), k = new Kit(6000), g = new Glow(), len = q1 - q0, z = -len / 2, mid = (q0 + q1) / 2; k.seg = 12; const every = (step, fn, off = 0) => { for (let q = Math.ceil((q0 - off) / step) * step + off; q < q1 - .3; q += step) fn(-(q - q0), Math.round((q - off) / step), q); };
    const rand = (color, e = .8, p = .5) => every(8, (q, i) => { for (const x of [-1, 1]) { k.set(DARK, { g: .6 }).box(x * 3.7, .16, q, .16, .7, .2); k.set(color, { e, p, ph: i / 8 }).box(x * 3.7, .6, q, .2, .2, .5); } });
    const lamp = (x, q, c = WARM) => { const X = x * 5.4; k.set(DARK, { g: .6 }).box(X, 3.2, q, .18, 6.4, .18); k.beam([X, 6.3, q], [X - x * 1.9, 6.8, q], .14); k.set('#fff2d8', { e: 1 }).box(X - x * 1.9, 6.7, q, .9, .12, .34); k.light(X - x * 1.9, 6.2, q, c, 5, 16); g.disc([X - x * 1.9, 6.6, q + .1], [1, 0, 0], [0, 1, 0], c, .5); g.band([X - x * 1.9, 6.6, q], [X - x * 2.3, .1, q], [.3, 0, 0], [2.6, 0, 0], c, .16, 0); };
    let view = 420;
    if (mid < B(28.4)) { // Steg über dem Stausee
      k.set(HOLZ, { l: T.fels, uv: .16, g: .3 }); every(1.2, (q, i) => { const c = .82 + (i * 7919 % 10) / 28; k.set('#' + [138, 98, 66].map(v => Math.min(255, v * c | 0).toString(16).padStart(2, '0')).join(''), { l: T.fels, uv: .12, g: .3 }); for (const x of [-1, 1]) k.box(x * 4.7, -.12, q - .5, 2.4, .2, 1.06, 'u'); });
      every(8, (q, i) => { k.set('#5b4330', { l: T.fels, uv: .2, g: .15 }); for (const x of [-1, 1]) { k.cyl(x * 5.5, -4.4, q, .32, 11.2, 'y', 10); k.cyl(x * 2.6, -5, q, .3, 9, 'y', 8); k.set(ROOF, { g: .3 }).cyl(x * 5.5, 1.3, q, .36, .24, 'y', 10); k.set('#d8c8a0', { g: .1 }).beam([x * 5.5, .95, q], [x * 5.5, .6, q - 4], .1, 6).beam([x * 5.5, .6, q - 4], [x * 5.5, .95, q - 8], .1, 6); k.set('#5b4330', { l: T.fels, uv: .2, g: .15 }); } k.box(0, -.8, q, 11.4, .4, .36); }); every(32, (q, i) => lamp(i % 2 ? 1 : -1, q, '#ffc27a'), 12);
    } else if (mid < B(65.5)) { // Bahn auf der Mauer: y zeigt hier von der Wand weg
      view = 700; k.set('#d9d1c2', { l: T.beton, uv: .1, g: .25 }); for (const x of [-1, 1]) k.box(x * 4.3, -.5, z, 1.7, 1.5, len, 'fbu'); k.set(DARK, { g: .5 }).box(0, -1.1, z, 7.4, 1.2, len, 'fbu'); k.set('#8fe9ff', { e: .5 }); for (const x of [-1, 1]) k.box(x * 5.17, .1, z, .05, .1, len, 'fb'); rand('#ffb45a');
      every(3, q => { k.set('#8a949b', { g: .8 }); for (const x of [-1, 1]) k.box(x * 7.4, -.6, q, 1.5, .12, .16); }); k.set('#8a949b', { g: .8 }); for (const x of [-1, 1]) for (const d of [6.7, 8.1]) k.box(x * d, -.6, z, .12, .2, len, 'fb');
      every(20, (q, i) => { const big = i % 5 === 0; k.set(big ? '#f6f2e8' : '#e8c06a', { g: .2, e: .06 }).box(-10.4 - (big ? .9 : 0), -1.2, q, big ? 3.4 : 1.6, .7, big ? 1.1 : .5); }); // Pegel
      every(56, (q, i) => { if (q < -len + 4) return; k.set(STEEL, { l: T.blech, uv: .15, g: .6 }); for (const x of [-1, 1]) { k.box(x * 7.6, 4.2, q, .5, 10.6, .7); k.beam([x * 7.6, 6.6, q], [x * 5, 9.4, q], .3); } k.box(0, 9.5, q, 15.7, .6, .8); k.set('#fff0cf', { e: .95 }).box(0, 9.12, q, 6, .16, .4); k.light(0, 8, q, '#ffdca0', 5, 20); g.band([0, 9, q], [0, .2, q], [2.6, 0, 0], [5, 0, 0], '#ffd9a0', .1, 0); });
      every(56, (q, i) => { for (const x of [-1, 1]) { k.set(STEEL, { l: T.riffel, uv: .3, g: .5 }).box(x * 11.4, 0, q, 5.4, 1, .3); k.set('#ffb765', { e: .75 }).rbox(x * 10.6, -1.02, q - 5, 2, .3, 3.2, .1, 1); k.light(x * 10.6, .6, q - 5, WARM, 4, 11); } }, 28);
    } else if (mid < B(L.stollen[0]) + 6) { // Stahlsteg im Kraftwerkstal und in der Schlucht
      const enge = mid > B(L.bruch + 3); k.set('#7c8084', { l: T.beton, uv: .14, g: .45 }); for (const x of [-1, 1]) k.box(x * 4.7, -.16, z, 2.4, .5, len, 'fbu'); k.set(ROOF, { l: T.blech, uv: .12, g: .5 }); for (const x of [-1, 1]) k.box(x * 6, -.3, z, .3, 1.1, len, 'fb'); k.set('#33393f', { l: T.blech, uv: .1, g: .4 }).box(0, -.8, z, 11.4, .3, len, 'fbt');
      every(9, q => { k.set(STEEL, { l: T.blech, uv: .12, g: .5 }).box(0, -1.2, q, 11.6, .8, .5); }); every(27, q => { k.set(STEEL, { l: T.blech, uv: .1, g: .4 }); for (const x of [-1, 1]) enge ? k.beam([x * 5.4, -1.2, q], [x * 19, -12, q - 3], .7) : k.beam([x * 4.6, -1.2, q], [x * 6.4, -9, q], .8); });
      every(3, q => { for (const x of [-1, 1]) k.set(STEEL, { g: .6 }).box(x * 5.85, .62, q, .08, 1, .08, 'u'); }); k.set('#9aa3aa', { g: .85 }); for (const x of [-1, 1]) k.box(x * 5.85, 1.14, z, .14, .1, len, 'fb');
      if (enge) every(24, (q, i) => { for (const x of [-1, 1]) { k.set(DARK, { g: .5 }).box(x * 5.85, 1.6, q, .3, 1, .3); k.set(ALARM, { e: 1, p: 1, ph: i % 2 * .5 }).ball(x * 5.85, 2.3, q, .3, 10); k.light(x * 5, 2.2, q, ALARM, 3, 11); g.disc([x * 5.85, 2.3, q + .3], [1.5, 0, 0], [0, 1.5, 0], ALARM, .5); } }); else every(36, (q, i) => lamp(i % 2 ? 1 : -1, q), 12);
    } else if (mid < B(L.stollen[1])) { // Im Stollen: Halter zur Röhre
      every(6, q => { k.set('#3d464d', { g: .5, l: T.blech }).box(0, -.9, q, 6.6, .7, .5); }); rand(ALARM, 1, 1); view = 300;
    } else if (mid < B(L.water[0][0]) + 2) { // Rampe hinter dem Wasserfall
      k.set('#5b6970', { l: T.blech, uv: .12, g: .6 }); for (const x of [-1, 1]) k.box(x * 3.9, .15, z, .5, 1.3, len, 'fb'); k.box(0, -1, z, 7.8, .9, len, 'fb'); every(12, q => { for (const x of [-1, 1]) { k.set(STEEL, { l: T.blech, uv: .1, g: .5 }).beam([x * 3.4, -1, q], [x * 5.6, -44, q], .9); } k.beam([-3.4, -8, q], [3.4, -20, q], .4); }); rand('#ffb45a'); view = 620;
    } else if (mid < B(L.shore)) { // Holzgerüst durch die Waldschlucht
      const dreh = [...L.slalom[0]].map(B); k.set(HOLZ, { l: T.fels, uv: .16, g: .3 }); every(1.4, (q, i) => { for (const x of [-1, 1]) k.box(x * 4.3, -.14, q - .5, 1.6, .2, 1.2, 'u'); }); k.set('#5b4330', { l: T.fels, uv: .2, g: .15 }).box(0, -.75, z, 1, .8, len, 'fb'); for (const x of [-1, 1]) k.box(x * 4.4, -.6, z, .5, .6, len, 'fb');
      if (q1 < dreh[0] - 4 || q0 > dreh[1] + 4) every(16, q => { k.set('#5b4330', { l: T.fels, uv: .2, g: .15 }); for (const x of [-1, 1]) { k.beam([x * 4.2, -.6, q], [x * 9, -36, q], .8); k.beam([x * 4.2, -1, q], [-x * 6.4, -17, q], .4); k.beam([x * 6.4, -17, q], [-x * 9, -36, q], .4); } k.box(0, -1.2, q, 10, .6, .6); });
      rand('#ffb45a'); view = 520;
    } else { // Landstraße bis zum Schluss
      k.set('#9c8f76', { l: T.beton, uv: .1, g: .2 }).box(0, -.75, z, 10, 1.2, len, 'fbu'); every(5, q => { for (const x of [-1, 1]) k.set('#efe7d8', { g: .3 }).box(x * 4.9, .35, q, .18, 1.1, .18); }); k.set('#efe7d8', { g: .3 }); for (const x of [-1, 1]) { k.box(x * 4.9, .75, z, .08, .18, len, 'fb'); k.box(x * 4.9, .4, z, .08, .14, len, 'fb'); } every(48, (q, i) => lamp(i % 2 ? 1 : -1, q), 9); view = 520;
    }
    this.add(k.finish(this.E, q0), M.werk, q0, q1, view); if (g.i.length) this.add(g.finish(this.E, q0), M.glow, q0, q1, 330, 5);
  }

  *land() { // das ganze Tal in Streifen
    const J = 60, U0 = j => { const a = j / J * 2 - 1, b = Math.abs(a); return Math.sign(a) * (b * 62 + b ** 2.7 * 860); }, STEP = 9, N = 14; let n = 0; const alle = []; for (let d = -620; d < 6250; d += d > this.dGate + 200 || d < 500 ? 16 : STEP) alle.push(d); for (const [a, b] of [[this.d0 - 6, this.d0 + 16], [this.d1 - 20, this.d1 + 14], [this.dGate - 8, this.dGate + 6]]) for (let d = a; d < b; d += 1.4) alle.push(d); alle.sort((a, b) => a - b);
    for (let i0 = 0; i0 < alle.length - 1; i0 += N) {
      const D = alle.slice(i0, i0 + N + 1), rows = D.length, Y = []; // Am Stollenmund endet der Fels hinter der Betonplatte
      const mund = (u, d) => Math.abs(u) < 20 && (d > this.d0 - 7 && d < this.d0 + 17 ? [-700, -671] : d > this.d1 - 21 && d < this.d1 + 15 ? [-742, -660] : null), cut = (i, j) => { const q = mund(U0(j), D[i]) && mund(U0(j + 1), D[i + 1]); if (!q) return false; const y = [Y[i * (J + 1) + j], Y[(i + 1) * (J + 1) + j], Y[i * (J + 1) + j + 1], Y[(i + 1) * (J + 1) + j + 1]]; return Math.min(...y) < q[0] + 1 && Math.max(...y) > q[1] - 1; };
      const g = sheet(rows, J + 1, (i, j) => { const u = U0(j), p = this.at(u, D[i]); const q = mund(u, D[i]); if (q && p[1] > q[0]) p[1] = Math.max(p[1], q[1]); Y[i * (J + 1) + j] = p[1]; const n = fbm(u * .013 + 5, D[i] * .013 + p[1] * .006, 3) * 2.6; return [...p, D[i] * .021 + n, (p[1] + Math.abs(u) * .8) * .021 + n * .7]; }, { skip: cut }), end = D.at(-1), z = this.dGate;
      paint(g, (x, y, zz, nx, ny) => { const d = -zz, q = fbm(x * .03, d * .03 + y * .02, 3), band = vn(y * .11 + fbm(x * .02, d * .02, 2) * 6, 3), flat = ss(ny, .70, .88), enge = ss(d, 1330, 1480) * ss(d, z, z - 30); let c = lerp3([92, 86, 84], [138, 122, 108], band * .7 + q * .3); c = lerp3(c, lerp3([70, 68, 70], [142, 98, 74], band), enge * .7); const gras = lerp3([62, 92, 42], [112, 122, 52], ss(q, .34, .62)); c = lerp3(c, gras, flat * (d < 500 ? ss(y, -6, 3) : d > z ? 1 : ss(y, -699.4, -697.5) * (d > this.d1 ? ss(y, -725, -712) : 1))); if (d > 2690 && d < z) c = lerp3([74, 70, 62], c, ss(y, -736, -722)); const schnee = ss(y, 190, 280) * ss(ny, .45, .7); return lerp3(c, [225, 232, 240], schnee); });
      const m = new THREE.Mesh(g, M.werk); m.matrixAutoUpdate = false; m.visible = false; this.group.add(m); (this.boden ??= []).push({ mesh: m, a: D[0], b: end }); if (++n % 3 === 0) yield .3 + .3 * i0 / alle.length;
    }
  }

  lake() { // Stausee: Wasser bis an die Krone, Boote
    const g = sheet(30, 21, (i, j) => { const x = (j - 10) * 62, d = i === 29 ? this.crest - 4.5 : -900 + (this.crest + 880) * (i / 28.4) ** .9; return [x, SEE, -d - Math.max(0, x * x / 1500 - .4) * ss(d, 300, this.crest), 0, 0]; }); this.show(g, M.meer, -20, 34);
    const b = new Kit(5000), r = rng(5); for (let i = 0; i < 9; i++) { const u = (i % 2 ? 1 : -1) * (13 + r() * 60), d = 60 + i * 52; this.spot(b, u, d, SEE + .1, r() * 6, k => { k.set(['#c8452c', '#2f6f86', '#e9e1d2'][i % 3], { g: .5 }).hull(0, 0, 0, [[.7, 2.3, -.3], [1.05, 2.9, .5]], 2.3, 14); k.set(HOLZ).box(0, .3, 0, 1.5, .08, 3.6); k.box(0, .5, .7, 1.7, .08, .4); if (i % 3 === 0) { k.set('#c9d0d6').cyl(0, 3.4, .2, .07, 6.4, 'y', 6); k.set('#fff6e4', { e: .06 }); for (const s of [1, -1]) { k.room(3, 3); const q = [[0, .9, 0], [0, 6.2, .1], [0, .9, -2.4]].map(c => k.v(...c, s, 0, 0, 0, 0)); s > 0 ? k.tri(q[0], q[1], q[2]) : k.tri(q[0], q[2], q[1]); } } }); } this.show(b.geometry(), M.werk, -20, 32);
  }

  // Die Mauer: gewölbt, oben die Krone, an der die Strecke hinunterkippt
  wall() {
    const P = this.path, s0 = P.B(28.2), s1 = P.B(65.4), R = 58, C = 53, [l0, l1] = this.loch, F0 = newFrame(), bogen = x => x * x / 1500; const at = (s, x, y) => { const { p, u } = P.at(s, F0), f = ss(s, s0 - 4, s0 + 30); return [p[0] + x, p[1] + u[1] * y, p[2] + u[2] * y - bogen(x) * (.35 + .65 * f)]; }; this.mauer = at;
    const S = i => s0 + (s1 - s0) * i / (R - 1), X = j => { const a = j / (C - 1) * 2 - 1; return Math.sign(a) * (Math.abs(a) * 170 + a * a * 150); }, bruch = (i, j) => { const s = S(i + .5), x = X(j + .5), q = (s - (l0 + l1) / 2) / ((l1 - l0) / 2), w = x / 92; return q * q + w * w + (vn(i * 1.7, j * 1.7) - .5) * .5 < 1; };
    const farbe = (x, y, z, nx, ny, nz, i) => { const lift = vn(y * .055, 1.5), fleck = fbm(x * .03, y * .008, 4), streif = ss(fbm(x * .16, y * .006 + 4, 3), .5, .7); let c = lerp3([150, 146, 138], [116, 114, 110], lift * .6 + fleck * .4); c = lerp3(c, [72, 74, 72], streif * .55 * ss(y, -640, -40)); return lerp3(c, [92, 104, 84], ss(y, -640, -700) * .6); };
    const netz = (skip, y = -1.7) => paint(sheet(R, C, (i, j) => [...at(S(i), X(j), y), X(j) * .05, S(i) * .05], { skip }), farbe, T.beton, 34);
    this.ganz = this.show(netz((i, j) => !bruch(i, j)), M.werk, 14, 96); this.show(netz(bruch), M.werk, 14, 101);
    // Dahinter: dunkles Loch, aus dem das Wasser schießt
    // Überlauf links und rechts neben der Strecke
    for (const side of [-1, 1]) this.show(sheet(70, 13, (i, j) => { const s = s0 - 12 + (s1 + 26 - s0) * i / 69, x = side * (15 + 46 * j / 12), q = side > 0 ? 1 : -1, w = (vn(j * 1.3 + side, s * .05) - .5) * 1.2; return [...at(s, x, i < 3 ? -1.8 + i * .2 : -1.0 + w * ss(s, s0, s0 + 60)), x, s, .30 + .55 * ss(s, s0 + 14, s0 + 240)]; }, { extra: 'schaum' }), M.sturz, 12, 100);
    // Rippen, Laufgänge und beleuchtete Fenster
    const k = new Kit(9000); k.seg = 40; const box = (s, x, y, w, h, l) => { const { t, u } = P.at(s, F0), p = at(s, x, y); k.push(); k.m.set(1, u[0], -t[0], p[0], 0, u[1], -t[1], p[1], 0, u[2], -t[2], p[2], 0, 0, 0, 1); k.box(0, 0, 0, w, h, l); k.pop(); };
    for (const x of [66, 118, 176, 240]) for (const q of [-1, 1]) for (let s = P.B(34); s < s1 - 10; s += 40) { k.set('#c9c0b0', { l: T.beton, uv: .06, g: .2 }); box(s + 20, q * x, -.6, 4.6, 3.6, 40.4); }
    for (let s = P.B(36.5); s < s1 - 60; s += 96) for (const q of [-1, 1]) { k.set('#8b857a', { l: T.beton, uv: .08, g: .3 }); for (let x = 70; x < 270; x += 23) box(s, q * (x + 11.5), .4, 23.4, 3.2, 2.2); k.set('#ffbe6e', { e: .8 }); for (let x = 74; x < 266; x += 11.5) box(s + 4.6, q * x, -1.5, 3, .5, 4); }
    this.show(k.geometry(), M.werk, 14, 101);
  }
  crestWorks() { // Krone: Wehrpfeiler, Brücke darüber, Türme mit orangen Dächern
    const k = new Kit(12000), y = 0, d = this.crest - 8, bogen = x => x * x / 1500 * .4; k.seg = 14; const up = (x, z, w, h, l, y0 = -1.8) => k.box(x, y0 + h / 2, -(d + z) - bogen(x), w, h, l);
    for (const x of [13, 29, 45, 61]) for (const s of [-1, 1]) { k.set(BETON, { l: T.beton, uv: .08, g: .25 }); up(s * x, 0, 2.6, 15, 13, -5); k.cyl(s * x, 2.5, -(d - 6.5) - bogen(x), 1.3, 15, 'y', 14); if (x < 60) { k.set('#a8472a', { l: T.blech, uv: .12, g: .5 }); k.box(s * (x + 8), 4.6, -(d + 3) - bogen(x + 8), 13.4, 5, .8); k.set('#7f3a24', { g: .4 }); for (const q of [-4, 0, 4]) k.box(s * (x + 8) + q, 4.6, -(d + 3.5) - bogen(x + 8), .5, 5, .5); } }
    k.set('#c4baa9', { l: T.beton, uv: .08, g: .3 }); for (const s of [-1, 1]) { k.box(s * 38, 10.4, -d - 1, 52, 1.4, 9); k.set(STEEL, { g: .7 }); for (let x = 13; x < 63; x += 3) k.box(s * x, 11.8, -d - 5.2, .12, 1.4, .12); k.box(s * 38, 12.5, -d - 5.2, 50, .12, .16); k.set('#c4baa9', { l: T.beton, uv: .08, g: .3 }); }
    k.set(STEEL, { l: T.blech, uv: .1, g: .6 }).box(0, 13.2, -d - 1, 29, 1.2, 7); k.box(0, 15.4, -d - 1, 29, .5, .5); for (let x = -13; x <= 13; x += 4.33) k.beam([x, 13.6, -d - 1], [x + 2.1, 15.4, -d - 1], .22); k.set('#fff0cf', { e: .9 }); for (const x of [-2.3, 0, 2.3]) k.box(x, 12.5, -d - 1, .5, .1, 5); k.light(0, 11, -d + 2, WARM, 5, 18);
    // Rote Lichter an der Kante: hier geht es hinunter
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.set('#ffb020', { e: 1, p: .9, ph: i / 4 }).box(s * (4.6 + i * 1.5), .8 + i * .1, -d - 5, 1, .5, .3);
    const turm = (x, h) => { const z = -d - bogen(x), H = h; k.set('#cfc5b3', { l: T.ziegel, uv: .08, g: .2 }).box(x, H / 2 - 4, z, 13, H + 8, 13); k.set('#b9ae9c', { l: T.beton, uv: .1, g: .3 }); for (const q of [2, H * .55, H]) k.box(x, q, z, 14.4, 1.2, 14.4); k.set(ROOF, { l: T.welle, uv: .2, g: .5 }).push().move(x, H + .5, z); dach(k, 8, 11); k.pop(); k.set('#ffce6a', { g: 1, e: .2 }).cyl(x, H + 13, z, .14, 4, 'y', 8); k.set('#ffc56e', { e: .72 }); for (const q of [6, H * .72]) for (const o of [-3, 0, 3]) { k.box(x + o, q, z + 6.52, 1.5, 3, .1); k.box(x - Math.sign(x) * 6.52, q, z + o, .1, 3, 1.5); } k.light(x - Math.sign(x) * 4, 9, z + 10, WARM, 6, 24); };
    for (const s of [-1, 1]) { turm(s * 76, 26); turm(s * 168, 20); turm(s * 252, 24); k.set('#c4baa9', { l: T.beton, uv: .08, g: .3 }); for (let x = 84; x < 290; x += 14) { const q = -d - bogen(x + 7); k.box(s * (x + 7), -.4, q, 14.6, 3.4, 11); k.box(s * (x + 7), 2, q - 5.2, 14.6, 1.6, .6); k.box(s * (x + 7), 2, q + 5.2, 14.6, 1.6, .6); } }
    this.show(k.geometry(), M.werk, -20, 36); void y;
  }
  start() { // Bootshaus am See: hier geht es los
    const s = -28, k = new Kit(9000), m = this.up(s); k.push(); k.m.multiply(m); for (const x of [-1, 1]) for (const z of [-3.4, 3.4]) { k.set('#5b4330', { l: T.fels, uv: .2, g: .2 }).rbox(x * 5.7, 3, z, .7, 8, .7, .1, 1); k.beam([x * 5.7, 5, z], [x * 3.6, 6.9, z], .4); }
    for (const x of [-1, 1]) { k.set(ROOF, { l: T.welle, uv: .2, g: .45 }).push().move(x * 4.2, 8.6, 0).turn('z', -x * .42).box(0, 0, 0, 10, .4, 11.4).pop(); k.set('#e6dfd0', { g: .5 }).rbox(x * 7.4, 1.4, .5, 2.6, 3.2, 5, .15, 1); k.set('#ffd694', { e: .55 }).rbox(x * 6.08, 1.9, .5, .08, 1.2, 3.2, .03, 1); k.light(x * 3, 5.6, 1, '#ffe3b0', 6, 16); } k.set(HOLZ, { l: T.fels, uv: .15, g: .3 }).box(0, 6.9, 3.6, 12, .5, .5); k.box(0, 6.9, -3.6, 12, .5, .5); k.set('#fff0cf', { e: .85 }); for (const x of [-2.3, 0, 2.3]) k.box(x, 6.6, 0, .5, .08, 6);
    k.pop(); this.add(k.geometry(), M.werk, s - 10, s + 10, 300); const n = this.add(letterGeo('3', .0036, [255, 108, 26], [205, 90, 84]), M.werk, s - 10, s + 10, 300); n.matrix.copy(m).multiply(new THREE.Matrix4().makeTranslation(0, 12.2, 4.4)); n.matrixWorldNeedsUpdate = true;
  }

  power() { // Kraftwerk am Fuß der Mauer
    const k = new Kit(24000), P = this.path, r = rng(11), G0 = -699; k.seg = 16;
    const halle = (u, d, w, l, h) => this.spot(k, u, d, G0, 0, () => { k.set('#cfc5b3', { l: T.ziegel, uv: .07, g: .2 }).box(0, h / 2, 0, w, h, l, 'u'); k.set('#a89d8b', { l: T.beton, uv: .1, g: .3 }).box(0, 1, 0, w + 1.6, 2.4, l + 1.6, 'u'); k.box(0, h, 0, w + 1.8, 1.4, l + 1.8); for (const x of [-1, 1]) { k.set(ROOF, { l: T.welle, uv: .2, g: .45 }).push().move(x * w * .26, h + w * .13, 0).turn('z', -x * .42).box(0, 0, 0, w * .6, .6, l + 3).pop(); for (let z = -l / 2 + 5; z < l / 2 - 2; z += 9) { k.set('#efe6d4', { g: .3 }).box(x * (w / 2 + .1), h * .5, z, .3, h * .7, 5.6); k.set('#ffc46c', { e: .62, l: T.fenster, uv: .1 }).box(x * (w / 2 + .3), h * .5, z, .2, h * .62, 4.6); k.set('#8f8473', { l: T.beton, uv: .1 }).box(x * (w / 2 + .5), h * .5, z + 4.5, 1.1, h, 1.4); } k.light(x * (w / 2 + 7), h * .5, 0, WARM, 6, 34); } });
    halle(-56, 1010, 34, 150, 24); halle(62, 1080, 38, 190, 30); halle(-58, 1240, 30, 110, 20);
    // Druckrohre: aus der Mauer herunter bis in die Hallen
    for (const [x, d, h] of [[-46, 935, 9], [-62, 935, 9], [50, 985, 11], [68, 985, 11]]) { const pts = [], Q = this.path; for (let b = 50; b <= 63; b += 1) pts.push(this.mauer(Q.B(b), x, 4)); const e = pts.at(-1); pts.push([e[0], G0 + h, -800], [this.bei(d)[1] + x, G0 + h, -d]); k.set('#5f7f86', { l: T.blech, uv: .1, g: .7 }).pipe(pts, 4.4, 12); k.set(ROOF, { g: .5 }); for (let i = 1; i < pts.length - 2; i += 2) k.beam(lerp3(pts[i], pts[i + 1], .48), lerp3(pts[i], pts[i + 1], .54), 4.9, 12); }
    // Umspannwerk und Masten
    for (let i = 0; i < 12; i++) this.spot(k, (i % 2 ? 1 : -1) * (24 + (i % 4) * 3), 1140 + i * 17, G0, 0, () => { k.set('#5d6b62', { l: T.riffel, uv: .2, g: .4 }).box(0, 2.4, 0, 5, 4.6, 7); k.set('#d8d2c4', { g: .6 }); for (const z of [-2, 0, 2]) { k.cyl(0, 6, z, .3, 3, 'y', 5); k.ball(0, 7.6, z, .4, 5); } k.set('#7fe3ff', { e: .9, p: .7, ph: i / 5 }).box(-2.55, 2.6, 0, .1, .4, 4); });
    const mast = []; for (let i = 0; i < 6; i++) { const u = i % 2 ? 30 : -30, d = 905 + i * 92; this.spot(k, u, d, G0 - 1, 0, () => { k.set('#8b969d', { g: .6 }); const H = 46; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.beam([a * 3.4, 0, b * 3.4], [a * .6, H, b * .6], .4); for (let y = 4, q = 0; y < H - 6; y += 7, q++) { const w = 3.4 - 2.8 * y / H, v = 3.4 - 2.8 * (y + 7) / H; for (const z of [-1, 1]) { k.beam([-w, y, z * w], [v, y + 7, z * v], .2); k.beam([w, y, z * w], [-v, y + 7, z * v], .2); } } for (const [y, w] of [[30, 11], [38, 8]]) { k.box(0, y, 0, w * 2, .5, .6); k.set('#c98a5a', { g: .7 }); for (const x of [-1, 1]) k.cyl(x * (w - .4), y - 1.4, 0, .28, 2.4, 'y', 4); k.set('#8b969d', { g: .6 }); } k.set(ALARM, { e: 1, p: .8 }).ball(0, H + .8, 0, .6, 6); }); const q = this.bei(d); mast.push([q[1] + u, G0 - 1, -d]); }
    k.set('#2b3036', { g: .4 }); for (let i = 1; i < mast.length; i++) for (const [y, w] of [[27.4, 10.6], [35.4, 7.6]]) for (const x of [-1, 1]) { let p = null; for (let j = 0; j <= 8; j++) { const f = j / 8, c = lerp3(mast[i - 1], mast[i], f); c[0] += x * w; c[1] += y - 16 * f * (1 - f); if (p) k.beam(p, c, .12, 3); p = c; } }
    // Sirenen
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) this.spot(k, s * 11, 880 + i * 104, G0 - 4, 0, () => { k.set(DARK, { g: .5 }).box(0, 6, 0, .5, 13, .5); k.set(ALARM, { e: 1, p: 1, ph: i * .25 }).ball(0, 13, 0, .8, 9); k.set('#e9b52e', { g: .5 }).push().move(-s * .9, 11.4, 0).turn('z', s * PI / 2).lathe([[.3, 0], [1.1, 1.7]], 12).pop(); });
    this.show(k.geometry(), M.werk, 24, 103);
    // Strahlen aus dem Grundablass: im hohen Bogen über die Strecke hinweg
    const jet = (x0, d0, y0, x1, d1, h, w) => { const n = 26, m = 11; return sheet(n, m, (i, j) => { const f = i / (n - 1), a = j / (m - 1) * 2 * PI, R = w * (.45 + 1.7 * f) * (1 + (vn(i * .9, j * 1.3) - .5) * .5), q = this.bei(d0 + (d1 - d0) * f); return [q[1] + x0 + (x1 - x0) * f + Math.cos(a) * R, y0 + (G0 - 2 - y0) * f + 4 * h * f * (1 - f) + Math.sin(a) * R, -(d0 + (d1 - d0) * f), a * w, f * 140, .72 + .28 * f]; }, { extra: 'schaum' }); };
    for (const [a, w] of [[jet(-26, 772, -668, 24, 905, 20, 2.6)], [jet(26, 790, -668, -24, 930, 22, 2.6)], [jet(-40, 770, -660, -30, 880, 12, 3)], [jet(40, 770, -660, 30, 880, 12, 3)]]) { this.show(a, M.sturz, 34, 98); void w; } this.quellen = [[24, 905], [-24, 930], [-30, 880], [30, 880]].map(([u, d]) => ({ p: [this.bei(d)[1] + u, G0, -d], b0: 48, b1: 80, size: 16 }));
    // Fluss im Tal und in der Schlucht
    const a = P.B(65), b = P.B(127.6); for (let q = a; q < b; q += 180) this.fluss(q, Math.min(b, q + 180), s => -700.6, 40, 34, .22, [30, 128]);
  }
  // Wasserband entlang der Strecke. hoch(s): Wasserspiegel
  fluss(a, b, hoch, w, fine, foam, beats, mat = M.flut) {
    const n = Math.ceil((b - a) / 7) + 1, m = 23, r = 1; return this.show(sheet(n, m, (i, j) => { const s = a + (b - a) * i / (n - 1), { p, t } = this.path.at(s, this.g), l = Math.hypot(t[0], t[2]), q = j / (m - 1) * 2 - 1, x = Math.sign(q) * (Math.abs(q) * fine + Math.max(0, Math.abs(q) - .55) / .45 * (w - fine)); void r; return [p[0] - t[2] / l * x, hoch(s, x), p[2] + t[0] / l * x, x, s, foam + .32 * ss(Math.abs(x), w * .55, w * .95) + (vn(s * .05, x * .1 + 9) - .5) * .5 * foam]; }, { extra: 'schaum' }), mat, ...beats);
  }

  gorge() { // Schlucht: Hängebrücken, Wasserfälle an den Wänden, Stollenmund
    const k = new Kit(9000), B = b => this.path.B(b); k.seg = 20;
    for (const b of [103.8, 112.6, 118.6]) { const d = this.von(B(b))[0], y = -664 + (b % 3) * 4, w = 44; for (let i = 0; i < 22; i++) { const x = -w + i * 4, sag = q => 9 * (1 - (q / w) ** 2); this.spot(k, x + 2, d, y - sag(x + 2), 0, () => k.set(HOLZ, { l: T.fels, uv: .2 }).box(0, 0, 0, 3.6, .3, 3)); for (const z of [-1.4, 1.4]) { this.spot(k, 0, d + z, 0, 0, () => k.set('#4a3b2c').beam([x, y - sag(x) + 2.4, 0], [x + 4, y - sag(x + 4) + 2.4, 0], .16)); } } }
    this.show(k.geometry(), M.werk, 88, 128);
    for (const [b, side, h] of [[101.8, -1, 120], [106.4, 1, 150], [110.4, -1, 130], [116, 1, 120], [121.4, -1, 150], [124.4, 1, 110]]) { const d = this.von(B(b))[0], q = this.bei(d); this.show(sheet(20, 7, (i, j) => { const f = i / 19, u = side * (58 - 30 * Math.min(1, f * 1.5) ** .6), y = -704 + h * (1 - f ** 1.4), D = d + (j - 3) * (1.5 + f * .8); return [q[1] + u, Math.max(-704, y), -D, j * 3, f * 160, .8 + .2 * f]; }, { extra: 'schaum' }), M.sturz, 88, 128); this.quellen.push({ p: [q[1] + side * 28, -702, -d], b0: b - 6, b1: b, size: 13 }); }
    this.portal(this.d0 - 1.5, this.bei(this.d0)[1], -697, [90, 129.5], 0);
  }
  portal(d, x0, y0, beats, pitch) { // Betonplatte mit rundem Loch, Ring aus Lampen
    const k = new Kit(6000), R = TUBE - .2, n = 40, W = 21, top = 30, bot = 16; k.push().move(x0, y0, -d).turn('x', pitch); k.set('#a89f91', { l: T.beton, uv: .07, g: .25 });
    const rand = a => { const c = Math.cos(a), s = Math.sin(a), q = Math.min(Math.abs(c) > 1e-6 ? W / Math.abs(c) : 1e9, (s > 0 ? top : bot) / Math.max(1e-6, Math.abs(s))); return [c * q, s * q]; };
    for (const dir of [1, -1]) for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, b = (i + 1) / n * 2 * PI, A = [Math.cos(a) * R, Math.sin(a) * R], C = [Math.cos(b) * R, Math.sin(b) * R], D = rand(a), E = rand(b); k.room(4, 6); const v = [A, D, E, C].map(p => k.v(p[0], p[1], dir * 2, 0, 0, dir, p[0] * .07, p[1] * .07)); dir > 0 ? (k.tri(v[0], v[1], v[2]), k.tri(v[0], v[2], v[3])) : (k.tri(v[0], v[2], v[1]), k.tri(v[0], v[3], v[2])); }
    k.box(0, top, 0, W * 2 + 2, 2.4, 6); for (const s of [-1, 1]) k.box(s * W, (top - bot) / 2, 0, 3, top + bot, 6); k.set('#6f675c', { l: T.beton, uv: .1 }).ring(0, 0, 0, R + 1, [2, 5], 40, 0, 0, 2 * PI, true); k.set(WARM, { e: .9 }); for (let i = 0; i < 20; i++) { const a = i / 20 * 2 * PI; for (const z of [-1, 1]) k.box(Math.cos(a) * (R + 1.1), Math.sin(a) * (R + 1.1), z * 2.6, .7, .7, .2); } for (const z of [-1, 1]) for (const x of [-8, 8]) k.light(x, 8, z * 9, WARM, 7, 26);
    k.set('#e8b030', { l: T.warn, uv: .2, g: .4 }).box(0, top - 4.6, 2.1, 26, 2.4, .2).box(0, top - 4.6, -2.1, 26, 2.4, .2); k.pop(); this.show(k.geometry(), M.werk, ...beats);
  }
  *tube() { // Stollen: Betonröhre um die Achse der Strecke
    const P = this.path, a = this.h0 - 2, b = this.h1 + 1, N = 22, r = rng(4); for (let q = a; q < b; q += 60) {
      const L = Math.min(60, b - q), k = new Kit(7000), g = new Glow(); for (let z = 0; z < L; z += 12) { const l = Math.min(12, L - z); for (let i = 0; i < N; i++) { const w = i / N * 2 * PI, v = (i + 1) / N * 2 * PI, c = [Math.cos(w) * TUBE, Math.sin(w) * TUBE], e = [Math.cos(v) * TUBE - c[0], Math.sin(v) * TUBE - c[1]], t = (i * 7 + Math.round((q + z) / 12) * 3) % 5; k.set(t === 0 ? '#8d8478' : t === 1 ? '#7a7268' : '#847b70', { l: T.beton, uv: .09, g: .35 }).face([c[0], c[1], -z - l], [0, 0, l], [e[0], e[1], 0], 2, 1, i * 3); } }
      for (let z = Math.ceil(q / 24) * 24 - q; z < L; z += 24) { const i = Math.round((q + z) / 24), rot = i % 2; k.set(STEEL, { l: T.blech, uv: .12, g: .6 }).ring(0, 0, -z, TUBE - .3, [.9, 1.8], 28, 0, 0, 2 * PI, true); for (let j = 0; j < 8; j++) { const w = (j + .5) / 8 * 2 * PI, c = rot ? ALARM : '#ffd9a0'; k.set(c, { e: 1, p: rot ? 1 : .2 }).push().move(Math.cos(w) * (TUBE - .9), Math.sin(w) * (TUBE - .9), -z).turn('z', w).box(0, 0, 0, .3, 2.6, .7).pop(); } k.light(0, 0, -z, rot ? '#ff5a30' : '#ffd9a0', rot ? 7 : 10, 30); g.disc([0, 0, -z], [TUBE * 1.05, 0, 0], [0, TUBE * 1.05, 0], rot ? '#ff4020' : '#ffc890', .05, 20); }
      for (const w of [.5, .62, 2.5]) { k.set(w === 2.5 ? '#5f7f86' : '#2b3036', { g: .6 }); k.cyl(Math.cos(w) * (TUBE - .7), Math.sin(w) * (TUBE - .7), -L / 2, w === 2.5 ? .5 : .22, L, 'z', 8, undefined, false); }
      this.add(k.finish(this.hall, q), M.werk, P.sOf(q), P.sOf(q + L), 460); this.add(g.finish(this.hall, q), M.glow, P.sOf(q), P.sOf(q + L), 260, 5);
      // Wasser schießt durch Risse und sammelt sich unten
      const F0 = newFrame(), rinne = sheet(Math.ceil(L / 6) + 1, 11, (i, j) => { const h = Math.min(q + L, q + i * 6), w = -PI / 2 + (j - 5) * .13, R = TUBE - .5 + Math.abs(j - 5) * .08; this.hall(h, F0); return [0, 1, 2].map(c => F0.p[c] + F0.r[c] * Math.cos(w) * R + F0.u[c] * Math.sin(w) * R).concat((j - 5) * 1.6, h, .34 + .2 * Math.abs(j - 5) / 5); }, { extra: 'schaum' }); this.add(rinne, M.sturz, P.sOf(q), P.sOf(q + L), 460);
      const w0 = r() * 2 * PI, h0 = q + 20 + r() * 20; this.add(sheet(9, 5, (i, j) => { const f = i / 8, R = TUBE - f * 7, w = w0 + f * .5; this.hall(h0 + f * 9 + (j - 2) * (.25 + f * .9), F0); return [0, 1, 2].map(c => F0.p[c] + F0.r[c] * Math.cos(w) * R + F0.u[c] * Math.sin(w) * R).concat(j * 2, f * 30, .95); }, { extra: 'schaum' }), M.sturz, P.sOf(q), P.sOf(q + L), 300); yield .82;
    }
    const h = P.hall(this.h1, newFrame()); this.portal(-h.p[2], h.p[0], h.p[1], [154, 176], Math.asin(h.t[1]));
  }

  flood() { // Überflutetes Tal: Stromschnellen, Schwall aus dem Stollen, Wasserfälle
    const P = this.path, B = b => P.B(b), a = B(167.4), b = B(204.6), y0 = this.von(B(171))[2]; this.nass = (s, x = 0) => { const y = this.von(clamp(s, B(170.6), B(203.6)))[2]; return y - .55 + (vn(s * .035 + 4, x * .04 + 20) - .5) * 1.6 * ss(Math.abs(x), 6, 24); };
    for (let q = a - 60; q < b + 60; q += 130) this.fluss(q, Math.min(b + 60, q + 130), (s, x) => this.nass(s, x), 190, 60, .60, [154, 214]); void y0;
    const m = this.d1, x0 = this.bei(m)[1]; this.schwall = this.show(sheet(16, 13, (i, j) => { const f = i / 15, w = (j - 6) / 6; return [x0 + w * (9 + 9 * f) + f * 5, -694 + (1 - w * w) * 3.2 * (1 - f) - 38 * f * f - (1 - f) * 1.6, -(m - 6 + 74 * f), w * 12, f * 90, .9]; }, { extra: 'schaum' }), M.sturz, 154, 180);
    for (const [u, w, h] of [[-54, 13, 150], [-96, 8, 170], [62, 17, 160], [112, 9, 140]]) { this.show(sheet(22, 9, (i, j) => { const f = i / 21, v = (j - 4) / 4; return [x0 + u + v * w * (.8 + .4 * f), -732 + h * (1 - f ** 1.5), -(m + 9 + 26 * Math.sqrt(f) + (vn(j * 2.1, i * .4 + u) - .5) * 4), v * w, f * h * 1.3, .74 + .26 * f]; }, { extra: 'schaum' }), M.sturz, 154, 186); this.quellen.push({ p: [x0 + u, -728, -(m + 38)], b0: 160, b1: 172, size: 24 }); } this.quellen.push({ p: [x0 + 5, -729, -(m + 66)], b0: 160.5, b1: 171, size: 22 });
  }
  town() { // Was vom Dorf noch aus dem Wasser schaut
    const k = new Kit(16000), r = rng(21), B = b => this.path.B(b), d0 = this.von(B(171))[0], d1 = this.von(B(203))[0]; k.seg = 20; const y = d => this.nass(this.bei(d)[3]);
    for (let i = 0; i < 22; i++) { const d = d0 + (d1 - d0) * i / 22 + r() * 12, s = i % 2 ? 1 : -1, u = s * (14 + r() * 62), w = 8 + r() * 4, l = 10 + r() * 6; this.spot(k, u, d, y(d) - 3.5 - r() * 2, (r() - .5) * .9, () => { k.turn('z', (r() - .5) * .14); k.set(['#e4dccb', '#d9c3a0', '#cfd3cf'][i % 3], { l: T.beton, uv: .1, g: .2 }).box(0, 1.5, 0, w, 7, l, 'u'); for (const x of [-1, 1]) k.set(i % 4 ? ROOF : '#6a6f78', { l: T.welle, uv: .3, g: .4 }).push().move(x * w * .27, 5 + w * .2, 0).turn('z', -x * .66).box(0, 0, 0, w * .68, .4, l + 1.4).pop(); k.set('#8c4a34', { l: T.ziegel, uv: .2 }).box(w * .2, 7 + w * .25, l * .2, 1.2, 3.4, 1.2); k.set('#ffd08a', { e: .5 }).box(0, 4.2, l / 2 + .05, 1.6, 1.4, .1); }); }
    { const d = this.von(B(180))[0]; this.spot(k, 21, d, y(d) - 8, .2, () => { k.turn('z', -.07); k.set('#e4dccb', { l: T.ziegel, uv: .1, g: .2 }).box(0, 12, 0, 8, 30, 8); k.set('#5b7f7a', { l: T.blech, uv: .2, g: .6 }).push().move(0, 27, 0).turn('y', PI / 4).lathe([[6.6, 0], [2, 7], [0, 20]], 4).pop(); k.set('#f6efdf', { e: .5 }); for (const q of [0, 1, 2, 3]) k.push().turn('y', q * PI / 2).cyl(0, 21, 4.05, 1.9, .1, 'z', 20).pop(); k.set('#ffce6a', { g: 1, e: .4 }).ball(0, 47.4, 0, .7, 10); k.box(0, 49.4, 0, .3, 3.4, .3); k.box(0, 49.8, 0, 1.8, .3, .3); }); }
    for (let i = 0; i < 26; i++) { const d = d0 - 30 + r() * (d1 - d0 + 20), u = (i % 2 ? 1 : -1) * (9 + r() * 40); this.spot(k, u, d, y(d) + .1, r() * 6, () => { if (i % 3) k.set(['#7d5638', '#8f6a48'][i % 2], { l: T.fels, uv: .2 }).cyl(0, 0, 0, .45, 6 + r() * 5, 'z', 8); else { k.set(['#c8452c', '#2f6f86', '#d8a52a'][i % 9 / 3 | 0], { l: T.kiste, uv: .4 }).turn('x', .3).turn('z', .4).box(0, .1, 0, 2, 2, 2); } }); }
    this.show(k.geometry(), M.werk, 156, 206);
    // Felsen im Strom, dahinter Schaum
    const f = new Pool(brocken(1), 60), X = new THREE.Matrix4(); f.begin(); for (let i = 0; i < 60; i++) { const d = d0 - 40 + r() * (d1 - d0 + 60), u = (i % 2 ? 1 : -1) * (10 + r() ** 1.6 * 110), q = 1.6 + r() * 3.6; X.makeRotationY(r() * 6).scale(new THREE.Vector3(q, q * (.7 + r() * .8), q)).setPosition(this.bei(d)[1] + u, y(d) - q * .9, -d); f.add(X, .75, .75, .75); } f.end(); this.group.add(f.mesh); this.chunks.push({ mesh: f.mesh, b0: 156, b1: 206 });
  }

  forest() { // Waldschlucht: Fluss tief unten, Stahlringe um die Drehung
    { const s = this.path.B(this.L.water[0][1]), k = new Kit(400), g = new Glow(); k.set('#ffc21a', { l: T.warn, uv: .3, g: .4, e: .35 }).box(0, .012, -.6, 6.8, .02, 1.2, 'u'); k.set(F.YELLOW, { e: .9, p: .4 }).box(0, -.1, .04, 6.9, .22, .1); k.set('#5b4330', { l: T.fels, uv: .2, g: .2 }).box(0, -1.6, -.4, 7, 2.6, .8); this.add(k.finish(this.E, s), M.werk, s, s + 2, 420); g.band([-3.6, .05, -1], [3.6, .05, -1], [0, 0, 5], [0, 0, 5], F.YELLOW, .5, .5); this.add(g.finish(this.E, s), M.glow, s, s + 2, 420, 5); }
    const P = this.path, B = b => P.B(b), a = B(204.6), b = this.sGate - 4; for (let q = a + 40; q < b; q += 170) this.fluss(q, Math.min(b, q + 170), () => -733, 46, 34, .5, [190, 252]);
    const [c, e] = this.L.slalom[0].map(B), k = new Kit(8000); for (let i = 0; i < 7; i++) { const s = c + (e - c) * i / 6, h = P.hOf(s), z = -(h - P.hOf(c)); k.set(i % 2 ? ROOF : STEEL, { l: T.blech, uv: .12, g: .6 }).ring(0, 0, z, 9, [1.1, 1.4], 36, 0, 0, 2 * PI, true); for (let j = 0; j < 10; j++) { const w = j / 10 * 2 * PI; k.set('#ffd9a0', { e: 1, p: .6, ph: i / 7 }).box(Math.cos(w) * 8.3, Math.sin(w) * 8.3, z, .4, .4, .8); } k.set(STEEL, { l: T.blech, uv: .1, g: .5 }); for (const x of [-1, 1]) k.beam([x * 8, -4.4, z], [x * 17, -34, z], 1.1); k.light(0, 6, z + 3, WARM, 4, 16); } this.add(k.finish(this.hall, P.hOf(c)), M.werk, c, e, 520);
  }
  gate() { // Fluttor: zwei Türme, dazwischen fällt die Platte herunter
    const P = this.path, s = this.sGate, m = this.gateM = this.up(s), Y0 = -745 - m.elements[13], k = new Kit(12000); k.seg = 16; k.push(); k.m.multiply(m);
    for (const x of [-1, 1]) { const X = x * 17; k.set('#bcb2a1', { l: T.beton, uv: .06, g: .25 }).box(X, (Y0 + 34) / 2, 0, 12, 34 - Y0, 16); k.set('#cfc5b3', { l: T.ziegel, uv: .08 }).box(X, 39, 0, 13.4, 10, 17.4); k.set('#8f8473', { l: T.beton, uv: .1 }); for (const y of [-14, 8, 33.4]) k.box(X, y, 0, 13.2, 1.6, 17.2); k.set(ROOF, { l: T.welle, uv: .2, g: .5 }).push().move(X, 44, 0); dach(k, 9, 11); k.pop(); k.set('#ffc56e', { e: .72 }); for (const y of [14, 24, 39]) for (const z of [-4, 0, 4]) k.box(X - x * (y > 30 ? 6.75 : 6.05), y, z, .1, 3.4, 1.7); for (const y of [15, 25]) for (const q of [-3, 3]) k.box(X + q, y, 8.05, 1.7, 3.4, .1); k.light(X - x * 11, 14, 5, WARM, 7, 26); k.light(X - x * 8, 22, 12, WARM, 7, 26);
      k.set(DARK, { g: .5 }).box(x * 11.2, 12, 0, 1, 46, 2.6); k.set('#ffb020', { e: 1, p: 1, ph: x > 0 ? .5 : 0 }).ball(X - x * 3, 31, 8.6, .9, 12); k.set('#bcb2a1', { l: T.beton, uv: .06, g: .25 }).box(x * 70, (Y0 + 6) / 2, 0, 96, 6 - Y0, 11); k.set('#8f8473', { l: T.beton, uv: .1 }).box(x * 70, 6.8, 0, 96, 1.8, 12.4); }
    k.set(STEEL, { l: T.blech, uv: .1, g: .6 }).box(0, 38, 0, 24, 4, 9); for (const x of [-7, 7]) { k.set('#e9b52e', { g: .6 }).gear(x, 42.6, 0, 3.4, 1.4, 16, .12); } k.set('#fff0cf', { e: .9 }).box(0, 35.9, 0, 14, .2, 1.2); k.set('#bcb2a1', { l: T.beton, uv: .06, g: .25 }).box(0, (Y0 - 3) / 2, 0, 24, -3 - Y0, 13); k.set('#ffc21a', { l: T.warn, uv: .2, g: .4 }).box(0, -2.9, 0, 23, .1, 3.4, 'u'); k.pop(); this.show(k.geometry(), M.werk, 226, 262);
    const g = new Kit(3000); g.set('#a8472a', { l: T.blech, uv: .1, g: .55 }).box(0, 15, 0, 22, 30, 1.8); g.set('#7f3a24', { l: T.blech, uv: .1, g: .5 }); for (const z of [-1, 1]) { for (let y = 2; y < 30; y += 5.2) g.box(0, y, z * 1.3, 22, .9, 1); for (const x of [-8, -2.7, 2.7, 8]) g.box(x, 15, z * 1.3, .9, 30, 1); } g.set('#ffc21a', { l: T.warn, uv: .2, g: .4, e: .2 }).box(0, .9, 0, 22, 1.8, 3.2); g.set(ALARM, { e: 1, p: 1 }); for (const x of [-9.4, 0, 9.4]) g.box(x, 2.4, 1.9, 1.2, .5, .2).box(x, 2.4, -1.9, 1.2, .5, .2); this.leaf = this.show(g.geometry(), M.werk, 226, 262);
  }

  trees() { // Tannen an Ufern und Hängen
    const r = rng(33), X = new THREE.Matrix4(), v = new THREE.Vector3(), geo = pine(5); const wald = (n, d0, d1, u0, u1, ok, b0, b1, size = 1) => { const p = new Pool(geo.clone(), n); p.begin(); for (let i = 0; i < n * 9 && p.n < n; i++) { const d = d0 + r() * (d1 - d0), u = (r() < .5 ? -1 : 1) * (u0 + r() ** 1.4 * (u1 - u0)), y = this.hoehe(u, d); if (!ok(y, d, u) || fbm(u * .02 + 3, d * .02, 3) < .40) continue; if (Math.hypot(this.hoehe(u + 3, d) - y, this.hoehe(u, d + 3) - y) / 3 > 1.15) continue; const s = (1 + r() * 1.7) * size, q = .72 + r() * .5; X.makeRotationY(r() * 6).scale(v.set(s, s * (1 + r() * .5), s)).setPosition(this.bei(d)[1] + u, y - .5, -d); p.add(X, q * (r() < .2 ? 1.35 : .95), q, q * .85); } p.end(); p.mesh.instanceMatrix.needsUpdate = true; p.mesh.visible = false; this.group.add(p.mesh); this.chunks.push({ mesh: p.mesh, b0, b1 }); };
    wald(420, -200, 590, 170, 420, y => y > 1, -20, 33, 1.7); wald(420, 760, 1460, 40, 330, y => y > -699.5, 26, 104, 1.5); wald(300, 1460, 2010, 20, 150, y => y > -690, 90, 128, 1.2); wald(420, this.d1 + 20, 3600, 90, 300, y => y > -722, 160, 212, 1.6); wald(420, 3560, this.dGate - 20, 22, 150, y => y > -728, 190, 252, 1.3); wald(420, this.dGate + 40, 5900, 16, 260, y => y > -900, 244, 400, 1.2);
  }
  village() { // Heile Welt hinter dem Fluttor
    const k = new Kit(14000), r = rng(8), g = this.dGate; k.seg = 20; for (let i = 0; i < 30; i++) { const s = i % 2 ? 1 : -1, u = s * (20 + r() * 62), d = g + 170 + i * 27 + r() * 10, w = 8 + r() * 4, l = 9 + r() * 6; this.spot(k, u, d, undefined, (r() - .5) * .8, () => { k.set(['#efe6d4', '#e2cda8', '#d7dcd6'][i % 3], { l: T.beton, uv: .1, g: .2 }).box(0, 2.6, 0, w, 6.4, l, 'u'); for (const x of [-1, 1]) k.set(i % 5 ? ROOF : '#6a6f78', { l: T.welle, uv: .3, g: .4 }).push().move(x * w * .27, 5.6 + w * .2, 0).turn('z', -x * .66).box(0, 0, 0, w * .68, .4, l + 1.4).pop(); k.set('#8c4a34', { l: T.ziegel, uv: .2 }).box(w * .2, 7.4 + w * .25, l * .2, 1.2, 3.4, 1.2); k.set('#ffd08a', { e: .5 }); for (const x of [-w * .25, w * .25]) k.box(x, 3.4, l / 2 + .05, 1.6, 1.6, .1); }); }
    this.spot(k, -44, g + 330, undefined, .3, () => { k.set('#efe6d4', { l: T.beton, uv: .1 }).box(0, 13, 0, 9, 28, 9); k.box(0, 6, -14, 13, 14, 22); k.set(ROOF, { l: T.welle, uv: .2 }).push().move(0, 27.2, 0); dach(k, 5.3, 17); k.pop(); k.set('#f6efdf', { e: .5 }).cyl(0, 22, 4.6, 2, .1, 'z', 20); }); this.show(k.geometry(), M.werk, 240, 400);
  }
  bricks() { // Trümmer der Mauer, Flutwelle und der Strahl aus der Bruchstelle
    const k = new Kit(400); k.set('#b3aa9b', { l: T.beton, uv: .08, g: .2 }).box(0, 0, 0, 14, 8, 11); k.set('#8a5c42'); for (const x of [-4, 0, 4]) k.box(x, 0, 6, .4, .4, 4); this.stein = new Pool(k.geometry(), 44); this.group.add(this.stein.mesh); const r = rng(17), [l0, l1] = this.loch; this.steine = Array.from({ length: 44 }, () => { const a = r() * 2 * PI, q = Math.sqrt(r()); return { s: (l0 + l1) / 2 + Math.sin(a) * q * (l1 - l0) * .46, x: Math.cos(a) * q * 78, t: r() * .5 + q * .35, v: 60 + r() * 90, w: [r() * 4, r() * 4], k: .6 + r() * 1.5 }; });
    const mitte = this.mauer((l0 + l1) / 2, 0, -8); this.strahlAt = mitte; const n = 30, m = 25; this.strahl = this.show(sheet(n, m, (i, j) => { const f = i / (n - 1), a = j / (m - 1) * 2 * PI, R = 84 * (1 + .45 * f) * (1 + (vn(i * .7, (j % (m - 1)) * 1.1) - .5) * .3), z = 250 * f ** 1.1, drop = 440 * f * f; return [Math.cos(a) * R, Math.sin(a) * R * (1.35 - .5 * f) - drop * .9, -z, a * 90, f * 520, .9]; }, { extra: 'schaum' }), M.sturz, 95.2, 102);
    // Welle: Kamm quer zum Tal, an den Rändern läuft das Wasser dem Roboter voraus
    const W = 58, nx = 65, prof = [[-9, -9, .9], [-3, -3, 1], [0, 2, 1], [1.5, 6, 1], [2, 10, 1], [1, 13.4, 1], [3, 15.4, 1], [9, 15.6, .9], [18, 14.4, .75], [32, 12.4, .6], [54, 11.6, .5], [90, 11.2, .46], [150, 11, .42]], bogen = prof.map((p, i) => i ? Math.hypot(p[0] - prof[i - 1][0], p[1] - prof[i - 1][1]) : 0).map((v, i, a) => a.slice(0, i + 1).reduce((x, y) => x + y));
    this.wave = new THREE.Mesh(sheet(prof.length, nx, (i, j) => { const q = j / (nx - 1) * 2 - 1, a = Math.abs(q), [z, y, f] = prof[prof.length - 1 - i], vor = 62 * ss(a, .13, .42) + 60 * Math.max(0, a - .4), tief = 1 - .5 * ss(a, .1, .42); return [q * W, (y > 0 ? y * tief : y) - 3, z - vor * ss(z, 160, 20), q * W, -bogen[prof.length - 1 - i] * 1.6 + vor, Math.min(1, f + .3 * ss(a, .1, .4))]; }, { extra: 'schaum' }), M.welle); this.wave.matrixAutoUpdate = false; this.wave.frustumCulled = false; this.wave.visible = false; this.group.add(this.wave);
    // Zungen: zwei Wasserläufe direkt neben dem Geländer, die den Roboter überholen
    this.zungen = [-1, 1].map(side => { const m = new THREE.Mesh(sheet(52, 13, (i, j) => { const l = i * 2.6, x = side * (6.6 + (side > 0 ? j : 12 - j) * 1.7), q = (Math.abs(x) - 6.6) / 20.4, vorn = clamp((133 - l - 26 * q * (1 - q) - 9 * vn(j * .9, side + 4)) / 46); return [x, -4.6 + 3.9 * smooth(vorn) * (.62 + .5 * Math.sin(Math.min(1, q * 1.6 + .12) * PI) + .2 * Math.sin(l * .19 + j * .35)), 62 - l, x, l, Math.min(.62, .16 + .34 * smooth(1.1 - vorn) + .22 * ss(q, .22, 0))]; }, { extra: 'schaum' }), M.zunge); m.matrixAutoUpdate = false; m.frustumCulled = false; m.visible = false; this.group.add(m); return m; });
  }

  // Jedes Bild
  update(g, dt, s, beat, cam, still) {
    const L = this.L, P = this.path, A = this.m3 ??= new THREE.Matrix4(), cd = -cam.z, innen = beat > 131 && beat < 157.5; for (const c of this.chunks) c.mesh.visible = c.b0 !== undefined ? beat >= c.b0 && beat < c.b1 : c.b > s - (beat > 93 && beat < 101 ? 900 : 60) && c.a < s + c.view; for (const c of this.boden) c.mesh.visible = !innen && c.b > cd - 900 && c.a < cd + (beat < 66 ? 2100 : 1500);
    this.sky.position.copy(cam); this.sky.visible = !innen; const t = beat * BEAT, sp = this.spray, run = dt * g.slow;
    const K = L.looks; let i = 1; while (i < K.length - 1 && beat > K[i][0]) i++; this.sun ??= new THREE.Vector3(.20, .20, -.96).normalize(); setLook(K[i - 1][1], K[i][1], clamp((beat - K[i - 1][0]) / (K[i][0] - K[i - 1][0])), 0, this.sun); U.uBlitz.value = 0;
    if (beat < (this.last ?? 0) - 1) { sp.clear(); this.kaputt = beat > L.bruch; this.alarm = beat > L.wach; this.zu = beat > 250.6; this.rein = beat > 161.8; for (const o of this.data.obstacles) o.boden = false; } this.last = beat;
    this.crumble(g, s);
    // Felsbrocken schlagen auf
    for (const o of this.data.obstacles) if (o.type === 'o' && !o.boden && t > o.T - FALLZEIT && o.s - s < 90 && o.s > s) { o.boden = true; const p = this.world(o.s, o.x, .3); g.sound.sfx('fels'); g.shake = Math.max(g.shake, .3); for (let j = 0; j < 5; j++) sp.add(p, [(Math.random() - .5) * 9, 2 + Math.random() * 4, (Math.random() - .5) * 9], 1.6, 4, .7, .35, 3); }
    // Alarm, dann bricht die Mauer
    if (beat > L.wach && beat < L.bruch + 26 && Math.floor((beat - L.wach) / 4) !== this.heul) { this.heul = Math.floor((beat - L.wach) / 4); g.sound.sfx('sirene', beat > 104 ? .4 : .8); } if (beat < L.wach) this.heul = undefined;
    if (beat > L.bruch && !this.kaputt) { this.kaputt = true; g.sound.sfx('dammbruch'); g.shake = 1.6; g.kick = .8; if (!still) g.bullet = 0; }
    this.ganz.visible &&= beat < L.bruch; const S = this.stein, bt = t - L.bruch * BEAT; S.begin(); if (bt > 0 && beat < 101) for (const q of this.steine) { const f = Math.max(0, bt - q.t * .6), p = this.mauer(q.s, q.x, 0), y = p[1] - 26 * f * f; if (y < -700) continue; A.makeRotationX(q.w[0] * f).multiply(DREH.makeRotationZ(q.w[1] * f)).scale(GR.set(q.k, q.k, q.k)); A.setPosition(p[0] + q.x * f * .35, y, p[2] - q.v * f); S.add(A); } S.end();
    if (this.strahl.visible) { const f = clamp(bt / 1.5), [x, y, z] = this.strahlAt; this.strahl.matrix.makeScale(.35 + .65 * smooth(f * 1.6), .35 + .65 * smooth(f * 1.6), .02 + .98 * f).setPosition(x, y, z); this.strahl.matrixWorldNeedsUpdate = true; if (Math.random() < dt * 30) sp.add([x + (Math.random() - .5) * 190, -690 + Math.random() * 30, z - 120 - Math.random() * 160], [(Math.random() - .5) * 50, 24 + Math.random() * 24, -70], 60, 130, 2.2, .85, 6); if (Math.random() < dt * 16) sp.add([x + (Math.random() - .5) * 120, y + (Math.random() - .5) * 120, z - 30], [(Math.random() - .5) * 30, 6, -70], 40, 110, 1.6, .6, 20); }
    // Flutwelle
    const w1 = L.welle, w2 = L.welle2, W = beat > w1[0][0] && beat < 131 ? w1 : beat > w2[0][0] ? w2 : null; let nah = 0; this.wave.visible = !!W && beat < 262; if (W) {
      const sw = Math.min(s + curve(W, beat), this.sGate - 9), steh = beat > 250.6 ? smooth((beat - 250.6) / 1.2) : 0, m = this.up(sw, this.m6 ??= new THREE.Matrix4()), e = m.elements, tal = beat > 200, hoch = tal ? 1 : 1 + 2.2 * ss(beat, 104.5, 99); e[13] = tal ? Math.min(e[13], -707) - 7 + steh * 9 : e[13] - 1; if (tal) m.multiply(A.makeScale(.92, 1.15, 1)); else if (hoch > 1) m.multiply(A.makeScale(1 + (hoch - 1) * .5, hoch, 1)); this.wave.matrix.copy(m); this.wave.matrixWorldNeedsUpdate = true; nah = clamp(1 + (sw - s) / 160);
      if (beat < 250 && nah > .5 && Math.random() < dt * 26 * g.slow) { const a = Math.random() < .5 ? -1 : 1, x = a * (9 + Math.random() * 16), p = [e[12] + e[0] * x, e[13] + 5 + Math.random() * 5, e[14] + e[2] * x], v = P.at(s, this.f).t; const vor = 12 + Math.random() * 34; for (let k = 0; k < 3; k++) p[k] -= e[8 + k] * vor; sp.add(p, [v[0] * 40 + a * 3, 7 + Math.random() * 7, v[2] * 40], 4, 12, .9, .5, 14); }
      if (steh && beat < 262 && Math.random() < dt * 55) { const x = (Math.random() - .5) * 110; sp.add([e[12] + e[0] * x, e[13] + 24, e[14] + e[2] * x + 6], [(Math.random() - .5) * 14, 34 + Math.random() * 22, -5], 16, 44, 2.1, .9, 26); }
    }
    const steigt = beat < 131 ? ss(beat, 100.8, 105) * ss(beat, 127.4, 124.6) : ss(beat, 205, 210) * ss(beat, 247, 244.5); for (const [i, z] of this.zungen.entries()) { if (!(z.visible = steigt > .01)) continue; const vor = -14 + 9 * Math.sin(beat * .42 + i * 2.4) + 5 * Math.sin(beat * .93 + i); this.up(s + vor, z.matrix, -9 * (1 - steigt)); z.matrixWorldNeedsUpdate = true; if (Math.random() < dt * 11 * g.slow) { const e = z.matrix.elements, x = (i ? 1 : -1) * (8 + Math.random() * 6), l = 40 - Math.random() * 60, v = P.at(s, this.f).t; sp.add([e[12] + e[0] * x - e[8] * l, e[13] - .5, e[14] + e[2] * x - e[10] * l], [v[0] * 46, 5 + Math.random() * 5, v[2] * 46], 1.6, 6, .7, .5, 16); } }
    if (beat > 130 && beat < 162) nah = .72; if (!still && nah > .3 && beat < 250) g.shake = Math.max(g.shake, .10 * nah);
    // Im Stollen drückt die Gischt von hinten herein, am Ende schießt das Wasser hinterher
    if (beat > 129 && beat < 161 && Math.random() < dt * 12) { const f = P.at(s - 14, this.f), a = Math.random() * 6.3, R = 4 + Math.random() * 5; P.hall(P.hOf(s - 14), f); sp.add([0, 1, 2].map(k => f.p[k] + f.r[k] * Math.cos(a) * R + f.u[k] * Math.sin(a) * R), f.t.map(v => v * 62), 3, 9, .8, .34, 2); }
    if (beat > 161.8 && !this.rein) { this.rein = true; g.sound.sfx('schwall'); } this.schwall.visible &&= beat > 161.6 && beat < 180; if (beat > 161.6 && beat < 166 && Math.random() < dt * 40) { const [x, y, z] = [this.bei(this.d1)[1], -690, -this.d1]; sp.add([x + (Math.random() - .5) * 18, y + Math.random() * 8, z], [(Math.random() - .5) * 16, 2, -46 - Math.random() * 20], 6, 18, 1.2, .4, 26); }
    // Stromschnellen: Spritzer neben den Flößen
    if (beat > 168 && beat < 204 && Math.random() < run * 16) { const q = s + 20 + Math.random() * 90, x = (Math.random() < .5 ? -1 : 1) * (6 + Math.random() * 14), p = this.world(q, x, 0); sp.add(p, [0, 5 + Math.random() * 4, -6], 1.4, 5, .8, .5, 14); }
    for (const q of this.quellen) if (beat > q.b0 && beat < q.b1 && Math.random() < dt * 7) sp.add([q.p[0] + (Math.random() - .5) * q.size, q.p[1], q.p[2] + (Math.random() - .5) * q.size], [(Math.random() - .5) * 5, 5 + Math.random() * 6, -4], q.size * .6, q.size * 1.5, 1.9, .42, 4);
    // Fluttor
    if (this.leaf.visible) { const f = clamp((beat - 249.9) / .75), y = 19 - 22 * f * f; this.leaf.matrix.copy(this.gateM).multiply(A.makeTranslation(0, y + Math.sin(beat * 9) * .04, 0)); this.leaf.matrixWorldNeedsUpdate = true; if (f >= 1 && !this.zu) { this.zu = true; g.sound.sfx('tor'); g.sound.sfx('dammbruch', .7); g.shake = Math.max(g.shake, 1.4); } }
    sp.update(run); const laut = beat < 0 ? .1 : beat < 26 ? .1 + .25 * ss(beat, 14, 28) : beat < 88 ? .42 - .2 * ss(beat, 64, 76) : beat < 95 ? .2 : beat < 162 ? .4 + .6 * nah : beat < 204 ? .62 : beat < 251 ? .35 + .6 * nah : .34 * ss(beat, 262, 251); g.sound.roar(g.state === 'play' || g.state === 'title' || g.state === 'outro' ? laut : 0);
  }
}
export { LANE };
