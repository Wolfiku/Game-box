// ── Licht des Hafens: Himmel mit Polarlicht, Hafenbecken, nasser Kai, Fahrbahn ────
// Alle Flächen spiegeln denselben Himmel, die Lichter am Horizont und die acht nächsten Lichtmasten.
import { THREE, mat, COMMON } from './gl.js';
import { HASH, SKY_V } from './stadtlicht.js';

export const WELT_V = `varying vec3 vP, vN; varying vec2 vUv; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz - cameraPosition; vN = mat3(modelMatrix) * normal; vUv = uv; gl_Position = projectionMatrix * viewMatrix * w; }`;

export const HIMMEL = /* glsl */`
uniform sampler2D uNoise; uniform vec3 uZen; uniform float uWolk, uPolar, uStadt;
// Vorhänge aus Polarlicht: mehrere Schichten übereinander, unten grün, oben violett
vec3 polar(vec3 d, int n) {
  if (uPolar < .01 || d.y < .01) return vec3(0.); vec3 o = vec3(0.); float t = uTime * .012;
  for (int i = 0; i < 7; i++) { if (i >= n) break; float h = float(i) / float(n); vec2 p = d.xz / (d.y + .10) * (.62 + .30 * h); vec2 w = texture2D(uNoise, p * .035 + vec2(t, -t * .6)).rg - .5; float q = texture2D(uNoise, p * vec2(.060, .030) + w * .34 + vec2(t * .8, t * .3)).b, r = pow(max(0., 1. - abs(q - .5) * 7.5), 2.2), s = .55 + .45 * texture2D(uNoise, p * .55 + w * 2. + vec2(t * 5., 0.)).g;
    o += mix(vec3(.04, 1., .42), mix(vec3(.10, .62, .95), vec3(.78, .16, .92), smoothstep(.35, 1., h)), smoothstep(.05, .75, h)) * r * s * (1. - h * .72); }
  return o * uPolar * 2.1 / float(n) * smoothstep(.015, .17, d.y) * (.65 + .35 * smoothstep(.9, .25, d.y));
}
vec3 luft(vec3 d) { float y = max(d.y, 0.), s = max(dot(d, uSun), 0.); vec3 c = mix(uFogB, mix(uFogB, uZen, .6) * vec3(1.05, .92, 1.12), smoothstep(0., .16, y)); return mix(c, uZen, smoothstep(.10, .58, y)) + uSunC * (pow(s, 5.) * .8 + pow(s, 40.) * 1.1); }
// Lichter am anderen Ufer. weich zieht sie für das Wasser zu Streifen auseinander
vec3 ufer(vec3 d, float weich) {
  float az = atan(d.x, -d.z) * 57.3, dichte = smoothstep(.34, .66, texture2D(uNoise, vec2(az * .0042, .13)).r); vec3 o = vec3(0.);
  for (int i = 0; i < 2; i++) { float q = float(i), b = 1.6 + 1.7 * q, c = floor(az * b), h = fract(sin(c * 12.9898 + q * 7.) * 43758.5453), f = fract(az * b) - .5, y = .002 + .030 * fract(h * 91.7) * fract(h * 91.7); vec3 ton = h > .80 ? vec3(.45, .85, 1.) : h > .74 ? vec3(1., .12, .10) : vec3(1., .60, .24); o += ton * step(1. - (.32 + .5 * dichte), fract(h * 37.3)) * exp(-f * f * 60.) * (weich > 0. ? exp(-abs(d.y - .01) / weich) : exp(-pow((d.y - y) * 520., 2.)) * 2.4) * (.4 + .9 * fract(h * 17.)); }
  return o * uStadt;
}`;
const STERNE = /* glsl */`
precision highp float; uniform vec4 uMond; varying vec3 vD;
${COMMON}
${HASH}
${HIMMEL}
void main() {
  vec3 d = normalize(vD); float s = max(dot(d, uSun), 0.), tief = clamp(1.05 - dot(uZen, vec3(1.9)), 0., 1.); vec3 c = luft(d); vec2 p = d.xz / (d.y + .2);
  for (int i = 0; i < 2; i++) { float q = float(i); vec2 sp = p * (70. + 75. * q), sc = floor(sp), sf = fract(sp) - .5; float h = hash(sc + 40. + q * 9.), g = step(.975 - .014 * q, h), fu = .55 + .45 * sin(uTime * (2. + 4. * fract(h * 77.)) + h * 900.); c += mix(vec3(.62, .78, 1.), vec3(1., .76, .55), fract(h * 331.)) * g * exp(-dot(sf, sf) * 46.) * (.25 + 3.6 * fract(h * 57.)) * fu * tief * smoothstep(.03, .26, d.y); }
  c += polar(d, 7);
  // Die Sonne steht groß über dem Wasser, unten im Dunst
  c += uSunC * (pow(s, 220.) * 2.4 + 7. * smoothstep(.99845, .99885, s) * smoothstep(-.012, .045, d.y));
  vec3 md = uMond.xyz, mx = normalize(cross(vec3(0., .1, 1.), md)), my = cross(md, mx); float rad = uMond.w, m2 = acos(clamp(dot(d, md), -1., 1.)); vec2 mq = vec2(dot(d, mx), dot(d, my)) / rad; float kr = texture2D(uNoise, mq * .16 + .37).r * .62 + texture2D(uNoise, mq * .47 + .1).g * .38;
  float mk = tief * tief; c = mix(c, vec3(.95, 1.02, 1.12) * (1. - .36 * smoothstep(.44, .60, kr)) * (1.05 - .28 * dot(mq, mq)), smoothstep(rad, rad * .985, m2) * mk); float hof = max(m2 - rad, 0.); c += vec3(.26, .38, .60) * (exp(-hof * 14.) * .38 + exp(-hof * 3.6) * .12) * step(rad * .985, m2) * mk;
  float t = uTime * .002; vec2 w = texture2D(uNoise, p * .05 + t).gb - .5; float n = texture2D(uNoise, p * .075 + w * .12 + t).r * .62 + texture2D(uNoise, p * .24 + w * .2 - t).g * .28 + texture2D(uNoise, p * .8 + t).b * .1, l = texture2D(uNoise, p * .075 + w * .12 + t + mix(md.xz, uSun.xz, step(.1, uSunC.r)) * .035).r, k = smoothstep(.62 - .34 * uWolk, .86 - .28 * uWolk, n) * smoothstep(.01, .17, d.y);
  vec3 wo = mix(uZen * 1.15, uFogB * 1.15 + uSunC * (.30 + 1.1 * pow(s, 3.)), smoothstep(-.10, .13, n - l + .015)) + vec3(.30, .40, .62) * exp(-hof * 3.) * mk * max(n - l + .06, 0.) * 2.6; c = mix(c, wo, k * .86);
  // Horizont: Hügel, Kräne, Lichter
  float az = atan(d.x, -d.z) * 57.3, hu = .010 + .040 * pow(texture2D(uNoise, vec2(az * .0055, .31)).r, 1.6) + .006 * texture2D(uNoise, vec2(az * .03, .7)).g; vec3 sil = mix(uFogB * .72 + uSunC * pow(s, 6.) * .5, uZen * .8, .42);
  float kz = az / 3.4, ki = floor(kz), kh = hash(vec2(ki, 3.)), kf = (fract(kz) - .5) * 3.4, kr2 = step(.52, kh) * uStadt, H = .038 + .026 * fract(kh * 13.); float bein = smoothstep(.06, .03, abs(abs(kf) - .26)) * step(d.y, H), arm = smoothstep(.0022, .0012, abs(d.y - H * .78 - (fract(kh * 7.) > .5 ? kf * .008 : 0.))) * step(abs(kf - .35), 1.1), seil = smoothstep(.0016, .0008, abs(d.y - H + abs(kf) * H * .20)) * step(abs(kf), 1.05); c = mix(c, sil, max(smoothstep(0., .002, hu - d.y) * .92, max(max(bein, arm), seil) * kr2 * .85));
  c += vec3(1., .08, .06) * exp(-pow(length(vec2(kf, (d.y - H) * 57.3)) * 11., 2.)) * kr2 * 3. * step(.3, fract(uTime * .5 + kh)); c += ufer(d, 0.);
  c = mix(c, uFogB, smoothstep(.022, -.02, d.y)); gl_FragColor = vec4(c, 1.);
}`;

// Lichtsäulen der Masten auf nassen Flächen. uSaeule = x, z, unten, oben · uSaeuleF = Farbe, Breite
export const SPIEGEL = /* glsl */`
uniform vec4 uSaeule[8], uSaeuleF[8];
vec3 saeulen(vec3 p, vec3 R) { vec3 o = vec3(0.); float k = length(R.xz) + 1e-5; vec2 r = R.xz / k; for (int i = 0; i < 8; i++) { vec2 l = uSaeule[i].xy - p.xz; float a = dot(l, r); if (a < 0.) continue; float q = abs(l.x * r.y - l.y * r.x), b = uSaeuleF[i].w * (1. + a * .006), h = p.y + R.y / k * a; o += uSaeuleF[i].rgb * exp(-q * q / (b * b)) * smoothstep(uSaeule[i].z - 10., uSaeule[i].z + 5., h) * smoothstep(uSaeule[i].w * 1.3 + 4., uSaeule[i].w * .8, h); } return o; }`;

const MEER = /* glsl */`
precision highp float; uniform float uGisch; uniform vec4 uDock, uDockG; varying vec3 vP, vN; varying vec2 vUv;
${COMMON}
${HASH}
${HIMMEL}
${SPIEGEL}
void main() {
  vec3 W = vP + cameraPosition; vec2 w = W.xz, dq = w - uDock.xy; float dl = dot(dq, uDock.zw), dx = dot(dq, vec2(-uDock.w, uDock.z)); if (dl > 0. && dl < uDockG.y && abs(dx) < uDockG.x) discard;
  float t = uTime * .016 * (.6 + .4 * uGisch), D = length(vP); vec3 V = -vP / D; vec4 a = texture2D(uNoise, w * .0031 + vec2(t, t * .4)), b = texture2D(uNoise, w * .0113 + vec2(-t * 1.6, t * 1.1)), c = texture2D(uNoise, w * .043 + vec2(t * 3., -t * 2.2)), e = texture2D(uNoise, w * .17 + vec2(-t * 5., t * 4.));
  float fein = 1. / (1. + D * .0026), nah = 1. / (1. + D * .02); vec2 g = ((a.xy - .5) * .26 + (b.yz - .5) * .40 * fein + (c.xz - .5) * .42 * fein * fein + (e.xy - .5) * .30 * nah) * (.40 + .60 * uGisch); vec3 N = normalize(vec3(g.x, 1., g.y));
  float nv = max(dot(N, V), 0.), F = .022 + .978 * pow(1. - nv, 5.); vec3 R = reflect(-V, N); R.y = abs(R.y); float fr = min(F, .84);
  vec3 body = mix(vec3(.004, .038, .058), vec3(.02, .20, .22), smoothstep(.42, .72, a.x * .5 + b.x * .5)) * (uSky * 1.8 + uKeyC * .7);
  vec3 refl = luft(R) + polar(R, 4) * 1.15 + saeulen(W, normalize(-V + vec3(0., 2. * V.y, 0.) + vec3(g.x, 0., g.y) * .55)) * 1.5; refl += ufer(normalize(vec3(R.x, max(R.y, .002), R.z)), .07 + .10 * fein) * 1.5;
  vec3 col = mix(body, refl, fr) + uSunC * pow(max(dot(R, uSun), 0.), 170.) * 10.;
  float gli = smoothstep(.80, .92, e.x * .55 + c.y * .5) * nah; col += (uKeyC * .4 + uPolar * vec3(.05, .40, .22)) * gli;
  vec4 f = texture2D(uNoise, w * .017 + c.xz * .06 + vec2(t * 2., 0.)), q = texture2D(uNoise, w * vec2(.11, .07) - t * 2.); float foam = smoothstep(.60, .82, f.x * .5 + q.y * .34 + b.x * .28 + uGisch * .04 - .06) * (.35 + .65 * q.x) * fein * smoothstep(.4, 1.3, uGisch); col = mix(col, (uSky * 1.5 + uKeyC * .8) * .9 + uPolar * vec3(.02, .16, .09), foam * .7);
  gl_FragColor = vec4(fog(col, vP), 1.);
}`;

// Kai: nasser Beton mit Pfützen, Kranschienen, gelben Stellflächen. uv = (quer, längs) in Metern
const KAI = /* glsl */`
precision highp float; varying vec3 vP, vN; varying vec2 vUv;
${COMMON}
${HASH}
${HIMMEL}
${SPIEGEL}
void main() {
  vec3 W = vP + cameraPosition, V = normalize(-vP), N = normalize(vN); float D = length(vP), fern = smoothstep(50., 260., D); vec2 w = vUv; vec4 n = texture2D(uNoise, w * .013), m = texture2D(uNoise, w * .061), f = texture2D(uNoise, w * .33);
  vec3 licht = uSky + uKeyC * max(dot(N, uKey), 0.); if (N.y < .5) { float h = W.y; vec2 b = vec2(w.x + w.y, h) / vec2(5., 1.8); float fu = max(smoothstep(.47, .49, abs(fract(b.x) - .5)), smoothstep(.45, .48, abs(fract(b.y) - .5))) * (1. - fern); vec3 a = mix(vec3(.10, .105, .11), vec3(.17, .165, .16), m.r) * (1. - .5 * fu) * mix(vec3(.35, .55, .42), vec3(1.), smoothstep(-5.5, -2.6, h + n.r * 2.)); gl_FragColor = vec4(fog(a * licht * 1.3, vP), 1.); return; }
  vec2 pl = w / vec2(7.5, 6.); float fuge = max(smoothstep(.485, .496, abs(fract(pl.x) - .5)), smoothstep(.483, .495, abs(fract(pl.y) - .5))) * (1. - fern); vec3 alb = mix(vec3(.060, .066, .076), vec3(.115, .115, .115), m.r * .7 + f.g * .3) * (.85 + .3 * hash(floor(pl))) * (1. - .55 * fuge);
  float a = fwidth(w.x) + .02, x = w.x; float sch = smoothstep(.10 + a, .10, abs(mod(x + 24., 30.) - 15.)) ; alb = mix(alb, vec3(.34, .32, .30), sch * .8); // Schienen
  float gb = smoothstep(.09 + a, .09, abs(abs(mod(x, 9.) - 4.5) - 3.6)) * step(.12, fract(w.y / 13.)) * step(.36, n.g); alb = mix(alb, vec3(.62, .36, .03), gb * (.35 + .55 * m.g) * (1. - .6 * fern));
  float nass = smoothstep(.44, .60, n.r * .62 + m.b * .38), nv = max(V.y, 0.); vec3 Nr = normalize(vec3((f.r - .5) * .05 + (m.r - .5) * .03, 1., (f.g - .5) * .05 + (m.g - .5) * .03) + vec3(f.b - .5, 0., f.r - .5) * .22 * (1. - nass)), R = reflect(-V, Nr); R.y = abs(R.y); float F = (.04 + .96 * pow(1. - nv, 5.)) * mix(.30, 1., nass);
  vec3 col = alb * licht * mix(1., .55, nass) + (luft(R) + polar(R, 3) + ufer(R, .05)) * F; vec3 lamp = vec3(0.); for (int i = 0; i < 8; i++) { vec2 l = uSaeule[i].xy - W.xz; float d2 = dot(l, l); lamp += uSaeuleF[i].rgb * 340. / (300. + d2) * smoothstep(9000., 0., d2); } col += alb * lamp * 1.5 + saeulen(W, R) * F * 1.7;
  gl_FragColor = vec4(fog(col, vP), 1.);
}`;

// Fahrbahn. stil: 0 nasser Asphalt · 1 Containerdächer · 2 Stahlplatten im Dock · 3 Haut des U-Boots · 4 Stein · 5 Röhre · 6 Schiffsdeck · 7 Hallenboden (Flughafen) · 8 Flugzeughaut · 9 Startbahn
const BAHN_V = `attribute float stil; varying vec3 vP, vN; varying vec2 vUv; varying float vS; void main() { vP = position - cameraPosition; vN = normal; vUv = uv; vS = stil; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
const BAHN = /* glsl */`
precision highp float; varying vec3 vP, vN; varying vec2 vUv; varying float vS;
${COMMON}
${HASH}
${HIMMEL}
${SPIEGEL}
vec3 lack(float h) { h *= 7.; return h < 1. ? vec3(.42, .060, .038) : h < 2. ? vec3(.030, .16, .24) : h < 3. ? vec3(.46, .22, .024) : h < 4. ? vec3(.055, .17, .085) : h < 5. ? vec3(.33, .32, .29) : h < 6. ? vec3(.05, .075, .20) : vec3(.36, .10, .025); }
float band(float x, float a, float b, float s) { return smoothstep(a - s, a + s, x) * smoothstep(b + s, b - s, x); }
void main() {
  vec3 N = normalize(vN), V = normalize(-vP); float d = length(vP), x = vUv.x, s = vUv.y, ax = abs(x), as = fwidth(s) + 1e-4, a = fwidth(x) + 1e-4, weit = smoothstep(35., 190., d), st = floor(vS + .5); vec3 W = vP + cameraPosition, alb, Nr = N; vec4 n = texture2D(uNoise, vUv * vec2(.11, .035)), m = texture2D(uNoise, vUv * vec2(.35, .30)); float gl = .5, e = 0.;
  vec3 T = normalize(cross(N, vec3(N.z, 0., -N.x) + vec3(1e-3, 0., 0.)));
  if (st < .5) { float pf = smoothstep(.42, .62, n.r * .6 + n.b * .4); alb = mix(vec3(.052, .057, .068), vec3(.092, .094, .098), m.r) * mix(1., .6, pf); gl = mix(.35, 1., pf); Nr = normalize(N + vec3(m.g - .5, 0., m.b - .5) * mix(.24, .03, pf)); }
  else if (st < 1.5) { float l = floor((x + 3.45) / 2.3), z = s / 12.4 + l * .37, c = floor(z), q = fract(z) * 12.4; float ri = sin(s * 20.) * (1. - smoothstep(18., 70., d)); alb = lack(hash(vec2(c, l + 3.))) * (.72 + .35 * n.r) * (1. + .16 * ri); float fu = max(smoothstep(.20, .10, min(q, 12.4 - q)), smoothstep(.10, .05, 1.15 - abs(fract((x + 3.45) / 2.3) - .5) * 2.3)); alb *= 1. - .82 * fu; float ecke = step(min(q, 12.4 - q), .55) * step(.80, abs(fract((x + 3.45) / 2.3) - .5) * 2.); alb = mix(alb, vec3(.24), ecke * (1. - fu)); gl = .55 + .3 * n.g; Nr = normalize(N + vec3(m.g - .5, 0., m.b - .5) * .10); }
  else if (st < 2.5) { vec2 q = vec2((x + 3.45) / 2.3, s / 3.4); vec2 f = abs(fract(q) - .5); float fu = max(smoothstep(.482, .496, f.y), smoothstep(.484, .496, f.x)); vec2 rq = vec2(x, s) * 3.2; float ri = smoothstep(.30, .18, length(fract(rq + vec2(0., .5 * mod(floor(rq.x), 2.))) - .5)) * (1. - smoothstep(12., 46., d)); alb = mix(vec3(.10, .085, .075), vec3(.17, .13, .10), hash(floor(q)) * .6 + n.r * .4) * (1. - .7 * fu * (1. - weit)) * (1. + .5 * ri); gl = .6 + .2 * n.g; Nr = normalize(N + vec3(m.g - .5, 0., m.b - .5) * .09); }
  else if (st < 3.5) { vec2 q = vec2(x / 1.15, s / 1.15 + .5 * mod(floor(x / 1.15), 2.)); vec2 f = abs(fract(q) - .5); float fu = max(smoothstep(.46, .49, f.y), smoothstep(.46, .49, f.x)) * (1. - weit); alb = mix(vec3(.020, .026, .032), vec3(.036, .044, .052), hash(floor(q))) * (1. - .6 * fu); gl = .72 + .2 * n.r; }
  else if (st < 4.5) { vec2 q = vec2(x / 1.7, s / .95); q.x += .5 * mod(floor(q.y), 2.); vec2 f = abs(fract(q) - .5); float fu = max(smoothstep(.45, .48, f.y), smoothstep(.465, .485, f.x)) * (1. - weit); alb = mix(vec3(.19, .165, .15), vec3(.30, .265, .23), hash(floor(q))) * (.75 + .4 * m.r) * (1. - .5 * fu); gl = .42; Nr = normalize(N + vec3(m.g - .5, 0., m.b - .5) * .16); }
  else if (st < 5.5) { float z = s / 4.6, fu = smoothstep(.485, .496, abs(fract(z) - .5)); alb = mix(vec3(.050, .060, .064), vec3(.095, .10, .10), n.r) * (1. - .6 * fu); gl = .8; e = 0.; }
  else if (st > 8.5) { float pf = smoothstep(.46, .66, n.r * .6 + n.b * .4), gu = smoothstep(3.2, .4, abs(ax - 1.6) + n.g * 2.4); alb = mix(vec3(.040, .043, .050), vec3(.070, .072, .076), m.r) * mix(1., .55, max(pf, gu * .7)); gl = mix(.40, 1., pf); Nr = normalize(N + vec3(m.g - .5, 0., m.b - .5) * mix(.22, .03, pf)); }
  else if (st > 7.5) { vec2 q = vec2((x + 3.45) / 1.725, s / 2.9); vec2 f = abs(fract(q) - .5); float fu = max(smoothstep(.484, .497, f.y), smoothstep(.480, .496, f.x)) * (1. - weit * .7), ni = smoothstep(.10, .06, length(vec2((.5 - f.x) * 1.725 - .10, mod(s, .24) - .12))) * (1. - smoothstep(10., 34., d)); alb = mix(vec3(.40, .42, .45), vec3(.52, .53, .55), hash(floor(q)) * .5 + n.r * .5) * (1. - .55 * fu) * (1. - .35 * ni); alb = mix(alb, vec3(.86, .22, .03), step(3.05, ax) * .85); gl = .62; Nr = normalize(N + vec3(m.g - .5, 0., m.b - .5) * .05); }
  else if (st > 6.5) { vec2 q = vec2(x, s) / 6.; vec2 f = abs(fract(q) - .5); float fu = max(smoothstep(.488, .497, f.y), smoothstep(.488, .497, f.x)) * (1. - weit); alb = mix(vec3(.105, .110, .118), vec3(.165, .160, .155), m.r * .6 + n.g * .4) * (1. - .5 * fu); float gb = band(abs(ax - 4.6), -.01, .09, a) + band(abs(ax - 11.), -.01, .09, a) * step(.3, fract(s / 9.)); alb = mix(alb, vec3(.72, .40, .03), clamp(gb, 0., 1.) * .85); gl = .85; Nr = normalize(N + vec3(m.g - .5, 0., m.b - .5) * .035); }
  else { vec2 q = vec2((x + 3.45) / 3.45, s / 6.2); vec2 f = abs(fract(q) - .5); float fu = max(smoothstep(.488, .497, f.y), smoothstep(.486, .497, f.x)); alb = mix(vec3(.085, .14, .125), vec3(.13, .20, .175), n.r * .7 + .3 * hash(floor(q))) * (1. - .65 * fu * (1. - weit)); float rost = smoothstep(.60, .74, m.r * .5 + n.b * .5); alb = mix(alb, vec3(.20, .085, .04), rost * .28); gl = .72 - .3 * rost; Nr = normalize(N + vec3(m.g - .5, 0., m.b - .5) * .07); }
  vec3 licht = mix(uGround, uSky, N.y * .5 + .5) + uKeyC * max(dot(N, uKey), 0.) + uPolar * vec3(.02, .16, .09); vec3 hd = uHero - vP; licht += uHeroC * max(dot(N, hd) * inversesqrt(dot(hd, hd)) * .8 + .2, 0.) / (1. + dot(hd, hd) * .22);
  vec3 lamp = vec3(0.); for (int i = 0; i < 8; i++) { vec3 l = vec3(uSaeule[i].x, uSaeule[i].w, uSaeule[i].y) - W; float d2 = dot(l, l); lamp += uSaeuleF[i].rgb * max(dot(N, l) * inversesqrt(d2), 0.) * 420. / (420. + d2); }
  vec3 R = reflect(-V, Nr); float nv = max(dot(N, V), 0.), F = (.05 + .95 * pow(1. - nv, 5.)) * gl; vec3 col = alb * (licht + lamp * 1.1) + uRim * pow(1. - nv, 4.) * .12; vec3 Rh = R; Rh.y = abs(Rh.y);
  if (st > 6.5 && st < 7.5) { vec3 re = cross(T, N); float k = 17. / max(abs(R.y), .04), lx = x + dot(R, re) * k, ls = s + dot(R, T) * k, la = smoothstep(2.2, 1.2, abs(abs(lx) - 9.)) * smoothstep(5.2, 3.6, abs(fract(ls / 18.) * 18. - 9.)) * smoothstep(420., 60., k) + .6 * smoothstep(1.6, .8, abs(abs(lx) - 24.)) * smoothstep(5.2, 3.6, abs(fract(ls / 18.) * 18. - 9.)) * smoothstep(420., 60., k); col += (uSky * .55 + uKeyC * 1.5 * la) * F * (.8 + .4 * n.r); }
  else if (st < 4.6 || st > 5.4) col += (luft(Rh) + polar(Rh, 3) * .9 + saeulen(W, R) * 1.6 + ufer(Rh, .05)) * F; else col += (uSky * .7 + uAccent * .05) * F;
  if (N.y > -2. && ax < 3.449) { // Leuchtlinien und Welle im Takt
    float wl = exp(-7. * fract(uBeat * .5 - (s - uHeroS) / 88.)), k = .02 + d * .0009, kante = band(ax, 3.26, 3.38, k), spur = band(ax, 1.13, 1.17, k) * step(.36, fract(s / 4.)), zz = fract((s - ax * .8) / 24.) * 24., pf = band(zz, .2, .75, .06 + d * .003) * step(ax, .62) + band(zz, 1.4, 1.95, .06 + d * .003) * step(ax, .62);
    col += uAccent * (kante * (.62 + 2.2 * wl) + spur * (.34 + .55 * wl) + pf * (.05 + .45 * wl)) / (1. + d * .011);
  }
  gl_FragColor = vec4(fog(col, vP), 1.);
}`;

// Innenwand der Röhre: Stahlsegmente, Lichtringe laufen im Takt voraus
const ROHR = /* glsl */`
precision highp float; varying vec3 vP, vN; varying vec2 vUv; uniform sampler2D uNoise;
${COMMON}
${HASH}
void main() {
  vec3 N = normalize(vN), V = normalize(-vP); if (dot(N, V) < 0.) N = -N; float d = length(vP), a = vUv.x, z = vUv.y, seg = z / 11.5, c = floor(seg), f = fract(seg); vec4 n = texture2D(uNoise, vec2(a * 3., z * .03)), m = texture2D(uNoise, vec2(a * 9., z * .12)); float weit = smoothstep(60., 220., d);
  vec2 pl = vec2(a * 12., z / 3.83); float fu = max(smoothstep(.47, .49, abs(fract(pl.x) - .5)), smoothstep(.48, .495, abs(fract(pl.y) - .5))) * (1. - weit); vec3 alb = mix(vec3(.075, .070, .066), vec3(.15, .115, .09), n.r) * (.8 + .3 * hash(floor(pl))) * (1. - .6 * fu); alb = mix(alb, vec3(.19, .07, .028), smoothstep(.56, .74, n.g * .5 + m.r * .5) * .7);
  float ring = exp(-pow((f - .5) * 26., 2.)), welle = exp(-2.6 * fract(uBeat - c * .25)); vec3 ton = mix(vec3(.08, .95, .80), vec3(.16, .42, 1.), .5 + .5 * sin(c * .7)); float li = exp(-abs(f - .5) * 7.);
  vec3 hd = uHero - vP; vec3 col = alb * (uSky * .8 + ton * li * (.8 + 1.8 * welle) * 1.3 + uHeroC * 1.4 / (1. + dot(hd, hd) * .10)); float nv = abs(dot(N, V)); col += ton * ring * (.55 + 2.4 * welle); float bo = smoothstep(.012, .004, abs(fract(a * 4. + z * .010) - .5)) * step(.2, fract(z / 5.)); col += vec3(1., .55, .16) * bo * .9; col += ton * pow(1. - nv, 4.) * .10; float nk = exp(-pow(d * .0064, 1.4));
  gl_FragColor = vec4(col * nk + mix(uFogB, vec3(.03, .30, .28), .4) * (1. - nk) * .7, 1.);
}`;

// Gischtkante und Kielwasser: uv.x 0…1 quer, uv.y Meter
const SCHAUM = /* glsl */`
precision highp float; varying vec3 vP, vN; varying vec2 vUv; uniform sampler2D uNoise; uniform float uPolar;
${COMMON}
void main() { float n = texture2D(uNoise, vec2(vUv.x * .35, vUv.y * .012 + uTime * .05)).r * .5 + texture2D(uNoise, vec2(vUv.x * 1.1 + .3, vUv.y * .05 + uTime * .12)).g * .5, r = 1. - abs(vUv.x * 2. - 1.), a = smoothstep(.40, .66, n + r * .22 - .06) * smoothstep(0., .25, r) * .85; if (a < .01) discard; gl_FragColor = vec4(fog((uSky * 1.5 + uKeyC * .7) * .62 + uPolar * vec3(.01, .08, .05), vP), a * .8 * exp(-length(vP) * .0012)); }`;

const V4 = n => ({ value: Array.from({ length: n }, () => new THREE.Vector4(0, 0, 0, 1)) });
const gemein = { uSaeule: V4(8), uSaeuleF: V4(8), uPolar: { value: 0 }, uStadt: { value: 1 }, uMond: { value: new THREE.Vector4(.34, .36, -.87, .062) }, uDock: { value: new THREE.Vector4(0, 0, 0, 1) }, uDockG: { value: new THREE.Vector4() } };
export const H = {
  gemein, himmel: mat(SKY_V, STERNE, { side: THREE.BackSide, depthWrite: false }, gemein), meer: mat(WELT_V, MEER, {}, gemein), kai: mat(WELT_V, KAI, { side: THREE.DoubleSide }, gemein),
  bahn: mat(BAHN_V, BAHN, { side: THREE.DoubleSide }, gemein), rohr: mat(WELT_V, ROHR, { side: THREE.DoubleSide }, gemein), schaum: mat(WELT_V, SCHAUM, { transparent: true, depthWrite: false, side: THREE.DoubleSide }, gemein)
};
