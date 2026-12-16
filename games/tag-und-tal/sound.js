// ── Tag & Tal: Klang ─────────────────────────────────────────────────────────
// Alles wird live erzeugt, keine Dateien. Lautstärke regelt die Game-Box über ctx.destination.

const SCALE = [0, 2, 4, 7, 9]; // Pentatonik: klingt in jeder Reihenfolge gut
const CHORDS = [[0, 7, 16], [-3, 4, 12], [-7, 5, 9], [-5, 2, 11]];
const freq = semi => 261.63 * 2 ** (semi / 12);
const degree = n => SCALE[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5);

export function createSound() {
  let ctx = null, out, music, echo, timer = 0, chord = 0, night = 0, on = true;

  function start() {
    if (ctx) { if (ctx.state === 'suspended' && !document.hidden) ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    out = ctx.createGain(); out.gain.value = 0.55; out.connect(ctx.destination);
    music = ctx.createGain(); music.gain.value = on ? 1 : 0; music.connect(out);
    // Echo gibt dem Ganzen Weite
    echo = ctx.createDelay(1); echo.delayTime.value = 0.42;
    const back = ctx.createGain(), soft = ctx.createBiquadFilter(), wet = ctx.createGain();
    back.gain.value = 0.42; soft.type = 'lowpass'; soft.frequency.value = 1700; wet.gain.value = 0.35;
    echo.connect(soft); soft.connect(back); back.connect(echo); soft.connect(wet); wet.connect(out);
    play();
  }
  function tone(f, at, len, vol, { type = 'sine', attack = 0.006, to = out, send = 0.5, bend = 0 } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, at);
    if (bend) o.frequency.exponentialRampToValueAtTime(f * bend, at + len);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g); g.connect(to);
    if (send) { const s = ctx.createGain(); s.gain.value = send; g.connect(s); s.connect(echo); }
    o.start(at); o.stop(at + len + 0.05);
  }
  const bell = (n, at, vol = 0.12, to = out) => { const f = freq(degree(n) + 12); tone(f, at, 1.5, vol, { to }); tone(f * 2.76, at, 0.35, vol * 0.25, { to, send: 0.2 }); };

  function play() {
    if (ctx.state === 'running' && on) {
      const now = ctx.currentTime + 0.05, notes = CHORDS[chord++ % CHORDS.length], len = 9.5;
      for (const n of notes) for (const d of [-3, 3]) {
        const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
        o.type = 'triangle'; o.frequency.value = freq(n - 12); o.detune.value = d;
        f.type = 'lowpass'; f.frequency.value = 520 - night * 160;
        g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(0.026, now + 3); g.gain.linearRampToValueAtTime(0, now + len);
        o.connect(f); f.connect(g); g.connect(music); o.start(now); o.stop(now + len + 0.1);
      }
      let n = 2 + Math.floor(Math.random() * 4);
      for (let t = 0.5; t < 7; t += [0.8, 1.2, 1.6, 2.4][Math.floor(Math.random() * 4)]) { bell(n, now + t, 0.028 - night * 0.008, music); n += Math.floor(Math.random() * 5) - 2; n = Math.max(-1, Math.min(9, n)); }
    }
    timer = setTimeout(play, 7600);
  }
  document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume(); });

  const safe = fn => (...a) => { if (ctx?.state === 'running') fn(ctx.currentTime + 0.01, ...a); };
  return {
    start,
    music(v) { on = v; if (ctx) music.gain.setTargetAtTime(v ? 1 : 0, ctx.currentTime, 0.3); },
    night: v => { night = v; },
    turn: safe(t => tone(620, t, 0.07, 0.05, { type: 'triangle', send: 0.1, bend: 1.25 })),
    select: safe(t => tone(440, t, 0.09, 0.05, { type: 'triangle', send: 0.15, bend: 1.15 })),
    place: safe((t, match) => {
      tone(150, t, 0.2, 0.3, { bend: 0.45, send: 0.1 });
      tone(900, t, 0.03, 0.05, { type: 'square', send: 0 });
      for (let i = 0; i < match; i++) bell(i + 1, t + 0.06 + i * 0.075, 0.09);
    }),
    perfect: safe(t => [0, 2, 4, 5, 7].forEach((n, i) => bell(n, t + 0.25 + i * 0.07, 0.12))),
    wish: safe(t => [4, 6, 9].forEach((n, i) => bell(n, t + 0.35 + i * 0.12, 0.12))),
    wonder: safe(t => { [0, 2, 4, 5, 7, 9, 10, 12].forEach((n, i) => bell(n, t + 0.3 + i * 0.11, 0.13)); [0, 7, 16].forEach(n => tone(freq(n - 12), t + 0.3, 3.2, 0.09, { type: 'triangle', attack: 0.6 })); }),
    end: safe(t => [7, 5, 4, 2, 0].forEach((n, i) => bell(n, t + 0.2 + i * 0.22, 0.11)))
  };
}
