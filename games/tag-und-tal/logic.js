// ── Tag & Tal: Spielregeln ───────────────────────────────────────────────────
// Reine Logik ohne Grafik. Läuft auch in Node, damit sich das Balancing durchrechnen lässt.
//
// Eine Kachel ist ein Text aus 7 Zeichen: die sechs Kanten (im Uhrzeigersinn ab rechts) und die Mitte.
// w = Wald, s = Wasser, d = Dorf, f = Feld, g = Wiese

export const TYPES = ['w', 's', 'd', 'f', 'g'];
export const DIRS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
export const key = (q, r) => `${q},${r}`;
export const unkey = k => k.split(',').map(Number);
export const around = k => { const [q, r] = unkey(k); return DIRS.map(([a, b]) => key(q + a, r + b)); };
export const turn = (tile, rot) => {
  let out = '';
  for (let i = 0; i < 6; i++) out += tile[(i - rot % 6 + 6) % 6];
  return out + tile[6];
};

export const START_TILES = 36;
const WISH_TILES = 4, PERFECT_TILES = 1, WONDER_TILES = 4;

// Welches Wunder wächst auf einer vollendeten Kachel?
const PURE = { w: 'baum', s: 'leuchtturm', d: 'schloss', f: 'muehle', g: 'steine' };
const PAIRS = { sw: 'hirsch', ds: 'schiff', df: 'ballon' };
export const WONDERS = ['baum', 'leuchtturm', 'schloss', 'muehle', 'steine', 'hirsch', 'schiff', 'ballon', 'regenbogen', 'polarlicht'];
export function wonderFor(tile) {
  const kinds = [...new Set(tile)].sort().join('');
  if (kinds.length === 1) return PURE[kinds];
  return kinds.length >= 3 ? 'regenbogen' : PAIRS[kinds] || null;
}

// Zufall mit Gedächtnis: der Zustand liegt im Spielstand
function random(world) {
  world.seed = (world.seed + 0x6D2B79F5) | 0;
  let t = Math.imul(world.seed ^ (world.seed >>> 15), 1 | world.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const WEIGHTS = { w: 25, s: 17, d: 18, f: 20, g: 20 };
function pickType(world, not = '') {
  const list = TYPES.filter(t => !not.includes(t));
  let x = random(world) * list.reduce((s, t) => s + WEIGHTS[t], 0);
  return list.find(t => (x -= WEIGHTS[t]) < 0) || list[0];
}

export function newWorld(mode, seed = Math.floor(Math.random() * 2 ** 31)) {
  const world = {
    v: 1, mode, seed, tiles: { '0,0': 'dggswwg' }, order: ['0,0'], queue: [], left: mode === 'frei' ? null : START_TILES,
    hold: null, score: 0, wishes: [], done: [], wonders: [], perfect: 0, over: false
  };
  fill(world);
  return world;
}

export const slots = world => {
  const open = new Set();
  for (const k of world.order) for (const n of around(k)) if (!world.tiles[n]) open.add(n);
  return [...open];
};
// Wie gut passt eine (gedrehte) Kachel an diese Stelle?
export function fit(world, k, tile) {
  let have = 0, match = 0;
  const dirs = around(k).map((n, i) => {
    const other = world.tiles[n];
    if (!other) return null;
    have++;
    const ok = other[(i + 3) % 6] === tile[i];
    if (ok) match++;
    return ok;
  });
  return { have, match, dirs };
}
export function bestTurn(world, k, tile) {
  let best = { match: -1 };
  for (let rot = 0; rot < 6; rot++) {
    const f = fit(world, k, turn(tile, rot));
    if (f.match > best.match) best = { rot, ...f };
  }
  return best;
}

// Zusammenhängendes Gebiet eines Typs, als Menge von Kacheln
export function region(world, start, type) {
  if (!world.tiles[start]?.slice(0, 6).includes(type)) return new Set();
  const seen = new Set([start]), todo = [start];
  while (todo.length) {
    const k = todo.pop(), tile = world.tiles[k];
    around(k).forEach((n, i) => {
      if (tile[i] === type && !seen.has(n) && world.tiles[n]?.[(i + 3) % 6] === type) { seen.add(n); todo.push(n); }
    });
  }
  return seen;
}
function biggest(world, type) {
  const seen = new Set();
  let max = 0;
  for (const k of world.order) {
    if (seen.has(k)) continue;
    const r = region(world, k, type);
    r.forEach(n => seen.add(n));
    max = Math.max(max, r.size);
  }
  return max;
}

// ── Neue Kacheln ──
function randomTile(world) {
  const center = pickType(world), edges = Array(6).fill(center);
  const x = random(world), others = x < 0.09 ? 0 : x < 0.55 ? 1 : 2;
  let at = Math.floor(random(world) * 6), used = center;
  for (let n = 0; n < others; n++) {
    const type = pickType(world, used), run = others === 2 ? 1 + Math.floor(random(world) * 2) : 1 + Math.floor(random(world) * 3);
    used += type;
    for (let i = 0; i < run; i++) edges[(at + i) % 6] = type;
    at += run + Math.floor(random(world) * 2);
  }
  return edges.join('') + center;
}
// Ab und zu kommt eine Kachel, die eine schwierige Lücke genau füllt. Das nimmt dem Glück die Härte
function helpfulTile(world) {
  const gaps = slots(world).map(k => ({ k, need: around(k).map((n, i) => world.tiles[n]?.[(i + 3) % 6] || null) }))
    .filter(g => g.need.filter(Boolean).length >= 3);
  if (!gaps.length) return null;
  const { need } = gaps[Math.floor(random(world) * gaps.length)];
  const kinds = [...new Set(need.filter(Boolean))];
  if (kinds.length > 3) return null;
  const runs = t => need.filter((x, i) => x === t && need[(i + 5) % 6] !== t).length;
  kinds.sort((a, b) => runs(b) - runs(a) || need.filter(x => x === b).length - need.filter(x => x === a).length);
  if (kinds.slice(1).some(t => runs(t) > 1)) return null; // zwei getrennte Gebiete können sich nicht kreuzen
  return turn(need.map(t => t || kinds[0]).join('') + kinds[0], Math.floor(random(world) * 6));
}
function fill(world) {
  const want = world.left === null ? 3 : Math.min(3, world.left);
  while (world.queue.length < want) {
    const tile = (random(world) < 0.12 && helpfulTile(world)) || randomTile(world);
    const item = { e: tile };
    const open = world.wishes.length + world.queue.filter(x => x.n).length;
    if (open < 3 && world.order.length > 1 && random(world) < 0.16) {
      const kinds = [...new Set(tile.slice(0, 6))];
      item.t = kinds[Math.floor(random(world) * kinds.length)];
      const big = biggest(world, item.t);
      item.n = random(world) < 0.5 ? 4 + Math.floor(random(world) * 3) : Math.min(30, Math.max(4, big) + 2 + Math.floor(random(world) * 3));
    }
    world.queue.push(item);
  }
}

// ── Zug ──
export function place(world, k, rot, night = false) {
  const item = world.queue.shift(), tile = turn(item.e, rot), f = fit(world, k, tile);
  world.tiles[k] = tile;
  world.order.push(k);
  if (world.left !== null) world.left--;
  const out = { k, tile, ...f, points: f.match * 10, bonus: 0, perfect: [], wishes: [], wonders: [] };

  for (const n of [k, ...around(k)]) {
    if (!world.tiles[n] || world.done.includes(n)) continue;
    if (fit(world, n, world.tiles[n]).match < 6) continue;
    world.done.push(n);
    world.perfect++;
    out.perfect.push(n);
    out.points += 60;
    out.bonus += PERFECT_TILES;
    const found = [wonderFor(world.tiles[n]), night && 'polarlicht'].filter(id => id && !world.wonders.some(w => w.id === id));
    for (const id of found) {
      world.wonders.push({ id, k: n });
      out.wonders.push({ id, k: n });
      out.points += 250;
      out.bonus += WONDER_TILES;
    }
  }
  if (item.n) world.wishes.push({ k, t: item.t, n: item.n });
  world.wishes = world.wishes.filter(w => {
    if (region(world, w.k, w.t).size < w.n) return true;
    out.wishes.push(w);
    out.points += 100;
    out.bonus += WISH_TILES;
    return false;
  });

  world.score += out.points;
  if (world.left !== null) world.left += out.bonus;
  fill(world);
  if (!world.queue.length && world.hold) { world.queue.push(world.hold); world.hold = null; world.left = 1; }
  world.over = !world.queue.length;
  return out;
}
export function swap(world) {
  if (!world.queue.length) return false;
  if (!world.hold && world.queue.length < 2) return false; // die letzte Kachel lässt sich nicht weglegen
  const item = world.queue.shift();
  if (world.hold) world.queue.unshift(world.hold);
  else if (world.left !== null) world.left--;
  world.hold = item;
  fill(world);
  return true;
}
// Nach dem Ende einfach weiterbauen: ohne Vorrat, ohne Druck
export function goFree(world) {
  world.mode = 'frei';
  world.left = null;
  world.over = false;
  fill(world);
}
export const wishState = (world, w) => Math.min(w.n, region(world, w.k, w.t).size);

// Ein Bot für das Menü-Tal und das Balancing. skill 0…1: wie oft er den besten Platz nimmt
export function botMove(world, skill = 1, rnd = Math.random) {
  let best = null;
  for (const k of slots(world)) {
    const b = bestTurn(world, k, world.queue[0].e);
    const miss = b.have - b.match;
    const value = b.match * 2 + b.have * 0.6 - miss * 5 + (b.have === 6 && !miss ? 8 : 0) + rnd() * (0.2 + (1 - skill) * 8);
    if (!best || value > best.value) best = { k, rot: b.rot, value };
  }
  return best;
}
