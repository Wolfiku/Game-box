// ── Lichter des Freizeitparks: Himmel, Boden mit Seen, Bahn, Lampen, Leuchtrad, Kaleidoskop, Fontänen, Feuerwerk ─
// Tausende Lampen sind einzelne Punkte in einem Netz. Lauflichter, Wasser und Raketen rechnet die Grafikkarte aus der Zeit aus.
import { THREE, mat, COMMON } from './gl.js';
import { HASH, SKY_V } from './stadtlicht.js';

const ADD = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true, depthWrite: false, side: THREE.DoubleSide };
const WELT_V = `varying vec3 vP, vN; varying vec2 vUv; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz - cameraPosition; vN = mat3(modelMatrix) * normal; vUv = uv; gl_Position = projectionMatrix * viewMatrix * w; }`;
// Farben wie Zuckerguss: Rosa, Orange, Gelb, Türkis, Blau, Violett
const ZUCKER = /* glsl */`vec3 zucker(float h) { h = fract(h) * 6.; vec3 a = vec3(1., .10, .36), b = vec3(1., .33, .05), c = vec3(1., .68, .10), d = vec3(.05, .85, .62), e = vec3(.08, .38, 1.), f = vec3(.56, .13, 1.); vec3 q = mix(a, b, smoothstep(0., 1., h)); q = mix(q, c, smoothstep(1., 2., h)); q = mix(q, d, smoothstep(2., 3., h)); q = mix(q, e, smoothstep(3., 4., h)); q = mix(q, f, smoothstep(4., 5., h)); return mix(q, a, smoothstep(5., 6., h)); }`;

// Himmel: Abendrot, Milchstraße, funkelnde Sterne, großer Mond mit Hof, Wolken im Licht des Parks, Sternschnuppen
const HIMMEL = /* glsl */`
precision highp float; uniform sampler2D uNoise; uniform vec3 uFogB, uZen, uSun, uSunC; uniform float uTime, uWolk; uniform vec4 uMond, uBlitzF; varying vec3 vD;
${HASH}
void main() {
  vec3 d = normalize(vD); float y = max(d.y, 0.), s = max(dot(d, uSun), 0.), tief = clamp(1.05 - dot(uZen, vec3(1.7)), 0., 1.);
  vec3 mitte = mix(uFogB, uZen, .55) * vec3(1.12, .82, 1.22), c = mix(uFogB, mitte, smoothstep(0., .17, y)); c = mix(c, uZen, smoothstep(.12, .62, y)); c += uSunC * (pow(s, 4.) * .9 + pow(s, 60.) * 1.3);
  vec3 bn = normalize(vec3(.52, .62, .36)); float band = exp(-pow(dot(d, bn) * 3.6, 2.)); vec2 mq0 = vec2(atan(d.x, -d.z), d.y) * vec2(.32, .5); vec4 w0 = texture2D(uNoise, mq0 * 1.3), w1 = texture2D(uNoise, mq0 * 4.1 + .3);
  c += band * tief * smoothstep(.05, .35, d.y) * (vec3(.20, .15, .42) * smoothstep(.3, .8, w0.r) + vec3(.42, .16, .32) * smoothstep(.5, .85, w1.g * .6 + w0.g * .4) * .8) * (1. - .75 * smoothstep(.5, .72, w0.b * .6 + w1.b * .4));
  vec2 p = d.xz / (d.y + .2); for (int i = 0; i < 2; i++) { float q = float(i); vec2 sp = p * (70. + 75. * q), sc = floor(sp), sf = fract(sp) - .5; float h = hash(sc + 40. + q * 9.), g = step(.984 - .045 * band * q - .012 * q, h); vec3 ton = mix(vec3(.62, .78, 1.), vec3(1., .74, .52), fract(h * 331.)); float fu = .55 + .45 * sin(uTime * (2. + 4. * fract(h * 77.)) + h * 900.), e = exp(-dot(sf, sf) * (60. - 20. * q)) + (1. - q) * step(.996, h) * (exp(-abs(sf.x) * 34. - sf.y * sf.y * 700.) + exp(-abs(sf.y) * 34. - sf.x * sf.x * 700.)) * .8; c += ton * g * e * (.3 + 4.6 * fract(h * 57.)) * fu * tief * smoothstep(.04, .28, d.y) * (1. - .5 * q); }
  vec3 md = uMond.xyz, mx = normalize(cross(vec3(0., .1, 1.), md)), my = cross(md, mx); float rad = uMond.w, md2 = acos(clamp(dot(d, md), -1., 1.)); vec2 mq = vec2(dot(d, mx), dot(d, my)) / rad; float kr = texture2D(uNoise, mq * .16 + .37).r * .62 + texture2D(uNoise, mq * .47 + .1).g * .38;
  vec3 mond = vec3(1.35, 1.16, 1.02) * (1. - .34 * smoothstep(.44, .60, kr) - .10 * smoothstep(.50, .56, texture2D(uNoise, mq * .9 + .6).g)) * (1.06 - .30 * dot(mq, mq)); c = mix(c, mond, smoothstep(rad, rad * .988, md2)); float hof = max(md2 - rad, 0.); c += vec3(.46, .30, .62) * (exp(-hof * 13.) * .42 + exp(-hof * 3.4) * .16) * step(rad * .988, md2);
  float n = texture2D(uNoise, p * .06 + uTime * .0022).r * .62 + texture2D(uNoise, p * .21 - uTime * .003).g * .38, n2 = texture2D(uNoise, p * .06 + uTime * .0022 + md.xz * .03).r, k = smoothstep(.62 - .3 * uWolk, .88 - .26 * uWolk, n) * smoothstep(.015, .18, d.y); vec3 wolke = mix(uZen * 1.5 + uBlitzF.rgb * .12, uFogB * 1.2 + uSunC * .6, smoothstep(.75, .1, y + (n - .5))) + vec3(.55, .40, .66) * max(n - n2 + .05, 0.) * exp(-hof * 3.) * 2.4; c = mix(c, wolke, k * .78);
  float zt = floor(uTime / 5.), zu = fract(uTime / 5.) * 5.; vec3 a = normalize(vec3(hash(vec2(zt, 1.)) * 1.6 - .8, .55 + .3 * hash(vec2(zt, 2.)), -1.)), v = normalize(vec3(hash(vec2(zt, 3.)) - .5, -.42, .1)); vec3 sd = d - a; float l = dot(sd, v), qu = length(sd - v * l), ko = zu * .9; c += vec3(1., .92, 1.) * smoothstep(.0035, 0., qu) * smoothstep(ko - .22, ko, l) * step(l, ko) * step(zu, .8) * (1. - zu) * 3. * tief;
  float az = atan(d.x, -d.z) * 57.3, hu = .018 + .055 * texture2D(uNoise, vec2(az * .0055, .31)).r + .012 * texture2D(uNoise, vec2(az * .03, .7)).g, in1 = smoothstep(0., .0025, hu - d.y); vec2 fe = vec2(az * 3.4, d.y * 210.), fc = floor(fe); vec2 ff = fract(fe) - .5; float an = step(.86, hash(fc + 5.)) * exp(-dot(ff, ff) * 18.) * smoothstep(-.002, .01, d.y); c = mix(c, mix(uFogB * .55, uZen, .35) + vec3(1., .62, .30) * an * (.5 + .7 * hash(fc)) * tief, in1 * .94);
  c = mix(c, uFogB, smoothstep(.03, -.03, d.y)); gl_FragColor = vec4(c, 1.);
}`;

// Spiegelnde Säulen aus Licht: uSaeule = Ort und Höhe, uSaeuleF = Farbe und Breite
const SPIEGEL = /* glsl */`
uniform vec4 uSaeule[8], uSaeuleF[8]; uniform vec4 uBlitzF;
vec3 saeulen(vec3 p, vec3 R) { vec3 o = vec3(0.); vec2 r = normalize(R.xz + 1e-5); for (int i = 0; i < 8; i++) { vec2 l = uSaeule[i].xy - p.xz; float a = dot(l, r), q = abs(l.x * r.y - l.y * r.x), b = uSaeuleF[i].w * (1. + a * .0015); if (a < 0.) continue; float h = p.y + R.y / length(R.xz + 1e-5) * a; o += uSaeuleF[i].rgb * exp(-q * q / (b * b)) * smoothstep(uSaeule[i].z - 12., uSaeule[i].z + 6., h) * smoothstep(uSaeule[i].w * 1.25, uSaeule[i].w * .7, h); } return o; }
vec3 himmel(vec3 R, vec3 fb, vec3 zen, vec3 su, vec3 sc) { float y = max(R.y, 0.); return mix(mix(fb, mix(fb, zen, .55) * vec3(1.12, .82, 1.22), smoothstep(0., .17, y)), zen, smoothstep(.12, .62, y)) + sc * (pow(max(dot(R, su), 0.), 5.) + pow(max(dot(R, su), 0.), 60.) * 1.4); }`;

// Boden: Wiesen, geschwungene Wege mit Lampen und Leuten, zwei Seen. Alles aus der Weltposition
const BODEN = /* glsl */`
precision highp float; uniform sampler2D uNoise; uniform vec3 uZen; uniform vec4 uSee[2], uLoch; varying vec3 vP;
${COMMON}
${HASH}
${ZUCKER}
${SPIEGEL}
void main() {
  vec3 W = vP + cameraPosition; vec2 w = W.xz; if (abs(w.x - uLoch.x) < uLoch.w && w.y < uLoch.y && w.y > uLoch.z) discard; float d = length(vP); vec3 V = -vP / d; vec4 n = texture2D(uNoise, w * .0042), m = texture2D(uNoise, w * .05), f = texture2D(uNoise, w * .31);
  float see = 1e3; for (int i = 0; i < 2; i++) { vec2 q = (w - uSee[i].xy) / uSee[i].zw; float l = length(q); see = min(see, (l - 1. + (n.r - .5) * .22) * min(uSee[i].z, uSee[i].w)); }
  vec3 licht = uSky + uKeyC * max(uKey.y, 0.) + uBlitzF.rgb * .5, col; float zone = texture2D(uNoise, w * .0019).g; vec3 ton = mix(vec3(1., .46, .16), zucker(zone * 3.1), .62);
  if (see < 0.) {
    float t = uTime, nah = 1. / (1. + d * .012); vec2 g = (texture2D(uNoise, w * .018 + vec2(t * .010, t * .016)).rg - .5) * .75 + (texture2D(uNoise, w * .071 + vec2(-t * .03, t * .021)).gb - .5) * .5 * nah + (texture2D(uNoise, w * .27 + vec2(t * .07, -t * .05)).rb - .5) * .35 * nah * nah;
    vec3 N = normalize(vec3(g.x * .30, 1., g.y * .30)), R = reflect(-V, N); R.y = abs(R.y); float F = .03 + .97 * pow(1. - max(dot(V, N), 0.), 4.);
    float ca = texture2D(uNoise, w * .06 + g * .5 + t * .02).r, cb = texture2D(uNoise, w * .06 - g * .5 - t * .017).g, kau = pow(max(0., 1. - abs(ca - cb) * 2.), 7.), ufer = exp(see * .09), glut = .35 + .65 * exp(-abs(w.x - uHero.x - cameraPosition.x) * .03); vec3 tief = mix(vec3(.004, .050, .085), vec3(.01, .26, .30), glut * .55 + ufer * .5) + zucker(w.y * .0035 + uBeat * .03) * .10 * glut;
    col = tief * (.6 + .85 * kau) * (.55 + .7 * dot(licht, vec3(.4))) + (himmel(R, uFogB, uZen, uSun, uSunC) * vec3(.42, .74, .86) * .8 + saeulen(W, R) * (1. + .9 * g.x) + uBlitzF.rgb * .30) * F; col += vec3(1., .8, .6) * step(.985, f.r * m.g * 2.1) * F * .6; col += mix(vec3(1., .62, .30), ton, .4) * exp(-see * see * .9) * 1.1;
  } else {
    vec2 q = w / 78. + (n.rg - .5) * 1.5, k = abs(fract(q) - .5) * 78., c = floor(q); float weg = min(k.x, k.y), platz = length(k) - 15. - 5. * hash(c), a = max(.25, d * .0014); weg = min(weg - 3.6, platz); weg = max(min(weg, see - 7.), 1.5 - see); float cx = clamp((w.y + 306.) * .224, -135., 0.), fest = max(abs(w.x - cx) - 54. - 40. * smoothstep(-480., -620., w.y), max(w.y - 30., -1265. - w.y)) + (n.b - .5) * 34.; weg = min(weg, fest); float an = smoothstep(a, -a, weg), rand = smoothstep(a + .35, .1, abs(weg)); float fern = smoothstep(60., 420., d);
    vec3 gras = mix(vec3(.020, .062, .026), vec3(.050, .105, .030), m.r) * (.7 + .6 * f.g) * (1. + .25 * sign(sin((w.x + w.y) * .5)) * (1. - fern)); float beet = smoothstep(.62, .7, texture2D(uNoise, w * .021).b); vec2 bl = floor(w * 2.2); gras = mix(gras, zucker(hash(bl)) * .34, beet * step(.55, hash(bl + 3.)) * (1. - fern) * .8);
    vec2 pf = w / vec2(1.4, 1.4); float stein = .75 + .4 * hash(floor(pf)); vec2 pr = abs(fract(pf) - .5); vec3 pflaster = vec3(.15, .115, .115) * mix(stein * (1. - .5 * smoothstep(.44, .49, max(pr.x, pr.y))), .85, fern);
    vec3 alb = mix(gras, pflaster, an); vec2 lz = w / 13.; vec2 lf = fract(lz) - .5; float laterne = exp(-dot(lf, lf) * 9.) * smoothstep(13., 1., abs(weg)), punkt = exp(-dot(lf, lf) * (900. / (1. + d * .05))) * smoothstep(3.4, .6, abs(weg - .8));
    float fz = smoothstep(8., -14., fest); if (fz > .001) { // Festplatz: Rosetten im Pflaster, warmes Licht aus den Buden
      vec2 ro = (fract(w / 24.) - .5) * 24.; float rl = length(ro), ra = atan(ro.y, ro.x) / 6.2832, rs = step(.5, fract(ra * 8. + step(6., rl) * .5)); vec3 mu = mix(vec3(.17, .115, .125), zucker(hash(floor(w / 24.)) + rs * .25) * .20 + .04, .6 * step(rl, 10.)); alb = mix(alb, mu * (.7 + .5 * stein * (1. - .5 * smoothstep(.44, .49, max(pr.x, pr.y)) * (1. - fern))), fz * an * .85); laterne = max(laterne, fz * (.13 + .42 * smoothstep(.35, .75, m.g))); }
    col = alb * (licht * .62 + mix(vec3(1., .58, .26), ton, .45) * (laterne * 2.6 + .32 * exp(-max(weg, 0.) * .09))); col += mix(vec3(1., .66, .32), ton, .35) * (punkt * 3. * (1. - .3 * fern) + an * fern * .16);
    vec2 pw = w / 1.7 + vec2(sin(uTime * .22 + c.x * 4.), cos(uTime * .19 + c.y * 3.)) * 3.; vec2 pc = floor(pw), pq = fract(pw) - .5; float h = hash(pc), leute = step(.80, h) * smoothstep(.34, .22, length(pq + (vec2(fract(h * 17.), fract(h * 31.)) - .5) * .3)) * an * smoothstep(16., 40., d) * smoothstep(520., 140., d); col = mix(col, zucker(fract(h * 91.)) * (.18 + laterne * .8), leute * .9); col += vec3(.8, .95, 1.) * step(.997, fract(h * 713. + floor(uTime * 3.) * .137)) * leute * 5.;
    float F = pow(1. - max(V.y, 0.), 5.) * an * (.25 + .4 * m.b); vec3 R = reflect(-V, normalize(vec3((f.r - .5) * .10, 1., (f.g - .5) * .10))); col += (himmel(R, uFogB, uZen, uSun, uSunC) * .5 + saeulen(W, R) * .5) * F; col *= 1. - .4 * rand * (1. - fern); col += vec3(1., .72, .40) * exp(-abs(see - 1.2) * 1.4) * .7;
  }
  gl_FragColor = vec4(fog(col, vP), 1.);
}`;

// Fahrbahn: lackierte Platten, Lauflichter an den Rändern. stil 0 Holzsteg, 1 Achterbahn, 2 Regenbogenglas, 3 schwarzer Spiegel
const BAHN_V = `attribute float stil; varying vec3 vP, vN; varying vec2 vUv; varying float vS; void main() { vP = position - cameraPosition; vN = normal; vUv = uv; vS = stil; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
const BAHN = /* glsl */`
precision highp float; uniform sampler2D uNoise; uniform vec3 uZen; varying vec3 vP, vN; varying vec2 vUv; varying float vS;
${COMMON}
${HASH}
${ZUCKER}
${SPIEGEL}
void main() {
  vec3 N = normalize(vN), V = normalize(-vP); float d = length(vP), x = vUv.x, s = vUv.y, ax = abs(x), a = fwidth(x) + 1e-4, as = fwidth(s) + 1e-4, weit = smoothstep(40., 220., d), st = floor(vS + .5), voraus = max(0., s - uHeroS);
  vec3 W = vP + cameraPosition, licht = mix(uGround, uSky, N.y * .5 + .5) + uKeyC * max(dot(N, uKey), 0.) + uBlitzF.rgb * .6, hue = zucker(s * .0042 + uBeat * .0156), alb; vec4 n = texture2D(uNoise, vUv * vec2(.11, .035)); float gl = .5;
  vec3 hd = uHero - vP; licht += uHeroC * max(dot(N, hd) * inversesqrt(dot(hd, hd)) * .8 + .2, 0.) / (1. + dot(hd, hd) * .22);
  if (st < .5) { float br = .62, z = floor(s / br), fu = smoothstep(.5 - as * 1.4, .5, abs(fract(s / br) - .5) + .035) * (1. - weit), h = hash(vec2(z, floor((x + 9.) / 2.3 + hash(vec2(z, 3.))))); alb = mix(vec3(.115, .058, .036), vec3(.19, .105, .062), h) * (.7 + .6 * texture2D(uNoise, vec2(x * .06 + h, s * .9)).r) * (1. - fu * .75); gl = .30 + .25 * n.g; }
  else if (st < 1.5) { vec2 q = vec2((x + 3.45) / 2.3, s / 4.6); vec2 f = abs(fract(q) - .5); float fu = max(smoothstep(.485, .497, f.y), smoothstep(.485, .497, f.x)) * (1. - weit); alb = mix(vec3(.030, .026, .070), vec3(.052, .038, .10), hash(floor(q))) * (1. - .7 * fu); gl = .55 + .25 * n.r; }
  else if (st < 2.5) { alb = mix(vec3(.014, .012, .040), hue * .10, .45 + .35 * sin(s * .21 + x * .7)); gl = .8; } else { alb = vec3(.010, .008, .020); gl = .95; }
  vec3 R = reflect(-V, normalize(N + vec3(n.r - .5, 0., n.g - .5) * .05)); float nv = max(dot(N, V), 0.), F = (.05 + .95 * pow(1. - nv, 5.)) * gl; vec3 col = alb * licht + (himmel(R, uFogB, uZen, uSun, uSunC) * .8 + hue * .22 + uBlitzF.rgb * .4) * F + uRim * pow(1. - nv, 4.) * .12;
  if (N.y > -2.) {
    float welle = exp(-3.2 * fract(uBeat * .5 - voraus * .0085)), lauf = exp(-3. * fract(uBeat - s * .125));
    float teiler = smoothstep(.055 + a, .055, abs(ax - 1.15)) * step(.42, fract(s / 6.)); col += mix(vec3(1., .85, .62), hue, .35) * teiler * (.55 + .5 * welle);
    float band = smoothstep(3.30 + a, 3.30, ax) * smoothstep(3.16 - a, 3.16, ax); col += hue * band * (1.1 + 2.2 * welle);
    if (st > .5) { float pf = fract(s / 11.5 + ax * .10 - uBeat * .25), pk = smoothstep(.07, .05, abs(pf - .5)) * smoothstep(.62, .5, ax) * (st < 1.5 ? 1. : .6); col += hue * pk * .38 * (1. - weit * .6); }
    if (st > 1.5) { float r = (ax - 2.15) / .165, i = floor(r); if (i >= 0. && i < 6.) col += zucker(i / 6. + .02) * smoothstep(.5, .36, abs(fract(r) - .5)) * (.30 + 1.05 * lauf) * mix(1., .75, weit); col += hue * .05 * (1. - ax / 3.45); }
    else if (st < .5) { float pu = length(vec2(ax - 2.86, (fract(s / 1.5) - .5) * 1.5)); col += vec3(1., .62, .24) * (smoothstep(.12, .06, pu) * (1. - weit) + .10 * weit * smoothstep(.2, .05, abs(ax - 2.86))) * (.5 + 1.8 * lauf); }
  }
  gl_FragColor = vec4(fog(col, vP), 1.);
}`;

// Lampen: jeder Punkt eine Glühbirne. licht: Farbe, Phase · art: Größe, Tempo des Lauflichts, Mindesthelligkeit
const LAMPE_V = /* glsl */`
attribute vec4 licht; attribute vec3 art; uniform float uPx, uBeat, uFogD, uTime; varying vec4 vC;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.), v = viewMatrix * w; gl_Position = projectionMatrix * v; float d = max(length(w.xyz - cameraPosition), .1), g = art.x * uPx * projectionMatrix[1][1] / d, p = art.y > 0. ? art.z + (1. - art.z) * exp(-3.4 * fract(uBeat * art.y - licht.a)) * 1.7 : .8 + .2 * sin(uTime * 7. + licht.a * 40.);
  float k = min(1., g / 2.2); vC = vec4(licht.rgb * licht.rgb * p * (.35 + .65 * k) * exp(-pow(d * uFogD * .8, 1.5)), k); gl_PointSize = clamp(g, 2.2, 90.);
}`;
const LAMPE_F = /* glsl */`
precision highp float; varying vec4 vC; void main() { vec2 c = gl_PointCoord * 2. - 1.; float r = dot(c, c); if (r > 1.) discard; float k = exp(-r * 22.), h = exp(-r * 3.2) * (1. - r); gl_FragColor = vec4((vC.rgb * (h * .85 + k * 3.) + vec3(1., .92, .8) * dot(vC.rgb, vec3(.33)) * k * 2.4), 1.); }`;

// Leuchtrad: Scheibe aus Leuchtpunkten in Polarkoordinaten, das Bild wechselt alle acht Schläge
const RAD_F = /* glsl */`
precision highp float; varying vec3 vP, vN; varying vec2 vUv; uniform float uDreh;
${COMMON}
${HASH}
${ZUCKER}
void main() {
  float a = vUv.x, r = vUv.y; vec2 g = vec2(a * 288., r * 15.), f = fract(g) - .5, w = fwidth(g); vec2 c = floor(g) + .5; float A = c.x / 288., Q = c.y / 15., b = uBeat, bild = mod(floor(b / 8.), 5.), puls = exp(-2.6 * fract(b)); vec3 col;
  if (bild < .5) { float q = fract(A * 12. + Q * 1.3 - b * .25); col = zucker(A * 2. + b * .03) * smoothstep(.55, .15, abs(q - .5) * 2.); }
  else if (bild < 1.5) { float q = fract(Q * 1.6 - b * .5); col = zucker(Q * .5 + b * .0625) * pow(1. - q, 2.2) * 1.3; }
  else if (bild < 2.5) { vec2 h = vec2((fract(A * 12.) - .5) * 2.4, (Q - .46) * 2.3 + .1); h.y -= abs(h.x) * .62; float hz = length(h * vec2(1., 1.05)); col = mix(vec3(.16, .015, .12), vec3(1., .07, .30) * (.8 + 1.1 * puls), smoothstep(.62, .52, hz)); }
  else if (bild < 3.5) { float q = floor(A * 24. + .001), an = step(.5, fract((q + floor(b)) * .5)); col = mix(vec3(1., .82, .55), vec3(1., .06, .14), an) * (.45 + .8 * smoothstep(0., 1., Q)); }
  else { float s = 0.; vec2 q = vec2((fract(A * 18. + b * .125) - .5) * 1.6, (Q - .5) * 1.8); float w1 = atan(q.x, q.y), l = length(q); s = smoothstep(.02, -.03, l - .42 * (.62 + .38 * cos(w1 * 5.))); col = mix(vec3(.03, .04, .24) * (.6 + .6 * hash(c)), vec3(1., .72, .16) * (1. + puls), s); }
  float pt = mix(smoothstep(.46, .22, length(f)) * 1.7, .8, smoothstep(.25, .7, max(w.x, w.y))), rand = smoothstep(.0, .02, r) * smoothstep(1., .98, r); gl_FragColor = vec4(fog(col * col * pt * rand * 1.9 + col * .05 + vec3(.008, .006, .02), vP), 1.);
}`;

// Kaleidoskop: gespiegelte Scherben wandern die Röhre entlang
const TUNNEL_F = /* glsl */`
precision highp float; uniform sampler2D uNoise; varying vec3 vP, vN; varying vec2 vUv;
${COMMON}
${HASH}
${ZUCKER}
void main() {
  float d = length(vP), t = uBeat, z = vUv.y, seg = 12., a = vUv.x * seg; a = abs(fract(a + .5) - .5) * 2.; vec2 p = vec2(a * 1.0, z / 11.5 - t * .125); float ab = floor(p.y), gl = 0.; vec3 col = vec3(0.); vec2 q = vec2(p.x, abs(fract(p.y) - .5) * 2.); float e = 1e3, id = ab;
  for (int i = 0; i < 4; i++) { float k = float(i), w = .62 + k * .9 + .35 * sin(t * .0982 + k * 1.7); vec2 r = vec2(cos(w), sin(w)); float h = dot(q - vec2(.42, .5), r); q -= 2. * min(h, 0.) * r; e = min(e, abs(h)); id = id * 1.7 + step(0., h) * (k + 1.); q = abs(q * 1.22 - .12); }
  float h = hash(vec2(fract(id * .1371) * 97., mod(ab, 32.))), fw = fwidth(z) * .12 + .004; vec3 ton = zucker(h * .55 + ab * .07 + t * .0156 + q.x * .16); float fas = .35 + .65 * fract(h * 13. + q.y * .7), blink = exp(-3. * fract(t - h)); col = ton * ton * (.10 + .52 * fas * fas + .75 * blink * step(.55, fract(h * 7.))); col += (ton * .6 + .4) * smoothstep(.022 + fw, .0, e) * 1.15; col += ton * pow(max(0., 1. - length(q - .5) * 1.7), 3.) * .9;
  float ring = exp(-pow((fract(p.y) - .5) * 24., 2.)); col += mix(vec3(1., .85, .7), ton, .4) * ring * .5 * (.5 + exp(-3. * fract(t * .5 - ab * .25)));
  vec3 N = normalize(vN), V = normalize(-vP); float nv = abs(dot(N, V)); col *= .55 + .6 * nv; float f = exp(-pow(d * .0062, 1.4)); gl_FragColor = vec4(col * f * 1.25 + mix(uFogB, vec3(.5, .10, .55), .4) * (1. - f) * .55, 1.);
}`;

// Fontänen: Bänder, die sich zur Kamera drehen. lauf: Stelle, Quere, Breite, Takt · farbe: rgb, Phase
const WASSER_V = /* glsl */`
attribute vec3 tang; attribute vec4 lauf, farbe; uniform float uBeat; varying vec4 vL, vF; varying vec3 vP;
void main() { vP = position - cameraPosition; vec3 q = normalize(cross(tang, vP) + 1e-5); vP += q * lauf.y * lauf.z * (lauf.w > 1.5 ? 1. : .35 + lauf.x * 1.1); vL = lauf; vF = farbe; gl_Position = projectionMatrix * viewMatrix * vec4(vP + cameraPosition, 1.); }`;
const WASSER_F = /* glsl */`
precision highp float; uniform sampler2D uNoise; varying vec4 vL, vF; varying vec3 vP;
${COMMON}
void main() {
  float u = vL.x, x = vL.y, d = length(vP), t = fract(uBeat * .25 + vF.a), k; vec3 c = vF.rgb * vF.rgb;
  if (vL.w > 1.5) { float kopf = fract(uBeat * .5 + vF.a) * 1.9; k = smoothstep(kopf, kopf - .05, u) * smoothstep(kopf - 1.05, kopf - .5, u); } else { float h = .30 + .70 * pow(sin(3.1416 * t), .7) * (.8 + .2 * sin(uBeat * 6.283 + vF.a * 9.)); u /= h; k = smoothstep(1.02, .72, u) * step(u, 1.02); }
  float n = texture2D(uNoise, vec2(x * .22 + vF.a * 3.7, vL.x * 1.3 - uTime * .85)).r * .6 + texture2D(uNoise, vec2(x * .7 + vF.a, vL.x * 4. - uTime * 2.)).g * .4, kern = exp(-x * x * 7.), rand = 1. - x * x; float g = k * rand * (kern * .8 + smoothstep(.42, .72, n) * .9);
  g *= mix(1., 0., smoothstep(260., 520., d)); gl_FragColor = vec4((c * 1.15 + vec3(.30, .34, .38) * kern) * g * exp(-d * uFogD * .6), 1.);
}`;

// Feuerwerk: Funken wissen aus der Zeit seit dem Knall, wo sie sind. Jede Rakete steigt erst .9 s auf. Fünf Kopien ergeben den Schweif
export const SALVEN = 12;
const FEUER_V = /* glsl */`
attribute vec4 teil; attribute vec2 kopie; uniform vec4 uOrt[${SALVEN}], uFarb[${SALVEN}], uForm[${SALVEN}]; uniform float uUhr, uPx; varying vec3 vC;
void main() {
  int i = int(teil.w + .5); vec4 O = uOrt[i], C = uFarb[i], S = uForm[i]; float t = uUhr - O.w - kopie.x * .05, art = C.w, r = kopie.y, r2 = fract(r * 57.3), leben = art > 1.5 && art < 2.5 ? 3.6 : 2.3; vec3 p = O.xyz, D = teil.xyz, c = C.rgb; float hell = 0., g = 2.6;
  if (t > -.9 && t < 0.) { float k = -t / .9; p.y -= 92. * k * k + 40. * k; p.x += sin(k * 9. + S.y) * 3. * k; p += D * (.7 + kopie.x * .25); hell = step(r, .10) * (1. - kopie.x * .17); c = vec3(1., .66, .30); g = 1.6; }
  else if (t >= 0. && t < leben) {
    float z = 1.; if (art > .5 && art < 1.5) { float a = r * 6.2832; vec3 e = normalize(vec3(cos(S.y), sin(S.y) * .6, sin(S.y))), f = normalize(cross(e, vec3(.2, .9, .3))); D = normalize(cos(a) * e + sin(a) * f) * (r2 < .3 ? .45 : 1.); }
    else if (art > 2.5 && art < 3.5) { float a = r * 6.2832, s = sin(a); D = vec3(16. * s * s * s, 13. * cos(a) - 5. * cos(2. * a) - 2. * cos(3. * a) - cos(4. * a), 0.) / 16.; z = 1.; }
    else if (art > 3.5) { vec3 q = normalize(floor(D * 1.7 + .5) + .001); D = q * (.35 + .75 * r) + (D - q) * .05; }
    else D *= .86 + .22 * r;
    float k = (1. - exp(-2.3 * t)) / 2.3; p += D * k * S.x * 2.3; p.y -= (art > 1.5 && art < 2.5 ? 5.2 : 3.2) * t * t * S.x * .035; float f = t / leben; hell = pow(1. - f, 1.25) * (1. - kopie.x * .185) * (f > .5 ? .45 + .9 * step(.4, fract(sin(r * 91. + floor(uUhr * 18.)) * 437.)) : 1.) * 1.35;
    c = mix(c, r2 > .62 ? uForm[i].zzz * 0. + c.gbr : c, art < .5 ? 1. : 0.); c = mix(vec3(1.6, 1.4, 1.2), c, smoothstep(0., .22, t)); hell *= smoothstep(-.01, .14, t); if (art > 1.5 && art < 2.5) c = mix(vec3(1., .72, .32), vec3(1., .34, .08), f); g = 2.9 * (1. - .4 * f);
  }
  if (hell <= .001) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; vC = vec3(0.); return; }
  vec4 v = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; float q = g * S.w * uPx * projectionMatrix[1][1] / max(-v.z, 1.); vC = c * hell * 2.1 * min(1., q / 1.7); gl_PointSize = clamp(q, 1.7, 40.);
}`;
const FEUER_F = `precision highp float; varying vec3 vC; void main() { vec2 c = gl_PointCoord * 2. - 1.; float r = dot(c, c); if (r > 1.) discard; gl_FragColor = vec4(vC * (exp(-r * 4.) * (1. - r) + 1.6 * exp(-r * 26.)), 1.); }`;

// Schloss: heller Stein, warme Fenster, darüber wandert die Lichtschau
const SCHLOSS_V = `attribute vec4 tone, surf, lit; varying vec3 vP, vN, vW; varying vec4 vT, vL; varying vec2 vUv; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = position; vP = w.xyz - cameraPosition; vN = mat3(modelMatrix) * normal; vT = tone; vL = lit; vUv = uv; gl_Position = projectionMatrix * viewMatrix * w; }`;
const SCHLOSS_F = /* glsl */`
precision highp float; uniform sampler2D uNoise; uniform vec4 uBlitzF; varying vec3 vP, vN, vW; varying vec4 vT, vL; varying vec2 vUv;
${COMMON}
${HASH}
${ZUCKER}
void main() {
  vec3 N = normalize(vN), V = normalize(-vP), alb = vT.rgb * vT.rgb; float d = length(vP), h = vW.y, n = texture2D(uNoise, vW.xy * .006 + uBeat * .004).r, stein = .84 + .2 * hash(floor(vec2(vW.x * .3 + vW.z * .3 + floor(h / 2.4) * .5, h / 2.4)));
  vec3 schau = zucker(h * .0042 + n * .5 - uBeat * .0312), licht = mix(uGround, uSky, N.y * .5 + .5) + uKeyC * max(dot(N, uKey), 0.) * .8 + uBlitzF.rgb * 1.1; float von = .30 + .70 * max(0., dot(N, normalize(vec3(sign(vW.x) * -.2, -.35, 1.))));
  vec3 col = alb * mix(stein, 1., smoothstep(200., 600., d)) * (licht + schau * von * (.95 + .5 * exp(-h * .012)) + vec3(1., .5, .2) * exp(-max(h, 0.) * .06) * von * 1.1); float stern = step(.9965, hash(floor(vW.xy * .8) + floor(uBeat * 2.))) * smoothstep(900., 200., d); col += vec3(1., .95, .85) * stern * 1.4;
  col += alb * vT.a * vT.a * 5.; col += schau * pow(1. - max(dot(N, V), 0.), 3.) * .35; gl_FragColor = vec4(fog(col, vP), 1.);
}`;

const V4 = n => ({ value: Array.from({ length: n }, () => new THREE.Vector4(0, 0, 0, 1)) }), gemein = { uSaeule: V4(8), uSaeuleF: V4(8), uBlitzF: { value: new THREE.Vector4() }, uPx: { value: 400 } };
export const L = {
  himmel: mat(SKY_V, HIMMEL, { side: THREE.BackSide, depthWrite: false }, { ...gemein, uMond: { value: new THREE.Vector4(-.33, .30, -.9, .088) } }),
  boden: mat(WELT_V, BODEN, {}, { ...gemein, uSee: V4(2), uLoch: { value: new THREE.Vector4() } }), bahn: mat(BAHN_V, BAHN, { side: THREE.DoubleSide }, gemein),
  lampe: mat(LAMPE_V, LAMPE_F, ADD, gemein), rad: mat(WELT_V, RAD_F, { side: THREE.DoubleSide }, { uDreh: { value: 0 } }), tunnel: mat(WELT_V, TUNNEL_F, { side: THREE.DoubleSide }),
  wasser: mat(WASSER_V, WASSER_F, ADD), feuer: mat(FEUER_V, FEUER_F, ADD, { ...gemein, uUhr: { value: 0 }, uOrt: V4(SALVEN), uFarb: V4(SALVEN), uForm: V4(SALVEN) }), schloss: mat(SCHLOSS_V, SCHLOSS_F, {}, gemein), gemein
};

// Sammelt Glühbirnen für ein Netz. reihe() hängt eine Lichterkette auf, durch = Durchhang
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
export class Lampen {
  constructor() { this.p = []; this.l = []; this.a = []; }
  add(x, y, z, c = '#ffb45a', g = .5, ph = 0, tempo = 0, min = .35) { this.p.push(x, y, z); this.l.push(...(typeof c === 'string' ? hex(c) : c), ((ph % 1) + 1) % 1 * 255); this.a.push(g, tempo, min); return this; }
  reihe(a, b, n, c, g, { durch = 0, tempo = 0, ph = 0, je = 8, min = .35, ende = true } = {}) { for (let i = 0; i < n + (ende ? 1 : 0); i++) { const u = i / n; this.add(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - 4 * durch * u * (1 - u), a[2] + (b[2] - a[2]) * u, Array.isArray(c) ? c[i % c.length] : c, g, ph + i / je, tempo, min); } return this; }
  kreis(o, e, f, R, n, c, g, opt = {}) { for (let i = 0; i < n; i++) { const w = i / n * 2 * Math.PI, x = Math.cos(w) * R, y = Math.sin(w) * R; this.add(o[0] + e[0] * x + f[0] * y, o[1] + e[1] * x + f[1] * y, o[2] + e[2] * x + f[2] * y, Array.isArray(c) ? c[i % c.length] : c, g, i / (opt.je || 8), opt.tempo || 0, opt.min ?? .35); } return this; }
  mesh() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('licht', new THREE.BufferAttribute(new Uint8Array(this.l), 4, true)); g.setAttribute('art', new THREE.Float32BufferAttribute(this.a, 3)); g.computeBoundingSphere(); const m = new THREE.Points(g, L.lampe); m.matrixAutoUpdate = false; m.renderOrder = 5; return m; }
}
// Fontänen: strahl() senkrecht, bogen() über die Strecke
export class Fontaene {
  constructor() { this.P = []; this.T = []; this.L = []; this.F = []; this.I = []; }
  band(pts, w, c, ph, art) { const s = this.P.length / 3, n = pts.length - 1; pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; for (const x of [-1, 0, 1]) { this.P.push(...p); this.T.push(...t); this.L.push(i / n, x, w, art); this.F.push(...hex(c), ((ph % 1) + 1) % 1 * 255); } if (i) for (const j of [0, 1]) { const q = s + (i - 1) * 3 + j; this.I.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); } }); return this; }
  strahl(x, y, z, h, w, c, ph) { return this.band([0, .5, 1].map(u => [x, y + h * u, z]), w, c, ph, 1); }
  bogen(a, b, h, w, c, ph) { return this.band(Array.from({ length: 13 }, (_, i) => { const u = i / 12; return [0, 1, 2].map(k => a[k] + (b[k] - a[k]) * u + (k === 1 ? 4 * h * u * (1 - u) : 0)); }), w, c, ph, 2); }
  geometry() { const g = new THREE.BufferGeometry(), f = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); f('position', this.P, 3); f('tang', this.T, 3); f('lauf', this.L, 4); g.setAttribute('farbe', new THREE.BufferAttribute(new Uint8Array(this.F), 4, true)); g.setIndex(this.I); g.computeBoundingSphere(); return g; }
}
export function feuerGeo(r, n = 150, k = 5) { const P = [], K = []; for (let s = 0; s < SALVEN; s++) for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, a = i * 2.39996 + r() * .3, q = Math.sqrt(1 - y * y), z = (i + r() * .6) / n; for (let j = 0; j < k; j++) { P.push(Math.cos(a) * q, y, Math.sin(a) * q, s); K.push(j, z); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(K.length / 2 * 3), 3)); g.setAttribute('teil', new THREE.Float32BufferAttribute(P, 4)); g.setAttribute('kopie', new THREE.Float32BufferAttribute(K, 2)); return g; }
