// ── Fahrzeuge und Baustellen der Brücke ───────────────────────────────────────
// Vorn ist -z. Fahrzeuge in Fahrtrichtung zeigen dem Spieler ihr Heck, der Gegenverkehr seine Scheinwerfer.
import { TEX as T } from './gl.js';
import { Glow } from './kit.js';

export const YELLOW = '#ffc21a', CYAN = '#1fe6ff', RED = '#ff2a3c';
const DARK = '#22262b', STEEL = '#7f8a94', GLAS = '#10161d', PI = Math.PI;
export const LEN = 18; // so lang ist ein Lkw im Modell, im Spiel wird er passend gestreckt

const wheels = (k, zs, x = .92, r = .5) => { for (const z of zs) for (const s of [-1, 1]) { k.set('#15171a', { g: .3 }).cyl(s * x, r, z, r, .34, 'x', 16); k.set('#9aa2a8', { g: .9 }).cyl(s * (x + .15), r, z, r * .52, .08, 'x', 12); } };
const lamp = (k, x, y, z, c, w = .3, h = .16) => k.set(c, { e: .9 }).rbox(x, y, z, w, h, .08, .03, 1);
// Dach als Laufweg: Riffelblech mit hellen Kanten und Pfeilen
const roof = (k, z0, z1, top) => {
  const L = z0 - z1, z = (z0 + z1) / 2; k.set('#79828b', { l: T.riffel, g: .6, uv: .4 }).box(0, top - .04, z, 2.16, .08, L, 'u'); k.set('#fff0cf', { e: .5 }); for (const s of [-1, 1]) k.box(s * 1.04, top + .02, z, .08, .06, L, 'u');
  k.set(YELLOW, { e: .4 }); for (let q = z0 - 2; q > z1 + 1; q -= 3) for (const s of [-1, 1]) k.group(s * .24, top + .015, q, () => k.turn('y', s * -.75).box(0, 0, 0, .74, .02, .15, 'u'));
};
const cab = (k, z, color) => { // Fahrerhaus, von hinten kaum zu sehen
  k.set(color, { g: .8 }).rbox(0, 1.6, z, 2.12, 2.1, 2.5, .22, 3); k.set(GLAS, { g: 1 }).rbox(0, 1.95, z - 1.12, 1.86, .8, .36, .1, 2); for (const s of [-1, 1]) { k.rbox(s * 1.02, 1.95, z - .2, .1, .68, 1, .04, 1); k.set(DARK, { g: .6 }).rbox(s * 1.32, 1.9, z - 1.1, .18, .56, .1, .05, 1); k.set(GLAS, { g: 1 }); }
};
export const truck = (color, side, tex = T.welle) => k => {
  k.set('#33383e', { g: .4, l: T.blech }).box(0, .72, -9, 1.5, .3, 17.6); wheels(k, [-1.7, -3, -12.6, -16.4]); cab(k, -16.6, side);
  k.set(color, { g: .55, l: tex, uv: .3 }).box(0, 1.76, -7.3, 2.16, 1.8, 14.6, 'u'); k.set(DARK, { g: .5 }).box(0, .84, -7.3, 2.2, .14, 14.6);
  k.set(side, { g: .5 }); for (const s of [-1, 1]) k.box(s * 1.09, 1.75, -7.3, .03, .5, 9); roof(k, 0, -LEN, 2.7); k.set('#4a525a', { g: .5 }).box(0, 2.5, -15.1, 1.9, .34, 1);
  // Heck: Türen, Warnstreifen, Rücklichter, gelbe Oberkante heißt springen
  k.set('#4c545c', { g: .7 }); for (const x of [-.5, 0, .5]) k.box(x, 1.76, .04, .05, 1.66, .06); k.set('#ffffff', { l: T.warn, uv: .5, g: .5 }).box(0, .62, .06, 2.1, .26, .1); for (const s of [-1, 1]) lamp(k, s * .86, .92, .06, RED, .3, .18);
  k.set(YELLOW, { e: .85 }).rbox(0, 2.68, .05, 2.2, .16, .16, .05, 1);
};
export const ramp = k => { // Autotransporter: die Auffahrt liegt auf der Straße
  const R = LEN / 3; k.set('#33383e', { g: .4, l: T.blech }).box(0, .72, -12, 1.5, .3, 11.6); wheels(k, [-8, -9.3, -13, -16.4]); cab(k, -16.6, '#e8641b');
  k.set('#8b949c', { l: T.riffel, g: .6, uv: .4 }).face([-1.08, .04, .1], [2.16, 0, 0], [0, 2.66, -R - .1], 2, 6); k.set('#4a525a', { g: .4 }).face([1.08, -.06, .1], [-2.16, 0, 0], [0, 2.66, -R - .1], 2, 6);
  for (const s of [-1, 1]) { k.set(YELLOW, { e: .8 }).beam([s * 1.08, .12, .1], [s * 1.08, 2.76, -R], .12); k.set('#e8641b', { g: .6, l: T.blech }); k.box(s * 1.04, 1.5, -10.4, .12, .16, 8.8); for (const z of [-R, -8.8, -11.6, -14.6]) k.box(s * 1.04, 1.7, z, .16, 1.9, .16); k.beam([s * 1.04, .9, -R], [s * 1.04, 2.6, -8.8], .12); }
  k.set(YELLOW, { e: .75 }); for (let i = 0; i < 4; i++) { const u = (i + .6) / 4.4; for (const s of [-1, 1]) k.group(s * .3, u * 2.66 + .1, -u * R, () => k.turn('x', Math.atan2(2.66, R)).turn('y', s * -.75).box(0, 0, 0, .84, .03, .2, 'u')); }
  // Zwei Autos auf der unteren Ebene
  for (const [z, c] of [[-8.6, '#2f7fb8'], [-12.6, '#d8c23a']]) { k.set(c, { g: .9 }).rbox(0, 1.2, z, 1.6, .4, 3.2, .15, 2); k.set(GLAS, { g: 1 }).rbox(0, 1.52, z, 1.3, .36, 1.6, .14, 2); }
  roof(k, -R, -LEN, 2.7); for (const s of [-1, 1]) lamp(k, s * .86, .62, -.1, RED, .24, .12);
};
export const car = k => { // Sportwagen, Schnauze nach +z
  k.set('#ffffff', { g: .95 }).hull(0, .26, 2.2, [[.86, 2.2, 0, -2.2], [.95, 2.28, .2, -2.2], [.93, 2.2, .42, -2.2], [.78, 1.5, .56, -2.5]], 4, 24); k.set(GLAS, { g: 1 }).hull(0, .8, 0, [[.76, 1.35, 0, -.3], [.6, .8, .42, -.45]], 3.4, 20); k.set('#ffffff', { g: .95 }).rbox(0, 1.22, -.46, 1.12, .06, 1.2, .03, 1);
  k.set(DARK, { g: .5 }).rbox(0, .4, 2.24, 1.2, .2, .12, .04, 1); wheels(k, [1.35, -1.4], .86, .36);
};
export const van = k => { // langsamer Lieferwagen, man sieht das Heck
  k.set('#ffffff', { g: .8 }).rbox(0, 1.42, -2.3, 2.06, 2.1, 4.6, .24, 3); k.set(GLAS, { g: 1 }); for (const s of [-1, 1]) k.rbox(s * .46, 1.86, .0, .72, .6, .06, .05, 1); k.set(DARK, { g: .5 }).rbox(0, .52, .02, 2.06, .28, .2, .06, 1); k.box(0, 1.4, .02, .04, 1.7, .05);
  k.rbox(0, 2.55, -2.2, 1.5, .1, 3, .04, 1); wheels(k, [-.9, -3.7], .88, .42);
};
export const wrong = k => { // Lkw auf der falschen Spur, Front nach +z
  k.set('#b8262c', { g: .85 }).rbox(0, 1.85, -1.2, 2.2, 2.7, 2.6, .24, 3); k.set(GLAS, { g: 1 }).rbox(0, 2.35, .06, 1.9, .86, .16, .1, 2); k.set('#c9d0d6', { g: 1 }).rbox(0, 1.25, .12, 1.3, .86, .12, .05, 1); k.set(DARK, { g: .7 }); for (let i = 0; i < 4; i++) k.box(0, .96 + i * .2, .2, 1.2, .07, .04); k.set('#c9d0d6', { g: 1 }).rbox(0, .58, .16, 2.2, .34, .3, .1, 2);
  for (const s of [-1, 1]) k.cyl(s * 1.16, 2.5, -2.3, .09, 2.6, 'y', 10); k.set('#ffb03a', { e: .9 }); for (const x of [-.7, -.35, 0, .35, .7]) k.rbox(x, 3.26, -.1, .18, .1, .12, .03, 1);
  k.set('#5a3036', { g: .5, l: T.welle, uv: .3 }).box(0, 1.98, -9, 2.2, 2.7, 12.4); wheels(k, [-.9, -4.4, -12.6, -13.9]);
};
export const sign = k => { // Absperrtafel auf Rädern: rotes Lichtkreuz heißt ausweichen
  k.set(DARK, { g: .5 }).box(0, .5, -.5, 1.7, .18, 1.6); wheels(k, [-.6], .86, .34); for (const s of [-1, 1]) k.beam([s * .7, .5, -1.1], [s * .7, 2, -.1], .1);
  k.set('#f3efe6', { l: T.warn, uv: .32, g: .4 }).rbox(0, .84, .06, 2.1, .42, .1, .03, 1); k.set('#1a1d21', { g: .5 }).rbox(0, 2.02, 0, 2.1, 1.86, .16, .08, 2); k.set('#c9d0d6', { g: .8 }).rbox(0, 2.02, -.05, 2.22, 1.98, .1, .1, 2);
  k.set(RED, { e: 1, p: .35 }); for (const s of [-1, 1]) for (let i = -3; i <= 3; i++) k.cyl(i * .23 * s, 2.02 + i * .23, .1, .092, .06, 'z', 10); for (const s of [-1, 1]) { k.set('#ffa01e', { e: 1, p: .8, ph: s > 0 ? .5 : 0 }).cyl(s * .8, 3.12, 0, .16, .14, 'z', 14); }
};
export const fence = w => k => { // Bauzaun: gelb heißt springen
  const n = Math.max(1, Math.round(w / 2.3)); k.set(DARK, { g: .5 }); for (let i = 0; i <= n; i++) { const x = -w / 2 + w * i / n; k.box(x, .5, 0, .1, 1, .1); k.box(x, .06, 0, .2, .12, .9); }
  k.set('#ffc21a', { l: T.warn, uv: .42, g: .4, e: .1 }).rbox(0, .78, .02, w, .38, .08, .03, 1); k.rbox(0, .34, .02, w, .2, .08, .03, 1); k.set(YELLOW, { e: .8 }).rbox(0, 1.0, 0, w, .06, .1, .02, 1);
  for (let i = 0; i <= n; i++) k.set('#ffb020', { e: 1, p: .7, ph: (i % 2) * .5 }).cyl(-w / 2 + w * i / n, 1.2, 0, .11, .1, 'z', 12);
};
export const board = w => k => { // Schilderbrücke: türkis heißt rollen
  k.set('#4d565e', { g: .6, l: T.blech }); for (const s of [-1, 1]) k.box(s * (w / 2 + .16), 2.5, 0, .26, 5, .34); k.box(0, 4.7, -.1, w + .5, .24, .3); k.box(0, 1.62, -.1, w + .3, .16, .24); for (let i = 0; i < w; i++) k.beam([-w / 2 + i, 1.7, -.1], [-w / 2 + i + 1, 4.6, -.1], .09);
  const n = Math.max(1, Math.round(w / 2.3)); for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 2.3; k.set('#e9eef0', { g: .4 }).rbox(x, 3.14, .1, 2.16, 2.3, .08, .1, 2); k.set('#0b5676', { g: .5, e: .02 }).rbox(x, 3.14, .15, 2.02, 2.16, .06, .08, 2); k.set(CYAN, { e: .7, p: .5 }).box(x, 3.4, .2, .22, 1, .03); for (const s of [-1, 1]) k.group(x + s * .27, 2.72, .2, () => k.turn('z', s * .8).box(0, 0, 0, .86, .22, .03)); }
  k.set(CYAN, { e: .9 }).rbox(0, 1.46, .1, w + .2, .1, .16, .03, 1);
};
export const slab = k => { // Stück Fahrbahn, das abbricht
  k.set('#33383f', { l: T.bahn, uv: .13, g: .4 }).box(0, -.3, 0, 3.4, .6, 3.3); k.set('#ff7a20', { e: .75, p: .5 }); k.box(0, .012, 1.62, 3.4, .02, .07, 'u'); k.box(1.66, .012, 0, .07, .02, 3.3, 'u'); k.set('#7a5a44', { g: .5 }); for (const x of [-1.2, 0, 1.2]) k.box(x, -.34, 1.9, .07, .07, .6);
};
// Leuchtflächen: Scheinwerfer mit Lichtteppich auf der Straße, Rücklichter, Schatten
export const beams = y => { const g = new Glow(); for (const s of [-1, 1]) { g.disc([s * .66, y, .3], [1.05, 0, 0], [0, 1.05, 0], '#fff0cc', .95, 16); g.disc([s * .66, y, .34], [2.7, 0, 0], [0, .22, 0], '#ffe0a8', .5, 12); g.band([s * .6, .05, 1], [s * .75, .05, 17], [.5, 0, 0], [1.3, 0, 0], '#ffe2a8', .62, 0); } return g.finish(); };
export const tails = () => { const g = new Glow(); for (const s of [-1, 1]) g.disc([s * .84, .98, .12], [.75, 0, 0], [0, .75, 0], '#ff2030', .85, 14); g.band([0, .05, .2], [0, .05, 5], [1, 0, 0], [1.4, 0, 0], '#ff2030', .5, 0); return g.finish(); };
export const shade = () => { const g = new Glow();
  // weiches Rechteck von z = 0.6 bis -1.03 (in Längen des Fahrzeugs)
  const X = [-1.75, -1, 1, 1.75], Z = [.03, -.02, -.98, -1.05], a = (i, j) => (i === 1 || i === 2) && (j === 1 || j === 2) ? .72 : 0, id = Z.map((z, j) => X.map((x, i) => g.v([x, .035, z], '#000000', a(i, j)))); for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) g.i.push(id[j][i], id[j][i + 1], id[j + 1][i], id[j][i + 1], id[j + 1][i + 1], id[j + 1][i]); return g.finish(); };
