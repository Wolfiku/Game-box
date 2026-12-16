// Füllt die Bestenlisten auf dem lokalen Server mit erfundenen Spielern.
//   node server/testspieler.mjs        anlegen
//   node server/testspieler.mjs weg    wieder löschen
const API = 'http://127.0.0.1:8787/api'; // absichtlich fest: nie gegen den echten Server laufen lassen
const PASSWORD = 'testspieler-lokal';

// Name, Ore (Zehnerpotenz), Dark Matter, Kristalle (Zehnerpotenz), Welle, Kills
const PLAYERS = [
  ['Luna', 22.4, 612, 10.9, 71, 3120], ['Mika_07', 21.7, 845, 9.2, 58, 2440],
  ['PixelPaul', 20.9, 388, 11.3, 83, 3980], ['nova', 23.1, 1204, 10.1, 44, 1610],
  ['Jonte', 19.8, 274, 8.4, 66, 2890], ['kaya.exe', 18.6, 190, 7.7, 52, 2105],
  ['Robin', 20.2, 455, 9.8, 39, 1330], ['TowerTom', 15.3, 61, 5.2, 97, 5210],
  ['Zoe', 17.9, 143, 7.1, 35, 1180], ['Emil2012', 14.2, 38, 4.6, 27, 760],
  ['Finn.S', 19.1, 226, 8.9, 48, 1870], ['ada', 21.2, 530, 10.4, 61, 2610],
  ['Bennet', 12.7, 19, 3.1, 22, 590], ['Lotte', 16.5, 97, 6.3, 31, 940],
  ['DerEchteMax', 18.0, 165, 7.9, 55, 2290], ['sky_walker', 20.6, 402, 9.5, 74, 3350],
  ['Ole', 11.4, 12, 2.4, 18, 410], ['Mathilda', 17.2, 118, 6.8, 42, 1490],
];

async function post(path, body, token) {
  const res = await fetch(API + path, {
    method: 'POST', body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) }
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${body.name || path}: ${res.status} ${JSON.stringify(json)}`);
  return json;
}

const remove = process.argv[2] === 'weg';
for (const [i, [name, ore, dm, crystals, bestWave, bestKills]] of PLAYERS.entries()) {
  try {
    if (remove) {
      const { token } = await post('/login', { name, password: PASSWORD, avatar: 0 });
      await post('/account/delete', { password: PASSWORD }, token);
      continue;
    }
    const { token } = await post('/register', { name, password: PASSWORD, avatar: (i * 3) % 8 });
    const save = (key, value) => ({ key, value: JSON.stringify(value), base: 0 });
    await post('/sync', { have: {}, put: [
      save('am_v6', { lo: 10 ** ore, dm, totalCrystals: 10 ** crystals }),
      save('lonelyTower_v5', { bestWave, bestKills })
    ] }, token);
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
console.log(remove ? 'Testspieler gelöscht.' : 'Testspieler angelegt.');
