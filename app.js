// ── Game-Box app.js ───────────────────────────────────────────────────────────
const BASE = (() => {
  for (const s of document.querySelectorAll('script[src]'))
    if (s.src.endsWith('app.js')) return s.src.replace('app.js', '');
  return window.location.href.replace(/[^/]*$/, '');
})();

const GAMEBOX_API = 'https://gameboxsaves.db.scoodol.de';
const DB_NAME = 'gamebox-db', DB_VER = 2;
let db;

function openDB() {
  return new Promise((res, rej) => {
    const req = indexedDB.open(DB_NAME, DB_VER);
    req.onupgradeneeded = e => {
      if (!e.target.result.objectStoreNames.contains('settings'))
        e.target.result.createObjectStore('settings');
    };
    req.onsuccess = e => res(e.target.result);
    req.onerror   = e => rej(e.target.error);
  });
}
function dbGet(key) {
  return new Promise((res, rej) => {
    const tx = db.transaction('settings','readonly').objectStore('settings').get(key);
    tx.onsuccess = e => res(e.target.result);
    tx.onerror   = e => rej(e.target.error);
  });
}
function dbSet(key, val) {
  return new Promise((res, rej) => {
    const tx = db.transaction('settings','readwrite').objectStore('settings').put(val, key);
    tx.onsuccess = () => res();
    tx.onerror   = e => rej(e.target.error);
  });
}

// ── GameBox API Helpers ───────────────────────────────────────────────────────
async function apiPost(path, body) {
  const r = await fetch(GAMEBOX_API + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const json = await r.json();
  if (!r.ok) throw new Error(json.error || json.message || r.statusText);
  return json;
}


// ── Ban Check ──────────────────────────────────────────────────────────────
async function checkBan(type, id) {
  const res = await fetch(`${GAMEBOX_API}/api/system/ban-check?type=${encodeURIComponent(type)}&id=${encodeURIComponent(id)}`);
  let data = null;
  try { data = await res.json(); } catch { data = {}; }
  if (!res.ok) throw new Error((data && (data.error || data.message)) || res.statusText);
  return data;
}

function showBanBlock(ban) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.overlay').forEach(o => o.classList.remove('show'));

  let overlay = document.getElementById('ban-block-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'ban-block-overlay';
    overlay.className = 'overlay';
    overlay.style.position = 'fixed';
    overlay.style.inset = '0';
    overlay.style.zIndex = '99999';
    overlay.style.display = 'flex';
    overlay.style.alignItems = 'center';
    overlay.style.justifyContent = 'center';
    overlay.innerHTML = `
      <div class="confirm-box" style="max-width:340px;text-align:center;">
        <h3 id="ban-block-title">Zugriff gesperrt</h3>
        <p id="ban-block-text"></p>
        <div class="confirm-row">
          <button class="btn btn-danger" id="ban-block-logout">Ausloggen</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);
    document.getElementById('ban-block-logout').addEventListener('click', async () => {
      await dbSet('account_id', undefined);
      await dbSet('account_key', undefined);
      await dbSet('account_username', undefined);
      location.reload();
    });
  }

  const text = ban.status === 'timeban'
    ? `Du bist noch ${ban.length_hours ?? '?'}h gebannt${ban.reason ? ' (Grund: ' + ban.reason + ')' : ''}. Bis: ${ban.banned_until ?? '-'}`
    : `Du bist dauerhaft gebannt${ban.reason ? ' (Grund: ' + ban.reason + ')' : ''}.`;
  document.getElementById('ban-block-text').textContent = text;
  overlay.classList.add('show');
  overlay.style.display = 'flex';
}

function hideBanBlock() {
  const overlay = document.getElementById('ban-block-overlay');
  if (overlay) {
    overlay.classList.remove('show');
    overlay.style.display = 'none';
  }
}

// Returns { blocked: bool, ban? } and shows a full-screen lock if banned.
async function enforceBanForIdentity(identity) {
  if (!identity) return { blocked: false };
  let ban;
  try {
    ban = await checkBan(identity.type, identity.id);
  } catch (err) {
    console.error('Ban-check request failed:', err);
    return { blocked: false, error: err }; // fail-open on network errors
  }
  if (ban.status === 'allowed') {
    hideBanBlock();
    return { blocked: false };
  }
  showBanBlock(ban);
  return { blocked: true, ban };
}

async function registerConsole(label) {
  const data = await apiPost('/api/console/register', { label });
  await dbSet('console_id', data.console_id);
  await dbSet('console_key', data.console_key);
  return data;
}

async function registerAccount(username, password) {
  const data = await apiPost('/api/account/register', { username, password });
  await dbSet('account_id', data.account_id);
  await dbSet('account_key', data.account_key);
  await dbSet('account_username', data.username);
  return data;
}

async function loginAccount(username, password) {
  const data = await apiPost('/api/account/login', { username, password });
  await dbSet('account_id', data.account_id);
  await dbSet('account_key', data.account_key);
  await dbSet('account_username', data.username);
  return data;
}

// Get current auth object for API calls
async function getBanIdentity() {
  const [account_id, console_id] = await Promise.all([
    dbGet('account_id'), dbGet('console_id')
  ]);
  if (account_id) return { type: 'account', id: account_id };
  if (console_id) return { type: 'console', id: console_id };
  return null;
}

// ── iframe postMessage Bridge ─────────────────────────────────────────────────
// Allows games running inside the iframe to read keys from the parent IndexedDB.
// Game sends: { __gbGet: 'key', __gbReqId: 'unique-id' }
// Parent replies to the iframe: { __gbRes: 'unique-id', value: ... }
window.addEventListener('message', async e => {
  const frame = document.getElementById('game-frame');
  if (!frame || e.source !== frame.contentWindow) return;
  if (!e.data || !e.data.__gbGet || !e.data.__gbReqId) return;
  const value = await dbGet(e.data.__gbGet).catch(() => null);
  frame.contentWindow.postMessage({ __gbRes: e.data.__gbReqId, value }, '*');
});

// ── PWA Update Dialog ─────────────────────────────────────────────────────────
let _dialogShown = false;
function showUpdateDialog() {
  if (_dialogShown) return;
  _dialogShown = true;
  document.getElementById('update-overlay').classList.add('show');
}
document.getElementById('upd-now').addEventListener('click', () => { location.reload(); });
document.getElementById('upd-later').addEventListener('click', async () => {
  await dbSet('pendingUpdate', true);
  document.getElementById('update-overlay').classList.remove('show');
  _dialogShown = false;
});
const hadSwController = Boolean(navigator.serviceWorker?.controller);
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message', e => {
    if (e.data?.type === 'SW_UPDATED' && hadSwController) showUpdateDialog();
  });
  navigator.serviceWorker.ready.then(reg => {
    reg.addEventListener('updatefound', () => {
      const nw = reg.installing;
      if (!nw) return;
      nw.addEventListener('statechange', () => {
        if (nw.state === 'installed' && hadSwController && navigator.serviceWorker.controller) showUpdateDialog();
      });
    });
    setInterval(() => reg.update(), 5 * 60 * 1000);
  });
}

// ── Screens ───────────────────────────────────────────────────────────────────
function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}
function applyTheme(dark) {
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  document.getElementById('home-theme-checkbox').checked  = dark;
  document.getElementById('setup-theme-checkbox').checked = dark;
}
function runLoader(then) {
  show('screen-loading');
  setTimeout(then, 2000);
}

// ── Setup Error Helper ────────────────────────────────────────────────────────
function setSetupError(msg) {
  const el = document.getElementById('setup-error');
  if (!msg) { el.textContent = ''; el.style.display = 'none'; return; }
  el.textContent = msg;
  el.style.display = 'block';
}
function setSetupLoading(loading) {
  document.getElementById('btn-setup-finish').disabled = loading;
  document.getElementById('btn-setup-finish').textContent = loading ? 'Bitte warten…' : 'Start';
}

// ── Setup Steps ───────────────────────────────────────────────────────────────
let setupAuthMode = null; // 'register' | 'login' | 'skip'

function setupGoStep(step) {
  document.querySelectorAll('.setup-step').forEach(s => s.style.display = 'none');
  document.querySelectorAll('.setup-dot').forEach((d, i) => d.classList.toggle('active', i === step));
  document.getElementById('setup-step-' + step).style.display = '';
  setSetupError(null);
}

// Step 0 → Console name
document.getElementById('btn-setup-0').addEventListener('click', () => {
  const val = document.getElementById('input-console').value.trim();
  if (!val) { document.getElementById('input-console').focus(); return; }
  setupGoStep(1);
});

// Step 1 → Auth choice
document.getElementById('btn-auth-register').addEventListener('click', () => {
  setupAuthMode = 'register';
  document.getElementById('setup-auth-form-title').textContent = 'Account erstellen';
  document.getElementById('setup-auth-password-hint').style.display = '';
  setupGoStep(2);
});
document.getElementById('btn-auth-login').addEventListener('click', () => {
  setupAuthMode = 'login';
  document.getElementById('setup-auth-form-title').textContent = 'Anmelden';
  document.getElementById('setup-auth-password-hint').style.display = 'none';
  setupGoStep(2);
});
document.getElementById('btn-auth-skip').addEventListener('click', async () => {
  setupAuthMode = 'skip';
  await finishSetup();
});

// Step 2 → Account form
document.getElementById('btn-setup-back').addEventListener('click', () => setupGoStep(1));
document.getElementById('btn-setup-finish').addEventListener('click', async () => {
  const username = document.getElementById('input-account-username').value.trim();
  const password = document.getElementById('input-account-password').value;
  if (!username) { document.getElementById('input-account-username').focus(); return; }
  if (!password) { document.getElementById('input-account-password').focus(); return; }
  await finishSetup(username, password);
});

async function finishSetup(username, password) {
  const consoleName = document.getElementById('input-console').value.trim();
  const dark = document.getElementById('setup-theme-checkbox').checked;
  setSetupError(null);
  setSetupLoading && setSetupLoading(true);

  try {
    // Always register console
    await registerConsole(consoleName);

    if (setupAuthMode === 'register') {
      await registerAccount(username, password);
    } else if (setupAuthMode === 'login') {
      await loginAccount(username, password);
    }
    // 'skip' → only console_key

    const banResult = await enforceBanForIdentity(await getBanIdentity());
    if (banResult.blocked) {
      return;
    }

    await dbSet('consoleName', consoleName);
    await dbSet('theme', dark ? 'dark' : 'light');
    await dbSet('setupDone', true);
    applyTheme(dark);

    const displayName = setupAuthMode !== 'skip'
      ? (await dbGet('account_username') || username)
      : 'Gast';
    await goHome(displayName, consoleName);
  } catch (err) {
    setSetupError(err.message || 'Unbekannter Fehler');
  } finally {
    const btn = document.getElementById('btn-setup-finish');
    if (btn) { btn.disabled = false; btn.textContent = 'Start'; }
  }
}

// ── Settings Account Panel ────────────────────────────────────────────────────
function setSettingsAccountError(msg) {
  const el = document.getElementById('settings-account-error');
  if (!msg) { el.textContent = ''; el.style.display = 'none'; return; }
  el.textContent = msg;
  el.style.display = 'block';
}

async function updateSettingsAccountUI() {
  const [account_id, account_username, console_key] = await Promise.all([
    dbGet('account_id'), dbGet('account_username'), dbGet('console_key')
  ]);
  const authSection = document.getElementById('settings-account-section');
  const loggedInSection = document.getElementById('settings-account-loggedin');
  const loginSection = document.getElementById('settings-account-login');

  if (account_id && account_username) {
    loggedInSection.style.display = '';
    loginSection.style.display = 'none';
    document.getElementById('settings-account-label').textContent = account_username;
  } else {
    loggedInSection.style.display = 'none';
    loginSection.style.display = '';
  }
}

document.getElementById('btn-settings-account-login').addEventListener('click', async () => {
  const username = document.getElementById('settings-account-username').value.trim();
  const password = document.getElementById('settings-account-password').value;
  if (!username || !password) { setSettingsAccountError('Benutzername und Passwort eingeben'); return; }
  document.getElementById('btn-settings-account-login').disabled = true;
  setSettingsAccountError(null);
  try {
    const data = await loginAccount(username, password);
    const identity = await getBanIdentity();
    const banResult = await enforceBanForIdentity(identity);
    if (banResult.blocked) return;
    await updateSettingsAccountUI();
    const consoleName = await dbGet('consoleName');
    document.getElementById('home-meta-label').textContent = data.username + '  \u00b7  ' + consoleName;
    document.getElementById('settings-profile-label').textContent = data.username;
    document.getElementById('settings-account-username').value = '';
    document.getElementById('settings-account-password').value = '';
    setSettingsAccountError(null);
  } catch (err) {
    setSettingsAccountError(err.message || 'Login fehlgeschlagen');
  } finally {
    document.getElementById('btn-settings-account-login').disabled = false;
  }
});

document.getElementById('btn-settings-account-register').addEventListener('click', async () => {
  const username = document.getElementById('settings-account-username').value.trim();
  const password = document.getElementById('settings-account-password').value;
  if (!username || !password) { setSettingsAccountError('Benutzername und Passwort eingeben'); return; }
  if (password.length < 6) { setSettingsAccountError('Passwort muss mindestens 6 Zeichen haben'); return; }
  document.getElementById('btn-settings-account-register').disabled = true;
  setSettingsAccountError(null);
  try {
    const data = await registerAccount(username, password);
    const identity = await getBanIdentity();
    const banResult = await enforceBanForIdentity(identity);
    if (banResult.blocked) return;
    await updateSettingsAccountUI();
    const consoleName = await dbGet('consoleName');
    document.getElementById('home-meta-label').textContent = data.username + '  \u00b7  ' + consoleName;
    document.getElementById('settings-profile-label').textContent = data.username;
    document.getElementById('settings-account-username').value = '';
    document.getElementById('settings-account-password').value = '';
    setSettingsAccountError(null);
  } catch (err) {
    setSettingsAccountError(err.message || 'Registrierung fehlgeschlagen');
  } finally {
    document.getElementById('btn-settings-account-register').disabled = false;
  }
});

document.getElementById('btn-settings-account-logout').addEventListener('click', async () => {
  await dbSet('account_id', undefined);
  await dbSet('account_key', undefined);
  await dbSet('account_username', undefined);
  await updateSettingsAccountUI();
  const consoleName = await dbGet('consoleName');
  document.getElementById('home-meta-label').textContent = 'Gast  \u00b7  ' + consoleName;
  document.getElementById('settings-profile-label').textContent = 'Gast';
});

// ── Games ─────────────────────────────────────────────────────────────────────
async function loadGames() {
  try {
    const r = await fetch(BASE + 'games/gamelist.json');
    return (await r.json()).games || [];
  } catch { return []; }
}
let _fsAction = null;

function openCardFullscreen({ bgSrc, isSettings, iconHtml, title, desc, startLabel, onStart }) {
  const fs = document.getElementById('card-fullscreen');
  const bg = document.getElementById('fs-bg');
  if (bgSrc) {
    bg.src = bgSrc;
    bg.style.display = 'block';
  } else {
    bg.removeAttribute('src');
    bg.style.display = 'none';
  }
  fs.classList.toggle('settings-card-bg', Boolean(isSettings));
  document.getElementById('fs-icon-wrap').innerHTML = iconHtml;
  document.getElementById('fs-title').textContent = title;
  document.getElementById('fs-desc').textContent = desc || '';
  const playSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>`;
  document.getElementById('fs-start-btn').innerHTML = `${playSvg} ${startLabel || 'Start'}`;
  _fsAction = onStart;
  fs.classList.add('show');
  fs.setAttribute('aria-hidden', 'false');
}

function closeCardFullscreen() {
  const fs = document.getElementById('card-fullscreen');
  fs.classList.remove('show');
  fs.setAttribute('aria-hidden', 'true');
  _fsAction = null;
}

document.getElementById('fs-close-btn').addEventListener('click', closeCardFullscreen);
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

document.getElementById('btn-top-settings').addEventListener('click', async () => {
  await updateSettingsAccountUI();
  document.getElementById('settings-overlay').classList.add('show');
});
document.getElementById('btn-top-brush').addEventListener('click', () => {
  document.getElementById('brush-overlay').classList.add('show');
});
document.getElementById('close-brush-btn').addEventListener('click', () => {
  document.getElementById('brush-overlay').classList.remove('show');
});
document.getElementById('brush-overlay').addEventListener('click', e => {
  if (e.target === e.currentTarget) e.currentTarget.classList.remove('show');
});
document.getElementById('btn-top-action').addEventListener('click', () => {
  document.getElementById('action-overlay').classList.add('show');
});
document.getElementById('close-action-btn').addEventListener('click', () => {
  document.getElementById('action-overlay').classList.remove('show');
});
document.getElementById('action-overlay').addEventListener('click', e => {
  if (e.target === e.currentTarget) e.currentTarget.classList.remove('show');
});

function openArchiveOverlay() {
  const overlay = document.getElementById('archive-overlay');
  overlay.classList.add('show');
  overlay.setAttribute('aria-hidden', 'false');
}

function closeArchiveOverlay() {
  const overlay = document.getElementById('archive-overlay');
  overlay.classList.remove('show');
  overlay.setAttribute('aria-hidden', 'true');
}

document.getElementById('close-archive-btn').addEventListener('click', closeArchiveOverlay);
document.getElementById('archive-overlay').addEventListener('click', e => {
  if (e.target === e.currentTarget) closeArchiveOverlay();
});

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

// Hoch-Scrollen / Hoch-Swipen auf der Startseite öffnet "Alle Games"
(() => {
  const startPage = document.getElementById('home-page-start');
  let touchStartY = null;
  let touchStartX = null;
  startPage.addEventListener('wheel', e => {
    if (e.deltaY > 24 && Math.abs(e.deltaY) > Math.abs(e.deltaX)) openAllGamesOverlay();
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
    if (dy > 48 && dy > dx) openAllGamesOverlay();
    touchStartY = null;
    touchStartX = null;
  }, { passive: true });
})();

// Flüssige Parallax- & Tiefen-Animation beim Swipen zwischen Startseite und Kachel-Menü
(() => {
  const pager = document.getElementById('home-pager');
  const startBg = document.getElementById('home-bg');
  const startScrim = document.getElementById('home-scrim');
  const promo = document.querySelector('#home-page-start .promo-widget');
  const bottom = document.querySelector('#home-page-start .start-bottom');
  const carousel = document.getElementById('game-grid');
  const dots = document.getElementById('home-dots');

  function updatePagerTransition() {
    const w = pager.clientWidth || 1;
    const p = Math.max(0, Math.min(1, pager.scrollLeft / w));
    if (startBg) {
      startBg.style.opacity = String(Math.max(0, 1 - p));
      startBg.style.transform = `scale(${(1.02 + p * 0.06).toFixed(3)})`;
    }
    if (startScrim) {
      startScrim.style.opacity = String(Math.max(0, 1 - p));
    }
    if (promo) {
      promo.style.opacity = String(Math.max(0, 1 - p * 1.45));
      promo.style.transform = `translate3d(${(-p * 28).toFixed(1)}px, 0, 0)`;
    }
    if (bottom) {
      bottom.style.opacity = String(Math.max(0, 1 - p * 1.45));
      bottom.style.transform = `translate3d(0, ${(p * 20).toFixed(1)}px, 0)`;
    }
    if (carousel) {
      carousel.style.opacity = String(p);
      carousel.style.transform = `scale(${(0.94 + p * 0.06).toFixed(3)})`;
    }
    if (dots) dots.style.opacity = String(p);
  }
  pager.addEventListener('scroll', updatePagerTransition, { passive: true });
  window.addEventListener('resize', updatePagerTransition, { passive: true });
  updatePagerTransition();
})();

function renderGames(games) {
  const dock = document.getElementById('home-dock');
  if (dock) {
    dock.innerHTML = '';
    games.slice(0, 4).forEach(game => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dock-item';
      btn.title = game.name;
      btn.setAttribute('aria-label', game.name);
      btn.innerHTML = `<img src="${BASE}${game.icon}" alt="${game.name}"/>`;
      btn.addEventListener('click', () => launchGame(game));
      dock.appendChild(btn);
    });
    const divider = document.createElement('div');
    divider.className = 'dock-divider';
    dock.appendChild(divider);

    const settingsBtn = document.createElement('button');
    settingsBtn.type = 'button';
    settingsBtn.className = 'dock-item dock-settings-btn';
    settingsBtn.title = 'Settings';
    settingsBtn.setAttribute('aria-label', 'Settings');
    settingsBtn.innerHTML = `
      <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
        <circle cx="12" cy="12" r="3"/>
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
      </svg>
    `;
    settingsBtn.addEventListener('click', async () => {
      await updateSettingsAccountUI();
      document.getElementById('settings-overlay').classList.add('show');
    });
    dock.appendChild(settingsBtn);
  }

  const allGamesGrid = document.getElementById('all-games-grid');
  if (allGamesGrid) {
    allGamesGrid.innerHTML = '';
    games.forEach(game => {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'app-icon-tile';
      tile.innerHTML = `
        <div class="app-icon-box">
          <img src="${BASE}${game.icon}" alt="${game.name}"/>
        </div>
        <span class="app-icon-label">${game.name}</span>
      `;
      tile.addEventListener('click', () => {
        closeAllGamesOverlay();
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
    card.className = 'showcase-card';
    const hasPatch = game.patchlogs && game.patchlogs.length > 0;
    const bgSrc = game.screenshot ? `${BASE}${game.screenshot}` : `${BASE}${game.icon}`;
    const iconHtml = `
      <img class="showcase-icon" src="${BASE}${game.icon}" alt="${game.name}"
           onerror="this.style.display='none';this.nextElementSibling.style.display='flex'"/>
      <div class="showcase-icon-fallback" style="display:none">
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="2" y="6" width="20" height="12" rx="4"/><path d="M8 10v4M6 12h4"/><circle cx="16" cy="11" r="1" fill="currentColor" stroke="none"/><circle cx="18" cy="13" r="1" fill="currentColor" stroke="none"/></svg>
      </div>
    `;
    card.innerHTML = `
      <img class="showcase-bg" src="${bgSrc}" alt="${game.name} Screenshot" loading="lazy"/>
      <div class="showcase-scrim"></div>
      ${hasPatch ? `<button class="showcase-badge" type="button" title="Patch Notes">v${game.patchlogs[0].version}</button>` : ''}
      <div class="showcase-icon-wrap">${iconHtml}</div>
      <div class="showcase-footer">
        <h2 class="showcase-title">${game.name}</h2>
        <p class="showcase-desc">${game.description || ''}</p>
      </div>
    `;
    card.addEventListener('click', () => {
      openCardFullscreen({
        bgSrc,
        isSettings: false,
        iconHtml,
        title: game.name,
        desc: game.description || '',
        startLabel: 'Start',
        onStart: () => launchGame(game)
      });
    });
    if (hasPatch) {
      card.querySelector('.showcase-badge').addEventListener('click', e => {
        e.stopPropagation();
        openPatchlog(game);
      });
    }
    grid.appendChild(card);
  });

  const archiveGames = [
    { name: 'Tic Tac Toe', desc: 'Klassisches 3×3-Duell', icon: 'games/tto/icon.jpeg', path: 'games/tto/index.html' },
    { name: 'Breakout 404', desc: 'Arcade-Brick-Breaker', icon: 'games/breakout-404/icon.png', path: 'games/breakout-404/index.html' },
    { name: 'One Month Game Fest', desc: 'Survival-Event ohne Account', icon: 'games/fest/icon.jpeg', path: 'games/fest/index.html' }
  ];
  const archiveList = document.getElementById('archive-list');
  if (archiveList) {
    archiveList.innerHTML = '';
    archiveGames.forEach(item => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'archive-item';
      btn.innerHTML = `
        <img class="archive-item-icon" src="${BASE}${item.icon}" alt="${item.name}"/>
        <div class="archive-item-copy">
          <strong>${item.name}</strong>
          <span>${item.desc}</span>
        </div>
        <span class="archive-item-play">Start</span>
      `;
      btn.addEventListener('click', () => {
        closeArchiveOverlay();
        launchGame(item);
      });
      archiveList.appendChild(btn);
    });
  }

  const archiveIconHtml = `
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <rect x="2" y="4" width="20" height="5" rx="1.5"/>
      <path d="M4 9v9a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9"/>
      <path d="M10 13h4"/>
    </svg>
  `;
  const archiveTile = document.createElement('article');
  archiveTile.className = 'showcase-card';
  archiveTile.innerHTML = `
    <img class="showcase-bg" src="${BASE}assets/archive-bg.jpg" alt="Archive"/>
    <div class="showcase-scrim"></div>
    <div class="showcase-icon-wrap">${archiveIconHtml}</div>
    <div class="showcase-footer">
      <h2 class="showcase-title">Archive</h2>
      <p class="showcase-desc">Tic Tac Toe, Breakout 404 und One Month Game Fest.</p>
    </div>
  `;
  archiveTile.addEventListener('click', openArchiveOverlay);
  grid.appendChild(archiveTile);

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
      <h2 class="showcase-title">Settings</h2>
      <p class="showcase-desc">Erscheinungsbild, Profil, Konsole und Account verwalten.</p>
    </div>
  `;
  settingsTile.addEventListener('click', () => {
    openCardFullscreen({
      bgSrc: null,
      isSettings: true,
      iconHtml: settingsIconHtml,
      title: 'Settings',
      desc: 'Erscheinungsbild, Profil, Konsole und Account verwalten.',
      startLabel: 'Start',
      onStart: async () => {
        await updateSettingsAccountUI();
        document.getElementById('settings-overlay').classList.add('show');
      }
    });
  });
  grid.appendChild(settingsTile);

  const cards = Array.from(grid.querySelectorAll('.showcase-card'));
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
async function launchGame(game) {
  const banResult = await enforceBanForIdentity(await getBanIdentity());
  if (banResult.blocked) return;
  document.getElementById('game-frame').src = BASE + game.path;
  show('screen-runner');
}
document.getElementById('close-game-btn').addEventListener('click', () =>
  document.getElementById('confirm-overlay').classList.add('show'));
document.getElementById('cancel-close').addEventListener('click', () =>
  document.getElementById('confirm-overlay').classList.remove('show'));
document.getElementById('confirm-close').addEventListener('click', () => {
  document.getElementById('confirm-overlay').classList.remove('show');
  document.getElementById('game-frame').src = 'about:blank';
  show('screen-home');
});

// ── Settings ──────────────────────────────────────────────────────────────────
document.getElementById('open-settings-btn')?.addEventListener('click', async () => {
  await updateSettingsAccountUI();
  document.getElementById('settings-overlay').classList.add('show');
});
document.getElementById('close-settings-btn').addEventListener('click', () =>
  document.getElementById('settings-overlay').classList.remove('show'));
document.getElementById('settings-overlay').addEventListener('click', e => {
  if (e.target === document.getElementById('settings-overlay'))
    document.getElementById('settings-overlay').classList.remove('show');
});
document.getElementById('home-theme-checkbox').addEventListener('change', async e => {
  applyTheme(e.target.checked);
  await dbSet('theme', e.target.checked ? 'dark' : 'light');
});
document.getElementById('setup-theme-checkbox').addEventListener('change', e => applyTheme(e.target.checked));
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
document.getElementById('btn-pwa-install').addEventListener('click', async () => {
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    return;
  }
  openHelpOverlay();
});

// ── Home ──────────────────────────────────────────────────────────────────────
async function goHome(displayName, consoleName) {
  const metaEl = document.getElementById('home-meta-label');
  if (metaEl) metaEl.textContent = displayName + '  \u00b7  ' + consoleName;
  document.getElementById('settings-profile-label').textContent = displayName;
  document.getElementById('settings-console-label').textContent = consoleName;
  const games = await loadGames();
  renderGames(games);
  const pager = document.getElementById('home-pager');
  if (pager) {
    pager.scrollLeft = 0;
    pager.dispatchEvent(new Event('scroll'));
  }
  show('screen-home');
}

// ── Welcome Screen ────────────────────────────────────────────────────────────
document.getElementById('btn-welcome-start').addEventListener('click', async () => {
  navigator.storage?.persist?.().catch(() => {});
  await Promise.all([
    dbSet('setupDone', true),
    dbSet('storageAsked', true),
    dbSet('theme', 'dark'),
    dbSet('consoleName', 'Game-Box')
  ]);
  const account_username = await dbGet('account_username');
  await goHome(account_username || 'Gast', 'Game-Box');
});

// ── Storage Screen ────────────────────────────────────────────────────────────
document.getElementById('btn-allow-storage').addEventListener('click', async () => {
  if (navigator.storage?.persist) await navigator.storage.persist();
  await dbSet('storageAsked', true);
  runLoader(afterLoad);
});
document.getElementById('btn-skip-storage').addEventListener('click', async () => {
  await dbSet('storageAsked', true);
  runLoader(afterLoad);
});

async function afterLoad() {
  const [done, consoleName, account_username, theme, pendingUpdate] =
    await Promise.all([dbGet('setupDone'), dbGet('consoleName'), dbGet('account_username'), dbGet('theme'), dbGet('pendingUpdate')]);
  if (pendingUpdate) {
    await dbSet('pendingUpdate', false);
    location.reload();
    return;
  }
  applyTheme(theme ? theme === 'dark' : true);

  if (done) {
    // Ban-Check direkt beim Start, bevor der Home-Screen sichtbar wird
    const identity = await getBanIdentity();
    const banResult = await enforceBanForIdentity(identity);
    if (banResult.blocked) return;

    const displayName = account_username || 'Gast';
    await goHome(displayName, consoleName || 'Game-Box');
  } else {
    show('screen-welcome');
  }
}

async function boot() {
  db = await openDB();

  const identity = await getBanIdentity();
  if (identity) {
    const banResult = await enforceBanForIdentity(identity);
    if (banResult.blocked) return;
  }

  applyTheme(true);
  runLoader(() => show('screen-prerelease'));
  return;
}
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register(BASE + 'sw.js').catch(() => {});
}
boot();
