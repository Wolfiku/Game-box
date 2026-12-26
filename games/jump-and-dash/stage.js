// ── Bühne für den Anfang: das große Turbinenrad hinter dem Roboter ────────────
// Es leuchtet als Einziges, solange die Halle noch dunkel ist. Dazu die Kamerafahrt durch das O.
import { THREE, M, U, TEX as T } from './gl.js';
import { Kit, Glow } from './kit.js';
import { newFrame } from './path.js';

const PI = Math.PI;
export const TITLE_S = -34, FAN_S = -76, WAIT = 2.5; // Stelle des Schriftzugs, Stelle des Rads, Sekunden bis zum Start
const FY = 6.6, FR = 14.4;

// Weiche Fahrt durch Punkte: [[Zeit, [x, y, z], [x, y, z], Zahl], …]
export function spline(pts, t, j) {
  const n = pts.length - 1; t = Math.min(pts[n][0], Math.max(pts[0][0], t)); let i = 1; while (i < n && t > pts[i][0]) i++;
  const a = pts[Math.max(0, i - 2)], b = pts[i - 1], c = pts[i], d = pts[Math.min(n, i + 1)], h = c[0] - b[0], u = (t - b[0]) / h, v = p => Array.isArray(p[j]) ? p[j] : [p[j]];
  const o = v(b).map((B, q) => { const C = v(c)[q], m1 = a === b ? 0 : (C - v(a)[q]) / (c[0] - a[0]) * h, m2 = d === c ? 0 : (v(d)[q] - B) / (d[0] - b[0]) * h; return (2 * u ** 3 - 3 * u * u + 1) * B + (u ** 3 - 2 * u * u + u) * m1 + (3 * u * u - 2 * u ** 3) * C + (u ** 3 - u * u) * m2; });
  return Array.isArray(b[j]) ? o : o[0];
}

export class Stage {
  constructor(scene, path) {
    const f = path.at(FAN_S, newFrame()); this.g = new THREE.Group(); this.g.position.set(...f.p); scene.add(this.g); this.path = path;
    // Wand mit Fassung
    const k = new Kit(9000); k.seg = 9; k.set('#5d564d', { l: T.blech, uv: .09, g: .5 }).box(0, 7, -2, 46, 38, 2);
    k.set('#ffbe78', { e: .4 }).cyl(0, FY, -.9, FR - .3, .1, 'z', 60);
    k.set('#2a2e33', { l: T.blech, uv: .1, g: .7 }).group(0, FY, 0, () => k.ring(0, 0, 0, FR + .9, [2.2, 3.4], 64, 0, 0, PI * 2, true)); k.set('#d4622a', { l: T.blech, uv: .1, g: .7 }).group(0, FY, .4, () => k.ring(0, 0, 0, FR + 2.5, [1, 2], 64, 0, 0, PI * 2, true));
    k.set('#9aa2a8', { g: .85 }); for (let i = 0; i < 32; i++) { const a = i / 32 * 2 * PI; k.cyl(Math.cos(a) * (FR + 1), FY + Math.sin(a) * (FR + 1), 1.8, .24, .3, 'z', 8); }
    // Schutzkreuz und Leitungen
    k.set('#1d2024', { l: T.blech, g: .6 }); for (const a of [.52, 2.62, -PI / 2]) k.beam([Math.cos(a) * 3, FY + Math.sin(a) * 3, 2.5], [Math.cos(a) * (FR + .6), FY + Math.sin(a) * (FR + .6), 1.6], .55);
    k.set('#8c4a2c', { g: .7 }).pipe([[-22, 1, .5], [-18.5, 1, .5], [-18.5, 22, .5]], .5, 10).pipe([[22, 2, .5], [18.8, 2, .5], [18.8, 22, .5]], .5, 10);
    k.light(0, FY, 9, '#ffb060', 5, 34); this.wall = k.mesh();
    // Schaufeln
    const b = new Kit(5000); b.set('#17191c', { l: T.blech, uv: .12, g: .75 }); for (let i = 0; i < 9; i++) b.push().turn('z', i / 9 * 2 * PI).move(0, 8, 0).turn('y', .55).box(0, 0, 0, 4.4, 12.6, .22).pop();
    b.set('#23272d', { l: T.blech, uv: .2, g: .8 }).cyl(0, 0, .2, 2.6, 1.6, 'z', 32); b.set('#d4622a', { g: .75 }).cyl(0, 0, 1.2, 1.7, .6, 'z', 28, 1.3); b.set('#ffb45a', { e: .7 }).ring(0, 0, 1.15, 2.1, .09, 36, 6);
    this.fan = b.mesh(); this.fan.position.set(0, FY, .5);
    // Lichtstrahlen, die zwischen den Schaufeln durchfallen und mitwandern
    const g = new Glow(); for (let i = 0; i < 9; i++) { const a = (i + .5) / 9 * 2 * PI, c = Math.cos(a), s = Math.sin(a); g.band([c * 6, s * 6, 1], [c * 19, s * 19, 40], [-s * 2.1, c * 2.1, 0], [-s * 5.4, c * 5.4, 0], '#ffb25c', .34, 0); g.band([c * 11, s * 11, 1], [c * 15, s * 15, 26], [c * 2.4, s * 2.4, 0], [c * 5, s * 5, 0], '#ff9a44', .26, 0); }
    g.disc([0, 0, 2], [24, 0, 0], [0, 24, 0], '#ff9b48', .46, 40); this.rays = new THREE.Mesh(g.finish(), M.glowFrei); this.rays.position.set(0, FY, 0); this.rays.renderOrder = 5;
    this.wall.material = this.fan.material = M.frei; this.g.add(this.wall, this.fan, this.rays); this.g.rotation.y = PI;
  }
  // s: Stelle des Roboters
  update(dt, s) {
    const on = s < 60; this.g.visible = on; U.uFan.value.set(this.path.hOf(FAN_S), FY, FR, on ? Math.min(1, Math.max(0, (30 - s) / 60)) : 0); if (on) { this.fan.rotation.z += dt * .55; this.rays.rotation.z = this.fan.rotation.z; }
  }
}
