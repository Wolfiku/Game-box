// ── Unter freiem Himmel: was Brücke und Staudamm gemeinsam haben ──────────────
import { THREE, M, TEX as T, rng } from './gl.js';
import { Kit, Glow, Pool } from './kit.js';
import { newFrame, smooth, BEAT } from './path.js';
import * as F from './fahrzeuge.js';

const PI = Math.PI, W = 3.45, DARK = '#23282e';
export const ss = (x, a, b) => smooth((x - a) / (b - a));
const r0 = rng(77), G = Array.from({ length: 4096 }, r0);
export const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = smooth(x - i), b = smooth(y - j), g = (p, q) => G[((q & 63) << 6) | (p & 63)]; return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b; };
export const fbm = (x, y, n) => { let v = 0, a = .5; for (let i = 0; i < n; i++) { v += vn(x, y) * a; x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; a /= 2; } return v; };
// Fläche aus Punkten: rows Reihen zu cols Punkten. fn(i, j) → [x, y, z, u, v, …]; skip lässt Felder weg
export function sheet(rows, cols, fn, { skip, extra } = {}) {
  const P = [], V = [], X = [], I = []; for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const q = fn(i, j); P.push(q[0], q[1], q[2]); V.push(q[3], q[4]); if (extra) X.push(q[5]); }
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < cols - 1; j++) { if (skip?.(i, j)) continue; const q = i * cols + j; I.push(q, q + 1, q + cols, q + 1, q + cols + 1, q + cols); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2)); if (extra) g.setAttribute(extra, new THREE.Float32BufferAttribute(X, 1)); g.setIndex(I); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}
// Farbe je Ecke für M.werk: fn(x, y, z, Normale) → [r, g, b], dazu Glanz und Textur
export function paint(g, fn, tex = T.fels, gloss = 20) {
  const p = g.attributes.position.array, N = g.attributes.normal.array, n = p.length / 3, tone = new Uint8Array(n * 4), surf = new Uint8Array(n * 4), lit = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { const k = i * 3, c = fn(p[k], p[k + 1], p[k + 2], N[k], N[k + 1], N[k + 2], i); tone.set([c[0], c[1], c[2], 0], i * 4); surf.set([gloss, tex * 17, 0, 0], i * 4); lit.set([0, 0, 0, c[3] ?? 255], i * 4); }
  for (const [k, a] of [['tone', tone], ['surf', surf], ['lit', lit]]) g.setAttribute(k, new THREE.BufferAttribute(a, 4, true)); return g;
}
// Dreiecke ohne Fläche (Kegelspitzen) kosten nur Rechenzeit
export function schlank(g) { const p = g.attributes.position, q = g.index.array, I = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); for (let i = 0; i < q.length; i += 3) { a.fromBufferAttribute(p, q[i]); b.fromBufferAttribute(p, q[i + 1]).sub(a); c.fromBufferAttribute(p, q[i + 2]).sub(a); if (b.cross(c).lengthSq() > 1e-9) I.push(q[i], q[i + 1], q[i + 2]); } g.setIndex(I); return g; }
export function pine(n = 7) { const t = new Kit(); t.set('#4c6c3a', { g: .15, l: T.fels, uv: .3 }); for (const [y, R, q] of [[1.2, 2.1, 3.6], [3.2, 1.6, 3.2], [5, 1.05, 3]]) t.push().move(0, y, 0).lathe([[R, 0], [0, q]], n, false).pop(); t.set('#4a382c').cyl(0, .6, 0, .3, 1.6, 'y', n - 1); return schlank(t.geometry()); }

export class Open {
  constructor(scene, path, data) { this.path = path; this.data = data; this.L = path.level; this.group = new THREE.Group(); scene.add(this.group); this.chunks = []; this.f = newFrame(); this.g = newFrame(); this.E = (s, f) => path.at(s, f); }
  // Rahmen an der Stelle s, der immer senkrecht steht
  up(s, m = new THREE.Matrix4(), dy = 0) { const { p, t } = this.path.at(s, this.f), l = Math.hypot(t[0], t[2]), x = t[0] / l, z = t[2] / l; return m.set(-z, 0, -x, p[0], 0, 1, 0, p[1] + dy, x, 0, -z, p[2], 0, 0, 0, 1); }
  add(geo, mat, a, b, view = 460, order = 0) { const m = new THREE.Mesh(geo, mat); m.matrixAutoUpdate = false; m.renderOrder = order; m.visible = false; this.group.add(m); this.chunks.push({ mesh: m, a, b, view }); return m; }
  world(s, x, y) { const { p, u, r } = this.path.at(s, this.f); return [0, 1, 2].map(i => p[i] + r[i] * x + u[i] * y); }
  // Fahrbahn in Stücken zwischen den Löchern: fn(q, e) je Stück
  spans() { const cuts = [...this.data.gaps, ...this.data.flights, ...this.data.huepfer, ...(this.L.water || []).map(([a, b]) => ({ a: this.path.B(a), b: this.path.B(b) }))].map(g => [g.a, g.b]).sort((a, b) => a[0] - b[0]), spans = []; let s = this.path.sMin; for (const [a, b] of cuts) { if (a > s) spans.push([s, a]); s = b; } spans.push([s, this.path.sMax - 1]); return spans; }
  road(s0, s1) {
    const n = Math.max(1, Math.ceil((s1 - s0) / 1.5)), P = [], N = [], V = [], TN = [], I = [], f = this.f, Q = [-W, -W / 2, 0, W / 2, W], c = [...Q.slice(1).flatMap((x, i) => [[Q[i], 0, 0, 1, 1], [x, 0, 0, 1, 1]]), [W, 0, 1, 0, 0], [W, -.42, 1, 0, 0], [W, -.42, 0, -1, 0], [-W, -.42, 0, -1, 0], [-W, -.42, -1, 0, 0], [-W, 0, -1, 0, 0]];
    for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0) * i / n; this.path.at(s, f); for (const [x, y, a, b, top] of c) { for (let q = 0; q < 3; q++) { P.push(f.p[q] + f.r[q] * x + f.u[q] * y); N.push(f.r[q] * a + f.u[q] * b); } V.push(x, s); TN.push(...(top ? [76, 82, 90, 255] : [84, 90, 98, 0])); } if (i) for (let q = 0, m = c.length; q < m; q += 2) { const a = (i - 1) * m + q, b = i * m + q; I.push(a, a + 1, b, a + 1, b + 1, b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2)); g.setAttribute('tone', new THREE.BufferAttribute(new Uint8Array(TN), 4, true)); g.setIndex(I); g.computeBoundingSphere(); this.add(g, M.strasse, s0, s1, 620);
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
  // Platten brechen kurz vor dem Roboter weg
  crumble(g, s) {
    const A = this.m3 ??= new THREE.Matrix4(), S = this.slabP; S.begin(); for (const q of this.slabs) { const d = q.s - s; if (d < -30 || d > 300) continue; const t = (g.t - (q.gap.beat * BEAT - 1.55 + q.off)); if (t > 2.6) continue; const f = Math.max(0, t); if (t > 0 && !q.down) { q.down = true; if (q.gap.fell !== true) { q.gap.fell = true; g.sound.sfx('bruch'); g.shake = Math.max(g.shake, .5); } } if (t < 0) q.down = false; if (t < -2) q.gap.fell = false; /* erst beim Neustart wieder scharf, sonst kracht jede Platte einzeln */ const { p, t: T1, u, r } = this.path.at(q.s, this.f), M1 = this.m4 ??= new THREE.Matrix4(); M1.set(r[0], u[0], -T1[0], p[0] + r[0] * q.x, r[1], u[1], -T1[1], p[1] + r[1] * q.x - 13 * f * f, r[2], u[2], -T1[2], p[2] + r[2] * q.x, 0, 0, 0, 1); if (f) M1.multiply(A.makeRotationX(q.r[0] * f * 3)).multiply(A.makeRotationZ(q.r[1] * f * 4)); M1.multiply(A.makeScale(1, 1, q.k)); S.add(M1, 1, 1, 1, 1); } S.end();
  }
  plane() { // große Wasserfläche, vorn fein und in der Ferne grob
    const P = [], I = [], R = 34, A = 40; for (let i = 0; i <= R; i++) for (let j = 0; j < A; j++) { const q = 7000 * (i / R) ** 2.6, a = j / A * 2 * PI; P.push(Math.cos(a) * q, 0, Math.sin(a) * q); } for (let i = 0; i < R; i++) for (let j = 0; j < A; j++) { const a = i * A + j, b = i * A + (j + 1) % A; I.push(a, b, a + A, b, b + A, a + A); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); return g;
  }
  dome() { this.sky = new THREE.Mesh(new THREE.SphereGeometry(6000, 32, 20), M.sturm); this.sky.frustumCulled = false; this.sky.renderOrder = -5; this.group.add(this.sky); }
}
