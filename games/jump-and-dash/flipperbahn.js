// ── Bahn über den Flippertisch ────────────────────────────────────────────────
// Anders als path.js kein Weg ohne Ende, sondern ein geschlossener Kreis: Abschuss hinauf, drei Wege hinunter, unten durchs
// Loch zurück zum Abschuss. Alle drei Wege haben denselben Anfang und dasselbe Ende, darum passt jeder nahtlos an jeden.
// Bumper-Stadt und Rampe teilen sich unterwegs noch zweimal: art = '00', '01', '10', '11' sagt, wo es links (0) oder rechts (1) weitergeht.
// Tisch: x quer, z längs (unten ist -z), Spielfeld auf y = 0. Richtung 0 = bergab, 90 = nach rechts, 180 = hinauf.
import { BEAT, clamp, smooth, curve, frame } from './path.js';

const PI = Math.PI, W = PI / 180, DS = 1;
export const R1 = 60, RA = 107.5, LINKS = -215, OBEN = 480, GABEL = 220, TREFF = -260, LOCH = -570;
export const FORK = 27, TREFFB = 87, LOCHB = 103, RUNDE = 112, SCHUSS = 3; // Schläge
// Schläge der beiden Abzweigungen: Trennung und Zusammenkommen
export const TEILUNG = { bumper: [[43.5, 52], [62.5, 71]], rampe: [[42, 66], [69.5, 84]], keller: [] };

// Stücke der Bahn: gerade [Länge], Bogen [Winkel, Halbmesser], Looping. y als Höhe je Weg
class Stift {
  constructor(x, z, h) { this.x = x; this.z = z; this.h = h; this.P = []; this.marken = {}; this.add(); }
  add(o) { this.P.push({ x: this.x, z: this.z, h: this.h, k: 0, ...o }); }
  gerade(l) { const n = Math.round(l), d = l / n; for (let i = 0; i < n; i++) { this.x += Math.sin(this.h) * d; this.z -= Math.cos(this.h) * d; this.add(); } return this; }
  bogen(w, r) { const l = Math.abs(w * W * r), n = Math.round(l), a = w * W / n; for (let i = 0; i < n; i++) { this.h += a / 2; this.x += Math.sin(this.h) * l / n; this.z -= Math.cos(this.h) * l / n; this.h += a / 2; this.add({ k: Math.sign(w) / r }); } return this; }
  // Looping: hinauf, kopfüber und seitlich versetzt wieder hinaus
  looping(r, quer) { const n = Math.round(2 * PI * r), x = this.x, z = this.z, f = [Math.sin(this.h), -Math.cos(this.h)], q = [Math.cos(this.h), Math.sin(this.h)]; for (let i = 1; i <= n; i++) { const w = i / n * 2 * PI, v = r * Math.sin(w), s = quer * smooth(i / n); this.x = x + f[0] * v + q[0] * s; this.z = z + f[1] * v + q[1] * s; this.add({ l: w, lr: r }); } return this; }
  // Rückt das Stück seit Punkt i sanft zurecht, bis es genau bei x, z endet
  ziel(i, x, z) { const n = this.P.length - 1 - i, dx = x - this.x, dz = z - this.z; for (let j = 1; j <= n; j++) { const f = smooth(j / n), q = this.P[i + j]; q.x += dx * f; q.z += dz * f; } this.x = x; this.z = z; return this; }
  marke(n) { this.marken[n] = this.P.length - 1; return this; }
}
const anfang = () => new Stift(LINKS, LOCH, PI).marke('start').gerade(OBEN - LOCH).marke('bogen').bogen(-180, RA).marke('feld').gerade(24).bogen(21, 150).bogen(-42, 150).bogen(21, 150);
const ende = p => { const d = p.gerade(24).bogen(-26, 170).bogen(52, 170).bogen(-26, 170), rest = LOCH - d.z; d.gerade(Math.max(1, -rest)).marke('loch'); return d.gerade(40).bogen(-180, RA).gerade(40).marke('ende'); };
// Links oder rechts um eine Insel herum: gleich lang, danach geht es auf derselben Linie weiter
const insel = (p, v, w = 36, r = 76) => p.bogen(v * w, r).bogen(-2 * v * w, r).bogen(v * w, r);
const mitte = {
  bumper: (p, [a, b]) => { p.bogen(-90, R1).gerade(60).bogen(180, R1).marke('b1').gerade(25).marke('s1'); insel(p, a ? 1 : -1).marke('j1').gerade(26).bogen(-180, R1).gerade(25).marke('s2'); insel(p, b ? 1 : -1).marke('j2').gerade(26).marke('b2').bogen(180, R1).gerade(60).bogen(-90, R1); },
  rampe: (p, [a, b]) => {
    p.gerade(118).marke('auf').looping(25, 9).marke('looping').gerade(22).marke('s1'); { const i = p.P.length - 1, { x, z } = p; p.bogen(a ? 360 : -360, 78).ziel(i, x, z); } p.marke('j1').bogen(-14.0701, 150).bogen(14.0701, 150).marke('s2');
    const i = p.P.length - 1, z = p.z - 203; if (b) p.bogen(65, 56).bogen(-130, 56).bogen(65, 56).ziel(i, 0, z); else p.bogen(-43.9, 73.3).bogen(43.9, 73.3).marke('klein').looping(15, 12).bogen(32, 96).bogen(-32, 96).ziel(i, 0, z); p.marke('j2');
  },
  keller: p => p.bogen(90, R1).gerade(60).bogen(-180, R1).marke('b1').gerade(230).bogen(180, R1).gerade(230).marke('b2').bogen(-180, R1).gerade(60).bogen(90, R1)
};

export class Flipperbahn {
  constructor(level, art = '00') {
    this.level = level; this.weg = level.weg; this.art = art; this.beats = RUNDE; this.end = RUNDE * BEAT; this.t0 = 0; this.start = this.stop = 0; this.v0 = this.v1 = 46;
    const p = anfang(); { const l = p.z - GABEL; p.gerade(Math.max(1, l)); p.x = 0; p.P.at(-1).x = 0; } p.marke('gabel'); mitte[this.weg](p, [...art].map(Number)); if (this.weg === 'rampe') p.gerade(p.z - TREFF); p.x = p.P.at(-1).x = 0; p.marke('treff'); ende(p);
    this.roh(p); this.zeit(level.tempo);
  }
  roh(p) {
    const Q = p.P, n = Q.length, m = p.marken; this.len = [0]; let y0;
    // Höhen: je Weg eine Kurve über den Punkten, dazu das Loch am Ende
    const I = m, H = this.weg === 'rampe' ? [[I.gabel + 6, 0], [I.auf - 10, 40], [I.looping, 40], [I.s1 + 40, 45], [I.j1 + 6, 27], [I.s2 + 90, 27], [I.j2, 15], [I.treff - 14, 0], [n, 0]] : this.weg === 'keller' ? [[I.gabel + 22, 0], [I.gabel + 128, -30], [I.treff - 132, -30], [I.treff - 20, 0], [n, 0]] : this.art[1] === '0' ? [[I.s2 + 26, 0], [I.s2 + 84, 11], [I.j2 - 84, 11], [I.j2 - 22, 0], [n, 0]] : [[0, 0], [n, 0]];
    const T = [[I.loch - 2, 0], [I.loch + 52, -40], [I.ende - 150, -40], [I.ende - 24, 0], [n, 0]], hoch = i => i <= H[0][0] ? 0 : curve(H, i), tief = i => i > I.loch - 4 ? curve(T, i) : 0;
    const P = Q.map((q, i) => { y0 = hoch(i) + tief(i); return [q.x, y0 + (q.l ? q.lr * (1 - Math.cos(q.l)) : 0), q.z]; });
    // Übergänge zwischen Geraden und Bögen weich machen. Der Kreis ist zu, darum läuft der Mittelwert über das Ende hinweg
    const glatt = (A, r) => { const N = A.length - 1, d = A[0].length, S = Array.from({ length: d }, () => 0), o = []; for (let i = 0; i <= N; i++) { S.fill(0); let g = 0; for (let j = -r; j <= r; j++) { const w = 1 + Math.cos(j / (r + 1) * PI), k = (i + j + N) % N, q = A[k]; for (let c = 0; c < d; c++) S[c] += q[c] * w; g += w; } o.push(S.map(v => v / g)); } return o; };
    this.PX = glatt(P, 14); const nK = glatt(Q.map(q => [q.k]), 30); this.krumm = nK.map(v => v[0]);
    const NAHT = ['gabel', 's1', 'j1', 's2', 'j2', 'treff'].filter(n => n in I).map(n => I[n]), flach = i => smooth(clamp((Math.min(...NAHT.map(n => Math.abs(i - n))) - 12) / 34)); // neben Abzweigung und Treffpunkt liegen alle Bahnen flach, sonst schnitten sie sich
    const neig = []; const U = Q.map((q, i) => { const k = this.krumm[i], b = clamp(k * (this.weg === 'rampe' && i > I.gabel && i < I.treff ? 24 : i < I.feld || i > I.loch ? 62 : 13), -1.05, 1.05) * flach(i); neig.push(q.l ? 0 : Math.abs(Math.sin(b))); let u = [0, 1, 0]; if (q.l) { const f = [Math.sin(q.h), 0, -Math.cos(q.h)]; u = [-f[0] * Math.sin(q.l), Math.cos(q.l), -f[2] * Math.sin(q.l)]; } const r = [Math.cos(q.h), 0, Math.sin(q.h)], s = Math.sin(b), c = Math.cos(b); return q.l ? u : [r[0] * s, c, r[2] * s]; });
    this.UX = glatt(U, 8); // in Kurven hebt sich die Außenkante, die Innenkante bleibt auf dem Feld liegen
    const hub = glatt(neig.map(v => [v]), 8); this.PX.forEach((q, i) => { q[1] += 3.4 * hub[i][0]; });
    for (let i = 1; i < n; i++) this.len.push(this.len[i - 1] + Math.hypot(...[0, 1, 2].map(k => this.PX[i][k] - this.PX[i - 1][k])));
    this.total = this.len.at(-1); this.s = Object.fromEntries(Object.entries(m).map(([k, i]) => [k, this.len[i]]));
    // gleichmäßig neu abtasten
    this.n = Math.round(this.total / DS); this.ds = this.total / this.n; const F = () => new Float32Array((this.n + 1) * 3); this.P = F(); this.T = F(); this.U = F(); this.K = new Float32Array(this.n + 1); let j = 0;
    for (let i = 0; i <= this.n; i++) { const s = i * this.ds; while (j < n - 2 && this.len[j + 1] < s) j++; const f = (s - this.len[j]) / Math.max(1e-6, this.len[j + 1] - this.len[j]); for (let k = 0; k < 3; k++) { this.P[i * 3 + k] = this.PX[j][k] + (this.PX[j + 1][k] - this.PX[j][k]) * f; this.U[i * 3 + k] = this.UX[j][k] + (this.UX[j + 1][k] - this.UX[j][k]) * f; } this.K[i] = this.krumm[j]; }
    for (let i = 0; i <= this.n; i++) { const a = (i - 1 + this.n) % this.n, b = (i + 1) % this.n, d = [0, 1, 2].map(k => this.P[b * 3 + k] - this.P[a * 3 + k]), l = Math.hypot(...d); this.T.set(d.map(v => v / l), i * 3); }
    this.sMin = 0; this.sMax = this.total;
  }
  // Zeit → Weg: je Abschnitt ein eigenes Tempo, so gestreckt, dass Gabel, Treffpunkt und Loch genau auf ihrem Schlag liegen
  zeit(K) {
    const dt = this.dt = 1 / 240, A = [[0, 0], [14, this.s.feld + 6], [FORK, this.s.gabel], ...TEILUNG[this.weg].flatMap(([a, b], i) => [[a, this.s['s' + (i + 1)]], [b, this.s['j' + (i + 1)]]]), [TREFFB, this.s.treff], [LOCHB, this.s.loch], [RUNDE, this.total]], S = this.S_ = [0], N = Math.round(this.end / dt); this.dt = this.end / N;
    const v = Array.from({ length: N }, (_, i) => curve(K, (i + .5) * this.dt / BEAT));
    for (let a = 1; a < A.length; a++) { const i0 = Math.round(A[a - 1][0] * BEAT / this.dt), i1 = Math.round(A[a][0] * BEAT / this.dt), soll = A[a][1] - A[a - 1][1]; let ist = 0, w = 0; const h = i => { const u = (i - i0 + .5) / (i1 - i0); return Math.min(1, u * 5, (1 - u) * 5); }; for (let i = i0; i < i1; i++) { ist += v[i] * this.dt; w += v[i] * h(i) * this.dt; } const q = (soll - ist) / w; for (let i = i0; i < i1; i++) v[i] *= 1 + q * h(i); }
    for (let i = 0; i < N; i++) S.push(S[i] + v[i] * this.dt); this.v = v;
  }
  S(t) { const r = Math.floor(t / this.end), x = (t - r * this.end) / this.dt, i = Math.min(this.S_.length - 2, x | 0); return r * this.total + this.S_[i] + (this.S_[i + 1] - this.S_[i]) * Math.min(1, x - i); }
  B(b) { return this.S(b * BEAT); }
  hOf(s) { return s; }
  B2T(b) { return b * BEAT; }
  at(s, o) {
    const x = (((s / this.total) % 1 + 1) % 1) * this.n, i = Math.min(this.n - 1, x | 0), f = x - i, a = i * 3, { P, T, U } = this;
    for (let k = 0; k < 3; k++) { o.p[k] = P[a + k] + (P[a + 3 + k] - P[a + k]) * f; o.t[k] = T[a + k] + (T[a + 3 + k] - T[a + k]) * f; o.u[k] = U[a + k] + (U[a + 3 + k] - U[a + k]) * f; } return frame(o);
  }
  // Steht eine Säule vom Feld bis zur Höhe hoch mit Halbmesser r dieser Bahn im Weg?
  trifft(x, z, hoch, r) { const R = (4.3 + r) ** 2; for (let i = 0; i < this.n; i += 2) { const a = i * 3, dx = this.P[a] - x, dz = this.P[a + 2] - z; if (dx * dx + dz * dz < R && this.P[a + 1] < hoch - 2.5 && this.P[a + 1] > -8) return true; } return false; }
  // Streift ein Ring (Matrix M, Halbmesser r) diese Bahn? Mittendurch darf sie laufen
  streift(M, r) { for (let i = 0; i < this.n; i += 1) { const a = i * 3, d = [this.P[a] - M[12], this.P[a + 1] - M[13], this.P[a + 2] - M[14]]; if (Math.abs(d[0]) + Math.abs(d[2]) > r * 3) continue; const q = [0, 4, 8].map(c => (d[0] * M[c] + d[1] * M[c + 1] + d[2] * M[c + 2]) / Math.hypot(M[c], M[c + 1], M[c + 2])), l = Math.hypot(q[0], q[1]); if (Math.abs(q[2]) < 2.5 && l > r - 3.9 && l < r + 5.5) return true; } return false; }
  // nächster Punkt der Bahn auf dem Feld: für alles, was daneben steht
  abstand(x, z, von = 0, bis = this.total, hoch = 1e9) { let m = 1e9; for (let i = Math.round(von / this.ds); i < bis / this.ds; i += 3) { const a = i * 3; if (Math.abs(this.P[a + 1]) > hoch) continue; m = Math.min(m, Math.hypot(this.P[a] - x, this.P[a + 2] - z)); } return m; }
}
