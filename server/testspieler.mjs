// Füllt die Bestenlisten auf dem lokalen Server mit erfundenen Spielern.
//   node server/testspieler.mjs        anlegen (wer schon da ist, bekommt nur fehlende Monolith-Partien)
//   node server/testspieler.mjs weg    wieder löschen
import { readFileSync } from 'node:fs';

const HOST = `127.0.0.1:${Number(process.env.GAMEBOX_PORT) || 8787}`; // absichtlich fest: nie gegen den echten Server laufen lassen
const API = `http://${HOST}/api`;
const PASSWORD = 'testspieler-lokal';

// Name, Ore (Zehnerpotenz), Dark Matter, Kristalle (Zehnerpotenz), Welle, Kills, Monolith: Partien gegen die KI, Siege im 1 gegen 1
const PLAYERS = [
  ['Luna', 22.4, 612, 10.9, 71, 3120, 34, 4], ['Mika_07', 21.7, 845, 9.2, 58, 2440, 12, 1],
  ['PixelPaul', 20.9, 388, 11.3, 83, 3980, 41, 2], ['nova', 23.1, 1204, 10.1, 44, 1610, 6, 6],
  ['Jonte', 19.8, 274, 8.4, 66, 2890, 18, 0], ['kaya.exe', 18.6, 190, 7.7, 52, 2105, 27, 5],
  ['Robin', 20.2, 455, 9.8, 39, 1330, 3, 1], ['TowerTom', 15.3, 61, 5.2, 97, 5210, 0, 0],
  ['Zoe', 17.9, 143, 7.1, 35, 1180, 48, 3], ['Emil2012', 14.2, 38, 4.6, 27, 760, 9, 0],
  ['Finn.S', 19.1, 226, 8.9, 48, 1870, 22, 2], ['ada', 21.2, 530, 10.4, 61, 2610, 45, 8],
  ['Bennet', 12.7, 19, 3.1, 22, 590, 2, 0], ['Lotte', 16.5, 97, 6.3, 31, 940, 15, 1],
  ['DerEchteMax', 18.0, 165, 7.9, 55, 2290, 30, 3], ['sky_walker', 20.6, 402, 9.5, 74, 3350, 0, 0],
  ['Ole', 11.4, 12, 2.4, 18, 410, 4, 0], ['Mathilda', 17.2, 118, 6.8, 42, 1490, 24, 1],
];
const Logic = new Function(`${readFileSync(new URL('../games/monolith/logic.js', import.meta.url), 'utf8')}\nreturn Logic;`)();

async function call(path, body, token) {
  const res = await fetch(API + path, {
    method: body ? 'POST' : 'GET', body: body && JSON.stringify(body),
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) }
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(`${body?.name || path}: ${res.status} ${JSON.stringify(json)}`), { status: res.status });
  return json;
}

// Eine ganze Partie, zu Ende gespielt. Der Server spielt sie nach wie jede andere
function aiGame(id) {
  const moves = [], white = Math.random() < .5;
  let b = Logic.fresh();
  while (!Logic.done(b)) {
    const m = Logic.think(b, (b.turn === 1) === white ? 'PRISM' : 'SHADE', 5);
    b = Logic.play(b, m.cell, m.mono);
    moves.push([m.cell, m.mono ? 1 : 0]);
  }
  return { id, level: 'SHADE', white, moves };
}

// Ein echtes 1 gegen 1 über die Warteschlange: ein paar Züge, dann gibt der Verlierer auf
function duel(winner, loser) {
  return new Promise((done, fail) => {
    const socks = [winner, loser].map((player, i) => {
      const ws = new WebSocket(`ws://${HOST}/api/monolith/ws`), send = (type, payload = {}) => ws.send(JSON.stringify({ type, payload }));
      let match = null, you = '', quit = false;
      const step = s => {
        if (s.ply >= 10) { if (i && !quit) { quit = true; send('match.resign', { matchId: match }); } return; }
        if (s.turn !== you) return;
        const free = s.board.flatMap((v, c) => v ? [] : [c]);
        send('match.move', { matchId: match, ply: s.ply, cell: free[Math.floor(Math.random() * free.length)], mono: false });
      };
      ws.onopen = () => send('auth', { token: player.token });
      ws.onerror = () => fail(new Error('1 gegen 1: keine Verbindung'));
      ws.onmessage = e => {
        const { type, payload } = JSON.parse(e.data);
        if (type === 'ready') send('queue.join');
        if (type === 'match.start') { match = payload.matchId; you = payload.you; step(payload.state); }
        if (type === 'match.state') step(payload);
        if (type === 'match.end') { socks.forEach(s => s.close()); clearTimeout(late); done(); }
      };
      return ws;
    });
    const late = setTimeout(() => { socks.forEach(s => s.close()); fail(new Error('1 gegen 1: hat zu lange gedauert')); }, 8000);
  });
}

const remove = process.argv[2] === 'weg', ready = [];
for (const [i, [name, ore, dm, crystals, bestWave, bestKills, games, wins]] of PLAYERS.entries()) {
  try {
    if (remove) {
      const { token } = await call('/login', { name, password: PASSWORD, avatar: 0 });
      await call('/account/delete', { password: PASSWORD }, token);
      continue;
    }
    let token;
    try {
      ({ token } = await call('/register', { name, password: PASSWORD, avatar: (i * 3) % 8 }));
      const save = (key, value) => ({ key, value: JSON.stringify(value), base: 0 });
      await call('/sync', { have: {}, put: [
        save('am_v6', { lo: 10 ** ore, dm, totalCrystals: 10 ** crystals }),
        save('lonelyTower_v5', { bestWave, bestKills })
      ] }, token);
    } catch (e) {
      if (e.status !== 409) throw e;
      ({ token } = await call('/login', { name, password: PASSWORD, avatar: 0 }));
    }
    const { player } = await call('/monolith/profile', null, token);
    if (!player.matchesPlayed && games) await call('/monolith/matches/sync', { matches: Array.from({ length: games }, (_, n) => aiGame(`test-${i}-${n}-${Date.now().toString(36)}`)) }, token);
    ready.push({ name, token, wins: Math.max(0, wins - player.onlineWins) });
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
if (!remove) {
  let n = 0;
  try {
    for (const p of ready) for (let k = 0; k < p.wins; k++) {
      let foe = ready[n++ % ready.length];
      if (foe === p) foe = ready[n++ % ready.length];
      await duel(p, foe);
    }
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
console.log(remove ? 'Testspieler gelöscht.' : 'Testspieler angelegt.');
