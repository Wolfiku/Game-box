// ── Prüft, dass alle Spiele der Game-Box starten und sich schließen lassen ───
//   node games/kesselwerk/tests/andere-spiele.mjs [Ordner für Bilder]
import { starte, browser, ROOT } from './umgebung.mjs';
import { readFile } from 'node:fs/promises';

const out = process.argv[2];
const env = await starte(), b = await browser();
const games = JSON.parse(await readFile(ROOT + 'games/gamelist.json', 'utf8')).games.filter(g => !g.hidden);
let bad = 0;
await Promise.all([0, 1, 2].map(async lane => {
  const ctx = await b.newContext({ viewport: { width: 412, height: 860 }, hasTouch: true, serviceWorkers: 'block' });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('focus-without-user-activation')) errors.push(m.text()); });
  await page.goto(env.url + '?pwa=1');
  await page.waitForFunction(() => window.GameBoxReady, null, { timeout: 20000 });
  await page.evaluate(n => Core.register({ name: n, password: 'geheim-geheim' }).then(goHome), 'Test' + lane);
  for (const g of games.filter((_, i) => i % 3 === lane)) {
    errors.length = 0;
    await page.evaluate(path => launchGame({ ..._startGamesList.find(g => g.path === path), soon: false }), g.path);
    await page.waitForTimeout(3500);
    const ok = await page.evaluate(() => { const d = document.getElementById('game-frame').contentDocument; return d.readyState === 'complete' && d.body.childElementCount > 0; });
    if (out) await page.screenshot({ path: `${out}/${g.path.split('/')[1]}.png` });
    await page.evaluate(() => closeGame());
    await page.waitForTimeout(500);
    const home = await page.evaluate(() => document.getElementById('screen-home').classList.contains('active'));
    if (!ok || !home || errors.length) bad++;
    console.log(ok && home && !errors.length ? 'ok     ' : 'FEHLER ', g.name, errors.join(' | '));
  }
}));
await b.close(); await env.ende();
console.log('Backend-Log:', env.log().trim() || '(leer)');
process.exit(bad ? 1 : 0);
