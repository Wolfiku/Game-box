// ── Licht des Eisfalls: durchscheinendes Eis, Schmelzwasser, Wolkenmeer, Eisvorhang, fallendes Wasser, Regenbogen ─
import { THREE, mat, COMMON } from './gl.js';
import { HASH } from './stadtlicht.js';
import { HIMMEL, SPIEGEL } from './hafenlicht.js';
import { E, ADD, GLUT, FEUER_L, RISSE } from './schneelicht.js';

// uLauf: wie weit das Wasser schon geflossen ist · uTau: 0 gefroren … 1 überall Schmelzwasser · uDurch: Licht, das durch das Eis fällt
export const gemein = { ...E.gemein, uLauf: { value: 0 }, uTau: { value: 0 }, uDurch: { value: new THREE.Vector3(.1, .2, .3) }, uBogen: { value: 0 }, uAuf: { value: 0 }, uDecke: { value: 1 } };

// Boden und Wände. uv = quer, längs · art = Eis 0…1, Tiefe in Spalten, Ebenheit zur Bahn, Höhe über der Bahn
const FALL_V = /* glsl */`
attribute vec4 art; varying vec3 vP, vN; varying vec2 vUv; varying vec4 vA; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz - cameraPosition; vN = mat3(modelMatrix) * normal; vUv = uv; vA = art; gl_Position = projectionMatrix * viewMatrix * w; }`;
const EISFALL = /* glsl */`
precision highp float; varying vec3 vP, vN; varying vec2 vUv; varying vec4 vA; uniform float uLauf, uTau; uniform vec3 uDurch;
${COMMON}
${HASH}
${HIMMEL}
${SPIEGEL}
${GLUT}
${FEUER_L}
${RISSE}
void main() {
  vec3 N = normalize(vN), V = normalize(-vP), W = vP + cameraPosition; float D = length(vP), nah = 1. / (1. + D * .020), fern = smoothstep(300., 60., D); vec4 m = texture2D(uNoise, vUv * .047), g = texture2D(uNoise, vUv * .80), n = texture2D(uNoise, vUv * .011);
  // Seitenwände von Schluchten laufen an der Höhe entlang, die große Wand an der Strecke. k = (quer, in Fallrichtung)
  float seit = step(vA.z + (m.r - .5) * .3, .62); float wand = step(1.5, vA.z); vec2 k = mix(vec2(vUv.x + wand * max(vA.w, 0.) * sign(vUv.x), vUv.y), vec2(vUv.y, vA.w + vUv.x * .3), seit); float schraeg = 1. - smoothstep(.45, .85, N.y);
  float wo = (texture2D(uNoise, k * vec2(.010, .013)).g - .5) * mix(5., 2.6, wand) + (texture2D(uNoise, k * vec2(.05, .045)).r - .5) * 1.2; vec2 q = vec2(k.x + wo, k.y);
  float s1 = texture2D(uNoise, q * vec2(.052, .0050)).r, s2 = texture2D(uNoise, q * vec2(.170, .012)).g, s3 = texture2D(uNoise, q * vec2(.62, .035)).b, t1 = texture2D(uNoise, (q + vec2(1.1, 0.)) * vec2(.052, .0050)).r, t2 = texture2D(uNoise, (q + vec2(.45, 0.)) * vec2(.170, .012)).g, t3 = texture2D(uNoise, (q + vec2(.14, 0.)) * vec2(.62, .035)).b;
  s3 = mix(.5, s3, min(1., nah * 1.6)); s2 = mix(.5, s2, fern * .7 + .3); float str = s1 * .46 + s2 * .34 + s3 * .20, rel = (s1 - t1) * 1.5 + (s2 - t2) * 1.6 * fern + (s3 - t3) * 1.3 * nah; vec3 T = normalize(vec3(N.z, 0., -N.x) + vec3(1e-3, 0., 0.)); vec3 Ne = normalize(N + T * rel * 2.3 * schraeg + vec3(m.r - .5, m.b - .5, m.g - .5) * .30 + vec3(g.r - .5, 0., g.g - .5) * .16 * nah);
  vec3 la = feuerlicht(W, Ne), licht = mix(uGround, uSky, Ne.y * .5 + .5) + uKeyC * max(dot(Ne, uKey), 0.) + uPolar * vec3(.015, .125, .080);
  // Eis: im Kern dunkelblau, an dünnen Stellen türkis, vorn weiß überfroren
  float dick = smoothstep(.22, .74, str + (n.r - .5) * .34), reif = smoothstep(.40, .78, s2 * .34 + s3 * .22 + n.b * .55 - .04 + rel * .8), kn = texture2D(uNoise, k * vec2(.021, .060)).b; reif = max(reif, smoothstep(.60, .74, kn) * .7);
  vec3 tief = mix(vec3(.020, .125, .225), vec3(.070, .350, .480), dick), eis = tief * (licht * 1.7 + la * 1.2) + tief * uDurch * (1.1 + 1.8 * dick * dick);
  float r1 = riss(k, .030, .013), r2 = riss(k + 31., .085, .012), adern = exp(-r1 * r1) * .8 + exp(-r2 * r2) * .35 * nah; eis += vec3(.40, .68, .88) * (licht + la) * adern * .42;
  eis = mix(eis, vec3(.70, .82, .93) * (licht + la), reif * .62); vec3 R = reflect(-V, Ne); R.y = abs(R.y); float F = .05 + .95 * pow(1. - max(dot(Ne, V), 0.), 5.); eis += (luft(R) + polar(R, 3) + glut(R)) * F * (1. - reif * .7) * .75 + uKeyC * pow(max(dot(reflect(-V, Ne), uKey), 0.), 60.) * (1. - reif) * 1.6;
  // Risse, die hinter dem Roboter aufspringen und kurz nachglühen
  float hin = uHeroS - vUv.y, sp = smoothstep(-2., 6., hin) * exp(-max(hin, 0.) * .030) * exp(-abs(vUv.x) * .10) * step(.45, vA.x); eis += vec3(.25, 1.1, 1.5) * sp * exp(-r2 * r2 * 1.6) * 1.3;
  // Fels zwischen den Eisströmen
  float fe = smoothstep(.555, .625, texture2D(uNoise, k * vec2(.0085, .0060) + 5.).r * .7 + m.g * .3) * smoothstep(16., 44., abs(vUv.x) + vA.w * .8) * schraeg * (1. - .55 * wand), sch = texture2D(uNoise, vec2(k.x * .02, k.y * mix(.050, .035, wand) + k.x * .012 + n.r)).g; vec3 fels = mix(vec3(.040, .052, .082), vec3(.115, .130, .170), sch * .6 + g.r * .4) * (licht * 1.5 + la * 1.4); fels = mix(fels, vec3(.70, .80, .92) * (licht + la), smoothstep(.55, .70, sch + rel * .6) * .6); eis = mix(eis, fels, fe);
  // Schnee auf allem, was oben flach ist
  float rip = texture2D(uNoise, vUv * vec2(.045, .30)).g; vec3 Ns = normalize(N + vec3((m.r - .5) * .55 + (g.r - .5) * .40 * nah, 0., (rip - .5) * .60 * nah + (m.g - .5) * .55)); vec3 ls = mix(uGround, uSky, Ns.y * .5 + .5) + uKeyC * max(dot(Ns, uKey), 0.) + la; vec3 sn = mix(vec3(.50, .62, .82), vec3(.86, .90, .96), smoothstep(.30, .66, n.g * .45 + m.b * .35 + rip * .2)) * ls + vec3(.10, .20, .34) * uSky * .30; { vec2 z = floor(vUv * 21.); float h = hash(z), an = step(.988, h) * step(.62, fract(h * 731. + dot(V, vec3(17., 9., 23.)) * 1.3 + uTime * .15)); sn += ls * an * 6. * smoothstep(46., 6., D); }
  float schnee = smoothstep(.62, .84, N.y + (m.g - .5) * .3) * (1. - smoothstep(.30, .52, vA.x + (n.r - .5) * .7)); vec3 col = mix(eis, sn, schnee);
  // Blankeis auf flachen Stellen spiegelt den Himmel
  float glatt = (1. - schnee) * smoothstep(.75, .95, N.y); if (glatt > .01) { vec3 Ng = normalize(N + vec3(m.r - .5, 0., m.b - .5) * .09 + vec3(g.r - .5, 0., g.g - .5) * .03 * nah), Rg = reflect(-V, Ng); Rg.y = abs(Rg.y); float Fg = .04 + .96 * pow(1. - max(dot(Ng, V), 0.), 5.); vec2 pa = V.xz / max(V.y, .22) * -.9; float e1 = riss(vUv, .021, .012), e2 = riss(vUv + pa * 1.4, .034, .010); vec3 bl = mix(vec3(.010, .085, .150), vec3(.040, .260, .370), dick) * (licht * 1.3 + uDurch) + vec3(.55, .80, .95) * licht * (exp(-e1 * e1) * .5 + exp(-e2 * e2) * .2) * nah * 1.3 + (luft(Rg) + polar(Rg, 3) * 1.2 + glut(Rg) + saeulen(W, Rg) * .8) * Fg; col = mix(col, bl, glatt * .85); }
  // Schmelzwasser läuft in Bahnen über das Eis
  if (uTau > .01) { float f1 = texture2D(uNoise, vec2(q.x * .16, k.y * .014 + (seit > .5 ? uLauf * .9 : -uLauf))).r * .55 + texture2D(uNoise, vec2(q.x * .52, k.y * .040 + (seit > .5 ? uLauf * 1.7 : -uLauf * 1.8))).g * .45, wo2 = smoothstep(.40, .62, s1 * .6 + n.g * .4), na = uTau * schraeg * wo2; col = mix(col, col * .62 + (luft(R) * .10 + uDurch * tief * 1.5), na * .6); col += (licht * .75 + la * .4) * vec3(.80, .93, 1.) * smoothstep(.54, .74, f1) * na * .75; }
  // Spalten: nach unten dunkel, am Grund blaues Glimmen
  float ti = smoothstep(-1.2, -17., vA.y), grund = smoothstep(-13., -18.5, vA.y) * smoothstep(.55, .88, N.y); col *= 1. - .40 * ti; col += vec3(.03, .26, .40) * (smoothstep(-3., -17., vA.y) * (.16 + .30 * m.g) + grund * .5) * (uSky + .35);
  float ve = texture2D(uNoise, vec2(vUv.y * .0052 - uTime * .16, vUv.x * .034)).r * .6 + texture2D(uNoise, vec2(vUv.y * .016 - uTime * .44, vUv.x * .12)).g * .4; col = mix(col, (uSky * 1.05 + uKeyC * .45 + la * .6) * .92, smoothstep(.52, .76, ve) * uSturm * .5 * smoothstep(.5, .9, N.y) * smoothstep(-3., 0., vA.y));
  gl_FragColor = vec4(fog(col, vP), 1.);
}`;

// Schmelzwasser: Fluss oben, Sturzbach an der Wand, Bach in der Schlucht. uv = quer, längs
const FLUSS_V = /* glsl */`varying vec3 vP, vN; varying vec2 vUv; void main() { vP = position - cameraPosition; vN = normal; vUv = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
const FLUSS = /* glsl */`
precision highp float; varying vec3 vP, vN; varying vec2 vUv; uniform float uLauf; uniform vec3 uDurch;
${COMMON}
${HIMMEL}
${SPIEGEL}
${GLUT}
void main() {
  vec3 N = normalize(vN), V = normalize(-vP), W = vP + cameraPosition; float D = length(vP), steil = 1. - smoothstep(.35, .92, N.y), fein = 1. / (1. + D * .012), L = uLauf; vec2 w = vUv; float wi = (texture2D(uNoise, vec2(w.x * .03, w.y * .010 - L * .5)).g - .5) * 7.; w.x += wi;
  vec4 a = texture2D(uNoise, vec2(w.x * .050, w.y * .016 - L)), b = texture2D(uNoise, vec2(w.x * .17, w.y * .045 - L * 1.7)), c = texture2D(uNoise, vec2(w.x * .55, w.y * .15 - L * 3.1)); vec3 Nw = normalize(N + vec3((a.r - .5) * .55 + (b.g - .5) * .55 * fein + (c.r - .5) * .40 * fein, 0., (a.g - .5) * .45 + (b.b - .5) * .55 * fein + (c.g - .5) * .40 * fein)), R = reflect(-V, Nw); R.y = abs(R.y); float F = .03 + .97 * pow(1. - max(dot(Nw, V), 0.), 5.);
  vec3 licht = uSky + uKeyC * max(dot(Nw, uKey), 0.), col = mix(vec3(.010, .120, .170), vec3(.040, .400, .440), smoothstep(.35, .70, a.r * .6 + b.r * .4)) * (licht * 1.15 + uDurch * .8) + (min(luft(R), vec3(1.1)) + glut(R) + saeulen(W, R)) * F * .72 + uSunC * pow(max(dot(R, uSun), 0.), 60.) * 1.4;
  float sch = smoothstep(.60 - .20 * steil, .80 - .12 * steil, a.b * .34 + b.r * .36 + c.b * .30 + .05 * steil), gi = smoothstep(.66, .80, c.r * .6 + b.g * .4) * .5; col = mix(col, vec3(.70, .84, .90) * min(licht * .85 + uDurch * .2, vec3(1.35)), clamp(sch * .80 + gi * fein, 0., 1.)); gl_FragColor = vec4(fog(col, vP), 1.);
}`;

// Wolkenmeer. Von unten eine graue Decke, von oben Watte im Morgenlicht. Dicht vor der Kamera löst es sich auf
const WOLKE_V = /* glsl */`varying vec3 vP; varying vec2 vUv; uniform sampler2D uNoise; uniform float uTime; void main() { vec3 p = (modelMatrix * vec4(position, 1.)).xyz; vec2 w = p.xz; float d = length(position.xz); p.y += ((texture2D(uNoise, w * .00065 + uTime * .0008).r - .5) * 70. + (texture2D(uNoise, w * .0026).g - .5) * 34.) * smoothstep(4200., 1500., d); vUv = w; vP = p - cameraPosition; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`;
const WOLKE = /* glsl */`
precision highp float; varying vec3 vP; varying vec2 vUv; uniform float uDecke;
${COMMON}
${HIMMEL}
${GLUT}
float ho(vec2 p) { float t = uTime * .0022; vec2 v = texture2D(uNoise, p * .0011 + t).gb - .5; return texture2D(uNoise, p * .0017 + v * .10 + t).r * .52 + texture2D(uNoise, p * .0052 + v * .22 - t).g * .28 + texture2D(uNoise, p * .0170 + v * .3 + t * 3.).b * .14 + texture2D(uNoise, p * .055 - t * 4.).r * .06; }
void main() {
  float D = length(vP), h = ho(vUv); vec2 sr = normalize(uSun.xz + 1e-4); float g1 = ho(vUv + sr * 26.), g2 = ho(vUv + sr * 90.), li = clamp((h - g1) * 5. + (h - g2) * 2.6 + .42, 0., 1.), ob = step(vP.y, 0.); vec3 d = normalize(vP);
  vec3 oben = mix(uFogB * .55 + uZen * .55, uFogB * .75 + uSky * .42 + uKeyC * .40 + uSunC * .5, li) * (.62 + .75 * smoothstep(.30, .66, h)) + uSunC * pow(max(dot(d, uSun), 0.), 5.) * li * 1.3 + glut(d) * .4, unten = mix(uFogB, uFogA, .35) * (.70 + .6 * h) + uZen * .25; vec3 c = mix(unten, oben, ob);
  float w = 1. - exp(-pow(D * .00052, 1.6)); c = mix(c, uFogB + uSunC * pow(max(dot(d, uSun), 0.), 6.), w); float a = smoothstep(14., 90., D) * mix(uDecke * smoothstep(.34, .50, h + .06), smoothstep(.22, .36, h + .12), ob); gl_FragColor = vec4(c, a);
}`;

// Eisvorhang von innen: links Fels und altes Eis, rechts scheint der Tag durch die gefrorenen Strähnen. uv = Bogen 0 rechts … 1 links, längs
const VORHANG = /* glsl */`
precision highp float; varying vec3 vP, vN; varying vec2 vUv; uniform vec3 uDurch;
${COMMON}
${HASH}
${HIMMEL}
${SPIEGEL}
${RISSE}
${FEUER_L}
void main() {
  vec3 N = normalize(vN), V = normalize(-vP), W = vP + cameraPosition; if (dot(N, V) < 0.) N = -N; float D = length(vP), a = vUv.x, z = vUv.y, h = sin(min(a, 1. - a) * 3.14159), nah = 1. / (1. + D * .02); vec2 q = vec2(z + (texture2D(uNoise, vec2(z * .02, a * 1.3)).g - .5) * 5., a * 26.);
  float s1 = texture2D(uNoise, q * vec2(.060, .012)).r, s2 = texture2D(uNoise, q * vec2(.21, .030)).g, s3 = texture2D(uNoise, q * vec2(.80, .07)).b, t1 = texture2D(uNoise, (q + vec2(.9, 0.)) * vec2(.060, .012)).r, t2 = texture2D(uNoise, (q + vec2(.35, 0.)) * vec2(.21, .030)).g, str = s1 * .44 + s2 * .36 + s3 * .20, rel = (s1 - t1) * 1.6 + (s2 - t2) * 2.; vec3 T = normalize(vec3(N.z, 0., -N.x) + 1e-3), Ne = normalize(N + T * rel * 2.6);
  float hell = smoothstep(.62, .20, a) * (.35 + .65 * smoothstep(.0, .10, a)), duenn = smoothstep(.38, .68, str), wand = 1.; float zug = .80 + .20 * sin(uTime * .9 + z * .05); vec3 la = feuerlicht(W, Ne), licht = mix(uGround, uSky, Ne.y * .5 + .5) + la;
  vec3 col = mix(vec3(.010, .070, .135), vec3(.050, .250, .370), duenn) * licht * 1.8; float r1 = riss(q, .05, .015); col += vec3(.45, .75, .95) * licht * exp(-r1 * r1) * .35;
  vec3 tag = mix(vec3(.10, .62, .95), mix(vec3(.70, 1.05, 1.20), vec3(1.55, 1.10, .85), smoothstep(.40, .05, a)), duenn * duenn); col += tag * uDurch * hell * (.18 + 2.6 * pow(duenn, 2.2)) * zug * 1.7;
  float fe = smoothstep(.50, .62, texture2D(uNoise, q * vec2(.014, .02) + 3.).r) * smoothstep(.52, .70, a); col = mix(col, mix(vec3(.045, .055, .085), vec3(.12, .13, .17), s3) * licht * 1.6, fe * .8); float welle = exp(-2.6 * fract(uBeat * .5 - z / 44.)); col += vec3(.20, .80, 1.10) * welle * exp(-r1 * r1 * .7) * .35 * (1. - hell); col += (luft(reflect(-V, Ne)) * .5 + tag * uDurch * hell * .3) * pow(1. - max(dot(Ne, V), 0.), 4.);
  gl_FragColor = vec4(fog(col, vP), 1.);
}`;

// Fallendes Wasser als Schleier. uv = quer 0…1, Meter ab Kante · uAuf öffnet den Schleier von oben
const SCHLEIER = auf => /* glsl */`
precision highp float; varying vec3 vP, vN; varying vec2 vUv; uniform vec3 uDurch; uniform float uAuf;
${COMMON}
${HIMMEL}
void main() { ${auf ? 'if (vUv.y > uAuf) discard;' : ''} float t = uTime, y = vUv.y, x = vUv.x, D = length(vP); vec2 q = vec2(x * 1.7 + (texture2D(uNoise, vec2(x * .6, y * .012 - t * .12)).g - .5) * .25, y); float a = texture2D(uNoise, vec2(q.x * .8, q.y * .010 - t * .42)).r, b = texture2D(uNoise, vec2(q.x * 2.6, q.y * .026 - t * .85)).g, c = texture2D(uNoise, vec2(q.x * 7.5, q.y * .060 - t * 1.7)).b, s = a * .4 + b * .35 + c * .25, r = smoothstep(0., .10, x + (a - .5) * .12) * smoothstep(1., .90, x + (b - .5) * .12); vec3 l = uSky * 1.15 + uKeyC * .75 + uDurch * .5; vec3 col = mix(vec3(.18, .58, .72), vec3(.94, 1., 1.03), smoothstep(.38, .62, s)) * l + uSunC * pow(max(dot(normalize(vP), uSun), 0.), 8.) * 1.5; float al = r * smoothstep(.26, .52, s + .06) * .94${auf ? ' * smoothstep(0., 7., uAuf - vUv.y + 1.)' : ''} * smoothstep(3., 12., D); gl_FragColor = vec4(fog(col, vP), al); }`;
const BOGEN = /* glsl */`
precision highp float; varying vec3 vP, vN; varying vec2 vUv; uniform float uBogen;
${COMMON}
void main() { float v = vUv.y, D = length(vP); vec3 c = clamp(vec3(abs((1. - v) * 5.4 - 3.6) - .9, 1.9 - abs((1. - v) * 5.4 - 2.4), 1.9 - abs((1. - v) * 5.4 - 3.9)), 0., 1.); c = vec3(smoothstep(.45, .85, v), smoothstep(.20, .50, v) * smoothstep(.95, .62, v), smoothstep(.02, .28, v) * smoothstep(.55, .32, v)) + vec3(.35, 0., .5) * smoothstep(.16, .04, v); float a = smoothstep(0., .14, v) * smoothstep(1., .86, v) * smoothstep(0., .16, vUv.x) * smoothstep(1., .84, vUv.x) * smoothstep(18., 70., D); gl_FragColor = vec4(c * a * uBogen * (uKeyC * .28 + uSunC * .3 + .06), 1.); }`;

const zart = { transparent: true, depthWrite: false, side: THREE.DoubleSide };
export const W9 = {
  gemein, eis: mat(FALL_V, EISFALL, { side: THREE.DoubleSide }, gemein), fluss: mat(FLUSS_V, FLUSS, { side: THREE.DoubleSide }, gemein), wolke: mat(WOLKE_V, WOLKE, zart, gemein), vorhang: mat(FLUSS_V, VORHANG, { side: THREE.DoubleSide }, gemein),
  schleier: mat(FLUSS_V, SCHLEIER(false), zart, gemein), schleierAuf: mat(FLUSS_V, SCHLEIER(true), zart, gemein), bogen: mat(FLUSS_V, BOGEN, ADD, gemein)
};
