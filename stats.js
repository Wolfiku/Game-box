// ── Game-Box stats.js ────────────────────────────────────────────────────────
// Statistik-Seite: Spielzeit, Werte aus den Spielständen und Bestenlisten.

// Werte je Spiel: [Name, Zahl oder Text]. Leere Werte werden weggelassen
const GAME_STATS = {
  'games/jump-and-dash/index.html': read => {
    const s = read('jumpanddash_v1') || {}, b = s.levels?.bruecke || {}, d = s.levels?.staudamm || {}, c = s.levels?.stadt || {}, p = s.levels?.park || {}, h = s.levels?.hafen || {}, f = s.levels?.flughafen || {}, x = s.levels?.absturz || {}, e = s.levels?.eisfall || {}, k = s.levels?.kristall || {}, g = s.levels?.gletscher || {}, hq = s.levels?.quellen || {}, q = s.levels?.pinball || {};
    return [['Tutorial', s.done && 'geschafft'], ['Muttern insgesamt', s.total], ['Meiste Muttern im Werk', s.best && `${s.best} von 398`], ['Läufe', s.runs], ['Stürze', s.falls], ['Wenigste Stürze in einem Lauf', s.done && (s.fewest || 'keiner')],
      ['Brücke', b.done ? `geschafft beim ${b.done}. Versuch` : b.far && `${Math.floor(b.far * 100)} % geschafft`], ['Meiste Muttern auf der Brücke', b.best && `${b.best} von 384`], ['Versuche auf der Brücke', b.tries],
      ['Staudamm', d.done ? `geschafft beim ${d.done}. Versuch` : d.far && `${Math.floor(d.far * 100)} % geschafft`], ['Meiste Muttern am Staudamm', d.best && `${d.best} von 420`], ['Versuche am Staudamm', d.tries],
      ['Stadt', c.done ? `geschafft beim ${c.done}. Versuch` : c.far && `${Math.floor(c.far * 100)} % geschafft`], ['Meiste Muttern in der Stadt', c.best && `${c.best} von 410`], ['Versuche in der Stadt', c.tries],
      ['Freizeitpark', p.done ? `geschafft beim ${p.done}. Versuch` : p.far && `${Math.floor(p.far * 100)} % geschafft`], ['Meiste Muttern im Freizeitpark', p.best && `${p.best} von 448`], ['Versuche im Freizeitpark', p.tries],
      ['Hafen', h.done ? `geschafft beim ${h.done}. Versuch` : h.far && `${Math.floor(h.far * 100)} % geschafft`], ['Meiste Muttern im Hafen', h.best && `${h.best} von 450`], ['Versuche im Hafen', h.tries], ['Geheimer Ausgang im Hafen', h.schiff && 'gefunden'],
      ['Flughafen', f.done ? `geschafft beim ${f.done}. Versuch` : f.far && `${Math.floor(f.far * 100)} % geschafft`], ['Meiste Muttern am Flughafen', f.best && `${f.best} von 574`], ['Versuche am Flughafen', f.tries],
      ['Absturz im Schnee', x.done ? `geschafft beim ${x.done}. Versuch` : x.far && `${Math.floor(x.far * 100)} % geschafft`], ['Meiste Muttern im Schnee', x.best && `${x.best} von 522`], ['Versuche im Schnee', x.tries],
      ['Eisfall', e.done ? `geschafft beim ${e.done}. Versuch` : e.far && `${Math.floor(e.far * 100)} % geschafft`], ['Meiste Muttern am Eisfall', e.best && `${e.best} von 499`], ['Versuche am Eisfall', e.tries],
      ['Kristallhöhle', k.done ? `geschafft beim ${k.done}. Versuch` : k.far && `${Math.floor(k.far * 100)} % geschafft`], ['Meiste Muttern in der Kristallhöhle', k.best && `${k.best} von 531`], ['Versuche in der Kristallhöhle', k.tries],
      ['Gletscherbahn', g.done ? `geschafft beim ${g.done}. Versuch` : g.far && `${Math.floor(g.far * 100)} % geschafft`], ['Meiste Muttern auf der Gletscherbahn', g.best && `${g.best} von 550`], ['Versuche auf der Gletscherbahn', g.tries],
      ['Die heißen Quellen', hq.done ? `geschafft beim ${hq.done}. Versuch` : hq.far && `${Math.floor(hq.far * 100)} % geschafft`], ['Meiste Muttern in den heißen Quellen', hq.best && `${hq.best} von 616`], ['Versuche in den heißen Quellen', hq.tries],
      ['Pinball-Rekord', q.best && `${q.best.toLocaleString('de-DE')} Punkte`], ['Höchste Runde im Pinball', q.runde], ['Versuche im Pinball', q.tries]];
  },
  'games/kesselwerk/index.html': read => {
    const s = read('kesselwerk_v1') || {}, t = s.stats || {}, n = Object.keys(s.helpers || {}).length;
    return [['Umsatz insgesamt', Math.floor(s.earnedAll || 0)], ['Beste Leistung', s.best > 1 && `${shortNumber(s.best)} pro Sekunde`], ['Waren verkauft', t.sold], ['Bereiche offen', s.areas?.length && `${s.areas.length} von 5`],
      ['Forschung', s.research?.length && `${s.research.length} von 60`], ['Aufträge erfüllt', t.orders], ['Helfer', n && `${n} von 15`], ['Erfolge', s.ach?.length && `${s.ach.length} von 60`], ['Patente', s.patentsAll], ['Große Maschine', s.grand?.stage && `${s.grand.stage} von 6`]];
  },
  'games/tag-und-tal/index.html': read => {
    const s = read('tagundtal_v1') || {}, t = s.stats || {}, found = Object.keys(s.book || {}).length;
    return [['Kacheln gelegt', t.tiles], ['Beste Reise', s.best], ['Größtes Tal einer Reise', s.bestTiles && `${s.bestTiles} Kacheln`], ['Wunder entdeckt', found && `${found} von 10`],
      ['Rundum passend', t.perfect], ['Wünsche erfüllt', t.wishes], ['Reisen beendet', t.journeys]];
  },
  'games/lonely-tower/index.html': read => {
    const s = read('lonelyTower_v5') || {};
    return [['Höchste Welle', s.bestWave], ['Meiste Gegner in einer Runde', s.bestKills], ['Kristalle', s.crystals], ['Schiffsplätze', s.shipSlots]];
  },
  'games/astrominer/index.html': read => {
    const s = read('am_v6') || {}, count = o => Object.values(o || {}).reduce((sum, n) => sum + (Number(n) || 0), 0);
    return [['Ore insgesamt', s.lo], ['Gebäude', count(s.b) + count(s.nb) + count(s.cb) + count(s.mc)], ['Klicks', s.clicks], ['Dark Matter', s.dm],
      ['Kristalle insgesamt', s.totalCrystals], ['Quantum Resets', s.pc], ['Kometen gefangen', s.cc], ['Erfolge', count(s.ach) && `${count(s.ach)} von 31`]];
  },
  'games/byte-land/index.html': read => {
    const s = read('byteland_save_v1') || {}, count = o => Object.values(o || {}).reduce((sum, n) => sum + (Number(n) || 0), 0);
    return [['Bytes insgesamt', s.totalBytesEarned], ['Insel', s.gridSize && `${s.gridSize}×${s.gridSize}`], ['Inselzentrum', s.center && `Stufe ${s.center}`],
      ['Waren hergestellt', count(s.produced)], ['Waren verkauft', count(s.sold)], ['Eilaufträge geliefert', s.deliveriesDone],
      ['Kisten gefangen', s.cratesCaught], ['Byte-Rausch gezündet', s.rushesUsed], ['Sterne', s.stars]];
  },
  'games/easy-chess/index.html': read => {
    const p = read('easychess_v1')?.profile || {}, games = (p.wins || 0) + (p.losses || 0) + (p.draws || 0);
    return [['Rang', p.rank_label], ['Kronen', p.crowns], ['Partien', games], ['Gewonnen', p.wins], ['Remis', p.draws], ['Verloren', p.losses]];
  },
  'games/monolith/index.html': read => {
    const p = read('monolith_profile') || {};
    return [['Rang', p.matchesPlayed && p.rankName], ['Punkte', p.totalScore], ['Partien', p.matchesPlayed], ['Gewonnen', p.wins], ['Unentschieden', p.draws], ['Verloren', p.losses], ['Siege im 1 gegen 1', p.onlineWins]];
  },
  'games/breakout-404/index.html': read => {
    const s = read('b404v4') || {};
    return [['Rekord im Endlos-Modus', s.best], ['Höchstes Level', s.bestLevel], ['Story', s.storyDone ? 'geschafft' : s.story && `Etappe ${s.story + 1} von 14`],
      ['Herausforderungen', s.c?.length && `${s.c.length} von 37`], ['RAM', s.r]];
  }
};

const Stats = (() => {
  const page = $('stats-app'), body = $('stats-body'), nav = $('stats-nav');
  const ICON = { overview: '<path d="M4 20V11M10 20V4M16 20v-6M21 20H3"/>', boards: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 14v4M8 20h8"/>' };
  let current = 'overview';

  // Byte-Land zählt selbst schon länger mit: der größere Wert stimmt
  const total = (path, data) => Math.max(data.games[path]?.total || 0, SAVE_INFO[path]?.(readJson)?.seconds || 0);
  function time(seconds) {
    const min = Math.round(seconds / 60);
    if (min < 1) return seconds > 0 ? 'unter 1 Min' : '0 Min';
    if (min < 60) return `${min} Min`;
    const h = Math.floor(min / 60);
    return h < 10 && min % 60 ? `${h} Std ${min % 60} Min` : `${h.toLocaleString('de-DE')} Std`;
  }
  // Die letzten n Tage, heute zuletzt. days = { '2026-12-14': Sekunden }
  function lastDays(days, n) {
    return Array.from({ length: n }, (_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - (n - 1 - i));
      return { date, seconds: days[Core.dayKey(date)] || 0 };
    });
  }
  const sum = list => list.reduce((s, d) => s + d.seconds, 0);
  function streak(days) {
    const list = lastDays(days, 60).reverse();
    if (!list[0].seconds) list.shift(); // heute ist noch Zeit
    const gap = list.findIndex(d => !d.seconds);
    return gap < 0 ? list.length : gap;
  }

  function figures(...items) {
    const wrap = el('div', 'stat-figs');
    items.forEach(([value, label]) => {
      const fig = el('div', 'stat-fig');
      fig.append(el('strong', '', value), el('span', '', label));
      wrap.append(fig);
    });
    return wrap;
  }
  function chart(days) {
    const list = lastDays(days, 14), top = Math.max(...list.map(d => d.seconds)) / 60;
    const max = [10, 20, 30, 60, 120, 240, 480, 720, 1440].find(m => m >= top);
    const wrap = el('section', 'stat-chart'), head = el('div', 'stat-chart-head'), read = el('span'), plot = el('div', 'stat-plot'), axis = el('div', 'stat-days');
    read.setAttribute('aria-live', 'polite');
    head.append(el('h3', '', 'Spielzeit pro Tag'), read);
    [1, .5].forEach(part => {
      const line = el('div', 'stat-line');
      line.style.bottom = `${part * 100}%`;
      line.append(el('span', '', time(max * 60 * part)));
      plot.append(line);
    });
    const label = d => `${d.date.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}: ${d.seconds ? time(d.seconds) : 'nicht gespielt'}`;
    const pick = i => {
      read.textContent = label(list[i]);
      [plot.querySelectorAll('.stat-day'), axis.children].forEach(nodes => [...nodes].forEach((n, k) => n.classList.toggle('on', k === i)));
    };
    list.forEach((d, i) => {
      const day = el('button', 'stat-day'), bar = el('i');
      day.type = 'button';
      day.setAttribute('aria-label', label(d));
      bar.style.height = d.seconds ? `max(3px, ${d.seconds / 60 / max * 100}%)` : '0';
      day.append(bar);
      ['pointerenter', 'focus', 'click'].forEach(ev => day.addEventListener(ev, () => pick(i)));
      plot.append(day);
      axis.append(el('span', '', d.date.getDate()));
    });
    plot.addEventListener('pointerleave', () => pick(13));
    wrap.append(head, plot, axis);
    pick(13);
    return wrap;
  }
  const since = data => el('p', 'stat-note', data.since ? `Die Game-Box zählt deine Spielzeit seit dem ${new Date(data.since).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })}, auf allen deinen Geräten zusammen.` : 'Deine Spielzeit wird ab jetzt gezählt. Spiel eine Runde und schau wieder vorbei.');

  function overview() {
    const data = Core.play(), played = readJson(LAST_PLAYED_KEY) || {}, days = {};
    _startGamesList.forEach(g => Object.entries(data.games[g.path]?.days || {}).forEach(([d, s]) => { days[d] = (days[d] || 0) + s; }));
    const games = _startGamesList.map(g => ({ g, seconds: total(g.path, data) })).filter(x => x.seconds || played[x.g.path]).sort((a, b) => b.seconds - a.seconds);
    const run = streak(days), most = Math.max(1, ...games.map(x => x.seconds));
    const list = el('div', 'stat-list');
    games.forEach(({ g, seconds }) => {
      const row = el('button', 'stat-row'), img = el('img', 'set-icon'), copy = el('span', 'stat-row-copy'), bar = el('span', 'stat-bar'), fill = el('i');
      row.type = 'button';
      row.style.setProperty('--game-accent', g.accent || '#ffffff');
      img.src = BASE + g.icon;
      img.alt = '';
      copy.append(el('span', 'stat-row-name', g.name), el('span', '', played[g.path] ? lastPlayedLabel(played[g.path]) : ''));
      fill.style.width = `${seconds / most * 100}%`;
      bar.append(fill);
      row.append(img, copy, bar, el('span', 'stat-row-value', time(seconds)));
      row.addEventListener('click', () => open(g.path));
      list.append(row);
    });
    return [
      el('h2', '', 'Übersicht'),
      figures([time(games.reduce((s, x) => s + x.seconds, 0)), 'insgesamt gespielt'], [time(sum(lastDays(days, 7))), 'in den letzten 7 Tagen'], [String(run), run === 1 ? 'Tag in Folge' : 'Tage in Folge']),
      chart(days), ...(games.length ? [el('h3', '', 'Deine Spiele'), list] : []), since(data)
    ];
  }

  // Listen sind fokussierbar, damit man sie auch mit der Fernbedienung durchgehen kann
  function boardsOf(game) {
    const host = el('div', 'boards');
    host.style.setProperty('--game-accent', game.accent || '#ffffff');
    mountBoards(host, game.path, { all: true, onData: () => host.querySelectorAll('.board').forEach(b => { b.tabIndex = 0; b.setAttribute('aria-label', b.querySelector('h3').textContent); }) });
    return host;
  }
  function boards() {
    return [el('h2', '', 'Bestenlisten'), ..._startGamesList.filter(g => Core.boardId(g.path)).flatMap(g => {
      const head = el('div', 'stat-board-game'), img = el('img', 'set-icon');
      img.src = BASE + g.icon;
      img.alt = '';
      head.append(img, el('h3', '', g.name));
      return [head, boardsOf(g)];
    })];
  }

  function gamePage(game) {
    const data = Core.play(), days = data.games[game.path]?.days || {}, played = (readJson(LAST_PLAYED_KEY) || {})[game.path];
    const values = (GAME_STATS[game.path]?.(readJson) || []).filter(([, v]) => v);
    const list = el('div', 'stat-list');
    values.forEach(([label, v]) => {
      const row = el('div', 'stat-row');
      row.append(el('span', '', label), el('span', 'stat-row-value', typeof v === 'number' ? shortNumber(v) : v));
      list.append(row);
    });
    const out = [el('h2', '', game.name), figures([time(total(game.path, data)), 'insgesamt gespielt'], [time(sum(lastDays(days, 7))), 'in den letzten 7 Tagen'])];
    if (runningGame()?.path !== game.path) {
      const play = el('button', 'set-btn primary stat-play', played ? 'Weiterspielen' : 'Spielen');
      play.type = 'button';
      play.addEventListener('click', () => { close(); launchGame(game); });
      out.push(play);
    }
    out.push(chart(days));
    if (values.length) out.push(el('h3', '', 'Dein Spielstand'), list);
    if (Core.boardId(game.path)) out.push(el('h3', '', 'Bestenlisten'), boardsOf(game));
    return out;
  }

  function open(id = 'overview') {
    const game = _startGamesList.find(g => g.path === id);
    if (!game && id !== 'boards') id = 'overview';
    current = id;
    const entries = [['overview', 'Übersicht'], ['boards', 'Bestenlisten'], ..._startGamesList.map(g => [g.path, g.name, g.icon])];
    nav.replaceChildren(...entries.map(([key, title, icon]) => {
      const b = el('button', 'set-nav-btn' + (key === id ? ' on' : ''));
      b.type = 'button';
      if (icon) { const img = el('img'); img.src = BASE + icon; img.alt = ''; b.append(img); } else b.innerHTML = svg(ICON[key], 19);
      b.append(el('span', '', title));
      if (key === id) b.setAttribute('aria-current', 'page');
      b.addEventListener('click', () => { open(key); nav.querySelector('.on').focus({ preventScroll: true }); });
      return b;
    }));
    body.replaceChildren(...(id === 'boards' ? boards() : game ? gamePage(game) : overview()));
    body.scrollTop = 0;
    const first = !page.classList.contains('show');
    page.classList.add('show');
    const on = nav.querySelector('.on');
    nav.scrollLeft = on.offsetLeft - nav.offsetLeft - 16;
    if (first) on.focus({ preventScroll: true });
  }
  const close = () => page.classList.remove('show');
  // Erst zurück zur Übersicht, dann raus
  const back = () => { if (_startGamesList.some(g => g.path === current) && !runningGame()) open('overview'); else close(); };
  $('stats-back').addEventListener('click', close);
  return { open, close, back, isOpen: () => page.classList.contains('show') };
})();
