// ── Kulisse: acht Hallen ──────────────────────────────────────────────────────
// Jede Halle besteht aus Feldern von etwa 16 Einheiten. x = rechts, y = oben, z = die Halle entlang (vorn ist -z).
// Alles Unbewegte wird zu großen Netzen verschmolzen, Bewegtes kommt aus Vorräten (Pool).
import { THREE, M, TEX, U, rng } from './gl.js';
import { Kit, Glow, Pool } from './kit.js';
import { newFrame, curve, smooth, clamp } from './path.js';
import { dollGeometry } from './robot.js';

const T = TEX, PI = Math.PI, W = 3.45; // halbe Fahrbahnbreite
const DARK = '#2a2e33', STEEL = '#6d7780';

function shell(k, w, bot, top, wall, floor, roof) {
  if (wall) { k.set(...wall).face([-w, bot, 0], [0, 0, -16], [0, top - bot, 0], 3, Math.ceil((top - bot) / 6)); k.face([w, bot, -16], [0, 0, 16], [0, top - bot, 0], 3, Math.ceil((top - bot) / 6)); }
  if (floor) k.set(...floor).face([-w, bot, 0], [2 * w, 0, 0], [0, 0, -16], Math.ceil(w / 2.6), 4);
  if (roof) k.set(...roof).face([-w, top, -16], [2 * w, 0, 0], [0, 0, 16], Math.ceil(w / 4), 3);
}
function truss(k, w, y, z, h = 2, t = .28) { // Fachwerk quer durch die Halle
  k.box(0, y, z, 2 * w, t, t); k.box(0, y - h, z, 2 * w, t, t); const n = Math.round(w / 1.6);
  for (let i = 0; i < n; i++) { const x0 = -w + 2 * w * i / n, x1 = -w + 2 * w * (i + 1) / n; k.beam([x0, i % 2 ? y : y - h, z], [x1, i % 2 ? y - h : y, z], t * .6); }
}
function lampRow(k, g, x, y, z, color, power, range, cone = 0, len = 6) {
  k.set(DARK, { g: .5 }).box(x, y + .25, z, 1.3, .3, len + .5); k.set(color, { e: .75 }).box(x, y + .06, z, .9, .1, len); k.light(x, y - .4, z, color, power, range);
  if (cone) g.band([x, y, z], [x, y - 17, z], [.6, 0, 0], [5.5, 0, 0], color, cone, 0);
}
const pylon = (k, track, bot, z, color = STEEL) => { // Stütze vom Boden bis unter die Bahn
  const [x, y, ux, uy] = track(-z); if (uy < .9) return; const top = y - .9;
  k.set(color, { g: .5, l: T.blech }).box(x, (top + bot) / 2, z, 1.3, top - bot, 1.3); k.box(x, bot + .4, z, 2.6, .8, 2.6); k.set(DARK, { g: .5 }).box(x, top + .1, z, 5.6, .5, 1.6); for (const s of [-1, 1]) k.beam([x, top - 2.6, z], [x + s * 2.6, top, z], .4);
};

// ── Bauanleitungen ────────────────────────────────────────────────────────────
const ZONES = {
  montage: {
    box: [22, -10, 24], // halbe Breite, Boden, Decke
    bay(k, g, i, c) {
      const w = 22, b = -10, t = 24; shell(k, w, b, t, ['#7d7468', { l: T.beton }], ['#6f675d', { l: T.beton, g: .7 }], ['#4a4640', { l: T.welle }]);
      k.set('#39434b', { l: T.blech, g: .5 }); for (const s of [-1, 1]) { k.box(s * 21, 7, 0, 1.6, 34, 1.6); k.set('#e8a21a', { l: T.warn, uv: .3 }).box(s * 21, b + 1.4, 0, 1.75, 2.8, 1.75); k.set('#39434b', { l: T.blech, g: .5 }); }
      k.set('#454f57', { g: .5 }); truss(k, w, t - .6, 0, 2.6, .34); k.box(-12, t - 3.4, -8, .4, .4, 16); k.box(12, t - 3.4, -8, .4, .4, 16);
      // Fensterband rechts: Morgensonne fällt schräg durch die Halle
      k.set('#31373c', { l: T.blech }).box(21.7, 13.5, -8, .7, 13, 13.6); k.set('#ffd08a', { e: .62, l: T.fenster, uv: .1 }).box(21.5, 13.5, -8, .5, 11, 12); k.light(15, 13, -8, '#ffc070', 3.6, 32);
      if (i % 2) { g.band([21, 17, -8], [-13, b, -8], [0, 0, 5.4], [0, 0, 6.6], '#ffb765', .30, .02); g.band([21, 12, -8], [-1, b, -8], [0, 0, 5.4], [0, 0, 6.6], '#ffb765', .22, .02); }
      lampRow(k, g, 0, 18.5, -8, '#ffe2b0', 3, 30, .16);
      k.set('#e8a21a', { l: T.warn, uv: .25, g: .6 }).box(-7.2, b + .03, -8, .5, .06, 16); k.box(7.2, b + .03, -8, .5, .06, 16);
      for (const s of [-1, 1]) { // Fließband mit Robotern
        k.set('#d4622a', { g: .6, l: T.blech }).box(s * 11.5, -5.3, -8, 3.4, .5, 16); k.set('#1d2024', { g: .4, l: T.riffel }).box(s * 11.5, -4.98, -8, 2.9, .2, 16); k.set(STEEL, { g: .7 }); for (const z of [-2, -10]) { k.box(s * 10.2, -7.7, z, .4, 4.6, .4); k.box(s * 12.8, -7.7, z, .4, 4.6, .4); }
        k.set('#ffb14a', { e: .6, p: .5, ph: i * .25 }).box(s * 9.75, -5.2, -8, .08, .14, 15);
        for (let j = 0; j < 3; j++) c.move('doll', s * 11.5, -4.88, -j * 5.333, (m, t) => { const z = ((t * 1.6) % 5.333); m.makeRotationY(s * PI / 2); m.elements[14] = z * s; }, 150, () => 0);
        k.set('#39434b', { g: .5, l: T.technik }).box(s * 16.4, b + 1.2, -8, 2.6, 2.4, 2.6); k.light(s * 13, 1, -8, '#ff9a4a', 1.6, 15);
        c.move('armA', s * 16.4, b + 2.4, -8, (m, t) => { m.makeRotationY((s > 0 ? PI / 2 : -PI / 2) + Math.sin(t * .8 + i) * .5); m.multiply(c.tmp.makeRotationX(-.5 + Math.sin(t * 1.6 + i * 2) * .22)); }, 220);
        c.move('armB', s * 16.4, b + 2.4, -8, (m, t) => { m.makeRotationY((s > 0 ? PI / 2 : -PI / 2) + Math.sin(t * .8 + i) * .5); m.multiply(c.tmp.makeRotationX(-.5 + Math.sin(t * 1.6 + i * 2) * .22)).multiply(c.tmp.makeTranslation(0, 7, 0)).multiply(c.tmp.makeRotationX(-1.75 + Math.sin(t * 1.6 + i * 2 + 1) * .3)); }, 220);
        k.set(s > 0 ? '#8c4a2c' : '#4e6a72', { g: .7 }).pipe([[s * 20, 4.5, 0], [s * 20, 4.5, -16]], .55, 10); k.set('#9aa2a8', { g: .8 }).pipe([[s * 20.2, 3.1, 0], [s * 20.2, 3.1, -16]], .3, 8);
      }
      if (i % 3 === 1) { k.set('#e8641b', { g: .6, l: T.blech }).box(0, 15.5, -3, 40, 1.6, 1.2); k.set(DARK).box(-7 + i % 4 * 4, 14.2, -3, 2, 1.2, 2); k.set(STEEL, { g: .8 }).beam([-7 + i % 4 * 4, 14, -3], [-7 + i % 4 * 4, 10, -3], .07, 6); }
      if (i % 2) pylon(k, c.track, b, -8);
    }
  },
  presse: {
    box: [20, -14, 30],
    bay(k, g, i, c) {
      const w = 20, b = -14, t = 30, P = '#2c665e', D = '#1f3f3c'; shell(k, w, b, t, ['#33504c', { l: T.blech, g: .5 }], ['#3a403e', { l: T.riffel, g: .6 }], ['#22302e', { l: T.welle }]);
      k.set(D, { l: T.blech }); truss(k, w, t - 1, -8, 3, .4); lampRow(k, g, 0, 24, -8, '#dcffe9', 3.4, 34, .15, 9);
      for (const s of [-1, 1]) if (i % 2) { // Presse
        const x = s * 13; k.set(P, { l: T.technik, g: .55, uv: .24 }); for (const z of [-3, -13]) k.box(x + s * 1.5, 3, z, 5.5, 34, 3); k.box(x, 17.5, -8, 8.5, 7, 13); k.set('#e0a51c', { l: T.warn, g: .6, uv: .2 }).box(x, 13.6, -8, 8.7, .9, 13.2);
        k.set(D, { l: T.blech, g: .5 }).box(x, b + 3.2, -8, 8.5, 6.4, 13); k.set(STEEL, { g: .8, l: T.blech }).box(x, b + 7, -8, 7.4, 1.2, 9);
        k.set('#d9e0dc', { g: .95 }); for (const z of [-5.5, -10.5]) k.cyl(x, 8.5, z, .7, 12, 'y', 14);
        k.set('#ff7420', { e: .9 }).box(x, b + 7.9, -8, 4.4, .7, 5); k.light(x - s * 2, b + 10, -8, '#ff6a1c', 7, 22); g.disc([x - s * .5, b + 9, -8], [0, 5, 0], [0, 0, 7], '#ff6a1c', .3);
        const o = (i >> 1) % 2; c.move('ram', x, 0, -8, (m, t, beat) => { const q = ((beat + o) / 2 % 1 + 1) % 1, y = q < .12 ? 1 - (q / .12) ** 2 : smooth((q - .3) / .6); m.makeTranslation(0, -4.6 + y * 8, 0); }, 260);
        c.spark(x - s * 3, b + 8.6, -8, 2, o);
      } else { // Zahnräder an der Wand
        k.set(D, { l: T.technik, uv: .22 }).box(s * 18.6, 2, -8, 2.4, 26, 15); k.set('#ffc34a', { e: .55, p: .5, ph: i * .125 }).box(s * 17.3, 12, -8, .1, .3, 12); k.light(s * 14, 10, -8, '#ffd27a', 1.8, 16);
        c.move('gear', s * 16.6, 5, -5, (m, t, beat) => { m.makeRotationY(PI / 2); m.multiply(c.tmp.makeRotationZ(beat * .196 * s)); }, 260); c.move('gear', s * 16.6, -3.5, -10.8, (m, t, beat) => { m.makeRotationY(PI / 2); m.multiply(c.tmp.makeRotationZ(-beat * .196 * s + .1)); }, 260);
        k.set('#b7772c', { g: .8 }).pipe([[s * 19, 18, 0], [s * 19, 18, -16]], .9, 10);
      }
      k.set('#8a9a94', { g: .75 }); for (const s of [-1, 1]) k.pipe([[s * 6, 27, 0], [s * 6, 27, -16]], .5, 8);
      if (i % 2) pylon(k, c.track, b, -8);
    }
  },
  guss: {
    box: [34, -16, 56],
    bay(k, g, i, c) {
      const w = 34, b = -20, t = 56, R = '#3a2c28'; shell(k, w, b, t, ['#5a3a2f', { l: T.ziegel, uv: .12, g: .3 }], null, ['#1d1816', { l: T.welle }]); c.lava(34, -16);
      k.set('#26211f', { l: T.blech, g: .5 }); truss(k, w, 40, -4, 5, .6); for (const s of [-1, 1]) { k.box(s * 31, 18, 0, 4, 76, 3.4); k.beam([s * 30, 26, 0], [s * 12, 40, -4], .9); }
      for (const s of [-1, 1]) k.light(s * 17, -12, -8, '#ff5a14', 9, 42); k.light(0, -13, -8, '#ff6a1c', 5, 26);
      if (i % 2) for (const s of [-1, 1]) { // Hochofen mit Abstich
        const x = s * 25; k.set(R, { l: T.blech, g: .5, uv: .14 }).push().move(x, -20, -8).lathe([[8, 0], [8.5, 10], [6.5, 22], [5, 34], [5.6, 38], [3, 44]], 18).pop(); k.set('#17120f', { g: .5 }); for (const y of [-8, 3, 13]) k.push().move(x, y, -8).turn('x', PI / 2).ring(0, 0, 0, y < 0 ? 8.5 : y < 5 ? 7.6 : 6, [.5, .9], 18, 0, 0, PI * 2, true).pop();
        k.set('#ff8a2a', { e: 1 }).push().move(x - s * 7.6, -4, -8).turn('y', s * -PI / 2).cyl(0, 0, 0, 1.7, .7, 'z', 16).pop(); k.light(x - s * 11, -3, -8, '#ff7a20', 14, 30); g.disc([x - s * 9, -4, -8], [0, 7, 0], [0, 0, 7], '#ff7a20', .42);
        k.set('#ff7d1e', { e: 1 }).push().move(x - s * 9.4, -10.3, -8).turn('z', s * -.16).box(0, 0, 0, .9, 13, 1.5, 'tu').pop(); g.band([x - s * 9, -4, -8], [x - s * 10, -16, -8], [0, 0, 2.6], [0, 0, 4], '#ff6a1a', .5, .5);
        k.set('#4d4440', { g: .6, l: T.blech }).pipe([[x, 24, -8], [x, 30, -8], [x - s * 6, 34, -8], [x - s * 6, 34, -16]], 1.6, 10); c.spark(x - s * 10, -15, -8, 1, 0, 3);
      } else for (const s of [-1, 1]) { // Kübel an Ketten
        const y = 10 + (i % 4) * 2; c.move('ladle', s * 16, y, -8, (m, t) => m.makeRotationZ(Math.sin(t * .9 + i) * .09), 330); k.set('#171312', { g: .7 }); for (const q of [-1, 1]) k.beam([s * 16 + q * 2.2, y + 5, -8], [s * 16 + q * .6, 40, -8], .22); k.light(s * 16, y + 1, -8, '#ff7a20', 7, 24);
        k.set('#40352f', { l: T.blech }).box(s * 13, 38, -8, 5, 1, 16); k.set('#ff7d1e', { e: 1 }).box(s * 20.5, (y - 16) / 2 - 2, -8, .7, y + 12, .7, 'tu'); g.band([s * 20.5, y - 2, -8], [s * 20.5, -16, -8], [1.6, 0, 0], [3, 0, 0], '#ff6a1a', .5, .7);
      }
      if (i % 2 === 0) pylon(k, c.track, b, -3, '#3b322e');
    }
  },
  kern: {
    box: [30, -30, 30],
    bay(k, g, i, c) {
      const R = 30, A = '#aebcbf', D = '#26363a'; k.us = .1;
      // Schacht: zwölfeckig, helle Platten, dazwischen Lichtschlitze
      for (let n = 0; n < 12; n++) k.group(0, 0, 0, () => { k.turn('z', n / 12 * 2 * PI); k.set(n % 3 ? A : D, { l: n % 3 ? T.blech : T.technik, g: .65, uv: n % 3 ? .12 : .24, ao: .8 }).box(0, -R - .5, -8, 14.8, 1, 13.6); k.set('#2cf0f5', { e: .55, p: .8, ph: n / 12 + i * .25 }).box(6.9, -R + .1, -8, .28, .3, 13); });
      k.set(D, { l: T.blech, g: .6 }).ring(0, 0, 0, R - .4, [2.6, 2.2], 24, 0, 0, PI * 2, true); k.set('#7ffaff', { e: .7, p: .6, ph: i * .25 }).ring(0, 0, 1.15, R - 1.9, [.35, .1], 24, 0, 0, PI * 2, true);
      for (let n = 0; n < 6; n++) { const a = n / 6 * 2 * PI + i * .3; k.light(Math.cos(a) * 23, Math.sin(a) * 23, -8, '#5fe9f0', 2.6, 20); } k.light(0, 0, -4, '#8ffaff', 5, 26); k.light(0, 0, -12, '#8ffaff', 5, 26);
      const [tx, ty] = c.track(0), [ux, uy] = c.track(16); if (Math.min(Math.hypot(tx, ty), Math.hypot(ux, uy)) < 10.5) return; // Lichtsäule in der Mitte, erst wenn die Bahn außen herum läuft
      k.set('#7ffaff', { e: .95, p: .3, ph: i * .25 }).cyl(0, 0, -8, 1.15, 16, 'z', 14, 1.15, false); k.set('#dfe8ea', { g: .8, l: T.blech }).ring(0, 0, -1, 2.3, [.9, 1.6], 18, 0, 0, PI * 2, true); for (let n = 0; n < 4; n++) { const a = n * PI / 2; k.set(STEEL, { g: .8 }).beam([Math.cos(a) * 2, Math.sin(a) * 2, -4], [Math.cos(a) * 2, Math.sin(a) * 2, -16], .18, 6); }
      for (let n = 0; n < 3; n++) { const a = n * PI / 3; g.band([0, 0, 0], [0, 0, -16], [Math.cos(a) * 7, Math.sin(a) * 7, 0], [Math.cos(a) * 7, Math.sin(a) * 7, 0], '#3fe6ee', .42, .42); }
      c.move('coil', 0, 0, -8, (m, t, beat) => m.makeRotationZ(beat * .39 * (i % 2 ? 1 : -1)), 300);
    }
  },
  rohr: {
    box: [9.5, -9.5, 9.5],
    bay(k, g, i, c) {
      const R = 9.4; for (let q = 0; q < 2; q++) k.group(0, 0, -8 * q, () => {
        for (let n = 0; n < 16; n++) if ((n + i * 3 + q) % 8 || true) k.group(0, 0, 0, () => { k.turn('z', n / 16 * 2 * PI); k.set((n + q) % 4 ? '#3b2329' : '#5d2c35', { l: (n + q + i) % 4 ? T.blech : T.technik, g: .7, uv: .2 }).box(0, -R - .4, -4, 3.75, .8, 7.3); });
        k.set('#1c1215', { g: .7, l: T.blech }).ring(0, 0, 0, R - .1, [1, 1.1], 28, 0, 0, PI * 2, true); const col = (i * 2 + q) % 4 === 0 ? '#ffd0b8' : '#ff3450';
        k.set(col, { e: .9, p: .72, ph: (i * 2 + q) * .125 }).ring(0, 0, 0, R - .72, [.2, .5], 32, 0, 0, PI * 2, true); for (let n = 0; n < 5; n++) { const a = n / 5 * 2 * PI + .3; k.light(Math.cos(a) * 6.5, Math.sin(a) * 6.5, 0, col, 1.9, 9); }
      });
      k.set('#8d4b52', { g: .85 }); for (const a of [.7, 2.5, 3.9]) k.pipe([[Math.cos(a) * 8.6, Math.sin(a) * 8.6, 0], [Math.cos(a) * 8.6, Math.sin(a) * 8.6, -16]], .26, 8);
    }
  },
  lager: {
    box: [30, -60, 34],
    bay(k, g, i, c) {
      const w = 30, b = -60, t = 34, r = c.rnd; shell(k, w, b, t, ['#c9c8c4', { l: T.welle, g: .4 }], ['#a9a7a2', { l: T.beton, g: .6 }], ['#dddcd8', { l: T.welle }]);
      k.set('#e9e7e2', { g: .5 }); truss(k, w, t - 1, 0, 3, .36); for (const x of [-9, 0, 9]) { k.set('#ffffff', { e: .8 }).box(x, 27, -8, 1.1, .2, 12); k.light(x, 25, -8, '#fff6e8', 2.4, 34); }
      const C = ['#c98b52', '#b87a45', '#d9a066', '#e0622a', '#d8d2c6', '#44545f', '#c98b52', '#efb23a'];
      for (const s of [-1, 1]) { k.set('#e2571f', { g: .6 }); for (const z of [0, -8]) for (const x of [13, 17.5]) k.box(s * x, -17, z, .36, 84, .36, 'tu'); for (const z of [0]) for (let y = -56; y < 22; y += 12) k.beam([s * 13, y, z], [s * 17.5, y + 6, z], .16);
        for (let y = -54; y < 24; y += 5.2) { k.set('#f0ede6', { g: .5 }).box(s * 13, y, -8, .3, .5, 16, 'fb'); k.box(s * 17.5, y, -8, .3, .5, 16, 'fb'); if (y < -40 && i % 2) continue;
          for (let z = -2; z > -16; z -= 4) if (r() < .84) { const h = 2 + r() * 2.2, q = C[r() * C.length | 0]; k.seg = 9; k.set(q, { l: T.kiste, uv: .27, g: .35 }).box(s * (15.3 + r() * .5), y + .25 + h / 2, z, 3.3, h, 3 + r() * .6, 'ub'); k.seg = 6; } if (r() < .5) k.set('#ff7a1f', { e: .7, p: .6, ph: r() }).box(s * 12.82, y, -4 - 8 * (r() * 2 | 0), .06, .2, 1); } }
      if (i % 3 === 1) { const s = i % 2 ? 1 : -1; k.set('#e2571f', { g: .6, l: T.blech }).box(s * 9.6, -17, -8, 1, 84, 1, 'tu'); c.move('crane', s * 9.6, 0, -8, (m, t) => { m.makeTranslation(0, Math.sin(t * .7 + i) * 16 - 4, 0); if (s < 0) m.multiply(c.tmp.makeRotationY(PI)); }, 300); }
      if (i % 2) { const [x, y] = c.track(8); k.set('#f0ede6', { g: .5, l: T.blech }).box(x, y - 1.5, -8, 26, 1, 1.4); for (const s of [-1, 1]) k.beam([x + s * 12.5, y - 1.5, -8], [x + s * 3, y - .6, -8], .3); }
      if (i % 2) g.band([-9, 27, -8], [-9, 0, -8], [3, 0, 0], [8, 0, 0], '#ffffff', .1, 0).band([9, 27, -8], [9, 0, -8], [3, 0, 0], [8, 0, 0], '#ffffff', .1, 0);
    }
  },
  turbine: {
    box: [27, -27, 27],
    bay(k, g, i, c) {
      const R = 27, A = '#3d4333', Y = '#c8f02c'; for (let n = 0; n < 14; n++) k.group(0, 0, 0, () => { k.turn('z', n / 14 * 2 * PI); k.set(n % 2 ? A : '#2b2f26', { l: n % 2 ? T.blech : T.technik, g: .65, uv: n % 2 ? .13 : .24 }).box(0, -R - .5, -8, 12.1, 1, 15.6); if (n % 2) k.set('#5c6450', { g: .8 }).box(0, -R + .5, -8, 1.3, 1, 15.6); });
      k.set('#1c1f18', { g: .7, l: T.blech }).ring(0, 0, 0, R - 1, [3, 2.6], 28, 0, 0, PI * 2, true); k.set(Y, { e: .7, p: .7, ph: i * .25 }).ring(0, 0, 1.4, R - 2.7, [.4, .16], 28, 0, 0, PI * 2, true);
      for (let n = 0; n < 5; n++) { const a = n / 5 * 2 * PI + i; k.light(Math.cos(a) * 21, Math.sin(a) * 21, -4, '#dfff6a', 3.4, 20); } k.light(0, 0, -8, '#f2ffd0', 2.4, 22);
      if (i % 2) { c.move('rotor', 0, 0, -8, (m, t, beat) => m.makeRotationZ(beat * .55 * (i % 4 === 1 ? 1 : -1)), 330); k.set(Y, { e: .5 }).ring(0, 0, -8, 25.6, [.5, 4.4], 28, 0, 0, PI * 2, true); }
      else for (let n = 0; n < 3; n++) { const a = n / 3 * 2 * PI + i * .5; k.set('#8c9582', { g: .85 }).pipe([[Math.cos(a) * 24, Math.sin(a) * 24, 0], [Math.cos(a) * 24, Math.sin(a) * 24, -16]], .9, 10); }
    }
  },
  tor: {
    box: [20, -7, 34],
    bay(k, g, i, c) {
      const w = 20, b = -7, t = 36, A = '#cbb894', B = '#b0813a'; shell(k, w, b, t, ['#c2ae8c', { l: T.blech, g: .45, uv: .12 }], ['#a3927a', { l: T.beton, g: .85, uv: .12 }], ['#8f7f66', { l: T.blech }]);
      for (const z of [0, -8]) { // Spitzbögen wie in einer Kathedrale
        k.set(A, { l: T.blech, g: .5 }); for (const s of [-1, 1]) { k.box(s * 18.6, 5, z, 2.4, 24, 1.5); let p = [s * 18.6, 17, z]; for (let n = 1; n <= 6; n++) { const a = n / 6 * PI / 2, q = [s * 18.6 * Math.cos(a), 17 + 15 * Math.sin(a), z]; k.beam(p, q, 1.3); p = q; } k.set(B, { g: .85 }).box(s * 17.2, 5, z, .5, 24, .7); k.set('#ffe0a0', { e: .7, p: .6, ph: (i * 2 + (z ? 1 : 0)) * .125 }).box(s * 16.9, 5, z, .12, 22, .22); k.set(A, { l: T.blech, g: .5 }); }
      }
      for (const s of [-1, 1]) { k.set('#ffe6b8', { e: .55, l: T.fenster, uv: .07 }).box(s * 19.8, 8, -4, .3, 17, 4.6); k.box(s * 19.8, 8, -12, .3, 17, 4.6); k.light(s * 14, 9, -4, '#ffd79a', 3.4, 26); k.light(s * 14, 9, -12, '#ffd79a', 3.4, 26); if (s > 0) g.band([19, 15, -8], [-8, b, -8], [0, 0, 5], [0, 0, 6.5], '#ffd28a', .26, .02);
        k.set('#8d7a5c', { l: T.blech, g: .5 }).box(s * 8.5, -4.6, -8, 5, 4.8, 16); k.set(B, { g: .85 }).box(s * 6.1, -2.4, -8, .3, .5, 16);
        for (let j = 0; j < 6; j++) c.move('doll', s * 8.1, -2.2, -j * 2.667, (m, t, beat) => { m.makeRotationY(s * PI / 2); m.elements[13] = c.lit > .5 ? Math.abs(Math.sin((beat + j * .5) * PI)) * .22 : 0; }, 130, (d) => clamp((26 - d) / 12)); }
      k.set(B, { g: .8 }).beam([0, 31.5, 0], [0, 31.5, -16], .5, 8);
    }
  }
};

// ── Bewegliche Teile ──────────────────────────────────────────────────────────
const MODELS = {
  doll: [150, null],
  armA: [60, k => { k.set('#e8641b', { g: .7 }).rbox(0, .2, 0, 2, 1.4, 2, .4, 2); k.rbox(0, 3.5, 0, 1.1, 7, 1.3, .35, 2); k.set(DARK, { g: .6 }).cyl(0, 7, 0, .95, 1.7, 'x', 16); k.cyl(0, .4, 0, 1.1, 2.3, 'x', 16); k.set('#d9dee2', { g: .9 }).beam([.75, 1.5, .5], [.75, 5.5, .5], .16, 8); }],
  armB: [60, k => { k.set('#e8641b', { g: .7 }).rbox(0, 3, 0, .9, 6, 1, .3, 2); k.set(DARK, { g: .6 }).cyl(0, 6.1, 0, .55, .9, 'x', 12); k.set('#d9dee2', { g: .9 }); for (const s of [-1, 1]) k.rbox(s * .38, 6.9, 0, .18, 1.3, .5, .06, 1); k.set('#ffd070', { e: .9, p: .6 }).ball(0, 6.6, .3, .14, 8); }],
  ram: [40, k => { k.set('#a4b0ad', { g: .8, l: T.blech }).box(0, 1.6, 0, 7, 3.2, 9); k.set('#2a3b39', { g: .6, l: T.blech }).box(0, 4.4, 0, 5, 2.6, 6); k.set('#ff6a1c', { e: .55 }).box(0, -.05, 0, 6, .14, 8); k.set('#e0a51c', { l: T.warn, uv: .3 }).box(0, .5, 0, 7.1, .8, 9.1); }],
  gear: [70, k => { k.set('#b88a34', { g: .85, l: T.blech, uv: .2 }).gear(0, 0, 0, 4.2, 1.3, 16, .14); k.set('#3a4643', { g: .7 }).cyl(0, 0, 0, 1.3, 2, 'z', 18); for (let n = 0; n < 5; n++) { const a = n / 5 * 2 * PI; k.set('#1d2524', { g: .3 }).cyl(Math.cos(a) * 2.7, Math.sin(a) * 2.7, 0, .62, 1.36, 'z', 14); } }],
  ladle: [44, k => { k.set('#4a3f3a', { l: T.blech, g: .6 }).push().move(0, -2.5, 0).lathe([[0, 0], [2.2, 0], [3, 5], [3.3, 5], [3.3, 5.5], [2.7, 5.5], [2.5, 4.4]], 20).pop(); k.set('#ffa030', { e: 1 }).cyl(0, 1.9, 0, 2.550, .1, 'y', 20); k.set('#221c1a', { g: .6 }).push().move(0, .6, 0).turn('x', PI / 2).ring(0, 0, 0, 3.050, [.4, .8], 20, 0, 0, PI * 2, true).pop(); for (const s of [-1, 1]) k.beam([s * 3.2, .6, 0], [s * 2.2, 5, 0], .4); }],
  coil: [44, k => { k.set('#e3eaec', { g: .85, l: T.blech }).ring(0, 0, 0, 4.3, [.9, 1.5], 28, 0, 0, PI * 1.55, true); k.set('#6ff6fb', { e: .8, p: .5 }).ring(0, 0, .8, 4.3, [.25, .1], 28, 0, 0, PI * 1.55, true); k.set('#22d6de', { e: .7 }).ring(0, 0, 0, 5.5, .1, 28, 6, 1, 4.4); }],
  rotor: [22, k => { k.set('#aeb59c', { g: .9, l: T.blech, uv: .12 }); for (let n = 0; n < 18; n++) k.group(0, 0, 0, () => k.turn('z', n / 18 * 2 * PI).move(0, 19.2, 0).turn('y', .62).box(0, 0, 0, 3.4, 9.6, .34)); k.set('#d8ff3a', { e: .55 }); for (let n = 0; n < 18; n++) k.group(0, 0, 0, () => k.turn('z', n / 18 * 2 * PI).move(0, 14.450, 0).turn('y', .62).box(0, 0, 0, 3.4, .12, .4)); k.set('#3a4030', { g: .8, l: T.blech }).ring(0, 0, 0, 14.2, [.8, 2.4], 36, 0, 0, PI * 2, true).ring(0, 0, 0, 24.2, [.9, 3], 36, 0, 0, PI * 2, true); }],
  crane: [14, k => { k.set('#e8621f', { g: .6, l: T.blech }).rbox(-1.5, 0, 0, 4, 1.4, 4.5, .3, 2); k.set('#f3f0ea', { g: .6 }).box(-1.5, -1, 0, 4.5, .2, 5); k.set('#c98b52', { l: T.kiste, uv: .27 }).box(-1.5, 2.2, 0, 2.8, 2.8, 3); k.set('#ffce4a', { e: .9, p: 1 }).ball(.8, 1, 1.8, .3, 10); }],
  pod: [40, k => { k.set('#2a3236', { g: .9 }).capsule(0, .9, 0, .75, 2.6, 'z', 14); k.set('#ffffff', { e: .7 }).rbox(0, 1.1, -1.6, .8, .3, .5, .12, 2); k.set('#ff5a2a', { e: .8 }).cyl(0, .9, 2.050, .35, .1, 'z', 12); }]
};

export class World {
  constructor(scene, path) {
    this.path = path; this.scene = scene; this.group = new THREE.Group(); scene.add(this.group); this.chunks = []; this.movers = []; this.sparks = []; this.f = newFrame(); this.tmp = new THREE.Matrix4(); this.a = new THREE.Matrix4();
    this.hall = (h, f) => path.hall(h, f);
    const names = path.level.zones; this.hz = names.map((_, i) => i ? path.hOf(path.B(i * 32)) : path.hMin); this.gateH = path.hOf(path.B(path.level.gate)); this.hz.push(this.gateH);
    this.pools = {}; for (const [n, [max, fn]] of Object.entries(MODELS)) { let g; if (fn) { const k = new Kit(3000); if (n === 'gear' || n === 'ladle') k.lod = .8; fn(k); g = k.geometry(); } else g = dollGeometry(); const p = this.pools[n] = new Pool(g, max); this.group.add(p.mesh); }
  }
  // Schrittweise bauen, damit der Ladebalken laufen kann
  *build() {
    const names = this.path.level.zones;
    for (let z = 0; z < names.length; z++) {
      const len = this.hz[z + 1] - this.hz[z], n = Math.round(len / 16), L = len / n;
      for (let i = 0; i < n; i += 4) { this.chunk(names[z], z, this.hz[z] + i * L, L, i, Math.min(4, n - i), i === 0, z === names.length - 1 && i + 4 >= n); yield (z + i / n) / names.length * .8; }
    }
    const out = this.path.total + 10; for (let s = this.path.sMin; s < out; s += 72) this.road(s, Math.min(s + 72, out)); for (let s = out; s < this.path.sMax - 1; s += 180) this.road(s, Math.min(s + 180, this.path.sMax - 1), true);
    yield .9;
    for (const st of this.path.level.strands) { const a = this.path.B(st.radius[0][0]), b = this.path.B(st.radius.at(-1)[0]); for (let s = a; s < b; s += 96) this.strand(st, s, Math.min(b, s + 96), a, b); }
    yield 1;
  }
  chunk(name, zone, h0, L, first, count, portal, last) {
    const k = new Kit(16000), g = new Glow(), Z = ZONES[name], lava = [], sz = L / 16, w = this, r = rng(zone * 997 + first * 13 + 5), path = this.path;
    const c = {
      rnd: r, tmp: new THREE.Matrix4(), lit: 0, track: d => path.local(path.sOf(this.h + d * sz)),
      move: (type, x, y, z, fn, view, tint) => { const h = this.h - z * sz; this.movers.push({ type, h, base: this.at(h, x, y), fn, view, tint, c }); },
      spark: (x, y, z, every, off, up = 0) => { const h = this.h - z * sz, { p, u, r: R } = path.hall(h, this.f); this.sparks.push({ h, p: [0, 1, 2].map(i => p[i] + R[i] * x + u[i] * y), every, off, up, n: -1 }); },
      lava: (hw, y) => lava.push([this.h, hw, y])
    };
    for (let i = 0; i < count; i++) { this.h = h0 + i * L; k.push().move(0, 0, -i * L).scale(1, 1, sz); const at = g.p.length; Z.bay(k, g, first + i, c); for (let q = at + 2; q < g.p.length; q += 3) g.p[q] = g.p[q] * sz - i * L; k.pop(); }
    if (portal && zone) this.portal(k, g, zone, name); if (!zone && !first) k.set('#7d7468', { l: T.beton }).box(0, 8, 0, 46, 40, 1);
    if (last) k.group(0, 0, -count * L, () => this.gateWall(k, g));
    const add = (geo, m, order = 0) => { const q = new THREE.Mesh(geo, m); q.matrixAutoUpdate = false; q.renderOrder = order; q.visible = false; this.group.add(q); this.chunks.push({ mesh: q, a: h0, b: h0 + count * L }); };
    add(k.finish(this.hall, h0), M.werk); if (g.i.length) add(g.finish(this.hall, h0), M.glow, 5);
    if (lava.length) { const P = [], V = [], I = [], F = this.f; lava.forEach(([h, hw, y]) => { for (let j = 0; j <= 2; j++) for (const s of [-1, 1]) { const q = h + j / 2 * L; path.hall(q, F); P.push(...[0, 1, 2].map(n => F.p[n] + F.r[n] * hw * s + F.u[n] * y)); V.push(hw * s, q); } const o = P.length / 3 - 6; for (const j of [0, 2]) I.push(o + j, o + j + 1, o + j + 3, o + j, o + j + 3, o + j + 2); });
      const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2)); G.setIndex(I); G.computeBoundingSphere(); add(G, M.lava); }
  }
  at(h, x, y) { const { p, t, u, r } = this.path.hall(h, this.f); return new THREE.Matrix4().set(r[0], u[0], -t[0], p[0] + r[0] * x + u[0] * y, r[1], u[1], -t[1], p[1] + r[1] * x + u[1] * y, r[2], u[2], -t[2], p[2] + r[2] * x + u[2] * y, 0, 0, 0, 1); }
  // Schott zwischen zwei Hallen mit Nummer: erst wenn man durch ist, sieht man die neue Halle ganz
  portal(k, g, zone, name) {
    const o = { x: 7.5, b: -4, t: 8.5 }, col = { presse: '#dcffe9', guss: '#ff8a2a', kern: '#6ff6fb', rohr: '#ff4a5c', lager: '#ffffff', turbine: '#d8ff3a', tor: '#ffe0a0' }[name], D = 1.5, H = 66;
    k.set('#3a4046', { l: T.blech, g: .5, uv: .1 }); k.box(-o.x - 26, 0, 0, 52, 2 * H, D); k.box(o.x + 26, 0, 0, 52, 2 * H, D); k.box(0, (o.t + H) / 2, 0, 2 * o.x, H - o.t, D); k.box(0, (o.b - H) / 2, 0, 2 * o.x, H + o.b, D);
    k.set('#20242a', { g: .7, l: T.blech }); for (const s of [-1, 1]) k.box(s * (o.x + .1), 2.2, .4, 1.4, 13.6, 2.6); k.box(0, o.t + .2, .4, 16.4, 1.4, 2.6); k.box(0, o.b - .2, .4, 16.4, 1.4, 2.6);
    k.set(col, { e: .95, p: .4 }); for (const s of [-1, 1]) k.box(s * (o.x - .66), 2.2, .9, .14, 12, .5); k.box(0, o.t - .56, .9, 13.4, .14, .5); k.box(0, o.b + .56, .9, 13.4, .14, .5);
    for (const s of [-1, 1]) { k.light(s * 5, 6, 5, col, 7, 26); k.light(s * 6, 6, -6, col, 6, 24); } g.disc([0, 2.2, -.5], [11, 0, 0], [0, 9, 0], col, .5, 20);
    // Nummer als Leuchtsegmente
    const SEG = ['1111110', '0110000', '1101101', '1111001', '0110011', '1011011', '1011111', '1110000', '1111111'], draw = (n, x) => [[0, 1, 1, .2], [.5, .5, .2, 1], [.5, -.5, .2, 1], [0, -1, 1, .2], [-.5, -.5, .2, 1], [-.5, .5, .2, 1], [0, 0, 1, .2]].forEach(([a, b, w, h], i) => { if (SEG[n][i] === '1') k.box(x + a * 2.4, 14 + b * 2.4, 1.1, w * 2.4 + .12, h * 2.4 + .12, .3); });
    k.set(col, { e: .85 }); draw(0, -2.3); draw(zone + 1, 2.3); k.light(0, 14, 4, col, 4, 16);
  }
  gateWall(k, g) { // Stirnwand am Ende: das große Tor, die Flügel sind beweglich
    k.set('#b9a47e', { l: T.blech, g: .5, uv: .1 }); k.box(-21, 12, 0, 22, 60, 3); k.box(21, 12, 0, 22, 60, 3); k.box(0, 34, 0, 20, 22, 3); k.box(0, -20, 0, 20, 34, 3);
    k.set('#b0813a', { g: .85, l: T.blech }); for (const s of [-1, 1]) k.box(s * 10.3, 10, 0, 1.6, 28, 4.4); k.box(0, 23.3, 0, 22, 1.6, 4.4); k.set('#ffe9c0', { e: 1 }); for (const s of [-1, 1]) k.box(s * 9.4, 10, 1.5, .2, 26, .6);
    k.light(0, 8, 10, '#ffe0b0', 14, 46); k.light(-6, 16, 6, '#ffe0b0', 8, 30); k.light(6, 16, 6, '#ffe0b0', 8, 30);
  }
  makeDoors() {
    this.doors = [-1, 1].map(s => { const k = new Kit(); k.set('#a98a52', { l: T.blech, g: .7, uv: .13 }).box(s * 5, 9, 0, 10, 28, 1.2); k.set('#e8b23a', { l: T.warn, g: .6, uv: .2 }).box(s * .5, 9, 0, 1, 28, 1.4); k.set('#6b5632', { l: T.technik, g: .7 }); for (const y of [0, 9, 18]) k.box(s * 5.5, y, .3, 7, 5, 1); const m = k.mesh(); m.matrixAutoUpdate = false; this.group.add(m); m.s = s; return m; });
  }

  road(s0, s1, far) {
    const n = Math.ceil((s1 - s0) / (far ? 1.8 : 1.2)), F = newFrame(), H = newFrame(), P = [], N = [], V = [], TN = [], HP = [], HN = [], HF = [], HU = [], I = [], path = this.path;
    // Querschnitt: Deck, Seiten, Unterseite. [x, y, nx, ny, u, oben?]
    const Q = [-W, -W / 2, 0, W / 2, W], c = [...Q.slice(1).flatMap((x, i) => [[Q[i], 0, 0, 1, 1], [x, 0, 0, 1, 1]]), [W, 0, 1, 0, 0], [W, -.42, 1, 0, 0], [W, -.42, 0, -1, 0], [-W, -.42, 0, -1, 0], [-W, -.42, -1, 0, 0], [-W, 0, -1, 0, 0]];
    for (let i = 0; i <= n; i++) {
      const s = s0 + (s1 - s0) * i / n; path.at(s, F); const h = path.hOf(s); path.hall(h, H); const d = [0, 1, 2].map(q => F.p[q] - H.p[q]), D = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      const lp = [D(d, H.r), D(d, H.u)], lr = [D(F.r, H.r), D(F.r, H.u), D(F.r, H.t)], lu = [D(F.u, H.r), D(F.u, H.u), D(F.u, H.t)];
      for (const [x, y, a, b, top] of c) {
        P.push(...[0, 1, 2].map(q => F.p[q] + F.r[q] * x + F.u[q] * y)); N.push(...[0, 1, 2].map(q => F.r[q] * a + F.u[q] * b)); V.push(x, s); TN.push(...(top ? [92, 96, 104, 255] : [84, 90, 98, 0]));
        HP.push(lp[0] + lr[0] * x + lu[0] * y, lp[1] + lr[1] * x + lu[1] * y, h + lr[2] * x); HN.push(...[0, 1, 2].map(q => lr[q] * a + lu[q] * b)); HF.push(...H.t); HU.push(...H.u);
      }
      if (i) for (let q = 0, m = c.length; q < m; q += 2) { const a = (i - 1) * m + q, b = i * m + q; I.push(a, a + 1, b, a + 1, b + 1, b); }
    }
    const G = new THREE.BufferGeometry(), A = (k, a, z) => G.setAttribute(k, new THREE.Float32BufferAttribute(a, z)); A('position', P, 3); A('normal', N, 3); A('uv', V, 2); A('hp', HP, 3); A('hn', HN, 3); A('hf', HF, 3); A('hu', HU, 3); G.setAttribute('tone', new THREE.BufferAttribute(new Uint8Array(TN), 4, true)); G.setIndex(I); G.computeBoundingSphere();
    // Unterbau: Träger, Geländerpfosten mit Lichtern
    const k = new Kit(4000), step = far ? 12 : 6; for (let s = Math.ceil(s0 / step) * step; s < s1; s += step) { const z = -(s - s0); k.set('#3d444b', { g: .5, l: T.blech }).box(0, -.72, z, 6.2, .5, .5); for (const q of [-1, 1]) { k.set('#30363c', { g: .6 }).box(q * (W + .12), -.1, z, .22, .7, .7); } } k.seg = 3; k.set('#434b53', { g: .6, l: T.blech }); for (const q of [-1, 1]) k.box(q * 2.3, -.95, -(s1 - s0) / 2, .5, .9, s1 - s0, 'fb');
    const add = (g, m) => { const q = new THREE.Mesh(g, m); q.matrixAutoUpdate = false; q.visible = false; this.group.add(q); this.chunks.push({ mesh: q, a: path.hOf(s0), b: path.hOf(s1), s0, s1 }); };
    add(G, M.road); add(k.finish((s, f) => path.at(s, f), s0), M.werk);
  }
  strandAt(st, s, f) { return this.path.strand(s, st.turn * PI * 2, curve(st.r, s), f); }
  strand(st, s0, s1, a, b) {
    st.r ??= st.radius.map(([q, r]) => [this.path.B(q), r]); const k = new Kit(3000), z = -(s1 - s0) / 2, L = s1 - s0; k.seg = 3;
    k.set('#59646b', { g: .8, l: T.blech }).box(0, -.2, z, 5.4, .4, L, 'fb'); k.set('#ffffff', { e: .0 }); for (const q of [-1, 1]) { k.set('#2c3338', { g: .6 }).box(q * 1.8, -.7, z, .5, .9, L, 'fb'); k.set(st.turn === .5 ? '#7ffaff' : '#d8ff3a', { e: .85 }).box(q * 2.75, .02, z, .16, .2, L, 'fb'); }
    const m = new THREE.Mesh(k.finish((s, f) => frameFrom(this, st, s, f), s0), M.werk); m.matrixAutoUpdate = false; m.visible = false; this.group.add(m); this.chunks.push({ mesh: m, a: this.path.hOf(s0), b: this.path.hOf(s1) });
    for (let q = 0; q < 2; q++) { const s = s0 + q * 48; if (s < s1) this.movers.push({ type: 'pod', strand: st, s, h: this.path.hOf(s), a, b, view: 330, base: new THREE.Matrix4(), c: {} }); }
  }

  // Welche Halle, wie weit im Übergang?
  zoneAt(h) { let z = 0; while (z < 7 && h >= this.hz[z + 1]) z++; return z; }
  update(h, t, beat, camH, inside, burst) {
    const lo = Math.min(h, camH) - (beat < 6 ? 260 : 130), hi = Math.max(h, camH) + 380;
    for (const c of this.chunks) c.mesh.visible = inside ? c.b > lo && c.a < hi : c.s0 !== undefined && c.b > this.gateH - 6; // draußen nur noch die Brücke
    for (const p of Object.values(this.pools)) p.begin();
    if (inside) {
      const A = this.a, L = this.tmp;
      for (const m of this.movers) {
        const d = m.h - h; if (d < -70 || d > m.view) continue;
        if (m.strand) { const span = m.b - m.a, s = m.a + (((m.s - m.a + t * 62) % span) + span) % span, f = frameFrom(this, m.strand, s, this.f), { p, t: T1, u, r } = f; A.set(r[0], u[0], -T1[0], p[0], r[1], u[1], -T1[1], p[1], r[2], u[2], -T1[2], p[2], 0, 0, 0, 1); this.pools.pod.add(A); continue; }
        const e = m.tint ? m.tint(d) : 1; m.c.lit = e; m.fn(L, t, beat); A.multiplyMatrices(m.base, L); const q = m.tint ? .55 + .45 * e : 1; this.pools[m.type].add(A, q, q, q, e);
      }
      for (const s of this.sparks) { const d = s.h - h; if (d < -20 || d > 150) continue; const n = Math.floor((beat + s.off) / s.every); if (n !== s.n) { s.n = n; burst(s.p, s.up); } }
    }
    for (const p of Object.values(this.pools)) p.end();
  }
}
// Strang mit echter Fahrtrichtung (aus zwei Punkten), sonst stünden die Kapseln schräg
const G1 = newFrame(), G2 = newFrame();
function frameFrom(w, st, s, o) {
  w.strandAt(st, s - .6, G1); w.strandAt(st, s + .6, G2); w.strandAt(st, s, o);
  const d = [0, 1, 2].map(i => G2.p[i] - G1.p[i]), l = Math.hypot(...d), t = d.map(v => v / l), q = t[0] * o.u[0] + t[1] * o.u[1] + t[2] * o.u[2]; const u = o.u.map((v, i) => v - t[i] * q), m = Math.hypot(...u);
  for (let i = 0; i < 3; i++) { o.t[i] = t[i]; o.u[i] = u[i] / m; } o.r = [o.t[1] * o.u[2] - o.t[2] * o.u[1], o.t[2] * o.u[0] - o.t[0] * o.u[2], o.t[0] * o.u[1] - o.t[1] * o.u[0]]; return o;
}
