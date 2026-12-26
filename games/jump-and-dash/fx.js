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

// Schriftzug JUMP / AND / ROLL aus echten Körpern. Der Roboter läuft mittendurch
export class Title {
  constructor(scene) {
    this.group = new THREE.Group(); this.group.matrixAutoUpdate = false; scene.add(this.group); this.parts = []; let y = 0;
    for (const [word, color, glow] of [['ROLL', [255, 118, 34], 0], ['AND', [246, 238, 224], 0], ['JUMP', [255, 118, 34], 0]]) {
      const width = [...word].reduce((s, c) => s + LETTERS[c][0], 0), k = 7.3 / width; let x = -3.65;
      for (const c of word) { const m = this.letter(c, k, color); m.home = [x + LETTERS[c][0] * k / 2, y + .37 * k * 1000, 0]; m.wide = LETTERS[c][0] * k; m.k = k; this.group.add(m); this.parts.push(m); x += LETTERS[c][0] * k; }
      y += 737 * k + .22;
    }
    this.top = y; this.reset();
  }
  letter(c, k, color) {
    const S = new THREE.ShapePath(), t = LETTERS[c][1].match(/[MLQCZ]|-?\d+/g); let i = 0; const n = () => +t[i++];
    while (i < t.length) { const op = t[i++]; if (op === 'M') S.moveTo(n(), n()); else if (op === 'L') S.lineTo(n(), n()); else if (op === 'Q') S.quadraticCurveTo(n(), n(), n(), n()); }
    let g = new THREE.ExtrudeGeometry(S.toShapes(false), { depth: 330, bevelEnabled: true, bevelThickness: 26, bevelSize: 16, bevelOffset: -16, bevelSegments: 3, curveSegments: 7 });
    g.scale(k, k, k); g.translate(-LETTERS[c][0] * k / 2, -370 * k, -190 * k); const N = g.attributes.position.count, tone = new Uint8Array(N * 4), surf = new Uint8Array(N * 4), lit = new Uint8Array(N * 4), P = g.attributes.position.array;
    for (let j = 0; j < N; j++) { tone.set([...color, 0], j * 4); surf.set([190, 0, 0, 0], j * 4); const q = Math.min(255, Math.max(0, 150 + P[j * 3 + 1] / k / 5)); lit.set([95, 84, 70, q], j * 4); }
    for (const [name, a] of [['tone', tone], ['surf', surf], ['lit', lit]]) g.setAttribute(name, new THREE.BufferAttribute(a, 4, true));
    return new THREE.Mesh(g, M.werk);
  }
  reset() { this.hit = false; for (const m of this.parts) { m.position.set(...m.home); m.rotation.set(0, Math.PI, 0); m.position.x *= -1; m.v = null; m.visible = true; } }
  smash(power) { this.hit = true; for (const m of this.parts) { const low = 1 - m.position.y / this.top, r = () => Math.random() - .5; m.v = [m.position.x * 1.7 + r() * 4, 3 + low * 7 + r() * 5, -(9 + low * power * .75 + r() * 8)]; m.w = [r() * 9, r() * 9, r() * 9]; } }
  update(dt) { if (!this.hit) return; for (const m of this.parts) { m.v[1] -= 24 * dt; m.position.x += m.v[0] * dt; m.position.y += m.v[1] * dt; m.position.z += m.v[2] * dt; m.rotation.x += m.w[0] * dt; m.rotation.y += m.w[1] * dt; m.rotation.z += m.w[2] * dt; if (m.position.y < .7 && Math.abs(m.position.x) < 4.2 && m.v[1] < 0) { m.v[1] *= -.45; m.w = m.w.map(v => v * .7); } if (m.position.y < -40) m.visible = false; } }
}
