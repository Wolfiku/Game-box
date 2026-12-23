// ── Kesselwerk: Eingabe ──────────────────────────────────────────────────────
// Finger, Maus, Tastatur und Gamepad landen in denselben wenigen Aktionen des Spiels.

const TAP = 9,
  HOLD = 480;
export class Input {
  constructor(g, canvas) {
    this.g = g;
    this.c = canvas;
    this.p = new Map();
    this.keys = new Set();
    this.vel = [0, 0];
    this.pad = {};
    this.axis = [0, 0];
    const on = (t, e, f, o) => t.addEventListener(e, f, o);
    on(canvas, 'pointerdown', e => this.down(e));
    on(canvas, 'pointermove', e => this.move(e));
    for (const k of ['pointerup', 'pointercancel']) on(canvas, k, e => this.upp(e, k === 'pointercancel'));
    on(
      canvas,
      'wheel',
      e => {
        e.preventDefault();
        if (e.ctrlKey || Math.abs(e.deltaY) >= Math.abs(e.deltaX)) g.view.zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.0024));
        else g.view.turn(-e.deltaX * 0.003);
      },
      { passive: false }
    );
    on(canvas, 'contextmenu', e => e.preventDefault());
    for (const k of ['gesturestart', 'gesturechange', 'dblclick']) on(document, k, e => e.preventDefault(), { passive: false });
    on(
      document,
      'touchmove',
      e => {
        if (!e.target.closest?.('.body,.tabs,.pick,#modal .plate,input')) e.preventDefault();
      },
      { passive: false }
    );
    on(window, 'keydown', e => this.key(e));
    on(window, 'keyup', e => this.keys.delete(e.code));
    on(window, 'blur', () => {
      this.keys.clear();
      this.p.clear();
    });
  }
  lift(q) {
    return q.touch ? Math.min(1, Math.hypot(q.x - q.sx, q.y - q.sy) / 90) * 58 : 0;
  } // Baustelle rückt über den Finger
  down(e) {
    this.g.sound.wake();
    this.g.used = 'zeiger';
    try {
      this.c.setPointerCapture(e.pointerId);
    } catch {}
    document.activeElement?.blur?.();
    const q = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      sx: e.clientX,
      sy: e.clientY,
      touch: e.pointerType === 'touch',
      t: performance.now(),
      moved: false,
      btn: e.button
    };
    this.p.set(e.pointerId, q);
    this.vel = [0, 0];
    clearTimeout(this.hold);
    if (this.p.size === 2) {
      this.stopDrag(true);
      const [a, b] = [...this.p.values()];
      a.moved = b.moved = true;
      this.pinch = this.span(a, b);
      return;
    }
    if (this.p.size > 2) return;
    const g = this.g,
      m = g.mode;
    q.kind = q.btn === 2 || q.btn === 1 ? 'turn' : 'pan';
    if (q.kind === 'pan' && m && m.type !== 'photo') {
      const h = g.view.ground(q.x, q.y);
      if (h) {
        if (m.type === 'build' || m.type === 'layout') {
          const w = m.type === 'build' ? g.sizeOf(m.t) : m.plan.w,
            d = m.type === 'build' ? w : m.plan.h;
          if (h.x > m.x - 0.9 && h.z > m.z - 0.9 && h.x < m.x + w + 0.9 && h.z < m.z + d + 0.9) {
            q.kind = 'ghost';
            q.ox = h.x - m.x - w / 2;
            q.oz = h.z - m.z - d / 2;
          }
        } else {
          q.kind = 'draw';
          g.drawStart(Math.floor(h.x), Math.floor(h.z));
        }
      }
    }
    // Langes Drücken zählt in kleinen Schritten. Ein Ruckler zählt nicht mit, sonst würde aus sofortigem Wischen ein Anheben
    if (!m && q.kind === 'pan') {
      let held = 0,
        last = performance.now();
      const step = () => {
        const t = performance.now();
        held += Math.min(t - last, 160);
        last = t;
        if (this.p.size !== 1 || q.moved || !this.p.has(q.id)) return;
        if (held < HOLD) {
          this.hold = setTimeout(step, 50);
          return;
        }
        q.moved = true;
        q.kind = 'none';
        g.longPress(q.x, q.y);
      };
      this.hold = setTimeout(step, 50);
    }
  }
  span(a, b) {
    return { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }
  move(e) {
    const q = this.p.get(e.pointerId),
      g = this.g;
    if (!q) return;
    const dx = e.clientX - q.x,
      dy = e.clientY - q.y;
    q.x = e.clientX;
    q.y = e.clientY;
    if (!q.moved && Math.hypot(q.x - q.sx, q.y - q.sy) > (q.touch ? TAP : 4)) {
      q.moved = true;
      clearTimeout(this.hold);
    }
    if (this.p.size === 2) {
      const [a, b] = [...this.p.values()],
        s = this.span(a, b),
        o = this.pinch;
      let da = s.a - o.a;
      if (da > Math.PI) da -= 2 * Math.PI;
      if (da < -Math.PI) da += 2 * Math.PI;
      g.view.zoom(o.d / Math.max(20, s.d));
      g.view.turn(da);
      g.view.pan(s.x - o.x, s.y - o.y);
      this.pinch = s;
      return;
    }
    if (this.p.size > 2 || !q.moved) return;
    if (q.kind === 'turn') {
      g.view.turn(-dx * 0.006);
      g.view.tilt(dy * 0.004);
    } else if (q.kind === 'pan') {
      g.view.pan(dx, dy);
      const t = performance.now(),
        w = Math.max(4, t - (q.lt || t - 16));
      q.lt = t;
      this.vel = [(dx / w) * 0.6 + this.vel[0] * 0.4, (dy / w) * 0.6 + this.vel[1] * 0.4];
    } else if (q.kind === 'ghost' || q.kind === 'draw') this.drag(q);
  }
  drag(q) {
    const g = this.g,
      h = g.view.ground(q.x, q.y - this.lift(q));
    if (!h) return;
    if (q.kind === 'ghost') g.ghostTo(h.x - q.ox, h.z - q.oz);
    else g.drawTo(Math.floor(h.x), Math.floor(h.z));
  }
  stopDrag(cancel) {
    for (const q of this.p.values())
      if (q.kind === 'draw') {
        this.g.drawEnd(cancel);
        q.kind = 'none';
      }
  }
  upp(e, cancel) {
    const q = this.p.get(e.pointerId);
    if (!q) return;
    this.p.delete(e.pointerId);
    clearTimeout(this.hold);
    if (this.p.size) {
      for (const r of this.p.values()) {
        r.kind = 'none';
      }
      return;
    }
    if (q.kind === 'draw') {
      this.g.drawEnd(cancel);
      return;
    }
    if (!q.moved && !cancel && q.btn === 0 && q.kind !== 'none') {
      this.g.tap(q.x, q.y);
      return;
    }
    if (!q.moved && q.btn === 2) this.g.back();
    if (q.kind !== 'pan' || performance.now() - (q.lt || 0) > 60) this.vel = [0, 0];
  }
  key(e) {
    const g = this.g;
    if (e.target.tagName === 'INPUT' && e.target.type !== 'range') {
      if (e.key === 'Enter') {
        e.target.blur();
        if (g.mode?.type === 'copy') g.act('planspeichern', []);
      }
      return;
    }
    if (e.metaKey || e.altKey) return;
    g.sound.wake();
    const c = e.code;
    if (e.ctrlKey) {
      if (c === 'KeyZ' || c === 'KeyY') {
        e.preventDefault();
        g.act('undo', []);
      }
      return;
    }
    const nav = g.ui.panel || g.ui.modals.length;
    if (/^Arrow|^Key[WASDQE]$|^(Page|Num)/.test(c)) {
      if (nav && /^Arrow/.test(c)) {
        e.preventDefault();
        this.focus({ ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[c]);
        return;
      }
      if (/^Arrow/.test(c)) e.preventDefault();
      this.keys.add(c);
      if (/^Arrow|^Key[WASD]$/.test(c)) this.steer();
      return;
    }
    if (e.repeat) return;
    if (c === 'Space' || c === 'Enter') {
      const f = document.activeElement;
      if (f?.matches?.('button,input')) {
        if (f.offsetParent && (nav || g.ui.bar.contains(f))) return;
        f.blur();
      }
      e.preventDefault();
      this.confirm();
    } else if (c === 'Escape') g.back();
    else if (c === 'KeyB') g.act('fenster', ['bauen']);
    else if (c === 'KeyF') g.act('modus', ['belt']);
    else if (c === 'KeyG') g.act('modus', ['pipe']);
    else if (c === 'KeyX') g.act('modus', ['erase']);
    else if (c === 'KeyR') g.act(g.mode ? 'drehen' : 'drehen1', []);
    else if (c === 'KeyV') g.act('fenster', ['forschung']);
    else if (c === 'KeyO') g.act('fenster', ['auftraege']);
    else if (c === 'KeyH') g.act('fenster', ['helfer']);
    else if (c === 'KeyU') g.act('ausbauen', []);
    else if (c === 'Equal' || c === 'NumpadAdd') g.view.zoom(0.85);
    else if (c === 'Minus' || c === 'NumpadSubtract') g.view.zoom(1.18);
  }
  // Tastatur und Gamepad arbeiten mit einem Zeiger in der Bildmitte
  steer() {
    this.g.used = 'zeiger-mitte';
  }
  confirm() {
    this.steer();
    this.g.confirm();
  }
  // Zum nächsten Knopf in dieser Richtung springen
  focus([dx, dy]) {
    const g = this.g,
      root = g.ui.modals.length ? g.ui.modal : g.ui.panel ? g.ui.sheet : g.mode ? g.ui.bar : document.body,
      all = [...root.querySelectorAll('button,input')].filter(b => b.offsetParent && !b.disabled),
      cur = all.includes(document.activeElement) ? document.activeElement : null;
    if (!all.length) return;
    let best = null,
      bd = 1e9;
    if (!cur) best = all.find(b => b.closest('.body')) || all[0];
    else {
      if (cur.type === 'range' && dx) {
        cur.value = Number(cur.value) + dx * 0.1;
        cur.dispatchEvent(new Event('input', { bubbles: true }));
        return;
      }
      const r = cur.getBoundingClientRect(),
        x = r.left + r.width / 2,
        y = r.top + r.height / 2;
      for (const b of all) {
        if (b === cur) continue;
        const q = b.getBoundingClientRect(),
          ex = q.left + q.width / 2 - x,
          ey = q.top + q.height / 2 - y,
          f = ex * dx + ey * dy,
          s = Math.abs(ex * dy) + Math.abs(ey * dx);
        if (f < 6) continue;
        const d = f + s * 2.2;
        if (d < bd) {
          bd = d;
          best = b;
        }
      }
    }
    if (best) {
      best.focus({ focusVisible: true, preventScroll: true });
      best.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      g.sound.play('klick');
    }
  }
  update(dt) {
    const v = this.g.view,
      k = this.keys,
      h = (a, b) => (k.has(a) || k.has(b) ? 1 : 0);
    if (!this.p.size && (this.vel[0] || this.vel[1])) {
      v.pan(this.vel[0] * dt * 1000, this.vel[1] * dt * 1000);
      const f = Math.exp(-dt * 5.5);
      this.vel = this.vel.map(q => (Math.abs(q * f) < 0.012 ? 0 : q * f));
    }
    let x = h('ArrowRight', 'KeyD') - h('ArrowLeft', 'KeyA'),
      y = h('ArrowDown', 'KeyS') - h('ArrowUp', 'KeyW'),
      z = 0;
    if (k.has('KeyQ')) v.turn(-dt * 1.7);
    if (k.has('KeyE')) v.turn(dt * 1.7);
    if (k.has('PageUp')) z -= 1;
    if (k.has('PageDown')) z += 1;
    const pad = [...(navigator.getGamepads?.() || [])].find(p => p?.connected && p.buttons.length >= 12);
    if (pad) {
      const dz = q => (Math.abs(q) < 0.18 ? 0 : (q - Math.sign(q) * 0.18) / 0.82),
        B = i => !!pad.buttons[i]?.pressed,
        hit = i => {
          const n = B(i),
            o = this.pad[i];
          this.pad[i] = n;
          return n && !o;
        },
        rel = i => this.pad['r' + i] && !B(i),
        g = this.g,
        nav = g.ui.panel || g.ui.modals.length;
      const ax = dz(pad.axes[0]),
        ay = dz(pad.axes[1]);
      v.turn(dz(pad.axes[2]) * dt * 2.2);
      v.tilt(dz(pad.axes[3]) * dt * 0.7);
      z += (pad.buttons[7]?.value || 0) * -1 + (pad.buttons[6]?.value || 0);
      if (ax || ay || pad.buttons.some(b => b.pressed)) {
        this.steer();
        g.sound.wake();
      }
      this.rep = Math.max(0, (this.rep || 0) - dt);
      let dir = null;
      if (hit(12)) dir = [0, -1];
      if (hit(13)) dir = [0, 1];
      if (hit(14)) dir = [-1, 0];
      if (hit(15)) dir = [1, 0];
      if (nav) {
        if (!dir && this.rep <= 0 && Math.max(Math.abs(ax), Math.abs(ay)) > 0.5) {
          dir = Math.abs(ax) > Math.abs(ay) ? [Math.sign(ax), 0] : [0, Math.sign(ay)];
          this.rep = 0.2;
        }
        if (dir) this.focus(dir);
        if (hit(0)) {
          const f = document.activeElement;
          if (f?.matches?.('button')) f.click();
          else this.focus([0, 1]);
        }
      } else {
        x += ax;
        y += ay;
        if (dir) {
          const w = dir[1] < 0 ? 'forschung' : dir[1] > 0 ? 'werk' : dir[0] > 0 ? 'auftraege' : 'helfer';
          if (g.mode?.type === 'copy' || g.mode?.type === 'photo') this.focus(dir);
          else if (!g.mode) g.act('fenster', [w]);
        }
        if (hit(0)) g.confirm(true);
        if (rel(0)) g.confirmEnd();
        this.pad.r0 = B(0);
      }
      if (hit(1)) g.back();
      if (hit(2)) g.act(g.mode ? 'drehen' : 'drehen1', []);
      if (hit(3)) g.act('fenster', ['bauen']);
      if (hit(4)) g.act('modus', [g.mode?.type === 'belt' ? 'pipe' : g.mode?.type === 'pipe' ? 'erase' : 'belt']);
      if (hit(5)) g.act('undo', []);
      if (hit(10)) g.view.focus(9, 7, 20);
      this.hasPad = true;
    }
    if (x || y) {
      const s = dt * 620;
      v.pan(-x * s, -y * s);
      this.vel = [0, 0];
    }
    if (z) v.zoom(Math.exp(z * dt * 1.4));
    if (this.g.used === 'zeiger-mitte') this.g.cursorAt(Math.floor(v.cam.x), Math.floor(v.cam.z));
    else v.cursor = null;
    // Am Rand weiterschieben, während etwas gezogen wird
    if (this.p.size === 1) {
      const q = [...this.p.values()][0];
      if (q.moved && (q.kind === 'ghost' || q.kind === 'draw')) {
        const m = 30,
          low = this.g.ui.bar.getBoundingClientRect(),
          foot = q.x > low.left && q.x < low.right ? low.top : v.h,
          ex = q.x < m ? 1 : q.x > v.w - m ? -1 : 0,
          ey = q.y < m + 14 ? 1 : q.y > foot - m ? -1 : 0;
        if (!ex && !ey) q.free = true;
        dt = Math.min(dt, 0.05);
        if (!q.free) return;
        q.edge = ex || ey ? (q.edge || 0) + dt : 0;
        if (q.edge > 0.3) {
          v.pan(ex * dt * 330, ey * dt * 330);
          this.drag(q);
        }
      }
    }
  }
}
