// ── Jump & Dash ───────────────────────────────────────────────────────────────
// Ablauf ohne Schnitt: Schriftzug → Roboter erwacht und rennt los → Level → Kamera fliegt aus dem Werk → Hauptmenü.
// Nur wer einen Fehler macht, sieht einen Schnitt.
import { THREE, U, M, makeTextures, Post } from './gl.js';
import { Path, BEAT, curve, smooth, clamp, newFrame, dot } from './path.js';
import { LEVEL } from './level1.js';
import { World } from './world.js';
import { Outside } from './outside.js';
import { Robot } from './robot.js';
import { Things, layout, LANE } from './things.js';
import { Sparks, Trail, Title, motes } from './fx.js';
import { Sound } from './sound.js';
import { setLook, tint } from './look.js';

const $ = id => document.getElementById(id), body = document.body, KEY = 'jumpanddash_v1';
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const calm = () => read('gamebox_settings')?.calm || matchMedia('(prefers-reduced-motion: reduce)').matches;
const JUMP_T = .62, JUMP_H = 2.3, G = 8 * JUMP_H / JUMP_T ** 2, V0 = 4 * JUMP_H / JUMP_T, ROLL_T = .62;
const HINTS = { lane: 'Zur Seite wischen', jump: 'Nach oben wischen', roll: 'Nach unten wischen' };
const A3 = (o, v) => o.set(v[0], v[1], v[2]);

class Game {
  constructor() {
    this.save = { v: 1, done: 0, best: 0, total: 0, stars: 0, runs: 0, falls: 0, seen: {}, sound: true, ...read(KEY) };
    this.canvas = $('view'); this.r = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.r.info.autoReset = false; // Farben und Tonwerte macht die Nachbearbeitung
    this.post = new Post(this.r); this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = true; this.cam = new THREE.PerspectiveCamera(70, 1, .15, 7000);
    this.sound = new Sound(); this.sound.on = this.save.sound; this.f = newFrame(); this.f2 = newFrame(); this.f3 = newFrame(); this.time = 0; this.q = 1; this.slow = 1; this.frames = [];
    this.v = { p: new THREE.Vector3(), l: new THREE.Vector3(), u: new THREE.Vector3(0, 1, 0), a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3() };
    this.ui(); this.resize(); addEventListener('resize', () => this.resize());
    this.boot().catch(e => { console.error(e); $('load').querySelector('p').textContent = 'Das Spiel konnte nicht starten. Dein Browser braucht WebGL 2.'; });
  }
  async boot() {
    const bar = $('load').querySelector('i'), show = v => { bar.style.transform = `scaleX(${v})`; }, rest = () => new Promise(r => setTimeout(r)); let last = performance.now();
    const run = async (gen, a, b) => { for (const v of gen) { if (performance.now() - last > 60) { show(a + (b - a) * v); await rest(); last = performance.now(); } } };
    await rest(); makeTextures(this.r); show(.08); await rest();
    this.level = LEVEL; this.path = new Path(LEVEL); this.data = layout(LEVEL, this.path);
    this.world = new World(this.scene, this.path); await run(this.world.build(), .1, .75); this.world.makeDoors();
    const at = this.gate = this.world.at(this.world.gateH, 0, 0); this.gateF = this.path.hall(this.world.gateH, newFrame());
    this.outside = new Outside(this.scene); await run(this.outside.build(at), .75, .95);
    this.things = new Things(this.scene, this.path, this.data); this.robot = new Robot(); this.scene.add(this.robot.root); this.sparks = new Sparks(this.scene); this.trail = new Trail(this.scene); motes(this.scene);
    this.title = new Title(this.scene); this.titleS = -36; this.things.place(this.titleS, 0, 0, this.title.group.matrix); this.title.group.matrixWorldNeedsUpdate = true;
    // Rücksetzpunkte: nahe an jedem 16. Schlag, aber nie kurz vor einem Hindernis
    this.points = []; for (let b = 0; b < LEVEL.beats - 8; b += LEVEL.checkpointEvery) { let q = b; while (q > 0 && LEVEL.rows.some(([x]) => x > q - .5 && x < q + 1.9)) q -= .5; this.points.push(q); }
    this.warm(); show(1); await document.fonts?.ready;
    this.save.done ? this.toMenu(true) : this.reset(true);
    this.last = performance.now(); this.r.setAnimationLoop(t => this.frame(t));
  }
  warm() { // alle Shader vorab übersetzen, damit es später nicht ruckelt
    const seen = []; this.scene.traverse(o => { if (o.isMesh) { seen.push([o, o.visible, o.frustumCulled]); } }); this.outside.show(true, 99); this.r.compile(this.scene, this.cam); this.outside.show(false, 0); seen.forEach(([o, v]) => { o.visible = v; });
  }

  // ── Größe und Leistung ──────────────────────────────────────────────────────
  resize() {
    const w = innerWidth, h = innerHeight; if (!w || !h) return; const dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(1.9e6 / (w * h))) * [1, .82, .66, .52][this.level_ ?? 0];
    this.r.setPixelRatio(dpr); this.r.setSize(w, h, false); this.post.size(Math.round(w * dpr), Math.round(h * dpr), (this.level_ ?? 0) < 2 ? 4 : 0);
    this.asp = w / h; this.cam.aspect = this.asp;
  }
  pace(ms) { // zu langsam: Auflösung stufenweise senken
    if (ms > 100 || document.hidden) return; this.frames.push(ms); if (this.frames.length < 50) return; const avg = this.frames.sort((a, b) => a - b)[25]; this.frames = [];
    if (avg > 20.5 && (this.level_ ?? 0) < 3) { this.level_ = (this.level_ ?? 0) + 1; if (this.level_ === 3) { delete this.post.out.defines.BLUR; this.post.out.needsUpdate = true; } this.resize(); }
  }

  // ── Zustände ────────────────────────────────────────────────────────────────
  screen(n) { this.state = n; body.dataset.screen = n; }
  reset(wait) {
    Object.assign(this, { t: this.path.t0 - 4.6, lane: 1, x: 0, y: 0, vy: 0, rollT: 0, next: null, falls: 0, got: 0, flips: 0, flip: 0, dead: 0, cp: 0, shake: 0, glitch: 0, slow: 1, safe: 0, side: 0, out: null, hold: wait, waited: 0, doorsDone: false, creditDone: false, booted: false, zone: 0 });
    this.data.nuts.forEach(n => { n.got = 0; }); this.data.obstacles.forEach(o => { o.gone = false; o.done = false; }); this.title.reset(); this.sparks.clear(); this.trail.reset(); this.sound.step = null;
    $('nuts').textContent = 0; $('credit').className = ''; this.screen('title'); this.post.u.dark.value = 0;
  }
  start() { if (this.state !== 'title' || !this.hold) return; this.hold = false; this.sound.unlock(); this.sound.sfx('tap'); body.dataset.screen = 'intro'; }
  toMenu(cold) {
    if (cold) { this.reset(false); this.t = this.path.t1 + 30; this.title.group.visible = false; }
    this.screen('menu'); this.labels();
  }
  labels() {
    const s = this.save, n = this.data.nuts.length; $('go-label').textContent = s.done ? 'Nochmal' : 'Spielen'; $('go-info').textContent = s.done ? `${s.best} von ${n} Muttern` : this.level.name;
    for (const b of [$('btn-sound'), $('p-sound')]) { b.textContent = s.sound ? 'Ton an' : 'Ton aus'; b.setAttribute('aria-pressed', s.sound); }
  }
  // Übergang mit Rolltor, nur aus dem Menü heraus
  wipe(fn) { if (this.wiping) return; this.wiping = { a: 0, fn }; this.sound.sfx('portal'); }
  store() { try { localStorage.setItem(KEY, JSON.stringify(this.save)); } catch { /* privater Modus: dann eben ohne Speichern */ } }

  ui() {
    let from = null, fired = null; const act = d => this.input(d);
    const down = e => { this.sound.unlock(); if (e.target.closest?.('button')) return; from = [e.clientX, e.clientY]; fired = null; };
    const move = e => { if (!from) return; const dx = e.clientX - from[0], dy = e.clientY - from[1], ax = Math.abs(dx), ay = Math.abs(dy), d = ax > ay ? dx > 0 ? 'right' : 'left' : dy > 0 ? 'down' : 'up'; if (Math.max(ax, ay) < (fired === d ? 110 : 22)) return; if (fired === d && (d === 'up' || d === 'down')) { from = [e.clientX, e.clientY]; return; } from = [e.clientX, e.clientY]; fired = d; act(d); };
    const up = () => { from = null; };
    addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
    const K = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'up', w: 'up', ' ': 'up', ArrowDown: 'down', s: 'down' };
    addEventListener('keydown', e => { if (e.repeat) return; if (e.key === 'Escape' || e.key === 'p') return $('pause').hidden ? this.pause() : this.resume(); const d = K[e.key]; if (!d || !$('pause').hidden || this.state === 'menu') return; if (e.target.closest?.('button') && e.key === ' ' && this.state !== 'play') return; this.sound.unlock(); e.preventDefault(); this.state === 'title' ? this.start() : act(d); });
    const on = (id, fn) => $(id).addEventListener('click', e => { e.currentTarget.blur(); this.sound.unlock(); fn(); });
    on('tap', () => this.start()); on('btn-pause', () => this.pause()); on('p-go', () => this.resume()); on('p-again', () => { this.resume(); this.wipe(() => { this.title.group.visible = true; this.reset(false); body.dataset.screen = 'intro'; }); }); on('p-menu', () => { this.resume(); this.wipe(() => this.toMenu(true)); });
    on('go', () => { this.sound.sfx('tap'); this.wipe(() => { this.title.group.visible = true; this.reset(false); body.dataset.screen = 'intro'; }); });
    const snd = () => { this.save.sound = !this.save.sound; this.sound.setOn(this.save.sound); this.store(); this.labels(); }; on('btn-sound', snd); on('p-sound', snd);
    addEventListener('message', e => { if (e.source === parent && e.data?.gamebox === 'pause') this.pause(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.pause(); this.sound.hold(true); } else if ($('pause').hidden) this.sound.hold(false); this.last = performance.now(); });
    $('credit').innerHTML = [...'@wolfikuproduction'].map((c, i) => `<span style="--i:${i}">${c}</span>`).join('');
  }
  pause() { if (!['play', 'title'].includes(this.state) || this.hold || !$('pause').hidden || this.t > this.path.end - 2) return; $('pause').hidden = false; this.sound.hold(true); this.labels(); }
  resume() { $('pause').hidden = true; this.sound.hold(false); this.last = performance.now(); }

  // ── Steuerung ───────────────────────────────────────────────────────────────
  input(d) {
    if (this.state === 'title') { this.start(); return; } if (this.state !== 'play' || this.dead || this.t < -.6 || this.t > this.path.B2T(this.level.gate - 2)) return;
    if (d === 'left' || d === 'right') { const l = clamp(this.lane + (d === 'left' ? -1 : 1), 0, 2); if (l !== this.lane) { this.lane = l; this.sound.sfx('lane'); } }
    else if (d === 'up') { if (this.y > .55) this.next = ['up', .16]; else this.jump(); }
    else if (this.y > .05) { this.vy = -30; this.next = ['down', .4]; } else this.roll();
  }
  jump() { this.vy = V0; this.y = Math.max(this.y, .01); this.rollT = 0; this.flip = ++this.flips % 2 === 0 ? 1e-4 : 0; this.sound.sfx('jump'); this.puff(6, 5); }
  roll() { this.rollT = ROLL_T; this.sound.sfx('roll'); this.puff(8, 6); }

  // ── Ein Bild ────────────────────────────────────────────────────────────────
  frame(now) {
    const ms = now - this.last; this.last = now; let dt = Math.min(.05, ms / 1000); this.pace(ms);
    if (!$('pause').hidden) return; this.time += dt; const steps = Math.ceil(dt / .0125); for (let i = 0; i < steps; i++) this.step(dt / steps); this.draw(dt);
  }
  step(dt) {
    const P = this.path;
    if (this.hold) { this.waited += dt; if (this.waited > 7) this.hold = false, body.dataset.screen = 'intro'; else return; }
    if (this.dead) { this.dead += dt; this.glitch = Math.max(this.glitch, smooth((this.dead - .45) / .3)); if (this.dead > .8) this.respawn(); return; }
    this.slow += (this.want(dt) - this.slow) * (1 - Math.exp(-22 * dt)); const d = dt * this.slow, t0 = this.t; this.t += d; const beat = this.t / BEAT, s = this.s = P.S(this.t);
    if (this.state === 'title' && this.t > -.9) { this.screen('play'); }
    if (!this.booted && this.t > P.t0 - 1.25) { this.booted = true; this.sound.sfx('boot'); }
    if (!this.title.hit && s > this.titleS - 1 && this.t < 5) { this.title.smash(P.v0 * .6); this.sound.sfx('title'); this.shake = 1; for (let i = 0; i < 46; i++) this.burstAt(s + 1, (Math.random() - .5) * 6, Math.random() * 5, i % 2 ? [6, 2.2, .5] : [4, 3.6, 3], 13, .6); }
    this.title.update(d);
    // Bewegung
    const tx = (this.lane - 1) * LANE, px = this.x; this.x += (tx - this.x) * (1 - Math.exp(-19 * d)); this.side += ((this.x - px) / Math.max(d, 1e-5) / 16 - this.side) * (1 - Math.exp(-20 * d));
    if (this.y > 0 || this.vy > 0) { this.vy -= G * d; this.y += this.vy * d; if (this.y <= 0) { this.y = this.vy = this.flip = 0; this.sound.sfx('land'); this.puff(7, 4); if (this.next) { const n = this.next[0]; this.next = null; n === 'up' ? this.jump() : this.roll(); } } }
    if (this.next && (this.next[1] -= d) < 0) this.next = null; if (this.flip) this.flip = Math.min(1, this.flip + d / (JUMP_T * .92)); if (this.flip >= 1) this.flip = 0; this.rollT = Math.max(0, this.rollT - d); this.safe = Math.max(0, this.safe - d);
    if (this.t > 0 && this.t < P.end) { this.hit(s); while (this.cp < this.points.length - 1 && beat >= this.points[this.cp + 1]) this.cp++; }
    // Tore zwischen den Hallen
    const z = Math.min(7, Math.floor(beat / 32)); if (z > this.zone && beat > 0) { this.zone = z; this.sound.sfx('portal'); this.kick = 1; }
    if (!this.doorsDone && beat > this.level.gate - 17) { this.doorsDone = true; this.sound.sfx('gate'); }
    if (this.t > P.end && this.state === 'play') this.finish();
    if (this.state === 'outro') { const o = this.t - P.end, c = $('credit'); if (o > 5 && !c.className) c.className = 'on'; if (o > 10.2 && c.className === 'on') { c.className = 'on off'; } if (o > 10.6) this.toMenu(false); }
  }
  // Tempo der Level-Uhr. Beim allerersten Hindernis jeder Art wartet das Spiel, bis man richtig gewischt hat
  want() {
    const h = $('hint'); let need = null;
    if (this.state === 'play' && !this.save.done) for (const o of this.rowsAhead ??= this.data.rows) {
      const t = this.path.B2T(o.beat) - this.t; if (t < 0 || t > .62) continue; const c = o.code[this.lane];
      if ((c === 'x' || c === 's') && !this.save.seen.lane) need = ['lane', this.lane === 0 ? 'right' : this.lane === 2 ? 'left' : o.line < this.lane ? 'left' : 'right'];
      else if ((c === 'j' || c === 'c') && !this.save.seen.jump && t < .34) need = this.y > .2 ? null : ['jump', 'up']; else if ((c === 'r' || c === 'd') && !this.save.seen.roll && t < .3) need = this.rollT > .2 ? null : ['roll', 'down']; break;
    }
    if (need) { if (this.need !== need[0]) { this.need = need[0]; h.dataset.dir = need[1]; h.querySelector('span').textContent = HINTS[need[0]]; h.classList.add('on'); } return .012; }
    if (this.need) { this.save.seen[this.need] = 1; this.need = null; h.classList.remove('on'); } return 1;
  }
  hit(s) {
    const x = this.x, y = this.y, rolling = this.rollT > 0;
    for (const o of this.data.obstacles) {
      const d = o.s - s; if (d > 1.1 || d < -.9 || o.gone) continue; if (!o.wide && Math.abs(x - o.x) > (o.act === 'dodge' ? 1.15 : 1)) continue; let bad = false;
      if (o.smash && rolling && y < .6) { o.gone = true; this.gain(5); this.sound.sfx('smash'); this.shake = .5; for (let i = 0; i < 22; i++) this.burstAt(o.s, o.x, .5, i % 2 ? [6, 1, .8] : [4, 3, 1.4], 11, .5); continue; }
      if (o.act === 'jump') bad = y < .6; else if (o.act === 'roll') bad = !rolling || y > .7; else bad = o.lane === this.lane || Math.abs(x - o.x) < .7;
      if (bad && !this.safe) return this.die();
    }
    for (const n of this.data.nuts) { if (n.got) continue; const d = n.s - s; if (d > 1.6 || d < -1.4) continue; if (Math.abs(n.x - x) < 1.1 && Math.abs(n.y - (y + (rolling ? .5 : .8))) < 1.35) { n.got = 1; this.gain(1); this.sound.sfx('nut'); for (let i = 0; i < 4; i++) this.burstAt(n.s, n.x, n.y, [5, 3, .7], 5, .3); } }
  }
  gain(n) { this.got += n; const e = $('nuts'), c = $('count'); e.textContent = this.got; c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); }
  die() {
    this.dead = 1e-4; this.falls++; this.save.falls++; this.shake = 1.6; this.sound.sfx('crash'); this.sound.step = null; navigator.vibrate?.(60); for (let i = 0; i < 60; i++) this.burstAt(this.s, this.x, .9 + this.y, i % 3 ? [7, 2.4, .5] : [3, 4, 5], 16, .8);
  }
  respawn() { // der einzige Schnitt im Spiel
    this.dead = 0; this.t = this.points[this.cp] * BEAT; this.s = this.path.S(this.t); this.lane = 1; this.x = this.y = this.vy = this.rollT = this.side = this.flip = 0; this.next = null; this.safe = .5; this.shake = 0; this.trail.reset(); this.sparks.clear();
    const b = this.t / BEAT; this.lane = this.data.rows.find(r => r.beat > b)?.line ?? 1; this.x = (this.lane - 1) * LANE; for (const o of this.data.obstacles) if (o.beat > b) o.gone = false; this.zone = Math.min(7, Math.floor(b / 32)); if (b < this.level.gate - 17) this.doorsDone = false; this.lookP = null;
  }
  finish() {
    this.screen('outro'); const s = this.save, n = this.data.nuts.length; s.runs++; s.total += this.got; s.best = Math.max(s.best, Math.min(n, this.data.nuts.filter(q => q.got).length)); s.fewest = Math.min(s.fewest ?? 99, this.falls); s.done = 1; this.store(); this.sound.sfx('star');
  }

  // ── Zeichnen ────────────────────────────────────────────────────────────────
  burstAt(s, x, y, col, speed, life) { const { p, t, u, r } = this.path.at(s, this.f3), a = Math.random() * 6.283, b = Math.random() * speed, c = (Math.random() * .9 + .1) * speed, v = this.path.level ? 20 * (this.dead ? 0 : 1) : 0; this.sparks.add([0, 1, 2].map(i => p[i] + r[i] * x + u[i] * (y + .1)), [0, 1, 2].map(i => r[i] * Math.cos(a) * b + u[i] * c + t[i] * (Math.sin(a) * b + v)), col, .05 + Math.random() * .09, life * (.5 + Math.random() * .7), .028, u.map(q => q * -26)); }
  puff(n, sp) { if (this.s === undefined) return; for (let i = 0; i < n; i++) { const { p, t, u, r } = this.path.at(this.s, this.f3), a = Math.random() * 6.283; this.sparks.add([0, 1, 2].map(k => p[k] + r[k] * (this.x + Math.cos(a) * .3) + u[k] * .12), [0, 1, 2].map(k => r[k] * Math.cos(a) * sp + u[k] * (1 + Math.random() * 2.5) + t[k] * (14 + Math.sin(a) * sp)), [1.4, 1.1, .8], .16, .34, .012, u.map(q => q * -6), .55); } }
  flare = (p, up) => { for (let i = 0; i < (up ? 5 : 16); i++) { const a = Math.random() * 6.283, v = up ? 5 : 15, u = up || 0; this.sparks.add(p, [Math.cos(a) * v * Math.random(), 3 + u * 2 + Math.random() * v, Math.sin(a) * v * Math.random()], [8, 2.8, .5], .07 + Math.random() * .1, .5 + Math.random() * .6, .035, [0, -24, 0]); } };

  draw(dt) {
    const P = this.path, W = this.world, t = this.t, beat = t / BEAT, s = this.s = P.S(t), h = P.hOf(s), still = calm(), end = t - P.end, menu = this.state === 'menu';
    U.uTime.value = this.time; U.uBeat.value = ((beat % 64) + 64) % 64; U.uHeroS.value = s;
    // Roboter
    const run = clamp(t < 0 ? (t - P.t0) / 1.1 : (P.t1 - t) / .7), R = this.robot, wave = smooth((t - P.t1 - .25) / .4), on = clamp((t - (P.t0 - 1.3)) / .25);
    this.things.place(s, this.x, 0, R.root.matrix); if (this.dead) { const d = this.dead, a = this.v.a; R.root.matrix.multiply(this.tmp ??= new THREE.Matrix4()).multiply(new THREE.Matrix4().makeTranslation(0, d * 9 - d * d * 13, d * 7)); R.root.matrix.multiply(new THREE.Matrix4().makeRotationX(d * 7)); void a; }
    if (menu || end > 0) this.x *= Math.exp(-3 * dt); R.root.matrixWorldNeedsUpdate = true;
    R.update(dt * Math.max(.15, this.slow), { run, y: this.y, vy: this.vy, rolling: this.rollT > 0, phase: beat * 1.0, time: this.time, side: this.side, flip: this.flip, wave, happy: end > 0, on, shadow: this.dead ? 0 : 1 });
    const F = P.at(s, this.f); const hero = [0, 1, 2].map(i => F.p[i] + F.r[i] * this.x + F.u[i] * (this.y + .9));
    this.rig(dt, s, beat, F, hero, still);
    // Tore des Werks
    const open = smooth((beat - (this.level.gate - 16)) / 9); for (const m of W.doors) { m.matrix.copy(this.gate).multiply(new THREE.Matrix4().makeTranslation(m.s * open * 10.6, 0, 2.6)); m.matrixWorldNeedsUpdate = true; m.visible = beat > 215; }
    // Lichtstimmung: Halle, Übergang, draußen
    const g = this.gateF, cam = this.cam.position, away = dot([cam.x - g.p[0], cam.y - g.p[1], cam.z - g.p[2]], g.t), outer = clamp((away + 4) / 46), camH = this.camH ?? h, z = W.zoneAt(h), zf = this.level.zones;
    const near = z < 7 ? clamp((h - W.hz[z + 1] + 16) / 16) * .5 : 0, back = z ? .5 + clamp((h - W.hz[z]) / 18) * .5 : 1, hf = P.hall(Math.min(h, W.gateH), this.f2), rot = Math.atan2(hf.t[0], -hf.t[2]);
    if (outer > 0 && beat > 220) setLook('tor', 'draussen', outer, rot, this.outside.sunW); else if (back < 1) setLook(zf[z - 1], zf[z], back, rot); else if (near) setLook(zf[z], zf[z + 1], near, rot); else setLook(zf[z], zf[z], 0, rot);
    const showOut = beat > this.level.gate - 17, far = away > 60; this.outside.show(showOut, away); W.update(h, this.time, beat, camH, !far, this.flare); if (far) for (const c of W.chunks) if (c.s0 === undefined && c.b > W.gateH - 125) c.mesh.visible = true; this.things.update(s, this.time, beat, t < P.end + 1);
    this.title.group.visible = t < 9;
    // Spur, Funken, Uniformen relativ zur Kamera
    const spd = clamp((P.S(t + .01) - P.S(t - .01)) / .02 / 46), pow = run * (this.dead ? 0 : 1) * spd; if (t > P.t0) this.trail.update([0, 1, 2].map(i => F.p[i] + F.r[i] * this.x + F.u[i] * (this.y + (this.rollT > 0 ? .5 : .95)) - F.t[i] * .45), F.r, this.rollT > 0 ? .34 : .17, pow * .95, .55);
    M.trail.uniforms.uTrail.value.set(4.2, 1.5, .35); if (this.rollT > 0 && !this.dead && Math.random() < .7) this.burstAt(s, this.x, .05, [6, 2.6, .6], 5, .25);
    this.sparks.update(dt * Math.max(.05, this.slow)); U.uHero.value.set(hero[0] - cam.x, hero[1] - cam.y, hero[2] - cam.z); A3(U.uVel.value, F.t).multiplyScalar(this.dead ? 0 : spd * 46 * this.slow);
    // Nachbearbeitung
    const u = this.post.u, v = this.v.a.set(...P.at(s + 34, this.f3).p).project(this.cam); u.mid.value.lerp(this.v.b.set(v.z < 1 ? clamp(v.x * .5 + .5, .2, .8) : .5, v.z < 1 ? clamp(v.y * .5 + .5, .25, .8) : .5, 0), .12);
    this.kick = (this.kick ?? 0) * Math.exp(-3.2 * dt); if (!this.dead) this.glitch *= Math.exp(-9 * dt); u.speed.value = still ? 0 : (pow * (end > 0 ? 0 : 1) * (.55 + .45 * smooth((spd - .6) / .4)) + this.kick * .7) * this.slow; u.flash.value = still ? 0 : this.kick * .1; u.glitch.value = still ? 0 : this.glitch; u.dark.value = still ? this.glitch : 0; u.t.value = this.time % 100; u.tint.value.copy(tint); u.bloom.value = .5; this.r.setClearColor(this.back_ ??= new THREE.Color()); this.back_.setRGB(...U.uFogB.value.toArray()); this.r.setClearColor(this.back_, 1);
    if (this.wiping) { const w = this.wiping; w.a += dt / .55; if (w.a >= 1 && w.fn) { w.fn(); w.fn = null; } u.wipe.value = w.a < 1 ? smooth(w.a) : Math.max(1e-4, smooth(2.25 - w.a)); if (w.a >= 2.25) { this.wiping = null; u.wipe.value = 0; } }
    // Ton und Anzeige
    if (menu || end > 8) this.sound.menu(dt); else if (!this.dead && !this.hold) this.sound.play(beat, this.slow); if (this.state === 'play') $('bar').firstElementChild.style.transform = `scaleX(${clamp(t / P.end)})`;
    this.r.info.reset(); this.post.render(this.scene, this.cam);
  }

  // ── Kamera ──────────────────────────────────────────────────────────────────
  key(b) { const K = this.level.camera; if (b <= K[0][0]) return K[0]; for (let i = 1; i < K.length; i++) if (b < K[i][0]) { const f = smooth((b - K[i - 1][0]) / (K[i][0] - K[i - 1][0])); return K[i].map((v, j) => K[i - 1][j] + (v - K[i - 1][j]) * f); } return K.at(-1); }
  rig(dt, s, beat, F, hero, still) {
    const P = this.path, V = this.v, [, dist, high, yawD, look, focus, wide, roll, up, ty = 1.25] = this.key(beat), yaw = yawD * Math.PI / 180, tall = this.asp < 1, C = this.f2;
    const cs = s - dist * Math.cos(yaw), side = dist * Math.sin(yaw), k = 1 - focus; P.at(cs, C); this.camH = P.hOf(cs); const cx = this.x * (tall ? .78 : .55) * k + side;
    for (let i = 0; i < 3; i++) V.p.setComponent(i, C.p[i] + C.r[i] * cx + C.u[i] * (high + this.y * .22 * k)); A3(V.u, C.u);
    const L = P.at(s + look, this.f3), lx = this.x * (tall ? .62 : .42) * k + this.x * focus; for (let i = 0; i < 3; i++) V.l.setComponent(i, L.p[i] + L.r[i] * lx + L.u[i] * (ty + this.y * .3));
    // Vom Seitenblick: "oben" zwischen Kamera- und Roboterplatz mitteln, damit nichts kippt
    if (focus > 0) V.u.lerp(V.c.set(F.u[0], F.u[1], F.u[2]), focus * .5).normalize(); if (up) V.u.lerp(V.c.set(0, 1, 0), up).normalize();
    let fov = clamp(2 * Math.atan(Math.tan(.405) / this.asp) * 57.3, 57, 86) + wide * (tall ? .62 : 1) + (still ? 0 : (this.kick || 0) * 9);
    // Schluss: weg vom Roboter, aus dem Tor hinaus und hoch über die Klippe
    const o = this.t - (P.end - 1.2); if (o > 0) {
      const w = smooth(o / 3.2), T = this.menuT = o, tallK = tall ? 1 : .82, pts = [[0, [2, 5, 96], [0, 2, 60]], [3.2, [4, 7, 142], [0, 3, 90]], [6.5, [34, 30, 205], [0, 14, 20]], [11, [74, 74, 330 * tallK], [-4, 34, -70]], [17, [56, 96, 470 * tallK], [-6, tall ? 62 : 48, -120]]], at = j => { const n = clamp(T, 0, 17); let i = 1; while (i < pts.length - 1 && n > pts[i][0]) i++; const p0 = pts[Math.max(0, i - 2)], p1 = pts[i - 1], p2 = pts[i], p3 = pts[Math.min(pts.length - 1, i + 1)], u = clamp((n - p1[0]) / (p2[0] - p1[0])), h = p2[0] - p1[0]; return [0, 1, 2].map(q => { const m1 = p0 === p1 ? 0 : (p2[j][q] - p0[j][q]) / (p2[0] - p0[0]) * h, m2 = p3 === p2 ? 0 : (p3[j][q] - p1[j][q]) / (p3[0] - p1[0]) * h, a = p1[j][q], b = p2[j][q]; return (2 * u ** 3 - 3 * u * u + 1) * a + (u ** 3 - 2 * u * u + u) * m1 + (3 * u * u - 2 * u ** 3) * b + (u ** 3 - u * u) * m2; }); };
      const a = at(1), b = at(2), idle = smooth((T - 12) / 6), sw = still ? 0 : idle; a[0] += Math.sin((T - 12) * .07) * 74 * sw; a[1] += Math.sin((T - 12) * .11) * 9 * sw;
      const put = (v, q) => v.set(q[0], q[1], -q[2]).applyMatrix4(this.gate); put(V.a, a); put(V.b, b); const wl = smooth((o - 1.5) / 5.5); V.b.lerp(V.c.set(hero[0], hero[1] + .4, hero[2]), 1 - wl); V.p.lerp(V.a, w); V.l.lerp(V.b, w); V.u.lerp(V.c.set(0, 1, 0), w).normalize(); fov += (clamp(2 * Math.atan(Math.tan(.36) / this.asp) * 57.3, 44, 78) - fov) * w; this.camH = Math.max(this.camH, this.world.gateH);
    }
    this.shake *= Math.exp(-5.5 * dt); const q = still ? 0 : this.shake * .22; if (q > .001) { V.p.x += Math.sin(this.time * 91) * q; V.p.y += Math.sin(this.time * 77 + 1) * q; V.l.x += Math.sin(this.time * 83 + 2) * q; }
    this.cam.position.copy(V.p); this.cam.up.copy(V.u); this.cam.lookAt(V.l); if (roll || this.side) this.cam.rotateZ((roll * .0175) - this.side * .035 * k); this.cam.fov = fov; this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
  }
}
Path.prototype.B2T = b => b * BEAT;
export const game = window.JumpDash = new Game();
