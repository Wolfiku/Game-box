// ── Game-Box nav.js ──────────────────────────────────────────────────────────
// Bedienung ohne Finger und Maus: Pfeiltasten, TV-Fernbedienung und Controller.
// Es gibt immer genau eine oberste Ebene. Nur darin wandert der Fokus, und "Zurück" schließt sie.
const Nav = (() => {
  const click = id => () => $(id).click();
  // Oberste zuerst: [id, was "Zurück" macht]
  const LAYERS = [
    ['ban-block-overlay'], ['trailer', () => Trailer.stop()], ['recovery'], ['ask', click('ask-no')], ['conflict'], ['nopwa-help-overlay', closeHelpOverlay], ['quick', () => Quick.close()],
    ['stats-app', () => Stats.back()], ['settings-app', () => Settings.close()],
    ['patchlog-overlay', click('close-patchlog-btn')],
    ['all-games-overlay', closeAllGamesOverlay],
    ['card-fullscreen', closeCardFullscreen], ['install-hint', () => InstallHint.hide()]
  ];
  const FIRST = '#start-stage-play, #fs-start-btn, .set-nav-btn.on, .quick-game, #auth-name';
  const root = document.documentElement, pager = $('home-pager');
  const lastFocus = new Map(); // Ebene -> wo man zuletzt war
  let pad = ''; // '', 'xbox' oder 'ps'

  function layer() {
    for (const [id, back] of LAYERS) {
      const node = $(id);
      if (node?.classList.contains('show')) return { node, back };
    }
    const node = document.querySelector('.screen.active');
    return node && { node };
  }
  const inGame = () => layer()?.node.id === 'screen-runner';
  // Auf der Startseite ist die gerade nicht gezeigte Seite nur durchsichtig
  const visible = n => !n.disabled && n.checkVisibility({ visibilityProperty: true, opacityProperty: Boolean(n.closest('#home-pager')) }) && n.getBoundingClientRect().width > 0;
  // Seitenleisten: hoch und runter bleibt man drin, seitlich kommt man rein und raus
  const column = n => innerWidth >= 760 ? n.closest('.start-sidebar, .settings-nav') : null;
  const targets = node => [...node.querySelectorAll('button, input, a[href], [tabindex="0"]')].filter(visible);

  // Sorgt dafür, dass in der obersten Ebene etwas ausgewählt ist
  function ensure() {
    const now = layer();
    if (!now || now.node.id === 'screen-runner') return null;
    const active = document.activeElement;
    if (now.node.contains(active) && active !== now.node && visible(active)) return active;
    const last = lastFocus.get(now.node.id), list = targets(now.node);
    const next = list.includes(last) ? last : list.find(n => n.matches(FIRST)) || list[0];
    next?.focus();
    return null; // war noch nichts ausgewählt: dieser Druck zeigt nur, wo man ist
  }
  document.addEventListener('focusin', e => { const now = layer(); if (now?.node.contains(e.target)) lastFocus.set(now.node.id, e.target); });

  function nearest(from, list, dir) {
    const f = from.getBoundingClientRect(), side = dir === 'left' || dir === 'right';
    let best = null, bestScore = Infinity;
    for (const n of list) {
      if (n === from || n.contains(from) || from.contains(n) || (!side && column(n) !== column(from))) continue;
      const r = n.getBoundingClientRect();
      const ahead = { left: f.left - r.right, right: r.left - f.right, up: f.top - r.bottom, down: r.top - f.bottom }[dir];
      if (ahead < -8) continue;
      const gap = side ? Math.max(0, r.top - f.bottom, f.top - r.bottom) : Math.max(0, r.left - f.right, f.left - r.right);
      if (side && gap && n.closest('#quick')) continue; // im Menü bleibt man in der Reihe
      const off = side ? Math.abs(r.top + r.bottom - f.top - f.bottom) / 2 : Math.abs(r.left - f.left);
      const score = Math.max(0, ahead) + gap * 3 + off * .15;
      if (score < bestScore) { bestScore = score; best = n; }
    }
    const into = best && column(best);
    return into && into !== column(from) ? into.querySelector('.active, .on') || best : best;
  }
  function scroller(node, from) {
    for (let n = from; n && n !== node.parentElement; n = n.parentElement)
      if (n.scrollHeight > n.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(n).overflowY)) return n;
    return node.querySelector('.settings-body');
  }
  function turnPage(dir) {
    const page = dir === 'right' ? 1 : 0;
    if (Math.round(pager.scrollLeft / pager.clientWidth) === page) return;
    pager.scrollTo({ left: page * pager.clientWidth, behavior: 'instant' });
    pager.dispatchEvent(new Event('scroll'));
    (page ? document.querySelector('.showcase-card') : $('start-stage-play')).focus({ preventScroll: true });
  }
  function move(dir) {
    root.classList.add('nav');
    const from = ensure();
    if (!from) return;
    const { node } = layer(), side = dir === 'left' || dir === 'right';
    const next = nearest(from, targets(node), dir);
    if (next) {
      next.focus({ preventScroll: true });
      next.scrollIntoView({ block: 'nearest', inline: next.matches('.showcase-card') ? 'center' : 'nearest' });
    } else if (side && node.id === 'screen-home') turnPage(dir);
    else if (!side) scroller(node, from)?.scrollBy({ top: dir === 'down' ? 160 : -160, behavior: 'smooth' });
  }

  // Gibt false zurück, wenn es nichts zu schließen gibt
  function back() {
    const now = layer();
    if (!now) return false;
    if (now.back) { now.back(); settle(); return true; }
    if (now.node.id === 'screen-runner') { menu(); return true; }
    if (now.node.id === 'screen-home' && pager.scrollLeft > 10) { turnPage('left'); return true; }
    return LAYERS.some(([id]) => $(id) === now.node); // Pflicht-Dialoge bleiben offen
  }
  function menu() {
    const now = layer();
    if (now?.node.id === 'quick') Quick.close();
    else if (now?.node.id === 'screen-runner') Quick.open($('game-menu-btn'), true);
    else if (now?.node.id === 'screen-home') Quick.open($('btn-top-action'), false);
  }
  // Nach einem Wechsel der Ebene den Fokus nachziehen
  const settle = () => setTimeout(() => { if (active()) ensure(); }, 30);
  const active = () => root.classList.contains('nav');
  document.addEventListener('pointerdown', () => root.classList.remove('nav'), true);

  // ── Tastatur und Fernbedienung ──
  const ARROWS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
  const isBack = e => ['Escape', 'GoBack', 'BrowserBack', 'XF86Back'].includes(e.key) || e.keyCode === 10009 || e.keyCode === 461; // Samsung, LG
  const typing = t => t?.matches?.('textarea, [contenteditable], input:not([type=range]):not([type=checkbox])');
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const dir = ARROWS[e.key], side = dir === 'left' || dir === 'right';
    if (isBack(e)) { if (!inGame() || e.key !== 'Escape') { if (back()) e.preventDefault(); } return; }
    if (inGame()) { if (e.key.toLowerCase() === 'm') menu(); return; }
    if (dir) {
      // In Textfeldern und Reglern gehören links und rechts dem Feld
      if (side && (typing(e.target) || e.target.matches?.('[role=slider], [type=range]'))) return;
      e.preventDefault();
      move(dir);
    } else if (e.key === 'Enter' || e.key === ' ') {
      if (e.target.matches?.('[role=button]')) { e.preventDefault(); e.target.click(); }
      settle();
    } else if (e.key.toLowerCase() === 'm' && !typing(e.target)) menu();
  });
  // Im Spiel landen die Tasten im iframe. Escape gehört dort dem Spiel
  function hook(win) {
    win.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
      if (e.key.toLowerCase() === 'm') menu();
      else if (isBack(e) && e.key !== 'Escape') { e.preventDefault(); menu(); }
    });
  }

  // Zurück-Taste von Android und Fernsehern: schließt die oberste Ebene statt der App
  if (!history.state?.guard) history.pushState({ guard: true }, '');
  let leaving = false;
  window.addEventListener('popstate', () => {
    if (back()) { history.pushState({ guard: true }, ''); return; }
    if (leaving) { history.back(); return; }
    leaving = true;
    toast('Nochmal zurück, um die Game-Box zu verlassen.');
    setTimeout(() => { leaving = false; if (!history.state?.guard) history.pushState({ guard: true }, ''); }, 3000);
  });

  // ── Controller ──
  const held = {}; // Taste -> wann sie das nächste Mal auslöst
  let polling = false;
  function poll() {
    const pads = navigator.getGamepads().filter(Boolean);
    polling = pads.length > 0;
    if (!polling) return;
    requestAnimationFrame(poll);
    if (document.hidden) return;
    const now = performance.now();
    const on = i => pads.some(p => p.buttons[i]?.pressed), axis = i => pads.reduce((v, p) => Math.abs(p.axes[i] || 0) > Math.abs(v) ? p.axes[i] : v, 0);
    const press = (name, down, action, repeat) => {
      if (!down) { delete held[name]; return; }
      if (held[name] > now) return;
      const first = held[name] === undefined;
      held[name] = repeat ? now + (first ? 380 : 120) : Infinity;
      if (first || repeat) { pad = pads.some(p => /sony|playstation|dualsense|dualshock|054c/i.test(p.id)) ? 'ps' : 'xbox'; action(); }
    };
    const x = axis(0), y = axis(1);
    const steer = (name, down, dir) => press(name, down, () => {
      if (inGame()) return;
      const a = document.activeElement;
      if ((dir === 'left' || dir === 'right') && active() && a.matches('[role=slider], [type=range]')) nudge(a, dir);
      else move(dir);
    }, true);
    steer('left', on(14) || x < -.55, 'left');
    steer('right', on(15) || x > .55, 'right');
    steer('up', on(12) || y < -.55, 'up');
    steer('down', on(13) || y > .55, 'down');
    press('menu', on(9) || on(16), () => { root.classList.add('nav'); menu(); });
    press('ok', on(0), () => {
      if (inGame()) return;
      const was = active();
      root.classList.add('nav');
      const target = ensure();
      if (target && was) { target.click(); settle(); }
    });
    press('back', on(1), () => { if (!inGame()) { root.classList.add('nav'); back(); } });
    press('l1', on(4), () => { if (layer()?.node.id === 'screen-home') { root.classList.add('nav'); turnPage('left'); } });
    press('r1', on(5), () => { if (layer()?.node.id === 'screen-home') { root.classList.add('nav'); turnPage('right'); } });
    const scroll = axis(3), top = layer();
    if (Math.abs(scroll) > .2 && top && !inGame()) scroller(top.node, document.activeElement)?.scrollBy(0, scroll * 16);
  }
  function nudge(node, dir) {
    if (node.type === 'range') {
      node.value = Number(node.value) + (dir === 'right' ? .05 : -.05);
      node.dispatchEvent(new Event('input'));
    } else node.dispatchEvent(new KeyboardEvent('keydown', { key: dir === 'right' ? 'ArrowRight' : 'ArrowLeft' }));
  }
  const start = () => { if (!polling) { polling = true; requestAnimationFrame(poll); } };
  window.addEventListener('gamepadconnected', start);

  return {
    active, hook,
    hint: () => !active() || !pad ? '' : pad === 'ps' ? 'Kreuz: auswählen   Kreis: zurück' : 'A: auswählen   B: zurück'
  };
})();
