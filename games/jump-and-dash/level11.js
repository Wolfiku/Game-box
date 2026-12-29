// ── Pinball ───────────────────────────────────────────────────────────────────
// Kein Ziel, nur Punkte: Runde um Runde den Flippertisch hinunter, jede etwas schneller und dichter.
// Die Hindernisse werden je Runde neu gewürfelt, darum hilft kein Auswendiglernen. Alles ist mit einem Blick zu lösen.
import { Flipperbahn, FORK, TREFFB, LOCHB, RUNDE } from './flipperbahn.js';
import { BEAT, smooth } from './path.js';
import { layout } from './things.js';

// Tempo der Bahn über den Schlägen. Abschuss, Feld, Rohr
const TEMPO = [[0, 5], [2.7, 5], [3.6, 330], [9, 300], [12.5, 95], [14.2, 47], [87, 46], [90, 110], [93.5, 95], [96, 5]];
export const FEDER = 75, FLUG = 5, AUFBAU = 16.8; // Feder zum Jackpot, Dauer des Flugs, erstes mögliches Hindernis

// [Schlag, Abstand, Höhe, Seite, Blick voraus, Fokus, Weitwinkel, Rolle, aufrecht, Blickhöhe]
const K = (d, h, look, wide, ty = 1.2) => [d, h, 0, look, 0, wide, 0, 0, ty], NORMAL = K(8, 4.4, 13, 10), SCHUSS = [[0, ...K(8.6, 4.6, 26, 4, 5)], [3, ...K(8.6, 4.6, 26, 6, 5)], [4.5, ...K(12, 5, 34, 24, 3)], [9.5, ...K(12, 5, 34, 24, 3)], [13, ...K(9, 4.8, 18, 16)], [15, ...NORMAL], [25, ...NORMAL]], SCHLUSS = [[72, ...NORMAL], [85.6, ...NORMAL], [87.2, ...K(8, 3.8, 11, 14, .6)], [90, ...K(9, 3, 16, 20, 1.3)], [94, ...K(9, 3.4, 18, 12, 1.6)], [96, ...K(8.6, 4.6, 26, 4, 5)]];
export const WEGE = {
  bumper: { name: 'Bumper-Stadt', farbe: '#ff3d7f', lane: 0, camera: [], frei: [[27, 30.4], [70, 73]], fest: [[56.2, 'hhh', 1, { d: 3.4, hoch: 6.5 }]] },
  rampe: { name: 'Chrom-Rampe', farbe: '#35d6ff', lane: 1, camera: [[31, ...K(8, 4.2, 13, 14, 1.6)], [33, ...K(8.6, 4.2, 16, 22, 2.6)], [39, ...K(8.6, 4.2, 16, 22, 2.6)], [41, ...K(8.6, 4.8, 17, 18, 1.4)], [55, ...K(8.6, 4.8, 17, 18, 1.4)], [57.6, ...NORMAL]], frei: [[27, 29.6], [32.4, 41], [70, 73]], fest: [[61, 'ggg', 1, { d: .85 }], [64.5, 'ggg', 1, { d: .85 }], [67, 'hhh', 1, { d: 3, hoch: 7 }]] },
  keller: { name: 'Maschinenraum', farbe: '#9dff3a', lane: 2, camera: [[31, ...K(7.8, 3.8, 13, 11, 1.2)], [68, ...K(7.8, 3.8, 13, 11, 1.4)]], frei: [[27, 32.4], [68.6, 73]], fest: [] }
};
export const LEVEL11 = { id: 'pinball', name: 'Pinball', welt: 3, whole: true, endlos: true, wartet: true, beats: RUNDE, gate: 1e6, tempo: TEMPO, runUp: 0, runOut: 0, rows: [], checkpointEvery: 1e6 };
export const wegLevel = weg => { const W = WEGE[weg]; return { ...LEVEL11, weg, camera: [...SCHUSS, [27, ...NORMAL], ...W.camera, ...SCHLUSS].sort((a, b) => a[0] - b[0]) }; };

// Tempo je Runde, höchstens doppelt so schnell. Dazu Schläge zwischen zwei Reihen: kleinster und größter Abstand
export const tempo = r => Math.min(1.8, .95 * 1.09 ** (r - 1));
// Je schneller die Runde, desto höher und weiter blickt die Kamera: [Abstand, Höhe, Blick voraus] dazu
export const fern = (r, b) => { const z = Math.min(1, (tempo(r) - .95) / .8) * smooth(Math.min(1, Math.max(0, Math.min((b - 13) / 3, (87 - b) / 3)))); return [3 * z, 2.8 * z, 5 * z]; };
export const luft = r => r < 2 ? [2.5, 3] : r < 3 ? [2, 3] : r < 5 ? [2, 2.5] : r < 7 ? [1.5, 2.5] : [1.5, 2];

export const wuerfel = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// Jeder Weg spielt sich anders. x ausweichen, j springen, r rollen, K rollende Stahlkugel, dazu volle Reihen
const MIX = {
  feld: { eins: 3, zwei: 3, J: 2, R: 2, misch: 1, K: 0 }, bumper: { eins: 3, zwei: 6, J: 1, R: .6, misch: 1, K: 3 }, rampe: { eins: 2.4, zwei: 2, J: 5, R: .6, misch: 2.4, K: 0 },
  keller: { eins: 1.4, zwei: 3, J: 1, R: 5, misch: 3.4, K: 0 }, unten: { eins: 2, zwei: 4, J: 2, R: 2, misch: 2.4, K: 1.6 }
};
function strecke(von, bis, mix, runde, rnd, lane, frei, davor = -9) {
  const rows = [], [kurz, lang] = luft(runde), M = { ...MIX[mix] }; if (runde < 2) { M.misch *= .3; M.K = 0; } else if (runde > 3) { M.misch *= 1.6; M.zwei *= 1.3; } const sum = Object.values(M).reduce((a, b) => a + b); let b = Math.max(von, davor + kurz), last = '';
  while (b < bis) {
    const zu = frei.find(([a, e]) => b > a && b < e); if (zu) { b = zu[1]; continue; }
    let q = rnd() * sum, art; for (const k in M) if ((q -= M[k]) <= 0) { art = k; break; } art ??= 'eins'; if (art === last && 'JR'.includes(art)) art = 'zwei'; last = art;
    // die freie Spur liegt höchstens eine Spur neben der alten, wenn es eng ist
    const ziele = [0, 1, 2].filter(l => l !== lane && (kurz >= 2 || Math.abs(l - lane) < 2)), neu = rnd() < .82 ? ziele[rnd() * ziele.length | 0] : lane; let code;
    if (art === 'J') code = 'jjj'; else if (art === 'R') code = 'rrr'; else if (art === 'eins') { const x = rnd() < .75 ? lane : (lane + 1) % 3; code = [0, 1, 2].map(i => i === x ? 'x' : '_').join(''); if (x === lane) lane = neu === x ? (x === 1 ? rnd() < .5 ? 0 : 2 : 1) : neu; }
    else if (art === 'zwei') { lane = neu; code = [0, 1, 2].map(i => i === lane ? '_' : 'x').join(''); } else if (art === 'K') { lane = neu; code = [0, 1, 2].map(i => i === lane ? '_' : 'K').join(''); if (rnd() < .5) code = code.replace('K', '_'); }
    else { lane = neu; const a = mix === 'keller' ? 'r' : mix === 'rampe' ? 'j' : rnd() < .5 ? 'j' : 'r'; code = [0, 1, 2].map(i => i === lane ? a : 'x').join(''); }
    rows.push([+b.toFixed(2), code, lane]); b += Math.round((kurz + rnd() * (lang - kurz)) * 2) / 2 + (code === 'rrr' && runde < 5 ? .5 : 0);
  }
  return rows;
}
// Eine ganze Runde für alle drei Wege. Oben und unten sind sie gleich, damit beim Abbiegen nichts springt
export function runde(nr, rnd, bahnen) {
  const o = {}, oben = strecke(AUFBAU, 24.4, 'feld', nr, rnd, 1, []), seite = rnd() < .5 ? 0 : 2, L = oben.at(-1)?.[2] ?? 1;
  const unten = strecke(76.8, 85.2, 'unten', nr, rnd, 2 - seite, []); // auf der anderen Spur kommt man an der Feder vorbei
  for (const weg in WEGE) {
    const W = WEGE[weg], frei = [...W.frei, ...W.fest.map(([b, , , q]) => [b - 1.7, b + q.d + 1.6])], mitte = strecke(30.4, 70, weg, nr, rnd, W.lane, frei);
    const rows = [...oben, ...mitte, ...W.fest.map(f => [...f]), ...unten].sort((a, b) => a[0] - b[0]); let lane = L; for (const r of rows) if (r[1] === 'ggg' || r[1] === 'hhh') r[2] = lane; else lane = r[2];
    const path = bahnen[weg], data = layout({ ...path.level, rows, gate: 88 }, path);
    data.nuts = data.nuts.filter(n => n.s0 > path.B(14.4) && !(n.s0 > path.B(FORK - 1.8) && n.s0 < path.B(FORK + 2.6))); data.weg = weg;
    // Silberkugeln: in jeder Hälfte eine, immer neben der sicheren Spur zwischen zwei Reihen
    data.kugeln = [[AUFBAU, 25], [31, 69], [77.5, 85.6]].map(([a, e]) => { const F = rows.filter((r, i) => r[0] >= a && r[0] < e && rows[i + 1] && rows[i + 1][0] - r[0] >= 2 && rows[i + 1][0] < e + 1 && !frei.some(([p, q]) => r[0] + 1 > p && r[0] + 1 < q)); if (!F.length) return null; const r = F[rnd() * F.length | 0], i = rows.indexOf(r), b = (r[0] + rows[i + 1][0]) / 2, l = r[2] === 1 ? rnd() < .5 ? 0 : 2 : 1; return { beat: b, lane: l, s: path.B(b), x: (l - 1) * 2.3, weg: 0 }; }).filter(Boolean);
    data.feder = { beat: FEDER, end: FEDER + FLUG, lane: seite, s: path.B(FEDER), x: (seite - 1) * 2.3 };
    data.nuts = data.nuts.filter(n => !data.kugeln.some(k => Math.abs(k.s - n.s0) < 5 && k.x === n.x)); o[weg] = data;
  }
  return o;
}
export function* bahnbau(B) { for (const w in WEGE) { B[w] = new Flipperbahn(wegLevel(w)); yield 0; } } // zum Laden, Stück für Stück
export const bahnen = () => Object.fromEntries(Object.keys(WEGE).map(w => [w, new Flipperbahn(wegLevel(w))]));
export { BEAT, FORK, TREFFB, LOCHB, RUNDE };
