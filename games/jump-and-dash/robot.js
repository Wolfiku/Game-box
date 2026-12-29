// ── Der kleine Roboter ────────────────────────────────────────────────────────
// Runder Kopf mit Visier, Rucksack mit Turbine, große Stiefel. Zum Rollen klappt er sich zur Kugel zusammen.
// Vorn ist -z. Alle Bewegungen sind gerechnet, es gibt keine gespeicherten Animationen.
import { THREE, M } from './gl.js';
import { Kit, Glow } from './kit.js';
import { clamp } from './path.js';

const SHELL = '#e8dfd0', ORANGE = '#ff661a', DARK = '#262b32', STEEL = '#7d8790', EYE = '#7ff3ff', FIRE = '#ff9a3c';
const g = o => new THREE.Group().add(...o);
const part = fn => { const k = new Kit(1500); fn(k); const m = k.mesh(); m.material = M.frei; m.renderOrder = 2; return m; };

const PI = Math.PI, SEAM = '#4a4744';
// Scheibe mit Stufen, Achse nach außen (s = Seite) oder nach hinten
const disc = (k, x, y, z, s, prof, n = 22) => k.push().move(x, y, z).turn('z', -s * PI / 2).lathe(prof, n).pop();
const rear = (k, x, y, z, prof, n = 26) => k.push().move(x, y, z).turn('x', PI / 2).lathe(prof, n).pop();

const head = k => {
  // Helm aus zwei Schalen mit Fuge
  k.set(SHELL, { g: .66 }).hull(0, 0, 0, [[0, 0, -.045], [.24, .19, -.04], [.36, .29, -.005], [.435, .345, .08], [.468, .372, .19], [.474, .378, .3], [.466, .372, .4], [.448, .358, .452], [.438, .35, .455, 0, SEAM], [.438, .35, .468], [.445, .355, .471, 0, SHELL], [.405, .325, .53], [.33, .266, .59], [.2, .166, .632], [0, 0, .645]], 3.3, 36);
  // Kamm
  k.set(ORANGE, { g: .7 }).rbox(0, .615, .02, .17, .1, .52, .045, 4); k.set(DARK, { g: .5 }); for (const z of [-.1, 0, .1]) k.rbox(0, .664, .03 + z, .1, .012, .035, .006, 1);
  // Visier: Rahmen, gewölbtes Glas
  k.push().move(0, .265, -.3).turn('x', -PI / 2); k.set(DARK, { g: .55 }).hull(0, 0, 0, [[.4, .222, 0], [.4, .222, .068], [.385, .207, .088], [.355, .178, .09]], 4, 36); k.set(ORANGE, { g: .7 }).hull(0, 0, 0, [[.405, .227, .02], [.405, .227, .034]], 4, 36);
  k.set('#070b10', { g: 1 }).hull(0, 0, 0, [[.357, .18, .078], [.33, .158, .094], [.24, .11, .104], [0, 0, .108]], 3.6, 36); k.pop();
  // Ohren
  for (const s of [-1, 1]) {
    k.set(DARK, { g: .55 }); disc(k, s * .44, .28, .02, s, [[.2, 0], [.2, .045], [.18, .055]], 28); k.set(ORANGE, { g: .72 }); disc(k, s * .44, .28, .02, s, [[.185, .05], [.185, .1], [.165, .122], [.13, .122], [.12, .1]], 28);
    k.set('#14181d', { g: .7 }); disc(k, s * .44, .28, .02, s, [[.122, .1], [0, .096]], 24); k.set(STEEL, { g: .85 }); disc(k, s * .44, .28, .02, s, [[.062, .09], [.055, .124], [0, .13]], 18); for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; k.box(s * .54, .28 + Math.cos(a) * .092, .02 + Math.sin(a) * .092, .02, .02, .02); }
    k.set(EYE, { e: .3 }).push().move(s * .546, .28, .02).turn('y', PI / 2).ring(0, 0, 0, .072, .008, 22, 6).pop();
  }
  // Antenne: Sockel, Feder, Stab, Leuchte im Ring
  k.push().move(.31, .55, .13).turn('z', -.22).turn('x', .14); k.set(DARK, { g: .6 }).cyl(0, .02, 0, .05, .07, 'y', 16, .036); k.set(STEEL, { g: .85 }); for (const y of [.068, .088, .108]) k.cyl(0, y, 0, .026, .011, 'y', 12); k.cyl(0, .2, 0, .011, .2, 'y', 8); k.set(ORANGE, { g: .7 }).cyl(0, .3, 0, .036, .022, 'y', 16); k.set(FIRE, { e: .45, p: .6 }).ball(0, .342, 0, .044, 14); k.pop();
  // Hinterkopf: Klappe mit Lamellen und zwei Rücklichtern
  k.push().move(0, .24, .3).turn('x', PI / 2); k.set(DARK, { g: .5 }).hull(0, 0, 0, [[.265, .13, 0], [.265, .13, .083], [.252, .118, .094], [.23, .098, .088], [0, 0, .088]], 4, 30); k.pop();
  k.set(STEEL, { g: .75 }); for (const y of [.185, .225, .265, .305]) k.push().move(0, y - .005, .396).turn('x', .5).rbox(0, 0, 0, .25, .008, .03, .004, 1).pop();
  for (const s of [-1, 1]) k.set(FIRE, { e: .42 }).rbox(s * .185, .245, .392, .028, .11, .02, .01, 2);
};
const torso = k => {
  // Hals und Taille aus Faltenbalg
  const folds = (y, n, h, r, q) => { const p = []; for (let i = 0; i <= n * 2; i++) p.push([i % 2 ? r : q, i * h]); k.push().move(0, y, 0).lathe(p, 20, false).pop(); };
  k.set('#2c3036', { g: .4 }); folds(.52, 3, .02, .15, .12); folds(-.075, 4, .019, .215, .175);
  k.set(STEEL, { g: .8 }).push().move(0, .525, 0).lathe([[.21, 0], [.205, .025], [.165, .032]], 28).pop();
  k.set(SHELL, { g: .66 }).hull(0, 0, 0, [[0, 0, .045], [.2, .15, .05], [.27, .2, .075], [.305, .225, .13], [.318, .234, .172], [.308, .226, .175, 0, SEAM], [.308, .226, .187], [.32, .236, .19, 0, SHELL], [.338, .248, .28], [.338, .246, .37], [.315, .23, .45], [.25, .19, .515], [.16, .13, .535], [0, 0, .54]], 3, 34);
  // Brustplatte mit Anzeige
  k.push().move(0, .335, -.215).turn('x', -PI / 2); k.set(ORANGE, { g: .7 }).hull(0, 0, 0, [[.175, .1, 0], [.17, .096, .034], [.155, .082, .046], [.125, .055, .046]], 4, 26); k.set('#0b1015', { g: .9 }).hull(0, 0, 0, [[.127, .057, .04], [0, 0, .04]], 4, 22); k.pop();
  k.set(EYE, { e: .32, p: .7 }); for (const x of [-.06, -.02, .02, .06]) k.rbox(x, .335, -.258, .024, .05, .012, .005, 1); k.set(STEEL, { g: .8 }); for (const s of [-1, 1]) k.cyl(s * .235, .4, -.2, .02, .06, 'z', 10);
  // Becken
  k.set(DARK, { g: .5 }).hull(0, 0, 0, [[0, 0, -.13], [.13, .1, -.125], [.2, .15, -.09], [.205, .155, -.055], [.17, .13, -.045]], 3.4, 26); k.set(ORANGE, { g: .7 }).rbox(0, -.085, -.145, .13, .045, .04, .015, 2);
  // Rucksack: Gehäuse, Klammern, Turbine (die Schaufeln drehen sich extra)
  k.set(DARK, { g: .5 }).hull(0, 0, .32, [[0, 0, .055], [.2, .09, .06], [.255, .118, .1], [.268, .126, .2], [.268, .126, .42], [.25, .115, .5], [.19, .085, .535], [0, 0, .54]], 4.2, 30);
  k.set(SHELL, { g: .66 }); for (const s of [-1, 1]) { k.rbox(s * .25, .3, .33, .055, .34, .17, .026, 3); k.set(ORANGE, { g: .7 }).rbox(s * .272, .3, .33, .022, .16, .07, .01, 2); k.set(SHELL, { g: .66 }); }
  k.set(STEEL, { g: .8 }).rbox(0, .535, .33, .2, .03, .05, .014, 2);
  k.set(ORANGE, { g: .75 }); rear(k, 0, .31, .43, [[.205, 0], [.205, .035], [.19, .055], [.165, .058], [.15, .03], [.148, 0]], 34); k.set('#0d1013', { g: .4 }); rear(k, 0, .31, .43, [[.15, .004], [0, .002]], 26); k.set(FIRE, { e: .62, p: .75 }).ring(0, .31, .44, .128, .012, 30, 8);
  for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * 2 * PI; k.set('#8c3408', { g: .6 }).cyl(Math.cos(a) * .178, .31 + Math.sin(a) * .178, .488, .009, .008, 'z', 8); }
  // Düsen und Schläuche
  for (const s of [-1, 1]) { k.set(STEEL, { g: .85 }).push().move(s * .165, -.045, .37).lathe([[.088, 0], [.092, .012], [.07, .07], [.05, .1], [.062, .13], [.062, .16]], 20).pop(); k.set(FIRE, { e: .5 }).cyl(s * .165, -.03, .37, .066, .006, 'y', 18); k.set('#3a4047', { g: .45 }).pipe([[s * .17, .5, .33], [s * .2, .575, .24], [s * .17, .56, .12]], .022, 10); }
};
const fan = k => { k.set(STEEL, { g: .85 }); for (let i = 0; i < 7; i++) k.push().turn('z', i / 7 * 2 * PI).move(0, .075, 0).turn('y', .7).rbox(0, 0, 0, .052, .115, .01, .005, 1).pop(); k.set(ORANGE, { g: .75 }); rear(k, 0, 0, -.01, [[.042, 0], [.036, .03], [0, .05]], 18); };
const arm = k => {
  k.set('#3a4047', { g: .55 }).ball(0, 0, 0, .1, 18); k.set(SHELL, { g: .66 }).ball(0, .012, 0, .128, 22, 1, -.15, PI / 2); k.set(STEEL, { g: .85 }).cyl(0, -.13, 0, .04, .2, 'y', 14); k.set(DARK, { g: .5 }).cyl(0, -.115, 0, .06, .07, 'y', 16, .056); k.set(ORANGE, { g: .7 }).cyl(0, -.155, 0, .062, .014, 'y', 16);
};
const fore = k => {
  k.set(DARK, { g: .55 }).cyl(0, 0, 0, .062, .135, 'x', 18); k.set(ORANGE, { g: .7 }); for (const s of [-1, 1]) k.cyl(s * .068, 0, 0, .042, .012, 'x', 16);
  k.set(SHELL, { g: .66 }).hull(0, 0, 0, [[0, 0, -.265], [.08, .08, -.262], [.104, .1, -.245], [.112, .108, -.205], [.1, .097, -.2, 0, ORANGE], [.1, .097, -.18], [.111, .107, -.176, 0, SHELL], [.105, .102, -.11], [.08, .08, -.045], [.055, .055, -.02], [0, 0, -.018]], 2.5, 24);
  // Hand: drei Finger und Daumen, leicht gekrümmt
  k.set(DARK, { g: .55 }).cyl(0, -.275, 0, .05, .04, 'y', 16).rbox(0, -.318, 0, .1, .075, .15, .034, 3); for (const z of [-.05, 0, .05]) k.capsule(-.004, -.366, z, .023, .04, 'y', 10).capsule(-.012, -.402, z, .02, .02, 'y', 10); k.push().move(0, -.33, -.085).turn('x', -.6).capsule(0, 0, 0, .021, .045, 'y', 10).pop();
};
const thigh = k => {
  k.set('#3a4047', { g: .55 }).ball(0, 0, 0, .098, 18); k.set(STEEL, { g: .85 }).cyl(0, -.13, 0, .045, .22, 'y', 14); k.set(SHELL, { g: .66 }).hull(0, 0, -.012, [[.05, .05, -.19], [.086, .084, -.18], [.1, .096, -.12], [.094, .092, -.06], [.06, .06, -.03]], 2.6, 20); k.set(ORANGE, { g: .7 }); for (const s of [-1, 1]) k.cyl(s * .096, 0, 0, .05, .014, 'x', 16);
};
const shin = k => {
  k.set(DARK, { g: .55 }).cyl(0, 0, 0, .066, .14, 'x', 18); k.set(ORANGE, { g: .72 }).ball(0, 0, -.022, .072, 16); k.set(SHELL, { g: .66 }).hull(0, 0, 0, [[.07, .07, -.205], [.105, .108, -.2], [.112, .116, -.17], [.1, .104, -.11], [.078, .082, -.045], [.045, .045, -.035]], 2.7, 22);
};
// Stiefel: Profilsohle, orange Kappe, heller Schaft. Drehpunkt ist der Knöchel
const boot = k => {
  k.set(DARK, { g: .3 }).hull(0, 0, 0, [[0, 0, -.16, -.055], [.13, .225, -.158, -.055], [.148, .245, -.14, -.055], [.148, .245, -.108, -.055], [.14, .236, -.1, -.055], [0, 0, -.1, -.055]], 3.2, 28); for (const z of [-.24, -.16, -.08, 0, .08]) k.box(0, -.135, z, .302, .02, .03);
  k.set(ORANGE, { g: .7 }).hull(0, 0, 0, [[.135, .23, -.102, -.055], [.14, .234, -.07, -.055], [.13, .212, -.03, -.045], [.112, .16, .005, -.018], [.095, .115, .025, .005], [0, 0, .028, .005]], 3, 28);
  k.set(SHELL, { g: .66 }).hull(0, 0, 0, [[.105, .118, .005, .01], [.112, .122, .02, .01], [.108, .116, .05, .01], [.085, .09, .056, .01]], 2.8, 22); k.rbox(0, -.045, -.215, .16, .05, .09, .024, 3); k.set(FIRE, { e: .38 }).rbox(0, -.05, .172, .1, .035, .02, .009, 2);
};
const ball = k => {
  k.push().turn('z', PI / 2); // Achse quer: zwei Schalen, dazwischen der orange Laufring
  const R = .56, arc = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const w = a + (b - a) * i / n; return [Math.cos(w) * R, Math.sin(w) * R]; });
  k.set(SHELL, { g: .7 }).lathe(arc(.34, 1.12, 9), 40, false).lathe(arc(-1.12, -.34, 9), 40, false); k.set(SEAM, { g: .4 }).lathe([[R * .915, -R * .345], [R * .915, R * .345]], 40); k.set(ORANGE, { g: .72 }).lathe(arc(-.3, -.05, 3), 40, false).lathe(arc(.05, .3, 3), 40, false); k.set(FIRE, { e: .7 }).lathe([[R * .985, -.024], [R * .985, .024]], 40); k.pop();
  for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * PI; for (const s of [-1, 1]) k.set(DARK, { g: .3 }).group(0, 0, 0, () => k.turn('x', a).rbox(s * .1, .553, 0, .1, .02, .05, .008, 1)); }
  for (const s of [-1, 1]) { k.set(DARK, { g: .6 }); disc(k, s * .46, 0, 0, s, [[.27, 0], [.265, .05], [.2, .075], [.19, .05], [0, .045]], 28); k.set(EYE, { e: .55 }).push().move(s * .515, 0, 0).turn('y', PI / 2).ring(0, 0, 0, .135, .012, 26, 6).pop(); k.set(ORANGE, { g: .72 }); disc(k, s * .5, 0, 0, s, [[.08, 0], [.07, .045], [0, .055]], 18); }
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
    this.head = g([part(head)]); this.eye = [-1, 1].map(s => { const m = part(k => k.set(EYE, { e: .85 }).capsule(0, 0, 0, .056, .085, 'y', 16)); m.position.set(s * .155, .272, -.4); this.head.add(m); return m; });
    this.torso = g([part(torso)]); this.torso.position.y = .62; this.head.position.y = .62; this.torso.add(this.head);
    this.arms = [-1, 1].map(s => { const a = g([part(arm)]), f = g([part(fore)]); a.position.set(s * .42, .42, 0); f.position.y = -.26; a.add(f); a.fore = f; a.s = s; this.torso.add(a); return a; });
    this.legs = [-1, 1].map(s => { const a = g([part(thigh)]), f = g([part(shin)]); a.position.set(s * .19, .6, 0); f.position.y = -.24; a.add(f); a.fore = f; a.s = s; a.foot = part(boot); a.foot.position.y = -.2; f.add(a.foot); this.body.add(a); return a; });
    this.fan = part(fan); this.fan.position.set(0, .31, .452); this.torso.add(this.fan);
    this.body.add(this.torso);
    this.ball = g([part(ball)]); this.root.add(this.ball);
    // Schatten und Düsenfeuer
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.7).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, uniforms: { k: { value: 1 } }, vertexShader: 'varying vec2 v; void main(){ v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 v; uniform float k; void main(){ gl_FragColor = vec4(0., 0., 0., smoothstep(1., .1, length(v)) * .72 * k); }' }));
    sh.position.y = .02; this.shadow = sh; this.root.add(sh);
    this.jets = [-1, 1].map(s => { const f = new Glow(), a = .13; f.band([0, 0, 0], [0, -.9, .25], [a, 0, 0], [.02, 0, 0], FIRE, 1, 0).band([0, 0, 0], [0, -.9, .25], [0, 0, a], [0, 0, .02], FIRE, 1, 0); const m = new THREE.Mesh(f.finish(), M.glowFrei); m.position.set(s * .165, -.04, .37); this.torso.add(m); return m; });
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
    for (const m of this.legs) { const q = p + (m.s > 0 ? 0 : Math.PI); m.rotation.x = (sin(q) * 1.15 * run + .1 * run) * (1 - a) + a * (m.s > 0 ? 1.15 : -.35); m.fore.rotation.x = -(.35 + Math.max(0, -cos(q)) * 1.35) * run * (1 - a) - a * (m.s > 0 ? 1.5 : .8); m.position.y = .6 - this.land * .08; m.foot.rotation.x = clamp(-(m.rotation.x + m.fore.rotation.x) * .8 - .12 * run, -.75, .7) * (1 - a) + a * .45; }
    // Sitzen: Hüfte und Knie im rechten Winkel, Hände auf den Knien, Düsen aus
    const z = st.sit || 0; if (z > .001) { const m = (a, b) => a + (b - a) * z; this.body.position.y = m(this.body.position.y, .16); this.torso.rotation.x = m(this.torso.rotation.x, .06); this.head.rotation.x = m(this.head.rotation.x, 0); for (const l of this.legs) { l.rotation.x = m(l.rotation.x, 1.5); l.fore.rotation.x = m(l.fore.rotation.x, -1.42 + .10 * sin(st.time * 5 + l.s) * w); l.foot.rotation.x = m(l.foot.rotation.x, -.06); } for (const q of this.arms) if (!(w && q.s > 0)) { q.rotation.x = m(q.rotation.x, .72); q.rotation.z = m(q.rotation.z, q.s * .10); q.fore.rotation.x = m(q.fore.rotation.x, .62); } }
    // Duckt sich vor dem Abschuss, liegt dann gestreckt in der Luft: Arme nach vorn, Beine nach hinten
    const hk = st.hocke || 0; if (hk > .001) { this.body.position.y -= .27 * hk; this.torso.rotation.x -= .5 * hk; this.head.rotation.x += .42 * hk; for (const l of this.legs) { l.rotation.x += 1.25 * hk; l.fore.rotation.x -= 2.0 * hk; l.foot.rotation.x += .7 * hk; } for (const q of this.arms) { q.rotation.x -= .95 * hk; q.fore.rotation.x += .5 * hk; q.rotation.z += q.s * .16 * hk; } }
    const fl = st.flug || 0; if (fl > .001) { const m = (a, b) => a + (b - a) * fl; this.body.rotation.x = m(this.body.rotation.x, -1.4); this.body.position.y = m(this.body.position.y, st.y + .72); this.body.position.z = m(this.body.position.z, .62); this.torso.rotation.set(m(this.torso.rotation.x, 0), 0, sin(st.time * 7) * .06 * fl); this.head.rotation.x = m(this.head.rotation.x, .95); for (const l of this.legs) { l.rotation.x = m(l.rotation.x, -.12 + .12 * sin(st.time * 22 + l.s * 1.6)); l.fore.rotation.x = m(l.fore.rotation.x, -.16); l.foot.rotation.x = m(l.foot.rotation.x, -.6); } for (const q of this.arms) { q.rotation.x = m(q.rotation.x, 2.95); q.rotation.z = m(q.rotation.z, q.s * .12); q.fore.rotation.x = m(q.fore.rotation.x, .05); } }
    this.fan.rotation.z -= dt * (2 + 26 * run + 14 * a);
    this.blink -= dt; if (this.blink < -.12) this.blink = 1.5 + Math.random() * 3; const e = (this.blink < 0 ? .12 : 1) * (.04 + .96 * this.on), happy = st.happy ? .62 : 1;
    for (const m of this.eye) { m.scale.set(1.05, e * happy, 1); m.visible = this.on > .05; }
    this.jets.forEach(j => { const s = (1 - z) * (run * .75 + a * .9) * (.8 + .35 * sin(st.time * 60 + j.position.x * 9)); j.scale.set(1, Math.max(.001, s), 1); j.visible = this.on > .5; });
    this.shadow.material.uniforms.k.value = Math.max(.15, 1 - st.y * .32) * (st.shadow ?? 1); const q = 1 + st.y * .15; this.shadow.scale.set(q, 1, q);
  }
}
