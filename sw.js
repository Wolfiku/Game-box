// ── Game-Box sw.js ────────────────────────────────────────────────────────────
// Updates ohne Versionsnummer: check() lädt alle Dateien aus FILES neu und vergleicht den Inhalt.
// Hat sich etwas geändert, entsteht ein komplett neuer Speicher (ein "Stand"). Erst wenn alles da ist,
// bekommt er die Markierung DONE und wird benutzt. Bricht es vorher ab, bleibt der alte Stand ganz.
// So gibt es nie eine Mischung aus alten und neuen Dateien, und man kann nichts vergessen hochzuzählen.

const BASE = self.location.pathname.replace(/sw\.js$/, '');
const STAND = 'gamebox-stand-';      // + Zeitstempel
const RUNTIME = 'gamebox-runtime';   // alles, was nicht in FILES steht
const DONE = BASE + '__fertig';

// Der Kern der Box und kleine Spiele. Fehlt hier eine Datei, lädt sie trotzdem, nur eben direkt aus dem Netz
const FILES = [
  'index.html', 'style.css', 'christmas.css', 'core.js', 'ui.js', 'stats.js', 'app.js', 'nav.js', 'christmas.js', 'trailer.js', 'trailer.css', 'manifest.json', 'rechtliches.html',
  'assets/bg-wallpaper.jpg', 'assets/ui-bg.jpg', 'icons/icon-192.png', 'icons/icon-512.png',
  'games/gamelist.json', 'playtest.json',
  'games/byte-land/index.html', 'games/byte-land/style.css', 'games/byte-land/game.js',
  'games/byte-land/icon.svg', 'games/byte-land/menu-hero.svg',
  'games/easy-chess/index.html', 'games/easy-chess/style.css', 'games/easy-chess/app.js',
  'games/easy-chess/chess-engine.js', 'games/easy-chess/icon.svg', 'games/easy-chess/menu-hero.svg',
  'games/breakout-404/index.html', 'games/breakout-404/style.css', 'games/breakout-404/game.js', 'games/breakout-404/icon.svg', 'games/breakout-404/menu-hero.svg',
  'games/tto/index.html',
  'games/astrominer/index.html', 'games/astrominer/icon.jpeg', 'games/astrominer/menu-hero.svg',
  'games/lonely-tower/index.html', 'games/lonely-tower/icon.svg', 'games/lonely-tower/assets/menu-hero.jpg',
  // Three.js liegt bei uns und wird schon bei der Installation gespeichert: 3D-Spiele laufen ohne Internet
  'vendor/three/three.module.min.js', 'vendor/three/three.core.min.js',
  'games/tag-und-tal/index.html', 'games/tag-und-tal/style.css', 'games/tag-und-tal/game.js', 'games/tag-und-tal/logic.js', 'games/tag-und-tal/land.js',
  'games/tag-und-tal/sky.js', 'games/tag-und-tal/wonders.js', 'games/tag-und-tal/sound.js', 'games/tag-und-tal/bricolage.woff2',
  'games/tag-und-tal/icon.svg', 'games/tag-und-tal/menu-hero.jpg',
  'games/monolith/index.html', 'games/monolith/style.css', 'games/monolith/logic.js', 'games/monolith/game.js',
  'games/monolith/icons/icon.svg', 'games/monolith/menu-hero.jpg', 'games/monolith/bg-hoch.jpg',
  'games/kesselwerk/index.html', 'games/kesselwerk/style.css', 'games/kesselwerk/game.js', 'games/kesselwerk/goals.js', 'games/kesselwerk/data.js', 'games/kesselwerk/story.js',
  'games/kesselwerk/sim.js', 'games/kesselwerk/view.js', 'games/kesselwerk/world.js', 'games/kesselwerk/models.js', 'games/kesselwerk/creatures.js', 'games/kesselwerk/kit.js', 'games/kesselwerk/shader.js',
  'games/kesselwerk/ui.js', 'games/kesselwerk/icons.js', 'games/kesselwerk/input.js', 'games/kesselwerk/sound.js', 'games/kesselwerk/icon.svg', 'games/kesselwerk/menu-hero.jpg',
  'games/jump-and-dash/index.html', 'games/jump-and-dash/gabel.js', 'games/jump-and-dash/abschuss.js', 'games/jump-and-dash/style.css', 'games/jump-and-dash/game.js', 'games/jump-and-dash/level1.js', 'games/jump-and-dash/level2.js', 'games/jump-and-dash/bruecke.js', 'games/jump-and-dash/level3.js', 'games/jump-and-dash/level4.js', 'games/jump-and-dash/level5.js', 'games/jump-and-dash/park.js', 'games/jump-and-dash/parklicht.js', 'games/jump-and-dash/parkteile.js', 'games/jump-and-dash/rummelplatz.js', 'games/jump-and-dash/level6.js', 'games/jump-and-dash/hafen.js', 'games/jump-and-dash/hafenlicht.js', 'games/jump-and-dash/hafenteile.js', 'games/jump-and-dash/level7.js', 'games/jump-and-dash/flughafen.js', 'games/jump-and-dash/fluglicht.js', 'games/jump-and-dash/flugteile.js', 'games/jump-and-dash/level11.js', 'games/jump-and-dash/flipperbahn.js', 'games/jump-and-dash/flipperlicht.js', 'games/jump-and-dash/flipperteile.js', 'games/jump-and-dash/flipper.js', 'games/jump-and-dash/flipperspiel.js', 'games/jump-and-dash/karte3.js', 'games/jump-and-dash/level8.js', 'games/jump-and-dash/schneewelt.js', 'games/jump-and-dash/schneelicht.js', 'games/jump-and-dash/schneeteile.js', 'games/jump-and-dash/level9.js', 'games/jump-and-dash/fallwelt.js', 'games/jump-and-dash/level10.js', 'games/jump-and-dash/level12.js', 'games/jump-and-dash/bahnwelt.js', 'games/jump-and-dash/bahnteile.js', 'games/jump-and-dash/level13.js', 'games/jump-and-dash/quellwelt.js', 'games/jump-and-dash/quellteile.js', 'games/jump-and-dash/quellenlicht.js', 'games/jump-and-dash/hoehlwelt.js', 'games/jump-and-dash/kristalllicht.js', 'games/jump-and-dash/hoehlteile.js', 'games/jump-and-dash/falllicht.js', 'games/jump-and-dash/fallteile.js', 'games/jump-and-dash/karte2.js', 'games/jump-and-dash/stadt.js', 'games/jump-and-dash/stadtlicht.js', 'games/jump-and-dash/viertel.js', 'games/jump-and-dash/staudamm.js', 'games/jump-and-dash/offen.js', 'games/jump-and-dash/fahrzeuge.js', 'games/jump-and-dash/path.js', 'games/jump-and-dash/world.js', 'games/jump-and-dash/stage.js', 'games/jump-and-dash/karte.js', 'games/jump-and-dash/orte.js', 'games/jump-and-dash/outside.js', 'games/jump-and-dash/things.js',
  'games/jump-and-dash/robot.js', 'games/jump-and-dash/kit.js', 'games/jump-and-dash/gl.js', 'games/jump-and-dash/look.js', 'games/jump-and-dash/fx.js', 'games/jump-and-dash/letters.js', 'games/jump-and-dash/sound.js', 'games/jump-and-dash/fonts/dela.woff2', 'games/jump-and-dash/fonts/barlow.woff2', 'games/jump-and-dash/icon.svg', 'games/jump-and-dash/menu-hero.jpg'
].map(f => BASE + f);

// ── Stände ────────────────────────────────────────────────────────────────────
let current = null;
async function stand() {
  if (current && await caches.has(current)) return current;
  current = null;
  const names = (await caches.keys()).filter(k => k.startsWith(STAND)).sort().reverse();
  for (const name of names) if (await (await caches.open(name)).match(DONE)) return current = name;
  return null;
}

// WLAN-Anmeldeseiten antworten auf alles mit HTML: so etwas darf nie als Update durchgehen
const TYPES = { html: /html/, js: /javascript|ecmascript/, css: /css/, json: /json/, svg: /svg/, png: /image/, jpg: /image/, jpeg: /image/, woff2: /font|octet-stream/ };
async function load(file) {
  const res = await fetch(file, { cache: 'no-cache', signal: AbortSignal.timeout(60000) });
  if (res.status === 404 || res.status === 410) {
    if (file === BASE + 'index.html') throw new Error('index.html fehlt');
    return null; // eine gelöschte Datei darf nicht alle Updates aufhalten
  }
  const type = res.headers.get('Content-Type') || '';
  if (!res.ok || res.redirected || !TYPES[file.split('.').pop()].test(type)) throw new Error(`${file}: ${res.status} ${type}`);
  return { body: await res.arrayBuffer(), type };
}
function same(a, b) {
  if (a.byteLength !== b.byteLength) return false;
  const x = new Uint8Array(a), y = new Uint8Array(b);
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
  return true;
}

async function compare() {
  const fresh = await Promise.all(FILES.map(load));
  current = null;
  const name = await stand(), old = name && await caches.open(name);
  let changed = !old;
  for (let i = 0; i < FILES.length && !changed; i++) {
    const hit = await old.match(FILES[i]);
    changed = Boolean(hit) !== Boolean(fresh[i]) || Boolean(hit && !same(await hit.arrayBuffer(), fresh[i].body));
  }
  if (!changed) return;
  const next = STAND + Date.now();
  try {
    const cache = await caches.open(next);
    await Promise.all(FILES.map((f, i) => fresh[i] && cache.put(f, new Response(fresh[i].body, { headers: { 'Content-Type': fresh[i].type } }))));
    await cache.put(DONE, new Response('ok'));
  } catch (e) { // zum Beispiel Speicher voll
    await caches.delete(next);
    throw e;
  }
  current = next;
  // Auch Speicher aus der Zeit mit Versionsnummern (gamebox-2026…) räumt das hier weg
  for (const k of await caches.keys()) if (k.startsWith('gamebox-') && k !== next && k !== RUNTIME) await caches.delete(k);
}
// Nie zwei Vergleiche gleichzeitig, auch nicht aus altem und neuem Service Worker
let checking = null;
const check = () => checking ??= (navigator.locks ? navigator.locks.request('gamebox-update', compare) : compare()).finally(() => { checking = null; });

self.addEventListener('install', e => {
  self.skipWaiting();
  // Klappt das Laden nicht, reicht ein vorhandener Stand
  e.waitUntil(check().catch(async err => { if (!await stand()) throw err; }));
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

// ── Fragen von der Seite ──────────────────────────────────────────────────────
// 'stand': welcher Stand läuft. 'check': vorher nach Neuem schauen
self.addEventListener('message', e => {
  const port = e.ports[0];
  if (!port) return;
  e.waitUntil((async () => {
    let ok = true;
    if (e.data === 'check') await check().catch(() => { ok = false; });
    port.postMessage({ stand: await stand(), ok });
  })());
});

// ── Dateien ausliefern ────────────────────────────────────────────────────────
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith(BASE)) return;
  if (url.pathname.endsWith('.mp4')) return; // Safari holt Videos in Stücken, das kann der Speicher nicht
  if (url.searchParams.has('neu')) return; // Reparatur: am Speicher vorbei direkt ins Netz
  e.respondWith(serve(e, url));
});
async function serve(e, url) {
  const path = url.pathname === BASE ? BASE + 'index.html' : url.pathname;
  if (FILES.includes(path)) {
    const name = await stand(), hit = name && await (await caches.open(name)).match(path);
    if (hit) return hit;
  }
  const cache = await caches.open(RUNTIME), cached = await cache.match(e.request, { ignoreVary: true });
  const net = fetch(e.request, e.request.mode === 'navigate' ? undefined : { cache: 'no-cache' }).then(async res => {
    if (res.status === 200 && !res.redirected) await cache.put(e.request, res.clone()).catch(() => {});
    return res;
  });
  const code = /\.(html|js|css|json)$|\/$/.test(path);
  if (cached && !code) { e.waitUntil(net.catch(() => {})); return cached; } // Bilder sofort, im Hintergrund auffrischen
  // Hängt das Netz, nach 8 Sekunden die gespeicherte Fassung nehmen
  const late = cached && new Promise(done => setTimeout(() => done(cached), 8000));
  try { return await (late ? Promise.race([net, late]) : net); }
  catch { return cached || new Response('Offline', { status: 503 }); }
}
