// ── Draußen: das Werk auf der Klippe im Morgenlicht ───────────────────────────
// Ursprung ist das große Tor. x = rechts, y = oben, -z zeigt aus dem Werk hinaus.
import { THREE, M, U, TEX as T, rng } from './gl.js';
import { Kit, Glow } from './kit.js';

const PI = Math.PI, r = rng(42), ss = (x, a, b) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const G = Array.from({ length: 4096 }, r);
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), g = (p, q) => G[((q & 63) << 6) | (p & 63)]; return (g(i, j) * (1 - s) + g(i + 1, j) * s) * (1 - t) + (g(i, j + 1) * (1 - s) + g(i + 1, j + 1) * s) * t; };
const fbm = (x, y, n) => { let v = 0, a = .5; for (let i = 0; i < n; i++) { v += vn(x, y) * a; x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; a /= 2; } return v; };
const ridge = (x, y, n) => { let v = 0, a = .55, w = 1; for (let i = 0; i < n; i++) { const q = 1 - Math.abs(vn(x, y) * 2 - 1); v += q * q * a * w; w = Math.min(1, q * 1.4); x = x * 2.1 + 5.3; y = y * 2.1 + 1.9; a /= 2; } return v; };

const FLOOR = -15;
function height(x, z) { // Klippe mit ebener Fläche, darunter das Tal, ringsum Berge
  const dx = x / 230, dz = (z - 190) / 235, d = Math.hypot(dx, dz) + (fbm(x * .011, z * .011, 4) - .47) * .55, plate = ss(d, 1.12, .92), far = Math.hypot(x, z - 100);
  const valley = -330 + fbm(x * .004, z * .004, 4) * 150, m = ss(far, 420, 1700), hills = ridge(x * .00125 + 3, z * .00125 + 8, 6) * 1050 * m * (z > -200 ? 1 : .8) + (z > 500 ? 90 * m : 0);
  const ga = Math.atan2(x, z) + .306, gap = 1 - .86 * Math.exp(-ga * ga * 14) * ss(far, 300, 900), front = ss(z, 6, -8) * ss(Math.abs(x), 72, 52) * ss(z, -70, -40) * 70; // Lücke in den Bergen für die Sonne, Platz für die Mauer unter dem Tor
  const low = valley + hills * gap; return low + (FLOOR - low) * plate + (plate > .02 && plate < .98 ? (fbm(x * .05, z * .05, 3) - .4) * 34 : 0) - front;
}

export class Outside {
  constructor(scene) { this.g = new THREE.Group(); this.g.matrixAutoUpdate = false; this.g.visible = false; scene.add(this.g); this.house = new THREE.Group(); this.g.add(this.house); this.sun = new THREE.Vector3(-.30, .125, .95).normalize(); }
  *build(at) {
    this.g.matrix.copy(at); this.g.matrixWorldNeedsUpdate = true; this.sunW = this.sun.clone().transformDirection(at);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(6000, 32, 20), M.sky); this.sky.frustumCulled = false; this.sky.renderOrder = -5; this.g.parent.add(this.sky); this.sky.visible = false;
    this.terrain(); yield .3; this.factory(); yield .7; this.trees(); this.clouds(); this.smoke(); yield 1;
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
  factory() {
    const k = new Kit(30000), g = new Glow(), F = FLOOR; k.seg = 14; const W = '#857c74', B = '#6e4a3c', S = '#4c5a62', O = '#d9622a', LIT = '#ffcf86';
    const win = (x, y, z, w, h, d, e = .5) => k.set(LIT, { e, l: T.fenster, uv: .055 }).box(x, y, z, w, h, d);
    const saw = (x0, x1, z0, z1, y, h, n, c) => { for (let i = 0; i < n; i++) { const a = x0 + (x1 - x0) * i / n, w = (x1 - x0) / n; k.set(c, { l: T.welle, g: .5, uv: .08 }).face([a, y, z1], [w, h, 0], [0, 0, z0 - z1], 1, 1); k.set(LIT, { e: .42, l: T.fenster, uv: .06 }).face([a + w, y, z1], [0, 0, z0 - z1], [0, h, 0], 1, 1); for (const [z, s] of [[z0, -1], [z1, 1]]) { k.set(c, { l: T.blech }); k.room(3, 3); const v = [[a, y, z], [a + w, y, z], [a + w, y + h, z]].map(p => k.v(...p, 0, 0, s, 0, 0)); s > 0 ? k.tri(v[0], v[1], v[2]) : k.tri(v[0], v[2], v[1]); } } };
    const chimney = (x, z, h, R) => { k.set(B, { l: T.ziegel, uv: .06, g: .3 }).push().move(x, F, z).lathe([[R * 1.5, 0], [R * 1.45, 6], [R * 1.12, 10], [R * .78, h - 10], [R * .92, h - 9], [R * .92, h - 2], [R * .7, h]], 20).pop(); k.set(O, { g: .5 }).cyl(x, F + h - 20, z, R * .86, 5, 'y', 20); k.set('#f0e8dc', { g: .5 }).cyl(x, F + h - 26, z, R * .88, 5, 'y', 20); k.set(O, { g: .5 }).cyl(x, F + h - 32, z, R * .9, 5, 'y', 20); for (const a of [0, 2.1, 4.2]) k.set('#ff3a2a', { e: 1, p: .8 }).ball(x + Math.cos(a) * R, F + h - 1, z + Math.sin(a) * R, .8, 8); };
    // Haupthalle mit dem Tor
    for (const s of [-1, 1]) { k.set(W, { l: T.blech, uv: .05, g: .4 }).box(s * 24, 12, 60, 28, 54, 120); k.set('#7a7064', { l: T.blech, uv: .05 }); for (let z = 6; z < 118; z += 14) k.box(s * 38.6, 12, z, 2.2, 54, 3); for (let z = 13; z < 118; z += 14) win(s * 38.2, 16, z, .6, 26, 8, .62); for (const y of [2, 20]) win(s * 25, y, -.3, 17, 12, .6, .7); k.set('#7a7064', { l: T.blech, uv: .05 }); for (const x of [12.5, 36.5]) k.box(s * x, 12, -1.2, 3, 54, 3.5); }
    k.set(W, { l: T.blech, uv: .05 }).box(0, 34, 60, 22, 12, 120); win(0, 33, -.4, 17, 6, .7, .8); saw(-38, 38, 0, 120, 39, 9, 5, S);
    k.set(O, { g: .55, l: T.blech, uv: .06 }).box(0, 26.5, -4, 30, 1.5, 9); for (const s of [-1, 1]) { k.beam([s * 13, 26, -8], [s * 13, 38, -1], .6); k.light(s * 7, 20, -8, LIT, 3.5, 34); }
    // Zahnrad als Wahrzeichen über dem Tor
    k.set('#d79a3a', { g: .85, l: T.blech, uv: .08 }).gear(0, 53, -1.5, 10, 2.6, 18, .13); k.set(S, { g: .6 }).cyl(0, 53, -2, 6.4, 3, 'z', 26); k.set('#ffd98a', { e: .85 }).ring(0, 53, -3.4, 5, .5, 30, 8); k.set(W, { l: T.blech, uv: .05 }).box(0, 48, 3, 26, 14, 6);
    k.set('#ff8a2a', { e: .9 }); k.group(0, 53, -3.7, () => { k.rbox(0, .2, 0, 4.6, 3.4, .5, 1, 3); k.set('#20262c').rbox(0, .1, -.3, 3.6, 2, .3, .6, 3); k.set('#7ff3ff', { e: 1 }); for (const s of [-1, 1]) k.capsule(s * .85, .1, -.5, .32, .4, 'y', 10); });
    // Nebenhallen, Türme, Kessel
    for (const [x, z, w, h, d, c, l] of [[-78, 50, 52, 38, 78, B, T.ziegel], [80, 66, 56, 30, 110, W, T.blech], [-92, 150, 80, 56, 92, S, T.blech], [70, 190, 90, 62, 110, B, T.ziegel], [-10, 178, 74, 92, 86, W, T.blech], [130, 60, 34, 52, 40, S, T.blech], [-140, 70, 40, 26, 70, W, T.blech], [0, 270, 150, 44, 60, S, T.blech]]) {
      k.set(c, { l, uv: .05, g: .4 }).box(x, F + h / 2, z, w, h, d); k.set('#3a4148', { l: T.blech }).box(x, F + h + .6, z, w + 2, 1.6, d + 2); const n = Math.floor(w / 9), m = Math.floor(d / 10), rows = Math.max(1, Math.floor(h / 17));
      for (let q = 0; q < rows; q++) { const y = F + 9 + q * 16; for (let i = 0; i < n; i++) if (r() < .85) win(x - w / 2 + (i + .5) * w / n, y, z - d / 2 - .2, w / n * .62, 8.5, .5, .25 + r() * .5); for (let i = 0; i < m; i++) for (const s of [-1, 1]) if (r() < .7) win(x + s * (w / 2 + .2), y, z - d / 2 + (i + .5) * d / m, .5, 8.5, d / m * .6, .25 + r() * .45); }
    }
    saw(-104, -52, 11, 89, F + 39, 9, 4, S); saw(52, 108, 12, 120, F + 31, 8, 4, S);
    for (const [x, z, h, R] of [[-58, 118, 150, 7], [-40, 132, 178, 8], [44, 120, 164, 7.5], [112, 130, 138, 7], [-128, 128, 126, 6], [96, 248, 170, 8]]) chimney(x, z, h, R);
    for (const [x, z, R, h] of [[118, 16, 10, 34], [141, 20, 10, 34], [-122, 18, 9, 28], [-143, 22, 9, 40]]) { k.set('#b9bcb8', { l: T.blech, g: .7, uv: .07 }).push().move(x, F, z).lathe([[R, 0], [R, h], [R * .7, h + R * .45], [0, h + R * .6]], 22).pop(); k.set(S, { g: .6 }); for (const y of [.35, .7]) k.push().move(x, F + h * y, z).turn('x', PI / 2).ring(0, 0, 0, R + .2, [.6, 1], 22, 0, 0, PI * 2, true).pop(); }
    k.set('#c9c2b6', { l: T.beton, uv: .04, g: .3 }); for (const [x, z] of [[168, 150], [-176, 176]]) k.push().move(x, F, z).lathe([[34, 0], [25, 26], [20, 52], [21, 66], [23, 74], [21.5, 74], [19, 60]], 28, false).pop();
    k.set('#b0813a', { g: .8 }).pipe([[-60, 14, 6], [-60, 14, -6], [-104, 14, -6], [-104, -6, -6]], 1.7, 10).pipe([[52, 8, 4], [52, 8, -8], [128, 8, -8], [128, 26, -8], [128, 26, 16]], 1.9, 10); k.set('#8f9aa0', { g: .8 }).pipe([[-40, 30, 30], [-78, 30, 30], [-78, 30, 60]], 2.2, 12).pipe([[40, 34, 60], [96, 34, 60], [96, 34, 100]], 2.4, 12);
    for (const [x, z, a] of [[-52, -4, .5], [150, 100, -.7]]) { k.set(O, { g: .55 }).push().move(x, F, z).turn('y', a); for (const [p, q] of [[-2, -2], [2, -2], [2, 2], [-2, 2]]) k.beam([p, 0, q], [p, 78, q], .7); for (let y = 0; y < 78; y += 6) { k.beam([-2, y, -2], [2, y + 6, -2], .3); k.beam([2, y, 2], [-2, y + 6, 2], .3); } k.box(0, 81, 0, 5, 6, 5); k.beam([-14, 82, 0], [46, 82, 0], 1.3); k.beam([0, 92, 0], [40, 82.5, 0], .3); k.beam([0, 92, 0], [-13, 82.5, 0], .3); k.beam([0, 84, 0], [0, 92, 0], .8); k.beam([34, 82, 0], [34, 52, 0], .16); k.box(-12, 80, 0, 5, 4, 3); k.pop(); }
    // Klippenmauer und Stützen der Brücke
    k.set('#6f675d', { l: T.beton, uv: .05, g: .3 }).box(0, F - 28, -13, 96, 58, 24); for (const x of [-40, -20, 0, 20, 40]) k.box(x, F - 28, -26, 5, 58, 4);
    k.set('#59626a', { l: T.blech, uv: .1, g: .5 }); for (const z of [-48, -82, -108]) { const b = height(0, z) - 6; k.box(0, (b - 1.5) / 2, z, 3.4, -b - 1.5, 3.4); k.box(0, -2.2, z, 9, 1.2, 4.4); for (const s of [-1, 1]) k.beam([0, -14, z], [s * 4, -2, z], .7); }
    k.set(LIT, { e: .9 }); for (let z = -14; z > -118; z -= 13) for (const s of [-1, 1]) { k.box(s * 4.2, 3.2, z, .4, .4, .7); } k.set('#39424a', { g: .6 }); for (let z = -14; z > -118; z -= 13) for (const s of [-1, 1]) k.box(s * 4.2, 1.2, z, .22, 4, .22);
    // Teststrecken, die aus den Dächern kommen
    const strip = (fn, n, a, b) => { k.push(); const p = []; for (let i = 0; i <= n; i++) p.push(fn(a + (b - a) * i / n)); for (let i = 0; i < n; i++) { const [A, uA] = p[i], [C] = p[i + 1], [, uC] = p[i + 1], d = [0, 1, 2].map(q => C[q] - A[q]), side = (u) => { const c = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], l = Math.hypot(...c); return c.map(v => v / l * 3.4); }, s0 = side(uA), s1 = side(uC), P = (o, s, q, u, h) => o.map((v, j) => v + s[j] * q + u[j] * h);
      const quad = (c, o, x0, x1, h, inv) => { k.set(c, o); k.room(4, 6); const u = inv ? uA.map(v => -v) : uA, v = [P(A, s0, x0, uA, h), P(A, s0, x1, uA, h), P(C, s1, x1, uC, h), P(C, s1, x0, uC, h)].map((q, j) => k.v(...q, ...u, j % 2, j > 1 ? 1 : 0)); inv ? (k.tri(v[0], v[2], v[1]), k.tri(v[0], v[3], v[2])) : (k.tri(v[0], v[1], v[2]), k.tri(v[0], v[2], v[3])); };
      quad('#596570', { g: .8 }, -1, 1, 0); quad('#4a545c', { g: .6 }, -1, 1, -.6, true); for (const s of [-1, 1]) for (const inv of [false, true]) quad('#ff9a3a', { e: .95 }, s * .98 - .06, s * .98 + .06, inv ? -.7 : .1, inv); } k.pop(); };
    strip(t => { const a = t * 2 * PI; return [[-10 + Math.cos(a) * 62, 70 + Math.sin(t * 9) * 12, 165 + Math.sin(a) * 62], (() => { const u = [-Math.cos(a) * .55, .83, -Math.sin(a) * .55]; return u; })()]; }, 90, 0, 1.6);
    strip(t => { const a = -PI / 2 + t * 2 * PI; return [[78 + (t - .5) * 14, 66 + Math.sin(a) * 30, 60 + Math.cos(a) * 30 + (t < 0 ? t * 90 : t > 1 ? (t - 1) * 90 : 0)], [0, -Math.sin(a), -Math.cos(a)]]; }, 44, 0, 1);
    for (const [x, z, y] of [[-70, 150, 62], [52, 190, 58], [70, 60, 34]]) k.set(S, { g: .6 }).beam([x, 10, z], [x, y, z], 1.6);
    for (const [x, y, z, p, R] of [[0, 6, -14, 4.5, 44], [-78, 0, 5, 6, 50], [80, -2, 5, 6, 50], [-60, 60, 160, 5, 70], [40, 60, 160, 5, 70]]) k.light(x, y, z, '#ffb45e', p, R);
    g.disc([0, 9, -3], [26, 0, 0], [0, 24, 0], '#ffc878', .5, 24).band([0, 8, -2], [0, -1, -70], [10, 0, 0], [16, 0, 0], '#ffc070', .5, 0);
    const m = new THREE.Mesh(k.finish(null, 0), M.werk), gl = new THREE.Mesh(g.finish(), M.glow); gl.renderOrder = 5; this.house.add(m, gl); this.tris = k.ni / 3;
    // Helle Rückwand tief in der letzten Halle, nur von draußen zu sehen
    const back = new Kit(); back.set('#ffd79a', { e: .75 }).box(0, 8, 0, 60, 60, 1); this.back = back.mesh(); this.back.position.set(0, 0, 118); this.house.add(this.back);
  }
  trees() {
    const k = new Kit(); k.set('#3d5a3c', { g: .15, l: T.fels, uv: .3 }); for (const [y, R, h] of [[1.2, 2.1, 3.6], [3.2, 1.6, 3.2], [5, 1.05, 3]]) k.push().move(0, y, 0).lathe([[R, 0], [0, h]], 7, false).pop(); k.set('#4a382c').cyl(0, .6, 0, .3, 1.6, 'y', 6);
    const g = k.geometry(), max = 1500, m = new THREE.InstancedMesh(g, M.werk, max), tint = new Float32Array(max * 4), M4 = new THREE.Matrix4(); let n = 0;
    for (let i = 0; i < 26000 && n < max; i++) { const a = r() * 2 * PI, d = 150 + r() ** 1.6 * 900, x = Math.cos(a) * d, z = Math.sin(a) * d + 120, y = height(x, z), sl = Math.hypot(height(x + 4, z) - y, height(x, z + 4) - y) / 4; if (y < -230 || y > 170 || sl > .85 || fbm(x * .012, z * .012, 3) < .4) continue; const s = 1.5 + r() * 2.2, q = .7 + r() * .5; M4.makeRotationY(r() * 6).scale(new THREE.Vector3(s, s * (1 + r() * .4), s)).setPosition(x, y - .5, z); m.setMatrixAt(n, M4); tint.set([q * (r() < .25 ? 1.5 : 1), q, q * .9, 1], n * 4); n++; }
    m.count = n; g.setAttribute('tint', new THREE.InstancedBufferAttribute(tint, 4)); m.frustumCulled = false; this.house.add(m);
  }
  clouds() { for (const [y, s] of [[-118, 1], [-150, 1.7]]) { const g = new THREE.PlaneGeometry(9000, 9000).rotateX(-PI / 2), m = new THREE.Mesh(g, M.cloud); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 5 * s + s, uv.getY(i) * 5 * s); m.position.y = y; m.frustumCulled = false; m.renderOrder = y < -130 ? 1 : 2; this.g.add(m); } }
  smoke() {
    const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(1, 1), at = [], seed = []; g.setIndex(p.index); g.setAttribute('position', p.attributes.position); g.setAttribute('uv', p.attributes.uv);
    const v = new THREE.Vector3(); for (const [x, y, z, s] of [[-58, 135, 118, 1], [-40, 163, 132, 1.2], [44, 149, 120, 1.1], [112, 123, 130, .9], [-128, 111, 128, .8], [96, 155, 248, 1.2], [168, 60, 150, 1.6], [-176, 60, 176, 1.6]]) for (let i = 0; i < 13; i++) { v.set(x, y, z).applyMatrix4(this.g.matrix); at.push(v.x, v.y, v.z); seed.push(i / 13 + r() * .05, r() * 6, r(), s); }
    g.setAttribute('ip', new THREE.InstancedBufferAttribute(new Float32Array(at), 3)); g.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(seed), 4)); g.instanceCount = at.length / 3; const m = new THREE.Mesh(g, M.smoke); m.frustumCulled = false; m.renderOrder = 4; this.puffs = m; this.g.parent.add(m); m.visible = false;
  }
  // house: Gebäude und Bäume, erst sichtbar, wenn die Kamera durch das Tor ist
  show(on, away) { this.g.visible = this.sky.visible = on; this.house.visible = this.puffs.visible = on && away > 1; this.back.visible = away > 60; }
}
