// ── Bausteine des Hafens: Container, Kräne, U-Boot, Schiffe, Leuchtturm und alle Hindernisse ─
// k ist der Baukasten, l sammelt die Lampen. y ist immer der Boden
import { TEX as T } from './gl.js';
import * as F from './fahrzeuge.js';

export const PI = Math.PI, LACK = ['#b83a28', '#28637c', '#c98a1c', '#3f7a4a', '#c9c6bc', '#3a4a86', '#a8521c', '#1f7f7a'], STAHL = '#7f8a94', DUNKEL = '#22272d', KRAN = '#e2551c', BLAU = '#1f6f9a', NATRON = '#ffae58', WEISS = '#fff1d8';
export const pick = (a, r) => a[Math.floor(r() * a.length) % a.length];
const { sin, cos } = Math;
export const CL = 12.2, CH = 2.6, CW = 2.3; // Container: Länge, Höhe, Breite

// ── Kulissen ──────────────────────────────────────────────────────────────────
// Ein Container längs z. skip: verdeckte Seiten. tuer: Türen mit Gestänge auf der Seite +z
export function kiste(k, x, y, z, c, skip = '', tuer = true, w = CW, len = CL) {
  k.set(c, { l: T.welle, uv: .17, g: .42 }).box(x, y + CH / 2, z, w - .06, CH - .05, len - .1, skip); if (skip.includes('f')) return;
  if (tuer) { const Z = z + len / 2 - .03; k.set('#c4c8c6', { g: .7 }); for (const q of [-.62, -.22, .22, .62]) k.box(x + q, y + CH / 2, Z, .05, CH - .3, .05, 'btu'); k.set(DUNKEL).box(x, y + CH / 2, Z, .04, CH - .1, .03, 'btulr'); }
}
// Stapelblock (weg: Seiten, die nie jemand sieht. hoch: Höhe je Platz): nx Reihen, nz Container hintereinander, bis zu ny hoch. Verdeckte Seiten fallen weg
export function block(k, r, x, y, z, nx, nz, ny, { min = 1, cw = CW + .12, farbe, weg = '', tuer = true, hoch, dz = CL + .35 } = {}) {
  const H = []; for (let i = 0; i < nx; i++) { H.push([]); for (let j = 0; j < nz; j++) H[i].push(hoch ? hoch(i, j) : min + Math.floor(r() * (ny - min + 1))); } const h = (i, j) => H[i]?.[j] ?? 0;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) for (let q = 0; q < H[i][j]; q++) { let s = 'u' + weg; if (q < H[i][j] - 1) s += 't'; if (h(i - 1, j) > q) s += 'l'; if (h(i + 1, j) > q) s += 'r'; if (h(i, j - 1) > q) s += 'f'; if (h(i, j + 1) > q) s += 'b'; if (new Set(s).size > 5) continue; kiste(k, x + i * cw, y + q * CH, z - j * dz, farbe || pick(LACK, r), s, tuer); }
  return H;
}
export function mast(k, g, l, x, y, z, h, s = 1, c = NATRON) { // Flutlichtmast
  k.set(STAHL, { g: .7 }).cyl(x, y + h / 2, z, .34, h, 'y', 6, .2, false); k.set(DUNKEL).box(x, y + h, z, 4.4, .5, 1); for (let i = -2; i <= 2; i++) { k.set(c, { e: 1 }).box(x + i * .85, y + h - .3, z, .6, .22, .7); l.add(x + i * .85, y + h - .5, z, c, 1.5); } k.light(x, y + h - 3, z, c, 11, h * 1.5); g.band([x, y + h, z], [x + s * h * .22, y + .5, z], [1.6, 0, 0], [h * .42, 0, 0], c, .15, 0); g.disc([x, y + h - .3, z + .5], [6, 0, 0], [0, 6, 0], c, .42, 14);
}
// Containerbrücke am Kai. Der Ausleger zeigt nach -x und liegt H über dem Boden. A: Länge des Auslegers
export function containerkran(k, l, c = KRAN, H = 38, A = 74) {
  const O = { l: T.blech, uv: .1, g: .5 }; k.seg = 12; k.set(c, O); const B = 11, G = 9;
  for (const x of [0, B * 2]) for (const z of [-G, G]) { k.beam([x, 0, z], [x, H, z], 1.5); k.set(DUNKEL, { g: .5 }).box(x, 1, z, 2.6, 1.7, 5.6); k.set('#ffb020', { e: 1, p: .8, ph: z > 0 ? .5 : 0 }).box(x, 2.1, z + 2.6, .5, .4, .5); k.set(c, O); }
  for (const z of [-G, G]) { k.beam([0, H * .36, z], [B * 2, H * .36, z], 1.2); k.beam([0, H * .36, z], [B * 2, H, z], .7); } for (const x of [0, B * 2]) { k.beam([x, H * .36, -G], [x, H * .36, G], 1.2); k.beam([x, H, -G], [x, H, G], 1.3); k.beam([x, H * .36, -G], [x, H * .68, G], .5); k.beam([x, H * .68, G], [x, H, -G], .5); }
  for (const z of [-2.3, 2.3]) k.box(B * 2 - (A + B * 2 + 16) / 2 + 16, H + .9, z, A + B * 2 + 16, 1.9, .8); for (let x = 34; x > -A; x -= 7) k.box(x, H + 1.5, 0, .5, .5, 4.6); // Ausleger
  for (const z of [-2.3, 2.3]) { k.beam([0, H, z * 2.4], [3, H + 21, z * .5], 1); k.beam([B * 2, H, z * 2], [3, H + 21, z * .5], .8); } k.box(3, H + 21, 0, 1.6, 1.6, 4); k.set(STAHL, { g: .8 }); for (const z of [-1.6, 1.6]) { k.beam([3, H + 21, z], [-A * .52, H + 1.8, z * 1.4], .28); k.beam([3, H + 21, z], [-A * .94, H + 1.8, z * 1.4], .28); k.beam([3, H + 21, z], [34, H + 1.8, z * 1.4], .28); }
  k.set('#e8e2d2', { l: T.blech, uv: .15, g: .4 }).box(27, H + 4.4, 0, 12, 5, 7); k.set('#ffd89a', { e: .7 }).box(20.9, H + 4.6, 0, .1, 1.4, 4.6); k.set('#ffffff', { e: .5, l: T.warn, uv: .2 }).box(-A, H + .9, 0, .6, 2, 5.6);
  for (const x of [-A + 1, 3]) k.set('#ff2a20', { e: 1, p: .7 }).ball(x, H + (x > 0 ? 22.6 : 2.8), 0, .7, 6); for (const x of [-A * .8, -A * .5, -A * .2, 8]) { k.set(WEISS, { e: 1 }).box(x, H - .2, 0, 1.6, .2, 2.8); k.light(x, H - 4, 0, NATRON, 12, 46); }
  if (l) { for (const z of [-2.8, 2.8]) l.reihe([-A, H + 2.2, z], [34, H + 2.2, z], 22, WEISS, .8, { tempo: .5, je: 8 }); for (const x of [0, B * 2]) for (const z of [-G, G]) l.reihe([x, 6, z + .9], [x, H - 2, z + .9], 6, NATRON, .8); for (const x of [-A * .8, -A * .5, -A * .2, 8]) l.add(x, H - .5, 0, WEISS, 2.6); l.add(3, H + 22.6, 0, '#ff2a20', 2.4, 0, .5, .1); l.add(-A + 1, H + 2.8, 0, '#ff2a20', 2, 0, .5, .1); }
}
// Portal quer über die Bahn: h hoch, halbe Weite w. fuss: so tief reichen die Beine
export function portal(k, l, w, h, fuss, c = KRAN, d = 6) {
  const O = { l: T.blech, uv: .1, g: .5 }; k.seg = 16; k.set(c, O); for (const s of [-1, 1]) for (const z of [-d, d]) { k.beam([s * w, fuss, z * 1.5], [s * w * .97, h, z * .8], 1.5 + h * .008); } for (const s of [-1, 1]) for (let y = fuss + 14, i = 0; y < h - 6; y += 18, i++) { const q = v => d * (1.5 - .7 * (v - fuss) / (h - fuss)); k.beam([s * w * .985, y, -q(y)], [s * w * .985, y, q(y)], .8); k.beam([s * w * .985, y, (i % 2 ? 1 : -1) * q(y)], [s * w * .985, Math.min(h, y + 18), (i % 2 ? -1 : 1) * q(y + 18)], .5); }
  for (const z of [-d * .7, d * .7]) { k.box(0, h + 1.6, z, w * 2 + 5, 3.4, 1.5); k.set('#ffffff', { l: T.warn, uv: .16, g: .3, e: .14 }).box(0, h + .1, z + .8, w * 2 - 6, .5, .1, 'lrb'); k.set(c, O); } for (let x = -w; x <= w; x += 8) k.box(x, h + 2.6, 0, .7, .7, d * 1.4); k.set('#e8e2d2', { l: T.blech, uv: .2 }).box(w * .5, h + 5.4, 0, 9, 4, 6); k.set('#ffd89a', { e: .8 }).box(w * .5, h + 5.6, 3.05, 7, 1.3, .1);
  for (const x of [-.6, -.2, .2, .6]) { k.set(WEISS, { e: 1 }).box(x * w, h - .3, 0, 2.2, .3, 2); k.light(x * w, h - 3, 0, NATRON, 14, 40); if (l) l.add(x * w, h - .6, d * .7, WEISS, 2.4); } if (l) { l.reihe([-w, h + 3.7, d * .75], [w, h + 3.7, d * .75], Math.round(w / 2), WEISS, .8, { tempo: 1, je: 6 }); for (const s of [-1, 1]) { l.reihe([s * w, fuss + 4, d * 1.6], [s * w * .97, h, d * .9], Math.round((h - fuss) / 7), NATRON, .9); l.add(s * (w + 2), h + 4, 0, '#ff2a20', 2.4, 0, .5, .1); } }
}
// Schiffsrumpf aus Spanten, Bug zeigt nach -z. half: halbe Breite, y0…y1 vom Wasser bis zum Deck
export function rumpf(k, len, half, y0, y1, c = '#1d3346', roth = '#7c2a20', n = 22) {
  const wide = u => half * (u < -.55 ? Math.sqrt(Math.max(0, 1 - ((-u - .55) / .45) ** 2.3)) * .97 + .03 : u > .9 ? 1 - (u - .9) * 1.6 : 1), knick = (u, y) => u < -.55 ? (y1 - y) / (y1 - y0) * 9 * ((-u - .55) / .45) : 0; k.seg = 60;
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const e = q => 1 - (1 - q) ** 1.35, a = e(i / n) * 2 - 1, b = e((i + 1) / n) * 2 - 1, P = (u, y) => [s * wide(u) * (1 - (y1 - y) / (y1 - y0) * (u < -.55 ? .55 * (-u - .55) / .45 : 0)), y, u * len / 2 + knick(u, y)]; const ym = y0 + (y1 - y0) * .22; for (const [ya, yb, f] of [[y0 - 5, ym, roth], [ym, y1, c]]) { k.set(f, { l: T.blech, uv: .06, g: .45 }); const A = P(a, ya), B = P(b, ya), C = P(a, yb), D = P(b, yb), q = s > 0 ? [B, A, D, C] : [A, B, C, D], N = [0, 1, 2].map(i => q[1][i] - q[0][i]), M = [0, 1, 2].map(i => q[2][i] - q[0][i]), x = [N[1] * M[2] - N[2] * M[1], N[2] * M[0] - N[0] * M[2], N[0] * M[1] - N[1] * M[0]]; k.room(4, 6); const L = Math.abs(a - b) * len / 2, v = q.map((p, j) => k.v(...p, ...x, (j % 2 ? L : 0) * .06 + i, p[1] * .06)); k.tri(v[0], v[1], v[3]); k.tri(v[0], v[3], v[2]); } }
  k.set(c, { l: T.blech, uv: .06 }).face([-half * .82, y0 - 5, len / 2], [half * 1.64, 0, 0], [0, y1 - y0 + 5, 0], 1, 1);
  return wide;
}
export function deckshaus(k, l, x, y, z, w, h, d, tor) { // Aufbau mit Brücke. tor: Durchfahrt [halbe Breite, Höhe]
  const W2 = w / 2; k.seg = 14; k.set('#e4dfd2', { l: T.blech, uv: .1, g: .45 }); if (tor) { const [a, b] = tor; for (const s of [-1, 1]) k.box(x + s * (a + (W2 - a) / 2), y + h / 2, z, W2 - a, h, d); k.box(x, y + b + (h - b) / 2, z, a * 2, h - b, d); k.set('#ffc21a', { l: T.warn, uv: .3, e: .4 }).box(x, y + b + .3, z + d / 2 + .06, a * 2, .7, .1); for (let q = -d / 2 + 2; q < d / 2; q += 5) { k.set(WEISS, { e: 1 }).box(x, y + b - .1, z + q, a * 1.3, .12, .5); k.light(x, y + b - 1.4, z + q, NATRON, 1.5, 13); } } else k.box(x, y + h / 2, z, w, h, d);
  k.set('#ffd27e', { e: .8 }); for (let q = tor ? tor[1] + 3 : 4; q < h - 3; q += 3.4) for (let i = -W2 + 2.4; i < W2 - 1; i += 3) if ((i * 7 + q * 13 | 0) % 4) k.box(x + i, y + q, z + d / 2 + .04, 1.3, 1.1, .1, 'btu'); k.set('#e4dfd2', { l: T.blech, uv: .1 }).box(x, y + h + 1.9, z, w + 7, 3.8, d * .7); k.set('#9fe6ff', { e: .55 }).box(x, y + h + 2.2, z + d * .35 + .06, w + 6, 1.5, .1).box(x, y + h + 2.2, z - d * .35 - .06, w + 6, 1.5, .1);
  k.set(STAHL, { g: .7 }).cyl(x, y + h + 10, z, .35, 13, 'y', 6).box(x, y + h + 12, z, 7, .4, .4).box(x, y + h + 9, z, 5, .5, .8); k.set(KRAN, { l: T.blech, uv: .12 }).box(x + W2 * .5, y + h + 5.5, z + d * .2, 4.6, 9, 5); k.set(DUNKEL).box(x + W2 * .5, y + h + 10.2, z + d * .2, 4.8, 1.2, 5.2); if (l) { l.add(x, y + h + 17, z, WEISS, 2.4); l.add(x - W2 - 3.4, y + h + 3, z, '#ff2a20', 2); l.add(x + W2 + 3.4, y + h + 3, z, '#20ff6a', 2); l.reihe([x - W2, y + h + 4.2, z + d * .36], [x + W2, y + h + 4.2, z + d * .36], 8, WEISS, .8); }
}
// U-Boot längs z ab dem Heck bei z = 0 nach -z. prof: [Abstand vom Heck, Halbmesser]
export function uboot(k, l, prof) {
  const len = prof.at(-1)[0], R = Math.max(...prof.map(p => p[1])), rad = z => { let i = 1; while (i < prof.length - 1 && prof[i][0] < z) i++; const [a, p] = prof[i - 1], [b, q] = prof[i]; return p + (q - p) * Math.min(1, Math.max(0, (z - a) / (b - a))); }; k.set('#171d24', { l: T.blech, uv: .07, g: .75 }).push().turn('x', -PI / 2).lathe([[0, 0], ...prof.map(([z, r]) => [r, z]), [0, len + .4]], 32, false).pop();
  for (let z = 60; z < len - 60; z += 13) k.set('#0e1318', { g: .6 }).ring(0, 0, -z, R + .02, [.10, .5], 32, 0, 0, PI * 2, true); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + .26; k.set(i % 2 ? '#1fe6c8' : '#2f8cff', { e: .7, p: .55, ph: i / 6 }); for (let z = 62; z < len - 74; z += 26) k.push().move(cos(a) * (R + .05), sin(a) * (R + .05), -z - 9).turn('z', a).box(0, 0, 0, .08, .14, 16).pop(); }
  for (let z = 14; z < len - 14; z += 10) for (const a of [.5, 2.64, 3.8, 5.6]) l.add(cos(a) * (rad(z) + .4), sin(a) * (rad(z) + .4), -z, a > 3 ? '#1fe6c8' : NATRON, .7, z / 60, 1, .3);
}
export const schraube = k => { k.set('#c9a24a', { g: .95, e: .03 }); for (let i = 0; i < 6; i++) k.push().turn('z', i / 6 * PI * 2).move(0, 4.4, 0).turn('y', .65).scale(1, 1, .13).ball(0, 0, 0, 3, 10, 1.35).pop(); k.push().turn('x', PI / 2).lathe([[1.6, -1.6], [1.5, 1], [0, 2.8]], 14, false).pop(); };
// Leuchtturm, Fuß im Ursprung
export function leuchtturm(k, l, R, H) {
  const n = 9; for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, q = u => R * (1 - .42 * u); k.set(i % 2 ? '#c23a26' : '#efe7d8', { l: T.beton, uv: .07, g: .35 }).lathe(Array.from({ length: 4 }, (_, j) => { const u = a + (b - a) * j / 3; return [q(u), u * H]; }), 40, false); }
  const r = R * .58; k.set('#30363d', { l: T.blech, uv: .1 }).push().move(0, H, 0).lathe([[r, 0], [r * 1.5, 2.4], [r * 1.5, 3.4], [r * .9, 3.4]], 30).pop(); k.set(STAHL, { g: .8 }).push().move(0, H + 4.6, 0).turn('x', PI / 2).ring(0, 0, 0, r * 1.46, .14, 36, 5).pop(); for (let i = 0; i < 24; i++) { const a = i / 24 * PI * 2; k.beam([cos(a) * r * 1.46, H + 3.4, sin(a) * r * 1.46], [cos(a) * r * 1.46, H + 4.6, sin(a) * r * 1.46], .12); }
  k.set('#fff4cf', { e: 1 }).cyl(0, H + 8, 0, r * .52, 7, 'y', 20); k.set('#2a3036', { g: .7 }); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; k.beam([cos(a) * r * .86, H + 3.4, sin(a) * r * .86], [cos(a) * r * .86, H + 12.6, sin(a) * r * .86], .3); } k.set('#c23a26', { g: .6 }).push().move(0, H + 12.4, 0).lathe([[r * 1.06, 0], [r * .98, 1.2], [r * .5, 5], [0, 7]], 30, false).pop(); k.set('#e8b64a', { g: .9 }).ball(0, H + 20, 0, 1, 10); l.kreis([0, H + 3.2, 0], [1, 0, 0], [0, 0, 1], r * 1.52, 40, WEISS, 1, { tempo: 1, je: 8 });
  k.set('#ffd27e', { e: .8 }); for (let y = 8, i = 0; y < H - 6; y += 6.4, i++) for (let j = 0; j < 4; j++) { const a = i * .55 + j * PI / 2, q = R * (1 - .42 * y / H) + .03; k.push().move(cos(a) * q, y, sin(a) * q).turn('y', -a).box(0, 0, 0, .3, 2.1, 1.1).pop(); }
}
export const wal = k => { // springender Wal, Nase nach -z, 16 m lang
  const P = [[0, 0], [.9, .5], [1.6, 1.6], [2.2, 3.6], [2.45, 6], [2.2, 8.6], [1.5, 11.4], [.8, 13.8], [.34, 15.4]]; k.set('#24384c', { g: .85 }).push().move(0, 0, -7).turn('x', PI / 2).scale(1, 1, .92).lathe(P, 16, false).pop(); k.set('#c4d2dc', { g: .6 }).push().move(0, -.55, -6.8).turn('x', PI / 2).scale(.86, 1, .72).lathe(P.slice(0, 7), 14, false).pop(); k.set('#24384c', { g: .8 }); for (const s of [-1, 1]) { k.push().move(s * 2.3, -.7, -2.4).turn('y', s * -.6).turn('z', s * -.5).scale(1, .14, .42).ball(s * 1.7, 0, 0, 2.2, 10).pop(); k.push().move(s * 1.5, .1, 8.9).turn('y', s * .55).scale(1, .12, .46).ball(0, 0, 0, 1.9, 10).pop(); } k.push().move(0, 2.2, 3).scale(.2, .6, .8).ball(0, 0, 0, 1.1, 8).pop(); k.set('#0a0e12', { g: 1 }); for (const s of [-1, 1]) k.ball(s * 1.75, .2, -4.6, .16, 6);
};
export const moewe = k => { k.set('#f4f0e8', { g: .2 }).hull(0, 0, 0, [[.02, .5, -.07], [.13, .42, 0], [.02, .5, .08]], 2, 8); for (const s of [-1, 1]) { k.face([0, .05, .2], [s * .7, .34, 0], [0, 0, -.42 * s], 1, 1); k.face([s * .7, .39, .16], [s * .8, -.12, .16], [0, 0, -.3 * s], 1, 1); } };
export const boje = k => { k.set('#d8401f', { g: .5 }).cyl(0, .5, 0, 1.5, 1.4, 'y', 12); k.set(STAHL, { g: .7 }); for (let i = 0; i < 4; i++) { const a = i * PI / 2; k.beam([cos(a) * 1.1, 1.2, sin(a) * 1.1], [0, 5, 0], .16); } k.set('#ff3020', { e: 1, p: 1 }).ball(0, 5.2, 0, .46, 8); };
export const kutter = k => { k.set('#1f5f78', { g: .5 }).hull(0, 0, 0, [[1.4, 5, -1], [2.2, 6.4, 1.4, 0, '#e8e2d2'], [2.3, 6.6, 1.8]], 2.5, 16); k.set('#6a4a34', { l: T.kiste }).box(0, 1.6, 0, 3.6, .1, 9); k.set('#e8e2d2', { g: .5 }).rbox(0, 3, 1.6, 2.6, 2.8, 3, .2, 1); k.set('#ffd27e', { e: .9 }).box(0, 3.5, .06, 2, .9, .1).box(0, 3.5, 3.14, 2, .9, .1); k.set(STAHL).cyl(0, 6.4, 1.6, .12, 6, 'y', 5); k.set(WEISS, { e: 1 }).ball(0, 9.5, 1.6, .34, 6); k.set('#ff2a20', { e: 1 }).ball(-2.2, 2.6, -2, .22, 5); k.set('#20ff6a', { e: 1 }).ball(2.2, 2.6, -2, .22, 5); };

// ── Am Haken: der Container, auf dem man läuft ────────────────────────────────
// Oberseite auf y = 0, Vorderkante bei z = 0, 12,2 m lang. Rumpf wird eingefärbt, Zier behält ihre Farben
export const hangend = k => { k.seg = 14; k.set('#ffffff', { l: T.welle, uv: .34, g: .5 }).box(0, -1.3, -CL / 2, 2.14, 2.6, CL); };
export const zier = k => {
  k.seg = 14; k.set('#fff0cf', { e: .26 }); for (const s of [-1, 1]) k.box(s * 1.03, .02, -CL / 2, .07, .05, CL - .1, 'u'); k.set('#30373e', { g: .6 }); for (const z of [-.12, -CL + .12]) k.box(0, .015, z, 2, .06, .26, 'u');
  for (const s of [-1, 1]) for (const z of [-.12, -CL + .12]) { k.set('#30373e', { g: .6 }).box(s * 1.0, -1.36, z, .2, 2.6, .26); k.set(F.YELLOW, { e: .4, g: .6 }).box(s * 1.02, .06, z, .26, .18, .34); }
  k.set(F.YELLOW, { e: .42 }); for (let q = -2; q > -CL + 1; q -= 3) for (const s of [-1, 1]) k.group(s * .24, .008, q, () => k.turn('y', s * -.75).box(0, 0, 0, .74, .02, .15, 'u'));
};
export const stirn = k => { // Vorderkante: gelb heißt springen
  k.set('#ffffff', { l: T.warn, uv: .5, g: .5 }).box(0, -.42, .05, 2.1, .36, .06, 'b'); k.set(F.YELLOW, { e: .95 }).rbox(0, -.05, .06, 2.24, .17, .16, .05, 1); k.set('#d4d8d6', { g: .8 }); for (const q of [-.62, -.22, .22, .62]) k.box(q, -1.6, .04, .05, 2, .05); k.set('#ffb020', { e: 1, p: .9 }); for (const s of [-1, 1]) k.box(s * .8, -.42, .1, .24, .2, .06);
};
// Geschirr darüber: vier Seile hinauf zum Rahmen, zwei weiter zum Kran. Seile sind 1 m im Modell und werden gestreckt
export const geschirr = k => { k.set('#2c3238', { g: .5 }); const y = 8.4; for (const s of [-1, 1]) for (const z of [-.12, -CL + .12]) k.beam([s * 1.02, .1, z], [s * .62, y, -CL / 2 + (z + CL / 2) * .34], .055); k.set('#ffb01e', { l: T.warn, uv: .3, g: .5, e: .05 }).rbox(0, y + .24, -CL / 2, 1.5, .5, 5, .1, 1); k.set('#ff2a20', { e: 1, p: .7 }).ball(0, y + .62, -CL / 2 + 2.2, .16, 5); k.set(WEISS, { e: 1 }).box(0, y - .06, -CL / 2, .5, .1, 3); };
export const seil = k => { k.set('#2c3238', { g: .5 }); for (const s of [-1, 1]) k.box(s * .5, .5, 0, .07, 1, .07, 'tu'); };

// ── Hindernisse. Die Farben sind überall gleich: gelb springen, türkis rollen, rot ausweichen ─
const kreuz = (k, y, z, q = 1) => { k.set('#160a0c', { g: .5 }).rbox(0, y, z - .05, 1.7 * q, 1.6 * q, .12, .1, 1); k.set(F.RED, { e: 1, p: .35 }); for (const s of [-1, 1]) for (let i = -3; i <= 3; i++) k.cyl(i * .2 * s * q, y + i * .2 * q, z + .04, .09, .06, 'z', 6); };
export const zu = c => k => { // geschlossener Container: Türen mit Lichtkreuz
  k.set(c, { l: T.welle, uv: .34, g: .5 }).box(0, 1.36, -1.6, 2.14, 2.6, 3.2, 'u'); k.set('#ffffff', { g: .4, l: T.warn, uv: .4 }).box(0, .2, .06, 2.1, .3, .06); k.set('#1d2228', { g: .6 }); for (const s of [-1, 1]) for (const y of [.12, 2.6]) k.box(s * .99, y, .03, .26, .26, .2); for (const s of [-1, 1]) k.box(s * 1.02, 1.36, .02, .14, 2.6, .16); k.set('#d4d8d6', { g: .8 }); for (const q of [-.9, .9]) k.box(q, 1.4, .08, .06, 2.3, .06); kreuz(k, 1.5, .14); k.set('#ffa01e', { e: 1, p: .8 }); for (const s of [-1, 1]) k.box(s * .8, 2.74, 0, .3, .16, .2);
};
export const faesser = k => { // Fässerstapel auf Palette
  k.set('#8a6238', { l: T.kiste, uv: .4 }).box(0, .1, -.9, 2.1, .2, 1.9); const f = (x, y, z, c) => { k.set(c, { g: .7 }).cyl(x, y + .5, z, .48, .98, 'y', 12); k.set('#1d2228').cyl(x, y + .34, z, .49, .05, 'y', 12, .49, false).cyl(x, y + .68, z, .49, .05, 'y', 12, .49, false); }; for (const x of [-.52, .52]) for (const z of [-.4, -1.4]) { f(x, .2, z, '#a8261c'); f(x, 1.2, z, x > 0 ? '#a8261c' : '#c8501e'); } k.set('#8a6238', { l: T.kiste, uv: .4 }).box(0, 2.25, -.9, 2.1, .12, 1.9); kreuz(k, 1.3, .22, .95); k.set('#ffa01e', { e: 1, p: .8 }).box(0, 2.42, -.2, .5, .18, .2);
};
export const traeger = w => k => { // gelber Stahlträger auf Böcken: springen
  const n = w > 3 ? 4 : 2; k.set(DUNKEL, { g: .5 }); for (let i = 0; i < n; i++) { const x = -w / 2 + .25 + (w - .5) * i / (n - 1); for (const s of [-1, 1]) k.beam([x, .52, 0], [x, 0, s * .45], .12); } k.set('#ffb400', { g: .6, l: T.warn, uv: .42 }).box(0, .7, 0, w, .34, .1); k.set('#ffb400', { g: .7 }).box(0, .88, 0, w, .07, .42).box(0, .52, 0, w, .07, .42); k.set(F.YELLOW, { e: .95 }).box(0, .95, .02, w, .07, .3); for (let i = 0; i < n; i++) k.set('#ffb020', { e: 1, p: .8, ph: (i % 2) * .5 }).box(-w / 2 + .25 + (w - .5) * i / (n - 1), 1.08, 0, .2, .2, .2);
};
export const spreader = w => k => { // Lastrahmen am Seil, hängt tief: darunter durchrollen
  k.set('#e8a01c', { g: .5, l: T.warn, uv: .22, e: .03 }).rbox(0, 1.98, 0, w, .84, 1.1, .1, 1); k.set('#2b3239', { g: .6, l: T.technik, uv: .3 }).rbox(0, 2.8, 0, w * .6, .9, 1.4, .1, 1); k.set(DUNKEL, { g: .6 }); for (const s of [-1, 1]) for (const z of [-.45, .45]) k.box(s * (w / 2 - .16), 1.62, z, .3, .5, .24); for (const s of [-1, 1]) for (const z of [-.4, .4]) k.beam([s * w * .24, 3.2, z], [s * w * .30, 16, z], .07); k.set(F.CYAN, { e: .95 }).rbox(0, 1.44, .5, w - .06, .13, .16, .03, 1);
  const n = Math.max(1, Math.round(w / 2.3)); k.set(F.CYAN, { e: .85, p: .5 }); for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 2.2; for (const s of [-1, 1]) k.group(x + s * .24, 1.98, .6, () => k.turn('z', s * .78).box(0, 0, 0, .66, .16, .06)); }
};
export const agv = k => { // Transportroboter ohne Fahrer, Front nach +z
  k.set('#ffffff', { g: .8 }).rbox(0, .62, -2.2, 2.06, .62, 4.4, .14, 2); k.set('#1a1f25', { g: .6 }).rbox(0, .28, -2.2, 1.9, .34, 4.2, .1, 1); k.set('#3a434c', { l: T.riffel, uv: .5 }).box(0, .95, -2.4, 1.8, .06, 3.6); k.set('#0c1014', { g: 1 }).rbox(0, .66, .01, 1.7, .34, .1, .05, 1); k.set(F.RED, { e: 1, p: .4 }).box(0, .66, .08, 1.4, .1, .05); for (const s of [-1, 1]) { k.set('#fff4d0', { e: 1 }).rbox(s * .8, .42, .06, .3, .16, .08, .03, 1); k.set('#15171a', { g: .3 }); for (const z of [-.9, -3.5]) k.cyl(s * .92, .36, z, .36, .3, 'x', 12); } k.set('#ffa01e', { e: 1, p: 1 }).cyl(.7, 1.1, -.5, .13, .24, 'y', 8); k.set('#1a1f25').cyl(-.6, 1.12, -.5, .2, .26, 'y', 10); k.set('#30d0ff', { e: 1 }).cyl(-.6, 1.16, -.5, .205, .07, 'y', 10);
};
export const hubwagen = k => { // Portalhubwagen: fährt über die Mitte hinweg, Front nach +z
  k.set('#d8481c', { l: T.blech, uv: .14, g: .6 }); for (const s of [-1, 1]) { for (const z of [-.8, -8.4]) k.box(s * 2.3, 5, z, .7, 8, .8); k.box(s * 2.3, 1.5, -4.6, 1.1, 1, 9.4); k.box(s * 2.3, 9.2, -4.6, .8, .8, 8.6); k.beam([s * 2.3, 5, -.8], [s * 2.3, 8.8, -8.4], .3); k.set('#121518', { g: .3 }); for (const z of [-1, -3.4, -5.8, -8.2]) k.cyl(s * 2.3, .72, z, .72, .8, 'x', 14); k.set('#9aa2a8', { g: .8 }); for (const z of [-1, -3.4, -5.8, -8.2]) k.cyl(s * 2.3, .72, z, .34, .84, 'x', 8); k.set('#ffffff', { l: T.warn, uv: .35 }).box(s * 2.3, 1.5, .12, 1.06, .9, .06); k.set('#fff4d0', { e: 1 }).rbox(s * 2.3, 2.5, -.36, .6, .34, .12, .04, 1); k.set(F.RED, { e: 1, p: .4 }).box(s * 2.3, 3.4, -.38, .5, 1.1, .06).box(s * 2.3, 1.5, .18, .9, .14, .05); k.set('#d8481c', { l: T.blech, uv: .14, g: .6 }); }
  for (const z of [-.8, -8.4]) k.box(0, 9.2, z, 5.2, .8, .8); k.set('#28637c', { l: T.welle, uv: .2, g: .5 }).box(0, 6.5, -4.6, 2.3, 2.5, 7.4); k.set('#ffb01e', { l: T.warn, uv: .3 }).box(0, 7.95, -4.6, 2.5, .4, 7.6); k.set(DUNKEL).beam([-.8, 8, -3], [-.8, 9, -3], .1).beam([.8, 8, -3], [.8, 9, -3], .1); k.set('#e8e2d2').rbox(1.2, 9.8, -.6, 1.8, 1.5, 1.8, .15, 1); k.set('#ffd27e', { e: .7 }).box(1.2, 9.9, .33, 1.4, .8, .06); k.set('#ffa01e', { e: 1, p: 1 }); for (const s of [-1, 1]) k.box(s * 2.3, 9.8, -.8, .3, .3, .3);
  k.set(F.YELLOW, { e: .7 }).box(0, 5.16, -.9, 2.1, .1, .1);
};
export const haken = k => { // Kranhaken mit Last, hängt am Ursprung, unten bei y = -11.8
  k.set('#2c3238', { g: .5 }); for (const s of [-1, 1]) k.beam([s * .3, 0, 0], [s * .34, -8.6, 0], .07); k.set('#e8a01c', { l: T.warn, uv: .4, g: .5 }).rbox(0, -9, 0, 1.1, 1, .8, .16, 1); k.set('#8a949c', { g: .9 }).ring(0, -9.9, 0, .34, .1, 12, 6, -2.6, 1.4); k.set('#33383f', { g: .7, l: T.blech, uv: .4 }).ball(0, -11.2, 0, .98, 14); k.set(F.RED, { e: 1, p: .5 }); k.push().move(0, -11.2, 0).turn('x', PI / 2).ring(0, 0, 0, 1, .07, 20, 5).pop(); k.ring(0, -11.2, 0, 1, .06, 20, 5); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; k.push().move(cos(a) * .92, -11.2 + (i % 2 ? .5 : -.5), sin(a) * .92).ball(0, 0, 0, .16, 5).pop(); }
};
export const trommel = k => { // Kabeltrommeln auf einer Achse, rollen quer entgegen
  for (const x of [-2.3, 0, 2.3]) { k.set('#a87a42', { l: T.kiste, uv: .5, g: .3 }); for (const s of [-1, 1]) k.cyl(x + s * .92, 0, 0, .56, .14, 'x', 16); k.set('#ffb400', { g: .7, e: .12 }).cyl(x, 0, 0, .42, 1.7, 'x', 14, .42, false); k.set('#1d2228', { g: .6 }); for (const q of [-.5, -.1, .3]) k.cyl(x + q, 0, 0, .435, .12, 'x', 14, .435, false); k.set(F.YELLOW, { e: 1, p: .5 }); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const a = i / 4 * PI * 2; k.box(x + s * 1.0, cos(a) * .42, sin(a) * .42, .05, .16, .16); } }
};
