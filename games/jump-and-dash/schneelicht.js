// ── Licht von Welt 2: Himmel mit Polarlicht und Vulkan, Schnee, Blankeis, Glutrisse, Schollen, Eisröhre, Lawine, Flammen, Flocken ─
// Schnee, Fahrbahn und Schollen spiegeln denselben Himmel und bekommen Licht von den acht nächsten Feuern (uSaeule).
import { THREE, mat, COMMON } from './gl.js';
import { HASH, SKY_V } from './stadtlicht.js';
import { HIMMEL, SPIEGEL, H } from './hafenlicht.js';

export const ADD = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true, depthWrite: false, side: THREE.DoubleSide };
const gemein = { ...H.gemein, uStern: { value: 0 }, uSonne: { value: 0 }, uSicht: { value: 0 }, uSturm: { value: 1 }, uGlut: { value: 0 }, uVulkan: { value: new THREE.Vector2(0, 8) }, uMenge: { value: 1 }, uWind: { value: new THREE.Vector3(6, -6, 4) }, uBruch: { value: new THREE.Vector2(-1e9, 0) } };

// Glutschein am Horizont, auch für alle Spiegelungen. uVulkan = Richtung in Grad, Höhe in Grad
export const GLUT = /* glsl */`
uniform float uGlut, uSicht, uSturm; uniform vec2 uVulkan;
float vaz(vec3 d) { float a = atan(d.x, -d.z) * 57.2958 - uVulkan.x; return mod(a + 540., 360.) - 180.; }
vec3 glut(vec3 d) { float a = vaz(d); return vec3(1.7, .42, .09) * uGlut * exp(-abs(a) / 13.) * exp(-abs(d.y) * 7.) * uSicht; }
`;
const HIMMEL_F = /* glsl */`
precision highp float; varying vec3 vD; uniform float uStern, uBruch, uSonne;
${COMMON}
${HASH}
${HIMMEL}
${GLUT}
void main() {
  vec3 d = normalize(vD); float s = max(dot(d, uSun), 0.), y = max(d.y, 0.); vec3 c = luft(d); vec2 p = d.xz / (d.y + .16);
  for (int i = 0; i < 2; i++) { float q = float(i); vec2 sp = p * (80. + 85. * q), sc = floor(sp), sf = fract(sp) - .5; float h = hash(sc + 40. + q * 9.), g = step(.968 - .014 * q, h), fu = .55 + .45 * sin(uTime * (2. + 4. * fract(h * 77.)) + h * 900.); c += mix(vec3(.62, .78, 1.), vec3(1., .80, .66), fract(h * 331.)) * g * exp(-dot(sf, sf) * 46.) * (.25 + 3.4 * fract(h * 57.)) * fu * uStern * smoothstep(.05, .30, d.y); }
  c += polar(d, 7) * 1.15;
  // Mond mit Hof
  vec3 md = normalize(vec3(-.42, .50, -.76)); float ma = acos(clamp(dot(d, md), -1., 1.)); vec2 mq = vec2(dot(d, normalize(cross(vec3(0., 1., 0.), md))), dot(d, normalize(cross(md, cross(vec3(0., 1., 0.), md))))) / .042; float mk = smoothstep(.042, .0405, ma) * (.62 + .5 * texture2D(uNoise, mq * .17 + .2).r); c = mix(c, vec3(.92, 1.0, 1.12), mk * uStern); c += vec3(.24, .36, .58) * (exp(-ma * 16.) * .5 + exp(-ma * 4.) * .14) * uStern;
  c += vec3(7., 4.6, 2.5) * uSonne * (smoothstep(.99925, .99962, s) + .20 * pow(s, 900.) + .05 * pow(s, 90.));
  // Wolkenfetzen, die der Sturm vor sich her treibt
  float t = uTime * (.004 + .02 * uSturm); vec2 w = texture2D(uNoise, p * .05 + t).gb - .5; float n = texture2D(uNoise, p * vec2(.075, .11) + w * .16 + t).r * .6 + texture2D(uNoise, p * .26 + w * .2 - t * .6).g * .28 + texture2D(uNoise, p * .8 + t).b * .12, l = texture2D(uNoise, p * vec2(.075, .11) + w * .16 + t + md.xz * .03).r, k = smoothstep(.62 - .34 * uWolk, .88 - .30 * uWolk, n) * smoothstep(.01, .16, d.y); c = mix(c, mix(uZen * 1.2 + uFogB * .16, uFogB * 1.15 + uSky * .35, smoothstep(-.10, .13, n - l + .015)) + glut(d) * .7, k * .84);
  // Drei Bergketten, die hinteren im Dunst
  float az = atan(d.x, -d.z) / 6.283185;
  for (int i = 0; i < 3; i++) { float q = float(i), f = 2. + q; vec2 e = vec2(az * f, .17 + q * .29); float r1 = texture2D(uNoise, e).r, r2 = 1. - abs(texture2D(uNoise, e * vec2(4., 1.) + .3).g * 2. - 1.), r3 = 1. - abs(texture2D(uNoise, e * vec2(13., 1.) + .6).b * 2. - 1.), hu = (.030 + .150 * r1 * r1 + .050 * r2 * r1 + .012 * r3) * (1.15 - .30 * q); float g = hu - d.y; if (g < 0.) continue;
    vec2 u = vec2(az * f * 13., d.y * 6.); float a1 = texture2D(uNoise, u + vec2(d.y * 2., 0.)).r - texture2D(uNoise, u + vec2(d.y * 2. + .02, .012)).r, fe = smoothstep(.42, .60, texture2D(uNoise, u * vec2(2.3, 1.7)).g + g * 1.2 - .12); vec3 be = mix(uZen * 1.5 + uSky * .16, uSky * .62 + uKeyC * .42, smoothstep(-.05, .07, a1)); be = mix(be, uZen * .7 + uFogA * .4, fe * .55) + uPolar * vec3(.006, .060, .040) + glut(d) * .32; c = mix(c, mix(be, uFogB, clamp(.70 - .22 * q + exp(-d.y * 26.) * .35, 0., 1.)), smoothstep(0., .0016, g)); }
  // Der Vulkan
  float a = vaz(d), v = d.y * 57.2958, S = uVulkan.y, wo2 = texture2D(uNoise, vec2(a * .021, v * .03)).r - .5, hang = clamp((abs(a + wo2 * S * .10) - S * .13) / (S * 2.5), 0., 1.), hv = S * pow(1. - hang, 2.1) * (1. - .035 * smoothstep(S * .13, 0., abs(a))) + (texture2D(uNoise, vec2(a * .06, .4)).g - .5) * S * .06;
  vec3 feuer = vec3(2.2, .62, .11); float ob = v - S; c += feuer * uGlut * (exp(-length(vec2(a * .8, ob)) / (S * .22)) * 1.3 + exp(-length(vec2(a * .55, ob)) / (S * .8)) * .30);
  { float hh = max(ob, 0.) / S, dr = hh * hh * S * .42, br = S * (.12 + .50 * hh), x = (a - dr) / br, tt = uTime * .035; vec2 ru = vec2(x * .32 + hh * .2, hh * .42 - tt); float q1 = texture2D(uNoise, ru).r * .55 + texture2D(uNoise, ru * 2.3 + tt * .3).g * .30 + texture2D(uNoise, ru * 5.6).b * .15, li = texture2D(uNoise, ru + vec2(.03, .035)).r, den = smoothstep(1.15, .35, abs(x) + (q1 - .5) * 1.5) * smoothstep(-.02, .05, ob / S) * smoothstep(3.4, .8, hh) * smoothstep(.0, .5, uGlut); vec3 ra = mix(uZen * .8 + vec3(.012, .010, .014), uFogB * .7 + uSky * .3, smoothstep(-.06, .10, li - q1 + .02)) + feuer * (.95 * exp(-hh * 3.) + .22 * exp(-hh * .9)) * (.35 + 1.3 * q1) * uGlut; c = mix(c, ra, den * .94); 
    float fo = exp(-pow(a / (S * (.05 + .10 * max(hh, 0.))), 2.)) * smoothstep(.62 + .9 * uBruch, .0, hh) * step(0., ob), fz = texture2D(uNoise, vec2(a / S * 1.6, hh * .9 - uTime * .32)).r * .6 + texture2D(uNoise, vec2(a / S * 5., hh * 2.6 - uTime * .7)).g * .4; c += feuer * fo * smoothstep(.40, .68, fz) * (2.6 + 2.4 * uBruch) * min(uGlut, 1.5); }
  { float ein = smoothstep(.05, -.05, v - hv), tf = clamp((S - v) / S, 0., 1.), u = a / (S * (.13 + 2.4 * tf * tf)); float g1 = texture2D(uNoise, vec2(u * 1.7, v * .045)).r - texture2D(uNoise, vec2(u * 1.7 + .05, v * .045 + .02)).r; vec3 be = mix(vec3(.016, .013, .020) + uZen * .30, uSky * .14 + uKeyC * .10 + uZen * .3, smoothstep(-.05, .08, g1)); float sn = smoothstep(.30, .75, tf + texture2D(uNoise, vec2(a * .08, v * .07)).g * .5 - .2); be = mix(be, uSky * .42 + uKeyC * .22, sn * .5);
    float st = 0.; for (int i = 0; i < 2; i++) { float q = float(i), z = u * (1.35 + q * 1.9) + (texture2D(uNoise, vec2(u * .8 + q, v * .05 + q * .3)).g - .5) * 1.1 * tf + q * .37; float r = abs(fract(z) - .5) * 2.; st += exp(-pow((1. - r) * (7. + 5. * q), 2.)) * step(.42 + .1 * q, fract(sin((floor(z)) * 91.7 + q * 5.) * 437.5)) * smoothstep(1.02 - .3 * q, .45, tf) * (.7 + .5 * sin(uTime * 1.7 + v * 1.9 + q)); } be += feuer * uGlut * (st * 1.9 + exp(-tf * 7.) * .8); c = mix(c, mix(be, uFogB, clamp(exp(-d.y * 30.) * .75, 0., 1.)), ein * smoothstep(-.4, .3, v) * smoothstep(.02, .2, uSicht)); }
  // Im Sturm verschwindet alles hinter treibendem Weiß
  float zu = 1. - uSicht, bo = texture2D(uNoise, vec2(az * 6. - uTime * .05, d.y * 1.4)).r * .6 + texture2D(uNoise, vec2(az * 17. - uTime * .13, d.y * 4.)).g * .4; c = mix(c, mix(uFogB, uZen * 1.6 + uFogB * .35, smoothstep(.06, .85, d.y)) * (.72 + .56 * bo) + uSunC * pow(s, 4.) * .5, zu * smoothstep(1.6, .3, d.y + uSicht));
  float ne = texture2D(uNoise, vec2(az * 9. + uTime * .004, d.y * 4.)).r * .6 + texture2D(uNoise, vec2(az * 31., d.y * 11.)).g * .4; vec3 tal = mix(uFogB, uFogB * .50 + uZen * .55, smoothstep(-.03, -.24, d.y)) * mix(1., .62 + .76 * ne, smoothstep(.0, -.06, d.y)); gl_FragColor = vec4(mix(c, tal, smoothstep(.016, -.02, d.y)), 1.);
}`;

export const FEUER_L = /* glsl */`
vec3 feuerlicht(vec3 W, vec3 N) { vec3 o = vec3(0.); for (int i = 0; i < 8; i++) { vec3 l = vec3(uSaeule[i].x, uSaeule[i].w, uSaeule[i].y) - W; float d2 = dot(l, l); o += uSaeuleF[i].rgb * (max(dot(N, l) * inversesqrt(d2 + .01), 0.) * .8 + .2) * 260. / (120. + d2) * smoothstep(8000., 0., d2); } return o; }
`;
// Boden: art 0 Schnee · 1 Blankeis · 2 Lavagestein, tief: Höhe unter der Bahn (für Spalten)
const BODEN_V = /* glsl */`
attribute vec2 art; varying vec3 vP, vN; varying vec2 vUv, vA; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz - cameraPosition; vN = mat3(modelMatrix) * normal; vUv = uv; vA = art; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const RISSE = /* glsl */`
float riss(vec2 w, float s, float b) { float q = texture2D(uNoise, w * s).r * .62 + texture2D(uNoise, w * s * 3.1 + .37).g * .26 + texture2D(uNoise, w * s * 9.3).b * .12; return abs(q - .5) / b; }
`;
const BODEN = /* glsl */`
precision highp float; varying vec3 vP, vN; varying vec2 vUv, vA;
${COMMON}
${HASH}
${HIMMEL}
${SPIEGEL}
${GLUT}
${FEUER_L}
${RISSE}
void main() {
  vec3 N = normalize(vN), V = normalize(-vP), W = vP + cameraPosition; float D = length(vP), nah = 1. / (1. + D * .022); vec2 w = W.xz; vec4 n = texture2D(uNoise, w * .011), m = texture2D(uNoise, w * .047), f = texture2D(uNoise, w * .21), g = texture2D(uNoise, w * .83);
  float eis = clamp(1. - abs(vA.x - 1.), 0., 1.), fels = clamp(vA.x - 1., 0., 1.), steil = smoothstep(.80, .50, N.y + (m.g - .5) * .42 + (f.r - .5) * .16); eis = max(eis, steil * (1. - fels)); eis *= smoothstep(.20, .42, n.r * .5 + m.g * .5 + eis * .32 - .12);
  const vec2 wd = vec2(.86, .51); float along = dot(w, wd), quer = dot(w, vec2(-wd.y, wd.x)), rip = texture2D(uNoise, vec2(along * .30, quer * .045)).g;
  vec3 Ns = normalize(N + vec3((m.r - .5) * .55 + (rip - .5) * .60 * nah + (g.r - .5) * .40 * nah, 0., (m.g - .5) * .55 + (f.b - .5) * .45 * nah + (g.g - .5) * .30 * nah));
  vec3 la = feuerlicht(W, Ns), licht = mix(uGround, uSky, Ns.y * .5 + .5) + uKeyC * max(dot(Ns, uKey), 0.) + uPolar * vec3(.015, .125, .080) + glut(vec3(Ns.x, .06, Ns.z)) * .22;
  // Schnee: in Mulden blau, auf Kuppen hell, dazwischen glitzert es
  vec3 al = mix(vec3(.50, .62, .82), vec3(.84, .89, .96), smoothstep(.30, .66, n.g * .45 + m.b * .35 + rip * .2)); vec3 col = al * (licht + la) + vec3(.10, .20, .34) * uSky * .35;
  { vec2 q = floor(w * 21.); float h = hash(q), an = step(.988, h) * step(.62, fract(h * 731. + dot(V, vec3(17., 9., 23.)) * 1.3 + uTime * .15)); col += (licht + la) * an * 6. * smoothstep(46., 6., D); }
  // Blankeis: dunkle Tiefe, weiße Risse in zwei Ebenen, Spiegelbild des Himmels
  if (eis > .01) { vec2 pa = V.xz / max(V.y, .22) * -.9; if (steil > .5) pa *= 0.; vec2 wa = steil > .4 ? vec2(vUv.x * .5 + vUv.y, W.y) : w; float r1 = riss(wa, .021, .012), r2 = riss(wa + pa * 1.6 + 31., .034, .010), wei = exp(-r1 * r1) * .9 + exp(-r2 * r2) * .30, hau = smoothstep(.52, .78, texture2D(uNoise, wa * .06 + 7.).b); vec3 Ne = normalize(N + vec3(f.r - .5, 0., f.g - .5) * .10 + vec3(m.r - .5, 0., m.b - .5) * .05), R = reflect(-V, Ne); R.y = abs(R.y); float nv = max(dot(Ne, V), 0.), F = .05 + .95 * pow(1. - nv, 5.);
    float sch = steil * (.75 * smoothstep(.36, .64, texture2D(uNoise, vec2(wa.x * .009 + m.g * .03, W.y * .050 + n.r * .30)).r) + .55 * smoothstep(.40, .70, texture2D(uNoise, vec2(wa.x * .115 + n.g * .2, W.y * .010)).g)); vec3 ti = mix(vec3(.012, .075, .130), vec3(.045, .24, .36), .35 + .65 * texture2D(uNoise, (wa + pa * 3.) * .03).r) * (1. + sch * .9); vec3 e = ti * (licht * 1.5 + la * .9) + vec3(.55, .80, .95) * (licht + la) * (wei * .55 + hau * .10) * nah * 1.4 + (luft(R) + polar(R, 4) * 1.35 + glut(R) + saeulen(W, R) * .8) * F * (steil > .4 ? .55 : 1.) + ti * uPolar * vec3(.2, 1.2, .8) * .4; col = mix(col, e, eis); }
  // Lavagestein: Basaltplatten, dazwischen Glut, die mit dem Takt atmet
  if (fels > .01) { float sn = smoothstep(.46, .66, n.b * .5 + m.r * .5 + (N.y - .9)) * (1. - smoothstep(.55, 1., fels)); vec3 Nb = normalize(N + vec3(m.r - .5, 0., m.g - .5) * .9 + vec3(f.r - .5, 0., f.g - .5) * .7 * nah), R = reflect(-V, Nb); vec3 ba = mix(vec3(.020, .019, .024), vec3(.062, .054, .056), f.g * .6 + g.r * .4) * (licht * 1.6 + la * 1.6 + uSky * .3); float r1 = riss(w, .017, .030), r2 = riss(w + 13., .046, .022), at = .72 + .28 * sin(uTime * 1.1 + n.r * 23.) + .55 * exp(-3. * fract(uBeat * .5 - n.g * 2.)), li = (1. - .8 * steil) * exp(-r1 * r1 * 1.6) + exp(-r2 * r2 * 2.6) * .55 * smoothstep(.4, .7, n.g) * (1. - .8 * steil), hof = exp(-r1 * .55); ba += (vec3(3.5, .70, .06) * li * mix(.75, 1.25, m.b) + vec3(.62, .10, .012) * hof * .55) * at; ba += (glut(vec3(R.x, abs(R.y), R.z)) * .5) * pow(1. - max(dot(Nb, V), 0.), 3.); ba = mix(ba, al * (licht + la) * .8, sn * .85); col = mix(col, ba, smoothstep(.0, .35, fels - (n.r * .5 + m.g * .5 - .35) * .8 * (1. - fels) * 2.)); }
  // Spalten werden nach unten dunkel, ganz unten glimmt es blau oder rot
  float ti = smoothstep(-1.2, -17., vA.y), heiss = step(.55, fels), wx = vUv.x + vUv.y * .4; col *= 1. - mix(.42, .66, heiss) * ti;
  float grund = smoothstep(-13., -18.5, vA.y) * smoothstep(.55, .88, N.y), zeh = texture2D(uNoise, w * .020 + vec2(uTime * .010, 0.)).r * .6 + texture2D(uNoise, w * .071 - vec2(0., uTime * .016)).g * .4;
  col += mix(vec3(.03, .26, .40) * (smoothstep(-3., -17., vA.y) * (.16 + .30 * m.g) + grund * (.25 + smoothstep(.42, .62, zeh) * .55)) * (uSky + .35), vec3(2.6, .40, .030) * (grund * (.10 + 1.5 * exp(-pow(riss(w + uTime * .5, .0125, .060), 2.)) * (.4 + zeh)) + smoothstep(-4., -19., vA.y) * .11 + (1. - grund) * smoothstep(-.8, -3., vA.y) * (.35 + 1.3 * texture2D(uNoise, vec2(wx * .30, W.y * .045 + uTime * .22)).g) * exp(-pow((texture2D(uNoise, vec2(wx * .0165 + 3., W.y * .0022)).r - .5) / .017, 2.)) * 1.5), heiss);

  // Schneefegen: Schleier ziehen mit dem Wind über den Boden
  float ve = texture2D(uNoise, vec2(along * .0052 - uTime * .16, quer * .034)).r * .6 + texture2D(uNoise, vec2(along * .016 - uTime * .44, quer * .12)).g * .4; col = mix(col, (uSky * 1.05 + uKeyC * .45 + la * .6 + uPolar * vec3(.01, .09, .06)) * .92, smoothstep(.50, .74, ve) * uSturm * .62 * smoothstep(.5, .9, N.y) * (1. - fels * .7) * smoothstep(-3., 0., vA.y));
  gl_FragColor = vec4(fog(col, vP), 1.);
}`;

// Fahrbahn. stil 0 gewalzte Piste · 1 Blankeis · 2 Blech · 3 Basalt mit Glutrissen
const BAHN_V = `attribute float stil; varying vec3 vP, vN; varying vec2 vUv; varying float vS; void main() { vP = position - cameraPosition; vN = normal; vUv = uv; vS = stil; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
const BAHN = /* glsl */`
precision highp float; varying vec3 vP, vN; varying vec2 vUv; varying float vS;
${COMMON}
${HASH}
${HIMMEL}
${SPIEGEL}
${GLUT}
${FEUER_L}
${RISSE}
float band(float x, float a, float b, float s) { return smoothstep(a - s, a + s, x) * smoothstep(b + s, b - s, x); }
void main() {
  vec3 N = normalize(vN), V = normalize(-vP); float d = length(vP), x = vUv.x, s = vUv.y, ax = abs(x), weit = smoothstep(30., 170., d), st = floor(vS + .5), nah = 1. / (1. + d * .03); vec3 W = vP + cameraPosition, alb, Nr = N, plus = vec3(0.); vec4 n = texture2D(uNoise, vUv * vec2(.11, .035)), m = texture2D(uNoise, vUv * vec2(.35, .30)), f = texture2D(uNoise, vUv * vec2(1.1, .9)); float gl = .3, spi = 1.;
  if (st < .5) { float ri = sin(x * 27.) * (1. - smoothstep(9., 46., d)), sp = smoothstep(.55, .0, abs(ax - 1.15) + (m.r - .5) * .5) * .4; alb = mix(vec3(.30, .38, .50), vec3(.50, .57, .67), n.r * .55 + m.g * .45) * (1. + .16 * ri) * (1. - .22 * sp); float ei = smoothstep(.56, .72, n.g * .55 + m.b * .45); alb = mix(alb, vec3(.07, .20, .30), ei * .75); gl = mix(.16, .8, ei); Nr = normalize(N + vec3(m.g - .5 + ri * .12, 0., m.b - .5) * mix(.30, .05, ei)); }
  else if (st < 1.5) { vec2 q = vec2(x, s); float r1 = riss(q, .055, .016), r2 = riss(q + vec2(9., 40.), .11, .013), wei = (exp(-r1 * r1) * .85 + exp(-r2 * r2) * .35) * (1. - weit * .7), re = smoothstep(.58, .74, m.r * .5 + n.b * .5); alb = mix(vec3(.012, .070, .115), vec3(.030, .160, .230), n.r); alb = mix(alb, vec3(.55, .68, .78), clamp(wei * .8 + re * .45, 0., 1.)); gl = mix(1.15, .3, re); Nr = normalize(N + vec3(m.g - .5, 0., m.b - .5) * mix(.05, .2, re)); plus = vec3(.01, .10, .15) * uSky * .8; }
  else if (st < 2.5) { vec2 q = vec2((x + 3.45) / 1.725, s / 2.9), fz = abs(fract(q) - .5); float fu = max(smoothstep(.484, .497, fz.y), smoothstep(.480, .496, fz.x)) * (1. - weit * .7); alb = mix(vec3(.16, .18, .20), vec3(.26, .27, .29), hash(floor(q)) * .5 + n.r * .5) * (1. - .55 * fu); gl = .6; Nr = normalize(N + vec3(m.g - .5, 0., m.b - .5) * .06); }
  else if (st > 3.5 && st < 4.5) { float q = floor(s / .62), h = hash(vec2(q, 3.)), fu = smoothstep(.40, .5, abs(fract(s / .62) - .5)) * (1. - weit * .6), ma = texture2D(uNoise, vec2(x * .05 + h * 7., s * .9)).r, na = smoothstep(.50, .70, n.g * .55 + m.b * .45); alb = mix(vec3(.115, .060, .032), vec3(.27, .155, .080), h * .45 + ma * .55) * (1. - .72 * fu) * (1. - .45 * na); gl = mix(.16, .85, na); Nr = normalize(N + vec3(ma - .5, 0., m.b - .5) * mix(.16, .03, na)); }
  else if (st > 4.5) { float h = riss(vec2(x, s), .075, .035), na = smoothstep(.44, .62, n.g * .5 + m.b * .5); alb = mix(vec3(.27, .20, .135), vec3(.50, .42, .325), n.r * .5 + m.g * .5) * (1. - .30 * exp(-h * h)); alb = mix(alb, alb * vec3(.42, .58, .60), na * .8); gl = mix(.12, 1., na); Nr = normalize(N + vec3(m.g - .5, 0., m.b - .5) * mix(.28, .03, na)); }
  else { float r1 = riss(vec2(x, s), .060, .030), r2 = riss(vec2(x + 5., s), .14, .022), at = .7 + .3 * sin(uTime * 1.3 + n.r * 20.) + .6 * exp(-3. * fract(uBeat * .5 - s / 90.)); alb = mix(vec3(.026, .024, .029), vec3(.075, .066, .066), m.g * .6 + f.r * .4); gl = .42; Nr = normalize(N + vec3(m.g - .5, 0., m.b - .5) * .30 + vec3(f.r - .5, 0., f.g - .5) * .2 * nah); plus = (vec3(4.2, .95, .09) * (exp(-r1 * r1 * 1.8) + .45 * exp(-r2 * r2 * 3.) * smoothstep(.45, .7, n.b)) * .62 + vec3(.40, .06, .008) * exp(-r1 * .7)) * at * .40; }
  vec3 licht = mix(uGround, uSky, N.y * .5 + .5) + uKeyC * max(dot(Nr, uKey), 0.) + uPolar * vec3(.012, .11, .07), hd = uHero - vP; licht += uHeroC * max(dot(N, hd) * inversesqrt(dot(hd, hd)) * .8 + .2, 0.) / (1. + dot(hd, hd) * .22); vec3 la = feuerlicht(W, Nr);
  vec3 R = reflect(-V, Nr); float nv = max(dot(N, V), 0.), F = (.05 + .95 * pow(1. - nv, 5.)) * gl; vec3 Rh = R; Rh.y = abs(Rh.y); vec3 col = alb * (licht + la) + uRim * pow(1. - nv, 4.) * .10 + plus + (luft(Rh) + polar(Rh, 3) * 1.2 + glut(Rh) + saeulen(W, R) * 1.1) * F;
  float ve = texture2D(uNoise, vec2(s * .010 + x * .02 - uTime * .22, x * .09 + s * .004)).r * .6 + texture2D(uNoise, vec2(s * .03 - uTime * .6, x * .3)).g * .4; col = mix(col, (uSky + uKeyC * .4 + la * .5) * .85, smoothstep(.54, .78, ve) * uSturm * .42 * step(st, 1.5));
  if (ax < 3.449) { float wl = exp(-7. * fract(uBeat * .5 - (s - uHeroS) / 88.)), k = .02 + d * .0009, kante = band(ax, 3.24, 3.39, k), spur = band(ax, 1.12, 1.18, k) * step(.36, fract(s / 4.)), zz = fract((s - ax * .8) / 24.) * 24., pf = band(zz, .2, .75, .06 + d * .003) * step(ax, .62) + band(zz, 1.4, 1.95, .06 + d * .003) * step(ax, .62); col = mix(col, col * .35, clamp(kante + spur * .8, 0., 1.)); col += uAccent * (kante * (.80 + 2.2 * wl) + spur * (.46 + .55 * wl) + pf * (.07 + .45 * wl)) / (1. + d * .009); }
  gl_FragColor = vec4(fog(col, vP), 1.);
}`;

// See: Treibeis aus Vielecken, dazwischen schwarzes Wasser, das den Himmel spiegelt. Neben der Bahn ist es aufgebrochen. uv = quer, längs
const SEE = /* glsl */`
precision highp float; varying vec3 vP, vN; varying vec2 vUv;
${COMMON}
${HASH}
${HIMMEL}
${SPIEGEL}
${GLUT}
${FEUER_L}
vec2 h2(vec2 p) { return vec2(hash(p), hash(p + 17.3)); }
void main() {
  vec3 W = vP + cameraPosition, V = normalize(-vP); float D = length(vP), t = uTime; vec2 w = W.xz, dr = vec2(sin(t * .21), cos(t * .17)) * .35, q = (w + dr) / 8.5; vec2 c = floor(q), f = fract(q); float a = 9., b = 9.; vec2 id = vec2(0.), zu = vec2(0.);
  for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) { vec2 g = vec2(float(i), float(j)), o = h2(c + g) * .8 + .1, r = g + o - f; float l = dot(r, r); if (l < a) { b = a; a = l; id = c + g; zu = r; } else if (l < b) b = l; }
  a = sqrt(a); b = sqrt(b); float kante = b - a, h = hash(id + 3.), offen = smoothstep(15., 6., abs(vUv.x)) * .34 + smoothstep(.62, .80, texture2D(uNoise, w * .006).r) * .22, da = step(offen * 1.6, h + .12), br = .05 + .10 * h + offen * .3, aa = .02 + D * .0006, ei = da * smoothstep(br, br + aa, kante);
  vec4 n1 = texture2D(uNoise, w * .035 + t * .012), n2 = texture2D(uNoise, w * .12 - t * .03), n3 = texture2D(uNoise, w * .43 + t * .05); float fein = 1. / (1. + D * .01); vec3 N = normalize(vec3((n1.r - .5) * .30 + (n2.g - .5) * .26 * fein + (n3.r - .5) * .22 * fein * fein, 1., (n1.g - .5) * .30 + (n2.b - .5) * .26 * fein + (n3.g - .5) * .22 * fein * fein)), R = reflect(-V, N); R.y = abs(R.y); float F = .03 + .97 * pow(1. - max(dot(N, V), 0.), 5.);
  vec3 wa = vec3(.004, .030, .046) * (uSky * 2. + uKeyC) + (luft(R) + polar(R, 5) * 1.5 + glut(R) + saeulen(W, R) * 1.2) * F; wa += vec3(.03, .30, .36) * (1. - smoothstep(0., .16, abs(kante - br))) * da * (uSky * .9 + .04);
  vec4 s1 = texture2D(uNoise, w * .09 + h), s2 = texture2D(uNoise, w * .6); vec3 Ns = normalize(vec3((s1.r - .5) * .4 + (s2.r - .5) * .3 * fein + (h - .5) * .10, 1., (s1.g - .5) * .4 + (s2.g - .5) * .3 * fein)), la = feuerlicht(W, Ns), licht = uSky + uKeyC * max(dot(Ns, uKey), 0.) + uPolar * vec3(.015, .125, .08); vec3 sn = mix(vec3(.44, .58, .74), vec3(.80, .87, .95), smoothstep(.35, .65, s1.b * .7 + s2.b * .3)) * (licht + la); sn = mix(vec3(.10, .34, .46) * (licht + la) * 1.4, sn, smoothstep(br + aa, br + .07 + aa * 2., kante)) * (.82 + .3 * hash(id + 9.));
  float gli = smoothstep(.80, .95, n3.b * .6 + n2.r * .5) * fein; wa += (uSky * .5 + uPolar * vec3(.04, .5, .3)) * gli;
  gl_FragColor = vec4(fog(mix(wa, sn, ei), vP), 1.);
}`;

// Eisröhre: zwei Lagen Eis hintereinander, darin Luftblasen und Adern, Lichtringe laufen im Takt voraus
const ROEHRE = /* glsl */`
precision highp float; varying vec3 vP, vN; varying vec2 vUv; uniform sampler2D uNoise;
${COMMON}
${HASH}
${RISSE}
void main() {
  vec3 N = normalize(vN), V = normalize(-vP); if (dot(N, V) < 0.) N = -N; float d = length(vP), a = vUv.x, z = vUv.y, seg = z / 11.5, c = floor(seg), fz = fract(seg); float win = abs(a * 2. - 1.); vec2 q = vec2(win * 20., z), pa = vec2(0., dot(V, normalize(cross(N, vec3(0., 1., .01)))) * 1.5); vec4 n = texture2D(uNoise, q * .03), m = texture2D(uNoise, q * .11 + 3.); float weit = smoothstep(70., 240., d), nv = abs(dot(N, V));
  float r1 = riss(q, .035, .014), r2 = riss(q + pa * 2. + 21., .06, .011), ad = (exp(-r1 * r1) * .9 + exp(-r2 * r2) * .4) * (1. - weit * .8), fac = texture2D(uNoise, floor(q * vec2(.42, .30) + (n.rg - .5) * 3.) * .137).r; vec3 ton = mix(vec3(.05, .62, .95), vec3(.42, .22, 1.), .5 + .5 * sin(c * .55 + a * 6.283)); ton = mix(ton, vec3(.08, .95, .72), smoothstep(.55, .8, n.b));
  float ring = exp(-pow((fz - .5) * 17., 2.)), welle = exp(-2.8 * fract(uBeat - c * .125)), li = exp(-abs(fz - .5) * 5.); vec3 hd = uHero - vP; vec3 col = mix(vec3(.020, .115, .19), vec3(.07, .30, .42), n.r * .5 + fac * .5) * (uSky * 1.3 + ton * li * (.8 + 2.4 * welle) * 1.2 + uHeroC * 1.4 / (1. + dot(hd, hd) * .10)); col += vec3(.55, .85, 1.) * ad * (.10 + .55 * li * (.3 + welle)); col += ton * ring * (.16 + 1.5 * welle) * (.5 + .8 * m.r); col += ton * pow(1. - nv, 3.) * .22 + vec3(.02, .10, .15) * smoothstep(.45, .75, fac);
  float bl = step(.985, hash(floor(q * 5.))) * (1. - weit); col += vec3(.4, .8, 1.) * bl * .5 * (.3 + welle); float nk = exp(-pow(d * .0066, 1.4)); gl_FragColor = vec4(col * nk + mix(uFogB, vec3(.05, .30, .46), .5) * (1. - nk) * .8, 1.);
}`;

// Lawine: Wolkenwand aus Quellen, die sich überschlagen. lage = quer, längs, Höhe 0…1, Rand 0…1
const LAWINE_V = /* glsl */`
attribute vec4 lage; varying vec3 vP, vN; varying vec4 vL; uniform sampler2D uNoise; uniform float uTime;
void main() { vec2 q = lage.xy; float t = uTime, n = texture2D(uNoise, q * .017 + vec2(t * .05, t * .55)).r * .6 + texture2D(uNoise, q * .05 + vec2(-t * .1, t * 1.1)).g * .4; vec3 p = position; p.y += lage.z * (n - .42) * 14.; p.x += (n - .5) * 8. * lage.z; p.z += (n - .5) * 8. * lage.z; vP = p - cameraPosition; vN = normal; vL = lage; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`;
const LAWINE = /* glsl */`
precision highp float; varying vec3 vP, vN; varying vec4 vL;
${COMMON}
${HIMMEL}
float hub(vec2 q, float t) { return texture2D(uNoise, q * .013 + vec2(t * .012, t * .13)).r * .54 + texture2D(uNoise, q * .034 + vec2(-t * .03, t * .24)).g * .30 + texture2D(uNoise, q * .10 + vec2(t * .05, t * .42)).b * .16; }
void main() {
  float t = uTime, D = length(vP); vec2 q = vec2(vL.x + vL.z * 6., vL.y * .45 + vL.z * 40.); float h = hub(q, t), hx = hub(q + vec2(1.8, 0.), t), hz = hub(q + vec2(0., 1.8), t); float a = smoothstep(.0, .20, vL.w + (h - .5) * .55) * smoothstep(.0, .05, vL.z); if (a < .5) discard;
  vec3 N = normalize(vec3(-(hx - h) * 8., .55 - (hz - h) * 6., (hz - h) * 5.)), V = normalize(-vP); float bau = smoothstep(.36, .62, h); vec3 licht = mix(uGround * .8, uSky * 1.15, N.y * .5 + .5) + uKeyC * max(dot(N, uKey), 0.) * 1.25 + uPolar * vec3(.01, .10, .07); vec3 col = mix(vec3(.42, .52, .72), vec3(1.02, 1.05, 1.12), bau) * licht * (.62 + .62 * bau) + uSky * pow(1. - max(dot(N, V), 0.), 3.) * .5;
  gl_FragColor = vec4(fog(col, vP), 1.);
}`;

// Flammen: Tafeln, die sich zur Kamera drehen. ecke = Versatz, Phase, Stärke
const FLAMME_V = /* glsl */`
attribute vec4 ecke; varying vec2 vUv, vE; varying vec3 vP; void main() { vec3 o = (modelMatrix * vec4(position, 1.)).xyz, z = o - cameraPosition, r = normalize(vec3(-z.z, 0., z.x)); vec3 p = o + r * ecke.x + vec3(0., ecke.y, 0.); vP = p - cameraPosition; vUv = uv; vE = ecke.zw; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`;
const FLAMME = /* glsl */`
precision highp float; varying vec2 vUv, vE; varying vec3 vP; uniform sampler2D uNoise;
${COMMON}
void main() { float t = uTime * .9 + vE.x * 7., y = vUv.y, x = vUv.x * 2. - 1.; vec2 v = texture2D(uNoise, vec2(vUv.x * .5 + vE.x, y * .45 - t * .55)).rg - .5; x += v.x * .9 * y; float n = texture2D(uNoise, vec2(x * .34 + vE.x * 3.1, y * .50 - t * .80)).r * .62 + texture2D(uNoise, vec2(x * .9 + vE.x, y * 1.2 - t * 1.7)).g * .38, br = 1. - abs(x) * (1. + .9 * y), k = smoothstep(.0, .55, br * (1.05 - y * .72) + (n - .62) * 1.35) * smoothstep(0., .07, y) * smoothstep(1., .8, y); vec3 c = mix(vec3(.9, .10, .01), vec3(3.6, 1.15, .16), smoothstep(.15, .75, k)); c = mix(c, vec3(5.2, 3.2, 1.0), smoothstep(.72, 1., k) * (1. - y)); gl_FragColor = vec4(c * k * vE.y * (.85 + .3 * exp(-3. * fract(uBeat))) * exp(-pow(length(vP) * uFogD * .7, 1.5)) * smoothstep(1.5, 5., length(vP)), 1.); }`;

// Flocken: füllen einen Kasten um die Kamera, der Fahrtwind zieht sie zu Strichen
const FLOCKE_V = /* glsl */`
attribute vec4 seed; varying vec2 vUv; varying float vK; uniform vec3 uVel, uWind; uniform float uTime, uMenge; uniform sampler2D uNoise;
void main() { const vec3 B = vec3(46., 30., 64.); vec3 o = seed.xyz * B + uWind * uTime * (.7 + .6 * seed.w) + vec3(sin(uTime * 1.3 + seed.x * 40.), 0., cos(uTime * 1.1 + seed.y * 40.)) * .7 - cameraPosition; o = (fract(o / B) - .5) * B; vec4 a = viewMatrix * vec4(o + cameraPosition, 1.), b = viewMatrix * vec4(o + cameraPosition + (uVel - uWind) * .014, 1.); vec2 d = b.xy - a.xy; float l = length(d); d = l > 1e-4 ? d / l : vec2(0., 1.); float r = .018 + .042 * seed.w * seed.w * seed.w, an = step(fract(seed.x * 7.31 + seed.w * 3.7), uMenge); vec4 p = mix(a, b, position.y + .5); p.xy += (vec2(-d.y, d.x) * position.x + d * position.y) * r * 2. * an; float D = length(o); vK = an * smoothstep(31., 16., D) * smoothstep(1.2, 4., D) * (.45 + .55 * fract(seed.z * 13.)); vUv = uv; gl_Position = projectionMatrix * p; }`;
const FLOCKE = /* glsl */`
precision highp float; varying vec2 vUv; varying float vK; uniform float uPolar;
${COMMON}
void main() { vec2 c = vUv * 2. - 1.; float a = smoothstep(1., .1, dot(c, c)) * vK; if (a < .01) discard; gl_FragColor = vec4((uSky * 1.25 + uKeyC * .7 + uHeroC * .10 + uPolar * vec3(.02, .15, .1)) * .95, a * .82); }`;

export const E = {
  gemein, himmel: mat(SKY_V, HIMMEL_F, { side: THREE.BackSide, depthWrite: false }, gemein), boden: mat(BODEN_V, BODEN, { side: THREE.DoubleSide }, gemein), bahn: mat(BAHN_V, BAHN, { side: THREE.DoubleSide }, gemein), see: mat(BODEN_V.replace('attribute vec2 art;', '').replace(', vA', '').replace(' vA = art;', ''), SEE, { side: THREE.DoubleSide }, gemein),
  roehre: mat(BODEN_V.replace('attribute vec2 art;', '').replace(', vA', '').replace(' vA = art;', ''), ROEHRE, { side: THREE.DoubleSide }, gemein), lawine: mat(LAWINE_V, LAWINE, { side: THREE.DoubleSide }, gemein), flamme: mat(FLAMME_V, FLAMME, ADD, gemein), flocke: mat(FLOCKE_V, FLOCKE, { transparent: true, depthWrite: false }, gemein)
};

// Sammelt Flammen für ein Netz: o Fuß, w halbe Breite, h Höhe
export class Flammen {
  constructor() { this.P = []; this.E = []; this.V = []; this.I = []; }
  add(o, w, h, kraft = 1, ph = Math.random()) { const s = this.P.length / 3; for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { this.P.push(...o); this.E.push(x * w, y * h, ph, kraft); this.V.push((x + 1) / 2, y); } this.I.push(s, s + 1, s + 2, s, s + 2, s + 3); return this; }
  geometry() { const g = new THREE.BufferGeometry(), f = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); f('position', this.P, 3); f('ecke', this.E, 4); f('uv', this.V, 2); g.setIndex(this.I); g.computeBoundingSphere(); g.boundingSphere.radius += 20; return g; }
}
export function flocken(n = 1500) { const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(1, 1); g.setIndex(p.index); g.setAttribute('position', p.attributes.position); g.setAttribute('uv', p.attributes.uv); let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647; g.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(n * 4).map(r), 4)); g.instanceCount = n; const m = new THREE.Mesh(g, E.flocke); m.frustumCulled = false; m.renderOrder = 7; return m; }

// Pulverschnee: weiche, beleuchtete Ballen, die sich immer zur Kamera drehen. ip = Ort und Größe, ia = Deckkraft, Drehung, Zufall
const PULVER_V = /* glsl */`
attribute vec4 ip; attribute vec3 ia; varying vec2 vUv; varying vec3 vP, vR, vH, vA; void main() { vec3 z = normalize(cameraPosition - ip.xyz), r = normalize(vec3(z.z, 0., -z.x)), h = cross(z, r); vec2 q = position.xy * 2.; vUv = q; vR = r; vH = h; vA = ia; vec3 p = ip.xyz + (r * q.x + h * q.y) * ip.w; vP = p - cameraPosition; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`;
const PULVER = /* glsl */`
precision highp float; varying vec2 vUv; varying vec3 vP, vR, vH, vA;
${COMMON}
${HIMMEL}
void main() {
  float cs = cos(vA.y), sn = sin(vA.y); vec2 u = mat2(cs, -sn, sn, cs) * vUv, o = vec2(vA.z * 7.3, vA.z * 3.1); float h = texture2D(uNoise, u * .16 + o).r * .5 + texture2D(uNoise, u * .40 + o + uTime * .02).g * .32 + texture2D(uNoise, u * 1.0 + o).b * .18, h2 = texture2D(uNoise, (u + vec2(.10, .16)) * .16 + o).r * .5 + texture2D(uNoise, (u + vec2(.10, .16)) * .40 + o + uTime * .02).g * .32 + texture2D(uNoise, (u + vec2(.10, .16)) * 1.0 + o).b * .18; float d = length(vUv) + (h - .5) * 1.1, a = smoothstep(.92, .42, d) * smoothstep(1., .86, length(vUv)) * vA.x; if (a < .01) discard;
  float w = sqrt(max(0., 1. - dot(vUv, vUv) * .8)); vec3 N = normalize(vR * vUv.x + vH * vUv.y + cross(vR, vH) * w + (vR * .6 + vH) * (h - h2) * 7.); vec3 li = mix(uGround * .75, uSky * 1.05, N.y * .5 + .5) + uKeyC * max(dot(N, uKey), 0.) * 1.15; vec3 c = mix(vec3(.72, .79, .92), vec3(1.05, 1.07, 1.12), smoothstep(.30, .62, h)) * li * (.80 + .42 * w);
  gl_FragColor = vec4(fog(c, vP), a * smoothstep(2., 9., length(vP)));
}`;
const PM = mat(PULVER_V, PULVER, { transparent: true, depthWrite: false }, gemein);
export class Pulver {
  constructor(group, max) { const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1), at = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }; g.setIndex(q.index); g.setAttribute('position', q.attributes.position); this.p = at('ip', 4); this.a = at('ia', 3); this.mesh = new THREE.Mesh(g, PM); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.max = max; group.add(this.mesh); this.begin(); }
  begin() { this.n = 0; } add(x, y, z, r, a, dreh, zufall) { const i = this.n; if (i >= this.max) return; this.p.array.set([x, y, z, r], i * 4); this.a.array.set([a, dreh, zufall], i * 3); this.n++; }
  end(cam) { this.mesh.geometry.instanceCount = this.n; this.mesh.visible = this.n > 0; if (!this.n) return; const P = this.p.array, A = this.a.array, d = (this.o ??= []); d.length = this.n; for (let i = 0; i < this.n; i++) d[i] = [(P[i * 4] - cam.x) ** 2 + (P[i * 4 + 1] - cam.y) ** 2 + (P[i * 4 + 2] - cam.z) ** 2, ...P.slice(i * 4, i * 4 + 4), ...A.slice(i * 3, i * 3 + 3)]; d.sort((a, b) => b[0] - a[0]); d.forEach((q, i) => { P.set(q.slice(1, 5), i * 4); A.set(q.slice(5), i * 3); }); this.p.needsUpdate = this.a.needsUpdate = true; }
}
