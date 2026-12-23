// ── Kesselwerk: Ton ──────────────────────────────────────────────────────────
// Alles wird im Browser erzeugt. Die Fabrik ist das Schlagzeug: Je mehr läuft, desto voller der Takt.
// Dazu eine ruhige Spieluhr in d-Moll. Startet erst nach der ersten Berührung.

const BPM = 92,
  STEP = 60 / BPM / 4,
  midi = n => 440 * 2 ** ((n - 69) / 12);
const CHORDS = [
  [38, 57, 62, 65],
  [34, 58, 62, 65],
  [41, 57, 60, 65],
  [36, 55, 60, 64],
  [38, 57, 62, 65],
  [31, 58, 62, 67],
  [34, 58, 62, 65],
  [33, 57, 61, 64]
];
const SCALE = [62, 65, 67, 69, 72, 74, 77, 79, 81];
export class Sound {
  constructor(g) {
    this.g = g;
    this.ctx = null;
    this.step = 0;
    this.next = 0;
    this.last = {};
    this.on = true;
  }
  wake() {
    if (!this.on || this.g.live) return;
    if (!this.ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return;
      try {
        this.ctx = new C();
      } catch {
        return;
      }
      this.build();
    }
    if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume().catch(() => {});
  }
  build() {
    const c = this.ctx,
      N = (g, to) => {
        const n = c.createGain();
        n.gain.value = g;
        n.connect(to);
        return n;
      };
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.knee.value = 8;
    comp.ratio.value = 10;
    comp.attack.value = 0.003;
    comp.release.value = 0.16;
    this.out = N(0.92, c.destination);
    comp.connect(this.out);
    this.master = N(3.1, comp);
    this.fx = N(0.7, this.master);
    this.mus = N(0.4, this.master);
    this.beat = N(0.55, this.fx);
    // Halle: kurzer, dunkler Nachhall
    const len = c.sampleRate * 1.9,
      ir = c.createBuffer(2, len, c.sampleRate);
    for (let k = 0; k < 2; k++) {
      const d = ir.getChannelData(k);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        lp += (Math.random() * 2 - 1 - lp) * (0.5 - (0.38 * i) / len);
        d[i] = lp * (1 - i / len) ** 2.6;
      }
    }
    this.rev = c.createConvolver();
    this.rev.buffer = ir;
    N(0.5, this.master);
    const rg = N(0.55, this.master);
    this.rev.connect(rg);
    this.beat.connect(N(0.25, this.rev));
    this.mus.connect(N(0.6, this.rev));
    const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate),
      d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noise = nb;
    // Regen und Kesselrauschen laufen immer
    const loop = (type, f, q) => {
      const s = c.createBufferSource();
      s.buffer = nb;
      s.loop = true;
      const fl = c.createBiquadFilter();
      fl.type = type;
      fl.frequency.value = f;
      fl.Q.value = q;
      const g = N(0, this.fx);
      s.connect(fl).connect(g);
      s.start();
      return g;
    };
    this.rain = loop('bandpass', 2600, 0.4);
    this.hum = loop('lowpass', 150, 1.2);
    this.volume();
    this.next = c.currentTime + 0.1;
  }
  volume() {
    if (!this.ctx) return;
    const q = this.g.set,
      t = this.ctx.currentTime;
    this.fx.gain.setTargetAtTime(q.ton * 0.9, t, 0.05);
    this.mus.gain.setTargetAtTime(q.musik * 0.5, t, 0.05);
  }
  pause() {
    this.ctx?.state === 'running' && this.ctx.suspend().catch(() => {});
  }
  env(g, t, a, peak, dec) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
  }
  tone(f, t, { type = 'sine', a = 0.004, d = 0.2, v = 0.2, to = null, slide = 0 } = {}) {
    const c = this.ctx,
      o = c.createOscillator(),
      g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
    this.env(g, t, a, v, d);
    o.connect(g).connect(to || this.fx);
    o.start(t);
    o.stop(t + a + d + 0.03);
  }
  hiss(t, { f = 3000, q = 0.8, d = 0.2, v = 0.15, type = 'bandpass', to = null, slide = 0, a = 0.004 } = {}) {
    const c = this.ctx,
      s = c.createBufferSource(),
      fl = c.createBiquadFilter(),
      g = c.createGain();
    s.buffer = this.noise;
    fl.type = type;
    fl.frequency.setValueAtTime(f, t);
    if (slide) fl.frequency.exponentialRampToValueAtTime(slide, t + d);
    fl.Q.value = q;
    this.env(g, t, a, v, d);
    s.connect(fl)
      .connect(g)
      .connect(to || this.fx);
    s.start(t, Math.random());
    s.stop(t + a + d + 0.03);
  }
  metal(t, f, v = 0.12, d = 0.25, to) {
    for (const [k, w] of [
      [1, 1],
      [2.76, 0.5],
      [5.4, 0.25]
    ])
      this.tone(f * k, t, { type: 'triangle', d: d / k ** 0.4, v: v * w, to });
  }
  play(n, o = {}) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime,
      gap = { sell: 0.09, klick: 0.03, band: 0.04 }[n] ?? 0.02;
    if (t - (this.last[n] || 0) < gap) return;
    this.last[n] = t;
    const R = 0.95 + Math.random() * 0.1;
    switch (n) {
      case 'klick':
        this.tone(720 * R, t, { type: 'triangle', d: 0.05, v: 0.1 });
        this.hiss(t, { f: 4000, d: 0.02, v: 0.07 });
        break;
      case 'nein':
        this.tone(170, t, { type: 'square', d: 0.09, v: 0.05 });
        this.tone(140, t + 0.1, { type: 'square', d: 0.12, v: 0.05 });
        break;
      case 'h_kohle':
        this.hiss(t, { f: 900 * R, q: 0.6, d: 0.16, v: 0.4 });
        for (let i = 0; i < 5; i++) this.hiss(t + 0.1 + i * 0.035, { f: 1500 + Math.random() * 1800, q: 4, d: 0.05, v: 0.3 });
        break;
      case 'h_ventil':
        this.hiss(t + 0.05, { f: 5000, q: 0.4, d: 0.5, v: 0.24, slide: 2200 });
        for (let i = 0; i < 4; i++) this.tone(340 + i * 22, t + i * 0.05, { type: 'sawtooth', d: 0.04, v: 0.04 });
        break;
      case 'h_presse':
        this.tone(120, t, { d: 0.18, v: 0.6, slide: 46 });
        this.metal(t + 0.01, 520 * R, 0.16, 0.3);
        this.hiss(t, { f: 2500, d: 0.05, v: 0.3 });
        break;
      case 'kurbel':
        for (let i = 0; i < 4; i++) this.metal(t + i * 0.04, 900 + i * 90, 0.05, 0.05);
        break;
      case 'bauen':
        this.tone(95, t, { d: 0.2, v: 0.55, slide: 42 });
        this.metal(t + 0.02, 390 * R, 0.13, 0.35);
        this.hiss(t + 0.04, { f: 3200, d: 0.24, v: 0.12 });
        break;
      case 'band':
        this.metal(t, 700 + (o.k || 0) * 34, 0.07, 0.07);
        break;
      case 'weg':
        this.hiss(t, { f: 1200, d: 0.2, v: 0.26, slide: 400 });
        this.metal(t, 240, 0.09, 0.16);
        break;
      case 'sell':
        this.metal(t, 1180 + (o.k || 0) * 60, 0.035, 0.16);
        this.metal(t + 0.05, 1570, 0.03, 0.2);
        break;
      case 'kasse':
        this.metal(t, 1050, 0.1, 0.4);
        this.metal(t + 0.07, 1400, 0.1, 0.5);
        this.hiss(t, { f: 6000, d: 0.08, v: 0.1 });
        break;
      case 'hoch':
        [62, 69, 74, 77].forEach((m, i) => this.metal(t + i * 0.07, midi(m), 0.12, 0.5));
        this.hiss(t, { f: 4000, d: 0.4, v: 0.1 });
        break;
      case 'fund':
        [81, 86, 89].forEach((m, i) => this.metal(t + i * 0.06, midi(m), 0.09, 0.5));
        break;
      case 'forschung':
        [62, 65, 69, 74, 77, 81].forEach((m, i) => this.metal(t + i * 0.08, midi(m), 0.11, 0.8, this.mus));
        break;
      case 'ziel':
        [74, 81].forEach((m, i) => this.metal(t + i * 0.1, midi(m), 0.12, 0.6));
        break;
      case 'gross':
        [38, 50, 57, 62, 65, 69].forEach((m, i) => this.tone(midi(m), t + i * 0.05, { type: 'sawtooth', a: 0.06, d: 1.7, v: 0.07 }));
        this.tone(60, t, { d: 0.6, v: 0.6, slide: 32 });
        this.hiss(t, { f: 2500, d: 1.4, v: 0.2, slide: 600 });
        break;
      case 'donner':
        for (let i = 0; i < 5; i++)
          this.hiss(t + i * (0.18 + Math.random() * 0.22), {
            type: 'lowpass',
            f: 260 - i * 30,
            slide: 60,
            q: 0.3,
            a: 0.12,
            d: 1.6 + i * 0.4,
            v: (0.5 - i * 0.07) * (o.v || 1)
          });
        this.tone(46, t, { a: 0.2, d: 2.4, v: 0.22 * (o.v || 1), slide: 30 });
        break;
      case 'glocke':
        this.metal(t, 660, 0.12, 0.9);
        this.metal(t + 0.18, 880, 0.1, 1);
        break;
    }
  }
  // Wird jedes Bild gerufen und plant die nächsten Takte voraus
  update() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const c = this.ctx,
      t = c.currentTime,
      v = this.g.view,
      S = this.g.sim;
    if (this.next < t - 0.5) this.next = t + 0.05;
    if ((this.k = (this.k || 0) + 1) % 30 === 0) {
      const run = {};
      for (const b of S.machines) if (b.state === 0 && b.vr > 0) run[b.t] = (run[b.t] || 0) + 1;
      this.run = run;
      const near = Math.min(1, 14 / v.cam.dist),
        n = Object.values(run).reduce((a, b) => a + b, 0);
      this.near = near;
      this.rain.gain.setTargetAtTime(v.world.rain * 0.035 * (1.3 - near * 0.5), t, 1);
      this.hum.gain.setTargetAtTime(Math.min(0.5, n * 0.02) * (0.4 + near * 0.6), t, 0.8);
    }
    while (this.next < t + 0.22) {
      this.pulse(this.step++, this.next);
      this.next += STEP;
    }
  }
  pulse(i, t) {
    const r = this.run || {},
      s = i % 16,
      B = this.beat,
      L = (n, m) => Math.min(1, Math.sqrt((n || 0) / m)) * (0.45 + 0.55 * (this.near || 0.5)),
      jit = () => (Math.random() - 0.5) * 0.006;
    const heavy = (r.presse || 0) + (r.walzwerk || 0) * 1.5 + (r.montage || 0),
      mine = (r.schaufel || 0) + (r.foerderturm || 0) * 3,
      fire = (r.kessel || 0) + (r.ofen || 0) * 0.5 + (r.glasofen || 0) * 0.5 + (r.legierofen || 0) * 0.5,
      fine = (r.uhrtisch || 0) * 2 + (r.fraese || 0) + (r.optik || 0) + (r.drehbank || 0) + (r.ziehbank || 0),
      wood = (r.saege || 0) + (r.webstuhl || 0) * 1.5 + (r.kran || 0);
    if (heavy && (s === 0 || s === 8 || (heavy > 4 && s === 11))) {
      const v = L(heavy, 6);
      this.tone(92, t, { d: 0.2, v: 0.75 * v, slide: 38, to: B });
      this.metal(t + 0.012, s ? 300 : 260, 0.09 * v, 0.2, B);
    }
    if (mine && (s === 4 || s === 12 || (mine > 6 && s === 14))) {
      const v = L(mine, 9);
      this.tone(150, t + jit(), { d: 0.09, v: 0.34 * v, slide: 80, to: B });
      this.hiss(t, { f: 700, q: 1, d: 0.09, v: 0.22 * v, to: B });
    }
    if (fire && (s === 6 || (fire > 3 && s === 14))) this.hiss(t, { f: 5200, q: 0.5, d: 0.32, v: 0.17 * L(fire, 6), slide: 2400, to: B, a: 0.03 });
    if (fine && s % 2 === 0) this.metal(t + jit(), s % 4 ? 2300 : 1850, 0.035 * L(fine, 8), 0.035, B);
    if (wood && (s === 2 || s === 10)) this.hiss(t, { f: 1700, q: 3, d: 0.12, v: 0.13 * L(wood, 5), slide: 2300, to: B });
    // Musik: weicher Akkord je zwei Takte, darüber eine zögernde Spieluhr
    const bar = Math.floor(i / 16),
      ch = CHORDS[Math.floor(bar / 2) % 8];
    if (i % 32 === 0) ch.forEach((n, k) => this.tone(midi(n + (k ? 0 : 12)), t, { type: k ? 'triangle' : 'sine', a: 0.9, d: 4.4, v: k ? 0.045 : 0.12, to: this.mus }));
    if (bar % 8 < 6 && [0, 3, 6, 8, 11, 14].includes(s)) {
      const h = Math.abs(Math.sin((bar % 16) * 12.9 + s * 4.7) * 43758) % 1;
      if (h < 0.44) {
        let n = SCALE[Math.floor((h / 0.44) * SCALE.length)];
        if (s === 0) n = ch[1 + (bar % 3)] + 12;
        for (const [k, w] of [
          [1, 0.075],
          [3.01, 0.018],
          [5.2, 0.008]
        ])
          this.tone(midi(n + 12) * k, t + jit(), { d: 1.5 / k ** 0.5, v: w, to: this.mus });
      }
    }
  }
}
