// Monolith: Regeln, Punkte und KI. Dieselben Regeln stehen im Server (server/src/monolith.rs), der online entscheidet.
// Feld: 0 leer, 1/2 Stein, 3/4 Monolith (jeweils Schwarz/Weiß). Spieler: 0 Schwarz, 1 Weiß.
// Läuft auch als Worker, damit die KI beim Nachdenken nichts ruckeln lässt.
const Logic = (() => {
  const SIZE = 6, CELLS = 36, PLIES = 32, CHARGES = 3, SURGE = 2, AI_LIMIT = 5500;
  const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]];
  const TIERS = [['INITIATE', 0], ['SHARD', 250], ['PILLAR', 750], ['PRISM', 1500], ['OBELISK', 3000], ['CIPHER', 5500], ['SOVEREIGN', 9000], ['MONOLITH', 15000]];

  // Je Feld und Richtung die Felder bis zum Rand
  const RAYS = Array.from({ length: CELLS }, (_, cell) => DIRS.map(([dr, dc]) => {
    const ray = [];
    for (let r = Math.floor(cell / SIZE) + dr, c = cell % SIZE + dc; r >= 0 && r < SIZE && c >= 0 && c < SIZE; r += dr, c += dc) ray.push(r * SIZE + c);
    return ray;
  }));

  function fresh() {
    const cells = Array(CELLS).fill(0);
    cells[14] = cells[21] = 2;
    cells[15] = cells[20] = 1;
    return { cells, turn: 0, ply: 0, charges: [CHARGES, CHARGES], surges: [0, 0], maxFlip: [0, 0], last: null };
  }
  function flips(b, cell, mono) {
    const own = b.turn + 1, foe = 2 - b.turn, out = [];
    for (let d = 0; d < (mono ? 8 : 4); d++) {
      const ray = RAYS[cell][d];
      let n = 0;
      while (n < ray.length && b.cells[ray[n]] === foe) n++;
      if (n && n < ray.length && (b.cells[ray[n]] === own || b.cells[ray[n]] === own + 2)) for (let i = 0; i < n; i++) out.push(ray[i]);
    }
    return out;
  }
  const legal = (b, cell, mono) => b.ply < PLIES && b.cells[cell] === 0 && (!mono || b.charges[b.turn] > 0);
  // Gibt ein neues Brett zurück, das alte bleibt
  function play(b, cell, mono) {
    const me = b.turn, flipped = flips(b, cell, mono), n = { ...b, cells: b.cells.slice(), charges: b.charges.slice(), surges: b.surges.slice(), maxFlip: b.maxFlip.slice() };
    n.cells[cell] = me + (mono ? 3 : 1);
    for (const i of flipped) n.cells[i] = me + 1;
    if (mono) n.charges[me]--;
    if (flipped.length >= SURGE) n.surges[me]++;
    n.maxFlip[me] = Math.max(n.maxFlip[me], flipped.length);
    n.turn = 1 - me;
    n.ply++;
    n.last = { player: me, cell, mono: Boolean(mono), flipped };
    return n;
  }
  const monoliths = (b, p) => b.cells.filter(v => v === p + 3).length;
  const territory = (b, p) => b.cells.reduce((s, v) => s + (v === p + 1 ? 1 : v === p + 3 ? 2 : 0), 0);
  const done = b => b.ply >= PLIES;
  // 0, 1 oder null für unentschieden
  function winner(b) {
    const d = territory(b, 0) - territory(b, 1) || monoliths(b, 0) - monoliths(b, 1);
    return d > 0 ? 0 : d < 0 ? 1 : null;
  }
  const outcome = (who, me) => who === null ? 'DRAW' : who === me ? 'WIN' : 'LOSS';
  function points(b, me, out, level) {
    const base = { WIN: 100, DRAW: 60, LOSS: 30 }[out], surge = Math.min(80, 10 * b.surges[me]) + Math.min(40, 5 * b.maxFlip[me]);
    const mode = out === 'LOSS' ? 0 : { OBSIDIAN: 25, PRISM: 10 }[level] || 0, land = 2 * territory(b, me);
    return { base, territory: land, surge, mode, total: base + land + surge + mode };
  }
  function rank(score) {
    const i = TIERS.findLastIndex(t => score >= t[1]);
    return { rankTier: i + 1, rankName: TIERS[i][0], rankScore: TIERS[i][1], nextRankScore: TIERS[i + 1]?.[1] ?? null };
  }

  // ── KI ──────────────────────────────────────────────────────────────────────
  const CORNERS = [0, 5, 30, 35], EDGES = [1, 2, 3, 4, 6, 11, 12, 17, 18, 23, 24, 29, 31, 32, 33, 34];
  function moves(b) {
    const out = [];
    for (let cell = 0; cell < CELLS; cell++) {
      if (b.cells[cell]) continue;
      out.push({ cell, mono: false, n: flips(b, cell, false).length });
      if (b.charges[b.turn]) out.push({ cell, mono: true, n: flips(b, cell, true).length });
    }
    return out.sort((x, y) => y.n - x.n || x.mono - y.mono);
  }
  function value(b, me) {
    const foe = 1 - me, side = v => v === me + 1 || v === me + 3 ? 1 : v ? -1 : 0;
    const lead = territory(b, me) - territory(b, foe);
    if (done(b)) { const w = winner(b); return w === null ? 0 : (w === me ? 10000 : -10000) + lead; }
    let v = 4 * lead + 6 * (monoliths(b, me) - monoliths(b, foe)) + 5 * (b.charges[me] - b.charges[foe]);
    for (const c of CORNERS) v += 8 * side(b.cells[c]);
    for (const c of EDGES) v += 2 * side(b.cells[c]);
    return v;
  }
  const LATE = {}; // Zeichen für: Zeit ist um
  function search(b, depth, alpha, beta, me, end) {
    if (!depth || done(b)) return value(b, me);
    if (Date.now() > end) throw LATE;
    const mine = b.turn === me;
    let best = mine ? -Infinity : Infinity;
    for (const m of moves(b)) {
      const v = search(play(b, m.cell, m.mono), depth - 1, alpha, beta, me, end);
      if (mine) { best = Math.max(best, v); alpha = Math.max(alpha, v); } else { best = Math.min(best, v); beta = Math.min(beta, v); }
      if (alpha >= beta) break;
    }
    return best;
  }
  const pick = list => list[Math.floor(Math.random() * list.length)];
  function think(b, level, ms = 700) {
    let list = moves(b);
    if (level === 'SHADE') { // sieht nur gedrehte Steine und greift öfter daneben
      list = list.filter(m => !m.mono || m.n >= 2);
      return pick(list.slice(0, 5));
    }
    if (level === 'PRISM') { // denkt einen Zug weit
      const scored = list.map(m => ({ m, v: value(play(b, m.cell, m.mono), b.turn) - (m.mono && m.n < 2 && b.ply < 20 ? 8 : 0) }));
      const top = Math.max(...scored.map(s => s.v));
      return pick(scored.filter(s => s.v >= top - 1)).m;
    }
    // Obsidian sucht immer tiefer, bis die Zeit um ist. Das Endspiel rechnet er damit komplett aus
    const end = Date.now() + ms, left = PLIES - b.ply;
    let best = list[0];
    try {
      for (let depth = 2; depth <= left || depth === 2; depth++) {
        let top = -Infinity, found = best;
        for (const m of list) {
          const v = search(play(b, m.cell, m.mono), depth - 1, top, Infinity, b.turn, end);
          m.v = v;
          if (v > top) { top = v; found = m; }
        }
        best = found;
        list = [best, ...list.filter(m => m !== best)];
      }
    } catch (e) { if (e !== LATE) throw e; }
    return best;
  }

  return { PLIES, TIERS, AI_LIMIT, fresh, flips, legal, play, territory, monoliths, done, winner, outcome, points, rank, think };
})();

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  onmessage = e => { const { id, board, level } = e.data, { cell, mono } = Logic.think(board, level); postMessage({ id, cell, mono }); };
}
if (typeof module !== 'undefined') module.exports = Logic;
