// ── Draußen: die Straße über dem Wolkenmeer, der Sonne entgegen ───────────────
// Ursprung ist das große Tor. x = rechts, y = oben, -z zeigt aus dem Werk hinaus.
import { THREE, M, U, TEX as T, rng } from './gl.js';
import { Kit } from './kit.js';

const PI = Math.PI, r = rng(42), ss = (x, a, b) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const G = Array.from({ length: 4096 }, r);
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), g = (p, q) => G[((q & 63) << 6) | (p & 63)]; return (g(i, j) * (1 - s) + g(i + 1, j) * s) * (1 - t) + (g(i, j + 1) * (1 - s) + g(i + 1, j + 1) * s) * t; };
const fbm = (x, y, n) => { let v = 0, a = .5; for (let i = 0; i < n; i++) { v += vn(x, y) * a; x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; a /= 2; } return v; };
const ridge = (x, y, n) => { let v = 0, a = .55, w = 1; for (let i = 0; i < n; i++) { const q = 1 - Math.abs(vn(x, y) * 2 - 1); v += q * q * a * w; w = Math.min(1, q * 1.4); x = x * 2.1 + 5.3; y = y * 2.1 + 1.9; a /= 2; } return v; };

const FLOOR = -15, SUN = [.13, .062, -.98];
function height(x, z) { // Klippe mit ebener Fläche, darunter das Tal, ringsum Berge
  const dx = x / 230, dz = (z - 190) / 235, d = Math.hypot(dx, dz) + (fbm(x * .011, z * .011, 4) - .47) * .55, plate = ss(d, 1.12, .92), far = Math.hypot(x, z - 100);
  const valley = -330 + fbm(x * .004, z * .004, 4) * 150, m = ss(far, 420, 1700), hills = ridge(x * .00125 + 3, z * .00125 + 8, 6) * 1050 * m;
  const ga = Math.atan2(x * -SUN[2] + z * SUN[0], x * SUN[0] + z * SUN[2]), gap = 1 - .86 * Math.exp(-ga * ga * 14) * ss(far, 300, 900), front = ss(z, 6, -8) * ss(Math.abs(x), 72, 52) * ss(z, -70, -40) * 70; // Lücke in den Bergen für die Sonne, Platz für die Mauer unter dem Tor
  const low = valley + hills * gap; return low + (FLOOR - low) * plate + (plate > .02 && plate < .98 ? (fbm(x * .05, z * .05, 3) - .4) * 34 : 0) - front;
}

export class Outside {
  constructor(scene) { this.g = new THREE.Group(); this.g.matrixAutoUpdate = false; this.g.visible = false; scene.add(this.g); this.house = new THREE.Group(); this.g.add(this.house); this.sun = new THREE.Vector3(SUN[0], SUN[1], SUN[2]).normalize(); }
  *build(at, path, gate) {
    this.g.matrix.copy(at); this.g.matrixWorldNeedsUpdate = true; this.sunW = this.sun.clone().transformDirection(at);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(6000, 32, 20), M.sky); this.sky.frustumCulled = false; this.sky.renderOrder = -5; this.g.parent.add(this.sky); this.sky.visible = false;
    this.terrain(); yield .5; this.bridge(path, gate); this.trees(); this.clouds(); yield 1;
  }
  terrain() {
    const A = 168, R = 96, P = [], TN = [], S = [], L = [], V = [], I = []; const rad = i => 4200 * (i / R) ** 2.1 + i * 1.8;
    for (let i = 0; i <= R; i++) for (let j = 0; j <= A; j++) { const a = j / A * 2 * PI, x = Math.cos(a) * rad(i), z = Math.sin(a) * rad(i) + 60; P.push(x, height(x, z), z); V.push(x * .02, z * .02); }
    for (let i = 0; i < R; i++) for (let j = 0; j < A; j++) { const q = i * (A + 1) + j; I.push(q, q + A + 1, q + 1, q + 1, q + A + 1, q + A + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2)); g.setIndex(I.reverse()); g.computeVertexNormals();
    const N = g.attributes.normal.array, mix = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f); let up = 0; for (let i = 1; i < 60; i += 3) up += N[i]; if (up < 0) { g.setIndex(I.reverse()); g.computeVertexNormals(); }
    for (let i = 0; i < P.length; i += 3) {
      const y = P[i + 1], n = g.attributes.normal.array[i + 1], q = fbm(P[i] * .02, P[i + 2] * .02, 3), flat = ss(n, .68, .86); let c = mix([104, 92, 88], [128, 112, 100], q);
      c = mix(c, mix([62, 78, 52], [116, 104, 58], ss(q, .35, .62)), flat * ss(y, 260, 60)); c = mix(c, [236, 236, 242], ss(y + (q - .5) * 160, 215, 330) * ss(n, .42, .62)); if (Math.hypot(P[i], P[i + 2] - 120) < 150 && y > FLOOR - 3) c = mix(c, [128, 120, 110], .75);
      TN.push(...c, 0); S.push(20, T.fels * 17, 0, 0); L.push(0, 0, 0, 255);
    }
    for (const [k, a] of [['tone', TN], ['surf', S], ['lit', L]]) g.setAttribute(k, new THREE.BufferAttribute(new Uint8Array(a), 4, true)); const m = new THREE.Mesh(g, M.werk); m.frustumCulled = false; this.g.add(m);
  }
  // Pfeiler bis unter die Wolken, hinter dem Looping Brückentürme mit Seilen
  bridge(path, gate) {
    const k = new Kit(30000), z0 = path.total, S = '#6a5a54', O = '#d9622a', skip = (s, m) => s > path.B(267) - m && s < path.B(273) + m; k.seg = 40; k.lod = .7;
    const at = (s, fn) => k.group(0, 0, -(s - z0), fn);
    for (let s = gate + 34; s < path.sMax - 20; s += 60) if (!skip(s, 14) && (s < path.B(290) || s > path.B(303))) at(s, () => { k.set(S, { l: T.beton, uv: .06, g: .3 }).box(0, -120, 0, 3.4, 236, 4.6); k.box(0, -2.3, 0, 8.5, 1.6, 5.4); k.set('#3d444b', { g: .5 }); for (const q of [-1, 1]) k.beam([0, -13, 0], [q * 4, -3, 0], .8); });
    const towers = []; for (let s = path.B(276); s < path.sMax - 30; s += 118) if (s < path.B(290) || s > path.B(303)) towers.push(s);
    for (const s of towers) at(s, () => {
      k.set(S, { l: T.blech, uv: .08, g: .5 }); for (const q of [-1, 1]) { k.beam([q * 8.6, -150, 0], [q * 6.2, 33, 0], 2.3); k.set(O, { g: .6 }).box(q * 6.2, 34, 0, 3, 2.4, 3); k.set('#ff7a3a', { e: .95, p: .5 }).ball(q * 6.2, 36.4, 0, .9, 10); k.set('#ffcf86', { e: .8 }).box(q * 4.6, 15, 1.2, .3, 26, .3); k.set(S, { l: T.blech, uv: .08, g: .5 }); }
      k.box(0, 30, 0, 12, 2.4, 1.8); k.box(0, 21, 0, 12, 1.5, 1.4); k.box(0, -3, 0, 16, 2, 2.4); k.set(O, { g: .6 }).box(0, 25.5, 0, 12, .8, 1);
    });
    k.set('#4a3f3c', { g: .5 }); for (let i = 1; i < towers.length; i++) { const a = towers[i - 1], b = towers[i]; if (b - a > 130) continue; for (const q of [-1, 1]) { let p = null; for (let n = 0; n <= 10; n++) { const u = n / 10 * 2 - 1, y = 4 + 29 * u * u, z = -(a + (b - a) * n / 10 - z0), c = [q * 5.2, y, z]; if (p) k.beam(p, c, .34); if (n && n < 10) k.beam([q * 4, 0, z], c, .16); p = c; } } }
    // Leuchtkanten am Looping
    k.set('#ff8a2a', { e: .8 }); for (let s = path.B(266); s < path.B(274); s += 2.4) for (const q of [-1, 1]) k.box(q * 3.62, .02, -(s + 1.2 - z0), .3, .34, 2.42);
    // Laternen am Rand
    for (let s = gate + 14; s < path.sMax - 20; s += 15) if (!skip(s, 0)) at(s, () => { for (const q of [-1, 1]) { k.set('#39424a', { g: .6 }).box(q * 3.95, .8, 0, .14, 2.4, .14); k.set('#ffcf86', { e: .9 }).box(q * 3.95, 2.1, 0, .3, .3, .5); } });
    this.way = new THREE.Mesh(k.finish((s, f) => path.at(s, f), z0), M.werk); this.way.frustumCulled = false; this.way.visible = false; this.g.parent.add(this.way);
  }
  trees() {
    const k = new Kit(); k.set('#3d5a3c', { g: .15, l: T.fels, uv: .3 }); for (const [y, R, h] of [[1.2, 2.1, 3.6], [3.2, 1.6, 3.2], [5, 1.05, 3]]) k.push().move(0, y, 0).lathe([[R, 0], [0, h]], 7, false).pop(); k.set('#4a382c').cyl(0, .6, 0, .3, 1.6, 'y', 6);
    const g = k.geometry(), max = 1500, m = new THREE.InstancedMesh(g, M.werk, max), tint = new Float32Array(max * 4), M4 = new THREE.Matrix4(); let n = 0;
    for (let i = 0; i < 26000 && n < max; i++) { const a = PI + r() * PI, d = 150 + r() ** 1.6 * 900, x = Math.cos(a) * d, z = Math.sin(a) * d + 120, y = height(x, z), sl = Math.hypot(height(x + 4, z) - y, height(x, z + 4) - y) / 4; if (y < -230 || y > 170 || sl > .85 || fbm(x * .012, z * .012, 3) < .4) continue; const s = 1.5 + r() * 2.2, q = .7 + r() * .5; M4.makeRotationY(r() * 6).scale(new THREE.Vector3(s, s * (1 + r() * .4), s)).setPosition(x, y - .5, z); m.setMatrixAt(n, M4); tint.set([q * (r() < .25 ? 1.5 : 1), q, q * .9, 1], n * 4); n++; }
    m.count = n; g.setAttribute('tint', new THREE.InstancedBufferAttribute(tint, 4)); m.frustumCulled = false; this.house.add(m);
  }
  clouds() { for (const [y, s] of [[-118, 1], [-150, 1.7]]) { const g = new THREE.PlaneGeometry(9000, 9000).rotateX(-PI / 2), m = new THREE.Mesh(g, M.cloud); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 5 * s + s, uv.getY(i) * 5 * s); m.position.y = y; m.frustumCulled = false; m.renderOrder = y < -130 ? 1 : 2; this.g.add(m); } }
  show(on, away) { this.g.visible = this.sky.visible = this.way.visible = on; this.house.visible = on && away > 1; }
}
