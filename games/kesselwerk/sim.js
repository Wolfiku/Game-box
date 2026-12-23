// ── Kesselwerk: Simulation ───────────────────────────────────────────────────
// Fester Takt, eigener Zufall, kein DOM, kein Three.js. Gleicher Spielstand und gleiche Befehle
// ergeben immer dasselbe Ergebnis. Die Darstellung liest nur, verändert wird über die Methoden von Sim.

import * as D from './data.js';
import { PEOPLE, PERSON_IDS, SMALL, BIG_TEXT } from './story.js';

const { GOODS, GOOD_IDS, RECIPES, MACHINES, LOGISTICS, HAND, TICK } = D;
export const DX = [0, 1, 0, -1], DZ = [-1, 0, 1, 0]; // 0 Norden, 1 Osten, 2 Süden, 3 Westen
export const X0 = -18, Z0 = 0, COLS = 62, ROWS = 36;
const DT = 1 / TICK, GAP = 0.25, SLOTS = 4;
export const cell = (x, z) => x < X0 || z < Z0 || x >= X0 + COLS || z >= Z0 + ROWS ? -1 : (z - Z0) * COLS + (x - X0);
export const uncell = c => [c % COLS + X0, Math.floor(c / COLS) + Z0];
export const GOOD_INDEX = Object.fromEntries(GOOD_IDS.map((g, i) => [g, i]));
// Zustand einer Maschine: warum sie gerade steht
export const RUN = 0, MISSING = 1, NO_STEAM = 2, FULL = 3, IDLE = 4, NO_WATER = 5;

export const isBeltLike = t => t === 'band' || t === 'weiche' || t === 'kreuzung';
const isMachine = t => t in MACHINES;
const round = (n, k = 1000) => Math.round(n * k) / k;

export function freshState(seed = 1) {
  return {
    v: 1, tick: 0, rng: seed >>> 0 || 1, money: 0, earned: 0, earnedAll: 0, best: 0,
    depot: { kupfer: 12 }, hand: { h_kohle: 0, h_ventil: 0, h_presse: 0 }, valve: 0,
    areas: ['alt'], research: [], buildings: [], pipes: [], nextId: 1,
    helpers: {}, plans: {}, gears: 0, finds: [], nextFind: 45 * TICK, findCount: 0,
    fame: 0, story: Object.fromEntries(PERSON_IDS.map(p => [p, 0])), orders: [], nextOrder: 240 * TICK,
    patents: 0, patentsAll: 0, patentLvl: {}, prestiges: 0,
    grand: { stage: 0, have: {}, over: 0 }, big: null, nextBig: 0, demand: null, nextDemand: 600 * TICK,
    ach: [], stats: {}, made: {}, layouts: [], weekly: null, tut: 0, playTime: 0, flow: null
  };
}

export class Sim {
  constructor(state) {
    this.events = [];          // für Ton, Funken und Meldungen. Die Darstellung leert die Liste
    this.undoStack = [];
    this.group = null;
    this.load(state || freshState());
  }

  // ── Laden und Speichern ────────────────────────────────────────────────────
  load(raw) {
    const s = this.s = { ...freshState(), ...raw };
    this.grid = new Array(COLS * ROWS).fill(null);
    this.pipes = new Set(s.pipes);
    this.b = new Map();
    this.belts = []; this.arms = []; this.machines = []; this.nets = [];
    this.buckets = new Array(12).fill(0); this.bucketAt = 0; this.earnNow = 0;
    this.flowNow = {}; this.flowAvg = {};
    this.rate = s.flow?.rate || 0;
    if (s.flow) { this.buckets.fill(this.rate * 5); this.flowAvg = { ...s.flow.goods }; }
    this.kinds = new Set(Object.keys(s.made));
    for (const row of s.buildings) {
      const b = this.revive(row);
      if (b) this.insert(b);
    }
    for (const id in HAND) if (![...this.b.values()].some(b => b.t === id)) this.insert(this.make(id, HAND[id].x, HAND[id].z, 0));
    this.undoStack.length = 0;
    this.changed();
  }
  save() {
    const s = this.s;
    s.pipes = [...this.pipes];
    s.buildings = [...this.b.values()].map(b => this.pack(b));
    s.flow = { rate: round(this.rate), goods: Object.fromEntries(Object.entries(this.flowAvg).filter(([, v]) => Math.abs(v) > 0.001).map(([k, v]) => [k, round(v)])) };
    for (const g in s.depot) s.depot[g] = round(s.depot[g]);
    s.money = round(s.money, 100); s.valve = round(s.valve, 100);
    return s;
  }
  pack(b) {
    const o = { i: b.id, t: b.t, x: b.x, z: b.z, d: b.d };
    if (b.l > 1) o.l = b.l;
    if (b.paid) o.c = round(b.paid, 100);
    if (b.gp) o.g = b.gp;
    if (b.r) o.r = b.r;
    if (b.flt) o.f = b.flt;
    if (b.h) o.h = b.h;
    if (b.off) o.s = 1;
    if (b.keep === false) o.o = 1;
    if (b.inv && Object.keys(b.inv).length) o.n = Object.fromEntries(Object.entries(b.inv).map(([k, v]) => [k, round(v)]));
    if (b.out) o.u = b.out;
    if (b.og) o.v = b.og;
    if (b.prog) o.p = round(b.prog);
    if (b.busy) o.y = 1;
    if (b.P) o.P = round(b.P);
    if (b.c >= 0) { o.a = b.c; o.q = b.n; }
    if (b.items?.length) o.b = b.items.map(i => [i.k, round(i.p, 100), i.f]);
    return o;
  }
  revive(o) {
    if (!D.defOf(o.t)) return null;
    const b = this.make(o.t, o.x, o.z, o.d, o.i);
    b.l = o.l || 1; b.paid = o.c || 0; b.gp = o.g || 0; b.r = o.r || b.r; b.flt = o.f || null; b.h = o.h || null; b.off = !!o.s; b.keep = !o.o;
    if (o.n) b.inv = { ...o.n };
    b.out = o.u || 0; b.og = o.v || null; b.prog = o.p || 0; b.busy = !!o.y; b.P = o.P || 0;
    if (o.a !== undefined) { b.c = o.a; b.n = o.q || 1; }
    if (o.b) b.items = o.b.map(([k, p, f]) => ({ k, p, f, m: 0, o: -1 }));
    return b;
  }
  make(t, x, z, d = 0, id = this.s.nextId++) {
    const def = D.defOf(t), b = { id, t, x, z, d, l: 1, size: def.size, def, paid: 0, gp: 0, r: null, flt: null, h: null, off: false, keep: true };
    if (isMachine(t)) { b.inv = {}; b.out = 0; b.og = null; b.prog = 0; b.busy = false; b.state = IDLE; b.miss = null; b.P = 0; b.spd = 1; b.turn = 0; }
    if (def.recipes) b.r = def.recipes[0];
    if (def.picks) b.r = def.picks[0];
    if (t === 'band' || t === 'weiche' || t === 'kreuzung') { b.items = []; b.w = [-9, -9, -9, -9]; b.lf = -1; b.turn = 0; }
    if (t === 'arm') { b.c = -1; b.prog = 0; b.n = 0; }
    return b;
  }
  insert(b) {
    this.b.set(b.id, b);
    if (b.id >= this.s.nextId) this.s.nextId = b.id + 1;
    for (let dz = 0; dz < b.size; dz++) for (let dx = 0; dx < b.size; dx++) this.grid[cell(b.x + dx, b.z + dz)] = b;
  }
  drop(b) {
    this.b.delete(b.id);
    for (let dz = 0; dz < b.size; dz++) for (let dx = 0; dx < b.size; dx++) this.grid[cell(b.x + dx, b.z + dz)] = null;
  }
  at(x, z) { const c = cell(x, z); return c < 0 ? null : this.grid[c]; }
  get(id) { return this.b.get(id) || null; }
  emit(type, data) { if (this.events.length < 400) this.events.push({ type, ...data }); }
  random() { // mulberry32
    let t = this.s.rng = (this.s.rng + 0x6D2B79F5) >>> 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  stat(name, n = 1) { this.s.stats[name] = (this.s.stats[name] || 0) + n; }

  // ── Werte aus Forschung, Patenten und Helfern ──────────────────────────────
  has(id) { return this.s.research.includes(id); }
  refresh() {
    const m = this.m = { hand: 1, mine: 1, mineDouble: 0, smelt: 1, smeltDouble: 0, mech: 1, mechDouble: 0, build: 1, steam: 1, use: 1, coal: 1, water: 1, valve: 1, belt: 0, arm: 1, sell: 1, gears: 1, offline: D.OFFLINE.eff, speed: 1, research: 1, area: 1 };
    this.unlocked = new Set();
    for (const id of this.s.research) {
      const fx = D.RESEARCH[id]?.fx || {};
      for (const k in fx) {
        if (k === 'unlock') this.unlocked.add(fx[k]);
        else if (/Double|belt|offline/.test(k)) m[k] += fx[k];
        else m[k] *= fx[k];
      }
    }
    const p = k => this.s.patentLvl[k] || 0;
    m.sell *= 1 + 0.2 * p('marke'); m.speed *= 1 + 0.12 * p('norm'); m.steam *= 1 + 0.25 * p('kesselp');
    m.research = Math.max(0.2, 1 - 0.1 * p('wissen')); m.area = Math.max(0.2, 1 - 0.12 * p('grundbuch')); m.offline += 0.05 * p('nacht'); m.gears *= 1 + 0.25 * p('spuer');
    m.sell *= 1 + D.PATENT.bonus * this.s.patentsAll;
    m.sell *= 1 + D.FAME_BONUS * this.rank();
    m.sell *= 1 + D.ACH_BONUS * this.s.ach.length;
    m.sell *= 1 + D.OVERDRIVE.bonus * this.s.grand.over;
    this.beltSpeed = D.BELT_SPEED[Math.min(2, m.belt)];
    this.cap = D.BASE_CAP;
    for (const b of this.b.values()) if (b.t === 'lager') this.cap += D.LAGER_CAP[b.l];
  }
  rank() { let r = 0; while (r + 1 < D.FAME.length && this.s.fame >= D.FAME[r + 1]) r++; return r; }
  price(good) {
    const hot = this.s.demand && this.s.demand.good === good ? D.DEMAND.factor : 1;
    return GOODS[good].v * this.m.sell * hot;
  }
  helperFx(b) {
    if (!b.h) return null;
    const lvl = this.s.helpers[b.h] || 1, fx = D.HELPERS[b.h].fx, k = D.helperPower(lvl), out = {};
    for (const f in fx) out[f] = f === 'r' ? fx[f] : fx[f] * k;
    return out;
  }

  // Nach jedem Umbau: Nachbarn, Rohrnetze und Tempo neu bestimmen
  changed() {
    this.refresh();
    this.belts = []; this.arms = []; this.machines = [];
    for (const b of this.b.values()) {
      if (isBeltLike(b.t)) this.belts.push(b);
      else if (b.t === 'arm') this.arms.push(b);
      else if (isMachine(b.t)) this.machines.push(b);
    }
    // Wohin führt jedes Band?
    for (const b of this.belts) if (b.t === 'band') b.next = this.at(b.x + DX[b.d], b.z + DZ[b.d]);
    // Bänder von vorne nach hinten abarbeiten, dann rücken alle in einem Takt nach
    const seen = new Set(), order = [];
    const visit = b => {
      const stack = [b], chain = [];
      while (stack.length) {
        const c = stack.pop();
        if (seen.has(c.id)) continue;
        seen.add(c.id); chain.push(c);
        if (c.t === 'band') { if (c.next && isBeltLike(c.next.t)) stack.push(c.next); }
        else for (let d = 0; d < 4; d++) { const n = this.at(c.x + DX[d], c.z + DZ[d]); if (n && isBeltLike(n.t) && !(n.t === 'band' && n.d === (d + 2) % 4)) stack.push(n); }
      }
      return chain;
    };
    for (const b of this.belts) if (!seen.has(b.id)) order.unshift(...visit(b).reverse());
    this.belts = order;
    // Kurven erkennen: genau ein Zulauf von der Seite und keiner von hinten
    for (const b of this.belts) if (b.t === 'band') {
      const feeds = d => { const n = this.at(b.x - DX[d], b.z - DZ[d]); return n && ((n.t === 'band' && n.d === d) || (n.t === 'weiche' && d === b.d) || n.t === 'kreuzung'); };
      const left = (b.d + 1) % 4, right = (b.d + 3) % 4;
      const fl = feeds(left) && this.at(b.x - DX[left], b.z - DZ[left]).t === 'band', fr = feeds(right) && this.at(b.x - DX[right], b.z - DZ[right]).t === 'band';
      b.curve = feeds(b.d) || fl === fr ? 0 : fl ? 1 : 2; // 1: kommt aus Richtung "left", 2: aus "right"
      b.start = !feeds(b.d) && !fl && !fr;
    }
    for (const b of this.machines) this.setup(b);
    this.auras();
    this.needs = new Set(this.machines.flatMap(b => b.def.kind === 'boiler' ? ['kohle'] : Object.keys(b.rec?.in || {})));
    this.buildNets();
    this.version = (this.version || 0) + 1;
  }
  setup(b) {
    const def = b.def;
    // Ausgänge: angrenzende Bänder, die nicht in diese Maschine zurückführen
    b.ports = [];
    for (let d = 0; d < 4; d++) for (let i = 0; i < b.size; i++) {
      const x = b.x + (d === 1 ? b.size : d === 3 ? -1 : i), z = b.z + (d === 2 ? b.size : d === 0 ? -1 : i), n = this.at(x, z);
      if (n && (n.t === 'lager' || n.t === 'rampe')) { if (!b.ports.some(p => p[0] === n)) b.ports.push([n, d]); continue; } // direkt daneben geht es ohne Band
      if (!n || !isBeltLike(n.t) || (n.t === 'band' && n.d === (d + 2) % 4) || (n.t === 'kreuzung')) continue;
      let c = n, k = 0;
      while (c && c.t === 'band' && k++ < 300) c = c.next;
      if (c !== b) b.ports.push([n, d]);
    }
    if (def.kind === 'miner') {
      const count = {};
      for (let dz = 0; dz < b.size; dz++) for (let dx = 0; dx < b.size; dx++) { const dep = D.depositAt(b.x + dx, b.z + dz); if (dep) count[dep.good] = (count[dep.good] || 0) + 1; }
      b.r = Object.keys(count).sort((p, q) => count[q] - count[p])[0] || null;
    }
    const fx = this.helperFx(b) || {}, m = this.m;
    const cat = def.cat === 'foerdern' ? 'mine' : def.cat === 'huette' ? 'smelt' : def.cat === 'montage' ? 'build' : 'mech';
    b.base = D.LEVEL_SPEED[b.l] * m.speed * (def.kind === 'boiler' || def.kind === 'pump' ? 1 : m[cat]) * (1 + (fx.speed || 0));
    b.dbl = (cat === 'mine' ? m.mineDouble : cat === 'smelt' ? m.smeltDouble : cat === 'mech' ? m.mechDouble : 0) + (fx.double || 0);
    b.use = (def.steam || 0) * D.LEVEL_STEAM[b.l] * m.use * Math.max(0.1, 1 - (fx.steam || 0));
    b.gearFx = fx.gears || 0;
    if (def.kind === 'boiler') { b.steamOut = def.out * D.LEVEL_SPEED[b.l] * m.steam * (1 + (fx.out || 0)); b.waterUse = def.water * D.LEVEL_SPEED[b.l]; b.burn = def.coal * D.LEVEL_SPEED[b.l] ** 0.8 * m.coal * Math.max(0.1, 1 - (fx.coal || 0)); }
    if (def.kind === 'pump') b.waterOut = def.water * D.LEVEL_SPEED[b.l] * m.water;
    b.rec = def.kind === 'maker' ? RECIPES[b.r] : def.kind === 'miner' || def.kind === 'crane' ? (b.r ? { out: b.r, n: 1, in: {}, t: def.t } : null) : null;
    if (b.og && b.rec && b.og !== b.rec.out && b.out <= 0) b.og = null;
  }
  auras() {
    for (const b of this.machines) b.aura = 0;
    for (const h of this.machines) {
      const fx = this.helperFx(h);
      if (!fx?.aura) continue;
      for (const b of this.machines) {
        if (b === h) continue;
        const dx = Math.max(0, h.x - (b.x + b.size), b.x - (h.x + h.size)), dz = Math.max(0, h.z - (b.z + b.size), b.z - (h.z + h.size));
        if (Math.max(dx, dz) < fx.r) b.aura += fx.aura;
      }
    }
    for (const b of this.machines) b.spd = b.base * (1 + Math.min(1.5, b.aura));
  }

  // ── Rohrnetz ───────────────────────────────────────────────────────────────
  buildNets() {
    const parent = new Map(), find = a => { while (parent.get(a) !== a) { parent.set(a, parent.get(parent.get(a))); a = parent.get(a); } return a; };
    const join = (a, b) => { a = find(a); b = find(b); if (a !== b) parent.set(a, b); };
    for (const c of this.pipes) parent.set('p' + c, 'p' + c);
    const users = [...this.b.values()].filter(b => b.t === 'h_ventil' || b.def.steam || b.def.kind === 'boiler' || b.def.kind === 'pump');
    for (const b of users) parent.set(b.id, b.id);
    for (const c of this.pipes) {
      const [x, z] = uncell(c);
      for (const d of [1, 2]) { const n = cell(x + DX[d], z + DZ[d]); if (n >= 0 && this.pipes.has(n)) join('p' + c, 'p' + n); }
    }
    for (const b of users) {
      for (let dz = -1; dz <= b.size; dz++) for (let dx = -1; dx <= b.size; dx++) {
        const ox = dx < 0 || dx >= b.size, oz = dz < 0 || dz >= b.size;
        if (ox && oz) continue; // Ecken zählen nicht
        const c = cell(b.x + dx, b.z + dz);
        if (c < 0) continue;
        if (this.pipes.has(c)) join(b.id, 'p' + c);
        const n = this.grid[c];
        if (n && n !== b && parent.has(n.id)) join(b.id, n.id);
      }
    }
    const nets = new Map();
    const net = root => { if (!nets.has(root)) nets.set(root, { boilers: [], pumps: [], users: [], valve: false, pipes: [], P: 0, demand: 0, supply: 0, water: 1, dry: false }); return nets.get(root); };
    for (const b of users) {
      const n = net(find(b.id));
      b.net = n;
      if (b.t === 'h_ventil') n.valve = true;
      else if (b.def.kind === 'boiler') n.boilers.push(b);
      else if (b.def.kind === 'pump') n.pumps.push(b);
      else n.users.push(b);
      n.P = Math.max(n.P, b.P || 0);
    }
    this.pipeNet = new Map();
    for (const c of this.pipes) { const n = net(find('p' + c)); n.pipes.push(c); this.pipeNet.set(c, n); }
    this.nets = [...nets.values()];
  }
  valvePower() { return D.HAND_LEVELS.h_ventil.power[this.s.hand.h_ventil] * this.m.valve; }
  tickNets() {
    const s = this.s;
    if (s.valve > 0) s.valve = Math.max(0, s.valve - DT);
    for (const n of this.nets) {
      let water = 0, need = 0, steam = 0, demand = 0;
      for (const p of n.pumps) { p.state = p.off ? IDLE : RUN; if (!p.off) water += p.waterOut; }
      for (const b of n.boilers) if (!b.off && (b.inv.kohle || 0) > 0) need += b.waterUse;
      n.water = need > 0 ? Math.min(1, water / need) : water > 0 ? 1 : 0;
      for (const b of n.boilers) {
        const fire = !b.off && (b.inv.kohle || 0) > 0;
        if (fire && n.water > 0) steam += b.steamOut * n.water;
        b.state = b.off ? IDLE : !fire ? MISSING : n.water <= 0 ? NO_WATER : RUN;
        b.miss = b.state === MISSING ? 'kohle' : null;
      }
      if (n.valve && s.valve > 0) steam += this.valvePower();
      for (const u of n.users) if (u.want) demand += u.use;
      n.demand = demand; n.supply = steam;
      const target = steam <= 0 ? 0 : demand > 0 ? Math.min(1.25, steam / demand) : 1.25;
      n.P += (target - n.P) * 0.09;
      if (n.P < 0.004) n.P = 0;
      const load = steam > 0 ? Math.max(0.12, Math.min(1, demand / steam)) : 0;
      for (const b of n.boilers) {
        b.load = b.state === RUN ? load : 0;
        if (b.state === RUN) b.inv.kohle = Math.max(0, b.inv.kohle - b.burn * load * DT);
        b.P = n.P;
      }
      for (const u of n.users) u.P = n.P;
    }
  }

  // ── Warenfluss ─────────────────────────────────────────────────────────────
  // Nimmt das Ziel diese Ware an? md: Bewegungsrichtung der Ware
  can(b, good, md, from) {
    if (!b) return false;
    switch (b.t) {
      case 'band': {
        if (md === (b.d + 2) % 4) return false;
        const last = b.items[b.items.length - 1];
        if (b.items.length >= SLOTS || (last && last.p < GAP)) { b.w[md] = this.s.tick; return false; }
        if (b.lf === md && b.w.some((t, d) => d !== md && t >= this.s.tick - 2)) { b.w[md] = this.s.tick; return false; } // Reißverschluss
        return true;
      }
      case 'weiche': { const last = b.items[b.items.length - 1]; return b.items.length < 2 && (!last || last.p >= 0.45) && !(b.d === (md + 2) % 4); }
      case 'kreuzung': { let n = 0, min = 1; for (const i of b.items) if (i.f === md) { n++; min = Math.min(min, i.p); } return n < SLOTS && min >= GAP; }
      case 'lager': return b.keep || from !== 'arm' || (this.s.depot[good] || 0) < this.cap; // Bänder liefern immer, Arme warten auf Wunsch
      case 'rampe': return true;
      default:
        if (!isMachine(b.t)) return false;
        if (b.def.kind === 'boiler') return good === 'kohle' && (b.inv.kohle || 0) < 8 * D.LEVEL_SPEED[b.l] ** 0.8;
        // Fehlt etwas anderes, geht Überzähliges weiter in den Bestand. So verstopft kein gemischtes Band
        return b.def.kind === 'maker' && b.rec && good in b.rec.in && ((b.inv[good] || 0) < this.inCap(b, good) || (from !== 'arm' && b.state === MISSING && b.miss !== good));
    }
  }
  // Steht vor dieser Maschine eine Ware auf dem Band, mit der sie nichts anfangen kann?
  wrong(b) {
    if (b.def.kind !== 'maker' && b.def.kind !== 'boiler') return null;
    for (let d = 0; d < 4; d++) for (let i = 0; i < b.size; i++) {
      const n = this.at(b.x + (d === 1 ? b.size : d === 3 ? -1 : i), b.z + (d === 2 ? b.size : d === 0 ? -1 : i));
      if (n?.t !== 'band' || n.d !== (d + 2) % 4 || !n.items[0] || n.items[0].p < 1) continue;
      const g = GOOD_IDS[n.items[0].k]; if (b.def.kind === 'boiler' ? g !== 'kohle' : !(b.rec && g in b.rec.in)) return g;
    }
    return null;
  }
  inCap(b, good) { return b.rec.in[good] * Math.max(D.IN_CAP, Math.ceil(b.spd / b.rec.t * 2) + 1); }
  give(b, good, md, p = 0) {
    switch (b.t) {
      case 'band': b.items.push({ k: GOOD_INDEX[good], p, f: md, m: 0, o: -1 }); b.lf = md; b.w[md] = -9; break;
      case 'weiche': case 'kreuzung': b.items.push({ k: GOOD_INDEX[good], p, f: md, m: 0, o: -1 }); break;
      case 'lager': this.store(good, 1, b); break;
      case 'rampe':
        // Jedes dritte Stück wandert in den Bestand, solange dort wenig liegt. Sonst käme man vor dem ersten Lager an nichts heran
        if (b.keep && (this.s.depot[good] || 0) < D.RAMP.upTo && (b.turn = (b.turn || 0) + 1) % D.RAMP.every === 0) { this.store(good, 1); this.flowNow[good] = (this.flowNow[good] || 0) + 1; } else this.sell(good, 1, true, b);
        break;
      default:
        if (b.rec && (b.inv[good] || 0) >= this.inCap(b, good)) this.store(good, 1, b); else b.inv[good] = (b.inv[good] || 0) + 1;
    }
  }
  store(good, n, lager = null) {
    const have = this.s.depot[good] || 0, room = Math.max(0, this.cap - have), put = Math.min(n, room);
    this.s.depot[good] = have + put;
    if (lager) this.flowNow[good] = (this.flowNow[good] || 0) + put;
    if (put < n && lager) this.sell(good, n - put, true, lager, 0.5); // Überschuss geht zum halben Preis weg
    return put;
  }
  take(good, n) {
    const have = this.s.depot[good] || 0;
    if (have < n) return false;
    this.s.depot[good] = have - n;
    return true;
  }
  sell(good, n, auto, b, factor = 1) {
    const s = this.s, gain = this.price(good) * n * factor;
    s.money += gain; s.earned += gain; s.earnedAll += gain;
    this.stat('sold', n);
    if (s.demand?.good === good) this.stat('hotSold', n);
    if (auto) this.earnNow += gain;
    if (b) this.emit('sell', { x: b.x + b.size / 2, z: b.z + b.size / 2, gain, good });
    return gain;
  }
  tickBelt(b) {
    const v = this.beltSpeed * DT, items = b.items;
    if (b.t === 'band') {
      for (let i = 0; i < items.length; i++) {
        const it = items[i], was = it.p;
        let p = was + v;
        if (i > 0) p = Math.min(p, items[i - 1].p - GAP);
        else {
          const n = b.next;
          if (p >= 1) {
            const good = GOOD_IDS[it.k];
            if (n && this.can(n, good, b.d)) {
              if (n.t === 'band' || n.t === 'weiche' || n.t === 'kreuzung') { this.give(n, good, b.d, p - 1); n.items[n.items.length - 1].m = v; }
              else this.give(n, good, b.d);
              items.shift(); i--;
              continue;
            }
            p = 1;
          }
          if (n && n.t === 'band' && n.d !== (b.d + 2) % 4 && n.items.length) { const last = n.items[n.items.length - 1].p; if (last < GAP) p = Math.min(p, 1 + last - GAP); }
        }
        if (p < was) p = was;
        it.p = p; it.m = p - was;
      }
    } else if (b.t === 'weiche') {
      for (let i = 0; i < items.length; i++) {
        const it = items[i], was = it.p;
        let p = was + v;
        if (i > 0) p = Math.min(p, Math.max(was, items[i - 1].p - 0.45));
        if (p >= 0.5 && it.o < 0) { it.o = this.pickExit(b, it); if (it.o < 0) p = Math.min(p, 0.5); }
        if (p >= 1) {
          const n = this.at(b.x + DX[it.o], b.z + DZ[it.o]), good = GOOD_IDS[it.k];
          if (n && this.can(n, good, it.o)) { this.give(n, good, it.o, isBeltLike(n.t) ? p - 1 : 0); if (n.items) n.items[n.items.length - 1].m = v; items.splice(i--, 1); continue; }
          p = 1;
          const other = this.pickExit(b, it); // Weg versperrt: anderen Ausgang nehmen
          if (other >= 0 && other !== it.o) { it.o = other; p = 0.5; it.p = 0.5; it.m = 0; continue; }
        }
        it.p = p; it.m = Math.max(0, p - was);
      }
    } else {
      const lead = [2, 2, 2, 2];
      for (let i = 0; i < items.length; i++) {
        const it = items[i], was = it.p;
        let p = Math.min(was + v, lead[it.f] - GAP);
        if (p >= 1) {
          const n = this.at(b.x + DX[it.f], b.z + DZ[it.f]), good = GOOD_IDS[it.k];
          if (n && this.can(n, good, it.f)) { this.give(n, good, it.f, isBeltLike(n.t) ? p - 1 : 0); if (n.items) n.items[n.items.length - 1].m = v; items.splice(i--, 1); continue; }
          p = 1;
        }
        if (p < was) p = was;
        it.p = p; it.m = p - was; lead[it.f] = p;
      }
    }
  }
  pickExit(b, it) {
    const good = GOOD_IDS[it.k];
    let list = [b.d, (b.d + 1) % 4, (b.d + 3) % 4];
    if (b.flt) list = b.flt === good ? [b.d] : [(b.d + 1) % 4, (b.d + 3) % 4];
    for (let i = 0; i < list.length; i++) {
      const d = list[(b.turn + i) % list.length];
      if (d === (it.f + 2) % 4) continue;
      const n = this.at(b.x + DX[d], b.z + DZ[d]);
      if (n && n.t !== 'arm' && this.can(n, good, d)) { b.turn = (b.turn + i + 1) % 12; return d; }
    }
    return -1;
  }
  tickArm(b) {
    const step = DT / D.ARM_TIME * this.m.arm;
    const src = this.at(b.x - DX[b.d], b.z - DZ[b.d]), dst = this.at(b.x + DX[b.d], b.z + DZ[b.d]);
    b.state = RUN;
    if (b.c < 0) {
      if (b.prog > 0) { b.prog += step; if (b.prog >= 1) b.prog = 0; return; }
      const good = this.armPick(b, src, dst);
      if (!good) { b.state = IDLE; return; }
      b.c = GOOD_INDEX[good]; b.prog = step; b.got = this.s.tick; b.n = 1;
      // Je weiter die Maschine ausgebaut ist, desto mehr greift der Arm auf einmal
      const most = this.armStack(src, dst), room = isMachine(dst.t) && dst.rec ? this.inCap(dst, good) - (dst.inv[good] || 0) : most;
      while (b.n < Math.min(most, room) && this.armPick(b, src, dst, good)) b.n++;
    } else if (b.prog < 0.5) b.prog = Math.min(0.5, b.prog + step);
    else {
      const good = GOOD_IDS[b.c];
      while (b.n > 0 && dst && dst.t !== 'arm' && this.can(dst, good, b.d, dst.t === 'lager' ? 'arm' : undefined)) {
        if (dst.t === 'rampe' && src?.t === 'lager') this.sell(good, 1, true, dst); else this.give(dst, good, b.d, dst.t === 'band' ? 0.3 : 0);
        if (dst.t === 'band') this.sortLast(dst);
        b.n--;
      }
      if (b.n > 0) b.state = FULL; else { b.c = -1; b.prog += step; }
    }
  }
  armStack(src, dst) {
    if (isBeltLike(src.t) || isBeltLike(dst.t)) return 1;
    return D.ARM_STACK[Math.max(isMachine(src.t) ? src.l : 0, isMachine(dst.t) ? dst.l : 0)];
  }
  // Vorgemerkte Forschung: Ihre Waren bleiben im Bestand liegen
  reserve(g) { return this.s.pin && D.RESEARCH[this.s.pin]?.g[g] || 0; }
  pin(id) { this.s.pin = this.s.pin === id || this.has(id) ? null : id; }
  // Was der Bestand behalten soll: Zutaten laufender Rezepte, offene Aufträge, Geschichten, Große Maschine, Vorgemerktes
  spare(g) {
    const s = this.s; let keep = this.reserve(g);
    if (this.needs.has(g)) keep = Math.max(keep, this.cap * 0.4);
    let due = 0; for (const o of s.orders) if (o.g === g) due += o.n - o.have;
    if (s.big?.g[g]) due += s.big.g[g] - (s.big.have[g] || 0);
    for (const w of PERSON_IDS) { const q = this.storyOf(w); if (q?.open && q.part.g[g]) due += q.part.g[g] - (q.have[g] || 0); }
    if (s.areas.includes('guss') && s.grand.stage < 6) due += Math.max(0, (this.grandWant()[g] || 0) - (s.grand.have[g] || 0));
    return Math.min(this.cap * 0.9, Math.max(keep, due));
  }
  // Der wertvollste Überschuss im Bestand
  surplus() {
    let best = null, top = 0;
    for (const g of GOOD_IDS) { const n = this.s.depot[g] || 0; if (n < 1) continue; const v = this.price(g); if (v > top && n >= 1 + this.spare(g)) { best = g; top = v; } }
    return best;
  }
  sortLast(b) { b.items.sort((p, q) => q.p - p.p); }
  armPick(b, src, dst, only = null) {
    if (!src || !dst || dst.t === 'arm' || src.t === 'arm') return null;
    const ok = good => (!only || only === good) && (!b.flt || b.flt === good) && this.can(dst, good, b.d, 'arm');
    if (src.t === 'lager') {
      // Zur Rampe ohne Filter: der wertvollste Überschuss
      if (!b.flt && dst.t === 'rampe') { const g = only ? ((this.s.depot[only] || 0) >= 1 + this.spare(only) ? only : null) : this.surplus(); if (!g || !ok(g)) return null; this.s.depot[g]--; this.flowNow[g] = (this.flowNow[g] || 0) - 1; return g; }
      // Aus dem Lager nur, was gebraucht wird. Für Bänder muss ein Filter sagen, was
      let list = b.flt ? [b.flt] : [];
      if (!b.flt && isMachine(dst.t)) list = dst.def.kind === 'boiler' ? ['kohle'] : dst.rec ? Object.keys(dst.rec.in).sort((p, q) => (dst.inv[p] || 0) / dst.rec.in[p] - (dst.inv[q] || 0) / dst.rec.in[q]) : [];
      for (const g of list) if ((this.s.depot[g] || 0) >= 1 + this.reserve(g) && ok(g)) { this.s.depot[g]--; this.flowNow[g] = (this.flowNow[g] || 0) - 1; return g; }
      return null;
    }
    if (isMachine(src.t)) { if (src.out >= 1 && src.og && ok(src.og)) { src.out--; return src.og; } return null; }
    if (src.items) for (let i = 0; i < src.items.length; i++) { const g = GOOD_IDS[src.items[i].k]; if (src.items[i].p >= 0.2 && ok(g)) { src.items.splice(i, 1); return g; } }
    return null;
  }
  tickMachine(b) {
    const kind = b.def.kind;
    if (kind === 'boiler' || kind === 'pump') return;
    if (b.out >= 1 && b.ports.length) {
      const tries = Math.min(b.ports.length, 4);
      for (let i = 0; i < tries && b.out >= 1; i++) {
        const [n, d] = b.ports[(b.turn + i) % b.ports.length];
        if (n.t === 'lager' || n.t === 'rampe') { while (b.out >= 1 && this.can(n, b.og, d, 'arm')) { this.give(n, b.og, d); b.out--; } continue; }
        if (this.can(n, b.og, d)) { this.give(n, b.og, d); b.out--; b.turn = (b.turn + i + 1) % b.ports.length; if (!i) break; }
      }
    }
    const rec = b.rec;
    b.want = false; b.miss = null;
    if (b.off || !rec) { b.state = IDLE; return; }
    if (b.out <= 0) b.og = rec.out;
    const cap = rec.n * Math.max(4, Math.ceil(b.spd / rec.t) + 2);
    if (!b.busy) {
      if (b.og !== rec.out || b.out + rec.n > cap) { b.state = FULL; return; }
      for (const g in rec.in) if ((b.inv[g] || 0) < rec.in[g]) { b.state = MISSING; b.miss = g; return; }
      for (const g in rec.in) b.inv[g] -= rec.in[g];
      b.busy = true;
    }
    b.want = true;
    const f = b.use > 0 ? Math.min(1, b.P) : 1;
    b.f = f;
    if (f < 0.03) { b.state = NO_STEAM; return; }
    b.state = RUN;
    b.prog += b.spd * f * DT / rec.t;
    let guard = 0;
    while (b.prog >= 1 && guard++ < 20) {
      b.prog -= 1;
      this.finish(b, rec);
      let more = b.out + rec.n <= cap;
      if (more) for (const g in rec.in) if ((b.inv[g] || 0) < rec.in[g]) { more = false; break; }
      if (!more) { b.busy = false; b.prog = 0; break; }
      for (const g in rec.in) b.inv[g] -= rec.in[g];
    }
  }
  finish(b, rec) {
    let n = rec.n;
    if (b.dbl > 0 && this.random() < b.dbl) n *= 2;
    b.out += n; b.og = rec.out;
    b.beat = (b.beat || 0) + 1;
    this.produced(rec.out, n);
    if (b.gearFx && this.random() < 0.0006 * (1 + b.gearFx * 10)) { this.s.gears++; this.emit('gear', { x: b.x + b.size / 2, z: b.z + b.size / 2 }); }
    if (rec.out === 'luftschiff') this.emit('airship', { b });
  }
  produced(good, n) {
    this.s.made[good] = (this.s.made[good] || 0) + n;
    if (!this.kinds.has(good)) { this.kinds.add(good); this.emit('firstGood', { good }); }
  }

  // ── Takt ───────────────────────────────────────────────────────────────────
  tick() {
    const s = this.s;
    s.tick++;
    this.tickNets();
    for (const b of this.belts) this.tickBelt(b);
    // Erst abliefern, dann greifen: Wer am längsten nichts bekommen hat, darf bei knapper Ware zuerst
    const idle = [];
    for (const b of this.arms) if (b.c < 0 && b.prog <= 0) idle.push(b); else this.tickArm(b);
    idle.sort((p, q) => (p.got || 0) - (q.got || 0) || p.id - q.id);
    for (const b of idle) this.tickArm(b);
    for (const b of this.machines) this.tickMachine(b);
    if (s.tick % (5 * TICK) === 0) this.measure();
    if (s.tick % TICK === 0) this.second();
  }
  run(seconds) { for (let i = 0; i < seconds * TICK; i++) this.tick(); }
  measure() {
    this.buckets[this.bucketAt = (this.bucketAt + 1) % 12] = this.earnNow;
    this.earnNow = 0;
    this.rate = this.buckets.reduce((a, b) => a + b, 0) / 60;
    if (this.rate > this.s.best) this.s.best = this.rate;
    for (const g of new Set([...Object.keys(this.flowNow), ...Object.keys(this.flowAvg)])) this.flowAvg[g] = (this.flowAvg[g] || 0) * 0.9 + (this.flowNow[g] || 0) / 5 * 0.1;
    this.flowNow = {};
  }
  second() {
    const s = this.s;
    s.playTime++;
    // Auslastung der letzten halben Minute und der letzte Grund für Stillstand
    for (const b of this.machines) {
      const run = b.state === RUN ? (b.use ? Math.min(1, b.f || 0) : 1) : 0;
      b.load = (b.load ?? 1) + (run - (b.load ?? 1)) * 0.05;
      if (run < 0.95) { b.why = b.state === RUN ? NO_STEAM : b.state; b.whyG = b.state === MISSING ? this.wrong(b) || b.miss : null; b.whyW = b.state === MISSING && !!this.wrong(b); }
    }
    if (s.demand && s.tick >= s.demand.until) { s.demand = null; }
    if (!s.demand && s.tick >= s.nextDemand) {
      const list = Object.keys(s.made).filter(g => GOODS[g].t !== 'roh');
      s.nextDemand = s.tick + (D.DEMAND.time + this.between(D.DEMAND.gap)) * TICK;
      if (list.length) { s.demand = { good: list[Math.floor(this.random() * list.length)], until: s.tick + D.DEMAND.time * TICK }; this.emit('demand', { good: s.demand.good }); }
    }
    if (s.tick >= s.nextFind) {
      s.nextFind = s.tick + Math.round(this.between(D.FIND.gap) / this.m.gears) * TICK;
      if (s.finds.length < D.FIND.max) this.spawnFind();
    }
    if (s.areas.length > 1 && !s.big) { if (!s.nextBig) s.nextBig = s.tick + D.BIG.first * TICK; else if (s.tick >= s.nextBig) this.newBig(); }
    if (s.tick >= s.nextOrder) {
      s.nextOrder = s.tick + this.between([50, 110]) * TICK;
      if (s.orders.length < 3) this.newOrder();
    }
    this.checkAchievements();
  }
  between([a, b]) { return Math.round(a + this.random() * (b - a)); }

  // ── Fundstücke ─────────────────────────────────────────────────────────────
  spawnFind() {
    const s = this.s;
    for (let i = 0; i < 40; i++) {
      const a = D.AREA[s.areas[Math.floor(this.random() * s.areas.length)]];
      const x = a.x + 1 + Math.floor(this.random() * (a.w - 2)), z = a.z + 1 + Math.floor(this.random() * (a.h - 2));
      if (this.at(x, z) || s.finds.some(f => f.x === x && f.z === z)) continue;
      s.findCount++;
      const plan = s.findCount % D.FIND.planEvery === 0;
      s.finds.push({ id: s.findCount, x, z, plan });
      this.emit('find', { x: x + 0.5, z: z + 0.5, plan });
      return;
    }
  }
  collect(id) {
    const s = this.s, i = s.finds.findIndex(f => f.id === id);
    if (i < 0) return null;
    const [f] = s.finds.splice(i, 1);
    this.stat('finds');
    if (f.plan) return { plan: this.addPlan(), x: f.x, z: f.z };
    const n = this.between(D.FIND.gears);
    s.gears += n;
    return { gears: n, x: f.x, z: f.z };
  }
  addPlan() {
    // Je weniger man von einem Helfer hat, desto eher kommt sein Bauplan
    const list = D.HELPER_IDS.filter(h => (this.s.helpers[h] || 0) + (this.s.plans[h] || 0) < D.HELPER_MAX);
    if (!list.length) { this.s.gears += 10; return null; }
    const w = list.map(h => D.RARITY[D.HELPERS[h].r].weight / (1 + 2 * ((this.s.helpers[h] || 0) + (this.s.plans[h] || 0))));
    let pick = this.random() * w.reduce((a, b) => a + b, 0), k = 0;
    while (k < list.length - 1 && (pick -= w[k]) > 0) k++;
    this.s.plans[list[k]] = (this.s.plans[list[k]] || 0) + 1;
    return list[k];
  }
  helperCost(h) { return Math.round(D.RARITY[D.HELPERS[h].r].gears * (1 + 0.6 * (this.s.helpers[h] || 0))); }
  buildHelper(h) {
    const s = this.s, cost = this.helperCost(h);
    if (!(s.plans[h] > 0) || s.gears < cost || (s.helpers[h] || 0) >= D.HELPER_MAX) return false;
    s.plans[h]--; if (!s.plans[h]) delete s.plans[h];
    s.gears -= cost;
    s.helpers[h] = (s.helpers[h] || 0) + 1;
    this.changed();
    this.emit('helper', { h });
    return true;
  }
  helperAt(h) { for (const b of this.b.values()) if (b.h === h) return b; return null; }
  assign(id, h) {
    const b = this.get(id);
    if (!b || !isMachine(b.t)) return false;
    if (h) {
      if (!this.s.helpers[h]) return false;
      const only = D.HELPERS[h].only;
      if (only && !only.includes(b.t)) return false;
      const old = this.helperAt(h);
      if (old) old.h = null;
    }
    b.h = h || null;
    this.changed();
    return true;
  }

  // ── Handarbeit ─────────────────────────────────────────────────────────────
  handPower(id) { return D.HAND_LEVELS[id].power[this.s.hand[id]] * (id === 'h_ventil' ? 1 : this.m.hand); }
  shovel() {
    const n = this.store('kohle', this.handPower('h_kohle'));
    if (n) { this.stat('shovel'); this.produced('kohle', n); }
    return n;
  }
  turnValve() { this.s.valve = Math.min(D.VALVE_MAX, this.s.valve + D.VALVE_SECONDS); this.stat('valve'); return this.valvePower(); }
  stamp() {
    const s = this.s, n = Math.min(this.handPower('h_presse'), Math.floor(s.depot.kupfer || 0), Math.floor(this.cap - (s.depot.kupferblech || 0)));
    if (n <= 0) return 0;
    s.depot.kupfer -= n;
    this.store('kupferblech', n); this.produced('kupferblech', n); this.stat('stamp');
    return n;
  }
  handCost(id) { return D.HAND_LEVELS[id].cost[this.s.hand[id]] ?? null; }
  upgradeHand(id) {
    const c = this.handCost(id);
    if (c === null || this.s.money < c) return false;
    this.s.money -= c; this.s.hand[id]++; this.stat('upgrades');
    return true;
  }
  crank(id) {
    const b = this.get(id);
    if (!b || !b.busy || b.def.kind === 'boiler' || b.def.kind === 'pump') return false;
    b.prog = Math.min(0.999, b.prog + D.CRANK); this.stat('crank');
    return true;
  }
  sellDepot(good, n) {
    n = Math.min(n, Math.floor(this.s.depot[good] || 0));
    if (n <= 0) return 0;
    this.s.depot[good] -= n;
    return this.sell(good, n, false, null);
  }

  openAreas() { return D.AREAS.filter(a => this.s.areas.includes(a.id)); }
  areaOf(x, z) { const a = D.areaAt(x, z); return a && this.s.areas.includes(a.id) ? a : null; }

  // ── Bauen ──────────────────────────────────────────────────────────────────
  available(t) {
    const def = D.defOf(t);
    return !HAND[t] && (!def.need || this.has(def.need)) && (!def.area || this.s.areas.includes(def.area));
  }
  recipeOpen(k) { const r = RECIPES[k]; return !r?.need || this.has(r.need); }
  recipesOf(b) { return b.def.recipes ? b.def.recipes.filter(k => this.recipeOpen(k)) : b.def.picks ? b.def.picks.filter(k => k !== 'flachs' || this.has('e5')) : []; }
  count(t) { let n = 0; for (const b of this.b.values()) if (b.t === t) n++; return n; }
  cost(t, extra = 0) {
    const def = D.defOf(t), grow = def.grow || (isMachine(t) ? D.COST_GROW : 1);
    if (grow === 1) return def.cost;
    // Die erste Laderampe steht schon da und zählt nicht mit
    const n = this.count(t) + extra - (t === 'rampe' ? 1 : 0);
    const c = def.cost * grow ** Math.max(0, n);
    return c < 1000 ? Math.round(c) : Math.round(c / 10 ** (Math.floor(Math.log10(c)) - 2)) * 10 ** (Math.floor(Math.log10(c)) - 2);
  }
  // Leerer Text: passt. Sonst der Grund, warum nicht
  check(t, x, z, ignore = null) {
    const def = D.defOf(t), size = def.size;
    let dep = {}, area = null;
    for (let dz = 0; dz < size; dz++) for (let dx = 0; dx < size; dx++) {
      const a = D.areaAt(x + dx, z + dz);
      if (!a) return 'Außerhalb des Werks';
      if (!this.s.areas.includes(a.id)) return `${a.name} ist noch geschlossen`;
      area = a;
      const b = this.at(x + dx, z + dz);
      if (b && b !== ignore) return 'Hier steht schon etwas';
      const g = D.depositAt(x + dx, z + dz)?.good;
      if (g) dep[g] = (dep[g] || 0) + 1;
    }
    if (def.kind === 'miner') {
      const [g, n] = Object.entries(dep).sort((p, q) => q[1] - p[1])[0] || [];
      if (!g || n * 2 < size * size) return 'Muss auf einem Vorkommen stehen';
      if (g === 'golderz' && t !== 'foerderturm') return 'Golderz erreicht nur ein Förderturm';
    }
    if (def.only && area.id !== def.only) return `Passt nur in die ${D.AREA[def.only].name}`;
    return '';
  }
  // Was der Platz bringt: gefördertes Gut, Dampf in Reichweite, Anfang und Ziel eines Greifarms
  site(t, x, z, d, ignore = null) {
    const def = D.defOf(t), n = def.size, o = {};
    if (def.kind === 'miner') { const c = {}; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const g = D.depositAt(x + i, z + j)?.good; if (g) c[g] = (c[g] || 0) + 1; } o.good = Object.keys(c).sort((p, q) => c[q] - c[p])[0] || null; }
    if (def.steam || def.kind === 'boiler' || def.kind === 'pump') {
      o.steam = false;
      for (let j = -1; j <= n && !o.steam; j++) for (let i = -1; i <= n; i++) {
        const ex = i < 0 || i >= n, ez = j < 0 || j >= n; if (ex && ez) continue;
        const b = this.at(x + i, z + j);
        if (this.pipes.has(cell(x + i, z + j)) || (b && b !== ignore && (b.t === 'h_ventil' || b.def.steam || b.def.kind === 'boiler' || b.def.kind === 'pump'))) { o.steam = true; break; }
      }
    }
    if (t === 'arm') { o.from = this.at(x - DX[d], z - DZ[d]) || null; o.to = this.at(x + DX[d], z + DZ[d]) || null; }
    return o;
  }
  record(op) { if (this.group) this.group.push(op); else { this.undoStack.push([op]); if (this.undoStack.length > 60) this.undoStack.shift(); } }
  grouped(fn) {
    if (this.group) return fn();
    this.group = [];
    try { return fn(); } finally { const g = this.group; this.group = null; if (g.length) { this.undoStack.push(g); if (this.undoStack.length > 60) this.undoStack.shift(); } }
  }
  build(t, x, z, d = 0, opt = {}) {
    if (!this.available(t)) return { error: 'Noch nicht erforscht' };
    const error = this.check(t, x, z);
    if (error) return { error };
    const c = this.cost(t);
    if (this.s.money < c) return { error: 'Zu wenig Taler' };
    this.s.money -= c;
    const b = this.make(t, x, z, d);
    b.paid = c;
    if (opt.r && this.recipesOf(b).includes(opt.r)) b.r = opt.r;
    if (opt.flt) b.flt = opt.flt;
    if (b.def.recipes && !this.recipesOf(b).includes(b.r)) b.r = this.recipesOf(b)[0] || null;
    this.insert(b);
    this.record({ op: 'add', id: b.id });
    if (!opt.quiet) this.changed();
    this.emit('build', { x: x + b.size / 2, z: z + b.size / 2, t });
    if (t === 'band') this.stat('belts');
    if (isMachine(t)) this.stat('built');
    return { b };
  }
  // Abriss gibt alles zurück, was hineingeflossen ist
  remove(id, quiet = false) {
    const b = this.get(id);
    if (!b || HAND[b.t]) return false;
    this.s.money += b.paid; this.s.gears += b.gp;
    this.drop(b);
    this.record({ op: 'del', row: this.pack(b) });
    if (!quiet) this.changed();
    this.emit('remove', { x: b.x + b.size / 2, z: b.z + b.size / 2 });
    return true;
  }
  move(id, x, z, d) {
    const b = this.get(id);
    if (!b || HAND[b.t]) return { error: 'Das steht fest im Boden' };
    const error = this.check(b.t, x, z, b);
    if (error) return { error };
    const old = { op: 'move', id, x: b.x, z: b.z, d: b.d };
    this.drop(b); b.x = x; b.z = z; b.d = d;
    if (b.def.kind === 'miner') { b.out = 0; b.busy = false; b.prog = 0; }
    this.insert(b);
    this.record(old);
    this.changed();
    return { b };
  }
  // Ein Abriss lässt sich nur zurücknehmen, solange die Erstattung noch da ist
  undoCost() {
    let money = 0, gears = 0;
    for (const o of this.undoStack.at(-1) || []) {
      const b = o.op === 'add' ? this.get(o.id) : null;
      if (b) { money -= b.paid; gears -= b.gp; }
      if (o.op === 'del') { money += o.row.c || 0; gears += o.row.g || 0; }
      if (o.op === 'pipe') money -= LOGISTICS.rohr.cost;
      if (o.op === 'unpipe') money += LOGISTICS.rohr.cost;
    }
    return { money, gears };
  }
  undo() {
    const c = this.undoCost();
    if (c.money > this.s.money + 1e-6 || c.gears > this.s.gears) return false;
    const g = this.undoStack.pop();
    if (!g) return false;
    for (const o of g.reverse()) {
      if (o.op === 'add') { const b = this.get(o.id); if (b) { this.s.money += b.paid; this.s.gears += b.gp; this.drop(b); } }
      if (o.op === 'del') { const b = this.revive(o.row); if (b && !this.occupied(b)) { this.s.money -= b.paid; this.s.gears -= b.gp; if (b.h && this.helperAt(b.h)) b.h = null; this.insert(b); } }
      if (o.op === 'move') { const b = this.get(o.id); if (b) { this.drop(b); b.x = o.x; b.z = o.z; b.d = o.d; this.insert(b); } }
      if (o.op === 'turn') { const b = this.get(o.id); if (b) b.d = o.d; }
      if (o.op === 'pipe') { this.pipes.delete(o.c); this.s.money += LOGISTICS.rohr.cost; }
      if (o.op === 'unpipe') { this.pipes.add(o.c); this.s.money -= LOGISTICS.rohr.cost; }
    }
    this.changed();
    return true;
  }
  occupied(b) { for (let dz = 0; dz < b.size; dz++) for (let dx = 0; dx < b.size; dx++) if (this.at(b.x + dx, b.z + dz)) return true; return false; }
  rotate(id) {
    const b = this.get(id);
    if (!b || HAND[b.t]) return false;
    this.record({ op: 'turn', id, d: b.d });
    b.d = (b.d + 1) % 4;
    this.changed();
    return true;
  }
  // Förderband entlang eines Fingerzugs. path: [[x, z], …]. Liefert den Plan, ohne etwas zu verändern
  planBelt(path, dir = 1) {
    const out = [];
    let cells = path.slice(), startsAt = null, endsAt = null, error = '';
    const solid = b => b && !isBeltLike(b.t);
    while (cells.length > 1 && solid(this.at(...cells[0]))) startsAt = this.at(...cells.shift());
    while (cells.length > 1 && solid(this.at(...cells[cells.length - 1]))) { const p = cells.pop(); endsAt = p; }
    const dirTo = (a, b) => b[0] > a[0] ? 1 : b[0] < a[0] ? 3 : b[1] > a[1] ? 2 : 0;
    for (let i = 0; i < cells.length; i++) {
      const [x, z] = cells[i], old = this.at(x, z), a = D.areaAt(x, z);
      const nextCell = cells[i + 1] || endsAt, d = nextCell ? dirTo(cells[i], nextCell) : i > 0 ? dirTo(cells[i - 1], cells[i]) : dir;
      const from = i > 0 ? dirTo(cells[i - 1], cells[i]) : -1;
      if (!a || !this.s.areas.includes(a.id)) { error = a ? `${a.name} ist noch geschlossen` : 'Außerhalb des Werks'; break; }
      // Der Zug kreuzt sich selbst: gerade hinüber wird eine Kreuzung, sonst bleibt das erste Stück
      const mine = out.find(o => o.x === x && o.z === z);
      if (mine) { if (mine.t === 'band' && mine.op !== 'turn' && from === d && mine.from === mine.d && mine.d % 2 !== d % 2) { mine.t = 'kreuzung'; mine.d = 0; } continue; }
      if (!old) { out.push({ x, z, d, from, t: 'band', op: 'add' }); continue; }
      if (solid(old)) { error = 'Hier steht schon etwas'; break; }
      const last = i === cells.length - 1;
      if (old.t !== 'band') { if (last && i > 0) break; continue; }
      if (last && i > 0) break; // mündet in ein vorhandenes Band
      if (i === 0) {
        if (old.d === d || cells.length === 1) continue;
        const next = this.at(old.x + DX[old.d], old.z + DZ[old.d]);
        if (next && this.available('weiche') && !startsAt) out.push({ x, z, d: old.d, t: 'weiche', op: 'swap', id: old.id });
        else out.push({ x, z, d, t: 'band', op: 'turn', id: old.id });
        continue;
      }
      if (old.d === d && from === d) continue;
      if (from === d && old.d % 2 !== d % 2) { out.push({ x, z, d: 0, t: 'kreuzung', op: 'swap', id: old.id }); continue; }
      out.push({ x, z, d, t: 'band', op: 'turn', id: old.id });
    }
    let cost = 0;
    for (const o of out) if (o.op === 'add') cost += this.cost(o.t); else if (o.op === 'swap') cost += this.cost(o.t) - LOGISTICS.band.cost;
    return { list: out, cost, error };
  }
  applyBelt(plan) {
    if (!plan.list.length) return { error: plan.error || '' };
    if (this.s.money < plan.cost) return { error: 'Zu wenig Taler' };
    this.grouped(() => {
      for (const o of plan.list) {
        if (o.op === 'turn') { const b = this.get(o.id); this.record({ op: 'turn', id: o.id, d: b.d }); b.d = o.d; continue; }
        let items = null;
        if (o.op === 'swap') { items = this.get(o.id).items; this.remove(o.id, true); }
        const r = this.build(o.t, o.x, o.z, o.d, { quiet: true });
        if (r.b && items && o.t === 'weiche') r.b.items = items.slice(0, 1);
      }
    });
    this.changed();
    return { ok: true, n: plan.list.length };
  }
  // Weg um Hindernisse herum: kurz, mit wenigen Kurven, vorhandene Bänder nur zur Not
  route(from, to) {
    const goal = this.at(...to), block = b => b && !isBeltLike(b.t), hit = block(goal) ? goal : null, open = [[0, from[0], from[1], -1, null]], seen = new Map();
    const free = (x, z) => { const a = D.areaAt(x, z); return a && this.s.areas.includes(a.id) && !block(this.at(x, z)); };
    const x0 = Math.min(from[0], to[0]) - 8, x1 = Math.max(from[0], to[0]) + 8, z0 = Math.min(from[1], to[1]) - 8, z1 = Math.max(from[1], to[1]) + 8;
    const guess = (x, z) => Math.abs(x - to[0]) + Math.abs(z - to[1]);
    for (let n = 0; open.length && n < 4000; n++) {
      let k = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[k][0]) k = i;
      const cur = open[k]; open[k] = open[open.length - 1]; open.pop();
      const [f, x, z, d] = cur, key = cell(x, z) * 5 + d + 1; if (seen.has(key)) continue; seen.set(key, 1);
      if ((x === to[0] && z === to[1]) || (hit && this.at(x, z) === hit)) { const out = []; for (let c = cur; c; c = c[4]) out.push([c[1], c[2]]); return out.reverse(); }
      const g = f - guess(x, z);
      for (let e = 0; e < 4; e++) { const nx = x + DX[e], nz = z + DZ[e]; if (nx < x0 || nx > x1 || nz < z0 || nz > z1) continue; const o = this.at(nx, nz); if (!free(nx, nz) && !(hit && o === hit)) continue; open.push([g + 1 + (d >= 0 && e !== d ? 0.6 : 0) + (o && isBeltLike(o.t) ? 2.5 : 0) + guess(nx, nz), nx, nz, e, cur]); }
    }
    return null;
  }
  // Schräg gezogene Treppen werden zu einem sauberen Winkel, wenn der Platz frei ist. Ein einzelner Versatz bleibt, wie er gezeichnet wurde
  smooth(path) {
    const p = path.slice(), step = i => [p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]];
    for (let i = 0; i < p.length - 1; i++) {
      let sx = 0, sz = 0, j = i, turns = 0, was = null;
      for (; j < p.length - 1; j++) {
        const [a, b] = step(j);
        if ((a && sx && a !== sx) || (b && sz && b !== sz)) break;
        if (was !== null && was !== !!a) turns++;
        was = !!a; sx ||= a; sz ||= b;
      }
      if (turns < 3) continue;
      const [x0, z0] = p[i], [x1, z1] = p[j], first = !!step(i)[0], had = new Set(p.map(q => cell(...q)));
      const free = ([x, z]) => { const a = D.areaAt(x, z); return !this.at(x, z) && a && this.s.areas.includes(a.id) && (!had.has(cell(x, z)) || p.findIndex(q => q[0] === x && q[1] === z) >= i); };
      for (const alongX of [first, !first]) {
        const way = [[x0, z0]]; let x = x0, z = z0;
        const goX = () => { while (x !== x1) way.push([x += sx, z]); }, goZ = () => { while (z !== z1) way.push([x, z += sz]); };
        if (alongX) { goX(); goZ(); } else { goZ(); goX(); }
        if (way.slice(1, -1).every(free)) { p.splice(i, j - i + 1, ...way); break; }
      }
      i = j - 1;
    }
    return p;
  }
  planPipe(path) {
    const list = [];
    let error = '';
    for (const [x, z] of path) {
      const a = D.areaAt(x, z);
      if (!a || !this.s.areas.includes(a.id)) { error = a ? `${a.name} ist noch geschlossen` : 'Außerhalb des Werks'; break; }
      const c = cell(x, z);
      if (!this.pipes.has(c) && !list.some(o => o.c === c)) list.push({ x, z, c });
    }
    return { list, cost: list.length * LOGISTICS.rohr.cost, error };
  }
  applyPipe(plan) {
    if (!plan.list.length) return { error: plan.error || '' };
    if (this.s.money < plan.cost) return { error: 'Zu wenig Taler' };
    this.s.money -= plan.cost;
    this.grouped(() => { for (const o of plan.list) { this.pipes.add(o.c); this.record({ op: 'pipe', c: o.c }); } });
    this.stat('pipes', plan.list.length);
    this.changed();
    this.emit('build', { x: plan.list.at(-1).x + 0.5, z: plan.list.at(-1).z + 0.5, t: 'rohr' });
    return { ok: true, n: plan.list.length };
  }
  // Abrissfinger: erst was oben steht, sonst das Rohr darunter
  erase(cells) {
    let n = 0;
    this.grouped(() => {
      const done = new Set();
      for (const [x, z] of cells) {
        const b = this.at(x, z), c = cell(x, z);
        if (b && !HAND[b.t]) { if (!done.has(b.id)) { done.add(b.id); this.remove(b.id, true); n++; } } else if (!b && this.pipes.has(c)) { this.pipes.delete(c); this.s.money += LOGISTICS.rohr.cost; this.record({ op: 'unpipe', c }); n++; }
      }
    });
    if (n) this.changed();
    return n;
  }

  upgradeCost(b) {
    const max = isMachine(b.t) ? D.MAX_LEVEL : D.LOGI_LEVELS[b.t] || 1;
    if (b.l >= max) return null;
    return { money: Math.round(b.def.cost * D.LEVEL_COST[b.l + 1]), gears: isMachine(b.t) ? D.LEVEL_GEARS[b.l + 1] : 0 };
  }
  // Rundgang: gleiche Maschinen mit gleichem Problem zusammengefasst, das Schlimmste zuerst
  troubles() {
    const out = new Map();
    for (const b of this.machines) {
      if (b.off || b.why === undefined || (b.load ?? 1) > 0.7 || (b.why === FULL && b.def.kind === 'miner')) continue;
      const k = [b.t, b.why, b.whyG || '', b.whyW ? 1 : 0].join('.'), o = out.get(k) || { k, t: b.t, why: b.why, good: b.whyG, wrong: b.whyW, list: [], load: 0 };
      o.list.push(b.id); o.load += b.load; out.set(k, o);
    }
    return [...out.values()].map(o => ({ ...o, load: o.load / o.list.length })).sort((p, q) => q.list.length * (1 - q.load) - p.list.length * (1 - p.load));
  }
  busyness() { const l = this.machines.filter(b => !b.off && b.def.kind !== 'pump' && b.def.kind !== 'boiler'); return l.length ? l.reduce((n, b) => n + (b.load ?? 1), 0) / l.length : 1; }
  // Alle Maschinen einer Art, die auf der niedrigsten Stufe stehen, gemeinsam ausbauen
  upgradeRow(t) {
    const all = this.machines.filter(b => b.t === t), l = Math.min(...all.map(b => b.l)), list = all.filter(b => b.l === l), c = list.length && this.upgradeCost(list[0]);
    return c ? { list, level: l + 1, money: c.money * list.length, gears: c.gears * list.length } : null;
  }
  upgradeAll(t) {
    const r = this.upgradeRow(t);
    if (!r || this.s.money < r.money || this.s.gears < r.gears) return 0;
    return r.list.filter(b => this.upgrade(b.id)).length;
  }
  upgrade(id) {
    const b = this.get(id), c = b && this.upgradeCost(b);
    if (!c || this.s.money < c.money || this.s.gears < c.gears) return false;
    this.s.money -= c.money; this.s.gears -= c.gears;
    b.paid += c.money; b.gp += c.gears; b.l++;
    this.stat('upgrades');
    this.changed();
    this.emit('upgrade', { x: b.x + b.size / 2, z: b.z + b.size / 2, id });
    return true;
  }
  setRecipe(id, k) {
    const b = this.get(id);
    if (!b || !this.recipesOf(b).includes(k) || b.r === k) return false;
    if (b.busy && b.rec) for (const g in b.rec.in) this.store(g, b.rec.in[g]);
    for (const g in b.inv) this.store(g, Math.floor(b.inv[g]));
    if (b.og && b.out) this.store(b.og, b.out);
    b.inv = {}; b.out = 0; b.og = null; b.busy = false; b.prog = 0; b.r = k;
    this.changed();
    return true;
  }
  setFilter(id, good) { const b = this.get(id); if (!b) return; b.flt = good || null; }
  toggle(id) { const b = this.get(id); if (b) b.off = !b.off; }

  // ── Bereiche, Forschung ────────────────────────────────────────────────────
  areaCost(id) { return Math.round(D.AREA[id].cost * this.m.area); }
  nextArea() { return D.AREAS.find(a => !this.s.areas.includes(a.id)) || null; }
  openArea(id) {
    const a = this.nextArea();
    if (!a || a.id !== id || this.s.money < this.areaCost(id)) return false;
    this.s.money -= this.areaCost(id);
    this.s.areas.push(id);
    this.s.stats['area_' + id] = 1;
    this.changed();
    this.emit('area', { id });
    return true;
  }
  researchCost(id) { return Math.round(D.RESEARCH[id].c * this.m.research); }
  researchState(id) {
    if (this.has(id)) return 'done';
    const r = D.RESEARCH[id];
    if (!this.s.areas.includes(r.a)) return 'area';
    if (r.req.some(q => !this.has(q))) return 'locked';
    return this.s.money >= this.researchCost(id) && Object.entries(r.g).every(([g, n]) => (this.s.depot[g] || 0) >= n) ? 'ready' : 'open';
  }
  doResearch(id) {
    if (this.researchState(id) !== 'ready') return false;
    this.s.money -= this.researchCost(id);
    for (const [g, n] of Object.entries(D.RESEARCH[id].g)) this.take(g, n);
    this.s.research.push(id); if (this.s.pin === id) this.s.pin = null;
    this.changed();
    this.emit('research', { id });
    return true;
  }

  // ── Aufträge ───────────────────────────────────────────────────────────────
  storyOf(who) {
    const i = this.s.story[who], part = PEOPLE[who].story[i];
    if (!part) return null;
    const open = Object.keys(part.g).every(g => this.goodOpen(g));
    return { who, i, part, open, have: this.s.storyHave?.[who] || {}, reward: this.storyReward(part, i) };
  }
  goodOpen(g) { return this.s.areas.includes(GOODS[g].a) || (this.s.made[g] || 0) > 0; }
  storyReward(part, i) {
    const value = Object.entries(part.g).reduce((v, [g, n]) => v + GOODS[g].v * n, 0);
    return { money: Math.round(value * 3), fame: 6 + i * 6 + Math.floor(i * i * 3), gears: 2 + i * 2, plan: !!part.plan };
  }
  deliverStory(who) {
    const o = this.storyOf(who);
    if (!o?.open) return null;
    const have = (this.s.storyHave ||= {})[who] ||= {};
    const moved = this.fill(o.part.g, have);
    if (!Object.entries(o.part.g).every(([g, n]) => (have[g] || 0) >= n)) return { moved };
    delete this.s.storyHave[who];
    this.s.story[who]++;
    this.reward(o.reward);
    this.s.stats.stories = PERSON_IDS.filter(p => this.s.story[p] >= 6).length;
    this.emit('story', { who, i: o.i });
    return { moved, done: true, text: o.part.done, reward: o.reward };
  }
  fill(want, have) {
    let moved = 0;
    for (const [g, n] of Object.entries(want)) {
      const k = Math.min(n - (have[g] || 0), Math.floor(this.s.depot[g] || 0));
      if (k > 0) { this.s.depot[g] -= k; have[g] = (have[g] || 0) + k; moved += k; }
    }
    return moved;
  }
  reward(r) {
    this.s.money += r.money || 0; this.s.earned += r.money || 0; this.s.earnedAll += r.money || 0;
    this.s.gears += r.gears || 0;
    const was = this.rank();
    this.s.fame += r.fame || 0;
    if (r.plan) r.got = this.addPlan();
    this.stat('orders');
    this.refresh();
    if (this.rank() > was) this.emit('rank', { rank: this.rank() });
  }
  newOrder() {
    const s = this.s, list = Object.keys(s.made).filter(g => (GOODS[g].t !== 'roh' || s.areas.length < 2) && s.made[g] >= 5 && !s.orders.some(o => o.g === g));
    if (!list.length) return;
    // Lieber wertvolle Waren: aus zwei zufälligen die teurere nehmen
    const pick = () => list[Math.floor(this.random() * list.length)], a = pick(), b = pick(), good = GOODS[a].v > GOODS[b].v ? a : b;
    const worth = Math.max(GOODS[good].v * 4, this.rate / Math.max(1, this.m.sell) * 70);
    const n = Math.max(3, Math.min(Math.round(worth / GOODS[good].v), Math.floor(this.cap * 0.8), Math.ceil(s.made[good] * 0.6)));
    const who = PERSON_IDS[Math.floor(this.random() * PERSON_IDS.length)];
    s.orders.push({ id: s.tick, who, g: good, n, have: 0, say: Math.floor(this.random() * SMALL[who].length), money: Math.round(GOODS[good].v * n * this.m.sell * 2.2), fame: 2 + this.rank(), gears: this.random() < 0.45 ? 1 + Math.floor(this.random() * 2) : 0 });
    this.emit('order', { who });
  }
  deliverOrder(id) {
    const o = this.s.orders.find(q => q.id === id);
    if (!o) return null;
    const k = Math.min(o.n - o.have, Math.floor(this.s.depot[o.g] || 0));
    if (k > 0) { this.s.depot[o.g] -= k; o.have += k; }
    if (o.have < o.n) return { moved: k };
    this.s.orders = this.s.orders.filter(q => q !== o);
    this.reward(o);
    this.emit('orderDone', { who: o.who });
    return { moved: k, done: true, reward: o };
  }
  // Großauftrag: drei verschiedene Waren, die das Werk schon herstellt
  newBig() {
    const s = this.s, B = D.BIG, list = Object.keys(s.made).filter(g => GOODS[g].t !== 'roh' && s.made[g] >= 15).sort((a, b) => GOODS[b].v - GOODS[a].v);
    if (list.length < B.kinds) { s.nextBig = s.tick + 60 * TICK; return; }
    // Möglichst nichts verlangen, was Forschung oder Große Maschine gerade brauchen
    const busy = new Set(Object.keys(s.grand.stage < 6 ? this.grandWant() : {}));
    for (const id of D.RESEARCH_IDS) if (['ready', 'open'].includes(this.researchState(id)) || id === s.pin) for (const k in D.RESEARCH[id].g) busy.add(k);
    const free = list.filter(k => !busy.has(k)), pool = [...free, ...list.filter(k => busy.has(k))].slice(0, Math.max(B.kinds, Math.min(9, free.length))), g = {}, each = this.rate / Math.max(1, this.m.sell) * B.work / B.kinds; let worth = 0;
    for (let i = 0; i < B.kinds; i++) {
      const k = pool.splice(Math.floor(this.random() * pool.length), 1)[0];
      g[k] = Math.max(2, Math.min(Math.round(Math.max(GOODS[k].v * 8, each) / GOODS[k].v), Math.floor(this.cap * 0.8), Math.ceil(s.made[k] * 0.12)));
      worth += g[k] * GOODS[k].v;
    }
    const who = PERSON_IDS[Math.floor(this.random() * PERSON_IDS.length)];
    s.big = { who, say: Math.floor(this.random() * BIG_TEXT[who].length), g, have: {}, money: Math.round(worth * this.m.sell * B.price), fame: B.fame * (2 + this.rank()), gears: this.between(B.gears), plan: 1 };
    this.emit('order', { who, big: true });
  }
  deliverBig() {
    const o = this.s.big;
    if (!o) return null;
    const moved = this.fill(o.g, o.have);
    if (Object.keys(o.g).some(g => (o.have[g] || 0) < o.g[g])) return { moved };
    this.s.big = null; this.s.nextBig = this.s.tick + this.between(D.BIG.gap) * TICK;
    this.reward(o); this.stat('big');
    this.emit('orderDone', { who: o.who });
    return { moved, done: true, reward: o };
  }
  dismissBig() { this.s.big = null; this.s.nextBig = this.s.tick + D.BIG.first * TICK; }
  dismissOrder(id) { this.s.orders = this.s.orders.filter(o => o.id !== id); this.s.nextOrder = Math.min(this.s.nextOrder, this.s.tick + 40 * TICK); }

  // ── Erfolge und Wochenaufgaben ─────────────────────────────────────────────
  metric(stat) {
    const s = this.s;
    switch (stat) {
      case 'earned': return s.earnedAll;
      case 'rate': return s.best;
      case 'machines': return this.machines.length;
      case 'maxLevel': return this.machines.reduce((m, b) => Math.max(m, b.l), 0);
      case 'level5': return this.machines.filter(b => b.l >= 5).length;
      case 'research': return s.research.length;
      case 'kinds': return this.kinds.size;
      case 'helpers': return Object.keys(s.helpers).length;
      case 'prestiges': return s.prestiges;
      case 'grand': return s.grand.stage;
      default: return stat.startsWith('made_') ? s.made[stat.slice(5)] || 0 : s.stats[stat] || 0;
    }
  }
  checkAchievements() {
    const s = this.s;
    if (s.ach.length === D.ACHIEVEMENTS.length) return;
    for (const a of D.ACHIEVEMENTS) if (!s.ach.includes(a.id) && this.metric(a.stat) >= a.goal) { s.ach.push(a.id); s.gears += a.gears; this.refresh(); this.emit('achievement', { a }); }
  }
  // week: '2026-52'. Die Darstellung sagt an, welche Woche ist
  setWeek(week) {
    const s = this.s;
    if (s.weekly?.week === week) return;
    let h = 7;
    for (const c of week) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const picks = [], pool = D.WEEKLY.map((_, i) => i);
    for (let i = 0; i < 3; i++) { h = (Math.imul(h, 1103515245) + 12345) >>> 0; picks.push(pool.splice((h >>> 8) % pool.length, 1)[0]); }
    s.weekly = { week, list: picks.map(i => { const w = D.WEEKLY[i]; return { i, n: w.by ? Math.max(500, Math.round(this.rate * w.time)) : w.n, from: this.metric(w.stat), done: false }; }), got: 0 };
  }
  weeklyState() {
    return (this.s.weekly?.list || []).map((q, k) => { const w = D.WEEKLY[q.i], have = Math.min(q.n, this.metric(w.stat) - q.from); return { k, text: w.text, n: q.n, have, ready: have >= q.n && !q.done, done: q.done, money: w.by }; });
  }
  claimWeekly(k) {
    const q = this.s.weekly?.list[k];
    if (!q || q.done || !this.weeklyState()[k].ready) return 0;
    q.done = true;
    const gears = D.WEEKLY_GEARS[Math.min(2, this.s.weekly.got++)];
    this.s.gears += gears; this.stat('weekly');
    if (this.s.weekly.got === 3) this.addPlan();
    return gears;
  }

  // ── Große Maschine ─────────────────────────────────────────────────────────
  grandWant() {
    const g = this.s.grand;
    if (g.stage < D.GRAND_STAGES.length) return D.GRAND_STAGES[g.stage].g;
    return Object.fromEntries(Object.entries(D.OVERDRIVE.goods).map(([k, n]) => [k, Math.ceil(n * D.OVERDRIVE.grow ** g.over)]));
  }
  deliverGrand() {
    const g = this.s.grand, want = this.grandWant();
    if (!this.s.areas.includes('guss') && !this.s.prestiges) return null;
    const moved = this.fill(want, g.have);
    if (!Object.entries(want).every(([k, n]) => (g.have[k] || 0) >= n)) return { moved };
    g.have = {};
    if (g.stage < D.GRAND_STAGES.length) { g.stage++; this.emit('grand', { stage: g.stage }); } else { g.over++; this.emit('overdrive', { n: g.over }); }
    this.refresh();
    return { moved, done: true, stage: g.stage };
  }

  // ── Neues Patent ───────────────────────────────────────────────────────────
  patentGain() { return D.patentsFor(this.s.earned); }
  prestige() {
    const n = this.patentGain(), s = this.s;
    if (n < D.PATENT.min) return 0;
    const keep = {};
    for (const k of ['v', 'rng', 'earnedAll', 'best', 'helpers', 'plans', 'gears', 'findCount', 'fame', 'story', 'storyHave', 'patentLvl', 'grand', 'ach', 'stats', 'made', 'layouts', 'weekly', 'tut', 'playTime', 'tick', 'cheat', 'seen', 'cam']) if (s[k] !== undefined) keep[k] = s[k];
    const next = { ...freshState(), ...keep, patents: s.patents + n, patentsAll: s.patentsAll + n, prestiges: s.prestiges + 1, money: D.startMoney(s.patentLvl.kapital || 0), nextFind: s.tick + 45 * TICK, nextOrder: s.tick + 240 * TICK, nextDemand: s.tick + 600 * TICK, depot: { kupfer: 12 } };
    for (const k in next.stats) if (k.startsWith('area_')) next.stats[k] = 1;
    this.load(next);
    this.starter();
    this.emit('prestige', { n });
    return n;
  }
  buyPatent(k) {
    const p = D.PATENTS[k], l = this.s.patentLvl[k] || 0;
    if (l >= p.max || this.s.patents < p.cost(l)) return false;
    this.s.patents -= p.cost(l);
    this.s.patentLvl[k] = l + 1;
    if (k === 'kapital') this.s.money += D.startMoney(l + 1) - D.startMoney(l);
    this.changed();
    return true;
  }
  // Was beim Erben schon in der Halle steht
  starter() {
    if (this.count('rampe')) return;
    const b = this.make('rampe', 16, 6, 1);
    this.insert(b);
    this.changed();
  }

  // ── Baupläne für ganze Anlagen ─────────────────────────────────────────────
  copyLayout(x0, z0, x1, z1, name) {
    const x = Math.min(x0, x1), z = Math.min(z0, z1), X = Math.max(x0, x1), Z = Math.max(z0, z1), parts = [], pipes = [];
    for (const b of this.b.values()) if (!HAND[b.t] && b.x >= x && b.z >= z && b.x + b.size - 1 <= X && b.z + b.size - 1 <= Z) parts.push({ t: b.t, x: b.x - x, z: b.z - z, d: b.d, r: b.r || undefined, f: b.flt || undefined });
    for (const c of this.pipes) { const [px, pz] = uncell(c); if (px >= x && pz >= z && px <= X && pz <= Z) pipes.push([px - x, pz - z]); }
    if (!parts.length && !pipes.length) return null;
    const layout = { id: this.s.nextId++, name, w: X - x + 1, h: Z - z + 1, parts, pipes };
    this.s.layouts.push(layout);
    return layout;
  }
  // Dreht den Bauplan k-mal um 90 Grad im Uhrzeigersinn
  turned(l, k) {
    let o = l;
    for (let i = 0; i < k % 4; i++) o = { ...o, w: o.h, h: o.w, parts: o.parts.map(p => ({ ...p, x: o.h - p.z - D.defOf(p.t).size, z: p.x, d: (p.d + 1) % 4 })), pipes: o.pipes.map(([x, z]) => [o.h - 1 - z, x]) };
    return o;
  }
  planLayout(l, x, z, k = 0) {
    const o = this.turned(l, k), count = {}, list = [];
    let cost = 0, bad = 0;
    for (const p of o.parts) {
      const ok = this.available(p.t) && !this.check(p.t, x + p.x, z + p.z);
      if (ok) { cost += this.cost(p.t, count[p.t] || 0); count[p.t] = (count[p.t] || 0) + 1; } else bad++;
      list.push({ ...p, x: x + p.x, z: z + p.z, ok });
    }
    const pipes = this.planPipe(o.pipes.map(([a, b]) => [x + a, z + b]).filter(([a, b]) => { const q = D.areaAt(a, b); return q && this.s.areas.includes(q.id); }));
    return { list, pipes, cost: cost + pipes.cost, bad, w: o.w, h: o.h };
  }
  applyLayout(plan) {
    if (this.s.money < plan.cost) return { error: 'Zu wenig Taler' };
    if (plan.list.every(p => !p.ok) && !plan.pipes.list.length) return { error: 'Hier passt nichts davon hin' };
    let n = 0;
    this.grouped(() => {
      if (plan.pipes.list.length) this.applyPipe(plan.pipes);
      for (const p of plan.list) if (p.ok && this.build(p.t, p.x, p.z, p.d, { r: p.r, flt: p.f, quiet: true }).b) n++;
    });
    this.changed();
    return { ok: true, n };
  }

  // ── Während du weg warst ───────────────────────────────────────────────────
  // Rechnet mit dem Durchschnitt der letzten Minute, höchstens acht Stunden
  offline(seconds) {
    const t = Math.min(seconds, D.OFFLINE.hours * 3600), s = this.s;
    if (t < D.OFFLINE.min) return null;
    const eff = this.m.offline, money = this.rate * t * eff, goods = {};
    s.money += money; s.earned += money; s.earnedAll += money;
    for (const [g, f] of Object.entries(this.flowAvg)) {
      const was = s.depot[g] || 0, now = Math.max(0, Math.min(Math.max(this.cap, was), was + f * t * eff)), diff = Math.floor(now) - Math.floor(was);
      if (diff) { s.depot[g] = now; goods[g] = diff; if (diff > 0) s.made[g] = (s.made[g] || 0) + diff; }
    }
    let finds = 0;
    while (finds < 3 && s.finds.length < D.FIND.max && finds < t / 1200) { this.spawnFind(); finds++; }
    this.stat('offline', Math.round(t));
    return { seconds: t, away: seconds, money, goods, eff, finds, capped: seconds > t };
  }
}

export function newGame(seed) {
  const sim = new Sim(freshState(seed));
  sim.starter();
  return sim;
}
