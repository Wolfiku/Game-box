// ── Kesselwerk: Spiel ────────────────────────────────────────────────────────
// Verbindet Simulation, Darstellung, Oberfläche, Eingabe und Ton. Hier laufen Takt, Speichern und alle Befehle.

import * as D from './data.js';
import { Sim, newGame, freshState, cell } from './sim.js';
import { View, TIERS } from './view.js';
import { UI, fmt } from './ui.js';
import { Input } from './input.js';
import { Sound } from './sound.js';
import { icon, goodSvg } from './icons.js';
import { TUTORIAL } from './goals.js';
import { PEOPLE } from './story.js';

const SAVE = 'kesselwerk_v1',
  SET = 'kesselwerk_settings',
  q = new URLSearchParams(location.search),
  SCENE = q.get('szene');
const read = k => {
  try {
    return JSON.parse(localStorage.getItem(k));
  } catch {
    return null;
  }
};
const calmBox = () => {
  try {
    return parent !== window && parent.document.documentElement.classList.contains('calm');
  } catch {
    return false;
  }
};
const say = m => {
  if (parent !== window) parent.postMessage({ gamebox: m }, location.origin);
};
const week = () => {
  const d = new Date(),
    t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  return t.getUTCFullYear() + '-' + String(Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7)).padStart(2, '0');
};

class Game {
  constructor() {
    this.live = !!SCENE;
    this.debug = q.has('debug') && !this.live;
    this.speed = 1;
    this.mode = null;
    this.used = 'zeiger';
    this.picQ = [];
    this.set = { ton: 0.7, musik: 0.5, tier: 'auto', spar: false, ruhig: false, vibrieren: true, fps: this.debug, ...(read(SET) || {}) };
    const raw = read(SAVE);
    this.sim = raw?.v ? new Sim(raw) : newGame((Date.now() ^ (Math.random() * 1e9)) >>> 0);
    if (raw?.v && !this.sim.count('rampe') && !raw.buildings?.length) this.sim.starter();
    document.body.classList.toggle('live', this.live);
    const canvas = document.getElementById('c'),
      touch = matchMedia('(pointer:coarse)').matches;
    this.view = new View(canvas, this.sim, { tier: this.set.spar ? 'spar' : this.set.tier, touch, calm: this.set.ruhig || calmBox(), live: this.live });
    this.sound = new Sound(this);
    this.ui = new UI(this);
    if (!this.live) this.input = new Input(this, canvas);
    this.view.thumb = null;
    this.shown = this.sim.s.money;
    this.acc = 0;
    this.last = performance.now();
    this.saveT = 0;
    this.gain = new Map();
    const c = this.sim.s.cam,
      tall = innerHeight > innerWidth;
    Object.assign(this.view.to, c || (tall ? { x: 12.6, z: 4.6, yaw: 0.2, dist: 21 } : { x: 11, z: 5.5, yaw: 0.45, dist: 17 }));
    Object.assign(this.view.cam, this.view.to);
    this.wireBox();
    if (this.live) this.startScene();
    else this.start(raw);
  }
  start(raw) {
    const S = this.sim,
      first = !raw?.v;
    S.setWeek(week());
    if (!first && raw.savedAt) this.catchUp((Date.now() - raw.savedAt) / 1000);
    if (first) {
      this.ui.intro();
      this.view.cam.dist = 46;
      this.view.slow = 1.6;
      setTimeout(() => {
        this.view.slow = 0;
      }, 3200);
    }
    this.ui.refresh();
    this.play();
  }
  startScene() {
    // Bewegtes Bild für die Game-Box: ruhige Fahrt über das Werk, ohne Ton und ohne Speichern
    const S = this.sim;
    if (S.machines.length < 6) {
      this.sim = this.view.sim = this.view.world.sim = new Sim({ ...freshState(5), money: 1e9 });
      this.sim.starter();
      demo(this.sim);
      this.sim.run(70);
    }
    this.view.T = { ...this.view.T, pr: Math.min(1.5, this.view.T.pr) };
    this.view.to.dist = innerWidth > innerHeight ? 21 : 24;
    Object.assign(this.view.to, { x: 9, z: 7 });
    Object.assign(this.view.cam, this.view.to);
    this.sceneT = 0;
    this.quiet = false;
    this.play();
  }
  play() {
    if (this.on) return;
    this.on = true;
    this.last = performance.now();
    this.raf = requestAnimationFrame(t => this.loop(t));
  }
  stop() {
    this.on = false;
    cancelAnimationFrame(this.raf);
  }
  loop(now) {
    if (!this.on) return;
    this.raf = requestAnimationFrame(t => this.loop(t));
    const cap = this.live ? 30 : this.view.T.fps < 60 || this.set.spar ? 30 : 0;
    if (cap && now - this.last < 1000 / cap - 3) return;
    const ms = now - this.last,
      dt = Math.min(0.25, ms / 1000);
    this.last = now;
    const t0 = performance.now();
    const S = this.sim,
      step = 1 / D.TICK;
    this.acc += dt * this.speed;
    let n = 0;
    const lim = this.speed > 1 ? 60 : 6;
    while (this.acc >= step) {
      S.tick();
      this.acc -= step;
      if (++n >= lim) {
        this.acc = 0;
        break;
      }
    }
    this.events();
    this.input?.update(dt);
    if (this.live) {
      this.sceneT += dt;
      this.view.to.yaw = 0.5 + Math.sin(this.sceneT * 0.09) * 0.5;
      this.view.to.x = 9 + Math.sin(this.sceneT * 0.06) * 3;
    }
    this.view.frame(dt, this.speed > 1 ? 1 : this.acc / step);
    this.shown += (S.s.money - this.shown) * Math.min(1, dt * 9);
    if (Math.abs(S.s.money - this.shown) < 0.6) this.shown = S.s.money;
    if (!this.live) {
      this.ui.frame(dt);
      this.sound.update();
      this.tutor();
      this.saveT += dt;
      if (this.saveT > 15) {
        this.saveT = 0;
        this.save();
      }
      if (this.picQ.length) this.makePic(this.picQ.shift());
    }
    this.view.measure(ms);
    this.stats(ms, performance.now() - t0);
    if (!this.ready) {
      this.ready = true;
      document.getElementById('load').classList.add('off');
      say('szene-da');
    }
    if (this.live && (this.lc = (this.lc || 0) + 1) > 40) {
      this.slow = (this.slow || 0) * 0.95 + (ms > 70 ? 1 : 0) * 0.05;
      if (this.slow > 0.75) {
        say('szene-zu-schwer');
        this.stop();
      }
    }
  }
  stats(ms, work) {
    const el = this.ui.fps,
      on = this.set.fps && !this.live;
    el.hidden = !on;
    if (!on) return;
    const f = (this.fp ||= { n: 0, t: 0, w: 0, m: 0 });
    f.n++;
    f.t += ms;
    f.w += work;
    f.m = Math.max(f.m, ms);
    if (f.t < 500) return;
    el.textContent = `${Math.round((f.n * 1000) / f.t)} FPS  ${(f.w / f.n).toFixed(1)} ms\n${this.view.stats.calls} Aufrufe  ${Math.round(this.view.stats.tris / 1000)}k Dreiecke\n${TIERS[this.view.tier].name} ${this.view.pr.toFixed(2)}x`;
    this.fp = null;
  }

  // ── Speichern ──────────────────────────────────────────────────────────────
  save() {
    if (this.live || this.wiped) return;
    const s = this.sim.save(),
      c = this.view.to;
    s.cam = { x: +c.x.toFixed(2), z: +c.z.toFixed(2), yaw: +(c.yaw % 6.2832).toFixed(3), dist: +c.dist.toFixed(2) };
    s.savedAt = Date.now();
    s.rateNow = +this.sim.rate.toFixed(2);
    s.offRate = +(this.sim.rate * this.sim.m.offline).toFixed(2);
    // Zahlen für die Ranglisten. Stände aus dem Debug-Modus zählen nicht
    for (const k of ['lbUmsatz', 'lbTempo', 'lbPatente', 'lbMaschine']) delete s[k];
    if (!s.cheat) {
      s.lbUmsatz = Math.floor(s.earnedAll);
      s.lbTempo = Math.floor(s.best);
      s.lbPatente = s.patentsAll;
      s.lbMaschine = s.grand.stage + s.grand.over;
    }
    try {
      localStorage.setItem(SAVE, JSON.stringify(s));
    } catch {
      this.ui.toast('Speichern nicht möglich: Der Speicher ist voll', icon('voll'));
    }
  }
  keep() {
    try {
      localStorage.setItem(SET, JSON.stringify(this.set));
    } catch {}
  }
  catchUp(sec) {
    if (sec < 5) return;
    const S = this.sim;
    if (sec < D.OFFLINE.min) {
      S.run(Math.floor(sec));
      S.events.length = 0;
      return;
    }
    const o = S.offline(sec);
    S.events.length = 0;
    this.shown = S.s.money;
    if (o && (o.money >= 1 || Object.keys(o.goods).length)) this.ui.back(o);
  }
  wireBox() {
    addEventListener('resize', () => this.view.resize());
    addEventListener('orientationchange', () => setTimeout(() => this.view.resize(), 250));
    this.view.world.thunder = v => {
      if (!this.live) this.sound.play('donner', { v });
    };
    this.view.renderer.domElement.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      this.save();
      this.stop();
      setTimeout(() => {
        this.wiped = true;
        location.reload();
      }, 600);
    });
    if (this.live) {
      addEventListener('message', e => {
        if (e.origin !== location.origin) return;
        if (e.data?.gamebox === 'szene-ruhe') this.stop();
        if (e.data?.gamebox === 'szene-los') this.play();
      });
      document.addEventListener('visibilitychange', () => (document.hidden ? this.stop() : this.play()));
      return;
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.save();
        this.away = Date.now();
        this.stop();
        this.sound.pause();
      } else {
        if (this.away) {
          this.catchUp((Date.now() - this.away) / 1000);
          this.away = 0;
        }
        this.sim.setWeek(week());
        this.sound.wake();
        this.play();
      }
    });
    addEventListener('pagehide', () => {
      this.save();
      this.sound.pause();
    });
  }

  // ── Ereignisse aus der Simulation ──────────────────────────────────────────
  buzz(ms) {
    if (this.set.vibrieren && navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate(ms);
  }
  goalDone(text, tut) {
    if (this.live) return;
    this.sound.play('ziel');
    this.buzz(20);
    if (!tut) this.ui.toast(`<b>Geschafft</b>${text}`, icon('haken', 'ok'));
  }
  events() {
    const S = this.sim,
      v = this.view,
      U = this.ui,
      snd = this.sound,
      list = S.events.splice(0);
    for (const e of list)
      switch (e.type) {
        case 'sell': {
          const k = e.x + ',' + e.z,
            a = this.gain.get(k) || { x: e.x, z: e.z, n: 0, t: performance.now() };
          a.n += e.gain;
          this.gain.set(k, a);
          snd.play('sell', { k: Math.floor(Math.random() * 4) });
          break;
        }
        case 'build':
          v.crowd?.scare(e.x, e.z, 6);
          v.ring(e.x, e.z, e.t === 'band' || e.t === 'rohr' ? 4 : 14);
          if (!this.quietBuild) {
            snd.play(e.t === 'band' || e.t === 'rohr' ? 'band' : 'bauen');
            if (e.t !== 'band' && e.t !== 'rohr') {
              v.shake = v.calm ? 0 : 0.05;
              this.buzz(18);
              const b = S.at(Math.floor(e.x), Math.floor(e.z));
              if (b) v.pops.set(b.id, v.t || 0);
            }
          }
          break;
        case 'remove':
          v.ring(e.x, e.z, 8, [0.6, 0.55, 0.5]);
          snd.play('weg');
          break;
        case 'upgrade':
          v.pops.set(e.id, v.t);
          v.sparks(e.x, 1.2, e.z, 26, [1, 0.8, 0.35], 3);
          v.ring(e.x, e.z, 14, [1, 0.85, 0.55]);
          snd.play('hoch');
          this.buzz(25);
          break;
        case 'area': {
          const a = D.AREA[e.id];
          v.focus(a.x + a.w / 2, a.z + a.h / 2, 30);
          v.shake = 0.2;
          snd.play('gross');
          U.close();
          U.toast(`<b>${a.name} ist offen</b>${a.text}`, icon('tor'), 6000);
          break;
        }
        case 'research':
          snd.play('forschung');
          U.toast(`<b>${D.RESEARCH[e.id].name}</b>${D.RESEARCH[e.id].text}`, icon('forschung'));
          break;
        case 'find':
          if (this.sim.s.tut >= 5) {
            U.toast(e.plan ? 'Irgendwo im Werk liegt ein Bauplan' : 'Etwas Goldenes blinkt im Werk', icon(e.plan ? 'plan' : 'rad'));
            snd.play('fund');
          }
          break;
        case 'gear':
          U.plus(e.x, 2, e.z, '+1 Zahnrad');
          break;
        case 'helper': {
          const H = D.HELPERS[e.h];
          snd.play('hoch');
          U.toast(`<b>${H.name}, Stufe ${S.s.helpers[e.h]}</b>${H.text}`, icon('helfer'));
          break;
        }
        case 'achievement':
          snd.play('glocke');
          U.toast(`<b>${e.a.name}</b>${e.a.text}`, icon('stern', 'gold'));
          break;
        case 'order':
          if (S.s.tut >= 5) {
            snd.play('klick');
            U.toast(`${e.big ? 'Großauftrag' : 'Neuer Auftrag'} von ${PEOPLE[e.who].name}`, icon('auftraege'));
          }
          break;
        case 'orderDone':
        case 'story':
          snd.play('kasse');
          break;
        case 'rank':
          snd.play('gross');
          U.toast(`<b>${D.FAME_TITLES[e.rank]}</b>So spricht die Stadt jetzt über dein Werk`, icon('ansehen', 'gold'), 5000);
          break;
        case 'demand':
          if (S.s.tut >= 5) U.toast(`${D.GOODS[e.good].name} ist gefragt: doppelter Preis`, goodSvg(e.good));
          break;
        case 'firstGood':
          if (S.s.tut >= 5 || e.good === 'kupfer') U.toast(`<b>Zum ersten Mal: ${D.GOODS[e.good].name}</b>${fmt(S.price(e.good))} Taler pro Stück`, goodSvg(e.good));
          break;
        case 'airship':
          v.world.flight = { t: 0, x: e.b.x + 2.5, z: e.b.z + 2.5 };
          snd.play('gross');
          break;
        case 'grand':
          snd.play('gross');
          v.shake = 0.35;
          v.focus(D.GRAND.x + 6, D.GRAND.z + 3, 34);
          U.close();
          if (e.stage >= 6) setTimeout(() => U.finale(), 2600);
          else U.toast(`<b>${D.GRAND_STAGES[e.stage - 1].name} steht</b>${D.GRAND_STAGES[e.stage - 1].text}`, icon('krone', 'gold'), 7000);
          break;
        case 'overdrive':
          snd.play('gross');
          v.shake = 0.3;
          U.toast(`<b>Überdruck ${e.n}</b>Alle Waren bringen ${e.n * 10} % mehr`, icon('krone', 'gold'));
          break;
        case 'prestige':
          snd.play('gross');
          U.close();
          U.toast(`<b>${e.n} ${e.n === 1 ? 'Patent' : 'Patente'} angemeldet</b>Setz sie unter Werk, Neues Patent ein`, icon('patent', 'gold'), 7000);
          v.focus(11, 5.5, 18);
          this.shown = S.s.money;
          break;
      }
    const now = performance.now();
    for (const [k, a] of this.gain)
      if (now - a.t > 700) {
        this.gain.delete(k);
        if (v.cam.dist < 45) U.plus(a.x, 2.3, a.z, '+' + fmt(a.n));
      }
  }
  tutor() {
    const S = this.sim,
      t = TUTORIAL[S.s.tut];
    if (!t) return;
    if (S.s.prestiges) {
      S.s.tut = TUTORIAL.length;
      return;
    }
    const [a, b] = t.prog(S);
    if (a >= b) {
      S.s.tut++;
      if (S.s.tut === 3) {
        this.ui.tab.bauen = 'foerdern';
        this.ui.close();
      }
      if (S.s.tut === 4) {
        this.act('fertig', []);
        const v = this.view,
          n = S.machines.find(b => b.t === 'schaufel'),
          r = [...S.b.values()].find(b => b.t === 'rampe');
        if (n && r) v.focus((n.x + r.x) / 2 + 1, (n.z + r.z) / 2 + 1, v.w > v.h ? 21 : 41);
      }
      if (S.s.tut === TUTORIAL.length) {
        this.act('fertig', []);
        this.ui.toast('<b>Das Werk läuft wieder</b>Ab jetzt gehört die Halle dir. Oben steht immer dein nächstes Ziel.', icon('krone', 'gold'), 7000);
      }
      this.save();
    }
  }

  // ── Antippen und Auswählen ─────────────────────────────────────────────────
  select(id) {
    this.view.sel = id;
  }
  selected() {
    return this.sim.get(this.view.sel);
  }
  tap(px, py) {
    const m = this.mode,
      v = this.view;
    if (m?.type === 'photo') return;
    const h = v.pick(px, py);
    if (m) {
      const g = v.ground(px, py);
      if (g && (m.type === 'build' || m.type === 'layout')) this.ghostTo(g.x, g.z);
      return;
    }
    this.touchCell(h, px, py);
  }
  touchCell(h, px, py) {
    const S = this.sim,
      v = this.view,
      f = S.s.finds.find(f => {
        const p = v.project(f.x + 0.5, 0.4, f.z + 0.5);
        return px !== undefined ? Math.hypot(p.x - px, p.y - py) < 34 : f.x === h.x && f.z === h.z;
      });
    if (f) {
      const r = S.collect(f.id);
      v.sparks(f.x + 0.5, 0.6, f.z + 0.5, 18, [1, 0.85, 0.4], 2.4);
      this.sound.play('fund');
      this.buzz(15);
      if (r.plan) this.ui.toast(`<b>Bauplan: ${D.HELPERS[r.plan].name}</b>In der Werkstatt unter Helfer kannst du ihn bauen`, icon('plan'), 5000);
      else this.ui.plus(f.x + 0.5, 1, f.z + 0.5, r.gears ? `+${r.gears} ${r.gears === 1 ? 'Zahnrad' : 'Zahnräder'}` : '+10 Zahnräder', true);
      return;
    }
    const b = h.b;
    if (!b || b.t === 'band' || b.t === 'kreuzung') {
      this.ui.close();
      this.select(null);
      return;
    }
    if (D.HAND[b.t] && (this.view.sel === b.id || S.s.tut < 3)) this.hand(b);
    this.ui.open('maschine', b.id);
    this.select(b.id);
    this.sound.play('klick');
    // Auswahl nicht unter dem Fenster verstecken
    const p = v.project(b.x + b.size / 2, 1, b.z + b.size / 2),
      side = matchMedia('(min-width:900px),(orientation:landscape) and (max-height:560px)').matches;
    if (side ? p.x > v.w * 0.52 : p.y > v.h * 0.42) v.pan(side ? v.w * 0.3 - p.x : 0, side ? 0 : v.h * 0.3 - p.y);
  }
  hand(b) {
    const S = this.sim,
      v = this.view,
      t = b.t;
    let n = 0;
    if (t === 'h_kohle') {
      n = S.shovel();
      if (n) {
        v.puff(b.x + 1, 0.7, b.z + 1.2, 3, { s: 0.14, c: [0.3, 0.3, 0.32], a: 0.5, l: 0.8 });
      }
    } else if (t === 'h_ventil') {
      if (S.s.valve < D.VALVE_MAX) {
        S.turnValve();
        n = 1;
        v.puff(b.x + 0.4, 1.2, b.z + 0.8, 5, { v: 1.6, s: 0.1, g: 0.6, a: 0.5, l: 1 });
      }
    } else {
      n = S.stamp();
      if (n) {
        v.sparks(b.x + 1, 0.9, b.z + 1, 9);
        v.shake = v.calm ? 0 : 0.03;
      }
    }
    if (!n) {
      this.sound.play('nein');
      this.ui.toast(
        t === 'h_presse' ? 'Keine Kupferbarren mehr' : t === 'h_kohle' ? 'Der Kohlenbestand ist voll' : 'Mehr Druck speichert das Netz nicht',
        icon('voll'),
        1600
      );
      return;
    }
    v.work(t);
    this.sound.play(t);
    this.buzz(12);
    if (t !== 'h_ventil') this.ui.plus(b.x + 1 + Math.random() * 0.5 - 0.25, 1.5, b.z + 1, `+${fmt(n)} ${t === 'h_kohle' ? 'Kohle' : n === 1 ? 'Blech' : 'Bleche'}`);
  }
  longPress(px, py) {
    const h = this.view.pick(px, py);
    if (!h.b || D.HAND[h.b.t] || h.b.t === 'band') return;
    this.buzz(30);
    this.moveStart(h.b);
  }
  moveStart(b) {
    this.ui.close();
    this.select(null);
    this.setMode({ type: 'build', move: b.id, t: b.t, x: b.x, z: b.z, d: b.d, l: b.l });
  }

  // ── Baumodus ───────────────────────────────────────────────────────────────
  sizeOf(t) {
    return D.defOf(t).size;
  }
  setMode(m) {
    this.mode = m;
    const v = this.view;
    v.building = !!m && m.type !== 'photo';
    v.ghost = null;
    v.erase = null;
    this.path = null;
    if (m) {
      this.ui.close();
      this.select(null);
    }
    if (m?.type === 'build' || m?.type === 'layout') this.ghostCheck();
    this.ui.refresh();
    if (m?.type !== 'photo') v.to.tilt = v.to.tilt * (m ? 1 : 1);
  }
  startBuild(t) {
    const S = this.sim,
      v = this.view,
      n = this.sizeOf(t);
    let x = Math.floor(v.cam.x - n / 2 + 0.5),
      z = Math.floor(v.cam.z - n / 2 + 0.5);
    // Bergbau sucht sich selbst den nächsten freien Platz auf einem Vorkommen
    const best = this.nearest(t, x, z);
    if (best) {
      x = best[0];
      z = best[1];
    }
    this.setMode({ type: 'build', t, x, z, d: this.lastDir?.[t] || 0 });
    if (Math.hypot(x - v.to.x, z - v.to.z) > v.to.dist * 0.24) v.focus(x + n / 2, z + n / 2 + 1);
  }
  nearest(t, x, z) {
    const S = this.sim;
    let best = null,
      bd = 1e9;
    const want = D.defOf(t).kind === 'miner',
      seen = want ? D.DEPOSITS.filter(d => S.s.areas.includes(d.area)) : null;
    for (let i = -14; i <= 14; i++)
      for (let j = -14; j <= 14; j++) {
        const X = x + i,
          Z = z + j,
          d = i * i + j * j;
        if (d < bd && !S.check(t, X, Z)) {
          if (want && this.sizeOf(t) === 2) {
            const dep = D.depositAt(X, Z);
            if (!dep || D.depositAt(X + 1, Z + 1) !== dep) continue;
          }
          bd = d;
          best = [X, Z];
        }
      }
    if (!best && seen)
      for (const d of seen) for (let X = d.x; X < d.x + d.w - 1; X++) for (let Z = d.z; Z < d.z + d.h - 1; Z++) if (!best && !S.check(t, X, Z)) best = [X, Z];
    return best;
  }
  ghostTo(x, z) {
    const m = this.mode;
    if (!m) return;
    const w = m.type === 'build' ? this.sizeOf(m.t) : m.plan.w,
      d = m.type === 'build' ? w : m.plan.h,
      X = Math.round(x - w / 2),
      Z = Math.round(z - d / 2);
    if (X === m.x && Z === m.z) return;
    m.x = X;
    m.z = Z;
    this.ghostCheck();
    this.sound.play('klick');
    this.ui.drawBar();
  }
  ghostCheck() {
    const m = this.mode,
      S = this.sim,
      v = this.view;
    if (!m) return;
    if (m.type === 'build') {
      m.error = S.check(m.t, m.x, m.z, m.move ? S.get(m.move) : null);
      v.ghost = { kind: 'build', t: m.t, x: m.x, z: m.z, d: m.d, l: m.l, ok: !m.error && (m.move || S.s.money >= S.cost(m.t)) };
    } else if (m.type === 'layout') {
      m.plan = S.planLayout(m.l, m.x, m.z, m.k);
      v.ghost = { kind: 'layout', x: m.x, z: m.z, plan: m.plan };
    }
  }
  place() {
    const m = this.mode,
      S = this.sim;
    if (!m) return;
    this.ghostCheck();
    if (m.type === 'layout') {
      this.quietBuild = false;
      const r = S.applyLayout(m.plan);
      if (r.error) this.fail(r.error);
      else {
        this.sound.play('bauen');
        this.buzz(30);
        this.ui.toast(`${r.n} Teile gebaut`, icon('haken', 'ok'));
      }
      this.ghostCheck();
      return;
    }
    if (m.move) {
      const r = S.move(m.move, m.x, m.z, m.d);
      if (r.error) {
        this.fail(r.error);
        return;
      }
      this.view.pops.set(m.move, this.view.t);
      this.sound.play('bauen');
      this.setMode(null);
      return;
    }
    const r = S.build(m.t, m.x, m.z, m.d);
    if (r.error) {
      this.fail(r.error);
      return;
    }
    // Gleich das nächste Exemplar daneben anbieten
    const n = this.sizeOf(m.t),
      next =
        [
          [n, 0],
          [0, n],
          [-n, 0],
          [0, -n]
        ]
          .map(([a, b]) => [m.x + a, m.z + b])
          .find(([x, z]) => !S.check(m.t, x, z)) || this.nearest(m.t, m.x, m.z);
    if (next) {
      m.x = next[0];
      m.z = next[1];
    }
    if (S.s.money < S.cost(m.t) && !D.LOGISTICS[m.t]) {
      this.setMode(null);
      if (r.b.def.recipes?.length > 1 || r.b.t === 'arm') this.touchCell({ b: r.b });
      return;
    }
    this.ghostCheck();
    this.ui.refresh();
  }
  fail(text) {
    this.sound.play('nein');
    this.ui.toast(text, icon('zu'), 1800);
    this.buzz(40);
  }
  // Ziehen: Band, Rohr, Abriss, Auswahlrahmen
  drawStart(x, z) {
    this.path = [[x, z]];
    this.drawPlan();
  }
  drawTo(x, z) {
    const p = this.path;
    if (!p) return;
    if (this.mode.type === 'copy') {
      p[1] = [x, z];
      this.drawPlan();
      return;
    }
    let [a, b] = p.at(-1);
    if (a === x && b === z) return;
    // Ein erreichtes Ziel hält fest, solange der Finger nur knapp daneben liegt
    if (this.mode.type === 'belt' && p.length > 2) {
      const e = this.sim.at(a, b);
      if (
        e &&
        e.t !== 'band' &&
        e.t !== 'weiche' &&
        e.t !== 'kreuzung' &&
        this.sim.at(...p[0]) !== e &&
        x >= e.x - 1 &&
        z >= e.z - 1 &&
        x <= e.x + e.size &&
        z <= e.z + e.size &&
        !this.sim.at(x, z)
      )
        return;
    }
    while (a !== x || b !== z) {
      if (Math.abs(x - a) >= Math.abs(z - b)) a += Math.sign(x - a);
      else b += Math.sign(z - b);
      const i = p.findIndex(q => q[0] === a && q[1] === b);
      if (i >= 0 && this.mode.type !== 'erase') p.length = i + 1;
      else p.push([a, b]);
    }
    // Steht etwas im Weg, führt das Band von selbst darum herum
    if (this.mode.type === 'belt') {
      const S = this.sim,
        solid = ([x, z]) => {
          const b = S.at(x, z);
          return b && b.t !== 'band' && b.t !== 'weiche' && b.t !== 'kreuzung';
        },
        first = S.at(...p[0]);
      let i = 0;
      while (i < p.length && solid(p[i]) && S.at(...p[i]) === first) i++;
      const start = Math.max(0, i - 1);
      let j = i;
      while (j < p.length && !solid(p[j])) j++;
      const end = S.at(...p.at(-1));
      if (j < p.length && p.slice(j).some(q => S.at(...q) !== end || !solid(q))) {
        const at = Math.max(start, j - 1),
          way = S.route(p[at], p.at(-1));
        if (way) p.splice(at, p.length, ...way);
      }
    }
    this.sound.play('band', { k: p.length % 16 });
    this.drawPlan();
  }
  drawPlan() {
    const S = this.sim,
      v = this.view,
      p = this.path,
      t = this.mode.type,
      finger = p.at(-1);
    if (t === 'belt') {
      const plan = S.planBelt(S.smooth(p));
      v.ghost = { kind: 'belt', plan, ok: S.s.money >= plan.cost, finger };
    } else if (t === 'pipe') {
      const plan = S.planPipe(S.smooth(p));
      v.ghost = { kind: 'pipe', plan, ok: S.s.money >= plan.cost, finger };
    } else if (t === 'erase') {
      v.ghost = { kind: 'erase', cells: p, finger };
      v.erase = new Set(p.map(([x, z]) => S.at(x, z)?.id).filter(Boolean));
    } else if (t === 'copy') {
      const [a, b] = [p[0], p[1] || p[0]];
      v.ghost = { kind: 'area', x0: Math.min(a[0], b[0]), z0: Math.min(a[1], b[1]), x1: Math.max(a[0], b[0]), z1: Math.max(a[1], b[1]) };
    }
    this.ui.drawBar();
  }
  drawEnd(cancel) {
    const g = this.view.ghost,
      S = this.sim,
      t = this.mode?.type;
    this.path = null;
    this.view.erase = null;
    if (t !== 'copy' || cancel) this.view.ghost = null;
    if (cancel || !g || !t) {
      this.ui.drawBar();
      return;
    }
    if (t === 'belt' || t === 'pipe') {
      const r = t === 'belt' ? S.applyBelt(g.plan) : S.applyPipe(g.plan);
      if (r.error) this.fail(r.error);
      else if (r.ok) {
        this.buzz(20);
        this.sound.play('bauen');
      }
    } else if (t === 'erase') {
      if (S.erase(g.cells)) this.buzz(20);
    } else if (t === 'copy') {
      const w = [g.x0, g.z0, g.x1, g.z1];
      let n = 0;
      for (const b of S.b.values()) if (!D.HAND[b.t] && b.x >= w[0] && b.z >= w[1] && b.x + b.size - 1 <= w[2] && b.z + b.size - 1 <= w[3]) n++;
      if (n) Object.assign(this.mode, { area: w, n, name: `Anlage ${S.s.layouts.length + 1}` });
      else {
        this.view.ghost = null;
        this.fail('Im Rahmen steht nichts Ganzes');
      }
    }
    this.ui.refresh();
  }
  // Tastatur und Gamepad: Zeiger in der Bildmitte
  cursorAt(x, z) {
    const m = this.mode;
    this.view.cursor = m?.type === 'photo' || this.ui.panel || this.ui.modals.length ? null : [x, z];
    if (!m) return;
    if (m.type === 'build' || m.type === 'layout') {
      const c = this.view.cam;
      this.ghostTo(c.x, c.z);
    } else if (this.path) this.drawTo(x, z);
  }
  confirm(pad) {
    const m = this.mode,
      v = this.view,
      x = Math.floor(v.cam.x),
      z = Math.floor(v.cam.z);
    if (this.ui.modals.length) {
      this.ui.modal.querySelector('.btn.go')?.click();
      return;
    }
    if (!m) {
      this.touchCell({ b: this.sim.at(x, z), x, z });
      return;
    }
    if (m.type === 'build' || m.type === 'layout') {
      this.place();
      return;
    }
    if (m.type === 'photo') {
      this.act('foto', ['los']);
      return;
    }
    if (m.area) {
      this.act('planspeichern', []);
      return;
    }
    if (!this.path) this.drawStart(x, z);
    else if (!pad) this.drawEnd();
  }
  confirmEnd() {
    if (this.path && this.path.length > 1) this.drawEnd();
  }
  back() {
    if (this.ui.modals.length) {
      this.act('tafelzu', []);
      return;
    }
    if (this.path) {
      this.drawEnd(true);
      return;
    }
    if (this.mode) {
      this.act('fertig', []);
      return;
    }
    this.ui.close();
  }

  // ── Alle Knöpfe ────────────────────────────────────────────────────────────
  act(a, arg = []) {
    const S = this.sim,
      U = this.ui,
      b = this.selected(),
      snd = this.sound,
      ok = r => {
        snd.play(r ? 'klick' : 'nein');
        return r;
      };
    switch (a) {
      case 'fenster':
        if (this.mode) this.setMode(null);
        if (U.panel?.name === arg[0]) {
          U.close();
          break;
        }
        this.select(null);
        U.open(arg[0]);
        snd.play('klick');
        break;
      case 'zu':
        U.close();
        snd.play('klick');
        break;
      case 'reiter':
        U.tab[arg[0]] = arg[1];
        snd.play('klick');
        U.sheet.querySelector('.body').scrollTop = 0;
        U.refresh();
        U.toOpen();
        break;
      case 'ziel': {
        const g = U.hud && S.s.tut < TUTORIAL.length ? null : (U.goalOpen = !U.goalOpen);
        snd.play('klick');
        break;
      }
      case 'baue':
        this.startBuild(arg[0]);
        snd.play('klick');
        break;
      case 'gesperrt': {
        const d = D.defOf(arg[0]);
        if (d.area && !S.s.areas.includes(d.area)) {
          U.open('bereiche');
        } else {
          U.tab.forschung = d.need[0];
          U.open('forschung');
        }
        snd.play('klick');
        break;
      }
      case 'modus':
        if (this.mode?.type === arg[0]) {
          this.setMode(null);
          break;
        }
        this.setMode({ type: arg[0] });
        snd.play('klick');
        if (arg[0] === 'photo') U.toast('Ziehen und zoomen, dann auslösen', icon('foto'));
        break;
      case 'fertig':
        if (this.mode) {
          this.setMode(null);
          snd.play('klick');
        }
        break;
      case 'drehen':
        if (this.mode?.type === 'build') {
          this.mode.d = (this.mode.d + 1) % 4;
          (this.lastDir ||= {})[this.mode.t] = this.mode.d;
          this.ghostCheck();
        } else if (this.mode?.type === 'layout') {
          this.mode.k = (this.mode.k + 1) % 4;
          this.ghostCheck();
        }
        snd.play('kurbel');
        break;
      case 'setzen':
        this.place();
        break;
      case 'undo':
        if (S.undo()) {
          snd.play('weg');
          this.buzz(12);
          this.ghostCheck();
        } else {
          snd.play('nein');
          if (S.undoStack.length) this.ui.toast('Die Erstattung ist schon ausgegeben');
        }
        break;
      case 'hand':
        if (b) this.hand(b);
        break;
      case 'handauf':
        if (b && ok(S.upgradeHand(b.t))) {
          snd.play('hoch');
          this.view.sparks(b.x + 1, 1.2, b.z + 1, 22, [1, 0.8, 0.35], 2.6);
        }
        break;
      case 'ausbauen':
        if (b && !S.upgrade(b.id)) snd.play('nein');
        break;
      case 'allehoch': {
        const n = b && S.upgradeAll(b.t);
        if (n) U.toast(`${n} Maschinen ausgebaut`, icon('hoch'));
        else snd.play('nein');
        break;
      }
      case 'zeig': {
        const o = S.troubles().find(o => o.k === arg[0]);
        if (!o) break;
        const at = (this.tour = { k: o.k, i: this.tour?.k === o.k ? (this.tour.i + 1) % o.list.length : 0 }),
          m = S.get(o.list[at.i]);
        this.view.focus(m.x + m.size / 2, m.z + m.size / 2, 13);
        this.view.pops.set(m.id, this.view.t);
        snd.play('klick');
        break;
      }
      case 'kurbeln':
        if (b && S.crank(b.id)) {
          snd.play('kurbel');
          b.vp += 0.12;
          this.buzz(8);
        }
        break;
      case 'schalten':
        if (b) {
          S.toggle(b.id);
          snd.play('klick');
        }
        break;
      case 'merke':
        S.pin(arg[0]);
        snd.play('klick');
        break;
      case 'zurueck':
        if (b) {
          b.keep = !b.keep;
          snd.play('klick');
        }
        break;
      case 'verschieben':
        if (b) this.moveStart(b);
        break;
      case 'drehen1':
        if (b) {
          S.rotate(b.id);
          snd.play('kurbel');
        }
        break;
      case 'abriss1':
        if (b) {
          S.remove(b.id);
          U.close();
          U.toast(`${b.def.name} abgebaut, alles erstattet`, icon('zurueck'), 2200);
        }
        break;
      case 'rezept':
        if (b) {
          S.setRecipe(b.id, arg[0]);
          snd.play('klick');
        }
        break;
      case 'filter':
        if (b) {
          S.setFilter(b.id, arg[0]);
          snd.play('klick');
        }
        break;
      case 'helferan':
        if (b) {
          ok(S.assign(b.id, arg[0] || null));
        }
        break;
      case 'verkaufe': {
        const n = arg[1] === 'all' ? Infinity : Number(arg[1]),
          m = S.sellDepot(arg[0], n);
        if (m) {
          snd.play('kasse');
          if (b) U.plus(b.x + 1, 2.4, b.z + 1, '+' + fmt(m), true);
          this.buzz(12);
        }
        break;
      }
      case 'forsche':
        S.doResearch(arg[0]);
        break;
      case 'liefere': {
        const r = S.deliverOrder(Number(arg[0]));
        if (r?.done) U.toast(`<b>Auftrag erfüllt</b>+${fmt(r.reward.money)} Taler`, icon('haken', 'ok'));
        else snd.play('klick');
        break;
      }
      case 'grossliefere': {
        const r = S.deliverBig();
        if (r?.done)
          U.toast(`<b>Großauftrag erfüllt</b>+${fmt(r.reward.money)} Taler${r.reward.got ? `<br>Bauplan: ${D.HELPERS[r.reward.got].name}` : ''}`, icon('haken', 'ok'));
        else snd.play('klick');
        break;
      }
      case 'grossabsage':
        S.dismissBig();
        snd.play('weg');
        break;
      case 'absage':
        S.dismissOrder(Number(arg[0]));
        snd.play('weg');
        break;
      case 'geschichte': {
        const r = S.deliverStory(arg[0]);
        if (r?.done) {
          const plan = r.reward.got;
          U.ask(
            `<div class="flex">${U.constructor.face(arg[0])}<h1 class="grow" style="margin:0;font-size:22px">${PEOPLE[arg[0]].name}</h1></div><p class="quote">${r.text}</p>${U.reward(r.reward)}${plan ? `<p class="gold mt">Bauplan erhalten: ${D.HELPERS[plan].name}</p>` : ''}<div class="mt"><button class="btn go wide" data-do="tafelzu"><span>Gern geschehen</span></button></div>`
          );
        } else snd.play('klick');
        break;
      }
      case 'helferbau':
        S.buildHelper(arg[0]);
        break;
      case 'oeffne':
        S.openArea(arg[0]);
        break;
      case 'gehe': {
        const q = arg[0] === 'grand' ? { x: D.GRAND.x, z: D.GRAND.z - 3, w: 12, h: 12 } : D.AREA[arg[0]];
        U.close();
        this.view.focus(q.x + q.w / 2, q.z + q.h / 2, arg[0] === 'grand' ? 36 : 26);
        break;
      }
      case 'grandliefern': {
        const r = S.deliverGrand();
        if (r?.moved) snd.play('bauen');
        break;
      }
      case 'patentfrage': {
        const n = S.patentGain();
        if (n)
          U.ask(
            `<h1>Patent anmelden?</h1><p>Du bekommst <b class="gold">${n} ${n === 1 ? 'Patent' : 'Patente'}</b> und dauerhaft ${Math.round(n * D.PATENT.bonus * 100)} % höhere Preise. Das Werk beginnt danach von vorn. Helfer, Geschichten, Baupläne und die Große Maschine bleiben.</p><div class="flex mt"><button class="btn grow" data-do="tafelzu"><span>Noch nicht</span></button><button class="btn go grow" data-do="patentja"><span>Anmelden</span></button></div>`
          );
        break;
      }
      case 'patentja':
        U.shut();
        this.view.sel = null;
        S.prestige();
        this.save();
        break;
      case 'patentkauf':
        if (ok(S.buyPatent(arg[0]))) snd.play('hoch');
        break;
      case 'woche': {
        const n = S.claimWeekly(Number(arg[0]));
        if (n) {
          snd.play('kasse');
          U.toast(`+${n} seltene Zahnräder`, icon('rad'));
        }
        break;
      }
      case 'planspeichern': {
        const m = this.mode;
        if (!m?.area) break;
        const name = (document.getElementById('lname')?.value || m.name).trim().slice(0, 24) || 'Anlage',
          l = S.copyLayout(...m.area, name);
        this.setMode(null);
        if (l) {
          snd.play('ziel');
          U.toast(`Bauplan „${name.replace(/[<>&]/g, '')}“ gespeichert`, icon('kopie'));
          U.open('plaene');
        }
        break;
      }
      case 'planbauen': {
        const l = S.s.layouts.find(l => l.id === Number(arg[0]));
        if (l) {
          const c = this.view.cam;
          this.setMode({ type: 'layout', l, k: 0, x: Math.round(c.x - l.w / 2), z: Math.round(c.z - l.h / 2), plan: S.planLayout(l, 0, 0, 0) });
          snd.play('klick');
        }
        break;
      }
      case 'planweg':
        S.s.layouts = S.s.layouts.filter(l => l.id !== Number(arg[0]));
        snd.play('weg');
        break;
      case 'schalter': {
        const k = arg[0];
        this.set[k] = !this.set[k];
        this.keep();
        snd.play('klick');
        if (k === 'spar') {
          this.view.scale = 1;
          if (this.set.spar) {
            this.view.auto = false;
            this.view.setTier('spar');
          } else this.applyTier();
        }
        if (k === 'ruhig') this.view.calm = this.set.ruhig || calmBox();
        break;
      }
      case 'stufe':
        this.set.tier = arg[0];
        this.set.spar = false;
        this.keep();
        this.applyTier();
        snd.play('klick');
        break;
      case 'foto':
        this.photo(arg[0]);
        break;
      case 'einfuehrung':
        U.close();
        U.intro();
        break;
      case 'neufrage':
        U.ask(
          '<h1>Alles löschen?</h1><p>Dein ganzer Spielstand geht verloren, auch Patente, Helfer und Erfolge. Das lässt sich nicht rückgängig machen.</p><div class="flex mt"><button class="btn grow go" data-do="tafelzu"><span>Behalten</span></button><button class="btn bad grow" data-do="neuja"><span>Löschen</span></button></div>'
        );
        break;
      case 'neuja':
        this.wiped = true;
        localStorage.removeItem(SAVE);
        location.reload();
        break;
      case 'tafelzu':
        U.shut();
        snd.play('klick');
        break;
      case 'debug':
        if (this.debug) this.cheat(arg[0]);
        break;
      case 'grund':
        this.why(...arg);
        break;
    }
  }
  why([a, x]) {
    const S = this.sim,
      b = this.selected();
    let t = '';
    if (a === 'ausbauen' && b) {
      const c = S.upgradeCost(b);
      t = S.s.money < c.money ? `Es fehlen ${fmt(c.money - S.s.money)} Taler` : 'Es fehlen seltene Zahnräder';
    } else if (a === 'handauf' && b) t = `Es fehlen ${fmt(S.handCost(b.t) - S.s.money)} Taler`;
    else if (a === 'forsche') t = S.s.money < S.researchCost(x) ? `Es fehlen ${fmt(S.researchCost(x) - S.s.money)} Taler` : 'Es fehlen Waren im Lagerbestand';
    else if (a === 'oeffne') t = `Es fehlen ${fmt(S.areaCost(x) - S.s.money)} Taler`;
    else if (a === 'setzen') t = this.mode?.error || 'Zu wenig Taler';
    else if (a === 'hand') t = b?.t === 'h_presse' ? 'Keine Kupferbarren mehr' : 'Voll';
    if (t) this.ui.toast(t, '', 1700);
  }
  setting(k, v) {
    this.set[k] = v;
    this.keep();
    this.sound.volume();
  }
  applyTier() {
    const t = this.set.tier;
    this.view.scale = 1;
    this.view.up = 0;
    this.view.setAuto(t);
    if (t === 'auto') this.view.setTier(this.view.touch ? 'mittel' : 'hoch');
  }
  photo(k) {
    const v = this.view,
      w = v.world;
    if (k === 'zeit') {
      w.time += 100;
      this.sound.play('klick');
      return;
    }
    if (k === 'wetter') {
      this.wx = ((this.wx || 0) + 1) % 4;
      w.fix = [null, { rain: 0, fog: 0 }, { rain: 1, fog: 0.2 }, { rain: 0.2, fog: 1 }][this.wx];
      if (w.fix) {
        w.rain = w.fix.rain;
        w.haze = w.fix.fog;
      }
      this.ui.toast(['Wetter wie es kommt', 'Klar', 'Regen', 'Nebel'][this.wx], icon('dampf'), 1300);
      return;
    }
    const c = v.cursor;
    v.cursor = null;
    v.render();
    v.cursor = c;
    this.sound.play('klick');
    v.canvas.toBlob(async blob => {
      if (!blob) return;
      const file = new File([blob], `kesselwerk-${Date.now()}.png`, { type: 'image/png' });
      try {
        if (v.touch && navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file] });
          return;
        }
      } catch {
        return;
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      this.ui.toast('Bild gespeichert', icon('foto'));
    });
  }
  wantPic(name, lvl, done) {
    this.picQ.push([name, lvl, done]);
  }
  makePic([name, lvl, done]) {
    done(this.view.portraitOf(name, lvl));
  }
  cheat(k) {
    const S = this.sim,
      s = S.s;
    s.cheat = 1;
    if (k === 'geld') s.money = Math.max(1e4, s.money * 100);
    if (k === 'raeder') s.gears += 100;
    if (k === 'waren')
      for (const g of D.GOOD_IDS) {
        s.depot[g] = (s.depot[g] || 0) + 500;
        S.produced(g, 1);
      }
    if (k === 'bereiche') {
      s.areas = D.AREAS.map(a => a.id);
      S.changed();
    }
    if (k === 'forschung') {
      s.research = [...D.RESEARCH_IDS];
      S.changed();
    }
    if (k === 'helfer') {
      for (const h of D.HELPER_IDS) s.helpers[h] = Math.max(1, s.helpers[h] || 0);
      S.changed();
    }
    if (k.startsWith('zeit')) this.speed = Number(k.slice(4));
    if (k === 'stunde') {
      const o = S.offline(3600);
      if (o) this.ui.back(o);
    }
    if (k === 'grand') {
      if (s.grand.stage < 6) {
        s.grand.stage++;
        s.grand.have = {};
        S.refresh();
        S.emit('grand', { stage: s.grand.stage });
      }
    }
    if (k === 'tut') s.tut = 5;
    if (k === 'fund') S.spawnFind();
    if (k === 'patent') s.earned = D.PATENT.base * 6 ** (1 / D.PATENT.pow);
    if (k === 'uhr') this.view.world.time += 75;
    this.sound.play('klick');
  }
}
// Kleine laufende Halle für das bewegte Bild im Menü
function demo(S) {
  S.s.research = ['f1', 'f2', 'f3', 'd1'];
  S.changed();
  const B = (t, x, z, d = 0, l = 1, o) => {
      const r = S.build(t, x, z, d, o);
      if (r.b) r.b.l = l;
      return r.b;
    },
    P = (...pts) => {
      const p = [];
      for (let i = 0; i + 1 < pts.length; i++) {
        let [a, b] = pts[i];
        const [c, d] = pts[i + 1];
        while (a !== c || b !== d) {
          p.push([a, b]);
          a += Math.sign(c - a);
          b += Math.sign(d - b);
        }
      }
      p.push(pts.at(-1));
      return p;
    };
  B('schaufel', 1, 3, 0, 2);
  B('schaufel', 3, 3, 0, 3);
  B('schaufel', 1, 9, 0, 1);
  B('schaufel', 3, 9, 0, 2);
  B('ofen', 8, 7, 0, 3);
  B('presse', 12, 8, 0, 3);
  B('kessel', 7, 11, 0, 4);
  B('pumpe', 10, 12, 0, 2);
  B('ziehbank', 13, 12, 0, 5);
  for (const p of [P([5, 4], [6, 4], [6, 7], [8, 7]), P([5, 10], [6, 10], [6, 8], [8, 8]), P([10, 8], [12, 8]), P([14, 8], [15, 8], [15, 7], [16, 7])])
    S.applyBelt(S.planBelt(p));
  S.applyPipe(S.planPipe(P([9, 11], [13, 11], [13, 10])));
  for (const b of S.machines) if (b.t === 'kessel') b.inv.kohle = 9999;
  S.s.depot.kupferblech = 90;
  S.changed();
}
export { demo };

const pixel = () => {
  if (!document.createElement('canvas').getContext('webgl2')) {
    document.getElementById('load').innerHTML =
      '<div class="lw" style="padding:24px"><p>Dieses Gerät kann das Kesselwerk leider nicht darstellen. Es braucht WebGL 2.</p></div>';
    say('szene-zu-schwer');
    return false;
  }
  return true;
};
if (pixel())
  requestAnimationFrame(() =>
    setTimeout(() => {
      const g = new Game();
      if (q.has('debug') || q.has('test')) window.KW = g;
    }, 20)
  );
