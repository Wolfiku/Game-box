// ── Die Stadt: Häuserschluchten, Nadelturm, Dächer, Stromausfall, Funkturm, Hochbahn, Baustelle, Fluss ─
// Häuser sind Vielecke mit Boden- und Dachumriss. Sie weichen der Strecke aus: Wo sie darüber führt, enden sie darunter.
import { THREE, M, U, TEX as T, rng } from './gl.js';
import { Kit, Glow, Pool } from './kit.js';
import { newFrame, smooth, clamp, BEAT } from './path.js';
import { Traffic } from './bruecke.js';
import { Gischt } from './staudamm.js';
import { pool } from './things.js';
import * as F from './fahrzeuge.js';
import { letterGeo } from './fx.js';
import { setLook } from './look.js';
import { Open, ss, sheet } from './offen.js';
import { viertel, ANFANG } from './viertel.js';
import { S, GX, GZ, FELD, QUER, HOCH, schrift } from './stadtlicht.js';

const PI = Math.PI, STEEL = '#69737b', DARK = '#23282e', BETON = '#8f8a86', WARM = '#ffcf8e', CYAN = '#28e4ff', PINK = '#ff2f8e', GELB = '#ffb52a', TAXI = [1, .50, .015], UFER = -4052, BODEN = -.42;
const pick = (a, r) => a[Math.floor(r() * a.length) % a.length];

// ── Hindernisse ───────────────────────────────────────────────────────────────
const bus = k => { // Bus auf der falschen Spur, Front nach +z
  k.set('#d8453a', { g: .8 }).rbox(0, 1.72, -7.3, 2.24, 2.9, 14.6, .3, 3); k.set('#f3ead8', { g: .6 }).box(0, 1.1, -7.3, 2.27, .3, 14.2); k.set('#ffd9a0', { e: .5 }); for (const s of [-1, 1]) for (let i = 0; i < 8; i++) k.box(s * 1.13, 2.2, -1.6 - i * 1.7, .04, .86, 1.4); k.set('#10161d', { g: 1 }).rbox(0, 2.1, .02, 1.96, 1.2, .1, .1, 2); k.set(GELB, { e: .95 }).rbox(0, 2.94, .05, 1.5, .26, .06, .04, 1);
  k.set(DARK, { g: .5 }).rbox(0, .52, .02, 2.2, .34, .2, .08, 1); for (const z of [-2.4, -11.6]) for (const s of [-1, 1]) { k.set('#15171a', { g: .3 }).cyl(s * .98, .5, z, .5, .34, 'x', 14); }
};
const zug = k => { // Wagen der Hochbahn, 18 m, Dach auf 2,7 m
  k.set('#c3ccd2', { l: T.welle, uv: .2, g: .8 }).box(0, 1.62, -9, 2.16, 1.96, 17.7, 'ut'); k.set('#ff7a1e', { g: .7, e: .06 }).box(0, .98, -9, 2.2, .34, 17.72, 'ut'); k.set('#ffe0a8', { e: .62 }); for (const s of [-1, 1]) for (let i = 0; i < 7; i++) k.box(s * 1.09, 1.86, -1.9 - i * 2.37, .03, .74, 1.7); k.set('#5c666e', { l: T.riffel, uv: .3, g: .6 }).box(0, 2.62, -9, 2.2, .16, 17.7, 'u');
  k.set('#ffb02a', { e: .75 }); for (const s of [-1, 1]) k.box(s * 1.06, 2.71, -9, .06, .04, 17.6); k.set('#22282e', { g: .6 }).box(0, .5, -9, 1.8, .5, 16.6); for (const z of [-.1, -17.9]) { k.set('#1c2228', { g: .9 }).box(0, 1.9, z, 1.5, 1, .12); k.set(GELB, { l: T.warn, uv: .4, g: .4, e: .3 }).box(0, 2.6, z, 2.16, .2, .14); } k.set('#ff2030', { e: 1 }); for (const s of [-1, 1]) k.box(s * .8, 1.15, .02, .24, .16, .06);
};
const bahn = k => { // entgegenkommender Zug
  k.set('#ff7a1e', { g: .85 }).rbox(0, 1.9, -1, 2.3, 2.7, 2.2, .34, 3); k.set('#10161d', { g: 1 }).rbox(0, 2.35, .1, 1.8, 1, .12, .12, 2); k.set(CYAN, { e: .9 }).rbox(0, 3.02, .12, 1.3, .2, .06, .04, 1); k.set(DARK, { g: .6 }).rbox(0, .7, .1, 2, .5, .3, .1, 2); k.set('#c3ccd2', { l: T.welle, uv: .2, g: .8 }).box(0, 1.9, -8.6, 2.2, 2.6, 13.2); k.set('#ffe0a8', { e: .62 }); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) k.box(s * 1.11, 2.2, -3.4 - i * 2.1, .03, .8, 1.5);
};
const kreuz = (k, y, z, q = 1) => { k.set('#141619', { g: .5 }).rbox(0, y, z - .06, 1.9 * q, 1.7 * q, .12, .08, 2); k.set(F.RED, { e: 1, p: .35 }); for (const s of [-1, 1]) for (let i = -3; i <= 3; i++) k.cyl(i * .22 * s * q, y + i * .22 * q, z + .03, .092, .06, 'z', 9); };
const gondel = k => { // Fensterputzer-Gondel: hängt an zwei Seilen an der Fassade
  k.set('#5f6a72', { l: T.blech, uv: .3, g: .6 }).rbox(0, .62, -.4, 2.1, 1.1, 1.3, .08, 2); k.set('#e9e4da', { l: T.warn, uv: .35, g: .4 }).box(0, .28, .28, 2.12, .3, .05); kreuz(k, 1.75, .3); k.set('#aab4ba', { g: .9 }); for (const s of [-1, 1]) { k.box(s * .98, 1.7, -.4, .08, 2.6, .08); k.beam([s * .98, 1.4, -.9], [s * .98, 1.2, -46], .05, 5); k.set('#3f8fd0', { g: .3 }).cyl(s * .5, 1.36, -.5, .2, .36, 'y', 10); k.set('#aab4ba', { g: .9 }); } k.set(GELB, { e: 1, p: .8 }).ball(0, 2.86, 0, .16, 10);
};
const klima = k => { // Klimagerät auf dem Dach
  k.set('#8b959b', { l: T.blech, uv: .3, g: .5 }).rbox(0, 1.3, -.7, 2.1, 2.3, 1.8, .1, 2); k.set(DARK, { g: .5 }).box(0, .1, -.7, 2.2, .2, 1.9); kreuz(k, 1.55, .3, .95); k.set('#3a434a', { g: .7 }).cyl(0, 2.5, -.7, .78, .16, 'y', 18); k.set('#aab4ba', { g: .9 }); for (let i = 0; i < 4; i++) k.group(0, 2.6, -.7, () => k.turn('y', i * PI / 4).box(0, 0, 0, 1.4, .03, .12)); k.set(GELB, { e: 1, p: .8 }); for (const s of [-1, 1]) k.ball(s * .9, 2.6, .1, .13, 9);
};
const birne = k => { k.set('#3a3f45', { g: .85 }).ball(0, 0, 0, 1.18, 22); k.set(F.RED, { e: .9, p: .4 }).ring(0, 0, 0, 1.17, .11, 28, 8); k.push().turn('y', PI / 2).ring(0, 0, 0, 1.17, .11, 28, 8).pop(); k.set(STEEL, { g: .9 }).cyl(0, 1.3, 0, .3, .5, 'y', 12); k.beam([0, 1.4, 0], [0, 30, 0], .1, 6); };

export class Verkehr extends Traffic {
  constructor(scene, path, data) {
    super(scene, path, data); const model = (fn, max) => { const k = new Kit(3000); fn(k); const p = new Pool(k.geometry(), max); this.group.add(p.mesh); return p; }, P = this.pools, L = path.level, glow = M.glowFrei.clone(); glow.uniforms = M.glowFrei.uniforms; glow.polygonOffset = true; glow.polygonOffsetFactor = -8; glow.polygonOffsetUnits = -400;
    Object.assign(P, { bus: model(bus, 4), zug: model(zug, 8), bahn: model(bahn, 4), gondel: model(gondel, 8), klima: model(klima, 8), birne: model(birne, 8) });
    const ziel = new Glow(); ziel.disc([0, .05, 0], [1.4, 0, 0], [0, 0, 2.2], F.RED, .5, 20); for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI, b = a + .36, c = q => [Math.cos(q) * 1.3, .06, Math.sin(q) * 2]; ziel.band(c(a), c(b), [Math.cos(a) * .16, 0, Math.sin(a) * .2], [Math.cos(b) * .16, 0, Math.sin(b) * .2], F.RED, 1, 1); } P.ziel = new Pool(ziel.finish(), 8, M.glow); this.group.add(P.ziel.mesh);
    // Auch bei Stromausfall leuchten die Hindernisse weiter: Sie hängen nicht am Netz der Stadt
    for (const p of Object.values(P)) { if (p.mesh.material === M.werk) p.mesh.material = M.frei; else if (p.mesh.material !== M.dunkel) p.mesh.material = glow; }
    for (const d of data.decks) if (d.type !== 'T') d.pool = 'zug'; const C = [TAXI, TAXI, [1, .2, .16], TAXI, [.16, .42, 1]]; let n = 0;
    data.obstacles.forEach(o => { if (o.type === 'a') o.col = C[n++ % 5]; if (o.type === 'L') o.pool = o.beat < 60 ? 'bus' : 'bahn'; if (o.type === 'x') o.pool = o.beat > 30 && o.beat < 62 ? 'gondel' : o.beat > 66 && o.beat < 134 ? 'klima' : 'x'; });
  }
  extra(o, X, k, now) { // Abrissbirne: schwingt längs der Spur und ist genau auf ihrem Schlag ganz unten
    if (o.type !== 'k') return false; const P = this.pools, A = this.a, a = .46 * Math.sin((now - o.T) * 2.3); P.gx.add(X, 1, 1, 1, k); P.ziel.add(X, 1, 1, 1, k * (.8 + .3 * Math.sin(now * 14))); this.b.copy(X).multiply(A.makeTranslation(0, 0, 30 * Math.sin(a))).multiply(A.makeScale(1.1, 1, 1.8)); P.dark.add(this.b);
    X.multiply(A.makeTranslation(0, 31.45, 0)).multiply(A.makeRotationX(-a)).multiply(A.makeTranslation(0, -30, 0)); P.birne.add(X); return true;
  }
}

// ── Welt ──────────────────────────────────────────────────────────────────────
export class City extends Open {
  constructor(scene, path, data) {
    super(scene, path, data); schrift(); this.haus = new Map(); this.buch = new Map(); this.weg = new Map(); const L = this.L, B = this.B = b => path.B(b);
    for (let s = path.sMin; s < path.sMax; s += 5) { const { p } = path.at(s, this.f), k = Math.floor(p[2] / 40); if (!this.weg.has(k)) this.weg.set(k, []); this.weg.get(k).push([p[0], p[1], p[2]]); }
    this.fass = []; this.dach = []; // Dächer unter der Strecke: Anfang, Ende, Höhe
  }
  // Tiefster Punkt der Strecke über einem Rechteck, rand: Abstand
  drunter(x, z, w, d, rand) { let y = Infinity; for (let k = Math.floor((z - d / 2 - rand) / 40); k <= Math.floor((z + d / 2 + rand) / 40); k++) for (const p of this.weg.get(k) || []) if (Math.abs(p[0] - x) < w / 2 + rand && Math.abs(p[2] - z) < d / 2 + rand && p[1] < y) y = p[1]; return y; }
  chunk(z) { const k = Math.floor(-z / 240); let c = this.haus.get(k); if (!c) this.haus.set(k, c = { P: [], N: [], V: [], B: [], C: [], M: [], I: [] }); return c; }
  viereck(c, q, n, uv, o, mass) { const s = c.P.length / 3; q.forEach((p, i) => { c.P.push(...p); c.N.push(n[0] * 127, n[1] * 127, n[2] * 127, 0); c.V.push(...uv[i]); c.B.push(...o.bau); c.C.push(...o.farbe); c.M.push(...mass); }); c.I.push(s, s + 1, s + 2, s, s + 2, s + 3); }
  // Haus: Umriss unten a, oben b (gegen den Uhrzeigersinn von oben, x/z), Höhen y0, y1
  turm(a, b, y0, y1, o, c = this.chunk(a[0][1])) {
    const n = a.length, h = y1 - y0; for (let i = 0; i < n; i++) { const j = (i + 1) % n, p = [a[i][0], y0, a[i][1]], q = [a[j][0], y0, a[j][1]], r = [b[j][0], y1, b[j][1]], s = [b[i][0], y1, b[i][1]], e = [q[0] - p[0], 0, q[2] - p[2]], f = [s[0] - p[0], h, s[2] - p[2]], N = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...N) || 1, w = Math.hypot(e[0], e[2]); if (w < .05) continue; this.viereck(c, [p, q, r, s], N.map(v => v / l), [[0, 0], [w, 0], [w, h], [0, h]], o, [w, h]); }
    const s = c.P.length / 3; b.forEach(p => { c.P.push(p[0], y1, p[1]); c.N.push(0, 127, 0, 0); c.V.push(p[0], p[1]); c.B.push(...o.bau); c.C.push(...o.farbe); c.M.push(1, 1); }); for (let i = 1; i < n - 1; i++) c.I.push(s, s + i, s + i + 1);
  }
  rechteck(x, z, w, d, t = 0) { const c = Math.cos(t), s = Math.sin(t); return [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => [x + a * w / 2 * c + b * d / 2 * s, z - a * w / 2 * s + b * d / 2 * c]); }
  art(r, { hell = .25 + r() * .4, neon = r() < .3 ? .5 + r() * .5 : 0, stil = r(), farbe } = {}) { const f = farbe || pick([[74, 82, 96], [96, 90, 92], [60, 70, 84], [104, 86, 76], [54, 60, 74], [82, 70, 84], [88, 98, 104]], r), h = pick([.52, .52, .9, .9, .08, .6, .82, .12], r); return { bau: [r() * 255, hell * 255, stil * 255, h * 255], farbe: [...f, neon * 255] }; }
  // Ein ganzes Haus mit Absätzen, Krone und Aufbauten
  gebaeude(x, z, w, d, h, r, o = this.art(r)) {
    const c = this.chunk(z), form = r(), R = this.rechteck; if (h > 150 && form < .22) { const n = 5, t = (r() - .5) * .9; for (let i = 0; i < n; i++) this.turm(R(x, z, w * .82, d * .82, t * i / n), R(x, z, w * .82, d * .82, t * (i + 1) / n), h * i / n, h * (i + 1) / n, { ...o, farbe: [...o.farbe.slice(0, 3), 0] }, c); } // verdreht
    else if (h > 120 && form < .4) this.turm(R(x, z, w, d), R(x, z, w * .6, d * .6), 0, h, o, c); // läuft spitz zu
    else if (h > 90 && form < .56) { const n = 10, g = q => Array.from({ length: n }, (_, i) => { const a = i / n * 2 * PI; return [x + Math.sin(a) * w * q / 2, z + Math.cos(a) * d * q / 2]; }); this.turm(g(1), g(1), 0, h, o, c); }
    else { const n = h > 70 ? 1 + Math.floor(r() * 3) : 1; let y = 0, q = 1; for (let i = 0; i < n; i++) { const e = i === n - 1 ? h : h * (i + 1) / n * (.85 + r() * .2); this.turm(R(x, z, w * q, d * q), R(x, z, w * q, d * q), y, e, o, c); y = e; q *= .74 + r() * .12; } }
    if (h > 40) { const k = this.art(r, { hell: 0, neon: 0 }); for (let i = 0; i < 2; i++) { const a = x + (r() - .5) * w * .3, b = z + (r() - .5) * d * .3, e = 3 + r() * 5; this.turm(R(a, b, 5 + r() * 5, 4 + r() * 5), R(a, b, 5, 4), h, h + e, k, c); } if (h > 170 && r() < .6 && this.drunter(x, z, 4, 4, 34) > 1e4) { const e = 18 + r() * 42; this.turm(R(x, z, 1.8, 1.8), R(x, z, .5, .5), h, h + e, k, c); this.lichter.push([x, h + e, z]); } }
  }
  *bloecke() { // das Straßennetz füllen
    const r = rng(404); for (let iz = -12; iz < 34; iz++) for (let ix = -8; ix < 8; ix++) {
      const X = (ix + .5) * GX, Z = -(iz + .5) * GZ, W = GX - 37, D = GZ - 27, nah = Math.abs(X) < 200, nx = nah && r() < .6 ? 2 : 1, nz = r() < .62 ? 2 : 1; if (Z - D / 2 < UFER || Z < ANFANG) continue;
      const a = Math.abs(X), hoch = Z > -640 ? [70, 190] : Z > -2240 ? a < 330 ? [170, 470] : [90, 330] : [40, 170];
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        const w = W / nx - (nx > 1 ? 3 : 0), d = D / nz - (nz > 1 ? 3 : 0), x = X + (i - (nx - 1) / 2) * W / nx, z = Z + (j - (nz - 1) / 2) * D / nz; let h = hoch[0] + (hoch[1] - hoch[0]) * r() ** 1.7; if (Z < -640 && Z > -2240 && a < 420 && r() < .36) h = 480 + r() * 250; const y = this.drunter(x, z, w, d, 26);
        if (y < 1e4) { if (y < 30) { if (this.drunter(x, z, w, d, 9) < 30) continue; } else { h = Math.min(h, y - 16 - r() * 50); if (h < 12) continue; } } this.gebaeude(x, z, w, d, h, r);
      }
    } yield 0;
  }

  *build() {
    const P = this.path, B = this.B, L = this.L; let n = 0; this.lichter = [];
    for (const [a, b] of this.spans()) for (let q = a; q < b - .1; q += 72) { const e = Math.min(b, q + 72); this.road(q, e); this.deck(q, e); if (++n % 5 === 0) yield n / 160; }
    yield .5; yield* this.bloecke(); yield .6; this.nadel(); this.daecher(); yield .62; viertel(this); yield .66; this.funkturm(); yield .72; this.bahnhof(); this.baustelle(); yield .8; this.start(); this.schilder(); yield .86; this.raender(); this.boden(); this.fluss(); this.life(); yield .92;
    for (const [k, c] of this.haus) { const g = new THREE.BufferGeometry(), at = (m, a, T1, s, norm = true) => g.setAttribute(m, new THREE.BufferAttribute(new T1(a), s, norm)); at('position', c.P, Float32Array, 3, false); at('normal', c.N, Int8Array, 4); at('uv', c.V, Float32Array, 2, false); at('bau', c.B, Uint8Array, 4); at('farbe', c.C, Uint8Array, 4); at('mass', c.M, Float32Array, 2, false); g.setIndex(c.I); g.computeBoundingSphere(); const m = new THREE.Mesh(g, S.fassade); m.matrixAutoUpdate = false; this.group.add(m); this.fass.push({ mesh: m, z: -(k + .5) * 240 }); } this.haus.clear(); yield .97;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(6000, 32, 20), S.nacht); this.sky.frustumCulled = false; this.sky.renderOrder = -5; this.group.add(this.sky); this.dampf = new Gischt(this.group, 60); yield 1;
  }

  // Was neben und unter der Fahrbahn hängt, je Abschnitt
  deck(q0, q1) {
    const L = this.L, B = this.B, k = new Kit(6000), g = new Glow(), len = q1 - q0, z = -len / 2, mid = (q0 + q1) / 2; k.seg = 12; let view = 460; const every = (step, fn, off = 0) => { for (let q = Math.ceil((q0 - off) / step) * step + off; q < q1 - .3; q += step) fn(-(q - q0), Math.round((q - off) / step), q); };
    const punkte = (color, step = 8, e = .85) => every(step, (q, i) => { for (const x of [-1, 1]) { k.set(DARK, { g: .6 }).box(x * 3.7, .16, q, .16, .7, .2); k.set(color, { e, p: .6, ph: i / 8 }).box(x * 3.7, .6, q, .2, .2, .5); } });
    const lamp = (x, q, c = WARM, X = 5.6) => { X *= x; k.set(DARK, { g: .6 }).box(X, 3.6, q, .18, 7.2, .18); k.beam([X, 7.1, q], [X - x * 2, 7.6, q], .14); k.set('#fff2d8', { e: 1 }).box(X - x * 2, 7.5, q, .9, .12, .34); k.light(X - x * 2, 7, q, c, 5, 17); g.disc([X - x * 2, 7.4, q + .1], [1, 0, 0], [0, 1, 0], c, .5); g.band([X - x * 2, 7.4, q], [X - x * 2.4, .1, q], [.3, 0, 0], [2.8, 0, 0], c, .16, 0); };
    const gelaender = (X, c) => { every(3, q => { for (const x of [-1, 1]) k.set(STEEL, { g: .6 }).box(x * X, .55, q, .08, 1.1, .08, 'u'); }); for (const x of [-1, 1]) { k.set('#9aa3aa', { g: .85 }).box(x * X, 1.12, z, .13, .1, len, 'fb'); if (c) k.set(c, { e: .85 }).box(x * (X - .1), .3, z, .06, .08, len, 'fb'); } };
    if (mid < B(27)) { // Avenue
      k.set('#77736e', { l: T.beton, uv: .2, g: .3 }); for (const x of [-1, 1]) k.box(x * 3.95, -.08, z, 1, .5, len, 'fbu'); punkte('#ffb45a'); every(44, (q, i) => lamp(i % 2 ? 1 : -1, q, WARM, 4.3), 12);
    } else if (mid < B(33.4)) { // Bogen vom Boden an die Wand
      k.set('#33393f', { l: T.blech, uv: .1, g: .5 }).box(0, -.9, z, 7.8, 1, len, 'fb'); every(5, (q, i) => { for (const x of [-1, 1]) { k.set('#4a545c', { g: .5, l: T.blech }).box(x * 4.1, .1, q, .5, 1.6, .6); k.set(i % 2 ? CYAN : PINK, { e: 1, p: 1, ph: i / 8 }).box(x * 4.1, 1, q, .3, .2, 2.6); } }); view = 700;
    } else if (mid < B(63)) { // Bahn an der Fassade
      view = 760; k.set('#39424b', { l: T.blech, uv: .1, g: .7 }); for (const x of [-1, 1]) k.box(x * 4, -.5, z, 1, 1.1, len, 'fbu'); for (const x of [-1, 1]) { k.set(x > 0 ? PINK : CYAN, { e: .9 }).box(x * 4.52, -.05, z, .1, .22, len, 'fb'); k.set('#8a949b', { g: .8 }).box(x * 7.4, -.7, z, .2, .3, len, 'fb'); }
      every(16, (q, i) => { k.set('#4d5760', { l: T.blech, uv: .1, g: .5 }); for (const x of [-1, 1]) k.box(x * 13, -.9, q, 17, .5, 1.1); }); punkte('#ffb45a'); every(64, (q, i) => { for (const x of [-1, 1]) { k.set(STEEL, { l: T.blech, uv: .15, g: .6 }).box(x * 7.6, 4, q, .5, 10.4, .7); k.beam([x * 7.6, 6.4, q], [x * 5, 9.2, q], .3); } k.box(0, 9.3, q, 15.7, .6, .8); k.set(i % 2 ? CYAN : PINK, { e: 1, p: .7, ph: i / 4 }).box(0, 8.9, q, 13.6, .2, .4); k.light(0, 7.6, q, i % 2 ? CYAN : PINK, 5, 20); }, 20);
    } else if (mid < B(L.turm[0])) { // Laufsteg über den Dächern
      k.set('#343c44', { l: T.riffel, uv: .4, g: .55 }); for (const x of [-1, 1]) k.box(x * 4.5, -.14, z, 2.1, .34, len, 'fbu'); k.set('#2c333a', { l: T.blech, uv: .1, g: .5 }).box(0, -.8, z, 9.4, .5, len, 'fbt'); gelaender(5.5, mid < B(80) ? CYAN : PINK); every(36, (q, i) => lamp(i % 2 ? 1 : -1, q, i % 2 ? '#ff7ab8' : '#7fe6ff', 5.5), 16);
    } else if (mid < B(L.turm[1] - 2)) { // Halter am Funkturm
      every(8, (q, i) => { k.set('#3d464d', { g: .5, l: T.blech }).box(0, -.8, q, 6.4, .6, .6); for (const x of [-1, 1]) k.beam([x * 2.8, -.8, q], [x * .9, -2.6, q], .34); }); punkte(CYAN); view = 560;
    } else if (mid < B(L.bahn[1])) { // Hochbahn
      k.set('#4a5a66', { l: T.blech, uv: .12, g: .5 }); for (const x of [-1, 1]) { k.box(x * 3.95, -.7, z, .5, 1.9, len, 'fb'); k.box(x * 9.6, -.7, z, .5, 1.9, len, 'fb'); } k.set('#59524c', { l: T.fels, uv: .2, g: .15 }); every(2.4, q => { for (const x of [-1, 1]) k.box(x * 6.8, -.1, q, 5, .24, .7, 'u'); }); k.set('#aab4ba', { g: 1 }); for (const x of [-1, 1]) for (const d of [5.9, 7.7]) k.box(x * d, .12, z, .16, .2, len, 'fb'); punkte('#ffb45a');
      every(26, (q, i, s) => { this.path.at(s, this.f); const y = this.f.p[1]; k.set('#3f4d58', { l: T.blech, uv: .1, g: .5 }).box(0, -1.9, q, 20.6, 1, 1.4); for (const x of [-1, 1]) { k.box(x * 8, -y / 2 - 1, q, 1.5, y - 1, 1.5); k.beam([x * 8, -7, q], [x * 2.4, -2.2, q], .5); } }); every(52, (q, i) => { for (const x of [-1, 1]) { k.set(STEEL, { g: .5, l: T.blech }).box(x * 10.6, 4, q, .4, 10.4, .5); } k.box(0, 9.2, q, 21.6, .4, .5); k.set('#fff0cf', { e: .95 }); for (const x of [-1, 1]) k.box(x * 4.6, 8.9, q, 3, .14, .4); k.light(0, 8, q, '#ffd9a0', 5, 24); }, 30);
    } else if (mid < B(L.shore)) { // Stahlgerippe der Baustelle
      k.set('#a8562c', { l: T.blech, uv: .12, g: .4 }); for (const x of [-1, 1]) { k.box(x * 4, -.5, z, .6, 1.4, len, 'fb'); } k.set('#8a6242', { l: T.fels, uv: .16, g: .2 }); every(1.4, q => { for (const x of [-1, 1]) k.box(x * 5.2, -.14, q - .5, 1.7, .14, 1.2, 'u'); }); every(9, q => k.set('#a8562c', { l: T.blech, uv: .12, g: .4 }).box(0, -1.5, q, 13, .8, .6)); punkte('#ffb45a'); every(40, (q, i) => lamp(i % 2 ? 1 : -1, q, '#fff0d8', 6), 10); view = 520;
    } else { // Brücke am Fluss
      k.set('#8d8780', { l: T.beton, uv: .1, g: .3 }); for (const x of [-1, 1]) k.box(x * 5.2, -.14, z, 3.5, .5, len, 'fbu'); k.set('#5b6066', { l: T.beton, uv: .1 }).box(0, -1.3, z, 12, 1.8, len, 'fbt'); gelaender(6.7, WARM); every(48, (q, i) => { lamp(1, q, WARM, 6.6); lamp(-1, q, WARM, 6.6); }, 9); every(64, (q, i, s) => { this.path.at(s, this.f); const y = this.f.p[1] + 8; k.set('#8d8780', { l: T.beton, uv: .06, g: .2 }); k.box(0, -y / 2 - 2, q, 7, y, 3); k.box(0, -3, q, 11, 2, 3.4); }); view = 620;
    }
    this.add(k.finish(this.E, q0), M.werk, q0, q1, view); if (g.i.length) this.add(g.finish(this.E, q0), M.glow, q0, q1, 330, 5);
  }

  // Nadelturm: Die Vorderseite ist genau die Strecke, nach hinten geht er bis zur Absprungkante
  nadel() {
    const P = this.path, B = this.B, c = this.chunk(-900), f = newFrame(), s0 = B(33.4), s1 = B(65.4), zb = -1022, o = { bau: [31, 118, .7 * 255, .52 * 255], farbe: [58, 68, 88, 235] }, N = 64, R = []; this.zb = zb;
    P.at(s0, f); const fuss = [f.p[0], f.p[1] - f.u[1] * 1.3, f.p[2] - f.u[2] * 1.3], unten = [fuss[1], fuss[2] + fuss[1] * .1216]; const breit = y => 42 - 22 * clamp(y / 676);
    R.push([0, 0, unten[1], 0]); for (let i = 0; i <= N; i++) { const s = s0 + (s1 - s0) * i / N; P.at(s, f); R.push([f.p[0] - f.u[0] * 1.3, f.p[1] - f.u[1] * 1.3, f.p[2] - f.u[2] * 1.3, s - s0 + unten[0]]); } R[0][0] = R[1][0]; const top = R.at(-1), H = R.at(-1)[3];
    for (let i = 1; i < R.length; i++) { const a = R[i - 1], b = R[i], wa = breit(a[1]), wb = breit(b[1]), n = [0, -(b[2] - a[2]), b[1] - a[1]], l = Math.hypot(...n), nn = n.map(v => v / l); this.viereck(c, [[a[0] - wa, a[1], a[2]], [a[0] + wa, a[1], a[2]], [b[0] + wb, b[1], b[2]], [b[0] - wb, b[1], b[2]]], nn, [[42 - wa, a[3]], [42 + wa, a[3]], [42 + wb, b[3]], [42 - wb, b[3]]], { bau: o.bau, farbe: [58, 68, 88, 0] }, [84, H + 30]);
      if (b[1] - a[1] < .02) continue; for (const x of [-1, 1]) { const q = [[a[0] + x * wa, a[1], a[2]], [a[0] + x * wa, a[1], zb], [b[0] + x * wb, b[1], zb], [b[0] + x * wb, b[1], b[2]]]; if (x < 0) q.reverse(); const uv = q.map(p => [-p[2] - 600, p[1]]); this.viereck(c, q, [x, .03, 0], uv, { bau: o.bau, farbe: [50, 60, 80, 0] }, [900, 900]); } }
    const y = top[1], w = breit(y); this.viereck(c, [[top[0] - w, y, top[2]], [top[0] + w, y, top[2]], [top[0] + w, y, zb], [top[0] - w, y, zb]], [0, 1, 0], [[0, 0], [44, 0], [44, 240], [0, 240]], { bau: o.bau, farbe: [70, 76, 88, 0] }, [1, 1]); this.viereck(c, [[top[0] + 42, 0, zb], [top[0] - 42, 0, zb], [top[0] - w, y, zb], [top[0] + w, y, zb]], [0, 0, -1], [[0, 0], [84, 0], [84, y], [0, y]], { bau: o.bau, farbe: [58, 68, 88, 0] }, [84, y]);
    // Neonkanten, Gesimse, Dach mit Landeplatz und Antenne
    const k = new Kit(9000), g = new Glow(); k.seg = 40; for (const x of [-1, 1]) { const col = x > 0 ? PINK : CYAN; for (let i = 2; i < R.length; i++) { const a = R[i - 1], b = R[i]; k.set(col, { e: 1, p: .6, ph: -i / 16 }).beam([a[0] + x * breit(a[1]), a[1], a[2] + .2], [b[0] + x * breit(b[1]), b[1], b[2] + .2], .9); } k.set(col, { e: 1 }).box(top[0] + x * w, y + .4, (top[2] + zb) / 2, .7, .7, top[2] - zb); }
    this.dach.push({ x: top[0], y, z0: top[2] - 6, z1: zb + 4, w: w * 2 - 2, t: 0, rot: 0, len: top[2] - zb }); const lz = -905, m = [-14, y + .3, lz]; k.set('#3a424a', { l: T.beton, uv: .1, g: .4 }).cyl(m[0] + top[0], y + .3, lz, 5.6, .6, 'y', 28); k.set('#f3efe6', { e: .7 }).ring(m[0] + top[0], y + .66, lz, 0, 0, 3, 3); k.push().move(m[0] + top[0], y + .66, lz).turn('x', PI / 2).set(GELB, { e: .85 }).ring(0, 0, 0, 4.7, .16, 30, 6).pop(); k.set('#f3efe6', { e: .7 }); for (const x of [-1, 1]) k.box(m[0] + top[0] + x * 1.2, y + .64, lz, .5, .08, 3.6); k.box(m[0] + top[0], y + .64, lz, 2.4, .08, .5);
    this.add(k.geometry(), M.werk, B(-20), B(84), 3000); this.spitze = [top[0] + 14, y, -1000]; const a = new Kit(2000); a.group(this.spitze[0], y, -1000, () => { for (const [h, r, r2] of [[0, 1.6, 1.1], [26, 1, .6], [48, .5, .2]]) a.set('#c8d0d6', { l: T.blech, g: .7 }).cyl(0, h + 12, 0, r, 26, 'y', 10, r2); a.set('#ff3b2e', { e: 1, p: .9 }).ball(0, 74, 0, .9, 10); for (const h of [12, 26, 38, 50]) a.ring(0, h, 0, 0, 0, 3, 3), a.push().move(0, h, 0).turn('x', PI / 2).set(h % 4 ? CYAN : PINK, { e: 1, p: .8 }).ring(0, 0, 0, 1.9, .16, 18, 6).pop(); }); this.add(a.geometry(), M.werk, B(-20), B(84), 3000);
  }

  // Unter jedem Stück Strecke zwischen zwei Lücken steht ein eigenes Hochhaus
  daecher() {
    const P = this.path, B = this.B, L = this.L, r = rng(12), cut = [L.daecher[0] + 1.25, ...this.data.gaps.filter(g => g.beat < 130).flatMap(g => [g.beat, g.end]), 133.4], f = newFrame();
    for (let i = 0; i < cut.length; i += 2) {
      const a = B(cut[i]) + .2, b = B(cut[i + 1]) - .2; let y = Infinity; for (let s = a; s <= b; s += 3) y = Math.min(y, P.at(s, f).p[1]); y -= 1.5; const p = [...P.at(a, f).p], q = [...P.at(b, f).p], len = Math.hypot(q[0] - p[0], q[2] - p[2]), rot = Math.atan2(-(q[0] - p[0]), -(q[2] - p[2])), x = (p[0] + q[0]) / 2, z = (p[2] + q[2]) / 2, w = [38, 32, 40, 34, 42][i / 2 % 5], o = this.art(r, { hell: .5, neon: .95, stil: [.1, .8, .55, .3, .1][i / 2 % 5], farbe: [[86, 80, 92], [66, 78, 92], [98, 82, 78], [60, 72, 84], [84, 76, 88]][i / 2 % 5] });
      o.bau[3] = [.9, .52, .1, .6, .88][i / 2 % 5] * 255; const R = (g, h = 0) => this.rechteck(x, z, w + g, len + h, rot); this.turm(R(6, 0), R(0), 0, y - 60, o, this.chunk(z)); this.turm(R(0), R(0), y - 60, y, o, this.chunk(z)); this.dach.push({ x, y, z, w, len, rot, i });
    }
    // Aufbauten: Wassertank, Klimageräte, Oberlichter, Antennen, Dachgarten
    this.dach.forEach((d, n) => {
      const k = new Kit(9000), g = new Glow(), z = d.z ?? (d.z0 + d.z1) / 2; k.seg = 30; k.push().move(d.x, d.y, z).turn('y', d.rot); const W = d.w / 2, E = d.len / 2; k.set('#6d747c', { l: T.beton, uv: .2, g: .3 }); for (const x of [-1, 1]) k.box(x * (W - .3), .6, 0, .6, 1.2, d.len); 
      for (let q = -E + 8; q < E - 6; q += 11 + r() * 8) for (const x of [-1, 1]) { const X = x * (9.4 + r() * Math.max(0, W - 13)), a = r(); if (n === 0 && x < 0 && Math.abs(z + q + 905) < 9) continue; if (n === 0 && x > 0 && z + q < -985) continue;
        const w = new THREE.Vector3(X, 0, q).applyMatrix4(k.m); if (this.drunter(w.x, w.z, 5, 5, 6.4) < 1e4) continue; // nichts darf der Strecke zu nahe kommen
        k.group(X, 0, q, () => { if (a < .24) { k.set('#8a949a', { l: T.blech, uv: .3, g: .5 }).rbox(0, 1.1, 0, 3.4, 2.2, 2.6, .1, 1); k.set('#3a434a').cyl(-.8, 2.3, 0, .7, .2, 'y', 14); k.cyl(.8, 2.3, 0, .7, .2, 'y', 14); } else if (a < .4) { k.set('#7a5638', { l: T.fels, uv: .3, g: .2 }).cyl(0, 5, 0, 1.9, 3.8, 'y', 16); k.set('#5a4636').cyl(0, 7.5, 0, 2.1, 1.3, 'y', 16, .2); k.set(STEEL); for (const s of [-1, 1]) for (const t of [-1, 1]) k.beam([s * 1.5, 0, t * 1.5], [s * 1.2, 3.2, t * 1.2], .18); } else if (a < .62) { k.set('#ffd08a', { e: .75, l: T.fenster, uv: .5 }).box(0, .7, 0, 3.6, 1.3, 4.4); k.light(0, 3, 0, WARM, 5, 14); } else if (a < .8) { k.set('#55606a', { g: .5 }).box(0, .35, 0, 3.8, .7, 3); for (let j = 0; j < 4; j++) k.set(['#4f8a48', '#6ea04c', '#3f7a52'][j % 3], { g: .1 }).ball((j - 1.5) * .9, 1.2, (r() - .5) * 1.6, .7 + r() * .3, 8); k.set(WARM, { e: .9 }).ball(-1.6, 1.7, 1, .16, 8); } else { k.set('#aab4ba', { g: .8 }).cyl(0, 4, 0, .1, 8, 'y', 6); for (const h of [5, 6.2, 7.2]) k.box(0, h, 0, 2.2, .07, .07); k.set('#ff3b2e', { e: 1, p: .8 }).ball(0, 8.2, 0, .24, 8); } }); if (a > .6 && r() < .7) this.schlote.push(new THREE.Vector3(X, 3, q).applyMatrix4(k.m)); }
      k.pop(); const s = [P.sOf?.(0), 0]; void s; const [b0, b1] = n ? [B(60), B(L.turm[0])] : [B(58), B(84)]; this.add(k.geometry(), M.werk, b0, b1, 900); if (g.i.length) this.add(g.finish(), M.glow, b0, b1, 500, 5);
    });
    // Stützen zwischen Laufsteg und Dach
    const k = new Kit(6000); for (let b = 66; b < 133; b += .9) { const g = this.data.gaps.concat(this.data.flights).some(c => b > c.beat - .1 && b < c.end + .1); if (g) continue; const s = B(b), p = [...P.at(s, f).p], d = this.dach.find(d => { const z = d.z ?? (d.z0 + d.z1) / 2; return Math.abs(p[2] - z) < d.len / 2 + 1; }); if (!d || p[1] - d.y < 2) continue; k.set('#4b545c', { g: .5, l: T.blech }); for (const x of [-1, 1]) k.beam([p[0] + x * 4, d.y, p[2]], [p[0] + x * 4, p[1] - .6, p[2]], .4); } if (k.n) this.add(k.geometry(), M.werk, B(60), B(L.turm[0]), 800);
  }

  // Funkturm: runder Schaft, die Bahn windet sich außen herum. Neonspiralen laufen mit nach unten
  funkturm() {
    const P = this.path, B = this.B, hall = (h, f) => P.hall(h, f), a = P.hOf(B(137.6)), b = P.hOf(B(162.4));
    for (let q = a; q < b; q += 60) { const k = new Kit(6000), L = Math.min(60, b - q); k.seg = 6; k.set('#46525e', { l: T.blech, uv: .16, g: .8 }).cyl(0, 0, -L / 2, 3.1, L, 'z', 18, 3.1, false);
      for (let j = 0; j < 4; j++) { let p = null; for (let z = 0; z <= L + .01; z += 3) { const w = j / 4 * 2 * PI + (q + z) * .06, c = [Math.cos(w) * 3.14, Math.sin(w) * 3.14, -z]; if (p) k.set(j % 2 ? CYAN : PINK, { e: .9, p: .55, ph: -(q + z) / 60 }).beam(p, c, .26, 6); p = c; } } for (let z = Math.ceil(q / 15) * 15 - q; z < L; z += 15) { k.set('#7d8a94', { l: T.blech, g: .7 }).ring(0, 0, -z, 3.5, [.9, 1.3], 20, 0, 0, PI * 2, true); k.light(0, 6, -z, '#8fd8ff', 3, 14); } this.add(k.finish(hall, q), M.werk, B(118), B(172), 3000); }
    // Oben: Halterung am letzten Dach, unten: Sockel auf dem Bahnhof
    const A = hall(a, newFrame()), Z = hall(b, newFrame()), k = new Kit(3000), d = this.dach.at(-1); k.set('#4a545c', { l: T.blech, uv: .1, g: .5 }); for (const x of [-1, 1]) for (const y of [0, 24, 48]) k.beam([A.p[0] + x * 2.6, A.p[1] - y, A.p[2] - y * .1], [A.p[0] + x * 8, d.y - 14 - y, d.z - d.len / 2 + 1], .8); k.set('#59636b', { l: T.beton, uv: .1 }).cyl(Z.p[0], Z.p[1] / 2 - 1, Z.p[2], 6, Z.p[1], 'y', 20, 4); this.add(k.geometry(), M.werk, B(110), B(176), 2000);
  }

  bahnhof() { // Haltestelle am Anfang der Hochbahn: Dächer links und rechts, Leute warten nicht, sie jubeln
    const P = this.path, B = this.B, s = B(196.4), k = new Kit(9000), r = rng(8), L = 60; for (const x of [-1, 1]) { k.set('#7d7a78', { l: T.beton, uv: .2, g: .3 }).box(x * 14.2, .5, -L / 2, 7, 1.4, L); k.set(GELB, { e: .5 }).box(x * 10.9, 1.22, -L / 2, .4, .06, L); k.set('#3b5360', { l: T.welle, uv: .2, g: .5 }).box(x * 14, 6.4, -L / 2, 8, .3, L); k.set('#fff0cf', { e: .9 }).box(x * 12.6, 6.18, -L / 2, .4, .1, L - 4); for (let q = 4; q < L; q += 13) { k.set(STEEL, { g: .6 }).box(x * 16.6, 3.6, -q, .3, 5.4, .3); k.light(x * 12.6, 5.4, -q, WARM, 5, 13); for (let i = 0; i < 3; i++) { const X = x * (12 + r() * 3.4), Z = -q - 2 - r() * 9; k.set(pick(['#d8553a', '#3f7fb0', '#e0b040', '#6a9a5a', '#c8c0b4'], r), { g: .2 }).capsule(X, 2, Z, .3, .9, 'y', 8); k.set('#e0b090').ball(X, 2.95, Z, .24, 8); } } } this.add(k.finish(this.E, s), M.werk, s, s + L, 420);
  }

  baustelle() { // Rohbau unter der Strecke, Kräne darüber
    const P = this.path, B = this.B, f = newFrame(), cut = [203.8, ...this.data.gaps.filter(g => g.beat > 206).flatMap(g => [g.beat, g.end]), 247.9], r = rng(21), ROST = '#a8562c';
    for (let i = 0; i < cut.length; i += 2) for (let a = B(cut[i]), e = B(cut[i + 1]); a < e - 6; a += 70) {
      const b = Math.min(e, a + 70), k = new Kit(9000); k.seg = 40; const n = Math.max(1, Math.round((b - a) / 16)); let last = null; for (let j = 0; j <= n; j++) { const s = a + .6 + (b - a - 1.2) * j / n; P.at(s, f); const l = Math.hypot(f.t[0], f.t[2]), R = [-f.t[2] / l, f.t[0] / l], at = (x, y) => [f.p[0] + R[0] * x, y, f.p[2] + R[1] * x], y1 = f.p[1] - 1.9, now = []; for (const x of [-13, -6.4, 6.4, 13]) { k.set(ROST, { l: T.blech, uv: .12, g: .4 }).beam(at(x, -1), at(x, y1 + (Math.abs(x) > 10 ? -7 : 0)), .8); } for (let y = y1; y > 0; y -= 9) { const w = y > y1 - 2 ? 6.4 : 13; k.set(ROST, { l: T.blech, uv: .12, g: .4 }).beam(at(-w, y), at(w, y), .6); now.push([at(-w, y), at(w, y), at(-6.4, y), at(6.4, y)]); } if (last) now.forEach((q, i) => { const p = last[i]; if (!p) return; for (let c = 0; c < 4; c++) k.beam(p[c], q[c], .5); if (i % 2) { k.set('#6f6a64', { l: T.beton, uv: .1, g: .2 }).face(p[0], [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]], [q[0][0] - p[0][0], q[0][1] - p[0][1], q[0][2] - p[0][2]]); k.set(ROST, { l: T.blech, uv: .12, g: .4 }); } if (i && now[i - 1]) k.beam(p[c0(i)], now[i - 1][c0(i)], .3); }); last = now; }
      for (let y = 8; y < 46; y += 12) { P.at((a + b) / 2, f); k.light(f.p[0], y, f.p[2], '#ffd9a0', 7, 26); } this.add(k.geometry(), M.werk, a, b, 700);
    }
    for (const [b, side, h] of [[210, 1, 52], [217, -1, 60], [223, 1, 46], [230, -1, 56], [239.500, 1, 50], [246, -1, 64]]) { // Kräne: Ausleger quer über der Strecke
      const s = B(b), k = new Kit(6000), m = this.up(s), y0 = -m.elements[13], G = GELB, H = h; k.push(); k.m.multiply(m); k.seg = 60; const X = side * 21; k.set(G, { g: .5, l: T.blech, uv: .1 }); for (const x of [-1, 1]) for (const z of [-1, 1]) k.beam([X + x, y0, z], [X + x, H, z], .34); for (let y = y0, i = 0; y < H - 4; y += 4, i++) for (const z of [-1, 1]) k.beam([X + (i % 2 ? 1 : -1), y, z], [X + (i % 2 ? -1 : 1), y + 4, z], .2); const u = -side; for (const [dy, dz] of [[0, -1], [0, 1], [2.4, 0]]) k.beam([X - u * 14, H + dy, dz], [X + u * 44, H + dy, dz], .34); for (let q = -12; q < 42; q += 3.4) { k.beam([X + u * q, H, -1], [X + u * (q + 1.7), H + 2.4, 0], .16); k.beam([X + u * (q + 1.7), H + 2.4, 0], [X + u * (q + 3.4), H, 1], .16); } k.beam([X, H, 0], [X, H + 9, 0], .8); k.beam([X, H + 9, 0], [X + u * 34, H + 2.4, 0], .14); k.beam([X, H + 9, 0], [X - u * 13, H + 1, 0], .14); k.set('#77736e', { l: T.beton }).box(X - u * 12, H - 1, 0, 4, 3, 2.6); k.set('#e9e1d2', { g: .6 }).box(X + u * 2.4, H - 1.6, 1.6, 2.2, 2.4, 2.2); k.set('#ffe0a8', { e: .6 }).box(X + u * 2.4, H - 1.4, 2.72, 1.8, 1.2, .06); k.set('#ff3b2e', { e: 1, p: .9 }).ball(X, H + 9.6, 0, .6, 9).ball(X + u * 44, H + 1, 0, .5, 9);
      k.set('#dfe5e8', { g: .8 }).beam([X + u * 30, H, 0], [X + u * 30, H - 16, 0], .1); k.set(['#c8452c', '#7a8f4a', '#2f6f86'][Math.round(b) % 3], { l: T.blech, uv: .1, g: .5 }).box(X + u * 30, H - 17, 0, 9, 1.2, 1.2); k.pop(); this.add(k.geometry(), M.werk, s - 5, s + 5, 1100); }
  }

  start() { // Haltestelle am Anfang, darüber die 4
    const s = this.path.B(-2) - 15, k = new Kit(6000), m = this.up(s); k.push(); k.m.multiply(m); k.set('#3b434b', { l: T.blech, uv: .12, g: .5 }); for (const x of [-1, 1]) k.box(x * 6.4, 4.6, 0, .8, 10, .8); k.box(0, 9.7, 0, 14.4, 1, 1.4); k.set(CYAN, { e: 1, p: .6 }).box(0, 9.05, .2, 12, .18, .8); k.set(PINK, { e: 1, p: .6, ph: .5 }).box(0, 10.36, .2, 12, .18, .8); k.light(0, 7, 3, CYAN, 6, 20); k.pop(); this.add(k.geometry(), M.werk, s - 10, s + 10, 300);
    const n = this.add(letterGeo('4', .0036, [255, 108, 26], [205, 90, 84]), M.werk, s - 10, s + 10, 300); n.matrix.copy(m).multiply(new THREE.Matrix4().makeTranslation(0, 12.2, 0)); n.matrixWorldNeedsUpdate = true;
  }

  // Leuchtschrift und Videowände
  schilder() {
    const P = this.path, B = this.B, r = rng(66), A = { P: [], V: [], C: [], I: [] }, W = { P: [], V: [], B: [], I: [] }, k = new Kit(6000), f = newFrame(); k.seg = 60; const farben = [[255, 60, 130], [40, 225, 255], [255, 176, 40], [150, 90, 255], [90, 255, 150], [255, 90, 40]];
    const tafel = (o, a, b, wort) => { const q = FELD[wort], s = A.P.length / 3, c = pick(farben, r), t = r() * 255; [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([u, v]) => { A.P.push(o[0] + a[0] * u + b[0] * v, o[1] + a[1] * u + b[1] * v, o[2] + a[2] * u + b[2] * v); A.V.push(q[0] + (q[2] - q[0]) * u, q[1] + (q[3] - q[1]) * v); A.C.push(...c, t); }); A.I.push(s, s + 1, s + 2, s, s + 2, s + 3); };
    const wand = (o, a, b, bild) => { const s = W.P.length / 3, w = Math.hypot(...a), h = Math.hypot(...b); [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([u, v]) => { W.P.push(o[0] + a[0] * u + b[0] * v, o[1] + a[1] * u + b[1] * v, o[2] + a[2] * u + b[2] * v); W.V.push(u, v); W.B.push(bild, w, h); }); W.I.push(s, s + 1, s + 2, s, s + 2, s + 3); };
    // Avenue: senkrechte Schilder ragen aus den Fassaden, quer hängende Tafeln
    let n = 0; for (let z = 30; z > -590; z -= 17 + r() * 9) { const x = n % 2 ? 1 : -1, w = '|' + HOCH[n % HOCH.length], h = 13 + r() * 13, b = h * FELD[w][4], y = 9 + r() * 22, X = x > 0 ? 18.2 - b : -18.2; tafel([X, y, z], [b, 0, 0], [0, h, 0], w); k.set(DARK, { g: .5 }); for (const q of [.15, .85]) k.beam([x * 18.4, y + h * q, z - .2], [X + b / 2, y + h * q, z - .2], .2); k.box(X + b / 2, y + h / 2, z - .3, b + .3, h + .3, .3); n++; }
    for (const [z, x, i, w, h, y] of [[-60, 1, 0, 15, 24, 20], [-150, -1, 2, 16, 22, 26], [-262, 1, 3, 12, 30, 18], [-330, -1, 1, 18, 18, 30], [-430, 1, 4, 18, 18, 24], [-500, -1, 0, 14, 26, 22]]) { const X = x > 0 ? 18.6 - w * .74 : -18.6, a = [w * .74, 0, x * -w * .3]; wand([X, y, z + (x > 0 ? w * .15 : -w * .15)], a, [0, h, 0], i); k.set(DARK, { g: .5 }).beam([x * 18.6, y + h * .3, z - 1], [X + w * .37, y + h * .3, z - 1], .6); k.beam([x * 18.6, y + h * .8, z - 1], [X + w * .37, y + h * .8, z - 1], .6); }
    // Nadelturm: Videowände neben der Bahn, der Firmenname ganz oben
    [[38, 1, 3], [41.5, -1, 0], [45, 1, 2], [48.500, -1, 1], [52, 1, 0], [55.4, -1, 4]].forEach(([b, x, i]) => { P.at(B(b), f); const w = 13, h = 22, c = q => f.p[q] + f.r[q] * (x > 0 ? 8.6 : -8.6 - w) - f.u[q] * .5; wand([0, 1, 2].map(c), f.r.map(v => v * w), f.t.map(v => v * h), i); });
    P.at(B(58.6), f); for (const x of [-1, 1]) tafel([0, 1, 2].map(q => f.p[q] + f.r[q] * (x > 0 ? 7 : -21) - f.u[q] * .4), f.r.map(v => v * 14), f.t.map(v => v * 3.5), 'WOLFIKU');
    // Dächer: große Leuchtreklamen auf Gestellen, schräg zur Strecke
    [[70, -1, 2, 14, 11], [73.4, 1, 0, 14, 10], [87.500, 1, 1, 15, 12], [93, -1, 'NUDELN', 17, 0], [97, 1, 3, 9, 15], [104, -1, 0, 16, 11], [107.500, 1, 'HOTEL', 17, 0], [113.500, -1, 4, 14, 13], [116.5, 1, 'KINO', 17, 0], [122.500, -1, 1, 15, 12], [125.6, 1, 2, 14, 11], [130.5, -1, 'ROBO 24H', 17, 0]].forEach(([b, x, i, w, h]) => { const s = B(b), m = this.up(s).elements, d = this.dach.find(q => Math.abs(m[14] - (q.z ?? (q.z0 + q.z1) / 2)) < q.len / 2) || { y: m[13] - 3 }, wort = typeof i === 'string', H = wort ? w / 4 : h, y = m[13] + (wort ? 7.5 : 4.4), dreh = -x * .42, ex = [m[0] * Math.cos(dreh) + m[8] * Math.sin(dreh), 0, m[2] * Math.cos(dreh) + m[10] * Math.sin(dreh)], o = [m[12] + m[0] * x * 16.5 - ex[0] * w / 2, y, m[14] + m[2] * x * 16.5 - ex[2] * w / 2]; (wort ? tafel : wand)(o, ex.map(v => v * w), [0, H, 0], i); k.set('#4b545c', { g: .5, l: T.blech }); for (const q of [.12, .5, .88]) { const p = [o[0] + ex[0] * w * q + ex[2] * .5, 0, o[2] + ex[2] * w * q - ex[0] * .5]; k.beam([p[0], d.y, p[2]], [p[0], y + H, p[2]], .36); k.beam([p[0] + ex[2] * 5, d.y, p[2] - ex[0] * 5], [p[0], y + H * .6, p[2]], .24); } });
    // Hochbahn: Schilder an den Häusern
    n = 0; for (let b = 168; b < 203; b += 2.6) { const x = n % 2 ? 1 : -1, m = this.up(B(b)).elements, w = QUER[n % QUER.length], q = 15 + r() * 5, o = [m[12] + m[0] * (x * 24) - m[0] * q / 2, m[13] + 3 + r() * 12, m[14] + m[2] * x * 24 - m[2] * q / 2]; tafel(o, [m[0] * q, 0, m[2] * q], [0, q / 4, 0], w); k.set('#4b545c', { g: .5, l: T.blech }); for (const e of [.1, .9]) k.beam([o[0] + m[0] * q * e, 0, o[2] + m[2] * q * e - .4], [o[0] + m[0] * q * e, o[1] + q / 4, o[2] + m[2] * q * e - .4], .5); n++; }
    const g = (D, attrs) => { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(D.P, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(D.V, 2)); attrs(G); G.setIndex(D.I); G.computeBoundingSphere(); return G; };
    this.add(g(A, G => G.setAttribute('tone', new THREE.BufferAttribute(new Uint8Array(A.C), 4, true))), S.schrift, -1e9, 1e9, 1e9); this.add(g(W, G => G.setAttribute('bild', new THREE.Float32BufferAttribute(W.B, 3))), S.wand, -1e9, 1e9, 1e9); this.add(k.geometry(), M.werk, -1e9, 1e9, 1e9);
  }

  raender() { // Dachkanten leuchten gelb. Auf der Baustelle brechen dazu die Bretter weg
    const D = this.data, alt = this.data; this.data = { ...D, gaps: D.gaps.filter(g => g.beat > 206), flights: D.flights.filter(f => f.beat > 206) }; this.edges(); this.data = alt;
    for (const c of [...D.gaps, ...D.flights]) { if (c.beat > 206) continue; const k = new Kit(1500), g = new Glow(); for (const [s, d] of [[c.a, 1], [c.b, -1]]) { k.push().move(0, 0, -(s - c.a)); k.set('#ffc21a', { l: T.warn, uv: .3, g: .4, e: d > 0 ? .45 : .1 }).box(0, .012, d * .6, 6.8, .02, 1.2, 'u'); k.set(d > 0 ? F.YELLOW : '#ff8a2a', { e: .95, p: .4 }).box(0, -.16, d * .02, 11, .3, .1); k.set('#39424b', { l: T.blech, uv: .1, g: .5 }).box(0, -.8, d * .3, 11.2, 1, .5); k.pop(); } this.add(k.finish(this.E, c.a), M.frei, c.a, c.b, 420); g.band([-3.6, .05, 1.2], [3.6, .05, 1.2], [0, 0, 5], [0, 0, 5], F.YELLOW, .5, .5); this.add(g.finish(this.E, c.a), M.glowFrei, c.a, c.b, 420, 5); }
  }

  boden() { const g = sheet(30, 13, (i, j) => [(j - 6) * 170, BODEN, 1500 + (UFER - 1500) * i / 29, 0, 0]); this.netz = new THREE.Mesh(g, S.netz); this.netz.matrixAutoUpdate = false; this.group.add(this.netz); }
  fluss() { // Fluss, Kaimauer, Schiffe, Skyline am anderen Ufer
    const g = this.plane(); this.wasser = new THREE.Mesh(g, M.meer); this.wasser.matrixAutoUpdate = false; this.wasser.frustumCulled = false; this.group.add(this.wasser); const k = new Kit(6000), r = rng(31); k.seg = 200; k.set('#7d7974', { l: T.beton, uv: .06, g: .2 }).box(0, -5, UFER - 1.5, 2040, 10.4, 3); for (let x = -400; x < 400; x += 26) { k.set(DARK).box(x, 3, UFER + 2, .3, 6.4, .3); k.set(WARM, { e: 1 }).ball(x, 6.4, UFER + 2, .5, 8); }
    for (let i = 0; i < 7; i++) { const x = -320 + i * 96 + r() * 40, z = UFER - 90 - r() * 420; if (Math.abs(x + 230) < 60) continue; k.group(x, -7.6, z, () => { k.turn('y', r() * 6); k.set(pick(['#2f4a5a', '#8a3a2c', '#d8d0c0'], r), { g: .5 }).hull(0, 0, 0, [[2.6, 11, -.6], [3.6, 13, 2.6]], 2.3, 18); k.set('#efe7d8', { g: .4 }).rbox(0, 4, 2.4, 4.4, 3, 9, .3, 1); k.set('#ffd9a0', { e: .7 }).box(0, 4.3, 2.4, 4.5, .8, 7.6); }); } this.add(k.geometry(), M.werk, this.B(196), 1e9, 900);
    const u = new Kit(500); u.seg = 400; u.set('#5d5a56', { l: T.beton, uv: .05 }); for (const x of [-1, 1]) u.box(-200 + x * 700, -5, UFER - 900, 1080, 9, 1000); this.add(u.geometry(), M.werk, this.B(196), 1e9, 2000);
  }

  life() { // Hubschrauber mit Suchscheinwerfer, Autos auf der Avenue, rote Lichter auf den Spitzen
    const k = new Kit(3000); k.set('#1d3f5c', { g: .85 }).hull(0, 0, 0, [[.6, 2.2, -.9], [1.15, 3, 0], [.7, 2.2, .9]], 2.6, 20); k.set('#10161d', { g: 1 }).ball(0, .1, 1.6, 1, 14); k.set('#1d3f5c', { g: .8 }).beam([0, .4, -2], [0, .9, -8.4], .5, 10); k.box(0, 1.6, -8.4, .16, 1.9, 1); k.set('#f3efe6', { e: .3 }).box(0, .1, 0, 2.3, .3, 1.6); k.set(STEEL, { g: .8 }); for (const x of [-1, 1]) { k.beam([x * 1.1, -1.7, -2], [x * 1.1, -1.7, 2], .12, 6); k.beam([x * .7, -.8, 1], [x * 1.1, -1.7, 1], .09, 6); k.beam([x * .7, -.8, -1], [x * 1.1, -1.7, -1], .09, 6); } k.cyl(0, 1.3, 0, .14, .9, 'y', 8); k.set('#ff2030', { e: 1, p: 1 }).ball(1.2, .3, 0, .16, 8); k.set('#2050ff', { e: 1, p: 1, ph: .5 }).ball(-1.2, .3, 0, .16, 8);
    const mesh = (g, m, o = 0) => { const q = new THREE.Mesh(g, m); q.matrixAutoUpdate = false; q.frustumCulled = false; q.visible = false; q.renderOrder = o; this.group.add(q); return q; }; this.heli = mesh(k.geometry(), M.frei); const t = new Kit(300); t.set('#5a6570', { g: .6 }); for (let i = 0; i < 4; i++) t.group(0, 1.76, 0, () => t.turn('y', i * PI / 2).box(2.8, 0, 0, 5.4, .05, .34)); this.rotor = mesh(t.geometry(), M.frei);
    const g = new Glow(); for (let i = 0; i < 3; i++) { const a = i * PI / 3; g.band([0, 0, 0], [0, 0, 1], [.0, 0, 0], [Math.cos(a), Math.sin(a), 0], '#cfe6ff', .5, .12); } this.strahl = mesh(g.finish(), M.glowFrei, 6); const f = new Glow(); f.disc([0, .06, 0], [4.6, 0, 0], [0, 0, 6.4], '#cfe6ff', .5, 24); this.fleck = mesh(f.finish(), M.glowFrei, 6);
    const c = new Kit(3000); F.car(c); this.autos = new Pool(c.geometry(), 30); this.licht = new Pool(F.beams(.62), 30, M.glow); this.rueck = new Pool(F.tails(), 30, M.glow); this.group.add(this.autos.mesh, this.licht.mesh, this.rueck.mesh); const r = rng(3); this.fahrt = Array.from({ length: 26 }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (i % 4 < 2 ? 6.6 : 10.2), v: i % 2 ? 1 : -1, w: 9 + r() * 8, o: r() * 640, c: pick([TAXI, TAXI, [.9, .9, .94], [1, .2, .16], [.16, .42, 1], [.2, .22, .26]], r) }));
    const l = new Glow(); for (const [x, y, z] of this.lichter) { l.disc([x, y, z], [4, 0, 0], [0, 4, 0], '#ff2a20', .95, 8); } this.warn = mesh(l.finish(), M.glow, 5); this.warn.visible = true;
  }
  schlote = [];

  // ── Jedes Bild ──────────────────────────────────────────────────────────────
  update(g, dt, s, beat, cam, still) {
    const L = this.L, P = this.path, A = this.m3 ??= new THREE.Matrix4(), t = beat * BEAT, steil = beat > 34 && beat < 66 || beat > 132 && beat < 166, hin = Math.min(s, P.total + 30); for (const c of this.chunks) c.mesh.visible = c.b > hin - 60 && c.a < s + c.view;
    const hoch = cam.y > 200, weit = hoch ? 2300 : 1500; for (const c of this.fass) { const d = cam.z - c.z; c.mesh.visible = d > (steil || beat > 59 && beat < 67 ? -1500 : -260) && d < weit; }
    this.sky.position.copy(cam); const K = L.looks; let i = 1; while (i < K.length - 1 && beat > K[i][0]) i++; this.sun ??= new THREE.Vector3(.16, .16, -.97).normalize(); setLook(K[i - 1][1], K[i][1], clamp((beat - K[i - 1][0]) / (K[i][0] - K[i - 1][0])), 0, this.sun); U.uBlitz.value = 0;
    this.wasser.visible = beat > 190; if (this.wasser.visible) { this.wasser.matrix.makeTranslation(-230, -7.6, Math.min(cam.z, UFER) - 700); this.wasser.matrix.elements[14] = UFER - 7002; this.wasser.matrixWorldNeedsUpdate = true; } this.netz.visible = beat < 256; S.netz.uniforms.uRegen.value = ss(beat, 162, 172) * ss(beat, 212, 200);
    // Stromausfall: Die Dunkelheit läuft auf den Roboter zu. Am Funkturm geht das Licht von ihm aus wieder an
    const W = U.uWake.value, z0 = P.at(P.B(L.aus), this.f).p[2]; let strom = 1; if (beat > L.aus - 1.6 && beat < L.an) { const f = clamp((beat - L.aus + 1.6) / 2.2); W.set(z0 - 2400 * (1 - f) ** 1.6 + 700 * f, .10); strom = 1 - smooth(f * 1.5); } else if (beat >= L.an && beat < L.an + 7) { const f = (beat - L.an) / 7; W.set(-2160 - 2700 * f ** 1.25, .10); strom = smooth(f * 1.6); } S.nacht.uniforms.uStrom.value = strom; const mond = S.nacht.uniforms.uMond.value; if (beat > 27 && beat < 63) mond.set(-.10, .972, .214, .135); else mond.set(-.17, .30, -.94, .065); // im Aufstieg rennt man auf den Mond zu
    if (beat < (this.last ?? 0) - 1) { this.weg1 = beat > L.aus; this.weg2 = beat > L.an; this.klick = 0; this.dampf.clear(); } this.last = beat; if (beat > L.aus - 1.3 && !this.weg1) { this.weg1 = true; g.sound.sfx('stromaus'); g.shake = Math.max(g.shake, .5); } if (beat > L.an && !this.weg2) { this.weg2 = true; g.sound.sfx('stroman'); g.kick = 1; } if (beat > L.an && beat < L.an + 6) { const n = Math.floor((beat - L.an) * 1.34); if (n > this.klick) { this.klick = n; g.sound.sfx('licht', .7 - n * .06); } }
    this.crumble(g, s); this.warn.visible = strom > .3 && this.path.at(s, this.f) && Math.sin(t * 3.4) > -.2;
    // Hubschrauber begleitet den Roboter über die Dächer, bis der Strom ausfällt
    const da = ss(beat, 83, 87) * ss(beat, 126.8, 123); this.heli.visible = this.rotor.visible = this.strahl.visible = this.fleck.visible = da > .01; if (da > .01) { const b = beat - 83, m = this.up(s + 34 + 12 * Math.sin(b * .21), this.m5 ??= new THREE.Matrix4()), X = (Math.sin(b * .16 + 2.2) > 0 ? 1 : -1) * 0 + 15 * Math.sin(b * .17 + 1.7), y = 17 + 2 * Math.sin(b * .5) + (1 - da) * 60; m.multiply(A.makeTranslation(X, y, 0)).multiply(A.makeRotationZ(-.16 * Math.cos(b * .17 + 1.7))).multiply(A.makeRotationX(.14)).multiply(A.makeRotationY(PI)); this.heli.matrix.copy(m); this.rotor.matrix.copy(m).multiply(A.makeRotationY(g.time * 31)); this.heli.matrixWorldNeedsUpdate = this.rotor.matrixWorldNeedsUpdate = true;
      const q = P.at(s + 9 + 4 * Math.sin(b * .9), this.f), x = 1.4 * Math.sin(b * .7), z = [0, 1, 2].map(k => q.p[k] + q.r[k] * x + q.u[k] * .05); this.fleck.matrix.set(q.r[0], q.u[0], -q.t[0], z[0], q.r[1], q.u[1], -q.t[1], z[1], q.r[2], q.u[2], -q.t[2], z[2], 0, 0, 0, 1); const e = m.elements, von = this.v1 ??= new THREE.Vector3(), nach = this.v2 ??= new THREE.Vector3(); von.set(e[12], e[13] - 1.4, e[14]); nach.set(...z); this.strahl.matrix.lookAt(nach, von, this.v3 ??= new THREE.Vector3(0, 1, 0)).setPosition(von); this.strahl.matrix.multiply(A.makeScale(4, 4, von.distanceTo(nach))); this.fleck.matrixWorldNeedsUpdate = this.strahl.matrixWorldNeedsUpdate = true; }
    // Autos neben der Strecke
    const Q = [this.autos, this.licht, this.rueck]; for (const p of Q) p.begin(); if (beat < 62) for (const a of this.fahrt) { const z = 60 - ((a.o - a.v * a.w * t + 6400) % 640), v = a.v; A.set(v < 0 ? 1 : -1, 0, 0, a.x, 0, 1, 0, BODEN, 0, 0, v < 0 ? 1 : -1, z, 0, 0, 0, 1); if (cam.y < 60 && Math.abs(z - cam.z) > 520) continue; this.autos.add(A, a.c[0], a.c[1], a.c[2], 1); this.licht.add(A, 1, 1, 1, .7); if (v > 0) { A.multiply((this.m7 ??= new THREE.Matrix4()).set(-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, -2.3, 0, 0, 0, 1)); this.rueck.add(A, 1, 1, 1, .7); } } for (const p of Q) p.end();
    // Dampf aus den Schächten und Lüftern
    if (beat > 62 && beat < 134 && Math.random() < dt * 10 && this.schlote.length) { const v = this.schlote[Math.random() * this.schlote.length | 0]; if (Math.abs(v.z - cam.z) < 260) this.dampf.add([v.x, v.y, v.z], [(Math.random() - .5) * 2, 4 + Math.random() * 3, 1], 1.4, 6, 2.6, .24, -.6); } if (beat > 203 && beat < 250 && this.rauch && Math.random() < dt * 16) { const v = this.rauch[Math.random() * this.rauch.length | 0]; if (v.z < cam.z - 20 && v.z > cam.z - 420) this.dampf.add([v.x, v.y, v.z], [2 + Math.random() * 1.5, 3 + Math.random() * 2, .6], 1.6, 9, 4.5, .20, -.35); } this.dampf.update(dt * g.slow);
    const wind = beat < 26 ? .06 : beat < 60 ? .06 + .24 * ss(beat, 30, 60) : beat < 134 ? .3 : beat < 166 ? .42 * ss(beat, 132, 140) * ss(beat, 168, 160) + .1 : beat < 204 ? .24 : .12; g.sound.roar(['play', 'title', 'outro'].includes(g.state) ? wind : 0);
  }
}
const c0 = i => i % 4;
