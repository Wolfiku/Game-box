// ── Pinball ───────────────────────────────────────────────────────────────────
// Kein Ziel, nur Punkte: Runde um Runde den Flippertisch hinunter, jede etwas schneller und dichter.
// Die Hindernisse werden je Runde neu gewürfelt, darum hilft kein Auswendiglernen. Alles ist mit einem Blick zu lösen.
import { Flipperbahn, FORK, TREFFB, LOCHB, RUNDE, TEILUNG } from './flipperbahn.js';
import { BEAT, smooth } from './path.js';
import { layout } from './things.js';

const { max } = Math;

// Tempo der Bahn über den Schlägen. Abschuss, Feld, Rohr
const TEMPO = [[0, 1.2], [3, 1.2], [3.6, 330], [9, 300], [12.5, 95], [14.2, 47], [103, 46], [106, 110], [109, 105], [110.8, 9], [112, 1.2]];
export const FEDER = 91, FLUG = 5, AUFBAU = 16.8; // Feder zum Jackpot, Dauer des Flugs, erstes mögliches Hindernis

// [Schlag, Abstand, Höhe, Seite, Blick voraus, Fokus, Weitwinkel, Rolle, aufrecht, Blickhöhe]
const K = (d, h, look, wide, ty = 1.2) => [d, h, 0, look, 0, wide, 0, 0, ty], NORMAL = K(8, 4.4, 13, 10), KURVE = K(9, 5, 19, 14, 1); // in den engen Kurven weiter voraus schauen
// Der Film beim ersten Abschuss: ein Blick von vorn, dann schwenkt die Kamera einmal hinter den Roboter und bleibt dort. Seite 180 = von vorn, 360 = dahinter
const F = (d, h, seite, look, fokus, wide, ty) => [d, h, seite, look, fokus, wide, 0, 0, ty];
const SCHUSS = [
  [0, ...F(5.2, 1.7, 212, 0, 1, -12, 1.2)], [.9, ...F(4.9, 1.4, 216, 0, 1, -13, 1.1)], [2.9, ...F(6.4, 2.2, 280, .6, 1, 0, 1.3)], [3.4, ...F(7.2, 2.6, 306, 2, .8, 6, 1.5)], [5, ...F(9, 3, 360, 15, .3, 20, 2.1)],
  [9.8, ...F(9.6, 3.6, 360, 15, .3, 20, 2.2)], [12.4, ...F(10, 4.8, 360, 16, .2, 16, 2)], [14.6, ...F(8, 4.4, 360, 13, 0, 10, 1.2)], [14.6, ...NORMAL]]; // 360 und 0 sind derselbe Blick
const RUNTER = [[88, ...NORMAL], [101.4, ...NORMAL], [103, ...K(8.4, 4.8, 9, 14, .4)], [105.2, ...K(8.8, 3.2, 14, 18, 1.4)]];
const SCHLUSS = [...RUNTER, [108.6, ...K(8.4, 3, 13, 16, 1.4)], [112, ...F(5.2, 1.7, 212, 0, 1, -12, 1.2)]];
// Ab dem zweiten Mal kurz: Die Kamera bleibt hinter dem Roboter. Er verschwindet bei AB im Licht und kommt bei AN oben schon im Flug wieder heraus
export const KURZ = { ab: 105.1, los: 2.8, weg: 4.7, an: 9, camera: [[0, ...F(7, 2.8, -62, 1.5, .9, 4, 1.4)], [3.2, ...F(7, 2.8, -62, 1.5, .9, 4, 1.4)], [4.6, ...K(8.8, 3.2, 14, 18, 1.4)], [9, ...K(8.8, 3.2, 14, 18, 1.4)], [12.4, ...K(9.6, 4.6, 15, 15, 1.6)], [14.6, ...NORMAL], [27, ...NORMAL], ...RUNTER] };
export const FILM = [102.2, 13.4]; // von … bis: so lange führt der Film, gelenkt wird erst danach wieder
export const imFilm = b => b >= FILM[0] || b < FILM[1];
// teile: Mischung der Hindernisse auf dem gemeinsamen Stück und links/rechts an den beiden Abzweigungen. fest: [Teil, Seite, Reihe], Teil -1 = gemeinsames Stück
export const WEGE = {
  bumper: { name: 'Bumper-Stadt', farbe: '#ff3d7f', camera: [[29.5, ...KURVE], [84, ...KURVE]], frei: [[26, 29.6], [85.6, 89]], teile: ['bumper', ['kugeln', 'slalom'], ['sprung', 'tor']], fest: [[-1, 0, [56.4, 'hhh', 1, { d: 3.2, hoch: 6.5 }]], [1, 0, [65.2, 'hhh', 1, { d: 2.8, hoch: 5 }]]] },
  rampe: { name: 'Chrom-Rampe', farbe: '#35d6ff', camera: [[31, ...K(8, 4.2, 13, 14, 1.6)], [33, ...K(8.6, 4.2, 16, 22, 2.6)], [40.4, ...K(8.6, 4.2, 16, 22, 2.6)], [42.4, ...K(8.6, 4.8, 17, 18, 1.4)], [72, ...K(8.6, 4.8, 17, 18, 1.4)], [74.4, ...K(6.2, 3, 7, 22, 1.2)], [80, ...K(6.2, 3, 7, 22, 1.2)], [83, ...NORMAL]], frei: [[26, 29.4], [32.4, 43], [85, 89]], teile: ['rampe', ['rampe', 'tor'], ['rampe', 'slalom']], fest: [[0, 0, [54, 'ggg', 1, { d: .85 }]], [0, 0, [58, 'ggg', 1, { d: .85 }]], [0, 1, [56, 'hhh', 1, { d: 3, hoch: 7 }]], [1, 1, [74, 'ggg', 1, { d: .85 }]], [1, 1, [78, 'ggg', 1, { d: .85 }]]], looping: [1, 0, [73, 81.5]] },
  keller: { name: 'Maschinenraum', farbe: '#9dff3a', camera: [[30.5, ...KURVE], [84, ...KURVE]], frei: [[26, 32.4], [84.6, 89]], teile: ['keller'], fest: [] }
};
// Alle Formen eines Wegs: ohne Abzweigung eine, sonst vier. bahn() holt die passende Bahn, festes() ihre festen Stellen
export const formen = weg => TEILUNG[weg].length ? ['00', '01', '10', '11'] : ['00'];
export const bahn = (B, weg, art = '00') => B[art === '00' ? weg : weg + art];
export const festes = (weg, art) => WEGE[weg].fest.filter(([t, v]) => t < 0 || +art[t] === v).map(f => f[2]);
export const LEVEL11 = { id: 'pinball', name: 'Pinball', welt: 3, whole: true, endlos: true, wartet: true, beats: RUNDE, gate: 1e6, tempo: TEMPO, runUp: 0, runOut: 0, rows: [], checkpointEvery: 1e6 };
export const wegLevel = weg => { const W = WEGE[weg]; return { ...LEVEL11, weg, camera: [...SCHUSS, [27, ...NORMAL], ...W.camera, ...SCHLUSS].sort((a, b) => a[0] - b[0]) }; };

// Tempo je Runde, höchstens doppelt so schnell. Dazu Schläge zwischen zwei Reihen: kleinster und größter Abstand
export const tempo = r => Math.min(1.8, .95 * 1.09 ** (r - 1));
// Je schneller die Runde, desto höher und weiter blickt die Kamera: [Abstand, Höhe, Blick voraus] dazu
export const fern = (r, b) => { const z = Math.min(1, (tempo(r) - .95) / .8) * smooth(Math.min(1, Math.max(0, Math.min((b - 14) / 3, (101 - b) / 3)))); return [3 * z, 2.8 * z, 5 * z]; };
export const luft = r => r < 2 ? [2.5, 3] : r < 3 ? [2, 3] : r < 5 ? [2, 2.5] : r < 7 ? [1.5, 2.5] : [1.5, 2];

export const wuerfel = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// Jeder Weg spielt sich anders. x ausweichen, j springen, r rollen, K rollende Stahlkugel, dazu volle Reihen
const MIX = {
  feld: { eins: 3, zwei: 3, J: 2, R: 2, misch: 1, K: 0 }, bumper: { eins: 3, zwei: 6, J: 1, R: .6, misch: 1, K: 3 }, slalom: { eins: 2, zwei: 8, J: .6, R: .6, misch: 2, K: 0 }, kugeln: { eins: 1, zwei: 2, J: 1.4, R: 1, misch: 1, K: 7 }, sprung: { eins: 1, zwei: 1.4, J: 6, R: 1, misch: 3, K: 0 }, tor: { eins: 1, zwei: 1.6, J: 1, R: 5, misch: 4, K: 0 }, rampe: { eins: 2.4, zwei: 2, J: 5, R: .6, misch: 2.4, K: 0 },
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
    else { lane = neu; const a = mix === 'keller' || mix === 'tor' ? 'r' : mix === 'rampe' || mix === 'sprung' ? 'j' : rnd() < .5 ? 'j' : 'r'; code = [0, 1, 2].map(i => i === lane ? a : 'x').join(''); }
    rows.push([+b.toFixed(2), code, lane]); b += Math.round((kurz + rnd() * (lang - kurz)) * 2) / 2 + (code === 'rrr' && runde < 5 ? .5 : 0);
  }
  return rows;
}
// Die Maschine wählt den Weg: Bumper-Stadt oder Rampe, nie dreimal dasselbe, und nur selten geht es in den Keller
export const KELLER = .06;
export function waehle(rnd, vorher = []) { const q = rnd(), oben = ['bumper', 'rampe']; if (vorher.length && vorher.at(-1) !== 'keller' && q < KELLER) return 'keller'; const [a, b] = vorher.slice(-2); return a && a === b && oben.includes(a) ? oben.find(w => w !== a) : oben[rnd() < .5 ? 0 : 1]; }
// Eine ganze Runde auf einem Weg, für alle seine Formen. Die gemeinsamen Stücke sind in allen gleich, darum merkt man das Umschalten an einer Abzweigung nicht
export function runde(nr, rnd, B, { weg = waehle(rnd), art } = {}) {
  const W = WEGE[weg], T = TEILUNG[weg], M = W.teile, seite = rnd() < .5 ? 0 : 2, zu = f => [f[0] - 1.7, f[0] + f[3].d + 1.6], ecken = T.flatMap(([a, b]) => [[a - .6, a + 1.5], [b - 1.5, b + .8]]);
  const reihen = (a, e, mix, lane, t, v, davor) => { const F = W.fest.filter(f => f[0] === t && (t < 0 || f[1] === v)).map(f => f[2]).filter(f => f[0] >= a && f[0] < e), L = W.looping?.[0] === t && W.looping[1] === v ? [W.looping[2]] : [], R = strecke(a, e, mix, nr, rnd, lane, [...W.frei, ...ecken, ...L, ...F.map(zu)], davor); return [...R, ...F.map(f => [...f])].sort((x, y) => x[0] - y[0]); };
  const letzte = R => R.at(-1)?.[0] ?? -9, spur = (R, l = 1) => R.at(-1)?.[2] ?? l, S = []; // S: Stücke der Reihe nach, geteilte haben zwei Seiten
  { const oben = strecke(AUFBAU, 25, 'feld', nr, rnd, 1, []); S.push([oben]); let a = 29.4, davor = letzte(oben), lane = spur(oben); T.forEach(([s, j], i) => { const g = reihen(a, s, M[0], lane, -1, 0, davor); S.push([g]); const Z = [0, 1].map(v => reihen(s, j, M[i + 1][v], v ? 2 : 0, i, v, max(davor, letzte(g)))); S.push(Z); davor = max(davor, letzte(g), ...Z.map(letzte)); lane = 1; a = j; }); const g = reihen(a, 86, M[0], lane, -1, 0, davor); S.push([g]); S.push([strecke(92.8, 101, 'unten', nr, rnd, 2 - seite, [], letzte(g))]); } // auf der anderen Spur kommt man an der Feder vorbei
  // Silberkugeln: in jedem Stück höchstens eine (in sehr langen zwei), immer neben der sicheren Spur zwischen zwei Reihen. Drei davon reichen für den Multiball
  const kugel = R => { const F = R.filter((r, i) => R[i + 1] && R[i + 1][0] - r[0] >= 1.5 && R[i + 1][0] - r[0] < 5 && !'gh'.includes(r[1][0]) && !'gh'.includes(R[i + 1][1][0]) && !W.frei.some(([p, q]) => r[0] + 1 > p && r[0] + 1 < q)); if (!F.length) return null; const r = F[rnd() * F.length | 0], n = R[R.indexOf(r) + 1]; return { beat: (r[0] + n[0]) / 2, lane: r[2] === 1 ? rnd() < .5 ? 0 : 2 : 1 }; }, silber = S.slice(0, -1).map(Z => Z.map(R => R.length > 10 ? [kugel(R.slice(0, R.length >> 1)), kugel(R.slice(R.length >> 1))] : [kugel(R)]));
  const o = { weg, art: T.length ? art ?? `${rnd() * 2 | 0}${rnd() * 2 | 0}` : '00', alle: {} };
  for (const a of formen(weg)) {
    let t = 0; const seiten = S.map(Z => Z.length > 1 ? +a[t++] : 0), rows = S.flatMap((Z, i) => Z[seiten[i]].map(r => [...r])), path = bahn(B, weg, a); let lane = 1; for (const r of rows) if (r[1] === 'ggg' || r[1] === 'hhh') r[2] = lane; else lane = r[2];
    const data = layout({ ...path.level, rows, gate: 88 }, path); data.weg = weg; data.art = a;
    data.nuts = data.nuts.filter(n => n.s0 > path.B(14.8));
    data.kugeln = silber.flatMap((Z, i) => Z[seiten[i]]).filter(Boolean).map(k => ({ ...k, s: path.B(k.beat), x: (k.lane - 1) * 2.3, weg: 0 }));
    data.feder = { beat: FEDER, end: FEDER + FLUG, lane: seite, s: path.B(FEDER), x: (seite - 1) * 2.3 };
    data.nuts = data.nuts.filter(n => !data.kugeln.some(k => Math.abs(k.s - n.s0) < 5 && k.x === n.x)); o.alle[a] = data;
  }
  // Was auf der anderen Seite einer Abzweigung liegt, soll man im Vorbeilaufen auch sehen
  for (const a in o.alle) o.alle[a].neben = T.flatMap(([s, j], i) => { const D = o.alle[[...a].map((c, k) => k === i ? 1 - c : c).join('')], im = b => b >= s && b < j; return D.obstacles.filter(q => im(q.beat) && !q.v); });
  return o;
}
export function* bahnbau(B) { for (const w in WEGE) for (const a of formen(w)) { B[a === '00' ? w : w + a] = new Flipperbahn(wegLevel(w), a); yield 0; } } // zum Laden, Stück für Stück
export const bahnen = () => { const B = {}; for (const _ of bahnbau(B)); return B; };
export { TEILUNG };
export { BEAT, FORK, TREFFB, LOCHB, RUNDE };
