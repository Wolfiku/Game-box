// ── Game-Box ui.js ───────────────────────────────────────────────────────────
// Anmeldung, Menü, Einstellungen, Bestenlisten und Dialoge. Daten kommen aus core.js.

const $ = id => document.getElementById(id);
function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}
const svg = (inner, size = 20) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const ICONS = {
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  save: '<path d="M17.5 19H7a5 5 0 1 1 .9-9.92 6 6 0 0 1 11.5 1.7A4.2 4.2 0 0 1 17.5 19Z"/>',
  sound: '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.500a9 9 0 0 1 0 13"/>',
  mute: '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="m16 9 6 6"/><path d="m22 9-6 6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.700 2.500 4 5.500 4 9s-1.300 6.500-4 9c-2.700-2.500-4-5.500-4-9s1.300-6.500 4-9Z"/>',
  cloudOff: '<path d="m3 3 18 18"/><path d="M8 8.600A5 5 0 0 0 7 19h10.500c.6 0 1.200-.1 1.700-.3"/><path d="M21.500 16a4.200 4.200 0 0 0-2.100-5.200 6 6 0 0 0-8.600-4.600"/>',
  full: '<path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3M16 21h3a2 2 0 0 0 2-2v-3"/>',
  awake: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  shield: '<path d="M12 3 4 6v6c0 4.500 3.200 7.700 8 9 4.800-1.300 8-4.500 8-9V6z"/>',
  pad: '<rect x="2" y="6" width="20" height="12" rx="4"/><path d="M8 10v4M6 12h4M15.500 12h.01M18 12h.01"/>',
  reload: '<path d="M20 11a8 8 0 1 0-2.300 6.300"/><path d="M20 5v6h-6"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h8"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'
};

const AVATAR_COLORS = ['#5aa9ff', '#b79bff', '#8fe0a0', '#ffb35a', '#ff7d7d', '#ffd84d', '#6fe0d8', '#f5a3d0'];
function paintAvatar(node, name, color) {
  node.textContent = [...(name || '?')][0].toUpperCase();
  node.style.background = AVATAR_COLORS[color % AVATAR_COLORS.length];
}

// Erst antippen, dann nochmal zum Bestätigen
function twoTap(btn, ask, action) {
  const label = btn.textContent;
  let timer = 0;
  const reset = () => { clearTimeout(timer); timer = 0; btn.textContent = label; btn.classList.remove('armed'); };
  btn.addEventListener('click', async () => {
    if (!timer) {
      btn.textContent = ask;
      btn.classList.add('armed');
      timer = setTimeout(reset, 3500);
      return;
    }
    reset();
    btn.disabled = true;
    await action();
    btn.disabled = false;
  });
}
function notice(node, text, good = false) {
  node.textContent = text || '';
  node.classList.toggle('good', good);
  node.hidden = !text;
}
function ago(ts) {
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return 'gerade eben';
  if (s < 3600) return `vor ${Math.floor(s / 60)} Min`;
  if (s < 86400) return `vor ${Math.floor(s / 3600)} Std`;
  return `am ${new Date(ts).toLocaleDateString('de-DE')}`;
}
function syncLabel() {
  const st = Core.status();
  if (Core.account()?.guest) return 'Ohne Account, nur auf diesem Gerät';
  if (st === 'offline') return 'Offline-Modus';
  if (st === 'nonet') return 'Keine Verbindung';
  return Core.lastSync() ? `Gesichert ${ago(Core.lastSync())}` : 'Online';
}

// ── Registrieren und Anmelden ───────────────────────────────────────────────
const Auth = (() => {
  const ART = [
    ['games/tag-und-tal/menu-hero.jpg', 'Tag & Tal'],
    ['games/easy-chess/menu-hero.svg', 'Easy Chess'],
    ['games/astrominer/menu-hero.svg', 'AstroMiner'],
    ['games/lonely-tower/assets/menu-hero.jpg', 'Lonely Tower']
  ];
  const form = $('auth-form'), name = $('auth-name'), pass = $('auth-pass'), code = $('auth-code');
  let mode = 'register', color = Math.floor(Math.random() * AVATAR_COLORS.length), slide = 0, timer = 0, done = () => {};

  ART.forEach(([src], i) => {
    const layer = el('div', 'auth-art-layer' + (i ? '' : ' on'));
    layer.style.backgroundImage = `url('${src}')`;
    $('auth-art').appendChild(layer);
  });
  function showSlide(i) {
    slide = i % ART.length;
    document.querySelectorAll('.auth-art-layer').forEach((l, n) => l.classList.toggle('on', n === slide));
    $('auth-art-name').textContent = ART[slide][1];
  }
  function preview() {
    [$('auth-avatar'), $('auth-card-avatar')].forEach(a => paintAvatar(a, name.value.trim(), color));
    $('auth-card-name').textContent = name.value.trim() || 'Dein Name';
    document.querySelectorAll('#auth-colors button').forEach((b, i) => b.setAttribute('aria-checked', i === color));
  }
  function colorPicker(host, get, set) {
    AVATAR_COLORS.forEach((c, i) => {
      const b = el('button', 'color-dot');
      b.type = 'button';
      b.style.background = c;
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-label', `Farbe ${i + 1}`);
      b.setAttribute('aria-checked', i === get());
      b.addEventListener('click', () => set(i));
      host.appendChild(b);
    });
  }
  colorPicker($('auth-colors'), () => color, i => { color = i; preview(); });

  function setMode(next) {
    mode = next;
    const text = {
      register: ['Erstelle deinen Account', 'Ein Account für alle Spiele. Deine Spielstände warten auf jedem Gerät, und du stehst in den Bestenlisten.', 'Account erstellen', 'Schon dabei?'],
      login: ['Willkommen zurück', 'Melde dich an und spiel da weiter, wo du aufgehört hast.', 'Anmelden', 'Noch neu hier?'],
      recover: ['Neues Passwort', 'Den Code hast du beim Registrieren bekommen. Ohne Code kann nur @wolfiku dein Passwort zurücksetzen.', 'Passwort speichern', 'Wieder eingefallen?']
    }[mode];
    $('screen-auth').dataset.mode = mode;
    $('auth-title').textContent = text[0];
    $('auth-sub').textContent = text[1];
    $('auth-submit').textContent = text[2];
    $('auth-switch-text').textContent = text[3];
    $('auth-switch-btn').textContent = mode === 'login' ? 'Registrieren' : 'Anmelden';
    $('auth-pass-label').textContent = mode === 'recover' ? 'Neues Passwort' : 'Passwort';
    $('auth-hint').textContent = mode === 'login' ? '' : 'Mindestens 8 Zeichen. Merk es dir gut.';
    code.required = mode === 'recover';
    code.value = pass.value = '';
    pass.autocomplete = mode === 'login' ? 'current-password' : 'new-password';
    notice($('auth-error'), '');
  }
  $('auth-switch-btn').addEventListener('click', () => { setMode(mode === 'login' ? 'register' : 'login'); name.focus(); });
  $('auth-forgot').addEventListener('click', () => { setMode('recover'); (name.value.trim() ? code : name).focus(); });
  name.addEventListener('input', preview);
  $('auth-eye').addEventListener('click', () => {
    const show = pass.type === 'password';
    pass.type = show ? 'text' : 'password';
    $('auth-eye').textContent = show ? 'Verbergen' : 'Zeigen';
  });
  // Server weg: alle paar Sekunden nachsehen und so lange das Spielen ohne Account anbieten
  let probe = 0;
  const drawDown = () => { $('auth-down').hidden = Core.reachable(); if (!$('auth-down').hidden) notice($('auth-error'), ''); };
  const look = () => { if (!document.hidden) Core.ping().catch(() => {}).then(drawDown); };
  Core.on(what => { if (what === 'status') drawDown(); });
  const leavePage = () => { clearInterval(timer); clearInterval(probe); };
  $('auth-guest').addEventListener('click', async () => {
    leavePage();
    pass.value = code.value = '';
    Core.playAsGuest({ name: name.value.trim() || 'Gast', avatar: color });
    await done();
  });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const btn = $('auth-submit'), label = btn.textContent;
    notice($('auth-error'), '');
    btn.disabled = true;
    btn.textContent = 'Einen Moment …';
    try {
      const credentials = { name: name.value.trim(), password: pass.value, avatar: color };
      const recovery = mode === 'recover' ? await Core.recover({ name: credentials.name, code: code.value, password: pass.value })
        : await (mode === 'register' ? Core.register(credentials) : Core.login(credentials));
      leavePage();
      code.value = pass.value = '';
      if (recovery) await showRecovery(recovery);
      await done();
    } catch (err) {
      if (err.code === 0) drawDown(); else notice($('auth-error'), err.message);
      if (err.code === 0 && $('auth-down').hidden) notice($('auth-error'), err.message);
    }
    btn.disabled = false;
    btn.textContent = label;
  });

  return {
    colorPicker,
    open(next, onDone) {
      done = onDone;
      setMode(next);
      showSlide(0);
      preview();
      show('screen-auth');
      leavePage();
      timer = setInterval(() => showSlide(slide + 1), 7000);
      probe = setInterval(look, 8000);
      drawDown();
      look();
    }
  };
})();

// ── Bestenlisten ────────────────────────────────────────────────────────────
const boardTab = {}; // zuletzt gewählte Liste je Spiel

function boardRow(e) {
  const row = el('li', 'board-row' + (e.me ? ' me' : '') + (e.rank <= 3 ? ` top top${e.rank}` : ''));
  const avatar = el('span', 'avatar');
  paintAvatar(avatar, e.name, e.avatar);
  const score = el('span', 'board-score', shortNumber(e.score));
  score.title = e.score.toLocaleString('de-DE');
  row.append(el('span', 'board-rank', e.rank), avatar, el('span', 'board-name', e.name), score);
  return row;
}
// Zeichnet die Listen eines Spiels. all = alle nebeneinander, wenn Platz ist
function mountBoards(host, path, { all = false, onData } = {}) {
  const id = Core.boardId(path);
  const ticket = host._ticket = {};
  host.hidden = !id;
  if (!id) { onData?.(null); return; }

  const draw = (boards, message) => {
    if (host._ticket !== ticket) return;
    host.replaceChildren();
    host.classList.toggle('all', all);
    const head = el('div', 'boards-head');
    head.append(el('h2', '', 'Bestenliste'));
    if (message) head.append(el('span', 'boards-note', message));
    host.append(head);
    if (!boards?.length) return;
    const tab = boards.some(b => b.id === boardTab[id]) ? boardTab[id] : boards[0].id;
    const tabs = el('div', 'boards-tabs');
    const lists = el('div', 'boards-lists');
    boards.forEach(b => {
      const btn = el('button', b.id === tab ? 'on' : '', b.title);
      btn.type = 'button';
      btn.addEventListener('click', () => { boardTab[id] = b.id; draw(boards, message); });
      tabs.append(btn);
      const board = el('section', 'board' + (b.id === tab ? ' on' : ''));
      board.append(el('h3', '', b.title), el('p', 'board-unit', b.unit));
      if (b.entries.length) {
        const ol = el('ol');
        b.entries.forEach(e => ol.append(boardRow(e)));
        if (b.me && b.me.rank > b.entries.length) {
          const mine = boardRow(b.me);
          mine.classList.add('apart');
          ol.append(mine);
        }
        board.append(ol);
      } else board.append(el('p', 'board-empty', 'Noch keiner dabei. Platz 1 ist frei.'));
      lists.append(board);
    });
    host.append(tabs, lists);
    onData?.(boards);
  };

  const cached = Core.cachedBoards(id);
  draw(cached, cached ? '' : 'Lädt …');
  // Beim schnellen Durchwischen nicht für jedes Spiel laden
  setTimeout(() => {
    if (host._ticket !== ticket) return;
    Core.boards(id).then(b => draw(b)).catch(e => draw(cached, e.message));
  }, 200);
}

// ── Ton, Helligkeit, Bildschirm ─────────────────────────────────────────────
const Output = (() => {
  let masters = [], lock = null;
  const level = () => { const s = Core.settings(); return s.muted ? 0 : s.volume ** 2; }; // Quadrat: klingt gleichmäßiger

  // Spiele verbinden ihren Ton mit ctx.destination. Davor kommt hier ein eigener Regler.
  function hook(win) {
    masters = [];
    const AC = win.AudioContext || win.webkitAudioContext;
    if (!AC) return;
    class Ctx extends AC {
      constructor(...args) {
        super(...args);
        const gain = this.createGain();
        gain.gain.value = level();
        gain.connect(super.destination);
        Object.defineProperty(this, 'destination', { value: gain });
        masters.push(gain);
      }
    }
    win.AudioContext = win.webkitAudioContext = Ctx;
  }
  async function awake() {
    const want = Core.device().awake && !document.hidden;
    try {
      if (want && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); }
      if (!want && lock) await lock.release();
    } catch { lock = null; }
  }
  function apply() {
    masters.forEach(g => { g.gain.value = level(); });
    $('dim').style.opacity = (1 - Core.device().brightness) * 0.8;
    document.documentElement.classList.toggle('calm', Core.settings().calm);
    document.documentElement.classList.toggle('big', Core.device().big);
    if (navigator.wakeLock) awake();
  }
  document.addEventListener('visibilitychange', apply);
  return { hook, apply, canAwake: 'wakeLock' in navigator };
})();

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen().catch(() => {});
}

// ── Menü (die vier Punkte) ──────────────────────────────────────────────────
// Überall gleich aufgebaut, damit Finger, Fernbedienung und Controller denselben Weg gehen:
// oben die Spiele, darunter Regler, darunter Aktionen. Unten rechts geht es raus.
const Quick = (() => {
  const overlay = $('quick'), panel = $('quick-panel'), games = $('quick-games');
  let opener = null, inGame = false;

  function slider(node, get, set, icon) {
    const draw = () => {
      const value = Math.round(get() * 100);
      node.firstElementChild.style.transform = `scaleX(${get()})`;
      node.setAttribute('aria-valuenow', value);
      node.querySelector('.quick-slider-icon').innerHTML = svg(ICONS[icon()], 22);
      node.querySelector('.quick-slider-value').textContent = `${value} %`;
    };
    const at = e => {
      const r = node.getBoundingClientRect();
      set(Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * 100) / 100);
    };
    node.addEventListener('pointerdown', e => { node.setPointerCapture(e.pointerId); at(e); });
    node.addEventListener('pointermove', e => { if (node.hasPointerCapture(e.pointerId)) at(e); });
    node.addEventListener('keydown', e => {
      const step = { ArrowRight: .05, ArrowLeft: -.05 }[e.key];
      if (step) { e.preventDefault(); set(Math.max(0, Math.min(1, Math.round((get() + step) * 100) / 100))); }
    });
    return draw;
  }
  const sliders = [
    slider($('quick-volume'), () => Core.settings().muted ? 0 : Core.settings().volume, v => Core.setSettings({ volume: v, muted: v === 0 }), () => Core.settings().muted ? 'mute' : 'sound'),
    slider($('quick-light'), () => Core.device().brightness, v => Core.setDevice({ brightness: Math.max(0.15, v) }), () => 'sun')
  ];

  // Das laufende Spiel zuerst, dann das zuletzt gespielte
  function drawGames() {
    const running = runningGame(), played = readJson(LAST_PLAYED_KEY) || {};
    const list = [..._startGamesList]
      .sort((a, b) => Boolean(a.soon) - Boolean(b.soon) || (b.path === running?.path) - (a.path === running?.path) || (played[b.path] || 0) - (played[a.path] || 0));
    games.replaceChildren(...list.map(game => {
      const card = el('button', 'quick-game'), copy = el('span', 'quick-game-copy');
      const now = game.path === running?.path;
      card.type = 'button';
      card.style.backgroundImage = `url('${BASE}${game.screenshot || game.icon}')`;
      card.style.setProperty('--game-accent', game.accent || '#ffffff');
      copy.append(el('strong', '', game.name), el('span', '', game.soon ? SOON : now ? 'Weiterspielen' : played[game.path] ? lastPlayedLabel(played[game.path]) : 'Noch nie gespielt'));
      card.append(copy);
      card.classList.toggle('now', now);
      card.classList.toggle('soon', Boolean(game.soon));
      card.addEventListener('click', () => { if (!game.soon) close(); if (!now) launchGame(game); });
      return card;
    }));
    games.scrollLeft = 0;
  }

  function draw() {
    if (!overlay.classList.contains('show')) return;
    const me = Core.account(), dev = Core.device(), set = Core.settings();
    if (me) paintAvatar($('quick-avatar'), me.name, me.avatar);
    $('quick-name').textContent = me?.name || '';
    $('quick-sync').textContent = syncLabel();
    $('quick-hint').textContent = Nav.hint();
    sliders.forEach(fn => fn());
    const tile = (id, on, icon, label) => {
      const b = $(id);
      b.setAttribute('aria-pressed', on);
      b.innerHTML = svg(ICONS[icon], 22);
      b.append(el('span', '', label));
      b.setAttribute('aria-label', label);
    };
    tile('quick-online', !dev.offline, dev.offline ? 'cloudOff' : 'globe', dev.offline ? 'Offline' : 'Online');
    tile('quick-mute', !set.muted, set.muted ? 'mute' : 'sound', set.muted ? 'Stumm' : 'Ton an');
    tile('quick-full', Boolean(document.fullscreenElement), 'full', 'Vollbild');
    tile('quick-awake', dev.awake, 'awake', 'Wach');
    // Was das Gerät nicht kann, steht nicht im Weg
    $('quick-full').hidden = !document.fullscreenEnabled;
    $('quick-awake').hidden = !Output.canAwake;
  }
  function open(from, game) {
    opener = from;
    inGame = game;
    const second = $('quick-second');
    second.innerHTML = svg(ICONS[game ? 'reload' : 'grid']);
    second.append(game ? 'Neu laden' : 'Alle Spiele');
    $('quick-close').querySelector('span').textContent = game ? 'Spiel beenden' : 'Schließen';
    overlay.classList.add('show');
    if (game) tellGame('pause');
    drawGames();
    draw();
    panel.scrollTop = 0;
    (games.firstElementChild || panel).focus({ preventScroll: true });
  }
  function close() {
    overlay.classList.remove('show');
    if (inGame) frame.contentWindow.focus(); else opener?.focus(); // im Spiel sofort weiter mit der Tastatur
  }

  $('quick-online').addEventListener('click', () => Core.setDevice({ offline: !Core.device().offline }));
  $('quick-mute').addEventListener('click', () => { const s = Core.settings(); Core.setSettings({ muted: !s.muted, volume: s.volume || 0.5 }); });
  $('quick-full').addEventListener('click', toggleFullscreen);
  $('quick-awake').addEventListener('click', () => Core.setDevice({ awake: !Core.device().awake }));
  $('quick-account').addEventListener('click', () => { close(); Settings.open('account'); });
  $('quick-settings').addEventListener('click', () => { close(); Settings.open(); });
  $('quick-stats').addEventListener('click', () => { close(); Stats.open(inGame ? runningGame().path : 'overview'); });
  $('quick-second').addEventListener('click', () => { close(); if (inGame) reloadGame(); else openAllGamesOverlay(); });
  $('quick-close').addEventListener('click', () => { close(); if (inGame) closeGame(); });
  overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
  document.addEventListener('fullscreenchange', draw);
  return { open, close, draw, isOpen: () => overlay.classList.contains('show') };
})();

// ── Einstellungen ───────────────────────────────────────────────────────────
const Settings = (() => {
  const page = $('settings-app'), body = $('settings-body');
  let current = 'account';

  const group = (title, ...rows) => {
    const g = el('section', 'set-group');
    if (title) g.append(el('h3', '', title));
    const box = el('div', 'set-box');
    box.append(...rows.filter(Boolean));
    g.append(box);
    return g;
  };
  const row = (label, hint, control) => {
    const r = el('div', 'set-row'), copy = el('div', 'set-copy');
    copy.append(el('strong', '', label));
    if (hint) copy.append(el('span', '', hint));
    r.append(copy);
    if (control) r.append(control);
    return r;
  };
  // Fünfmal kurz nacheinander auf die Version tippen startet Tic Tac Toe. Das Spiel steht sonst nirgends,
  // zählt in keiner Statistik und speichert nur auf diesem Gerät
  function versionRow() {
    const pill = el('span', 'set-version-pill', 'v2.0');
    const r = row('Game Box', 'Release-Version', pill);
    let taps = 0, last = 0;
    r.style.userSelect = r.style.webkitUserSelect = 'none';
    r.style.touchAction = 'manipulation';
    r.addEventListener('click', () => {
      taps = Date.now() - last < 1500 ? taps + 1 : 1;
      last = Date.now();
      if (taps < 5) return;
      taps = 0;
      close();
      launchGame({ name: 'Tic Tac Toe', path: 'games/tto/index.html', secret: true });
    });
    return r;
  }
  // Noch nicht erschienene Spiele testen. Jeder Start braucht den Code der Woche (playtest.json), gemerkt wird nichts
  function playtestGroup() {
    const soon = _startGamesList.filter(g => g.soon);
    if (!soon.length) return group('Playtest', row('Gerade gibt es nichts zu testen', 'Hier erscheinen Spiele, bevor sie fertig sind.'));
    return group('Playtest', ...soon.map(game => row(game.name, 'Noch nicht erschienen. Testen nur mit dem Code der Woche.', button('Testen', '', async () => {
      if (runningGame()) { toast('Schließ zuerst das Spiel.'); return; }
      const ok = await askCode(`${game.name} testen`, 'Gib den Playtest-Code dieser Woche ein.', code => Playtest.checkWeek(code));
      if (!ok) return;
      close();
      launchGame({ ...game, soon: false, playtest: true });
    }))));
  }
  const toggle = (label, hint, on, set) => {
    const b = el('button', 'switch');
    b.type = 'button';
    b.setAttribute('role', 'switch');
    b.setAttribute('aria-checked', on);
    b.setAttribute('aria-label', label);
    b.addEventListener('click', async () => {
      const next = b.getAttribute('aria-checked') !== 'true';
      b.setAttribute('aria-checked', next);
      try { await set(next); } catch (e) { b.setAttribute('aria-checked', !next); toast(e.message); }
    });
    return row(label, hint, b);
  };
  const range = (label, value, min, set) => {
    const i = el('input', 'range');
    Object.assign(i, { type: 'range', min, max: 1, step: 0.01, value });
    i.setAttribute('aria-label', label);
    i.addEventListener('input', () => set(Number(i.value)));
    return row(label, '', i);
  };
  const button = (text, cls, action) => {
    const b = el('button', `set-btn ${cls || ''}`, text);
    b.type = 'button';
    if (action) b.addEventListener('click', action);
    return b;
  };
  const field = (label, autocomplete) => {
    const wrap = el('label', 'set-field'), input = el('input', 'input-field');
    input.type = 'password';
    input.autocomplete = autocomplete;
    input.maxLength = 128;
    wrap.append(el('span', '', label), input);
    return [wrap, input];
  };
  const formRow = (submit, fields, action, danger) => {
    const f = el('form', 'set-form'), err = el('p', 'form-note'), b = el('button', `set-btn ${danger ? 'danger' : 'primary'}`, submit);
    err.hidden = true;
    f.append(...fields.map(x => x[0]), err, b);
    f.addEventListener('submit', async e => {
      e.preventDefault();
      b.disabled = true;
      notice(err, '');
      try { notice(err, await action(...fields.map(x => x[1].value)), true); fields.forEach(x => { x[1].value = ''; }); }
      catch (ex) { notice(err, ex.message); }
      b.disabled = false;
    });
    return f;
  };

  async function leave() {
    if (!Core.device().offline) await Core.sync().catch(() => {});
    if (Core.dirty() || Core.openConflicts().length) {
      const ok = await ask('Noch nicht alles gesichert', 'Ein Teil deiner Spielstände ist nur auf diesem Gerät. Beim Abmelden geht er verloren.', 'Trotzdem abmelden');
      if (!ok) return;
    }
    await Core.logout();
    toAuth('login');
  }

  // Statt der Seiten, die einen Account brauchen
  const guestPage = () => {
    const go = mode => () => { if (runningGame()) toast('Schließ zuerst das Spiel.'); else toAuth(mode); };
    return [group('', row('Du spielst ohne Account', 'Deine Spielstände liegen nur auf diesem Gerät. Mit einem Account sind sie gesichert, und du kommst in die Bestenlisten.')),
      group('', row('Neu hier?', 'Deine Spielstände von diesem Gerät kommen mit.', button('Account erstellen', 'primary', go('register'))), row('Schon einen Account?', '', button('Anmelden', '', go('login'))))];
  };

  const PAGES = {
    account: ['Account', 'user', () => {
      if (Core.account().guest) return guestPage();
      const me = Core.account(), card = el('div', 'set-me'), avatar = el('span', 'avatar big'), copy = el('div');
      paintAvatar(avatar, me.name, me.avatar);
      copy.append(el('strong', '', me.name), el('span', '', `Dabei seit ${new Date(me.created_at).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })}`));
      card.append(avatar, copy);
      const colors = el('div', 'color-row');
      colors.setAttribute('role', 'radiogroup');
      Auth.colorPicker(colors, () => me.avatar, i => Core.setProfile({ avatar: i }).then(() => open('account')).catch(e => toast(e.message)));
      return [
        card,
        group('Profil', row('Farbe', 'So sehen dich andere in den Bestenlisten.', colors)),
        group('Passwort ändern', formRow('Passwort speichern', [field('Altes Passwort', 'current-password'), field('Neues Passwort', 'new-password')],
          async (old, neu) => { await showRecovery(await Core.setPassword(old, neu)); open('account'); toast('Gespeichert. Andere Geräte sind jetzt abgemeldet.'); })),
        group('Wiederherstellungscode',
          row(me.recovery ? 'Du hast einen Code' : 'Du hast noch keinen Code', me.recovery ? 'Code verloren? Mit einem neuen gilt der alte nicht mehr.' : 'Ohne Code kommst du nicht mehr rein, wenn du dein Passwort vergisst.'),
          formRow(me.recovery ? 'Neuen Code erstellen' : 'Code erstellen', [field('Passwort', 'current-password')], async p => { await showRecovery(await Core.newRecovery(p)); open('account'); })),
        group('', row('Abmelden', 'Deine Spielstände bleiben im Account und verschwinden von diesem Gerät.', button('Abmelden', '', leave)))
      ];
    }],
    saves: ['Spielstände', 'save', () => {
      const rows = _startGamesList.filter(g => Core.hasSave(g.path)).map(g => {
        const info = SAVE_INFO[g.path]?.(readJson);
        const del = button('Löschen', 'danger'), guest = Core.account().guest;
        twoTap(del, 'Wirklich löschen?', async () => { await Core.deleteSave(g.path).catch(() => {}); refreshHome(); open('saves'); });
        const running = runningGame()?.path === g.path;
        del.disabled = running;
        const r = row(g.name, running ? 'Läuft gerade' : [info && `${shortNumber(info.amount)} ${info.unit}`, guest ? 'nur auf diesem Gerät' : Core.isSynced(g.path) ? 'im Account gesichert' : 'noch nicht gesichert'].filter(Boolean).join(', '), del);
        const img = el('img', 'set-icon');
        img.src = BASE + g.icon;
        img.alt = '';
        r.prepend(img);
        return r;
      });
      const now = button('Jetzt sichern', 'primary', async () => {
        now.disabled = true;
        try { await Core.sync(); toast(Core.device().offline ? 'Du bist im Offline-Modus.' : 'Alles gesichert.'); } catch (e) { toast(e.message); }
        open('saves');
      });
      return [
        Core.account().guest ? group('', row('Nur auf diesem Gerät', 'Mit einem Account werden deine Spielstände automatisch gesichert.', button('Zum Account', 'primary', () => open('account')))) : group('', row('Automatisch gesichert', syncLabel(), now)),
        group('Deine Spiele', ...(rows.length ? rows : [row('Noch keine Spielstände', 'Sobald du spielst, tauchen sie hier auf.')]))
      ];
    }],
    display: ['Ton & Bild', 'sound', () => {
      const s = Core.settings(), d = Core.device();
      return [
        group('Ton', range('Lautstärke', s.volume, 0, v => Core.setSettings({ volume: v, muted: v === 0 })), toggle('Stumm', 'Alle Spiele ohne Ton', s.muted, v => Core.setSettings({ muted: v }))),
        group('Bild',
          range('Helligkeit', d.brightness, 0.15, v => Core.setDevice({ brightness: v })),
          toggle('Weniger Bewegung', 'Schaltet Übergänge und Animationen in der Game-Box ab', s.calm, v => Core.setSettings({ calm: v })),
          toggle('Große Ansicht', 'Größere Schrift und Knöpfe für Fernseher und weiten Abstand', d.big, v => Core.setDevice({ big: v })),
          Output.canAwake && toggle('Bildschirm wach halten', 'Das Display geht beim Spielen nicht aus', d.awake, v => Core.setDevice({ awake: v })),
          document.fullscreenEnabled && row('Vollbild', '', button(document.fullscreenElement ? 'Beenden' : 'Einschalten', '', toggleFullscreen)))
      ];
    }],
    controls: ['Steuerung', 'pad', () => [
      group('Controller', row('Auswählen', 'A oder Kreuz'), row('Zurück', 'B oder Kreis'), row('Menü öffnen, auch im Spiel', 'Start oder Options'), row('Zwischen Startseite und Spielekarten wechseln', 'L1 und R1'), row('Scrollen', 'Rechter Stick')),
      group('Fernbedienung und Tastatur', row('Bewegen', 'Pfeiltasten'), row('Auswählen', 'OK oder Enter'), row('Zurück', 'Zurück-Taste oder Escape'), row('Menü öffnen, auch im Spiel', 'Taste M. Auf dem Fernseher: Zurück-Taste im Spiel')),
      group('Touch', row('Menü öffnen', 'Die vier Punkte, oben rechts oder im Spiel unten links'))
    ]],
    online: ['Online', 'globe', () => {
      const st = Core.status();
      return [
        group('', toggle('Online-Modus', 'Aus: Die Game-Box lädt nichts hoch und nichts herunter. Du spielst nur auf diesem Gerät weiter.', !Core.device().offline, v => { Core.setDevice({ offline: !v }); })),
        group('Verbindung',
          row('Server', { online: 'Verbunden', offline: 'Ausgeschaltet', nonet: 'Nicht erreichbar. Dein Fortschritt bleibt auf dem Gerät und wird später hochgeladen.' }[st]),
          row('Letzte Sicherung', Core.lastSync() ? ago(Core.lastSync()) : 'noch keine'))
      ];
    }],
    privacy: ['Privatsphäre', 'shield', () => {
      if (Core.account().guest) return guestPage();
      const others = button('Abmelden', '');
      twoTap(others, 'Sicher?', async () => {
        try { const n = await Core.logoutOthers(); toast(n ? `${n} ${n === 1 ? 'Gerät' : 'Geräte'} abgemeldet.` : 'Du bist nur hier angemeldet.'); } catch (e) { toast(e.message); }
      });
      return [
        group('Bestenlisten', toggle('In Bestenlisten zeigen', 'Aus: Niemand sieht deinen Namen und deine Punkte.', !Core.account().hidden, async v => { await Core.setProfile({ hidden: !v }); refreshHome(); })),
        group('Geräte', row('Alle anderen Geräte abmelden', 'Falls du dich irgendwo vergessen hast.', others)),
        group('Account löschen', el('p', 'set-warn', 'Löscht deinen Account, alle Spielstände und alle Plätze in den Bestenlisten. Das lässt sich nicht rückgängig machen.'),
          formRow('Account endgültig löschen', [field('Passwort', 'current-password')], async p => { await Core.deleteAccount(p); toAuth('register'); }, true))
      ];
    }],
    legal: ['Rechtliches', 'doc', () => {
      const host = el('div');
      host.id = 'legal';
      host.textContent = 'Lädt …';
      fetch(BASE + 'rechtliches.html').then(r => { if (!r.ok) throw r; return r.text(); })
        .then(html => host.replaceChildren(...new DOMParser().parseFromString(html, 'text/html').getElementById('legal').children))
        .catch(() => { host.textContent = 'Der Text lädt gerade nicht. Versuch es mit Internet nochmal.'; });
      return [host];
    }],
    about: ['Über', 'info', () => [
      ...(isWeb() ? [group('Web-Version',
        row('Als App installieren', 'Startet im Vollbild, ohne Browserleiste.', button('Installieren', 'primary', installApp)),
        toggle('Beim Öffnen daran erinnern', 'Zeigt den Hinweis zum Installieren bei jedem Start', Core.device().installHint, v => { Core.setDevice({ installHint: v }); if (!v) InstallHint.hide(); }))] : []),
      group('Trailer', ...[['box', 'Trailer', 'Alle Spiele'], ['ui', 'Gamebox UI', 'So ist die Game Box aufgebaut']].map(([id, title, hint]) => {
        const b = button('Ansehen', '', openTrailer);
        b.dataset.trailer = id;
        b.disabled = Boolean(runningGame()); // sonst spielt der Ton vom Spiel weiter
        return row(title, hint, b);
      })),
      playtestGroup(),
      group('', versionRow(), row('Gemacht von', '@wolfiku'),
        row('Updates', 'Installieren sich von selbst beim Start.', button('Jetzt suchen', '', async e => {
          const b = e?.currentTarget;
          if (b) b.disabled = true;
          const found = await Updates.check();
          if (b) b.disabled = false;
          if (found === 'fehler') toast('Der Update-Server ist gerade nicht erreichbar.');
          else if (found === 'aktuell') toast('Du hast die neueste Version.');
          else if (runningGame()) toast('Update geladen. Es startet, wenn du das Spiel schließt und die Box neu öffnest.');
          else if (!Updates.reload()) toast('Update geladen. Es ist beim nächsten Start aktiv.');
        })),
        row('Reparieren', 'Lädt alle Dateien der Game-Box neu. Deine Spielstände bleiben.', button('Reparieren', '', async () => {
          if (runningGame()) { toast('Schließ zuerst das Spiel.'); return; }
          try { await window.repairGameBox(); } catch { toast('Dafür brauchst du Internet.'); }
        })))
    ]]
  };

  Object.entries(PAGES).forEach(([id, [title, icon]]) => {
    const b = el('button', 'set-nav-btn');
    b.type = 'button';
    b.dataset.page = id;
    b.innerHTML = svg(ICONS[icon], 19);
    b.append(el('span', '', title));
    b.addEventListener('click', () => open(id));
    $('settings-nav').append(b);
  });
  function open(id = current) {
    current = id;
    document.querySelectorAll('.set-nav-btn').forEach(b => {
      b.classList.toggle('on', b.dataset.page === id);
      if (b.dataset.page === id) { b.setAttribute('aria-current', 'page'); b.scrollIntoView({ block: 'nearest', inline: 'center' }); } else b.removeAttribute('aria-current');
    });
    body.replaceChildren(el('h2', '', PAGES[id][0]), ...PAGES[id][2]());
    body.scrollTop = 0;
    if (!page.classList.contains('show')) { page.classList.add('show'); $('settings-back').focus(); }
  }
  const close = () => page.classList.remove('show');
  $('settings-back').addEventListener('click', close);
  return { open, close, isOpen: () => page.classList.contains('show'), refresh: id => { if (current === id && page.classList.contains('show')) open(id); } };
})();

// ── Dialoge ─────────────────────────────────────────────────────────────────
let _toastTimer = 0;
function toast(text, opts = {}) {
  const el = $('toast');
  el.textContent = text;
  el.classList.toggle('toast--update', opts.kind === 'update');
  el.classList.add('show');
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => el.classList.remove('show'), opts.duration || 3200);
}
function ask(title, text, yes) {
  return new Promise(res => {
    $('ask-title').textContent = title;
    $('ask-text').textContent = text;
    $('ask-yes').textContent = yes;
    $('ask').classList.add('show');
    const end = v => { $('ask').classList.remove('show'); res(v); };
    $('ask-yes').onclick = () => end(true);
    $('ask-no').onclick = () => end(false);
  });
}

// Fragt nach einem Code. check(code) gibt einen Fehlertext zurück oder nichts, wenn der Code stimmt.
// Antwort: true, wenn ein richtiger Code eingegeben wurde, sonst false (Abbrechen)
function askCode(title, text, check) {
  return new Promise(res => {
    const input = $('code-input'), error = $('code-error'), yes = $('code-yes');
    $('code-title').textContent = title;
    $('code-text').textContent = text;
    input.value = error.textContent = '';
    yes.disabled = false;
    const end = v => { $('code').classList.remove('show'); $('code-form').onsubmit = $('code-no').onclick = null; input.value = ''; res(v); };
    $('code-form').onsubmit = async e => {
      e.preventDefault();
      yes.disabled = true;
      const problem = await check(input.value.trim()).catch(() => 'Der Code lässt sich gerade nicht prüfen. Versuch es nochmal.');
      yes.disabled = false;
      if (!problem) { end(true); return; }
      error.textContent = problem;
      input.select();
    };
    $('code-no').onclick = () => end(false);
    $('code').classList.add('show');
    input.focus();
  });
}

// Der Code steht nur hier und nur einmal. Fertig ist der Dialog erst, wenn der Spieler es bestätigt
function showRecovery(code) {
  return new Promise(res => {
    const copy = $('recovery-copy');
    $('recovery-code').textContent = code;
    copy.textContent = 'Kopieren';
    copy.onclick = async () => {
      try { await navigator.clipboard.writeText(code); copy.textContent = 'Kopiert'; }
      catch { copy.textContent = 'Geht hier nicht'; }
    };
    $('recovery-done').onclick = () => { $('recovery').classList.remove('show'); $('recovery-code').textContent = ''; res(); };
    $('recovery').classList.add('show');
    copy.focus();
  });
}

// Dasselbe Spiel auf zwei Geräten gespielt: der Spieler entscheidet, welcher Stand bleibt
let _solving = null;
function solveConflicts() {
  return _solving ??= (async () => {
    for (let list; (list = Core.openConflicts()).length;) {
      const c = list[0], game = _startGamesList.find(g => g.path === c.path);
      const useCloud = await new Promise(res => {
        $('conflict-game').textContent = game?.name || 'Spielstand';
        const fill = (id, read, when) => {
          const info = SAVE_INFO[c.path]?.(read), b = $(id), facts = el('span', 'conflict-facts');
          facts.textContent = info ? [`${shortNumber(info.amount)} ${info.unit}`, ...info.facts.map(f => `${f[0]}: ${f[1]}`)].join('\n') : 'Kein Fortschritt';
          b.querySelector('.conflict-info').replaceChildren(facts, el('span', 'conflict-when', when));
        };
        fill('conflict-device', readJson, 'Auf diesem Gerät');
        fill('conflict-cloud', c.readCloud, `Gesichert ${ago(c.at)}`);
        $('conflict').classList.add('show');
        $('conflict-device').onclick = () => res(false);
        $('conflict-cloud').onclick = () => res(true);
      });
      $('conflict').classList.remove('show');
      await Core.resolveConflict(c.path, useCloud).catch(() => {});
    }
    refreshHome();
  })().finally(() => { _solving = null; }); // erst danach: ohne Konflikt ist die Funktion sofort fertig
}
