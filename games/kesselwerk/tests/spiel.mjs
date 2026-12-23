// ── Kesselwerk: kompletter Weg durch die Game-Box ────────────────────────────
// Start aus der Box, Tutorial mit Tippen und Ziehen, forschen, speichern über das Rust-Backend,
// schließen, neu laden, auf einem zweiten Gerät weiterspielen.
//   node games/kesselwerk/tests/spiel.mjs [hoch|quer|desktop] [Ordner für Bilder]
import { starte, browser } from './umgebung.mjs';
import assert from 'node:assert/strict';

const [,, geraet = 'hoch', out] = process.argv;
const GERAETE = { hoch: { viewport: { width: 393, height: 851 }, hasTouch: true, isMobile: true }, quer: { viewport: { width: 851, height: 393 }, hasTouch: true, isMobile: true }, desktop: { viewport: { width: 1120, height: 640 } } };
const PATH = 'games/kesselwerk/index.html', touch = geraet !== 'desktop';
const env = await starte(), br = await browser(), errors = [];
const ok = m => console.log('ok     ', geraet + ':', m);
async function box(name, neu) {
  const ctx = await br.newContext({ ...GERAETE[geraet], serviceWorkers: 'block' }), page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e))); page.on('console', m => { if (m.type() === 'error' && !m.text().includes('focus-without-user-activation')) errors.push(m.text()); });
  await ctx.addInitScript(() => { if (!localStorage.kesselwerk_settings) localStorage.kesselwerk_settings = '{"tier":"spar","spar":true,"ton":0,"musik":0}'; });
  await page.goto(env.url + '?pwa=1'); await page.waitForFunction(() => window.GameBoxReady, null, { timeout: 20000 });
  await page.evaluate(([n, neu]) => (neu ? Core.register({ name: n, password: 'geheim-geheim' }) : Core.login({ name: n, password: 'geheim-geheim' })).then(goHome), [name, neu]);
  return { ctx, page };
}
async function start(page) {
  await page.evaluate(p => launchGame({ ..._startGamesList.find(g => g.path === p), soon: false }), PATH);
  const f = await (await page.waitForSelector('#game-frame')).contentFrame(); await f.waitForSelector('#load.off', { state: 'attached', timeout: 40000 }); return f;
}
const save = p => p.evaluate(() => JSON.parse(localStorage.kesselwerk_v1 || 'null'));
try {
  const { ctx, page } = await box('Kessel' + geraet, true);
  let f = await start(page); ok('startet aus der Game-Box');
  const press = async sel => { const e = await f.waitForSelector(sel, { timeout: 8000 }); if (touch) await e.tap(); else await e.click(); await page.waitForTimeout(120); };
  const shot = async n => { if (out) await page.screenshot({ path: `${out}/${geraet}-${n}.png` }); };
  await press('[data-do=tafelzu]');
  // Dem Zeigefinger folgen, bis das Band dran ist
  const goal = () => f.evaluate(() => document.querySelector('.goal b').textContent);
  for (let i = 0; i < 90 && !(await goal()).startsWith('Zieh'); i++) {
    const p = await f.evaluate(() => { const e = document.getElementById('pointer'), r = e.getBoundingClientRect(); return e.classList.contains('on') ? [r.left + 20, r.top + 3] : null; });
    if (p) { if (touch) await page.touchscreen.tap(...p); else await page.mouse.click(...p); } await page.waitForTimeout(p ? 260 : 400);
  }
  assert.ok((await goal()).startsWith('Zieh'), 'Tutorial bleibt hängen: ' + await goal()); ok('stanzen, verkaufen, verbessern, Schaufelwerk bauen'); await shot('1-gebaut');
  await press('#t-belt'); await page.waitForTimeout(900);
  // Von der Maschine zur Rampe ziehen; der Zeigefinger zeigt den Weg
  const way = []; for (let i = 0; i < 60; i++) { way.push(await f.evaluate(() => { const r = document.getElementById('pointer').getBoundingClientRect(); return document.getElementById('pointer').classList.contains('on') ? [r.left + 20, r.top] : null; })); await page.waitForTimeout(60); }
  const pts = way.filter(Boolean), a = pts.reduce((m, p) => p[0] < m[0] ? p : m), b = pts.reduce((m, p) => p[0] > m[0] ? p : m), at = k => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  if (touch) { const c = await ctx.newCDPSession(page), T = (type, p) => c.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] }); await T('touchStart', at(0)); for (let i = 1; i <= 24; i++) { const p = at(i / 24), l = Math.min(1, Math.hypot(p[0] - a[0], p[1] - a[1]) / 90) * 58; await T('touchMove', [p[0], p[1] + l]); await page.waitForTimeout(25); } for (let i = 0; i < 4; i++) { await T('touchMove', [b[0] + i, b[1] + 58]); await page.waitForTimeout(40); } await shot('2-ziehen'); await T('touchEnd'); } else { await page.mouse.move(...a); await page.mouse.down(); for (let i = 1; i <= 24; i++) { await page.mouse.move(...at(i / 24)); await page.waitForTimeout(25); } await shot('2-ziehen'); await page.mouse.up(); }
  await f.waitForFunction(() => !document.querySelector('.goal b').textContent.startsWith('Zieh'), null, { timeout: 25000 }); ok('Förderband gezogen, Kohle wird verkauft'); await shot('3-laeuft');
  await press('#b-forschung'); await press('.tab:nth-child(2)'); await shot('4-forschung'); await press('.x');
  await press('#b-werk'); await press('[data-do="fenster:statistik"]'); await press('.x');
  // Schließen über den Knopf der Game-Box: Stand landet im Backend
  const before = await f.evaluate(() => Number(document.querySelector('.cash b').textContent.replace(/\D/g, '')));
  if (touch) await page.tap('.game-menu-btn'); else await page.click('.game-menu-btn'); await page.waitForTimeout(500); await shot('5-menue');
  await page.evaluate(() => closeGame()); await page.waitForTimeout(700); const s = await save(page); assert.ok(s?.buildings.length >= 6 && s.tut >= 5); assert.ok(s.money >= before - 1); ok('gespeichert und zurück in der Game-Box'); await shot('6-box');
  await page.evaluate(() => Core.sync()); f = await start(page); await f.waitForTimeout(600); assert.equal((await save(page)).buildings.length, s.buildings.length); await page.evaluate(() => closeGame()); await page.waitForTimeout(500); await page.evaluate(() => Core.sync()); ok('neu geöffnet, alles noch da');
  const { page: p2 } = await box('Kessel' + geraet, false); await p2.waitForFunction(() => localStorage.kesselwerk_v1, null, { timeout: 8000 }); assert.equal((await save(p2)).buildings.length, s.buildings.length); ok('zweites Gerät bekommt den Stand vom Rust-Backend');
  const boards = await p2.evaluate(() => Core.boards('kesselwerk').then(b => JSON.stringify(b)).catch(e => 'Fehler ' + e)); assert.ok(boards.includes('Umsatz') && boards.includes('Kessel' + geraet), boards); ok('Rangliste führt den Umsatz');
  assert.deepEqual(errors, []); assert.ok(!/error|panic|warn/i.test(env.log()), env.log()); ok('keine Fehler in Konsole und Backend-Log');
} catch (e) { if (out) for (const c of br.contexts()) for (const p of c.pages()) await p.screenshot({ path: `${out}/${geraet}-fehler.png` }).catch(() => {}); console.log('FEHLER ', geraet, e.message, errors.join('\n')); process.exitCode = 1; }
await br.close(); await env.ende(); process.exit(process.exitCode || 0);
