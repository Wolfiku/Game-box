// ── Funken, Schwebeteilchen, Lichtspur, 3D-Schriftzug ─────────────────────────
import { THREE, M } from './gl.js';
import { LETTERS } from './letters.js';

const quad = () => { const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(1, 1); g.setIndex(p.index); g.setAttribute('position', p.attributes.position); g.setAttribute('uv', p.attributes.uv); return g; };

export class Sparks {
  constructor(scene, max = 420) {
    this.max = max; this.i = 0; const g = quad(), A = n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.p = A('ip'); this.v = A('iv'); this.c = A('ic'); this.life = new Float32Array(max); this.full = new Float32Array(max); this.acc = new Float32Array(max * 3); this.a0 = new Float32Array(max); this.sz = new Float32Array(max);
    this.mesh = new THREE.Mesh(g, M.spark); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; g.instanceCount = max; scene.add(this.mesh);
  }
  // p Ort, v Geschwindigkeit, col [r,g,b] linear, size, life, streak: Streifenlänge in Sekunden Flug, acc Beschleunigung
  add(p, v, col, size, life, streak = .03, acc = null, alpha = 1) {
    const i = this.i = (this.i + 1) % this.max, j = i * 4; this.p.array.set([p[0], p[1], p[2], size], j); this.v.array.set([v[0], v[1], v[2], streak], j); this.c.array.set([...col, alpha], j); this.life[i] = this.full[i] = life; this.a0[i] = alpha; this.sz[i] = size; this.acc.set(acc || [0, 0, 0], i * 3);
  }
  update(dt) {
    const P = this.p.array, V = this.v.array, C = this.c.array; for (let i = 0; i < this.max; i++) { const j = i * 4; if (this.life[i] <= 0) { C[j + 3] = 0; P[j + 3] = 0; continue; } this.life[i] -= dt; for (let k = 0; k < 3; k++) { V[j + k] += this.acc[i * 3 + k] * dt; P[j + k] += V[j + k] * dt; } const f = Math.max(0, this.life[i] / this.full[i]); C[j + 3] = this.a0[i] * f; P[j + 3] = this.sz[i] * (.4 + .6 * f); }
    this.p.needsUpdate = this.v.needsUpdate = this.c.needsUpdate = true;
  }
  clear() { this.life.fill(0); }
}

export function motes(scene, n = 340) { const g = quad(), s = new Float32Array(n * 4).map(() => Math.random()); g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n; const m = new THREE.Mesh(g, M.mote); m.frustumCulled = false; m.renderOrder = 7; scene.add(m); return m; }

export class Trail {
  constructor(scene, n = 44) {
    this.n = n; const g = new THREE.BufferGeometry(); this.P = new Float32Array(n * 6); this.A = new Float32Array(n * 2); const uv = new Float32Array(n * 4), I = [];
    for (let i = 0; i < n; i++) { uv[i * 4 + 2] = 1; if (i) { const a = i * 2 - 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    g.setAttribute('position', this.pa = new THREE.BufferAttribute(this.P, 3)); g.setAttribute('a', this.aa = new THREE.BufferAttribute(this.A, 1)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(I);
    this.mesh = new THREE.Mesh(g, M.trail); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; scene.add(this.mesh); this.pts = [];
  }
  reset() { this.pts.length = 0; }
  update(p, r, w, power, step) { // step: neuer Punkt nur, wenn genug Weg gemacht ist
    const L = this.pts, last = L[1]; if (!last || Math.hypot(p[0] - last.p[0], p[1] - last.p[1], p[2] - last.p[2]) > step) L.unshift({ p: [...p], r: [...r], w }); else { L[0].p = [...p]; L[0].r = [...r]; L[0].w = w; } if (L.length > this.n) L.pop();
    for (let i = 0; i < this.n; i++) { const q = L[Math.min(i, L.length - 1)], f = 1 - i / (this.n - 1), k = q.w * (.35 + .65 * f); for (let j = 0; j < 3; j++) { this.P[i * 6 + j] = q.p[j] - q.r[j] * k; this.P[i * 6 + 3 + j] = q.p[j] + q.r[j] * k; } this.A[i * 2] = this.A[i * 2 + 1] = f * f * power; }
    this.pa.needsUpdate = this.aa.needsUpdate = true;
  }
}

// Ein Zeichen als Körper mit leuchtender Fase. glow: Leuchten von Fase, Vorderseite, Seite
export function letterGeo(c, k, color, glow = [205, 58, 84]) {
  const S = new THREE.ShapePath(), t = LETTERS[c][1].match(/[MLQCZ]|-?\d+/g); let i = 0; const n = () => +t[i++];
  while (i < t.length) { const op = t[i++]; if (op === 'M') S.moveTo(n(), n()); else if (op === 'L') S.lineTo(n(), n()); else if (op === 'Q') S.quadraticCurveTo(n(), n(), n(), n()); }
  const g = new THREE.ExtrudeGeometry(S.toShapes(false), { depth: 330, bevelEnabled: true, bevelThickness: 24, bevelSize: 20, bevelOffset: -20, bevelSegments: 2, curveSegments: 9 });
  g.scale(k, k, k); g.translate(-LETTERS[c][0] * k / 2, -370 * k, -190 * k); const N = g.attributes.position.count, tone = new Uint8Array(N * 4), surf = new Uint8Array(N * 4), lit = new Uint8Array(N * 4), P = g.attributes.position.array, O = g.attributes.normal.array;
  for (let j = 0; j < N; j++) { const z = Math.abs(O[j * 3 + 2]), rim = z > .12 && z < .97, q = Math.min(255, Math.max(0, 150 + P[j * 3 + 1] / k / 5)); tone.set([...color, rim ? glow[0] : z > .5 ? glow[1] : glow[2]], j * 4); surf.set([190, 0, 0, 0], j * 4); lit.set([78, 68, 56, q], j * 4); }
  for (const [name, a] of [['tone', tone], ['surf', surf], ['lit', lit]]) g.setAttribute(name, new THREE.BufferAttribute(a, 4, true));
  return g;
}

// Schriftzug JUMP / AND / ROLL aus echten Körpern mit leuchtenden Kanten.
// Am Anfang läuft der Roboter mittendurch, am Ende schlagen die Buchstaben über der Straße wieder ein
export class Title {
  constructor(scene) {
    this.group = new THREE.Group(); this.group.matrixAutoUpdate = false; scene.add(this.group); this.parts = []; this.mirrors = []; let y = 0;
    [['ROLL', [255, 108, 26]], ['AND', [250, 236, 214]], ['JUMP', [255, 108, 26]]].forEach(([word, color], row) => {
      const width = [...word].reduce((s, c) => s + LETTERS[c][0], 0), k = 7.3 / width; let x = -3.65; [...word].forEach((c, i) => { const m = this.letter(c, k, color); m.home = [x + LETTERS[c][0] * k / 2, y + .37 * k * 1000, 0]; m.row = 2 - row; m.i = i; this.group.add(m); this.parts.push(m); x += LETTERS[c][0] * k; const q = new THREE.Mesh(m.geometry, M.mirror); q.renderOrder = 1; q.frustumCulled = false; m.add(q); this.mirrors.push(q); });
      y += 737 * k + .22;
    });
    this.top = y; this.reset();
  }
  set hot(v) { M.titel.uniforms.uHot.value = M.mirror.uniforms.uHot.value = v; }
  letter(c, k, color) { const m = new THREE.Mesh(letterGeo(c, k, color), M.titel); m.renderOrder = 2; return m; }
  mirror(on) { for (const q of this.mirrors) q.visible = on; }
  reset() { this.hit = false; this.mirror(true); for (const m of this.parts) { m.position.set(...m.home); m.rotation.set(0, Math.PI, 0); m.position.x *= -1; m.v = null; m.visible = true; } }
  // Der Roboter bricht durch: alles fliegt nach außen, die Kamera taucht mitten durch die Trümmer
  smash(power) { this.hit = true; this.mirror(false); for (const m of this.parts) { const low = 1 - m.position.y / this.top, r = () => Math.random() - .5, x = m.position.x, side = Math.sign(x || r()); m.v = [x * 2.6 + side * 2.4 + r() * 3, 3.5 + (1 - low) * 5 + r() * 4, -(power * (.55 + low * .5) + r() * 7)]; m.w = [r() * 11, r() * 9, r() * 11]; } }
  update(dt) { if (!this.hit) return; for (const m of this.parts) { m.v[1] -= 22 * dt; m.position.x += m.v[0] * dt; m.position.y += m.v[1] * dt; m.position.z += m.v[2] * dt; m.rotation.x += m.w[0] * dt; m.rotation.y += m.w[1] * dt; m.rotation.z += m.w[2] * dt; if (m.position.y < .7 && Math.abs(m.position.x) < 4.2 && m.v[1] < 0) { m.v[1] *= -.45; m.w = m.w.map(v => v * .7); } if (m.position.y < -40) m.visible = false; } }
  // Ende: at = Einschlag je Zeile (Sekunden), o = Uhr. Gibt die Buchstaben zurück, die gerade eingeschlagen sind
  land(o, at) {
    const hits = []; this.hit = false; this.mirror(false);
    for (const m of this.parts) {
      const d = o - (at[m.row] + m.i * .055), p = 1 + d / .5; m.visible = p > 0; if (p <= 0) { m.down = false; continue; }
      const e = 1 - Math.min(1, p) ** 2.4, w = d > 0 ? Math.exp(-d * 9) * Math.sin(d * 34) : 0; if (d >= 0 && !m.down) { m.down = true; hits.push(m); }
      m.position.set(m.home[0] * (1 + e * 1.1), m.home[1] + e * 5, e * 22 - w * .45); m.rotation.set(e * 2.4 * (m.i % 2 ? 1 : -1) + w * .12, e * 1.6, e * (m.i - 1.5));
    }
    return hits;
  }
}
