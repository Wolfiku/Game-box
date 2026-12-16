// ── Tag & Tal: Landschaft ────────────────────────────────────────────────────
// Baut aus dem Kachel-Text ein 3D-Modell. Alles (Boden, Bäume, Häuser, Wasser) steckt in einer
// einzigen Geometrie mit Farben pro Punkt: ein Zeichenaufruf statt hunderter, wichtig fürs Tablet.

import * as THREE from '../../vendor/three/three.module.min.js';

export const A = Math.sqrt(3) / 2; // Abstand Mitte – Kante, Radius der Ecken ist 1
export const hexToWorld = (q, r) => [Math.sqrt(3) * (q + r / 2), 1.5 * r];
export function worldToHex(x, z) {
  const r = z / 1.5, q = x / Math.sqrt(3) - r / 2, s = -q - r;
  let rq = Math.round(q), rr = Math.round(r);
  const rs = Math.round(s), dq = Math.abs(rq - q), dr = Math.abs(rr - r), ds = Math.abs(rs - s);
  if (dq > dr && dq > ds) rq = -rr - rs; else if (dr > ds) rr = -rq - rs;
  return [rq, rr];
}
const NORMALS = Array.from({ length: 6 }, (_, i) => [Math.cos(i * Math.PI / 3), Math.sin(i * Math.PI / 3)]);

// ── Zufall aus Koordinaten: gleiche Stelle, gleiches Ergebnis ──
export function hash(x, y, s = 0) {
  let h = Math.imul(Math.round(x * 1000) | 0, 374761393) + Math.imul(Math.round(y * 1000) | 0, 668265263) + Math.imul(s, 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
function noise(x, y, s = 0) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ── Farben ──
const rgb = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const shade = (c, f) => [Math.min(1, c[0] * f), Math.min(1, c[1] * f), Math.min(1, c[2] * f)];
const pal = list => list.map(rgb);

// Vier Gegenden, die weich ineinander übergehen: Sommer, Herbst, Kirschblüte, Nordwald
const LANDS = [
  { grass: rgb('#93c354'), forest: rgb('#5d9a45'), leaf: pal(['#3f8f46', '#63a843', '#86b843', '#2f7a4a']), fir: pal(['#2d7350', '#3a8552']), crop: pal(['#efc54c', '#e6b23e']), soil: rgb('#c99f52'), bloom: pal(['#ffffff', '#ffd84f', '#ff7f6b']), firs: 0.35 },
  { grass: rgb('#c3b850'), forest: rgb('#a08a3f'), leaf: pal(['#dd8a3c', '#eab04c', '#c9583c', '#d8743a', '#e6c65a', '#b9b24a']), fir: pal(['#5d7a3c', '#776f35']), crop: pal(['#dd8f35', '#e7a945']), soil: rgb('#a9743f'), bloom: pal(['#ffb13d', '#ffffff', '#e2574c']), firs: 0.15 },
  { grass: rgb('#a5cf74'), forest: rgb('#86b565'), leaf: pal(['#f5a9c0', '#f7c0d0', '#ee8fb0', '#fbd9e0', '#8cbf62']), fir: pal(['#4f9463', '#5fa56b']), crop: pal(['#9d80d8', '#b397e6']), soil: rgb('#8d8a63'), bloom: pal(['#ffffff', '#f7a8c4', '#c69bf0']), firs: 0.1 },
  { grass: rgb('#7fbf83'), forest: rgb('#4c8c6b'), leaf: pal(['#3f9a7c', '#57ab7f', '#2f8577']), fir: pal(['#23665f', '#2f7a6c', '#3a8c74']), crop: pal(['#f4e055', '#ecd23f']), soil: rgb('#9ca452'), bloom: pal(['#ffffff', '#8fc7ff', '#b7a4ff']), firs: 0.8 }
];
// Jedes Tal bekommt seine eigene Verteilung der Gegenden
let shift = 0, spread = 0;
export function setSeed(seed) { shift = (seed % 9973) * 1.37; spread = (seed % 4) * Math.PI / 2; }
function landAt(x, z) {
  x = x * 0.1 + shift; z = z * 0.1;
  const a = Math.atan2(noise(x, z, 3) - 0.5, noise(x, z, 4) - 0.5) + spread;
  const w = LANDS.map((_, i) => Math.max(0, Math.cos(a - i * Math.PI / 2)) ** 2);
  return w; // Summe ist immer 1 (cos² + sin²)
}
const blend = (w, field) => LANDS.reduce((s, l, i) => { for (let c = 0; c < 3; c++) s[c] += l[field][c] * w[i]; return s; }, [0, 0, 0]);
const chooseLand = (w, x) => LANDS[w.findIndex(v => (x -= v) < 0)] || LANDS[w.indexOf(Math.max(...w))];
const pick = (list, x) => list[Math.floor(x * list.length) % list.length];

const C = {
  sand: rgb('#ecd9a4'), path: rgb('#d8c69a'), earth: rgb('#9a6b4a'), earthDark: rgb('#6b4a48'), trunk: rgb('#7a5238'), trunkDark: rgb('#53382c'),
  walls: pal(['#fff6e6', '#fdebd0', '#f7e0c8', '#eef2ee']), roofs: pal(['#e0644e', '#d9533f', '#f08a55', '#3f8fa3', '#c8475a']), beam: rgb('#8a5f43'),
  window: rgb('#ffcf6b'), windowDay: rgb('#6d8796'), stone: rgb('#b9b6b0'), stoneDark: rgb('#86858c'), reed: rgb('#8aa34c'), reedTop: rgb('#b98a52'), lily: rgb('#5fae5c'),
  wool: rgb('#fffaf0'), dark: rgb('#4a4048'), sail: rgb('#fffdf5'), wood: rgb('#a8734a'), white: rgb('#ffffff'), hay: rgb('#e9c763')
};
export { C as COLORS, rgb, mix, shade };

// ── Bausteine ────────────────────────────────────────────────────────────────
// Jeder Grundkörper steht auf y = 0 und ist 1 hoch. Farbverlauf von unten nach oben gibt den weichen Look
function template(geo, flat = false) {
  if (flat) geo = geo.toNonIndexed(), geo.computeVertexNormals();
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox, p = geo.attributes.position, n = geo.attributes.normal;
  const pos = new Float32Array(p.array), index = geo.index ? Array.from(geo.index.array) : Array.from({ length: p.count }, (_, i) => i);
  for (let i = 0; i < p.count; i++) pos[i * 3 + 1] = (pos[i * 3 + 1] - min.y) / (max.y - min.y);
  return { pos, nor: new Float32Array(n.array), index, count: p.count };
}
// Dreiecke zusammenlegen, damit Rundungen glatt wirken
function welded(geo) {
  const p = geo.attributes.position, seen = new Map(), pos = [], index = [];
  for (let i = 0; i < p.count; i++) {
    const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(4)).join();
    if (!seen.has(k)) { seen.set(k, pos.length / 3); pos.push(p.getX(i), p.getY(i), p.getZ(i)); }
    index.push(seen.get(k));
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setIndex(index);
  out.computeVertexNormals();
  return out;
}
function roofShape() {
  const g = new THREE.BufferGeometry(), v = [];
  const a = [-.5, 0, -.5], b = [.5, 0, -.5], c = [.5, 0, .5], d = [-.5, 0, .5], e = [0, 1, -.5], f = [0, 1, .5];
  for (const t of [[a, d, f], [a, f, e], [c, b, e], [c, e, f], [b, a, e], [d, c, f]]) for (const p of t) v.push(...p);
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}
// Kasten ohne Boden, oben schmaler: davon stehen Tausende auf den Feldern, jeder Punkt zählt
function openBox(low, high) {
  const g = new THREE.BufferGeometry(), v = [], index = [];
  const face = (...p) => { const i = v.length / 3; p.forEach(q => v.push(...q)); index.push(i, i + 1, i + 2, i, i + 2, i + 3); };
  const a = low, b = high, B = [[-a, 0, -a], [a, 0, -a], [a, 0, a], [-a, 0, a]], T = [[-b, 1, -b], [b, 1, -b], [b, 1, b], [-b, 1, b]];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; face(B[i], T[i], T[j], B[j]); }
  face(T[0], T[3], T[2], T[1]);
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
export const SHAPES = {
  box: template(new THREE.BoxGeometry(1, 1, 1)),
  roof: template(roofShape()),
  cone: template(new THREE.ConeGeometry(0.5, 1, 7, 1, true)),
  spire: template(new THREE.ConeGeometry(0.5, 1, 12, 1, true)),
  post: template(new THREE.CylinderGeometry(0.36, 0.5, 1, 5, 1, true)),
  drum: template(new THREE.CylinderGeometry(0.5, 0.5, 1, 14, 1)),
  tower: template(new THREE.CylinderGeometry(0.4, 0.5, 1, 14, 1)),
  blob: template(welded(new THREE.IcosahedronGeometry(0.5, 1))),
  ball: template(welded(new THREE.IcosahedronGeometry(0.5, 2))),
  gem: template(new THREE.OctahedronGeometry(0.5, 0)),
  rock: template(new THREE.DodecahedronGeometry(0.5, 0)),
  crop: template(openBox(0.42, 0.21), false),
  wall: template(openBox(0.5, 0.5)),
  pane: template(new THREE.PlaneGeometry(1, 1)),
  puff: template(welded(new THREE.IcosahedronGeometry(0.53, 0))),
  fir: template(new THREE.ConeGeometry(0.5, 1, 5, 1, true)),
  petal: template(new THREE.ConeGeometry(0.5, 1, 3, 1, true)),
  disc: template((() => { const g = new THREE.CylinderGeometry(0.5, 0.5, 0.1, 8); return g; })())
};

export class Builder {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.fx = []; this.index = []; this.n = 0; }
  vertex(x, y, z, nx, ny, nz, c, sway = 0, glow = 0, water = 0) {
    this.pos.push(x, y, z); this.nor.push(nx * 127, ny * 127, nz * 127, 0);
    this.col.push(c[0] * 255, c[1] * 255, c[2] * 255, 255); this.fx.push(sway * 255, glow * 255, water * 255, 0);
    return this.n++;
  }
  // o: Größe [x,y,z], Drehung um y, Neigung um x/z, Farbe unten und oben
  add(shape, x, y, z, size, low, high = low, { ry = 0, rx = 0, rz = 0, sway = 0, glow = 0 } = {}) {
    const [sx, sy, sz] = typeof size === 'number' ? [size, size, size] : size, start = this.n;
    const cy = Math.cos(ry), syy = Math.sin(ry), cx = Math.cos(rx), sxx = Math.sin(rx), cz = Math.cos(rz), szz = Math.sin(rz);
    const spin = (a, b, c) => {
      let t = a * cz - b * szz; b = a * szz + b * cz; a = t;
      t = b * cx - c * sxx; c = b * sxx + c * cx; b = t;
      return [a * cy + c * syy, b, -a * syy + c * cy];
    };
    for (let i = 0; i < shape.count; i++) {
      const ly = shape.pos[i * 3 + 1];
      const p = spin(shape.pos[i * 3] * sx, ly * sy, shape.pos[i * 3 + 2] * sz);
      const n = spin(shape.nor[i * 3] / sx, shape.nor[i * 3 + 1] / sy, shape.nor[i * 3 + 2] / sz), len = Math.hypot(...n) || 1;
      this.vertex(x + p[0], y + p[1], z + p[2], n[0] / len, n[1] / len, n[2] / len, low === high ? low : mix(low, high, ly), sway * (0.25 + ly * 0.75), glow);
    }
    for (const i of shape.index) this.index.push(start + i);
    return this;
  }
  data() {
    return { pos: new Float32Array(this.pos), nor: new Int8Array(this.nor), col: new Uint8ClampedArray(this.col), fx: new Uint8ClampedArray(this.fx), index: new Uint32Array(this.index), n: this.n };
  }
  geometry() { return toGeometry([{ data: this.data(), x: 0, z: 0 }]); }
}
// Mehrere Kacheln zu einer Geometrie verschmelzen
export function toGeometry(parts) {
  const n = parts.reduce((s, p) => s + p.data.n, 0), m = parts.reduce((s, p) => s + p.data.index.length, 0);
  const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), col = new Uint8Array(n * 4), fx = new Uint8Array(n * 4), index = new Uint32Array(m);
  let v = 0, i = 0;
  for (const { data, x, z } of parts) {
    pos.set(data.pos, v * 3); nor.set(data.nor, v * 4); col.set(data.col, v * 4); fx.set(data.fx, v * 4);
    for (let k = 0; k < data.n; k++) { pos[(v + k) * 3] += x; pos[(v + k) * 3 + 2] += z; }
    for (let k = 0; k < data.index.length; k++) index[i + k] = data.index[k] + v;
    v += data.n; i += data.index.length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
  g.setAttribute('color', new THREE.BufferAttribute(col, 4, true));
  g.setAttribute('fx', new THREE.BufferAttribute(fx, 4, true));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.computeBoundingSphere();
  return g;
}

// ── Boden ────────────────────────────────────────────────────────────────────
export const WATER_Y = -0.07;
const hill = (x, z) => 0.03 + 0.15 * noise(x * 0.55, z * 0.55, 1) + 0.04 * noise(x * 2.1, z * 2.1, 2);

// Welcher Typ liegt an diesem Punkt? Je Typ die stärkste Kante, die Mitte füllt den Rest
function sampler(tile, ox, oz) {
  const kinds = [...new Set(tile)], center = tile[6];
  return (x, z) => {
    const wx = x + ox, wz = z + oz;
    const px = x + (noise(wx * 1.9, wz * 1.9, 11) - 0.5) * 0.34, pz = z + (noise(wx * 1.9, wz * 1.9, 12) - 0.5) * 0.34;
    const score = {};
    for (const k of kinds) score[k] = k === center ? 0.4 : -1;
    for (let i = 0; i < 6; i++) {
      const s = (px * NORMALS[i][0] + pz * NORMALS[i][1]) / A;
      if (s > score[tile[i]]) score[tile[i]] = s;
    }
    let type = kinds[0], second = -1;
    for (const k of kinds) if (score[k] > score[type]) type = k;
    for (const k of kinds) if (k !== type && score[k] > second) second = score[k];
    let water = 0;
    if (score.s !== undefined) {
      let other = -1;
      for (const k of kinds) if (k !== 's' && score[k] > other) other = score[k];
      water = Math.min(1, Math.max(0, 0.5 + (score.s - other - 0.06) * 1.25));
    }
    if (type !== 's' && water > 0.5) type = 's';
    const edge = kinds.length === 1 ? 1 : score[type] - second; // wie weit weg ist die nächste Grenze
    return { type, edge, score, water, h: hill(wx, wz) * (1 - smooth(0.26, 0.5, water)) + WATER_Y * smooth(0.26, 0.5, water) };
  };
}

const N = 8; // Unterteilung
function ground(b, at, ox, oz) {
  const top = (x, z) => {
    const s = at(x, z), w = landAt(x + ox, z + oz), e = 0.04;
    const nx = -(at(x + e, z).h - at(x - e, z).h) / (2 * e), nz = -(at(x, z + e).h - at(x, z - e).h) / (2 * e), len = Math.hypot(nx, 1, nz);
    const grass = blend(w, 'grass'), tint = { g: grass, w: blend(w, 'forest'), f: blend(w, 'soil'), d: mix(C.path, grass, 0.25), s: C.sand };
    let sum = 0, c = [0, 0, 0];
    for (const k in s.score) { const f = Math.exp(s.score[k] * 14); sum += f; for (let i = 0; i < 3; i++) c[i] += tint[k][i] * f; }
    c = c.map(v => v / sum);
    c = mix(c, C.sand, smooth(0.34, 0.47, s.water));
    const lamp = s.score.d === undefined ? 0 : 0.3 * smooth(-0.05, 0.3, s.score.d - Math.max(...Object.entries(s.score).filter(e => e[0] !== 'd').map(e => e[1]), 0.2));
    c = shade(c, 0.88 + 0.22 * noise((x + ox) * 2.3, (z + oz) * 2.3, 5));
    return { s, v: b.vertex(x, s.h, z, nx / len, 1 / len, nz / len, c, 0, lamp, s.water) };
  };
  for (let side = 0; side < 6; side++) {
    const a1 = (side - 0.5) * Math.PI / 3, a2 = (side + 0.5) * Math.PI / 3;
    const p1 = [Math.cos(a1), Math.sin(a1)], p2 = [Math.cos(a2), Math.sin(a2)], rows = [];
    for (let i = 0; i <= N; i++) {
      rows.push([]);
      for (let j = 0; j <= i; j++) { const u = (i - j) / N, v = j / N; rows[i].push(top(p1[0] * u + p2[0] * v, p1[1] * u + p2[1] * v)); }
    }
    for (let i = 1; i <= N; i++) for (let j = 0; j < i; j++) {
      b.index.push(rows[i - 1][j].v, rows[i][j + 1].v, rows[i][j].v);
      if (j < i - 1) b.index.push(rows[i - 1][j].v, rows[i - 1][j + 1].v, rows[i][j + 1].v);
    }
    // Kante bis in den Nebel hinunter
    const n = NORMALS[side], levels = [[0, C.earth], [-0.16, C.earth], [-0.17, C.earthDark], [-0.9, C.earthDark]];
    const strip = rows[N].map((_, j) => {
      const u = (N - j) / N, v = j / N, x = p1[0] * u + p2[0] * v, z = p1[1] * u + p2[1] * v, h = at(x, z).h;
      return levels.map(([dy, c], l) => b.vertex(x, h + dy * (l === 3 ? 1 : 0.8 + 0.4 * noise((x + ox) * 4, (z + oz) * 4, 6)), z, n[0], 0, n[1], c));
    });
    for (let j = 0; j < N; j++) for (let l = 0; l < 3; l++) {
      const [a, c, d, e] = [strip[j][l], strip[j + 1][l], strip[j][l + 1], strip[j + 1][l + 1]];
      b.index.push(a, c, d, c, e, d);
    }
  }
}

// ── Was darauf wächst ────────────────────────────────────────────────────────
function tree(b, x, y, z, size, land, r) {
  const cone = b.lite ? SHAPES.fir : SHAPES.cone, blob = b.lite ? SHAPES.puff : SHAPES.blob;
  if (r(1) < land.firs) {
    const c = pick(land.fir, r(2)), h = (0.4 + r(3) * 0.22) * size, w = 0.23 * size, ry = r(4) * 6;
    b.add(SHAPES.post, x, y - 0.02, z, [0.05, 0.12, 0.05], C.trunkDark, C.trunk);
    b.add(cone, x, y + 0.05 * size, z, [w, h * 0.62, w], shade(c, 0.62), shade(c, 1.1), { ry, sway: 0.4 });
    b.add(cone, x, y + h * 0.38, z, [w * 0.74, h * 0.62, w * 0.74], shade(c, 0.78), shade(c, 1.4), { ry: ry + 1, sway: 0.8 });
  } else {
    const c = pick(land.leaf, r(2)), w = (0.2 + r(3) * 0.08) * size, h = w * (1.05 + r(4) * 0.3), stem = 0.07 + r(5) * 0.07;
    b.add(SHAPES.post, x, y - 0.02, z, [0.045, stem + 0.08, 0.045], C.trunkDark, C.trunk);
    b.add(blob, x, y + stem, z, [w, h, w], shade(c, 0.58), shade(c, 1.18), { ry: r(6) * 6, sway: 0.7 });
    if (r(7) > 0.45) b.add(blob, x + (r(8) - 0.5) * w * 0.9, y + stem + h * 0.36, z + (r(9) - 0.5) * w * 0.9, [w * 0.7, h * 0.66, w * 0.7], shade(c, 0.85), shade(c, 1.32), { sway: 1 });
  }
}
function house(b, x, y, z, ry, r) {
  const w = 0.17 + r(1) * 0.04, d = 0.22 + r(2) * 0.1, h = 0.12 + (r(3) > 0.7 ? 0.08 : 0) + r(4) * 0.03, wall = pick(C.walls, r(5)), roof = pick(C.roofs, r(6));
  const c = Math.cos(ry), s = Math.sin(ry), at = (a, f) => [x + a * c + f * s, z - a * s + f * c];
  b.add(SHAPES.wall, x, y - 0.08, z, [w, h + 0.08, d], shade(wall, 0.82), wall, { ry });
  b.add(SHAPES.roof, x, y + h - 0.012, z, [w + 0.06, 0.12 + r(7) * 0.03, d + 0.05], shade(roof, 0.85), shade(roof, 1.15), { ry });
  const [cx, cz] = at(w * 0.24, -d * 0.2);
  if (!b.lite) b.add(SHAPES.wall, cx, y + h, cz, [0.032, 0.14, 0.032], C.stoneDark, C.stone, { ry });
  // Fenster und Tür, nachts leuchten sie
  for (const side of [-1, 1]) {
    for (const f of [-0.26, 0.26]) { const [px, pz] = at(side * (w / 2 + 0.005), d * f); b.add(SHAPES.pane, px, y + h * 0.42, pz, [0.052, 0.06, 1], C.window, C.window, { ry: ry + side * Math.PI / 2, glow: r(8 + f * 10 + side) > 0.2 ? 1 : 0 }); }
    const [px, pz] = at(0, side * (d / 2 + 0.005)), turned = side > 0 ? ry : ry + Math.PI;
    if (side > 0) b.add(SHAPES.pane, px, y - 0.01, pz, [0.05, 0.095, 1], C.beam, C.beam, { ry: turned });
    else b.add(SHAPES.pane, px, y + h * 0.5, pz, [0.06, 0.058, 1], C.window, C.window, { ry: turned, glow: 1 });
  }
}
function church(b, x, y, z, ry) {
  const roof = C.roofs[3], f = Math.cos(ry), s = Math.sin(ry);
  b.add(SHAPES.box, x, y - 0.06, z, [0.2, 0.24, 0.36], shade(C.white, 0.85), C.white, { ry });
  b.add(SHAPES.roof, x, y + 0.17, z, [0.25, 0.16, 0.4], shade(roof, 0.85), shade(roof, 1.15), { ry });
  const tx = x + s * 0.2, tz = z + f * 0.2;
  b.add(SHAPES.box, tx, y - 0.06, tz, [0.13, 0.46, 0.13], shade(C.white, 0.85), C.white, { ry });
  b.add(SHAPES.cone, tx, y + 0.39, tz, [0.2, 0.28, 0.2], shade(roof, 0.8), shade(roof, 1.3), { ry: ry + 0.4 });
  for (let i = 0; i < 4; i++) { const a = ry + i * Math.PI / 2; b.add(SHAPES.box, tx + Math.sin(a) * 0.066, y + 0.27, tz + Math.cos(a) * 0.066, [0.035, 0.07, 0.008], C.window, C.window, { ry: a, glow: 1 }); }
}
function sheep(b, x, y, z, ry) {
  b.add(SHAPES.blob, x, y + 0.025, z, [0.07, 0.065, 0.1], shade(C.wool, 0.8), C.wool, { ry });
  b.add(SHAPES.blob, x + Math.sin(ry) * 0.055, y + 0.055, z + Math.cos(ry) * 0.055, [0.035, 0.042, 0.045], C.dark, C.dark, { ry });
  for (const [a, f] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.add(SHAPES.post, x + a * 0.018 * Math.cos(ry) + f * 0.03 * Math.sin(ry), y, z - a * 0.018 * Math.sin(ry) + f * 0.03 * Math.cos(ry), [0.012, 0.04, 0.012], C.dark);
}
export function boat(b, x, y, z, ry, s = 1) {
  b.add(SHAPES.box, x, y - 0.01 * s, z, [0.07 * s, 0.05 * s, 0.18 * s], shade(C.wood, 0.7), C.wood, { ry });
  b.add(SHAPES.roof, x, y + 0.03 * s, z, [0.012 * s, 0.24 * s, 0.012 * s], C.trunk, C.trunk, { ry });
  b.add(SHAPES.roof, x, y + 0.06 * s, z, [0.2 * s, 0.2 * s, 0.01 * s], shade(C.sail, 0.9), C.sail, { ry: ry + Math.PI / 2 });
}

// clear: { x, z, r } bleibt frei, dort steht ein Wunder
export function buildTile(tile, q, r, { clear = null, lite = false } = {}) {
  const [ox, oz] = hexToWorld(q, r), b = new Builder(), at = sampler(tile, ox, oz);
  b.lite = lite; // leichtere Fassung für die Ferne
  ground(b, at, ox, oz);
  const free = (x, z) => !clear || Math.hypot(x - clear.x, z - clear.z) >= clear.r;
  const inside = (x, z, m = 0.94) => NORMALS.every(n => x * n[0] + z * n[1] < A * m);
  const scatter = (step, salt, m, fn) => {
    // Raster in Weltkoordinaten: beim Drehen der Kachel springt nichts herum
    for (let i = Math.floor((ox - 1) / step); i <= (ox + 1) / step; i++) for (let j = Math.floor((oz - 1) / step); j <= (oz + 1) / step; j++) {
      const rnd = n => hash(i * 7 + n * 0.37, j * 7 - n * 0.61, salt);
      const x = (i + (j % 2 ? 0.5 : 0) + (rnd(91) - 0.5) * 0.62) * step - ox, z = (j + (rnd(92) - 0.5) * 0.62) * step - oz;
      if (!inside(x, z, m) || !free(x, z)) continue;
      fn(x, z, at(x, z), rnd);
    }
  };
  const homes = [];
  // Dörfer
  scatter(0.36, 21, 0.86, (x, z, s, rnd) => {
    if (s.type !== 'd' || s.edge < 0.1 || s.water > 0.2 || rnd(1) > 0.9) return;
    homes.push([x, z]);
    const ry = Math.round(noise((x + ox) * 0.6, (z + oz) * 0.6, 8) * 8) * 0.4 + (rnd(2) > 0.5 ? Math.PI / 2 : 0) + (rnd(3) - 0.5) * 0.25;
    if (rnd(4) > 0.94 && s.edge > 0.3) church(b, x, s.h, z, ry); else house(b, x, s.h, z, ry, n => rnd(n + 10));
  });
  // Wald, Wiese, Ufer
  scatter(0.205, 31, 0.95, (x, z, s, rnd) => {
    const w = landAt(x + ox, z + oz), land = chooseLand(w, rnd(1));
    if (s.water > 0.28) {
      if (s.type === 's') return;
      if (s.water > 0.4 && rnd(2) > 0.5) for (let i = 0; i < 3; i++) {
        const rx = x + (rnd(20 + i) - 0.5) * 0.09, rz = z + (rnd(30 + i) - 0.5) * 0.09;
        b.add(SHAPES.post, rx, s.h - 0.02, rz, [0.012, 0.1 + rnd(40 + i) * 0.08, 0.012], C.reed, C.reedTop, { sway: 0.6 });
      }
      return;
    }
    if (s.type === 'w' && s.edge > 0.05 && rnd(2) < 0.88) tree(b, x, s.h, z, 0.85 + rnd(3) * 0.45, land, n => rnd(n + 10));
    else if (s.type === 'd' && rnd(2) > 0.72 && homes.every(p => Math.hypot(p[0] - x, p[1] - z) > 0.2)) tree(b, x, s.h, z, 0.7, land, n => rnd(n + 10));
    else if (s.type === 'g') {
      const k = rnd(2);
      if (k > 0.965) tree(b, x, s.h, z, 1, land, n => rnd(n + 10));
      else if (k > 0.93) sheep(b, x, s.h, z, rnd(3) * 6);
      else if (k > 0.89) b.add(SHAPES.rock, x, s.h - 0.03, z, [0.1, 0.07 + rnd(4) * 0.05, 0.08], C.stoneDark, C.stone, { ry: rnd(5) * 6 });
      else if (k > 0.82) { const c = pick(land.leaf, rnd(6)); b.add(SHAPES.blob, x, s.h - 0.02, z, [0.11, 0.08, 0.11], shade(c, 0.6), shade(c, 1.15), { sway: 0.2 }); }
      else if (k > 0.35) {
        const c = pick(land.bloom, rnd(7));
        for (let i = 0; i < (lite ? 1 : 3); i++) {
          const fx = x + (rnd(20 + i) - 0.5) * 0.16, fz = z + (rnd(30 + i) - 0.5) * 0.16;
          b.add(SHAPES.petal, fx, s.h + 0.004, fz, [0.038, 0.036, 0.038], c, shade(c, 0.85), { ry: i, sway: 0.25 });
        }
      } else b.add(SHAPES.cone, x, s.h - 0.01, z, [0.05, 0.06, 0.05], shade(blend(w, 'grass'), 0.75), shade(blend(w, 'grass'), 1.15), { ry: k * 9, sway: 0.4 });
    }
  });
  // Felder: lange Reihen, die über Kachelgrenzen hinweg weiterlaufen
  if (tile.includes('f')) {
    const dir = 0.45, c = Math.cos(dir), s = Math.sin(dir), row = 0.115, len = lite ? 0.26 : 0.13;
    const u0 = ox * c + oz * s, v0 = -ox * s + oz * c;
    for (let i = Math.floor((u0 - 1) / len); i <= (u0 + 1) / len; i++) for (let j = Math.floor((v0 - 1) / row); j <= (v0 + 1) / row; j++) {
      if (((j % 9) + 9) % 9 === 0) continue; // Feldweg
      const u = (i + 0.5) * len, v = j * row, x = u * c - v * s - ox, z = u * s + v * c - oz;
      if (!inside(x, z, 0.96) || !free(x, z)) continue;
      const p = at(x, z);
      if (p.type !== 'f' || p.edge < 0.07 || p.water > 0.25) continue;
      const patch = chooseLand(landAt(x + ox, z + oz), noise((x + ox) * 0.9, (z + oz) * 0.9, 9)), k = hash(i, j, 41), color = shade(pick(patch.crop, hash(Math.floor(j / 9), 1, 42)), 0.92 + k * 0.16);
      b.add(SHAPES.crop, x, p.h - 0.02, z, [len * 0.98, 0.085 + k * 0.035, row * 0.72], shade(color, 0.68), shade(color, 1.1), { ry: -dir, sway: 0.28 });
    }
    scatter(0.5, 51, 0.8, (x, z, s, rnd) => { if (s.type === 'f' && s.edge > 0.25 && rnd(1) > 0.8) b.add(SHAPES.drum, x, s.h, z, [0.13, 0.12, 0.13], shade(C.hay, 0.75), shade(C.hay, 1.1)); });
  }
  if (tile.includes('s')) scatter(0.3, 61, 0.85, (x, z, s, rnd) => {
    if (s.water < 0.62) return;
    const k = rnd(1);
    if (k > 0.955 && s.water > 0.9) boat(b, x, WATER_Y, z, rnd(2) * 6);
    else if (k > 0.91) b.add(SHAPES.rock, x, WATER_Y - 0.05, z, [0.12, 0.11, 0.1], C.stoneDark, C.stone, { ry: rnd(3) * 6 });
    else if (k > 0.74 && s.water < 0.85) for (let i = 0; i < 3; i++) {
      const lx = x + (rnd(20 + i) - 0.5) * 0.17, lz = z + (rnd(30 + i) - 0.5) * 0.17;
      b.add(SHAPES.disc, lx, WATER_Y + 0.002, lz, [0.07, 0.008, 0.07], C.lily, shade(C.lily, 1.15), { ry: i });
      if (i === 0) b.add(SHAPES.gem, lx, WATER_Y + 0.008, lz, [0.035, 0.03, 0.035], LANDS[2].bloom[1], C.white);
    }
  });
  return b.data();
}
// Bester Platz für ein Wunder: in der Mitte, oder möglichst tief im gewünschten Gelände
export function spot(tile, q, r, type) {
  const at = sampler(tile, ...hexToWorld(q, r));
  let best = { x: 0, z: 0, s: at(0, 0) };
  const depth = s => s.type === type ? (type === 's' ? s.water : Math.min(0.4, s.edge)) : -1;
  if (type) for (let a = 0; a < 12; a++) for (const d of [0.25, 0.4, 0.52]) {
    const x = Math.cos(a / 6 * Math.PI) * d, z = Math.sin(a / 6 * Math.PI) * d, s = at(x, z);
    if (depth(s) - d * 0.2 > depth(best.s) - Math.hypot(best.x, best.z) * 0.2) best = { x, z, s };
  }
  return { x: best.x, z: best.z, y: best.s.h };
}

// ── Material ─────────────────────────────────────────────────────────────────
// Ein Lambert-Material mit Extras: Wind, leuchtende Fenster, Wasser, Wolkenschatten, Nebelfuß
// Rauschen kommt fertig gerechnet aus einer kleinen Textur: auf dem Tablet viel schneller als im Shader
const noiseMap = (() => {
  const cells = 64, size = 256, d = new Uint8Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / 4, v = y / 4, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g);
    const h = (p, q) => hash(p % cells, q % cells, 77);
    d[y * size + x] = 255 * ((h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b);
  }
  const t = new THREE.DataTexture(d, size, size, THREE.RedFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.needsUpdate = true;
  return t;
})();
export const uniforms = {
  uNoise: { value: noiseMap },
  uTime: { value: 0 }, uNight: { value: 0 }, uDeep: { value: new THREE.Color() }, uShallow: { value: new THREE.Color() },
  uMist: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uSunColor: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }
};
export const NOISE_GLSL = `
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
uniform sampler2D uNoise;
float vnoise(vec2 p){ return texture2D(uNoise, p * .015625).r; }
`;
export function landMaterial() {
  const m = new THREE.MeshLambertMaterial({
    vertexColors: true,
    // Der Kachelfuß löst sich im Nebel auf. Eigenes Mischen statt transparent: so wird weiter von vorn nach hinten gezeichnet
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor
  });
  m.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 fx; uniform float uTime; varying vec3 vFx; varying vec3 vPlace;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vFx = fx.xyz;
        vPlace = (modelMatrix * vec4(position, 1.)).xyz;
        float gust = sin(uTime * 1.3 + vPlace.x * 1.1 + vPlace.z * .7) + .5 * sin(uTime * 2.9 + vPlace.x * 3.1 - vPlace.z * 2.3);
        transformed.x += gust * fx.x * .022; transformed.z += gust * fx.x * .012;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uTime, uNight; uniform vec3 uDeep, uShallow, uMist, uSky, uSunColor, uSunDir; varying vec3 vFx; varying vec3 vPlace;${NOISE_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 wp = vPlace.xz;
        float shore = vFx.z + (vnoise(wp * 5.) - .5) * .05;
        float wet = smoothstep(.49, .515, shore);
        float glint = 0.;
        if (wet > 0.) {
          float n1 = vnoise(wp * 3.2 + vec2(uTime * .22, uTime * .13)), n2 = vnoise(wp * 5.1 - vec2(uTime * .17, -uTime * .2));
          float ripple = abs(n1 - n2);
          vec3 water = mix(uShallow, uDeep, smoothstep(.5, .95, shore + (n1 - .5) * .12));
          water = mix(water, uSky, .1 + .16 * n2);
          water += uShallow * .22 * smoothstep(.05, .0, ripple) * smoothstep(.55, .8, shore);
          float foam = smoothstep(.035, .0, abs(shore - .535 - .012 * sin(uTime * 1.1 + wp.x * 4. + wp.y * 3.)));
          water = mix(water, vec3(.94, .98, 1.) * (1. - uNight * .55), foam * .62);
          diffuseColor.rgb = mix(diffuseColor.rgb, water, wet);
          glint = wet * smoothstep(.83, .97, vnoise(wp * 14. + uTime * .9) * .6 + vnoise(wp * 11. - uTime * .7) * .5);
        }
        float cloud = smoothstep(.52, .78, vnoise(wp * .16 + uTime * .025) * .7 + vnoise(wp * .41 + uTime * .03) * .3);
        diffuseColor.rgb *= 1. - .3 * cloud * (1. - uNight);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vFx.y * vec3(1., .5, .13) * uNight * 2.3;
        totalEmissiveRadiance += glint * uSunColor * .55;`)
      .replace('#include <fog_fragment>', `
        float foot = vPlace.y + (vnoise(wp * 1.7 + uTime * .08) - .5) * .14;
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uMist, .75 * smoothstep(-.12, -.42, foot));
        gl_FragColor.a = 1. - smoothstep(-.22, -.46, foot);
        #include <fog_fragment>`)
      // Nebelfarbe gehört in den gleichen Farbraum wie das Licht: vor dem Tonemapping mischen
      .replace('#include <tonemapping_fragment>', '').replace('#include <colorspace_fragment>', '')
      .replace('#include <premultiplied_alpha_fragment>', '#include <tonemapping_fragment>\n#include <colorspace_fragment>');
  };
  return m;
}
