// ── Kesselwerk: Geometrie-Baukasten ──────────────────────────────────────────
// Aus einfachen Teilen entstehen Modelle als eine einzige Geometrie. Jede Ecke trägt Farbe, Material,
// Bewegung und Ausbaustufe. Der Shader (shader.js) macht daraus alles, was sich dreht, stampft und glüht.

import * as THREE from '../../vendor/three/three.module.min.js';

// Material: [Farbe, Metall, Rauheit, Leuchten]
// Leuchten: 0 nichts, 1 Glut (nach Hitze), 2 Gaslicht, 3 Fenster, 4 Zifferblatt, 5 Kontrolllampe, 6 glühendes Werkstück, 7 Laufband
export const M = {
  brass: ['#d9a441', 1, 0.3], brassDark: ['#a87428', 1, 0.42], gold: ['#ffc94d', 1, 0.2], copper: ['#cf6d3c', 1, 0.32], copperOld: ['#6fa08e', 0.35, 0.65], roof: ['#6fa08e', 0.3, 0.6, 11],
  iron: ['#4b535a', 0.7, 0.55], ironDark: ['#2d3338', 0.6, 0.6], steel: ['#9aa8b1', 1, 0.32], chrome: ['#cfd8dc', 1, 0.16],
  wood: ['#6d4427', 0, 0.75, 10], woodLight: ['#9c6a3c', 0, 0.7, 10], woodDark: ['#442a1a', 0, 0.8, 10], leather: ['#5a3524', 0, 0.8], rubber: ['#33302f', 0, 0.85],
  green: ['#2f6b58', 0.1, 0.35], red: ['#9c3b30', 0.1, 0.35], petrol: ['#28677a', 0.1, 0.35], cream: ['#e9d9b4', 0.05, 0.4], navy: ['#2c4460', 0.1, 0.35], plum: ['#6b4358', 0.1, 0.35],
  brick: ['#94503c', 0, 0.85, 9], brickDark: ['#6e4034', 0, 0.85, 9], stone: ['#8b8a80', 0, 0.9, 13], stoneDark: ['#5e6162', 0, 0.9, 13],
  coal: ['#24262b', 0.25, 0.45], ember: ['#ff7a26', 0, 0.8, 1], lamp: ['#ffc36b', 0, 0.5, 2], window: ['#ffc97d', 0, 0.3, 3], dial: ['#f4ead0', 0, 0.35, 4], signal: ['#ffffff', 0, 0.3, 5], hot: ['#ff9340', 0.4, 0.5, 6],
  glass: ['#a9dcd6', 0.2, 0.08], glassGreen: ['#5fae93', 0.2, 0.1], water: ['#3f8fa0', 0.3, 0.05], white: ['#eee7d6', 0, 0.6], black: ['#1d2023', 0.2, 0.5]
};
export const mat = (hex, metal = 0, rough = 0.6, glow = 0) => [hex, metal, rough, glow];

const V = THREE.Vector3, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _n = new THREE.Matrix3();
const TAU = Math.PI * 2;
const cache = new Map();
const rgb = hex => { let c = cache.get(hex); if (!c) { const n = parseInt(hex.slice(1), 16); cache.set(hex, c = [n >> 16 & 255, n >> 8 & 255, n & 255]); } return c; };

export class Kit {
  constructor({ lite = false } = {}) {
    this.lite = lite;
    this.pos = []; this.nor = []; this.col = []; this.mat = []; this.anim = []; this.piv = []; this.idx = [];
    this.stack = [new THREE.Matrix4()];
    this.now = { anim: null, lvl: [0, 7], extra: 0, long: null };
  }
  get n() { return this.pos.length / 3; }
  seg(full, lite) { return this.lite ? lite ?? Math.max(5, Math.round(full * 0.5)) : full; }
  // Alles in fn wird verschoben, gedreht (Bogenmaß), skaliert
  at(p, r, fn, s) {
    if (typeof r === 'function') { s = fn; fn = r; r = null; }
    _e.set(...(r || [0, 0, 0])); _q.setFromEuler(_e);
    _m.compose(new V(...p), _q, typeof s === 'number' ? new V(s, s, s) : s ? new V(...s) : new V(1, 1, 1));
    this.stack.push(this.stack.at(-1).clone().multiply(_m));
    fn(this);
    this.stack.pop();
    return this;
  }
  // Nur auf Stufe min bis max zu sehen
  level(min, max, fn) { if (typeof max === 'function') { fn = max; max = 7; } const was = this.now.lvl; this.now.lvl = [Math.max(min, was[0]), Math.min(max, was[1])]; fn(this); this.now.lvl = was; return this; }
  detail(fn) { if (!this.lite) fn(this); return this; }
  // Bewegung für alles in fn. pivot und Achse gelten im gerade gültigen Raum. Art siehe shader.js
  move(type, axis, { pivot = [0, 0, 0], speed = 1, offset = 0, amp = 1 }, fn) {
    const m = this.stack.at(-1), p = new V(...pivot).applyMatrix4(m);
    const dir = new V(axis === 'x' ? 1 : 0, axis === 'y' ? 1 : 0, axis === 'z' ? 1 : 0).transformDirection(m);
    const abs = [Math.abs(dir.x), Math.abs(dir.y), Math.abs(dir.z)], a = abs.indexOf(Math.max(...abs)), sign = Math.sign([dir.x, dir.y, dir.z][a]) || 1;
    const scale = m.getMaxScaleOnAxis(), slide = type === 2 || type === 3 || type === 5 || type === 9;
    const was = this.now.anim;
    this.now.anim = { a: [type * 10 + a, type === 1 ? speed * sign : speed, offset, slide ? amp * scale * (type === 5 ? 1 : sign) : amp * sign], p: [p.x, p.y, p.z] };
    fn(this);
    this.now.anim = was;
    return this;
  }
  spin(axis, o, fn) { return this.move(1, axis, o, fn); }
  slide(axis, o, fn) { return this.move(2, axis, o, fn); }
  stamp(axis, o, fn) { return this.move(3, axis, o, fn); }
  swing(axis, o, fn) { return this.move(4, axis, o, fn); }
  orbit(axis, o, fn) { return this.move(5, axis, o, fn); }
  needle(axis, o, fn) { return this.move(6, axis, o, fn); }
  grow(axis, o, fn) { return this.move(7, axis, o, fn); }

  vert(p, n, m, shade = 1) {
    const M4 = this.stack.at(-1), v = new V(...p).applyMatrix4(M4);
    _n.getNormalMatrix(M4);
    const k = new V(...n).applyMatrix3(_n).normalize(), c = rgb(m[0]);
    this.pos.push(v.x, v.y, v.z); this.nor.push(k.x, k.y, k.z);
    this.col.push(Math.min(255, c[0] * shade), Math.min(255, c[1] * shade), Math.min(255, c[2] * shade), 255);
    this.mat.push(m[1] * 255, m[2] * 255, (m[3] || 0) * 16, m[3] === 10 ? this.grain(M4) : this.now.extra);
    const a = this.now.anim, l = this.now.lvl;
    this.anim.push(...(a ? a.a : [0, 0, 0, 0])); this.piv.push(...(a ? a.p : [0, 0, 0]), l[0] + l[1] * 8);
    return this.n - 1;
  }
  tri(a, b, c) { this.idx.push(a, b, c); }
  quad(p, n, m, shade) { // p: vier Ecken gegen den Uhrzeigersinn
    const i = p.map((q, k) => this.vert(q, Array.isArray(n[0]) ? n[k] : n, m, shade));
    this.tri(i[0], i[1], i[2]); this.tri(i[0], i[2], i[3]);
    return this;
  }
  // Holz: Richtung der Maserung (1 bis 3 für x, y, z), dazu 4, wenn die Fläche aus mehreren Brettern besteht
  grain(M4) {
    const l = this.now.long, v = new V(l?.[0] ?? 0, l?.[1] ?? 1, l?.[2] ?? 0).transformDirection(M4), a = [Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)];
    return (a.indexOf(Math.max(...a)) + 1 + (l?.[3] ? 4 : 0)) * 20;
  }
  // Quader mit Fase, Mitte unten bei y = 0
  box(w, h, d, m, o = {}) {
    const s = [w, h, d], i = s.indexOf(Math.max(w, h, d)); this.now.long = [0, 1, 2].map(j => +(j === i)); this.now.long.push(s.filter((_, j) => j !== i).some(q => q > 0.42));
    this.quader(w, h, d, m, o); this.now.long = null;
    return this;
  }
  quader(w, h, d, m, o) {
    const x = w / 2, z = d / 2, b = this.lite && !o.keep ? 0 : Math.min(o.b ?? 0.03, w / 3, h / 3, d / 3), y0 = o.y0 ?? 0, y1 = y0 + h;
    const X = x - b, Z = z - b, A = y0 + b, B = y1 - b;
    this.quad([[X, y1, Z], [X, y1, -Z], [-X, y1, -Z], [-X, y1, Z]], [0, 1, 0], m, o.top);
    if (!o.noBottom && y0 > 0.02) this.quad([[X, y0, -Z], [X, y0, Z], [-X, y0, Z], [-X, y0, -Z]], [0, -1, 0], m, 0.7);
    this.quad([[x, A, Z], [x, A, -Z], [x, B, -Z], [x, B, Z]], [1, 0, 0], m); this.quad([[-x, A, -Z], [-x, A, Z], [-x, B, Z], [-x, B, -Z]], [-1, 0, 0], m);
    this.quad([[-X, A, z], [X, A, z], [X, B, z], [-X, B, z]], [0, 0, 1], m); this.quad([[X, A, -z], [-X, A, -z], [-X, B, -z], [X, B, -z]], [0, 0, -1], m);
    if (!b) return this;
    const s = 0.7071, k = 1.12;
    this.quad([[X, y1, -Z], [X, y1, Z], [x, B, Z], [x, B, -Z]].reverse().reverse(), [s, s, 0], m, k); this.quad([[-X, y1, Z], [-X, y1, -Z], [-x, B, -Z], [-x, B, Z]], [-s, s, 0], m, k);
    this.quad([[X, y1, Z], [-X, y1, Z], [-X, B, z], [X, B, z]], [0, s, s], m, k); this.quad([[-X, y1, -Z], [X, y1, -Z], [X, B, -z], [-X, B, -z]], [0, s, -s], m, k);
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const c = [[sx * x, A, sz * Z], [sx * X, A, sz * z], [sx * X, B, sz * z], [sx * x, B, sz * Z]];
      this.quad(sx * sz > 0 ? c.slice().reverse() : c, [sx * s, 0, sz * s], m, k);
      const t = [[sx * X, y1, sz * Z], [sx * x, B, sz * Z], [sx * X, B, sz * z]], f = sx * sz > 0 ? [t[0], t[2], t[1]] : t;
      const i = f.map(q => this.vert(q, [sx * 0.577, 0.577, sz * 0.577], m, k)); this.tri(...i);
    }
    return this;
  }
  // Drehkörper um y. prof: [[Radius, Höhe], …] von unten nach oben. Knicke über 30 Grad bleiben hart
  lathe(prof, m, seg = 14, o = {}) {
    seg = this.seg(seg, o.lite);
    const arc = o.arc ?? TAU, full = arc === TAU;
    const nrm = prof.slice(1).map((p, i) => { const dr = p[0] - prof[i][0], dy = p[1] - prof[i][1], l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l]; });
    for (let j = 0; j + 1 < prof.length; j++) {
      const na = nrm[j], mix = (p, q) => { if (!q || p[0] * q[0] + p[1] * q[1] < 0.8) return p; const x = p[0] + q[0], y = p[1] + q[1], l = Math.hypot(x, y); return [x / l, y / l]; };
      const n0 = mix(na, nrm[j - 1]), n1 = mix(na, nrm[j + 1]), base = this.n, mm = o.mats?.[j] || m;
      for (let i = 0; i <= seg; i++) {
        const a = arc * i / seg, c = Math.cos(a), s = Math.sin(a);
        this.vert([c * prof[j][0], prof[j][1], s * prof[j][0]], [c * n0[0], n0[1], s * n0[0]], mm);
        this.vert([c * prof[j + 1][0], prof[j + 1][1], s * prof[j + 1][0]], [c * n1[0], n1[1], s * n1[0]], mm);
      }
      for (let i = 0; i < seg; i++) {
        const k = base + i * 2;
        if (prof[j + 1][0] > 1e-4) this.tri(k, k + 1, k + 3);
        if (prof[j][0] > 1e-4) this.tri(k, k + 3, k + 2);
      }
    }
    return full ? this : this;
  }
  cyl(r, h, m, o = {}) {
    const r2 = o.r2 ?? r, b = this.lite ? 0 : Math.min(o.b ?? 0.02, r * 0.3, h * 0.3), y = o.y0 ?? 0;
    const p = [];
    if (!o.open) p.push([0, y]);
    if (b) p.push([r - b, y], [r, y + b], [r2, y + h - b], [r2 - b, y + h]); else p.push([r, y], [r2, y + h]);
    if (!o.open) p.push([0, y + h]);
    return this.lathe(p, m, o.seg ?? 14, o);
  }
  sphere(r, m, o = {}) { const k = this.seg(o.rings ?? 7, 4), p = []; for (let i = 0; i <= k; i++) { const a = -Math.PI / 2 + Math.PI * i / k * (o.half ? 0.5 : 1) + (o.half ? Math.PI / 2 : 0); p.push([Math.max(0, Math.cos(a) * r), Math.sin(a) * r * (o.sy ?? 1)]); } return this.lathe(p, m, o.seg ?? 12); }
  // Ring um y
  torus(R, r, m, o = {}) {
    const S = this.seg(o.seg ?? 20, o.lite ?? 10), T = this.seg(o.tube ?? 7, 4), arc = o.arc ?? TAU, base = this.n;
    for (let i = 0; i <= S; i++) for (let j = 0; j <= T; j++) {
      const a = arc * i / S, b = TAU * j / T, c = Math.cos(a), s = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      this.vert([c * (R + r * cb), r * sb, s * (R + r * cb)], [c * cb, sb, s * cb], m);
    }
    for (let i = 0; i < S; i++) for (let j = 0; j < T; j++) { const k = base + i * (T + 1) + j; this.tri(k, k + 1, k + T + 2); this.tri(k, k + T + 2, k + T + 1); }
    return this;
  }
  // Rohr entlang von Punkten, Knicke werden rund
  pipe(pts, r, m, o = {}) {
    const P = pts.map(p => new V(...p)), path = [], bend = o.bend ?? r * 1.8;
    path.push(P[0]);
    for (let i = 1; i < P.length - 1; i++) {
      const a = P[i - 1].clone().sub(P[i]), b = P[i + 1].clone().sub(P[i]), d = Math.min(bend, a.length() / 2, b.length() / 2), k = this.lite ? 2 : 4;
      const A = P[i].clone().addScaledVector(a.normalize(), d), B = P[i].clone().addScaledVector(b.normalize(), d);
      for (let j = 0; j <= k; j++) { const t = j / k; path.push(A.clone().multiplyScalar((1 - t) ** 2).addScaledVector(P[i], 2 * t * (1 - t)).addScaledVector(B, t * t)); }
    }
    path.push(P.at(-1));
    const S = this.seg(o.seg ?? 8, 5);
    let up = new V(0, 1, 0), prev = -1;
    for (let i = 0; i < path.length; i++) {
      const dir = (path[i + 1] || path[i]).clone().sub(path[i - 1] || path[i]).normalize();
      if (Math.abs(dir.dot(up)) > 0.95) up = Math.abs(dir.x) < 0.9 ? new V(1, 0, 0) : new V(0, 0, 1);
      const side = new V().crossVectors(up, dir).normalize(); up = new V().crossVectors(dir, side).normalize();
      const base = this.n;
      for (let j = 0; j <= S; j++) { const a = TAU * j / S, n = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)), q = path[i].clone().addScaledVector(n, r); this.vert([q.x, q.y, q.z], [n.x, n.y, n.z], m); }
      if (prev >= 0) for (let j = 0; j < S; j++) { this.tri(prev + j, prev + j + 1, base + j + 1); this.tri(prev + j, base + j + 1, base + j); }
      prev = base;
    }
    return this;
  }
  // Zahnrad um y, liegt auf y = 0
  gear(r, teeth, h, m, o = {}) {
    const t = this.lite ? Math.max(6, Math.round(teeth * 0.6)) : teeth, ro = r, ri = r - (o.depth ?? Math.min(0.12, r * 0.22)), hole = o.rim ?? ri * 0.72, out = [];
    for (let i = 0; i < t; i++) { const a = TAU * i / t, w = TAU / t; for (const [k, q] of [[-0.3, ri], [-0.17, ro], [0.17, ro], [0.3, ri]]) out.push([Math.cos(a + w * k) * q, Math.sin(a + w * k) * q]); }
    const n = out.length;
    for (const [y, ny] of [[h, 1], [0, -1]]) {
      if (this.lite && ny < 0) continue;
      const base = this.n;
      for (const p of out) { this.vert([p[0], y, p[1]], [0, ny, 0], m); const l = Math.hypot(p[0], p[1]); this.vert([p[0] / l * hole, y, p[1] / l * hole], [0, ny, 0], m, 0.92); }
      for (let i = 0; i < n; i++) { const a = base + i * 2, b = base + ((i + 1) % n) * 2; if (ny > 0) { this.tri(a, a + 1, b + 1); this.tri(a, b + 1, b); } else { this.tri(a, b + 1, a + 1); this.tri(a, b, b + 1); } }
    }
    for (let i = 0; i < n; i++) { const p = out[i], q = out[(i + 1) % n], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1; this.quad([[p[0], 0, p[1]], [p[0], h, p[1]], [q[0], h, q[1]], [q[0], 0, q[1]]], [dz / l, 0, -dx / l], m, 1.05); }
    if (hole > 0.05) {
      const S = this.seg(14, 7), base = this.n;
      for (let i = 0; i <= S; i++) { const a = TAU * i / S, c = Math.cos(a), s = Math.sin(a); this.vert([c * hole, 0, s * hole], [-c, 0, -s], m, 0.75); this.vert([c * hole, h, s * hole], [-c, 0, -s], m, 0.75); }
      for (let i = 0; i < S; i++) { const k = base + i * 2; this.tri(k, k + 3, k + 1); this.tri(k, k + 2, k + 3); }
      const hub = Math.max(0.05, r * 0.2), sp = o.spokes ?? 5;
      this.cyl(hub, h * 1.5, o.hub || m, { y0: -h * 0.25, seg: 10 });
      for (let i = 0; i < sp; i++) this.at([0, 0, 0], [0, TAU * i / sp, 0], () => this.at([(hub + hole) / 2, h * 0.15, 0], () => this.box(hole - hub + 0.03, h * 0.7, r * 0.16, m, { b: 0.01 })));
    }
    return this;
  }
  rivets(pts, m = M.brass, r = 0.03) { if (!this.lite) for (const p of pts) this.at(p, () => this.lathe([[r, 0], [r * 0.75, r * 0.6], [0, r * 0.85]], m, 6)); return this; }
  // Nietenreihe an den Oberkanten einer Platte
  rivetRing(w, d, y, m, step = 0.3, r = 0.028) {
    const p = [], nx = Math.max(1, Math.round(w / step)), nz = Math.max(1, Math.round(d / step));
    for (let i = 0; i <= nx; i++) p.push([-w / 2 + w * i / nx, y, -d / 2], [-w / 2 + w * i / nx, y, d / 2]);
    for (let i = 1; i < nz; i++) p.push([-w / 2, y, -d / 2 + d * i / nz], [w / 2, y, -d / 2 + d * i / nz]);
    return this.rivets(p, m, r);
  }
  // Satteldach: Breite x, Höhe, Tiefe z
  roof(w, h, d, m, o = {}) {
    this.now.extra = d > 2.5 ? 255 : 0;
    const x = w / 2, z = d / 2, y = o.y0 ?? 0, l = Math.hypot(h, x), n = [h / l, x / l];
    this.quad([[x, y, z], [x, y, -z], [0, y + h, -z], [0, y + h, z]], [n[0], n[1], 0], m); this.quad([[-x, y, -z], [-x, y, z], [0, y + h, z], [0, y + h, -z]], [-n[0], n[1], 0], m);
    const g = o.gable || m; this.now.long = [1, 0, 0, 1];
    let i = [[-x, y, z], [x, y, z], [0, y + h, z]].map(p => this.vert(p, [0, 0, 1], g)); this.tri(...i);
    i = [[x, y, -z], [-x, y, -z], [0, y + h, -z]].map(p => this.vert(p, [0, 0, -1], g)); this.tri(...i); this.now.long = null; this.now.extra = 0;
    return this;
  }

  // Schatten in Ecken: jede Ecke tastet ein grobes Raster des Modells ab
  bake(strength = 1, ground = true) {
    const N = 26, box = new THREE.Box3().setFromArray(this.pos), size = box.getSize(new V()), step = Math.max(size.x, size.y, size.z, 0.2) / N, grid = new Uint8Array((N + 2) ** 3);
    const at = (x, y, z) => { const i = Math.floor((x - box.min.x) / step) + 1, j = Math.floor((y - box.min.y) / step) + 1, k = Math.floor((z - box.min.z) / step) + 1; return i < 0 || j < 0 || k < 0 || i > N + 1 || j > N + 1 || k > N + 1 ? -1 : (i * (N + 2) + j) * (N + 2) + k; };
    const P = this.pos, a = new V(), b = new V(), c = new V(), q = new V();
    for (let t = 0; t < this.idx.length; t += 3) {
      if (this.piv[this.idx[t] * 4 + 3] % 8 > 2) continue; // spätere Ausbauten werfen auf Stufe 1 keinen Schatten
      a.fromArray(P, this.idx[t] * 3); b.fromArray(P, this.idx[t + 1] * 3); c.fromArray(P, this.idx[t + 2] * 3);
      const n = Math.min(24, Math.ceil(Math.max(a.distanceTo(b), a.distanceTo(c), b.distanceTo(c)) / step));
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n; q.set(0, 0, 0).addScaledVector(a, 1 - u - v).addScaledVector(b, u).addScaledVector(c, v); const g = at(q.x, q.y, q.z); if (g >= 0) grid[g] = 1; }
    }
    const dirs = [];
    for (let i = 0; i < 14; i++) { const y = 1 - 2 * (i + 0.5) / 14, r = Math.sqrt(1 - y * y), f = i * 2.39996; dirs.push([Math.cos(f) * r, y, Math.sin(f) * r]); }
    for (let i = 0; i < this.n; i++) {
      const nx = this.nor[i * 3], ny = this.nor[i * 3 + 1], nz = this.nor[i * 3 + 2], x = P[i * 3] + nx * step * 1.2, y = P[i * 3 + 1] + ny * step * 1.2, z = P[i * 3 + 2] + nz * step * 1.2;
      let hit = 0, sum = 0;
      for (const d of dirs) {
        const w = d[0] * nx + d[1] * ny + d[2] * nz;
        if (w <= 0.05) continue;
        sum += w;
        for (let s = 1; s <= 6; s++) { const l = s * step * 1.35, yy = y + d[1] * l; if (ground && yy < 0) { hit += w * 0.85 * (1 - s / 10); break; } const g = at(x + d[0] * l, yy, z + d[2] * l); if (g < 0) break; if (grid[g]) { hit += w * (1 - s / 9); break; } }
      }
      this.col[i * 4 + 3] = Math.round(255 * Math.max(0.18, 1 - strength * hit / (sum || 1)));
    }
    return this;
  }
  build() {
    // Jedes Dreieck schaut dorthin, wohin seine Normalen zeigen
    const P = this.pos, N = this.nor, I = this.idx;
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      if ((uy * vz - uz * vy) * (N[a] + N[b] + N[c]) + (uz * vx - ux * vz) * (N[a + 1] + N[b + 1] + N[c + 1]) + (ux * vy - uy * vx) * (N[a + 2] + N[b + 2] + N[c + 2]) < 0) { const k = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = k; }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(this.nor, v => Math.round(v * 127)), 3, true));
    g.setAttribute('aCol', new THREE.BufferAttribute(Uint8Array.from(this.col), 4, true));
    g.setAttribute('aMat', new THREE.BufferAttribute(Uint8Array.from(this.mat), 4, true));
    g.setAttribute('aAnim', new THREE.BufferAttribute(new Float32Array(this.anim), 4));
    g.setAttribute('aPiv', new THREE.BufferAttribute(new Float32Array(this.piv), 4));
    g.setIndex(this.n > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.idx), 1) : new THREE.BufferAttribute(new Uint16Array(this.idx), 1));
    g.userData.tris = this.idx.length / 3;
    return g;
  }
}
