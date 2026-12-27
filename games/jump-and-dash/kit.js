// ── Baukasten ─────────────────────────────────────────────────────────────────
// Sammelt einfache Körper in einem einzigen Netz. Zwei Arten:
//   Modell   (Roboter, Hürden, Maschinen): normales Koordinatensystem, vorn ist -z
//   Kulisse  dieselben Koordinaten, aber z läuft die Halle entlang. finish(hall) biegt alles in die Kurven
//            und rechnet dabei das Licht aller Lampen fest in die Ecken ein.
import { THREE, M, TEX } from './gl.js';
import { newFrame } from './path.js';

const hex = {}; // "#rrggbb" → [r, g, b]
export const rgb = c => hex[c] ??= [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const lin = c => rgb(c).map(v => (v / 255) ** 2);

export class Kit {
  constructor(cap = 6000) {
    this.n = 0; this.ni = 0; this.cap = cap; this.icap = cap * 2;
    this.pos = new Float32Array(cap * 3); this.nor = new Float32Array(cap * 3); this.uv = new Float32Array(cap * 2);
    this.tone = new Uint8Array(cap * 4); this.surf = new Uint8Array(cap * 4); this.ao = new Uint8Array(cap); this.idx = new Uint32Array(this.icap);
    this.lod = 1; this.m = new THREE.Matrix4(); this.stack = []; this.lights = []; this.seg = 6;
    this.set('#888888');
  }
  // Farbe und Oberfläche: e Leuchten, g Glanz, l Textur, p Taktpuls, ph Phase, uv Texturgröße, ao Verschattung
  set(color, { e = 0, g = .45, l = 0, p = 0, ph = 0, uv = .25, ao = 1 } = {}) {
    this.c = rgb(color); this.a = [Math.round(Math.sqrt(e) * 255), g * 255, l * 17, p * 255, (((ph % 1) + 1) % 1) * 255]; this.us = uv; this.oc = ao * 255; return this;
  }
  push() { this.stack.push(this.m.clone()); return this; }
  pop() { this.m = this.stack.pop(); return this; }
  move(x, y, z) { this.m.multiply(T.makeTranslation(x, y, z)); return this; }
  turn(axis, a) { this.m.multiply(axis === 'x' ? T.makeRotationX(a) : axis === 'y' ? T.makeRotationY(a) : T.makeRotationZ(a)); return this; }
  scale(x, y = x, z = x) { this.m.multiply(T.makeScale(x, y, z)); return this; }
  group(x, y, z, fn) { this.push().move(x, y, z); fn(this); return this.pop(); }

  room(v, i) {
    const grow = (a, len) => { const b = new a.constructor(len); b.set(a); return b; };
    if (this.n + v > this.cap) { this.cap = Math.max(this.cap * 2, this.n + v); for (const k of ['pos', 'nor']) this[k] = grow(this[k], this.cap * 3); this.uv = grow(this.uv, this.cap * 2); for (const k of ['tone', 'surf']) this[k] = grow(this[k], this.cap * 4); this.ao = grow(this.ao, this.cap); }
    if (this.ni + i > this.icap) { this.icap = Math.max(this.icap * 2, this.ni + i); this.idx = grow(this.idx, this.icap); }
  }
  v(x, y, z, nx, ny, nz, u, w) {
    const e = this.m.elements, i = this.n * 3, p = this.pos, n = this.nor;
    p[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; p[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; p[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    // Normale: bei ungleicher Skalierung reicht das Teilen durch die Achsenlängen im Quadrat
    const sx = 1 / (e[0] ** 2 + e[1] ** 2 + e[2] ** 2), sy = 1 / (e[4] ** 2 + e[5] ** 2 + e[6] ** 2), sz = 1 / (e[8] ** 2 + e[9] ** 2 + e[10] ** 2); nx *= sx; ny *= sy; nz *= sz;
    const a = e[0] * nx + e[4] * ny + e[8] * nz, b = e[1] * nx + e[5] * ny + e[9] * nz, c = e[2] * nx + e[6] * ny + e[10] * nz, l = Math.hypot(a, b, c) || 1;
    n[i] = a / l; n[i + 1] = b / l; n[i + 2] = c / l;
    this.uv[this.n * 2] = u; this.uv[this.n * 2 + 1] = w;
    const q = this.n * 4, t = this.tone, s = this.surf; t[q] = this.c[0]; t[q + 1] = this.c[1]; t[q + 2] = this.c[2]; t[q + 3] = this.a[0]; s[q] = this.a[1]; s[q + 1] = this.a[2]; s[q + 2] = this.a[3]; s[q + 3] = this.a[4];
    this.ao[this.n] = this.oc; return this.n++;
  }
  tri(a, b, c) { const i = this.idx; i[this.ni++] = a; i[this.ni++] = b; i[this.ni++] = c; }
  // Gitterfläche: Ursprung o, Kanten a und b, Normale zeigt nach a × b
  face(o, a, b, sa = 1, sb = 1, uo = 0) {
    this.room((sa + 1) * (sb + 1), sa * sb * 6);
    const la = Math.hypot(...a), lb = Math.hypot(...b), n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], s = this.n, k = this.us;
    for (let j = 0; j <= sb; j++) for (let i = 0; i <= sa; i++) { const u = i / sa, w = j / sb; this.v(o[0] + a[0] * u + b[0] * w, o[1] + a[1] * u + b[1] * w, o[2] + a[2] * u + b[2] * w, n[0], n[1], n[2], (u * la + uo) * k, w * lb * k); }
    for (let j = 0; j < sb; j++) for (let i = 0; i < sa; i++) { const q = s + j * (sa + 1) + i; this.tri(q, q + 1, q + sa + 2); this.tri(q, q + sa + 2, q + sa + 1); }
    return this;
  }
  box(x, y, z, w, h, d, skip = '') {
    const g = this.seg, a = w / 2, b = h / 2, c = d / 2, nx = Math.ceil(w / g), ny = Math.ceil(h / g), nz = Math.ceil(d / g), uo = x + z;
    if (!skip.includes('f')) this.face([x - a, y - b, z + c], [w, 0, 0], [0, h, 0], nx, ny, uo);
    if (!skip.includes('b')) this.face([x + a, y - b, z - c], [-w, 0, 0], [0, h, 0], nx, ny, uo);
    if (!skip.includes('r')) this.face([x + a, y - b, z + c], [0, 0, -d], [0, h, 0], nz, ny, uo);
    if (!skip.includes('l')) this.face([x - a, y - b, z - c], [0, 0, d], [0, h, 0], nz, ny, uo);
    if (!skip.includes('t')) this.face([x - a, y + b, z + c], [w, 0, 0], [0, 0, -d], nx, nz, uo);
    if (!skip.includes('u')) this.face([x - a, y - b, z - c], [w, 0, 0], [0, 0, d], nx, nz, uo);
    return this;
  }
  // Rundum abgerundeter Quader
  rbox(x, y, z, w, h, d, r, s = 2) {
    s = Math.max(1, Math.round(s * this.lod));
    const half = [w / 2, h / 2, d / 2]; r = Math.min(r, ...half);
    const pts = []; for (let i = 0; i <= s; i++) pts.push([-1, -Math.PI / 4 * (1 - i / s)]); for (let i = 0; i <= s; i++) pts.push([1, Math.PI / 4 * i / s]);
    const N = pts.length;
    for (const [ia, ib, ic, sg] of [[0, 1, 2, 1], [0, 1, 2, -1], [2, 1, 0, 1], [2, 1, 0, -1], [0, 2, 1, 1], [0, 2, 1, -1]]) {
      this.room(N * N, N * N * 6); const st = this.n, flip = (ic === 2 ? sg : -sg) < 0;
      for (const [sb, tb] of pts) for (const [sa, ta] of pts) {
        const n = [0, 0, 0]; n[ia] = Math.tan(ta); n[ib] = Math.tan(tb); n[ic] = sg; const l = Math.hypot(...n), p = [0, 0, 0];
        for (let k = 0; k < 3; k++) n[k] = Math.round(n[k] / l * 1e6) / 1e6; p[ia] = sa * (half[ia] - r) + n[ia] * r; p[ib] = sb * (half[ib] - r) + n[ib] * r; p[ic] = sg * (half[ic] - r) + n[ic] * r;
        this.v(x + p[0], y + p[1], z + p[2], n[0], n[1], n[2], (p[ia] + half[ia]) * this.us, (p[ib] + half[ib]) * this.us);
      }
      for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const q = st + j * N + i; flip ? (this.tri(q, q + N, q + 1), this.tri(q + 1, q + N, q + N + 1)) : (this.tri(q, q + 1, q + N), this.tri(q + 1, q + N + 1, q + N)); }
    }
    return this;
  }
  // Weich geformte Hülle um y. rings: [[halbe Breite, halbe Tiefe, Höhe, Versatz nach z, Farbe ab hier], …] von unten nach oben.
  // p: 2 = Ellipse, 4 = fast eckig. Knicke über 50 Grad bleiben hart
  hull(x, y, z, rings, p = 3.2, n = 26) {
    const m = rings.length, S = [], pw = (v, e) => Math.sign(v) * Math.abs(v) ** e; this.push().move(x, y, z);
    for (let i = 0; i <= n; i++) { const a = (i % n) / n * Math.PI * 2, c = pw(Math.cos(a), 2 / p), s = -pw(Math.sin(a), 2 / p); S.push([c, s]); }
    const col = this.c, at = (j, [c, s]) => { const [w, d, h, o = 0] = rings[j]; return [w * c, h, d * s + o]; };
    const side = (j, [c, s]) => { const w = Math.max(rings[j][0], rings[j + 1][0]), d = Math.max(rings[j][1], rings[j + 1][1]); let a = pw(c, p - 1) / w, b = pw(s, p - 1) / d; const l = Math.hypot(a, b); a /= l; b /= l; const P = at(j, [c, s]), Q = at(j + 1, [c, s]), dr = (Q[0] - P[0]) * a + (Q[2] - P[2]) * b, dy = Q[1] - P[1], k = Math.hypot(dr, dy) || 1; return [a * dy / k, -dr / k, b * dy / k]; };
    const avg = (A, B) => A[0] * B[0] + A[1] * B[1] + A[2] * B[2] < .64 ? A : A.map((v, i) => v + B[i]);
    for (let j = 0; j < m - 1; j++) {
      if (rings[j][4]) this.c = rgb(rings[j][4]); this.room(n * 2 + 2, n * 6); const st = this.n;
      for (const e of [0, 1]) for (const q of S) { const N = side(j, q), o = e ? j < m - 2 ? side(j + 1, q) : N : j ? side(j - 1, q) : N, P = at(j + e, q); this.v(...P, ...avg(N, o), (P[0] + P[2]) * this.us, P[1] * this.us); }
      for (let i = 0; i < n; i++) { const q = st + i; this.tri(q, q + 1, q + n + 2); this.tri(q, q + n + 2, q + n + 1); }
    }
    this.c = col; return this.pop();
  }
  // Drehkörper um y. profile: [[Radius, Höhe], …] von unten nach oben; flat = harte Kanten
  lathe(profile, n = 12, flat = true, a0 = 0, a1 = Math.PI * 2) {
    n = Math.max(a1 - a0 < 1.2 ? 1 : 6, Math.round(n * this.lod)); // schmale Streifen dürfen aus einer Fläche bestehen
    const m = profile.length, ring = (r, y, nr, ny, v) => { for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, c = Math.cos(a), s = Math.sin(a); this.v(c * r, y, -s * r, c * nr, ny, -s * nr, a * Math.max(.5, this.rr ?? r) * this.us, v * this.us); } };
    const nn = i => { const [r0, y0] = profile[i], [r1, y1] = profile[i + 1], l = Math.hypot(r1 - r0, y1 - y0) || 1; return [(y1 - y0) / l, -(r1 - r0) / l]; };
    let v = 0; this.rr = Math.max(...profile.map(p => Math.abs(p[0])));
    for (let i = 0; i < m - 1; i++) {
      const [r0, y0] = profile[i], [r1, y1] = profile[i + 1], N = nn(i), len = Math.hypot(r1 - r0, y1 - y0), avg = (a, b) => { const q = [a[0] + b[0], a[1] + b[1]], l = Math.hypot(...q) || 1; return [q[0] / l, q[1] / l]; };
      const A = flat || !i ? N : avg(nn(i - 1), N), B = flat || i === m - 2 ? N : avg(N, nn(i + 1));
      this.room(n * 2 + 2, n * 6); const s = this.n; ring(r0, y0, ...A, v); v += len; ring(r1, y1, ...B, v);
      for (let k = 0; k < n; k++) { const q = s + k; this.tri(q, q + 1, q + n + 2); this.tri(q, q + n + 2, q + n + 1); }
    }
    this.rr = undefined; return this;
  }
  aim(axis) { if (axis === 'x') this.turn('z', -Math.PI / 2); if (axis === 'z') this.turn('x', Math.PI / 2); return this; } // y-Achse nach x oder z legen
  cyl(x, y, z, r, len, axis = 'y', n = 12, r2 = r, caps = true) {
    this.push().move(x, y, z).aim(axis); const h = len / 2, s = Math.max(1, Math.ceil(len / this.seg)), p = [];
    if (caps) p.push([0, -h]); for (let i = 0; i <= s; i++) p.push([r + (r2 - r) * i / s, -h + len * i / s]); if (caps) p.push([0, h]);
    this.lathe(p, n); return this.pop();
  }
  ball(x, y, z, r, n = 14, sy = 1, from = -Math.PI / 2, to = Math.PI / 2) {
    const p = [], m = Math.ceil(n * (to - from) / Math.PI * .6); for (let i = 0; i <= m; i++) { const a = from + (to - from) * i / m; p.push([Math.max(0, Math.cos(a)) * r, Math.sin(a) * r * sy]); }
    this.push().move(x, y, z).lathe(p, n, false); return this.pop();
  }
  capsule(x, y, z, r, len, axis = 'y', n = 12) {
    const p = [], h = len / 2; for (let i = 0; i <= 4; i++) { const a = -Math.PI / 2 + Math.PI / 2 * i / 4; p.push([Math.cos(a) * r, Math.sin(a) * r - h]); } for (let i = 0; i <= 4; i++) { const a = Math.PI / 2 * i / 4; p.push([Math.max(0, Math.cos(a)) * r, Math.sin(a) * r + h]); }
    this.push().move(x, y, z).aim(axis).lathe(p, n, false); return this.pop();
  }
  // Ring in der xy-Ebene (Achse z)
  ring(x, y, z, R, r, n = 24, m = 8, a0 = 0, a1 = Math.PI * 2, flat = false) {
    if (this.lod < 1) { n = Math.max(6, Math.round(n * this.lod)); m = Math.max(4, Math.round(m * this.lod)); }
    this.room((n + 1) * (m + 1) * 2, n * m * 6); this.push().move(x, y, z);
    if (flat) { // eckiger Querschnitt: r = [Breite, Tiefe]
      const [w, d] = r, c = [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]], N = [[0, 1], [1, 0], [0, -1], [-1, 0]];
      for (let k = 0; k < 4; k++) { this.room(n * 2 + 2, n * 6); const s = this.n, p = c[k], q = c[(k + 1) % 4]; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, co = Math.cos(a), si = Math.sin(a), u = a * R * this.us; for (const [o, v] of [[p, 0], [q, 1]]) this.v(co * (R + o[0]), si * (R + o[0]), o[1], co * N[k][0], si * N[k][0], N[k][1], u, v * Math.hypot(q[0] - p[0], q[1] - p[1]) * this.us); } for (let i = 0; i < n; i++) { const g = s + i * 2; this.tri(g, g + 1, g + 2); this.tri(g + 1, g + 3, g + 2); } }
      return this.pop();
    }
    const s = this.n; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, co = Math.cos(a), si = Math.sin(a); for (let j = 0; j <= m; j++) { const b = j / m * Math.PI * 2, c = Math.cos(b), q = Math.sin(b); this.v(co * (R + r * c), si * (R + r * c), r * q, co * c, si * c, q, a * R * this.us, b * r * this.us); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const q = s + i * (m + 1) + j; this.tri(q, q + m + 1, q + 1); this.tri(q + 1, q + m + 1, q + m + 2); }
    return this.pop();
  }
  // Balken oder Rohr zwischen zwei Punkten
  beam(a, b, w = .3, round = 0) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    this.push(); this.m.multiply(T.compose(new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), q, new THREE.Vector3(1, 1, 1)));
    round ? this.cyl(0, 0, 0, w, l, 'y', round, w, false) : this.box(0, 0, 0, w, l, w, 'tu'); return this.pop();
  }
  pipe(pts, r, n = 8) { for (let i = 1; i < pts.length; i++) { this.beam(pts[i - 1], pts[i], r, n); if (i < pts.length - 1) this.ball(...pts[i], r * 1.02, n); } return this; }
  gear(x, y, z, R, depth, teeth = 14, tooth = .16) { // Achse z
    this.push().move(x, y, z); const d = depth / 2, n = teeth * 4, pr = i => R * (i % 4 < 2 ? 1 + tooth : 1);
    this.room(n * 4 + n * 6, n * 24);
    for (const s of [1, -1]) { const c = this.v(0, 0, d * s, 0, 0, s, .5, .5), st = this.n; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2 + (i % 2 ? .02 : -.02) * (i % 4 < 2 ? -1 : 1), r = pr(i % n); this.v(Math.cos(a) * r, Math.sin(a) * r, d * s, 0, 0, s, Math.cos(a) * r * this.us, Math.sin(a) * r * this.us); } for (let i = 0; i < n; i++) s > 0 ? this.tri(c, st + i, st + i + 1) : this.tri(c, st + i + 1, st + i); }
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, r0 = pr(i), r1 = pr((i + 1) % n), p = [Math.cos(a) * r0, Math.sin(a) * r0], q = [Math.cos(b) * r1, Math.sin(b) * r1]; this.room(4, 6); const nx = q[1] - p[1], ny = -(q[0] - p[0]); const A = this.v(p[0], p[1], d, nx, ny, 0, 0, 0), B = this.v(p[0], p[1], -d, nx, ny, 0, depth * this.us, 0), C = this.v(q[0], q[1], -d, nx, ny, 0, depth * this.us, .2), D = this.v(q[0], q[1], d, nx, ny, 0, 0, .2); this.tri(A, B, C); this.tri(A, C, D); }
    return this.pop();
  }

  // Lampe: beleuchtet alles in Reichweite, wird beim Fertigstellen eingerechnet
  light(x, y, z, color, power = 1, range = 14) {
    const p = L.set(x, y, z).applyMatrix4(this.m), c = lin(color); this.lights.push([p.x, p.y, p.z, c[0] * power, c[1] * power, c[2] * power, range * range]); return this;
  }

  geometry() { return this.finish(null, 0); }
  // hall: Rahmen-Funktion der Halle, h0: Stelle, an der z = 0 liegt
  finish(hall, h0, extra = []) {
    const n = this.n, lit = new Uint8Array(n * 4), P = this.pos, N = this.nor, ls = [...this.lights, ...extra], nor = new Int8Array(n * 4), F = this.F ??= newFrame();
    for (let i = 0; i < n; i++) {
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2]; let r = 0, g = 0, b = 0;
      for (const l of ls) {
        const dx = l[0] - x, dy = l[1] - y, dz = l[2] - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > l[6]) continue;
        const q = 1 - d2 / l[6], w = Math.max(0, (dx * nx + dy * ny + dz * nz) / Math.sqrt(d2 + .01) * .85 + .15) * q * q / (1 + d2 * .035); r += l[3] * w; g += l[4] * w; b += l[5] * w;
      }
      const enc = v => Math.min(255, Math.sqrt(v / 5) * 255); lit[i * 4] = enc(r); lit[i * 4 + 1] = enc(g); lit[i * 4 + 2] = enc(b); lit[i * 4 + 3] = this.ao[i];
      let a = nx, c = ny, d = nz;
      if (hall) { hall(h0 - z, F); const { p, u, t, r: R } = F; for (let k = 0; k < 3; k++) P[i * 3 + k] = p[k] + R[k] * x + u[k] * y; a = R[0] * nx + u[0] * ny - t[0] * nz; c = R[1] * nx + u[1] * ny - t[1] * nz; d = R[2] * nx + u[2] * ny - t[2] * nz; }
      nor[i * 4] = a * 127; nor[i * 4 + 1] = c * 127; nor[i * 4 + 2] = d * 127;
    }
    const G = new THREE.BufferGeometry(), at = (name, a, s, norm = false) => G.setAttribute(name, new THREE.BufferAttribute(a, s, norm));
    at('position', P.slice(0, n * 3), 3); at('normal', nor, 4, true); at('uv', this.uv.slice(0, n * 2), 2);
    at('tone', this.tone.slice(0, n * 4), 4, true); at('surf', this.surf.slice(0, n * 4), 4, true); at('lit', lit, 4, true);
    G.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(this.idx.subarray(0, this.ni)) : this.idx.slice(0, this.ni), 1)); G.computeBoundingSphere();
    return G;
  }
  mesh() { return new THREE.Mesh(this.geometry(), M.werk); }
}
const T = new THREE.Matrix4(), L = new THREE.Vector3();

// Leuchtflächen: Lichtkegel, Scheine, Strahlen. Farbe mit Deckkraft je Ecke, wird aufaddiert
export class Glow {
  constructor() { this.p = []; this.c = []; this.i = []; }
  v(p, c, a) { this.p.push(...p); this.c.push(...rgb(c), Math.round(Math.min(1, a) * 255)); return this.p.length / 3 - 1; }
  // Band mit weichen Rändern: Mittellinie a → b, halbe Breiten als Vektoren wa, wb, Deckkraft ka → kb
  band(a, b, wa, wb, color, ka, kb) {
    const add = (p, w, s) => [p[0] + w[0] * s, p[1] + w[1] * s, p[2] + w[2] * s], S = [[-1, 0], [-.45, .72], [0, 1], [.45, .72], [1, 0]];
    const r = S.map(([s, k]) => [this.v(add(a, wa, s), color, ka * k), this.v(add(b, wb, s), color, kb * k)]);
    for (let i = 0; i < r.length - 1; i++) this.i.push(r[i][0], r[i + 1][0], r[i][1], r[i + 1][0], r[i + 1][1], r[i][1]);
    return this;
  }
  disc(p, ax, ay, color, k, n = 14) { const c = this.v(p, color, k), s = c + 1; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, x = Math.cos(a), y = Math.sin(a); this.v([0, 1, 2].map(j => p[j] + ax[j] * x + ay[j] * y), color, 0); if (i) this.i.push(c, s + i - 1, s + i); } return this; }
  finish(hall, h0) {
    if (hall) { const F = newFrame(); for (let i = 0; i < this.p.length; i += 3) { const [x, y, z] = [this.p[i], this.p[i + 1], this.p[i + 2]]; hall(h0 - z, F); for (let k = 0; k < 3; k++) this.p[i + k] = F.p[k] + F.r[k] * x + F.u[k] * y; } }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); G.setAttribute('tone', new THREE.BufferAttribute(new Uint8Array(this.c), 4, true)); G.setIndex(this.i); G.computeBoundingSphere(); return G;
  }
}

// Vorrat gleicher Modelle: jedes Bild neu gefüllt mit dem, was gerade in Sichtweite ist. Ein Zeichenaufruf je Sorte
export class Pool {
  constructor(geometry, max, material = M.werk) {
    const g = geometry; this.tint = new THREE.InstancedBufferAttribute(new Float32Array(max * 4).fill(1), 4); this.tint.setUsage(THREE.DynamicDrawUsage); g.setAttribute('tint', this.tint);
    this.mesh = new THREE.InstancedMesh(g, material, max); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.max = max; this.n = 0;
  }
  begin() { this.n = 0; }
  // m: Float32Array(16) oder Matrix4
  add(m, r = 1, g = 1, b = 1, e = 1) { if (this.n >= this.max) return; this.mesh.instanceMatrix.array.set(m.elements || m, this.n * 16); const t = this.tint.array, i = this.n++ * 4; t[i] = r; t[i + 1] = g; t[i + 2] = b; t[i + 3] = e; }
  end() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (this.n) { const i = this.mesh.instanceMatrix, t = this.tint; i.clearUpdateRanges(); i.addUpdateRange(0, this.n * 16); i.needsUpdate = true; t.clearUpdateRanges(); t.addUpdateRange(0, this.n * 4); t.needsUpdate = true; } }
}
export { TEX };
