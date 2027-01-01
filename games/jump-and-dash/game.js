// ── Jump and Roll ───────────────────────────────────────────────────────────────
// Ablauf ohne Schnitt: dunkle Halle, Schriftzug → Kamera taucht durch das O → Roboter erwacht, das Licht geht an, er bricht
// durch die Schrift → Tutorial im Werk → hinaus auf die Straße, er rennt davon → Schriftzug schlägt ein → Hauptmenü.
// Vom Hauptmenü führt das Rolltor zur Weltkarte (karte.js) und von dort in die Level.
// Nur wer einen Fehler macht, sieht einen Schnitt.
import { THREE, U, M, makeTextures, Post } from './gl.js';
import { Path, BEAT, curve, smooth, clamp, newFrame, dot } from './path.js';
import { LEVEL } from './level1.js';
import { LEVEL2, TOP } from './level2.js';
import { LEVEL3 } from './level3.js';
import { Bridge, Traffic } from './bruecke.js';
import { Dam, Treibgut } from './staudamm.js';
import { LEVEL4 } from './level4.js';
import { City, Verkehr } from './stadt.js';
import { LEVEL5 } from './level5.js';
import { Park, Rummel } from './park.js';
import { LEVEL6, LEVEL6B } from './level6.js';
import { Hafen, Hafenverkehr } from './hafen.js';
import { LEVEL7 } from './level7.js';
import { Flughafen, Flughafenverkehr } from './flughafen.js';
import { LEVEL8 } from './level8.js';
import { Schnee, Schneeverkehr } from './schneewelt.js';
import { LEVEL9 } from './level9.js';
import { LEVEL10 } from './level10.js';
import { LEVEL12 } from './level12.js';
import { Gletscherbahn, Bahnverkehr } from './bahnwelt.js';
import { LEVEL13 } from './level13.js';
import { Quellen, Quellverkehr } from './quellwelt.js';
import { Eisfall, Fallverkehr } from './fallwelt.js';
import { Hoehle, Hoehlenverkehr } from './hoehlwelt.js';
import { bau as bauPinball } from './flipperspiel.js';
import { imFilm, KURZ } from './level11.js';
import { World } from './world.js';
import { Outside } from './outside.js';
import { Robot } from './robot.js';
import { Things, layout, advance, flightY, LANE } from './things.js';
import { Sparks, Trail, Title, motes } from './fx.js';
import { Sound } from './sound.js';
import { setLook, tint } from './look.js';
import { WorldMap } from './karte.js';
import { PLACES } from './orte.js';
import { Eiskarte, ORTE2 } from './karte2.js';
import { Kasinokarte, ORTE3 } from './karte3.js';
import { Stage, spline, TITLE_S, WAIT } from './stage.js';

const $ = id => document.getElementById(id), body = document.body, KEY = 'jumpanddash_v1';
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const FINGER = navigator.maxTouchPoints > 0; // Handy oder Tablet: sparsamer mit Grafikspeicher
const calm = () => read('gamebox_settings')?.calm || matchMedia('(prefers-reduced-motion: reduce)').matches;
const JUMP_T = .62, JUMP_H = 2.3, G = 8 * JUMP_H / JUMP_T ** 2, V0 = 4 * JUMP_H / JUMP_T, ROLL_T = .62;
const HINTS = { lane: 'Zur Seite wischen', jump: 'Nach oben wischen', roll: 'Nach unten wischen' };
// Kamerafahrt am Anfang: [Sekunde, Ort, Blick, Öffnung]. x = rechts, y = oben, z = Weg entlang der Bahn
const O = [.765, .79], S0 = -LEVEL.runUp, T1 = TITLE_S, INTRO = [
  [0, [0, 1.15, T1 + 10.4], [0, 3, T1], 0], [.5, [.35, .95, T1 + 6.2], [.6, 1.3, T1], 4], [.92, [O[0], O[1], T1 + 1], [.4, .95, T1 - 9], 16], [1.08, [O[0], O[1], T1 - 1.2], [.2, 1.05, S0], 16],
  [1.62, [.42, 1.12, S0 + 3.1], [0, 1.18, S0], -8], [1.95, [1.0, 1.2, S0 + 2.5], [0, 1.2, S0], -10], [2.35, [2.7, 1.1, S0 + .5], [0, 1, S0 + .4], 0], [2.75, [2.3, 1.0, S0 - 2.6], [0, 1.1, S0 + 3], 8], [3.2, [1.3, 1.15, S0 - 3.2], [0, 1.2, S0 + 9], 9]];
// Ende: Sekunden nach dem letzten Schlag, in denen JUMP, AND, ROLL einschlagen – genau auf den Taktschlägen
const LAND = [9, 10, 11].map(b => b * BEAT), CREDIT = [6.3, 10.3, 10.9], ROUND = 27;
const LEVELS = { bruecke: [LEVEL2, Bridge, Traffic], staudamm: [LEVEL3, Dam, Treibgut], stadt: [LEVEL4, City, Verkehr], park: [LEVEL5, Park, Rummel], hafen: [LEVEL6, Hafen, Hafenverkehr, LEVEL6B], flughafen: [LEVEL7, Flughafen, Flughafenverkehr], absturz: [LEVEL8, Schnee, Schneeverkehr], eisfall: [LEVEL9, Eisfall, Fallverkehr], kristall: [LEVEL10, Hoehle, Hoehlenverkehr], gletscher: [LEVEL12, Gletscherbahn, Bahnverkehr], quellen: [LEVEL13, Quellen, Quellverkehr] }; // Level, Kulisse, Hindernisse, Geheimweg
const A3 = (o, v) => o.set(v[0], v[1], v[2]);

class Game {
  constructor() {
    this.save = { v: 1, done: 0, best: 0, total: 0, stars: 0, runs: 0, falls: 0, seen: {}, sound: true, ...read(KEY) };
    this.level_ = 0; this.verlust = []; this.stolper = 0; this.grafik($('view'));
    this.post = new Post(this.r); this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = true; this.cam = new THREE.PerspectiveCamera(70, 1, .15, 7000);
    this.sound = new Sound(); this.sound.on = this.save.sound; this.f = newFrame(); this.f2 = newFrame(); this.f3 = newFrame(); this.time = 0; this.q = 1; this.slow = 1; this.frames = [];
    this.v = { p: new THREE.Vector3(), l: new THREE.Vector3(), u: new THREE.Vector3(0, 1, 0), a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3() };
    this.ui(); this.resize(); addEventListener('resize', () => this.resize());
    setInterval(() => this.wecker(), 1000); addEventListener('pagehide', () => { this.weg = true; this.r.setAnimationLoop(null); this.r.forceContextLoss(); }); addEventListener('pageshow', e => { if (e.persisted) { this.weg = false; this.heile(); } }); // beim Verlassen den Grafikspeicher sofort freigeben
    this.boot().catch(e => { console.error(e); window.panne('Das Spiel konnte nicht starten.', e?.message); });
  }
  async boot() {
    const bar = $('load').querySelector('i'), show = v => { bar.style.transform = `scaleX(${v})`; }, rest = () => new Promise(r => setTimeout(r)); let last = performance.now();
    const run = async (gen, a, b) => { for (const v of gen) { if (performance.now() - last > 60) { show(a + (b - a) * v); await rest(); last = performance.now(); } } };
    await rest(); makeTextures(this.r); show(.08); await rest();
    this.level = LEVEL; this.path = new Path(LEVEL); this.data = layout(LEVEL, this.path);
    this.world = new World(this.scene, this.path); await run(this.world.build(), .1, .75); this.world.makeDoors();
    const at = this.gate = this.world.at(this.world.gateH, 0, 0); this.gateF = this.path.hall(this.world.gateH, newFrame());
    this.outside = new Outside(this.scene); await run(this.outside.build(at, this.path, this.path.B(LEVEL.gate)), .75, .95);
    this.things = new Things(this.scene, this.path, this.data); this.robot = new Robot(); this.scene.add(this.robot.root); this.sparks = new Sparks(this.scene); this.trail = new Trail(this.scene); motes(this.scene);
    this.title = new Title(this.scene); this.stage = new Stage(this.scene, this.path); this.map = new WorldMap(this); this.karten = [this.map]; await run(this.map.build(), .95, 1); this.resize();
    // Rücksetzpunkte: nahe an jedem 16. Schlag, aber nie kurz vor einem Hindernis
    this.points = []; for (let b = 0; b < LEVEL.beats - 8; b += LEVEL.checkpointEvery) { let q = b; while (q > 0 && LEVEL.rows.some(([x]) => x > q - .5 && x < q + 1.9)) q -= .5; this.points.push(q); }
    this.sets = { werk: { level: this.level, path: this.path, data: this.data, world: this.world, things: this.things, points: this.points } }; this.warm(); show(1); await document.fonts?.ready;
    this.save.done ? this.toMenu(true) : this.reset(true);
    this.bereit = true; this.los();
  }
  warm() { // alle Shader vorab übersetzen, damit es später nicht ruckelt
    const seen = []; this.scene.traverse(o => { if (o.isMesh) { seen.push([o, o.visible, o.frustumCulled]); } }); this.outside.show(true, 99); this.r.compile(this.scene, this.cam); this.outside.show(false, 0); seen.forEach(([o, v]) => { o.visible = v; });
  }

  // ── Level wechseln ──────────────────────────────────────────────────────────
  get open() { return this.level.whole; } // Brücke, Staudamm und Stadt: unter freiem Himmel und ohne Rücksetzpunkte
  *make(id) { // erst bauen, wenn man das Level wirklich startet. Läuft Stück für Stück hinter dem geschlossenen Tor
    if (this.sets[id]) return; if (id === 'pinball') { this.sets[id] = yield* bauPinball(this); const w = this.sets[id].world; w.group.traverse(o => { o.seen = o.visible; o.visible = true; }); this.r.compile(this.scene, this.cam); w.group.traverse(o => { o.visible = o.seen; }); w.group.visible = this.sets[id].things.group.visible = false; return; } const [level, World, Things, neben] = LEVELS[id], path = new Path(level); yield 0; const data = layout(level, path), zweig = neben && { level: neben, path: new Path(neben) }; if (zweig) { yield 0; zweig.data = layout(neben, zweig.path); } const world = new World(this.scene, path, data, zweig); yield 0; yield* world.build(); const things = new Things(this.scene, path, data); if (zweig) things.vor(zweig.data); yield 1;
    this.sets[id] = { level, path, data, world, things, points: [0], zweig }; world.group.traverse(o => { o.seen = o.visible; o.visible = true; }); this.r.compile(this.scene, this.cam); world.group.traverse(o => { o.visible = o.seen; }); world.group.visible = things.group.visible = false;
  }
  // Geheimer Ausgang: Bis zur Gabelung sind beide Strecken genau gleich. Wer dann ganz links läuft, wechselt mitten im Lauf hinüber
  weiche(w) {
    const S = this.sets[this.level.id], Z = w ? S.zweig : S; if (!S.zweig || this.path === Z.path) { this.geheim = w; return; } const alt = this.data; this.sound.setSong(w || this.level.id); Object.assign(this, { level: Z.level, path: Z.path, data: Z.data, geheim: w }); Object.assign(this.things, { path: Z.path, data: Z.data }); if (!w) return;
    const an = Z.path.B(Z.level.fork), her = new Map(alt.nuts.map(n => [Math.round(n.s0 * 10) + '|' + n.x, n.got])); for (const n of Z.data.nuts) n.got = n.s0 < an + 6 && her.get(Math.round(n.s0 * 10) + '|' + n.x) || 0; for (const o of Z.data.obstacles) { o.gone = o.beat < Z.level.fork; o.past = o.horn = 0; } advance(Z.data, this.t); this.sound.sfx('geheim');
  }
  // Spuren, zwischen denen man gerade wechseln darf
  get rand() { const b = this.t / BEAT, q = this.level.sperre?.find(([a, e]) => b >= a + (this.geheim ? 0 : .6) && b < e); return q ? [q[2], q[3]] : [0, 2]; }
  use(id) { this.geheim = ''; this.regel = null; body.dataset.spiel = id; Object.assign(this, this.sets[id]); for (const [k, s] of Object.entries(this.sets)) s.world.group.visible = s.things.group.visible = k === id; if (id !== 'werk') { this.outside.show(false, 0); this.stage.g.visible = this.title.group.visible = false; U.uFan.value.w = 0; } this.rowsAhead = null; this.sound.setSong(id); }
  launch(id) { this.wipe(() => { this.map.close(); this.use(id); this.reset(false); }, this.make(id)); }
  get place() { return Math.max(0, [PLACES, ORTE2, ORTE3][this.welt - 1].findIndex(p => p.id === this.level.id)); }
  get welt() { return this.level.welt || 1; }
  // Die zweite Karte und die Kasino-Insel entstehen erst, wenn man sie braucht
  *atlas(w) { if (this.karten[w - 1]) return; const k = new [Eiskarte, Kasinokarte][w - 2](this); for (const v of k.build()) yield v; k.resize(innerWidth, innerHeight); this.karten[w - 1] = k; }
  karte(w, tour, at) { this.wipe(() => { if (this.state === 'map') this.map.close(); this.toMap(tour, at, w); }, this.atlas(w)); }
  wechsel(w, at = w === 1 ? this.map.nr === 3 ? 5 : 6 : 0) { const neu = w > 1 && !this.save['welt' + w]; if (neu) { this.save['welt' + w] = 1; this.store(); } this.karte(w, neu && w === 2, at); }
  get mine() { return ((this.save.levels ??= {})[this.level.id] ??= { done: 0, best: 0, far: 0, tries: 0 }); }

  // ── Größe und Leistung ──────────────────────────────────────────────────────
  resize() {
    const w = innerWidth, h = innerHeight; if (!w || !h) return; const dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt((FINGER ? 1.6e6 : 1.9e6) / (w * h))) * [1, .82, .66, .52][this.level_ ?? 0];
    this.r.setPixelRatio(dpr); this.r.setSize(w, h, false); this.post.size(Math.round(w * dpr), Math.round(h * dpr), (this.level_ ?? 0) < 2 ? FINGER ? 2 : 4 : 0);
    this.asp = w / h; this.cam.aspect = this.asp; (this.karten || (this.map ? [this.map] : [])).forEach(k => k.resize(w, h));
  }
  pace(ms) { // zu langsam: Auflösung stufenweise senken
    if (ms > 100 || document.hidden || this.wiping) return; this.frames.push(ms); if (this.frames.length < 50) return; const avg = this.frames.sort((a, b) => a - b)[25]; this.frames = [];
    if (avg > 20.5 && (this.level_ ?? 0) < 3) { this.level_ = (this.level_ ?? 0) + 1; if (this.level_ === 3) { delete this.post.out.defines.BLUR; this.post.out.needsUpdate = true; } this.resize(); }
  }

  // Nimmt das Gerät dem Spiel die Grafik weg (Speicher knapp, App gewechselt), gibt es eine neue Zeichenfläche.
  // Alles andere liegt im normalen Speicher und läuft genau dort weiter. Neu laden ist dafür nicht nötig
  grafik(canvas) {
    const o = { antialias: false, stencil: false }; try { this.r = new THREE.WebGLRenderer({ ...o, canvas, powerPreference: 'high-performance' }); } catch { const c = canvas.cloneNode(); canvas.replaceWith(c); canvas = c; this.r = new THREE.WebGLRenderer({ ...o, canvas }); }
    this.canvas = canvas; this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.r.info.autoReset = false; // Farben und Tonwerte macht die Nachbearbeitung
    canvas.addEventListener('webglcontextlost', () => { if (canvas === this.canvas) setTimeout(() => this.heile(), 60); });
  }
  heile() {
    if (document.hidden || this.weg || this.aus || !this.r.getContext().isContextLost()) return; const jetzt = performance.now(); this.verlust = this.verlust.filter(t => jetzt - t < 60000); this.verlust.push(jetzt); this.level_ = Math.min(3, this.level_ + 1); this.neu(this.verlust.length > 4);
  }
  neu(schluss) {
    const alt = this.r, c = this.canvas.cloneNode(); try { alt.setAnimationLoop(null); alt.dispose(); } catch { /* war schon weg */ }
    const klappt = () => { this.canvas.replaceWith(c); this.grafik(c); this.post.r = this.r; this.resize(); this.karten?.forEach(k => k.schatten()); if (this.state === 'map') this.map.licht(); this.gut = null; this.hell = 0; if (this.bereit) this.los(); };
    if (schluss) { // wartet auf den Knopf, dann geht es an derselben Stelle weiter
      const n = body.dataset.screen; this.aus = true; this.sound?.hold(true);
      return window.panne('Dein Gerät hat dem Spiel die Grafik weggenommen.', 'Grafikspeicher', () => { if (!this.bereit) return location.reload(); this.verlust = []; this.aus = false; try { klappt(); body.dataset.screen = n; this.sound?.hold(false); } catch { location.reload(); } });
    }
    try { klappt(); } catch (e) { console.error(e); this.neu(true); }
  }
  los() { this.last = this.puls = performance.now(); this.r.setAnimationLoop(t => this.frame(t)); }
  // Jede Sekunde: Ist die Grafik noch da, und kommen noch Bilder?
  wecker() { if (!document.hidden) this.weg = false; if (document.hidden || !this.bereit && !this.r.getContext().isContextLost()) return; if (this.r.getContext().isContextLost()) this.heile(); else if (performance.now() - this.puls > 3000) { this.r.setAnimationLoop(null); this.los(); } }
  // Zeigt das Gerät wirklich ein Bild? Kurz nach jedem Start werden fünf Bildzeilen geprüft
  wacht(dt) {
    if (this.wiping || document.hidden || !['menu', 'map', 'play'].includes(this.state) || this.post.u.dark.value > .1) { this.hell = 0; return; } if (this.gut === this.state + this.level.id && (this.state === 'play' || performance.now() - this.geprüft < 8000)) return;
    this.hell = (this.hell || 0) + dt; if (this.hell < .8) return; this.hell = 0; const gl = this.r.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, z = new Uint8Array(w * 4); let m = 0, lo = 255;
    for (let i = 1; i < 6; i++) { gl.readPixels(0, h * i / 6 | 0, w, 1, gl.RGBA, gl.UNSIGNED_BYTE, z); for (let k = 0; k < z.length; k += 4) { m = Math.max(m, z[k], z[k + 1], z[k + 2]); lo = Math.min(lo, z[k + 1]); } }
    if (m > 24 && m - lo > 14) { this.geprüft = performance.now(); this.gut = this.state + this.level.id; return; }
    this.post.ohne = (this.post.ohne || 0) + 1; if (this.post.ohne < 3) this.resize(); else if (this.post.ohne === 3) { this.level_ = 3; this.neu(); } else { this.r.setAnimationLoop(null); this.bereit = false; window.panne('Dein Gerät zeigt kein Bild.', 'Bild leer'); }
  }

  // ── Zustände ────────────────────────────────────────────────────────────────
  screen(n) { this.state = n; body.dataset.screen = n; if (n !== 'ende') $('pin-ende').hidden = true; }
  reset(wait, quick) { // quick: nach einem Fehler sofort wieder im Lauf
    this.weiche(''); if (this.open) this.mine.tries++; if (this.regel) quick = false;
    Object.assign(this, { sitz: 0, t: quick ? -1.5 : this.path.t0 - (this.open ? .4 : WAIT), o: 0, bays: 0, lit: 0, bullet: 0, launched: false, lane: 1, x: 0, y: 0, vy: 0, rollT: 0, next: null, falls: 0, got: 0, flips: 0, flip: 0, dead: 0, cp: 0, shake: 0, glitch: 0, slow: 1, safe: 0, side: 0, out: null, hold: wait, waited: 0, doorsDone: false, creditDone: false, booted: !!quick, zone: 0, ground: 0, lift: 0, coyote: 0, stand: 0, g: G, dauer: JUMP_T, stufe: 0, seite: null, fly: null, fallen: false, prev: 1 }); if (quick) this.launched = true;
    if (this.regel) { this.regel.start(); this.booted = this.launched = true; this.t = -.2; }
    this.vor = !quick && !wait && this.level.vorfilm || 0; this.data.nuts.forEach(n => { n.got = 0; }); this.data.obstacles.forEach(o => { o.gone = false; o.done = false; o.past = o.horn = 0; }); if (!this.open) { this.title.reset(); this.things.place(TITLE_S, 0, 0, this.title.group.matrix); this.title.group.matrixWorldNeedsUpdate = true; } this.sparks.clear(); this.trail.reset(); this.sound.step = null;
    $('nuts').textContent = 0; $('credit').className = ''; this.screen('title'); if (!wait) body.dataset.screen = 'intro'; this.post.u.dark.value = 0; $('fail').classList.remove('on'); $('done').hidden = true; $('best').hidden = !(this.open && this.mine.far > .02 && !this.mine.done); $('best').style.left = this.open ? this.mine.far * 100 + '%' : 0;
  }
  start() { if (this.state !== 'title' || !this.hold) return; this.hold = false; this.sound.unlock(); this.sound.sfx('tap'); body.dataset.screen = 'intro'; }
  toMenu(cold) {
    if (this.open) this.use('werk');
    if (cold) { this.reset(false); this.t = this.path.end + 9; this.o = 14; this.title.hit = false; this.placeTitle(); this.title.land(this.o, LAND); }
    this.screen('menu'); this.labels();
  }
  toMap(tour, at = 0, w = 1) { this.map = this.karten[w - 1]; this.sound.roar(0); $('done').hidden = true; this.screen('map'); this.map.open(tour, at); }
  calm() { return calm(); }
  // Der Schriftzug vom Anfang, jetzt groß über der Straße. Im Querformat links, damit rechts die Knöpfe Platz haben
  placeTitle() { const tall = this.asp < 1, m = this.title.group.matrix; this.things.place(this.camEnd + 11.6, tall ? 0 : -4.6, tall ? 7.2 : 5.2, m); m.scale(this.v.a.setScalar(tall ? 1 : .92)); this.title.group.matrixWorldNeedsUpdate = true; }
  get camEnd() { return this.path.total + 52; }
  labels() {
    const s = this.save; for (const b of [$('btn-sound'), $('p-sound')]) { b.textContent = s.sound ? 'Ton an' : 'Ton aus'; b.setAttribute('aria-pressed', s.sound); } $('p-menu').textContent = this.open ? 'Zur Karte' : 'Hauptmenü';
  }
  // Übergang mit Rolltor, nur aus Menüs heraus. Die Knöpfe verschwinden, bevor das Tor unten ist
  // gen: Arbeit, die hinter dem geschlossenen Tor erledigt wird, bevor es wieder aufgeht
  wipe(fn, gen) { if (this.wiping) return; this.wiping = { a: 0, fn, gen }; body.classList.add('zu'); this.sound.sfx('portal'); }
  shutter(dt) {
    const w = this.wiping, u = this.post.u.wipe; if (!w) return; w.a += dt / .55;
    if (w.gen && w.a >= 1) { w.a = 1; const end = performance.now() + 40; try { while (performance.now() < end) if (w.gen.next().done) { w.gen = null; break; } } catch (e) { console.error(e); this.wiping = null; window.panne('Das Level konnte nicht gebaut werden.', e?.message); return; } if (w.gen) { u.value = 1; return; } }
    if (w.a >= 1 && w.fn) { w.fn(); w.fn = null; this.sound.sfx('tor'); body.classList.remove('zu'); } u.value = w.a < 1 ? w.a ** 2.2 : Math.max(1e-4, smooth(2.35 - w.a)); if (w.a >= 2.35) { this.wiping = null; u.value = 0; }
  }
  store() { try { localStorage.setItem(KEY, JSON.stringify(this.save)); } catch { /* privater Modus: dann eben ohne Speichern */ } }

  ui() {
    let from = null, fired = null; const act = d => this.input(d);
    const down = e => { this.sound.unlock(); if (e.target.closest?.('button')) return; from = [e.clientX, e.clientY]; fired = null; };
    const move = e => { if (!from) return; const dx = e.clientX - from[0], dy = e.clientY - from[1], ax = Math.abs(dx), ay = Math.abs(dy), d = ax > ay ? dx > 0 ? 'right' : 'left' : dy > 0 ? 'down' : 'up'; if (Math.max(ax, ay) < (fired === d ? 110 : 22)) return; if (fired === d && (d === 'up' || d === 'down')) { from = [e.clientX, e.clientY]; return; } from = [e.clientX, e.clientY]; fired = d; act(d); };
    const up = () => { from = null; };
    addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('touchmove', e => { if (!e.target.closest?.('#rail')) e.preventDefault(); }, { passive: false });
    const K = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'up', w: 'up', ' ': 'up', ArrowDown: 'down', s: 'down' };
    addEventListener('keydown', e => { if (e.repeat) return; if (this.state === 'ende') { if (e.key === 'Enter' || e.key === ' ') { if (e.target.closest?.('button')) return; e.preventDefault(); this.reset(false); } return; } if (this.state === 'map') { if (e.key === 'Escape') this.map.leave(); else if (/^Arrow(Left|Right)$/.test(e.key)) { e.preventDefault(); this.map.key(K[e.key]); } return; } if (e.key === 'Escape' || e.key === 'p') return $('pause').hidden ? this.pause() : this.resume(); const d = K[e.key]; if (!d || !$('pause').hidden || this.state === 'menu') return; if (e.target.closest?.('button') && e.key === ' ' && this.state !== 'play') return; this.sound.unlock(); e.preventDefault(); this.state === 'title' ? this.start() : act(d); });
    for (const e of ['pointerup', 'touchend']) addEventListener(e, () => this.sound.unlock(), { capture: true, passive: true }); // Safari gibt den Ton erst beim Loslassen frei
    const on = (id, fn) => $(id).addEventListener('click', e => { e.currentTarget.blur(); this.sound.unlock(); fn(); });
    on('tap', () => this.start()); on('btn-pause', () => this.pause()); on('p-go', () => this.resume()); on('p-again', () => { this.resume(); this.wipe(() => this.reset(false)); }); on('p-menu', () => { this.resume(); this.open ? this.karte(this.welt, false, this.place) : this.wipe(() => this.toMenu(true)); });
    on('d-map', () => { this.sound.sfx('tap'); this.karte(this.welt, false, this.place); }); document.querySelectorAll('#welten button').forEach(b => b.addEventListener('click', () => { const w = +b.dataset.welt; if (this.state !== 'map' || this.wiping || this.map.reise || this.map.flugT || this.map.nr === w) return; this.sound.sfx('tap'); this.wechsel(w); })); on('d-again', () => { this.sound.sfx('tap'); this.wipe(() => this.reset(false)); });
    on('pe-nochmal', () => { if (this.wiping) return; this.sound.sfx('tap'); this.reset(false); }); on('pe-karte', () => { this.sound.sfx('tap'); this.karte(this.welt, false, this.place); });
    on('go', () => { this.sound.sfx('tap'); this.wipe(() => this.toMap(true)); });
    const snd = () => { this.save.sound = !this.save.sound; this.sound.setOn(this.save.sound); this.store(); this.labels(); }; on('btn-sound', snd); on('p-sound', snd);
    addEventListener('message', e => { if (e.source === parent && e.data?.gamebox === 'pause') this.pause(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.pause(); this.sound.hold(true); } else if (this.r.getContext().isContextLost()) this.heile(); if (!document.hidden && $('pause').hidden) this.sound.hold(false); this.last = performance.now(); });
    $('credit').innerHTML = [...'@wolfikuproduction'].map((c, i) => `<span style="--i:${i}">${c}</span>`).join('');
  }
  pause() { if (!['play', 'title'].includes(this.state) || this.hold || !$('pause').hidden || !this.regel && this.t > this.path.end - 2) return; $('pause').hidden = false; this.sound.hold(true); this.labels(); }
  resume() { $('pause').hidden = true; this.sound.hold(false); this.last = performance.now(); }

  // ── Steuerung ───────────────────────────────────────────────────────────────
  input(d) {
    if (this.vor > .8) { this.vor = .8; return; } if (this.state === 'title') { this.start(); return; } if (this.dead > .5 && this.open) { this.dead = Math.max(this.dead, 1.3); return; } if (this.state !== 'play' || this.dead || this.t < -.6 || this.t > this.path.B2T(this.level.gate - 2)) return;
    if (this.regel?.halt(d)) return;
    if (d === 'left' || d === 'right') { const l = clamp(this.lane + (d === 'left' ? -1 : 1), ...this.rand); if (l !== this.lane && !this.fly ? this.hinüber(l) : l !== this.lane) { this.prev = this.lane; this.lane = l; this.sound.sfx('lane'); } }
    else if (this.fly) return;
    else if (d === 'up') { const hole = this.ground < -50; if (hole ? this.coyote <= 0 : this.y - this.ground > .55 && !(this.coyote > 0 && this.vy <= 0)) this.next = ['up', .16]; else this.jump(); }
    else if (this.y - this.base > .05) { this.vy = -30; this.next = ['down', .4]; } else this.roll();
  }
  get base() { return this.ground > -50 ? this.ground : 0; }
  // Der nächste Wagen, auf den man gleich hinüberkann. lane: nur auf dieser Spur
  drüben(lane, bis = .98) { if (!this.open || this.stand < .1) return null; let n = null; for (const q of this.data.decks) { const w = q.T - this.t; if (q.ramp || w < .02 || w > bis || (lane === undefined ? Math.abs(q.lane - this.lane) > 1 : q.lane !== lane)) continue; if (!n || q.T < n.T) n = q; } return n; }
  // Zur Seite vom Dach: Ist dort gerade kein Wagen, aber gleich einer, hüpft er von selbst hinüber. Zu früh gewischt wird kurz gemerkt
  hinüber(lane) {
    if (!this.open || this.stand < .1 || this.vy > 0 || !(this.y - this.ground < .06 && this.ground > .1) && !(this.coyote > 0)) return true; const s = this.s;
    if (this.data.decks.some(q => q.lane === lane && s > q.s - .2 && s < q.s + q.len)) return true; const n = this.drüben(lane, .74); if (n) { this.jump(n); return true; }
    if (this.drüben(lane, 1.4)) { this.seite = lane; return false; } return true;
  }
  jump(n) { // Über eine Lücke zum nächsten Wagen passt sich der Bogen an: Er landet immer ein Stück hinter der Kante
    let T = JUMP_T, ziel = this.base; if (this.open && this.stand > .1) {
      const q = this.data.decks.find(q => this.s > q.s - .2 && this.s < q.s + q.len && Math.abs(this.x - q.x) < 1.3), rest = q ? q.end * BEAT - this.t : 0; if (!n && rest < JUMP_T + .03) n = this.drüben(); if (n) { T = clamp(n.T - this.t + .13, .56, 1.06); ziel = n.top; }
    }
    const H = JUMP_H * (T / JUMP_T) ** .8; this.dauer = T; this.g = 8 * H / T ** 2; this.vy = 4 * H / T + (n ? (ziel - Math.max(this.y, this.base)) / T : 0); this.seite = null; this.coyote = 0; this.y = Math.max(this.y, this.base + .01); this.rollT = 0; this.flip = ++this.flips % 2 === 0 ? 1e-4 : 0; this.sound.sfx('jump'); this.puff(6, 5); }
  roll() { this.rollT = ROLL_T; this.sound.sfx('roll'); this.puff(8, 6); }

  // ── Ein Bild ────────────────────────────────────────────────────────────────
  frame(now) { // Ein Fehler darf das Spiel nie still einfrieren: kurz weiterprobieren, dann sagen, was los ist
    this.puls = performance.now(); if (this.r.getContext().isContextLost()) return; try { this.bild(now); this.stolper = 0; } catch (e) { if (!this.stolper++) console.error(e); if (this.stolper > 40) { this.r.setAnimationLoop(null); this.bereit = false; window.panne('Das Spiel ist gestolpert.', e?.message); } }
  }
  bild(now) {
    this.sound.pflege(now);
    const ms = now - this.last; this.last = now; let dt = Math.min(.05, ms / 1000); this.pace(ms);
    if (!$('pause').hidden) return; this.time += dt; if (this.state === 'map') { this.map.frame(dt); this.wacht(dt); return; } const steps = Math.ceil(dt / .0125); for (let i = 0; i < steps; i++) this.step(dt / steps); this.draw(dt);
  }
  step(dt) {
    let P = this.path;
    if (this.hold) { this.waited += dt; if (this.waited > 9) this.hold = false, body.dataset.screen = 'intro'; else return; }
    if (this.vor > 0) { this.vor = Math.max(0, this.vor - dt); return; } // Film vor dem Lauf: die Uhr des Levels steht noch
    if (this.dead) { if (this.regel) { this.dead += dt; this.regel.nach += dt; this.glitch = this.dead < .3 ? .5 : 0; if (this.dead > 1.35 && !this.regel.vorbei) this.regel.schluss(); return; } const w = this.open ? .85 : 0; this.dead += dt; this.glitch = Math.max(this.glitch, smooth((this.dead - .45 - w) / .3)); if (this.dead > .8 + w) this.open ? this.reset(false, true) : this.respawn(); return; }
    this.slow += (this.want(dt) - this.slow) * (1 - Math.exp(-22 * dt)); let d = dt * this.slow; const t0 = this.t; if (this.geheim && this.state === 'outro') { this.halt = smooth((P.total + 104 - this.s) / 46); d *= Math.max(this.halt, .0001); } else this.halt = 1; // vorn am Bug bleibt er stehen und winkt
    this.t += d; if (this.regel) { this.regel.schritt(d); P = this.path; } const beat = this.t / BEAT, s = this.s = P.S(this.t);
    if (this.level.fork && !this.geheim && this.lane === 0 && beat >= this.level.fork && beat < this.level.fork + .6) return this.weiche('schiff');
    if (this.state === 'title' && this.t > -.9) { this.screen('play'); }
    if (!this.booted && this.t > P.t0 - 1.1) { this.booted = true; this.sound.sfx('boot'); }
    if (!this.launched && this.t > P.t0) { this.launched = true; this.sound.sfx('start'); this.shake = .55; this.kick = .5; for (let i = 0; i < 40; i++) this.burstAt(s - .4, (Math.random() - .5) * .8, .1, i % 2 ? [8, 3, .6] : [6, 4.6, 2.4], 9, .6, -7); this.puff(20, 7); }
    if (!this.open && !this.title.hit && s > TITLE_S - .9 && this.t < 5) { this.title.smash(P.v0 * .62); this.sound.sfx('title'); this.shake = 1.3; this.kick = 1; this.bullet = calm() ? 0 : .5; for (let i = 0; i < 90; i++) this.burstAt(s + 1, (Math.random() - .5) * 7, Math.random() * 5.5, i % 2 ? [8, 2.8, .6] : [6, 5, 3.6], 13, .8); }
    if (this.state !== 'outro' && this.state !== 'menu' && !this.open) this.title.update(d); if (this.open) advance(this.data, this.t);
    // Bewegung
    const tx = (this.lane - 1) * LANE, px = this.x; this.x += (tx - this.x) * (1 - Math.exp(-19 * d)); this.side += ((this.x - px) / Math.max(d, 1e-5) / 16 - this.side) * (1 - Math.exp(-20 * d));
    const vorher = this.ground, steht = this.vy === 0 && vorher > -50 && this.y <= vorher + .001; if (this.open) this.terrain(s, beat, d); const gr = this.ground;
    if (steht && !this.fly && gr > .1 && this.y > gr && this.y - gr < .25) this.y = gr; // Die Platte federt nach: er geht mit ihr mit, das ist keine neue Landung
    if (this.fly || this.dead) { /* terrain() führt den großen Sprung */ }
    else if (this.y > gr || this.vy > 0) { this.vy -= this.g * d; this.y += this.vy * d; if (this.y <= gr) { this.stufe += gr - this.y; this.y = gr; this.g = G; this.vy = this.flip = 0; this.sound.sfx(gr > 1 ? 'dach' : gr > 0 ? 'floss' : 'land'); if (gr > 1) { this.shake = Math.max(this.shake, .12); this.puff(9, 5); } this.puff(7, 4); if (this.next) { const n = this.next[0]; this.next = null; n === 'up' ? this.jump() : this.roll(); } } } else this.y = gr;
    if (this.dead) return;
    if (this.next && (this.next[1] -= d) < 0) this.next = null; if (this.flip) this.flip = Math.min(1, this.flip + d / (this.dauer * .92)); if (this.flip >= 1) this.flip = 0; this.rollT = Math.max(0, this.rollT - d); this.safe = Math.max(0, this.safe - d);
    if (this.t > 0 && this.t < P.end) { this.hit(s); while (this.cp < this.points.length - 1 && beat >= this.points[this.cp + 1]) this.cp++; }
    // Tore zwischen den Hallen
    const z = Math.min(this.level.beats / 32 - 1, Math.floor(beat / 32)); if (z > this.zone && beat > 0) { this.zone = z; if (!this.open) this.sound.sfx('portal'); this.kick = 1; }
    if (!this.open && !this.doorsDone && beat > this.level.gate - 17) { this.doorsDone = true; this.sound.sfx('gate'); }
    if (this.t > P.end && this.state === 'play' && !this.regel) this.finish();
    if (this.state === 'outro' || this.state === 'menu') {
      this.o += this.open ? dt : d; if (this.open) { const film = this.world.schluss; if (this.o > (film ? this.level.filmEnde ?? 12 : 1.6) && $('done').hidden && !this.wiping && !this.showed) { this.showed = true; $('done').hidden = false; } if (!film && this.o < 6 && Math.random() < dt * 2.6) this.firework(); return; } const o = this.o, c = $('credit');
      if (o > 1.2) { if (!this.title.placed) { this.title.placed = true; this.placeTitle(); } const hits = this.title.land(o, LAND); if (hits.length && o < 9) this.thump(hits); }
      if (this.state === 'outro') { if (o > CREDIT[0] && !c.className) c.className = 'on'; if (o > CREDIT[1] && c.className === 'on') c.className = 'on off'; if (o > CREDIT[2]) this.toMenu(false); }
      if (this.t > P.end + ROUND) { this.t = P.end + .05; this.trail.reset(); } // im Menü rennt er immer wieder unter der Schrift durch
    } else this.title.placed = false;
  }
  thump(hits) { // Buchstaben schlagen ein: Funken entlang der Kanten
    const m = this.title.group.matrix.elements, first = hits.some(h => !h.i); if (first) { this.sound.sfx('land2'); this.shake = .6; this.kick = .5; }
    for (const h of hits) for (let i = 0; i < 12; i++) { const x = h.home[0] + (Math.random() - .5) * h.wide, y = h.home[1] + (Math.random() - .5) * 1.4, q = [0, 1, 2].map(k => m[12 + k] + m[k] * x + m[4 + k] * y + m[8 + k] * .3); this.sparks.add(q, [0, 1, 2].map(() => (Math.random() - .5) * 13), i % 2 ? [8, 2.8, .6] : [6, 5, 3.6], .05 + Math.random() * .06, .5 + Math.random() * .5, .03, [0, -16, 0]); }
  }
  // Unter freiem Himmel: Was ist unter den Füßen? Straße, Lkw-Dach, Rampe, Floß oder nichts
  terrain(s, beat, d) {
    const D = this.data, x = this.x; let g = 0, wall = null; const hu = D.huepfer.find(c => s > c.a && s < c.b), fl = hu || D.flights.find(c => s > c.a && s < c.b); if (fl || D.gaps.some(c => s > c.a && s < c.b)) g = -99;
    if (this.level.water?.some(w => beat > w[0] && beat < w[1])) g = -99;
    for (const q of D.decks) { const e = s - q.s, off = Math.abs(x - q.x); if (e < -.2 || e > q.len || off > 1.3) continue; const h = q.ramp ? q.top * Math.min(1, Math.max(0, e) / q.ramp) : q.top; if (this.y >= h - .8) g = Math.max(g, h); else if (q.lane === this.lane && off < 1.15) wall = [q, e]; }
    const was = this.ground; this.ground = g; if (this.y <= was + .02 && this.vy <= 0 && g > -50) this.coyote = g > .1 ? .16 : .12; else this.coyote -= d;
    if (g > .1 && this.y <= g + .02) this.stand = g; else if (g > -50 && this.y <= g + .02) this.stand = 0;
    if (this.seite !== null) { const l = this.seite; if (this.ground < .1 || this.drüben(l, .7)) { this.seite = null; if (this.hinüber(l)) { this.prev = this.lane; this.lane = l; } } }
    if (wall && !this.safe) { if (wall[1] < 2) return this.die(); this.lane = this.prev; this.sound.sfx('smash', .6); this.shake = .6; for (let i = 0; i < 14; i++) this.burstAt(s, x, 1, i % 2 ? [7, 4, 1] : [4, 4, 4.6], 9, .4); } // seitlich dagegen: man prallt ab
    if (this.fly) { const u = (beat - this.fly.beat) / (this.fly.end - this.fly.beat); if (u >= 1 && this.fly.hoch) { this.fly = null; this.y = this.vy = this.flip = 0; this.ground = 0; this.sound.sfx('floss'); this.puff(12, 7); } else if (u >= 1) { this.fly = null; this.y = this.vy = this.flip = 0; this.ground = 0; this.sound.sfx('land2'); this.shake = 1.1; this.kick = .8; this.puff(26, 9); for (let i = 0; i < 40; i++) this.burstAt(s, x, .1, i % 2 ? [8, 3, .6] : [6, 4.6, 2.4], 12, .6); } else { const y = (this.fly.hoch ? this.fly.hoch * 4 * u * (1 - u) : flightY(u)) + this.fly0 * (1 - u) ** 3; this.vy = (y - this.y) / Math.max(d, 1e-5); this.y = y; this.flip = clamp((u - .08) / .84) || 1e-4; if (u > .34 && !this.slowed) { this.slowed = true; if (!calm()) this.bullet = .55; } } }
    else if (hu && beat < hu.end - .1) { this.fly = hu; this.fly0 = Math.max(0, this.y); this.slowed = true; this.rollT = 0; this.next = null; this.sound.sfx('feder'); this.kick = .5; for (let i = 0; i < 22; i++) this.burstAt(s, x, .1, i % 2 ? [1.2, 6, 5] : [3, 6, 2.4], 9, .6); }
    else if (fl && !hu && (this.y > .04 || this.vy > 0)) { this.fly = fl; this.fly0 = this.y; this.slowed = false; this.rollT = 0; this.next = null; this.sound.sfx('start'); this.kick = 1; this.shake = .5; for (let i = 0; i < 46; i++) this.burstAt(s, x, .1, i % 2 ? [8, 3, .6] : [6, 4.6, 2.4], 11, .6); }
    if (!this.fly && this.y < -1.1) return this.die(true);
    // Gegenverkehr: Hupe von weitem, Fahrtwind beim Vorbeirauschen
    for (const o of D.obstacles) if (o.v < 0) { const e = o.s - s; if (!o.horn && o.type !== 'b' && o.type !== 'K' && e < 125 && e > 0) { o.horn = 1; if (o.type === 'L' || o.lane === this.lane) this.sound.sfx('hupe', o.type === 'L' ? 1 : .55); } if (!o.past && e < 1) { o.past = 1; const n = Math.abs(o.x - x); if (n < 5) { this.sound.sfx('wusch', n < 3 ? 1 : .5); this.shake = Math.max(this.shake, n < 3 ? .32 : .12); } } }
  }
  firework() { const { p, r, t, u } = this.path.at(this.path.total + 210, this.f3), a = (Math.random() - .5) * 120, h = 45 + Math.random() * 40, o = [0, 1, 2].map(i => p[i] + r[i] * a + u[i] * h + t[i] * Math.random() * 60), c = [[8, 2.6, .7], [7, 5, 1.2], [1.2, 6, 6.6], [7.5, 1.6, 4.6]][Math.random() * 4 | 0]; for (let j = 0; j < 60; j++) { const b = Math.random() * 6.283, e = Math.acos(Math.random() * 2 - 1), w = 24 + Math.random() * 5; this.sparks.add(o, [Math.sin(e) * Math.cos(b) * w, Math.cos(e) * w + 4, Math.sin(e) * Math.sin(b) * w], c, .8, 1.1 + Math.random() * .5, .07, [0, -14, 0]); } }
  // Tempo der Level-Uhr. Beim allerersten Hindernis jeder Art wartet das Spiel, bis man richtig gewischt hat
  want(dt) {
    if (this.bullet > 0) { this.bullet -= dt; return .17; }
    const h = $('hint'); let need = null;
    if (this.state === 'play' && !this.save.done && !this.open) for (const o of this.rowsAhead ??= this.data.rows) {
      const t = this.path.B2T(o.beat) - this.t; if (t < 0 || t > .62) continue; const c = o.code[this.lane];
      if ((c === 'x' || c === 's') && !this.save.seen.lane) need = ['lane', this.lane === 0 ? 'right' : this.lane === 2 ? 'left' : o.line < this.lane ? 'left' : 'right'];
      else if ((c === 'j' || c === 'c') && !this.save.seen.jump && t < .34) need = this.y > .2 ? null : ['jump', 'up']; else if ((c === 'r' || c === 'd') && !this.save.seen.roll && t < .3) need = this.rollT > .2 ? null : ['roll', 'down']; break;
    }
    if (need) { if (this.need !== need[0]) { this.need = need[0]; h.dataset.dir = need[1]; h.querySelector('span').textContent = HINTS[need[0]]; h.classList.add('on'); } return .012; }
    if (this.need) { this.save.seen[this.need] = 1; this.need = null; h.classList.remove('on'); } return this.regel ? this.regel.tempo : 1;
  }
  hit(s) {
    const x = this.x, abs = this.y, rolling = this.rollT > 0;
    for (const o of this.data.obstacles) {
      const d = o.s - s; if (d > 1.1 || d < -.9 - (o.len || 0) || o.gone) continue; const y = abs - (o.h || 0); if (o.h ? y < -1 : y > (o.top ?? 9)) continue; if (!o.wide && Math.abs(x - o.x) > (o.act === 'dodge' ? 1.15 : 1)) continue; let bad = false;
      if (o.smash && rolling && y < .6) { o.gone = true; this.gain(5); this.sound.sfx('smash'); this.shake = .5; for (let i = 0; i < 22; i++) this.burstAt(o.s, o.x, .5, i % 2 ? [6, 1, .8] : [4, 3, 1.4], 11, .5); continue; }
      if (o.act === 'jump') bad = y < .6; else if (o.act === 'roll') bad = !rolling || y > .7; else bad = o.lane === this.lane || Math.abs(x - o.x) < .7;
      if (bad && !this.safe) return this.die();
    }
    for (const n of this.data.nuts) { if (n.got) continue; const d = n.s - s; if (d > 1.6 || d < -1.4) continue; if (Math.abs(n.x - x) < 1.1 && Math.abs(n.y - (abs + (rolling ? .5 : .8))) < 1.35) { n.got = 1; this.gain(1); this.sound.sfx('nut'); for (let i = 0; i < 4; i++) this.burstAt(n.s, n.x, n.y, [5, 3, .7], 5, .3); } }
  }
  gain(n) { this.got += n; if (this.regel) this.regel.muenze(); const e = $('nuts'), c = $('count'); e.textContent = this.got; c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); }
  die(fall) {
    this.fallen = !!fall; if (this.open) this.failed();
    this.dead = 1e-4; this.falls++; this.save.falls++; this.shake = 1.6; this.sound.sfx(fall ? 'sturz' : 'crash'); this.sound.step = null; navigator.vibrate?.(60); for (let i = 0; i < (fall ? 0 : 60); i++) this.burstAt(this.s, this.x, .9 + this.y, i % 3 ? [7, 2.4, .5] : [3, 4, 5], 16, .8);
  }
  failed() { if (this.regel) return this.regel.tilt(); const m = this.mine, p = clamp(this.t / this.path.end), pc = v => Math.floor(v * 100) + ' %', neu = p > m.far; if (neu) m.far = p; this.store(); $('fail').innerHTML = `<b>${pc(p)}</b><span>${neu ? 'Neue Bestweite' : 'Bestweite ' + pc(m.far)}</span>`; $('fail').classList.add('on'); }
  respawn() { // der einzige Schnitt im Spiel
    this.dead = 0; this.t = this.points[this.cp] * BEAT; this.s = this.path.S(this.t); this.lane = 1; this.x = this.y = this.vy = this.rollT = this.side = this.flip = 0; this.next = null; this.safe = .5; this.shake = 0; this.trail.reset(); this.sparks.clear();
    const b = this.t / BEAT; this.lane = this.data.rows.find(r => r.beat > b)?.line ?? 1; this.x = (this.lane - 1) * LANE; for (const o of this.data.obstacles) if (o.beat > b) o.gone = false; this.zone = Math.min(this.level.beats / 32 - 1, Math.floor(b / 32)); if (b < this.level.gate - 17) this.doorsDone = false; this.lookP = null;
  }
  finish() {
    this.screen('outro'); this.o = 0; const s = this.save, n = this.data.nuts.length;
    if (this.open) { const m = this.mine, got = this.data.nuts.filter(q => q.got).length; m.best = Math.max(m.best, got); m.far = 1; if (!m.done) m.done = m.tries; const neu = this.geheim && !m[this.geheim]; if (this.geheim) m[this.geheim] = m[this.geheim] || 1; body.dataset.weg = this.geheim || ''; if (this.geheim) { this.map.zeig = neu; $('d-weg').textContent = neu ? 'Auf der Karte liegt jetzt rechts am Hafen ein Schiff für dich bereit.' : 'Das Schiff wartet auf der Karte.'; } $('done').querySelector('h2').textContent = this.geheim ? 'Geheimer Ausgang!' : 'Geschafft!'; $('d-weg').hidden = !this.geheim; s.total += got; this.showed = false; this.store(); this.sound.sfx('star'); $('d-nuts').textContent = `${got} von ${n} Muttern`; $('d-tries').textContent = m.done === m.tries ? m.tries === 1 ? 'Beim ersten Versuch!' : `Beim ${m.tries}. Versuch` : got === m.best ? 'Dein bester Lauf' : `Bester Lauf: ${m.best} Muttern`; return; } s.runs++; s.total += this.got; s.best = Math.max(s.best, Math.min(n, this.data.nuts.filter(q => q.got).length)); s.fewest = Math.min(s.fewest ?? 99, this.falls); s.done = 1; this.store(); this.sound.sfx('star');
  }

  // ── Zeichnen ────────────────────────────────────────────────────────────────
  burstAt(s, x, y, col, speed, life, fwd = 20) { const { p, t, u, r } = this.path.at(s, this.f3), a = Math.random() * 6.283, b = Math.random() * speed, c = (Math.random() * .9 + .1) * speed, v = this.dead ? 0 : fwd; this.sparks.add([0, 1, 2].map(i => p[i] + r[i] * x + u[i] * (y + .1)), [0, 1, 2].map(i => r[i] * Math.cos(a) * b + u[i] * c + t[i] * (Math.sin(a) * b + v)), col, .05 + Math.random() * .09, life * (.5 + Math.random() * .7), .028, u.map(q => q * -26)); }
  puff(n, sp) { if (this.s === undefined) return; for (let i = 0; i < n; i++) { const { p, t, u, r } = this.path.at(this.s, this.f3), a = Math.random() * 6.283; this.sparks.add([0, 1, 2].map(k => p[k] + r[k] * (this.x + Math.cos(a) * .3) + u[k] * (.12 + this.base)), [0, 1, 2].map(k => r[k] * Math.cos(a) * sp + u[k] * (1 + Math.random() * 2.5) + t[k] * (14 + Math.sin(a) * sp)), [1.4, 1.1, .8], .16, .34, .012, u.map(q => q * -6), .55); } }
  flare = (p, up) => { for (let i = 0; i < (up ? 5 : 16); i++) { const a = Math.random() * 6.283, v = up ? 5 : 15, u = up || 0; this.sparks.add(p, [Math.cos(a) * v * Math.random(), 3 + u * 2 + Math.random() * v, Math.sin(a) * v * Math.random()], [8, 2.8, .5], .07 + Math.random() * .1, .5 + Math.random() * .6, .035, [0, -24, 0]); } };

  draw(dt) {
    const P = this.path, W = this.world, t = this.t, beat = t / BEAT, s = this.s = P.S(t), h = P.hOf(s), still = calm(), end = t - P.end, menu = this.state === 'menu';
    U.uTime.value = this.time; U.uBeat.value = ((beat % 64) + 64) % 64; U.uHeroS.value = s;
    // Roboter
    const halt = this.halt ?? 1, run = clamp(t < 0 ? (t - P.t0) / .7 : 1) * halt, R = this.robot, tau = t - P.t0 + WAIT, on = clamp((tau - 1.4) / .2);
    if (t < 5 && !this.open) this.opening(dt, tau, s); else U.uWake.value.set(-1e9, 0); if (tau > 1.95 && t < P.t0 + .1) R.land = Math.max(R.land, smooth((tau - 1.95) / .4) * .95); { const auf = this.y - this.base < .05 || this.fly ? this.base : Math.max(this.base, Math.min(this.stand, this.y)); this.lift += (auf - this.lift) * (1 - Math.exp(-7 * dt * this.slow)); this.stufe *= Math.exp(-16 * dt); } // im Sprung bleibt die Kamera auf Dachhöhe. // in die Knie vor dem Start
    this.things.place(s, this.x, this.base, R.root.matrix); if (this.dead && this.fallen) { const d = this.dead; R.root.matrix.multiply(new THREE.Matrix4().makeTranslation(0, -d * 9 - d * d * 24, -d * 16)).multiply(new THREE.Matrix4().makeRotationX(-d * 4)); } else if (this.dead) { const d = this.dead, a = this.v.a; R.root.matrix.multiply(this.tmp ??= new THREE.Matrix4()).multiply(new THREE.Matrix4().makeTranslation(0, d * 9 - d * d * 13, d * 7)); R.root.matrix.multiply(new THREE.Matrix4().makeRotationX(d * 7)); void a; }
    const sch = this.film = this.state === 'outro' && end > 0 && W.schluss ? W.schluss(this, s, beat) : null; if (sch) R.root.matrix.copy(sch.m); // Der Schluss im Flugzeug: ab hier führt die Welt den Roboter
    if (halt < .3) R.root.matrix.multiply((this.tmp2 ??= new THREE.Matrix4()).makeRotationY(Math.PI * smooth(1 - halt / .3)));
    if (menu || end > 0) this.x *= Math.exp(-3 * dt); R.root.matrixWorldNeedsUpdate = true;
    this.sitz = (this.sitz || 0) + ((this.rollT > 0 || this.dead ? 0 : this.open && this.world.schlittenSitz?.(beat) || 0) - (this.sitz || 0)) * Math.min(1, dt * 16); // im Eisfall geht es ein Stück mit dem Schlitten
    const po = this.pose = this.regel && !this.dead && !menu ? this.regel.haltung(beat, still) : null; if (po) { const m = this.tmp2 ??= new THREE.Matrix4(); R.root.matrix.multiply(m.makeTranslation(po.x || 0, 0, po.z)); if (po.rolle) R.root.matrix.multiply(m.makeTranslation(0, po.y + .75, 0)).multiply(m.makeRotationZ(po.rolle)).multiply(m.makeTranslation(0, -po.y - .75, 0)); }
    R.update(dt * Math.max(.15, this.slow), { run: sch ? sch.lauf : run * (1 - this.sitz * .9), sit: sch ? sch.sitz : this.sitz, y: this.y - this.base - this.stufe + this.sitz * .22, vy: clamp(this.vy, -16, 16), rolling: this.rollT > 0, phase: beat * 1.0, time: this.time, side: this.side, flip: this.flip, nod: (1 - on) * -.42, on, shadow: this.dead || this.ground < -50 ? 0 : 1, wave: sch ? sch.winkt : halt < .05 ? 1 : 0, happy: !!sch && sch.winkt > .3, ...(po && { ...po.st, y: this.y + po.y }) });
    const F = P.at(s, this.f); const hero = [0, 1, 2].map(i => F.p[i] + F.r[i] * this.x + F.u[i] * (this.y + .9)); if (sch) for (let i = 0; i < 3; i++) hero[i] = sch.m.elements[12 + i] + (i === 1 ? .9 : 0);
    this.rig(dt, s, beat, F, hero, still);
    if (this.open) { this.world.update(this, dt, s, beat, this.cam.position, still); this.things.update(s, this.time, beat, !(this.vor > 3)); } else this.works(dt, t, s, h, beat, tau, end);
    const cam = this.cam.position;
    // Spur, Funken, Uniformen relativ zur Kamera
    const spd = clamp((P.S(t + .01) - P.S(t - .01)) / .02 / 46), pow = run * (this.dead ? 0 : 1) * spd; if (sch) this.trail.reset(); else if (t > P.t0) this.trail.update([0, 1, 2].map(i => F.p[i] + F.r[i] * this.x + F.u[i] * (this.y + (this.rollT > 0 ? .5 : .95)) - F.t[i] * .45), F.r, (this.rollT > 0 ? .34 : .17) + clamp(end / 6) * .55, pow * (.95 + clamp(end / 4) * .25), .55 + clamp(end / 4) * 1.9); // draußen wird die Spur lang, damit man ihn weit weg noch sieht
    M.trail.uniforms.uTrail.value.set(4.2, 1.5, .35); if (this.rollT > 0 && !this.dead && Math.random() < .7) this.burstAt(s, this.x, this.base + .05, [6, 2.6, .6], 5, .25);
    this.sparks.update(dt * Math.max(.05, this.slow)); U.uHero.value.set(hero[0] - cam.x, hero[1] - cam.y, hero[2] - cam.z); A3(U.uVel.value, F.t).multiplyScalar(this.dead ? 0 : spd * 46 * this.slow);
    // Nachbearbeitung
    const u = this.post.u, v = this.v.a.set(...P.at(s + 34, this.f3).p).project(this.cam); u.mid.value.lerp(this.v.b.set(v.z < 1 ? clamp(v.x * .5 + .5, .2, .8) : .5, v.z < 1 ? clamp(v.y * .5 + .5, .25, .8) : .5, 0), .12);
    this.kick = (this.kick ?? 0) * Math.exp(-3.2 * dt); if (!this.dead) this.glitch *= Math.exp(-9 * dt); u.speed.value = still ? 0 : (pow * (1 - smooth(end / 1.6)) * (.55 + .45 * smooth((spd - .6) / .4)) + this.kick * .7) * this.slow; u.flash.value = still ? 0 : this.kick * .1; u.glitch.value = still ? 0 : this.glitch; u.dark.value = still ? this.glitch : 0; u.t.value = this.time % 100; u.tint.value.copy(tint); u.bloom.value = .5; u.tilt.value = 0; this.r.setClearColor(this.back_ ??= new THREE.Color()); this.back_.setRGB(...U.uFogB.value.toArray()); this.r.setClearColor(this.back_, 1);
    this.shutter(dt);
    // Ton und Anzeige
    if (menu || this.regel?.vorbei || this.o > (sch ? 15 : this.open ? 5 : 9.5)) this.sound.menu(dt); else if (!this.dead && !this.hold && !(this.vor > 0)) this.sound.play(beat, this.slow); if (this.state === 'play') $('bar').firstElementChild.style.transform = `scaleX(${clamp(t / P.end)})`;
    this.r.info.reset(); this.post.render(this.scene, this.cam); this.wacht(dt);
  }

  // Dunkle Halle: Schrift flackert an, dann springen die Lampen Feld für Feld vor dem Roboter an
  opening(dt, tau, s) {
    this.lit += dt; const l = this.lit, x = tau - WAIT + .15, front = -80 + 130 * x + 60 * x * x, all = front > 420; U.uWake.value.set(x < 0 ? 1e8 : all ? -1e9 : -(front - this.path.sMin), .012);
    this.title.hot = calm() ? 1 : l < .9 ? (Math.sin(l * 71) + Math.sin(l * 43) > .2 ? smooth(l / .7) * 1.4 : .12) : 1.15 + .08 * Math.sin(l * 2.1) + (x > 0 ? -.45 * smooth(x) : 0);
    if (x > 0) for (const n = Math.min(17, Math.floor((front + 80) / 16)); this.bays < n; this.bays++) { this.sound.sfx('licht', 1 - this.bays * .045); }
    if (x < .3 && Math.random() < dt * 5) { const a = (Math.random() - .5) * 13, z = this.path.at(TITLE_S - 3 - Math.random() * 6, this.f3).p; for (let i = 0; i < 9; i++) this.sparks.add([z[0] + a, 15, z[2]], [(Math.random() - .5) * 5, -Math.random() * 5, (Math.random() - .5) * 5], [7, 3, .8], .04 + Math.random() * .05, 1 + Math.random() * .8, .035, [0, -15, 0]); }
  }

  works(dt, t, s, h, beat, tau, end) { // Kulisse des Werks: Tore, Lichtstimmung, Hallen, draußen
    const W = this.world, P = this.path;
    const open = smooth((beat - (this.level.gate - 16)) / 9); for (const m of W.doors) { m.matrix.copy(this.gate).multiply(new THREE.Matrix4().makeTranslation(m.s * open * 10.6, 0, 2.6)); m.matrixWorldNeedsUpdate = true; m.visible = beat > 215; }
    // Lichtstimmung: Halle, Übergang, draußen
    const g = this.gateF, cam = this.cam.position, away = dot([cam.x - g.p[0], cam.y - g.p[1], cam.z - g.p[2]], g.t), outer = clamp((away + 4) / 46), camH = this.camH ?? h, z = W.zoneAt(h), zf = this.level.zones;
    const near = z < 7 ? clamp((h - W.hz[z + 1] + 16) / 16) * .5 : 0, back = z ? .5 + clamp((h - W.hz[z]) / 18) * .5 : 1, hf = P.hall(Math.min(h, W.gateH), this.f2), rot = Math.atan2(hf.t[0], -hf.t[2]);
    if (t < 2 && tau < WAIT + 1.4) setLook('nacht', 'montage', clamp((tau - WAIT + .1) / 1.4), rot); else if (outer > 0 && beat > 220) setLook('tor', 'draussen', outer, rot, this.outside.sunW); else if (back < 1) setLook(zf[z - 1], zf[z], back, rot); else if (near) setLook(zf[z], zf[z + 1], near, rot); else setLook(zf[z], zf[z], 0, rot);
    this.outside.show(beat > this.level.gate - 17, away); W.update(h, this.time, beat, camH, away < 24, this.flare); this.things.update(s, this.time, beat, t < P.end + 1); this.stage.update(dt * this.slow, s);
    this.title.group.visible = t < 9 || (end > 0 && this.o > 1.2); if (end > 0) this.title.hot = .62 + .22 * Math.exp(-3 * ((this.o / BEAT) % 2));
  }

  // ── Kamera ──────────────────────────────────────────────────────────────────
  key(b) { const K = this.regel?.kurz && (b < 27 || b > 88) ? KURZ.camera : this.level.camera; if (this.regel && imFilm(b) && calm()) return this.key(20); if (b <= K[0][0]) return K[0]; for (let i = 1; i < K.length; i++) if (b < K[i][0]) { const f = smooth((b - K[i - 1][0]) / (K[i][0] - K[i - 1][0])); return K[i].map((v, j) => K[i - 1][j] + (v - K[i - 1][j]) * f); } return K.at(-1); }
  rig(dt, s, beat, F, hero, still) {
    if (this.pose?.z) s -= this.pose.z; // der Abzug zieht den Roboter zurück, die Kamera geht mit
    const P = this.path, V = this.v, [, d0, h0, yawD, l0, focus, wide, roll, up, ty = 1.25] = this.key(beat), [dd, dh, dl] = this.regel?.fern(beat) || [0, 0, 0], dist = d0 + dd, high = h0 + dh, look = l0 + dl, yaw = yawD * Math.PI / 180, tall = this.asp < 1, C = this.f2, hop = this.y - this.lift;
    const cs = s - dist * Math.cos(yaw), side = dist * Math.sin(yaw), k = 1 - focus; P.at(cs, C); this.camH = P.hOf(cs); const cx = this.x * (tall ? .78 : .55) * k + side;
    for (let i = 0; i < 3; i++) V.p.setComponent(i, C.p[i] + C.r[i] * cx + C.u[i] * (high + this.lift + hop * (this.regel && this.fly ? .78 : .22) * k)); A3(V.u, C.u);
    const L = P.at(s + look, this.f3), lx = this.x * (tall ? .62 : .42) * k + this.x * focus; for (let i = 0; i < 3; i++) V.l.setComponent(i, L.p[i] + L.r[i] * lx + L.u[i] * (ty + this.lift + hop * (this.regel && this.fly ? .72 : .3 + .55 * focus) - (this.fallen ? this.dead * 9 : 0)));
    // Vom Seitenblick: "oben" zwischen Kamera- und Roboterplatz mitteln, damit nichts kippt
    if (focus > 0) V.u.lerp(V.c.set(F.u[0], F.u[1], F.u[2]), focus * .5).normalize(); if (up) V.u.lerp(V.c.set(0, 1, 0), up).normalize();
    let fov = clamp(2 * Math.atan(Math.tan(.405) / this.asp) * 57.3, 57, 86) + wide * (tall ? .62 : 1) + (still ? 0 : (this.kick || 0) * 9);
    // Schluss: hinaus auf die Straße, die Kamera bleibt stehen und der Roboter rennt davon
    const base = clamp(2 * Math.atan(Math.tan(.405) / this.asp) * 57.3, 57, 82);
    if (this.t > P.end || this.state === 'menu') {
      const o = this.o, T = 1.34, w = smooth(o / 1.6), go = P.total - 9.4 + 46 * T * (1 - Math.exp(-o / T)), idle = still ? 0 : smooth((o - 5) / 6), g = P.at(go, C), a = Math.sin(o * .23) * .55 * idle, up = 3.6 + 2.6 * smooth(o / 4.5) + Math.sin(o * .31) * .25 * idle;
      for (let i = 0; i < 3; i++) V.a.setComponent(i, g.p[i] + g.r[i] * a + g.u[i] * up); const e = P.at(this.camEnd + 40, this.f3); for (let i = 0; i < 3; i++) V.b.setComponent(i, e.p[i] + e.r[i] * a * .4 + e.u[i] * (tall ? 2 : 6.5));
      if (this.film) { const q = this.film, w2 = smooth(o / .9); V.p.lerp(q.p, w2); V.l.lerp(q.l, w2); V.u.lerp(q.u, w2).normalize(); fov += (base + q.wide - fov) * w2; } else {
      V.b.lerp(V.l, 1 - smooth((o - .3) / 2.6)); V.p.lerp(V.a, w); V.l.copy(V.b); V.u.lerp(V.c.set(0, 1, 0), w).normalize(); fov += (base - fov) * w; this.camH = Math.max(P.hOf(go), this.world.gateH || 0); }
    }
    // Anfang: durch das O zum Roboter, um ihn herum und hinterher
    const tau = this.t - P.t0 + WAIT; if (tau < 3.7 && !this.open) {
      const w = 1 - smooth((tau - 2.7) / 1), q = P.at(TITLE_S, C), at = j => { const [x, y, z] = spline(INTRO, tau, j); return [0, 1, 2].map(i => q.p[i] + q.r[i] * x + q.u[i] * y + q.t[i] * (z - TITLE_S)); }, near = 1 - smooth(tau / .5), a = still ? 0 : this.time;
      A3(V.a, at(1)); A3(V.b, at(2)); if (!tall) V.a.lerp(V.b, near * .22); V.a.x += Math.sin(a * .5) * .55 * near; V.a.y += Math.sin(a * .37) * .2 * near; V.p.lerp(V.a, w); V.l.lerp(V.b, w); V.u.lerp(V.c.set(0, 1, 0), w).normalize(); fov += (base + spline(INTRO, tau, 3) * (tall ? .7 : 1) - fov) * w; this.camH = P.hOf(S0);
    }
    if (this.vor > 0) { const v = this.level.vorfilm - this.vor, q = this.world.auftakt(v, this.asp), w = smooth(this.vor / .8); V.p.lerp(q.p, w); V.l.lerp(q.l, w); V.u.lerp(q.u, w).normalize(); fov += (base + q.wide - fov) * w; }
    this.shake *= Math.exp(-5.5 * dt); const q = still ? 0 : this.shake * .22; if (q > .001) { V.p.x += Math.sin(this.time * 91) * q; V.p.y += Math.sin(this.time * 77 + 1) * q; V.l.x += Math.sin(this.time * 83 + 2) * q; }
    this.cam.position.copy(V.p); this.cam.up.copy(V.u); this.cam.lookAt(V.l); if (roll || this.side) this.cam.rotateZ((roll * .0175) - this.side * .035 * k); this.cam.fov = fov; this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
  }
}
Path.prototype.B2T = b => b * BEAT;
export const game = window.JumpDash = new Game();
