// ── Game-Box core.js ─────────────────────────────────────────────────────────
// Account, Spielstand-Sync, Bestenlisten und Geräte-Einstellungen. Keine Oberfläche.
//
// So läuft der Sync: Die Spiele speichern wie immer in localStorage. Core merkt sich
// je Key die Server-Version (rev) und einen Hash vom letzten gemeinsamen Stand.
// Weicht localStorage davon ab, wird hochgeladen. Hat ein anderes Gerät denselben
// Key in der Zwischenzeit geändert, gibt es einen Konflikt, den der Spieler löst.
const Core = (() => {
  const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname);
  const API = isLocal ? 'http://127.0.0.1:8787' : 'https://backend-5.scoodol.app';

  const IS_TV = /\bTV\b|SmartTV|SMART-TV|Tizen|Web0S|webOS|AFT[A-Z]|BRAVIA|PlayStation|Xbox|Nintendo/i.test(navigator.userAgent);

  // Welcher Key gehört zu welchem Spiel
  const GAME_KEYS = {
    'games/lonely-tower/index.html': ['lonelyTower_v5', 'lonelyTower_activeRun_v1'],
    'games/astrominer/index.html': ['am_v6'],
    'games/byte-land/index.html': ['byteland_save_v1'],
    'games/easy-chess/index.html': ['easychess_v1'],
    'games/breakout-404/index.html': ['b404v4'],
    'games/tag-und-tal/index.html': ['tagundtal_v1'],
    'games/Crossyroad/index.html': ['cr_highscore', 'cr_coins', 'cr_theme'],
    'games/monolith/index.html': ['monolith_profile', 'monolith_settings']
  };
  // Alte Versionen, die die Spiele noch einlesen würden: beim Abmelden mit löschen. Dazu Reste von entfernten Spielen
  const OLD_KEYS = ['fest_best_cs', 'lonelyTower_v4', 'am_v5', 'am_v4', 'am_v3', 'am_v2', 'monolith_token', 'monolith_sync_queue', 'monolith_leaderboard_cache'];
  const BOARD_IDS = {
    'games/astrominer/index.html': 'astrominer',
    'games/lonely-tower/index.html': 'lonely-tower',
    'games/easy-chess/index.html': 'easy-chess', // Byte-Land bewusst ohne: kein Wettkampf
    'games/monolith/index.html': 'monolith'
  };
  const LAST_PLAYED = 'gamebox_last_played', SETTINGS = 'gamebox_settings', PLAY = 'gamebox_play';
  const SOFT_KEYS = [LAST_PLAYED, SETTINGS, 'monolith_profile', 'monolith_settings']; // bei Konflikt gewinnt still der Server
  const SYNC_KEYS = [...new Set([...Object.values(GAME_KEYS).flat(), ...SOFT_KEYS, PLAY])];
  // Gehört zum Account, bleibt aber auf dem Gerät: angefangene Partie und noch nicht hochgeladene Partien
  const LOCAL_KEYS = ['monolith_run', 'monolith_queue'];

  const SESSION = 'gamebox_session', GUEST = 'gamebox_guest', META = 'gamebox_sync', DEVICE = 'gamebox_device', BOARDS = 'gamebox_boards';

  const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
  const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));

  const listeners = new Set();
  const changed = what => listeners.forEach(fn => fn(what));

  // ── Einstellungen ──────────────────────────────────────────────────────────
  const settings = () => ({ volume: 0.8, muted: false, calm: false, ...read(SETTINGS) });   // wandern mit dem Account
  const device = () => ({ offline: false, installHint: true, brightness: 1, awake: false, big: IS_TV, ...read(DEVICE) });   // bleiben auf dem Gerät
  function setSettings(patch) { write(SETTINGS, { ...settings(), ...patch }); changed('settings'); }
  function setDevice(patch) {
    const was = device().offline;
    write(DEVICE, { ...device(), ...patch });
    changed('settings');
    if (was && !device().offline) sync();
  }

  // ── Spielzeit ──────────────────────────────────────────────────────────────
  // Jedes Gerät zählt in seinem eigenen Teil: { gerät: { since, games: { pfad: { total, days } } } }.
  // So gehen beim Zusammenführen keine Minuten verloren.
  const dayKey = (date = new Date()) => date.toLocaleDateString('sv-SE'); // 2026-12-14
  function deviceId() {
    const d = read(DEVICE) || {};
    if (!d.id) write(DEVICE, Object.assign(d, { id: Math.random().toString(36).slice(2, 10) }));
    return d.id;
  }
  function addPlay(path, seconds) {
    const all = read(PLAY) || {};
    const mine = all[deviceId()] ??= { since: Date.now(), games: {} };
    const game = mine.games[path] ??= { total: 0, days: {} };
    game.total += seconds;
    game.days[dayKey()] = (game.days[dayKey()] || 0) + seconds;
    Object.keys(game.days).sort().slice(0, -60).forEach(d => delete game.days[d]);
    write(PLAY, all);
  }
  // Alle Geräte zusammen, in Sekunden
  function play() {
    const games = {};
    let since = 0;
    for (const dev of Object.values(read(PLAY) || {})) {
      since = since ? Math.min(since, dev.since) : dev.since;
      for (const [path, g] of Object.entries(dev.games)) {
        const sum = games[path] ??= { total: 0, days: {} };
        sum.total += g.total;
        for (const [d, s] of Object.entries(g.days)) sum.days[d] = (sum.days[d] || 0) + s;
      }
    }
    return { since, games };
  }
  function mergePlay(fromServer) {
    const id = deviceId(), mine = read(PLAY)?.[id], all = JSON.parse(fromServer);
    if (mine) all[id] = mine;
    write(PLAY, all);
  }

  // ── Server ─────────────────────────────────────────────────────────────────
  let session = read(SESSION); // { token, account }
  let guest = read(GUEST);     // { name, avatar, guest: true }: spielt ohne Account, weil der Server beim Anmelden weg war
  let reachable = true;
  const status = () => device().offline ? 'offline' : reachable && navigator.onLine ? 'online' : 'nonet';

  class ApiError extends Error {
    constructor(code, body) { super(body?.error || 'Der Server antwortet nicht richtig.'); this.code = code; this.ban = body?.ban; }
  }
  function down() {
    if (reachable) { reachable = false; changed('status'); }
    return new ApiError(0, { error: 'Der Server ist gerade nicht erreichbar.' });
  }
  async function api(path, body, { timeout = 12000, keepalive = false } = {}) {
    const text = body ? JSON.stringify(body) : undefined;
    let res;
    try {
      res = await fetch(API + path, {
        method: body ? 'POST' : 'GET', keepalive: keepalive && text.length < 60000, signal: AbortSignal.timeout(timeout),
        headers: { ...(body && { 'Content-Type': 'application/json' }), ...(session && { Authorization: `Bearer ${session.token}` }) },
        body: text
      });
    } catch { throw down(); }
    const json = await res.json().catch(() => null);
    if (!json) throw down(); // unser Server antwortet immer mit JSON. Alles andere ist die Fehlerseite davor
    if (!reachable) { reachable = true; changed('status'); }
    if (res.ok) return json;
    const error = new ApiError(res.status, json);
    if (error.ban) changed({ ban: error.ban });
    else if (res.status === 401 && session) { setSession(null); changed('loggedOut'); }
    throw error;
  }

  // ── Account ────────────────────────────────────────────────────────────────
  function setSession(s) {
    session = s;
    if (s) write(SESSION, s); else localStorage.removeItem(SESSION);
    if (s) { guest = null; localStorage.removeItem(GUEST); }
  }
  // Spielstände bleiben auf dem Gerät. Wer sich später registriert, nimmt sie mit (siehe enter)
  function playAsGuest(profile) {
    guest = { ...profile, guest: true };
    write(GUEST, guest);
    changed('account');
  }
  function setAccount(account) { setSession({ ...session, account }); changed('account'); }

  function wipeDevice() {
    [...SYNC_KEYS, ...LOCAL_KEYS, ...OLD_KEYS, META, BOARDS].forEach(k => localStorage.removeItem(k));
    conflicts = {};
  }
  async function enter(path, credentials) {
    const { recovery, ...s } = await api(path, credentials); // der Code wird nie auf dem Gerät gespeichert
    const owner = read(META)?.owner;
    // Spielstände ohne Besitzer sind von vor der Account-Zeit: die nimmt der neue Account mit
    if (owner && owner !== s.account.id) wipeDevice();
    if (read(META)?.owner !== s.account.id) write(META, { owner: s.account.id, keys: {} });
    setSession(s);
    setDevice({ offline: false });
    navigator.storage?.persist?.().catch(() => {});
    // Mit neuem Code darf hier nichts abbrechen, sonst bekommt ihn der Spieler nie zu sehen. Der Sync kommt später nach
    await sync().catch(e => { if (!recovery) throw e; });
    changed('account');
    return recovery;
  }
  const register = c => enter('/api/register', c);
  const login = c => enter('/api/login', c);
  const recover = c => enter('/api/recover', c);
  async function logout() {
    await api('/api/logout', {}).catch(() => {});
    setSession(null);
    wipeDevice();
  }
  async function setProfile(patch) { setAccount((await api('/api/profile', patch)).account); }
  // Beide liefern den neuen Wiederherstellungscode
  async function freshCode(path, body) {
    const { recovery } = await api(path, body);
    if (session) setAccount({ ...session.account, recovery: true });
    return recovery;
  }
  const setPassword = (old, neu) => freshCode('/api/password', { old, new: neu });
  const newRecovery = password => freshCode('/api/recovery', { password });
  const logoutOthers = async () => (await api('/api/logout-others', {})).count;
  async function deleteAccount(password) {
    await api('/api/account/delete', { password });
    setSession(null);
    wipeDevice();
  }

  // ── Sync ───────────────────────────────────────────────────────────────────
  let busy = [];       // Keys vom gerade laufenden Spiel: nicht unter dem Spiel austauschen
  let conflicts = {};  // key -> { value, rev, updated_at } vom Server
  let running = null, queued = null;

  // cyrb53: kurzer Fingerabdruck, um Änderungen zu erkennen
  function hash(text) {
    if (text === null) return null;
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      a = Math.imul(a ^ c, 2654435761);
      b = Math.imul(b ^ c, 1597334677);
    }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  }
  const known = (meta, key) => meta.keys[key] || { rev: 0, hash: null };
  const dirtyKeys = (meta = read(META)) => !meta ? [] : SYNC_KEYS.filter(k => !conflicts[k] && hash(localStorage.getItem(k)) !== known(meta, k).hash);

  function sync(options) {
    // Läuft schon einer, kommt genau ein weiterer danach: er nimmt alle neuen Änderungen mit
    if (running) return queued ??= running.catch(() => {}).then(() => { queued = null; return sync(options); });
    running = syncOnce(options).finally(() => { running = null; changed('sync'); });
    return running;
  }
  async function syncOnce({ keepalive = false } = {}) {
    if (!session || device().offline) return;
    const before = read(META);
    const put = dirtyKeys(before).map(key => ({ key, value: localStorage.getItem(key), base: known(before, key).rev }));
    const have = Object.fromEntries(Object.entries(before.keys).map(([k, v]) => [k, v.rev]));
    // Merken, was unterwegs ist: geht die Antwort verloren (Seite zu), erkennt der nächste Sync den eigenen Upload wieder
    for (const p of put) {
      const k = known(before, p.key);
      before.keys[p.key] = { ...k, sent: [...(k.sent || []), hash(p.value)].slice(-8) };
    }
    write(META, before);
    const res = await api('/api/sync', { have, put }, { keepalive });

    const meta = read(META);
    if (!meta || meta.owner !== before.owner) return; // in der Zwischenzeit abgemeldet
    const sent = Object.fromEntries(put.map(p => [p.key, p]));
    let adopted = false, again = false;
    for (const [key, rev] of Object.entries(res.accepted)) meta.keys[key] = { rev, hash: hash(sent[key].value) };
    for (const c of res.changed) {
      if (!SYNC_KEYS.includes(c.key)) continue;
      if (c.key === PLAY && c.value) {
        mergePlay(c.value);
        meta.keys[PLAY] = { rev: c.rev, hash: hash(c.value) };
        if (sent[PLAY]) again = true;
        continue;
      }
      if (sent[c.key] && (known(meta, c.key).sent || []).includes(hash(c.value))) { // unser eigener Upload von vorhin
        meta.keys[c.key] = { rev: c.rev, hash: hash(c.value) };
        again = true;
        continue;
      }
      if (sent[c.key] && !SOFT_KEYS.includes(c.key)) { conflicts[c.key] = c; continue; }
      const touched = !sent[c.key] && hash(localStorage.getItem(c.key)) !== known(meta, c.key).hash;
      if (touched || busy.includes(c.key)) continue; // kommt beim nächsten Mal dran
      adopt(meta, c);
      adopted = true;
    }
    meta.at = Date.now();
    write(META, meta);
    if (adopted) changed('saves');
    if (again) sync().catch(() => {});
    if (openConflicts().length) changed('conflict');
  }
  function adopt(meta, c) {
    if (c.value === null) localStorage.removeItem(c.key); else localStorage.setItem(c.key, c.value);
    meta.keys[c.key] = { rev: c.rev, hash: hash(c.value) };
    if (c.key === SETTINGS) changed('settings');
  }
  // Konflikte nach Spiel, solange kein Spiel läuft
  function openConflicts() {
    return Object.entries(GAME_KEYS)
      .filter(([, keys]) => keys.some(k => conflicts[k]) && !keys.some(k => busy.includes(k)))
      .map(([path, keys]) => ({
        path,
        at: Math.max(...keys.map(k => conflicts[k]?.updated_at || 0)),
        readCloud: key => { try { return JSON.parse(conflicts[key] ? conflicts[key].value : localStorage.getItem(key)); } catch { return null; } }
      }));
  }
  function resolveConflict(path, useCloud) {
    const meta = read(META);
    for (const key of GAME_KEYS[path]) {
      const c = conflicts[key];
      if (!c) continue;
      if (useCloud) adopt(meta, c);
      else meta.keys[key] = { rev: c.rev, hash: '' }; // gilt als geändert, wird hochgeladen
      delete conflicts[key];
    }
    write(META, meta);
    return sync();
  }
  function setRunningGame(path) { busy = path ? GAME_KEYS[path] || [] : []; }
  function deleteSave(path) {
    (GAME_KEYS[path] || []).forEach(k => localStorage.removeItem(k));
    return sync();
  }
  const hasSave = path => (GAME_KEYS[path] || []).some(k => localStorage.getItem(k) !== null);
  const isSynced = path => { const dirty = dirtyKeys(); return !(GAME_KEYS[path] || []).some(k => dirty.includes(k) || conflicts[k]); };

  const quiet = options => sync(options).catch(() => {});
  setInterval(() => { if (!document.hidden) quiet(); }, 30000);
  document.addEventListener('visibilitychange', () => quiet({ keepalive: document.hidden }));
  window.addEventListener('online', () => { changed('status'); quiet(); });
  window.addEventListener('offline', () => changed('status'));

  // ── Bestenlisten ───────────────────────────────────────────────────────────
  // Die Punkte liest der Server aus dem Spielstand: deshalb vorher synchronisieren.
  const cachedBoards = id => read(BOARDS)?.[id] || null;
  async function boards(id) {
    if (!session) throw new ApiError(0, { error: 'Dafür brauchst du einen Account.' });
    if (device().offline) throw new ApiError(0, { error: 'Du bist im Offline-Modus.' });
    await sync();
    const list = (await api(`/api/leaderboards/${id}?limit=10`)).boards;
    write(BOARDS, { ...read(BOARDS), [id]: list });
    return list;
  }

  return {
    on: fn => listeners.add(fn), read, write, status, reachable: () => reachable && navigator.onLine, settings, setSettings, device, setDevice,
    account: () => session?.account || guest, playAsGuest, ping: () => api('/api/health', null, { timeout: 4000 }), register, login, recover, logout, setProfile, setPassword, newRecovery, logoutOthers, deleteAccount,
    check: () => api('/api/me', null, { timeout: 4000 }).then(r => setAccount(r.account)),
    sync, dirty: () => dirtyKeys().length > 0, lastSync: () => read(META)?.at || 0,
    openConflicts, resolveConflict, setRunningGame, deleteSave, hasSave, isSynced,
    boards, cachedBoards, boardId: path => BOARD_IDS[path] || null, GAME_KEYS, LAST_PLAYED, addPlay, play, dayKey
  };
})();

// Für die Spiele im iframe (gleiche Adresse): parent.GameBox
window.GameBox = {
  account: () => { const me = Core.account(); return me?.guest ? null : me; },
  boards: Core.boards,
  cachedBoards: Core.cachedBoards
};
