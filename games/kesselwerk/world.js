// ── Kesselwerk: Umgebung ─────────────────────────────────────────────────────
// Böden, Wände, Hof, Stadt, Berg, Kanal, Himmel, Wetter und die Lichtkarte.

import * as THREE from '../../vendor/three/three.module.min.js';
import { AREAS, AREA, DEPOSITS, GRAND, areaAt } from './data.js';
import { Kit, M, mat, model, MODELS, chimney, lantern, crate } from './models.js';
import { uniforms, material, Batch, single, MAP } from './shader.js';

const PI = Math.PI,
  H = PI / 2;
const rand = seed => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  smooth = t => t * t * (3 - 2 * t);

// ── Texturen ─────────────────────────────────────────────────────────────────
function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })];
}
export function noiseTexture() {
  const S = 256,
    d = new Float32Array(S * S),
    r = rand(5);
  for (const [f, a] of [
    [8, 0.5],
    [16, 0.25],
    [32, 0.14],
    [64, 0.08],
    [128, 0.05]
  ]) {
    const g = Float32Array.from({ length: f * f }, r);
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const u = (x / S) * f,
          v = (y / S) * f,
          i = Math.floor(u),
          j = Math.floor(v),
          s = smooth(u - i),
          t = smooth(v - j),
          q = (a, b) => g[(b % f) * f + (a % f)];
        d[y * S + x] += a * ((q(i, j) * (1 - s) + q(i + 1, j) * s) * (1 - t) + (q(i, j + 1) * (1 - s) + q(i + 1, j + 1) * s) * t);
      }
  }
  let lo = 1,
    hi = 0;
  for (const v of d) {
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  const px = new Uint8Array(S * S * 4);
  d.forEach((v, i) => {
    const k = ((v - lo) / (hi - lo)) * 255;
    px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = k;
    px[i * 4 + 3] = 255;
  });
  const t = new THREE.DataTexture(px, S, S);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
const hsl = (h, s, l) => `hsl(${h},${s}%,${l}%)`;
// Eine Platte mit Kante, Körnung und leichtem Farbspiel. gloss landet im Alphakanal
function slab(g, x, y, w, h, col, edge, gap = 3) {
  g.fillStyle = col;
  g.fillRect(x + gap, y + gap, w - 2 * gap, h - 2 * gap);
  g.fillStyle = `rgba(255,240,210,${0.13 * edge})`;
  g.fillRect(x + gap, y + gap, w - 2 * gap, 3);
  g.fillRect(x + gap, y + gap, 3, h - 2 * gap);
  g.fillStyle = `rgba(0,0,0,${0.24 * edge})`;
  g.fillRect(x + gap, y + h - gap - 4, w - 2 * gap, 4);
  g.fillRect(x + w - gap - 4, y + gap, 4, h - 2 * gap);
}
const FLOORS = {
  // Alte Halle: Steinplatten mit Messingkreuz an jeder vierten Ecke und eingelassenen Dielen
  alt(g, S, r) {
    const c = S / 4;
    g.fillStyle = '#26211e';
    g.fillRect(0, 0, S, S);
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) {
        const l = 33 + r() * 7;
        if ((x + y * 3) % 5 === 1) {
          for (let i = 0; i < 4; i++) slab(g, x * c, y * c + (i * c) / 4, c, c / 4, hsl(24 + r() * 8, 27, 25 + r() * 7), 0.9, 2);
          g.fillStyle = 'rgba(190,150,80,.7)';
          for (const [a, b] of [
            [8, 8],
            [c - 12, 8],
            [8, c - 12],
            [c - 12, c - 12]
          ])
            g.fillRect(x * c + a, y * c + b, 4, 4);
        } else if ((x * 2 + y) % 7 === 3)
          for (let i = 0; i < 4; i++) slab(g, x * c + ((i % 2) * c) / 2, y * c + ((i >> 1) * c) / 2, c / 2, c / 2, hsl(200 + r() * 20, 5, l + r() * 5), 1, 2);
        else slab(g, x * c, y * c, c, c, hsl(r() < 0.5 ? 205 : 34, 4 + r() * 5, l), 1);
      }
    g.fillStyle = '#c8933c';
    g.save();
    for (const [x, y] of [
      [0, 0],
      [S, 0],
      [0, S],
      [S, S],
      [S / 2, S / 2]
    ]) {
      g.setTransform(0.7071, 0.7071, -0.7071, 0.7071, x, y);
      g.fillRect(-11, -11, 22, 22);
      g.fillStyle = '#7a5520';
      g.fillRect(-5, -5, 10, 10);
      g.fillStyle = '#c8933c';
    }
    g.restore();
  },
  mine(g, S, r) {
    g.fillStyle = '#5a4a3f';
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 900; i++) {
      const s = 4 + r() * 26;
      g.fillStyle = hsl(22 + r() * 14, 12 + r() * 12, 22 + r() * 22);
      g.beginPath();
      const x = r() * S,
        y = r() * S;
      for (const [ox, oy] of [
        [0, 0],
        [S, 0],
        [0, S],
        [-S, 0],
        [0, -S]
      ]) {
        g.moveTo(x + ox + s, y + oy);
        g.ellipse(x + ox, y + oy, s, s * 0.7, r() * 3, 0, 7);
      }
      g.fill();
    }
    g.strokeStyle = 'rgba(20,14,10,.35)';
    g.lineWidth = 3;
    for (let i = 0; i <= 4; i++) {
      g.strokeRect((i * S) / 4, -9, 0, S + 18);
      g.strokeRect(-9, (i * S) / 4, S + 18, 0);
    }
  },
  guss(g, S, r) {
    g.fillStyle = '#221917';
    g.fillRect(0, 0, S, S);
    const c = S / 4,
      w = c / 2,
      h = c / 4;
    for (let y = 0; y < 16; y++)
      for (let x = -1; x < 8; x++) {
        const o = ((y % 2) * w) / 2;
        slab(g, x * w + o, y * h, w, h, hsl(12 + r() * 10, 26 + r() * 10, 23 + r() * 12), 0.9, 2);
        if (x < 0) slab(g, S - w / 2, y * h, w, h, hsl(14, 28, 27), 0.9, 2);
      }
    g.fillStyle = '#4b535a';
    for (let i = 0; i < 2; i++) {
      g.fillRect(0, (i * S) / 2 - 7, S, 14);
      g.fillRect((i * S) / 2 - 7, 0, 14, S);
    }
    g.fillRect(0, S - 7, S, 7);
    g.fillRect(S - 7, 0, 7, S);
  },
  uhr(g, S, r) {
    g.fillStyle = '#2a1a10';
    g.fillRect(0, 0, S, S);
    const c = S / 4,
      n = 4,
      p = c / n;
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++)
        for (let i = 0; i < n; i++) {
          const col = hsl(24 + r() * 8, 46, 31 + r() * 11);
          if ((x + y) % 2) slab(g, x * c, y * c + i * p, c, p, col, 0.8, 1.5);
          else slab(g, x * c + i * p, y * c, p, c, col, 0.8, 1.5);
        }
    g.fillStyle = '#d2a04a';
    for (let i = 0; i <= 2; i++) {
      g.fillRect(0, (i * S) / 2 - 2, S, 4);
      g.fillRect((i * S) / 2 - 2, 0, 4, S);
    }
  },
  werft(g, S, r) {
    g.fillStyle = '#2b2119';
    g.fillRect(0, 0, S, S);
    const h = S / 8;
    for (let y = 0; y < 8; y++) {
      const o = r() * S;
      for (const x of [o, o - S]) slab(g, x, y * h, S, h, hsl(28 + ((y * 7) % 5), 26, 38 + ((y * 5) % 4) * 3), 0.9, 2);
      g.fillStyle = '#2c333a';
      for (const q of [10, S / 2 - 10]) {
        g.fillRect((o + q) % S, y * h + 12, 6, 6);
        g.fillRect((o + q) % S, y * h + h - 18, 6, 6);
      }
    }
  },
  street(g, S, r) {
    g.fillStyle = '#1b2224';
    g.fillRect(0, 0, S, S);
    const n = 14,
      p = S / n;
    for (let y = 0; y < n; y++)
      for (let x = -1; x < n; x++) {
        const o = ((y % 2) * p) / 2,
          w = p - 4,
          l = 27 + r() * 12;
        for (const q of x < 0 ? [x, x + n] : [x]) {
          g.fillStyle = hsl(195 + r() * 12, 9, l);
          g.beginPath();
          g.roundRect(q * p + o + 2, y * p + 2, w, w, 9);
          g.fill();
          g.fillStyle = 'rgba(200,225,225,.1)';
          g.beginPath();
          g.roundRect(q * p + o + 5, y * p + 4, w - 8, w * 0.35, 6);
          g.fill();
        }
      }
  },
  yard(g, S, r) {
    g.fillStyle = '#39382f';
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 1300; i++) {
      const s = 2 + r() * 12;
      g.fillStyle = r() < 0.25 ? hsl(90 + r() * 30, 20, 20 + r() * 12) : hsl(36 + r() * 12, 12, 20 + r() * 16);
      const x = r() * S,
        y = r() * S;
      g.beginPath();
      for (const [ox, oy] of [
        [0, 0],
        [S, 0],
        [-S, 0],
        [0, S],
        [0, -S]
      ]) {
        g.moveTo(x + ox + s, y + oy);
        g.arc(x + ox, y + oy, s, 0, 7);
      }
      g.fill();
    }
  }
};
function floorTexture(name, S = 512, gloss = 0.4) {
  const [c, g] = canvas(S),
    r = rand(name.length * 77 + 3);
  FLOORS[name](g, S, r);
  const im = g.getImageData(0, 0, S, S),
    d = im.data; // Körnung, und die Helligkeit wird zur Glätte
  for (let i = 0; i < d.length; i += 4) {
    const k = (r() - 0.5) * 13;
    d[i] += k;
    d[i + 1] += k;
    d[i + 2] += k;
  }
  const px = new Uint8Array(d);
  for (let i = 0; i < px.length; i += 4) px[i + 3] = clamp((px[i] + px[i + 1] + px[i + 2]) / 480 + gloss - 0.35) * 255;
  const t = new THREE.DataTexture(px, S, S);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
const flat = (x0, z0, x1, z1, y = 0, c = '#cccccc', cut = 1) => {
  const k = new Kit();
  const nx = Math.max(1, Math.round((x1 - x0) / cut)),
    nz = Math.max(1, Math.round((z1 - z0) / cut));
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const a = x0 + ((x1 - x0) * i) / nx,
        b = x0 + ((x1 - x0) * (i + 1)) / nx,
        p = z0 + ((z1 - z0) * j) / nz,
        q = z0 + ((z1 - z0) * (j + 1)) / nz;
      k.quad(
        [
          [a, y, q],
          [b, y, q],
          [b, y, p],
          [a, y, p]
        ],
        [0, 1, 0],
        [c, 0, 0.8]
      );
    }
  return k.build();
};
const floorMat = (tex, scale, gloss, defines) =>
  material('tex', { uTex: { value: tex }, uTexScale: { value: new THREE.Vector4(scale, scale, 0, 0) }, uGloss: { value: gloss } }, defines);

// ── Wände: Module von zwei Feldern Breite, Innenseite zeigt nach +z ──────────
const WH = 3.3;
const pane = mat('#bfe4e4', 0, 0.2, 8);
const arch = (k, w, y, h, z, m, frame) => {
  // Fenster mit rundem Bogen
  k.at([0, y, z], () => {
    k.box(w, h, 0.04, m, { b: 0 });
    k.at([0, h, 0], [H, 0, 0], () => k.cyl(w / 2, 0.04, m, { y0: -0.02, seg: 14, b: 0 }));
    k.at([0, h, 0.03], [-H, 0, 0], () => k.torus(w / 2 + 0.03, 0.05, frame, { arc: PI, seg: 12, tube: 5 }));
    for (const s of [-1, 1]) k.at([s * (w / 2 + 0.03), 0, 0.03], () => k.box(0.1, h, 0.1, frame, { b: 0.01 }));
    k.at([0, -0.08, 0.05], () => k.box(w + 0.3, 0.1, 0.2, frame));
    for (const q of [-0.25, 0, 0.25]) k.at([q * w, 0, 0.03], () => k.box(0.035, h + w * 0.42, 0.04, frame, { b: 0 }));
    for (const q of [0.35, 0.8]) k.at([0, h * q, 0.03], () => k.box(w, 0.035, 0.04, frame, { b: 0 }));
  });
};
const sconce = (k, y, z) => {
  k.at([0, y, z], () => {
    k.box(0.16, 0.26, 0.05, M.brass);
    k.pipe(
      [
        [0, 0.08, 0],
        [0, 0.02, 0.2],
        [0, 0.12, 0.3]
      ],
      0.025,
      M.brass,
      { seg: 6 }
    );
    lantern(k, [0, 0.12, 0.3], 1.7);
  });
};
const WALLS = {
  alt(k, v) {
    k.at([0, 0, -0.16], () => {
      k.box(2, WH, 0.3, mat('#80513f', 0, 0.85, 9), { b: 0 });
      k.box(2, 0.5, 0.4, M.stoneDark, { b: 0.03 });
      k.at([0, WH - 0.05, 0], () => k.box(2.02, 0.14, 0.5, M.stone, { b: 0.03 }));
    });
    k.at([0, 2.6, 0.02], () => k.box(2, 0.05, 0.05, M.brass, { b: 0 }));
    k.at([-1, 0, 0], () => {
      k.box(0.3, WH + 0.2, 0.26, M.brickDark, { b: 0.03 });
      k.at([0, 0.5, 0.14], () => k.box(0.12, 2.6, 0.06, M.iron));
    });
    if (v === 1) arch(k, 1.05, 0.95, 1.0, 0, pane, M.iron);
    else sconce(k, 1.55, 0.03);
  },
  mine(k, v) {
    const r = rand(v * 17 + 5);
    for (let i = 0; i < (k.lite ? 9 : 20); i++) {
      const s = 0.7 + r() * 0.7;
      k.at([-0.8 + r() * 1.6, r() * 2.5, -0.55 - r() * 0.3], [r(), r() * 3, r()], () =>
        k.box(s, s, s, r() < 0.5 ? mat('#5d5450', 0, 0.95) : mat('#494543', 0, 0.95), { b: 0.08 })
      );
    }
    k.at([0, 0, -0.7], () => k.box(2, 2.7, 0.4, mat('#4a4341', 0, 0.95), { b: 0 }));
    k.at([-1, 0, 0.02], () => {
      k.box(0.26, 2.7, 0.26, M.wood);
      k.detail(() => k.at([0, 2.1, 0.02], () => k.box(0.3, 0.12, 0.3, M.iron)));
    });
    k.at([0, 2.62, 0.02], () => k.box(2.1, 0.26, 0.28, M.wood));
    if (v === 2) sconce(k, 1.6, 0.14);
    else {
      k.at([-0.6, 0, 0.02], [0, 0, -0.55], () => k.box(0.12, 1.4, 0.1, M.wood, { y0: 1.7 }));
      k.at([0.3, 0.9, -0.25], [0.3, 0.4, 0.8], () => k.box(0.3, 0.3, 0.3, [M.coal, mat('#b5683f', 0.6, 0.4)][v % 2], { b: 0.08 }));
    }
  },
  guss(k, v) {
    k.at([0, 0, -0.16], () => {
      k.box(2, WH + 0.5, 0.3, M.brickDark, { b: 0 });
      k.box(2, 0.6, 0.4, M.iron, { b: 0.03 });
      k.at([0, WH + 0.45, 0], () => k.box(2.02, 0.16, 0.5, M.iron));
    });
    k.at([-1, 0, 0], () => {
      k.box(0.34, WH + 0.7, 0.3, M.iron, { b: 0.04 });
      k.detail(() =>
        k.rivets(
          Array.from({ length: 9 }, (_, i) => [0, 0.8 + i * 0.32, 0.15]).map(p => p),
          M.brassDark,
          0.045
        )
      );
    });
    if (v === 1) {
      arch(k, 1.2, 1.2, 1.1, 0, pane, M.brassDark);
    } else {
      sconce(k, 1.7, 0.03);
      k.pipe(
        [
          [-1, 2.9, 0.12],
          [1, 2.9, 0.12]
        ],
        0.1,
        M.copperOld,
        { seg: 8 }
      );
      k.at([0.5, 2.9, 0.12], [0, 0, H], () => k.cyl(0.14, 0.08, M.brass, { seg: 10 }));
    }
  },
  uhr(k, v) {
    const wall = mat('#c9b48a', 0, 0.85);
    k.at([0, 0, -0.14], () => {
      k.box(2, WH, 0.26, wall, { b: 0 });
      k.at([0, WH - 0.06, 0.04], () => k.box(2.02, 0.16, 0.4, M.wood));
    });
    k.at([0, 0, 0.0], () => {
      k.box(2, 1.05, 0.08, M.wood, { b: 0 });
      k.at([0, 1.05, 0.02], () => k.box(2, 0.08, 0.12, M.woodLight));
      k.detail(() => {
        for (const x of [-0.5, 0.5]) k.at([x, 0.2, 0.045], () => k.box(0.76, 0.68, 0.03, M.woodDark, { b: 0.02 }));
      });
    });
    k.at([-1, 0, 0.02], () => k.box(0.2, WH, 0.18, M.wood, { b: 0.02 }));
    if (v === 1) arch(k, 1.0, 1.35, 0.85, 0.02, pane, M.woodLight);
    else if (v === 2) sconce(k, 1.75, 0.03);
    else
      k.at([0, 2.0, 0.03], [H, 0, 0], () => {
        k.cyl(0.48, 0.1, M.brass, { seg: 22 });
        k.cyl(0.41, 0.012, M.dial, { y0: 0.095, seg: 22, b: 0 });
        k.at([0, 0.11, -0.13], () => k.box(0.03, 0.01, 0.3, M.black, { b: 0 }));
        k.at([0, 0.115, 0], [0, 1.9, 0], () => k.at([0, 0, -0.09], () => k.box(0.04, 0.01, 0.22, M.black, { b: 0 })));
      });
  },
  werft(k, v) {
    const HH = WH + 1.3;
    k.at([0, 0, -0.16], () => {
      k.box(2, 0.9, 0.3, M.brick, { b: 0 });
      k.at([0, 0.9, 0], () => k.box(2.02, 0.1, 0.4, M.stone));
      k.at([0, HH - 0.1, 0], () => k.box(2.02, 0.2, 0.4, M.navy));
    });
    k.at([-1, 0, 0], () => {
      k.box(0.24, HH + 0.1, 0.3, M.navy, { b: 0.03 });
      k.detail(() =>
        k.rivets(
          Array.from({ length: 11 }, (_, i) => [0, 0.5 + i * 0.36, 0.15]),
          M.brass,
          0.04
        )
      );
    });
    k.at([0, 1.0, -0.14], () => {
      k.box(1.8, HH - 1.2, 0.05, pane, { b: 0 });
      for (const x of [-0.45, 0, 0.45]) k.at([x, 0, 0.04], () => k.box(0.05, HH - 1.2, 0.05, M.navy, { b: 0 }));
      for (const y of [0.8, 1.6, 2.4]) k.at([0, y, 0.04], () => k.box(1.8, 0.05, 0.05, M.navy, { b: 0 }));
    });
    if (v === 2) sconce(k, 1.7, 0.03);
  }
};
for (const a in WALLS) for (const v of [0, 1, 2]) MODELS[`wand_${a}${v}`] = k => WALLS[a](k, v);
// Gusseiserne Säule mit Gaslicht, steht zwischen offenen Hallen und auf der Straße
MODELS.saeule = k => {
  k.lathe(
    [
      [0.17, 0],
      [0.17, 0.12],
      [0.11, 0.2],
      [0.075, 0.5],
      [0.06, 1.9],
      [0.1, 2.0],
      [0.1, 2.08],
      [0, 2.1]
    ],
    M.iron,
    10
  );
  k.at([0, 0.22, 0], () => k.torus(0.1, 0.025, M.brass, { seg: 10, tube: 5 }));
  for (const s of [-1, 1]) {
    k.pipe(
      [
        [0, 1.85, 0],
        [s * 0.3, 1.8, 0],
        [s * 0.34, 1.95, 0]
      ],
      0.022,
      M.brass,
      { seg: 5 }
    );
    lantern(k, [s * 0.34, 1.95, 0], 1.7);
  }
};
MODELS.schwelle = k => k.box(2, 0.03, 0.3, M.iron, { noBottom: true, b: 0.01 });
// Trennwand mit Bretterverschlag vor geschlossenen Hallen
MODELS.trennwand = k => {
  k.at([0, 0, 0], () => {
    k.box(2, 1.0, 0.26, M.brick, { b: 0 });
    k.at([0, 0.98, 0], () => k.box(2.02, 0.1, 0.36, M.stoneDark));
  });
  k.at([-1, 0, 0], () => k.box(0.3, 1.25, 0.4, M.brickDark, { b: 0.03 }));
};
MODELS.tor = k => {
  for (const s of [-1, 1]) {
    k.at([s * 1.0, 0, 0], () => {
      k.box(0.36, 2.5, 0.5, M.brickDark, { b: 0.04 });
      k.at([0, 2.5, 0], () => k.box(0.46, 0.12, 0.6, M.stone));
      lantern(k, [0, 2.62, 0], 1.4);
    });
  }
  k.at([0, 0, 0], () => {
    for (let i = 0; i < 6; i++) k.at([-0.68 + i * 0.27, 0, 0], () => k.box(0.25, 2.1, 0.12, i % 2 ? M.wood : M.woodDark, { b: 0.01 }));
    for (const [y, a] of [
      [0.9, 0.42],
      [0.9, -0.42]
    ])
      k.at([0, y, 0.09], [0, 0, a], () => k.at([0, 0.02, 0], () => k.box(1.75, 0.18, 0.06, M.woodLight, { b: 0.01 })));
    k.at([0, 1.0, 0.16], () => {
      k.box(0.26, 0.24, 0.1, M.brass);
      k.at([0, 0.24, 0.05], [H, 0, 0], () => k.torus(0.09, 0.025, M.steel, { seg: 10, tube: 5 }));
    });
  });
};
// Unter Tüchern: was in den geschlossenen Hallen wartet
const cloth = (k, w, h, d, top, m, seed) => {
  // Tuch über einer Maschine: oben kantig, unten in Falten
  const r = rand(seed),
    S = k.lite ? 20 : 44,
    R = [
      [1.16, 0],
      [1.05, 0.12],
      [1, 0.45],
      [0.97, 0.86],
      [0.9, 0.97],
      [0.5, top],
      [0, top + 0.02]
    ],
    f = 7 + Math.floor(r() * 3),
    ph = r() * 6,
    P = (i, j) => {
      const a = (PI * 2 * i) / S,
        c = Math.cos(a),
        s = Math.sin(a),
        q = 1 / Math.pow(Math.abs(c) ** 5 + Math.abs(s) ** 5, 0.2),
        [e, y] = R[j],
        low = Math.max(0, 1 - y * 1.25),
        k2 = e * (1 + Math.sin(a * f + ph) * 0.075 * low + Math.sin(a * f * 2 + ph) * 0.03 * low);
      return [(c * q * k2 * w) / 2, y * h, (s * q * k2 * d) / 2];
    };
  for (let j = 0; j + 1 < R.length; j++)
    for (let i = 0; i < S; i++) {
      const a = P(i, j),
        b = P(i + 1, j),
        c = P(i + 1, j + 1),
        e = P(i, j + 1),
        u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        v = [e[0] - a[0], e[1] - a[1], e[2] - a[2]],
        n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
        o = n[0] * a[0] + n[2] * a[2] + n[1] < 0 ? -1 : 1;
      k.quad(
        [a, b, c, e],
        n.map(q => q * o),
        m,
        j < 2 ? 0.86 : 1
      );
    }
};
MODELS.tuch1 = k => cloth(k, 1.7, 1.7, 1.5, 1.25, mat('#c9bda2', 0, 0.95), 3);
MODELS.tuch2 = k => cloth(k, 2.2, 1.1, 1.4, 1.05, mat('#b9b09a', 0, 0.95), 8);
MODELS.kisten = k => {
  crate(k, [-0.3, 0, 0.1], 0.6, 0.1);
  crate(k, [0.35, 0, -0.1], 0.5, -0.3);
  crate(k, [-0.2, 0.48, 0.05], 0.44, 0.5);
};

// ── Stadt ────────────────────────────────────────────────────────────────────
const HOUSES = [
  ['#6d4a44', '#3f5a60'],
  ['#7f6a58', '#39444d'],
  ['#53646a', '#5f8078'],
  ['#8a5a48', '#2f3d47'],
  ['#5e5a66', '#6b4a3e'],
  ['#94806a', '#41616b'],
  ['#4d5b60', '#33404a'],
  ['#77534f', '#5a7a72']
];
HOUSES.forEach(([wall, roof], i) => {
  MODELS['haus' + i] = k => {
    const r = rand(i * 97 + 13),
      w = 3.4 + r() * 1.8,
      d = 3.2 + r() * 1.4,
      fl = 2 + Math.floor(r() * 3),
      h = fl * 1.25 + 0.4,
      W = mat(wall, 0, 0.9),
      R = mat(roof, 0.12, 0.6, 11),
      T = mat('#2f3335', 0, 0.8);
    k.box(w, h, d, W, { b: 0 });
    k.box(w + 0.1, 0.4, d + 0.1, M.stoneDark, { b: 0 });
    k.at([0, h - 0.1, 0], () => k.box(w + 0.24, 0.14, d + 0.24, T, { b: 0 }));
    if (i % 3 === 0) k.at([0, h, 0], () => k.roof(w + 0.3, 1.5 + r(), d + 0.3, R, { gable: W }));
    else if (i % 3 === 1) {
      k.at([0, h, 0], [0, PI / 4, 0], () =>
        k.lathe(
          [
            [(Math.hypot(w, d) / 2) * 1.04, 0],
            [(Math.hypot(w, d) / 2) * 0.74, 1.15],
            [0, 1.7]
          ],
          R,
          4,
          { lite: 4 }
        )
      );
    } else {
      k.at([0, h, 0], [0, H, 0], () => k.roof(d + 0.3, 1.6 + r(), w + 0.3, R, { gable: W }));
    }
    const win = (x, y, z, ry) =>
      k.at([x, y, z], [0, ry, 0], () => {
        k.quad(
          [
            [-0.21, 0, 0.02],
            [0.21, 0, 0.02],
            [0.21, 0.66, 0.02],
            [-0.21, 0.66, 0.02]
          ],
          [0, 0, 1],
          M.window
        );
        k.quad(
          [
            [-0.27, -0.09, 0.05],
            [0.27, -0.09, 0.05],
            [0.27, 0, 0.05],
            [-0.27, 0, 0.05]
          ],
          [0, 0, 1],
          T
        );
        k.quad(
          [
            [-0.27, 0, 0],
            [0.27, 0, 0],
            [0.27, 0, 0.05],
            [-0.27, 0, 0.05]
          ],
          [0, 1, 0],
          T
        );
      });
    for (let f = 0; f < fl; f++)
      for (const [L, D, ry] of [
        [w, d, 0],
        [w, d, PI],
        [d, w, H],
        [d, w, -H]
      ]) {
        const n = Math.floor(L / 0.95);
        for (let j = 0; j < n; j++) {
          const u = (j - (n - 1) / 2) * 0.92,
            c = Math.cos(ry),
            s = Math.sin(ry),
            q = D / 2 + 0.012;
          win(c * u + s * q, 0.62 + f * 1.25, -s * u + c * q, ry);
        }
      }
    for (let j = 0; j < 2; j++)
      k.at([(r() - 0.5) * w * 0.6, h + 0.2, (r() - 0.5) * d * 0.5], () => {
        k.box(0.36, 1.9, 0.36, M.brickDark, { b: 0 });
        k.at([0, 1.9, 0], () => k.cyl(0.1, 0.24, T, { seg: 6, b: 0 }));
      });
  };
});
MODELS.fabrik = k => {
  k.box(7, 4, 5, M.brickDark, { b: 0 });
  for (let i = 0; i < 3; i++) k.at([-2.3 + i * 2.33, 4, 0], () => k.roof(2.33, 1.3, 5, mat('#3b4d52', 0.2, 0.5), { gable: M.brickDark }));
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) k.at([-2.8 + i * 1.12, 1.2, s * 2.52], () => k.box(0.7, 1.7, 0.03, M.window, { b: 0 }));
  k.at([2.6, 4, -1.6], () =>
    k.lathe(
      [
        [0.62, 0],
        [0.42, 6.4],
        [0.52, 6.5],
        [0.52, 6.8],
        [0.36, 6.8]
      ],
      M.brick,
      10
    )
  );
  k.at([-2.6, 4, -1.4], () =>
    k.lathe(
      [
        [0.5, 0],
        [0.36, 4.6],
        [0.46, 4.7],
        [0.46, 5],
        [0.3, 5]
      ],
      M.brick,
      10
    )
  );
};
MODELS.turm = k => {
  const W = mat('#8d8a80', 0, 0.85);
  k.box(3, 11, 3, W, { b: 0 });
  for (const y of [3.4, 7]) k.at([0, y, 0], () => k.box(3.3, 0.25, 3.3, M.stoneDark));
  for (const a of [0, 1, 2, 3])
    k.at([0, 0, 0], [0, a * H, 0], () => {
      k.at([0, 9, 1.52], [H, 0, 0], () => {
        k.cyl(1.05, 0.08, M.brass, { seg: 20 });
        k.cyl(0.92, 0.02, mat('#ffe9b8', 0, 0.4, 4), { y0: 0.07, seg: 20, b: 0 });
        k.at([0, 0.1, -0.3], () => k.box(0.08, 0.02, 0.7, M.black, { b: 0 }));
        k.at([0.2, 0.1, 0.05], [0, 1.4, 0], () => k.box(0.1, 0.02, 0.5, M.black, { b: 0 }));
      });
      for (const y of [1, 4.4]) k.at([0, y, 1.51], () => k.box(0.6, 1.4, 0.03, M.window, { b: 0 }));
    });
  k.at([0, 11, 0], [0, PI / 4, 0], () =>
    k.lathe(
      [
        [2.4, 0],
        [1.5, 1.6],
        [0.5, 4],
        [0, 5.4]
      ],
      M.copperOld,
      4,
      { lite: 4 }
    )
  );
};
MODELS.bruecke = k => {
  for (const s of [-1, 1]) {
    k.at([s * 1.6, 0.4, 0], () => k.box(0.2, 0.9, 13, M.iron));
    for (let i = 0; i < 9; i++) k.at([s * 1.6, 1.2, -6 + i * 1.5], () => k.box(0.12, 1.1 + Math.sin((i / 8) * PI) * 1.3, 0.12, M.iron));
    for (const z of [-6, 0, 6]) k.at([s * 1.6, 1.3, z], () => lantern(k, [0, 1.6, 0], 2.5));
  }
  k.at([0, 0.7, 0], () => k.box(3.2, 0.2, 13, M.stoneDark));
};
MODELS.kahn = k => {
  k.at([0, -0.1, 0], () => {
    k.box(6, 0.8, 2.2, M.woodDark, { b: 0.3 });
    k.at([0, 0.75, 0], () => k.box(5.6, 0.12, 2, M.wood));
    k.at([2, 0.85, 0], () => {
      k.box(1.3, 1, 1.4, M.red);
      k.at([0, 0.4, 0.71], () => k.box(0.6, 0.36, 0.02, M.window, { b: 0 }));
    });
    for (const [x, y] of [
      [-1.6, 0.85],
      [-0.6, 0.85],
      [-1.1, 1.3]
    ])
      k.at([x, y + 0.22, 0], [H, 0, 0], () => k.cyl(0.26, 1.8, M.wood, { y0: -0.9, seg: 8 }));
  });
  chimney(k, 2.2, 0, 1.6, 0.9, 0.12);
  lantern(k, [-2.7, 0.8, 0], 2);
};
MODELS.zeppelin = k => {
  k.at([0, 0, 0], [H, 0, 0], () =>
    k.lathe(
      [
        [0, -3.4],
        [0.5, -3.1],
        [1.05, -2],
        [1.3, -0.4],
        [1.2, 1.2],
        [0.8, 2.6],
        [0.3, 3.3],
        [0, 3.45]
      ],
      mat('#b9a27c', 0, 0.6),
      16
    )
  );
  for (const z of [-1.6, 0, 1.4]) k.at([0, 0, z], [H, 0, 0], () => k.torus(z ? 1.13 : 1.31, 0.035, M.brass, { seg: 18, tube: 4 }));
  k.at([0, -1.75, -0.2], () => {
    k.box(0.6, 0.5, 2.2, M.wood, { b: 0.1 });
    for (const s of [-1, 1]) k.at([s * 0.31, 0.18, 0], () => k.box(0.02, 0.2, 1.7, M.lamp, { b: 0 }));
  });
  for (let i = 0; i < 4; i++) k.at([0, 0, -2.9], [0, 0, i * H], () => k.at([0, 0.75, 0], () => k.box(0.05, 1.1, 0.9, M.red)));
  k.at([0, -1.4, -1.5], () =>
    k.spin('z', { speed: 1 }, () => {
      for (let i = 0; i < 3; i++) k.at([0, 0, 0], [0, 0, i * 2.09], () => k.at([0, 0.05, 0], () => k.box(0.12, 0.6, 0.03, M.woodLight)));
    })
  );
};
MODELS.poller = k => {
  k.lathe(
    [
      [0.16, 0],
      [0.13, 0.4],
      [0.2, 0.46],
      [0.16, 0.56],
      [0, 0.58]
    ],
    M.iron,
    8
  );
};

function mountain() {
  // Bergkette im Westen, aus der die Mine herauswächst
  const k = new Kit(),
    r = rand(21),
    n1 = Float32Array.from({ length: 4096 }, r),
    no = (x, z) => {
      const i = Math.floor(x),
        j = Math.floor(z),
        s = smooth(x - i),
        t = smooth(z - j),
        q = (a, b) => n1[((b & 63) << 6) + (a & 63)];
      return (q(i, j) * (1 - s) + q(i + 1, j) * s) * (1 - t) + (q(i, j + 1) * (1 - s) + q(i + 1, j + 1) * s) * t;
    };
  const hgt = (x, z) => {
    const d = Math.max(0, -19 - x),
      e = Math.abs(z - 8) / 60;
    return Math.max(-2, (Math.min(1, d / 7) * 5 + d * 0.62) * (1 - e * e * 0.7) * (0.55 + 0.75 * no(x * 0.13 + 40, z * 0.13 + 40) + 0.35 * no(x * 0.4 + 9, z * 0.4)));
  };
  const st = 3.4;
  for (let x = -80; x < -19; x += st)
    for (let z = -58; z < 76; z += st) {
      const X = Math.min(-18.9, x + st),
        p = [
          [x, hgt(x, z), z],
          [X, hgt(X, z), z],
          [X, hgt(X, z + st), z + st],
          [x, hgt(x, z + st), z + st]
        ];
      if (p.every(q => q[1] < 0)) continue;
      for (const t of [
        [0, 2, 1],
        [0, 3, 2]
      ]) {
        const [a, b, c] = t.map(i => p[i]),
          u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
          v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        if (n[1] < 0) n = n.map(q => -q);
        const l = Math.hypot(...n),
          y = (a[1] + b[1] + c[1]) / 3,
          m = n[1] / l > 0.78 && y < 16 ? '#4b5a45' : y > 22 ? '#9aa9ab' : r() < 0.5 ? '#5c5a58' : '#514e4e';
        const i = [a, b, c].map(q => k.vert(q, n, [m, 0, 0.95]));
        k.tri(...i);
      }
    }
  return k.build();
}

// ── Himmel ───────────────────────────────────────────────────────────────────
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  depthTest: false,
  uniforms: { ...uniforms, uClear: { value: 0 } },
  vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
  fragmentShader: `precision highp float; varying vec3 vD; uniform vec3 uSky, uHorizon, uFog, uSunDir, uSunCol; uniform float uTime, uNight, uExposure, uClear; uniform sampler2D uNoise;
  void main(){ vec3 d = normalize(vD); float y = max(0., d.y);
    vec3 c = mix(uFog, mix(uHorizon, uSky, smoothstep(.1, .75, y)), smoothstep(-.02, .22, d.y));
    vec2 p = d.xz / (y + .18); float n = texture2D(uNoise, p * .11 + uTime * .0012).r * .6 + texture2D(uNoise, p * .31 - uTime * .0009).r * .4;
    float cl = smoothstep(.36 + uClear * .22, .74, n) * smoothstep(0., .3, d.y); c = mix(c, uHorizon * 1.25 + uSunCol * .06, cl * .55); c *= 1. - .28 * smoothstep(.6, .85, n) * (1. - uClear);
    float s = max(0., dot(d, uSunDir)); c += uSunCol * (pow(s, 900.) * 3. + pow(s, 18.) * .16) * (1. - cl * .85);
    float st = step(.997, fract(sin(dot(floor(d.xz / (y + .3) * 140.), vec2(12.9, 78.2))) * 43758.5)); c += st * uNight * uClear * (1. - cl) * .7 * smoothstep(.1, .4, d.y);
    #ifdef HDR
    gl_FragColor = vec4(c, 1.);
    #else
    c *= uExposure; c = clamp((c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14), 0., 1.); gl_FragColor = vec4(pow(c, vec3(1. / 2.2)), 1.);
    #endif
  }`
});

// ── Tageszeit und Wetter ─────────────────────────────────────────────────────
// [Himmel, Horizont, Boden, Sonne, Nebel, Lampen, Nacht, Belichtung]
const C = h => new THREE.Color(h).convertSRGBToLinear();
const TIMES = [
  [0.0, '#6f97a0', '#a9c4c0', '#4c4a44', [1.0, 0.92, 0.8], '#8fadad', 0.42, 0, 1.12],
  [0.42, '#6f97a0', '#b3c6bd', '#4c4a44', [1.05, 0.9, 0.72], '#93adaa', 0.45, 0, 1.12],
  [0.55, '#3f5f78', '#c98a62', '#3a3436', [0.95, 0.48, 0.24], '#7c7a78', 0.8, 0.55, 1.12],
  [0.64, '#1d3a4c', '#38606a', '#231f24', [0.2, 0.3, 0.42], '#27424c', 1.0, 1, 1.22],
  [0.88, '#1b3546', '#335863', '#221f24', [0.22, 0.32, 0.45], '#243e48', 1.0, 1, 1.22],
  [0.96, '#4a6b7e', '#b58f78', '#3a3738', [0.7, 0.5, 0.38], '#7d8a8c', 0.7, 0.4, 1.12],
  [1.0, '#6f97a0', '#a9c4c0', '#4c4a44', [1.0, 0.92, 0.8], '#8fadad', 0.42, 0, 1.12]
].map(t => ({ t: t[0], sky: C(t[1]), hor: C(t[2]), gnd: C(t[3]), sun: new THREE.Color(...t[4]), fog: C(t[5]), lamp: t[6], night: t[7], exp: t[8] }));
const DAY = 600; // Sekunden für einen Tag

export class World {
  constructor(scene, sim) {
    this.scene = scene;
    this.sim = sim;
    this.walls = [];
    this.batches = {};
    this.dynamic = new THREE.Group();
    scene.add(this.dynamic);
    uniforms.uNoise.value = noiseTexture();
    this.time = 0.5 * DAY;
    this.rain = 0.6;
    this.haze = 0.3;
    this.clear = 0;
    // Lichtkarte
    const W = (this.W = MAP.w * MAP.res),
      Hh = (this.H = MAP.h * MAP.res);
    this.cur = new Float32Array(W * Hh * 4);
    this.want = new Float32Array(W * Hh * 4);
    this.half = new Uint16Array(W * Hh * 4);
    this.tex = new THREE.DataTexture(this.half, W, Hh, THREE.RGBAFormat, THREE.HalfFloatType);
    this.tex.magFilter = this.tex.minFilter = THREE.LinearFilter;
    this.tex.needsUpdate = true;
    uniforms.uLight.value = this.tex;
    this.buildStatic();
  }
  add(mesh) {
    this.scene.add(mesh);
    return mesh;
  }
  batch(name, lite = false, opt) {
    const k = name + (lite ? '-' : '');
    if (!this.batches[k]) {
      this.batches[k] = new Batch(model(name, lite), material('solid'), 16, opt);
      this.dynamic.add(this.batches[k].mesh);
    }
    return this.batches[k];
  }
  buildStatic() {
    const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), skyMat);
    sky.frustumCulled = false;
    sky.renderOrder = -10;
    this.add(sky);
    this.sky = sky;
    const street = floorTexture('street', 512, 0.55),
      yard = floorTexture('yard', 256, 0.2);
    this.add(single(flat(-18, -70, 130, 39.5, -0.03, '#c4cccc', 8), floorMat(street, 0.22, 0.75, { STREET: 1 }), { shadow: false }));
    this.add(single(flat(-90, -70, -18, 39.5, -0.05, '#b8b4a4', 9), floorMat(yard, 0.16, 0.3), { shadow: false }));
    this.add(single(flat(-90, 52.5, 130, 130, -0.03, '#b4bcbc', 11), floorMat(street, 0.22, 0.75, { STREET: 1 }), { shadow: false }));
    this.add(single(flat(-90, 39.5, 130, 52.5, -1.0, '#ffffff', 11), floorMat(street, 1, 1, { WATER: 1 }), { shadow: false }));
    this.add(single(flat(-18, 16, 0, 36, 0.0, '#c8c4b4', 6), floorMat(yard, 0.2, 0.35, { STREET: 1 }), { shadow: false }));
    const quay = new Kit();
    quay.at([20, -1.4, 39.6], () => quay.box(230, 1.5, 0.5, M.stoneDark));
    quay.at([20, -1.4, 52.4], () => quay.box(230, 1.5, 0.5, M.stoneDark));
    this.add(single(quay.build(), material('solid'), { shadow: false }));
    for (const a of AREAS)
      this.add(
        single(
          flat(a.x, a.z, a.x + a.w, a.z + a.h, 0.012, { alt: '#d6d4d0', mine: '#c8bcae', guss: '#c8bcb4', uhr: '#d8c8b4', werft: '#ccc4b8' }[a.id], 2),
          floorMat(floorTexture(a.id), 0.25, { alt: 0.6, mine: 0.25, guss: 0.55, uhr: 0.85, werft: 0.5 }[a.id]),
          { shadow: false }
        )
      );
    this.add(single(mountain(), material('solid'), { shadow: false }));
    // Stadt
    const r = rand(77),
      put = [];
    const free = (x, z, m) => !(x > -20 - m && x < 46 + m && z > -6 - m && z < 39 + m) && !(z > 36 - m && z < 54 + m) && !(x < -19 + m);
    for (let gx = 0; gx < 24; gx++)
      for (let gz = 0; gz < 28; gz++) {
        const x = -14 + gx * 5.6 + (r() - 0.5) * 0.9 + Math.floor(gx / 3) * 1.6,
          z = -64 + gz * 5.6 + (r() - 0.5) * 0.9 + Math.floor(gz / 2) * 1.4,
          d = Math.hypot(x - 12, z - 16);
        if (z > 118 || !free(x, z, 3) || d > 92) continue;
        const k = r();
        if (k < 0.05) continue;
        put.push([k < 0.1 && d > 38 ? 'fabrik' : 'haus' + Math.floor(r() * 8), x, z, Math.floor(r() * 4) * H, d]);
      }
    for (let i = 0; i < 16; i++) put.push(['haus' + (i % 8), -60 + i * 4.8, 58 + (i % 3) * 5.6 + r(), Math.floor(r() * 4) * H, 60]);
    put.push(['turm', 26, -17, 0, 30]);
    this.houses = put;
    this.stacks = [];
    for (const [n, x, z, ro, d] of put) {
      this.batch(n, true, { shadow: false }).add(x, -0.03, z, ro, 0, 1, 0, 0);
      if (n === 'fabrik' || (d < 60 && r() < 0.3))
        this.stacks.push(n === 'fabrik' ? [x + Math.cos(ro) * 2.6 - Math.sin(ro) * 1.6, 10.8, z - Math.sin(ro) * 2.6 - Math.cos(ro) * 1.6, 1.6] : [x, 7, z, 0.7]);
    }
    this.batch('bruecke', false, { shadow: false }).add(-6, -0.5, 46, 0, 0, 1);
    this.lamps = [];
    const lamp = (x, z, ro = 0) => {
      this.batch('saeule').add(x, 0, z, ro, 0, 1);
      this.lamps.push([x, z]);
    };
    for (let x = -12; x <= 48; x += 8) {
      if (Math.abs(x - 26) > 3) lamp(x, -3.4);
      lamp(x + 2, 38, 0);
    }
    for (let z = 4; z <= 34; z += 8) {
      if (z < 16) lamp(43, z, H);
      else lamp(47, z, H);
    }
    lamp(-16.4, 32, H);
    lamp(-1.6, 34, H);
    lamp(-1.6, 18, H);
    for (let x = -14; x < 48; x += 4) this.batch('poller').add(x, 0, 38.9, 0, 0, 1);
    for (const [x, z, q] of [
      [42.6, 1, 0],
      [42.8, 12.5, 1],
      [-1.4, 25, 2],
      [46, 22, 0],
      [-16.5, 17.2, 1],
      [8, 33, 0],
      [15, 34.5, 2]
    ])
      this.batch('kisten').add(x, 0, z, q, 0, 1);
    for (const k in this.batches) {
      this.batches[k].end();
      this.batches[k].freeze(k.startsWith('haus') ? 5 : k === 'turm-' ? 10 : k === 'fabrik-' ? 8 : 2.4, k === 'turm-' ? 7 : 3);
    }
    this.batches['bruecke'].rad = 40;
    // Fundament der Großen Maschine
    const f = new Kit();
    f.at([GRAND.x + 6, 0, GRAND.z + 6], () => {
      f.box(12.4, 0.24, 12.4, M.stoneDark, { b: 0.05 });
      f.box(11.4, 0.42, 11.4, M.stone, { b: 0.06 });
      for (let i = 0; i < 8; i++) f.at([0, 0.42, 0], [0, (i * PI) / 4, 0], () => f.at([4.7, 0, 0], () => f.cyl(0.24, 0.3, M.iron, { seg: 10 })));
      f.at([0, 0.42, 0], () => {
        f.torus(3.6, 0.08, M.copperOld, { seg: 40 });
        f.torus(1.6, 0.08, M.copperOld, { seg: 28 });
      });
    });
    f.bake(0.7);
    this.add(single(f.build(), material('solid')));
    // Bewegliches in der Ferne
    this.ships = [0, 1, 2].map(i => ({ a: i * 2.3, r: 46 + i * 11, y: 19 + i * 5, v: 0.012 - i * 0.002 }));
    this.far = new Batch(model('zeppelin'), material('solid'), 6, { shadow: false });
    this.scene.add(this.far.mesh);
    this.boat = new Batch(model('kahn'), material('solid'), 2, { shadow: false });
    this.scene.add(this.boat.mesh);
    // Vorkommen im Boden
    this.oreGeo = DEPOSITS;
    this.kinds = [];
    this.inner = new THREE.Group();
    this.scene.add(this.inner);
    this.inB = {};
  }
  ib(name, lite = false) {
    const k = name + (lite ? '-' : '');
    if (!this.inB[k]) {
      this.inB[k] = new Batch(model(name, lite), material('solid'), 16);
      this.inner.add(this.inB[k].mesh);
    }
    return this.inB[k];
  }
  // Wände und Türen neu setzen, wenn ein Bereich aufgeht
  layout() {
    const open = new Set(this.sim.s.areas),
      key = [...open].join();
    if (key === this.key) return;
    this.key = key;
    this.walls = [];
    this.gates = [];
    this.lights = [];
    this.columns = [];
    const seen = new Set();
    for (const a of AREAS)
      for (const [side, n, len, nx, nz] of [
        [0, a.w / 2, 2, 0, -1],
        [2, a.w / 2, 2, 0, 1],
        [1, a.h / 2, 2, 1, 0],
        [3, a.h / 2, 2, -1, 0]
      ])
        for (let i = 0; i < n; i++) {
          const x = side === 1 ? a.x + a.w : side === 3 ? a.x : a.x + i * 2 + 1,
            z = side === 2 ? a.z + a.h : side === 0 ? a.z : a.z + i * 2 + 1,
            b = areaAt(Math.floor(x + nx * 0.5 - (nx ? 0 : 0)), Math.floor(z + nz * 0.5));
          const id = `${x},${z}`;
          if (seen.has(id)) continue;
          seen.add(id);
          const ry = Math.atan2(-nx, -nz),
            other = b && b !== a ? b : null;
          if (other) {
            const both = open.has(a.id) && open.has(other.id);
            if (both) {
              this.columns.push([x, z, ry, 'schwelle']);
              if (i % 2 === 0 && i > 0) this.columns.push([x - Math.abs(nz), z - Math.abs(nx), ry + H, 'saeule']);
            } else if (i === Math.floor(n / 2) && open.has(a.id) !== open.has(other.id)) {
              this.columns.push([x, z, ry, 'tor']);
              this.gates.push({ x, z, id: open.has(a.id) ? other.id : a.id });
            } else this.columns.push([x, z, ry, 'trennwand']);
            continue;
          }
          const v = a.id === 'uhr' ? [1, 2, 0][i % 3] : i % 3 === 1 ? 2 : a.id === 'mine' ? i % 2 : 1;
          this.walls.push({ x, z, ry, nx, nz, name: `wand_${a.id}${v}`, cut: 1, top: a.id === 'werft' ? 5 : a.id === 'guss' ? 4.4 : 3.8, area: a.id });
          if (v === 2)
            this.lights.push({ x: x - nx * 0.4, z: z - nz * 0.4, r: 6.2, wall: 1, p: open.has(a.id) ? 0.95 : 0, c: a.id === 'uhr' ? [1, 0.74, 0.42] : [1, 0.62, 0.28] });
        }
    for (const k in this.inB) this.inB[k].begin();
    for (const [x, z, ry, n] of this.columns) {
      this.ib(n).add(x, 0, z, ry, 0, 1);
      if (n === 'saeule') this.lights.push({ x, z, r: 6, p: 0.62, c: [1, 0.64, 0.3] });
      if (n === 'tor') this.lights.push({ x, z, r: 4, p: 0.7, c: [1, 0.6, 0.25] });
    }
    const r = rand(4);
    for (const a of AREAS)
      if (!open.has(a.id))
        for (let x = a.x + 2; x < a.x + a.w - 1; x += 3)
          for (let z = a.z + 2; z < a.z + a.h - 1; z += 3)
            if (r() < 0.5) this.ib(['tuch1', 'tuch2', 'kisten'][Math.floor(r() * 3)]).add(x + r() * 0.6, 0, z + r() * 0.6, r() * 6, 0, 1);
    for (const d of DEPOSITS) for (let x = 0; x < d.w; x++) for (let z = 0; z < d.h; z++) this.kinds.push(0);
    for (const k in this.inB) {
      this.inB[k].end();
      this.inB[k].ids = null;
      this.inB[k].freeze(2.6, 1.2);
    }
    this.dirty = true;
  }
  // Brocken nur dort, wo keine Maschine steht
  ores() {
    const names = ['kohle', 'kupfererz', 'eisenerz', 'zinkerz', 'quarzsand', 'golderz'];
    if (!this.ore) {
      this.ore = {};
      for (const n of names) {
        this.ore[n] = new Batch(model('erz_' + n), material('solid'), 48);
        this.scene.add(this.ore[n].mesh);
      }
    }
    for (const n of names) this.ore[n].begin();
    for (const d of DEPOSITS)
      for (let x = d.x; x < d.x + d.w; x++)
        for (let z = d.z; z < d.z + d.h; z++) if (!this.sim.at(x, z)) this.ore[d.good].add(x + 0.5, 0, z + 0.5, ((x * 7 + z * 13) % 12) * 0.52, 0, 1);
    for (const n of names) {
      this.ore[n].end();
      this.ore[n].ids = null;
      this.ore[n].freeze(0.9, 0.2);
    }
  }
  // Lampen, Öfen und Staub in die Lichtkarte zeichnen
  light(active) {
    const { W, want } = this,
      Hh = this.H,
      S = MAP.res,
      sim = this.sim,
      open = new Set(sim.s.areas);
    want.fill(0);
    const spot = (x, z, r, p, c) => {
      const cx = (x - MAP.x) * S,
        cz = (z - MAP.z) * S,
        R = r * S;
      for (let j = Math.max(0, Math.floor(cz - R)); j < Math.min(Hh, cz + R); j++)
        for (let i = Math.max(0, Math.floor(cx - R)); i < Math.min(W, cx + R); i++) {
          const d = ((i + 0.5 - cx) ** 2 + (j + 0.5 - cz) ** 2) / (R * R);
          if (d >= 1) continue;
          const f = ((1 - d) ** 2 * p) / (0.35 + d * 2.4),
            k = (j * W + i) * 4;
          want[k] += c[0] * f;
          want[k + 1] += c[1] * f;
          want[k + 2] += c[2] * f;
        }
    };
    for (const l of this.lights) if (l.p) spot(l.x, l.z, l.r, l.p, l.c);
    for (const [x, z] of this.lamps) spot(x, z, 6, 0.95, [1, 0.6, 0.26]);
    for (const [x, z, r, p, c] of active) spot(x, z, r, p, c);
    // Grundlicht und Staub je Halle; wo gearbeitet wird, ist geputzt
    const use = {};
    for (const b of sim.machines) {
      const a = areaAt(b.x, b.z);
      if (a) use[a.id] = (use[a.id] || 0) + ((1 + b.l * 0.6) * b.size * b.size) / 4;
    }
    this.shine = {};
    for (const a of AREAS) {
      const live = open.has(a.id),
        done = Math.min(1, (use[a.id] || 0) / (a.id === 'werft' ? 26 : 22)),
        dust = live ? 0.66 * (1 - done) : 1,
        base = live ? 0.05 + done * 0.16 : 0;
      this.shine[a.id] = live ? done : 0;
      for (let j = (a.z - MAP.z) * S; j < (a.z + a.h - MAP.z) * S; j++)
        for (let i = (a.x - MAP.x) * S; i < (a.x + a.w - MAP.x) * S; i++) {
          const k = (j * W + i) * 4;
          want[k] += base;
          want[k + 1] += base * 0.68;
          want[k + 2] += base * 0.38;
          want[k + 3] = dust;
        }
    }
    const wipe = (x, z, r) => {
      const cx = (x - MAP.x) * S,
        cz = (z - MAP.z) * S,
        R = r * S;
      for (let j = Math.max(0, Math.floor(cz - R)); j < Math.min(Hh, cz + R); j++)
        for (let i = Math.max(0, Math.floor(cx - R)); i < Math.min(W, cx + R); i++) {
          const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cz) / R,
            k = (j * W + i) * 4 + 3;
          if (d < 1) want[k] = Math.min(want[k], want[k] * smooth(clamp(d * 1.5 - 0.45)));
        }
    };
    for (const b of sim.b.values())
      if (b.size > 1) wipe(b.x + b.size / 2, b.z + b.size / 2, b.size * 0.5 + 1.8);
      else wipe(b.x + 0.5, b.z + 0.5, 1.5);
    this.fading = this.dirty === undefined ? 0 : 1.6;
    if (this.first === undefined) {
      this.first = 1;
      this.cur.fill(-1);
      this.fading = 0.001;
    }
    this.dirty = false;
  }
  update(dt, cam, sees) {
    if (sees) for (const set of [this.batches, this.inB, this.ore]) for (const k in set) set[k].cull(sees);
    // Uhrzeit und Wetter
    if (!this.frozen) this.time += dt;
    const day = (this.time / DAY) % 1,
      w = this.time / 97,
      wet = clamp(0.5 + 0.55 * Math.sin(w) + 0.35 * Math.sin(w * 2.3 + 1)),
      end = this.sim.s.grand.stage >= 6 ? 1 : 0;
    this.rain += ((this.fix?.rain ?? wet * (1 - end * 0.7)) - this.rain) * Math.min(1, dt * 0.2);
    this.haze += ((this.fix?.fog ?? clamp(0.35 + 0.5 * Math.sin(w * 0.7 + 2))) - this.haze) * Math.min(1, dt * 0.2);
    this.clear += ((1 - this.rain) * (0.45 + 0.55 * end) - this.clear) * Math.min(1, dt * 0.3);
    let i = 0;
    while (TIMES[i + 1].t < day) i++;
    const A = TIMES[i],
      B = TIMES[i + 1],
      f = smooth((day - A.t) / (B.t - A.t)),
      u = uniforms,
      gray = 0.25 * this.rain;
    u.uSky.value.lerpColors(A.sky, B.sky, f);
    u.uHorizon.value.lerpColors(A.hor, B.hor, f);
    u.uGround.value.lerpColors(A.gnd, B.gnd, f);
    u.uSunCol.value.lerpColors(A.sun, B.sun, f).multiplyScalar(1 - 0.62 * this.rain);
    u.uFog.value.lerpColors(A.fog, B.fog, f);
    // Wetterleuchten über den Bergen, der Donner kommt später
    if (this.rain > 0.62 && !this.calm && !this.frozen) {
      this.storm = (this.storm ?? 14) - dt;
      if (this.storm < 0) {
        this.storm = 22 + Math.random() * 50;
        this.bolt = 0;
        this.power = 0.5 + Math.random() * 0.5;
        const wait = 1 + Math.random() * 2.5;
        this.roll = [wait, this.power];
      }
    }
    if (this.bolt !== undefined && this.bolt < 1.2) {
      this.bolt += dt;
      const b = this.bolt,
        l = this.power * 0.68 * (Math.min(1, b * 14) * Math.exp(-b * 5) + (b > 0.26 ? Math.min(1, (b - 0.26) * 14) * Math.exp(-(b - 0.26) * 6) * 0.7 : 0));
      for (const [n, k] of [
        ['uSky', 0.75],
        ['uHorizon', 0.6],
        ['uFog', 0.38]
      ]) {
        const q = u[n].value;
        q.r += l * k * 0.72;
        q.g += l * k * 0.86;
        q.b += l * k;
      }
    }
    if (this.roll && (this.roll[0] -= dt) < 0) {
      this.thunder?.(this.roll[1]);
      this.roll = null;
    }
    u.uLamp.value = A.lamp + (B.lamp - A.lamp) * f + gray * 0.5;
    u.uNight.value = this.night = A.night + (B.night - A.night) * f;
    u.uExposure.value = A.exp + (B.exp - A.exp) * f;
    u.uWet.value = clamp(0.25 + this.rain * 0.9);
    u.uCity.value = clamp(0.35 + this.sim.rank() * 0.045 + end * 0.4);
    skyMat.uniforms.uClear.value = this.clear;
    const az = 0.9 + day * 2.4;
    u.uSunDir.value.set(Math.cos(az) * 0.62, 0.72, Math.sin(az) * 0.5 + 0.12).normalize();
    const far = cam.dist * 0.8;
    u.uFogRange.value.set(Math.max(26, 34 + far * 0.9) * (1 - this.haze * 0.35), 135 + far - this.haze * 45);
    u.uCenter.value.set(cam.x, 0, cam.z);
    // Wände, die zur Kamera zeigen, sind aufgeschnitten
    const cx = Math.sin(cam.yaw),
      cz = Math.cos(cam.yaw),
      names = (this.wallB ||= {});
    let moved = this.wallKey !== this.key;
    this.wallKey = this.key;
    for (const q of this.walls) {
      const to = q.nx * cx + q.nz * cz > 0.12 ? 0 : 1,
        c = q.cut + clamp(to - q.cut, -dt * 2.6, dt * 2.6);
      if (c !== q.cut) {
        q.cut = c;
        moved = true;
      }
    }
    if (moved) {
      for (const n in names) names[n].begin();
      for (const q of this.walls) {
        const b = (names[q.name] ||= (() => {
          const m = new Batch(model(q.name), material('solid'), 16);
          this.scene.add(m.mesh);
          return m;
        })());
        b.add(q.x, 0, q.z, q.ry, 0, 1, 0, 0, 0, 0, 0, 2 + 0.42 + (q.top - 0.42) * smooth(q.cut));
      }
      for (const n in names) names[n].end();
    }
    // Luftschiffe und Lastkahn
    this.far.begin();
    for (const s of this.ships) {
      s.a += dt * s.v;
      this.far.add(14 + Math.cos(s.a) * s.r, s.y + Math.sin(this.time * 0.2 + s.r) * 0.6, 10 + Math.sin(s.a) * s.r, -s.a + 0, this.time * 0.8, 1);
    }
    if (this.flight) {
      const q = this.flight;
      q.t += dt;
      const e = q.t / 26;
      if (e > 1) this.flight = null;
      else this.far.add(q.x + e * e * 60, 2.4 + smooth(Math.min(1, e * 2.2)) * 17, q.z - e * e * 70, -2.3 * smooth(Math.min(1, e * 2)), this.time * 2, 1);
    }
    this.far.end();
    this.boat.begin();
    const bx = ((this.time * 0.35) % 150) - 60;
    this.boat.add(bx, -0.85 + Math.sin(this.time * 0.8) * 0.05, 46.6, 0, 0, 1);
    this.boat.add(33, -0.85 + Math.sin(this.time * 0.7 + 1) * 0.05, 41.4, PI, 0, 1);
    this.boat.end();
    if (this.fading > 0) {
      this.fading -= dt;
      this.skip = (this.skip || 0) + 1;
      if (this.skip % 3 === 0 || this.fading <= 0) {
        const k = this.fading <= 0 ? 1 : 0.16,
          c = this.cur,
          t = this.want,
          h = this.half,
          hf = THREE.DataUtils.toHalfFloat;
        for (let j = 0; j < c.length; j++) {
          const d = t[j] - c[j];
          if (d) {
            c[j] += Math.abs(d) < 0.002 ? d : d * k;
            h[j] = hf(c[j]);
          }
        }
        this.tex.needsUpdate = true;
      }
    }
  }
}
export { skyMat };
