// Monolith: Oberfläche. Online entscheidet immer der Server (server/src/monolith.rs), hier wird nur vorgezogen,
// damit sich ein Tipp sofort anfühlt. Partien gegen die KI laufen ohne Netz, der Server spielt sie später nach.
(() => {
  const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
  const API = LOCAL ? 'http://127.0.0.1:8787' : 'https://backend-5.scoodol.app';
  const COLORS = ['#5aa9ff', '#b79bff', '#8fe0a0', '#ffb35a', '#ff7d7d', '#ffd84d', '#6fe0d8', '#f5a3d0'];
  const LEVELS = { SHADE: ['Schatten', 'Leicht. Zum Reinkommen.', ''], PRISM: ['Prisma', 'Mittel. Nimmt sich Ecken und Ränder.', '+10'], OBSIDIAN: ['Obsidian', 'Schwer. Rechnet das Ende komplett aus.', '+25'] };
  const SIDES = ['Schwarz', 'Weiß'], COLOR = { BLACK: 0, WHITE: 1 };
  const UNDOS = 3;

  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
  const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));
  const num = n => n.toLocaleString('de-DE');
  const many = (n, one, more) => `${n} ${n === 1 ? one : more}`;

  // ── Gespeichertes ───────────────────────────────────────────────────────────
  // profile und settings wandern mit dem Account (siehe core.js), queue und run bleiben auf dem Gerät
  const KEYS = { profile: 'monolith_profile', settings: 'monolith_settings', queue: 'monolith_queue', run: 'monolith_run' };
  const settings = { hints: true, sound: true, seen: false, ...read(KEYS.settings) };
  const saveSettings = patch => write(KEYS.settings, Object.assign(settings, patch));
  const profile = () => ({ totalScore: 0, wins: 0, draws: 0, losses: 0, matchesPlayed: 0, onlineWins: 0, ...read(KEYS.profile), });
  function setProfile(p) { write(KEYS.profile, p); drawMe(); }
  const session = () => { const s = read('gamebox_session'); return s?.token && !read('gamebox_device')?.offline ? s : null; };
  const calm = () => read('gamebox_settings')?.calm || matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.toggle('calm', Boolean(calm()));

  // ── Ton ─────────────────────────────────────────────────────────────────────
  let audio = null;
  function tone(freq, dur, { at = 0, vol = .1, type = 'sine', to = freq } = {}) {
    if (!settings.sound) return;
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      const osc = audio.createOscillator(), gain = audio.createGain(), t = audio.currentTime + at;
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(to, t + dur);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(.0008, t + dur);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + dur);
    } catch {}
  }
  const sound = {
    place: mono => mono ? (tone(95, .42, { vol: .3, to: 42 }), tone(310, .07, { type: 'triangle', vol: .1 })) : (tone(230, .09, { type: 'triangle', vol: .2, to: 120 }), tone(1900, .02, { vol: .04 })),
    flip: i => tone(420 * 1.122 ** Math.min(i, 9), .1, { at: .1 + i * .06, type: 'triangle', vol: .1 }),
    no: () => tone(150, .1, { type: 'triangle', vol: .12, to: 110 }),
    found: () => [392, 587, 784].forEach((f, i) => tone(f, .3, { at: i * .09, vol: .11 })),
    tick: () => tone(980, .04, { vol: .06 }),
    end: out => (out === 'WIN' ? [392, 494, 587, 784] : out === 'DRAW' ? [392, 392] : [330, 262, 196]).forEach((f, i) => tone(f, .5, { at: i * .12, vol: .12 }))
  };
  const buzz = ms => { try { navigator.vibrate?.(ms); } catch {} };

  // ── Figuren ─────────────────────────────────────────────────────────────────
  const monoSvg = p => `<svg viewBox="0 0 60 92" aria-hidden="true"><path d="M9 82L31 90L29 4L16 17z" fill="${p ? '#fffdf8' : '#35323b'}"/><path d="M31 90L52 81L45 19L29 4z" fill="${p ? '#c5b9a8' : '#0b0a0d'}"/><path d="M29 4L31 90" stroke="${p ? '#fff' : '#8b8592'}" stroke-width="1.6"/><path d="M9 82L31 90L52 81L45 19L29 4L16 17z" fill="none" stroke="${p ? '#8d8375' : '#8b8592'}" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
  function piece(value, extra = '') {
    const p = (value - 1) % 2, n = el('span', `pc ${p ? 'w' : 'b'} ${extra}`);
    if (value > 2) { n.className = `pc mono ${extra}`; n.innerHTML = monoSvg(p); }
    return n;
  }
  const chip = p => `<svg class="chip" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="22" r="16" fill="${p ? '#a49a8c' : '#000'}"/><circle cx="20" cy="19" r="16" fill="${p ? '#f7f2e9' : '#26242a'}" stroke="${p ? '#fff' : '#6d6770'}" stroke-width="1.5"/></svg>`;
  const TIER_ART = ['<circle cx="16" cy="16" r="9"/>', '<path d="M16 4l12 12-12 12L4 16zM9.500 22.500l13-13"/>', '<path d="M8 6h5v20H8z"/><path d="M19 6h5v20h-5z" fill="currentColor"/>', '<path d="M16 5l12 21H4z"/><path d="M16 13l6 10H10z" fill="currentColor"/>',
    '<path d="M16 3l6 6-1 19H11L10 9zM16 8v16"/>', '<path d="M6 6h20v20H6zM16 5l11 11-11 11L5 16z"/>', '<path d="M7 27V15a9 9 0 0 1 18 0v12z"/><path d="M13 15h6v12h-6z" fill="currentColor"/>', '<circle cx="16" cy="16" r="14" stroke-dasharray="2 2"/><path d="M10 5h12v22H10z" fill="currentColor"/>'];
  const tier = n => `<svg class="tier" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">${TIER_ART[n - 1]}</svg>`;

  // ── Menü ────────────────────────────────────────────────────────────────────
  const track = r => { const t = el('div', 'track'), i = el('i'); i.style.transform = `scaleX(${r.share})`; t.append(i); return t; };
  function progress(score) {
    const r = Logic.rank(score);
    return { ...r, share: r.nextRankScore ? (score - r.rankScore) / (r.nextRankScore - r.rankScore) : 1 };
  }
  function drawMe() {
    const p = profile(), r = progress(p.totalScore), row = el('div', 'me-row');
    row.innerHTML = tier(r.rankTier);
    row.append(el('span', '', r.rankName), el('span', '', r.nextRankScore ? `${num(p.totalScore)} / ${num(r.nextRankScore)}` : `${num(p.totalScore)} Punkte`));
    $('me').replaceChildren(row, track(r));
    $('btn-resume').hidden = !read(KEYS.run);
  }
  let toastTimer = 0;
  function toast(text) {
    $('toast').textContent = text;
    $('toast').classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('toast').classList.remove('on'), 3200);
  }

  // ── Blätter ─────────────────────────────────────────────────────────────────
  let onClose = null, opener = null;
  function sheet(title, { closable = true, cls = '', closed } = {}) {
    closeSheet();
    opener = document.activeElement;
    const box = $('sheet-in');
    box.className = `sheet-in ${cls}`;
    box.setAttribute('aria-label', title);
    box.replaceChildren(el('h2', '', title));
    if (closable) {
      const x = el('button', 'icon close');
      x.type = 'button';
      x.setAttribute('aria-label', 'Schließen');
      x.innerHTML = '<svg viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12"/></svg>';
      x.onclick = closeSheet;
      box.append(x);
    }
    box.dataset.closable = closable ? '1' : '';
    onClose = closed || null;
    $('sheet').classList.add('on');
    box.scrollTop = 0;
    box.focus({ preventScroll: true });
    return box;
  }
  function closeSheet() {
    if (!$('sheet').classList.contains('on')) return;
    $('sheet').classList.remove('on');
    const fn = onClose;
    onClose = null;
    fn?.();
    opener?.focus?.({ preventScroll: true });
  }
  $('sheet').addEventListener('click', e => { if (e.target === e.currentTarget && $('sheet-in').dataset.closable) closeSheet(); });
  addEventListener('keydown', e => {
    if (!$('sheet').classList.contains('on')) return;
    if (e.key === 'Escape' && $('sheet-in').dataset.closable) closeSheet();
    if (e.key === 'Tab') { // Fokus bleibt im Blatt
      const all = [...$('sheet-in').querySelectorAll('button:not(:disabled), input')], at = all.indexOf(document.activeElement);
      if (!all.length) return;
      e.preventDefault();
      all[(at + (e.shiftKey ? -1 : 1) + all.length) % all.length].focus();
    }
  });
  const button = (text, fn, cls = '') => { const b = el('button', `btn ${cls}`, text); b.type = 'button'; b.onclick = fn; return b; };
  function ask(title, text, yes, fn) {
    const box = sheet(title);
    box.append(el('p', '', text), button(yes, () => { closeSheet(); fn(); }, 'warn'), button('Weiterspielen', closeSheet));
  }

  function openLevels() {
    const box = sheet('Gegen KI');
    if (seeking) box.append(el('p', '', 'Die Suche läuft weiter. Sobald ein Gegner da ist, geht es online los.'));
    Object.entries(LEVELS).forEach(([id, [name, text, bonus]], i) => {
      const b = el('button', 'pick'), bars = el('span', 'level'), t = el('div');
      b.type = 'button';
      for (let k = 0; k < 3; k++) bars.append(el('i', k <= i ? 'on' : ''));
      t.append(el('b', '', name), el('span', '', text));
      b.append(bars, t, el('em', '', bonus));
      b.onclick = () => { closeSheet(); startAi(id, Math.random() < .5 ? 1 : 0); };
      box.append(b);
    });
    if (profile().totalScore >= Logic.AI_LIMIT) box.append(el('p', '', 'Ab dem Rang CIPHER gibt es Punkte nur noch online.'));
  }

  function openSettings() {
    const box = sheet('Einstellungen');
    const flip = (key, text) => {
      const b = el('button', 'switch');
      b.type = 'button';
      b.setAttribute('role', 'switch');
      b.setAttribute('aria-checked', settings[key]);
      b.append(el('span', '', text), el('i'));
      b.onclick = () => { saveSettings({ [key]: !settings[key] }); b.setAttribute('aria-checked', settings[key]); sound.place(false); if (game) draw(); };
      box.append(b);
    };
    flip('sound', 'Ton');
    flip('hints', 'Felder markieren, auf denen ich Steine drehe');
  }

  function openRules() {
    const box = sheet('So geht’s', { closed: () => saveSettings({ seen: true }) });
    const rule = (cells, marks, title, text) => {
      const row = el('div', 'rule'), mini = el('div', 'mini'), p = el('p');
      mini.style.gridTemplateColumns = 'repeat(4, 1fr)';
      cells.forEach((v, i) => { const c = el('div', `cell${marks.includes(i) ? ' aim' : ''}`); if (v) c.append(piece(v)); mini.append(c); });
      p.append(el('b', '', title), text);
      row.append(mini, p);
      box.append(row);
    };
    rule([0, 0, 0, 0, 1, 2, 2, 1, 0, 0, 0, 0], [4], 'Einklemmen dreht um', 'Nimm gegnerische Steine in einer geraden Linie in die Zange. Sie werden zu deinen.');
    rule([3, 0, 0, 0, 0, 2, 0, 0, 0, 0, 1, 0], [0], 'Monolithen drehen auch schräg', 'Du hast drei davon. Ein Monolith zählt doppelt und kann nie umgedreht werden.');
    rule([1, 1, 3, 2, 1, 2, 2, 2, 1, 4, 1, 2], [], 'Am Ende zählt das Gebiet', 'Ihr setzt abwechselnd auf beliebige freie Felder. Ist das Brett voll, gewinnt die größere Fläche.');
    box.append(el('p', '', 'Auf dem Handy: Finger aufs Brett legen, zum Feld schieben, loslassen. Schiebst du ihn vom Brett, passiert nichts.'), button('Alles klar', closeSheet, 'main'));
  }

  // ── Server ──────────────────────────────────────────────────────────────────
  async function api(path, body) {
    const res = await fetch(API + path, {
      method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), signal: AbortSignal.timeout(10000),
      headers: { ...(body && { 'Content-Type': 'application/json' }), Authorization: `Bearer ${session()?.token}` }
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(json.error || 'Der Server antwortet nicht richtig.'), { code: res.status });
    return json;
  }

  // Fertige KI-Partien hochladen. Punkte und Rang rechnet der Server aus den Zügen selbst aus
  let uploading = null;
  const upload = () => uploading ??= (async () => {
    const list = (read(KEYS.queue) || []).slice(0, 50);
    if (!session() || !list.length) return null;
    const drop = () => { const gone = new Set(list.map(m => m.id)); write(KEYS.queue, (read(KEYS.queue) || []).filter(m => !gone.has(m.id))); };
    try {
      const res = await api('/api/monolith/matches/sync', { matches: list });
      drop();
      setProfile(res.player);
      return res;
    } catch (e) {
      if (e.code === 400 || e.code === 422) drop(); // unlesbar: nie wieder schicken
      return null;
    }
  })().finally(() => { uploading = null; });

  const Net = (() => {
    let ws = null, tries = 0, timer = 0, beat = 0, stopped = '';
    let state = 'off'; // off, wait, on
    let online = 0;
    function draw() {
      const n = $('net');
      n.className = `net ${state}`;
      n.textContent = state === 'on' ? many(online, 'Spieler online', 'Spieler online') : state === 'wait' ? 'Verbinde …' : session() ? 'Offline' : 'Nicht angemeldet';
    }
    function set(s) { state = s; draw(); if (game) say(); }
    function connect() {
      clearTimeout(timer);
      if (!session() || stopped || ws?.readyState < 2) { if (!session()) set('off'); return; }
      if (tries < 4) set('wait');
      const sock = ws = new WebSocket(`${API.replace(/^http/, 'ws')}/api/monolith/ws`);
      const giveUp = setTimeout(() => sock.close(), 8000);
      sock.onopen = () => sock.send(JSON.stringify({ type: 'auth', payload: { token: session()?.token } }));
      sock.onmessage = e => {
        if (sock !== ws) return;
        const { type, payload } = JSON.parse(e.data);
        if (type === 'ready') { clearTimeout(giveUp); tries = 0; online = payload.online; set('on'); clearInterval(beat); beat = setInterval(() => send('ping'), 15000); }
        if (type === 'pong') { online = payload.online; draw(); }
        if (type === 'denied') { stopped = 'denied'; toast(payload.error); }
        if (type === 'replaced') stopped = 'replaced';
        on[type]?.(payload);
      };
      sock.onclose = () => {
        clearTimeout(giveUp);
        if (sock !== ws) return;
        ws = null;
        clearInterval(beat);
        lost();
        if (stopped) { set('off'); return; }
        set(tries < 4 ? 'wait' : 'off');
        timer = setTimeout(connect, Math.min(15000, 600 * 2 ** tries++) + Math.random() * 400);
      };
    }
    function send(type, payload = {}) {
      if (state !== 'on' || ws?.readyState !== 1) return false;
      ws.send(JSON.stringify({ type, payload }));
      return true;
    }
    // Wartet kurz auf die Verbindung und sagt sonst, woran es liegt
    async function need() {
      if (!session()) { toast(read('gamebox_device')?.offline ? 'Du bist im Offline-Modus. Schalte ihn in der Game-Box aus.' : 'Für 1 gegen 1 brauchst du einen Account. Melde dich in der Game-Box an.'); return false; }
      if (state === 'on') return true;
      stopped = '';
      tries = 0;
      connect();
      for (let i = 0; i < 40 && state !== 'on' && !stopped; i++) await new Promise(r => setTimeout(r, 100));
      if (state !== 'on' && !stopped) toast('Der Server ist gerade nicht erreichbar.');
      return state === 'on';
    }
    const wake = () => { if (!document.hidden && state !== 'on') { tries = 0; connect(); } };
    document.addEventListener('visibilitychange', wake);
    addEventListener('online', wake);
    return { connect, send, need, draw, on: () => state === 'on' };
  })();

  // ── Gegner suchen ───────────────────────────────────────────────────────────
  let seeking = 0, seekTimer = 0;
  function drawSeek() {
    $('btn-online').hidden = Boolean(seeking);
    $('seeking').hidden = !seeking;
    clearInterval(seekTimer);
    if (!seeking) return;
    const show = () => {
      const s = Math.floor((Date.now() - seeking) / 1000);
      $('seek-time').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}${s > 12 ? ' · Spiel solange gegen die KI' : ''}`;
    };
    show();
    seekTimer = setInterval(show, 1000);
  }
  async function seek() {
    $('btn-online').disabled = true;
    const ok = await Net.need();
    $('btn-online').disabled = false;
    if (ok) Net.send('queue.join');
  }
  function stopSeek() { if (seeking) Net.send('queue.leave'); seeking = 0; drawSeek(); }

  async function openFriend() {
    if (!await Net.need()) return;
    const box = sheet('Mit Freund', { closed: () => Net.send('room.leave') });
    const own = el('div');
    own.id = 'room';
    own.append(button('Code erstellen', () => { stopSeek(); Net.send('room.create'); }, 'main'));
    own.firstChild.style.width = '100%';
    const form = el('form', 'join'), input = el('input');
    Object.assign(input, { maxLength: 5, placeholder: 'Code vom Freund', autocomplete: 'off', spellcheck: false });
    input.setAttribute('autocapitalize', 'characters');
    input.setAttribute('aria-label', 'Code vom Freund');
    const go = button('Los', null);
    go.type = 'submit';
    form.append(input, go);
    form.onsubmit = e => { e.preventDefault(); if (input.value.trim().length < 5) { toast('Der Code hat 5 Zeichen.'); return; } input.blur(); seeking = 0; drawSeek(); Net.send('room.join', { code: input.value }); };
    box.append(el('p', '', 'Freundschaftsspiele geben keine Punkte.'), own, el('div', 'or'), form);
  }
  function showCode(code) {
    const host = $('room');
    if (!host) { Net.send('room.leave'); return; }
    const row = el('div', 'code');
    row.setAttribute('aria-label', `Code ${code}`);
    [...code].forEach(c => row.append(el('b', '', c)));
    const share = button('Code verschicken', async () => {
      const text = `Spiel mit mir Monolith in der Game-Box! Mein Code: ${code}`;
      try { if (navigator.share) { await navigator.share({ text }); return; } } catch (e) { if (e.name === 'AbortError') return; }
      try { await navigator.clipboard.writeText(text); toast('Kopiert. Jetzt nur noch einfügen.'); } catch { toast('Kopieren ging nicht. Tipp den Code ab.'); }
    });
    share.style.width = '100%';
    const note = el('p', '', 'Sobald dein Freund den Code eingibt, geht es los. Er gilt 15 Minuten.');
    note.style.cssText = 'text-align:center;margin-bottom:12px';
    host.replaceChildren(row, note, share);
  }

  let liveTimer = 0;
  async function openLive() {
    if (!await Net.need()) return;
    const box = sheet('Zuschauen', { closed: () => clearInterval(liveTimer) }), list = el('div');
    list.id = 'live';
    list.style.cssText = 'display:grid;gap:10px';
    list.append(el('p', '', 'Lädt …'));
    box.append(list);
    Net.send('live.list');
    clearInterval(liveTimer);
    liveTimer = setInterval(() => Net.send('live.list'), 4000);
  }
  function showLive(matches) {
    const list = $('live');
    if (!list) return;
    list.replaceChildren(...matches.map(m => {
      const b = el('button', 'pick'), t = el('div');
      b.type = 'button';
      t.append(el('b', '', `${m.players[0].name} gegen ${m.players[1].name}`), el('span', '', `Zug ${m.ply} von ${Logic.PLIES}${m.spectators ? `, ${m.spectators} schauen zu` : ''}`));
      b.append(t, el('em', '', 'Ansehen'));
      b.onclick = () => { seeking = 0; drawSeek(); Net.send('spectate.join', { matchId: m.matchId }); };
      return b;
    }));
    if (!matches.length) list.append(el('p', '', 'Gerade spielt niemand. Starte selbst eine Partie, dann können andere dir zuschauen.'));
  }

  let rankTab = 0;
  async function openRanks() {
    const box = sheet('Rangliste'), tabs = el('div', 'tabs'), list = el('ol', 'ranks'), note = el('p', '', 'Lädt …');
    tabs.setAttribute('role', 'tablist');
    box.append(tabs, note, list);
    if (!session()) { tabs.remove(); note.textContent = 'Melde dich in der Game-Box an, um die Rangliste zu sehen und selbst dabei zu sein.'; return; }
    let boards;
    try { await upload(); boards = (await api('/api/leaderboards/monolith?limit=50')).boards; } catch (e) { tabs.remove(); note.textContent = e.code ? e.message : 'Der Server ist gerade nicht erreichbar.'; return; }
    const show = () => {
      const b = boards[rankTab];
      tabs.replaceChildren(...boards.map((x, i) => { const t = el('button', '', x.title); t.type = 'button'; t.setAttribute('role', 'tab'); t.setAttribute('aria-selected', i === rankTab); t.onclick = () => { rankTab = i; show(); tabs.children[i].focus(); }; return t; }));
      note.textContent = b.entries.length ? b.unit : 'Noch keiner dabei. Platz 1 ist frei.';
      const row = e => {
        const li = el('li', e.me ? 'me' : ''), av = el('span', 'av', e.name[0].toUpperCase());
        av.style.background = COLORS[e.avatar % COLORS.length];
        li.append(el('span', 'no', e.rank), av, el('span', 'nm', e.name), el('span', 'sc', num(e.score)));
        return li;
      };
      list.replaceChildren(...b.entries.map(row));
      if (b.me && b.me.rank > b.entries.length) { const li = row(b.me); li.classList.add('gap'); list.append(li); }
    };
    show();
  }

  // ── Brett ───────────────────────────────────────────────────────────────────
  // game: { mode: 'ai' | 'online' | 'watch', you, board, names, ... }. board hat das Format aus logic.js
  let game = null, tool = false, aim = -1, paintNo = 0;
  const cells = Array.from({ length: 36 }, (_, i) => {
    const c = el('button', 'cell');
    c.type = 'button';
    c.tabIndex = i ? -1 : 0;
    c.append(el('span', 'hint'));
    $('board').append(c);
    return c;
  });
  const myTurn = () => game && game.mode !== 'watch' && !game.over && !game.intro && game.board.turn === game.you && !Logic.done(game.board) && (game.mode === 'ai' || Net.on());

  function setPiece(i, value, extra) {
    const old = cells[i].querySelector('.pc');
    if (old && Number(old.dataset.v) === value && !extra && !old.classList.contains('ghost')) return;
    old?.remove();
    if (!value) return;
    const n = piece(value, extra);
    n.dataset.v = value;
    cells[i].append(n);
  }
  function draw(animate = false) {
    if (!game) return;
    const b = game.board, run = ++paintNo, last = b.last, move = animate && last && !calm();
    aim = -1;
    $('bubble').hidden = true;
    const turned = move ? last.flipped : [], mine = myTurn();
    $('board').classList.toggle('mine', Boolean(mine));
    $('board').classList.toggle('hints', settings.hints);
    cells.forEach((c, i) => {
      c.className = `cell${b.cells[i] ? '' : ' free'}${last?.cell === i ? ' last' : ''}`;
      if (turned.includes(i)) setPiece(i, 2 - last.player); // erst noch in der alten Farbe
      else setPiece(i, b.cells[i], move && last.cell === i ? 'drop' : '');
      const n = mine && !b.cells[i] ? Logic.flips(b, i, tool).length : 0;
      c.firstChild.className = `hint${n ? ' on' : ''}${n > 1 ? ' big' : ''}`;
      c.setAttribute('aria-label', `Reihe ${Math.floor(i / 6) + 1}, Spalte ${i % 6 + 1}: ${['frei', 'schwarzer Stein', 'weißer Stein', 'schwarzer Monolith', 'weißer Monolith'][b.cells[i]]}${n ? `, dreht ${n}` : ''}`);
    });
    turned.forEach((cell, i) => setTimeout(() => {
      if (run !== paintNo) return;
      const old = cells[cell].querySelector('.pc');
      if (!old?.animate) { setPiece(cell, b.cells[cell]); return; }
      old.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: 110, easing: 'ease-in' }).onfinish = () => {
        if (run !== paintNo) return;
        setPiece(cell, b.cells[cell]);
        cells[cell].querySelector('.pc').animate([{ transform: 'scaleX(0) translateY(-12%)' }, { transform: 'none' }], { duration: 170, easing: 'ease-out' });
      };
    }, 110 + i * 60));
    if (animate && last) { sound.place(last.mono); last.flipped.forEach((_, i) => sound.flip(i)); buzz(last.mono ? 22 : 9); }
    drawSides();
    say();
  }

  function drawSides() {
    const b = game.board, land = [Logic.territory(b, 0), Logic.territory(b, 1)], low = game.you ?? 0;
    for (const [id, p] of [['own', low], ['foe', 1 - low]]) {
      const box = $(id), who = game.names[p], charge = monoSvg(p);
      box.className = `player ${id}${!game.over && b.turn === p ? ' turn' : ''}`;
      box.innerHTML = `${chip(p)}<div class="who"><div class="name"></div><div class="sub">${charge.repeat(b.charges[p])}${charge.replace('<svg', '<svg class="used"').repeat(3 - b.charges[p])}<span></span></div></div><span class="secs"></span><span class="land">${land[p]}</span><i class="clock"></i>`;
      box.querySelector('.name').textContent = who.name;
      box.querySelector('.sub span').textContent = who.note || '';
      box.setAttribute('aria-label', `${who.name}, ${SIDES[p]}: ${land[p]} Gebiet, ${b.charges[p]} Monolithen übrig`);
    }
    [...$('land').children].forEach((n, p) => { n.style.flex = land[p]; });
    if (b.charges[low] === 0 && tool) tool = false;
    $('tool-stone').setAttribute('aria-checked', !tool);
    $('tool-mono').setAttribute('aria-checked', tool);
    $('tool-mono').disabled = !b.charges[low];
    $('mono-left').textContent = b.charges[low] ? many(b.charges[low], 'Monolith', 'Monolithen') : 'Monolith';
    $('btn-undo').hidden = game.mode !== 'ai';
    $('btn-undo').disabled = !(game.mode === 'ai' && game.undos && game.moves.length > game.you && !game.over && myTurn());
    tick();
  }

  let nudge = '';
  function say(text) {
    if (!game) return;
    if (text) { nudge = text; clearTimeout(say.t); say.t = setTimeout(() => { nudge = ''; say(); }, 1800); }
    const b = game.board, foe = game.names[1 - (game.you ?? 0)].name, auto = b.last?.auto && b.last.player === game.you;
    const gone = game.awayUntil ? Math.max(0, Math.ceil((game.awayUntil - performance.now()) / 1000)) : 0;
    const line = nudge || (game.over ? 'Partie vorbei'
      : game.mode !== 'ai' && !Net.on() ? 'Verbindung weg. Ich versuche es weiter …'
      : game.awayUntil ? `${game.mode === 'watch' ? 'Ein Spieler' : foe} ist weg, noch ${gone} s`
      : game.mode === 'watch' ? `${game.names[b.turn].name} ist dran`
      : b.turn === game.you ? (auto ? 'Zeit war um. Du bist wieder dran' : 'Du bist dran') : game.mode === 'ai' ? `${foe} denkt nach` : `${foe} ist dran`);
    if ($('say').textContent !== line) $('say').textContent = line;
    $('say').classList.toggle('bad', Boolean(nudge));
  }

  // Uhr: der Server schickt die Restzeit, hier läuft sie nur sichtbar ab
  let lastTick = 0;
  function tick() {
    if (!game) return;
    if (game.awayUntil) say();
    const low = game.you ?? 0;
    for (const [id, p] of [['own', low], ['foe', 1 - low]]) {
      const bar = $(id).querySelector('.clock'), secs = $(id).querySelector('.secs');
      if (!bar) continue;
      const on = game.mode !== 'ai' && !game.over && game.board.turn === p, left = on ? Math.max(0, game.deadline - performance.now()) : 0, s = Math.ceil(left / 1000), hot = on && s <= 5;
      bar.style.transform = `scaleX(${on ? Math.min(1, left / game.turnMs) : 0})`;
      bar.classList.toggle('hot', hot);
      secs.textContent = on && s <= 10 ? s : '';
      secs.classList.toggle('hot', hot);
      if (hot && s > 0 && p === game.you && s !== lastTick && !game.intro) { lastTick = s; sound.tick(); }
      if (!hot && p === game.you) lastTick = 0;
    }
  }
  setInterval(tick, 250);

  function preview(i) {
    if (i === aim) return;
    const b = game.board;
    cells.forEach(c => c.classList.remove('aim', 'will'));
    if (aim >= 0) cells[aim].querySelector('.ghost')?.remove();
    aim = i >= 0 && Logic.legal(b, i, tool) ? i : -1;
    const bubble = $('bubble');
    bubble.hidden = aim < 0;
    if (aim < 0) return;
    const hit = Logic.flips(b, aim, tool), c = cells[aim];
    c.classList.add('aim');
    c.append(piece(b.turn + (tool ? 3 : 1), 'ghost'));
    hit.forEach(h => cells[h].classList.add('will'));
    bubble.textContent = hit.length ? `dreht ${hit.length}` : 'dreht nichts';
    const size = $('board').clientWidth;
    bubble.style.left = `${Math.min(size - 62, Math.max(62, c.offsetLeft + c.offsetWidth / 2))}px`;
    bubble.style.top = `${c.offsetTop + (aim < 6 ? c.offsetHeight * 2.9 : 0)}px`;
  }
  function place(i) {
    if (!game || game.mode === 'watch' || game.over) return;
    if (!myTurn()) { sound.no(); say(game.mode === 'online' && !Net.on() ? 'Gerade keine Verbindung' : 'Warte auf deinen Zug'); return; }
    if (!Logic.legal(game.board, i, tool)) { sound.no(); say('Das Feld ist belegt'); return; }
    const mono = tool, ply = game.board.ply;
    if (game.mode === 'online' && !Net.send('match.move', { matchId: game.id, ply, cell: i, mono })) return;
    tool = false; // nach einem Monolithen wieder Stein, sonst ist der nächste aus Versehen weg
    game.board = Logic.play(game.board, i, mono);
    if (game.mode === 'online') { game.deadline = performance.now() + game.turnMs; draw(true); return; }
    game.moves.push([i, mono ? 1 : 0]);
    draw(true);
    afterAiMove();
  }

  // Finger: auflegen, schieben, loslassen. Maus: zeigen und klicken
  const board = $('board');
  let finger = null;
  const at = e => {
    const r = board.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    return x < 0 || y < 0 || x >= 1 || y >= 1 ? -1 : Math.floor(y * 6) * 6 + Math.floor(x * 6);
  };
  board.addEventListener('pointerdown', e => {
    if (e.button || finger !== null) return;
    finger = e.pointerId;
    try { board.setPointerCapture(finger); } catch {}
    if (myTurn()) preview(at(e));
  });
  board.addEventListener('pointermove', e => { if (myTurn() && (finger === e.pointerId || (finger === null && e.pointerType === 'mouse'))) preview(at(e)); });
  board.addEventListener('pointerup', e => {
    if (finger !== e.pointerId) return;
    finger = null;
    const i = at(e);
    if (game && i >= 0) place(i);
    else if (game) preview(-1);
  });
  board.addEventListener('pointercancel', () => { finger = null; if (game) preview(-1); });
  board.addEventListener('pointerleave', () => { if (finger === null && game) preview(-1); });
  // Tastatur und Screenreader lösen click ohne Zeiger aus
  cells.forEach((c, i) => c.addEventListener('click', e => { if (!e.detail && !e.pointerType) place(i); }));
  cells.forEach((c, i) => c.addEventListener('focus', () => { cells.forEach(x => { x.tabIndex = -1; }); c.tabIndex = 0; if (c.matches(':focus-visible') && myTurn()) preview(i); }));
  board.addEventListener('keydown', e => {
    const i = cells.indexOf(document.activeElement), step = { ArrowLeft: i % 6 ? -1 : 0, ArrowRight: i % 6 < 5 ? 1 : 0, ArrowUp: i > 5 ? -6 : 0, ArrowDown: i < 30 ? 6 : 0 }[e.key];
    if (i < 0 || step === undefined) return;
    e.preventDefault();
    cells[i + step].focus();
  });
  addEventListener('keydown', e => {
    if (!game || $('sheet').classList.contains('on')) return;
    if (e.key === '1') pickTool(false);
    if (e.key === '2') pickTool(true);
  });
  function pickTool(mono) {
    if (!game || (mono && !game.board.charges[game.you])) return;
    tool = mono;
    tone(mono ? 180 : 320, .06, { type: 'triangle', vol: .08 });
    draw();
  }
  $('tool-stone').onclick = () => pickTool(false);
  $('tool-mono').onclick = () => pickTool(true);
  $('tool-stone').querySelector('i').append(piece(2));
  $('tool-mono').querySelector('i').append(piece(4));

  // ── Partie beginnen und verlassen ───────────────────────────────────────────
  let introTimer = 0;
  function enter(next, intro) {
    closeSheet();
    game = next;
    tool = false;
    nudge = '';
    const own = game.you ?? 0;
    $('tool-stone').querySelector('i').replaceChildren(piece(own + 1));
    $('tool-mono').querySelector('i').replaceChildren(piece(own + 3));
    $('match').classList.toggle('watching', game.mode === 'watch');
    $('btn-quit').innerHTML = `<svg viewBox="0 0 24 24"><path d="${game.mode === 'online' ? 'M5 21V4M5 5c5-3 8 3 14 0v9c-6 3-9-3-14 0' : 'M18 6L6 18M6 6l12 12'}"/></svg>`;
    $('btn-quit').setAttribute('aria-label', game.mode === 'watch' ? 'Zuschauen beenden' : game.mode === 'ai' ? 'Zurück zum Menü' : 'Aufgeben');
    $('menu').classList.remove('on');
    $('bar').hidden = true;
    $('match').classList.add('on');
    document.body.classList.add('playing');
    clearTimeout(introTimer);
    $('intro').classList.remove('on');
    if (intro) {
      game.intro = true;
      const box = $('intro');
      box.innerHTML = chip(own);
      box.append(el('h2', '', `Du spielst ${SIDES[own]}`), el('p', '', `gegen ${game.names[1 - own].name}. ${own ? `${game.names[0].name} fängt an.` : 'Du fängst an.'}`));
      box.classList.add('on');
      const go = game, start = () => { clearTimeout(introTimer); box.classList.remove('on'); if (game !== go || !go.intro) return; go.intro = false; draw(); if (go.mode === 'ai') aiTurn(); };
      introTimer = setTimeout(start, game.mode === 'ai' ? 1300 : 2200);
      box.onclick = start;
    }
    draw();
  }
  function toMenu() {
    closeSheet();
    clearTimeout(introTimer);
    $('intro').classList.remove('on');
    game = null;
    paintNo++;
    $('match').classList.remove('on');
    $('bar').hidden = false;
    $('menu').classList.add('on');
    document.body.classList.remove('playing');
    drawMe();
    drawSeek();
  }
  $('btn-quit').onclick = () => {
    if (game.mode === 'watch') { Net.send('spectate.leave'); toMenu(); return; }
    if (game.over) { if (game.mode === 'online') Net.send('match.leave'); toMenu(); return; }
    if (game.mode === 'ai') { toMenu(); return; } // bleibt gespeichert
    ask('Aufgeben?', game.ranked && game.board.ply >= 8 ? 'Dein Gegner bekommt den Sieg und du keine Punkte.' : 'Die Partie ist dann vorbei. Sie zählt für keinen von euch.', 'Aufgeben', () => Net.send('match.resign', { matchId: game?.id }));
  };

  // ── Gegen die KI ────────────────────────────────────────────────────────────
  const ai = { worker: null, id: 0, done: null };
  function think(b, level) {
    return new Promise(done => {
      const id = ++ai.id, local = () => done(Logic.think(b, level, 250));
      try {
        ai.worker ??= new Worker('logic.js');
        ai.worker.onmessage = e => { if (e.data.id === id) done(e.data); };
        ai.worker.onerror = () => { ai.worker = null; local(); };
        ai.worker.postMessage({ id, board: b, level });
      } catch { ai.worker = null; local(); }
    });
  }
  const aiNames = (level, you) => { const me = { name: read('gamebox_session')?.account?.name || 'Du' }, foe = { name: LEVELS[level][0], note: 'KI' }; return you ? [foe, me] : [me, foe]; };
  const saveRun = () => { if (game.moves.length) write(KEYS.run, { level: game.level, you: game.you, moves: game.moves, undos: game.undos }); else localStorage.removeItem(KEYS.run); };
  const replay = moves => moves.reduce((b, [cell, mono]) => { if (!Logic.legal(b, cell, mono)) throw new Error('Zug passt nicht'); return Logic.play(b, cell, mono); }, Logic.fresh());

  function startAi(level, you, run) {
    let state = Logic.fresh();
    try { if (run) state = replay(run.moves); } catch { run = null; }
    if (!run) localStorage.removeItem(KEYS.run);
    enter({ mode: 'ai', level, you, board: state, moves: run?.moves || [], undos: run ? run.undos : UNDOS, names: aiNames(level, you) }, !run);
    if (run) aiTurn();
  }
  function afterAiMove() {
    if (Logic.done(game.board)) { endAi(); return; }
    saveRun();
    aiTurn();
  }
  async function aiTurn() {
    const g = game, b = g.board;
    if (g.over || g.intro || b.turn === g.you || Logic.done(b)) return;
    const [m] = await Promise.all([think(b, g.level), new Promise(r => setTimeout(r, calm() ? 350 : 750))]);
    if (game !== g || g.board !== b) return;
    g.board = Logic.play(b, m.cell, m.mono);
    g.moves.push([m.cell, m.mono ? 1 : 0]);
    draw(true);
    afterAiMove();
  }
  $('btn-undo').onclick = () => {
    if (!myTurn() || !game.undos) return;
    game.moves = game.moves.slice(0, -2);
    game.board = replay(game.moves);
    game.undos--;
    saveRun();
    draw();
    say(game.undos ? `Zurückgenommen, noch ${game.undos}-mal` : 'Zurückgenommen, das war der letzte');
  };
  async function endAi() {
    const g = game, b = g.board, out = Logic.outcome(Logic.winner(b), g.you), p = profile();
    const pts = p.totalScore >= Logic.AI_LIMIT ? { base: 0, territory: 0, surge: 0, mode: 0, total: 0 } : Logic.points(b, g.you, out, g.level);
    g.over = true;
    localStorage.removeItem(KEYS.run);
    const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
    write(KEYS.queue, [...(read(KEYS.queue) || []), { id, level: g.level, white: g.you === 1, moves: g.moves }].slice(-50));
    const key = { WIN: 'wins', DRAW: 'draws', LOSS: 'losses' }[out], score = p.totalScore + pts.total;
    setProfile({ ...p, totalScore: score, ...Logic.rank(score), [key]: p[key] + 1, matchesPlayed: p.matchesPlayed + 1 });
    draw();
    upload();
    setTimeout(() => {
      if (game !== g) return;
      showResult({ outcome: out, territory: [Logic.territory(b, 0), Logic.territory(b, 1)], points: pts, counted: true, player: profile(), tierBefore: Logic.rank(p.totalScore).rankTier }, box => {
        box.append(button('Nochmal, Farben getauscht', () => startAi(g.level, 1 - g.you), 'main'), button('Menü', toMenu));
      });
    }, calm() ? 300 : 1100);
  }

  // ── Online ──────────────────────────────────────────────────────────────────
  const fromServer = s => ({ cells: s.board, turn: COLOR[s.turn], ply: s.ply, charges: s.charges, surges: s.surges, maxFlip: s.maxFlip, last: s.last && { ...s.last, player: COLOR[s.last.player] } });
  function takeClock(s) { game.deadline = performance.now() + s.leftMs; game.turnMs = s.turnMs; }
  function begin(mode, m) {
    const same = game?.id === m.matchId, names = m.players.map(p => ({ name: p.name, note: Logic.rank(p.totalScore).rankName }));
    seeking = 0;
    drawSeek();
    if (same) { // nach einer Unterbrechung: einfach den Stand übernehmen
      game.board = fromServer(m.state);
      takeClock(m.state);
      game.awayUntil = 0;
      draw();
      return;
    }
    const fresh = mode === 'online' && m.state.ply === 0;
    enter({ mode, id: m.matchId, you: m.you ? COLOR[m.you] : null, ranked: m.ranked, names, board: fromServer(m.state), deadline: 0, turnMs: m.state.turnMs }, fresh);
    takeClock(m.state);
    draw();
    if (fresh) { sound.found(); buzz([30, 60, 30]); }
  }
  let resume = 0;
  function lost() {
    if (seeking) { seeking = -1; } // beim Wiederverbinden neu anstellen
    if (game && game.mode !== 'ai') draw();
  }
  const mineMatch = p => game && game.mode !== 'ai' && game.id === p.matchId;
  const on = {
    ready(p) {
      setProfile(p.player);
      upload();
      if (seeking) Net.send('queue.join');
      // Kommt gleich kein match.start, kennt der Server die Partie nicht mehr
      clearTimeout(resume);
      const g = game;
      if (!g || g.mode === 'ai' || g.over) return;
      if (g.mode === 'watch') { Net.send('spectate.join', { matchId: g.id }); return; }
      g.known = false;
      resume = setTimeout(() => { if (game === g && !g.known && !g.over) { toMenu(); toast('Die Partie ist inzwischen vorbei.'); } }, 2500);
    },
    replaced() {
      const box = sheet('Woanders geöffnet', { closable: false });
      box.append(el('p', '', 'Monolith läuft mit deinem Account gerade in einem anderen Fenster oder auf einem anderen Gerät.'), button('Hier weiterspielen', () => { closeSheet(); Net.need(); }, 'main'));
    },
    'queue.joined'() { if (seeking <= 0) seeking = Date.now(); drawSeek(); },
    'queue.left'() { seeking = 0; drawSeek(); },
    'room.created': p => showCode(p.code),
    'room.waiting'() { const r = $('room'); if (r) { const t = el('p', '', 'Code stimmt. Es geht los, sobald dein Freund wieder im Spiel ist.'); r.replaceChildren(t); } },
    'room.closed'() { if ($('room')) closeSheet(); toast('Der Code gilt nicht mehr.'); },
    'match.start'(m) { begin('online', m); game.known = true; },
    'spectate.joined': m => begin('watch', m),
    'live.list': p => showLive(p.matches),
    'match.state'(s) {
      if (!mineMatch(s) || game.over) return;
      const next = fromServer(s), news = next.ply === game.board.ply + 1;
      // Den eigenen Zug gibt es hier schon: nur neu zeichnen, wenn der Server etwas anderes sagt
      const same = next.ply === game.board.ply && String(next.cells) === String(game.board.cells);
      game.board = next;
      takeClock(s);
      if (same) drawSides(); else draw(news);
    },
    'match.opponent'(p) { if (mineMatch(p) && !game.over) { game.awayUntil = p.leftMs === null ? 0 : performance.now() + p.leftMs; say(); } },
    'match.spectators'(p) { if (mineMatch(p) && game.mode === 'online' && p.count > (game.eyes || 0)) toast(many(p.count, 'Person schaut zu', 'Leute schauen zu')); if (mineMatch(p)) game.eyes = p.count; },
    'match.end'(e) {
      if (!mineMatch(e) || game.over) return;
      const g = game;
      Object.assign(g, { over: true, awayUntil: 0, intro: false });
      clearTimeout(introTimer);
      $('intro').classList.remove('on');
      if (e.player) setProfile(e.player);
      drawSides();
      $('board').classList.remove('mine');
      say();
      setTimeout(() => {
        if (game !== g) return;
        if (g.mode === 'watch') {
          const box = sheet(e.winner ? `${g.names[COLOR[e.winner]].name} gewinnt` : 'Unentschieden', { closable: false, cls: 'result' });
          box.append(landScore(e.territory), button('Menü', () => { Net.send('spectate.leave'); toMenu(); }, 'main'));
          return;
        }
        showResult(e, box => {
          const again = button('Revanche', () => { if (g.rematch !== 'GONE') Net.send('match.rematch', { matchId: g.id }); });
          again.id = 'btn-again';
          if (g.ranked) box.append(button('Nächster Gegner', () => { toMenu(); seek(); }, 'main'));
          else again.classList.add('main');
          box.append(again, button('Menü', () => { Net.send('match.leave'); toMenu(); }));
          drawRematch();
        });
      }, e.reason === 'FULL' && !calm() ? 1100 : 250);
    },
    'match.rematch'(p) { if (mineMatch(p)) { game.rematch = p.status; drawRematch(); if (p.status === 'OFFERED') sound.found(); } },
    error: p => toast(p.message)
  };
  function drawRematch() {
    const b = $('btn-again');
    if (!b || !game?.rematch) return;
    b.textContent = { ASKED: 'Warte auf Antwort …', OFFERED: 'Revanche annehmen', GONE: 'Gegner ist weg' }[game.rematch];
    b.disabled = game.rematch !== 'OFFERED';
  }

  // ── Ergebnis ────────────────────────────────────────────────────────────────
  function landScore([black, white]) {
    const n = el('div', 'score');
    n.innerHTML = `${chip(0)}<span>${black}</span><small>zu</small><span>${white}</span>${chip(1)}`;
    n.setAttribute('aria-label', `Schwarz ${black}, Weiß ${white}`);
    return n;
  }
  const WHY = {
    RESIGN: { WIN: 'Dein Gegner hat aufgegeben.', LOSS: 'Du hast aufgegeben.' }, TIMEOUT: { WIN: 'Dein Gegner hat nicht mehr gezogen.', LOSS: 'Deine Zeit war dreimal hintereinander um.' },
    DISCONNECT: { WIN: 'Dein Gegner war zu lange weg.', LOSS: 'Du warst zu lange weg.' }, ABORTED: { DRAW: 'Beide waren weg. Die Partie zählt nicht.' }
  };
  function showResult(e, actions) {
    sound.end(e.outcome);
    const aborted = e.reason === 'ABORTED', box = sheet(aborted ? 'Abgebrochen' : { WIN: 'Gewonnen!', DRAW: 'Unentschieden', LOSS: 'Verloren' }[e.outcome], { closable: false, cls: 'result' });
    const why = WHY[e.reason]?.[e.outcome];
    if (why) box.append(el('p', '', why));
    box.append(landScore(e.territory));
    if (e.counted && e.points.total) {
      const sum = el('div', 'sum'), line = (name, value) => { if (!value) return; const d = el('div'); d.append(el('span', '', name), el('span', '', `+${value}`)); sum.append(d); };
      line({ WIN: 'Sieg', DRAW: 'Unentschieden', LOSS: 'Mitgespielt' }[e.outcome], e.points.base);
      line('Gebiet', e.points.territory);
      line('Starke Züge', e.points.surge);
      line(e.reason ? 'Online' : 'Schwierigkeit', e.points.mode);
      line('Punkte', e.points.total);
      box.append(sum);
    } else if (e.ranked === false) box.append(el('p', '', 'Freundschaftsspiele geben keine Punkte.'));
    else if (!e.counted && !aborted) box.append(el('p', '', 'Zu kurz gespielt, deshalb zählt die Partie nicht.'));
    else if (!e.reason) box.append(el('p', '', 'Ab CIPHER gibt es Punkte nur noch online.'));
    if (e.counted && e.player) {
      const r = progress(e.player.totalScore), me = el('div', 'me'), row = el('div', 'me-row');
      row.innerHTML = tier(r.rankTier);
      row.append(el('span', '', r.rankName), el('span', '', r.nextRankScore ? `${num(e.player.totalScore)} / ${num(r.nextRankScore)}` : num(e.player.totalScore)));
      me.append(row, track(r));
      if (r.rankTier > e.tierBefore) box.append(el('p', 'up', `Aufgestiegen: Du bist jetzt ${r.rankName}!`));
      box.append(me);
    }
    actions(box);
  }

  // ── Los ─────────────────────────────────────────────────────────────────────
  $('btn-online').onclick = seek;
  $('btn-stop').onclick = stopSeek;
  $('btn-friend').onclick = openFriend;
  $('btn-ai').onclick = openLevels;
  $('btn-resume').onclick = () => { const run = read(KEYS.run); if (run) startAi(run.level, run.you, run); };
  $('btn-ranks').onclick = openRanks;
  $('btn-live').onclick = openLive;
  $('btn-rules').onclick = openRules;
  $('btn-settings').onclick = openSettings;
  addEventListener('contextmenu', e => { if (e.target.closest('.board')) e.preventDefault(); });
  drawMe();
  Net.draw();
  Net.connect();
  if (!settings.seen) openRules();
})();
