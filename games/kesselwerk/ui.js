// ── Kesselwerk: Oberfläche ───────────────────────────────────────────────────
// Fenster sind Funktionen, die HTML liefern. Es wird nur geändert, was sich wirklich geändert hat,
// damit Tippen und Blättern nie unterbrochen werden. Tasten tragen ihre Aufgabe in data-do.

import * as D from './data.js';
import { PEOPLE, PERSON_IDS, SMALL, INTRO, FINALE, BIG_TEXT } from './story.js';
import { icon, bigIcon, wheel, goodSvg, portrait } from './icons.js';
import { RUN, MISSING, NO_STEAM, FULL, NO_WATER } from './sim.js';
import { HEIGHT, TIERS } from './view.js';
import { TUTORIAL, nearGoal, farGoal } from './goals.js';

const { GOODS, MACHINES, RECIPES, HAND, LOGISTICS, AREA, AREAS, defOf } = D;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const nf = d => new Intl.NumberFormat('de-DE', { maximumFractionDigits: d }),
  N0 = nf(0),
  N1 = nf(1),
  N2 = nf(2);
const UNITS = [
  [1e18, 'Trio.'],
  [1e15, 'Brd.'],
  [1e12, 'Bio.'],
  [1e9, 'Mrd.'],
  [1e6, 'Mio.']
];
export function fmt(n) {
  n = n || 0;
  if (Math.abs(n) < 10 && n % 1) return N1.format(n);
  if (Math.abs(n) < 1e6) return N0.format(Math.floor(n));
  for (const [v, u] of UNITS)
    if (Math.abs(n) >= v) {
      const q = Math.floor((n / v) * 100) / 100;
      return (q >= 100 ? N0 : q >= 10 ? N1 : N2).format(q) + ' ' + u;
    }
}
const time = s => (s >= 3600 ? `${Math.floor(s / 3600)} Std. ${Math.floor((s % 3600) / 60)} Min.` : s >= 60 ? `${Math.floor(s / 60)} Min.` : `${Math.round(s)} Sek.`);
const pct = (a, b) => Math.max(0, Math.min(100, b ? (a / b) * 100 : 0)).toFixed(1);
const meter = (k, cls = '') => `<span class="meter ${cls}"><i style="width:${Math.max(0, Math.min(100, k * 100)).toFixed(1)}%"></i></span>`;
const btn = (act, label, { cls = '', off = false, ic = '' } = {}) =>
  `<button class="btn ${cls}${off ? ' off' : ''}" data-do="${act}"${off ? ' aria-disabled="true"' : ''}>${ic ? icon(ic) : ''}<span>${label}</span></button>`;

// Kleiner Abgleich: alter und neuer Baum, nur Unterschiede landen im Dokument
function morph(a, b) {
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) {
    a.replaceWith(b);
    return;
  }
  if (a.nodeType === 3) {
    if (a.data !== b.data) a.data = b.data;
    return;
  }
  if (a.nodeType !== 1) return;
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name) && name !== 'data-keep') a.removeAttribute(name);
  if (a.nodeName === 'svg' ? a.innerHTML === b.innerHTML : false) return;
  if (a === document.activeElement && a.nodeName === 'INPUT') return;
  const A = [...a.childNodes],
    B = [...b.childNodes];
  for (let i = 0; i < B.length; i++)
    if (A[i]) morph(A[i], B[i]);
    else a.appendChild(B[i]);
  for (let i = B.length; i < A.length; i++) A[i].remove();
}
const put = (el, html) => {
  if (el._h === html) return;
  el._h = html;
  const t = document.createElement('div');
  t.innerHTML = html;
  const A = [...el.childNodes],
    B = [...t.childNodes];
  for (let i = 0; i < B.length; i++)
    if (A[i]) morph(A[i], B[i]);
    else el.appendChild(B[i]);
  for (let i = B.length; i < A.length; i++) A[i].remove();
};

export class UI {
  constructor(g) {
    this.g = g;
    const $ = id => document.getElementById(id);
    for (const k of ['hud', 'tools', 'toasts', 'dock', 'bar', 'sheet', 'pointer', 'modal', 'world', 'fps']) this[k] = $(k);
    this.panel = null;
    this.tab = { bauen: 'foerdern', forschung: 'a' };
    this.bubs = [];
    this.plusses = [];
    this.gates = [];
    this.modals = [];
    this.pics = {};
    this.acc = 0;
    this.pointer.innerHTML =
      `<svg viewBox="0 0 48 48"><path d="M18 4c3 0 4.500 2 4.500 4.500V20l2-1c2.500-1 4 .500 4.500 2 2.500-1.500 4.500 0 5 2 2.500-1 5 .500 5 3.500V34c0 7-4 11-11 11h-3c-5 0-8-2.500-10.500-7L9 29c-1.500-3 2-6 5-3l-.500.500V8.500C13.500 6 15 4 18 4z" fill="#ffe3a0" stroke="#3a2208" stroke-width="2.500" stroke-linejoin="round"/></svg>`.replace(
        /\.500/g,
        '.5'
      );
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-do]');
      if (!b) return;
      const [act, ...arg] = b.dataset.do.split(':');
      this.g.sound.wake();
      if (b.getAttribute('aria-disabled') === 'true') {
        this.g.sound.play('nein');
        this.g.act('grund', [act, ...arg]);
        return;
      }
      this.g.act(act, arg, b);
      this.refresh();
    });
    document.addEventListener('input', e => {
      const k = e.target.dataset?.set;
      if (k) this.g.setting(k, Number(e.target.value));
    });
  }
  static face(w) {
    return portrait(w);
  }
  get s() {
    return this.g.sim;
  }
  // ── Fenster ────────────────────────────────────────────────────────────────
  open(name, arg) {
    if (this.panel?.name === name && this.panel.arg === arg) return;
    const again = !!this.panel;
    this.panel = { name, arg };
    if (!again) {
      this.sheet.classList.remove('on');
      void this.sheet.offsetWidth;
    }
    this.sheet.innerHTML = '';
    this.sheet._h = null;
    this.sheet.classList.add('on');
    document.body.classList.add('open');
    this.refresh(true);
    this.toOpen();
  }
  // Forschung öffnet dort, wo es weitergeht
  toOpen() {
    if (this.panel?.name !== 'forschung') return;
    const b = this.sheet.querySelector('.body'),
      n = b.querySelector('.node:not(.done)');
    b.scrollTop = n ? Math.max(0, n.offsetTop - b.offsetTop - 60) : 0;
  }
  close() {
    if (!this.panel) return false;
    this.panel = null;
    this.sheet.classList.remove('on');
    document.body.classList.remove('open');
    this.g.select(null);
    return true;
  }
  refresh(force) {
    this.drawHud();
    if (this.panel) {
      const f = this[this.panel.name];
      const out = f?.call(this, this.panel.arg);
      if (!out) {
        this.close();
        return;
      }
      this.sheet.classList.toggle('small', !!out.small);
      put(
        this.sheet,
        `<div class="head"><div class="grow">${out.title}</div><button class="x" data-do="zu" aria-label="Schließen">${icon('zu')}</button></div>${out.tabs || ''}<div class="body">${out.body}</div>`
      );
    }
    this.drawBar();
  }
  pic(name, lvl = 1) {
    const k = name + lvl;
    if (!this.pics[k]) {
      this.pics[k] = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
      this.g.wantPic(name, lvl, url => {
        this.pics[k] = url;
      });
    }
    return `<img alt="" src="${this.pics[k]}">`;
  }

  cost({ money = 0, gears = 0, goods = {} }) {
    const s = this.s.s,
      o = [];
    if (money) o.push(`<span class="${s.money < money ? 'no' : ''}">${icon('taler')}<span class="num">${fmt(money)}</span></span>`);
    if (gears) o.push(`<span class="${s.gears < gears ? 'no' : ''}">${icon('rad')}<span class="num">${gears}</span></span>`);
    for (const g in goods) {
      const h = Math.floor(s.depot[g] || 0);
      o.push(`<span class="${h < goods[g] ? 'no' : ''}">${goodSvg(g)}<span class="num">${h < goods[g] ? fmt(h) + '/' : ''}${fmt(goods[g])}</span></span>`);
    }
    return `<div class="cost">${o.join('')}</div>`;
  }

  // ── Kopf, Ziele, Leisten ───────────────────────────────────────────────────
  badges() {
    const S = this.s,
      s = S.s;
    const ready =
      (this._rt = (this._rt || 0) + 1) % 4 === 1 || this._rr === undefined ? (this._rr = D.RESEARCH_IDS.filter(id => S.researchState(id) === 'ready').length) : this._rr;
    const can = o => Math.floor(s.depot[o.g] || 0) + o.have >= o.n;
    const story = PERSON_IDS.filter(w => {
      const q = S.storyOf(w);
      return q?.open && Object.entries(q.part.g).every(([g, n]) => (s.depot[g] || 0) + (q.have[g] || 0) >= n);
    }).length;
    const area = S.nextArea(),
      week = S.weeklyState().filter(w => w.ready).length;
    return {
      forschung: ready,
      auftraege: s.orders.filter(can).length + story + (s.big && Object.entries(s.big.g).every(([g, n]) => (s.depot[g] || 0) + (s.big.have[g] || 0) >= n) ? 1 : 0),
      helfer: D.HELPER_IDS.filter(h => s.plans[h] && s.gears >= S.helperCost(h) && (s.helpers[h] || 0) < D.HELPER_MAX).length,
      werk:
        (area && s.money >= S.areaCost(area.id) ? 1 : 0) +
        week +
        (s.patents && Object.keys(D.PATENTS).some(k => (s.patentLvl[k] || 0) < D.PATENTS[k].max && s.patents >= D.PATENTS[k].cost(s.patentLvl[k] || 0)) ? 1 : 0)
    };
  }
  drawHud() {
    const S = this.s,
      s = S.s,
      g = nearGoal(S),
      far = farGoal(S),
      B = this.badges(),
      tut = g.tutorial;
    const net = S.nets.filter(n => n.boilers.length || (n.valve && s.valve > 0)).sort((a, b) => b.users.length - a.users.length)[0],
      P = net ? Math.min(1.25, net.P) : null;
    const hot = s.demand;
    if (this.goalWas !== undefined && this.goalWas !== g.text) {
      this.hud.querySelector('.goal')?.classList.remove('done');
      this.goalFlash = performance.now();
      this.g.goalDone(this.goalWas, this.goalTut);
    }
    this.goalWas = g.text;
    this.goalTut = tut;
    put(
      this.hud,
      `<div class="row"><button class="cash plate" data-do="fenster:lager" aria-label="Lagerbestand öffnen">${icon('taler')}<span><b class="num">${fmt(this.g.shown ?? s.money)}</b><small class="num">${S.rate >= 0.05 ? '+' + fmt(S.rate) + ' / Sek.' : 'Taler'}</small></span></button>
      ${s.gears || S.kinds.size > 3 ? `<button class="chip plate" data-do="fenster:helfer" aria-label="Seltene Zahnräder">${icon('rad')}<span class="num">${fmt(s.gears)}</span></button>` : ''}
      ${P !== null ? `<button class="chip plate ${P < 0.6 && net.demand ? 'low' : ''}" data-do="fenster:dampf" aria-label="Dampfdruck"><svg class="gauge" viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" fill="#f3e7cb" stroke="#c98a30" stroke-width="2.5"/><path d="M6.500 22a11 11 0 0 1 0-12" stroke="#d9503c" stroke-width="2.5" fill="none"/><path d="M10.500 6.500a11 11 0 0 1 15 15.500" stroke="#4f9a6d" stroke-width="2.5" fill="none"/><line x1="16" y1="17" x2="16" y2="7" stroke="#2a1a08" stroke-width="2.4" stroke-linecap="round" style="transform-origin:16px 16px;transform:rotate(${(-120 + Math.min(1, P) * 200).toFixed(0)}deg)"/></svg><span class="num pc">${Math.round(Math.min(1, P) * 100)} %</span></button>` : ''}</div>
      <button class="goal plate ${performance.now() - (this.goalFlash || -9e9) < 800 ? 'done' : ''}" data-do="ziel"><b>${esc(g.text)}</b>${g.need > 1 ? `<span class="flex" style="margin-top:6px">${meter(g.have / g.need)}<small class="num" style="margin:0">${g.percent ? g.have + ' %' : fmt(g.have) + ' / ' + fmt(g.need)}</small></span>` : ''}${tut || this.goalOpen ? `<small>${esc(g.tip || '')}</small>` : ''}${tut ? '' : `<span class="far"><span>${esc(far.text)}</span>${meter(far.k, 'thin')}</span>`}</button>
      ${hot ? `<button class="chip plate" data-do="fenster:lager">${goodSvg(hot.good)}<span class="small">Gefragt: doppelter Preis, <span class="num">${Math.max(0, Math.ceil((hot.until - s.tick) / 10))} s</span></span></button>` : ''}`
    );
    const dot = n => (n ? `<i class="dot" style="font-style:normal">${n}</i>` : ''),
      late = s.tut >= TUTORIAL.length || s.prestiges,
      open = this.panel?.name,
      here = !open || open === 'maschine' ? '' : open === 'plaene' ? 'bauen' : ['bauen', 'forschung', 'auftraege', 'helfer'].includes(open) ? open : 'werk';
    put(
      this.dock,
      (late
        ? [
            ['forschung', 'Forschung'],
            ['auftraege', 'Aufträge'],
            ['bauen', 'Bauen'],
            ['helfer', 'Helfer'],
            ['werk', 'Werk']
          ]
        : [
            ['bauen', 'Bauen'],
            ['werk', 'Werk']
          ]
      )
        .map(
          ([k, t]) =>
            `<button class="${k === 'bauen' ? 'main' : ''}${here === k ? ' on' : ''}" data-do="fenster:${k}" id="b-${k}"${here === k ? ' aria-current="true"' : ''}><span class="face">${k === 'bauen' ? wheel : ''}${bigIcon(k)}</span><span class="lb">${t}</span>${k === 'bauen' ? '' : dot(B[k])}</button>`
        )
        .join('')
    );
    this.dock.className = 'plate';
    const belts = s.tut >= 3 || s.prestiges;
    put(
      this.tools,
      belts
        ? `<button class="plate" data-do="modus:belt" id="t-belt" aria-label="Förderband ziehen">${bigIcon('band')}<span class="lb">Band</span></button><button class="plate" data-do="modus:pipe" id="t-pipe" aria-label="Rohr ziehen">${bigIcon('rohr')}<span class="lb">Rohr</span></button><button class="plate" data-do="modus:erase" aria-label="Abreißen">${bigIcon('abriss')}<span class="lb">Abriss</span></button><button class="plate" data-do="undo" aria-label="Rückgängig" ${S.undoStack.length ? '' : 'disabled'}>${bigIcon('zurueck')}<span class="lb">Zurück</span></button>`
        : ''
    );
  }
  drawBar() {
    const m = this.g.mode;
    document.body.classList.toggle('busy', !!m && m.type !== 'photo');
    document.body.classList.toggle('photo', m?.type === 'photo');
    this.bar.classList.toggle('on', !!m);
    this.bar.classList.toggle('plate', true);
    if (!m) {
      this.bar._h = null;
      this.bar.innerHTML = '';
      return;
    }
    const S = this.s,
      A = (act, ic, label, cls = '', off) => btn(act, label, { ic, cls, off }),
      undo = A('undo', 'zurueck', 'Zurück', '', !S.undoStack.length),
      stop = A('fertig', 'zu', 'Fertig');
    const info = (i, t, sub, bad) => `<div class="info">${i}<div class="grow"><b>${t}</b><small class="${bad ? 'badc' : ''}">${sub}</small></div></div>`,
      coin = c => `${fmt(c)} Taler`;
    let h = '';
    if (m.type === 'build') {
      const def = defOf(m.t),
        c = m.move ? 0 : S.cost(m.t),
        poor = !m.move && S.s.money < c,
        e = m.error || (poor ? `Es fehlen ${coin(c - S.s.money)}` : '');
      h =
        info(
          '',
          def.name + (m.move ? ' verschieben' : ''),
          e || (m.move ? this.site(m) || 'Zieh die Maschine an ihren Platz' : `${coin(c)}. ${this.site(m) || 'Zieh die Maschine an ihren Platz'}`),
          e
        ) +
        `<div class="acts">${A('fertig', 'zu', m.move ? 'Lassen' : 'Fertig')}${A('drehen', 'drehen', 'Drehen')}${undo}${A('setzen', 'haken', m.move ? 'Hinstellen' : 'Bauen', 'go', !!e)}</div>`;
    } else if (m.type === 'belt' || m.type === 'pipe') {
      const pl = this.g.view.ghost?.plan,
        poor = pl && S.s.money < pl.cost;
      h =
        info(
          '',
          m.type === 'belt' ? 'Förderband' : 'Rohrleitung',
          pl?.list.length
            ? `${pl.list.length} Felder, ${coin(pl.cost)}${pl.error ? '. ' + pl.error : ''}`
            : m.type === 'belt'
              ? 'Zieh von der Maschine bis zum Ziel. Zwei Finger bewegen die Kamera.'
              : 'Verbinde Kessel, Pumpe und Maschinen. Rohre dürfen unter Bändern liegen.',
          poor || pl?.error
        ) +
        `<div class="acts">${stop}${A(m.type === 'belt' ? 'modus:pipe' : 'modus:belt', m.type === 'belt' ? 'rohr' : 'band', m.type === 'belt' ? 'Rohr' : 'Band')}${A('modus:erase', 'abriss', 'Abriss')}${undo}</div>`;
    } else if (m.type === 'erase')
      h =
        info('', 'Abreißen', 'Tippe oder zieh über alles, was weg soll. Du bekommst den vollen Preis zurück.') +
        `<div class="acts">${stop}${A('modus:belt', 'band', 'Band')}${undo}</div>`;
    else if (m.type === 'copy')
      h = m.area
        ? info('', 'Bauplan speichern', `${m.n} Teile ausgewählt`) +
          `<div class="flex"><input class="txt" id="lname" maxlength="24" value="${esc(m.name)}" aria-label="Name des Bauplans">${btn('planspeichern', 'Speichern', { cls: 'go' })}${btn('fertig', '', { ic: 'zu', cls: 'sq' })}</div>`
        : info('', 'Anlage kopieren', 'Zieh einen Rahmen um die Maschinen, die in den Bauplan sollen.') + `<div class="acts">${stop}</div>`;
    else if (m.type === 'layout') {
      const pl = m.plan,
        poor = S.s.money < pl.cost,
        none = pl.list.every(p => !p.ok) && !pl.pipes.list.length;
      h =
        info(
          '',
          esc(m.l.name),
          none ? 'Hier passt nichts davon hin' : poor ? `Es fehlen ${coin(pl.cost - S.s.money)}` : `${coin(pl.cost)}${pl.bad ? `, ${pl.bad} Teile passen nicht` : ''}`,
          none || poor
        ) + `<div class="acts">${stop}${A('drehen', 'drehen', 'Drehen')}${undo}${A('setzen', 'haken', 'Bauen', 'go', none || poor)}</div>`;
    } else if (m.type === 'photo')
      h = `<div class="acts">${stop}${A('foto:zeit', 'uhr', 'Tageszeit')}${A('foto:wetter', 'dampf', 'Wetter')}${A('foto:los', 'foto', 'Auslösen', 'go')}</div>`;
    put(this.bar, h);
  }

  site(m) {
    const o = this.s.site(m.t, m.x, m.z, m.d, m.move ? this.s.get(m.move) : null),
      nm = b => (b ? b.def.name : '');
    if (m.t === 'arm')
      return o.from && o.to
        ? `Greift bei ${nm(o.from)}, legt ab bei ${nm(o.to)}`
        : o.from
          ? `Greift bei ${nm(o.from)}. Am Ziel steht noch nichts`
          : o.to
            ? `Legt ab bei ${nm(o.to)}. Hinter ihm fehlt die Quelle`
            : 'Grün ist das Ziel, Gelb die Quelle';
    const good = o.good ? `Fördert hier ${GOODS[o.good].name}` : '',
      st = o.steam === undefined ? '' : o.steam ? 'Rohrnetz ist angeschlossen' : 'Hier liegt noch kein Rohr';
    return [good, st].filter(Boolean).join('. ');
  }

  // ── Bauen ──────────────────────────────────────────────────────────────────
  bauen() {
    const S = this.s,
      cat = this.tab.bauen,
      list = [...D.MACHINE_IDS, ...Object.keys(LOGISTICS).filter(t => t !== 'kreuzung')].filter(t => defOf(t).cat === cat),
      want = TUTORIAL[S.s.tut]?.at;
    const locked = t => {
      const d = defOf(t);
      return S.available(t) ? '' : d.area && !S.s.areas.includes(d.area) ? AREA[d.area].name : 'Forschung: ' + D.RESEARCH[d.need].name;
    };
    const isNew = c => [...D.MACHINE_IDS, 'arm', 'weiche', 'lager'].some(t => defOf(t).cat === c && S.available(t) && !S.count(t) && S.s.tut >= 5 && defOf(t).need);
    const card = t => {
      const d = defOf(t),
        l = locked(t),
        c = S.cost(t),
        act = t === 'band' ? 'modus:belt' : t === 'rohr' ? 'modus:pipe' : 'baue:' + t;
      return `<button class="card build ${l ? 'lock' : S.s.money < c ? 'poor' : ''} ${want?.[1] === t ? 'btn-want' : ''}" id="c-${t}" data-do="${l ? 'gesperrt:' + t : act}"><span class="pic">${this.pic(t === 'rohr' ? 'rohrbild' : t)}</span><b>${d.name}</b><span class="price">${l ? `<small>${l}</small>` : `<span class="num">${fmt(c)} Taler</span><small>${d.text}</small>`}</span></button>`;
    };
    return {
      title: '<h2>Bauen</h2>',
      tabs: `<div class="tabs">${D.CATS.map(([k, n]) => `<button class="tab ${k === cat ? 'on' : ''}" data-do="reiter:bauen:${k}">${n}${isNew(k) && k !== cat ? '<i class="dot" style="min-width:12px;height:12px;padding:0"></i>' : ''}</button>`).join('')}</div>`,
      body: `<div class="grid">${list.map(card).join('')}</div>${cat === 'logistik' && S.s.tut >= 5 ? `<div class="mt">${btn('fenster:plaene', 'Baupläne für ganze Anlagen', { cls: 'wide', ic: 'kopie' })}</div>` : ''}`
    };
  }
  plaene() {
    const L = this.s.s.layouts;
    return {
      title: '<h2>Baupläne</h2><small>Ganze Anlagen kopieren und mit einem Tipp wieder aufbauen</small>',
      body: `${btn('modus:copy', 'Anlage auswählen', { cls: 'go wide', ic: 'kopie' })}<div class="list mt">${L.map(l => `<div class="item"><div class="grow"><b>${esc(l.name)}</b><small>${l.w} × ${l.h} Felder, ${l.parts.length} Teile${l.pipes.length ? `, ${l.pipes.length} Rohre` : ''}</small></div>${btn('planbauen:' + l.id, 'Bauen')}${btn('planweg:' + l.id, '', { ic: 'abriss', cls: 'sq' })}</div>`).join('') || '<p class="dim">Noch kein Bauplan gespeichert. Wähle eine Anlage, die gut läuft, und bau sie woanders noch einmal.</p>'}</div>`
    };
  }

  // ── Eine Maschine ──────────────────────────────────────────────────────────
  status(b) {
    const S = this.s,
      g = b.miss && GOODS[b.miss].name;
    if (b.off) return ['stop', icon('aus'), 'Ausgeschaltet'];
    const w = b.state !== RUN && S.wrong(b);
    if (w) return ['stop', goodSvg(w), `${GOODS[w].name} blockiert das Band. Hier wird das nicht gebraucht`];
    if (b.def.kind === 'boiler')
      return b.state === MISSING
        ? ['stop', goodSvg('kohle'), 'Kein Feuer. Der Kessel braucht Kohle']
        : b.state === NO_WATER
          ? ['stop', icon('wasser'), 'Kein Wasser. Schließ eine Pumpe an']
          : [
              'run',
              icon('dampf'),
              `Liefert ${N1.format(b.steamOut * b.net.water)} Dampf${b.net.water < 0.99 ? `, Wasser reicht nur für ${Math.round(b.net.water * 100)} %` : ''}`
            ];
    if (b.def.kind === 'pump') return ['run', icon('wasser'), `Pumpt ${N1.format(b.waterOut)} Wasser`];
    if (b.state === MISSING) return ['stop', goodSvg(b.miss), `Wartet auf ${g}`];
    if (b.state === NO_STEAM) return ['stop', icon('dampf'), 'Kein Dampf im Rohrnetz'];
    if (b.state === FULL) return ['stop', icon('voll'), 'Ausgang voll. Führe die Ware ab'];
    if (b.state === RUN) return b.use && b.f < 0.98 ? ['stop', icon('dampf'), `Läuft mit ${Math.round(b.f * 100)} % Dampf`] : ['run', icon('haken'), 'Läuft'];
    return ['stop', icon('ruhe'), b.def.kind === 'miner' && !b.r ? 'Kein Vorkommen darunter' : 'Bereit'];
  }
  maschine(id) {
    const S = this.s,
      b = S.get(id);
    if (!b) return null;
    if (HAND[b.t]) return this.hand(b);
    const d = b.def,
      isM = b.t in MACHINES,
      up = S.upgradeCost(b),
      head = `<h2>${d.name}</h2>${isM || b.t === 'lager' ? `<small><span class="pips">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= b.l ? 'on' : ''}"></i>`).join('')}</span> ${isM ? D.LEVEL_NAME[b.l] : `Fasst ${fmt(D.LAGER_CAP[b.l])} je Ware`}</small>` : ''}`;
    const move = `<div class="acts mt">${isM && b.busy && !d.out ? btn('kurbeln', 'Ankurbeln', { ic: 'kurbel' }) : isM ? btn('schalten', b.off ? 'Einschalten' : 'Ausschalten', { ic: 'aus' }) : ''}${btn('verschieben', 'Versetzen', { ic: 'verschieben' })}${btn('drehen1', 'Drehen', { ic: 'drehen' })}${btn('abriss1', 'Abreißen', { ic: 'abriss' })}</div>`;
    let h = '';
    if (isM) {
      const [cls, ic, txt] = this.status(b),
        r = b.rec,
        per = r ? ((r.n * b.spd * (b.use > 0 ? Math.max(0, Math.min(1, b.P)) : 1)) / r.t) * (1 + b.dbl) : 0,
        full = r ? ((r.n * b.spd) / r.t) * (1 + b.dbl) : 0;
      h += `<div class="status ${cls}">${ic}<span class="grow">${txt}</span></div>`;
      if (r)
        h += `<div class="flow mt">${Object.entries(r.in)
          .map(
            ([g, n]) =>
              `<div class="slot ${b.state === MISSING && b.miss === g ? 'miss' : ''}">${goodSvg(g)}<span class="num">${fmt(b.inv[g] || 0)} / ${n}</span><small>${GOODS[g].name}</small></div>`
          )
          .join(
            ''
          )}${Object.keys(r.in).length ? icon('pfeil') : ''}<div class="slot">${goodSvg(r.out)}<span class="num">${b.out}</span><small>${GOODS[r.out].name}</small></div></div><p class="small dim mt"><span class="num">${N2.format(b.state === RUN ? per : full)}</span> Stück im Wert von ${fmt((b.state === RUN ? per : full) * S.price(r.out))} Talern pro Sekunde${b.use ? `, braucht ${N1.format(b.use)} Dampf` : ''}</p>${meter(b.prog)}`;
      if (d.kind === 'boiler')
        h += `<div class="flow mt"><div class="slot ${b.state === MISSING ? 'miss' : ''}">${goodSvg('kohle')}<span class="num">${fmt(b.inv.kohle || 0)}</span><small>Kohle</small></div><div class="grow small dim">Verbraucht bis zu ${N2.format(b.burn)} Kohle pro Sek. und ${N1.format(b.waterUse)} Wasser. Bei halber Last nur die Hälfte.</div></div>`;
      const rec = S.recipesOf(b);
      if (rec.length > 1)
        h += `<h3 class="sec">Rezept</h3><div class="pick">${rec.map(k => `<button class="${b.r === k ? 'on' : ''}" data-do="rezept:${k}">${goodSvg(RECIPES[k]?.out || k)}${GOODS[RECIPES[k]?.out || k].name}</button>`).join('')}</div>`;
    } else if (b.t === 'lager') {
      h += `<p class="dim">${d.text}</p><div class="mt">${btn('fenster:lager', 'Bestand ansehen', { cls: 'wide', ic: 'lager' })}</div><div class="set mt"><label>Überschuss verkaufen<br><small class="dim">${b.keep ? 'Ist der Bestand voll, geht der Rest zum halben Preis weg' : 'Ist der Bestand voll, warten die Maschinen. Das spart Rohstoffe'}</small></label><button class="sw ${b.keep ? 'on' : ''}" role="switch" aria-checked="${b.keep}" aria-label="Überschuss verkaufen" data-do="zurueck"></button></div>`;
    } else if (b.t === 'rampe') {
      const all = Object.entries(S.s.depot).filter(([g, n]) => Math.floor(n) >= 1),
        sum = all.reduce((v, [g, n]) => v + Math.floor(n) * S.price(g), 0),
        keep = S.s.tut < 5 ? all.filter(([g]) => g !== 'kupfer') : all,
        sumK = keep.reduce((v, [g, n]) => v + Math.floor(n) * S.price(g), 0);
      h += `<p class="dim">${d.text}</p><h3 class="sec">Aus dem Bestand verkaufen</h3>${
        keep.length
          ? `<div class="list">${keep
              .sort((a, c) => S.price(c[0]) * c[1] - S.price(a[0]) * a[1])
              .slice(0, 6)
              .map(
                ([g, n]) =>
                  `<div class="item">${goodSvg(g)}<div class="grow"><b>${GOODS[g].name}</b><small class="num">${fmt(n)} Stück zu ${fmt(S.price(g))} Taler</small></div>${btn(`verkaufe:${g}:all`, `<span class="num">+${fmt(Math.floor(n) * S.price(g))}</span>`, { cls: g === 'kupferblech' && S.s.tut === 1 ? 'go flash' : '' })}</div>`
              )
              .join('')}</div>`
          : '<p class="dim">Der Bestand ist leer. Was über ein Band ankommt, wird sofort verkauft.</p>'
      }${S.s.tut >= 5 ? `<div class="set mt"><label>Jedes dritte Stück zurücklegen<br><small class="dim">Füllt den Bestand für Forschung und Aufträge</small></label><button class="sw ${b.keep ? 'on' : ''}" role="switch" aria-checked="${b.keep}" aria-label="Zurücklegen" data-do="zurueck"></button></div>` : ''}`;
    } else if (b.t === 'arm' || b.t === 'weiche') {
      const src = b.t === 'arm' ? S.at(b.x - [0, 1, 0, -1][b.d], b.z - [-1, 0, 1, 0][b.d]) : null,
        dst = b.t === 'arm' ? S.at(b.x + [0, 1, 0, -1][b.d], b.z + [-1, 0, 1, 0][b.d]) : null,
        need = b.t === 'arm' && src?.t === 'lager' && dst && dst.t !== 'rampe' && !(dst.t in MACHINES) && !b.flt,
        best = b.t === 'arm' && src?.t === 'lager' && dst?.t === 'rampe';
      if (b.t === 'arm')
        h += `<div class="status ${need || !src || !dst ? 'stop' : 'run'}">${icon(need ? 'filter' : 'pfeil')}<span class="grow">${src ? src.def.name : 'Nichts'} nach ${dst ? dst.def.name : 'nichts'}${need ? '. Wähle, was aus dem Lager kommen soll' : ''}</span></div>${best && !b.flt ? '<p class="small dim mt">Verkauft immer den wertvollsten Überschuss. Was Maschinen, Aufträge und Forschung brauchen, bleibt im Lager.</p>' : ''}`;
      else h += `<p class="dim">${d.text}</p>`;
      const goods = D.GOOD_IDS.filter(g => S.s.made[g] || g === b.flt || (S.s.depot[g] || 0) >= 1);
      h += `<h3 class="sec">Filter</h3><div class="pick wrap"><button class="${b.flt ? '' : 'on'}" data-do="filter:">${icon('filter')}${best ? 'Überschuss' : 'Alles'}</button>${goods.map(g => `<button class="${b.flt === g ? 'on' : ''}" data-do="filter:${g}">${goodSvg(g)}${GOODS[g].name}</button>`).join('')}</div>`;
    } else h += `<p class="dim">${d.text}</p>`;
    if (up) {
      const spd = isM ? D.LEVEL_SPEED[b.l + 1] / D.LEVEL_SPEED[b.l] : 0,
        poor = S.s.money < up.money || S.s.gears < up.gears;
      h += `<div class="card mt"><div class="flex"><div class="grow"><b>${isM ? D.LEVEL_NAME[b.l + 1] : 'Größeres Lager'}</b><div class="small dim">${isM ? `Arbeitet ${Math.round((spd - 1) * 100)} % schneller` : `Fasst ${fmt(D.LAGER_CAP[b.l + 1])} je Ware`}</div>${this.cost(up)}</div>${btn('ausbauen', 'Ausbauen', { cls: 'go', off: poor, ic: 'hoch' })}</div>${this.row(b)}</div>`;
    } else if (isM) {
      const r = this.row(b);
      if (r) h += `<div class="card mt">${r}</div>`;
    }
    if (isM && Object.keys(S.s.helpers).length) {
      const list = D.HELPER_IDS.filter(k => S.s.helpers[k] && (!D.HELPERS[k].only || D.HELPERS[k].only.includes(b.t)));
      h += `<h3 class="sec">Helfer</h3><div class="pick"><button class="${b.h ? '' : 'on'}" data-do="helferan:">${icon('ruhe')}Keiner</button>${list
        .map(k => {
          const at = S.helperAt(k);
          return `<button class="${b.h === k ? 'on' : ''}" data-do="helferan:${k}"><span style="height:44px;overflow:hidden;width:58px;display:grid;place-items:center">${this.pic('helfer_' + k).replace('<img', '<img style="height:58px"')}</span>${D.HELPERS[k].name}${at && at !== b ? '<span class="dim">vergeben</span>' : ''}</button>`;
        })
        .join('')}</div>${b.h ? `<p class="small dim">${this.fx(b.h)}</p>` : ''}`;
    }
    return { small: true, title: head, body: h + move };
  }
  // Mehrere gleiche Maschinen auf einmal ausbauen
  row(b) {
    if (!(b.t in MACHINES)) return '';
    const S = this.s,
      r = S.upgradeRow(b.t);
    if (!r || r.list.length < 2) return '';
    return `<div class="flex mt"><div class="grow"><b>${r.list.length} × ${b.def.name}</b><div class="small dim">Alle auf Stufe ${r.level}</div>${this.cost(r)}</div>${btn('allehoch', 'Alle ausbauen', { off: S.s.money < r.money || S.s.gears < r.gears, ic: 'hoch' })}</div>`;
  }
  // ── Rundgang ───────────────────────────────────────────────────────────────
  rundgang() {
    const S = this.s,
      list = S.troubles(),
      all = S.busyness(),
      why = o =>
        o.wrong
          ? `${GOODS[o.good].name} blockiert das Band`
          : o.why === MISSING
            ? `Zu wenig ${GOODS[o.good]?.name || 'Nachschub'}`
            : o.why === NO_STEAM
              ? 'Zu wenig Dampf'
              : o.why === NO_WATER
                ? 'Kein Wasser'
                : o.why === FULL
                  ? 'Ausgang voll'
                  : 'Ohne Arbeit',
      ic = o => (o.good ? goodSvg(o.good) : icon(o.why === NO_STEAM ? 'dampf' : o.why === NO_WATER ? 'wasser' : o.why === FULL ? 'voll' : 'ruhe'));
    return {
      small: true,
      title: `<h2>Rundgang</h2><small>Auslastung ${Math.round(all * 100)} %</small>`,
      body:
        meter(all, all > 0.8 ? 'ok' : '') +
        (list.length
          ? `<div class="list mt">${list
              .slice(0, 12)
              .map(
                o =>
                  `<div class="item">${ic(o)}<div class="grow"><b>${o.list.length > 1 ? o.list.length + ' × ' : ''}${defOf(o.t).name}</b><small>${why(o)}, läuft zu ${Math.round(o.load * 100)} %</small></div>${btn('zeig:' + o.k, 'Zeigen')}</div>`
              )
              .join('')}</div>`
          : `<p class="mt">${S.machines.length ? 'Alles läuft. Du kannst dir einen Tee machen.' : 'Noch steht keine Maschine in der Halle.'}</p>`)
    };
  }
  hand(b) {
    const S = this.s,
      t = b.t,
      l = S.s.hand[t],
      c = S.handCost(t),
      L = D.HAND_LEVELS[t],
      pw = S.handPower(t),
      next = c !== null ? L.power[l + 1] * (t === 'h_ventil' ? S.m.valve : S.m.hand) : 0,
      cu = Math.floor(S.s.depot.kupfer || 0);
    const act = {
      h_kohle: ['Schaufeln', `${fmt(pw)} Kohle je Schaufel`, `Kohle im Bestand: ${fmt(S.s.depot.kohle || 0)} von ${fmt(S.cap)}`, (S.s.depot.kohle || 0) >= S.cap],
      h_ventil: [
        'Aufdrehen',
        `${fmt(S.valvePower())} Dampf für ${D.VALVE_SECONDS} Sekunden`,
        S.s.valve > 0 ? `Druck hält noch ${Math.ceil(S.s.valve)} Sekunden` : 'Kein Restdruck im Netz',
        S.s.valve >= D.VALVE_MAX
      ],
      h_presse: ['Stanzen', `${fmt(pw)} Blech je Schlag`, `Kupferbarren im Bestand: ${fmt(cu)}, Bleche: ${fmt(S.s.depot.kupferblech || 0)}`, cu < 1]
    }[t];
    const tip = t === 'h_presse' && cu < 1 ? 'Keine Kupferbarren mehr. Ein Schmelzofen macht neue, ein Lager oder Aufträge brauchen sie auch.' : act[2];
    return {
      small: true,
      title: `<h2>${L.names[l]}</h2><small>${b.def.name}</small>`,
      body: `<p class="dim">${tip}</p><div class="mt">${btn('hand', `${act[0]}<br><span class="small" style="font-weight:600">${act[1]}</span>`, { cls: 'wide go', off: act[3], ic: t === 'h_ventil' ? 'dampf' : 'kurbel' })}</div>${c !== null ? `<div class="card mt"><div class="flex"><div class="grow"><b>${L.names[l + 1]}</b><div class="small dim">${fmt(next)} statt ${fmt(pw)}</div>${this.cost({ money: c })}</div>${btn('handauf', 'Verbessern', { cls: 'go' + (S.s.tut === 2 ? ' flash' : ''), off: S.s.money < c, ic: 'hoch' })}</div></div>` : '<p class="mt small ok">Besser geht es von Hand nicht.</p>'}`
    };
  }

  // ── Bestand, Dampf ─────────────────────────────────────────────────────────
  lager() {
    const S = this.s,
      s = S.s,
      list = D.GOOD_IDS.filter(g => (s.depot[g] || 0) >= 1 || Math.abs(S.flowAvg[g] || 0) > 0.01);
    return {
      title: `<h2>Lagerbestand</h2><small>Platz für ${fmt(S.cap)} je Ware</small>`,
      body: list.length
        ? `<div class="list">${list
            .map(g => {
              const n = s.depot[g] || 0,
                f = S.flowAvg[g] || 0;
              return `<div class="item">${goodSvg(g)}<div class="grow"><b>${GOODS[g].name}</b><small><span class="num">${fmt(n)}</span> Stück, ${fmt(S.price(g))} Taler${Math.abs(f) > 0.01 ? `, <span class="${f > 0 ? 'ok' : 'badc'} num">${f > 0 ? '+' : ''}${N2.format(f)}/s</span>` : ''}${s.demand?.good === g ? ', <span class="gold">gefragt</span>' : ''}</small>${meter(n / S.cap, 'thin')}</div>${btn(`verkaufe:${g}:10`, '10', { cls: 'xbtn', off: n < 1 })}${btn(`verkaufe:${g}:all`, 'Alle', { cls: 'xbtn', off: n < 1 })}</div>`;
            })
            .join('')}</div>`
        : '<p class="dim">Noch nichts da. Schaufle Kohle oder leite Waren in ein Lager.</p>'
    };
  }
  dampf() {
    const nets = this.s.nets.filter(n => n.boilers.length || n.pumps.length || n.users.length);
    return {
      small: true,
      title: '<h2>Dampfnetz</h2><small>Reicht der Dampf nicht, laufen alle langsamer. Kaputt geht nichts.</small>',
      body: `<div class="list">${nets.map((n, i) => `<div class="card"><div class="flex"><b class="grow">Netz ${i + 1}</b><span class="num ${n.P < 0.95 && n.demand ? 'badc' : 'ok'}">${Math.round(Math.min(1, n.P) * 100)} % Druck</span></div>${meter(Math.min(1, n.P), n.P >= 0.95 ? 'ok' : '')}<div class="stat"><span>Dampf erzeugt</span><b class="num">${N1.format(n.supply)}</b></div><div class="stat"><span>Dampf gebraucht</span><b class="num ${n.demand > n.supply + 0.05 ? 'badc' : ''}">${N1.format(n.demand)}</b></div><div class="stat"><span>Wasser</span><b class="num">${Math.round(n.water * 100)} %</b></div><div class="stat"><span>Angeschlossen</span><b>${n.boilers.length} Kessel, ${n.pumps.length} ${n.pumps.length === 1 ? 'Pumpe' : 'Pumpen'}, ${n.users.length} ${n.users.length === 1 ? 'Maschine' : 'Maschinen'}</b></div></div>`).join('') || '<p class="dim">Noch kein Kessel gebaut.</p>'}</div>`
    };
  }

  // ── Forschung ──────────────────────────────────────────────────────────────
  forschung() {
    const S = this.s,
      br = this.tab.forschung,
      n = S.s.research.length,
      ids = D.RESEARCH_IDS.filter(i => i[0] === br),
      cnt = b => D.RESEARCH_IDS.filter(i => i[0] === b && S.researchState(i) === 'ready').length;
    return {
      title: `<h2>Forschung</h2><small>${n} von 60 abgeschlossen${S.s.pin ? '. Waren für ' + D.RESEARCH[S.s.pin].name + ' bleiben liegen' : ''}</small>`,
      tabs: `<div class="tabs">${D.BRANCHES.map(([k, t]) => `<button class="tab ${k === br ? 'on' : ''}" data-do="reiter:forschung:${k}">${t}${k !== br && cnt(k) ? `<i class="dot" style="font-style:normal">${cnt(k)}</i>` : ''}</button>`).join('')}</div>`,
      body: ids
        .map(id => {
          const r = D.RESEARCH[id],
            st = S.researchState(id),
            miss = r.req.filter(q => !S.has(q));
          return `<div class="node ${st}"><div class="flex"><div class="grow"><h3>${r.name}</h3><div class="small dim">${r.text}</div>${st === 'done' ? '' : st === 'area' ? `<div class="small gold">Erst mit ${AREA[r.a].name}</div>` : st === 'locked' ? `<div class="small gold">Braucht ${miss.map(q => D.RESEARCH[q].name).join(' und ')}</div>` : ''}${st === 'done' ? '' : `<div style="margin-top:6px">${this.cost({ money: S.researchCost(id), goods: r.g })}</div>`}</div>${st === 'done' ? `<span class="ok">${icon('haken')}</span>` : st === 'ready' || st === 'open' ? (st === 'ready' ? btn('forsche:' + id, 'Forschen', { cls: 'go' }) : btn('merke:' + id, S.s.pin === id ? 'Vorgemerkt' : 'Vormerken', { cls: S.s.pin === id ? 'go' : '' })) : ''}</div></div>`;
        })
        .join('')
    };
  }

  // ── Aufträge ───────────────────────────────────────────────────────────────
  auftraege() {
    const S = this.s,
      s = S.s,
      r = S.rank(),
      next = D.FAME[r + 1],
      need = (g, n, h) => {
        const d = Math.floor(s.depot[g] || 0),
          ok = d + h >= n;
        return `<div class="slot ${ok ? '' : ''}">${goodSvg(g)}<span class="num ${ok ? 'ok' : ''}">${fmt(Math.min(n, d + h))} / ${fmt(n)}</span><small>${GOODS[g].name}</small></div>`;
      };
    const orders = s.orders
      .map(
        o =>
          `<div class="card person"><div class="flex">${portrait(o.who)}<div class="grow"><p>${esc(SMALL[o.who][o.say].replaceAll('{n}', o.n).replaceAll('{w}', D.many(o.g, o.n)))}</p>${this.reward(o)}</div></div><div class="flex mt">${need(o.g, o.n, o.have)}<span class="grow"></span>${btn('absage:' + o.id, 'Ablehnen')}${btn('liefere:' + o.id, 'Liefern', { cls: 'go', off: (s.depot[o.g] || 0) < 1 })}</div></div>`
      )
      .join('');
    const story = PERSON_IDS.map(w => {
      const q = S.storyOf(w),
        P = PEOPLE[w];
      if (!q)
        return `<div class="card person"><div class="flex">${portrait(w)}<div class="grow"><h3>${P.name}</h3><div class="small dim">${P.job}. Seine Geschichte ist erzählt.</div></div></div></div>`.replace(
          'Seine Geschichte ist erzählt',
          'Die Geschichte ist zu Ende erzählt'
        );
      const all = Object.entries(q.part.g).every(([g, n]) => (s.depot[g] || 0) + (q.have[g] || 0) >= n),
        any = Object.entries(q.part.g).some(([g, n]) => (q.have[g] || 0) < n && (s.depot[g] || 0) >= 1);
      return {
        all,
        open: q.open,
        h: `<div class="card person"><div class="flex">${portrait(w)}<div class="grow"><h3>${P.name}</h3><div class="small dim">${P.job}, Teil ${q.i + 1} von 6</div></div></div><p class="quote"><b>${q.part.title}.</b> ${q.part.text}</p>${this.reward(q.reward)}${
          q.open
            ? `<div class="flex wrap mt">${Object.entries(q.part.g)
                .map(([g, n]) => need(g, n, q.have[g] || 0))
                .join('')}<span class="grow"></span>${btn('geschichte:' + w, all ? 'Abschließen' : 'Liefern', { cls: 'go', off: !any && !all })}</div>`
            : `<p class="small gold mt">Braucht Waren aus: ${[
                ...new Set(
                  Object.keys(q.part.g)
                    .filter(g => !S.goodOpen(g))
                    .map(g => AREA[GOODS[g].a].name)
                )
              ].join(', ')}</p>`
        }</div>`
      };
    });
    const sorted = story.map((q, i) => (typeof q === 'string' ? { h: q, k: 3 } : { h: q.h, k: q.all && q.open ? 0 : q.open ? 1 : 2 })).sort((a, b) => a.k - b.k);
    return {
      title: `<h2>Aufträge</h2><small>${D.FAME_TITLES[r]}, Rang ${r}: +${r * 5} % Preise</small>`,
      body: `<div class="card"><div class="flex"><span class="gold">${icon('ansehen')}</span><div class="grow"><b>Ansehen ${fmt(s.fame)}${next ? ` von ${fmt(next)}` : ''}</b>${meter(next ? (s.fame - D.FAME[r]) / (next - D.FAME[r]) : 1)}</div></div></div>${
        s.big
          ? `<h3 class="sec">Großauftrag</h3><div class="card person big"><div class="flex">${portrait(s.big.who)}<div class="grow"><p>${esc(BIG_TEXT[s.big.who][s.big.say])}</p>${this.reward(s.big)}</div></div><div class="flex wrap mt">${Object.entries(
              s.big.g
            )
              .map(([g, n]) => need(g, n, s.big.have[g] || 0))
              .join(
                ''
              )}</div><div class="flex mt"><span class="grow"></span>${btn('grossabsage', 'Ablehnen')}${btn('grossliefere', 'Liefern', { cls: 'go', off: !Object.entries(s.big.g).some(([g, n]) => (s.big.have[g] || 0) < n && (s.depot[g] || 0) >= 1) })}</div></div>`
          : ''
      }${orders ? `<h3 class="sec">Kurze Aufträge</h3><div class="stack">${orders}</div>` : ''}<h3 class="sec">Aus der Stadt</h3><div class="stack">${sorted.map(q => q.h).join('')}</div>`
    };
  }
  reward(o) {
    return `<div class="cost" style="margin-top:5px"><span>${icon('taler')}<span class="num">${fmt(o.money)}</span></span><span>${icon('ansehen')}<span class="num">+${o.fame}</span></span>${o.gears ? `<span>${icon('rad')}<span class="num">${o.gears}</span></span>` : ''}${o.plan ? `<span>${icon('plan')}Bauplan</span>` : ''}</div>`;
  }

  // ── Helfer ─────────────────────────────────────────────────────────────────
  fx(h, lvl) {
    const H = D.HELPERS[h],
      k = D.helperPower(lvl || this.s.s.helpers[h] || 1),
      f = H.fx,
      P = v => Math.round(v * k * 100) + ' %',
      o = [];
    if (f.speed) o.push(`${P(f.speed)} schneller`);
    if (f.double) o.push(`${P(f.double)} Chance auf doppelte Ware`);
    if (f.steam) o.push(`${P(Math.min(0.9 / k, f.steam))} weniger Dampf`);
    if (f.coal) o.push(`${P(Math.min(0.9 / k, f.coal))} weniger Kohle`);
    if (f.out) o.push(`${P(f.out)} mehr Dampf`);
    if (f.aura) o.push(`Nachbarn bis ${f.r - 1} Felder ${P(f.aura)} schneller`);
    if (f.gears) o.push('findet manchmal Zahnräder');
    return o.join(', ');
  }
  helfer() {
    const S = this.s,
      s = S.s;
    return {
      title: `<h2>Mechanische Helfer</h2><small>${Object.keys(s.helpers).length} von ${D.HELPER_IDS.length} gebaut</small>`,
      body: `<p class="dim small">Baupläne und seltene Zahnräder findest du als Fundstücke im Werk und bei Aufträgen. Zugewiesen wird ein Helfer im Fenster einer Maschine.</p><div class="grid mt">${D.HELPER_IDS.map(
        h => {
          const H = D.HELPERS[h],
            l = s.helpers[h] || 0,
            p = s.plans[h] || 0,
            R = D.RARITY[H.r],
            c = S.helperCost(h),
            at = S.helperAt(h),
            max = l >= D.HELPER_MAX;
          return `<div class="card help ${l || p ? '' : 'no'}"><div class="pic">${this.pic('helfer_' + h)}</div><b>${l || p ? H.name : 'Unbekannt'}</b><span class="badge" style="color:${R.color};margin:5px 0">${R.name}</span>${l ? ` <span class="badge">Stufe ${l}</span>` : ''}<div class="small dim">${l || p ? `${H.text} ${this.fx(h, l || 1)}.${H.only ? ` Nur für ${H.only.map(t => MACHINES[t].name).join(' und ')}.` : ''}` : 'Der Bauplan fehlt noch.'}</div>${at ? `<div class="small gold">Arbeitet: ${at.def.name}</div>` : ''}${max ? '<div class="small ok mt">Voll ausgebaut</div>' : p ? `<div style="margin:8px 0">${this.cost({ gears: c })}</div>${btn('helferbau:' + h, l ? 'Verbessern' : 'Bauen', { cls: 'go wide', off: s.gears < c })}` : l ? '<div class="small dim mt">Für die nächste Stufe fehlt ein Bauplan.</div>' : ''}</div>`;
        }
      ).join('')}</div>`
    };
  }

  // ── Werk: alles Weitere ────────────────────────────────────────────────────
  werk() {
    const S = this.s,
      s = S.s,
      B = this.badges(),
      a = S.nextArea(),
      gain = S.patentGain(),
      late = s.tut >= 5 || s.prestiges,
      M = (k, ic, t, n) =>
        `<button class="plate" data-do="fenster:${k}">${icon(ic)}<span class="grow">${t}</span>${n ? `<i class="dot" style="font-style:normal;right:8px;top:8px">${n}</i>` : ''}</button>`;
    return {
      title: '<h2>Das Werk</h2>',
      body: `<div class="menu">${late ? M('bereiche', 'tor', 'Bereiche', a && s.money >= S.areaCost(a.id) ? 1 : 0) + M('grand', 'krone', 'Große Maschine') + M('patent', 'patent', 'Neues Patent', gain ? 0 : 0) + M('woche', 'kalender', 'Wochenziele', S.weeklyState().filter(w => w.ready).length) : ''}${M('erfolge', 'stern', 'Erfolge')}${M('lager', 'lager', 'Lagerbestand')}${late ? M('rundgang', 'filter', 'Rundgang', 0) : ''}${late ? M('plaene', 'kopie', 'Baupläne') : ''}${M('statistik', 'statistik', 'Statistik')}<button class="plate" data-do="modus:photo">${icon('foto')}<span class="grow">Fotomodus</span></button>${M('einstellungen', 'einstellungen', 'Einstellungen')}${this.g.debug ? M('debug', 'blitz', 'Debug') : ''}</div>`
    };
  }
  bereiche() {
    const S = this.s,
      next = S.nextArea();
    return {
      title: '<h2>Bereiche</h2>',
      body: `<div class="stack">${AREAS.map(a => {
        const open = S.s.areas.includes(a.id),
          can = next?.id === a.id,
          c = S.areaCost(a.id),
          k = S.world?.[a.id];
        return `<div class="card"><div class="flex"><div class="grow"><h3>${a.name}</h3><p class="small dim">${a.text}</p>${open ? '' : this.cost({ money: c })}</div>${open ? btn('gehe:' + a.id, 'Ansehen') : can ? btn('oeffne:' + a.id, 'Öffnen', { cls: 'go', off: S.s.money < c, ic: 'tor' }) : `<span class="dim">${icon('schloss')}</span>`}</div>${can ? meter(S.s.money / c) : ''}</div>`;
      }).join('')}</div>`
    };
  }
  grand() {
    const S = this.s,
      g = S.s.grand,
      W = S.grandWant(),
      open = S.s.areas.includes('guss') || S.s.prestiges,
      done = g.stage >= 6,
      st = D.GRAND_STAGES[g.stage],
      any = Object.entries(W).some(([k, n]) => (g.have[k] || 0) < n && (S.s.depot[k] || 0) >= 1);
    return {
      title: `<h2>Die Große Maschine</h2><small>${done ? `Sie läuft. Überdruck ${g.over}: +${g.over * 10} % Preise` : `${g.stage} von 6 Bauabschnitten`}</small>`,
      body: `<div class="flex" style="gap:5px">${D.GRAND_STAGES.map((q, i) => `<span class="meter ${i < g.stage ? 'ok' : ''}" style="flex:1;margin:0"><i style="width:${i < g.stage ? 100 : 0}%"></i></span>`).join('')}</div><h3 class="sec">${done ? 'Überdruck' : st.name}</h3><p>${done ? 'Jede Lieferung treibt den Druck höher und die Preise gleich mit. Ein Ende ist nicht vorgesehen.' : st.text}</p>${
        open
          ? `<div class="flow mt">${Object.entries(W)
              .map(
                ([k, n]) =>
                  `<div class="slot">${goodSvg(k)}<span class="num ${(g.have[k] || 0) >= n ? 'ok' : ''}">${fmt(g.have[k] || 0)} / ${fmt(n)}</span><small>${GOODS[k].name}</small></div>`
              )
              .join(
                ''
              )}</div><div class="mt">${btn('grandliefern', any ? 'Aus dem Bestand liefern' : 'Nichts Passendes im Bestand', { cls: 'go wide', off: !any })}</div><p class="small dim mt">Was hier verbaut ist, bleibt auch nach einem neuen Patent.</p>`
          : '<p class="gold mt">Der Bau beginnt, sobald die Gießerei offen ist.</p>'
      }<div class="mt">${btn('gehe:grand', 'Zum Hof', { cls: 'wide' })}</div>`
    };
  }
  patent() {
    const S = this.s,
      s = S.s,
      n = S.patentGain(),
      next = D.PATENT.base * (n + 1) ** (1 / D.PATENT.pow);
    return {
      title: `<h2>Neues Patent</h2><small>${s.patentsAll ? `${s.patentsAll} Patente, +${Math.round(s.patentsAll * D.PATENT.bonus * 100)} % Preise` : 'Neustart gegen dauerhafte Vorteile'}</small>`,
      body: `<div class="card"><p>Du meldest an, was du gelernt hast, verkaufst das Werk und fängst mit besseren Karten von vorn an.</p><div class="flex mt"><span class="gold">${icon('patent')}</span><div class="grow"><b>${n ? `${n} ${n === 1 ? 'Patent' : 'Patente'} warten` : 'Noch kein Patent in Reichweite'}</b><small class="dim">${fmt(s.earned)} von ${fmt(next)} Talern bis zum nächsten</small></div></div>${meter(n ? (s.earned - D.PATENT.base * n ** (1 / D.PATENT.pow)) / (next - D.PATENT.base * n ** (1 / D.PATENT.pow)) : s.earned / next)}<p class="small dim mt"><b class="ok">Bleibt:</b> Helfer, Zahnräder, Ansehen, Geschichten, Erfolge, Baupläne und die Große Maschine.<br><b class="badc">Geht:</b> Taler, Waren, Maschinen, Forschung und Bereiche.</p><div class="mt">${btn('patentfrage', 'Patent anmelden', { cls: 'go wide', off: n < 1 })}</div></div>
      <h3 class="sec">Patente einsetzen <span class="badge">${s.patents} frei</span></h3><div class="list">${Object.entries(D.PATENTS)
        .map(([k, p]) => {
          const l = s.patentLvl[k] || 0,
            max = l >= p.max,
            c = max ? 0 : p.cost(l);
          return `<div class="item"><div class="grow"><b>${p.name}</b><small>${p.text} Stufe ${l} von ${p.max}</small></div>${max ? `<span class="ok">${icon('haken')}</span>` : btn('patentkauf:' + k, `${c} ${c === 1 ? 'Patent' : 'Patente'}`, { cls: 'go', off: s.patents < c })}</div>`;
        })
        .join('')}</div>`
    };
  }
  erfolge() {
    const S = this.s,
      done = S.s.ach.length;
    return {
      title: `<h2>Erfolge</h2><small>${done} von 60, +${done} % Preise</small>`,
      body: `<div class="list">${D.ACHIEVEMENTS.map(a => ({ a, d: S.s.ach.includes(a.id), k: Math.min(1, S.metric(a.stat) / a.goal) }))
        .sort((x, y) => x.d - y.d || y.k - x.k)
        .map(
          ({ a, d, k }) =>
            `<div class="item"><span class="${d ? 'gold' : 'dim'}">${icon('stern')}</span><div class="grow"><b>${a.name}</b><small>${a.text}${d ? '' : ` <span class="num">${fmt(Math.min(S.metric(a.stat), a.goal))} / ${fmt(a.goal)}</span>`}</small>${d ? '' : meter(k, 'thin')}</div><span class="cost">${d ? `<span class="ok">${icon('haken')}</span>` : `<span>${icon('rad')}${a.gears}</span>`}</span></div>`
        )
        .join('')}</div>`
    };
  }
  woche() {
    const S = this.s;
    return {
      small: true,
      title: '<h2>Wochenziele</h2><small>Jeden Montag drei neue. Wer alle schafft, bekommt einen Bauplan.</small>',
      body: `<div class="list">${S.weeklyState()
        .map(
          w =>
            `<div class="item"><div class="grow"><b>${w.text.replace('{n}', fmt(w.n))}</b><small class="num">${fmt(Math.max(0, w.have))} von ${fmt(w.n)}</small>${meter(w.have / w.n, 'thin')}</div>${w.done ? `<span class="ok">${icon('haken')}</span>` : btn('woche:' + w.k, `${D.WEEKLY_GEARS[Math.min(2, S.s.weekly.got)]} Räder`, { cls: 'go', off: !w.ready })}</div>`
        )
        .join('')}</div>`
    };
  }
  statistik() {
    const S = this.s,
      s = S.s,
      t = s.stats,
      R = (a, b) => `<div class="stat"><span>${a}</span><b class="num">${b}</b></div>`,
      best = Object.entries(s.made)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10);
    return {
      title: '<h2>Statistik</h2>',
      body:
        R('Spielzeit', time(s.playTime)) +
        R('Umsatz insgesamt', fmt(s.earnedAll) + ' Taler') +
        R('Umsatz in diesem Werk', fmt(s.earned) + ' Taler') +
        R('Beste Leistung', fmt(s.best) + ' Taler pro Sek.') +
        R('Verkaufte Waren', fmt(t.sold)) +
        R('Maschinen', S.machines.length) +
        R('Förderbänder', S.belts.length) +
        R('Rohre', S.pipes.size) +
        R('Forschungen', `${s.research.length} von 60`) +
        R('Warenarten', `${S.kinds.size} von 40`) +
        R('Aufträge', fmt(t.orders)) +
        R('Fundstücke', fmt(t.finds)) +
        R('Patente', s.patentsAll) +
        R('Von Hand geschaufelt', fmt(t.shovel) + '-mal') +
        `<h3 class="sec">Meistgebaute Waren</h3><div class="list">${best.map(([g, n]) => `<div class="item">${goodSvg(g)}<b class="grow">${GOODS[g].name}</b><span class="num">${fmt(n)}</span></div>`).join('') || '<p class="dim">Noch nichts gebaut.</p>'}</div>`
    };
  }
  einstellungen() {
    const q = this.g.set,
      sl = (k, t) =>
        `<div class="set"><label for="s-${k}">${t}</label><input id="s-${k}" type="range" min="0" max="1" step="0.05" value="${q[k]}" data-set="${k}"></div>`,
      sw = (k, t, sub = '') =>
        `<div class="set"><label>${t}${sub ? `<br><small class="dim">${sub}</small>` : ''}</label><button class="sw ${q[k] ? 'on' : ''}" role="switch" aria-checked="${!!q[k]}" aria-label="${t}" data-do="schalter:${k}"></button></div>`;
    return {
      title: '<h2>Einstellungen</h2>',
      body:
        sl('ton', 'Geräusche') +
        sl('musik', 'Musik') +
        `<h3 class="sec">Grafik</h3><div class="pick wrap">${[
          ['auto', 'Automatisch'],
          ...Object.entries(TIERS)
            .filter(([k]) => k !== 'spar')
            .map(([k, t]) => [k, t.name])
        ]
          .map(
            ([k, t]) =>
              `<button style="min-height:48px;justify-content:center;font-size:14px;padding:6px 13px" class="${q.tier === k ? 'on' : ''}" data-do="stufe:${k}">${t}</button>`
          )
          .join('')}</div><p class="small dim">Gerade aktiv: ${TIERS[this.g.view.tier].name}</p>` +
        sw('spar', 'Energiesparmodus', '30 Bilder pro Sekunde, einfache Grafik') +
        sw('ruhig', 'Weniger Bewegung', 'Kein Regen, kein Wetterleuchten, kein Wackeln') +
        sw('vibrieren', 'Vibrieren beim Bauen') +
        sw('fps', 'Bildrate anzeigen') +
        `<div class="stack mt">${btn('einfuehrung', 'Einführung noch einmal zeigen', { cls: 'wide', ic: 'frage' })}${btn('neufrage', 'Spielstand löschen', { cls: 'wide bad', ic: 'abriss' })}</div><p class="small dim mt">Bedienung: Ziehen verschiebt, zwei Finger zoomen und drehen, lange drücken versetzt eine Maschine. Tastatur: WASD oder Pfeile bewegen, Q und E drehen die Kamera, Leertaste wählt, B baut, F Band, G Rohr, X Abriss, R dreht, Strg+Z nimmt zurück. Gamepad: A wählt, B zurück, X dreht, Y baut.</p>`
    };
  }
  debug() {
    return {
      title: '<h2>Debug</h2><small>Dieser Stand zählt nicht für die Ranglisten</small>',
      body: `<div class="menu">${[
        ['geld', 'Taler mal 100'],
        ['raeder', '100 Zahnräder'],
        ['waren', 'Alle Waren 500'],
        ['bereiche', 'Alle Bereiche'],
        ['forschung', 'Alle Forschungen'],
        ['helfer', 'Alle Helfer'],
        ['zeit1', 'Tempo normal'],
        ['zeit10', 'Tempo 10-fach'],
        ['zeit50', 'Tempo 50-fach'],
        ['stunde', 'Eine Stunde offline'],
        ['grand', 'Große Maschine weiter'],
        ['tut', 'Tutorial überspringen'],
        ['fund', 'Fundstück'],
        ['patent', 'Umsatz für 5 Patente'],
        ['uhr', 'Tageszeit weiter']
      ]
        .map(([k, t]) => `<button class="plate" data-do="debug:${k}">${t}</button>`)
        .join('')}</div><p class="mt small dim num">Tempo ${this.g.speed}-fach, ${this.s.machines.length} Maschinen, ${this.g.view.items} Waren sichtbar</p>`
    };
  }

  // ── Tafeln in der Mitte ────────────────────────────────────────────────────
  ask(html) {
    this.modals.push(html);
    if (this.modals.length === 1) this.showModal();
  }
  showModal() {
    const h = this.modals[0];
    this.modal.classList.toggle('on', !!h);
    this.modal.innerHTML = h ? `<div class="plate" role="dialog" aria-modal="true">${h}</div>` : '';
  }
  shut() {
    this.modals.shift();
    this.showModal();
  }
  intro() {
    this.ask(`<h1>Kesselwerk</h1>${INTRO.map(t => `<p>${t}</p>`).join('')}<div class="mt">${btn('tafelzu', 'Tor aufschließen', { cls: 'go wide' })}</div>`);
  }
  finale() {
    this.ask(`<h1>Die Große Maschine läuft</h1>${FINALE.map(t => `<p>${t}</p>`).join('')}<div class="mt">${btn('tafelzu', 'Weiterbauen', { cls: 'go wide' })}</div>`);
  }
  back(o) {
    const goods = Object.entries(o.goods)
      .sort((a, b) => Math.abs(b[1]) * GOODS[b[0]].v - Math.abs(a[1]) * GOODS[a[0]].v)
      .slice(0, 8);
    this.ask(
      `<h1>Das Werk lief weiter</h1><p class="dim">Du warst ${time(o.away)} weg.${o.capped ? ' Nach acht Stunden legt die Schicht die Arbeit nieder.' : ''} Ohne dich leistet das Werk ${Math.round(o.eff * 100)} %.</p><div class="big">${icon('taler')}<span class="num">+${fmt(o.money)}</span></div>${goods.length ? `<div class="flow mt">${goods.map(([g, n]) => `<div class="slot">${goodSvg(g)}<span class="num ${n > 0 ? 'ok' : 'badc'}">${n > 0 ? '+' : ''}${fmt(n)}</span></div>`).join('')}</div>` : ''}${o.finds ? `<p class="mt gold">${o.finds === 1 ? 'Ein Fundstück liegt' : o.finds + ' Fundstücke liegen'} in der Halle.</p>` : ''}<div class="mt">${btn('tafelzu', 'An die Arbeit', { cls: 'go wide' })}</div>`
    );
  }
  toast(html, ic = '', ms = 3200) {
    if (document.body.classList.contains('live')) return;
    const t = document.createElement('div');
    t.className = 'toast plate';
    t.innerHTML = ic + `<span>${html}</span>`;
    this.toasts.appendChild(t);
    while (this.toasts.children.length > 3) this.toasts.firstChild.remove();
    setTimeout(() => {
      t.classList.add('out');
      setTimeout(() => t.remove(), 260);
    }, ms);
  }

  // ── Zeichen über der Welt ──────────────────────────────────────────────────
  plus(x, y, z, text, big) {
    if (this.plusses.length > 14) return;
    const el = document.createElement('div');
    el.className = 'plus' + (big ? ' big' : '');
    el.textContent = text;
    this.world.appendChild(el);
    this.plusses.push({ el, x, y, z, t: 0 });
  }
  frame(dt) {
    const v = this.g.view,
      S = this.s,
      far = v.cam.dist > 34;
    for (const p of this.plusses) {
      p.t += dt;
      const q = v.project(p.x, p.y + p.t * 0.9, p.z);
      p.el.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px) translate(-50%,-50%)`;
      p.el.style.opacity = q.ok ? Math.min(1, (1.25 - p.t) * 3) : 0;
      if (p.t > 1.25) p.el.remove();
    }
    this.plusses = this.plusses.filter(p => p.t <= 1.25);
    // Was fehlt den Maschinen? Nur zeigen, wenn es länger als zwei Sekunden klemmt
    let n = 0;
    const max = v.touch ? 34 : 60,
      busy = this.g.mode?.type === 'photo' || (S.s.tut < 5 && !S.s.prestiges && S.machines.length < 2);
    if (!busy)
      for (const b of v.seen) {
        const bad = b.off || b.state === RUN ? 0 : b.state === MISSING || b.state === NO_STEAM || b.state === NO_WATER || b.state === FULL ? 1 : 0;
        b.badT = bad ? (b.badT || 0) + dt : 0;
        if (b.badT < 2 || n >= max) continue;
        const q = v.project(b.x + b.size / 2, (HEIGHT[b.t] || 1.5) + 0.1, b.z + b.size / 2);
        if (!q.ok) continue;
        const el = (this.bubs[n] ||= (() => {
            const d = document.createElement('div');
            this.world.appendChild(d);
            return d;
          })()),
          wrong = b.state === MISSING && S.wrong(b),
          key = b.state + (b.miss || '') + far + wrong;
        n++;
        if (el._k !== key) {
          el._k = key;
          el.className = `bub${b.state === FULL ? ' full' : ''}${wrong ? ' wrong' : ''}${far ? ' dotty' : ''}`;
          el.innerHTML = b.state === MISSING ? goodSvg(wrong || b.miss) : icon(b.state === NO_STEAM ? 'dampf' : b.state === NO_WATER ? 'wasser' : 'voll');
        }
        el.style.display = '';
        el.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px)`;
      }
    for (let i = n; i < this.bubs.length; i++)
      if (this.bubs[i].style.display !== 'none') {
        this.bubs[i].style.display = 'none';
        this.bubs[i]._k = null;
      }
    // Schilder an den Toren
    const next = S.nextArea(),
      gs = !busy && !this.g.mode && S.s.tut >= 5 && next ? v.world.gates.filter(q => q.id === next.id).slice(0, 1) : [];
    gs.forEach((q, i) => {
      const el = (this.gates[i] ||= (() => {
        const d = document.createElement('button');
        d.className = 'gate plate';
        this.world.appendChild(d);
        return d;
      })());
      const c = S.areaCost(q.id),
        h = `${AREA[q.id].name}<small>${icon('taler')}${fmt(c)}</small>`;
      if (el._h !== h) {
        el._h = h;
        el.innerHTML = h;
        el.dataset.do = 'fenster:bereiche';
      }
      const s = v.project(q.x, 2.6, q.z);
      el.style.display = s.ok && v.cam.dist < 48 && s.x > 90 && s.x < v.w - 90 && s.y > 70 ? '' : 'none';
      el.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px)`;
    });
    for (let i = gs.length; i < this.gates.length; i++) this.gates[i].style.display = 'none';
    this.point();
    this.acc += dt;
    if (this.acc > 0.25) {
      this.acc = 0;
      this.refresh();
    }
  }
  // Zeigender Finger im Tutorial
  point() {
    const S = this.s,
      t = TUTORIAL[S.s.tut],
      v = this.g.view,
      m = this.g.mode;
    let pos = null,
      hint = null;
    const dom = q => {
        const e = document.querySelector(q);
        if (!e) return null;
        const r = e.getBoundingClientRect();
        return r.width ? { x: r.left + r.width / 2, y: Math.min(r.top + r.height * 0.55, innerHeight - 44) } : null;
      },
      w = b => b && v.project(b.x + b.size / 2, 1, b.z + b.size / 2);
    if (t && !this.modals.length && !document.body.classList.contains('live')) {
      const [k, a] = t.at,
        find = x => [...S.b.values()].find(b => b.t === x),
        P = this.panel;
      if (k === 'hand') {
        hint = a;
        const flash = P?.name === 'maschine' && S.get(P.arg)?.t === a;
        pos = flash ? dom(S.s.tut === 2 ? '#sheet .flash' : '#sheet [data-do=hand]') : P ? dom('#sheet .x') : w(find(a));
      } else if (k === 'type') pos = P?.name === 'maschine' && S.get(P.arg)?.t === a ? dom('#sheet .flash') : P ? dom('#sheet .x') : w(find(a));
      else if (k === 'build')
        pos =
          m?.type === 'build'
            ? dom('[data-do=setzen]')
            : P?.name === 'bauen'
              ? this.tab.bauen === 'foerdern'
                ? dom('#c-' + a)
                : dom('#sheet .tab')
              : P
                ? dom('#sheet .x')
                : dom('#b-bauen');
      else if (k === 'tool') {
        if (m?.type === 'belt') {
          const from = find('schaufel'),
            to = find('rampe');
          if (from && to && !v.ghost) {
            const e = (performance.now() / 2600) % 1,
              z = Math.min(from.z + 1, to.z + 1),
              x0 = from.x + 2.5,
              f = Math.min(1, e * 1.2);
            pos = v.project(x0 + (to.x - x0 + 0.5) * f, 0.3, from.z + 0.5 + (to.z + 0.5 - from.z - 0.5) * f);
          }
        } else pos = P ? dom('#sheet .x') : dom('#t-belt');
      }
    }
    // Liegt das Ziel außerhalb des Bildes, fährt die Kamera hin
    if (t && !this.modals.length && !this.panel && !m && this.g.input && !this.g.input.p.size) {
      const [k, a] = t.at,
        b = k === 'build' ? { x: 2, z: 4, size: 2 } : k === 'tool' ? null : [...S.b.values()].find(b => b.t === a),
        p = b && k !== 'build' ? w(b) : null;
      if (p && (p.x < 40 || p.x > v.w - 40 || p.y < v.h * 0.24 || p.y > v.h * 0.84)) {
        this.lost = (this.lost || 0) + 1;
        if (this.lost > 45) {
          this.lost = 0;
          v.focus(b.x + 1 - (v.w > v.h ? 1 : 0), b.z + 1 - (v.w > v.h ? 1 : 0), Math.min(v.to.dist, 22));
        }
      } else this.lost = 0;
    }
    v.hint = hint;
    this.pointer.classList.toggle('on', !!pos);
    if (pos) this.pointer.style.transform = `translate(${pos.x.toFixed(0)}px,${pos.y.toFixed(0)}px)`;
  }
}
