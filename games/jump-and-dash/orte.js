// ── Weltkarte: die sieben Orte ────────────────────────────────────────────────
// Kleine Modelle auf einer Insel. x läuft von der Fabrik (links) zum Flughafen (rechts), +z zeigt zum Betrachter.
import { THREE, M, TEX as T, rng } from './gl.js';
import { Kit, Glow, Pool } from './kit.js';
import { clamp, smooth } from './path.js';

const PI = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs;
export const fahrt = { frei: false, x: 0 }; // das Schiff im Hafen
export const GAP = 28; // Abstand zweier Orte
export const PLACES = [
  { name: 'Das Werk', text: 'Stampfer, Öfen und Förderbänder. Hier lernst du rennen.', open: true, id: 'werk', nuts: 398 },
  { name: 'Die Brücke', text: 'Über Lkws, durch den Gegenverkehr, hinein in den Sturm. Alles am Stück!', open: true, id: 'bruecke', nuts: 384 },
  { name: 'Der Staudamm', text: 'Senkrecht die Mauer hinunter, dann bricht sie. Lauf vor der Flut davon!', open: true, id: 'staudamm', nuts: 420 },
  { name: 'Die Stadt', text: 'Senkrecht den Wolkenkratzer hinauf, dann von Dach zu Dach. Achtung, Stromausfall!', open: true, id: 'stadt', nuts: 410 },
  { name: 'Der Freizeitpark', text: 'Nachts durch Doppellooping, Riesenrad und Kaleidoskop, bis zum Feuerwerk über dem Schloss.', open: true, id: 'park', nuts: 448 },
  { name: 'Der Hafen', text: 'Am Kranhaken von Container zu Container, ins Trockendock und ums U-Boot. Nicht jeder Container ist verschlossen.', open: true, id: 'hafen', nuts: 450 },
  { name: 'Der Flughafen', text: 'Durch Frachthalle, Riesenflieger und Triebwerk, mit den Drohnen in den Himmel und die Startbahn entlang. Hinten im Transporter ist noch ein Platz frei.', open: true, id: 'flughafen', nuts: 574 }
];

// Vieleck (gegen den Uhrzeigersinn, von vorn gesehen) entlang z ausziehen
export function prism(k, pts, z0, z1) {
  const L = z1 - z0, n = pts.length; for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; k.face([p[0], p[1], z0], [q[0] - p[0], q[1] - p[1], 0], [0, 0, L]); }
  for (const [z, s] of [[z1, 1], [z0, -1]]) { k.room(n, n * 3); const a = pts.map(p => k.v(p[0], p[1], z, 0, 0, s, p[0] * k.us, p[1] * k.us)); for (let i = 1; i < n - 1; i++) s > 0 ? k.tri(a[0], a[i], a[i + 1]) : k.tri(a[0], a[i + 1], a[i]); }
}
const up = (k, x, y, z, w, h, d) => k.box(x, y + h / 2, z, w, h, d, 'u'); // Quader, der auf y steht

function works(k, add) {
  const WALL = '#a3573c', DARK = '#4b4642', O = '#ff6a1f';
  k.set(WALL, { l: T.ziegel, uv: .3, g: .25 }); up(k, -1, 0, -7.5, 17, 5.4, 9); k.set('#5b5149', { l: T.beton, uv: .2 }); up(k, -1, 0, -7.5, 17.4, .6, 9.4);
  for (let i = 0; i < 4; i++) { const x = -9.5 + i * 4.25; k.set('#6d6660', { l: T.welle, uv: .25, g: .5 }); prism(k, [[x, 5.4], [x + 4.25, 5.4], [x + 4.25, 7.6]], -12, -3); k.set('#ffc06a', { l: T.fenster, ph: .5, uv: .5, e: .32 }); k.face([x + 4.27, 5.5, -3.2], [0, 0, -8.6], [0, 1.9, 0]); }
  // Tor mit Glut dahinter, daneben Fenster
  k.set(DARK, { g: .5, l: T.blech }); k.box(0, 2, -2.9, 5, 4, .5); k.set('#ff9a3c', { e: .75 }).box(0, 1.65, -2.7, 3.7, 3.2, .3); k.set('#ffffff', { l: T.warn, uv: .45 }).box(0, 3.75, -2.55, 4.4, .55, .3);
  k.set('#ffcf86', { l: T.fenster, ph: .5, uv: .55, e: .4 }); for (const x of [-7.6, -4.6, 4.6]) k.box(x, 2.9, -2.95, 2, 1.9, .16);
  k.light(0, 2, 0, '#ff9a3c', 5, 9);
  // Schornsteine, rot-weiß geringelt
  for (const [x, z, h, r] of [[-7, -13.5, 15, 1.05], [-3.4, -14.2, 18, 1.15], [.4, -13.6, 13.5, 1]]) { for (let i = 0; i < 9; i++) { const a = i / 9, b = (i + 1) / 9, R = q => r * (1.35 - q * .5); k.set(i > 5 && i % 2 ? '#f3e9dc' : i > 4 ? '#d8452a' : '#b0674c', { l: i > 4 ? 0 : T.ziegel, uv: .3, g: .25 }).push().move(x, 0, z).lathe([[R(a), a * h], [R(b), b * h]], 16).pop(); } k.set('#2a2522').cyl(x, h, z, r * .7, .1, 'y', 14); k.set('#ff4a2a', { e: .9, p: .8 }).ball(x + r * .8, h + .1, z, .2, 8); }
  // Silos, Rohre, Kran
  k.set('#b9b4aa', { l: T.blech, uv: .3, g: .7 }); for (const [x, z] of [[9.6, -9], [9.6, -5.4]]) { k.cyl(x, 3.6, z, 1.6, 7.2, 'y', 20); k.push().move(x, 7.2, z).lathe([[1.65, 0], [.3, 1.1]], 20).pop(); k.set(O, { g: .5 }).cyl(x, 5.4, z, 1.64, .7, 'y', 20, 1.64, false).set('#b9b4aa', { l: T.blech, uv: .3, g: .7 }); }
  k.set(O, { g: .7 }).pipe([[9.6, 8.4, -9], [9.6, 9.3, -9], [6, 9.3, -9], [6, 5, -9]], .28, 8); k.set('#7d8a8c', { g: .7 }).pipe([[8, 1.4, -5.4], [6.6, 1.4, -2.2], [6.6, 1.4, -2.2], [3, 1.4, -2.2]], .22, 8);
  const c = [[-11.5, 0, -4], [-11.5, 9.5, -4]]; k.set('#ffb52e', { g: .5 }).beam(...c, .6); k.beam([-15.5, 9.3, -4], [-5.5, 9.3, -4], .5); k.beam([-11.5, 11.4, -4], [-6, 9.5, -4], .16); k.beam([-11.5, 11.4, -4], [-15, 9.5, -4], .16); k.beam([-11.5, 9.3, -4], [-11.5, 11.4, -4], .4); k.set('#5c5a58').box(-15.2, 8.7, -4, 1.4, 1.2, 1.2); k.set('#2b2b2b').beam([-7, 9.2, -4], [-7, 5.6, -4], .07); k.set(O, { l: T.kiste, uv: .4 }).box(-7, 5, -4, 1.7, 1.2, 1.2);
  for (const [x, z, q] of [[-9.6, -.6, 1], [-8.2, -.9, 1], [-8.9, -.75, 2], [8.4, .2, 1]]) k.set(q > 1 ? '#4f8a8b' : '#c98a3a', { l: T.kiste, uv: .7 }).box(x, q * 1.1 - .55, z, 1.2, 1.1, 1.2);
  const g = new Kit(); g.set(O, { g: .6, l: T.blech, uv: .3 }).gear(0, 0, 0, 1.75, .5, 12, .2); g.set('#2c2826').cyl(0, 0, .1, .9, .5, 'z', 20); g.set('#ffc06a', { e: .6 }).cyl(0, 0, .2, .42, .5, 'z', 14); const gear = add(g.mesh()); gear.position.set(8, 3.5, -2.6); // Zahnrad am Giebel
  k.set(DARK, { l: T.blech }).box(7.55, 2.8, -3.6, 1.7, 5.6, 1.5);
  const p = new Kit(); p.set('#e9dfd4', { g: 0 }).ball(0, 0, 0, 1, 12); const smoke = new Pool(p.geometry(), 40, M.karte), m = new THREE.Matrix4(); add(smoke.mesh, false);
  return t => { gear.rotation.z = -t * .8; smoke.begin(); [[-7, 15, -13.5], [-3.4, 18, -14.2], [.4, 13.5, -13.6]].forEach(([x, y, z], n) => { for (let i = 0; i < 9; i++) { const f = (t * .085 + i / 9 + n * .37) % 1, s = (.5 + f * 2.1) * smooth(f * 7) * smooth((1 - f) * 3.2), q = i * 2.4 + n; m.makeScale(s, s * .9, s).setPosition(x + f * 5.5 + sin(q + f * 3) * .5, y + f * 8.5, z + cos(q) * .5 * f); smoke.add(m); } }); smoke.end(); };
}

function bridge(k, add, y0) { // y0: Boden, die Fahrbahn liegt bei 4.6 über dem Meer
  const O = '#e8492a', D = 4.6 - y0, W = 2.1, X = 7.6, H = 17;
  k.set('#8c8378', { l: T.beton, uv: .2, g: .3 }); for (const s of [-1, 1]) { k.box(s * X, -2, 0, 3.4, 5, 7.4); k.box(s * 13.4, D / 2 - .9, 0, 2.2, D + 1.4, 5.6); }
  k.set(O, { g: .55, l: T.blech, uv: .3 }); for (const s of [-1, 1]) { for (const q of [-1, 1]) { k.box(s * X, H / 2, q * W, 1, H, .85); k.box(s * X, H + .2, q * W, 1.4, .5, 1.25); } for (const y of [H - 1, H - 5.4, D - .9]) k.box(s * X, y, 0, .75, 1, W * 2); }
  k.box(0, D - .55, 0, 27, .55, 4.1); k.set('#b8371d').box(0, D - 1.1, 0, 27, .6, 2.6);
  const at = x => { const a = Math.abs(x); return a < X ? D + .9 + (H - D - .9) * (x / X) ** 2 : H - (H - D) * smooth((a - X) / 6.4) ** .8; };
  k.set('#f0623a', { g: .5 }); for (const q of [-1, 1]) { let p = null; for (let i = 0; i <= 44; i++) { const x = -14 + 28 * i / 44, c = [x, at(x), q * W]; if (p) k.beam(p, c, .24); p = c; if (i % 2 && at(x) > D + .5) k.beam([x, D - .3, q * W], c, .075); if (i % 4 === 0) { k.set('#ffd694', { e: .75 }).ball(x, at(x) + .2, q * W, .15, 6); k.set('#f0623a', { g: .5 }); } } }
  k.set('#ff4a2a', { e: .95, p: .7 }); for (const s of [-1, 1]) for (const q of [-1, 1]) k.ball(s * X, H + .7, q * W, .22, 8);
  // Segelboote ziehen unter der Brücke durch
  const b = new Kit(); b.set('#f4ead9', { g: .5 }).hull(0, -.25, 0, [[.3, .9, 0], [.55, 1.3, .7]], 2, 14); b.set('#7a4a2c').box(0, .5, 0, .85, .06, 2); b.set('#5a3a24').cyl(0, 2.3, -.1, .05, 3.8, 'y', 6); b.set('#fffaf0', { g: .1 }); b.room(12, 12); for (const s of [1, -1]) { const A = b.v(0, .8, .0, s, 0, 0, 0, 0), B = b.v(0, .8, 1.35, s, 0, 0, 1, 0), C = b.v(0, 4, 0, s, 0, 0, 0, 1), E = b.v(0, .8, -.2, s, 0, 0, 0, 0), F = b.v(0, .7, -1.2, s, 0, 0, 1, 0), H2 = b.v(0, 3.6, -.2, s, 0, 0, 0, 1); s > 0 ? (b.tri(A, C, B), b.tri(E, F, H2)) : (b.tri(A, B, C), b.tri(E, H2, F)); }
  const boat = b.geometry(), boats = [[-2.4, 17, .7, 1.15], [3.2, 24, -.9, 1.3], [1, -14, .4, .9]].map(([x, z, r, s]) => { const m = add(new THREE.Mesh(boat, M.karte)); m.position.set(x, -y0 + .1, z); m.rotation.order = 'YXZ'; m.rotation.y = r; m.scale.setScalar(s); m.r0 = r; m.x0 = x; return m; });
  return t => boats.forEach((m, i) => { m.position.y = -y0 + .1 + sin(t * 1.1 + i) * .1; m.rotation.z = sin(t * .8 + i * 2) * .07 + .08; m.position.x = m.x0 + sin(t * .12 + i * 2) * 1.6; });
}

function dam(k, add) {
  const R = 17, H = 10.6, n = 16, A = .62; // Bogen, der sich gegen den See stemmt
  const c0 = -14 + R - 2; k.us = .15;
  for (let i = 0; i < n; i++) { const a = -A + 2 * A * (i + .5) / n, w = 2 * R * Math.tan(A / n) * 1.03; k.group(sin(a) * R, 0, c0 - cos(a) * R, () => {
    k.turn('y', -a).turn('y', PI / 2); // Querschnitt liegt jetzt in xy: x = talwärts (−x zeigt zum Betrachter)
    k.set('#cbbfae', { l: T.beton, uv: .17, g: .25 }); prism(k, [[-2.7, -3], [1.2, -3], [.8, H], [-.5, H], [-.9, H * .6]], -w / 2, w / 2); k.set('#e6dccb', { l: T.beton, uv: .2 }); k.box(.15, H + .2, 0, 2.2, .45, w); k.set(i % 2 ? '#ff6a1f' : '#f4ead9', { g: .4 }).box(-.85, H + .7, 0, .16, .55, w * .55); }); }
  k.set('#a89b8a', { l: T.beton, uv: .2 }); for (const a of [-.36, 0, .36]) k.group(sin(a) * R, 0, c0 - cos(a) * R, () => { k.turn('y', -a); for (const s of [-1, 1]) k.box(s * 1.05, H / 2 - .2, 1.7, .35, H * .98, 2.2); });
  for (const s of [-1, 1]) { k.set('#d5c9b8', { l: T.beton, uv: .2 }); up(k, s * 10.6, 0, -13.2, 2.6, H + 3.2, 3); k.set('#d9622a'); prism(k, [[s * 10.6 - 1.6, H + 3.2], [s * 10.6 + 1.6, H + 3.2], [s * 10.6, H + 4.5]], -14.9, -11.5); k.set('#ffcf86', { e: .6, l: T.fenster, ph: .5, uv: .5 }).box(s * 10.6, H + 1.8, -11.66, 1.4, 1.2, .1); }
  // Krafthaus mit Turbinen
  k.set('#8f8a86', { l: T.beton, uv: .3 }); up(k, 7.4, 0, -6.6, 6.4, 3.4, 4); k.set('#ff6a1f', { l: T.welle, uv: .3 }).box(7.4, 3.6, -6.6, 6.8, .4, 4.4); for (const x of [5.7, 7.6]) { k.set('#49555c', { g: .7 }).cyl(x, 1.6, -4.5, 1, .5, 'z', 20); k.set('#7fe3ff', { e: .8, p: .4 }).ring(x, 1.6, -4.2, .62, .1, 20, 6); } k.set('#ffcf86', { e: .5, l: T.fenster, ph: .5, uv: .5 }).box(9.7, 1.9, -4.56, 1.2, 1.3, .1);
  // Strommasten Richtung Stadt
  const mast = [[12.5, 0, -2.5], [19, 0, -6]]; const tops = mast.map(([x, y, z]) => { k.set('#5d6468', { g: .5 }); for (const s of [-1, 1]) for (const q of [-1, 1]) k.beam([x + s * .8, y, z + q * .8], [x + s * .15, y + 9, z + q * .15], .13); for (const h of [5.6, 7.4]) k.beam([x, y + h, z - 1.9], [x, y + h, z + 1.9], .15); return [5.6, 7.4].flatMap(h => [-1.8, 1.8].map(q => [x, y + h - .3, z + q])); });
  k.set('#2f2f33'); const wire = (A, B) => A.forEach((a, i) => { const b = B[i]; let p = a; for (let j = 1; j <= 6; j++) { const u = j / 6, c = a.map((v, q) => v + (b[q] - v) * u); c[1] -= 1.1 * 4 * u * (1 - u); k.beam(p, c, .05); p = c; } }); wire(tops[0], tops[1]); wire([[8.4, 4, -6], [8.4, 4, -5], [9, 4, -6], [9, 4, -5]], tops[0]);
  // Drei Überläufe
  const f = [-.18, .18]; const geo = new THREE.BufferGeometry(), P = [], V = [], I = []; for (const a of f) { const s = P.length / 3; for (let j = 0; j <= 10; j++) { const v = j / 10, y = H - .3 - v * (H + .3), out = .75 + v ** 1.6 * 2.6; for (const q of [-1, 1]) { const w = q * 1.55; P.push(sin(a) * R + cos(a) * w - sin(a) * out, y, c0 - cos(a) * R + sin(a) * w + cos(a) * out); V.push(q * .5 + .5 + a * 5, v * H); } if (j) { const b = s + j * 2; I.push(b - 2, b, b - 1, b - 1, b, b + 1); } } }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2)); geo.setIndex(I); geo.computeBoundingSphere(); add(new THREE.Mesh(geo, M.fall), false);
  const p = new Kit(); p.set('#ffffff', { g: 0 }).ball(0, 0, 0, 1, 10); const mist = new Pool(p.geometry(), 24, M.karte), m = new THREE.Matrix4(); add(mist.mesh, false);
  return t => { mist.begin(); for (let i = 0; i < 20; i++) { const q = (t * .5 + i * .137) % 1, a = f[i % 2], s = (.25 + q * .75) * smooth((1 - q) * 3), j = sin(i * 7.3); m.makeScale(s, s * .7, s).setPosition(sin(a) * R + j * 1.8, -.4 + q * 1.3, c0 - cos(a) * R + 3 + q * 1.4 + cos(i * 3.1) * .5); mist.add(m); } mist.end(); };
}

function city(k, add) {
  const r = rng(31), C = ['#39506e', '#c9a27c', '#587a86', '#8c5a56', '#d9cdbb', '#2f3d5c', '#a7714d'], L = ['#ffd28a', '#ffe9c4', '#8fd8ff', '#ffb765'];
  k.set('#77757a', { l: T.beton, uv: .15 }).box(0, .06, -10.5, 25, .16, 21);
  const tower = (x, z, w, d, h) => {
    const c = C[r() * C.length | 0], l = L[r() * L.length | 0], st = r(), face = (y, w, h, d) => { k.set(c, { g: .55 }).box(x, y + h / 2, z, w, h, d, 'u'); k.set(l, { e: .27, l: T.fenster, uv: .3 + r() * .08, g: .8 }); const q = .035, a = w * .43, b = d * .43; k.face([x - a, y + .5, z + d / 2 + q], [a * 2, 0, 0], [0, h - 1, 0]); k.face([x + w / 2 + q, y + .5, z + b], [0, 0, -b * 2], [0, h - 1, 0]); k.face([x - w / 2 - q, y + .5, z - b], [0, 0, b * 2], [0, h - 1, 0]); };
    if (st < .35 && h > 9) { face(0, w, h * .55, d); face(h * .55, w * .74, h * .3, d * .74); face(h * .85, w * .46, h * .15, d * .46); } else face(0, w, h, d);
    k.set('#3a3c42', { g: .3 }); if (st >= .35) { k.box(x + w * .15, h + .3, z, w * .4, .6, d * .4); if (r() < .4) { k.set('#8a5a3a').cyl(x - w * .22, h + .75, z + d * .1, .4, .8, 'y', 10); k.push().move(x - w * .22, h + 1.15, z + d * .1).lathe([[.46, 0], [0, .4]], 10).pop(); } } if (h > 13) { k.set('#c9ccd2').cyl(x, h + 1.8, z, .06, 3.6, 'y', 5); k.set('#ff4a3a', { e: .95, p: .8 }).ball(x, h + 3.7, z, .16, 6); }
  };
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const x = -10 + i * 4 + (r() - .5) * .5, z = -3 - j * 4.6 + (r() - .5) * .5, mid = 1 - Math.abs(x) / 15, h = (4.2 + j * 3.1 + r() * 5) * (.55 + mid * .85); if (i === 3 && j === 2) continue; tower(x, z, 2.7 + r() * .6, 2.9 + r() * .6, h); }
  // Der hohe Turm in der Mitte
  const X = 2, Z = -12.3; k.set('#e8e2d6', { g: .7 }); k.hull(X, 0, Z, [[2.1, 2.1, 0], [1.75, 1.75, 9], [1.3, 1.3, 18], [.75, .75, 24], [.12, .12, 26.5]], 3, 24); k.set('#8fe4ff', { e: .26, l: T.fenster, uv: .36 }); for (let a = 0; a < 4; a++) k.group(X, 0, Z, () => { k.turn('y', a * PI / 2 + .0); k.face([-.7, .6, 2.03], [1.4, 0, 0], [0, 8.6, -.36]); k.face([-.5, 9.4, 1.72], [1, 0, 0], [0, 8.4, -.42]); }); for (const y of [9, 18]) k.group(X, y, Z, () => { k.turn('x', PI / 2); k.set('#ffb765', { e: .9 }).ring(0, 0, 0, y === 9 ? 1.85 : 1.38, .1, 24, 6); }); k.set('#ff4a3a', { e: .95, p: .8 }).ball(X, 26.7, Z, .22, 8);
  // Leuchtreklame
  k.set('#ff4fa0', { e: .85 }).box(-9, 3.4, -1.05, 1.9, .5, .15); k.set('#35e0ff', { e: .85 }).box(-1.9, 4.2, -1, .35, 2.4, .3); k.set('#ffb02e', { e: .9 }).box(6, 3, -1, 2.2, .45, .15); k.set('#7dff9a', { e: .8 }).box(9.9, 4.6, -1.05, .4, 2, .3);
  for (let i = 0; i < 9; i++) k.light(-10 + i * 2.5, 1.6, -.4 + (i % 2) * -4.4, i % 3 ? '#ffb765' : '#ff6fae', 1.5, 6);
  return () => {};
}

function park(k, add, y0) {
  const COL = ['#ff5a3c', '#ffc53a', '#35c7c0', '#ff7fb0', '#6f8bff'];
  k.set('#b98f6a', { l: T.beton, uv: .15 }).box(0, .05, -7, 25, .14, 14);
  // Riesenrad
  const R = 7.6, cx = -5.4, cy = 9, cz = -8.5; k.set('#f4ead9', { g: .5 }); for (const s of [-1, 1]) for (const q of [-1, 1]) k.beam([cx + s * 4, 0, cz + q * 1.7], [cx, cy, cz + q * .9], .42); k.set('#ff6a1f').cyl(cx, cy, cz, .75, 2.6, 'z', 18); k.set('#6b4a38', { l: T.riffel }).box(cx, .5, cz + 1.4, 7, .9, 3);
  const w = new Kit(); for (const z of [-.75, .75]) { w.set('#f7efe2', { g: .5 }).ring(0, 0, z, R, .13, 48, 6).ring(0, 0, z, R * .62, .08, 40, 5); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; w.beam([0, 0, z * .8], [cos(a) * R, sin(a) * R, z], .1); } for (let i = 0; i < 36; i++) { const a = i / 36 * PI * 2; w.set(COL[i % 3 + (i % 2 ? 1 : 0)], { e: .95, p: .9, ph: i / 12 }).ball(cos(a) * R, sin(a) * R, z * 1.25, .17, 6); } } w.set('#f7efe2'); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; w.beam([cos(a) * R, sin(a) * R, -.75], [cos(a) * R, sin(a) * R, .75], .1); }
  const wheel = add(w.mesh()); wheel.position.set(cx, cy, cz); const g = new Kit(); g.set('#ffffff', { g: .5 }).hull(0, -1.5, 0, [[.32, .32, 0], [.55, .5, .22], [.55, .5, .62]], 3, 14).set('#ffffff').push().move(0, -.42, 0).lathe([[.62, 0], [.1, .3]], 12).pop(); g.beam([0, -.2, 0], [0, 0, 0], .07); for (const s of [-1, 1]) g.beam([s * .45, -.9, 0], [s * .45, -.4, 0], .06);
  const cab = new Pool(g.geometry(), 12, M.karte), m = new THREE.Matrix4(), rgb = [[1, .25, .15], [1, .65, .1], [.15, .7, .65], [1, .4, .6], [.35, .45, 1]]; add(cab.mesh, false);
  // Achterbahn: geschlossene Kurve mit Looping
  const pts = [[-1, 1.2, -2.2], [2.5, 1, -2], [5.2, 1.1, -2.6]], LR = 2.9, lx = 6.6; for (let i = 1; i < 14; i++) { const a = i / 14 * PI * 2; pts.push([lx + sin(a) * LR, 1.1 + LR - cos(a) * LR, -2.9 - i * .1]); } pts.push([8.6, 1.2, -4.4], [11.2, 1.8, -5.6], [11.4, 4.5, -9], [8.6, 8.4, -12], [4.4, 9.6, -13], [1.6, 6, -12.6], [1.6, 2.4, -10], [4.2, 3.8, -8], [6.2, 5.6, -8.8], [4.4, 4, -10.6], [0, 2.4, -6.8], [-1.6, 1.4, -4]);
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), true, 'centripetal'), N = 190, S = [], F = u => { const p = curve.getPointAt((u % 1 + 1) % 1), t = curve.getTangentAt((u % 1 + 1) % 1); return [p, t]; };
  for (let i = 0; i <= N; i++) { const [p, t] = F(i / N), s = new THREE.Vector3().crossVectors(t, i ? S[i - 1].u : new THREE.Vector3(0, 1, 0)).normalize(), u = new THREE.Vector3().crossVectors(s, t).normalize(), lp = p.x > lx - LR - .4 && p.x < lx + LR + .4 && p.z > -4.35 && p.z < -2.7 ? new THREE.Vector3(lx - p.x, 1.1 + LR - p.y, 0).normalize() : new THREE.Vector3(0, 1, 0); u.lerp(lp, .5).normalize(); s.crossVectors(t, u).normalize(); u.crossVectors(s, t).normalize(); S.push({ p, t, s, u }); }
  const off = (q, a, b) => [q.p.x + q.s.x * a + q.u.x * b, q.p.y + q.s.y * a + q.u.y * b, q.p.z + q.s.z * a + q.u.z * b];
  for (let i = 1; i <= N; i++) { const a = S[i - 1], b = S[i]; k.set('#ff5a2a', { g: .6 }); for (const s of [-.36, .36]) k.beam(off(a, s, 0), off(b, s, 0), .1, 5); k.set('#2fb5ae', { g: .5 }).beam(off(a, 0, -.34), off(b, 0, -.34), .13, 5); if (i % 2) { k.beam(off(b, -.4, 0), off(b, 0, -.34), .08); k.beam(off(b, .4, 0), off(b, 0, -.34), .08); } if (i % 9 === 0 && b.u.y > .55 && b.p.y > 1.6) { k.set('#f4ead9', { g: .4 }).beam([b.p.x, 0, b.p.z], off(b, 0, -.4), .2, 6); } if (i % 6 === 0) k.set('#ffd694', { e: .9, p: .6, ph: i / 40 }).ball(...off(b, .5, 0), .1, 5); }
  const c = new Kit(); c.set('#ffffff', { g: .7 }).rbox(0, .35, 0, .8, .5, 1.05, .16, 2); c.set('#2a2d33').box(0, .55, .05, .56, .3, .5); c.set('#ffd9b0').ball(0, .82, 0, .19, 8); const car = new Pool(c.geometry(), 5, M.karte), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(); add(car.mesh, false);
  // Zirkuszelt und Buden
  const tent = (x, z, r, h, A, B) => { for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2, b = (i + 1.02) / 16 * PI * 2; k.set(i % 2 ? A : B, { g: .15 }).push().move(x, 0, z).lathe([[r * .94, 0], [r * .94, h * .38]], 24, true, a, b).lathe([[r * 1.06, h * .36], [r * .45, h * .66], [0, h]], 24, false, a, b).pop(); } k.set('#ffc53a', { e: .4 }).ball(x, h + .1, z, .2, 8); k.set('#7a4a2c').cyl(x, h + .6, z, .04, 1.1, 'y', 5); k.set(A, { g: .1 }).box(x + .4, h + 1, z, .75, .4, .04); k.light(x, 1.5, z + r + 1, '#ffb765', 4, 6); };
  tent(-10.4, -3.4, 2.5, 4.6, '#e8402e', '#fff1da'); tent(-12, -10.4, 1.7, 3.3, '#2a9d96', '#fff1da'); [[-6.9, -1.6, 2], [-4.6, -1.4, 0], [-2.4, -9.8, 3]].forEach(([x, z, c]) => { k.set('#8a5a3a', { l: T.kiste, uv: .4 }); up(k, x, 0, z, 1.5, 1.1, 1.2); k.set(COL[c]); prism(k, [[x - .95, 1.5], [x + .95, 1.5], [x, 2.2]], z - .8, z + .9); k.set('#ffd694', { e: .85 }).box(x, 1.32, z + .62, 1.3, .2, .05); });
  k.set('#ff4fa0', { e: .9 }).box(1.4, 4.4, -1.0, 5.2, .22, .2); for (const s of [-1, 1]) { k.set('#ff5a3c', { g: .5 }).cyl(1.4 + s * 2.6, 2.1, -1, .3, 4.2, 'y', 12); k.set('#ffc53a', { e: .9, p: .5 }).ball(1.4 + s * 2.6, 4.6, -1, .42, 10); } k.set('#35e0ff', { e: .85 }).box(1.4, 3.9, -1, 5, .14, .2);
  k.light(cx, 4, cz + 4, '#ff7fb0', 5, 11); k.light(7, 3, 0, '#ffb765', 4, 9); k.light(1, 3, .5, '#ff5fa8', 5, 8);
  let u = 0; return (t, dt) => {
    wheel.rotation.z = t * .16; cab.begin(); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2 + t * .16; m.makeRotationZ(sin(t * 1.3 + i) * .05).setPosition(cx + cos(a) * R, cy + sin(a) * R, cz); const q = rgb[i % 5]; cab.add(m, ...q); } cab.end();
    const q0 = S[Math.floor(u * N) % N]; u = (u + dt * (.05 + clamp((10.5 - q0.p.y) / 10) * .115)) % 1; car.begin(); for (let i = 0; i < 4; i++) { const f = (u - i * .0175 + 1) % 1 * N, j = Math.floor(f), a = S[j], b = S[Math.min(N, j + 1)], w = f - j; X.lerpVectors(a.s, b.s, w).normalize(); Y.lerpVectors(a.u, b.u, w).normalize(); Z.crossVectors(X, Y); m.makeBasis(X, Y, Z).setPosition(a.p.x + (b.p.x - a.p.x) * w, a.p.y + (b.p.y - a.p.y) * w, a.p.z + (b.p.z - a.p.z) * w); car.add(m, ...(i ? [1, .7, .12] : [1, .22, .12])); } car.end();
  };
}

function harbour(k, add, y0) {
  const r = rng(12), C = ['#d9482a', '#2f8f8a', '#e8a52e', '#3d5f94', '#e6ddd0', '#a53f57', '#5f8a45'], box = (x, y, z, c) => k.set(c, { l: T.kiste, uv: .33, g: .4 }).box(x, y, z, 3.1, 1.3, 1.3);
  k.set('#8f8c88', { l: T.beton, uv: .16, g: .3 }).box(0, -2.4, -1.2, 27, 4.9, 20.6); k.set('#ffffff', { l: T.warn, uv: .4 }).box(0, -.1, 9.12, 27, .5, .1); k.set('#2b2624'); for (let x = -12; x <= 12; x += 3) k.box(x, -1.1, 9.2, .5, 1.4, .3);
  for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) { const h = Math.min(5, 1 + (r() * 3.2 | 0) + (j > 2 ? 1 : 0)); if (i === 3 && j < 2) continue; for (let q = 0; q < h; q++) box(-11 + i * 3.6, .75 + q * 1.32, -2.2 - j * 1.75, C[r() * C.length | 0]); }
  // Lagerhalle hinten
  k.set('#7b6a5e', { l: T.welle, uv: .3 }); up(k, 6, 0, -14, 12, 4, 3); k.set('#d9622a', { l: T.welle, uv: .3 }); prism(k, [[-.3, 4], [12.3, 4], [6, 6]], -15.8, -12.2);
  // Containerkrane über dem Wasser
  const crane = x => { k.set('#ff8a1f', { g: .5, l: T.blech, uv: .3 }); for (const z of [5.4, 8.6]) for (const s of [-1, 1]) k.beam([x + s * 1.7, 0, z], [x + s * 1.4, 11, z], .42); for (const y of [4.6, 11]) for (const s of [-1, 1]) k.beam([x + s * 1.55, y, 5.4], [x + s * 1.55, y, 8.6], .34); for (const z of [5.4, 8.6]) k.beam([x - 1.6, 11, z], [x + 1.6, 11, z], .34); for (const s of [-1, 1]) { k.beam([x + s * .7, 11.4, 1.5], [x + s * .7, 11.4, 19], .36); } for (let z = 2; z < 19; z += 1.7) k.beam([x - .7, 11.4, z], [x + .7, 11.4, z + .8], .14); k.beam([x, 11, 7], [x, 15, 7], .4); k.beam([x, 15, 7], [x, 11.5, 18], .13); k.beam([x, 15, 7], [x, 11.5, 2], .13); k.set('#f4ead9', { g: .6 }).box(x, 10.4, 9.8, 1.3, 1.2, 1.3); k.set('#ffe2a8', { e: .8 }).box(x, 10.4, 10.48, 1, .6, .06); k.set('#ff4a3a', { e: .95, p: .8 }).ball(x, 15.2, 7, .2, 6); for (const z of [3, 12]) { k.set('#fff0cc', { e: .95 }).box(x, 11.1, z, .5, .15, .5); } k.light(x, 9.5, 6, '#ffe0a8', 9, 15); }; crane(3.9); crane(9.6);
  // Leuchtturm
  for (let i = 0; i < 5; i++) k.set(i % 2 ? '#f6eee0' : '#d8402a', { g: .4 }).push().move(-11.4, 0, 7.2).lathe([[1.15 - i * .12, i * 1.6], [1.03 - i * .12, (i + 1) * 1.6]], 18).pop(); k.set('#3a3c42').cyl(-11.4, 8.1, 7.2, 1, .2, 'y', 18); k.set('#fff2c4', { e: 1 }).cyl(-11.4, 8.8, 7.2, .5, 1.2, 'y', 14); k.set('#d8402a').push().move(-11.4, 9.4, 7.2).lathe([[.8, 0], [0, .9]], 16).pop();
  const L = new Glow(); L.band([0, 0, 0], [26, -2, 0], [0, .3, 0], [0, 3.2, 0], '#fff0c0', .62, 0); L.band([0, 0, 0], [26, -2, 0], [0, 0, .3], [0, 0, 3.2], '#fff0c0', .5, 0); const beam = add(new THREE.Mesh(L.finish(), M.glowKarte), false); beam.position.set(-11.4, 8.8, 7.2);
  // Schiff
  const s = new Kit(); s.set('#28323f', { g: .5 }); s.hull(0, -.9, 0, [[9.6, 1.5, 0, 0, '#b8382a'], [10.2, 2, 1.1, 0, '#28323f'], [11, 2.25, 2.7, 0]], 5, 40); s.set('#6d5a4c').box(0, 1.65, 0, 20.4, .1, 3.9); for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) { const h = 1 + (r() * 3 | 0); for (let q = 0; q < h; q++) s.set(C[r() * C.length | 0], { l: T.kiste, uv: .33 }).box(-7.4 + i * 3.2, 2.35 + q * 1.32, -.75 + j * 1.5, 3, 1.28, 1.35); } s.set('#f6eee0', { g: .5 }).box(8.4, 3.6, 0, 2, 3.8, 3.2); s.set('#ffd694', { e: .55, l: T.fenster, ph: .5, uv: .6 }).box(8.4, 4.7, 0, 2.06, .7, 3.26); s.set('#ff6a1f').cyl(9.6, 5.6, 0, .45, 2.4, 'y', 12); s.set('#2a2522').cyl(9.6, 6.6, 0, .47, .5, 'y', 12);
  const ship = add(s.mesh()); ship.position.set(6.6, -y0, 14.4); ship.scale.setScalar(.88);
  // Wer den Geheimweg findet, dem leuchtet das Schiff: Lichterkette, Lichtkreis im Wasser und ein Pfeil. fahrt.x schiebt es hinaus aufs Meer (karte.js)
  const f = new Glow(); f.disc([0, .1, 0], [15, 0, 0], [0, 0, 5.4], '#25f0d2', .62, 30); for (let i = 0; i <= 14; i++) { const x = -8.6 + i * 1.28; f.disc([x, 6.1 - 1 * sin(i / 14 * PI), 2.1], [.34, 0, 0], [0, .34, 0], i % 2 ? '#25f0d2' : '#ffd27e', 1, 8); } const licht = add(new THREE.Mesh(f.finish(), M.glowKarte), false); const pf = new Kit(); pf.set('#1fe6c8', { e: .9 }); for (const q of [-1, 1]) pf.push().move(q * .62, .5, 0).turn('z', q * .8).box(0, 0, 0, 2, .5, .5).pop(); const pfeil = add(pf.mesh(), false); licht.visible = pfeil.visible = false;
  const h = new Kit(); h.set('#2b2b2b').box(0, 0, 0, 2.2, .2, .9); for (const q of [-.9, .9]) h.beam([q, 0, 0], [q * .4, 6, 0], .06); h.set('#e8a52e', { l: T.kiste, uv: .33 }).box(0, -.8, 0, 3.1, 1.3, 1.3); const load = add(h.mesh());
  return t => { const an = fahrt.frei, X = 6.6 + fahrt.x; ship.position.x = X; licht.visible = an; pfeil.visible = an && fahrt.x < .1; licht.position.set(X, -y0, 14.4); pfeil.position.set(X - 1, 4.4 + abs(sin(t * 2.6)) * .9, 15); ship.position.y = -y0 + sin(t * .7) * .1; ship.rotation.z = sin(t * .55) * .008 + (fahrt.x > .1 ? .02 : 0); const q = (t * .09) % 1, w = q < .5 ? smooth(q / .42) : 1 - smooth((q - .5) / .42); load.position.set(3.9, 5 + 2.4 * sin(PI * w), 7 + 6.6 * w); load.rotation.z = sin(t * 1.7) * .03; beam.rotation.y = t * .7; };
}

export function plane(k, tail = '#ff6a1f') { // Nase zeigt nach −z
  k.set('#f6f2ea', { g: .75 }).push().turn('x', -PI / 2); k.lathe([[0, -5.4], [.28, -5], [.62, -3], [.78, -1], [.78, 3.6], [.6, 4.7], [.3, 5.25], [0, 5.45]], 20, false).pop();
  k.set('#223', { g: .9 }).box(0, .42, -4.55, .72, .26, .5); k.set('#ffe2a8', { e: .5 }); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) k.box(s * .765, .16, -2.9 + i * .72, .05, .22, .3);
  k.set('#dfe3e6', { g: .7 }); const wing = (x0, z0, x1, z1, c0, c1, y0, y1, th) => { for (const s of [-1, 1]) { const a = [s * x0, y0, z0], b = [s * x1, y1, z1]; for (const q of [1, -1]) { k.room(4, 6); const A = k.v(a[0], a[1] + q * th, a[2], 0, q, 0, 0, 0), B = k.v(b[0], b[1] + q * th * .4, b[2], 0, q, 0, 1, 0), C = k.v(b[0], b[1] + q * th * .4, b[2] + c1, 0, q, 0, 1, 1), D = k.v(a[0], a[1] + q * th, a[2] + c0, 0, q, 0, 0, 1); s * q > 0 ? (k.tri(A, C, B), k.tri(A, D, C)) : (k.tri(A, B, C), k.tri(A, C, D)); } k.beam([a[0], a[1], a[2]], [b[0], b[1], b[2]], th * 2); } };
  wing(.6, -1.4, 6, 1.6, 2.6, .8, -.25, .25, .1); wing(.3, 3.9, 2.3, 5, 1.2, .5, .3, .4, .05);
  k.set(tail, { g: .6 }); prism(k.push().turn('y', PI / 2), [[-3.6, .5], [-5.3, .5], [-5.7, 2.7], [-4.9, 2.7]].reverse(), -.08, .08); k.pop(); for (const s of [-1, 1]) { k.set(tail).push().move(s * 2.2, -.55, -.7).turn('x', -PI / 2).lathe([[.26, -.9], [.38, -.3], [.36, .8]], 14, false).pop(); k.set('#222').cyl(s * 2.2, -.55, -1.5, .3, .05, 'z', 12); }
  k.set('#222'); for (const [x, z] of [[0, -3.6], [-.7, .9], [.7, .9]]) k.cyl(x, -1.05, z, .26, .22, 'x', 10); k.set('#ff4a3a', { e: .95 }).ball(-6, .27, 2, .13, 6); k.set('#4aff8a', { e: .95 }).ball(6, .27, 2, .13, 6);
}

function airport(k, add, y0) {
  k.set('#8b8d92', { l: T.beton, uv: .12 }).box(-1, .04, -7, 27, .16, 11); k.set('#3a3d45', { l: T.beton, uv: .1, g: .3 }).box(4, .06, -15.4, 48, .2, 5.4); k.set('#f6f2ea'); for (let x = -18; x < 28; x += 3) k.box(x, .18, -15.4, 1.5, .03, .22); for (let i = 0; i < 6; i++) k.box(-18.5, .18, -17.4 + i * .8, 2, .03, .4);
  for (let x = -19; x < 28; x += 1.9) for (const z of [-18.2, -12.6]) k.set(z < -15 ? '#ffd694' : '#8fd8ff', { e: .95 }).ball(x, .25, z, .13, 5);
  // Halle mit geschwungenem Dach
  k.push().move(4.6, 0, -.6).scale(.74, .92, .9);
  k.set('#e9e4da', { g: .4 }); up(k, 3.6, 0, -5.6, 14, 1, 4.6); k.set('#ffd9a0', { e: .42, l: T.fenster, ph: .5, uv: .4, g: .9 }); up(k, 3.6, .9, -5.6, 13.4, 2.1, 4.1); const roof = []; for (let i = 0; i <= 16; i++) { const u = i / 16; roof.push([-4.4 + u * 16, 3 + 1.9 * sin(u * PI) + .4 * sin(u * PI * 3)]); } k.set('#f6f2ea', { g: .7 }); prism(k, [...roof.map(([x, y]) => [x, y]), ...[...roof].reverse().map(([x, y]) => [x, y + .35])], -8.8, -2.6); k.set('#ff6a1f', { e: .3 }).box(3.6, 3.15, -3.35, 7, .5, .12);
  for (const x of [-2.4, 0, 2.4, 4.8, 7.2, 9.6]) k.set('#d6d2c8').beam([x, 0, -2.9], [x, 3.7, -2.9], .16); k.pop();
  // Tower
  k.set('#e9e4da', { g: .4 }).hull(-9, 0, -6.4, [[1.3, 1.3, 0], [.85, .85, 5], [.8, .8, 9]], 3, 20); k.set('#ff6a1f').hull(-9, 9, -6.4, [[.85, .85, 0], [1.9, 1.9, .9]], 3, 24); k.set('#9fe8ff', { e: .5, g: .9 }).hull(-9, 9.9, -6.4, [[1.7, 1.7, 0], [2, 2, 1.3]], 3, 24); k.set('#e9e4da').hull(-9, 11.2, -6.4, [[2.2, 2.2, 0], [2.1, 2.1, .3], [0, 0, .5]], 3, 24); k.set('#c9ccd2').cyl(-9, 12.8, -6.4, .06, 2.4, 'y', 5); k.set('#ff4a3a', { e: .95, p: .9 }).ball(-9, 14, -6.4, .2, 6);
  // Hangar
  k.set('#7f8c94', { l: T.welle, uv: .3, g: .5 }).push().move(-15.4, 0, -8); const arc = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * PI; arc.push([cos(a) * 3.4, sin(a) * 3.8]); } prism(k, arc, -3, 3); k.set('#2c3036').box(0, 1.4, 3.02, 4.6, 2.8, .1); k.pop();
  k.push().move(-3.6, 1.3, -4.6).turn('y', -2.2).scale(.86); plane(k, '#2f8f8a'); k.pop(); k.push().move(-13.4, 1.3, -1.2).turn('y', -1.9).scale(.7); plane(k, '#d9482a'); k.pop();
  k.light(7, 2, -2, '#ffd9a0', 6, 10); k.light(-9, 9, -4, '#9fe8ff', 3, 6);
  const f = new Kit(); plane(f); const jet = add(f.mesh(), false); jet.rotation.order = 'YZX';
  return t => { const T = 11, p = (t % T) / T, e = p * p, x = -17 + e * 118, lift = Math.max(0, x - 3), y = 1.4 + lift ** 1.45 * .11, tilt = Math.min(.3, lift * .03); jet.position.set(x, y, -15.4 + lift ** 1.7 * .012); jet.rotation.set(tilt, -PI / 2, -Math.min(.35, lift * .012)); jet.visible = x < 90; };
}
export const BUILD = [works, bridge, dam, city, park, harbour, airport];
