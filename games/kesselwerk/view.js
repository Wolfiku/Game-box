// ── Kesselwerk: Darstellung ──────────────────────────────────────────────────
// Liest die Simulation und zeichnet sie. Verändert nie etwas am Spielstand.

import * as THREE from '../../vendor/three/three.module.min.js';
import { GOOD_IDS, GOODS, HAND, MACHINES, defOf, GRAND } from './data.js';
import { DX, DZ, uncell, cell, COLS, ROWS, X0, Z0, RUN, MISSING, NO_STEAM, FULL, IDLE, NO_WATER, isBeltLike } from './sim.js';
import { model, BELT_TOP, MODELS } from './models.js';
import { uniforms, material, Batch, setQuality, depthMaterial } from './shader.js';
import { Crowd, FOLK } from './creatures.js';
import { World, skyMat } from './world.js';

const PI = Math.PI,
  H = PI / 2,
  clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// Höhe der Modelle, für Symbole und Antippen
export const HEIGHT = {
  schaufel: 1.9,
  ofen: 2.5,
  presse: 2.3,
  kessel: 2.8,
  pumpe: 1.9,
  ziehbank: 1.7,
  kran: 2.2,
  saege: 1.8,
  foerderturm: 4.9,
  koksofen: 2.2,
  legierofen: 2.1,
  glasofen: 2.5,
  walzwerk: 2.1,
  drehbank: 2,
  fraese: 2.1,
  optik: 1.8,
  uhrtisch: 2.1,
  webstuhl: 1.8,
  montage: 2.8,
  dock: 4,
  lager: 2,
  rampe: 2.1,
  h_kohle: 1.3,
  h_ventil: 1.6,
  h_presse: 2.1,
  band: 0.4,
  weiche: 0.4,
  kreuzung: 0.5,
  arm: 1.2
};
// Wo Dampf und Rauch herauskommen, woran Funken fliegen: [x, y, z]
const SMOKE = {
  ofen: [0, 2.45, -0.1],
  kessel: [0.5, 2.8, -0.05],
  koksofen: [0, 2.35, -0.62],
  legierofen: [-0.55, 2.2, -0.7],
  glasofen: [0, 2.45, -0.1],
  foerderturm: [1.2, 2.65, -1.2],
  montage: [1, 2.35, -1.05],
  dock: [-1.9, 2.65, -1.2]
};
const PUFF = {
  presse: [0.5, 1.9, 0.2],
  kessel: [-0.35, 1.95, 0],
  walzwerk: [0.4, 1.9, 0],
  ziehbank: [0, 1.3, -0.2],
  kran: [-0.5, 1, 0],
  saege: [0.86, 1.1, -0.5],
  drehbank: [-0.6, 1.4, 0],
  fraese: [0.62, 1.95, -0.5],
  optik: [0.6, 1.5, -0.5],
  uhrtisch: [-0.5, 1.9, -0.68],
  webstuhl: [0.76, 1.6, -0.6],
  montage: [-0.6, 2.2, -1.1],
  dock: [1.9, 1.4, -1.2]
};
const SPARK = {
  ofen: [0.66, 0.5, 0.5],
  presse: [0, 0.7, 0],
  legierofen: [0, 1.6, 0.4],
  walzwerk: [0, 1, 0.6],
  drehbank: [0.1, 1.15, 0.2],
  fraese: [0.4, 1, 0.42],
  saege: [0.1, 0.9, 0.2],
  montage: [0, 1.2, 0.1]
};
const FIRE = {
  ofen: [0, 0.6, 0.8, 1.1],
  kessel: [0, 0.45, 0.75, 0.9],
  koksofen: [0, 0.5, 0.8, 1.2],
  legierofen: [0, 0.7, 0.2, 1.2],
  glasofen: [0, 0.5, 0.7, 1.1],
  walzwerk: [0, 0.9, 0.3, 0.7]
};

export const TIERS = {
  spar: { name: 'Sparsam', pr: 1, shadows: false, bloom: false, full: 10, parts: 160, rain: 250, fps: 30 },
  niedrig: { name: 'Niedrig', pr: 1.15, shadows: false, bloom: false, full: 16, parts: 260, rain: 400, fps: 60 },
  mittel: { name: 'Mittel', pr: 1.6, shadows: false, bloom: false, full: 34, parts: 480, rain: 700, fps: 60 },
  hoch: { name: 'Hoch', pr: 2, shadows: true, bloom: true, full: 70, parts: 800, rain: 1100, fps: 60 },
  ultra: { name: 'Ultra', pr: 2.5, shadows: true, bloom: true, full: 200, parts: 1200, rain: 1600, fps: 120 }
};
const LADDER = ['spar', 'niedrig', 'mittel', 'hoch', 'ultra'];

// ── Teilchen: Dampf, Rauch, Funken, Lichtschein ──────────────────────────────
const PART_V = `attribute vec4 iA, iB, iC; varying vec2 vU; varying vec4 vC; varying float vK; varying vec3 vW;
void main(){ vU = position.xy; vC = iC; vK = iB.y; float c = cos(iB.x), s = sin(iB.x); vec2 q = vec2(c*vU.x - s*vU.y, s*vU.x + c*vU.y) * iA.w; q.y *= iB.z; vW = iA.xyz;
  vec4 p = viewMatrix * vec4(iA.xyz, 1.); p.xy += q; p.z += iB.w; gl_Position = projectionMatrix * p; }`;
const PART_F = `precision highp float; varying vec2 vU; varying vec4 vC; varying float vK; varying vec3 vW; uniform float uExposure; uniform vec3 uSky, uHorizon, uFog, uCenter; uniform vec2 uFogRange; uniform sampler2D uAtlas, uNoise;
void main(){ float d = length(vU); vec4 c = vC; float a;
  if (vK < .5) { a = smoothstep(1., .15, d) * (.55 + .7 * texture2D(uNoise, vU * .16 + vC.xy * 3.).r); vec3 l = uHorizon * .9 + uSky * .6 + .02; l = mix(l, dot(l, vec3(.35, .45, .2)) * vec3(1.06, 1.01, .95), .75); c.rgb *= l * (1.05 + .35 * vU.y); a *= vC.a; }
  else if (vK < 1.5) { a = pow(max(0., 1. - d), 2.2) * vC.a; }
  else { discard; }
  if (a < .004) discard;
  #ifndef HDR
    if (vK < .5) { c.rgb *= uExposure; c.rgb = clamp((c.rgb * (2.51 * c.rgb + .03)) / (c.rgb * (2.43 * c.rgb + .59) + .14), 0., 1.); c.rgb = pow(c.rgb, vec3(1. / 2.2)); }
  #endif
  gl_FragColor = vK < .5 ? vec4(c.rgb * a, a) : vec4(c.rgb * a, 0.); }`;
class Sprites {
  constructor(cap) {
    this.cap = cap;
    this.n = 0;
    const g = (this.geo = new THREE.InstancedBufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.buf = ['iA', 'iB', 'iC'].map(n => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(n, a);
      return a;
    });
    this.mat = new THREE.ShaderMaterial({
      vertexShader: PART_V,
      fragmentShader: PART_F,
      uniforms: { ...uniforms },
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
  }
  begin() {
    this.n = 0;
  }
  add(x, y, z, size, r, g, b, a, kind = 0, rot = 0, stretch = 1, pull = 0) {
    if (this.n >= this.cap) return;
    const i = this.n++ * 4,
      [A, B, C] = this.buf.map(q => q.array);
    A[i] = x;
    A[i + 1] = y;
    A[i + 2] = z;
    A[i + 3] = size;
    B[i] = rot;
    B[i + 1] = kind;
    B[i + 2] = stretch;
    B[i + 3] = pull;
    C[i] = r;
    C[i + 1] = g;
    C[i + 2] = b;
    C[i + 3] = a;
  }
  end() {
    this.geo.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    for (const a of this.buf) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.n * 4);
      a.needsUpdate = true;
    }
  }
}

// ── Flache Zeichen auf dem Boden: Schatten, Raster, Auswahl ──────────────────
class Decals {
  constructor(cap, frag, order, extra = {}) {
    this.cap = cap;
    this.n = 0;
    const g = (this.geo = new THREE.InstancedBufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0.5, 0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, -0.5]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    this.b = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    g.setAttribute('iA', this.a);
    g.setAttribute('iB', this.b);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { ...uniforms, ...extra },
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute vec4 iA, iB; varying vec2 vU; varying vec4 vB; varying vec2 vS; varying vec3 vW; void main(){ vU = position.xz; vS = iA.zw; vB = iB; vW = vec3(iA.x + position.x * iA.z, .03 + (iB.w > 9. ? iB.w - 10. : 0.), iA.y + position.z * iA.w); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
      fragmentShader: `precision highp float; varying vec2 vU, vS; varying vec4 vB; varying vec3 vW; uniform float uTime; ${frag}`
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
  }
  begin() {
    this.n = 0;
  }
  add(x, z, w, h, r = 0, g = 0, b = 0, a = 1) {
    if (this.n >= this.cap) return;
    const i = this.n++ * 4;
    this.a.array.set([x, z, w, h], i);
    this.b.array.set([r, g, b, a], i);
  }
  end() {
    this.geo.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    this.a.needsUpdate = this.b.needsUpdate = true;
  }
}

export class View {
  constructor(canvas, sim, { tier = 'auto', touch = false, calm = false, live = false } = {}) {
    this.sim = sim;
    this.canvas = canvas;
    this.touch = touch;
    this.calm = calm;
    this.live = live;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false }));
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.toneMapping = THREE.NoToneMapping;
    r.info.autoReset = false;
    r.autoClear = false;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.3, 320);
    // aktuelle und gewünschte Kamera
    this.cam = { x: 9, z: 6, y: 0, yaw: 0.55, dist: 17, tilt: 0 };
    this.to = { ...this.cam };
    this.vel = { x: 0, z: 0 };
    this.world = new World(this.scene, sim);
    this.B = {};
    this.G = {};
    this.P = [];
    this.group = new THREE.Group();
    this.scene.add(this.group);
    this.sprites = new Sprites(1700);
    this.scene.add(this.sprites.mesh);
    this.shadows = new Decals(
      900,
      'void main(){ vec2 q = abs(vU) * vS - (vS * .5 - .62); float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.); float a = smoothstep(.6, -.35, d) * vB.a; gl_FragColor = vec4(0., .008, .015, a); }',
      1
    );
    this.scene.add(this.shadows.mesh);
    this.marks = new Decals(
      500,
      `void main(){ vec2 p = abs(vU) * vS, h = vS * .5; float e = min(h.x - p.x, h.y - p.y); float a;
      if (vB.a > 9.) { float c = step(h.x - .42, p.x) * step(h.y - .42, p.y); a = c * smoothstep(.0, .02, e) * smoothstep(.11, .09, e); a += .1; }
      else a = vB.a * (.45 + .55 * smoothstep(.09, .03, e)) * smoothstep(.0, .015, e);
      gl_FragColor = vec4(vB.rgb, a); }`,
      3
    );
    this.scene.add(this.marks.mesh);
    this.grid = new Decals(
      4,
      `void main(){ vec2 g = abs(fract(vW.xz) - .5); float e = max(g.x, g.y); float w = fwidth(vW.x) * 1.2; float l = smoothstep(.5 - .018 - w, .5 - .005, e); float d = length(vW.xz - vB.xy); gl_FragColor = vec4(.85, .95, .9, l * .38 * smoothstep(vB.z, vB.z * .3, d)); }`,
      2
    );
    this.scene.add(this.grid.mesh);
    this.pool = [];
    this.rainInit();
    this.ghost = null;
    this.sel = null;
    this.building = false;
    this.version = -1;
    this.beltT = 0;
    this.puffT = 0;
    this.shake = 0;
    this.pops = new Map();
    this.frames = [];
    this.up = 0;
    this.auto = tier === 'auto';
    this.setTier(tier === 'auto' ? (live ? 'niedrig' : touch ? 'mittel' : 'hoch') : tier);
    this.projected = new THREE.Vector3();
    this.ray = new THREE.Raycaster();
    this.resize();
  }
  setAuto(tier) {
    this.auto = tier === 'auto';
    if (!this.auto) this.setTier(tier);
    this.frames.length = 0;
  }
  setTier(name) {
    this.tier = name;
    const t = (this.T = TIERS[name]);
    setQuality({ shadows: t.shadows, hdr: t.bloom, fine: name !== 'spar' });
    for (const m of [this.sprites.mat, skyMat]) {
      if (t.bloom) m.defines.HDR = 1;
      else delete m.defines.HDR;
      m.needsUpdate = true;
    }
    uniforms.uShadowOn.value = t.shadows ? 1 : 0;
    if (t.shadows && !this.shadowRT) {
      const rt = (this.shadowRT = new THREE.WebGLRenderTarget(2048, 2048, { depthBuffer: true }));
      rt.depthTexture = new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType);
      uniforms.uShadow.value = rt.depthTexture;
      this.sunCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 160);
      this.sunCam.layers.set(1);
    }
    if (t.bloom) this.postInit();
    else this.postDrop();
    this.resize(true);
  }
  // Eigene kleine Nachbearbeitung: heller Schein, Tonwerte, leichte Vignette
  postInit() {
    if (this.post) return;
    const type = THREE.HalfFloatType,
      rt = () => new THREE.WebGLRenderTarget(4, 4, { type, depthBuffer: false });
    const main = new THREE.WebGLRenderTarget(4, 4, { type, samples: 4 }),
      quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    quad.frustumCulled = false;
    const mk = (f, u) =>
      new THREE.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: u,
        vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
        fragmentShader: 'precision highp float; varying vec2 u;' + f
      });
    this.post = {
      main,
      a: rt(),
      b: rt(),
      c: rt(),
      d: rt(),
      quad,
      cam: new THREE.Camera(),
      scene: new THREE.Scene().add(quad),
      bright: mk(
        'uniform sampler2D t; uniform vec2 p; void main(){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++) c += min(texture2D(t, u + p * vec2(i < 2 ? -1. : 1., i == 0 || i == 2 ? -1. : 1.)).rgb, vec3(6.)); c *= .25; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(.85, 1.9, l) * .85, 1.); }',
        { t: { value: null }, p: { value: new THREE.Vector2() } }
      ),
      blur: mk(
        'uniform sampler2D t; uniform vec2 p; void main(){ vec3 c = texture2D(t, u).rgb * .227; c += (texture2D(t, u + p * 1.384).rgb + texture2D(t, u - p * 1.384).rgb) * .316; c += (texture2D(t, u + p * 3.23).rgb + texture2D(t, u - p * 3.23).rgb) * .0703; gl_FragColor = vec4(c, 1.); }',
        { t: { value: null }, p: { value: new THREE.Vector2() } }
      ),
      out: mk(
        'uniform sampler2D t, g1, g2; uniform float e; void main(){ vec3 c = texture2D(t, u).rgb + texture2D(g1, u).rgb * .5 + texture2D(g2, u).rgb * .6; vec2 q = u - .5; c *= 1. - dot(q, q) * .55; c *= e; c = clamp((c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14), 0., 1.); c = pow(c, vec3(1. / 2.2)); c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.; gl_FragColor = vec4(c, 1.); }',
        { t: { value: null }, g1: { value: null }, g2: { value: null }, e: uniforms.uExposure }
      )
    };
  }
  postDrop() {
    if (!this.post) return;
    for (const k of ['main', 'a', 'b', 'c', 'd']) this.post[k].dispose();
    this.post = null;
  }
  resize(force) {
    const w = this.canvas.clientWidth || innerWidth,
      h = this.canvas.clientHeight || innerHeight,
      pr = Math.min(devicePixelRatio || 1, this.T.pr) * (this.scale || 1);
    if (!force && this.w === w && this.h === h && this.pr === pr) return;
    this.w = w;
    this.h = h;
    this.pr = pr;
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w > h ? 34 : 46;
    this.camera.updateProjectionMatrix();
    if (this.post) {
      const W = Math.round(w * pr),
        Hh = Math.round(h * pr);
      this.post.main.setSize(W, Hh);
      for (const [k, d] of [
        ['a', 3],
        ['b', 3],
        ['c', 9],
        ['d', 9]
      ])
        this.post[k].setSize(Math.ceil(W / d), Math.ceil(Hh / d));
    }
  }

  // ── Kamera ─────────────────────────────────────────────────────────────────
  pitch(dist) {
    return clamp(0.56 + (dist - 5) * 0.0115, 0.5, 1.02) + this.cam.tilt;
  }
  pan(dx, dy) {
    // Pixel auf dem Schirm
    const k = (this.cam.dist * 2 * Math.tan((this.camera.fov * PI) / 360)) / this.h,
      c = Math.cos(this.cam.yaw),
      s = Math.sin(this.cam.yaw),
      px = -dx * k,
      pz = ((-dy * k) / Math.sin(this.pitch(this.cam.dist))) * 0.9;
    this.to.x = clamp(this.to.x + c * px + s * pz, -20, 46);
    this.to.z = clamp(this.to.z - s * px + c * pz, -4, 38);
    this.lookAt = null;
  }
  zoom(f) {
    this.to.dist = clamp(this.to.dist * f, 3.2, 74);
  }
  turn(a) {
    this.to.yaw += a;
  }
  tilt(a) {
    this.to.tilt = clamp(this.to.tilt + a, -0.3, 0.42);
  }
  focus(x, z, dist, quick) {
    this.to.x = x;
    this.to.z = z;
    if (dist) this.to.dist = dist;
    if (quick) Object.assign(this.cam, this.to);
  }
  setCam(dt) {
    const c = this.cam,
      t = this.to,
      k = 1 - Math.exp(-dt * (this.slow || 13));
    for (const q of ['x', 'z', 'yaw', 'dist', 'tilt']) c[q] += (t[q] - c[q]) * k;
    const p = this.pitch(c.dist),
      h = Math.sin(p) * c.dist,
      d = Math.cos(p) * c.dist,
      sh = this.shake;
    this.shake *= Math.exp(-dt * 9);
    this.camera.position.set(c.x + Math.sin(c.yaw) * d + Math.sin(this.t * 61) * sh, h + 0.6 + Math.sin(this.t * 53) * sh, c.z + Math.cos(c.yaw) * d);
    this.camera.lookAt(c.x, 0.6, c.z);
    this.camera.updateMatrixWorld();
    this.frustum ||= new THREE.Frustum();
    this.frustum.setFromProjectionMatrix((this.mvp ||= new THREE.Matrix4()));
    this.mvp.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.mvp);
  }
  sees(x, y, z, r) {
    const p = this.projected.set(x, y, z);
    for (const pl of this.frustum.planes) if (pl.distanceToPoint(p) < -r) return false;
    return true;
  }
  ground(px, py, y = 0) {
    // Punkt auf dem Boden unter einem Bildschirmpunkt
    const v = new THREE.Vector3((px / this.w) * 2 - 1, 1 - (py / this.h) * 2, 0.5).unproject(this.camera),
      o = this.camera.position,
      d = v.sub(o);
    const t = (y - o.y) / d.y;
    return t > 0 ? { x: o.x + d.x * t, z: o.z + d.z * t } : null;
  }
  // Was liegt unter dem Finger? Hohe Maschinen zuerst
  pick(px, py) {
    for (let y = 4; y > 0; y -= 0.25) {
      const p = this.ground(px, py, y);
      if (!p) continue;
      const b = this.sim.at(Math.floor(p.x), Math.floor(p.z));
      if (b && (HEIGHT[b.t] || 0.5) >= y) return { b, x: Math.floor(p.x), z: Math.floor(p.z), fx: p.x, fz: p.z };
    }
    const p = this.ground(px, py) || { x: -99, z: -99 };
    return { b: this.sim.at(Math.floor(p.x), Math.floor(p.z)), x: Math.floor(p.x), z: Math.floor(p.z), fx: p.x, fz: p.z };
  }
  project(x, y, z) {
    const v = this.projected.set(x, y, z).project(this.camera);
    return { x: ((v.x + 1) / 2) * this.w, y: ((1 - v.y) / 2) * this.h, ok: v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 };
  }

  // ── Instanzen ──────────────────────────────────────────────────────────────
  batch(name, lite) {
    const k = name + (lite > 1 ? '=' : lite ? '-' : '');
    let b = this.B[k];
    if (!b) {
      b = this.B[k] = new Batch(model(name, lite), material('solid'), 8, { shadow: !name.startsWith('w_') || !lite });
      this.group.add(b.mesh);
    }
    return b;
  }
  ghostBatch(name) {
    let b = this.G[name];
    if (!b) {
      b = this.G[name] = new Batch(model(name), material('solid'), 4, { shadow: false });
      this.group.add(b.mesh);
    }
    return b;
  }
  statics(lite) {
    // Bänder, Rohre, Rampen: nur neu, wenn sich etwas geändert hat
    const S = this.sim,
      names = ['band', 'band1', 'band2', 'weiche', 'kreuzung', 'endstueck', 'rohr_mitte', 'rohr_arm'];
    for (const n of names) for (const l of [true, false]) if (this.B[n + (l ? '-' : '')]) this.B[n + (l ? '-' : '')].begin();
    for (const b of S.belts) {
      const n = b.t === 'band' ? 'band' + (b.curve || '') : b.t;
      this.batch(n, lite).add(b.x + 0.5, 0, b.z + 0.5, -b.d * H, 0, 1);
      if (b.t === 'band' && !(b.next && isBeltLike(b.next.t))) this.batch('endstueck', lite).add(b.x + 0.5, 0, b.z + 0.5, -b.d * H, 0, 1);
    }
    const wants = b => b && b.net !== undefined;
    for (const c of S.pipes) {
      const [x, z] = uncell(c);
      this.batch('rohr_mitte', lite).add(x + 0.5, 0, z + 0.5, 0, 0, 1);
      for (let d = 0; d < 4; d++) {
        const nx = x + DX[d],
          nz = z + DZ[d],
          o = S.at(nx, nz);
        if (S.pipes.has(cell(nx, nz)) || (wants(o) && o.size > 1)) this.batch('rohr_arm', lite).add(x + 0.5, 0, z + 0.5, -d * H, 0, 1);
      }
    }
    for (const n of names) for (const l of [true, false]) if (this.B[n + (l ? '-' : '')]) this.B[n + (l ? '-' : '')].end();
    this.shadows.begin();
    for (const b of S.b.values())
      if (b.size > 1) this.shadows.add(b.x + b.size / 2 + 0.1, b.z + b.size / 2 + 0.1, b.size + 1.1, b.size + 1.1, 0, 0, 0, 0.62);
      else this.shadows.add(b.x + 0.5, b.z + 0.5, 1.7, 1.7, 0, 0, 0, 0.3);
    this.shadows.end();
  }

  frame(dt, alpha) {
    dt = Math.min(dt, 0.1);
    this.t = (this.t || 0) + dt;
    const S = this.sim,
      u = uniforms;
    u.uTime.value = this.t % 3600;
    this.setCam(dt);
    const cam = this.cam;
    this.world.layout();
    const full = this.T.full,
      tiny = (this.tiny = cam.dist > (full > 60 ? 62 : full > 20 ? 48 : 36)),
      lite = tiny ? 2 : cam.dist > 26 || (full < 20 && cam.dist > 14);
    if (this.version !== S.version || this.lite !== lite) {
      if (this.version !== S.version) {
        this.world.ores();
        this.world.dirty = true;
      }
      this.version = S.version;
      this.lite = lite;
      this.statics(lite);
    }
    this.beltT += dt * S.beltSpeed;
    u.uBelt.value = this.beltT % 200;
    this.machines(dt, alpha);
    this.goods(alpha);
    this.hands(dt);
    this.extras(dt);
    this.world.calm = this.calm;
    this.world.update(dt, cam, (this.seesFn ||= (x, y, z, r) => this.sees(x, y, z, r)));
    this.particles(dt);
    this.drawGhost();
    this.rainStep();
    if (this.world.dirty || ((this.lightT = (this.lightT || 0) - dt) < 0 && this.fireKey !== this.lastFire)) {
      this.lastFire = this.fireKey;
      this.lightT = 0.6;
      this.world.light(this.fires);
    }
    this.render();
  }
  machines(dt) {
    const S = this.sim,
      cam = this.cam,
      t = this.t,
      used = (this.usedM ||= new Set()),
      near = [];
    for (const n of used) this.B[n]?.begin();
    used.clear();
    const put = (name, lite, ...a) => {
      if (lite && this.tiny && !name.startsWith('w_')) lite = 2;
      const k = name + (lite > 1 ? '=' : lite ? '-' : '');
      const b = this.batch(name, lite);
      if (!used.has(k)) {
        used.add(k);
        b.begin();
      }
      b.add(...a);
    };
    const px = this.camera.position.x,
      py = this.camera.position.y,
      pz = this.camera.position.z;
    this.fires = [];
    let key = 0;
    this.seen = [];
    for (const b of S.machines) {
      const cx = b.x + b.size / 2,
        cz = b.z + b.size / 2,
        run = b.state === RUN && (b.def.kind !== 'boiler' || b.load > 0);
      const rate = !run
        ? 0
        : b.def.kind === 'boiler'
          ? 0.5
          : b.def.kind === 'pump'
            ? 0.5
            : clamp((b.spd * (b.f || 1)) / (b.rec?.t || 3), 0.22, b.def.kind === 'miner' ? 1.1 : 1.8);
      b.vr = (b.vr || 0) + (rate - (b.vr || 0)) * Math.min(1, dt * 3);
      if (b.vr < 0.004) b.vr = 0;
      b.vp = (b.vp ?? b.id * 0.37) + b.vr * dt;
      const hot = run ? 1 : 0;
      b.vh = (b.vh || 0) + (hot - (b.vh || 0)) * Math.min(1, dt * 1.4);
      const d2 = (cx - px) ** 2 + py * py + (cz - pz) ** 2;
      if (b.vh > 0.4 && FIRE[b.t]) {
        key = (key * 31 + b.id) | 0;
        const f = FIRE[b.t],
          c = Math.cos(-b.d * H),
          s = Math.sin(-b.d * H);
        this.fires.push([cx + c * f[0] + s * (f[2] + 0.3), cz - s * f[0] + c * (f[2] + 0.3), 3.6, f[3] * 1.5, [1, 0.42, 0.12]]);
      }
      if (b.l >= 5) {
        key = (key * 31 + b.id * 7) | 0;
        this.fires.push([cx, cz, 3.2, 0.32, [1, 0.72, 0.35]]);
      }
      if (!this.sees(cx, 1.4, cz, b.size * 1.2 + 0.6)) continue;
      near.push(b);
      b.vd = d2;
    }
    this.fireKey = key;
    near.sort((a, b) => a.vd - b.vd);
    const full = this.T.full;
    near.forEach((b, i) => {
      const cx = b.x + b.size / 2,
        cz = b.z + b.size / 2,
        lite = i >= full || b.vd > (full > 60 ? 3600 : full > 20 ? 1100 : 500);
      const bad = b.state === MISSING || b.state === NO_STEAM || b.state === NO_WATER,
        prog = b.t === 'dock' ? (b.busy ? Math.max(0.02, b.prog) : b.out ? 1 : 0) : clamp((b.P || 0) / 1.1, 0, 1);
      const pop = this.pop(b.id),
        sel = this.sel === b.id;
      put(
        b.t,
        lite,
        cx,
        pop,
        cz,
        -b.d * H,
        b.vp,
        b.l,
        bad ? Math.min(-0.51, -0.6) * (b.vh < 0.05 ? 1 : 0) + b.vh : b.vh,
        prog,
        1,
        0.75,
        0.35,
        sel ? 0.05 + 0.04 * Math.sin(t * 5) : this.erase?.has(b.id) ? 0.7 : 0
      );
      this.seen.push(b);
    });
    for (const b of S.b.values())
      if (b.t === 'lager' || b.t === 'rampe' || b.t === 'arm') {
        const cx = b.x + b.size / 2,
          cz = b.z + b.size / 2;
        if (!this.sees(cx, 0.8, cz, b.size)) continue;
        const lite = cam.dist > (this.T.full > 60 ? 34 : 20),
          sel = this.sel === b.id ? 0.07 : 0;
        if (b.t !== 'arm') {
          put(b.t, lite, cx, this.pop(b.id), cz, -b.d * H + (b.t === 'rampe' ? PI : 0), 0, b.l, 1, 0, 1, 0.75, 0.35, sel);
          continue;
        }
        const p = b.prog,
          e = x => x * x * (3 - 2 * x),
          want = p <= 0 ? 0.5 : p < 0.5 ? 0.5 - e(p * 2) * 0.5 : e(Math.min(1, (p - 0.5) * 2)) * 0.5;
        b.va = (b.va ?? want) + (want - (b.va ?? want)) * Math.min(1, dt * 16);
        put('arm', lite, cx, this.pop(b.id), cz, -b.d * H, b.va, 1, 0, 0, 1, 0.75, 0.35, sel);
        if (b.c >= 0) {
          const a = -b.d * H + b.va * 2 * PI;
          b.gx = cx - Math.sin(a) * 0.92;
          b.gz = cz - Math.cos(a) * 0.92;
          put('w_' + GOOD_IDS[b.c], lite, b.gx, 0.42, b.gz, a, 0, 1);
        }
      }
    for (const n of used) this.B[n].end();
    for (const n in this.B)
      if (!used.has(n) && this.prevUsed?.has(n) && !/^(band|weiche|kreuzung|endstueck|rohr_)/.test(n)) {
        this.B[n].begin();
        this.B[n].end();
      }
    this.prevUsed = new Set(used);
  }
  pop(id) {
    const p = this.pops.get(id);
    if (p === undefined) return 0;
    const e = (this.t - p) / 0.35;
    if (e >= 1) {
      this.pops.delete(id);
      return 0;
    }
    return (1 - e) ** 2 * 1.4 * Math.abs(Math.cos(e * 5));
  }
  goods(alpha) {
    // Waren auf den Bändern, zwischen zwei Takten weich verschoben
    const S = this.sim,
      I = (this.I ||= {}),
      lite = this.cam.dist > 13 || this.T.full < 20,
      used = (this.usedI ||= new Set());
    for (const n of used) I[n].begin();
    const now = new Set();
    const put = (k, x, y, z, r) => {
      const n = 'w_' + GOOD_IDS[k] + (lite ? '-' : '');
      let b = I[n];
      if (!b) {
        b = I[n] = new Batch(model('w_' + GOOD_IDS[k], lite), material('solid'), 32, { shadow: !lite });
        this.group.add(b.mesh);
      }
      if (!now.has(n)) {
        now.add(n);
        b.begin();
      }
      b.add(x, y, z, r, 0, 1, 0, 0);
    };
    const y = BELT_TOP + 0.005;
    let n = 0;
    for (const b of S.belts) {
      if (!b.items.length || !this.sees(b.x + 0.5, 0.4, b.z + 0.5, 1)) continue;
      for (const it of b.items) {
        const p = clamp(it.p - it.m * (1 - alpha), 0, 1),
          f = it.f,
          o = b.t === 'band' ? b.d : b.t === 'kreuzung' ? f : it.o < 0 ? b.d : it.o;
        let x, z, r;
        if (f === o) {
          x = DX[f] * (p - 0.5);
          z = DZ[f] * (p - 0.5);
          r = -f * H;
        } else {
          const q = 1 - p;
          x = -DX[f] * 0.5 * q * q + DX[o] * 0.5 * p * p;
          z = -DZ[f] * 0.5 * q * q + DZ[o] * 0.5 * p * p;
          const vx = DX[f] * q + DX[o] * p,
            vz = DZ[f] * q + DZ[o] * p;
          r = Math.atan2(-vx, -vz);
        }
        put(it.k, b.x + 0.5 + x, b.t === 'weiche' ? y + 0.02 : y, b.z + 0.5 + z, r);
        n++;
      }
    }
    for (const q of now) I[q].end();
    for (const q of used) if (!now.has(q)) I[q].end();
    this.usedI = now;
    this.items = n;
  }
  hands(dt) {
    const S = this.sim;
    this.handP ||= { h_kohle: [0, 0], h_ventil: [0, 0], h_presse: [0, 0] };
    for (const b of S.b.values())
      if (HAND[b.t]) {
        const q = this.handP[b.t];
        q[0] += (q[1] - q[0]) * Math.min(1, dt * (b.t === 'h_presse' ? 7 : 6));
        const g = (this.ghostB ||= {});
        const h = (g[b.t] ||= (() => {
          const m = new Batch(model(b.t), material('solid'), 1);
          this.scene.add(m.mesh);
          return m;
        })());
        h.begin();
        h.add(
          b.x + 1,
          0,
          b.z + 1,
          0,
          q[0],
          1,
          0,
          clamp((b.net?.P || 0) / 1.1, 0, 1),
          1,
          0.78,
          0.4,
          this.hint === b.t ? 0.16 + 0.14 * Math.sin(this.t * 5) : this.sel === b.id ? 0.07 : 0
        );
        h.end();
      }
  }
  work(type) {
    this.handP ||= { h_kohle: [0, 0], h_ventil: [0, 0], h_presse: [0, 0] };
    this.handP[type][1] += 1;
  }
  extras(dt) {
    // Fundstücke, Helfer, Große Maschine
    const S = this.sim,
      F = (this.F ||= ['fund_rad', 'fund_plan'].map(n => {
        const b = new Batch(model(n), material('solid'), 6, { shadow: false });
        this.scene.add(b.mesh);
        return b;
      }));
    F.forEach(b => b.begin());
    for (const f of S.s.finds) F[f.plan ? 1 : 0].add(f.x + 0.5, 0, f.z + 0.5, this.t * 1.4, 0, 1);
    F.forEach(b => b.end());
    // Leute im Werk und auf der Straße: mit jeder Maschine kommt mehr Betrieb in die Halle
    {
      const P = (this.folk ||= FOLK.map(n => {
        const m = new Batch(model(n), material('solid'), 12);
        this.scene.add(m.mesh);
        return m;
      }));
      for (const b of P) b.begin();
      if (this.cam.dist < 46)
        (this.crowd ||= new Crowd(S)).update(
          Math.min(dt, 0.1),
          Math.min(this.T.parts < 200 ? 6 : 18, Math.floor(S.machines.length / 3)),
          this.world.rain,
          (n, x, y, z, r, p, l) => P[n].add(x, y, z, r, p, l)
        );
      for (const b of P) b.end();
    }
    if (MODELS.helfer_kaefer) {
      const K = (this.K ||= {});
      for (const n in K) K[n].begin();
      for (const b of S.machines)
        if (b.h) {
          const n = 'helfer_' + b.h,
            g = (K[n] ||= (() => {
              const m = new Batch(model(n), material('solid'), 1);
              this.scene.add(m.mesh);
              return m;
            })());
          const a = this.t * 0.25 + b.id,
            R = b.size / 2 + 0.28,
            k = Math.floor(a) % 4,
            e = Math.min(1, (a % 1) * 3),
            hop = e < 1 ? Math.abs(Math.sin(e * PI * 3)) * 0.12 : Math.max(0, Math.sin(this.t * 6 + b.id)) * 0.03,
            P = [
              [-0.7, 1],
              [0.7, 1],
              [1, 0.4],
              [1, -0.4]
            ],
            [ax, az] = P[k],
            [bx, bz] = P[(k + 1) % 4];
          const X = ax + (bx - ax) * e,
            Z = az + (bz - az) * e;
          g.add(
            b.x + b.size / 2 + X * R,
            hop,
            b.z + b.size / 2 + Z * R,
            e < 1 ? Math.atan2(bx - ax, bz - az) : Math.atan2(-X, -Z) + PI,
            this.t,
            S.s.helpers[b.h] || 1,
            b.vh,
            0
          );
        }
      for (const n in K) K[n].end();
    }
    if (MODELS.grosse) {
      const g = (this.GM ||= (() => {
          const m = new Batch(model('grosse'), material('solid'), 1);
          this.scene.add(m.mesh);
          return m;
        })()),
        st = S.s.grand.stage;
      this.gp = (this.gp || 0) + dt * (st >= 6 ? 0.6 : 0.04 * st);
      g.begin();
      if (st) g.add(GRAND.x + 6, 0.42, GRAND.z + 6, 0, this.gp, st, st >= 6 ? 1 : st >= 2 ? 0.4 : 0, st >= 6 ? 0.8 : 0.2);
      g.end();
    }
  }

  // ── Dampf, Rauch, Funken ───────────────────────────────────────────────────
  emit(o) {
    if (this.P.length < this.T.parts) this.P.push(o);
  }
  puff(x, y, z, n = 1, o = {}) {
    for (let i = 0; i < n; i++)
      this.emit({
        k: 0,
        x: x + (Math.random() - 0.5) * 0.12,
        y,
        z: z + (Math.random() - 0.5) * 0.12,
        vx: (Math.random() - 0.5) * 0.3 + (o.vx || 0.15),
        vy: (o.v || 0.8) * (0.7 + Math.random() * 0.6),
        vz: (Math.random() - 0.5) * 0.3 + (o.vz || 0),
        s: o.s || 0.12,
        g: o.g || 0.42,
        a: o.a || 0.4,
        t: 0,
        l: (o.l || 1.8) * (0.8 + Math.random() * 0.5),
        c: o.c || [0.95, 0.98, 1],
        r: Math.random() * 6
      });
  }
  sparks(x, y, z, n = 6, c = [1, 0.62, 0.2], v = 1.7) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28,
        q = Math.random() * v * 0.7;
      this.emit({
        k: 1,
        x,
        y,
        z,
        vx: Math.cos(a) * q,
        vy: v * (0.5 + Math.random()),
        vz: Math.sin(a) * q,
        s: 0.035 + Math.random() * 0.03,
        g: 0,
        a: 2.2,
        t: 0,
        l: 0.4 + Math.random() * 0.5,
        c,
        r: 0,
        grav: 5
      });
    }
  }
  ring(x, z, n = 14, c) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.28;
      this.emit({
        k: 0,
        x: x + Math.cos(a) * 0.8,
        y: 0.12,
        z: z + Math.sin(a) * 0.8,
        vx: Math.cos(a) * 1.6,
        vy: 0.25,
        vz: Math.sin(a) * 1.6,
        s: 0.16,
        g: 0.4,
        a: 0.34,
        t: 0,
        l: 0.7,
        c: c || [0.8, 0.75, 0.66],
        r: a,
        drag: 3
      });
    }
  }
  particles(dt) {
    const sp = this.sprites,
      cam = this.cam,
      far = cam.dist > 40,
      P = this.P;
    sp.begin();
    // Lichtschein: Lampen, Feuer
    const lamp = uniforms.uLamp.value,
      k = 0.22 + lamp * 0.42;
    if (cam.dist < 75)
      for (const l of this.world.lights)
        if (l.p > 0.6) {
          const on = this.sees(l.x, 2, l.z, 1);
          if (!on) continue;
          const w = this.world.walls;
          sp.add(l.x, l.wall ? 1.95 : 2.1, l.z, l.wall ? 1.05 : 0.9, l.c[0], l.c[1], l.c[2], k * 0.55 * (l.wall ? this.lampOn(l) : 1), 1, 0, 1, 0.5);
        }
    for (const [x, z] of this.world.lamps) if (this.sees(x, 2, z, 1)) sp.add(x, 2.15, z, 1.15, 1, 0.62, 0.28, k * 0.6, 1, 0, 1, 0.4);
    this.puffT += dt;
    const go = this.puffT > (this.T.parts < 300 ? 0.16 : 0.09);
    if (go) this.puffT = 0;
    for (const b of this.seen) {
      const c = Math.cos(-b.d * H),
        s = Math.sin(-b.d * H),
        cx = b.x + b.size / 2,
        cz = b.z + b.size / 2,
        w = o => [cx + c * o[0] + s * o[2], o[1], cz - s * o[0] + c * o[2]];
      if (FIRE[b.t] && b.vh > 0.05) {
        const [x, y, z] = w(FIRE[b.t]);
        sp.add(x, y, z, FIRE[b.t][3] * 0.95, 1, 0.36, 0.08, b.vh * (0.5 + 0.08 * Math.sin(this.t * 11 + b.id)), 1, 0, 1, 0.5);
      }
      if (!go || b.vr <= 0) continue;
      if (SMOKE[b.t] && Math.random() < (far ? 0.3 : 0.5))
        this.puff(...w(SMOKE[b.t]), 1, {
          v: 1,
          s: (0.15 * b.size) / 2,
          g: 0.5,
          a: b.def.kind === 'boiler' ? 0.3 : 0.36,
          l: 2.6,
          c: b.def.kind === 'boiler' ? [0.8, 0.83, 0.85] : [0.46, 0.45, 0.45],
          vx: 0.4
        });
      if (b.l >= 4 && !far && Math.random() < 0.12) this.puff(...w(PUFF[b.t] || [0, 1.8, 0]), 1, { v: 0.9, s: 0.08, a: 0.3, l: 1.1 });
      const beat = Math.floor(b.vp * (b.def.kind === 'boiler' ? 0.5 : 1));
      if (beat !== b.vb) {
        b.vb = beat;
        if (cam.dist < 38) {
          if ((PUFF[b.t] && b.def.steam) || b.t === 'kessel') this.puff(...w(PUFF[b.t]), 3, { v: 1.5, s: 0.07, g: 0.5, a: 0.5, l: 0.7, vx: c * 0.5 });
          if (SPARK[b.t] && cam.dist < 26) {
            const q = w(SPARK[b.t]);
            this.sparks(...q, 5);
            this.thump?.(b, q);
          }
        }
      }
    }
    for (const [x, y, z, s] of this.world.stacks)
      if (go && Math.random() < 0.035 && cam.dist > 12)
        this.emit({ k: 0, x, y, z, vx: 0.5, vy: 0.55, vz: 0.1, s: s * 0.6, g: 0.55, a: 0.3, t: 0, l: 7, c: [0.5, 0.53, 0.55], r: Math.random() * 6 });
    if (this.sim.s.grand.stage >= 2 && go && Math.random() < 0.6)
      this.puff(GRAND.x + 6 + (Math.random() - 0.5) * 7, 4.5, GRAND.z + 6 + (Math.random() - 0.5) * 7, 1, { v: 1.4, s: 0.3, g: 0.8, a: 0.35, l: 3 });
    let n = 0;
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      p.t += dt;
      if (p.t >= p.l) continue;
      P[n++] = p;
      const e = p.t / p.l;
      if (p.grav) p.vy -= p.grav * dt;
      if (p.drag) {
        const f = Math.exp(-dt * p.drag);
        p.vx *= f;
        p.vz *= f;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.grav && p.y < 0.05) {
        p.y = 0.05;
        p.vy *= -0.4;
      }
      if (p.k === 0) sp.add(p.x, p.y, p.z, p.s + p.g * Math.sqrt(p.t), ...p.c, p.a * Math.min(1, p.t * 9) * (1 - e) ** 1.4, 0, p.r + p.t * 0.3);
      else sp.add(p.x, p.y, p.z, p.s * 1.6, ...p.c, p.a * (1 - e), 1);
    }
    P.length = n;
    sp.end();
  }
  lampOn(l) {
    return this.world.walls.length
      ? ((l.w ||= this.world.walls.reduce(
          (a, w) => {
            const d = Math.hypot(w.x - l.x, w.z - l.z);
            return d < a[0] ? [d, w] : a;
          },
          [9, null]
        ))[1]?.cut ?? 1)
      : 1;
  }

  // ── Regen ──────────────────────────────────────────────────────────────────
  rainInit() {
    const N = 1600,
      g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const s = new Float32Array(N * 4).map(() => Math.random());
    g.setAttribute('iS', new THREE.InstancedBufferAttribute(s, 4));
    const m = (this.rainMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { ...uniforms, uBox: { value: new THREE.Vector4() }, uRain: { value: 0 } },
      vertexShader: `attribute vec4 iS; uniform float uTime, uRain; uniform vec4 uBox; varying float vA; void main(){ float h = 13.; vec3 p = vec3(iS.x, 0., iS.y) * uBox.z; p.xz = mod(p.xz - uBox.xy, uBox.z) + uBox.xy - uBox.z * .5; float f = fract(iS.z + uTime * (1.05 + iS.w * .4)); p.y = (1. - f) * h; vec2 q = p.xz; 
        float inn = step(-18., q.x) * step(q.x, 40.) * step(0., q.y) * step(q.y, 16.) + step(0., q.x) * step(q.x, 44.) * step(16., q.y) * step(q.y, 36.); vA = (.1 + .16 * iS.w) * step(iS.w, uRain * 1.25) * (1. - min(1., inn)) * smoothstep(5., 13., distance(cameraPosition, p));
        vec3 r = vec3(viewMatrix[0][0], 0., viewMatrix[2][0]); p += normalize(r) * position.x * .006 * (1. + uBox.w * .05) + vec3(.06, 1., .02) * position.y * .75; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragmentShader:
        'precision highp float; varying float vA; uniform vec3 uHorizon; void main(){ if (vA < .01) discard; gl_FragColor = vec4(uHorizon * 1.4 + .16, vA); }'
    }));
    this.rain = new THREE.Mesh(g, m);
    this.rain.frustumCulled = false;
    this.rain.renderOrder = 22;
    this.scene.add(this.rain);
  }
  rainStep() {
    const r = this.world.rain,
      c = this.cam;
    this.rain.visible = r > 0.05 && !this.calm;
    this.rain.geometry.instanceCount = this.T.rain;
    this.rainMat.uniforms.uRain.value = r;
    this.rainMat.uniforms.uBox.value.set(c.x, c.z, clamp(c.dist * 1.7, 22, 70), c.dist);
  }

  // ── Bauvorschau und Auswahl ────────────────────────────────────────────────
  drawGhost() {
    const g = this.ghost,
      M = this.marks,
      S = this.sim;
    for (const n in this.G) this.G[n].begin();
    M.begin();
    this.grid.begin();
    if (this.building) this.grid.add(13, 18, 64, 40, this.cam.x, this.cam.z, clamp(this.cam.dist * 0.9, 9, 40), 1);
    const good = [0.35, 0.95, 0.6],
      bad = [1, 0.28, 0.2],
      put = (t, x, z, d, ok, l = 1, w = 0) => {
        const n = defOf(t).size,
          base = ok ? good : bad,
          c = w ? [base[0] + (1.5 - base[0]) * w, base[1] + (1.25 - base[1]) * w * ok, base[2] + (0.5 - base[2]) * w * ok] : base,
          name = t === 'band' ? 'band' : t;
        this.ghostBatch(name).add(x + n / 2, 0.04 + Math.sin(this.t * 4) * 0.015, z + n / 2, -d * H + (t === 'rampe' ? PI : 0), 0, l, 0, 0, ...c, 0.62);
        M.add(x + n / 2, z + n / 2, n, n, ...c, 0.4);
      };
    if (g?.kind === 'build') {
      put(g.t, g.x, g.z, g.d, g.ok, g.l || 1);
      if (g.t === 'arm' || g.t === 'weiche') {
        const c = g.ok ? good : bad;
        M.add(g.x + 0.5 + DX[g.d], g.z + 0.5 + DZ[g.d], 0.8, 0.8, ...c, 0.5);
        if (g.t === 'arm') M.add(g.x + 0.5 - DX[g.d], g.z + 0.5 - DZ[g.d], 0.8, 0.8, 1, 0.75, 0.3, 0.5);
      }
    }
    // Eine Lichtwelle läuft in Bandrichtung über die Vorschau
    if (g?.kind === 'belt') g.plan.list.forEach((o, i) => put(o.t, o.x, o.z, o.d, g.ok, 1, Math.max(0, Math.sin(i * 1.25 - this.t * 9)) ** 2));
    if (g?.kind === 'pipe')
      for (const o of g.plan.list) {
        const c = g.ok ? good : bad;
        this.ghostBatch('rohr_mitte').add(o.x + 0.5, 0.03, o.z + 0.5, 0, 0, 1, 0, 0, ...c, 0.7);
        M.add(o.x + 0.5, o.z + 0.5, 1, 1, ...c, 0.4);
      }
    if (g?.kind === 'erase') for (const [x, z] of g.cells) M.add(x + 0.5, z + 0.5, 1, 1, ...bad, 0.55);
    if (g?.kind === 'area') M.add((g.x0 + g.x1 + 1) / 2, (g.z0 + g.z1 + 1) / 2, Math.abs(g.x1 - g.x0) + 1, Math.abs(g.z1 - g.z0) + 1, 0.95, 0.75, 0.3, 0.4);
    if (g?.kind === 'layout') {
      for (const p of g.plan.list) put(p.t, p.x, p.z, p.d, p.ok);
      for (const o of g.plan.pipes.list) M.add(o.x + 0.5, o.z + 0.5, 1, 1, ...good, 0.35);
      M.add(g.x + g.plan.w / 2, g.z + g.plan.h / 2, g.plan.w, g.plan.h, 0.95, 0.8, 0.4, 0.12);
    }
    if (g?.finger) M.add(g.finger[0] + 0.5, g.finger[1] + 0.5, 1.3, 1.3, 1, 0.9, 0.6, 10);
    const b = this.sel && S.get(this.sel);
    if (b) {
      const n = b.size + 0.5 + Math.sin(this.t * 4) * 0.06;
      M.add(b.x + b.size / 2, b.z + b.size / 2, n, n, 1, 0.78, 0.34, 10);
      if (b.t === 'arm') {
        M.add(b.x + 0.5 + DX[b.d], b.z + 0.5 + DZ[b.d], 0.8, 0.8, ...good, 0.5);
        M.add(b.x + 0.5 - DX[b.d], b.z + 0.5 - DZ[b.d], 0.8, 0.8, 1, 0.75, 0.3, 0.5);
      }
    }
    if (this.cursor) M.add(this.cursor[0] + 0.5, this.cursor[1] + 0.5, 1.1, 1.1, 1, 0.95, 0.8, 10);
    for (const q of this.flash || []) M.add(q[0], q[1], q[2], q[2], 1, 0.8, 0.35, 0.35 + 0.3 * Math.sin(this.t * 6));
    for (const n in this.G) this.G[n].end();
    M.end();
    this.grid.end();
  }

  // ── Bild ───────────────────────────────────────────────────────────────────
  render() {
    const r = this.renderer,
      T = this.T;
    r.info.reset();
    if (T.shadows && (this.shadowT = (this.shadowT || 0) + 1) % 2 === 1) {
      const c = this.sunCam,
        R = clamp(this.cam.dist * 0.95, 9, 46),
        d = uniforms.uSunDir.value,
        step = ((R * 2) / 2048) * 8,
        tx = Math.round(this.cam.x / step) * step,
        tz = Math.round(this.cam.z / step) * step;
      c.left = c.bottom = -R;
      c.right = c.top = R;
      c.position.set(tx + d.x * 70, d.y * 70, tz + d.z * 70);
      c.up.set(0, 0, -1);
      c.lookAt(tx, 0, tz);
      c.updateProjectionMatrix();
      c.updateMatrixWorld();
      uniforms.uShadowMat.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
      const keep = uniforms.uShadow.value;
      uniforms.uShadow.value = null;
      this.scene.overrideMaterial = depthMaterial;
      r.setRenderTarget(this.shadowRT);
      r.clear();
      r.render(this.scene, c);
      this.scene.overrideMaterial = null;
      uniforms.uShadow.value = keep;
    }
    const p = this.post;
    r.setRenderTarget(p ? p.main : null);
    r.clear();
    r.render(this.scene, this.camera);
    this.stats = { calls: r.info.render.calls, tris: r.info.render.triangles };
    if (!p) return;
    const pass = (m, to, t, x, y) => {
        m.uniforms.t.value = t;
        if (m.uniforms.p) m.uniforms.p.value.set(x, y);
        p.quad.material = m;
        r.setRenderTarget(to);
        r.render(p.scene, p.cam);
      },
      W = p.main.width,
      Hh = p.main.height;
    pass(p.bright, p.a, p.main.texture, 1 / W, 1 / Hh);
    pass(p.blur, p.b, p.a.texture, 1 / p.a.width, 0);
    pass(p.blur, p.a, p.b.texture, 0, 1 / p.a.height);
    pass(p.blur, p.c, p.a.texture, 1.5 / p.c.width, 0);
    pass(p.blur, p.d, p.c.texture, 0, 1.5 / p.c.height);
    pass(p.blur, p.c, p.d.texture, 2.5 / p.c.width, 0);
    pass(p.blur, p.d, p.c.texture, 0, 2.5 / p.c.height);
    p.out.uniforms.g1.value = p.a.texture;
    p.out.uniforms.g2.value = p.d.texture;
    pass(p.out, null, p.main.texture);
  }
  // Kleines Bild eines Modells für die Oberfläche
  portraitOf(name, lvl = 1) {
    const r = this.renderer,
      N = 192,
      u = uniforms,
      t = (this.thumbs ||= (() => {
        const rt = new THREE.WebGLRenderTarget(N, N, { samples: 4 }),
          cam = new THREE.PerspectiveCamera(24, 1, 0.5, 60),
          c = document.createElement('canvas');
        c.width = c.height = N;
        return { rt, cam, c, px: new Uint8Array(N * N * 4), mat: material('solid', {}, { THUMB: 1 }), sc: new THREE.Scene() };
      })());
    const geo = model(name);
    geo.computeBoundingBox();
    const h = name === 'dock' ? 4.2 : name === 'foerderturm' ? 5 : HEIGHT[name] || (name.startsWith('helfer') ? 0.62 : geo.boundingBox.max.y),
      w = name.startsWith('helfer') ? 0.66 : defOf(name)?.size || 1.6,
      R = Math.max(h * 0.62, w * 0.86),
      X = -230,
      Z = -230;
    const b = new Batch(geo, t.mat, 1);
    b.add(X, 0, Z, name === 'arm' ? 0.9 : 0.15, name === 'arm' ? 0.25 : 0.3, lvl, 0.8, name === 'dock' ? 1 : 0.7);
    b.end();
    t.sc.clear();
    t.sc.add(b.mesh);
    const keep = {
      sky: u.uSky.value.clone(),
      hor: u.uHorizon.value.clone(),
      gnd: u.uGround.value.clone(),
      sun: u.uSunCol.value.clone(),
      dir: u.uSunDir.value.clone(),
      fog: u.uFogRange.value.clone(),
      lamp: u.uLamp.value,
      ex: u.uExposure.value,
      night: u.uNight.value
    };
    u.uSky.value.setRGB(0.42, 0.62, 0.7);
    u.uHorizon.value.setRGB(0.75, 0.8, 0.72);
    u.uGround.value.setRGB(0.3, 0.2, 0.12);
    u.uSunCol.value.setRGB(1.5, 1.15, 0.75);
    u.uSunDir.value.set(-0.4, 0.75, 0.6).normalize();
    u.uFogRange.value.set(9000, 9999);
    u.uLamp.value = 0.6;
    u.uExposure.value = 1.1;
    u.uNight.value = 1;
    const D = (R / Math.tan((12 * PI) / 180)) * 1.02;
    t.cam.position.set(X + D * 0.42, h * 0.42 + D * 0.52, Z + D * 0.76);
    t.cam.lookAt(X, h * 0.42, Z);
    t.cam.updateMatrixWorld();
    const sh = u.uShadowOn.value;
    u.uShadowOn.value = 0;
    r.setRenderTarget(t.rt);
    r.setClearColor(0, 0);
    r.clear();
    r.render(t.sc, t.cam);
    r.readRenderTargetPixels(t.rt, 0, 0, N, N, t.px);
    r.setRenderTarget(null);
    u.uShadowOn.value = sh;
    u.uSky.value.copy(keep.sky);
    u.uHorizon.value.copy(keep.hor);
    u.uGround.value.copy(keep.gnd);
    u.uSunCol.value.copy(keep.sun);
    u.uSunDir.value.copy(keep.dir);
    u.uFogRange.value.copy(keep.fog);
    u.uLamp.value = keep.lamp;
    u.uExposure.value = keep.ex;
    u.uNight.value = keep.night;
    const g = t.c.getContext('2d'),
      im = g.createImageData(N, N);
    for (let y = 0; y < N; y++) im.data.set(t.px.subarray((N - 1 - y) * N * 4, (N - y) * N * 4), y * N * 4);
    g.putImageData(im, 0, 0);
    return t.c.toDataURL('image/png');
  }
  // Automatische Stufe: misst die Bildzeit und passt an
  measure(ms) {
    if (!this.auto) return;
    const f = this.frames;
    f.push(ms);
    if (f.length < 90) return;
    const s = f.slice().sort((a, b) => a - b),
      med = s[45],
      bad = s[78];
    f.length = 0;
    const i = LADDER.indexOf(this.tier);
    // Manche Handys begrenzen im Stromsparmodus fest auf 30 Bilder. Weniger Grafik hilft dort nicht: nach drei Versuchen ohne Wirkung zurück
    const flat = med > 31.5 && med < 35 && s[9] > 29.5 && s[80] < 38;
    if (this.capped && med < 38) return;
    this.capped = false;
    this.flat = flat ? { tier: this.flat?.tier || this.tier, n: (this.flat?.n || 0) + 1 } : null;
    if (this.flat?.n > 3) {
      this.capped = true;
      this.scale = 1;
      this.setTier(this.flat.tier);
      this.flat = null;
      return;
    }
    if (med > 24 || bad > 38) {
      this.calmFor = 0;
      if ((this.scale || 1) > 0.8) {
        this.scale = 0.75;
        this.resize(true);
      } else if (i > 1) {
        this.scale = 1;
        this.up = 99;
        this.setTier(LADDER[i - 1]);
      } else if (this.scale > 0.6) {
        this.scale = 0.55;
        this.resize(true);
      }
    } else if (med < 13 && bad < 19) {
      if ((this.calmFor = (this.calmFor || 0) + 1) > 5 && this.up < 1 && i < 3) {
        this.up++;
        this.scale = 1;
        this.calmFor = 0;
        this.setTier(LADDER[i + 1]);
      } else if ((this.scale || 1) < 1 && this.calmFor > 3) {
        this.scale = 1;
        this.calmFor = 0;
        this.resize(true);
      }
    }
  }
}
