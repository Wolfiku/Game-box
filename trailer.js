// ── Game-Box trailer.js ──────────────────────────────────────────────────────
// Zwei Trailer, gestartet mit Trailer.play('box') oder Trailer.play('ui'):
// 'box': Es gibt nur ein einziges Fenster und keinen Schnitt. Der Umriss des Controllers wächst zum Bildschirm,
//        zeigt Startseite, Spiele und Menüs, wechselt zum Handy und schrumpft zurück zum Controller.
// 'ui':  Ein leerer Bildschirm. Darauf landet Stück für Stück die Startseite, jeder Knopf einzeln.
// Alle Bewegungen eines Trailers laufen über dieselbe Zeit. So kann man anhalten (antippen), und beim Entwickeln mit
// Trailer.seek(12.5) an jede Stelle springen. Bilder und Videos in assets/trailer sind echte Aufnahmen.
const Trailer = (() => {
  const DIR = 'assets/trailer/';
  const GAMES = [
    ['tal', 'Tag & Tal', 'Leg dein eigenes Tal, Kachel für Kachel.', 'games/tag-und-tal/icon.svg', 'games/tag-und-tal/menu-hero.jpg', '50%', '#ffd25e'],
    ['tower', 'Lonely Tower', 'Halte die Wellen auf.', 'games/lonely-tower/icon.svg', 'games/lonely-tower/assets/menu-hero.jpg', '20%', '#5aa9ff'],
    ['astro', 'AstroMiner', 'Bau ganze Planeten ab.', 'games/astrominer/icon.jpeg', 'games/astrominer/menu-hero.svg', '4%', '#b79bff'],
    ['chess', 'Easy Chess', 'Gegen Bots oder online gegen Freunde.', 'games/easy-chess/icon.svg', 'games/easy-chess/menu-hero.svg', '92%', '#81b64c'],
    ['breakout', 'Breakout 404', 'Endlos, Story und 37 Herausforderungen.', 'games/breakout-404/icon.svg', 'games/breakout-404/menu-hero.svg', '50%', '#ffcf52'],
    ['byte', 'Byte-Land', 'Releasing soon', 'games/byte-land/icon.svg', 'games/byte-land/menu-hero.svg', '24%', '#8fe0a0']
  ];
  const OPEN = 3, HOME = 4.9, GAME = 8, LEN = 2.04, REST = GAME + GAMES.length * LEN, DEVICE = REST + 3.15, CLOSE = DEVICE + 2.6;
  const LENGTH = { box: CLOSE + 3.2, ui: 28 };
  const locked = () => document.documentElement.classList.contains('locked'); // vor dem Release steht am Ende das Datum
  const OUT = 'cubic-bezier(.16,1,.3,1)', IN = 'cubic-bezier(.5,0,.75,0)', GLIDE = 'cubic-bezier(.65,0,.1,1)', HOLD = 'steps(1,end)';

  let root = null, name = 'box', END = LENGTH.box, anims = [], clips = [], frameId = 0, finish = null, tall = false, width = 0;

  const make = (cls, parent, html = '') => { const n = document.createElement('div'); n.className = cls; n.innerHTML = html; parent.append(n); return n; };
  // keys: [Sekunde, { Eigenschaften }, Beschleunigung bis zum nächsten Punkt]
  function track(node, ...keys) {
    const frames = keys.map(([t, props, easing = 'linear']) => ({ ...props, easing, offset: t / END }));
    if (frames[0].offset > 0) frames.unshift({ ...frames[0], easing: 'linear', offset: 0 });
    if (frames.at(-1).offset < 1) frames.push({ ...frames.at(-1), offset: 1 });
    const a = node.animate(frames, { duration: END * 1000, fill: 'both' });
    a.pause();
    anims.push(a);
  }
  const between = (node, from, to) => track(node, [0, { visibility: 'hidden' }, HOLD], [from, { visibility: 'visible' }, HOLD], ...(to < END ? [[to, { visibility: 'hidden' }]] : []));
  const img = src => `<img src="${src}" alt=""/>`;
  // Schrift wird aus der Unschärfe scharf und verschwindet genauso
  const soft = (node, from, to) => track(node,
    [from, { opacity: 0, filter: 'blur(14px)', transform: 'translateY(18px)' }, OUT], [Math.min(from + .7, to - .36), { opacity: 1, filter: 'blur(0px)', transform: 'translateY(0px)' }],
    [to - .35, { opacity: 1, filter: 'blur(0px)', transform: 'translateY(0px)' }, IN], [to, { opacity: 0, filter: 'blur(10px)', transform: 'translateY(-12px)' }]);

  function build() {
    width = innerWidth;
    tall = innerHeight > innerWidth;
    END = LENGTH[name];
    root.className = 'show' + (tall ? ' tall' : '');
    track(make('tr-black', root), [END - .65, { opacity: 1 }], [END - .05, { opacity: 0 }]);
    (name === 'ui' ? buildUi : buildBox)(make('tr-all', root), innerWidth, innerHeight);
    const skip = document.createElement('button');
    skip.className = 'tr-skip';
    skip.type = 'button';
    skip.textContent = 'Überspringen';
    skip.addEventListener('click', stop);
    root.append(skip);
    skip.focus({ preventScroll: true });
  }
  // Der Schriftzug landet genau auf dem der Seite, die schon darunter liegt. Gibt es dort keinen, blendet er aus
  const landing = () => [...document.querySelectorAll('.nopwa-title')].find(n => n.getClientRects().length);
  function finale(all, at, size, top) {
    const last = make('tr-final', all), home = landing()?.getBoundingClientRect();
    last.textContent = 'Game Box';
    const me = last.getBoundingClientRect(), k = size / parseFloat(getComputedStyle(last).fontSize);
    const from = `translate(${(innerWidth - me.width * k) / 2}px, ${top}px) scale(${k})`, there = { transform: from, opacity: 1, filter: 'blur(0px)' };
    track(last, [at, { transform: from, opacity: 0, filter: 'blur(10px)' }, OUT], [at + .5, there], [END - .8, there, GLIDE],
      [END - .08, home ? { transform: `translate(${home.left + (home.width - me.width) / 2}px, ${home.top}px) scale(1)`, opacity: 1, filter: 'blur(0px)' } : { transform: from, opacity: 0, filter: 'blur(10px)' }]);
    const when = make('tr-when', all);
    when.textContent = locked() ? '18. Dezember, 8 Uhr' : 'Version 2.0';
    when.style.top = `${top + size * 1.25}px`;
    soft(when, at + .45, END - .6);
  }

  function buildBox(all, vw, vh) {

    // Formen, die das Fenster annimmt: Breite, Höhe, Mitte, Rundung, Rand
    const box = (w, h, cx, cy, r, rim, color) => ({ w, h, cx, cy, r, rim, color });
    const padW = Math.min(220, vw * .46), padH = padW * .6, stroke = padW * .032, padY = vh * .42;
    const line = 'rgba(255,255,255,.2)', cy = vh * .44;
    const wideW = Math.min(vw * .76, vh * .68 * 1.6), phoneH = Math.min(vh * .68, vw * .8 * 800 / 390);
    const pad = box(padW, padH, vw / 2, padY, padH / 3, stroke, '#fff');
    const screen = box(wideW, wideW / 1.6, vw / 2, cy, 18, 1, line);
    const phone = box(phoneH * 390 / 800, phoneH, vw / 2, cy, 34, 1, line);
    const laptop = box(vw * .9, vw * .9 / 1.6, vw / 2, cy, 12, 1, line);
    const gameW = tall ? vw * .88 : Math.min(vw * .55, vh * .78 * 1.6), gameH = tall ? Math.min(gameW, vh * .46) : gameW / 1.6;
    const play = box(gameW, gameH, tall ? vw / 2 : vw * .95 - gameW / 2, tall ? vh * .12 + gameH / 2 : vh / 2, 18, 1, line);
    const main = tall ? phone : screen, other = tall ? laptop : phone;
    const shot = name => `${DIR}${tall ? 'p_' : ''}${name}.webp`;

    // ── Licht ──
    const plain = make('tr-light plain', all);
    track(plain, [.9, { opacity: 0 }, OUT], [2.4, { opacity: .8 }], [GAME, { opacity: .8 }], [GAME + .8, { opacity: 0 }], [REST, { opacity: 0 }], [REST + .8, { opacity: .8 }], [CLOSE, { opacity: .8 }], [END - .7, { opacity: .5 }]);
    GAMES.forEach((g, i) => {
      const at = GAME + i * LEN;
      track(make('tr-light', all, img(g[4])), [at, { opacity: 0 }], [at + .7, { opacity: .42 }], [at + LEN, { opacity: .42 }], [at + LEN + .7, { opacity: 0 }]);
    });

    // ── Fenster ──
    const win = make('tr-window', all);
    const size = b => ({ left: `${b.cx - b.w / 2}px`, top: `${b.cy - b.h / 2}px`, width: `${b.w}px`, height: `${b.h}px`, borderRadius: `${b.r}px` });
    track(win, [OPEN, size(pad), GLIDE], [OPEN + 1.25, size(main)], [GAME - .1, size(main), GLIDE], [GAME + .95, size(play)],
      [REST - .1, size(play), GLIDE], [REST + .95, size(main)], [DEVICE + .35, size(main), GLIDE], [DEVICE + 1.15, size(other)], [CLOSE - .1, size(other), GLIDE], [CLOSE + .75, size(pad)]);
    // Die Kamera steht nie ganz still, bei jedem neuen Spiel atmet sie kurz
    const turn = (deg, k) => ({ transform: `perspective(1800px) rotateY(${tall ? 0 : deg}deg) scale(${k})` });
    track(win, [OPEN, turn(0, 1)], [OPEN + 1.25, turn(0, 1)], [GAME - .1, turn(0, 1.035), GLIDE],
      ...GAMES.flatMap((_, i) => { const at = GAME + i * LEN; return [[at + .4, turn(-9 + i * .9, .965), OUT], [at + 1.2, turn(-8.600 + i * .9, 1)], ...(i < GAMES.length - 1 ? [[at + LEN, turn(-8 + i * .9, 1.012), GLIDE]] : [])]; }),
      [REST - .1, turn(-3, 1.012), GLIDE], [REST + .95, turn(0, 1)], [CLOSE - .1, turn(0, 1.02), GLIDE], [CLOSE + .75, turn(0, 1)]);
    track(win, [0, { visibility: 'hidden' }, HOLD], [1.35, { visibility: 'visible' }, HOLD], [END - .15, { visibility: 'hidden' }]);
    track(win, [END - .9, { opacity: 1 }, IN], [END - .5, { opacity: 0 }]);

    // ── Was im Fenster zu sehen ist ──
    const view = (html, from, to) => { const v = make('tr-view', win, html); between(v, from, to); return v; };
    // Neues schiebt sich von unten darüber, das Alte weicht langsamer aus
    const push = (v, at, out) => track(v, [at, { transform: 'translateY(100%)' }, GLIDE], [at + .75, { transform: 'translateY(0%)' }], ...(out ? [[out, { transform: 'translateY(0%)' }, GLIDE], [out + .75, { transform: 'translateY(-35%)' }]] : []));
    const fade = (v, at, time = .35) => track(v, [at, { opacity: 0 }], [at + time, { opacity: 1 }]);
    const start = view(GAMES.map((_, i) => img(shot(`home${i}`))).join(''), OPEN, GAME + .8);
    [...start.children].forEach((n, i) => (i ? fade(n, HOME + (i - 1) * .58) : track(n, [OPEN + .35, { opacity: 0, filter: 'blur(16px)' }, OUT], [OPEN + 1.35, { opacity: 1, filter: 'blur(0px)' }])));
    track(start, [GAME, { transform: 'translateY(0%)' }, GLIDE], [GAME + .75, { transform: 'translateY(-35%)' }]);
    GAMES.forEach(([id, , , , , focus], i) => {
      const at = GAME + i * LEN, v = view(`${img(`${DIR}${id}.webp`)}<video src="${DIR}${id}.mp4" poster="${DIR}${id}.webp" muted playsinline preload="auto"></video>`, at, at + LEN + .8);
      if (tall) v.style.setProperty('--focus', focus);
      push(v, at, at + LEN);
      const video = v.querySelector('video');
      video.muted = true; // sonst startet es auf iPhones nicht von selbst
      [...v.children].forEach(n => track(n, [at, { transform: 'scale(1.14)' }, OUT], [at + LEN + .7, { transform: 'scale(1)' }]));
      clips.push({ video, from: at, to: at + LEN + .75 });
    });
    const pages = ['boards', 'stats', 'quick'];
    pages.forEach((name, i) => push(view(img(shot(name)), REST + i, i < 2 ? REST + i + 1.8 : DEVICE + .8), REST + i, i < 2 ? REST + i + 1 : 0));
    fade(view(img(shot('home1')), DEVICE, CLOSE + 1), DEVICE);
    fade(view(img(`${DIR}${tall ? '' : 'p_'}home2.webp`), DEVICE + .5, CLOSE + 1), DEVICE + .55, .22);
    track(make('tr-shade', win), [0, { opacity: 1 }, HOLD], [OPEN, { opacity: 0 }], [CLOSE - .1, { opacity: 0 }], [CLOSE + .35, { opacity: 1 }]);
    const rim = b => ({ borderWidth: `${b.rim}px`, borderColor: b.color });
    track(make('tr-rim', win), [OPEN, rim(pad), GLIDE], [OPEN + .9, rim(main)], [CLOSE + .1, rim(main), GLIDE], [CLOSE + .75, rim(pad)]);

    // ── Controller ── der gezeichnete Umriss liegt genau auf dem Rand des Fensters
    const svg = (cls, inner) => {
      all.insertAdjacentHTML('beforeend', `<svg class="${cls}" style="left:${vw / 2 - padW / 2}px;top:${padY - padH / 2}px" width="${padW}" height="${padH}" viewBox="0 0 ${padW} ${padH}" fill="none" stroke="#fff" stroke-width="${stroke}" stroke-linecap="round" aria-hidden="true">${inner}</svg>`);
      return all.lastElementChild;
    };
    const u = padW / 20;
    const draw = svg('tr-draw', `<rect x="${stroke / 2}" y="${stroke / 2}" width="${padW - stroke}" height="${padH - stroke}" rx="${padH / 3 - stroke / 2}" pathLength="1"/>`);
    track(draw.firstElementChild, [0, { strokeDashoffset: 1, opacity: 0 }, HOLD], [.15, { strokeDashoffset: 1, opacity: 1 }, GLIDE], [1.3, { strokeDashoffset: 0, opacity: 1 }]);
    between(draw, 0, 1.4);
    const keys = svg('tr-pad', `<path d="M${6 * u} ${4 * u}v${4 * u}M${4 * u} ${6 * u}h${4 * u}"/><circle cx="${14 * u}" cy="${5 * u}" r="${u * .85}" fill="#fff" stroke="none"/><circle cx="${16 * u}" cy="${7 * u}" r="${u * .85}" fill="#fff" stroke="none"/>`);
    [...keys.children].forEach((n, i) => track(n, [.85 + i * .12, { opacity: 0 }], [1.2 + i * .12, { opacity: 1 }], [OPEN, { opacity: 1 }], [OPEN + .25, { opacity: 0 }],
      [CLOSE + .5 + i * .06, { opacity: 0 }], [CLOSE + .75 + i * .06, { opacity: 1 }], [END - .9, { opacity: 1 }, IN], [END - .5, { opacity: 0 }]));

    // ── Schrift ──
    const wordSize = Math.min(104, vw * .125), wordY = padY + padH / 2 + vh * .055;
    const word = make('tr-word', all, [...'Game Box'].map(c => c === ' ' ? '&nbsp;' : `<span>${c}</span>`).join('') + '<span class="two">2.0</span>');
    word.style.cssText = `font-size:${wordSize}px;top:${wordY}px`;
    [...word.children].forEach((n, i) => soft(n, 1.25 + i * .05, OPEN + .3 + i * .015));
    const caption = (text, from, to) => {
      const c = make('tr-caption', all);
      c.textContent = text;
      c.style.top = `${cy + main.h / 2 + vh * .06}px`;
      soft(c, from, to);
    };
    caption('Eine neue Startseite', OPEN + 1, GAME);
    caption('Bestenlisten', REST + .45, REST + 1.2);
    caption('Deine Statistiken', REST + 1.2, REST + 2.2);
    caption('Ein Menü für alles', REST + 2.2, DEVICE + .15);
    caption('Ein Account, jedes Gerät', DEVICE + .25, CLOSE + .1);
    GAMES.forEach(([, name, what, icon], i) => {
      const at = GAME + i * LEN + (i ? .2 : .45), to = GAME + (i + 1) * LEN + .15;
      const copy = make('tr-copy', all, `${img(icon)}<div class="tr-line"><div class="tr-name"></div></div><div class="tr-what"></div>`);
      const [pic, lineBox, text] = copy.children, title = lineBox.firstElementChild;
      title.textContent = name;
      text.textContent = what;
      if (tall) copy.style.top = `${play.cy + gameH / 2 + vh * .04}px`;
      between(copy, at, to);
      track(title, [at, { transform: 'translateY(115%)' }, OUT], [at + .75, { transform: 'translateY(0%)' }], [to - .4, { transform: 'translateY(0%)' }, IN], [to, { transform: 'translateY(-115%)' }]);
      soft(pic, at, to);
      soft(text, at + .12, to);
    });
    // Unten: wie viele Spiele es sind und welches gerade läuft
    const bar = make('tr-bar', all);
    track(bar, [GAME + .3, { opacity: 0 }], [GAME + .9, { opacity: 1 }], [REST - .2, { opacity: 1 }], [REST + .3, { opacity: 0 }]);
    GAMES.forEach(([, , , , , , color], i) => {
      const fill = make('', make('', bar));
      fill.style.background = color;
      track(fill, [GAME + i * LEN + .1, { transform: 'scaleX(0)' }], [GAME + (i + 1) * LEN, { transform: 'scaleX(1)' }]);
    });

    finale(all, CLOSE + .55, wordSize, wordY);
  }

  // ── Gamebox UI ──────────────────────────────────────────────────────────────
  // Jeder Teil der Startseite ist einzeln aufgenommen: [links, oben, Breite, Höhe] in Prozent des Bildschirms
  const PARTS = {
    w: { bg: [0, 0, 100, 100], side: [0, 0, 20.63, 100], brand: [0, 1, 20.55, 8.75], g0: [1.25, 9.75, 18.05, 6.75], g1: [1.25, 17.25, 18.05, 6.75], g2: [1.25, 24.75, 18.05, 6.75], g3: [1.25, 32.25, 18.05, 6.75], g4: [1.25, 39.75, 18.05, 6.75], g5: [1.25, 47.25, 18.05, 6.75], all: [0, 89.75, 20.55, 9.25], clock: [80.55, 1.75, 6.48, 6.5], b0: [85.31, 0.25, 5.94, 9.5], b1: [89.38, 0.25, 5.94, 9.5], b2: [93.44, 0.25, 5.94, 9.5], icon: [22.81, 47.13, 11.88, 11.63], title: [22.81, 56.63, 23.2, 10.88], money: [22.81, 65.13, 35.31, 9.63], goal: [22.81, 73, 35.31, 8.5], facts: [22.81, 79.5, 35.31, 9], play: [22.81, 87.5, 18.2, 10], played: [39.69, 89.38, 9.3, 6.25], boards: [69.53, 22.75, 29.53, 74.75] },
    p: { bg: [0, 0, 100, 100], side: [4.1, 8, 91.79, 22.5], brand: [3.33, 7.63, 93.33, 8.75], g0: [7.44, 15.63, 34.87, 6.75], g1: [43.85, 15.63, 41.03, 6.75], g2: [86.15, 15.63, 6.41, 6.75], all: [3.33, 21.63, 93.33, 9.25], clock: [38.21, 1.25, 21.28, 6.5], b0: [53.85, 0, 19.49, 9.25], b1: [67.18, 0, 19.49, 9.25], b2: [80.51, 0, 19.49, 9.25], icon: [1.03, 44.13, 38.97, 11.63], title: [1.03, 53.63, 52.05, 8.38], money: [1.03, 59.75, 97.95, 8.75], goal: [1.03, 66.75, 97.95, 8.5], facts: [1.03, 73.25, 97.95, 9], play: [1.03, 81.25, 59.74, 10], played: [56.41, 83.13, 30.51, 6.25], rank: [1.03, 88.75, 64.62, 9.25] }
  };
  // Wer wann landet: [Sekunde, Abstand, Teile, Höhe in der 3D-Ansicht]
  const LAND = [
    [4.3, .5, ['side', 'brand'], 30], [5.2, .4, ['g0', 'g1', 'g2', 'g3', 'g4', 'g5'], 85], [7.5, 0, ['all'], 85],
    [8.8, .42, ['clock', 'b0', 'b1', 'b2'], 120], [11.4, .42, ['icon', 'title', 'money', 'goal', 'facts'], 75], [14.5, .4, ['play', 'played'], 150], [17, .3, ['boards', 'rank'], 100]
  ];
  const TILT = 19.2, MENU = 22.7, GONE = 25.1;
  function buildUi(all, vw, vh) {
    const set = tall ? 'p' : 'w', cy = vh * .45;
    const h = tall ? Math.min(vh * .72, vw * .84 * 800 / 390) : Math.min(vw * .78, vh * .72 * 1.6) / 1.6, w = h * (tall ? 390 / 800 : 1.6), r = tall ? 30 : 18;
    const place = n => { n.style.cssText += `left:${vw / 2 - w / 2}px;top:${cy - h / 2}px;width:${w}px;height:${h}px;`; return n; };
    const plain = make('tr-light plain', all);
    track(plain, [.6, { opacity: 0 }, OUT], [2.4, { opacity: .8 }], [4, { opacity: .2 }], [GONE, { opacity: .2 }], [GONE + .8, { opacity: .8 }], [END - .7, { opacity: .4 }]);
    track(make('tr-light', all, img('games/astrominer/menu-hero.svg')), [2.8, { opacity: 0 }], [4.4, { opacity: .4 }], [GONE, { opacity: .4 }], [GONE + .7, { opacity: 0 }]);

    // Der Bildschirm. Die Kamera kommt langsam näher, kippt einmal und zeigt, dass alles einzeln ist
    const stage = place(make('tr-stage', all));
    const flat = k => ({ transform: `perspective(2200px) translateY(0px) rotateX(0deg) rotateZ(0deg) scale(${k})` });
    const tilted = (z, k) => ({ transform: `perspective(2200px) translateY(${h * .03}px) rotateX(50deg) rotateZ(${z}deg) scale(${k})` });
    track(stage, [0, flat(.97)], [TILT, flat(1.02), GLIDE], [TILT + 1.1, tilted(-30, tall ? .66 : .86)], [TILT + 2.2, tilted(-23, tall ? .69 : .88), GLIDE], [MENU - .1, flat(1)], [GONE, flat(1.02), IN], [GONE + .6, flat(.9)]);
    between(stage, 0, GONE + .65);

    const outline = make('tr-outline', stage, `<svg width="100%" height="100%" fill="none" stroke="#fff" stroke-width="2" aria-hidden="true"><rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="${r - 1}" pathLength="1"/></svg>`);
    track(outline.querySelector('rect'), [0, { strokeDashoffset: 1, opacity: 0 }, HOLD], [.15, { strokeDashoffset: 1, opacity: 1 }, GLIDE], [1.7, { strokeDashoffset: 0, opacity: 1 }]);
    const gone = n => track(n, [GONE, { opacity: 1 }, IN], [GONE + .6, { opacity: 0 }]);
    track(outline, [2.8, { opacity: 1 }], [4, { opacity: .28 }], [GONE, { opacity: .28 }], [GONE + .6, { opacity: 0 }]);
    const back = make('tr-back', stage, img(`${DIR}ui/${set}_bg.webp`));
    back.style.borderRadius = `${r}px`;
    track(back, [2.7, { opacity: 0, filter: 'blur(18px)' }, OUT], [4.1, { opacity: 1, filter: 'blur(0px)' }], [GONE, { opacity: 1, filter: 'blur(0px)' }, IN], [GONE + .6, { opacity: 0, filter: 'blur(8px)' }]);

    const unit = h / 800 * 1.15;
    for (const [from, gap, ids, height] of LAND) ids.filter(id => PARTS[set][id]).forEach((id, i) => {
      const at = from + i * gap, [x, y, pw, ph] = PARTS[set][id], part = make('tr-part', stage, img(`${DIR}ui/${set}_${id}.webp`));
      part.style.cssText = `left:${x}%;top:${y}%;width:${pw}%;height:${ph}%`;
      const pic = part.firstElementChild;
      if (id === 'side') pic.style.borderRadius = tall ? '' : `${r}px 0 0 ${r}px`;
      // Kommt von der Seite, zu der es gehört, und schwebt erst über seinem Platz
      const dx = (x + pw / 2 - 50) / 50 * w * .12, dy = (y + ph / 2 - 50) / 50 * h * .1;
      const z = (n, a = 0, b = 0) => ({ transform: `translate3d(${a}px, ${b}px, ${n}px)` });
      track(part, [at, z(420 * unit, dx, dy), OUT], [at + 1.25, z(0)], [TILT, z(0), GLIDE], [TILT + 1.1, z(height * unit)], [TILT + 2.2, z(height * unit), GLIDE], [MENU - .1, z(0)]);
      track(pic, [at, { opacity: 0, filter: 'blur(9px)' }, OUT], [at + .7, { opacity: 1, filter: 'blur(0px)' }]);
      gone(part);
      if (id === 'side' || id === 'brand') return;
      const ping = make('tr-ping', part); // kurzes Aufleuchten beim Einrasten
      track(ping, [at + .55, { opacity: 0 }], [at + .8, { opacity: .7 }, OUT], [at + 1.7, { opacity: 0 }]);
      if (id === 'play') track(pic, [at + 1.5, { transform: 'scale(1)' }, GLIDE], [at + 1.7, { transform: 'scale(.93)' }, OUT], [at + 2.2, { transform: 'scale(1)' }]);
    });
    const menu = make('tr-back', stage, img(`${DIR}${tall ? 'p_' : ''}quick.webp`));
    menu.style.borderRadius = `${r}px`;
    track(menu, [MENU, { opacity: 0 }], [MENU + .4, { opacity: 1 }], [GONE, { opacity: 1 }, IN], [GONE + .6, { opacity: 0 }]);
    track(menu.firstElementChild, [MENU, { transform: 'translateY(26%)' }, OUT], [MENU + .9, { transform: 'translateY(0%)' }]);

    const size = Math.min(104, vw * .125);
    const word = make('tr-word', all, [...'Gamebox UI'].map(c => c === ' ' ? '&nbsp;' : `<span>${c}</span>`).join(''));
    word.style.cssText = `font-size:${size * (tall ? .84 : 1)}px;top:${cy - size * .55}px`;
    [...word.children].forEach((n, i) => soft(n, .9 + i * .05, 2.75 + i * .02));
    const caption = (text, from, to) => { const c = make('tr-caption', all); c.textContent = text; c.style.top = `${cy + h / 2 + vh * (tall ? .03 : .045)}px`; soft(c, from, to); };
    caption('Am Anfang ist da nur ein Bild', 2.9, 4.5);
    caption(tall ? 'Oben stehen deine Spiele' : 'Links stehen deine Spiele', 4.5, 8.8);
    caption('Statistiken, Einstellungen, Menü', 8.8, 11.4);
    caption('Dein Spiel und dein Spielstand', 11.4, 14.5);
    caption('Einmal drücken, weiterspielen', 14.5, 17);
    caption('Und dein Platz in der Bestenliste', 17, TILT + .2);
    caption('Jeder Knopf hat seinen Platz', TILT + .3, MENU);
    caption('Ein Menü für alles andere', MENU + .1, GONE + .3);
    finale(all, GONE + .6, size, cy - size * .7);
  }

  // Im Test und beim Anhalten: alle Bewegungen auf dieselbe Zeit stellen
  const now = () => (anims[0]?.currentTime || 0) / 1000;
  function seek(t) { anims.forEach(a => { a.currentTime = t * 1000; }); clips.forEach(c => { if (c.video.readyState) c.video.currentTime = Math.max(0, Math.min(c.video.duration || 0, t - c.from)); }); }
  const pause = () => { anims.forEach(a => a.pause()); clips.forEach(c => { c.video.pause(); c.on = false; }); };
  const run = () => anims.forEach(a => a.play());
  function tick() {
    if (!root) return;
    const t = now();
    if (t >= END - .02) { stop(); return; }
    if (anims[0].playState === 'running') clips.forEach(c => {
      const on = t >= c.from && t < c.to;
      if (on && !c.on) c.video.play().catch(e => { if (e.name !== 'AbortError') c.video.remove(); }); // Stromsparmodus: das Bild dahinter bleibt stehen
      if (!on && c.on) c.video.pause();
      c.on = on;
    });
    frameId = requestAnimationFrame(tick);
  }
  let started = false, halted = false; // angetippt: angehalten
  const onHide = () => { document.hidden || halted ? pause() : run(); };
  // Handy gedreht: neu aufbauen und an derselben Stelle weiter. Die Adressleiste ändert nur die Höhe, das zählt nicht
  function onResize() {
    if (innerWidth === width) return;
    const t = now(), running = anims[0].playState === 'running';
    clear();
    build();
    seek(t);
    if (running) run();
  }
  function clear() { anims.forEach(a => a.cancel()); root.replaceChildren(); anims = []; clips = []; }

  function stop() {
    if (!root) return;
    cancelAnimationFrame(frameId);
    document.removeEventListener('visibilitychange', onHide);
    window.removeEventListener('resize', onResize);
    clear();
    root.remove();
    root = null;
    document.querySelectorAll('.nopwa-title').forEach(n => { n.style.visibility = ''; });
    finish?.();
  }

  // Läuft einmal durch. Das Versprechen ist erfüllt, wenn er zu Ende ist oder übersprungen wurde
  async function play(which = 'box') {
    if (root) return;
    name = which;
    started = halted = false;
    const ended = new Promise(res => { finish = res; });
    root = make('show', document.body);
    root.id = 'trailer';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', 'Trailer der Game-Box');
    root.addEventListener('click', e => { if (!started || e.target.closest('button')) return; halted = !halted; root.classList.toggle('paused', halted); halted ? pause() : run(); });
    const title = landing();
    if (title) title.style.visibility = 'hidden'; // sonst steht der Schriftzug am Ende doppelt da
    try { build(); }
    catch (e) { stop(); throw e; } // nie mit schwarzem Bild vor der Seite stehen bleiben
    // Bilder zuerst laden, aber niemanden lange vor Schwarz warten lassen
    const pictures = [...root.querySelectorAll('img')].map(i => i.decode().catch(() => {}));
    await Promise.race([Promise.all(pictures), new Promise(r => setTimeout(r, 5000)), ended]);
    if (root) {
      document.addEventListener('visibilitychange', onHide);
      window.addEventListener('resize', onResize);
      started = true;
      if (!document.hidden) run();
      tick();
    }
    return ended;
  }
  return { play, stop, seek, pause, run, now, LENGTH };
})();
