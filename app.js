// ── Game-Box app.js ───────────────────────────────────────────────────────────
const BASE = (() => {
  for (const s of document.querySelectorAll('script[src]'))
    if (s.src.endsWith('app.js')) return s.src.replace('app.js', '');
  return window.location.href.replace(/[^/]*$/, '');
})();

// ── Sperre & Kick ─────────────────────────────────────────────────────────────
function formatBanRemaining(until) {
  const diff = Math.max(0, until - Date.now());
  const mins = Math.ceil(diff / 60000);
  if (mins < 60) return `Noch ${mins} Min.`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hours < 24) return remMins ? `Noch ${hours} Std. ${remMins} Min.` : `Noch ${hours} Std.`;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours ? `Noch ${days} Tg. ${remHours} Std.` : `Noch ${days} Tg.`;
}

function showBanBlock(ban) {
  if ($('ban-block-overlay')) return;
  const isTimeout = Boolean(ban?.until);
  const overlay = el('div', 'overlay center show');
  overlay.id = 'ban-block-overlay';
  overlay.style.zIndex = '99999';
  const box = el('div', 'confirm-box ban-box');
  const badge = el('div', 'ban-badge' + (isTimeout ? ' timeout' : ''), isTimeout ? 'Timeout aktiv' : 'Dauerhaft gebannt');
  const title = el('h3', '', isTimeout ? 'Account im Timeout' : 'Account gebannt');
  const desc = el(
    'p',
    '',
    isTimeout
      ? 'Du wurdest vorübergehend gesperrt und kannst Gamebox bis zum Ablauf des Timeouts nicht nutzen.'
      : 'Dein Account wurde dauerhaft gesperrt. Du kannst Gamebox nicht mehr nutzen.'
  );
  const meta = el(
    'div',
    'ban-meta',
    isTimeout
      ? `${formatBanRemaining(ban.until)} · Bis ${new Date(ban.until).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })}`
      : 'Dauer: Unbegrenzt'
  );
  const out = el('button', 'btn btn-danger', 'Abmelden');
  out.addEventListener('click', async () => { await Core.logout(); location.reload(); });
  box.append(badge, title, desc, meta);
  if (ban?.reason) box.append(el('div', 'ban-reason', `Grund: ${ban.reason}`));
  box.append(out);
  overlay.append(box);
  document.body.append(overlay);
}

// ── Updates ───────────────────────────────────────────────────────────────────
// Der Service Worker vergleicht beim Start alle Dateien (siehe sw.js). Gibt es etwas Neues, lädt die Seite noch
// während des Intros einmal neu. Kommt es später an, wird es aktiv, sobald die Box im Hintergrund liegt, sonst beim nächsten Start
const Updates = (() => {
  const SEEN = 'gamebox_stand', RELOADED = 'gamebox_neu_geladen';
  const sw = navigator.serviceWorker, hadWorker = Boolean(sw?.controller);
  let reg = null, loaded = null, waiting = false, installed = false;

  async function ask(what, ms) {
    const worker = reg?.active;
    if (!worker) return null;
    return new Promise(done => {
      const line = new MessageChannel();
      line.port1.onmessage = e => done(e.data);
      setTimeout(() => done(null), ms); // ältere Service Worker antworten nicht
      worker.postMessage(what, [line.port2]);
    });
  }
  function reload() {
    const last = Number(sessionStorage.getItem(RELOADED)) || 0;
    if (Date.now() - last < 60000) return false; // nie im Kreis neu laden
    sessionStorage.setItem(RELOADED, Date.now());
    location.reload();
    return true;
  }
  // Ergebnis: 'neu', 'aktuell' oder 'fehler'
  async function check(ms = 60000) {
    if (!reg) return 'fehler';
    reg.update().catch(() => {});
    const answer = await ask('check', ms);
    if (!answer?.ok) return 'fehler';
    if (!loaded) { loaded = answer.stand; localStorage.setItem(SEEN, loaded); }
    waiting = answer.stand !== loaded;
    return waiting ? 'neu' : 'aktuell';
  }
  // Nicht neu laden, solange der Wiederherstellungscode zu sehen ist: wer ihn in eine andere App kopiert, verliert ihn sonst
  const free = () => waiting && !_running && !$('recovery').classList.contains('show');

  async function start() {
    if (!sw) return;
    try { reg = await sw.register(BASE + 'sw.js', { updateViaCache: 'none' }); } catch { reg = await sw.getRegistration().catch(() => null); }
    if (!reg) return;
    const seen = localStorage.getItem(SEEN);
    loaded = (await ask('stand', 1500))?.stand || null;
    installed = seen ? Boolean(loaded) && seen !== loaded : hadWorker;
    if (loaded) localStorage.setItem(SEEN, loaded);
    if (await check() === 'neu' && $('screen-loading').classList.contains('active') && reload()) await new Promise(() => {});
  }
  setInterval(() => check().catch(() => {}), 10 * 60 * 1000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (free()) setTimeout(() => { if (document.hidden && free()) reload(); }, 2000); } // erst Spielstände hochladen lassen
    else check().catch(() => {});
  });
  return {
    start, check, reload,
    // Einmal nach dem Start, danach nie wieder
    announce() { if (installed) toast('Update installiert', { kind: 'update', duration: 2200 }); installed = false; }
  };
})();

// ── Playtest ──────────────────────────────────────────────────────────────────
// Codes stehen in playtest.json, aber nur als SHA-256 von salt + Code. Reine Oberfläche wie die Release-Sperre.
// weeks: Code der Woche für Spiele, die noch nicht erschienen sind (Einstellungen, Über). Wird bei jedem Start neu gefragt
const Playtest = (() => {
  const two = n => String(n).padStart(2, '0');
  let list = null;
  const load = () => list ??= fetch(BASE + 'playtest.json', { cache: 'no-store' })
    .then(r => r.ok ? r.json() : Promise.reject(new Error(r.status)))
    .catch(e => { list = null; throw e; });
  async function hash(salt, code) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + code));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
  const digits = code => /^\d{4,8}$/.test(code);
  // Antwort: Fehlertext oder '' für richtig
  async function checkWeek(code) {
    if (!digits(code)) return 'Der Code besteht aus Ziffern.';
    const p = await load(), day = today(), week = p.weeks.find(w => w.from <= day && day <= w.to);
    if (!week) return 'Für diese Woche gibt es keinen Playtest-Code.';
    return await hash(p.salt, code) === week.hash ? '' : 'Der Code stimmt nicht.';
  }
  return { checkWeek };
})();

// ── Screens ───────────────────────────────────────────────────────────────────
function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}
// ── Games ─────────────────────────────────────────────────────────────────────
async function loadGames() {
  try {
    const r = await fetch(BASE + 'games/gamelist.json', { cache: 'no-store' });
    return (await r.json()).games || [];
  } catch { return []; }
}
let _fsAction = null, _fsGame = null;

function openCardFullscreen({ bgSrc, iconHtml, title, desc, path, accent, soon, version, earlyAccess, onStart }) {
  const fs = document.getElementById('card-fullscreen');
  const bg = document.getElementById('fs-bg');
  bg.src = bgSrc;
  document.getElementById('fs-icon-wrap').innerHTML = iconHtml;
  document.getElementById('fs-title').textContent = title;
  const verBtn = document.getElementById('fs-version-badge');
  if (verBtn) {
    const label = [earlyAccess && EARLY_ACCESS, version && `v${version}`].filter(Boolean).join(' · ');
    verBtn.classList.toggle('early', Boolean(earlyAccess));
    verBtn.textContent = label;
    verBtn.hidden = !label;
  }
  document.getElementById('fs-desc').textContent = desc || '';
  $('fs-early').hidden = !earlyAccess;
  const playSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>`;
  document.getElementById('fs-start-btn').innerHTML = `${playSvg} Start`;
  _fsAction = onStart;
  fs.style.setProperty('--game-accent', accent || '#ffffff');
  mountBoards($('fs-boards'), path, { all: true });
  fs.classList.toggle('soon', Boolean(soon));
  $('fs-start-btn').disabled = Boolean(soon);
  if (soon) $('fs-start-btn').textContent = SOON;
  fs.classList.add('show');
  fs.setAttribute('aria-hidden', 'false');
}

function closeCardFullscreen() {
  const fs = document.getElementById('card-fullscreen');
  fs.classList.remove('show');
  fs.setAttribute('aria-hidden', 'true');
  _fsAction = null;
  _fsGame = null;
  LiveScene.update();
}

document.getElementById('fs-close-btn').addEventListener('click', closeCardFullscreen);
document.getElementById('fs-version-badge')?.addEventListener('click', () => {
  if (_fsGame && !_fsGame.soon && _fsGame.patchlogs?.length) openPatchlog(_fsGame);
});
document.getElementById('fs-start-btn').addEventListener('click', async () => {
  const action = _fsAction;
  closeCardFullscreen();
  if (action) await action();
});

function updateHomeClock() {
  const el = document.getElementById('home-clock');
  if (!el) return;
  const now = new Date();
  el.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
updateHomeClock();
setInterval(updateHomeClock, 15000);

$('btn-top-stats').addEventListener('click', () => Stats.open('overview'));
$('btn-top-settings').addEventListener('click', () => Settings.open());
$('btn-top-action').addEventListener('click', e => Quick.open(e.currentTarget, false));
$('game-menu-btn').addEventListener('click', e => Quick.open(e.currentTarget, true));

function openAllGamesOverlay() {
  const overlay = document.getElementById('all-games-overlay');
  overlay.classList.add('show');
  overlay.setAttribute('aria-hidden', 'false');
}

function closeAllGamesOverlay() {
  const overlay = document.getElementById('all-games-overlay');
  overlay.classList.remove('show');
  overlay.setAttribute('aria-hidden', 'true');
}

document.getElementById('btn-all-games').addEventListener('click', openAllGamesOverlay);
document.getElementById('close-all-games-btn').addEventListener('click', closeAllGamesOverlay);
document.getElementById('all-games-overlay').addEventListener('click', e => {
  if (e.target === e.currentTarget) closeAllGamesOverlay();
});

// Vertikales Scrollen / Swipen auf der Startseite:
// Nächstes/vorheriges Spiel auswählen — und ganz unten "Alle Spiele" öffnen
(() => {
  const startPage = document.getElementById('home-page-start');
  let touchStartY = null;
  let touchStartX = null;
  let lastStepAt = 0;

  function stepVertical(dir) {
    const now = Date.now();
    if (now - lastStepAt < 280) return;
    lastStepAt = now;
    if (!_startGamesList.length) return;
    const idx = _startGamesList.findIndex(g => g.path === _selectedStartGame?.path);
    const cur = idx >= 0 ? idx : 0;
    if (dir > 0) {
      if (cur < _startGamesList.length - 1) {
        selectStartGame(_startGamesList[cur + 1]);
      } else {
        openAllGamesOverlay();
      }
    } else if (dir < 0 && cur > 0) {
      selectStartGame(_startGamesList[cur - 1]);
    }
  }

  startPage.addEventListener('wheel', e => {
    if (Math.abs(e.deltaY) > 20 && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      stepVertical(e.deltaY > 0 ? 1 : -1);
    }
  }, { passive: true });
  startPage.addEventListener('touchstart', e => {
    if (e.touches.length === 1) {
      touchStartY = e.touches[0].clientY;
      touchStartX = e.touches[0].clientX;
    }
  }, { passive: true });
  startPage.addEventListener('touchend', e => {
    if (touchStartY === null || !e.changedTouches.length) return;
    const dy = touchStartY - e.changedTouches[0].clientY;
    const dx = Math.abs(touchStartX - e.changedTouches[0].clientX);
    if (Math.abs(dy) > 42 && Math.abs(dy) > dx) {
      stepVertical(dy > 0 ? 1 : -1);
    }
    touchStartY = null;
    touchStartX = null;
  }, { passive: true });
})();

// Flüssige Parallax- & Tiefen-Animation beim Swipen zwischen Startseite und Kachel-Menü
(() => {
  const pager = document.getElementById('home-pager');
  const startBg = document.getElementById('home-bg');
  const startScrim = document.getElementById('home-scrim');
  const sidebar = document.querySelector('#home-page-start .start-sidebar');
  const stage = document.getElementById('start-stage');
  const boards = document.getElementById('stage-boards');
  const carousel = document.getElementById('game-grid');
  const dots = document.getElementById('home-dots');

  function updatePagerTransition() {
    const w = pager.clientWidth || 1;
    const p = Math.max(0, Math.min(1, pager.scrollLeft / w));
    if (startBg) {
      startBg.style.opacity = String(Math.max(0, 1 - p));
    }
    if (startScrim) {
      startScrim.style.opacity = String(Math.max(0, 1 - p));
    }
    if (sidebar) {
      sidebar.style.opacity = String(Math.max(0, 1 - p * 1.45));
      sidebar.style.transform = `translate3d(${(-p * 32).toFixed(1)}px, 0, 0)`;
    }
    if (stage) {
      stage.style.opacity = String(Math.max(0, 1 - p * 1.45));
      stage.style.transform = `translate3d(0, ${(p * 18).toFixed(1)}px, 0)`;
    }
    boards.style.opacity = String(Math.max(0, 1 - p * 1.45));
    boards.style.transform = `translate3d(${(p * 32).toFixed(1)}px, 0, 0)`;
    if (carousel) {
      carousel.style.opacity = String(p);
    }
    if (dots) dots.style.opacity = String(p);
  }
  pager.addEventListener('scroll', updatePagerTransition, { passive: true });
  window.addEventListener('resize', updatePagerTransition, { passive: true });
  updatePagerTransition();
})();

let _selectedStartGame = null;

// ── Spielstand-Infos für die Startseite ──────────────────────────────────────
// Die Spiele laufen auf derselben Adresse, ihre Spielstände sind hier lesbar.
const LAST_PLAYED_KEY = Core.LAST_PLAYED;
const readJson = Core.read;
function shortNumber(n) {
  if (n < 10000) return Math.floor(n).toLocaleString('de-DE');
  const units = ['', 'K', 'Mio.', 'Mrd.', 'Bio.', 'Brd.', 'Trio.', 'Trd.', 'Quad.', 'Qrd.', 'Quint.', 'Qnt.', 'Sext.'];
  let i = 0;
  while (n >= 1000 && i < units.length - 1) { n /= 1000; i++; }
  return n.toLocaleString('de-DE', { maximumFractionDigits: i ? 1 : 0 }) + (i ? ' ' + units[i] : '');
}
const SAVE_ICONS = {
  crown: '<path d="M1 4l3.500 3L8 2l3.500 5L15 4l-1.500 8h-11z" fill="#ffcf52"/><path d="M8 2l3.500 5L15 4l-1.500 8H8z" fill="#e5a92e"/><rect x="2.500" y="12.500" width="11" height="2" rx=".5" fill="#ffe39a"/>',
  brick: '<rect x="1" y="2" width="6" height="3" fill="#fff"/><rect x="9" y="2" width="6" height="3" fill="#ffcf52"/><circle cx="8" cy="9" r="2" fill="#fff"/><rect x="4" y="13" width="8" height="2" fill="#fff"/>',
  bytes: '<rect x="1" y="1" width="14" height="14" rx="3" fill="#3A2E2A"/><rect x="2" y="2" width="12" height="12" rx="2" fill="#F4B942"/><path d="M3 3h10v1H4v9H3z" fill="#FFE082"/><path d="M6 4h4v1h1v2h-1v1h1v3h-1v1H6zm1.5 1.5v1.7h1.7V5.500zm0 3v2h1.700v-2z" fill="#3A2E2A" fill-rule="evenodd"/>',
  ore: '<path d="M5 2h5l4 5-2 6-6 1-4-4 1-5z" fill="#6d4bb8"/><path d="M5 2h5l-2 4-5-1z" fill="#d9c8ff"/><path d="M8 6l6 1-2 6-5-3z" fill="#9b7af0"/>',
  tile: '<path d="M8 1l6.500 3.500v7L8 15l-6.500-3.500v-7z" fill="#8a5a3c"/><path d="M8 1l6.500 3.500L8 8.500 1.500 4.500z" fill="#8cc453"/><path d="M8 8.500l6.500-4v2L8 10.500l-6.500-4v-2z" fill="#ffd25e"/>',
  cog: '<path d="M6.7 1h2.6l.4 2 1.3.5 1.7-1.1 1.9 1.9-1.1 1.7.5 1.3 2 .4v2.6l-2 .4-.5 1.3 1.1 1.7-1.9 1.9-1.7-1.1-1.3.5-.4 2H6.7l-.4-2-1.3-.5-1.7 1.1-1.9-1.9 1.1-1.7-.5-1.3-2-.4V7.7l2-.4.5-1.3-1.1-1.7 1.9-1.9L5 3.5 6.3 3z" fill="#b57e2b"/><circle cx="8" cy="9" r="4.3" fill="#f0bd58"/><circle cx="8" cy="9" r="1.8" fill="#3a2208"/>',
  nut: '<path d="M4.500 2h7L15 8l-3.500 6h-7L1 8zM8 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" fill="#ffb52e" fill-rule="evenodd"/><path d="M4.500 2h7L15 8h-4a3 3 0 0 0-6 0H1z" fill="#ffe08a"/>',
  crystal: '<path d="M8 1l5 6-5 8-5-8z" fill="#2f7fd6"/><path d="M8 1L3 7h5z" fill="#bfe0ff"/><path d="M8 1l5 6H8z" fill="#7cbcff"/><path d="M3 7h5v8z" fill="#5aa9ff"/>'
};
// Liefert je Spiel: Hauptwährung, Nebenwerte, nächstes Ziel – oder null ohne Spielstand
const SAVE_INFO = {
  'games/jump-and-dash/index.html': read => {
    const s = read('jumpanddash_v1'); if (!s?.runs) return null;
    const facts = [['Tutorial', s.done ? 'geschafft' : 'noch offen']];
    if (s.done) facts.push(['Wenigste Stürze', s.fewest ? String(s.fewest) : 'keiner']);
    const b = s.levels?.bruecke; if (b?.tries) facts.push(['Brücke', b.done ? `${b.best} von 384 Muttern` : `${Math.floor(b.far * 100)} % geschafft`]);
    const d = s.levels?.staudamm; if (d?.tries) facts.push(['Staudamm', d.done ? `${d.best} von 420 Muttern` : `${Math.floor(d.far * 100)} % geschafft`]);
    const c = s.levels?.stadt; if (c?.tries) facts.push(['Stadt', c.done ? `${c.best} von 410 Muttern` : `${Math.floor(c.far * 100)} % geschafft`]);
    const p = s.levels?.park; if (p?.tries) facts.push(['Freizeitpark', p.done ? `${p.best} von 448 Muttern` : `${Math.floor(p.far * 100)} % geschafft`]);
    const h = s.levels?.hafen; if (h?.tries) facts.push(['Hafen', h.done ? `${h.best} von 450 Muttern` : `${Math.floor(h.far * 100)} % geschafft`]);
    const f = s.levels?.flughafen; if (f?.tries) facts.push(['Flughafen', f.done ? `${f.best} von 574 Muttern` : `${Math.floor(f.far * 100)} % geschafft`]);
    const x = s.levels?.absturz; if (x?.tries) facts.push(['Absturz im Schnee', x.done ? `${x.best} von 522 Muttern` : `${Math.floor(x.far * 100)} % geschafft`]);
    const y = s.levels?.eisfall; if (y?.tries) facts.push(['Der Eisfall', y.done ? `${y.best} von 499 Muttern` : `${Math.floor(y.far * 100)} % geschafft`]);
    const w = s.levels?.kristall; if (w?.tries) facts.push(['Kristallhöhle', w.done ? `${w.best} von 531 Muttern` : `${Math.floor(w.far * 100)} % geschafft`]);
    const v = s.levels?.gletscher; if (v?.tries) facts.push(['Die Gletscherbahn', v.done ? `${v.best} von 550 Muttern` : `${Math.floor(v.far * 100)} % geschafft`]);
    const qu = s.levels?.quellen; if (qu?.tries) facts.push(['Die heißen Quellen', qu.done ? `${qu.best} von 616 Muttern` : `${Math.floor(qu.far * 100)} % geschafft`]);
    const q = s.levels?.pinball; if (q?.best) facts.push(['Pinball', `${q.best.toLocaleString('de-DE')} Punkte`]);
    return { icon: 'nut', amount: s.total || 0, unit: 'Muttern', facts, goal: { label: 'Muttern im Werk', have: s.best || 0, target: 398 } };
  },
  'games/kesselwerk/index.html': read => {
    const s = read('kesselwerk_v1'); if (!s || !(s.playTime > 5)) return null;
    const names = { alt: 'Alte Halle', mine: 'Kohlemine', guss: 'Gießerei', uhr: 'Uhrmacherei', werft: 'Luftschiffwerft' }, areas = s.areas || ['alt'], stage = s.grand?.stage || 0;
    const facts = [['Neuester Bereich', names[areas.at(-1)]], ['Forschung', `${s.research?.length || 0} von 60`]];
    if (s.patentsAll) facts.push(['Patente', s.patentsAll]);
    // Gleiche Rechnung wie im Spiel: Ertrag ab einer Minute, höchstens acht Stunden
    const away = Math.max(0, (Date.now() - (s.savedAt || Date.now())) / 1000), waiting = away < 60 ? 0 : Math.floor(Math.min(away, 28800) * (s.offRate || 0));
    return { icon: 'cog', amount: s.money || 0, unit: 'Taler', facts, waiting, seconds: s.playTime, rate: s.rateNow ? `+${shortNumber(s.rateNow)} pro Sekunde` : '', goal: { label: 'Große Maschine', have: stage, target: 6 } };
  },
  'games/tag-und-tal/index.html': read => {
    const s = read('tagundtal_v1'), w = s?.worlds?.reduce((a, b) => !a || (b.at || 0) > (a.at || 0) ? b : a, null), tiles = s?.stats?.tiles || 0;
    if (!tiles) return null;
    const facts = [];
    if (w) facts.push([w.name, `${w.order.length} Kacheln`]);
    if (w && w.left !== null && !w.over) facts.push(['Noch übrig', w.left]);
    if (s.best) facts.push(['Beste Reise', `${shortNumber(s.best)} Punkte`]);
    return { icon: 'tile', amount: tiles, unit: 'Kacheln gelegt', facts, goal: { label: 'Wunder entdeckt', have: Object.keys(s.book || {}).length, target: 10 } };
  },
  'games/breakout-404/index.html': read => {
    const s = read('b404v4'), done = s?.c?.length || 0;
    if (!s || !(s.best || s.story || s.storyDone || done)) return null;
    const facts = [];
    if (s.bestLevel) facts.push(['Endlos', `Level ${s.bestLevel}`]);
    if (s.story || s.storyDone) facts.push(['Story', s.storyDone ? 'geschafft' : `Etappe ${s.story + 1} von 14`]);
    return { icon: 'brick', amount: s.best || 0, unit: 'Punkte Rekord', facts, goal: { label: 'Herausforderungen', have: done, target: 37 } };
  },
  'games/lonely-tower/index.html': read => {
    const s = read('lonelyTower_v5');
    const run = read('lonelyTower_activeRun_v1')?.state;
    const wave = run?.lives > 0 ? run.wave : 0;
    if (!s || !(s.bestWave || s.crystals || wave)) return null;
    const best = s.bestWave || 0;
    return {
      icon: 'crystal', amount: s.crystals || 0, unit: 'Kristalle',
      facts: best ? [['Rekord', `Welle ${best}`]] : [],
      goal: wave ? { label: 'Laufende Runde', have: wave, target: Math.max(best, wave), text: `Welle ${wave}` } : null
    };
  },
  'games/astrominer/index.html': read => {
    const s = read('am_v6');
    if (!s || !s.lo) return null;
    const facts = [];
    if (s.dm) facts.push(['Dark Matter', shortNumber(s.dm)]);
    if (s.crystals) facts.push(['Kristalle', shortNumber(s.crystals)]);
    const done = Object.values(s.ach || {}).filter(Boolean).length;
    return { icon: 'ore', amount: s.ore || 0, unit: 'Ore', facts, goal: { label: 'Erfolge', have: done, target: 31 } };
  },
  'games/monolith/index.html': read => {
    const p = read('monolith_profile');
    if (!p || !(p.totalScore || p.matchesPlayed)) return null;
    const facts = [];
    if (p.rankName) facts.push(['Rang', p.rankName]);
    if (p.wins) facts.push(['Siege', p.wins]);
    return {
      icon: 'crown', amount: p.totalScore || 0, unit: p.totalScore === 1 ? 'Punkt' : 'Punkte',
      facts,
      goal: p.nextRankScore ? { label: 'Nächster Rang', have: p.totalScore || 0, target: p.nextRankScore } : null
    };
  },
  'games/easy-chess/index.html': read => {
    const s = read('easychess_v1'), p = s?.profile, moves = s?.game?.moves?.length || 0;
    if (!p && !moves) return null;
    const crowns = p?.crowns || 0, facts = [];
    if (p?.rank_label) facts.push(['Rang', p.rank_label]);
    if (p?.wins) facts.push(['Gewonnen', p.wins]);
    if (moves) facts.push(['Partie gegen Bot', `${moves} ${moves === 1 ? 'Zug' : 'Züge'}`]);
    return { icon: 'crown', amount: crowns, unit: Math.abs(crowns) === 1 ? 'Krone' : 'Kronen', facts };
  },
  'games/byte-land/index.html': read => {
    const s = read('byteland_save_v1');
    if (!s || !(s.playTime > 5)) return null;
    // Gleiche Rechnung wie comeBack() im Spiel: kurz weg = voller Ertrag, sonst füllt sich der Tresor
    const away = Math.max(0, (Date.now() - (s.lastSavedAt || Date.now())) / 1000);
    const h = s.home || { full: 600, share: 0.15, left: 43200, ends: [] };
    const used = Math.min(away, h.left);
    const waiting = Math.floor((s.vault || 0) + (away < 15 ? 0 : away < 120 ? away
      : Math.min(used, h.full) + Math.max(0, used - h.full) * h.share) * (s.avgRate || 0));
    const facts = [['Insel', `${s.gridSize}×${s.gridSize}`]];
    if (s.crews) facts.push(['Bautrupps', `${s.crews - h.ends.filter(t => t > Date.now()).length} von ${s.crews} frei`]);
    if (h.ship) facts.push(['Handelsschiff', h.ship.status === 'sea' && h.ship.end > Date.now() ? 'unterwegs' : h.ship.status === 'port' ? 'wird beladen' : 'ist zurück']);
    if (s.stars) facts.push(['Sterne', s.stars]);
    const g = s.goalNow;
    return {
      icon: 'bytes', amount: s.bytes, unit: 'Bytes', facts, waiting, seconds: s.playTime,
      rate: s.avgRate ? `+${s.avgRate < 10 ? s.avgRate.toLocaleString('de-DE', { maximumFractionDigits: 1 }) : shortNumber(s.avgRate)} pro Sekunde` : '',
      goal: g ? { label: g.title, have: g.have, target: g.target } : null
    };
  }
};
function lastPlayedLabel(ts) {
  const days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(ts).setHours(0, 0, 0, 0)) / 864e5);
  if (days <= 0) return 'Heute gespielt';
  if (days === 1) return 'Gestern gespielt';
  return `Vor ${days} Tagen gespielt`;
}
let _shown = { path: '', amount: 0 }; // was gerade auf der Startseite steht
let _countFrame = 0;

function countTo(el, from, to) {
  cancelAnimationFrame(_countFrame);
  const still = from === to || matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.textContent = shortNumber(Math.floor(still ? to : from));
  if (still) return;
  const start = performance.now();
  const tick = now => {
    const p = Math.min(1, Math.max(0, (now - start) / 700));
    el.textContent = shortNumber(Math.floor(from + (to - from) * (1 - (1 - p) ** 3)));
    if (p < 1) _countFrame = requestAnimationFrame(tick);
  };
  _countFrame = requestAnimationFrame(tick);
}

function renderStageStats(game) {
  const played = (readJson(LAST_PLAYED_KEY) || {})[game.path];
  const info = SAVE_INFO[game.path] && !game.soon ? SAVE_INFO[game.path](readJson) : null;
  const wrap = document.getElementById('start-stage-stats');
  const add = (parent, cls, text = '') => {
    const el = document.createElement('div');
    el.className = cls;
    el.textContent = text;
    parent.appendChild(el);
    return el;
  };
  wrap.innerHTML = '';
  // Wer schon spielt, kennt das Spiel: Spielstand statt Beschreibung
  document.getElementById('start-stage-desc').style.display = info ? 'none' : '';
  document.getElementById('start-stage-play-label').textContent = game.soon ? SOON : info || played ? 'Weiterspielen' : 'Spielen';
  document.getElementById('start-stage-play').disabled = Boolean(game.soon);
  document.getElementById('start-stage-played').textContent = played && !game.soon ? lastPlayedLabel(played) : '';
  if (!info) { _shown = { path: '', amount: 0 }; return; }

  const money = add(wrap, 'save-money');
  const icon = add(money, 'save-icon');
  icon.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true">${SAVE_ICONS[info.icon]}</svg>`;
  const amount = add(money, 'save-amount');
  add(money, 'save-unit', info.unit);
  // Sofort anzeigen. Hochgezählt wird nur, wenn der alte Stand dieses Spiels schon sichtbar war
  countTo(amount, _shown.path === game.path ? _shown.amount : info.amount, info.amount);
  _shown = { path: game.path, amount: info.amount };

  if (info.rate || info.waiting) {
    const line = add(wrap, 'save-income');
    if (info.waiting) add(line, 'save-waiting', `+${shortNumber(info.waiting)} ${info.unit} warten auf dich`);
    if (info.rate) add(line, 'save-rate', info.rate);
  }
  if (info.goal) {
    const { label, have, target, text } = info.goal;
    const goal = add(wrap, 'save-goal');
    const head = add(goal, 'save-goal-head');
    add(head, 'save-goal-label', label);
    add(head, 'save-goal-count', text || `${shortNumber(have)} / ${shortNumber(target)}`);
    const fill = add(add(goal, 'save-bar'), 'save-bar-fill');
    fill.style.transform = `scaleX(${target ? Math.min(1, have / target) : 0})`;
  }
  if (info.facts.length) {
    const facts = add(wrap, 'save-facts');
    info.facts.forEach(([label, value]) => {
      const fact = add(facts, 'save-fact');
      add(fact, 'save-fact-value', value);
      add(fact, 'save-fact-label', label);
    });
  }
}
let _startGamesList = [];
const SOON = 'Releasing soon'; // Spiele mit "soon" in der gamelist: ausgegraut, ganz unten, nicht spielbar
const EARLY_ACCESS = 'Early Access';
const gameTagText = game => game.soon ? SOON : game.earlyAccess ? EARLY_ACCESS : '';
const gameBadgeText = game => game.soon ? '' : [game.earlyAccess && EARLY_ACCESS, game.patchlogs?.length && `v${game.patchlogs[0].version}`].filter(Boolean).join(' · ');

function selectStartGame(game) {
  _selectedStartGame = game;
  document.querySelectorAll('#sidebar-games .sidebar-game-btn').forEach(btn => {
    const active = btn.dataset.gamePath === game.path;
    btn.classList.toggle('active', active);
    if (active) btn.scrollIntoView({ block: 'nearest', inline: 'center' });
  });
  const bg = document.getElementById('home-bg');
  if (bg) {
    const bgSrc = game.screenshot ? `${BASE}${game.screenshot}` : `${BASE}assets/bg-wallpaper.jpg`;
    bg.style.backgroundImage = `url('${bgSrc}')`;
  }
  const iconEl = document.getElementById('start-stage-icon');
  if (iconEl) {
    iconEl.src = `${BASE}${game.icon}`;
    iconEl.alt = game.name;
  }
  const badgeEl = document.getElementById('start-stage-badge');
  if (badgeEl) {
    const badgeLabel = gameBadgeText(game);
    badgeEl.style.display = badgeLabel ? 'inline-flex' : 'none';
    if (badgeLabel) badgeEl.textContent = badgeLabel;
    badgeEl.classList.toggle('early', Boolean(game.earlyAccess));
    $('start-stage-early').hidden = !game.earlyAccess;
  }
  const titleEl = document.getElementById('start-stage-title');
  if (titleEl) titleEl.textContent = game.name;
  const descEl = document.getElementById('start-stage-desc');
  if (descEl) descEl.textContent = game.description || '';
  document.getElementById('screen-home').style.setProperty('--game-accent', game.soon ? '#a1a1aa' : game.accent || '#ffffff');
  $('home-bg').classList.toggle('soon', Boolean(game.soon));
  renderStageStats(game);
  mountStageBoards(game);
  LiveScene.update();
}

// Rechts auf der Startseite. Auf schmalen Geräten stehen stattdessen die ersten drei und der eigene Platz unter dem Button
function mountStageBoards(game) {
  const rank = $('stage-rank');
  rank.hidden = !Core.boardId(game.path);
  rank.textContent = 'Bestenliste';
  $('stage-top').replaceChildren();
  mountBoards($('stage-boards'), game.path, {
    onData(boards) {
      $('stage-top').replaceChildren(...(boards?.[0]?.entries || []).slice(0, 3).map(boardRow));
      const best = (boards || []).filter(b => b.me).sort((x, y) => x.me.rank - y.me.rank)[0];
      if (best) rank.textContent = `Platz ${best.me.rank} von ${best.total}: ${best.title}`;
    }
  });
}
$('stage-rank').addEventListener('click', () => openGameCard(_selectedStartGame));
$('stage-boards').addEventListener('wheel', e => { if (e.currentTarget.scrollHeight > e.currentTarget.clientHeight) e.stopPropagation(); }, { passive: true });

document.getElementById('start-stage-badge')?.addEventListener('click', () => {
  if (_selectedStartGame && !_selectedStartGame.soon && _selectedStartGame.patchlogs?.length) openPatchlog(_selectedStartGame);
});

document.getElementById('start-stage-play').addEventListener('click', () => {
  if (_selectedStartGame) launchGame(_selectedStartGame);
});

const gameIconHtml = game => `
      <img class="showcase-icon" src="${BASE}${game.icon}" alt="${game.name}"
           onerror="this.style.display='none';this.nextElementSibling.style.display='flex'"/>
      <div class="showcase-icon-fallback" style="display:none">
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="2" y="6" width="20" height="12" rx="4"/><path d="M8 10v4M6 12h4"/><circle cx="16" cy="11" r="1" fill="currentColor" stroke="none"/><circle cx="18" cy="13" r="1" fill="currentColor" stroke="none"/></svg>
      </div>
    `;
function openGameCard(game) {
  _fsGame = game;
  const version = !game.soon && game.patchlogs?.length ? game.patchlogs[0].version : '';
  openCardFullscreen({
    bgSrc: BASE + (game.screenshot || game.icon), iconHtml: gameIconHtml(game), title: game.name,
    desc: game.description || '', path: game.path, accent: game.accent, soon: game.soon, version, earlyAccess: game.earlyAccess, onStart: () => launchGame(game)
  });
  LiveScene.update();
}

function renderGames(games) {
  _startGamesList = games;
  const sidebarList = document.getElementById('sidebar-games');
  if (sidebarList) {
    sidebarList.innerHTML = '';
    const played = readJson(LAST_PLAYED_KEY) || {};
    // Zuletzt gespielt steht vorne, was noch nicht raus ist ganz unten
    const sorted = [...games].sort((a, b) => Boolean(a.soon) - Boolean(b.soon) || (played[b.path] || 0) - (played[a.path] || 0));
    sorted.forEach(game => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sidebar-game-btn' + (game.soon ? ' soon' : game.earlyAccess ? ' early' : '');
      btn.dataset.gamePath = game.path;
      const tagText = gameTagText(game);
      btn.innerHTML = `<img src="${BASE}${game.icon}" alt="${game.name}"/><span>${game.name}${tagText ? `<small>${tagText}</small>` : ''}</span>`;
      // Mit Controller ist das Spiel beim Draufgehen schon ausgewählt: Drücken startet es
      btn.addEventListener('click', () => Nav.active() && _selectedStartGame === game ? launchGame(game) : selectStartGame(game));
      btn.addEventListener('focus', () => { if (Nav.active() && _selectedStartGame !== game) selectStartGame(game); });
      sidebarList.appendChild(btn);
    });
    if (sorted.length) selectStartGame(sorted[0]);
  }

  const allGamesGrid = document.getElementById('all-games-grid');
  if (allGamesGrid) {
    allGamesGrid.innerHTML = '';
    games.forEach(game => {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'app-icon-tile' + (game.soon ? ' soon' : game.earlyAccess ? ' early' : '');
      const tagText = gameTagText(game);
      tile.innerHTML = `
        <div class="app-icon-box">
          <img src="${BASE}${game.icon}" alt="${game.name}"/>
        </div>
        <span class="app-icon-label">${game.name}</span>
        ${tagText ? `<small>${tagText}</small>` : ''}
      `;
      tile.addEventListener('click', () => {
        if (!game.soon) closeAllGamesOverlay();
        launchGame(game);
      });
      allGamesGrid.appendChild(tile);
    });
  }

  const grid = document.getElementById('game-grid');
  const dotsWrap = document.getElementById('home-dots');
  grid.innerHTML = '';
  if (dotsWrap) dotsWrap.innerHTML = '';

  games.forEach(game => {
    const card = document.createElement('article');
    card.className = 'showcase-card' + (game.soon ? ' soon' : game.earlyAccess ? ' early' : '');
    const hasPatch = !game.soon && game.patchlogs && game.patchlogs.length > 0;
    const badgeLabel = gameBadgeText(game);
    const bgSrc = game.screenshot ? `${BASE}${game.screenshot}` : `${BASE}${game.icon}`;
    card.innerHTML = `
      <img class="showcase-bg" src="${bgSrc}" alt="${game.name} Screenshot" loading="lazy"/>
      <div class="showcase-scrim"></div>
      ${hasPatch ? `<button class="showcase-badge" type="button" title="Neuigkeiten">${badgeLabel}</button>` : badgeLabel ? `<span class="showcase-badge">${badgeLabel}</span>` : ''}
      ${game.soon ? `<span class="showcase-badge">${SOON}</span>` : ''}
      <div class="showcase-icon-wrap">${gameIconHtml(game)}</div>
      <div class="showcase-footer">
        <h2 class="showcase-title">${game.name}</h2>
        <p class="showcase-desc">${game.description || ''}</p>
      </div>
    `;
    card.addEventListener('click', () => openGameCard(game));
    if (hasPatch) {
      card.querySelector('.showcase-badge').addEventListener('click', e => {
        e.stopPropagation();
        openPatchlog(game);
      });
    }
    grid.appendChild(card);
  });

  const settingsIconHtml = `
    <svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
      <circle cx="12" cy="12" r="3"/>
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
    </svg>
  `;
  const settingsTile = document.createElement('article');
  settingsTile.className = 'showcase-card settings-card';
  settingsTile.innerHTML = `
    <div class="showcase-scrim"></div>
    <div class="showcase-icon-wrap">${settingsIconHtml}</div>
    <div class="showcase-footer">
      <h2 class="showcase-title">Einstellungen</h2>
      <p class="showcase-desc">Account, Spielstände, Ton und Bild.</p>
    </div>
  `;
  settingsTile.addEventListener('click', () => Settings.open());
  grid.appendChild(settingsTile);

  const cards = Array.from(grid.querySelectorAll('.showcase-card'));
  cards.forEach(c => { c.tabIndex = 0; c.setAttribute('role', 'button'); c.setAttribute('aria-label', c.querySelector('.showcase-title').textContent); });
  if (dotsWrap && cards.length) {
    cards.forEach((c, idx) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'home-dot' + (idx === 0 ? ' active' : '');
      dot.setAttribute('aria-label', `Karte ${idx + 1}`);
      dot.addEventListener('click', () => {
        c.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      });
      dotsWrap.appendChild(dot);
    });

    const syncDots = () => {
      const center = grid.scrollLeft + grid.clientWidth / 2;
      let bestIdx = 0;
      let bestDist = Infinity;
      cards.forEach((c, idx) => {
        const cCenter = c.offsetLeft + c.offsetWidth / 2;
        const dist = Math.abs(cCenter - center);
        if (dist < bestDist) { bestDist = dist; bestIdx = idx; }
      });
      dotsWrap.querySelectorAll('.home-dot').forEach((d, idx) => d.classList.toggle('active', idx === bestIdx));
    };
    grid.addEventListener('scroll', syncDots, { passive: true });
  }
}
const BOX_PATCHLOGS = [
  {
    version: '2.0',
    date: '18. Dezember 2026',
    title: 'Game Box 2.0 Release',
    changes: [
      'Neues schwarzes Konsolen-Design mit Akzentfarben pro Spiel und Live-3D-Vorschau',
      'Neues Spiel: Tag & Tal (3D-Landschaftsspiel, komplett offline spielbar)',
      'Eigenes Backend mit Accounts, Cloud-Spielständen, Bestenlisten und Wiederherstellungscode',
      'Volle Steuerung per Touch, Maus, Tastatur, Gamepad und TV-Fernbedienung',
      'Direktstart im Browser ohne Installation sowie zwei neue Trailer',
      'Überarbeitete Einstellungen, Statistiken und Datenschutz-Seite'
    ]
  }
];
const btnBoxPatchlog = document.getElementById('btn-box-patchlog');
if (btnBoxPatchlog) {
  btnBoxPatchlog.addEventListener('click', () => openPatchlog({ name: 'Game Box', patchlogs: BOX_PATCHLOGS }));
}

function openPatchlog(game) {
  const overlay = document.getElementById('patchlog-overlay');
  document.getElementById('patchlog-title').textContent = game.name;
  const list = document.getElementById('patchlog-list');
  list.innerHTML = '';
  (game.patchlogs || []).forEach(entry => {
    const item = document.createElement('div');
    item.className = 'patchlog-entry';
    const changesHtml = (entry.changes || []).map(c => `<li>${c}</li>`).join('');
    item.innerHTML = `
      <div class="patchlog-ver">
        <span class="patchlog-badge">${entry.version}</span>
        ${entry.date ? `<span class="patchlog-date">${entry.date}</span>` : ''}
      </div>
      ${entry.title ? `<div class="patchlog-etitle">${entry.title}</div>` : ''}
      ${changesHtml ? `<ul class="patchlog-changes">${changesHtml}</ul>` : ''}
    `;
    list.appendChild(item);
  });
  overlay.classList.add('show');
}
document.getElementById('close-patchlog-btn').addEventListener('click', () =>
  document.getElementById('patchlog-overlay').classList.remove('show'));
document.getElementById('patchlog-overlay').addEventListener('click', e => {
  if (e.target === document.getElementById('patchlog-overlay'))
    document.getElementById('patchlog-overlay').classList.remove('show');
});

// ── Lebendiger Hintergrund ────────────────────────────────────────────────────
// Spiele mit "scene" in der gamelist zeigen auf der Startseite und in der Vollbild-Karte ihre echte 3D-Welt.
// Das Bild liegt darunter und bleibt stehen, bis die Szene fertig ist, oder wenn das Gerät sie nicht schafft.
const LiveScene = (() => {
  let node = null, at = '', timer = 0, off = Core.device().big, resting = false;
  // Wo gehört gerade eine Szene hin?
  function wanted() {
    if (off || _running || !$('screen-home').classList.contains('active')) return null;
    if ($('card-fullscreen').classList.contains('show')) return _fsGame?.scene ? { host: $('card-fullscreen'), url: _fsGame.scene + 'voll' } : null;
    return _selectedStartGame?.scene ? { host: $('home-bg'), url: _selectedStartGame.scene + 'start' } : null;
  }
  const covered = () => Quick.isOpen() || Settings.isOpen() || Stats.isOpen() || $('all-games-overlay').classList.contains('show')
    || (at.endsWith('start') && $('home-pager').scrollLeft > $('home-pager').clientWidth * 0.9);
  function stop() { clearTimeout(timer); timer = 0; node?.remove(); node = null; at = ''; resting = false; }
  function start() {
    timer = 0;
    const want = wanted();
    if (!want) return;
    at = want.url;
    node = document.createElement('iframe');
    node.className = 'live-scene';
    node.tabIndex = -1;
    node.inert = true;
    node.setAttribute('aria-hidden', 'true');
    node.src = BASE + want.url;
    if (want.host.id === 'card-fullscreen') $('fs-bg').after(node); else want.host.append(node);
  }
  function update() {
    const want = wanted();
    if ((want?.url || '') !== at) stop();
    if (!want) { clearTimeout(timer); timer = 0; return; }
    if (!node) { timer ||= setTimeout(start, 350); return; } // beim schnellen Durchblättern nichts laden
    if (covered() !== resting) { resting = !resting; node.contentWindow?.postMessage({ gamebox: resting ? 'szene-ruhe' : 'szene-los' }, location.origin); }
  }
  window.addEventListener('message', e => {
    if (!node || e.source !== node.contentWindow) return;
    if (e.data?.gamebox === 'szene-da') { node.classList.add('on'); resting = false; }
    if (e.data?.gamebox === 'szene-zu-schwer') { off = true; stop(); }
  });
  setInterval(() => { if (!document.hidden) update(); }, 500); // bemerkt auch Menüs, die sich darüberlegen
  Core.on(what => { if (what === 'saves') stop(); }); // anderer Spielstand, anderes Tal
  return { update };
})();

// ── Spiel starten und beenden ─────────────────────────────────────────────────
let _running = null;
let frame = $('game-frame');
const runningGame = () => _running;
const tellGame = message => frame.contentWindow?.postMessage({ gamebox: message }, location.origin);
// Jedes Spiel bekommt einen eigenen Rahmen mit eigenem Namen. Sonst merkt sich der Browser-Verlauf das Spiel,
// und die Zurück-Taste blättert im Rahmen, statt das Menü zu öffnen
function openInFrame(url) {
  const old = frame;
  frame = old.cloneNode();
  frame.name = `spiel-${Date.now()}`;
  frame.src = url;
  frame.addEventListener('load', () => {
    const win = frame.contentWindow;
    if (!_running || win.gameboxHooked) return; // "load" kann für dasselbe Fenster zweimal kommen, doppelt eingehängt stürzt der Ton ab
    win.gameboxHooked = true;
    Output.hook(win);
    Nav.hook(win);
  });
  old.removeAttribute('id');
  old.style.display = 'none';
  old.after(frame);
  old.contentWindow.location.replace('about:blank'); // lässt das alte Spiel noch speichern
  setTimeout(() => old.remove(), 1000);
}

// Spielzeit zählt nur, solange das Spiel wirklich zu sehen ist
let _playedSince = 0;
function countPlay() {
  const now = Date.now(), seen = _running && !document.hidden && !Quick.isOpen() && !Settings.isOpen() && !Stats.isOpen();
  const seconds = Math.round((now - _playedSince) / 1000);
  // Lange Lücken sind Standby, keine Spielzeit
  if (_running && !_running.secret && _playedSince && seconds > 0 && seconds < 30) Core.addPlay(_running.path, seconds);
  _playedSince = seen ? now : 0;
}
setInterval(countPlay, 10000);
document.addEventListener('visibilitychange', countPlay);

async function launchGame(game) {
  if (game.soon) { toast(`${game.name} ist noch nicht spielbar. Releasing soon.`); return; }
  InstallHint.hide();
  if (Core.openConflicts().some(c => c.path === game.path)) await solveConflicts();
  countPlay(); // falls direkt aus einem anderen Spiel gewechselt wird
  _running = game;
  $('game-menu-btn').dataset.look = game.menuLook || ''; // manche Spiele haben ihren eigenen Menüknopf (style.css)
  LiveScene.update();
  Core.setRunningGame(game.path);
  openInFrame(BASE + game.path);
  if (!game.secret) Core.write(LAST_PLAYED_KEY, { ...readJson(LAST_PLAYED_KEY), [game.path]: Date.now() });
  show('screen-runner');
  _playedSince = Date.now();
}
const reloadGame = () => frame.contentWindow.location.reload();
// Spiele mit eigenem Schließen-Knopf melden sich hier
window.addEventListener('message', e => {
  if (e.origin === location.origin && e.source === frame.contentWindow && e.data?.gamebox === 'schliessen' && _running) closeGame();
});
function closeGame() {
  countPlay();
  openInFrame('about:blank');
  _running = null;
  if (!Core.account()) { toAuth('login'); return; }
  show('screen-home');
  // Spiele speichern beim Schließen. Erst danach lesen und hochladen
  setTimeout(async () => {
    Core.setRunningGame(null);
    if (_selectedStartGame) renderStageStats(_selectedStartGame);
    await Core.sync().catch(() => {});
    await solveConflicts();
  }, 150);
}

let deferredInstallPrompt = null;
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredInstallPrompt = e;
});

function selectHelpOS(os) {
  document.querySelectorAll('.os-tab').forEach(b => b.classList.toggle('active', b.dataset.os === os));
  ['ios', 'android', 'desktop'].forEach(k => {
    const el = document.getElementById('os-steps-' + k);
    if (el) el.style.display = k === os ? 'flex' : 'none';
  });
}

function openHelpOverlay(defaultOS) {
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(navigator.userAgent);
  const os = defaultOS || (isIOS ? 'ios' : isAndroid ? 'android' : 'desktop');
  selectHelpOS(os);
  const overlay = document.getElementById('nopwa-help-overlay');
  overlay.classList.add('show');
  overlay.setAttribute('aria-hidden', 'false');
}

function closeHelpOverlay() {
  const overlay = document.getElementById('nopwa-help-overlay');
  overlay.classList.remove('show');
  overlay.setAttribute('aria-hidden', 'true');
}

document.querySelectorAll('.os-tab').forEach(btn => {
  btn.addEventListener('click', () => selectHelpOS(btn.dataset.os));
});
document.getElementById('btn-pwa-help').addEventListener('click', () => openHelpOverlay());
document.getElementById('btn-pwa-help-close').addEventListener('click', closeHelpOverlay);
document.getElementById('nopwa-help-overlay').addEventListener('click', e => {
  if (e.target === e.currentTarget) closeHelpOverlay();
});
// Fragt den Browser. Kann der es nicht selbst, kommt die Anleitung
async function installApp() {
  const prompt = deferredInstallPrompt;
  if (!prompt) { openHelpOverlay(); return; }
  deferredInstallPrompt = null;
  prompt.prompt();
  await prompt.userChoice;
}
document.getElementById('btn-pwa-install').addEventListener('click', installApp);

// Hinweis in der Web-Version: kommt bei jedem Öffnen, abschaltbar unter Einstellungen, Über
const InstallHint = (() => {
  const node = $('install-hint');
  const hide = () => node.classList.remove('show');
  $('install-hint-close').addEventListener('click', hide);
  $('install-hint-go').addEventListener('click', () => { hide(); installApp(); });
  window.addEventListener('appinstalled', hide);
  return { hide, open() { if (isWeb() && Core.device().installHint && !_running) node.classList.add('show'); } };
})();

// ── Home ──────────────────────────────────────────────────────────────────────
async function goHome() {
  renderGames(await loadGames());
  const pager = document.getElementById('home-pager');
  pager.scrollLeft = 0;
  pager.dispatchEvent(new Event('scroll'));
  show('screen-home');
  solveConflicts();
}
function refreshHome() {
  if (_running || !_selectedStartGame) return;
  renderStageStats(_selectedStartGame);
  mountStageBoards(_selectedStartGame);
}
function toAuth(mode) {
  Settings.close();
  Stats.close();
  closeCardFullscreen();
  Auth.open(mode, goHome);
}

Core.on(what => {
  Output.apply();
  Quick.draw();
  Settings.refresh('online');
  if (what.ban) showBanBlock(what.ban);
  if (what === 'saves') refreshHome();
  if (what === 'conflict' && $('screen-home').classList.contains('active')) solveConflicts();
  if (what === 'loggedOut' && !_running) toAuth('login');
});

const wait = ms => new Promise(res => setTimeout(res, ms));

// ── Trailer und Spielen ohne Installation ─────────────────────────────────────
const WEB = 'gamebox_web', TRAILER_SEEN = 'gamebox_trailer', TRAILER = '2.0'; // neue Nummer: alle sehen ihn nochmal
// Zwei Trailer: 'box' (alle Spiele, läuft beim ersten Besuch der Website) und 'ui' (die Oberfläche baut sich auf)
let _trailer = null;
function loadTrailer() {
  return _trailer ??= Promise.all([
    new Promise((ok, no) => { const l = el('link'); l.rel = 'stylesheet'; l.href = BASE + 'trailer.css'; l.onload = ok; l.onerror = no; document.head.append(l); }),
    new Promise((ok, no) => { const s = el('script'); s.src = BASE + 'trailer.js'; s.onload = ok; s.onerror = no; document.head.append(s); })
  ]).catch(e => { _trailer = null; throw e; });
}
async function playTrailer(name = 'box') {
  await loadTrailer();
  await Trailer.play(name);
  if (name === 'box') localStorage.setItem(TRAILER_SEEN, TRAILER);
}
async function openTrailer(e) {
  const btn = e.currentTarget;
  try { await playTrailer(btn.dataset.trailer); btn.focus({ preventScroll: true }); } catch { toast('Der Trailer lädt gerade nicht.'); }
}
document.querySelectorAll('[data-trailer]').forEach(b => b.addEventListener('click', openTrailer));
// Gilt, bis der Tab zu ist. Auch nach einem Update oder der Datenschutzseite geht es im Spiel weiter
$('btn-play-web').addEventListener('click', () => { sessionStorage.setItem(WEB, '1'); boot(); });
function isWeb() { return sessionStorage.getItem(WEB) === '1'; }
async function boot() {
  Output.apply();
  const isPWA =
    isWeb() ||
    new URLSearchParams(window.location.search).get('pwa') === '1' ||
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: minimal-ui)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    window.matchMedia('(display-mode: window-controls-overlay)').matches ||
    window.navigator.standalone === true ||
    document.referrer.startsWith('android-app://');
  show('screen-loading');
  if (!isPWA) {
    Updates.start().catch(() => {});
    const first = localStorage.getItem(TRAILER_SEEN) !== TRAILER && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (first) loadTrailer().catch(() => {}); // lädt schon während des Intros
    await wait(2000);
    window.GameBoxReady = true;
    show('screen-nopwa');
    if (first) await playTrailer().catch(() => {});
    return;
  }

  // Während das Intro läuft: Anmeldung prüfen und Spielstände holen. Ohne Netz geht es nach 5 Sekunden trotzdem los
  const online = Core.account() && !Core.device().offline;
  const fresh = Updates.start().catch(() => {});
  const ready = online ? Core.check().then(() => Core.sync()).catch(() => {}) : null;
  await Promise.all([wait(2000), Promise.race([Promise.all([ready, fresh]), wait(5000)])]);
  if (Core.account()) await goHome(); else if (!$('screen-auth').classList.contains('active')) toAuth('register');
  window.GameBoxReady = true; // ab hier ist der Start geschafft, siehe Reparatur in index.html
  Updates.announce();
  InstallHint.open();
}
boot();
