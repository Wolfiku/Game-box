// ── Weltkarte: Insel mit sieben Orten ─────────────────────────────────────────
// Gescrollt wird mit dem normalen Scrollen des Browsers (#rail in index.html): Schwung und Einrasten sind so wie überall auf
// dem iPhone. Die Kamera liest jedes Bild den Scrollstand und folgt dem Finger eins zu eins.
import { THREE, U, M, TEX as T, rng } from './gl.js';
import { Kit, Glow, Pool } from './kit.js';
import { smooth, clamp, BEAT } from './path.js';
import { Sparks, motes, letterGeo } from './fx.js';
import { PLACES, BUILD, GAP, fahrt, plane } from './orte.js';

const PI = Math.PI, N = PLACES.length, W = GAP * (N - 1), $ = id => document.getElementById(id), ss = (x, a, b) => smooth(clamp((x - a) / (b - a))), lerp = (a, b, f) => a + (b - a) * f;
const KEY = [-.66, .60, .42], FOV = 36, PITCH = 21;
// Lichtstimmung je Ort: Wer nach rechts scrollt, reist vom Abend durch die Nacht in den Morgen
const LOOK = [
  { fogA: [.40, .25, .20], fogB: [1.05, .56, .34], zen: [.34, .24, .46], sky: [.44, .38, .50], ground: [.26, .17, .12], keyC: [2.7, 1.55, .78], env: [1, .72, .5], rim: [.18, .10, .05], night: .3, tint: [1.03, 1, .97] },
  { fogA: [.38, .20, .24], fogB: [1.05, .46, .42], zen: [.28, .20, .50], sky: [.42, .35, .54], ground: [.25, .15, .14], keyC: [2.5, 1.2, .74], env: [1, .62, .55], rim: [.18, .09, .08], night: .4, tint: [1.03, .99, 1] },
  { fogA: [.24, .16, .30], fogB: [.74, .34, .48], zen: [.16, .13, .42], sky: [.38, .35, .62], ground: [.18, .14, .18], keyC: [1.6, .78, .76], env: [.85, .62, .85], rim: [.12, .08, .16], night: .7, tint: [1.01, .99, 1.02] },
  { fogA: [.08, .10, .24], fogB: [.34, .26, .54], zen: [.04, .06, .24], sky: [.26, .31, .62], ground: [.12, .11, .18], keyC: [.62, .56, .92], env: [.6, .66, 1], rim: [.07, .08, .18], night: 1.05, tint: [1, 1, 1.03] },
  { fogA: [.07, .06, .19], fogB: [.30, .13, .40], zen: [.02, .03, .13], sky: [.25, .24, .56], ground: [.14, .10, .18], keyC: [.56, .52, .98], env: [.7, .6, 1], rim: [.09, .06, .17], night: 1.15, tint: [1.02, .99, 1.03] },
  { fogA: [.03, .10, .16], fogB: [.09, .29, .38], zen: [.01, .05, .12], sky: [.20, .34, .48], ground: [.10, .13, .16], keyC: [.52, .78, 1.02], env: [.55, .85, 1], rim: [.05, .10, .14], night: 1.05, tint: [.99, 1.01, 1.02] },
  { fogA: [.46, .36, .37], fogB: [1.2, .76, .56], zen: [.24, .42, .62], sky: [.50, .54, .66], ground: [.27, .21, .19], keyC: [2.4, 1.65, 1.12], env: [1, .88, .78], rim: [.16, .12, .10], night: .35, tint: [1.02, 1, .99] }
];

// ── Gelände ───────────────────────────────────────────────────────────────────
const r0 = rng(77), R = Array.from({ length: 4096 }, r0);
export const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), g = (p, q) => R[((q & 63) << 6) | (p & 63)]; return (g(i, j) * (1 - s) + g(i + 1, j) * s) * (1 - t) + (g(i, j + 1) * (1 - s) + g(i + 1, j + 1) * s) * t; };
export const fbm = (x, y, n) => { let v = 0, a = .5; for (let i = 0; i < n; i++) { v += vn(x, y) * a; x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; a /= 2; } return v; };
export const ridge = (x, y, n) => { let v = 0, a = .55, w = 1; for (let i = 0; i < n; i++) { const q = 1 - Math.abs(vn(x, y) * 2 - 1); v += q * q * a * w; w = Math.min(1, q * 1.4); x = x * 2.1 + 5.3; y = y * 2.1 + 1.9; a /= 2; } return v; };
export const along = (x, a) => { const u = clamp(x / GAP, 0, N - 1), i = Math.min(N - 2, u | 0); return lerp(a[i], a[i + 1], smooth(u - i)); };

const ROAD = new THREE.CatmullRomCurve3([[-4, 1.95, 3], [0, 1.95, 4], [7, 2.2, 4.6], [13, 4.3, 4], [17, 4.6, 4], [28, 4.6, 4], [39, 4.6, 4], [43, 4.3, 4], [49, 2.4, 4.6], [56, 2, 4.4], [70, 2, 3.4], [84, 2, 4], [98, 2, 4.8], [112, 2, 4], [127, 2, 3.4], [140, 2, 2.6], [153, 2, 3.2], [168, 2, 3.6], [176, 2, 2.4]].map(p => new THREE.Vector3(...p)), false, 'centripetal');
const TAB = (() => { const n = 720, p = ROAD.getPoints(2400), o = []; let j = 0; for (let i = 0; i <= n; i++) { const x = -4 + 180 * i / n; while (j < p.length - 2 && p[j + 1].x < x) j++; const a = p[j], b = p[j + 1], f = clamp((x - a.x) / Math.max(1e-6, b.x - a.x)); o.push([lerp(a.y, b.y, f), lerp(a.z, b.z, f)]); } return o; })();
export const road = x => { const u = clamp((x + 4) / 180) * (TAB.length - 1), i = Math.min(TAB.length - 2, u | 0), f = u - i; return [lerp(TAB[i][0], TAB[i + 1][0], f), lerp(TAB[i][1], TAB[i + 1][1], f)]; };

const AMP = [15, 22, 25, 11, 13, 15, 6], START = [18, 20, 26, 25, 20, 20, 25];
function height(x, z) {
  const c = lerp(12.6 + 1.5 * Math.sin(x * .19) + 1.3 * Math.sin(x * .43 + 2), 8.2, ss(x, 124, 128) * ss(x, 157, 153)), wob = (fbm(x * .06, z * .06, 3) - .45) * 14;
  const d = Math.min(c - z, x + 25 + wob, 207 - x + wob, z + 88 + wob), land = ss(d, -2.6, 2.2); let h = 1.62 + (fbm(x * .12, z * .12, 3) - .45) * .5;
  const st = along(x, START), m = ss(-z, st, st + 30); if (m > 0) h += m * along(x, AMP) * (.25 + 1.25 * ridge(x * .042 + 3, z * .042 + 9, 5)) * ss(z, -90, -62);
  // Tal für den Staudamm: Schultern links und rechts, dahinter der See
  const a = Math.abs(x - 56); if (a < 30) { h = Math.max(h, 1.6 + 13 * ss(a, 8.5, 12.5) * ss(a, 25, 16) * ss(-z, 10.5, 16.5) * (.75 + .5 * fbm(x * .2, z * .2, 3))); const l = ss(a, 15.5, 9) * ss(-z, 15.4, 17) * ss(-z, 52, 42); h = lerp(h, 5, l); }
  h = lerp(-3.4, h, land);
  const [ry, rz] = road(x), q = Math.abs(z - rz); if (x > -7 && x < 179) h = lerp(ry - .16, h, ss(q, 2.1, 4.6) + (1 - land) * .9 > 1 ? 1 : ss(q, 2.1, 4.6));
  const w = lerp(3, 10, ss(z, -52, 6)), f = ss(Math.abs(x - 28 - 1.6 * Math.sin(z * .13)), w - 1.8, w + 2.4); h = lerp(-3.6, h, Math.max(f, ss(-z, 46, 60))); // Meerenge unter der Brücke
  if (a < 6 && z > -15.5) h = Math.min(h, lerp(-1.1, 9, ss(Math.abs(x - 56 - Math.sin(z * .4) * .7), 1.7 + ss(z, -8, -14) * 4.4, 4 + ss(z, -8, -14) * 4.8))); // Bach
  return h;
}

export class WorldMap {
  constructor(game) { this.breite = [29, 52, 108]; this.blick = [-1.5, 1.7]; this.feld = [-44, 226, -92, 26, 226, 104]; this.kasten = [-30, 206, -62, 26, 24]; this.welten(); this.n = this.P.length; this.w = GAP * (this.n - 1); this.game = game; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(FOV, 1, 2, 2600); this.x = 0; this.sel = 0; this.rx = 0; this.yaw = PI; this.run = 0; this.far = 0; this.zoom = 0; this.anim = []; this.lk = {}; this.v = [0, 1, 2, 3].map(() => new THREE.Vector3()); this.tint = new THREE.Vector3(1, 1, 1); this.dom(); }

  welten() { this.nr = 1; this.P = PLACES; this.L = LOOK; this.B = BUILD; this.road = road; this.height = height; } // die zweite Karte (karte2.js) setzt hier ihre eigenen Orte ein

  // ── Aufbau ──────────────────────────────────────────────────────────────────
  *build() {
    const S = this.scene, cast = []; const sky = new THREE.Mesh(new THREE.SphereGeometry(2000, 24, 16), M.himmel); sky.frustumCulled = false; sky.renderOrder = -5; S.add(sky);
    this.ground(cast); yield .25; this.water(); yield .35;
    for (let i = 0; i < this.n; i++) {
      const k = new Kit(16000); k.seg = 40; const y0 = 1.72, X = i * GAP, g = new THREE.Group(); g.position.set(X, y0, 0); S.add(g); const add = (m, shadow = true) => { m.frustumCulled = false; g.add(m); if (shadow) cast.push(m); return m; };
      k.group(X, y0, this.tief(i), () => { this.anim.push(this.B[i](k, add, y0)); }); g.position.z = this.tief(i); this.solid(k, cast); yield .35 + i * .06;
    }
    const k = new Kit(16000); this.street(k); this.solid(k, cast); yield .85;
    this.numbers(cast); this.trees(cast); this.clouds(); this.shine(); this.sparks = new Sparks(S, 260); this.motes = motes(S, 160); yield .95;
    this.shadow(cast); yield .98;
    // Einmal alles zeichnen, solange der Ladebalken noch davor ist: So ruckelt es beim ersten Öffnen nicht
    const r = this.game.r, c = this.cam; this.puffs.mesh.count = 1; c.position.set(this.w / 2, 60, 330); c.lookAt(this.w / 2, 0, 0); c.updateMatrixWorld(); r.setRenderTarget(this.game.post.rt); r.render(S, c); r.setRenderTarget(null); yield 1;
  }
  tief(i) { return i === 1 ? 4 : 0; }
  solid(k, cast) { const m = new THREE.Mesh(k.geometry(), M.karte); this.scene.add(m); cast.push(m); }
  ground(cast) {
    const [x0, x1, z0, z1, nx, nz] = this.feld, P = [], TN = [], SF = [], LT = [], V = [], I = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = lerp(x0, x1, i / nx), z = lerp(z1, z0, (j / nz) ** 1.25); P.push(x, this.height(x, z), z); V.push(x * .11, z * .11); if (i && j) { const q = j * (nx + 1) + i; I.push(q - nx - 2, q - nx - 1, q, q - nx - 2, q, q - 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2)); g.setIndex(I); g.computeVertexNormals(); const NN = g.attributes.normal.array, mix = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);
    for (let i = 0; i < P.length; i += 3) {
      const [x, y, z] = [P[i], P[i + 1], P[i + 2]], n = NN[i + 1], q = fbm(x * .09 + 4, z * .09, 3); const c = this.farbe(mix, x, y, z, n, q);
      TN.push(...c, 0); SF.push(24, T.fels * 17, 0, 0); LT.push(0, 0, 0, 255);
    }
    for (const [k, a] of [['tone', TN], ['surf', SF], ['lit', LT]]) g.setAttribute(k, new THREE.BufferAttribute(new Uint8Array(a), 4, true)); const m = new THREE.Mesh(g, M.karte); m.frustumCulled = false; this.scene.add(m); cast.push(m);
  }
  farbe(mix, x, y, z, n, q) { let c = mix([112, 142, 62], [164, 158, 76], ss(q, .3, .62)); c = mix(c, [86, 112, 60], ss(y, 5, 13) * .7); c = mix(c, [150, 122, 100], ss(n, .84, .62)); c = mix(c, [246, 244, 248], ss(y + (q - .45) * 9, 15.5, 19) * ss(n, .3, .5)); c = mix([222, 196, 142], c, ss(y + (q - .45) * .5, .75, 1.35)); if (y < 0) c = mix(c, [86, 120, 118], ss(-y, 0, 2)); return c; }
  water() {
    const flat = (x0, x1, z0, z1, nx, nz, y, deep) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz).rotateX(-PI / 2), p = g.attributes.position, d = new Float32Array(p.count); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2); for (let i = 0; i < p.count; i++) d[i] = deep ?? y - this.height(p.getX(i), p.getZ(i)); g.setAttribute('tief', new THREE.BufferAttribute(d, 1)); const m = new THREE.Mesh(g, M.wasser); m.frustumCulled = false; this.scene.add(m); return m; };
    const [a, b, c, d] = this.feld, A = a - 8, B = b + 8, C = c - 6, D = d + 8; flat(A, B, C, D, Math.round((B - A) / 2), Math.round((D - C) / 2), 0); if (this.nr === 1) flat(41, 71, -54, -14.6, 20, 26, 9.4); for (const q of [[-1600, 1800, D, 700], [-1600, 1800, -1900, C], [-1600, A, C, D], [B, 1800, C, D]]) flat(...q, 1, 1, 0, 6);
  }
  street(k) { // Straße mit leuchtenden Kanten bis zum ersten Ort, der noch nicht fertig ist, dazu Haltepunkte und Laternen
    const n = 620, at = x => { const [y, z] = this.road(x), [y2, z2] = this.road(x + .2), l = Math.hypot(.2, z2 - z); return { p: [x, y, z], s: [-(z2 - z) / l, .2 / l], y2 }; }, strip = (a, b, y, col, o) => { k.set(col, o); let last = null; for (let i = 0; i <= n; i++) { const x = -4 + 180 * i / n, q = at(x), e = [a, b].map(w => [q.p[0] + q.s[0] * w, q.p[1] + y, q.p[2] + q.s[1] * w]); if (last && (!o.dash || i % 8 < 4) && (!o.till || x < o.till) && (!o.from || x > o.from)) { k.room(4, 6); const v = (p, u, w) => k.v(...p, 0, 1, 0, u * .5, w * .5), A = v(last[0], x, 0), B = v(last[1], x, 1), C = v(e[1], x + .3, 1), D = v(e[0], x + .3, 0); k.tri(A, B, C); k.tri(A, C, D); } last = e; } };
    strip(-1.75, 1.75, .02, '#4d463f', { l: T.beton, uv: .3, g: .3 }); strip(-1.45, 1.45, .05, '#2c2a2e', { g: .4 }); const till = 14; for (const s of [-1, 1]) { const a = s * 1.38 - .1, b = a + .2; strip(a, b, .09, '#ff8a2a', { e: .75, till }); strip(a, b, .09, '#c9bfb2', { e: .12, from: till }); } strip(-.06, .06, .09, '#fff0d4', { e: .3, dash: 1 });
    for (let i = 0; i < N; i++) { const x = i * GAP, [y, z] = this.road(x), o = this.P[i].open; k.set('#57504a', { l: T.blech, uv: .3, g: .5 }).cyl(x, y, z, 2.35, .26, 'y', 36); k.set('#2c2a2e', { g: .5 }).cyl(x, y + .05, z, 1.95, .24, 'y', 36); k.group(x, y + .18, z, () => { k.turn('x', PI / 2); k.set(o ? '#ff8a2a' : '#d8d2c8', o ? { e: .85, p: .5 } : { e: .16 }).ring(0, 0, 0, 2.12, .09, 40, 6); }); }
    for (let x = 4; x < 174; x += 5.6) { const near = Math.abs(((x + GAP / 2) % GAP) - GAP / 2); if ((this.nr === 1 && x > 13 && x < 43) || near < 2.6) continue; const q = at(x), a = [x + q.s[0] * -2.1, q.p[1], q.p[2] + q.s[1] * -2.1]; k.set('#3a3c42', { g: .5 }).cyl(a[0], a[1] + 1, a[2], .06, 2, 'y', 6); k.beam([a[0], a[1] + 2, a[2]], [a[0], a[1] + 2.1, a[2] + .7], .08); k.set('#ffe2a8', { e: 1 }).box(a[0], a[1] + 2, a[2] + .7, .22, .1, .4); k.light(a[0], a[1] + 1.9, a[2] + .7, '#ffd08a', 3.2, 4.6); (this.lamps ??= []).push([a[0], a[1] + .12, a[2] + .9]); }
    if (this.nr === 1) k.set('#6d625a', { l: T.beton, uv: .3 }).box(56, 1.55, 4.4, 9, .5, 3.7);
  }
  numbers(cast) { // Die Nummern stehen als große Ziffern am Ufer
    this.nums = this.P.map((p, i) => { const m = new THREE.Mesh(letterGeo(String(i + 1), .0042, p.open ? [255, 108, 26] : [226, 218, 206], p.open ? [190, 70, 60] : [90, 0, 0]), M.karte), x = i * GAP - 5.6, z = this.nr === 1 && i === 1 ? 8.5 : 7.4; m.position.set(x, Math.max(1.6, this.height(x, z)) + 1.5, z); if (this.nr === 1 && i === 1) m.position.y = 1.9; m.rotation.y = .16; m.frustumCulled = false; this.scene.add(m); cast.push(m); return m; });
    if (this.nr === 1) { const k = new Kit(); k.set('#8c8378', { l: T.beton, uv: .3 }).box(1 * GAP - 5.6, -.6, 8.5, 5, 1.9, 3); const b = new THREE.Mesh(k.geometry(), M.karte); b.frustumCulled = false; this.scene.add(b); cast.push(b); }
  }
  trees(cast) {
    const r = rng(5), M4 = new THREE.Matrix4(), kinds = [k => { k.set('#3f7048', { g: .12 }); for (const [y, R, h] of [[.5, 1, 1.7], [1.35, .78, 1.5], [2.2, .52, 1.4]]) k.push().move(0, y, 0).lathe([[R, 0], [0, h]], 8, false).pop(); k.set('#5a4030').cyl(0, .3, 0, .16, .8, 'y', 6); }, k => { k.set('#7c9a45', { g: .12 }).ball(0, 1.75, 0, 1, 7, .95).ball(.6, 1.3, .2, .62, 6).ball(-.55, 1.35, -.1, .66, 6); k.set('#5a4030').cyl(0, .5, 0, .15, 1.2, 'y', 6); }];
    kinds.forEach((make, t) => {
      const k = new Kit(); make(k); const g = k.geometry(), max = [760, 260][t], m = new THREE.InstancedMesh(g, M.karte, max), tint = new Float32Array(max * 4); let n = 0;
      for (let i = 0; i < 16000 && n < max; i++) {
        const x = -24 + r() * 230, z = 12 - r() ** 1.1 * (t ? 40 : 74), y = this.height(x, z), id = Math.round(x / GAP), dx = Math.abs(x - id * GAP), q = Math.abs(z - this.road(x)[1]); if (y < 1.25 || y > 14.5 || q < 3.2 || fbm(x * .07, z * .07, 3) < (t ? .42 : .43)) continue;
        if (id >= 0 && id < N && dx < 14.2 && z > -18.5 - (id === 3 || id === 6 ? 5 : 0)) { if (id !== 1 && !(z > 7.6 && dx > 8 && id !== 5)) continue; if (id === 1 && dx < 14.2 && Math.abs(z - 4) < 5) continue; } if (id >= 5 && z > -19 && z < -12) continue; if (x > W + 3 && x < W + 25 && z > -2 && z < 13) continue; if (Math.hypot(this.height(x + .8, z) - y, this.height(x, z + .8) - y) > .85) continue;
        const s = (.62 + r() * .55) * (t ? .95 : 1), w = .75 + r() * .5; M4.makeRotationY(r() * 6).scale(this.v[0].set(s, s * (.9 + r() * .4), s)).setPosition(x, y - .1, z); m.setMatrixAt(n, M4); const a = t && r() < .3; tint.set([w * (a ? 2.2 : 1), w * (a ? .95 : 1), w * (a ? .6 : .9), 1], n++ * 4);
      }
      m.count = n; g.setAttribute('tint', new THREE.InstancedBufferAttribute(tint, 4)); m.frustumCulled = false; this.scene.add(m); cast.push(m);
    });
  }
  clouds() { const r = rng(9), k = new Kit(); k.set('#fff4ea', { g: 0 }).ball(0, 0, 0, 1, 14); this.puffs = new Pool(k.geometry(), 80, M.karte); this.scene.add(this.puffs.mesh); this.cl = Array.from({ length: 13 }, (_, i) => ({ x: -40 + i * 21 + r() * 9, y: 17 + r() * 9, z: -34 - r() * 26, v: .25 + r() * .3, b: Array.from({ length: 6 }, (_, j) => [(j - 2.5) * 1.55, r() * .9, (r() - .5) * 2, (1.9 - Math.abs(j - 2.5) * .42) * (.8 + r() * .4)]) })); }
  shine() { // Lichtflecken unter den Laternen und Spiegelungen auf dem Wasser
    const g = new Glow(); for (const p of this.lamps) g.disc(p, [2.3, 0, 0], [0, 0, 2], '#ffb765', .42, 14);
    const on = (x, z, l, c, k, w = .8) => g.band([x, .06, z], [x, .06, z + l], [w * .6, 0, 0], [w, 0, 0], c, k, 0); [['#ff5fa8', 107], ['#ffc53a', 104], ['#35e0ff', 113], ['#ff7a3a', 119]].forEach(([c, x], i) => on(x, 13.6, 9 + i, c, .5, 1.2)); for (let i = 0; i < 9; i++) on(76 + i * 2.1, 14.4, 5 + (i * 7 % 5), i % 3 ? '#ffc27a' : '#8fd8ff', .36, .7); for (const x of [143.9, 149.6]) on(x, 17.4, 9, '#ffe0a8', .5, 1.2); on(128.6, 10.5, 10, '#fff0c0', .5, 1);
    g.disc([0, 1.86, .6], [3, 0, 0], [0, 0, 3.4], '#ff8a2a', .7); const m = new THREE.Mesh(g.finish(), M.glowKarte); m.frustumCulled = false; m.renderOrder = 3; this.scene.add(m);
  }
  licht() { if (this.sh) { U.uShadow.value = this.sh.rt.depthTexture; U.uShadowM.value.copy(this.sh.m); } } // jede Karte hat ihren eigenen Schatten
  flieger() { const k = new Kit(4000); plane(k); const m = k.mesh(); m.material = M.karte; m.frustumCulled = false; m.rotation.order = 'YZX'; this.scene.add(m); return m; }
  schatten() { if (this.cast) this.shadow(this.cast); } // nach einem Wechsel der Zeichenfläche noch einmal
  shadow(cast) { // ein einziges Mal: Tiefe aus Sicht der Sonne
    this.cast = cast;
    const r = this.game.r, L = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 600), k = this.v[0].set(...KEY).normalize(), c = this.v[1].set(this.w / 2 + 4, 4, -14); L.position.copy(c).addScaledVector(k, 260); L.up.set(0, 0, -1); L.lookAt(c); L.updateMatrixWorld();
    const b = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9]; const Q = this.kasten; for (const x of [Q[0], Q[1]]) for (const y of [-1, Q[4]]) for (const z of [Q[2], Q[3]]) { const p = this.v[2].set(x, y, z).applyMatrix4(L.matrixWorldInverse.copy(L.matrixWorld).invert()); [p.x, p.y, -p.z].forEach((v, i) => { b[i * 2] = Math.min(b[i * 2], v); b[i * 2 + 1] = Math.max(b[i * 2 + 1], v); }); }
    Object.assign(L, { left: b[0], right: b[1], bottom: b[2], top: b[3], near: b[4] - 4, far: b[5] + 4 }); L.updateProjectionMatrix();
    const rt = new THREE.WebGLRenderTarget(2048, 1024, { depthBuffer: true }); rt.depthTexture = new THREE.DepthTexture(2048, 1024, THREE.UnsignedIntType); rt.depthTexture.compareFunction = THREE.LessEqualCompare; rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.LinearFilter;
    const hide = []; this.scene.traverse(o => { if (o.isMesh && !cast.includes(o)) { hide.push([o, o.visible]); o.visible = false; } }); this.scene.overrideMaterial = M.tiefe; const old = r.autoClear; r.autoClear = true; r.setRenderTarget(rt); r.clear(); r.render(this.scene, L); r.setRenderTarget(null); r.autoClear = old; this.scene.overrideMaterial = null; hide.forEach(([o, v]) => { o.visible = v; });
    this.sh?.rt.dispose(); this.sh = { rt, m: new THREE.Matrix4().makeTranslation(.5, .5, .5).multiply(new THREE.Matrix4().makeScale(.5, .5, .5)).multiply(L.projectionMatrix).multiply(L.matrixWorldInverse) }; this.licht();
  }

  // ── Bedienung ───────────────────────────────────────────────────────────────
  leiste() { const rail = this.rail; rail.innerHTML = this.P.map((p, i) => `<button type="button" class="stop" aria-label="${i + 1}: ${p.name}${p.open ? '' : ', noch im Bau'}"></button>`).join('') + (this.nr === 1 ? '<button type="button" class="stop" aria-label="Flug nach Welt 2"></button>' : ''); this.stops = [...rail.children]; document.querySelectorAll('#welten button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.welt === this.nr)); }
  dom() {
    const rail = this.rail = $('rail'), da = () => this.game.map === this, on = (id, fn) => $(id).addEventListener('click', () => da() && fn()); this.stops = [];
    rail.addEventListener('click', e => { const i = this.stops.indexOf(e.target); if (!da() || i < 0 || this.dragged || this.touring) return; i === this.sel ? this.P[i]?.open && this.play() : this.go(i); }); on('map-go', () => this.play()); on('map-back', () => this.leave()); on('map-schiff', () => this.sail()); on('map-flug', () => this.flug());
    // Maus: ziehen und Mausrad. Auf dem Handy macht das alles der Browser
    let from = null; rail.addEventListener('pointerdown', e => { if (!da()) return; this.touring = this.far > .02; this.skip = true; this.dragged = false; // während der Fahrt kürzt ein Tipp nur ab
      if (e.pointerType === 'mouse') { from = [e.clientX, rail.scrollLeft]; } });
    addEventListener('pointermove', e => { if (!from) return; const d = e.clientX - from[0]; if (Math.abs(d) > 6) { this.dragged = true; rail.style.scrollSnapType = 'none'; } if (this.dragged) rail.scrollLeft = from[1] - d; });
    addEventListener('pointerup', () => { if (!from) return; from = null; if (this.dragged) { this.go(Math.round(rail.scrollLeft / this.step)); setTimeout(() => { this.dragged = false; }); } });
    rail.addEventListener('wheel', e => { if (!da() || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return; e.preventDefault(); const now = performance.now(); if (now - (this.wheelAt || 0) < 260) return; this.wheelAt = now; this.go(this.sel + Math.sign(e.deltaY)); }, { passive: false });
  }
  key(k) { if (k === 'left' || k === 'right') this.go(this.sel + (k === 'left' ? -1 : 1)); }
  go(i) { i = clamp(i, 0, this.stops.length - 1); this.skip = true; this.rail.scrollTo({ left: i * this.step, behavior: this.game.calm() ? 'auto' : 'smooth' }); clearTimeout(this.snap); this.snap = setTimeout(() => { this.rail.style.scrollSnapType = ''; }, 700); }
  resize(w, h) {
    this.asp = w / h; this.cam.aspect = this.asp; const wide = this.breite[this.asp < 1 ? 0 : 1]; this.D = Math.max(wide / this.asp, this.asp < 1 ? 0 : 34) / (2 * Math.tan(FOV * PI / 360)); this.D = clamp(this.D, 44, this.breite[2]);
    const step = Math.round(GAP * h / (2 * this.D * Math.tan(FOV * PI / 360))), key = step + ':' + w; if (key === this.sized) return; this.sized = key; this.step = step; // nur bei neuer Größe, sonst spränge die Karte mitten im Wischen
    const s = this.rail.style; s.setProperty('--step', this.step + 'px'); s.setProperty('--pad', (w - this.step) / 2 + 'px'); if (this.game.state === 'map' && this.game.map === this) this.rail.scrollLeft = this.sel * this.step;
  }
  open(tour, at = 0) { // tour: Die Kamera fliegt einmal vom Flughafen bis zur Fabrik zurück
    const g = this.game; this.leiste(); this.licht(); this.flugT = 0; g.robot.root.matrixAutoUpdate = true; this.scene.add(g.robot.root); g.robot.root.scale.setScalar(1.55); this.sel = -1; this.zoom = 0; this.leaving = false; this.time0 = g.time; this.far = tour && !g.calm() ? 1 : 0; this.skip = false; this.rx = this.x = at * GAP; this.reise = 0; fahrt.x = 0; fahrt.frei = !!g.save.levels?.hafen?.schiff; $('map').classList.remove('fahrt'); this.yaw = PI; this.rail.scrollLeft = at * this.step; this.pick(at, true); g.robot.roll = 0;
  }
  close() { const g = this.game; g.robot.root.matrixAutoUpdate = false; g.robot.root.scale.setScalar(1); g.scene.add(g.robot.root); }
  // Das Schiff bringt den Roboter hinaus zur Kasino-Insel
  sail() { const g = this.game; if (g.wiping || this.reise || this.flugT || !fahrt.frei) return; g.sound.sfx('hupe', 1); this.reise = 1e-4; $('map').classList.add('fahrt'); $('map-name').textContent = 'Kurs auf die Kasino-Insel'; $('map-text').textContent = 'Leinen los!'; }
  // Am Flughafen hebt der Roboter in die andere Welt ab, vom ersten Ort der zweiten Karte geht es zurück
  // Wer am Flughafen einfach weiter nach rechts wischt, steigt auch ein: Dafür hat die Leiste dort einen Halt mehr
  flug() { const g = this.game; if (g.wiping || this.reise || this.flugT || this.leaving) return; if (this.nr === 3) { g.sound.sfx('hupe', 1); return g.wechsel(1, 5); } this.flugX = this.want; g.sound.sfx('wusch', 1); if (g.calm()) return g.wechsel(3 - this.nr); this.flugT = 1e-4; $('map').classList.add('fahrt'); $('map-name').textContent = this.nr === 1 ? 'Flug in den Norden' : 'Zurück in den Süden'; $('map-text').textContent = 'Bitte anschnallen!'; }
  abflug(dt) { const g = this.game, t = this.flugT += dt; const v = this.nr === 1 ? .8 : 0; if (t - dt < v + .05 && t >= v + .05) g.sound.sfx('jump'); if (t > 3.1 + v && !g.wiping) g.wechsel(3 - this.nr); return t; }
  voyage(dt) {
    const g = this.game, t = this.reise += dt; fahrt.x = 62 * smooth((t - 1.1) / 6.4) ** 1.3;
    if (t > 5.4 && !g.wiping) g.wechsel(3);
  }
  leave() { const g = this.game; if (g.wiping) return; g.sound.sfx('tap'); g.wipe(() => { this.close(); g.toMenu(true); }); }
  play() { const g = this.game; if (g.wiping || this.reise || this.flugT || !this.P[this.sel]?.open) return; g.sound.sfx('tap'); this.leaving = true; g.launch(this.P[this.sel].id); }
  pick(i, quiet) {
    if (i === this.sel) return; this.sel = i; const p = this.P[i], s = this.game.save, box = $('map-info'); if (!quiet) this.game.sound.sfx('lane');
    $('map-name').textContent = p.name; $('map-no').textContent = i + 1; $('map-text').textContent = p.text; $('map-go').hidden = !p.open; $('map-lock').hidden = !!p.open; $('map-schiff').hidden = !(p.id === 'hafen' && fahrt.frei); $('map-flug').hidden = !['flughafen', 'absturz', 'pinball'].includes(p.id); $('map-flug').lastElementChild.textContent = this.nr === 1 ? 'Nach Welt 2 fliegen' : 'Zurück zu Welt 1'; $('map-flug').classList.toggle('schiff', this.nr === 3); $('map-no').hidden = this.n < 2; $('map-nuts').textContent = this.nr === 3 ? (m => m?.best ? 'Rekord ' + String(m.best).replace(/\B(?=(\d{3})+$)/g, '.') : 'Neu')(s.levels?.[p.id]) : !p.open ? '' : i || this.nr > 1 ? (m => !m?.tries ? 'Neu' : m.done ? `${m.best} von ${p.nuts} Muttern` : `Bestweite ${Math.floor(m.far * 100)} %`)(s.levels?.[p.id]) : s.done ? `${s.best} von ${p.nuts} Muttern` : ''; box.classList.remove('neu'); void box.offsetWidth; box.classList.add('neu'); this.stops.forEach((b, j) => b.toggleAttribute('aria-current', j === i));
  }

  // ── Ein Bild ────────────────────────────────────────────────────────────────
  frame(dt) {
    const g = this.game, t = g.time, still = g.calm(), R = g.robot; let want = this.rail.scrollLeft / this.step * GAP; if (this.nr === 1 && want > W + .28 * GAP) { want = W + .28 * GAP; if (this.sel === this.n - 1 && this.far < .02) { this.want = want; this.flug(); } } if (this.flugT) want = this.flugX; this.want = want; const los = this.nr === 1 ? .8 : 0; this.x += (want - this.x) * (1 - Math.exp(-34 * dt)); if (this.flugT) this.abflug(dt); else if (this.reise) this.voyage(dt); else this.pick(clamp(Math.round(want / GAP), 0, this.n - 1));
    if (this.far > 0 && !(g.wiping && g.wiping.fn)) this.far = Math.max(0, this.far - dt / (this.skip ? .7 : 3.6)); const e = smooth(this.far), cx = this.x + this.w * e + (this.reise ? smooth(clamp(this.reise / 2.4)) * (6.6 + fahrt.x) : 0) + (this.flugT ? 26 * smooth(clamp((this.flugT - .9 - los) / 2.4)) ** 1.6 + (los ? (W + 9 - this.flugX) * smooth(clamp(this.flugT / 1.1)) : 0) : 0), u = clamp(cx / GAP, 0, this.n - 1);
    this.zoom += ((this.leaving ? 1 : 0) - this.zoom) * (1 - Math.exp(-4.5 * dt));
    // Licht
    const i = Math.max(0, Math.min(this.n - 2, u | 0)), f = smooth(u - i), A = this.L[i], B = this.L[i + 1] || A, put = (q, k, m = 1) => q.set(...[0, 1, 2].map(j => lerp(A[k][j], B[k][j], f) * m)); const night = lerp(A.night, B.night, f);
    put(U.uFogA.value, 'fogA'); put(U.uFogB.value, 'fogB'); put(U.uZen.value, 'zen'); put(U.uSky.value, 'sky'); put(U.uGround.value, 'ground'); put(U.uKeyC.value, 'keyC'); put(U.uEnvC.value, 'env', .8); put(U.uRim.value, 'rim'); put(this.tint, 'tint'); U.uKey.value.set(...KEY).normalize(); U.uFogD.value = .00235 * 81 / this.D; U.uNight.value = night; U.uSunC.value.set(0, 0, 0); U.uEnvR.value.set(1, 0); U.uWake.value.set(-1e9, 0); U.uHeroC.value.set(.5, .42, .34).multiplyScalar(.5 + night * .6); U.uTime.value = t; U.uBeat.value = (t / BEAT / 2) % 64; U.uVel.value.set(0, 0, 0);
    const mu = M.mote.uniforms; mu.uMoteC.value.set(1.6, 1.1, .5).multiplyScalar(night * .7); mu.uMoteDir.value.set(.3, .25, 0); mu.uSize.value = 2.2;
    // Kamera: Fernrohr-Blick auf eine kleine Welt
    const tall = this.asp < 1, z = smooth(this.zoom), D = this.D * (1 + e * (1 - e) * 1.0) * (1 - z * .72), pit = (PITCH + Math.sin(PI * e) * 5 - z * 9 + (still ? 0 : Math.sin(t * .21) * .5)) * PI / 180, yaw = (still ? 0 : Math.sin(t * .16) * .035) + clamp((want - this.x) * -.012, -.09, .09) * (still ? 0 : 1);
    const L = this.v[0].set(cx, lerp(this.blick[tall ? 0 : 1], 3.4, z), lerp(tall ? 1 : 0, 1, z)); this.cam.position.set(L.x + Math.sin(yaw) * D * Math.cos(pit), L.y + Math.sin(pit) * D, L.z + Math.cos(yaw) * D * Math.cos(pit)); this.cam.up.set(0, 1, 0); this.cam.lookAt(L); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
    // Roboter läuft zum gewählten Ort
    const goal = this.flugT && los ? W + 7.6 : clamp(this.sel * GAP, 0, this.w), d = goal - this.rx, sp = Math.min(Math.abs(d) * 3.4 + 3, 95), move = Math.abs(d) < sp * dt ? d : Math.sign(d) * sp * dt; this.rx += move; const v = Math.abs(move) / Math.max(dt, 1e-4); this.run += (clamp(v / 9) - this.run) * (1 - Math.exp(-14 * dt)); const [ry, rz] = this.road(this.rx), [ry2, rz2] = this.road(this.rx + .4 * Math.sign(d || 1)); let ty = v > 2 ? -Math.atan2(rz2 - rz, .4 * Math.sign(d)) - PI / 2 : PI + yaw; ty += Math.round((this.yaw - ty) / (2 * PI)) * 2 * PI; this.yaw += (ty - this.yaw) * (1 - Math.exp(-13 * dt)); this.ph = (this.ph || 0) + dt * (1.2 + v * .045);
    const near = Math.abs(this.rx - Math.round(this.rx / GAP) * GAP), y = ry + .1 + .13 * smooth(clamp((2.6 - near) / .5)); R.root.position.set(this.rx, y, rz); R.root.rotation.set(0, this.yaw, 0); let auf = 0; if (this.reise) { auf = smooth(this.reise / .9); const z = 14.9, bx = 5 * GAP + 5.7 + fahrt.x; R.root.position.set(lerp(this.rx, bx, auf), lerp(y, 3.86, auf) + Math.sin(PI * auf) * 5, lerp(rz, z, auf)); R.root.rotation.y = auf < 1 ? Math.PI * .8 : PI; } if (this.flugT || los) { // Das Flugzeug wartet hinter dem Flughafen. Der Roboter läuft hin, springt auf und hebt ab
      const f = Math.max(0, this.flugT - los), a = smooth(clamp(f / .8)), w = Math.max(0, f - .95), x0 = los ? W + 12 : this.rx + 1.5, px = x0 + w * w * 9, py = (los ? this.height(x0, 4.4) + .95 : y + .75) + w ** 2.2 * 1.5 + (w || still ? 0 : .03 * Math.sin(t * 9)), pz = (los ? 4.4 : rz + 2.6) - w * 1.5; this.jet ??= this.flieger(); this.jet.visible = true; this.jet.position.set(px, py, pz); this.jet.rotation.set(Math.min(.34, w * .3), -PI / 2, -.12 * Math.min(1, w));
      if (this.flugT) { R.root.position.set(lerp(this.rx, px, a), lerp(y, py + .72, a) + Math.sin(PI * a) * 3, lerp(rz, pz, a)); R.root.rotation.y = lerp(this.yaw, -PI / 2, a); if (w > 0 && Math.random() < .8) this.sparks.add([px - 3, py, pz], [-6, 0, (Math.random() - .5) * 2], [4, 2.4, .8], .14, .5, .02, [0, 0, 0]); } } else if (this.jet) this.jet.visible = false; const hop = t - this.time0; R.update(dt, { run: this.run, y: 0, vy: 0, rolling: false, phase: this.ph, time: t, side: 0, flip: 0, nod: 0, on: 1, shadow: this.reise ? 0 : 1, wave: this.reise > 1.4 ? 1 : v < 2 && near < .1 && hop > 1 ? smooth(clamp(Math.sin(t * .55) * 6 - 4.4)) : 0 });
    const c = this.cam.position; U.uHero.value.set(this.rx - c.x, y + 1.4 - c.y, rz - c.z); if (this.run > .4 && Math.random() < .6) this.sparks.add([this.rx, y + .15, rz], [-Math.sign(d) * (3 + Math.random() * 4), 1.5 + Math.random() * 3, (Math.random() - .5) * 4], [5, 2, .5], .09, .45, .03, [0, -12, 0]);
    // Leben auf der Insel
    this.anim.forEach((fn, j) => { if (Math.abs(j * GAP - cx) < 62) fn(t, dt); }); this.nums.forEach((m, j) => { const s = lerp(m.scale.x, j === this.sel ? 1.18 : 1, 1 - Math.exp(-12 * dt)); m.scale.setScalar(s); });
    const m = this.m4 ??= new THREE.Matrix4(); this.puffs.begin(); for (const q of this.cl) { const x = ((q.x + t * q.v + 60) % 290 + 290) % 290 - 60, k = smooth(clamp(Math.min(x + 60, 230 - x) / 14)); if (Math.abs(x - cx) < 75) for (const [a, b, h, s] of q.b) { m.makeScale(s * 1.25 * k, s * .82 * k, s * k).setPosition(x + a, q.y + b, q.z + h); this.puffs.add(m); } } this.puffs.end();
    if (this.extra) this.extra(t, dt, cx); else if (Math.abs(4 * GAP - cx) < 34) { this.fw = (this.fw ?? 1) - dt; if (this.fw < 0) { this.fw = .7 + Math.random() * 1.3; const o = [4 * GAP + (Math.random() - .5) * 20, 20 + Math.random() * 8, -17 - Math.random() * 8], q = [[8, 2.2, .7], [7, 5, 1.2], [1.2, 6, 6.6], [7.5, 1.6, 4.6], [2.4, 7, 2]][Math.random() * 5 | 0]; for (let j = 0; j < 46; j++) { const a = Math.random() * 6.283, b = Math.acos(Math.random() * 2 - 1), w = 6.5 + Math.random() * 1.6; this.sparks.add(o, [Math.sin(b) * Math.cos(a) * w, Math.cos(b) * w + 1, Math.sin(b) * Math.sin(a) * w], q, .2, 1.1 + Math.random() * .5, .09, [0, -5, 0]); } } }
    this.sparks.update(dt);
    // Nachbearbeitung und Ton
    const p = g.post.u; p.mid.value.set(.5, .56); p.speed.value = still ? 0 : this.leaving ? z * .9 : Math.min(.5, Math.sin(PI * e) * .3); p.tilt.value = still ? 0 : (1 - z) * .0065; p.flash.value = p.glitch.value = p.dark.value = 0; p.t.value = t % 100; p.tint.value.copy(this.tint); p.bloom.value = .5; g.r.setClearColor(0x000000, 1); g.shutter(dt); g.sound.menu(dt); g.r.info.reset(); g.post.render(this.scene, this.cam);
  }
}
