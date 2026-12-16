// ── Tag & Tal: die zehn Wunder ───────────────────────────────────────────────
import * as THREE from '../../vendor/three/three.module.min.js';
import { Builder, SHAPES as S, COLORS as C, rgb, mix, shade, uniforms } from './land.js';

// clear: so viel Platz brauchen sie auf der Kachel
export const INFO = {
  baum: { name: 'Weltenbaum', clear: 0.5, hint: 'Nur Wald, und ringsum nur Wald.', text: 'In seiner Krone hängen Laternen. Niemand weiß, wer sie anzündet.' },
  leuchtturm: { name: 'Leuchtturm', clear: 0.4, hint: 'Nur Wasser, so weit die Kachel reicht.', text: 'Sein Licht kreist jede Nacht über das Nebelmeer.' },
  schloss: { name: 'Schloss', clear: 0.62, hint: 'Ein Dorf, das an allen sechs Seiten weitergeht.', text: 'Aus dem Dorf wurde eine Stadt, und die Stadt wollte Türme.' },
  muehle: { name: 'Windmühle', clear: 0.36, hint: 'Feld an Feld an Feld.', text: 'Sie mahlt seit heute früh und ist schon weiß vor Mehl.' },
  steine: { name: 'Steinkreis', clear: 0.55, hint: 'Eine Wiese mitten in der Wiese.', text: 'Nachts glimmen die Zeichen. Schafe meiden ihn trotzdem nicht.' },
  hirsch: { name: 'Weißer Hirsch', clear: 0.34, hint: 'Wo nur Wald und Wasser sich treffen.', text: 'Er kommt zum Trinken und bleibt, weil es hier still ist.' },
  schiff: { name: 'Segelschiff', clear: 0.5, hint: 'Ein Dorf am Wasser, sonst nichts.', text: 'Es hat das Nebelmeer überquert und sucht nun einen Hafen.' },
  ballon: { name: 'Heißluftballon', clear: 0.28, hint: 'Häuser und Felder teilen sich die Kachel.', text: 'Zur Ernte steigt er auf, damit alle das Tal von oben sehen.' },
  regenbogen: { name: 'Regenbogen', clear: 0, hint: 'Drei Landschaften auf einer Kachel, und alles passt.', text: 'Er steht genau dort, wo die Landschaften sich einig sind.' },
  polarlicht: { name: 'Polarlicht', clear: 0, hint: 'Vollende eine Kachel, während die Sterne stehen.', text: 'Es zieht jede Nacht über das Tal, ganz ohne Geräusch.' }
};

const G = { gold: rgb('#f6c453'), blue: rgb('#4a7fc1'), red: rgb('#df4f45'), white: rgb('#fffaf0'), pink: rgb('#f7a6bd'), glow: rgb('#ffd98a'), rune: rgb('#8fe6ff'), bark: rgb('#8a6146'), moss: rgb('#7fae55') };
const mesh = (b, material) => { const m = new THREE.Mesh(b.geometry(), material); m.castShadow = m.receiveShadow = true; return m; };
const ring = (n, fn) => { for (let i = 0; i < n; i++) fn(i / n * Math.PI * 2, i); };
const additive = (fragment, extra = {}) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTime: uniforms.uTime, uNight: uniforms.uNight, ...extra },
  vertexShader: 'varying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 vUv; varying vec3 vP; uniform float uTime, uNight; void main(){ ${fragment} }`
});

const BUILD = {
  baum(root, mat) {
    const b = new Builder();
    ring(6, a => b.add(S.cone, Math.cos(a) * 0.13, -0.05, Math.sin(a) * 0.13, [0.14, 0.34, 0.14], C.trunkDark, G.bark, { rz: Math.cos(a) * 0.45, rx: -Math.sin(a) * 0.45 }));
    b.add(S.post, 0, -0.05, 0, [0.3, 0.95, 0.3], C.trunkDark, G.bark);
    const leaf = [rgb('#f3a0b8'), rgb('#f9bccb'), rgb('#f6c98a'), rgb('#ee86a6')];
    const crown = [[0, 1.0, 0, .86], [.4, .84, .1, .6], [-.36, .88, .2, .62], [.06, .82, -.42, .6], [-.16, .8, .44, .55], [.24, 1.24, -.1, .56], [-.22, 1.28, .06, .5], [.02, 1.48, .04, .42]];
    crown.forEach(([x, y, z, s], i) => b.add(S.ball, x, y - s * 0.4, z, [s, s * 0.8, s], shade(leaf[i % 4], 0.62), shade(leaf[i % 4], 1.15), { sway: 0.5, ry: i }));
    ring(9, (a, i) => {
      const r = 0.3 + (i % 3) * 0.1, y = 0.42 + (i % 4) * 0.05;
      b.add(S.post, Math.cos(a) * r, y + 0.05, Math.sin(a) * r, [0.008, 0.2, 0.008], C.trunkDark);
      b.add(S.gem, Math.cos(a) * r, y, Math.sin(a) * r, [0.05, 0.075, 0.05], G.gold, G.glow, { glow: 1 });
    });
    root.add(mesh(b, mat));
  },
  leuchtturm(root, mat) {
    const b = new Builder();
    ring(7, (a, i) => b.add(S.rock, Math.cos(a) * 0.2, -0.09, Math.sin(a) * 0.2, [0.22, 0.16 + (i % 3) * 0.05, 0.2], C.stoneDark, C.stone, { ry: a * 3 }));
    b.add(S.drum, 0, -0.05, 0, [0.4, 0.2, 0.4], C.stoneDark, G.moss);
    for (let i = 0; i < 5; i++) { const w = 0.25 - i * 0.022; b.add(S.tower, 0, 0.13 + i * 0.17, 0, [w, 0.172, w], i % 2 ? G.white : G.red, i % 2 ? G.white : shade(G.red, 1.1)); }
    b.add(S.drum, 0, 0.98, 0, [0.25, 0.03, 0.25], C.stoneDark);
    b.add(S.drum, 0, 1.01, 0, [0.12, 0.13, 0.12], G.gold, G.glow, { glow: 1 });
    b.add(S.spire, 0, 1.13, 0, [0.21, 0.14, 0.21], G.red, shade(G.red, 1.25));
    b.add(S.box, 0.22, 0.12, 0.08, [0.15, 0.1, 0.13], shade(G.white, .85), G.white, { ry: 0.4 });
    b.add(S.roof, 0.22, 0.215, 0.08, [0.19, 0.09, 0.17], G.red, shade(G.red, 1.2), { ry: 0.4 });
    root.add(mesh(b, mat));
    const geo = new THREE.ConeGeometry(0.62, 3.4, 20, 1, true);
    geo.translate(0, -1.7, 0); geo.rotateZ(Math.PI / 2); // Spitze im Ursprung, Strahl nach rechts
    const beams = new THREE.Group(), light = additive('float f = 1. - clamp(abs(vP.x) / 3.4, 0., 1.); gl_FragColor = vec4(vec3(1., .88, .6) * f * f * uNight * .42, 1.);');
    for (const r of [0, Math.PI]) { const m = new THREE.Mesh(geo, light); m.rotation.y = r; beams.add(m); }
    beams.position.y = 1.07;
    root.add(beams);
    return t => { beams.rotation.y = t * 0.5; beams.visible = uniforms.uNight.value > 0.05; };
  },
  schloss(root, mat) {
    const b = new Builder(), wall = rgb('#f3e9dc'), low = rgb('#cdbcae');
    const tower = (x, z, w, h, color = G.blue) => {
      b.add(S.tower, x, -0.05, z, [w, h + 0.05, w], low, wall);
      b.add(S.drum, x, h - 0.02, z, [w * 1.12, 0.045, w * 1.12], wall, G.white);
      b.add(S.spire, x, h + 0.02, z, [w * 1.3, w * 2.1, w * 1.3], shade(color, 0.8), shade(color, 1.35));
      b.add(S.post, x, h + w * 2, z, [0.01, 0.12, 0.01], C.dark);
      b.add(S.box, x + 0.04, h + w * 2 + 0.07, z, [0.075, 0.045, 0.006], G.gold, G.gold, { sway: 1 });
      for (let i = 0; i < 3; i++) { const a = i * 2.1 + x * 9; b.add(S.box, x + Math.sin(a) * w * 0.44, h * 0.68, z + Math.cos(a) * w * 0.44, [0.032, 0.06, 0.02], C.window, C.window, { ry: a, glow: 1 }); }
    };
    b.add(S.drum, 0, -0.08, 0, [1.08, 0.12, 1.08], C.stoneDark, C.stone);
    ring(6, (a, i) => { const w = 0.44, x = Math.cos(a + 0.52) * 0.37, z = Math.sin(a + 0.52) * 0.37; b.add(S.box, x, 0, z, [0.05, 0.24, w], low, wall, { ry: -a - 0.52 }); if (i === 1) b.add(S.box, x * 1.02, 0, z * 1.02, [0.07, 0.15, 0.11], C.beam, C.beam, { ry: -a - 0.52 }); });
    ring(6, (a, i) => tower(Math.cos(a) * 0.43, Math.sin(a) * 0.43, 0.14, 0.36 + (i % 2) * 0.07));
    b.add(S.box, 0, 0, 0, [0.36, 0.52, 0.3], low, wall, { ry: 0.3 });
    b.add(S.roof, 0, 0.51, 0, [0.4, 0.2, 0.34], shade(G.blue, 0.8), shade(G.blue, 1.3), { ry: 0.3 });
    ring(5, a => b.add(S.box, Math.sin(a) * 0.19, 0.3, Math.cos(a) * 0.19, [0.035, 0.07, 0.03], C.window, C.window, { ry: a, glow: 1 }));
    tower(0.1, -0.1, 0.17, 0.92, G.red); tower(-0.16, 0.08, 0.12, 0.72);
    root.add(mesh(b, mat));
  },
  muehle(root, mat) {
    const b = new Builder();
    b.add(S.drum, 0, -0.04, 0, [0.5, 0.12, 0.5], C.stoneDark, C.stone);
    b.add(S.tower, 0, 0.06, 0, [0.4, 0.72, 0.4], shade(G.white, 0.82), G.white);
    b.add(S.spire, 0, 0.76, 0, [0.4, 0.26, 0.4], shade(G.red, 0.8), shade(G.red, 1.2));
    ring(4, a => b.add(S.box, Math.sin(a) * 0.18, 0.36, Math.cos(a) * 0.18, [0.06, 0.09, 0.03], C.window, C.window, { ry: a, glow: 1 }));
    b.add(S.box, 0, 0.06, 0.2, [0.09, 0.16, 0.03], C.beam);
    root.add(mesh(b, mat));
    const w = new Builder();
    w.add(S.ball, 0, -0.035, 0, 0.07, C.beam);
    ring(4, a => {
      const x = Math.sin(a), y = Math.cos(a);
      w.add(S.box, 0, 0, 0, [0.022, 0.56, 0.018], C.beam, C.beam, { rz: -a });
      w.add(S.box, x * 0.13 + y * 0.05, y * 0.13 - x * 0.05, 0.004, [0.1, 0.42, 0.008], shade(C.sail, 0.9), C.sail, { rz: -a });
    });
    const blades = mesh(w, mat);
    blades.position.set(0, 0.78, 0.25);
    root.add(blades);
    root.rotation.y = 0.5;
    return t => { blades.rotation.z = -t * 0.9; };
  },
  steine(root, mat) {
    const b = new Builder();
    ring(8, (a, i) => {
      const x = Math.cos(a) * 0.42, z = Math.sin(a) * 0.42, h = 0.36 + (i * 7 % 5) * 0.045;
      b.add(S.box, x, -0.06, z, [0.085, h, 0.15], C.stoneDark, C.stone, { ry: -a, rz: ((i % 3) - 1) * 0.06 });
      b.add(S.gem, x * 0.89, h * 0.4, z * 0.89, [0.02, 0.09, 0.05], G.rune, G.rune, { ry: -a, glow: 0.8 });
      if (i % 2) b.add(S.box, Math.cos(a + Math.PI / 8) * 0.42, h - 0.07, Math.sin(a + Math.PI / 8) * 0.42, [0.1, 0.06, 0.42], C.stoneDark, shade(C.stone, 1.05), { ry: -a - Math.PI / 8 });
    });
    b.add(S.drum, 0, -0.02, 0, [0.26, 0.09, 0.26], C.stoneDark, C.stone);
    root.add(mesh(b, mat));
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), new THREE.MeshBasicMaterial({ color: '#b5f1ff' }));
    const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.12, 1.1, 20, 1, true), additive('gl_FragColor = vec4(vec3(.35, .8, 1.) * pow(1. - vUv.y, 2.) * (.1 + uNight * .5), 1.);'));
    glow.position.y = 0.6;
    root.add(orb, glow);
    return t => { orb.position.y = 0.26 + Math.sin(t * 1.3) * 0.035; orb.rotation.y = t; };
  },
  hirsch(root, mat) {
    const b = new Builder(), w = rgb('#fffdf8'), d = rgb('#dfe3ee');
    b.add(S.rock, 0, -0.12, 0, [0.62, 0.24, 0.5], C.stoneDark, G.moss, { ry: 0.6 });
    const y = 0.11;
    for (const [x, z] of [[-.055, -.13], [.055, -.13], [-.05, .12], [.05, .12]]) b.add(S.post, x, y - 0.02, z, [0.035, 0.24, 0.035], d, w);
    b.add(S.ball, 0, y + 0.17, 0, [0.17, 0.19, 0.38], d, w);
    b.add(S.post, 0, y + 0.26, 0.13, [0.1, 0.25, 0.1], w, w, { rx: 0.42 });
    b.add(S.ball, 0, y + 0.46, 0.27, [0.085, 0.09, 0.17], d, w, { rx: 0.25 });
    b.add(S.gem, 0, y + 0.3, -0.2, [0.05, 0.09, 0.04], w);
    for (const s of [-1, 1]) {
      b.add(S.cone, s * 0.05, y + 0.52, 0.2, [0.03, 0.07, 0.02], d, w, { rz: -s * 1.1 });
      const p = [s * 0.03, y + 0.54, 0.22];
      b.add(S.post, ...p, [0.018, 0.15, 0.018], G.gold, G.glow, { rz: -s * 0.75, glow: 0.35 });
      b.add(S.post, p[0] + s * 0.095, p[1] + 0.1, p[2], [0.014, 0.11, 0.014], G.gold, G.glow, { rz: -s * 0.1, glow: 0.35 });
      b.add(S.post, p[0] + s * 0.06, p[1] + 0.07, p[2], [0.013, 0.1, 0.013], G.gold, G.glow, { rz: s * 0.15, glow: 0.35 });
      b.add(S.post, p[0] + s * 0.08, p[1] + 0.085, p[2], [0.012, 0.08, 0.012], G.gold, G.glow, { rx: 0.8, glow: 0.35 });
    }
    root.add(mesh(b, mat));
    root.rotation.y = 2.4;
    root.scale.setScalar(1.15);
  },
  schiff(root, mat) {
    const b = new Builder(), wood = rgb('#9c6440'), sail = (z, y, w, h) => { b.add(S.box, 0, y, z, [w, h, 0.014], shade(C.sail, 0.86), C.sail, { sway: 0.25 }); b.add(S.box, 0, y + h * 0.4, z + 0.009, [w * 1.005, h * 0.2, 0.006], G.red, G.red, { sway: 0.25 }); };
    b.add(S.box, 0, -0.02, 0, [0.2, 0.13, 0.52], shade(wood, 0.6), wood);
    b.add(S.roof, 0, -0.02, 0.36, [0.2, 0.13, 0.22], shade(wood, 0.6), wood, { rx: 0 });
    b.add(S.box, 0, 0.1, -0.2, [0.21, 0.1, 0.16], wood, shade(wood, 1.2));
    b.add(S.box, 0, 0.14, -0.285, [0.12, 0.04, 0.012], C.window, C.window, { glow: 1 });
    b.add(S.drum, 0, 0.105, 0.06, [0.19, 0.012, 0.4], shade(wood, 1.35));
    for (const [z, h] of [[0.14, 0.66], [-0.12, 0.78]]) { b.add(S.post, 0, 0.08, z, [0.026, h, 0.026], C.trunkDark, C.trunk); sail(z + 0.018, 0.2, 0.34, h * 0.42); sail(z + 0.018, 0.22 + h * 0.46, 0.24, h * 0.27); }
    b.add(S.box, 0.05, 0.84, -0.12, [0.1, 0.05, 0.006], G.gold, G.gold, { sway: 1 });
    const ship = mesh(b, mat);
    root.add(ship);
    return t => { const a = t * 0.12; ship.position.set(Math.cos(a) * 0.12, Math.sin(t * 0.9) * 0.012, Math.sin(a) * 0.12); ship.rotation.set(Math.sin(t * 0.7) * 0.03, -a + 0.3, Math.sin(t * 0.9) * 0.045); };
  },
  ballon(root, mat) {
    const b = new Builder(), stripes = [G.red, G.white, G.gold, G.white];
    // Hülle aus Streifen
    const R = 12, H = 9, prof = h => Math.sin(Math.min(1, h * 1.02) ** 0.72 * Math.PI) * 0.36 + (h < 0.1 ? 0.055 : 0.0);
    for (let i = 0; i < R; i++) {
      const c = stripes[i % 4], a1 = i / R * 2 * Math.PI, a2 = (i + 1) / R * 2 * Math.PI, base = b.n;
      for (let j = 0; j <= H; j++) for (const a of [a1, a2]) {
        const h = j / H, r = Math.max(0.01, prof(h)), ny = (prof(h - 0.04) - prof(h + 0.04)) * 8, len = Math.hypot(1, ny), am = a * 0.6 + (a1 + a2) * 0.2;
        b.vertex(Math.cos(a) * r, 0.3 + h * 0.86, Math.sin(a) * r, Math.cos(am) / len, ny / len, Math.sin(am) / len, shade(c, 0.78 + h * 0.36), 0, (1 - h) * 0.4);
      }
      for (let j = 0; j < H; j++) { const k = base + j * 2; b.index.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
    b.add(S.box, 0, 0, 0, [0.13, 0.11, 0.13], shade(C.wood, 0.7), C.wood);
    b.add(S.box, 0, 0.1, 0, [0.15, 0.02, 0.15], C.beam);
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.add(S.post, x * 0.055, 0.1, z * 0.055, [0.008, 0.24, 0.008], C.trunkDark);
    b.add(S.gem, 0, 0.16, 0, [0.04, 0.09, 0.04], G.gold, G.glow, { glow: 1 });
    const ball = mesh(b, mat);
    root.add(ball);
    return t => { ball.position.set(Math.sin(t * 0.21) * 0.3, 1.05 + Math.sin(t * 0.5) * 0.12, Math.cos(t * 0.17) * 0.3); ball.rotation.y = t * 0.08; };
  },
  regenbogen(root) {
    const geo = new THREE.RingGeometry(1.5, 2.0, 64, 1, 0, Math.PI);
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uNight: uniforms.uNight },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 vP; uniform float uNight; void main(){
        float h = clamp((length(vP.xy) - 1.5) / .5, 0., 1.);
        vec3 c = clamp(abs(mod((1. - h) * 4.6 + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.);
        c = mix(vec3(1.), c, .72);
        float a = smoothstep(0., .14, h) * smoothstep(1., .86, h) * smoothstep(-.05, .75, vP.y) * mix(.62, .2, uNight);
        gl_FragColor = vec4(c, a); }`
    }));
    m.position.y = -0.1;
    root.add(m);
    root.rotation.y = 0.5;
  },
  polarlicht(root) {
    const geo = new THREE.PlaneGeometry(11, 2.6, 90, 1), mat = additive(`
      float x = vUv.x * 9.; float ray = .55 + .45 * sin(x * 7. + sin(x * 2.3 + uTime * .5) * 3. + uTime * .6);
      float fade = smoothstep(0., .3, vUv.y) * pow(1. - vUv.y, 1.5) * 1.25 * smoothstep(0., .34, vUv.x) * smoothstep(1., .66, vUv.x);
      vec3 c = mix(vec3(.2, 1., .62), vec3(.62, .35, 1.), smoothstep(.1, .8, vUv.y));
      gl_FragColor = vec4(c * ray * fade * vE * uNight * uNight * .62, 1.);`);
    mat.vertexShader = `varying vec2 vUv; varying vec3 vP; varying float vE; uniform float uTime; void main(){ vUv = uv; vec3 p = position; p.z += sin(p.x * .7 + uTime * .22) * .7 + sin(p.x * 1.7 - uTime * .31) * .25; vP = p; vE = smoothstep(-.55, -.05, normalize((modelMatrix * vec4(p, 1.)).xyz - cameraPosition).y); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`;
    mat.fragmentShader = 'varying float vE; ' + mat.fragmentShader; // von oben gesehen verdeckt es nichts
    const sheets = [0, 1, 2].map(i => { const m = new THREE.Mesh(geo, mat); m.position.set(i - 1, 3.2 + i * 0.35, i * 1.5 - 1.5); m.rotation.y = 0.3 + i * 0.25; m.frustumCulled = false; root.add(m); return m; });
    return () => sheets.forEach(m => { m.visible = uniforms.uNight.value > 0.1; });
  }
};

export function createWonder(id, material) {
  const root = new THREE.Group(), inner = new THREE.Group();
  root.add(inner);
  const tick = BUILD[id](inner, material) || (() => {});
  return { root, tick };
}
