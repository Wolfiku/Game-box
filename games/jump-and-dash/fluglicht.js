// ── Licht des Flughafens: Abendhimmel mit Zirren und Landeanflug, nasses Flugfeld mit allen Pisten, Prüfstand, Wolkenmeer ─
import { THREE, mat, COMMON } from './gl.js';
import { HASH, SKY_V } from './stadtlicht.js';
import { HIMMEL, SPIEGEL, WELT_V, H } from './hafenlicht.js';

const V4 = (n, w = 0) => ({ value: Array.from({ length: n }, () => new THREE.Vector4(0, 0, 0, w)) });
const gemein = { ...H.gemein, uPiste: V4(8), uPisteG: V4(8, -1), uStern: { value: 0 }, uAnflug: { value: 1 }, uOben: { value: 0 }, uNebel: { value: 0 } };

const ABEND = /* glsl */`
precision highp float; varying vec3 vD; uniform float uStern, uAnflug, uOben, uNebel;
${COMMON}
${HASH}
${HIMMEL}
void main() {
  vec3 d = normalize(vD); float s = max(dot(d, uSun), 0.), y = max(d.y, 0.); vec3 c = luft(d); vec2 p = d.xz / (d.y + .16); float t = uTime * .0025;
  for (int i = 0; i < 2; i++) { float q = float(i); vec2 sp = p * (80. + 85. * q), sc = floor(sp), sf = fract(sp) - .5; float h = hash(sc + 40. + q * 9.), g = step(.972 - .014 * q, h), fu = .55 + .45 * sin(uTime * (2. + 4. * fract(h * 77.)) + h * 900.); c += mix(vec3(.62, .78, 1.), vec3(1., .76, .55), fract(h * 331.)) * g * exp(-dot(sf, sf) * 46.) * (.25 + 3.2 * fract(h * 57.)) * fu * uStern * smoothstep(.05, .30, d.y); }
  c += uSunC * (pow(s, 180.) * 1.6 + 5. * smoothstep(.99875, .99915, s) * smoothstep(-.012, .03, d.y));
  // Schleierwolken: langgezogen, von unten angestrahlt
  vec2 w = texture2D(uNoise, p * .04 + t).gb - .5, r = mat2(.86, .5, -.5, .86) * p; float zi = texture2D(uNoise, r * vec2(.045, .30) + w * .30 + t).r * .6 + texture2D(uNoise, r * vec2(.13, .95) + w * .5 - t * 1.4).g * .4, zk = smoothstep(.50, .86, zi) * smoothstep(.03, .26, d.y) * (.35 + .65 * uWolk); vec3 rosa = uFogB * 1.15 + uSunC * (.55 + 1.6 * pow(s, 3.)); c = mix(c, rosa, zk * .62);
  // Haufenwolken am Horizont: dunkler Bauch, glühender Rand
  float n = texture2D(uNoise, p * .070 + w * .14 + t).r * .60 + texture2D(uNoise, p * .23 + w * .2 - t).g * .28 + texture2D(uNoise, p * .75 + t).b * .12, l = texture2D(uNoise, p * .070 + w * .14 + t + uSun.xz * .034).r, k = smoothstep(.62 - .30 * uWolk, .84 - .26 * uWolk, n) * smoothstep(.008, .12, d.y) * smoothstep(.95, .35, d.y); vec3 wo = mix(uZen * 1.1 + uFogA * .25, uFogB * 1.05 + uSunC * (.40 + 1.7 * pow(s, 4.)), smoothstep(-.10, .12, n - l + .01)); c = mix(c, wo, k * .84);
  // Kondensstreifen
  for (int i = 0; i < 3; i++) { float q = float(i), a = -.5 + q * .62; vec2 e = vec2(cos(a), sin(a)), z = p - vec2(-.6 + q * .9, -2.3 + .7 * q); float u = dot(z, e), v = abs(dot(z, vec2(-e.y, e.x))), kopf = fract(uTime * .006 + q * .37) * 9. - 4., alt = clamp((kopf - u) / 5., 0., 1.); c += (uFogB * .5 + uSunC * .9) * exp(-pow(v / (.008 + .05 * alt), 2.)) * step(u, kopf) * (1. - alt) * smoothstep(.10, .25, d.y) * .85; }
  float az = atan(d.x, -d.z) * 57.3, hu = .008 + .034 * pow(texture2D(uNoise, vec2(az * .0055, .31)).r, 1.6) + .005 * texture2D(uNoise, vec2(az * .03, .7)).g; vec3 sil = mix(uFogB * .66 + uSunC * pow(s, 6.) * .5, uZen * .8, .45); c = mix(c, sil, smoothstep(0., .002, hu - d.y) * .94 * (1. - uOben)); c += ufer(d, 0.) * (1. - uOben);
  // Perlenkette im Landeanflug: ein Licht hinter dem anderen
  for (int i = 0; i < 6; i++) { float u = fract(float(i) / 6. + uTime * .011), v = 1. - u; vec2 o = vec2(24. - 40. * v * v, .012 + .24 * v); vec2 z = vec2(az - o.x, (d.y - o.y) * 57.3); float D = length(z); c += vec3(1., .94, .80) * (exp(-D * D * (26. - 14. * u)) * 3.4 + exp(-D * 3.4) * .30 * u + exp(-abs(z.y) * 22. - abs(z.x) * 1.3) * .35 * u) * smoothstep(0., .1, u) * smoothstep(1., .95, u) * uAnflug; }
  c = mix(c, uFogB, smoothstep(.020, -.02, d.y) * (1. - uOben)); gl_FragColor = vec4(mix(c, uFogB, uNebel), 1.);
}`;

// Das ganze Flugfeld ist eine Fläche. uPiste = Anfang (x, z) und Richtung, uPisteG = Länge, halbe Breite, Art (0 Vorfeld, 1 Startbahn, 2 Rollweg, 3 Loch)
const FELD = /* glsl */`
precision highp float; varying vec3 vP, vN; varying vec2 vUv; uniform vec4 uPiste[8], uPisteG[8];
${COMMON}
${HASH}
${HIMMEL}
${SPIEGEL}
float str(float x, float m, float b, float a) { return smoothstep(b + a, b - a * .3, abs(x - m)); }
void main() {
  vec3 W = vP + cameraPosition, V = normalize(-vP); vec2 w = W.xz; float D = length(vP), fern = smoothstep(60., 320., D), a = .02 + D * .0016 / max(V.y, .04) * .35; a = min(a, 3.); vec4 n = texture2D(uNoise, w * .013), m = texture2D(uNoise, w * .061), f = texture2D(uNoise, w * .33);
  float be = 0., as = 0.; vec3 gr = mix(vec3(.050, .080, .046), vec3(.110, .122, .060), n.r * .6 + m.g * .4) * (.86 + .28 * step(.5, fract(w.x / 22.))) * (.7 + .5 * f.r), lamp = vec3(0.); float weiss = 0., gelb = 0., gummi = 0.;
  for (int i = 0; i < 8; i++) { vec4 g = uPisteG[i]; if (g.x <= 0.) continue; vec2 q = w - uPiste[i].xy; float s = dot(q, uPiste[i].zw), x = dot(q, vec2(-uPiste[i].w, uPiste[i].z)), ax = abs(x); if (s < -40. || s > g.x + 40. || ax > g.y + 40.) continue;
    float in_ = smoothstep(g.y + a, g.y - a, ax) * smoothstep(-a, a, s) * smoothstep(g.x + a, g.x - a, s);
    if (g.z > 2.5) { if (ax < g.y && s > 0. && s < g.x) discard; continue; }
    if (g.z < .5) { be = max(be, in_); float sp = str(mod(x + 30., 60.), 30., .16, a) * step(8., ax); gelb = max(gelb, in_ * sp); continue; }
    as = max(as, in_); float li = exp(-pow((ax - g.y - 1.) / 2.6, 2.)) * exp(-pow((fract(s / 30.) - .5) * 30. / 2.6, 2.)) * step(0., s) * step(s, g.x) + exp(-pow((ax - g.y - 1.) / 1.2, 2.)) * fern * .06;
    if (g.z < 1.5) { be *= 1. - in_; gelb *= 1. - in_; lamp += vec3(1.5, 1.25, .85) * li * 2.2; float mitte = str(x, 0., .45, a) * step(.4, fract(s / 50.)), rand = str(ax, g.y - 1.6, .45, a), sch = step(6., s) * step(s, 36.) * step(2., ax) * step(ax, g.y - 3.) * step(.45, fract(ax / 3.6)), ziel = step(300., s) * step(s, 345.) * str(ax, 9., 3., a), tz = step(150., s) * step(mod(s, 150.), 22.) * step(s, 760.) * (str(ax, 7., .9, a) + str(ax, 10., .9, a)); weiss = max(weiss, in_ * clamp(mitte + rand + sch + ziel + tz, 0., 1.)); gummi = max(gummi, in_ * smoothstep(7., 1., abs(ax - 4.)) * smoothstep(100., 300., s) * smoothstep(1300., 700., s)); }
    else { be *= 1. - in_; lamp += vec3(.12, .36, 1.9) * li * 2.4; gelb = max(gelb * (1. - in_), in_ * clamp(str(x, 0., .16, a) + str(ax, g.y - 1.1, .13, a) + str(ax, g.y - .6, .13, a), 0., 1.)); lamp += vec3(.10, 1.5, .55) * exp(-x * x * .9) * exp(-pow((fract(s / 15.) - .5) * 15. / 1.3, 2.)) * 1.4; } }
  // Unter dem Drohnenflug: Rollwege als leuchtendes Netz, dazwischen Containerhöfe, überall fahren kleine Lichter
  vec3 hof = vec3(0.), warm = vec3(0.); float bunt = 0.; { vec2 G = w / 170., c = floor(G); if (c.y > -23.5 && c.y < -18.5) { vec2 q = (fract(G) - .5) * 170., e = 85. - abs(q), id = floor(G + .5); float in_ = smoothstep(9. + a, 9. - a, min(e.x, e.y)), ein = smoothstep(9., 13., max(e.x, e.y)); as = max(as, in_);
    vec2 L = exp(-pow((e - 10.) / 1.5, vec2(2.))) * exp(-pow((fract(q.yx / 15.) - .5) * 15. / 1.5, vec2(2.))) * step(10., e.yx); lamp += vec3(.12, .38, 2.) * (L.x + L.y) * 2.6; vec2 Z = exp(-e * e * .5) * exp(-pow((fract(q.yx / 12. + .5) - .5) * 12. / 1.2, vec2(2.))); lamp += vec3(.10, 1.5, .55) * (Z.x + Z.y) * 1.3; gelb = max(gelb, in_ * ein * max(str(e.x, 0., .2, a), str(e.y, 0., .2, a)));
    float r1 = hash(vec2(id.x, 3.)), r2 = hash(vec2(id.y, 7.)), s1 = r1 > .5 ? 1. : -1., s2 = r2 > .5 ? 1. : -1.; vec2 u = vec2(mod(w.y + s1 * uTime * (18. + 12. * r1) + r1 * 90., 96.) - 48., mod(w.x + s2 * uTime * (18. + 12. * r2) + r2 * 90., 96.) - 48.) * vec2(s1, s2); lamp += vec3(1.6, 1.35, .95) * (exp(-dot(vec2(e.x, u.x) - vec2(3., 0.), vec2(e.x, u.x) - vec2(3., 0.)) * .5) + exp(-dot(vec2(e.y, u.y) - vec2(3., 0.), vec2(e.y, u.y) - vec2(3., 0.)) * .5)) * 3.; warm += vec3(1., .82, .52) * (exp(-pow((e.x - 3.) / 2.6, 2.)) * smoothstep(-20., -1., u.x) * step(u.x, 0.) + exp(-pow((e.y - 3.) / 2.6, 2.)) * smoothstep(-20., -1., u.y) * step(u.y, 0.)) * 1.6;
    float h = hash(c + 5.); if (h > .22) { vec2 i2 = abs(q); float inh = smoothstep(70. + a, 70. - a, max(i2.x, i2.y)); be = max(be, inh * (1. - as)); vec2 k = vec2(q.x / 3.1, q.y / 12.6), ki = floor(k), kf = fract(k); float reihe = step(.42, fract((q.x + 70.) / 31.)), da = step(.40, hash(ki + c * 31.)), rand = smoothstep(0., .06 + a * .1, kf.x) * smoothstep(1., .94 - a * .1, kf.x) * smoothstep(.01, .04, kf.y) * smoothstep(.99, .96, kf.y); bunt = inh * reihe * da * rand * step(max(i2.x, i2.y), 66.); float hu = hash(ki * 1.7 + c); hof = hu < .3 ? vec3(.62, .20, .08) : hu < .5 ? vec3(.08, .34, .40) : hu < .7 ? vec3(.66, .44, .10) : hu < .88 ? vec3(.52, .52, .50) : vec3(.12, .20, .46); vec2 mt = abs(i2 - 46.); warm += (h > .6 ? vec3(1.3, .78, .34) : vec3(.62, .84, 1.2)) * exp(-dot(mt, mt) / 700.) * 2.1; lamp += vec3(2.2, 1.7, 1.1) * exp(-dot(i2 - 46., i2 - 46.) * .16) * 2.; } } }
  float hart = max(be, as); vec2 pl = w / 7.5; float fuge = max(smoothstep(.485, .496, abs(fract(pl.x) - .5)), smoothstep(.485, .496, abs(fract(pl.y) - .5))) * (1. - smoothstep(30., 140., D)); vec3 bet = mix(vec3(.085, .088, .096), vec3(.150, .146, .142), m.r * .6 + f.g * .4) * (.86 + .28 * hash(floor(pl))) * (1. - .5 * fuge), asph = mix(vec3(.036, .039, .046), vec3(.066, .067, .070), m.r * .6 + f.r * .4) * (1. - .55 * gummi);
  vec3 alb = mix(gr, bet, be); alb = mix(alb, asph, as); alb = mix(alb, vec3(.66, .65, .62) * (.72 + .4 * m.g), weiss * (.95 - .35 * gummi)); alb = mix(alb, vec3(.70, .42, .03), gelb * .9); alb = mix(alb, hof * (.42 + .22 * f.g), bunt);
  float nass = smoothstep(.43, .62, n.r * .62 + m.b * .38) * hart, nv = max(V.y, 0.); vec3 Nr = normalize(vec3((f.r - .5) * .05 + (m.r - .5) * .03, 1., (f.g - .5) * .05 + (m.g - .5) * .03) + vec3(f.b - .5, 0., f.r - .5) * .20 * (1. - nass)), R = reflect(-V, Nr); R.y = abs(R.y); float F = (.04 + .96 * pow(1. - nv, 5.)) * mix(.34, 1., nass) * mix(.10, 1., hart);
  vec3 licht = uSky + uKeyC * max(uKey.y, 0.) * .9, col = alb * licht * mix(1., .55, nass) + (luft(R) + ufer(R, .05)) * F; vec3 la = vec3(0.); for (int i = 0; i < 8; i++) { vec2 l = uSaeule[i].xy - W.xz; float d2 = dot(l, l); la += uSaeuleF[i].rgb * 340. / (300. + d2) * smoothstep(9000., 0., d2); }
  col += alb * la * 1.5 + saeulen(W, R) * F * 1.7 + (alb * 2.6 + .05) * lamp * (.8 + .5 * nass) + alb * warm;
  gl_FragColor = vec4(fog(col, vP), 1.);
}`;

// Prüfstand: Schallwände, dazwischen glühen Ringe, die Hitze läuft als Wellen nach vorn
const PRUEF = /* glsl */`
precision highp float; varying vec3 vP, vN; varying vec2 vUv; uniform sampler2D uNoise;
${COMMON}
${HASH}
void main() {
  vec3 N = normalize(vN), V = normalize(-vP); if (dot(N, V) < 0.) N = -N; float d = length(vP), a = vUv.x, z = vUv.y, seg = z / 9., c = floor(seg), f = fract(seg); vec4 n = texture2D(uNoise, vec2(a * 3., z * .03)); float weit = smoothstep(60., 220., d);
  vec2 pl = vec2(a * 24. + .5 * mod(floor(z / 1.5), 2.), z / 1.5); vec2 q = fract(pl) - .5; float loch = smoothstep(.34, .22, length(q * vec2(1.1, 1.))) * (1. - weit), fu = smoothstep(.47, .49, abs(fract(z / 3.) - .5)) * (1. - weit); vec3 alb = mix(vec3(.10, .095, .095), vec3(.19, .175, .165), n.r) * (1. - .7 * loch) * (1. - .5 * fu);
  float ring = exp(-pow((f - .5) * 20., 2.)), welle = exp(-3. * fract(uBeat - c * .125)), li = exp(-abs(f - .5) * 6.); vec3 ton = mix(vec3(1.9, .42, .06), vec3(.18, .50, 1.9), .5 + .5 * sin(c * .55 + a * 6.283)); vec3 hd = uHero - vP;
  vec3 col = alb * (uSky * .9 + ton * li * (.7 + 2.2 * welle) + uHeroC * 1.4 / (1. + dot(hd, hd) * .10)); col += ton * ring * (.4 + 2.6 * welle);
  float st = texture2D(uNoise, vec2(a * 5., z * .010 - uTime * .9)).r; col += ton * smoothstep(.66, .92, st) * .55; col += ton * pow(1. - abs(dot(N, V)), 4.) * .14; float nk = exp(-pow(d * .0070, 1.4)); gl_FragColor = vec4(col * nk + uFogB * (1. - nk), 1.);
}`;

// Wolkenmeer für den Schluss: Höhe aus Rauschen, die Sonne steht flach darüber
const MEER_V = `uniform sampler2D uNoise; uniform float uTime; varying vec3 vP; varying float vH; varying vec2 vW; float hoch(vec2 w) { return texture2D(uNoise, w * .00042).r * 62. + texture2D(uNoise, w * .0013 + .3).g * 30. + texture2D(uNoise, w * .0051).b * 9.; } void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xz; vH = hoch(vW); w.y += vH - 60.; vP = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }`;
const WOLKEN = /* glsl */`
precision highp float; varying vec3 vP; varying float vH; varying vec2 vW; uniform float uNebel;
${COMMON}
${HASH}
${HIMMEL}
float hoch(vec2 w) { return texture2D(uNoise, w * .00042).r * 62. + texture2D(uNoise, w * .0013 + .3).g * 30. + texture2D(uNoise, w * .0051).b * 9. + texture2D(uNoise, w * .021).r * 3.; }
void main() {
  float D = length(vP), e = 4. + D * .02; vec2 g = vec2(hoch(vW + vec2(e, 0.)) - hoch(vW - vec2(e, 0.)), hoch(vW + vec2(0., e)) - hoch(vW - vec2(0., e))) / (2. * e); vec3 N = normalize(vec3(-g.x, .62, -g.y)), V = normalize(-vP); float li = smoothstep(-.35, .75, dot(N, uSun) + N.y * .12), tief = smoothstep(18., 72., vH);
  vec3 c = mix(uZen * 1.7 + uFogB * .22, uFogB * .95 + uSunC * 1.1, li) * (.55 + .55 * tief) + uSunC * pow(1. - max(dot(N, V), 0.), 3.) * .6 * max(dot(-V, uSun), 0.); vec3 h = luft(normalize(vec3(-V.x, max(.004, -V.y), -V.z))); gl_FragColor = vec4(mix(mix(c, h, 1. - exp(-pow(D * .00030, 1.5))), uFogB, uNebel), 1.);
}`;

export const FL = {
  gemein, himmel: mat(SKY_V, ABEND, { side: THREE.BackSide, depthWrite: false }, gemein), feld: mat(WELT_V, FELD, {}, gemein), pruef: mat(WELT_V, PRUEF, { side: THREE.DoubleSide }, gemein), wolken: mat(MEER_V, WOLKEN, { side: THREE.DoubleSide }, gemein)
};
