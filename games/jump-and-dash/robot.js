// ── Der kleine Roboter ────────────────────────────────────────────────────────
// Runder Kopf mit Visier, Rucksack mit Turbine, große Stiefel. Zum Rollen klappt er sich zur Kugel zusammen.
// Vorn ist -z. Alle Bewegungen sind gerechnet, es gibt keine gespeicherten Animationen.
import { THREE, M } from './gl.js';
import { Kit, Glow } from './kit.js';

const SHELL = '#f3ece0', ORANGE = '#ff6a1f', DARK = '#23272d', STEEL = '#7d8790', EYE = '#7ff3ff', FIRE = '#ff9a3c';
const g = o => new THREE.Group().add(...o);
const part = fn => { const k = new Kit(1500); fn(k); return k.mesh(); };

const head = k => {
  k.set(SHELL, { g: .72 }).rbox(0, .3, 0, .94, .68, .74, .25, 5);
  k.set(ORANGE, { g: .7 }).rbox(0, .655, .03, .3, .07, .56, .035, 3);
  k.set('#0c1116', { g: 1 }).rbox(0, .28, -.3, .76, .44, .2, .1, 4);
  k.set(DARK, { g: .6 }).cyl(0, -.05, 0, .19, .14, 'y', 14);
  for (const s of [-1, 1]) { k.set(ORANGE, { g: .7 }).cyl(s * .5, .29, .02, .19, .12, 'x', 18, .19); k.set(DARK, { g: .8 }).cyl(s * .565, .29, .02, .12, .04, 'x', 16); k.set(FIRE, { e: .3 }).cyl(s * .585, .29, .02, .05, .03, 'x', 12); }
  k.set(STEEL, { g: .8 }).beam([.24, .6, .12], [.34, .98, .2], .022, 6); k.set(FIRE, { e: .75, p: .6 }).ball(.345, 1.02, .21, .065, 10);
  k.set(DARK, { g: .5 }); for (const y of [.2, .28, .36]) k.rbox(0, y, .37, .36, .035, .03, .012, 1);
};
const torso = k => {
  k.set(SHELL, { g: .72 }).rbox(0, .28, 0, .68, .52, .5, .19, 5);
  k.set(DARK, { g: .55 }).rbox(0, .02, 0, .5, .16, .4, .07, 3);
  k.set(ORANGE, { g: .7 }).rbox(0, .32, -.22, .34, .2, .1, .045, 3); k.set(EYE, { e: .35, p: .7 }).rbox(0, .32, -.275, .2, .06, .02, .01, 1);
  // Rucksack mit Turbine: das sieht man beim Spielen fast immer
  k.set(DARK, { g: .6 }).rbox(0, .3, .32, .56, .48, .26, .1, 4);
  k.set(ORANGE, { g: .75 }).ring(0, .32, .455, .165, .035, 28, 8); k.set(FIRE, { e: .8, p: .75 }).cyl(0, .32, .448, .125, .03, 'z', 22);
  k.set(STEEL, { g: .85 }); for (const s of [-1, 1]) { k.cyl(s * .2, .04, .37, .085, .16, 'y', 14, .06); k.set(FIRE, { e: .55 }).cyl(s * .2, -.045, .37, .06, .02, 'y', 12); k.set(STEEL, { g: .85 }); }
};
const arm = k => { k.set(STEEL, { g: .8 }).ball(0, 0, 0, .12, 12); k.set(DARK, { g: .5 }).capsule(0, -.15, 0, .065, .16); };
const fore = k => { k.set(SHELL, { g: .72 }).capsule(0, -.13, 0, .115, .12, 'y', 14); k.set(ORANGE, { g: .7 }).cyl(0, -.24, 0, .12, .05, 'y', 14); k.set(DARK, { g: .6 }).ball(0, -.31, 0, .125, 12); };
const thigh = k => { k.set(STEEL, { g: .8 }).ball(0, 0, 0, .12, 12); k.set(DARK, { g: .5 }).capsule(0, -.13, 0, .08, .16); };
const shin = k => { k.set(SHELL, { g: .72 }).cyl(0, -.09, 0, .125, .2, 'y', 14, .1); k.set(ORANGE, { g: .72 }).rbox(0, -.24, -.06, .28, .2, .44, .09, 4); k.set(DARK, { g: .3 }).rbox(0, -.33, -.06, .3, .06, .47, .03, 2); k.set(FIRE, { e: .35 }).rbox(0, -.24, .165, .12, .06, .02, .01, 1); };
const ball = k => {
  k.set(SHELL, { g: .75 }).ball(0, 0, 0, .56, 26);
  k.set(ORANGE, { g: .75 }).push().turn('y', Math.PI / 2).ring(0, 0, 0, .545, [.06, .3], 36, 0, 0, Math.PI * 2, true).pop();
  k.set(FIRE, { e: .8 }).push().turn('y', Math.PI / 2).ring(0, 0, 0, .57, .028, 36, 6).pop();
  for (const s of [-1, 1]) { k.set(DARK, { g: .8 }).cyl(s * .52, 0, 0, .26, .1, 'x', 20, .2); k.set(EYE, { e: .7 }).ring(s * .56, 0, 0, .15, .02, 20, 6); k.set(ORANGE, { g: .7 }); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; k.rbox(s * .4, Math.cos(a) * .42, Math.sin(a) * .42, .1, .08, .08, .03, 2); } }
};

// Ein Stück für die Fließbänder und das Spalier: gleiche Teile, starre Haltung, Augen gehen per "tint" an
export function dollGeometry() { // davon stehen über hundert herum, darum nur gut 1000 Dreiecke
  const k = new Kit(2000), R = (x, y, z, w, h, d, r) => k.rbox(x, y, z, w, h, d, r, 1);
  k.set(SHELL, { g: .72 }); R(0, 1.54, 0, .94, .68, .74, .2); R(0, .9, 0, .68, .52, .5, .15); k.set('#0c1116', { g: 1 }); R(0, 1.52, -.3, .76, .44, .2, .08); k.set(EYE, { e: 1 }); for (const s of [-1, 1]) k.box(s * .17, 1.53, -.405, .12, .2, .03, 'b');
  for (const s of [-1, 1]) { k.set(ORANGE, { g: .7 }).cyl(s * .5, 1.53, .02, .19, .14, 'x', 8); R(s * .19, .1, -.06, .28, .2, .44, .07); k.set(DARK, { g: .5 }).box(s * .19, .42, 0, .15, .46, .15, 'tu'); k.set(SHELL, { g: .72 }).box(s * .46, .82, 0, .19, .46, .19); }
  k.set(ORANGE, { g: .7 }).box(0, .94, -.25, .32, .18, .05, 'b'); k.set(DARK, { g: .6 }).box(0, .92, .32, .54, .46, .2);
  return k.geometry();
}

export class Robot {
  constructor() {
    this.root = new THREE.Group(); this.root.matrixAutoUpdate = false;
    this.body = new THREE.Group(); this.root.add(this.body);
    this.head = g([part(head)]); this.eye = [-1, 1].map(s => { const m = part(k => k.set(EYE, { e: 1 }).capsule(0, 0, 0, .062, .09, 'y', 12)); m.position.set(s * .17, .29, -.405); this.head.add(m); return m; });
    this.torso = g([part(torso)]); this.torso.position.y = .62; this.head.position.y = .62; this.torso.add(this.head);
    this.arms = [-1, 1].map(s => { const a = g([part(arm)]), f = g([part(fore)]); a.position.set(s * .42, .42, 0); f.position.y = -.26; a.add(f); a.fore = f; a.s = s; this.torso.add(a); return a; });
    this.legs = [-1, 1].map(s => { const a = g([part(thigh)]), f = g([part(shin)]); a.position.set(s * .19, .6, 0); f.position.y = -.24; a.add(f); a.fore = f; a.s = s; this.body.add(a); return a; });
    this.body.add(this.torso);
    this.ball = g([part(ball)]); this.root.add(this.ball);
    // Schatten und Düsenfeuer
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.7).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, uniforms: { k: { value: 1 } }, vertexShader: 'varying vec2 v; void main(){ v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 v; uniform float k; void main(){ gl_FragColor = vec4(0., 0., 0., smoothstep(1., .1, length(v)) * .72 * k); }' }));
    sh.position.y = .02; this.shadow = sh; this.root.add(sh);
    this.jets = [-1, 1].map(s => { const f = new Glow(), a = .13; f.band([0, 0, 0], [0, -.9, .25], [a, 0, 0], [.02, 0, 0], FIRE, 1, 0).band([0, 0, 0], [0, -.9, .25], [0, 0, a], [0, 0, .02], FIRE, 1, 0); const m = new THREE.Mesh(f.finish(), M.glow); m.position.set(s * .2, -.05, .37); this.torso.add(m); return m; });
    this.roll = 0; this.spin = 0; this.flip = 0; this.phase = 0; this.lean = 0; this.blink = 2; this.land = 0; this.air = 0; this.pose = 0; this.on = 1;
  }
  // st: { run 0…1, y Höhe über der Bahn, rolling, vy, side Seitentempo, wave 0…1, on 0…1, sleep }
  update(dt, st) {
    const ease = (a, b, k) => a + (b - a) * (1 - Math.exp(-k * dt)), sin = Math.sin, cos = Math.cos, jump = st.y > .02;
    this.roll = ease(this.roll, st.rolling ? 1 : 0, st.rolling ? 38 : 22); this.lean = ease(this.lean, st.side, 16); this.air = ease(this.air, jump ? 1 : 0, 20);
    if (!jump && this.was) this.land = 1; this.was = jump; this.land *= Math.exp(-9 * dt); this.on = ease(this.on, st.on ?? 1, 10);
    const r = this.roll, run = st.run, p = st.phase * Math.PI * 2, a = this.air, w = st.wave || 0, br = sin(st.time * 2.2) * .5 + .5;
    this.body.visible = r < .85; this.ball.visible = r > .15; const kb = 1 - r * .55; this.body.scale.set(kb, kb, kb);
    if (st.rolling) this.spin -= dt * 24; const kr = .55 + r * .45; this.ball.scale.set(kr, kr, kr); this.ball.rotation.set(this.spin, 0, -this.lean * .25); this.ball.position.y = .57 + st.y;
    // Salto bei jedem zweiten Sprung
    const f = st.flip || 0; this.body.position.set(0, st.y + f * 0, 0);
    this.body.rotation.set(0, 0, 0); this.body.position.y += -.12 * this.land;
    this.torso.position.y = .62 + (1 - a) * run * Math.abs(cos(p)) * .1 - (1 - run) * .02 * br - this.land * .1;
    const o = Math.PI * 2 * f; if (f) { this.body.rotation.x = -o; this.body.position.y = st.y + .85 - .85 * cos(o); this.body.position.z = -.85 * sin(o); }
    this.torso.rotation.set(-.34 * run * (1 - a) - .12 * a, sin(p) * .13 * run * (1 - a) + this.lean * -.25, this.lean * -.34);
    this.head.rotation.set(.22 * run - (st.vy || 0) * .025 * a + (st.nod || 0), this.lean * -.3 + (1 - run) * sin(st.time * .9) * .22 * (st.on ?? 1), this.lean * .15 + sin(p * 2) * .025 * run);
    for (const m of this.arms) {
      const q = p + (m.s > 0 ? Math.PI : 0), up = w && m.s > 0 ? w : 0;
      m.rotation.x = (sin(q) * 1.25 * run) * (1 - a) + a * -2.3 + (1 - run) * (1 - a) * .06; m.rotation.z = m.s * (.2 + a * .5 + .12 * run) + up * (2.35 + sin(st.time * 11) * .32); m.fore.rotation.x = (1.5 * run) * (1 - a) + .5 * a + .15; m.fore.rotation.z = up * (.35 + sin(st.time * 11 + .8) * .3);
      if (up) { m.rotation.x *= 1 - up; m.fore.rotation.x *= 1 - up; }
    }
    for (const m of this.legs) { const q = p + (m.s > 0 ? 0 : Math.PI); m.rotation.x = (sin(q) * 1.15 * run + .1 * run) * (1 - a) + a * (m.s > 0 ? 1.15 : -.35); m.fore.rotation.x = -(.35 + Math.max(0, -cos(q)) * 1.35) * run * (1 - a) - a * (m.s > 0 ? 1.5 : .8); m.position.y = .6 - this.land * .08; }
    this.blink -= dt; if (this.blink < -.12) this.blink = 1.5 + Math.random() * 3; const e = (this.blink < 0 ? .12 : 1) * (.04 + .96 * this.on), happy = st.happy ? .62 : 1;
    for (const m of this.eye) { m.scale.set(1.05, e * happy, 1); m.visible = this.on > .05; }
    this.jets.forEach(j => { const s = (run * .75 + a * .9) * (.8 + .35 * sin(st.time * 60 + j.position.x * 9)); j.scale.set(1, Math.max(.001, s), 1); j.visible = this.on > .5; });
    this.shadow.material.uniforms.k.value = Math.max(.15, 1 - st.y * .32) * (st.shadow ?? 1); const q = 1 + st.y * .15; this.shadow.scale.set(q, 1, q);
  }
}
