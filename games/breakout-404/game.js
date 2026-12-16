// ── Breakout 404 ─────────────────────────────────────────────────────────────
// Gerechnet wird in festen Einheiten: Das Feld ist immer 800 hoch und je nach Bildschirm 340 bis 880 breit.
// So ist das Spiel auf jedem Gerät gleich schwer.
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);
const num = n => Math.round(n).toLocaleString('de-DE');
const GOLD = '#ffcf52', RED = '#ff7466';

// ── Spielstand ────────────────────────────────────────────────────────────────
const KEY = 'b404v4';
const save = { r: 0, c: [], best: 0, bestLevel: 0, story: 0, storyDone: false };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY))); } catch { /* neuer Spielstand */ }
const store = () => localStorage.setItem(KEY, JSON.stringify(save));

// ── Ton ───────────────────────────────────────────────────────────────────────
// Lautstärke und Stumm regelt die Game-Box
let ac = null;
function tone(freq, len, type = 'square', vol = .06, to = freq) {
  if (G.demo || !ac) return;
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(.0001, t + len);
  o.connect(g).connect(ac.destination);
  o.start();
  o.stop(t + len);
}
function wakeAudio() {
  try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch { /* dann ohne Ton */ }
}
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const sfx = {
  brick: () => tone(330 * 2 ** (SCALE[Math.min(G.combo, 10)] / 12), .07), // Serie = Tonleiter
  hard: () => tone(190, .05), paddle: () => tone(210, .07, 'sine', .14), wall: () => tone(300, .03, 'sine', .06),
  item: () => tone(520, .16, 'sine', .14, 880), bad: () => tone(300, .2, 'sawtooth', .06, 120), laser: () => tone(1100, .06, 'square', .025, 500),
  boom: () => tone(120, .3, 'sawtooth', .12, 40), lose: () => tone(260, .5, 'sawtooth', .09, 60),
  win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, .14, 'sine', .13), i * 85))
};
const buzz = ms => { if (!G.demo) navigator.vibrate?.(ms); };

// ── Items ─────────────────────────────────────────────────────────────────────
// t: Wirkdauer in Sekunden, w: wie oft es vorkommt
const ITEMS = {
  wide: { l: 'BREIT', t: 9, w: 3 }, multi: { l: '3 BÄLLE', w: 3 }, laser: { l: 'LASER', t: 5, w: 2 }, fire: { l: 'FEUER', t: 4, w: 2 },
  slow: { l: 'LANGSAM', t: 6, w: 2 }, magnet: { l: 'MAGNET', t: 10, w: 2 }, shield: { l: 'SCHILD', w: 2 }, life: { l: 'LEBEN', w: 1 },
  small: { l: 'SCHMAL', t: 9, w: 4, bad: true }, fast: { l: 'SCHNELL', t: 8, w: 4, bad: true }
};
const BAG = Object.entries(ITEMS).flatMap(([k, i]) => Array(i.w).fill(k));

// ── Muster ────────────────────────────────────────────────────────────────────
// Gibt je Feld: 0 nichts, 1 Stein, 'S' Stahl
const DIGITS = ['#.#.###.#.#', '#.#.#.#.#.#', '###.#.#.###', '..#.#.#...#', '..#.###...#'];
const SHAPES = {
  full: () => 1,
  diamond: (c, r, n, m) => Math.abs(c - (n - 1) / 2) / (n / 2) + Math.abs(r - (m - 1) / 2) / (m / 2) <= 1.02,
  checker: (c, r) => (c + r) % 2 === 0,
  waves: (c, r) => (r + c) % 3 !== 1,
  zigzag: (c, r, n) => r % 2 ? c > 1 : c < n - 2,
  rings: (c, r, n, m) => Math.min(c, r, n - 1 - c, m - 1 - r) % 2 === 0,
  fan: (c, r, n) => Math.abs(c - (n - 1) / 2) <= n / 2 - r * .6,
  corridor: (c, r, n) => c % 3 !== 1 || r === 0 || c === n - 1,
  stairs: (c, r, n, m) => c >= n - n * (r + 1) / m || r === 0,
  tower: (c, r, n) => Math.abs(c - (n - 1) / 2) <= 1.5 || r === 0,
  snake: (c, r, n) => r % 2 === 0 || (r % 4 === 1 ? c === n - 1 : c === 0),
  404: (c, r) => DIGITS[r]?.[c] === '#',
  sniper: (c, r, n, m) => r === m - 1 ? (Math.abs(c - (n - 1) / 2) < 1.1 ? 0 : 'S') : 1,
  pixel: (c, r) => (c * 7 + r * 5) % 9 === 0 ? 'S' : (c * 3 + r * 7) % 11 !== 0
};
const ENDLESS = ['diamond', 'waves', 'fan', 'checker', 'rings', '404', 'stairs', 'zigzag', 'corridor', 'snake', 'full'];

const STORY = [
  { n: 'Boot Sector', d: 'Zum Aufwärmen.', lay: 'diamond' },
  { n: 'Cold Boot', d: 'Schmale Gänge, schwer zu treffen.', lay: 'corridor' },
  { n: 'Integrity Check', d: 'Der Ball ist deutlich schneller.', lay: 'stairs', mod: { k: 1.45 } },
  { n: 'Memory Lane', d: 'Breite Wellen.', lay: 'waves' },
  { n: 'Null Pointer', d: 'Boss. Schieß erst die Satelliten ab.', boss: 'null' },
  { n: 'Packet Storm', d: 'Im Zickzack nach oben.', lay: 'zigzag' },
  { n: 'Signal Loss', d: 'Keine Seitenwände: rechts raus, links rein.', lay: 'tower', mod: { open: true } },
  { n: 'Deep Cache', d: 'Jedes zweite Feld ist leer.', lay: 'checker', hp: 2 },
  { n: 'Firewall', d: 'Boss. Die Mauer schützt den Kern.', boss: 'firewall' },
  { n: 'Ghost Archive', d: 'Ringe in Ringen.', lay: 'rings', hp: 2 },
  { n: 'Mirror Auth', d: 'Links ist rechts.', lay: 'snake', mod: { mirror: true } },
  { n: 'Kernel Drift', d: 'Dicke Steine, volle Breite.', lay: 'fan', hp: 2 },
  { n: 'Administrator', d: 'Boss. Er wird wütend.', boss: 'admin' },
  { n: '404 Vault', d: 'Nicht gefunden? Doch.', lay: '404', hp: 3 }
];

// rule: 'clear' alles abräumen, 'survive' Zeit überstehen, 'collect' Items sammeln, 'boss'
const CHALLENGES = [
  { n: 'Ghost Ball', d: 'Der Ball ist fast unsichtbar.', p: 80, mod: { ghost: true } },
  { n: 'Speed Demon', d: 'Der Ball ist doppelt so schnell.', p: 120, mod: { k: 2 } },
  { n: 'One Hit', d: 'Du hast nur ein Leben.', p: 150, mod: { lives: 1 } },
  { n: 'Gravity', d: 'Schwerkraft zieht den Ball nach unten.', p: 90, mod: { gravity: .05 } },
  { n: 'Micro Paddle', d: 'Halber Schläger.', p: 110, mod: { pad: .5 } },
  { n: 'Darkness', d: 'Du siehst Steine nur in der Nähe des Balls.', p: 130, mod: { dark: true } },
  { n: 'Multiball Rush', d: 'Du startest mit drei Bällen.', p: 100, mod: { balls: 3 } },
  { n: 'Slow Mo', d: 'Der Ball schleicht. Du hast 100 Sekunden.', p: 60, mod: { k: .75, timer: 100 } },
  { n: 'No Walls', d: 'Rechts raus, links rein. 5 Leben.', p: 140, mod: { open: true, lives: 5 } },
  { n: 'Glass Ceiling', d: 'Auch oben geht der Ball verloren. Dort hilft ein zweiter Schläger.', p: 160, mod: { glass: true, dual: true, lives: 5 } },
  { n: 'Chaos', d: 'Der Ball ändert plötzlich die Richtung.', p: 170, mod: { chaos: true } },
  { n: 'Shrinking', d: 'Dein Schläger schrumpft immer weiter.', p: 130, mod: { shrink: true } },
  { n: 'Magnet Lock', d: 'Der Ball klebt bei jedem Treffer.', p: 80, mod: { sticky: true } },
  { n: 'Thunder', d: 'Überstehe 35 Sekunden Hagel.', p: 120, rule: 'survive', mod: { timer: 35, hail: .7 } },
  { n: 'Mirror', d: 'Die Steuerung ist gespiegelt.', p: 100, mod: { mirror: true } },
  { n: 'Blitz', d: 'Räum in 45 Sekunden alles ab.', p: 200, lay: 'tower', mod: { timer: 45 } },
  { n: 'Steel Floor', d: 'Ein Leben, aber der Boden hält dreimal.', p: 90, mod: { lives: 1, floor: 3 } },
  { n: 'Neon Grid', d: 'Alles voll mit Steinen.', p: 110, lay: 'full' },
  { n: 'Zero Gravity', d: 'Dein Schläger rutscht wie auf Eis.', p: 95, mod: { ice: true } },
  { n: 'Phantom Bricks', d: 'Manche Steine kommen wieder.', p: 180, mod: { phantom: true } },
  { n: 'Dual Paddle', d: 'Oben spielt ein zweiter Schläger mit.', p: 160, mod: { dual: true } },
  { n: 'Fragile Ball', d: 'Nach 5 Wandtreffern ohne Schläger zerbricht der Ball.', p: 200, mod: { fragile: 5 } },
  { n: 'Blackout', d: 'Alle paar Sekunden geht das Licht aus.', p: 150, mod: { blackout: true } },
  { n: 'Marathon', d: 'Eine riesige Wand.', p: 250, lay: 'full', rows: 13 },
  { n: 'Final 404', d: 'Chaos, Blackout und ein kleiner Schläger.', p: 500, lay: '404', hp: 2, mod: { chaos: true, blackout: true, pad: .8 } },
  { n: 'Pulse Core', d: 'Der Ball wird schneller und langsamer.', p: 135, mod: { pulse: true } },
  { n: 'Sniper Lane', d: 'Nur in der Mitte ist eine Lücke.', p: 120, lay: 'sniper' },
  { n: 'Orbital', d: 'Der Ball fliegt Kurven.', p: 155, mod: { curve: .02 } },
  { n: 'Overclock', d: 'Überstehe 45 Sekunden, schnell und mit Hagel.', p: 190, rule: 'survive', mod: { timer: 45, hail: .55, k: 1.3 } },
  { n: 'Backfire', d: 'Aus Steinen fallen Splitter.', p: 165, mod: { shards: true } },
  { n: 'Checksum', d: 'Jede zweite Reihe ist unsichtbar.', p: 140, mod: { alt: true } },
  { n: 'Hard Lock', d: 'Jeder Stein hält zwei Treffer aus.', p: 180, lay: 'rings', hp: 2 },
  { n: 'Cold Start', d: 'Dein Schläger ist langsam.', p: 125, mod: { slowPad: true } },
  { n: 'Dead Pixel', d: 'Manche Steine sind unzerstörbar.', p: 145, lay: 'pixel' },
  { n: 'Cache Flood', d: 'Fang 10 Items.', p: 130, rule: 'collect', goal: 10, lay: 'full', mod: { drops: .5 } },
  { n: 'Kernel Panic', d: 'Besiege den Boss in 100 Sekunden.', p: 320, rule: 'boss', boss: 'kernel', mod: { timer: 100 } },
  { n: 'Root Access', d: 'Der Administrator, im Blackout.', p: 650, rule: 'boss', boss: 'admin', mod: { blackout: true } }
];
const CH_LAYOUTS = ['diamond', 'waves', 'fan', 'checker', 'stairs', 'rings'];

// ── Feld ──────────────────────────────────────────────────────────────────────
const canvas = $('field'), ctx = canvas.getContext('2d');
const H = 800;
let W = 400, S = 1, OX = 0, TOP = 60, PY = 720, dpr = 1;
let G = { demo: true, balls: [], bricks: [] };
const calm = matchMedia('(prefers-reduced-motion: reduce)');

function inset(side) {
  const probe = document.createElement('div');
  probe.style.cssText = `position:fixed;height:env(safe-area-inset-${side},0px)`;
  document.body.append(probe);
  const h = probe.offsetHeight;
  probe.remove();
  return h;
}
function resize() {
  const was = W, wasPY = PY;
  dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = innerWidth * dpr;
  canvas.height = innerHeight * dpr;
  S = innerHeight / H;
  W = clamp(innerWidth / S, 340, 880);
  if (innerWidth / S < 340) S = innerWidth / 340; // sehr schmal: oben bündig, unten bleibt Platz
  OX = (innerWidth - W * S) / 2;
  TOP = (54 + inset('top')) / S;
  // Unten links sitzt der Menü-Knopf der Game-Box. Darüber bleibt auch Platz für den Daumen
  PY = Math.min(H, innerHeight / S) - ((OX > 70 ? 34 : 88) + inset('bottom')) / S;
  document.documentElement.style.setProperty('--field', `${W * S}px`);
  const f = W / was;
  if (f !== 1 || PY !== wasPY) {
    for (const list of [G.bricks, G.balls, G.drops, G.bits, G.shots, G.texts]) list?.forEach(o => { o.x *= f; if (o.w) o.w *= f; });
    if (G.pad) { G.pad.x *= f; G.pad.to *= f; G.pad.base = padWidth(); }
    G.balls.forEach(b => { b.trail.length = 0; });
  }
}
const padWidth = () => clamp(W * .185, 75, 116);

// ── Runde aufbauen ────────────────────────────────────────────────────────────
// G: alles, was zur laufenden Runde gehört. mod: Regeln der Herausforderung oder Etappe
function newRound(mode, index = 0, demo = false) {
  G = {
    mode, index, demo, running: true, paused: false, hold: 0, over: false, time: 0,
    score: 0, lives: 3, level: 1, rush: 1, combo: 0, idle: 0, helped: 0, caught: 0,
    pad: { x: W / 2, to: W / 2, v: 0, w: padWidth(), base: padWidth(), shrunk: 1 },
    balls: [], bricks: [], drops: [], bits: [], shots: [], texts: [], fuses: [], fx: {}, mod: {},
    shield: false, boss: null, dark: 0, shake: 0, banner: null, timer: null
  };
  setStage();
}
function setStage() {
  const st = G.mode === 'story' ? STORY[G.index] : G.mode === 'challenge' ? CHALLENGES[G.index] : {};
  const mod = G.mod = st.mod || {};
  Object.assign(G, { rush: 1, combo: 0, idle: 0, helped: 0, caught: 0, drops: [], shots: [], fuses: [], fx: {}, boss: null, dark: 0, shield: false, timer: mod.timer ?? null, floor: mod.floor || 0 });
  G.pad.shrunk = 1;
  if (G.mode === 'challenge') G.lives = mod.lives || 3;
  if (G.mode === 'challenge') G.level = 3;
  if (G.mode === 'story') G.level = 1.8 + G.index * .4;
  G.sink = G.mode === 'endless' && G.level >= 4 ? Math.min(6, 1.6 + (G.level - 4) * .5) : 0;
  if (st.boss) startBoss(st.boss);
  else if (G.mode === 'endless') {
    const lv = G.level;
    build(ENDLESS[(lv - 1) % ENDLESS.length], { rows: Math.min(10, 5 + Math.floor(lv / 2)), hp: 1 + Math.min(2, Math.floor(lv / 4)), extras: 2 + Math.min(3, Math.floor(lv / 2)) });
  } else build(st.lay || CH_LAYOUTS[G.index % CH_LAYOUTS.length], { rows: st.rows || 7, hp: st.hp || 1, extras: 3 });
  serve(mod.balls || 1);
  G.banner = G.mode === 'endless' ? { t: 1.6, a: `Level ${G.level}`, b: G.level === 4 ? 'Ab jetzt sinkt die Wand.' : '' } : { t: 2.2, a: st.n, b: st.d };
  hud(true);
}
function build(shape, { rows = 7, hp = 1, extras = 3, top = 0 } = {}) {
  const cols = shape === '404' ? 11 : W < 520 ? 8 : 12;
  if (shape === '404') rows = 5;
  const gap = 4, side = 10, w = (W - side * 2 + gap) / cols, h = shape === '404' ? 36 : 25;
  const y0 = TOP + (G.mod.dual ? 92 : 26) + top, list = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const kind = SHAPES[shape](c, r, cols, rows);
    if (!kind) continue;
    // Dicke Steine liegen reihenweise oben, damit man sich durcharbeitet
    const tough = kind === 'S' ? Infinity : Math.max(1, hp - Math.floor(r / Math.max(1, rows / hp)));
    list.push({ x: side + c * w, y: y0 + r * (h + gap), w: w - gap, h, hp: tough, max: tough, row: r, alive: true, steel: kind === 'S', kind: '', back: 0, hit: 0 });
  }
  // Ein paar besondere: Gold lässt immer ein Item fallen, Bomben reißen die Nachbarn mit
  const free = list.filter(b => !b.steel).sort(() => Math.random() - .5);
  free.slice(0, extras).forEach((b, i) => { b.kind = i % 2 ? 'bomb' : 'gold'; b.hp = b.max = 1; });
  G.bricks.push(...list);
}
function makeBall(x, y) { return { x, y, vx: 0, vy: -1, r: 7, stuck: false, off: 0, wait: 0, walls: 0, curve: Math.random() < .5 ? -1 : 1, trail: [] }; }
function serve(count = 1) {
  G.balls = Array.from({ length: count }, (_, i) => Object.assign(makeBall(G.pad.x, PY - 8), { stuck: true, off: (i - (count - 1) / 2) * 20 }));
}
function launch() {
  for (const b of G.balls) if (b.stuck) {
    b.stuck = false;
    aim(b, b.off / (G.pad.w / 2) * .7 + rand(-.12, .12));
  }
}
// Wo der Ball den Schläger trifft, bestimmt den Winkel. rel: -1 links bis 1 rechts
function aim(b, rel) {
  const a = clamp(rel, -1, 1) * 1.1;
  b.vx = Math.sin(a);
  b.vy = -Math.cos(a);
}

// ── Tempo ─────────────────────────────────────────────────────────────────────
// Das Level gibt das Starttempo vor, G.rush zieht es während der Runde an: jeder Stein und jeder Schlag
// macht den Ball schneller. Ball verloren oder Level geschafft: zurück auf 1
const BASE = 4.7, MAX_SPEED = 3.7, RUSH_BRICK = .013, RUSH_PADDLE = .04;
const levelSpeed = lv => 1 + 2.2 * (1 - Math.exp(-(lv + .6) * .25));
const speedMul = () => Math.min(MAX_SPEED, levelSpeed(G.level) * G.rush);
function ballSpeed() {
  const k = G.mod.k || 1;
  return BASE * (k > 1 ? Math.min(MAX_SPEED * 1.1, levelSpeed(G.level) * k) : speedMul() * k)
    * (G.fx.fast ? 1.35 : 1) * (G.fx.slow ? .65 : 1) * (G.mod.pulse ? 1 + .3 * Math.sin(G.time * 3) : 1);
}

// ── Treffer ───────────────────────────────────────────────────────────────────
function bits(x, y, n, color = '#fff', power = 170) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, s = rand(.3, 1) * power;
    G.bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: rand(.25, .55), s: rand(2, 5), color });
  }
}
const say = (x, y, t, color = '#fff') => G.texts.push({ x: clamp(x, 40, W - 40), y, t: .9, text: t, color });
const multi = () => Math.min(8, 1 + Math.floor(G.combo / 4));

function hitBrick(b, dmg = 1) {
  if (!b.alive) return;
  G.idle = 0;
  b.hit = .1;
  if (b.steel) { sfx.hard(); G.idle = -1; return; }
  b.hp -= dmg;
  if (b.hp > 0) { sfx.hard(); bits(b.x + b.w / 2, b.y + b.h, 3); return; }
  b.alive = false;
  const before = multi(), x = b.x + b.w / 2, y = b.y + b.h / 2;
  G.combo++;
  G.rush += RUSH_BRICK;
  G.score += 10 * b.max * multi();
  if (multi() > before) say(x, y, `×${multi()}`, GOLD);
  sfx.brick();
  bits(x, y, 7, b.kind ? GOLD : '#fff');
  if (b.kind === 'bomb') {
    sfx.boom();
    G.shake = .22;
    bits(x, y, 20, GOLD, 320);
    for (const o of G.bricks) if (o.alive && !o.steel && Math.abs(o.x - b.x) < b.w * 1.6 && Math.abs(o.y - b.y) < b.h * 1.8) G.fuses.push({ t: .07, b: o });
    if (G.boss && Math.hypot(G.boss.x - x, G.boss.y - y) < 110) hurtBoss(2);
  }
  if (b.kind === 'gold') drop(x, y);
  else if (Math.random() < (G.mod.drops || .055)) drop(x, y);
  if (G.mod.shards && Math.random() < .4) hazard(x, y);
  if (G.mod.phantom && !b.ghosted && Math.random() < .35) { b.back = 7; b.ghosted = true; }
}
const drop = (x, y, kind = BAG[Math.floor(Math.random() * BAG.length)]) => G.drops.push({ x: clamp(x, 34, W - 34), y, kind });
const hazard = (x, y) => G.drops.push({ x, y, kind: 'hazard' });

function take(kind) {
  if (kind === 'hazard') {
    G.fx.small = 4;
    G.combo = 0;
    G.shake = .15;
    sfx.bad();
    buzz(20);
    return;
  }
  const it = ITEMS[kind];
  G.caught++;
  G.score += 25;
  say(G.pad.x, PY - 26, it.l, it.bad ? RED : GOLD);
  sfx[it.bad ? 'bad' : 'item']();
  if (it.t) G.fx[kind] = it.t;
  if (kind === 'wide') delete G.fx.small;
  if (kind === 'small') delete G.fx.wide;
  if (kind === 'slow') delete G.fx.fast;
  if (kind === 'fast') delete G.fx.slow;
  if (kind === 'life') G.lives = Math.min(9, G.lives + 1);
  if (kind === 'shield') G.shield = true;
  if (kind === 'multi') {
    const from = G.balls.filter(b => !b.stuck)[0] || G.balls[0];
    for (const turn of [-.45, .45]) {
      if (G.balls.length >= 7) break;
      const b = makeBall(from.x, from.y), a = Math.atan2(from.vy, from.vx) + turn;
      b.vx = Math.cos(a);
      b.vy = Math.sin(a);
      G.balls.push(b);
    }
  }
}

// true: Ball ist weg
function loseBall(b, side) {
  if (G.shield) {
    G.shield = false;
    sfx.wall();
    if (side === 'floor') { b.y = PY + 18; b.vy = -Math.abs(b.vy); }
    if (side === 'top') { b.y = TOP + b.r; b.vy = Math.abs(b.vy); }
    if (side === 'side') { b.vx = b.x < W / 2 ? Math.abs(b.vx) : -Math.abs(b.vx); b.x = clamp(b.x, b.r, W - b.r); }
    return false;
  }
  bits(clamp(b.x, 4, W - 4), clamp(b.y, TOP, PY + 20), 10);
  G.balls.splice(G.balls.indexOf(b), 1);
  if (G.balls.length) return true;
  G.lives--;
  Object.assign(G, { rush: 1, combo: 0, fx: {}, drops: [], shots: [], shake: .25 });
  sfx.lose();
  buzz(60);
  if (G.lives <= 0) finish(false); else serve(1);
  return true;
}
function wall(b) {
  sfx.wall();
  if (!G.mod.fragile || ++b.walls < G.mod.fragile) return false;
  say(b.x, b.y, 'Zerbrochen', RED);
  return loseBall(b, 'side');
}

// Prallt an einem Rechteck ab. Gibt zurück, ob es getroffen wurde
function bounce(b, x, y, w, h, through) {
  const nx = clamp(b.x, x, x + w), ny = clamp(b.y, y, y + h), dx = b.x - nx, dy = b.y - ny;
  if (dx * dx + dy * dy > b.r * b.r) return false;
  if (through) return true;
  const left = b.x + b.r - x, right = x + w - b.x + b.r, up = b.y + b.r - y, down = y + h - b.y + b.r, m = Math.min(left, right, up, down);
  // Nur umdrehen, wenn der Ball auf die Seite zufliegt: sonst zittert er in der Ecke
  if (m === up) { b.vy = -Math.abs(b.vy); b.y = y - b.r; }
  else if (m === down) { b.vy = Math.abs(b.vy); b.y = y + h + b.r; }
  else if (m === left) { b.vx = -Math.abs(b.vx); b.x = x - b.r; }
  else { b.vx = Math.abs(b.vx); b.x = x + w + b.r; }
  return true;
}

// Ein Ball, ein Takt. In kleinen Schritten, sonst springt er durch Steine
function moveBall(b) {
  const m = G.mod, speed = ballSpeed(), steps = Math.ceil(speed / 5), p = G.pad;
  if (m.gravity) b.vy += m.gravity * .4;
  if (m.curve) { const a = m.curve * b.curve, x = b.vx; b.vx = x * Math.cos(a) - b.vy * Math.sin(a); b.vy = x * Math.sin(a) + b.vy * Math.cos(a); }
  if (m.chaos && G.time % 2.4 < 1 / 60 && b.y < PY - 220) { const a = Math.atan2(b.vy, b.vx) + rand(-1, 1); b.vx = Math.cos(a); b.vy = Math.sin(a); b.trail.length = 0; bits(b.x, b.y, 5, GOLD, 90); }
  b.trail.push([b.x, b.y]);
  if (b.trail.length > 10) b.trail.shift();
  for (let i = 0; i < steps; i++) {
    // Nie fast waagerecht: sonst hängt der Ball ewig zwischen den Wänden
    const len = Math.hypot(b.vx, b.vy) || 1;
    b.vx /= len;
    b.vy /= len;
    if (Math.abs(b.vy) < .2) { b.vy = b.vy < 0 ? -.2 : .2; b.vx = Math.sign(b.vx) * .98; }
    b.x += b.vx * speed / steps;
    b.y += b.vy * speed / steps;
    if (m.open) { if (b.x < 0 || b.x > W) { b.x = b.x < 0 ? W : 0; b.trail.length = 0; } }
    else if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); if (wall(b)) return; }
    else if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx); if (wall(b)) return; }
    if (b.y < TOP + b.r) {
      if (m.glass) { if (loseBall(b, 'top')) return; }
      else { b.y = TOP + b.r; b.vy = Math.abs(b.vy); if (wall(b)) return; }
    }
    if (b.y > PY + 34) {
      if (G.floor > 0) { G.floor--; b.vy = -Math.abs(b.vy); b.y = PY + 34; sfx.hard(); say(b.x, PY - 10, G.floor ? `Boden: noch ${G.floor}` : 'Boden weg', G.floor ? '#fff' : RED); }
      else if (loseBall(b, 'floor')) return;
    }
    if (m.dual && b.vy < 0 && Math.abs(b.y - (TOP + 40)) < b.r + 5 && Math.abs(b.x - p.x) < p.w / 2 + b.r) { b.vy = Math.abs(b.vy); b.y = TOP + 46 + b.r; sfx.paddle(); }
    if (b.vy > 0 && b.y + b.r > PY && b.y < PY + 12 && Math.abs(b.x - p.x) < p.w / 2 + b.r) {
      b.y = PY - b.r - 1;
      b.walls = 0;
      aim(b, (b.x - p.x) / (p.w / 2));
      G.rush += RUSH_PADDLE;
      G.combo = 0;
      p.hit = .12;
      sfx.paddle();
      if (m.sticky || G.fx.magnet) { b.stuck = true; b.wait = 2.5; b.off = clamp(b.x - p.x, -p.w / 2, p.w / 2); return; }
    }
    for (const br of G.bricks) if (br.alive && bounce(b, br.x, br.y, br.w, br.h, G.fx.fire && !br.steel)) { hitBrick(br, G.fx.fire ? 3 : 1); break; }
    if (G.boss && bossHit(b)) return;
    if (G.over) return;
  }
}

// ── Bosse ─────────────────────────────────────────────────────────────────────
// hp zählt in Treffern
const BOSSES = { null: { hp: 10, r: 28 }, firewall: { hp: 6, r: 30 }, kernel: { hp: 14, r: 34 }, admin: { hp: 16, r: 36 } };
function startBoss(type) {
  const t = BOSSES[type];
  G.boss = { type, hp: t.hp, max: t.hp, r: t.r, x: W / 2, y: TOP + 130, t: 0, cd: 3, safe: 0, hit: 0, phase: 0, orbit: type === 'null' ? Array.from({ length: 6 }, (_, i) => ({ a: i * Math.PI / 3, alive: true })) : [] };
  if (type === 'firewall') build('full', { rows: 2, extras: 1, top: 190 });
  if (type === 'admin' || type === 'kernel') build('checker', { rows: 2, extras: 3, top: 200 });
}
const rage = b => 1 - b.hp / b.max;
function moveBoss(dt) {
  const b = G.boss;
  b.t += dt * (1 + rage(b) * .9);
  b.safe -= dt;
  b.hit -= dt;
  b.x = W / 2 + Math.sin(b.t * .7) * (W / 2 - (b.type === 'null' ? 92 : 60));
  b.orbit.forEach(o => { o.a += dt * 1.1; });
  if (G.balls.every(x => x.stuck)) return;
  b.cd -= dt;
  if (b.cd <= 0) {
    b.cd = { null: 3.4, firewall: 3, kernel: 2.2, admin: 2.1 }[b.type] * (1 - rage(b) * .45);
    hazard(b.x, b.y + b.r);
    if (b.type === 'admin' && rage(b) > .4) { hazard(b.x - 70, b.y); hazard(b.x + 70, b.y); }
    tone(90, .15, 'sawtooth', .06, 60);
  }
  // Nachschub: bei einem und zwei Dritteln
  const phase = Math.floor(rage(b) * 3);
  if (phase > b.phase && b.hp > 0 && b.type !== 'null') {
    b.phase = phase;
    G.bricks = G.bricks.filter(x => x.alive);
    if (!G.bricks.length) build(b.type === 'firewall' ? 'full' : 'checker', { rows: b.type === 'firewall' ? 1 : 2, extras: 2, top: 200 });
    b.safe = .6;
  }
}
function bossHit(ball) {
  const b = G.boss;
  for (const o of b.orbit) {
    if (!o.alive) continue;
    const x = b.x + Math.cos(o.a) * 68, y = b.y + Math.sin(o.a) * 68;
    if (Math.hypot(ball.x - x, ball.y - y) > ball.r + 12) continue;
    o.alive = false;
    G.score += 50;
    bits(x, y, 12, GOLD);
    sfx.boom();
    if (Math.random() < .35) drop(x, y);
    away(ball, x, y);
    return false;
  }
  if (Math.hypot(ball.x - b.x, ball.y - b.y) > ball.r + b.r) return false;
  away(ball, b.x, b.y);
  ball.x = b.x + ball.vx * (b.r + ball.r + 1);
  ball.y = b.y + ball.vy * (b.r + ball.r + 1);
  const guarded = b.orbit.some(o => o.alive) || (b.type === 'firewall' && G.bricks.some(x => x.alive));
  if (guarded) { sfx.hard(); say(b.x, b.y - 44, 'Geschützt'); return false; }
  hurtBoss(G.fx.fire ? 2 : 1);
  return G.over || !G.boss;
}
function away(ball, x, y) {
  const d = Math.hypot(ball.x - x, ball.y - y) || 1;
  ball.vx = (ball.x - x) / d;
  ball.vy = (ball.y - y) / d;
}
function hurtBoss(n) {
  const b = G.boss;
  if (!b || b.safe > 0 || b.hp <= 0 || b.orbit.some(o => o.alive) || (b.type === 'firewall' && G.bricks.some(x => x.alive))) return;
  b.hp -= n;
  b.safe = .12;
  b.hit = .12;
  G.idle = 0;
  G.score += 40;
  G.rush += RUSH_BRICK;
  G.shake = Math.max(G.shake, .1);
  bits(b.x, b.y, 8, GOLD);
  sfx.boom();
  if (b.hp <= 0) { bits(b.x, b.y, 60, GOLD, 420); G.shake = .4; G.score += 800; }
}

// ── Ein Takt (60 pro Sekunde) ─────────────────────────────────────────────────
const keys = { left: false, right: false };
let stick = 0; // Controller, -1 bis 1
function step(dt) {
  const p = G.pad, m = G.mod;
  for (const k of ['bits', 'texts']) G[k] = G[k].filter(o => (o.t -= dt) > 0);
  G.bits.forEach(o => { o.x += o.vx * dt; o.y += o.vy * dt; o.vy += 420 * dt; });
  G.texts.forEach(o => { o.y -= 40 * dt; });
  G.shake = Math.max(0, G.shake - dt);
  if (G.banner && (G.banner.t -= dt) <= 0) G.banner = null;
  if (G.over) return;
  if (G.hold > 0) { G.hold -= dt; return; }
  G.time += dt;

  // Schläger
  if (G.demo) {
    const b = G.balls.reduce((a, c) => c.y > a.y ? c : a, G.balls[0]);
    p.to = b.stuck ? W / 2 : b.x + Math.sin(G.time * 2.3) * p.w * .35;
    if (b.stuck && G.time % 1.5 < dt) launch();
  }
  const push = clamp((keys.right ? 1 : 0) - (keys.left ? 1 : 0) + stick, -1, 1);
  if (push) p.to = clamp(p.x + push * 60, 0, W);
  for (const k in G.fx) if ((G.fx[k] -= dt) <= 0) delete G.fx[k];
  if (m.shrink) p.shrunk = Math.max(.4, p.shrunk - dt * .012);
  const want = p.base * (m.pad || 1) * p.shrunk * (G.mode === 'endless' ? Math.max(.75, 1.02 - G.level * .02) : 1) * (G.fx.wide ? 1.4 : 1) * (G.fx.small ? .65 : 1);
  p.w += (want - p.w) * .2;
  p.hit = Math.max(0, (p.hit || 0) - dt);
  p.to = clamp(p.to, p.w / 2, W - p.w / 2);
  if (m.ice) { p.v = (p.v + (p.to - p.x) * .012) * .945; p.x += p.v; if (p.x < p.w / 2 || p.x > W - p.w / 2) p.v *= -.4; }
  else { const d = (p.to - p.x) * .5; p.x += m.slowPad ? clamp(d, -6.5, 6.5) : d; }
  p.x = clamp(p.x, p.w / 2, W - p.w / 2);

  // Ohne Ball in der Luft steht die Uhr
  const live = G.balls.some(b => !b.stuck);
  if (live) {
    G.idle += dt;
    if (G.timer !== null && (G.timer -= dt) <= 0) { G.timer = 0; finish(CHALLENGES[G.index].rule === 'survive'); return; }
    if (m.hail && G.time % m.hail < dt) hazard(rand(16, W - 16), TOP + 10);
    if (m.blackout) G.dark = G.time % 4.5 > 3.5 ? Math.min(1, G.dark + dt * 6) : Math.max(0, G.dark - dt * 6);
  }
  for (const f of G.fuses) if ((f.t -= dt) <= 0) hitBrick(f.b, 3);
  G.fuses = G.fuses.filter(f => f.t > 0);
  for (const b of G.bricks) {
    if (b.hit > 0) b.hit -= dt;
    if (!b.alive && b.back > 0 && (b.back -= dt) <= 0) { b.alive = true; b.hp = b.max; b.kind = ''; }
  }

  // Die Wand sinkt. Kommt sie unten an, kostet das ein Leben und sie rutscht zurück
  if (G.sink && live) {
    let low = 0;
    for (const b of G.bricks) { b.y += G.sink * dt; if (b.alive) low = Math.max(low, b.y + b.h); }
    if (low > PY - 90) {
      const up = Math.min(220, Math.min(...G.bricks.filter(b => b.alive).map(b => b.y)) - TOP - 26);
      for (const b of G.bricks) b.y -= Math.max(120, up);
      G.lives--;
      G.shake = .3;
      sfx.lose();
      buzz(60);
      say(W / 2, H * .5, 'Die Wand war unten', RED);
      if (G.lives <= 0) { finish(false); return; }
    }
  }

  // Laser
  if (G.fx.laser && live && G.time % .24 < dt) { G.shots.push({ x: p.x - p.w / 2 + 6, y: PY }, { x: p.x + p.w / 2 - 6, y: PY }); sfx.laser(); }
  G.shots = G.shots.filter(s => {
    s.y -= 13;
    if (s.y < TOP) return false;
    const b = G.bricks.find(o => o.alive && s.x > o.x - 2 && s.x < o.x + o.w + 2 && s.y > o.y && s.y < o.y + o.h);
    if (b) { hitBrick(b); return false; }
    if (G.boss && Math.hypot(G.boss.x - s.x, G.boss.y - s.y) < G.boss.r) { hurtBoss(.34); return false; }
    return true;
  });

  // Items
  for (const d of [...G.drops]) {
    d.y += (d.kind === 'hazard' ? 250 : 175) * dt;
    const half = d.kind === 'hazard' ? 6 : 30;
    if (d.y > PY - 12 && d.y < PY + 16 && Math.abs(d.x - p.x) < p.w / 2 + half) { G.drops.splice(G.drops.indexOf(d), 1); take(d.kind); }
    else if (d.y > H + 30) G.drops.splice(G.drops.indexOf(d), 1);
  }

  if (G.boss) moveBoss(dt);
  for (const b of [...G.balls]) {
    if (G.over) return;
    if (b.stuck) {
      b.trail.length = 0;
      b.off = clamp(b.off, -p.w / 2, p.w / 2);
      b.x = p.x + b.off;
      b.y = PY - b.r - 1;
      if (b.wait && (b.wait -= dt) <= 0) { b.wait = 0; b.stuck = false; aim(b, b.off / (p.w / 2)); }
    } else moveBall(b);
  }
  if (G.over) return;

  // Die letzten Steine zu suchen macht keinen Spaß: dann kommt ein Laser
  const left = G.bricks.filter(b => !b.steel && (b.alive || b.back > 0)).length;
  if (left && left <= 3 && G.idle > 12 && !G.boss) { G.idle = 0; drop(rand(60, W - 60), TOP + 20, 'laser'); say(W / 2, H * .45, left === 1 ? 'Noch 1 Stein' : `Noch ${left} Steine`, GOLD); }
  const rule = G.mode === 'challenge' ? CHALLENGES[G.index].rule || 'clear' : '';
  if (G.boss) { if (G.boss.hp <= 0) cleared(); }
  else if (rule === 'collect' && G.caught >= CHALLENGES[G.index].goal) cleared();
  else if (!left) {
    if (rule === 'survive' || rule === 'collect') { G.bricks = []; build('waves', { rows: 6, extras: 4 }); } // Nachschub
    else cleared();
  }
  if (!G.demo) hud();
}

function cleared() {
  sfx.win();
  if (G.mode === 'challenge') return finish(true);
  G.bricks = [];
  if (G.mode === 'endless') { G.score += 250 * G.level; G.level++; setStage(); return; }
  G.score += 400;
  if (STORY[G.index].boss) G.lives = Math.min(9, G.lives + 1); // ein Leben nur noch für Bosse
  G.index++;
  if (!G.demo && G.index > save.story) { save.story = Math.min(G.index, STORY.length - 1); store(); }
  if (G.index >= STORY.length) { G.index--; save.storyDone = true; store(); finish(true); } else setStage();
}

// ── Anzeige ───────────────────────────────────────────────────────────────────
const shown = {};
function put(id, value) { if (shown[id] !== value) { shown[id] = value; $(id).textContent = value; } }
function hud(all) {
  if (G.demo) return;
  put('score', num(G.score));
  put('combo', multi() > 1 ? `×${multi()}` : '');
  const ch = G.mode === 'challenge' && CHALLENGES[G.index];
  put('hud-title', G.mode === 'endless' ? `Level ${G.level}` : G.mode === 'story' ? `${G.index + 1}/${STORY.length} ${STORY[G.index].n}` : ch.n);
  put('hud-note', [ch?.rule === 'collect' && `${G.caught} von ${ch.goal}`, G.timer !== null && `${Math.ceil(G.timer)} s`].filter(Boolean).join(' · '));
  const sp = clamp((speedMul() - 1.4) / (MAX_SPEED - 1.4), .03, 1).toFixed(2);
  if (shown.speed !== sp) { shown.speed = sp; $('speed').style.transform = `scaleX(${sp})`; }
  if (shown.lives !== G.lives || all) {
    shown.lives = G.lives;
    $('lives').setAttribute('aria-label', `${G.lives} Leben`);
    $('lives').innerHTML = '<i></i>'.repeat(Math.min(G.lives, 4)) + (G.lives > 4 ? `<i class="more">+${G.lives - 4}</i>` : '');
  }
}

// ── Zeichnen ──────────────────────────────────────────────────────────────────
function rect(x, y, w, h, color, alpha = 1) { ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.fillRect(x, y, w, h); }
function circle(x, y, r, color, alpha = 1) { ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill(); }
function label(t, x, y, size, color = '#fff', alpha = 1, weight = 700) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ui-monospace, "SF Mono", "Cascadia Mono", Consolas, "Roboto Mono", monospace`;
  ctx.fillText(t, x, y);
}
function draw(rest) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#050506';
  ctx.fillRect(0, 0, innerWidth, innerHeight);
  const shake = G.shake && !calm.matches ? G.shake * 16 : 0;
  ctx.setTransform(S * dpr, 0, 0, S * dpr, (OX + rand(-shake, shake)) * dpr, rand(-shake, shake) * dpr);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (OX > 2 && !G.mod?.open) { rect(-2, TOP, 2, H - TOP, '#fff', .3); rect(W, TOP, 2, H - TOP, '#fff', .3); }
  if (G.mod?.open) for (let y = TOP; y < PY + 30; y += 26) { rect(0, y, 2, 10, GOLD, .8); rect(W - 2, y, 2, 10, GOLD, .8); }
  if (G.mod?.glass) for (let x = 0; x < W; x += 26) rect(x, TOP, 10, 2, RED, .8);

  for (const b of G.bricks) {
    if (!b.alive) continue;
    let a = 1;
    if (G.mod.alt && b.row % 2 && b.hit <= 0) a = .05;
    if (G.mod.dark) a = Math.max(.03, ...G.balls.map(o => 1 - Math.hypot(o.x - b.x - b.w / 2, o.y - b.y - b.h / 2) / 190));
    drawBrick(b, a);
  }
  if (G.boss && G.boss.hp > 0) drawBoss(G.boss);
  for (const s of G.shots || []) rect(s.x - 1.5, s.y - 8, 3, 14, GOLD);
  for (const o of G.bits || []) rect(o.x - o.s / 2, o.y - o.s / 2, o.s, o.s, o.color, Math.min(1, o.t * 3));
  if (G.dark) rect(0, TOP, W, PY - TOP - 60, '#050506', G.dark);

  for (const d of G.drops || []) {
    if (d.kind === 'hazard') { ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.y / 40); rect(-6, -6, 12, 12, RED); ctx.restore(); continue; }
    const it = ITEMS[d.kind], color = it.bad ? RED : GOLD;
    rect(d.x - 32, d.y - 10, 64, 20, '#050506');
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(d.x - 32, d.y - 10, 64, 20);
    label(it.l, d.x, d.y + 1, 11, color);
  }
  if (G.shield) rect(0, PY + 26, W, 2, GOLD);
  if (G.floor) for (let i = 0; i < G.floor; i++) rect(0, PY + 26 + i * 5, W, 2, '#fff', .8);
  if (G.pad) {
    const p = G.pad, y = PY + (p.hit ? 2 : 0);
    rect(p.x - p.w / 2, y, p.w, 11, '#fff');
    if (G.mod.sticky || G.fx.magnet) rect(p.x - p.w / 2, y, p.w, 3, GOLD);
    if (G.fx.laser) { rect(p.x - p.w / 2 + 3, y - 6, 6, 6, GOLD); rect(p.x + p.w / 2 - 9, y - 6, 6, 6, GOLD); }
    if (G.mod.dual) rect(p.x - p.w / 2, TOP + 35, p.w, 10, '#fff', .7);
    // Was gerade wirkt, als schrumpfende Balken unter dem Schläger
    Object.entries(G.fx).filter(([k]) => ITEMS[k]).forEach(([k, t], i, all) => {
      const x = clamp(p.x, all.length * 35, W - all.length * 35) + (i - (all.length - 1) / 2) * 68, c = ITEMS[k].bad ? RED : GOLD;
      label(ITEMS[k].l, x, PY + 24, 9, c);
      rect(x - 26, PY + 32, 52 * Math.min(1, t / ITEMS[k].t), 2, c);
    });
  }
  for (const b of G.balls) {
    const ghost = G.mod.ghost ? .12 : 1, color = G.fx.fire ? GOLD : '#fff';
    // Zwischen zwei Takten glätten
    const back = b.stuck || G.paused || G.hold > 0 ? 0 : (1 - rest) * ballSpeed(), x = b.x - b.vx * back, y = b.y - b.vy * back;
    b.trail.forEach(([tx, ty], i) => circle(tx, ty, b.r * (i + 1) / 11, color, (i + 1) / 11 * .3 * ghost));
    circle(x, y, b.r, color, ghost);
  }
  for (const t of G.texts || []) label(t.text, t.x, t.y, 17, t.color, Math.min(1, t.t * 3));

  if (!G.demo && !G.over) {
    const mid = TOP + (PY - TOP) * .66;
    if (G.hold > 0) label(String(Math.ceil(G.hold / .5)), W / 2, mid, 60);
    else if (G.banner) {
      const a = Math.min(1, G.banner.t * 3);
      label(G.banner.a, W / 2, mid, 30, '#fff', a);
      if (G.banner.b) wrap(G.banner.b, W / 2, mid + 32, 14, W - 40, a);
    } else if (G.balls.some(b => b.stuck && !b.wait)) label(touch ? 'Ziehen und loslassen' : 'Klick oder Leertaste', W / 2, mid, 14, '#b9b9c0', 1, 400);
  }
  ctx.globalAlpha = 1;
}
function wrap(text, x, y, size, width, alpha) {
  const max = Math.floor(width / (size * .61)), lines = [''];
  for (const w of text.split(' ')) { if ((lines.at(-1) + ' ' + w).length > max) lines.push(''); lines[lines.length - 1] = `${lines.at(-1)} ${w}`.trim(); }
  lines.forEach((l, i) => label(l, x, y + i * size * 1.4, size, '#b9b9c0', alpha, 400));
}
function drawBrick(b, a) {
  const { x, y, w, h } = b;
  if (b.steel) { rect(x, y, w, h, '#3b3b42', a); rect(x + 4, y + 4, 3, 3, '#8c8c96', a); rect(x + w - 7, y + 4, 3, 3, '#8c8c96', a); rect(x + 4, y + h - 7, 3, 3, '#8c8c96', a); rect(x + w - 7, y + h - 7, 3, 3, '#8c8c96', a); return; }
  const color = b.hit > 0 ? GOLD : b.kind === 'gold' ? GOLD : `hsl(240 4% ${Math.max(52, 96 - b.row * 5)}%)`;
  if (b.kind === 'bomb') {
    rect(x, y, w, h, GOLD, a);
    rect(x + 2.5, y + 2.5, w - 5, h - 5, '#050506', a);
    rect(x + w / 2 - 5, y + h / 2 - 5, 10, 10, GOLD, a);
    return;
  }
  rect(x, y, w, h, color, a);
  // Jeder Rahmen innen ist ein Treffer mehr
  for (let i = 1; i < Math.min(b.hp, 3); i++) {
    ctx.strokeStyle = '#050506';
    ctx.globalAlpha = a;
    ctx.lineWidth = 2;
    const d = i * 5 - 1;
    ctx.strokeRect(x + d, y + d, w - d * 2, h - d * 2);
  }
}
function drawBoss(b) {
  const color = b.hit > 0 ? GOLD : '#fff', bar = Math.min(220, W - 60);
  rect(W / 2 - bar / 2, TOP + 14, bar, 4, '#fff', .2);
  rect(W / 2 - bar / 2, TOP + 14, bar * Math.max(0, b.hp / b.max), 4, GOLD);
  ctx.save();
  ctx.translate(b.x, b.y);
  if (b.type === 'null') {
    for (const o of b.orbit) if (o.alive) { const x = Math.cos(o.a) * 68, y = Math.sin(o.a) * 68; rect(x - 10, y - 10, 20, 20, '#fff'); rect(x - 5, y - 5, 10, 10, '#050506'); }
    circle(0, 0, b.r, color);
    circle(0, 0, b.r - 8, '#050506');
    ctx.rotate(-.8);
    rect(-b.r, -3, b.r * 2, 6, color);
  } else if (b.type === 'firewall') {
    rect(-30, -30, 60, 60, color);
    rect(-22, -22, 44, 44, '#050506');
    [[-18, -18, 22], [8, -18, 10], [-18, -4, 10], [-4, -4, 22], [-18, 10, 22], [8, 10, 10]].forEach(([x, y, w]) => rect(x, y, w, 10, color));
  } else if (b.type === 'kernel') {
    rect(-34, -34, 68, 68, color);
    rect(-26, -26, 52, 52, '#050506');
    rect(-14, -12, 8, 8, color);
    rect(6, -12, 8, 8, color);
    rect(-14, 8, 28, 5, color);
    for (let i = -20; i <= 20; i += 20) { rect(i - 3, -42, 6, 8, color); rect(i - 3, 34, 6, 8, color); }
  } else {
    ctx.rotate(Math.PI / 4);
    rect(-28, -28, 56, 56, color);
    rect(-21, -21, 42, 42, '#050506');
    ctx.rotate(-Math.PI / 4);
    const red = rage(b) > .5;
    rect(-14, -6, 9, red ? 6 : 10, red ? RED : color);
    rect(5, -6, 9, red ? 6 : 10, red ? RED : color);
    [-20, 0, 20].forEach(x => rect(x - 4, -54 + Math.abs(x) * .3, 8, 12, GOLD));
  }
  ctx.restore();
}

// ── Schleife ──────────────────────────────────────────────────────────────────
const TICK = 1000 / 60;
let last = 0, acc = 0;
function loop(now) {
  requestAnimationFrame(loop);
  pad();
  acc += Math.min(60, now - last);
  last = now;
  const still = G.paused || (G.demo && calm.matches);
  while (acc >= TICK) { if (!still) step(TICK / 1000); acc -= TICK; }
  draw(acc / TICK);
}

// ── Bildschirme ───────────────────────────────────────────────────────────────
const SCREENS = ['menu', 'story', 'challenges', 'pause', 'result'];
let byKey = false; // zuletzt Tastatur oder Controller: nur dann zeigt ein Rahmen, was ausgewählt ist
const open = () => SCREENS.map($).find(s => !s.hidden);
function show(id) {
  SCREENS.forEach(s => { $(s).hidden = s !== id; });
  $('hud').hidden = G.demo;
  document.activeElement?.blur();
  if (!id) return;
  $(id).scrollTop = 0;
  if (byKey) first($(id))?.focus({ preventScroll: true });
}
const first = scr => scr.querySelector('.primary, .list button:not(:disabled)');
function play(mode, index = 0) {
  wakeAudio();
  newRound(mode, index);
  show(null);
}
function menu() {
  newRound('endless', 0, true);
  $('sub-endless').textContent = save.best ? `Rekord ${num(save.best)}, Level ${save.bestLevel}` : 'Wie weit kommst du?';
  $('sub-story').textContent = save.storyDone ? 'Geschafft. Alle Etappen sind offen.' : `Etappe ${save.story + 1} von ${STORY.length}: ${STORY[save.story].n}`;
  $('sub-challenges').textContent = `${save.c.length} von ${CHALLENGES.length} geschafft`;
  show('menu');
}
function row(n, item, right, done, locked, go) {
  const b = document.createElement('button');
  b.type = 'button';
  b.disabled = locked;
  b.className = done ? 'done' : '';
  b.innerHTML = '<b></b><strong></strong><em></em><span></span>';
  [String(n).padStart(2, '0'), item.n, right, item.d].forEach((t, i) => { b.children[i].textContent = t; });
  b.addEventListener('click', go);
  return b;
}
function openStory() {
  $('story-list').replaceChildren(...STORY.map((s, i) => {
    const done = i < save.story || save.storyDone;
    return row(i + 1, s, done ? 'geschafft' : i > save.story ? 'gesperrt' : '', done, i > save.story && !save.storyDone, () => play('story', i));
  }));
  show('story');
  if (!save.storyDone) { const b = $('story-list').children[save.story]; if (byKey) b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'center' }); }
}
function openChallenges() {
  // Immer drei offen: An einer schweren bleibt man nicht hängen
  let free = 3;
  $('challenge-list').replaceChildren(...CHALLENGES.map((c, i) => {
    const done = save.c.includes(i), locked = !done && free-- <= 0;
    return row(i + 1, c, done ? 'geschafft' : `${c.p} RAM`, done, locked, () => play('challenge', i));
  }));
  $('ram').textContent = `${num(save.r)} RAM`;
  show('challenges');
}
function pause() {
  if (G.demo || G.over || G.paused) return;
  G.paused = true;
  show('pause');
}
function resume() {
  G.paused = false;
  if (G.balls.some(b => !b.stuck)) G.hold = 1.5; // 3, 2, 1
  show(null);
}
let after = { main() {}, again() {} };
function finish(won) {
  if (G.demo) { newRound('endless', 0, true); return; }
  G.over = true;
  const ch = CHALLENGES[G.index], res = { title: '', big: '', sub: '', main: 'Nochmal', again: '' };
  const again = () => play(G.mode, G.index);
  after = { main: again, again() {} };
  if (G.mode === 'endless') {
    const record = G.score > save.best;
    res.title = record ? 'Neuer Rekord' : 'Vorbei';
    res.big = num(G.score);
    res.sub = `Level ${G.level}${record ? '' : `. Dein Rekord: ${num(save.best)}`}`;
    if (record) { save.best = G.score; save.bestLevel = G.level; }
  } else if (G.mode === 'story') {
    res.title = won ? 'Story geschafft' : 'Vorbei';
    res.big = won ? num(G.score) : '';
    res.sub = won ? 'Seite gefunden. Alle Etappen bleiben offen.' : `Etappe ${G.index + 1}: ${STORY[G.index].n}. Du machst genau hier weiter.`;
    if (won) { res.main = 'Etappen ansehen'; after.main = openStory; }
  } else {
    const first = won && !save.c.includes(G.index);
    if (first) { save.c.push(G.index); save.r += ch.p; }
    res.title = won ? 'Geschafft' : G.timer === 0 ? 'Zeit abgelaufen' : 'Nicht geschafft';
    res.big = first ? `+${ch.p} RAM` : '';
    res.sub = won ? ch.n : `${ch.n}: ${ch.d}`;
    const next = CHALLENGES.findIndex((_, i) => i > G.index && !save.c.includes(i));
    if (won && next >= 0) { res.main = `Weiter: ${CHALLENGES[next].n}`; res.again = 'Nochmal'; after = { main: () => play('challenge', next), again }; }
    else { res.again = 'Alle Herausforderungen'; after.again = openChallenges; }
  }
  store();
  for (const k of ['title', 'big', 'sub', 'main', 'again']) $(`res-${k}`).textContent = res[k];
  $('res-again').hidden = !res.again;
  // Kurz sehen lassen, was passiert ist. Und niemand tippt aus Versehen weiter
  const round = G;
  setTimeout(() => { if (G === round) show('result'); }, won ? 900 : 700);
}

$('go-endless').addEventListener('click', () => play('endless'));
$('go-story').addEventListener('click', () => { wakeAudio(); openStory(); });
$('go-challenges').addEventListener('click', () => { wakeAudio(); openChallenges(); });
$('btn-pause').addEventListener('click', pause);
$('btn-resume').addEventListener('click', resume);
$('btn-restart').addEventListener('click', () => play(G.mode, G.index));
$('res-main').addEventListener('click', () => after.main());
$('res-again').addEventListener('click', () => after.again());
document.querySelectorAll('[data-go=menu]').forEach(b => b.addEventListener('click', menu));

// ── Steuerung ─────────────────────────────────────────────────────────────────
// Finger: ziehen, egal wo. Maus: der Schläger folgt ihr
let touch = matchMedia('(pointer: coarse)').matches, drag = null;
const mirror = x => G.mod.mirror ? W - x : x;
addEventListener('pointerdown', () => { byKey = false; }, true);
canvas.addEventListener('pointerdown', e => {
  if (G.demo || G.paused) return;
  wakeAudio();
  touch = e.pointerType !== 'mouse';
  if (!touch) { launch(); return; }
  drag = { id: e.pointerId, x: e.clientX, from: G.pad.x };
  canvas.setPointerCapture(e.pointerId);
});
addEventListener('pointermove', e => {
  if (G.demo || G.paused || !G.pad) return;
  if (e.pointerType === 'mouse') G.pad.to = mirror((e.clientX - OX) / S);
  else if (drag?.id === e.pointerId) {
    G.pad.to = drag.from + (e.clientX - drag.x) / S * 1.3 * (G.mod.mirror ? -1 : 1);
    // Am Rand neu ansetzen, sonst muss der Finger erst zurück
    const stop = clamp(G.pad.to, G.pad.w / 2, W - G.pad.w / 2);
    if (stop !== G.pad.to) { drag.from = stop; drag.x = e.clientX; }
  }
});
for (const ev of ['pointerup', 'pointercancel']) canvas.addEventListener(ev, e => {
  if (drag?.id !== e.pointerId) return;
  drag = null;
  if (ev === 'pointerup' && !G.paused) launch();
});

function focusMove(dir) {
  const scr = open();
  if (!scr) return;
  const list = [...scr.querySelectorAll('button:not(:disabled)')].filter(b => b.offsetParent), i = list.indexOf(document.activeElement);
  const b = i < 0 ? first(scr) : list[clamp(i + dir, 0, list.length - 1)];
  b.focus({ preventScroll: true });
  b.scrollIntoView({ block: 'nearest' });
}
function goBack() { if (!open()) pause(); else if (!$('pause').hidden) resume(); else if ($('menu').hidden) menu(); }
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  byKey = true;
  const left = e.key === 'ArrowLeft' || e.key === 'a', right = e.key === 'ArrowRight' || e.key === 'd';
  if (e.key === 'Escape' || (e.key === 'p' && !open())) { goBack(); return; }
  if (open()) {
    if (e.key === 'Enter' && document.activeElement === document.body) { e.preventDefault(); first(open())?.click(); }
    if (/^Arrow/.test(e.key)) { e.preventDefault(); focusMove(e.key === 'ArrowDown' || right ? 1 : -1); }
    return;
  }
  if (left) keys[G.mod.mirror ? 'right' : 'left'] = true;
  if (right) keys[G.mod.mirror ? 'left' : 'right'] = true;
  if ((e.key === ' ' || e.key === 'ArrowUp' || e.key === 'Enter') && !e.repeat) { touch = false; launch(); }
  if (/^Arrow| /.test(e.key)) e.preventDefault();
});
addEventListener('keyup', e => { if (['ArrowLeft', 'ArrowRight', 'a', 'd'].includes(e.key)) keys.left = keys.right = false; });

let held = 0;
function pad() {
  const g = navigator.getGamepads?.().find(Boolean);
  if (!g) { stick = 0; return; }
  const on = i => g.buttons[i]?.pressed, x = Math.abs(g.axes[0]) > .18 ? g.axes[0] : 0, y = g.axes[1] || 0;
  stick = open() ? 0 : (on(14) ? -1 : on(15) ? 1 : x) * (G.mod.mirror ? -1 : 1);
  const now = on(0) ? 1 : on(1) ? 2 : on(12) || y < -.6 ? 3 : on(13) || y > .6 ? 4 : 0;
  if (now === held) return;
  held = now;
  if (now) byKey = true;
  if (document.hidden || parent.document?.querySelector('#quick.show')) return; // Menü der Game-Box ist offen
  if (now === 1) { const scr = open(); if (scr) (scr.contains(document.activeElement) ? document.activeElement : first(scr))?.click(); else { wakeAudio(); launch(); } }
  if (now === 2) goBack();
  if (now === 3) focusMove(-1);
  if (now === 4) focusMove(1);
}

addEventListener('message', e => { if (e.source === parent && e.data?.gamebox === 'pause') pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('blur', () => { keys.left = keys.right = false; });
addEventListener('resize', resize);
resize();
menu();
requestAnimationFrame(t => { last = t; loop(t); });
