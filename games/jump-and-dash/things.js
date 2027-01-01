// ── Hindernisse, Gegner, Muttern ──────────────────────────────────────────────
// Farbe sagt, was zu tun ist: gelb = springen, türkis = rollen, rot = ausweichen.
import { THREE } from './gl.js';
import { Kit, Glow, Pool } from './kit.js';
import { M } from './gl.js';
import { newFrame, BEAT } from './path.js';
import { LKW, AUTO, TOP } from './level2.js';

export const LANE = 2.3;
export const YELLOW = '#ffc21a', CYAN = '#1fe6ff', RED = '#ff2a3c';
const DARK = '#262a30', STEEL = '#7f8a94';

const hurdle = w => k => {
  k.set(DARK, { g: .5, l: 1 }); for (const s of [-1, 1]) { k.rbox(s * w / 2, .5, 0, .22, 1, .5, .06, 2); k.set(YELLOW, { e: .7, p: .4 }).rbox(s * w / 2, 1.04, 0, .16, .1, .36, .04, 2); k.set(DARK, { g: .5 }); }
  k.set('#ffb400', { g: .6, l: 5, uv: .55 }).rbox(0, .66, 0, w - .1, .4, .22, .07, 2);
  k.set(YELLOW, { e: .75 }).rbox(0, .9, 0, w - .2, .07, .1, .03, 1);
  k.set(STEEL, { g: .8 }).beam([-w / 2, .22, 0], [w / 2, .22, 0], .06, 8);
};
const gate = w => k => {
  const h = 4.1; k.set(DARK, { g: .5, l: 9 }).rbox(0, 1.42 + (h - 1.42) / 2, 0, w, h - 1.42, .8, .1, 2);
  k.set('#3c464f', { g: .6, l: 1, uv: .4 }).rbox(0, 2.1, .43, w - .4, .9, .1, .04, 2);
  k.set(STEEL, { g: .7 }); for (const s of [-1, 1]) { k.rbox(s * (w / 2 + .02), 2.1, 0, .16, 4.3, .3, .05, 2); }
  k.set(CYAN, { e: .85 }).rbox(0, 1.4, .3, w - .16, .09, .16, .03, 1);
  // Pfeile nach unten
  k.set(CYAN, { e: .6, p: .6 }); const n = Math.max(1, Math.round(w / 2.3)); for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 2.3; for (const s of [-1, 1]) k.group(x + s * .2, 2.1, .5, () => k.turn('z', s * .8).box(0, 0, 0, .56, .13, .04)); }
};
const block = k => {
  k.set('#4a2226', { g: .5, l: 6, uv: .43 }).rbox(0, 1.45, 0, 2.05, 2.9, 1.9, .12, 2);
  k.set(DARK, { g: .6, l: 1 }); for (const x of [-1, 1]) k.rbox(x * .98, 1.45, .9, .2, 3, .24, .06, 2); k.rbox(0, .1, .9, 2.1, .2, .26, .06, 2); k.rbox(0, 2.86, .9, 2.1, .2, .26, .06, 2);
  k.set(RED, { e: .85, p: .35 }); for (const s of [-1, 1]) k.group(0, 1.6, .985, () => k.turn('z', s * .785).box(0, 0, 0, 1.35, .17, .05));
  k.set(RED, { e: .6 }).rbox(0, .24, .99, 1.6, .06, .06, .02, 1);
};
const EVIL = '#5c1f3a';
export const crawler = k => {
  k.set(EVIL, { g: .85 }).push().move(0, .32, 0).scale(1, .82, 1.1).ball(0, 0, 0, .62, 20, 1, 0).pop();
  k.set(DARK, { g: .5 }).cyl(0, .28, 0, .68, .16, 'y', 20); k.set(DARK, { g: .7 }).rbox(0, .5, .52, .56, .24, .26, .1, 3);
  k.set(RED, { e: 1 }).capsule(0, .5, .66, .07, .26, 'x', 10);
  k.set(STEEL, { g: .8 }); for (const s of [-1, 1]) for (const z of [-.4, .05, .5]) { k.beam([s * .5, .32, z * .8], [s * .86, .5, z], .05, 6); k.beam([s * .86, .5, z], [s * 1.02, .03, z * 1.15], .04, 6); }
  k.set(YELLOW, { e: .5, p: .5 }).ball(0, .84, 0, .1, 10);
};
export const saw = k => { k.set('#c6ccd2', { g: .95 }).gear(0, 0, 0, .52, .06, 13, .2); k.set(RED, { e: .5 }).cyl(0, 0, 0, .13, .1, 'z', 14); };
// Sperrdrohne: spurbreit und höher als jeder Sprung. Alles an ihr zeigt nach unten: Pfeile, leuchtende Unterkante, Auge in Türkis
export const drone = k => { // Nullpunkt 1,95 m über der Bahn, Unterkante bei 1,4 m, oben 4,6 m
  const w = 2.12, Z = .3;
  k.set(DARK, { g: .55, l: 9 }).rbox(0, .62, 0, w, 2.24, .52, .12, 3); k.set('#0b2a33', { g: .7 }).rbox(0, .66, .27, w - .3, 1.86, .08, .05, 2);
  k.set(CYAN, { e: .5 }); for (const s of [-1, 1]) k.rbox(s * (w / 2 - .06), .62, .26, .08, 2.1, .1, .03, 1); k.rbox(0, 1.68, .26, w - .1, .07, .1, .03, 1);
  k.set(CYAN, { e: 1 }).rbox(0, -.5, .06, w + .04, .17, .56, .06, 2); // Unterkante
  k.set('#4feaff', { e: .8, p: .4 }); for (const [y, q] of [[1.12, 1], [.3, 1.16]]) for (const s of [-1, 1]) k.group(s * .33 * q, y, Z + .05, () => k.turn('z', s * .78).box(0, 0, 0, .98 * q, .25 * q, .07)); // Pfeile
  k.set(EVIL, { g: .85 }).rbox(0, 2.12, 0, 1.36, .78, .92, .28, 4); k.set(DARK, { g: .9 }).rbox(0, 2.1, .4, .98, .44, .2, .12, 3); k.set(CYAN, { e: 1 }); for (const s of [-1, 1]) k.group(s * .24, 2.08, .51, () => k.turn('z', s * .32).rbox(0, 0, 0, .3, .14, .05, .04, 2)); // Kopf schaut nach unten
  for (const s of [-1, 1]) { k.set(STEEL, { g: .8 }).beam([s * .5, 2.2, 0], [s * .98, 2.5, 0], .1, 8); k.set(DARK, { g: .6 }).push().move(s * .98, 2.56, 0).turn('x', Math.PI / 2).ring(0, 0, 0, .56, .07, 24, 6).pop(); k.set(DARK, { g: .6 }).cyl(s * .98, 2.5, 0, .13, .2, 'y', 10); }
};
// X: Platz des Hindernisses. Schwebt nur leicht, damit die Unterkante immer gleich hoch wirkt
const DB = new THREE.Matrix4(), DA = new THREE.Matrix4();
export const drohne = (P, X, time, q) => { X.multiply(DA.makeTranslation(Math.sin(time * 2.1 + q) * .05, 1.97 + Math.sin(time * 4 + q) * .05, 0)); P.d.add(X); for (const x of [-1, 1]) { DB.copy(X).multiply(DA.makeTranslation(x * .98, 2.62, 0)).multiply(DA.makeRotationY(time * 40 * x)).multiply(DA.makeScale(1.7, 1.7, 1.7)); P.blade.add(DB); } };
export const blades = k => { k.set('#aeb6be', { g: .8 }); for (let i = 0; i < 3; i++) k.group(0, 0, 0, () => k.turn('y', i * 2.094).box(.16, 0, 0, .3, .02, .07)); };
const stomper = k => { // Stampfer: ein Fuß mit Auge, der im Takt aufschlägt
  k.set(EVIL, { g: .8, l: 1 }).rbox(0, 1.7, 0, 1.7, 1.5, 1.4, .3, 4); k.set(DARK, { g: .8 }).rbox(0, 1.85, .66, 1.2, .5, .16, .14, 3);
  k.set(RED, { e: 1 }); for (const s of [-1, 1]) k.group(s * .28, 1.86, .76, () => k.turn('z', s * -.35).rbox(0, 0, 0, .36, .13, .04, .03, 2));
  k.set(STEEL, { g: .85 }).cyl(0, .8, 0, .34, .6, 'y', 16); k.set(DARK, { g: .5, l: 5, uv: .6 }).rbox(0, .28, 0, 1.9, .54, 1.7, .12, 3); k.set(RED, { e: .7 }).rbox(0, .1, .86, 1.7, .08, .05, .02, 1);
  k.set(DARK, { g: .6 }); for (const s of [-1, 1]) { k.cyl(s * .95, 1.8, 0, .24, .24, 'x', 16); k.beam([s * 1.02, 1.8, 0], [s * 1.02, .9, .3], .18, 8); }
};
export const nut = k => { // Sechskantmutter
  const n = 6, R = .4, r = .2, d = .13; k.set('#ffc53a', { g: 1, e: .1 });
  for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, A = [Math.cos(a), Math.sin(a)], B = [Math.cos(b), Math.sin(b)]; k.room(16, 24);
    const quad = (p, nn) => { const s = k.n; p.forEach(q => k.v(...q, ...nn, 0, 0)); k.tri(s, s + 1, s + 2); k.tri(s, s + 2, s + 3); }, m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
    quad([[A[0] * R, A[1] * R, d], [A[0] * R, A[1] * R, -d], [B[0] * R, B[1] * R, -d], [B[0] * R, B[1] * R, d]], [m[0], m[1], 0]);
    for (const s of [1, -1]) { const p = [[A[0] * r, A[1] * r, d * s], [A[0] * R, A[1] * R, d * s], [B[0] * R, B[1] * R, d * s], [B[0] * r, B[1] * r, d * s]]; quad(s > 0 ? p : p.reverse(), [m[0] * .35, m[1] * .35, s]); }
    quad([[B[0] * r, B[1] * r, d], [B[0] * r, B[1] * r, -d], [A[0] * r, A[1] * r, -d], [A[0] * r, A[1] * r, d]], [-m[0], -m[1], 0]); }
};

// Schein auf der Bahn unter jedem Hindernis: aus der Ferne sieht man zuerst die Farbe
export const pool = (color, w, k = .6) => new Glow().disc([0, .03, .9], [w * .62, 0, 0], [0, 0, 2.6], color, k).finish();

const KIND = {
  j: { act: 'jump', color: YELLOW }, r: { act: 'roll', color: CYAN }, x: { act: 'dodge', color: RED }, s: { act: 'dodge', color: RED }, c: { act: 'jump', smash: true, color: YELLOW }, d: { act: 'roll', color: CYAN },
  // Nur auf der Brücke. v: Tempo auf der Strecke, len: Länge hinter der Vorderkante, top: darüber hinweg kann man springen
  v: { act: 'dodge', color: RED, v: 9, len: 4.6 }, a: { act: 'dodge', color: RED, v: AUTO, len: 4.4, top: 1.25 }, w: { act: 'dodge', color: RED, len: 4.4, top: 1.25 }, L: { act: 'dodge', color: RED, v: AUTO, len: 15 },
  // Nur am Staudamm. o: Felsbrocken von oben, b: Baumstamm rollt entgegen
  o: { act: 'dodge', color: RED }, b: { act: 'jump', color: YELLOW, v: -9 },
  // Nur in der Stadt. k: schwingende Abrissbirne
  k: { act: 'dodge', color: RED },
  // Nur im Hafen. p: Räder eines Portalhubwagens, der entgegenkommt
  p: { act: 'dodge', color: RED, v: AUTO, len: 9 },
  // Nur auf dem Flippertisch. K: Stahlkugel rollt entgegen, man springt darüber oder weicht aus
  K: { act: 'jump', color: YELLOW, v: -17, len: 2 }
};
// Fahrende Hindernisse treffen den Roboter genau auf ihrem Schlag. t: Zeit der Level-Uhr
const RUCK = .5; // so weich fährt ein stehender Lkw an (Sekunden)
export const spot = (o, t) => { if (!o.v) return o.s0; if (o.type === 'b' && t < o.T - 3.4) return o.s0 - o.v * 3.4; if (o.go === undefined || t > o.go + RUCK) return o.s0 + o.v * (t - o.T); const u = Math.max(0, t - o.go + RUCK); return o.s0 + o.v * (o.go - o.T + u * u / (4 * RUCK)); };

// Aus den Reihen im Level wird die Liste der Hindernisse und die Mutternspur entlang der Ideallinie
export function layout(level, path) {
  const obstacles = [], decks = [], gaps = [], flights = [], huepfer = [], rows = level.rows.map(([beat, code, line, o = {}]) => ({ beat, code, line, ...o }));
  const jam = b => { const j = level.jam?.find(([, a, z]) => b >= a && b <= z); return j && j[0] * BEAT; };
  const put = o => { o.s = o.s0 = path.B(o.beat); o.T = o.beat * BEAT; if (o.v > 0) o.go = jam(o.beat); obstacles.push(o); };
  const single = (beat, i, c, x) => {
    if (c === 't' || c === 'T' || c === 'f') { const T = beat * BEAT, s0 = path.B(beat), v = x.v ?? (c === 'f' ? level.floss : LKW), len = path.B(beat + x.d) - s0 - v * x.d * BEAT; decks.push({ beat, end: beat + x.d, s: s0, s0, T, v, len, lane: i, x: (i - 1) * LANE, top: c === 'f' ? level.deckTop ?? TOP : TOP, ramp: c === 'T' ? len / 3 : 0, type: c, go: jam(beat) }); }
    else put({ beat, x: (i - 1) * LANE, lane: i, type: c, ...KIND[c] });
  };
  for (const row of rows) {
    const { beat, code } = row; row.s = path.B(beat);
    if (code === 'hhh') huepfer.push({ beat, end: beat + row.d, a: row.s, b: path.B(beat + row.d), hoch: row.hoch ?? 3.6, line: row.line }); // Federsprung: hebt von selbst ab, in der Luft wird gelenkt
    else if (code === 'ggg' || code === 'FFF') (code[0] === 'g' ? gaps : flights).push({ beat, end: beat + row.d, a: row.s, b: path.B(beat + row.d) });
    else if (code === 'jjj' || code === 'rrr' || code === 'bbb') { const c = code[0], one = row.dach > 1; put({ beat, x: one ? (row.lane - 1) * LANE : 0, lane: one ? row.lane : undefined, wide: !one, type: c, ...KIND[c], ...(row.dach && { h: row.dach === 3 ? level.deckTop : TOP, v: one ? row.v ?? LKW : 0 }) }); }
    else [...code].forEach((c, i) => { if (c !== '_') single(beat, i, c, row); });
  }
  for (const [beat, lane, c] of level.traffic || []) single(beat, lane, c, {});
  // Im Hafen wartet der Gegenverkehr vor dem nächsten Hindernis und fährt erst von dort los, statt hindurchzufahren
  if (level.fork || level.wartet) for (const o of obstacles) if (o.v < 0 && o.type !== 'b') { const q = Math.min(...obstacles.filter(n => !n.v && n.s0 > o.s0).map(n => n.s0)); o.go = o.T + Math.max(0, q - 2 - o.len - o.s0) / o.v; }
  const data = { obstacles, rows, decks, gaps, flights, huepfer }; data.nuts = level.whole ? trail(level, path, data, jam) : classic(level, path, rows);
  if (level.muttern) { const N = data.nuts, a = N.findIndex(n => n.s0 > path.B(level.fork)) + 1, zu = N.length - level.muttern, je = (N.length - a) / zu; for (let i = zu - 1; i >= 0; i--) N.splice(Math.floor(a + i * je), 1); } // auf beiden Wegen gleich viele: hinter der Gabelung gleichmäßig ausdünnen
  return data;
}
// Muttern: halbe Schläge. Vor einer Reihe schon auf deren Spur, über Hürden im Bogen, an Balken Pause
function classic(level, path, rows) {
  const nuts = [];
  for (let b = 3; b < level.gate - 3; b += .5) {
    const i = rows.findIndex(r => r.beat > b - .6), next = rows[i], prev = rows[i - 1]; if (b % 32 > 30.5 || b % 32 < .5 && b > 8) continue;
    const lane = next && next.beat - b < 2.6 ? next.line : prev ? prev.line : 1, near = [prev, next].find(r => r && Math.abs(r.beat - b) < .8);
    if (!near && next && next.beat - b < 3.1 && next.beat - b > 1.9 && prev && prev.line !== next.line) continue;
    const what = near && near.code[near.line]; let y = .75;
    if (what === 'j' || what === 'c') y = .75 + 1.75 * (1 - ((near.beat - b) / .8) ** 2); else if (what === 'r' || what === 'd') y = .55;
    const gap = !near && (b * 2 | 0) % 16 > 11 && next && next.beat - b > 1.5; if (gap) continue;
    const s = path.B(b); nuts.push({ s, s0: s, x: (lane - 1) * LANE, y, got: 0 });
  }
  return nuts;
}
// Brücke: die Spur läuft auch über die Dächer (dort fahren die Muttern mit) und durch die Luft
const FLUG = [1, 1, 2, 2, 1, 0, 0, 1, 1, 1];
export const flightY = u => 4.4 * 4 * u * (1 - u);
function trail(level, path, { rows, decks, gaps, flights, huepfer }, jam) {
  const nuts = [], add = (b, lane, y, v = 0) => { const s = path.B(b); nuts.push({ s, s0: s, T: b * BEAT, v, go: v ? jam(b) : undefined, x: (lane - 1) * LANE, y, got: 0 }); };
  for (let b = 3; b < level.gate - 1; b += .5) {
    // Auf dem Wasser: auf dem Floß, auf das man als Nächstes gehört, dazwischen im Bogen
    if (level.water?.some(w => b > w[0] && b < w[1] + .2)) { const mine = decks.filter(d => rows.some(r => r.beat === d.beat && r.line === d.lane)), on = mine.filter(d => b >= d.beat && b <= d.end), d = on.filter(d => b > d.beat + .5).at(-1) || on[0], nx = mine.find(d => d.beat > b), pv = mine.filter(d => d.end < b).at(-1); if (d) add(b, d.lane, level.deckTop + (rows.some(r => (r.code === 'rrr' || r.code[r.line] === 'd') && Math.abs(r.beat - b) < .6) ? .5 : .75), d.v); else if (nx || pv) add(b, (nx || pv).lane, 2.1); continue; }
    const fl = flights.find(f => b > f.beat - .2 && b < f.end + .2); if (fl) { const u = (b - fl.beat) / (fl.end - fl.beat); if (u > 0 && u < 1) add(b, FLUG[Math.floor(u * FLUG.length)], .75 + flightY(u)); continue; }
    const hu = huepfer.find(h => b >= h.beat && b <= h.end); if (hu) { const u = (b - hu.beat) / (hu.end - hu.beat), z = rows.find(r => r.beat > hu.beat && r.code !== 'hhh'); add(b, u < .3 ? hu.line : z?.line ?? hu.line, .75 + hu.hoch * 4 * u * (1 - u)); continue; }
    const i = rows.findIndex(r => r.beat > b - .6), next = rows[i], prev = rows[i - 1], want = r => r.code[0] === 'F' ? 1 : r.line;
    const wave = level.slalom?.find(w => b > w[0] && b < w[1]), lane = wave ? [2, 2, 1, 0, 0, 1][Math.floor((b - wave[0]) / .75) % 6] : next && next.beat - b < 1.9 ? want(next) : prev ? want(prev) : 1, near = [prev, next].find(r => r && Math.abs(r.beat - b) < .8), on = decks.find(d => d.lane === lane && b >= d.beat && b <= d.end), old = decks.find(d => b >= d.beat && b <= d.end);
    const jump = decks.find(d => !d.ramp && b > d.beat - .95 && b < d.beat + .35), hole = gaps.find(g => b > g.beat - .3 && b < g.end + .3);
    if (jump) { const p = (b - jump.beat + .3) / .65; add(b, jump.lane, TOP + .95 + 1.1 * Math.max(0, 1 - p * p), jump.v); continue; }
    if (hole) { const p = (b - (hole.beat + hole.end) / 2) / .66; add(b, lane, .85 + 1.65 * Math.max(0, 1 - p * p)); continue; }
    if (old && !on) continue; const up = on ? on.ramp ? TOP * Math.min(1, (path.B(b) - on.s0 - on.v * (b - on.beat) * BEAT) / on.ramp) : TOP : 0;
    if (level.water && !old && !on && up === 0 && decks.length && next?.code.includes('f')) { add(b, 1, .75); continue; }
    if (!near && next && next.beat - b < 2.6 && next.beat - b > 1.4 && prev && want(prev) !== want(next)) continue;
    const what = near && near.code[near.line]; let y = .75; if (what === 'j' || what === 'c' || what === 'b') y += 1.75 * (1 - ((near.beat - b) / .8) ** 2); else if (what === 'r' || what === 'd') y = .55;
    if (!near && !on && !wave && (b * 2 | 0) % 14 > 10) continue; add(b, lane, up + y, on ? on.v : 0);
  }
  return nuts;
}

// Alles Fahrende an seinen Platz zur Zeit t
export function advance(data, t) { for (const o of data.obstacles) if (o.v) o.s = spot(o, t); for (const d of data.decks) d.s = spot(d, t); for (const n of data.nuts) if (n.v) n.s = spot(n, t); }

export class Things {
  constructor(scene, path, data) {
    const G = M.glow.clone(); G.uniforms = M.glow.uniforms; G.polygonOffset = true; G.polygonOffsetFactor = -8; G.polygonOffsetUnits = -400;
    this.path = path; this.data = data; this.f = newFrame();
    const model = (fn, max) => { const k = new Kit(3000); fn(k); return new Pool(k.geometry(), max); }, glow = (c, w) => new Pool(pool(c, w), 14, G);
    this.pools = {
      j: model(hurdle(2.05), 14), J: model(hurdle(6.9), 6), r: model(gate(2.1), 14), R: model(gate(6.9), 6), x: model(block, 20), c: model(crawler, 10), saw: model(saw, 20), d: model(drone, 10), blade: model(blades, 20), s: model(stomper, 10), nut: model(nut, 90),
      gj: glow(YELLOW, 2.3), gJ: glow(YELLOW, 8), gr: glow(CYAN, 2.3), gR: glow(CYAN, 8), gx: glow(RED, 2.6)
    };
    this.group = new THREE.Group(); scene.add(this.group); for (const p of Object.values(this.pools)) this.group.add(p.mesh);
    // Feste Plätze: Grundmatrix je Hindernis einmal ausrechnen
    for (const o of data.obstacles) o.m = this.place(o.s, o.x, 0); for (const n of data.nuts) n.m = this.place(n.s, n.x, n.y);
    this.t = new THREE.Matrix4(); this.a = new THREE.Matrix4();
  }
  place(s, x, y, m = new THREE.Matrix4()) { const { p, t, u, r } = this.path.at(s, this.f); return m.set(r[0], u[0], -t[0], p[0] + r[0] * x + u[0] * y, r[1], u[1], -t[1], p[1] + r[1] * x + u[1] * y, r[2], u[2], -t[2], p[2] + r[2] * x + u[2] * y, 0, 0, 0, 1); }
  update(s, time, beat, show = true) {
    const P = this.pools, T = this.t, A = this.a, sin = Math.sin; for (const p of Object.values(P)) p.begin();
    if (show) {
      for (const o of this.data.obstacles) {
        const d = o.s - s; if (d < -14 || d > 250) continue; if (o.gone) continue;
        const wide = o.wide, near = Math.min(1, Math.max(0, (d + 14) / 14)), k = near;
        if (o.type === 'c') { T.copy(o.m).multiply(A.makeTranslation(0, Math.abs(sin(time * 13 + o.s)) * .07, 0)); P.c.add(T); for (const x of [-1, 1]) { const M1 = A.makeTranslation(x * .72, .4, .5); T.copy(o.m).multiply(M1).multiply(A.makeRotationZ(time * 16 * x)); P.saw.add(T); } }
        else if (o.type === 'd') drohne(P, T.copy(o.m), time, o.s);
        else if (o.type === 's') { const h = Math.max(0, sin((beat - o.beat) * Math.PI)) ** 1; T.copy(o.m).multiply(A.makeTranslation(0, Math.abs(h) * .8, 0)); P.s.add(T); }
        else P[wide ? o.type.toUpperCase() : o.type].add(o.m);
        const g = o.act === 'jump' ? 'gj' : o.act === 'roll' ? 'gr' : 'gx'; (wide ? P[g.toUpperCase().replace('G', 'g')] : P[g]).add(o.m, 1, 1, 1, k);
      }
      for (const n of this.data.nuts) {
        const d = n.s - s; if (n.got || d < -8 || d > 200) continue;
        T.copy(n.m).multiply(A.makeRotationY(time * 3.2 + n.s * .11)); P.nut.add(T);
      }
    }
    for (const p of Object.values(P)) p.end();
  }
}
