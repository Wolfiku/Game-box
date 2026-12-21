// Easy Chess: Oberfläche, Bot-Partien und Online-Partien.
// Online entscheidet immer der Server. Das Brett hier zieht nur schon vor, damit es sich sofort anfühlt.
(() => {
  const { ChessGame, chooseBotMove, analyzeMove, getRankInfo, isWhitePiece, pieceColor, algToSq, sqToAlg } = window.EasyChessEngine;

  const API = ['localhost', '127.0.0.1'].includes(location.hostname) ? 'http://127.0.0.1:8787' : 'https://backend-5.scoodol.app';
  const COLORS = ['#5aa9ff', '#b79bff', '#8fe0a0', '#ffb35a', '#ff7d7d', '#ffd84d', '#6fe0d8', '#f5a3d0'];
  const LEVELS = { easy: 'Leicht', medium: 'Mittel', hard: 'Schwer', master: 'Meister' };
  const REASONS = {
    checkmate: 'Schachmatt', resign: 'durch Aufgabe', timeout: 'Zeit abgelaufen', abandoned: 'Gegner war zu lange weg', aborted: 'Die Partie hat nie richtig begonnen und zählt nicht.',
    draw_agreement: 'beide waren einverstanden', stalemate: 'Patt', insufficient_material: 'zu wenig Figuren zum Mattsetzen',
    threefold: 'dreimal dieselbe Stellung', fifty_move: '50 Züge ohne Schlagen und Bauernzug'
  };

  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
  const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));
  const calm = () => read('gamebox_settings')?.calm || matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ── Figuren ───────────────────────────────────────────────────────────────
  function pieceSVG(piece) {
    const white = isWhitePiece(piece);
    const fill = white ? '#ffffff' : '#262421';
    const stroke = white ? '#262421' : '#11100e';
    const detail = white ? '#262421' : '#e6e3dc';
    const t = piece.toLowerCase();

    let inner = '';
    if (t === 'p') {
      inner = `<path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" fill="${fill}" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round"/>`;
    } else if (t === 'r') {
      inner = `
        <g fill="${fill}" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5"/>
          <path d="M34 14l-3 3H14l-3-3"/>
          <path d="M31 17v12.5H14V17"/>
          <path d="M31 29.5l1.5 2.5h-20l1.5-2.5"/>
          <path d="M11 14h23" fill="none"/>
        </g>`;
    } else if (t === 'n') {
      inner = `
        <g fill="${fill}" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M 22,10 C 32.5,11 38.5,18 38,39 L 15,39 C 15,30 25,32.5 23,18"/>
          <path d="M 24,18 C 24.38,20.91 18.45,25.37 16,27 C 13,29 13.18,31.34 11,31 C 9.958,30.06 12.41,27.96 11,28 C 10,28 11.19,29.23 10,30 C 9,30 5.997,31 6,26 C 6,24 12,14 12,14 C 12,14 13.89,12.1 14,10.5 C 13.27,9.506 13.5,8.5 13.5,7.5 C 14.5,6.5 16.5,10 16.5,10 L 18.5,10 C 18.5,10 19.28,8.008 21,7 C 22,7 22,10 22,10"/>
          <circle cx="15" cy="15.5" r="1.2" fill="${detail}" stroke="none"/>
          <path d="M 9,39 L 36,39 L 36,36 L 9,36 Z"/>
        </g>`;
    } else if (t === 'b') {
      inner = `
        <g fill="${fill}" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z"/>
          <path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/>
          <circle cx="22.5" cy="8" r="2.5"/>
          <path d="M17.5 26h10M15 30h15M22.5 15.5v5M20 18h5" fill="none" stroke="${detail}" stroke-width="1.5"/>
        </g>`;
    } else if (t === 'q') {
      inner = `
        <g fill="${fill}" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="6" cy="12" r="2.5"/>
          <circle cx="14" cy="9" r="2.5"/>
          <circle cx="22.5" cy="8" r="2.5"/>
          <circle cx="31" cy="9" r="2.5"/>
          <circle cx="39" cy="12" r="2.5"/>
          <path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z"/>
          <path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z"/>
          <path d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0" fill="none" stroke="${detail}" stroke-width="1.4"/>
        </g>`;
    } else if (t === 'k') {
      inner = `
        <g fill="${fill}" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M22.5 11.63V6M20 8h5" fill="none" stroke="${stroke}" stroke-width="2"/>
          <path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5"/>
          <path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z"/>
          <path d="M11.5 30c5.5-3 15.5-3 21 0M11.5 33.5c5.5-3 15.5-3 21 0M11.5 37c5.5-3 15.5-3 21 0" fill="none" stroke="${detail}" stroke-width="1.4"/>
        </g>`;
    }
    return `<svg viewBox="0 0 45 45" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${inner}</svg>`;
  }

  // ── Ton ───────────────────────────────────────────────────────────────────
  let audio = null;
  function tone(freq, dur, delay = 0) {
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      const osc = audio.createOscillator(), gain = audio.createGain(), at = audio.currentTime + delay;
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.09, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + dur);
      osc.connect(gain).connect(audio.destination);
      osc.start(at);
      osc.stop(at + dur);
    } catch {}
  }
  const moveSound = rec => game.inCheck() ? tone(520, .16) : tone(rec.captured ? 230 : 330, .08);

  // ── Server ────────────────────────────────────────────────────────────────
  const session = () => { const s = read('gamebox_session'); return s?.token ? s : null; };
  async function api(path, body, { timeout = 10000, signal, keepalive } = {}) {
    const abort = new AbortController(), timer = setTimeout(() => abort.abort(), timeout);
    signal?.addEventListener('abort', () => abort.abort());
    let res;
    try {
      res = await fetch(API + path, {
        method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), signal: abort.signal, keepalive,
        headers: { ...(body && { 'Content-Type': 'application/json' }), ...(session() && { Authorization: `Bearer ${session().token}` }) }
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw Object.assign(new Error(json.error || 'Auf dem Server ist etwas schiefgelaufen.'), { status: res.status });
      return json;
    } catch (e) {
      throw e.status ? e : new Error('Keine Verbindung zum Server.');
    } finally { clearTimeout(timer); }
  }

  let toastTimer;
  function toast(text) {
    $('toast').textContent = text;
    $('toast').hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { $('toast').hidden = true; }, 3000);
  }

  // ── Gespeichertes ─────────────────────────────────────────────────────────
  // SAVE wandert mit dem Account: laufende Bot-Partie, ungemeldetes Ergebnis, letztes Profil
  const SAVE = 'easychess_v1', PREFS = 'easychess_prefs';
  const save = patch => write(SAVE, { ...read(SAVE), ...patch });
  const prefs = { tab: 'bot', diff: 'medium', side: 'white', online: 'ranked', ...read(PREFS) };

  let profile = session() ? read(SAVE)?.profile || null : null;
  let active = null; // laufende Online-Partie laut Server
  const setProfile = p => { profile = p; save({ profile: p }); };

  function pick(id, key, onChange) {
    const show = () => {
      $(id).querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.value === prefs[key]));
      onChange?.();
    };
    $(id).addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      prefs[key] = b.dataset.value;
      write(PREFS, prefs);
      show();
    });
    show();
  }

  // ── Menü ──────────────────────────────────────────────────────────────────
  function paintAvatar(node, name, avatar) {
    node.textContent = [...name][0].toUpperCase();
    node.style.background = COLORS[(avatar || 0) % COLORS.length];
  }
  const crownsText = n => `${n} ${Math.abs(n) === 1 ? 'Krone' : 'Kronen'}`;

  function rankStep(crowns) {
    const label = getRankInfo(crowns).rankLabel;
    let from = crowns, to = crowns;
    while (from > -10 && from !== 0 && getRankInfo(from - 1).rankLabel === label) from--; // ab 0 zählt der Balken von 0
    while (to < 350 && getRankInfo(to).rankLabel === label) to++;
    return { label, from, to, next: to > crowns ? getRankInfo(to).rankLabel : null };
  }

  function paintMenu() {
    const acct = session()?.account, name = profile?.name || acct?.name || 'Gast', crowns = profile?.crowns || 0;
    paintAvatar($('me-avatar'), name, profile?.avatar ?? acct?.avatar ?? 2);
    $('me-name').textContent = name;
    $('me-record').textContent = !acct ? 'Melde dich in der Game-Box an, um Kronen zu sammeln.'
      : profile ? `${profile.wins} gewonnen, ${profile.draws} remis, ${profile.losses} verloren` : '';
    $('me-crowns').textContent = crowns;
    const step = rankStep(crowns);
    $('me-rank').textContent = step.label;
    $('me-next').textContent = step.next ? `noch ${crownsText(step.to - crowns)} bis ${step.next}` : 'Höchster Rang';
    $('me-fill').style.width = step.next ? `${(crowns - step.from) / (step.to - step.from) * 100}%` : '100%';

    $('bot-note').textContent = !acct ? 'Ohne Account zählt die Partie nicht.'
      : crowns >= 100 ? 'Ab 100 Kronen geht es nur noch online um Kronen.' : 'Sieg bringt 1 Krone, Niederlage kostet 1 Krone.';
    $('online-note').textContent = !acct ? 'Online spielst du mit einem Account.'
      : prefs.online === 'ranked' ? '10 Minuten pro Spieler, 5 Sekunden mehr pro Zug. Gegen stärkere Gegner gewinnst du mehr.' : '10 Minuten pro Spieler, 5 Sekunden mehr pro Zug. Deine Kronen bleiben, wie sie sind.';

    const bot = read(SAVE)?.game;
    $('resume').hidden = !active && !bot;
    if (active) $('resume-info').textContent = `Deine Online-Partie läuft noch, ${active.move_count} Züge`;
    else if (bot) $('resume-info').textContent = `Bot ${LEVELS[bot.diff]}, ${bot.moves.length} Züge`;
  }

  async function refresh() {
    if (!session()) { profile = active = null; paintMenu(); return; }
    try {
      await reportPending();
      const r = await api('/api/chess/profile');
      setProfile(r.profile);
      active = r.active || null;
    } catch {} // ohne Netz bleibt das zuletzt Gesehene stehen
    paintMenu();
  }

  function showMenu() {
    if (review) { game = review.full; review = null; }
    stopOnline();
    stopBot();
    $('dlg-end').close();
    $('game').hidden = true;
    $('menu').hidden = false;
    paintMenu();
    refresh();
  }

  // ── Brett ─────────────────────────────────────────────────────────────────
  let game = new ChessGame();
  let mode = 'bot', myColor = 'w', flipped = false, over = false, result = null;
  let selected = -1, targets = new Map(), cursor = 52;
  const board = $('board'), ghost = $('ghost');
  let squares = [];

  function buildBoard() {
    board.replaceChildren();
    squares = [];
    for (let i = 0; i < 64; i++) {
      const sq = flipped ? 63 - i : i, node = el('div');
      if (i % 8 === 0) node.append(el('i', 'rank', 8 - (sq >> 3)));
      if (i > 55) node.append(el('i', 'file', 'abcdefgh'[sq & 7]));
      squares[sq] = { node, dark: ((sq >> 3) + sq) & 1, piece: null, art: null };
      board.append(node);
    }
  }

  function paintBoard() {
    const last = game.history.at(-1), king = game.inCheck() ? game.findKing(game.turn) : -1;
    const shown = view(), planned = new Set(plans.flatMap(p => [p.from, p.to]));
    squares.forEach((s, sq) => {
      const p = shown[sq];
      s.node.className = 'sq' + (s.dark ? ' dark' : '') + (last && (sq === last.from || sq === last.to) ? ' last' : '') + (sq === king ? ' check' : '')
        + (planned.has(sq) ? ' plan' : '') + (sq === selected ? ' sel' : '') + (targets.has(sq) ? p ? ' to full' : ' to' : '') + (sq === cursor ? ' cursor' : '');
      if (s.piece === p) return; // nur anfassen, was sich geändert hat
      s.art?.remove();
      s.art = null;
      if (p) {
        s.art = el('div', 'piece');
        s.art.innerHTML = pieceSVG(p);
        s.node.append(s.art);
      }
      s.piece = p;
    });
  }

  function slide(rec) {
    if (calm()) return;
    const move = (from, to) => {
      const dir = flipped ? -1 : 1, size = board.clientWidth / 8, node = squares[to].node;
      node.style.zIndex = 3;
      squares[to].art?.animate([{ transform: `translate(${((from & 7) - (to & 7)) * size * dir}px, ${((from >> 3) - (to >> 3)) * size * dir}px)` }, { transform: 'none' }],
        { duration: 170, easing: 'ease-out' }).finished.finally(() => { node.style.zIndex = ''; }).catch(() => {});
    };
    move(rec.from, rec.to);
    if (rec.isCastle) rec.to > rec.from ? move(rec.to + 1, rec.to - 1) : move(rec.to - 2, rec.to + 1);
  }

  const myTurn = () => !over && game.turn === myColor && !sending;
  function select(sq) {
    selected = sq;
    targets = new Map(sq < 0 ? [] : planning() ? planTargets(sq) : game.legalMoves(sq).map(m => [m.to, m]));
    paintBoard();
  }

  // ── Züge planen ───────────────────────────────────────────────────────────
  // Während der Gegner überlegt, kann man schon Züge festlegen. Sie laufen der Reihe nach ab, sobald man dran ist.
  // Geht einer nicht mehr (der Gegner hat etwas verändert), fällt der ganze Plan weg.
  let plans = [];
  const MAX_PLANS = 8;
  const planning = () => !over && !review && game.turn !== myColor
    && (mode === 'bot' || (mode === 'online' && !spectating && room?.status === 'playing'));

  // Das Brett, wie es nach den geplanten Zügen aussähe. Was der Gegner zieht, weiß man ja noch nicht
  function planBoard() {
    const fen = game.toFEN().split(' ');
    fen[1] = myColor;
    fen[3] = '-';
    const g = new ChessGame(fen.join(' '));
    for (const p of plans) {
      const piece = g.board[p.from];
      g.board[p.to] = p.promo ? (myColor === 'w' ? p.promo.toUpperCase() : p.promo) : piece;
      g.board[p.from] = null;
      if (piece?.toLowerCase() === 'k' && Math.abs(p.to - p.from) === 2) { // Rochade: der Turm geht mit
        const [rf, rt] = p.to > p.from ? [p.from + 3, p.from + 1] : [p.from - 4, p.from - 1];
        g.board[rt] = g.board[rf];
        g.board[rf] = null;
      }
      if (piece?.toLowerCase() === 'k') Object.assign(g.castling, myColor === 'w' ? { K: false, Q: false } : { k: false, q: false });
    }
    return g;
  }
  const view = () => plans.length && game.turn !== myColor && !review ? planBoard().board : game.board;

  function planTargets(sq) {
    const g = planBoard(), piece = g.board[sq];
    if (pieceColor(piece) !== myColor) return [];
    const list = g._pseudoMoves().filter(m => m.from === sq && (!m.promo || m.promo === 'q')); // umgewandelt wird geplant immer in eine Dame
    if (piece.toLowerCase() === 'p') { // Schräg schlagen geht auch, falls der Gegner bis dahin dort hinzieht
      const r = (sq >> 3) + (myColor === 'w' ? -1 : 1);
      for (const dc of [-1, 1]) {
        const c = (sq & 7) + dc, to = r * 8 + c;
        if (c < 0 || c > 7 || r < 0 || r > 7 || list.some(m => m.to === to) || pieceColor(g.board[to]) === myColor) continue;
        list.push({ from: sq, to, promo: r === 0 || r === 7 ? 'q' : undefined });
      }
    }
    return list.map(m => [m.to, { ...m, uci: sqToAlg(m.from) + sqToAlg(m.to) + (m.promo || '') }]);
  }

  function addPlan(from, to) {
    const m = targets.get(to);
    if (!m || plans.length >= MAX_PLANS) { if (m) toast(`Mehr als ${MAX_PLANS} Züge kannst du nicht planen.`); select(-1); return; }
    plans.push({ from, to, promo: m.promo });
    tone(600, .05);
    select(-1);
    paintStatus();
  }

  function clearPlans(note) {
    if (!plans.length) return;
    plans = [];
    if (note) toast(note);
    select(-1);
    paintStatus();
  }

  // Sobald man dran ist: den nächsten geplanten Zug ziehen, wenn er noch erlaubt ist
  function runPlan() {
    if (!plans.length || !myTurn() || review) return;
    const p = plans.shift(), ok = game.legalMoves(p.from).find(m => m.to === p.to && (!m.promo || m.promo === (p.promo || 'q')));
    if (!ok) { plans = []; toast('Dein geplanter Zug geht nicht mehr. Der Plan ist gelöscht.'); select(-1); paintStatus(); return; }
    select(p.from);
    userMove(p.from, p.to, true, ok.promo);
  }
  const soonPlan = () => { if (plans.length) setTimeout(runPlan, 120); };

  function paintAll() {
    paintBoard();
    paintBars();
    paintMoves();
    paintStatus();
    paintReview();
  }

  function players() {
    const me = { name: profile?.name || session()?.account?.name || 'Du', sub: profile?.rank_label || '', avatar: profile?.avatar ?? 2 };
    if (mode === 'online') {
      const of = p => ({ name: p?.name || 'Gelöscht', sub: p?.rank_label || '', avatar: p?.avatar || 0 });
      return { w: of(room.white), b: of(room.black) };
    }
    const bot = { name: 'Bot', sub: LEVELS[botDiff], avatar: 0 };
    return myColor === 'w' ? { w: me, b: bot } : { w: bot, b: me };
  }

  function paintBars() {
    const who = players(), cap = game.getCapturedAndMaterial();
    for (const [id, color] of [['bar-top', flipped ? 'w' : 'b'], ['bar-bottom', flipped ? 'b' : 'w']]) {
      const bar = $(id), p = who[color], lead = color === 'w' ? cap.whiteAdv : cap.blackAdv;
      paintAvatar(bar.querySelector('.avatar'), p.name, p.avatar);
      bar.querySelector('strong').textContent = p.name;
      bar.querySelector('.bar-name span').textContent = p.sub;
      const taken = bar.querySelector('.taken');
      taken.innerHTML = (color === 'w' ? cap.capturedByWhite : cap.capturedByBlack).map(pieceSVG).join('');
      if (lead > 0) taken.append(el('b', '', `+${lead}`));
      bar.classList.toggle('turn', !over && game.turn === color);
      bar.dataset.color = color;
    }
    paintClocks();
  }

  function paintMoves() {
    const list = $('moves'), sans = review ? review.sans : game.history.map(m => m.san), now = game.history.length - 1;
    list.replaceChildren();
    list.classList.toggle('reviewing', !!review);
    sans.forEach((san, i) => {
      if (i % 2 === 0) list.append(el('span', '', `${i / 2 + 1}.`));
      const b = el('b', i === now ? 'now' : '', de(san)), p = review?.plies[i];
      if (review) {
        b.dataset.ply = i + 1;
        if (p) b.append(el('i', `k-${p.kind}`, KINDS[p.kind].mark));
      }
      list.append(b);
    });
    const cur = list.querySelector('.now');
    if (!review) list.scrollTo(list.scrollWidth, list.scrollHeight);
    else if (cur) list.scrollTo(cur.offsetLeft - list.clientWidth / 2, cur.offsetTop - list.clientHeight / 2);
    else list.scrollTo(0, 0);
  }

  function paintStatus() {
    const mine = game.turn === myColor;
    if (over) plans = [];
    const planned = plans.length ? ` ${plans.length === 1 ? 'Ein Zug' : `${plans.length} Züge`} geplant.` : '';
    $('status').textContent = review ? reviewText()
      : planned && !over ? (game.inCheck() ? 'Schach! ' : '') + (mode === 'bot' ? 'Der Bot überlegt.' : 'Dein Gegner ist am Zug.') + planned
      : !over && !mine && !spectating && mode === 'online' && !lost && !away && game.history.length < 3 ? 'Dein Gegner ist am Zug. Du kannst schon Züge planen.'
      : over ? result
      : mode === 'online' && lost ? 'Verbindung weg. Ich versuche es weiter …'
      : spectating ? (game.inCheck() ? 'Schach! ' : '') + `${players()[game.turn].name} ist am Zug.`
      : mode === 'online' && away ? 'Dein Gegner ist gerade weg. Nach einer Minute gewinnst du.'
      : (game.inCheck() ? 'Schach! ' : '') + (mine ? 'Du bist am Zug.' : mode === 'bot' ? 'Der Bot überlegt.' : 'Dein Gegner ist am Zug.');
    const online = mode === 'online', playing = online && !spectating;
    $('spec-tag').hidden = !spectating || !!review;
    $('watchers').hidden = !online || !watchers || !!review;
    $('watchers').querySelector('b').textContent = watchers;
    $('act-draw').hidden = over || !playing;
    $('act-code').hidden = over || !playing;
    $('act-resign').hidden = over || spectating;
    $('act-review').hidden = !over || !!review || !game.history.length;
    $('end-review').hidden = !!review || !game.history.length;
    $('act-again').hidden = !over || spectating || !!review || past;
    $('act-menu').hidden = playing && !over || !!review;
    for (const id of ['act-first', 'act-prev', 'act-next', 'act-done']) $(id).hidden = !review;
    if (review) {
      $('act-first').disabled = $('act-prev').disabled = review.at === 0;
      $('act-next').disabled = review.at === review.moves.length;
    }
    $('offer').hidden = over || !playing || !room.draw_offer_by || room.draw_offer_by === myId();
    paintWatch();
  }

  function playMove(uci, animate = true) {
    const rec = game.makeMove(uci);
    if (!rec) return null;
    selected = -1;
    targets.clear();
    moveSound(rec);
    paintAll();
    if (animate) slide(rec);
    return rec;
  }

  // Zug des Spielers
  function userMove(from, to, animate, promo) {
    if (planning()) { addPlan(from, to); return; }
    const uci = targets.get(to)?.uci;
    if (!uci) return;
    if (uci.length === 5 && !promo) { askPromotion(from, to, animate); return; }
    const count = game.history.length;
    const move = uci.slice(0, 4) + (promo || '');
    if (!playMove(move, animate)) return;
    if (mode === 'online') sendMove(move, count);
    else afterBotMove();
  }

  function askPromotion(from, to, animate) {
    $('promo-list').replaceChildren(...[['q', 'Dame'], ['r', 'Turm'], ['b', 'Läufer'], ['n', 'Springer']].map(([p, name]) => {
      const b = el('button');
      b.type = 'button';
      b.setAttribute('aria-label', name);
      b.innerHTML = pieceSVG(myColor === 'w' ? p.toUpperCase() : p);
      b.onclick = () => { $('dlg-promo').close(); if (myTurn()) { select(from); userMove(from, to, animate, p); } };
      return b;
    }));
    $('dlg-promo').showModal();
  }

  // Antippen und Ziehen
  let drag = null;
  function squareAt(x, y) {
    const r = board.getBoundingClientRect(), c = Math.floor((x - r.left) / r.width * 8), row = Math.floor((y - r.top) / r.height * 8);
    if (c < 0 || c > 7 || row < 0 || row > 7) return -1;
    return flipped ? 63 - (row * 8 + c) : row * 8 + c;
  }
  board.addEventListener('pointerdown', e => {
    if (e.button || drag || !(myTurn() || planning())) return;
    const sq = squareAt(e.clientX, e.clientY);
    cursor = sq;
    if (targets.has(sq)) { userMove(selected, sq, true); return; }
    if (pieceColor(view()[sq]) !== myColor) {
      // Daneben getippt, ohne etwas gewählt zu haben: geplante Züge löschen
      if (selected < 0 && planning()) clearPlans(plans.length ? 'Geplante Züge gelöscht.' : '');
      select(-1);
      return;
    }
    drag = { id: e.pointerId, from: sq, x: e.clientX, y: e.clientY, again: sq === selected, touch: e.pointerType === 'touch', moved: false, over: -1 };
    board.setPointerCapture(e.pointerId);
    select(sq);
  });
  board.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < (drag.touch ? 10 : 5)) return;
      drag.moved = true;
      ghost.innerHTML = pieceSVG(view()[drag.from]);
      ghost.style.width = ghost.style.height = `${board.clientWidth / 8 * (drag.touch ? 1.5 : 1.1)}px`;
      ghost.hidden = false;
      squares[drag.from].node.classList.add('lifted');
    }
    // Am Touchscreen sitzt die Figur über dem Finger, sonst sieht man sie nicht
    ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, ${drag.touch ? '-85%' : '-50%'})`;
    const sq = squareAt(e.clientX, e.clientY);
    if (sq === drag.over) return;
    squares[drag.over]?.node.classList.remove('over');
    if (targets.has(sq)) squares[sq].node.classList.add('over');
    drag.over = sq;
  });
  function drop(e, cancelled) {
    if (!drag || e.pointerId !== drag.id) return;
    const { from, moved, again } = drag;
    drag = null;
    ghost.hidden = true;
    const to = squareAt(e.clientX, e.clientY);
    if (moved && !cancelled && (myTurn() || planning()) && targets.has(to)) userMove(from, to, false);
    else if (!moved && again) select(-1); // zweites Antippen wählt ab
    else paintBoard();
  }
  board.addEventListener('contextmenu', e => { if (plans.length) { e.preventDefault(); clearPlans('Geplante Züge gelöscht.'); } });
  board.addEventListener('pointerup', e => drop(e));
  board.addEventListener('pointercancel', e => drop(e, true));

  // Tastatur und Fernbedienung
  board.addEventListener('keydown', e => {
    if (review) return; // Pfeiltasten blättern in der Analyse
    const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    if (d) {
      const dir = flipped ? -1 : 1, r = (cursor >> 3) + d[0] * dir, c = (cursor & 7) + d[1] * dir;
      if (r < 0 || r > 7 || c < 0 || c > 7) return; // am Rand darf der Fokus weiter zu den Knöpfen
      cursor = r * 8 + c;
      paintBoard();
    } else if (e.key === 'Enter' || e.key === ' ') {
      if (myTurn() || planning()) targets.has(cursor) ? userMove(selected, cursor, true) : select(cursor !== selected && pieceColor(view()[cursor]) === myColor ? cursor : -1);
    } else if (e.key === 'Escape' && plans.length) {
      clearPlans('Geplante Züge gelöscht.');
    } else return;
    e.preventDefault();
    e.stopPropagation();
  });

  function openGame(nextMode, color, moves) {
    review = null;
    plans = [];
    past = false;
    mode = nextMode;
    myColor = color;
    flipped = color === 'b';
    over = false;
    result = null;
    cursor = flipped ? 12 : 52;
    selected = -1;
    targets.clear();
    game = new ChessGame();
    moves.forEach(m => game.makeMove(m));
    document.querySelectorAll('.bar time').forEach(t => { t.hidden = mode !== 'online'; });
    document.querySelectorAll('dialog[open]').forEach(d => d.close());
    $('menu').hidden = true;
    $('game').hidden = false;
    buildBoard();
    paintAll();
  }

  function finish(outcome, reason, crowns) {
    const aborted = reason === 'aborted';
    const title = aborted ? 'Abgebrochen' : { win: 'Gewonnen!', loss: 'Verloren', draw: 'Remis' }[outcome];
    result = aborted ? title : `${title.replace('!', '')}: ${REASONS[reason] || ''}`;
    if (reason === 'abandoned' && outcome === 'loss') result = 'Verloren: Du warst zu lange weg';
    over = true;
    select(-1);
    paintAll();
    tone(440, .14);
    tone(outcome === 'win' ? 660 : outcome === 'loss' ? 330 : 440, .24, .13);
    $('end-title').textContent = title;
    $('end-reason').textContent = aborted ? REASONS.aborted : result.split(': ')[1];
    $('end-crowns').textContent = crowns.delta > 0 ? `+${crownsText(crowns.delta)}` : crowns.delta < 0 ? crownsText(crowns.delta) : '';
    $('end-rank').textContent = crowns.note || (profile ? `${profile.rank_label}, ${crownsText(profile.crowns)}` : '');
    $('end-again').textContent = mode === 'bot' ? 'Nochmal' : 'Neuer Gegner';
    $('end-again').hidden = false;
    // kurz Zeit, den letzten Zug zu sehen
    setTimeout(() => { if (over && !$('game').hidden && !$('dlg-end').open) $('dlg-end').showModal(); }, 700);
  }

  // ── Bot ───────────────────────────────────────────────────────────────────
  let botDiff = 'medium', botJob = 0, worker = null, counted = null;
  try {
    worker = new Worker('chess-engine.js'); // rechnet nebenher, das Brett bleibt flüssig
    worker.onerror = () => { worker = null; if (mode === 'bot' && !over && game.turn !== myColor) botThink(); };
  } catch {}

  const stopBot = () => { botJob++; };
  const askBot = fen => worker
    ? new Promise(done => { worker.onmessage = e => { if (e.data.fen === fen) done(e.data.uci); }; worker.postMessage({ fen, diff: botDiff }); })
    : sleep(50).then(() => chooseBotMove(new ChessGame(fen), botDiff)?.uci);

  async function botThink() {
    const job = ++botJob;
    const [uci] = await Promise.all([askBot(game.toFEN()), sleep(500)]);
    if (job !== botJob || over || !uci) return;
    if (playMove(uci)) { afterBotMove(); soonPlan(); }
  }

  const keepBotGame = () => save({ game: { moves: game.history.map(m => m.uci), diff: botDiff, color: myColor, counted: counted === true } });

  function afterBotMove() {
    const st = game.getStatus();
    if (st.over) { endBot(st.result, st.reason); return; }
    keepBotGame();
    if (game.turn !== myColor) botThink();
  }

  function startBot() {
    stopOnline();
    stopBot();
    botDiff = prefs.diff;
    const color = prefs.side === 'random' ? (Math.random() < .5 ? 'w' : 'b') : prefs.side === 'white' ? 'w' : 'b';
    // Der Server muss wissen, dass eine Partie läuft, sonst zählt sie nicht
    const asking = counted = !session() ? false : (async () => {
      await reportPending();
      await api('/api/chess/bot-start', { white: color === 'w' });
      return true;
    })().catch(() => false).then(ok => {
      if (counted === asking) { counted = ok; if (!over && mode === 'bot' && read(SAVE)?.game) keepBotGame(); }
      return ok;
    });
    openGame('bot', color, []);
    keepBotGame();
    if (color === 'b') botThink();
  }

  function resumeBot() {
    const g = read(SAVE)?.game;
    if (!g) return;
    botDiff = g.diff;
    counted = g.counted;
    openGame('bot', g.color, g.moves);
    if (game.turn !== myColor) botThink();
  }

  // Ergebnis melden, das beim letzten Mal nicht durchkam
  async function reportPending() {
    const p = read(SAVE)?.pending;
    if (!p) return null;
    try {
      const r = await api('/api/chess/bot-result', p);
      save({ pending: null });
      setProfile(r.profile);
      return r;
    } catch (e) {
      if (e.status && e.status < 500) save({ pending: null });
      throw e;
    }
  }

  async function endBot(res, reason) {
    stopBot();
    over = true;
    paintStatus();
    const outcome = res === 'draw' ? 'draw' : (res === 'white') === (myColor === 'w') ? 'win' : 'loss';
    const moves = game.history.map(m => m.uci), mine = game;
    save({ game: null });
    let crowns = { note: session() ? 'Ohne Verbindung gestartet, deshalb zählt die Partie nicht.' : 'Ohne Account zählt die Partie nicht.' };
    if (await counted) {
      save({ pending: { moves, resigned: reason === 'resign' } });
      try {
        const r = await reportPending();
        crowns = r.ranked_applied ? { delta: r.crown_delta } : { note: 'Ab 100 Kronen zählen Bot-Partien nur für die Statistik.' };
      } catch (e) { crowns = { note: e.status ? e.message : 'Keine Verbindung. Das Ergebnis wird später gemeldet.' }; }
    }
    if (game === mine && !$('game').hidden) finish(outcome, reason, crowns);
  }

  // ── Online ────────────────────────────────────────────────────────────────
  let room = null, roomAt = 0, away = false, lost = false, sending = false, watching = null, searching = false;
  let spectating = false, watchers = 0; // spectating: Partie anderer Leute, nur ansehen
  let past = false; // eine alte Partie aus der Historie
  const myId = () => session()?.account?.id ?? profile?.account_id;
  const plays = r => [r.white, r.black].some(p => p && p.account_id === myId());
  const side = r => r.white?.account_id === myId() ? 'w' : 'b';

  function stopOnline() {
    watching?.abort();
    watching = null;
    sending = searching = away = lost = spectating = false;
    watchers = 0;
    $('dlg-watch').close();
  }

  function onlineError(text) {
    $('online-error').textContent = text || '';
    $('online-error').hidden = !text;
  }
  const needAccount = () => { if (!session()) onlineError('Melde dich in der Game-Box an, um online zu spielen.'); return !session(); };

  function showWait(title, text, code) {
    $('wait-title').textContent = title;
    $('wait-text').textContent = text;
    $('wait-code').hidden = !code;
    $('wait-code').textContent = code || '';
    if (!$('dlg-wait').open) $('dlg-wait').showModal();
  }

  async function search() {
    onlineError();
    if (needAccount() || searching) return;
    stopOnline();
    searching = true;
    showWait('Gegner wird gesucht', 'Am liebsten jemand mit ähnlich vielen Kronen.');
    const kind = prefs.online;
    while (searching) {
      let found = null;
      try {
        found = (await api('/api/chess/queue/join', { mode: kind })).room; // hält den Platz in der Suche warm
      } catch (e) {
        if (e.status) { if (searching) { searching = false; $('dlg-wait').close(); onlineError(e.message); } return; }
        if (searching) $('wait-text').textContent = 'Keine Verbindung. Ich versuche es weiter.';
      }
      if (!searching) { // währenddessen abgebrochen
        api(found ? `/api/chess/rooms/${found.id}/resign` : '/api/chess/queue/leave', {}).catch(() => {});
        return;
      }
      if (found) { searching = false; enter(found); return; }
      await sleep(1500);
    }
  }

  async function friendRoom(path, body) {
    onlineError();
    if (needAccount()) return;
    try { enter((await api(path, body)).room); } catch (e) { onlineError(e.message); }
  }

  function cancelWait() {
    const inSearch = searching;
    stopOnline();
    $('dlg-wait').close();
    if (!inSearch) api('/api/chess/queue/leave', {}).catch(() => {});
  }

  function enter(r, watch_ = false) {
    stopOnline();
    stopBot();
    room = null;
    spectating = watch_;
    onRoom(r, false);
    if (r.status !== 'finished') watch(r.id);
  }

  // Code eingegeben: offener Raum = mitspielen, laufende Partie = zuschauen, eigene Partie = weiterspielen
  async function joinCode(code) {
    onlineError();
    if (needAccount()) return;
    try {
      const r = (await api(`/api/chess/rooms/${code}`)).room;
      if (plays(r)) enter(r);
      else if (r.status === 'waiting') friendRoom('/api/chess/rooms/join', { code });
      else if (r.status === 'finished') onlineError('Diese Partie ist schon vorbei.');
      else enter(r, true);
    } catch (e) { onlineError(e.message); }
  }

  // Die Anfrage bleibt am Server offen, bis sich im Raum etwas tut
  async function watch(code) {
    const me = watching = new AbortController();
    let fails = 0;
    while (watching === me && room.status !== 'finished') {
      const started = Date.now();
      try {
        const r = await api(`/api/chess/rooms/${code}?since=${room.rev}&away=${+away}&watchers=${watchers}`, null, { timeout: 35000, signal: me.signal });
        if (watching !== me) return;
        fails = 0;
        lost = false;
        const changed = (Number(r.watchers) || 0) !== watchers;
        watchers = Number(r.watchers) || 0;
        onRoom(r.room, r.away);
        if (changed && !$('game').hidden) paintStatus();
      } catch (e) {
        if (watching !== me) return;
        if (e.status === 403 || e.status === 404) { toast(e.message); showMenu(); return; }
        lost = ++fails > 1;
        if (mode === 'online' && !$('game').hidden) paintStatus();
        await sleep(Math.min(fails * 1000, 5000));
      }
      await sleep(Math.max(0, 200 - (Date.now() - started)));
    }
  }

  function onRoom(next, isAway) {
    if (room && next.rev < room.rev) return; // überholte Antwort
    const was = room?.status;
    room = next;
    roomAt = performance.now();
    if (isAway !== undefined) away = isAway;
    if (room.status === 'waiting' && spectating) { toast('Die Partie hat noch nicht begonnen.'); showMenu(); return; }
    if (room.status === 'waiting') { showWait('Dein Raum ist offen', 'Schick den Code an deinen Freund. Antippen teilt ihn.', room.id); return; }

    const moves = room.moves.map(m => m.uci), h = game.history;
    if (was !== 'playing' && !(was === 'finished' && mode === 'online')) {
      openGame('online', spectating ? '-' : side(room), moves); // Zuschauer haben keine Farbe und ziehen nie
      if (was === 'waiting') tone(440, .12);
    } else if (moves.length > h.length && h.every((m, i) => m.uci === moves[i])) {
      $('dlg-promo').close();
      moves.slice(h.length).forEach((m, i, rest) => i === rest.length - 1 ? playMove(m) : game.makeMove(m));
    } else if (!sending && (moves.length !== h.length || h.some((m, i) => m.uci !== moves[i]))) {
      game = new ChessGame(); // Brett passt nicht zum Server: der Server hat recht
      moves.forEach(m => game.makeMove(m));
      select(-1);
      paintAll();
    } else { paintStatus(); paintClocks(); }
    if (room.status === 'finished' && !over) endOnline();
    else if (room.status === 'playing') soonPlan();
  }

  async function endOnline() {
    const r = room;
    over = true;
    sending = false;
    if (spectating) { endWatching(r); return; }
    paintStatus();
    $('dlg-resign').close();
    const mine = side(r), outcome = r.result === 'draw' ? 'draw' : (r.result === 'white') === (mine === 'w') ? 'win' : 'loss';
    active = null;
    try { setProfile((await api('/api/chess/profile')).profile); } catch {}
    if (room !== r || $('game').hidden) return;
    const delta = mine === 'w' ? r.white_crown_delta : r.black_crown_delta;
    finish(outcome, r.result_reason, r.mode === 'ranked' ? { delta } : { note: 'Nur zum Spaß: Deine Kronen bleiben gleich.' });
  }

  // Zuschauer: Ergebnis ohne Kronen, nur wer gewonnen hat
  function endWatching(r) {
    const who = players(), winner = r.result === 'white' ? who.w.name : r.result === 'black' ? who.b.name : null;
    const reason = r.result_reason === 'aborted' ? REASONS.aborted : REASONS[r.result_reason] || '';
    result = r.result_reason === 'aborted' ? 'Abgebrochen' : `${winner ? `${winner} gewinnt` : 'Remis'}${reason ? `: ${reason}` : ''}`;
    select(-1);
    paintAll();
    tone(440, .14);
    $('end-title').textContent = r.result_reason === 'aborted' ? 'Abgebrochen' : winner ? `${winner} gewinnt` : 'Remis';
    $('end-reason').textContent = reason;
    $('end-crowns').textContent = $('end-rank').textContent = '';
    $('end-again').hidden = true;
    setTimeout(() => { if (over && spectating && !$('game').hidden && !$('dlg-end').open) $('dlg-end').showModal(); }, 700);
  }

  // Zuschauen lassen: Code zeigen und teilen
  function paintWatch() {
    if (!$('dlg-watch').open || !room) return;
    $('watch-code').textContent = room.id;
    $('watch-count').innerHTML = watchers ? `${$('watchers').querySelector('svg').outerHTML}${watchers === 1 ? 'Einer schaut gerade zu' : `${watchers} schauen gerade zu`}` : '';
  }
  function shareCode(text) {
    const copied = () => toast('Code kopiert.');
    if (navigator.share) navigator.share({ text }).catch(() => {});
    else navigator.clipboard?.writeText(room.id).then(copied).catch(() => {});
  }

  async function sendMove(uci, count) {
    const me = room.id;
    sending = true;
    for (let tries = 1; room.id === me && watching; tries++) {
      try {
        const r = await api(`/api/chess/rooms/${me}/move`, { uci, expected_move_count: count });
        sending = false;
        if (room.id === me && watching) onRoom(r.room);
        return;
      } catch (e) {
        if (room.id !== me || over) break;
        if (e.status) { sending = false; toast(e.message); if (game.history.length > count) game.undo(); select(-1); paintAll(); return; }
        lost = true; // ohne Netz so lange wiederholen, bis der Zug da ist
        paintStatus();
        await sleep(Math.min(tries * 800, 4000));
      }
    }
    sending = false;
  }

  async function roomAction(path, body, note) {
    try {
      const r = await api(`/api/chess/rooms/${room.id}/${path}`, body);
      if (watching) onRoom(r.room);
      if (note) toast(note);
    } catch (e) { toast(e.message); }
  }

  function paintClocks() {
    if (mode !== 'online' || !room || $('game').hidden) return;
    document.querySelectorAll('.bar').forEach(bar => {
      const color = bar.dataset.color, runs = room.status === 'playing' && room.turn === color;
      const ms = Math.max(0, (color === 'w' ? room.white_ms : room.black_ms) - (runs ? performance.now() - roomAt : 0));
      const s = Math.ceil(ms / 1000), time = bar.querySelector('time');
      time.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      time.classList.toggle('low', s <= 30);
    });
  }
  setInterval(paintClocks, 250);

  // ── Analyse nach der Partie ───────────────────────────────────────────────
  // Die Engine rechnet jeden Zug nach: Wie viel schlechter war er als der beste Zug?
  // Gemessen wird in Gewinnchance, damit ein Fehler in klarer Gewinnstellung nicht so schwer wiegt wie im Gleichstand
  const KINDS = {
    best:    { label: 'Bester Zug', mark: '★' },
    great:   { label: 'Sehr gut', mark: '!' },
    good:    { label: 'Gut', mark: '✓' },
    forced:  { label: 'Einziger Zug', mark: '•' },
    inacc:   { label: 'Ungenau', mark: '?!' },
    mistake: { label: 'Fehler', mark: '?' },
    blunder: { label: 'Patzer', mark: '??' }
  };
  const MATE = 50000;
  const winChance = cp => 100 / (1 + Math.exp(-0.00368208 * Math.max(-2000, Math.min(2000, cp))));
  const de = san => san.replace(/[QRBN]/g, c => ({ Q: 'D', R: 'T', B: 'L', N: 'S' })[c]); // Dame, Turm, Läufer, Springer

  function grade(a, uci) {
    if (a.forced) return { kind: 'forced', acc: 100 };
    const drop = Math.max(0, winChance(a.bestScore) - winChance(a.playedScore));
    const acc = Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * drop) - 3.1669));
    const kind = a.best === uci ? 'best' : drop <= 2 ? 'great' : drop <= 5 ? 'good' : drop <= 10 ? 'inacc' : drop <= 20 ? 'mistake' : 'blunder';
    return { kind, acc };
  }

  let review = null, reviewWorker, reviewId = 0;
  const reviews = new Map(); // fertige Analysen nach Zugfolge, falls man sie nochmal öffnet

  function analyze(fen, uci) {
    if (reviewWorker === undefined) { try { reviewWorker = new Worker('chess-engine.js'); } catch { reviewWorker = null; } }
    const here = () => sleep(0).then(() => analyzeMove(fen, uci, 500, 4));
    if (!reviewWorker) return here();
    const id = ++reviewId;
    return new Promise(done => {
      reviewWorker.onmessage = e => { if (e.data.review === id) done(e.data.result); };
      reviewWorker.onerror = () => { reviewWorker = null; done(here()); };
      reviewWorker.postMessage({ review: id, fen, uci, ms: 500 });
    });
  }

  function openReview() {
    if (!over || review) return;
    $('dlg-end').close();
    const moves = game.history.map(m => m.uci), key = moves.join(' ');
    const r = review = { key, moves, full: game, at: 0, fens: [], sans: [], plies: reviews.get(key) || [] };
    reviews.set(key, r.plies);
    const g = new ChessGame();
    moves.forEach(u => { r.fens.push(g.toFEN()); r.sans.push(g.makeMove(u).san); });
    select(-1);
    showPly(0, false);
    runReview(r);
  }

  async function runReview(r) {
    while (review === r && r.plies.length < r.moves.length) {
      const i = r.plies.length, a = await analyze(r.fens[i], r.moves[i]);
      if (review !== r || r.plies.length !== i) return; // geschlossen oder schon von einem anderen Lauf erledigt
      if (!a) { r.plies.push({ kind: 'forced', acc: 100, best: r.moves[i], bestSan: r.sans[i] }); continue; }
      const g = new ChessGame(r.fens[i]);
      r.plies.push({ ...a, ...grade(a, r.moves[i]), bestSan: g.makeMove(a.best)?.san || '' });
      paintAll();
    }
  }

  function closeReview() {
    if (!review) return;
    game = review.full;
    review = null;
    select(-1);
    paintAll();
  }

  function showPly(n, animate = true) {
    const r = review;
    n = Math.max(0, Math.min(r.moves.length, n));
    if (n === r.at + 1 && animate) {
      const rec = game.makeMove(r.moves[r.at]);
      r.at = n;
      moveSound(rec);
      paintAll();
      slide(rec);
      return;
    }
    game = new ChessGame();
    r.moves.slice(0, n).forEach(m => game.makeMove(m));
    r.at = n;
    paintAll();
  }

  // Pfeil für den besten Zug und Zeichen am gespielten Zug
  function paintReviewMarks() {
    board.querySelector('.arrow')?.remove();
    board.querySelector('.badge')?.remove();
    const p = review && review.at > 0 && review.plies[review.at - 1];
    if (!p) return;
    const last = game.history.at(-1), badge = el('span', `badge k-${p.kind}`, KINDS[p.kind].mark);
    squares[last.to].node.append(badge);
    if (p.best === review.moves[review.at - 1] || p.kind === 'forced') return;
    const xy = sq => { const c = sq & 7, r = sq >> 3; return flipped ? [7.5 - c, 7.5 - r] : [c + .5, r + .5]; };
    const [x1, y1] = xy(algToSq(p.best.slice(0, 2))), [x2, y2] = xy(algToSq(p.best.slice(2, 4)));
    const len = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / len, uy = (y2 - y1) / len;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'arrow');
    svg.setAttribute('viewBox', '0 0 8 8');
    svg.innerHTML = `<line x1="${x1 + ux * .25}" y1="${y1 + uy * .25}" x2="${x2 - ux * .42}" y2="${y2 - uy * .42}" />`
      + `<polygon points="${x2},${y2} ${x2 - ux * .5 - uy * .3},${y2 - uy * .5 + ux * .3} ${x2 - ux * .5 + uy * .3},${y2 - uy * .5 - ux * .3}" />`;
    board.append(svg);
  }

  function reviewText() {
    const r = review, i = r.at - 1;
    if (i < 0) return r.plies.length ? 'Startstellung. Mit Weiter gehst du Zug für Zug durch die Partie.' : 'Die Partie wird analysiert …';
    const p = r.plies[i], who = players()[i % 2 ? 'b' : 'w'].name, san = `${Math.floor(i / 2) + 1}.${i % 2 ? '..' : ''} ${de(r.sans[i])}`;
    if (!p) return `${san}: wird noch analysiert …`;
    const better = ` Besser war ${de(p.bestSan)}${p.bestScore > MATE ? ', das führt zum Matt' : ''}.`;
    const why = p.playedScore < -MATE ? ' Danach kann der Gegner mattsetzen.' : '';
    return {
      best: `${san} von ${who} ist der beste Zug.`,
      great: `${san} ist sehr gut, fast so stark wie der beste Zug.`,
      good: `${san} ist ein guter Zug.${better}`,
      forced: `${san} war der einzige erlaubte Zug.`,
      inacc: `${san} ist ungenau.${better}`,
      mistake: `${san} ist ein Fehler.${why}${better}`,
      blunder: `${san} ist ein Patzer.${why}${better}`
    }[p.kind];
  }

  function paintReview() {
    $('review-sum').hidden = !review;
    $('game').classList.toggle('reviewing', !!review);
    if (!review) {
      $('review-progress').hidden = true;
      paintReviewMarks();
      return;
    }
    const r = review, who = players(), sum = $('review-sum');
    sum.replaceChildren();
    for (const [color, start] of [['w', 0], ['b', 1]]) {
      const mine = r.plies.filter((_, i) => i % 2 === start), row = el('div', 'sum-row');
      const acc = mine.length ? Math.round(mine.reduce((s, p) => s + p.acc, 0) / mine.length) : null;
      row.append(el('strong', '', who[color].name), el('b', 'acc', acc == null ? '…' : `${acc} %`));
      for (const kind of ['blunder', 'mistake', 'inacc']) {
        const n = mine.filter(p => p.kind === kind).length;
        if (n) row.append(el('span', `chip k-${kind}`, `${n} ${KINDS[kind].label}`));
      }
      sum.append(row);
    }
    $('review-progress').hidden = r.plies.length >= r.moves.length;
    $('review-progress').querySelector('i').style.width = `${r.plies.length / Math.max(1, r.moves.length) * 100}%`;
    paintReviewMarks();
  }

  // ── Historie: eigene Online-Partien der letzten 30 Tage ──────────────────
  const OUTCOMES = { win: 'Gewonnen', loss: 'Verloren', draw: 'Remis', aborted: 'Abgebrochen' };
  function when(ms) {
    const d = new Date(ms), today = new Date(), time = d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    const days = Math.round((new Date(today.toDateString()) - new Date(d.toDateString())) / 86400000);
    return days === 0 ? `Heute, ${time}` : days === 1 ? `Gestern, ${time}` : d.toLocaleDateString('de-DE', { day: 'numeric', month: 'short' }) + `, ${time}`;
  }

  async function openHistory() {
    const list = $('history');
    $('dlg-history').showModal();
    if (!session()) { list.replaceChildren(el('p', '', 'Melde dich in der Game-Box an, um deine Partien zu sehen.')); return; }
    list.replaceChildren(el('p', '', 'Lädt …'));
    try {
      const r = await api('/api/chess/history');
      $('history-note').textContent = `Deine Online-Partien der letzten ${r.days} Tage. Ältere werden gelöscht.`;
      const rows = r.games.map(g => {
        const row = el('button', `list-row game-row o-${g.outcome}`), avatar = el('span', 'avatar'), who = el('div', 'who');
        row.type = 'button';
        const name = g.opponent?.name || 'Gelöscht';
        paintAvatar(avatar, name, g.opponent?.avatar || 0);
        const reason = g.outcome === 'aborted' ? '' : REASONS[g.result_reason] ? `, ${REASONS[g.result_reason]}` : '';
        who.append(el('strong', '', `gegen ${name}`), el('span', '', `${OUTCOMES[g.outcome]}${reason} · ${Math.ceil(g.move_count / 2)} Züge · ${when(g.finished_at)}`));
        const side = el('b', `side ${g.mode}`, g.mode === 'ranked' ? (g.crown_delta > 0 ? `+${g.crown_delta}` : `${g.crown_delta}`) : 'Spaß');
        if (g.mode === 'ranked') side.prepend(el('span', 'crown-mini', '♛'));
        row.append(el('i', 'mark'), avatar, who, side);
        row.onclick = () => openPast(g.id);
        return row;
      });
      list.replaceChildren(...(rows.length ? rows : [el('p', '', 'Noch keine Online-Partie in den letzten 30 Tagen.')]));
    } catch (e) { list.replaceChildren(el('p', '', e.message)); }
  }

  // Alte Partie öffnen: gleich in der Analyse, dort kann man Zug für Zug durchgehen
  async function openPast(id) {
    try {
      const r = (await api(`/api/chess/rooms/${id}`)).room;
      $('dlg-history').close();
      stopOnline();
      stopBot();
      room = r;
      roomAt = performance.now();
      openGame('online', side(r), r.moves.map(m => m.uci));
      past = over = true;
      const mine = side(r), outcome = r.result_reason === 'aborted' ? 'aborted' : r.result === 'draw' ? 'draw' : (r.result === 'white') === (mine === 'w') ? 'win' : 'loss';
      result = outcome === 'aborted' ? 'Abgebrochen' : `${OUTCOMES[outcome]}: ${REASONS[r.result_reason] || ''}`;
      if (r.result_reason === 'abandoned' && outcome === 'loss') result = 'Verloren: Du warst zu lange weg';
      paintAll();
      if (game.history.length) openReview();
    } catch (e) { toast(e.message); }
  }

  // ── Bestenliste ───────────────────────────────────────────────────────────
  async function openList() {
    const list = $('list');
    $('dlg-board').showModal();
    if (!session()) { list.replaceChildren(el('p', '', 'Melde dich in der Game-Box an, um die Bestenliste zu sehen.')); return; }
    if (!list.childElementCount) list.append(el('p', '', 'Lädt …'));
    try {
      const b = (await api('/api/leaderboards/easy-chess?limit=50')).boards[0];
      const row = e => {
        const n = el('div', 'list-row' + (e.me ? ' me-row' : '')), avatar = el('span', 'avatar'), who = el('div', 'who');
        paintAvatar(avatar, e.name, e.avatar);
        who.append(el('strong', '', e.name), el('span', '', getRankInfo(e.score).rankLabel));
        n.append(el('span', 'pos', e.rank), avatar, who, el('b', '', e.score));
        return n;
      };
      const rows = (b?.entries || []).map(row);
      if (b?.me && b.me.rank > b.entries.length) { rows.push(row(b.me)); rows.at(-1).classList.add('apart'); }
      list.replaceChildren(...(rows.length ? rows : [el('p', '', 'Noch keiner dabei. Platz 1 ist frei.')]));
    } catch (e) { list.replaceChildren(el('p', '', e.message)); }
  }

  // ── Knöpfe ────────────────────────────────────────────────────────────────
  const again = () => {
    if (mode === 'bot') { startBot(); return; }
    showMenu();
    search();
  };
  const on = (id, fn) => $(id).addEventListener('click', fn);
  pick('tabs', 'tab', () => { $('menu').dataset.tab = prefs.tab; });
  pick('pick-diff', 'diff');
  pick('pick-side', 'side');
  pick('pick-online', 'online', paintMenu);
  on('start-bot', startBot);
  on('resume', () => active ? enter(active) : resumeBot());
  on('quick-match', search);
  on('create-room', () => friendRoom('/api/chess/rooms/create', { mode: prefs.online, color: 'random' }));
  $('join-form').addEventListener('submit', e => {
    e.preventDefault();
    const code = $('join-code').value.trim().toUpperCase();
    if (code.length !== 6) { onlineError('Der Raumcode hat 6 Zeichen.'); return; }
    $('join-code').blur(); // Tastatur weg
    joinCode(code);
  });
  on('open-board', openList);
  on('open-history', openHistory);
  on('wait-cancel', cancelWait);
  $('dlg-wait').addEventListener('cancel', e => { e.preventDefault(); cancelWait(); });
  on('wait-code', () => shareCode(`Spiel Easy Chess mit mir in der Game-Box. Raumcode: ${room.id}`));
  on('act-code', () => { $('dlg-watch').showModal(); paintWatch(); });
  const watchText = () => `Schau mir in Easy Chess zu. Öffne in der Game-Box Easy Chess, Online, und gib diesen Raumcode ein: ${room.id}`;
  on('watch-code', () => shareCode(watchText()));
  on('watch-share', () => shareCode(watchText()));
  // In der Game-Box: unten links schließen, statt des schwebenden Knopfs der Box
  let boxed = false;
  try { boxed = window.frameElement?.id === 'game-frame'; } catch {} // fremde Seite drumherum: kein Knopf
  if (boxed) {
    document.body.classList.add('boxed');
    $('quit').hidden = false;
    on('quit', () => window.parent.postMessage({ gamebox: 'schliessen' }, location.origin));
  }
  on('act-flip', () => { flipped = !flipped; buildBoard(); paintAll(); });
  on('act-draw', () => roomAction('draw', { action: 'offer' }, 'Remis angeboten.'));
  on('offer-yes', () => roomAction('draw', { action: 'accept' }));
  on('offer-no', () => roomAction('draw', { action: 'decline' }));
  on('act-resign', () => {
    $('resign-text').textContent = mode === 'online' && game.history.length < 2 ? 'So früh zählt die Partie für niemanden.' : 'Das zählt als Niederlage.';
    $('dlg-resign').showModal();
  });
  on('resign-yes', () => {
    $('dlg-resign').close();
    if (over) return;
    mode === 'bot' ? endBot(myColor === 'w' ? 'black' : 'white', 'resign') : roomAction('resign', {});
  });
  on('act-again', again);
  on('act-menu', showMenu);
  on('end-again', again);
  on('end-menu', showMenu);
  on('end-review', openReview);
  on('act-review', openReview);
  on('act-done', closeReview);
  on('act-first', () => review && showPly(0));
  on('act-prev', () => review && showPly(review.at - 1));
  on('act-next', () => review && showPly(review.at + 1));
  $('moves').addEventListener('click', e => { const b = e.target.closest('[data-ply]'); if (review && b) showPly(+b.dataset.ply); });
  addEventListener('keydown', e => {
    if (!review || document.querySelector('dialog[open]') || e.altKey || e.ctrlKey || e.metaKey) return;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -Infinity, ArrowDown: Infinity }[e.key];
    if (!step) return;
    e.preventDefault();
    showPly(Number.isFinite(step) ? review.at + step : step < 0 ? 0 : review.moves.length);
  });
  document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));
  addEventListener('pagehide', () => { if (searching || room?.status === 'waiting') api('/api/chess/queue/leave', {}, { keepalive: true }).catch(() => {}); });

  refresh();
})();
