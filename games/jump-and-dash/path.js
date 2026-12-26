// ── Strecke ───────────────────────────────────────────────────────────────────
// Aus wenigen Ereignissen (Kurve, Looping, Drehung) entsteht die ganze Strecke.
// Es gibt zwei Bezugssysteme:
//   Halle   h     läuft immer aufrecht. Daran hängt die Kulisse.
//   Strecke s     dreht sich um die Hallenachse, macht Loopings und schraubt sich um sich selbst.
// Alle Angaben im Level stehen in Schlägen (beats) der Musik. So landet jeder Sprung im Takt.

export const BPM = 128, BEAT = 60 / BPM, DS = 0.5;

const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
// Weicher Anlauf, gleichmäßige Mitte, weicher Auslauf. bend() ist die Ableitung von ease()
const bend = x => x <= 0 || x >= 1 ? 0 : smooth(x / 0.25) * smooth((1 - x) / 0.25) / 0.75;
const EASE = (() => { const n = 400, a = [0]; for (let i = 0; i < n; i++) a.push(a[i] + bend((i + 0.5) / n) / n); return a.map(v => v / a[n]); })();
export const ease = x => { x = clamp(x) * 400; const i = Math.min(399, x | 0); return EASE[i] + (EASE[i + 1] - EASE[i]) * (x - i); };
export { clamp, smooth };

export function curve(keys, x) { // [[x, wert], …] weich verbunden
  if (x <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (x < keys[i][0]) {
    const [x0, a] = keys[i - 1], [x1, b] = keys[i];
    return a + (b - a) * smooth((x - x0) / (x1 - x0));
  }
  return keys.at(-1)[1];
}

const sum = (list, s, fn) => { let v = 0; for (const e of list) if (s > e.s0) v += e.v * fn((s - e.s0) / (e.s1 - e.s0)); return v; };

export class Path {
  constructor(level) {
    this.level = level;
    // Zeit → Weg. Vor Schlag 0 der Anlauf aus dem Stand, nach dem letzten Schlag das Ausrollen
    this.beats = level.beats; this.end = level.beats * BEAT;
    const v0 = curve(level.speed, 0), v1 = curve(level.speed, level.beats);
    this.v0 = v0; this.v1 = v1; this.start = level.runUp; this.stop = level.runOut;
    this.t0 = -2 * level.runUp / v0; this.t1 = this.end + 2 * level.runOut / v1;
    this.dt = 1 / 240; this.S_ = [0];
    for (let t = 0; t < this.end; t += this.dt) this.S_.push(this.S_.at(-1) + curve(level.speed, (t + this.dt / 2) / BEAT) * this.dt);
    this.total = this.S(this.end);
    this.sMin = -level.runUp - 220; this.sMax = this.total + level.runOut + 120;
    this.n = Math.ceil((this.sMax - this.sMin) / DS) + 1;
    this.build();
  }
  S(t) {
    if (t <= this.t0) return -this.start;
    if (t < 0) return -this.start + this.v0 / -this.t0 / 2 * (t - this.t0) ** 2;
    if (t >= this.t1) return this.total + this.stop;
    if (t > this.end) return this.total + this.stop - this.v1 / (this.t1 - this.end) / 2 * (this.t1 - t) ** 2;
    const x = t / this.dt, i = Math.min(this.S_.length - 2, x | 0);
    return this.S_[i] + (this.S_[i + 1] - this.S_[i]) * Math.min(1, x - i);
  }
  B(beat) { return this.S(beat * BEAT); }        // Schlag → Weg
  timeAt(s) { let a = this.t0, b = this.t1; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; this.S(m) < s ? a = m : b = m; } return (a + b) / 2; }

  build() {
    const L = this.level, n = this.n, ev = list => list.map(([a, b, v]) => ({ s0: this.B(a), s1: this.B(b), v }));
    const yaw = ev(L.yaw), pitch = ev(L.pitch), roll = ev(L.roll).map(e => ({ ...e, v: e.v * Math.PI * 2 })), drift = ev(L.drift), loops = ev(L.loops);
    this.radius = L.radius.map(([b, r]) => [this.B(b), r]);
    const F = k => new Float32Array(n * k);
    this.P = F(3); this.T = F(3); this.U = F(3);          // Strecke
    this.A = F(3); this.AU = F(3); this.AR = F(3);        // Achse, um die sie sich schraubt
    this.HP = F(3); this.HF = F(3); this.HU = F(3); this.H = F(1); // Halle
    this.phi = F(1); this.rad = F(1);
    let hx = 0, hy = 0, hz = 0, h = 0, th = 0, pi = 0, px, py, pz, loop = null, lx = 0, ly = 0, loopFrom = 0;
    const set = (a, i, x, y, z) => { a[i * 3] = x; a[i * 3 + 1] = y; a[i * 3 + 2] = z; };
    for (let i = 0; i < n; i++) {
      const s = this.sMin + i * DS;
      th = sum(yaw, s, ease); pi = sum(pitch, s, ease);
      const cy = Math.cos(th), sy = Math.sin(th), cp = Math.cos(pi), sp = Math.sin(pi);
      // vorwärts F, rechts R, hoch U (Drehung um die Weltachse, darum kippt die Halle nie seitlich)
      const f = [-sy * cp, sp, -cy * cp], r = [cy, 0, -sy], u = [sy * sp, cp, cy * sp];
      const lp = loops.find(e => s > e.s0 && s <= e.s1);
      if (lp && !loop) { loop = lp; lx = ly = 0; loopFrom = i; }
      if (!lp && loop) { // Looping vorbei: Halle um den gewonnenen Weg weiterschieben, gleichmäßig verteilt
        const m = i - loopFrom;
        for (let k = 0; k <= m; k++) {
          const j = loopFrom + k, q = k / m * lx;
          set(this.HP, j, hx + f[0] * q, hy + f[1] * q, hz + f[2] * q); this.H[j] = h + q;
        }
        hx += f[0] * lx; hy += f[1] * lx; hz += f[2] * lx; h += lx; loop = null;
      }
      const d = sum(drift, s, ease) + sum(loops, s, ease), ph = sum(roll, s, ease), ra = curve(this.radius, s);
      const la = loop ? Math.PI * 2 * ease((s - loop.s0) / (loop.s1 - loop.s0)) : 0, cl = Math.cos(la), sl = Math.sin(la);
      const af = f.map((v, k) => v * cl + u[k] * sl), au = u.map((v, k) => v * cl - f[k] * sl);
      const cph = Math.cos(ph), sph = Math.sin(ph), tu = au.map((v, k) => v * cph + r[k] * sph);
      const place = du => {
        const base = loop ? [hx + f[0] * (lx + cl * du) + u[0] * (ly + sl * du), hy + f[1] * (lx + cl * du) + u[1] * (ly + sl * du), hz + f[2] * (lx + cl * du) + u[2] * (ly + sl * du)]
          : [hx + f[0] * du, hy + f[1] * du, hz + f[2] * du];
        return base.map((v, k) => v + r[k] * d);
      };
      let du = i ? DS : 0, ax;
      for (let k = 0; k < 5; k++) {
        ax = place(du);
        if (!i) break;
        const len = Math.hypot(ax[0] - tu[0] * ra - px, ax[1] - tu[1] * ra - py, ax[2] - tu[2] * ra - pz);
        du *= DS / len;
      }
      if (loop) { lx += cl * du; ly += sl * du; } else { hx += f[0] * du; hy += f[1] * du; hz += f[2] * du; h += du; }
      px = ax[0] - tu[0] * ra; py = ax[1] - tu[1] * ra; pz = ax[2] - tu[2] * ra;
      set(this.P, i, px, py, pz); set(this.U, i, ...tu); set(this.A, i, ...ax); set(this.AU, i, ...au); set(this.AR, i, ...r);
      set(this.HP, i, hx, hy, hz); set(this.HF, i, ...f); set(this.HU, i, ...u);
      this.H[i] = h; this.phi[i] = ph; this.rad[i] = ra;
    }
    // Richtung aus den Punkten, "oben" senkrecht dazu
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1) * 3, b = Math.min(n - 1, i + 1) * 3, P = this.P, U = this.U, k = i * 3;
      let x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], l = Math.hypot(x, y, z); x /= l; y /= l; z /= l;
      const q = x * U[k] + y * U[k + 1] + z * U[k + 2]; let ux = U[k] - x * q, uy = U[k + 1] - y * q, uz = U[k + 2] - z * q; l = Math.hypot(ux, uy, uz);
      this.T[k] = x; this.T[k + 1] = y; this.T[k + 2] = z; U[k] = ux / l; U[k + 1] = uy / l; U[k + 2] = uz / l;
    }
    this.hMin = this.H[0]; this.hMax = this.H[n - 1];
  }

  mix(a, i, f, o) { i *= 3; for (let k = 0; k < 3; k++) o[k] = a[i + k] + (a[i + 3 + k] - a[i + k]) * f; return o; }
  slot(s) { const x = clamp((s - this.sMin) / DS, 0, this.n - 1.001); return x; }
  // Rahmen der Strecke: p Ort, t vorwärts, u oben, r rechts
  at(s, o) {
    const x = this.slot(s), i = x | 0, f = x - i;
    this.mix(this.P, i, f, o.p); this.mix(this.T, i, f, o.t); this.mix(this.U, i, f, o.u);
    return frame(o);
  }
  // Nebenstrang: gleiche Achse, eigener Winkel und Abstand
  strand(s, turn, radius, o) {
    const x = this.slot(s), i = x | 0, f = x - i, ph = this.phi[i] + (this.phi[i + 1] - this.phi[i]) * f + turn, c = Math.cos(ph), q = Math.sin(ph);
    this.mix(this.A, i, f, o.p); this.mix(this.AU, i, f, V1); this.mix(this.AR, i, f, V2);
    for (let k = 0; k < 3; k++) { o.u[k] = V1[k] * c + V2[k] * q; o.p[k] -= o.u[k] * radius; }
    return o;
  }
  hOf(s) { const x = this.slot(s), i = x | 0; return this.H[i] + (this.H[i + 1] - this.H[i]) * (x - i); }
  slotOfH(h) { let a = 0, b = this.n - 1; while (b - a > 1) { const m = (a + b) >> 1; this.H[m] <= h ? a = m : b = m; } return a + clamp((h - this.H[a]) / Math.max(1e-6, this.H[b] - this.H[a])); }
  sOf(h) { return this.sMin + this.slotOfH(h) * DS; }
  // Rahmen der Halle an der Stelle h
  hall(h, o) {
    const x = Math.min(this.slotOfH(h), this.n - 1.001), i = x | 0, f = x - i;
    this.mix(this.HP, i, f, o.p); this.mix(this.HF, i, f, o.t); this.mix(this.HU, i, f, o.u);
    return frame(o);
  }
  // Wo liegt die Strecke in der Halle (rechts, oben)?
  local(s) {
    const a = this.hall(this.hOf(s), F1), b = this.at(s, F2), d = b.p.map((v, k) => v - a.p[k]);
    return [dot(d, a.r), dot(d, a.u), dot(b.u, a.r), dot(b.u, a.u)];
  }
}
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const newFrame = () => ({ p: [0, 0, 0], t: [0, 0, -1], u: [0, 1, 0], r: [1, 0, 0] });
export function frame(o) {
  const { t, u, r } = o;
  let l = Math.hypot(t[0], t[1], t[2]); t[0] /= l; t[1] /= l; t[2] /= l;
  r[0] = t[1] * u[2] - t[2] * u[1]; r[1] = t[2] * u[0] - t[0] * u[2]; r[2] = t[0] * u[1] - t[1] * u[0];
  l = Math.hypot(r[0], r[1], r[2]); r[0] /= l; r[1] /= l; r[2] /= l;
  u[0] = r[1] * t[2] - r[2] * t[1]; u[1] = r[2] * t[0] - r[0] * t[2]; u[2] = r[0] * t[1] - r[1] * t[0];
  return o;
}
const V1 = [0, 0, 0], V2 = [0, 0, 0], F1 = newFrame(), F2 = newFrame();
