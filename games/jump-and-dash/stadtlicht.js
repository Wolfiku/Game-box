// ── Lichter der Stadt: Fassaden, Straßen, Nachthimmel, Videowände, Neonschrift ─
// Kein Fenster ist ein eigenes Teil: Die Fassaden rechnen Raster, Licht und Neonkanten selbst aus Metern an der Wand aus.
import { THREE, mat, COMMON, WAKE } from './gl.js';

export const HASH = /* glsl */`
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 bunt(float h) { vec3 c = clamp(abs(fract(h + vec3(0., .667, .333)) * 6. - 3.) - 1., 0., 1.); return c * c * .95 + .05; }`;

// bau: Zufall, Anteil heller Fenster, Raster, Neonfarbe · farbe: Wand, Stärke der Neonkanten · mass: Breite und Höhe der Wand
const FASSADE_V = /* glsl */`
attribute vec4 bau, farbe; attribute vec2 mass; varying vec3 vP, vN; varying vec2 vUv, vM; varying vec4 vB, vC;
void main() { vP = position - cameraPosition; vN = normal; vUv = uv; vM = mass; vB = bau; vC = farbe; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
const FASSADE_F = /* glsl */`
precision highp float; uniform vec3 uZen; varying vec3 vP, vN; varying vec2 vUv, vM; varying vec4 vB, vC;
${COMMON}
${WAKE}
${HASH}
void main() {
  vec3 N = normalize(vN), V = normalize(-vP), R = reflect(-V, N); float d = length(vP), on = wake(vP.z + cameraPosition.z), y = vP.y + cameraPosition.y, nv = max(dot(N, V), 0.); if (on < .9) on *= .12;
  vec3 alb = vC.rgb * vC.rgb, licht = mix(uGround, uSky, N.y * .5 + .5) + uKeyC * max(dot(N, uKey), 0.), neon = bunt(vB.w), col;
  vec3 himmel = mix(uFogB, uZen, smoothstep(-.08, .5, R.y)) + uSunC * pow(max(dot(R, uSun), 0.), 26.) * 1.6; float glut = exp(-max(y, 0.) / 30.) * on;
  if (N.y > .62) { vec2 q = vUv / 4.; vec2 f = abs(fract(q) - .5); col = alb * licht * (.75 + .35 * hash(floor(q))) * (1. - .3 * smoothstep(.47, .49, max(f.x, f.y))); }
  else {
    float se = floor(vB.x * 255. + .5), st = floor(vB.z * 3.99); vec2 g = st < .5 ? vec2(3.2, 3.6) : st < 1.5 ? vec2(7.2, 3.8) : st < 2.5 ? vec2(2.4, 4.2) : vec2(4.8, 3.4), r = st < .5 ? vec2(.2, .2) : st < 1.5 ? vec2(.025, .24) : st < 2.5 ? vec2(.24, .05) : vec2(.09, .28);
    vec2 q = vUv / g, c = floor(q), f = fract(q), a = clamp(fwidth(q), 1e-4, 8.), w = smoothstep(r - a, r + a, f) * smoothstep(r - a, r + a, 1. - f); float am = max(a.x, a.y), fern = smoothstep(.3, 1.05, am), weg = smoothstep(.7, 2.6, am), deck = (1. - 2. * r.x) * (1. - 2. * r.y), win = mix(w.x * w.y, deck, fern);
    float n = hash(c + se * vec2(7., 13.)), teil = mix(hash(floor(c / vec2(5., 3.)) + se), .5, smoothstep(.22, .7, am)), reihe = step(.93, hash(vec2(c.y, se * 3.))) * (1. - weg), anteil = min(1., vB.y * (.3 + 1.4 * teil)), an = max(step(1. - anteil, n), reihe * step(.02, vB.y));
    float t = fract(n * 17.31 + vB.x), hell = (.3 + .9 * fract(n * 91.7)) * (.5 + .6 * f.y) * (1. - .55 * step(.72, fract(n * 37.)) * step(.5, f.x)); vec3 lampe = t < .62 ? mix(vec3(1., .52, .19), vec3(1., .74, .42), t * 1.6) : t < .93 ? vec3(.62, .84, 1.) : neon;
    float L = mix(w.x * w.y * an * hell, deck * max(anteil, reihe) * .55, fern); lampe = mix(lampe, vec3(.95, .70, .48), fern * .8);
    float F = .10 + .90 * pow(1. - nv, 5.); col = alb * licht * (.8 + .3 * mix(hash(vec2(c.y, se)), .5, weg)) * (1. - win * .86) + himmel * F * win * .8 + alb * (uAccent * .16 + neon * .16) * glut * .9;
    // Steinrahmen, Fensterbank mit Schatten, Kreuzstege, Gesimse und Lisenen: nur von nahem, in der Ferne verschwimmt es
    if (fern < .99 && st != 1.) { float da = 1. - fern; vec2 r2 = r - vec2(.055, .06), o = smoothstep(r2 - a, r2 + a, f) * smoothstep(r2 - a, r2 + a, 1. - f); float innen = w.x * w.y, bank = smoothstep(r.y - .13, r.y - .10, f.y) * smoothstep(r.y - .02, r.y - .05, f.y) * o.x, dunkel = smoothstep(r.y - .24, r.y - .13, f.y) * step(f.y, r.y - .13) * o.x, steg = max(smoothstep(.022 + a.x, .022, abs(f.x - .5)), smoothstep(.018 + a.y, .018, abs(f.y - .62))) * innen, oben = smoothstep(.20, .0, 1. - r.y - f.y) * innen; float lis = smoothstep(.40, .44, abs(fract(q.x / 4.) - .5)) * (1. - innen), ges = step(.5, st) * smoothstep(.90, .94, f.y) + step(st, .5) * step(mod(c.y, 4.), .5) * smoothstep(.88, .93, f.y);
      col += alb * licht * da * ((o.x * o.y - innen) * .55 + bank * .9 + lis * .30 + ges * .55 - dunkel * .38); col *= 1. - da * oben * .45; col = mix(col, alb * licht * 1.2, steg * da * .8); }
    float krone = exp(-max(vM.y - vUv.y, 0.) * .55); col *= 1. - .30 * krone * step(9., vM.y); // Schatten unter dem Dachrand
    col += lampe * L * on * 1.75;
    if (y < 6.5 && vUv.y < 7.) { vec2 s = vec2(vUv.x / 9., y / 6.5), sf = fract(s); float id = hash(vec2(floor(s.x), se + 5.)), auf = smoothstep(.03, .06, sf.x) * smoothstep(.97, .94, sf.x) * smoothstep(.06, .1, s.y) * smoothstep(.86, .8, s.y); vec2 re = vec2(vUv.x / .8, y / .85), rf = fract(re); float ware = hash(floor(re) + id * 91.), steg = smoothstep(.0, .07, rf.y) * step(.05, abs(fract(vUv.x / 2.25) - .5) * -1. + .5); vec3 ton = id < .74 ? mix(vec3(1., .50, .20), vec3(1., .78, .52), fract(id * 13.)) : mix(bunt(id * 7.), vec3(.9, .75, .7), .35); col = mix(col, ton * (.18 + .55 * fract(id * 31.)) * mix(.35 + 1.1 * ware, .85, smoothstep(60., 260., d)) * mix(steg, .9, smoothstep(40., 160., d)) * (1.5 - .9 * s.y), auf * min(on, 1.4) * .95); if (s.y > .84 && s.y < .97) col += ton * step(.3, fract(id * 57.)) * .9 * on; }
    if (vC.a > .01) { float b = max(.3, d * .0011), welle = exp(-2.6 * fract(uBeat * .25 - vUv.y / 150.)), k = max(smoothstep(b * 2., b, vUv.x), smoothstep(b * 2., b, vM.x - vUv.x)), kante = smoothstep(b * 2., b, abs(vM.y - vUv.y - 1.2)); col += neon * vC.a * min(on, 1.6) * (k * (.7 + 3. * welle) + kante * 2.6); }
  }
  gl_FragColor = vec4(fog(col, vP), 1.);
}`;

// Straßennetz von oben: Verkehr als Lichterketten, Laternen, nasser Asphalt. Avenuen alle 96 m, Querstraßen alle 120 m
export const GX = 96, GZ = 120;
const NETZ_F = /* glsl */`
precision highp float; uniform sampler2D uNoise; uniform vec3 uZen; uniform float uRegen; varying vec3 vP;
${COMMON}
${WAKE}
${HASH}
vec3 autos(float l, float q, float seed, float weit) { // l entlang, q quer
  float sp = floor(q / 3.6), dir = q > 0. ? 1. : -1., u = l * dir - uTime * (15. + 5. * hash(vec2(sp, seed))) + seed * 37., z = floor(u / 26.), x = u - z * 26., da = step(.38, hash(vec2(z, sp + seed * 9.))), m = abs(fract(q / 3.6) - .5) * 3.6;
  float br = exp(-m * m * (1.1 - .8 * weit)), v = 1. / (1. + weit * 3.); return da * br * (vec3(1., .86, .62) * (exp(-pow((x - 17.) * .9 * v, 2.)) * 2.6 + .30 * smoothstep(17., 18., x) * smoothstep(26., 18., x)) + vec3(1., .05, .04) * exp(-pow((x - 12.) * 1.1 * v, 2.)) * 1.9);
}
void main() {
  vec2 w = vP.xz + cameraPosition.xz; float d = length(vP), on = wake(w.y), weit = smoothstep(150., 900., d); if (on < .9) on *= .12; vec3 V = -vP / d;
  vec2 k = vec2(floor(w.x / ${GX}. + .5), floor(w.y / ${GZ}. + .5)), f = w - k * vec2(${GX}., ${GZ}.); float ax = abs(f.x), az = abs(f.y), av = 1. - smoothstep(12.7, 13., ax), cr = 1. - smoothstep(8.2, 8.5, az), st = max(av, cr), geh = max(1. - smoothstep(16.8, 17., ax), 1. - smoothstep(11.8, 12., az));
  vec4 n = texture2D(uNoise, w * .012), m = texture2D(uNoise, w * .09); float nass = smoothstep(.42, .66, n.r + uRegen * .25) * st;
  vec3 alb = mix(mix(vec3(.030, .034, .040) + .03 * m.r, vec3(.085, .082, .080) * (.7 + .5 * m.g), geh), vec3(.030, .031, .036) * (.6 + m.b), st), licht = uSky + uKeyC * max(uKey.y, 0.);
  float strich = max(av * (1. - cr) * (smoothstep(.16, .1, abs(ax - 6.4)) * step(.5, fract(w.y / 9.))), cr * (1. - av) * smoothstep(.16, .1, az) * step(.5, fract(w.x / 9.))), zebra = max(av * step(9.4, az) * step(az, 12.4) * step(.5, fract(w.x / 1.5)), cr * step(13.8, ax) * step(ax, 16.6) * step(.5, fract(w.y / 1.5))); alb = mix(alb, vec3(.55), max(strich, zebra) * .7 * (1. - weit));
  vec3 col = alb * licht; vec2 lp = vec2(ax - 14., abs(fract(w.y / 30.) - .5) * 30.), lq = vec2(abs(fract(w.x / 32.) - .5) * 32., az - 10.); float lat = exp(-dot(lp, lp) * .022) + exp(-dot(lq, lq) * .028); vec3 far = mix(vec3(1., .16, .42), vec3(.12, .62, 1.), smoothstep(.36, .62, texture2D(uNoise, w * .006).g));
  col += (alb * 9. + .02) * on * (vec3(1., .60, .28) * lat * .9 + far * (.22 + .5 * n.g) * geh);
  bool frei = abs(w.x) < 13. && w.y > -660.; if (!frei) col += on * (av * step(1.6, ax) * autos(w.y, f.x, k.x, weit) + cr * (1. - av) * step(.8, az) * autos(w.x, f.y, k.y + 50., weit)) * step(.02, on);
  float F = .02 + .98 * pow(1. - max(V.y, 0.), 5.); vec3 R = reflect(-V, normalize(vec3((m.r - .5) * .12, 1., (m.g - .5) * .12))); col = mix(col, mix(uFogB, uZen, smoothstep(0., .5, R.y)) + uSunC * pow(max(dot(R, uSun), 0.), 30.) * 1.5 + far * .35 * on, min(.75, F * (.35 + .8 * nass)) * st);
  gl_FragColor = vec4(fog(col, vP), 1.);
}`;
const FLACH_V = `varying vec3 vP; void main() { vP = position - cameraPosition; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;

// Himmel: Sterne, Mond, von unten beleuchtete Wolken, ferne Skyline
const NACHT_F = /* glsl */`
precision highp float; uniform sampler2D uNoise; uniform vec3 uFogB, uZen, uSun, uSunC; uniform float uTime, uWolk, uStrom; uniform vec4 uMond; varying vec3 vD;
${HASH}
void main() {
  vec3 d = normalize(vD); float y = max(d.y, 0.), s = max(dot(d, uSun), 0.), tief = clamp(1. - dot(uZen, vec3(2.2)), 0., 1.); vec3 c = mix(uFogB, uZen, smoothstep(0., .44, y));
  c += uSunC * (pow(s, 5.) + pow(s, 80.) * 1.4 + 9. * smoothstep(.9986, .9991, s) * step(.02, d.y) * smoothstep(.1, .45, uSunC.r));
  vec2 p = d.xz / (d.y + .2), sp = p * 95., sc = floor(sp), sf = fract(sp) - .5; float h = hash(sc + 40.); c += vec3(.75, .86, 1.) * step(.974, h) * exp(-dot(sf, sf) * 46.) * (.25 + 4. * fract(h * 77.)) * (.7 + .3 * sin(uTime * 3. + h * 900.)) * tief * smoothstep(.06, .3, d.y) * (1.6 - uStrom);
  vec3 md = uMond.xyz, mx = normalize(cross(vec3(0., .1, 1.), md)), my = cross(md, mx); float mo = dot(d, md), rad = uMond.w, md2 = acos(clamp(mo, -1., 1.)); vec2 mq = vec2(dot(d, mx), dot(d, my)) / rad; float krater = texture2D(uNoise, mq * .11 + .37).r * .7 + texture2D(uNoise, mq * .33 + .1).g * .3; vec3 mond = vec3(1., .95, .84) * (.55 + 1.05 * smoothstep(.34, .62, krater)) * (1. - .35 * dot(mq, mq)); c = mix(c, mond, smoothstep(rad, rad * .985, md2) * tief); c += tief * vec3(.20, .23, .42) * (exp(-max(md2 - rad, 0.) * 9.) * .42);
  float n = texture2D(uNoise, p * .07 + uTime * .003).r * .65 + texture2D(uNoise, p * .24 - uTime * .004).g * .35, k = smoothstep(.62 - .3 * uWolk, .86 - .26 * uWolk, n) * smoothstep(.02, .2, d.y); c = mix(c, mix(uZen * 1.3, uFogB * 1.15 + uSunC * .5, .25 + .5 * n * (.4 + .6 * uStrom)), k * .8);
  float az = atan(d.x, -d.z) * 57.3; for (int i = 0; i < 2; i++) { float q = float(i), br = 2.6 - q * .9, id = floor(az / br + q * 13.), z = hash(vec2(id, 3. + q)), fx = abs(fract(az / br + q * 13.) - .5), hh = (.025 + .10 * z * z * z) * (1. - .35 * q) * (z > .84 ? (fx < .03 ? 1.4 : fx < .16 ? 1.1 : fx < .32 ? .92 : .72) : z > .66 ? 1.05 - fx * .5 : fract(z * 9.) > .5 ? (fract(az / br) < .55 ? 1. : .74) : .9) + .008, in1 = smoothstep(0., .0012, hh - d.y); vec2 fe = vec2(fract(az / br + q * 13.) * br * 5., d.y * 330.), fc = floor(fe); float an = step(.80, hash(fc + id * 7.)) * step(.2, fract(fe.y)) * step(.25, fract(fe.x)) * smoothstep(-.004, .006, d.y); c = mix(c, mix(uFogB * .8, uZen * .6, .35 + .3 * q) + vec3(1., .66, .34) * an * uStrom * (.35 + .25 * q) * tief, in1 * .92); }
  c = mix(c, uFogB, smoothstep(.035, -.025, d.y)); // unter dem Horizont Dunst
  gl_FragColor = vec4(c, 1.);
}`;

// Videowände: Leuchtpunkte, Bilder im Takt. bild: 0 Balken, 1 Ringe, 2 Robotergesicht, 3 Pfeile, 4 Mutter
const WAND_V = `attribute vec3 bild; varying vec3 vP; varying vec2 vUv; varying vec3 vB; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz - cameraPosition; vUv = uv; vB = bild; gl_Position = projectionMatrix * viewMatrix * w; }`;
const WAND_F = /* glsl */`
precision highp float; varying vec3 vP, vB; varying vec2 vUv;
${COMMON}
${WAKE}
${HASH}
void main() {
  vec2 px = vB.yz / .42, g = vUv * px, a = fwidth(g), u = (floor(g) + .5) / px, m = (u - .5) * vB.yz / min(vB.y, vB.z); float on = wake(vP.z + cameraPosition.z), b = uBeat, puls = exp(-3. * fract(b)); vec3 c = vec3(.01, .012, .03); if (on < .9) on = 0.;
  if (vB.x < .5) { float s = floor(u.x * 11.), h = .15 + .75 * hash(vec2(s, floor(b * 2.))) * (.55 + .45 * exp(-2. * fract(b * 2.))); c += step(u.y, h) * step(.16, fract(u.x * 11.)) * mix(vec3(.1, .55, 1.), vec3(1., .08, .5), u.y * 1.25); }
  else if (vB.x < 1.5) { float r = length(m); c += bunt(r * .55 - b * .125) * smoothstep(.25, .6, sin(r * 21. - b * 3.1416)) * (.5 + .8 * puls); }
  else if (vB.x < 2.5) { float zu = step(.93, fract(b / 8.)); vec2 e = vec2(abs(m.x) - .22, m.y - .05); c += vec3(.05, .13, .2) * step(abs(m.x), .46) * step(abs(m.y), .36); c += vec3(.12, .95, 1.) * step(length(e * vec2(1., zu > .5 ? 7. : .8)), .105) + vec3(1., .42, .1) * step(abs(length(m - vec2(0., -.08)) - .15), .022) * step(m.y, -.16); }
  else if (vB.x < 3.5) { float q = fract((u.y * vB.z / vB.y * .9 + abs(m.x) * -.9 - b * .5)); c += mix(vec3(1., .5, .06), vec3(1., .82, .2), u.y) * step(q, .42) * step(abs(m.x), .42) * (.6 + .7 * puls); }
  else { float t = b * .3927, r = length(m), q = atan(m.y, m.x) + t, hex = r * cos(mod(q, 1.0472) - .5236); c += vec3(1., .66, .12) * step(hex, .36) * step(.17, r) * (.7 + .6 * puls) + vec3(.35, .05, .4) * step(.42, hex) * step(fract(q * 1.91), .5) * .6; }
  vec2 f = fract(g) - .5; float punkt = mix(smoothstep(.5, .28, length(f)), .6, smoothstep(.3, .9, max(a.x, a.y))); gl_FragColor = vec4(fog(c * punkt * on * 2.3 + vec3(.006), vP), 1.);
}`;

// Neonschrift aus einer gezeichneten Tafel
const SCHRIFT_V = `attribute vec4 tone; varying vec4 vT; varying vec3 vP; varying vec2 vUv; void main() { vT = tone; vUv = uv; vP = position - cameraPosition; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
const SCHRIFT_F = /* glsl */`
precision highp float; uniform sampler2D uSchrift; varying vec4 vT; varying vec3 vP; varying vec2 vUv;
${COMMON}
${WAKE}
void main() { vec3 s = texture2D(uSchrift, vUv).rgb; float on = wake(vP.z + cameraPosition.z), z = vT.a * 40., fl = sin(uTime * 47. + z) * sin(uTime * 13. + z * 3.) > .93 ? .35 : 1.; if (on < .9) on = .03; vec3 c = vT.rgb * vT.rgb; gl_FragColor = vec4(fog(vec3(.008, .008, .014) + (c * (s.r * 2.6 + s.g * 1.1) + vec3(1.) * s.b * 1.1) * min(on, 1.6) * fl * (.85 + .3 * exp(-3. * fract(uBeat + vT.a))), vP), 1.); }`;

export const SKY_V = `varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }`;
export const S = {
  fassade: mat(FASSADE_V, FASSADE_F), netz: mat(FLACH_V, NETZ_F, {}, { uRegen: { value: 0 } }), nacht: mat(SKY_V, NACHT_F, { side: THREE.BackSide, depthWrite: false }, { uStrom: { value: 1 }, uMond: { value: new THREE.Vector4(-.2, .33, -.92, .06) } }),
  wand: mat(WAND_V, WAND_F, { side: THREE.DoubleSide }), schrift: mat(SCHRIFT_V, SCHRIFT_F, { side: THREE.DoubleSide }, { uSchrift: { value: null } })
};

// Tafel mit allen Wörtern: links waagerecht, rechts senkrecht gestapelt. Ergebnis je Wort: [u0, v0, u1, v1, Breite/Höhe]
export const QUER = ['WOLFIKU', 'HOTEL', 'KINO', 'NUDELN', 'TANZBAR', 'MUTTERN', 'ROBO 24H', 'SCHRAUBE'], HOCH = ['HOTEL', 'KINO', 'BAR', 'ARCADE', 'NUDELN', 'MOTEL', 'DISCO', 'WOLFIKU'];
export const FELD = {};
export function schrift() {
  if (S.schrift.uniforms.uSchrift.value) return; const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 1024; x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 1024); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.globalCompositeOperation = 'lighter';
  const text = (w, X, Y, s, breit) => { x.font = `${s}px Dela, sans-serif`; const f = Math.min(1, breit / x.measureText(w).width); x.save(); x.translate(X, Y); x.scale(f, 1); x.shadowColor = '#0f0'; x.shadowBlur = 16; x.strokeStyle = '#f00'; x.lineWidth = 7; x.strokeText(w, 0, 4); x.shadowBlur = 0; x.strokeStyle = '#00f'; x.lineWidth = 2; x.strokeText(w, 0, 4); x.fillStyle = '#500'; x.fillText(w, 0, 4); x.restore(); };
  const rahmen = (a, b, w, h) => { x.strokeStyle = '#a00'; x.lineWidth = 5; x.strokeRect(a + 6, b + 6, w - 12, h - 12); };
  QUER.forEach((w, i) => { rahmen(0, i * 128, 512, 128); text(w, 256, i * 128 + 64, 78, 450); FELD[w] = [0, 1 - (i + 1) / 8, .5, 1 - i / 8, 4]; });
  HOCH.forEach((w, i) => { const h = w.length * 62 + 26, X = 512 + i * 64; rahmen(X, 0, 64, h); [...w].forEach((q, j) => text(q, X + 32, 44 + j * 62, 50, 44)); FELD['|' + w] = [X / 1024, 1 - h / 1024, (X + 64) / 1024, 1, 64 / h]; });
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; S.schrift.uniforms.uSchrift.value = t;
}
