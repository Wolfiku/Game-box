// Niemand soll auswendig lernen müssen: Jedes Hindernis ist früh genug zu sehen.
// Geprüft wird die Sichtlinie von der Kamera zum Hindernis. Taucht sie unter die Fahrbahn, liegt die Krümmung davor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Path, BEAT, newFrame, dot, smooth } from '../path.js';
import { LEVEL } from '../level1.js';
import { LEVEL2 } from '../level2.js';
import { LEVEL3 } from '../level3.js';
import { LEVEL4 } from '../level4.js';
import { LEVEL5 } from '../level5.js';
import { LEVEL6, LEVEL6B } from '../level6.js';
import { LEVEL7 } from '../level7.js';
import { LEVEL8 } from '../level8.js';
import { LEVEL9 } from '../level9.js';
import { LEVEL10 } from '../level10.js';
import { LEVEL12 } from '../level12.js';
import { LEVEL13 } from '../level13.js';
import { layout, advance } from '../things.js';

export const MIN = 1.15; // Sekunden zwischen "frei zu sehen" und "da"
const sub = (a, b) => a.map((v, i) => v - b[i]), key = (K, b) => { let i = 1; while (i < K.length - 1 && b > K[i][0]) i++; const f = smooth((b - K[i - 1][0]) / (K[i][0] - K[i - 1][0])); return K[i].map((v, j) => (K[i - 1][j] ?? 1.25) + ((v ?? 1.25) - (K[i - 1][j] ?? 1.25)) * f); };

export function sightTimes(level) {
  const path = new Path(level), data = layout(level, path), out = [], at = s => path.at(s, newFrame()), put = (f, x, y) => f.p.map((v, i) => v + f.r[i] * x + f.u[i] * y);
  const free = (cam, s0, to, s1) => { for (let s = s0 + 1; s < s1 - 1; s += 1.5) { const f = at(s), a = dot(sub(cam, f.p), f.t), b = dot(sub(to, f.p), f.t); if (a * b >= 0) continue; const k = a / (a - b), q = cam.map((v, i) => v + (to[i] - v) * k), d = sub(q, f.p), x = dot(d, f.r), y = dot(d, f.u); if (Math.abs(x) < 3.45 && y < 0 && y > -14) return false; } return true; };
  for (const row of data.rows) {
    const deck = /[tTf]/.test(row.code), hole = /[gF]/.test(row.code), h = row.dach ? 2.7 : 0; if (deck) continue; let first = 0;
    for (let q = 2.2; q > .3; q -= .05) {
      const t = row.beat * BEAT - q; if (t < 0) continue; advance?.(data, t); const s = path.S(t), [, dist, high, yawD, look, , , , , ty] = key(level.camera, t / BEAT), yaw = yawD * Math.PI / 180, on = data.decks?.some(d => s >= d.s && s <= d.s + d.len && data.rows.some(r => r.beat === d.beat && r.line === d.lane)) ? 2.7 : 0, cs = s - dist * Math.cos(yaw), cam = put(at(cs), dist * Math.sin(yaw), high + on), aim = put(at(s + look), 0, ty + on), dir = sub(aim, cam);
      const os = data.obstacles.filter(o => o.beat === row.beat && [...row.code].some(c => 'xjrcdsvaLwobkp'.includes(c))), S1 = os.length ? os[0].s : path.B(row.beat), f = at(S1), ys = hole ? [.05] : /r|d/.test(row.code) && !/x/.test(row.code) ? [1.3, 2, 2.7] : /j|c|b/.test(row.code) && !/x/.test(row.code) ? [.45, .7, 1] : [.6, 1.2, 1.9]; let n = 0, m = 0;
      for (const x of hole ? [-2.3, 0, 2.3] : /rrr|jjj|bbb/.test(row.code) ? [-2.3, 0, 2.3] : os.map(o => o.x)) for (const y of ys) { const to = put(f, x, y + h), v = sub(to, cam), c = dot(v, dir) / Math.hypot(...v) / Math.hypot(...dir); m++; if (c > Math.cos(.56) && free(cam, Math.min(s, cs), to, S1)) n++; }
      if (n >= m * .5) first = first || q; else first = 0;
    }
    // Ein Balken über die ganze Breite verdeckt, was dahinter steht, bis die Kamera hindurch ist
    const i = data.rows.indexOf(row), wall = data.rows[i - 1]; if (wall?.code === 'rrr' && !wall.dach && !hole) first = Math.min(first, (row.beat - wall.beat) * BEAT - .2);
    out.push({ beat: row.beat, code: row.code, sicht: +first.toFixed(2) });
  }
  return out;
}

// Der Balken zwischen den beiden Loopings im Freizeitpark ist so gewünscht und kommt etwas schneller
for (const L of [LEVEL, LEVEL2, LEVEL3, LEVEL4, LEVEL5, LEVEL6, LEVEL6B, LEVEL7, LEVEL8, LEVEL9, LEVEL10, LEVEL12, LEVEL13]) test(`${L.name}: jedes Hindernis ist mindestens ${MIN} s vorher zu sehen`, () => assert.deepEqual(sightTimes(L).filter(r => r.sicht < (L === LEVEL5 && r.beat === 54.2 ? .75 : MIN)).map(r => `Schlag ${r.beat} ${r.code}: ${r.sicht} s`), []));
