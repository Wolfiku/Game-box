// ── Licht der Kristallhöhle: Fels mit Leuchtadern und Drusen, Kristalle, Spiegelsee, Leuchtbahn, Kaleidoskop ─
// Leitgedanke: Bei jedem Schlag läuft vom Roboter aus eine Lichtwelle durch den Berg. welle() steckt darum in allen Materialien.
import { THREE, mat, COMMON } from './gl.js';
import { HASH } from './stadtlicht.js';
import { HIMMEL, SPIEGEL } from './hafenlicht.js';
import { E, ADD, FEUER_L, RISSE } from './schneelicht.js';

// uAder, uAder2: Farben der Adern · uStein: Farbton des Felsens · uDruse: 0 blanker Fels … 1 alles Kristall · uKraft: Stärke der Welle
export const gemein = { ...E.gemein, uAder: { value: new THREE.Vector3(.2, 1.2, 2) }, uAder2: { value: new THREE.Vector3(1, .4, 2) }, uStein: { value: new THREE.Vector3(1, 1, 1) }, uDruse: { value: .2 }, uKraft: { value: 1 } };
const WELLE = /* glsl */`
uniform vec3 uAder, uAder2, uStein; uniform float uDruse, uKraft;
float welle(vec3 p) { float d = length(p - uHero), f = fract(uBeat), r = 3. + f * 92., b = 4. + f * 13., q = (d - r) / b; return (exp(-q * q) * (1. - f * .72) + exp(-d * .17) * exp(-2.6 * f) * .9) * uKraft; }
`;
const FELS_V = /* glsl */`
attribute vec4 art; varying vec3 vP, vN; varying vec2 vUv; varying vec4 vA; void main() { vP = position - cameraPosition; vN = normal; vUv = uv; vA = art; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
// uv = quer, längs · art = Kristallanteil, Tiefe, Decke 1 / Boden 0, Höhe
const FELS = /* glsl */`
precision highp float; varying vec3 vP, vN; varying vec2 vUv; varying vec4 vA;
${COMMON}
${HASH}
${HIMMEL}
${SPIEGEL}
${FEUER_L}
${RISSE}
${WELLE}
void main() {
  vec3 N = normalize(vN), V = normalize(-vP), W = vP + cameraPosition; if (dot(N, V) < 0.) N = -N; float D = length(vP), nah = 1. / (1. + D * .022), eben = smoothstep(.40, .74, abs(N.y));
  vec2 a = vUv, b = vec2(vUv.y + vUv.x * .8, vA.w + vUv.x * .12), k = eben > .5 ? a : b; vec4 m = texture2D(uNoise, k * .047), g = texture2D(uNoise, k * .33), n = texture2D(uNoise, a * .0085 + vA.w * .004), l = texture2D(uNoise, vec2(vUv.y * .004 + n.r * .3, vA.w * .045 + n.g * .5));
  vec3 T = normalize(cross(N, vec3(.02, 1., .01))), B = cross(N, T); vec3 Ne = normalize(N + (T * (m.r - .5) + B * (m.g - .5)) * 1.25 + (T * (g.r - .5) + B * (g.b - .5)) * .75 * nah);
  vec3 la = feuerlicht(W, Ne), licht = mix(uGround, uSky, Ne.y * .5 + .5) + uKeyC * max(dot(Ne, uKey), 0.); float w = welle(vP);
  vec3 ton = mix(uAder, uAder2, smoothstep(.38, .62, n.b * .7 + m.b * .3)), stein = mix(vec3(.050, .056, .092), vec3(.170, .172, .245), l.g * .55 + g.r * .45) * uStein; stein = mix(stein, stein * 1.7 + .01, smoothstep(.60, .66, l.r) * .5);
  vec3 col = stein * (licht * 1.05 + la * 1.75 + ton * w * .20) * (.45 + 1.1 * smoothstep(.30, .70, m.b * .6 + g.g * .4));
  // Adern: dünne Risse voller Licht
  float r1 = riss(k, .019, .010), r2 = riss(k + 31., .055, .009), wo = smoothstep(.40, .62, n.g * .55 + m.b * .45), ad = exp(-r1 * r1) * .95 + exp(-r2 * r2) * .5 * nah, hof = exp(-r1 * .55) * .10; col += ton * (ad * wo + hof * wo) * (.16 + 2.1 * w);
  // Drusen: dicht an dicht sitzende Kristallspitzen, jede mit eigener Neigung
  float dr = smoothstep(.0, .10, n.r * .55 + m.r * .45 - .70 + uDruse * .50 + vA.x * .3);
  if (dr > .01) { vec2 p = k * .46, i = floor(p), f = fract(p), c = vec2(0.); float q = 9., id = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(float(x), float(y)), h = vec2(hash(i + o), hash(i + o + 17.3)), r = o + h - f; float e = dot(r, r); if (e < q) { q = e; c = r; id = h.x; } }
    float an = floor(atan(c.y, c.x) / 1.0472 + .5) * 1.0472 + id; vec3 Nd = normalize(N * .62 + (T * cos(an) + B * sin(an)) * .85 * (.35 + .65 * nah)); vec3 ld = mix(uGround, uSky, Nd.y * .5 + .5) + uKeyC * max(dot(Nd, uKey), 0.) + feuerlicht(W, Nd) * 1.3, R = reflect(-V, Nd), t2 = mix(ton, uAder2, id * .5); float sp = pow(max(dot(R, uKey), 0.), 18.), ka = smoothstep(.0, .25, q);
    vec3 kr = (t2 * .20 + .035) * (.35 + .85 * id) * ld * (1.25 - .55 * ka) + (uKeyC * .8 + la) * sp * .9 + t2 * (.05 + .85 * w * (.35 + id)) * (1. - .4 * ka) + mix(t2, vec3(1.), .4) * pow(1. - max(dot(Nd, V), 0.), 4.) * .10; col = mix(col, kr, dr); }
  // Nasser Boden spiegelt die Lichter
  float nass = (1. - vA.z) * smoothstep(.86, .97, N.y) * smoothstep(.44, .52, m.g * .6 + n.r * .4) * (1. - dr); if (nass > .01) { vec3 Nw = normalize(N + vec3(m.r - .5, 0., m.b - .5) * .05), R = reflect(-V, Nw); R.y = abs(R.y); col = mix(col, col * .45 + (saeulen(W, R) * 1.6 + ton * (.10 + .5 * w)) * (.10 + .90 * pow(1. - max(dot(Nw, V), 0.), 3.)), nass * .8); }
  { vec2 z = floor(k * 9.); float h = hash(z); col += mix(ton, vec3(1.), .5) * step(.990, h) * step(.55, fract(h * 731. + dot(V, vec3(17., 9., 23.)) * 1.2 + uTime * .1)) * (.5 + 2.4 * w) * smoothstep(60., 8., D); }
  // Abgrund: erst dunkel, ganz unten glimmt es
  float ti = smoothstep(-3., -30., vA.y); col *= 1. - .62 * ti; col += ton * (smoothstep(-24., -62., vA.y) * (.10 + .22 * m.g) + exp(-r1 * r1 * .6) * ti * .16);
  gl_FragColor = vec4(fog(col, vP), 1.);
}`;

// Kristall: außen scharfe Kanten, innen Wolken und Licht. tint = Farbe, Leuchtkraft · uv = quer auf der Fläche, Höhe 0…1
const KRISTALL_V = /* glsl */`
attribute vec4 tint; varying vec3 vP, vN, vO; varying vec2 vUv; varying vec4 vT; void main() { mat4 m = modelMatrix;
#ifdef USE_INSTANCING
  m = m * instanceMatrix;
#endif
  vec4 w = m * vec4(position, 1.); vP = w.xyz - cameraPosition; mat3 q = mat3(m); vN = q * (normal / vec3(dot(q[0], q[0]), dot(q[1], q[1]), dot(q[2], q[2]))); vO = position; vUv = uv; vT = tint; gl_Position = projectionMatrix * viewMatrix * w; }`;
const KRISTALL = /* glsl */`
precision highp float; varying vec3 vP, vN, vO; varying vec2 vUv; varying vec4 vT;
${COMMON}
${HIMMEL}
${SPIEGEL}
${FEUER_L}
${WELLE}
void main() {
  vec3 N = normalize(vN), V = normalize(-vP), W = vP + cameraPosition, ton = vT.rgb; if (dot(N, V) < 0.) N = -N; float D = length(vP), nv = max(dot(N, V), 0.), w = welle(vP); vec3 Ri = refract(-V, N, .68), la = feuerlicht(W, N), licht = mix(uGround, uSky, N.y * .5 + .5) + uKeyC * max(dot(N, uKey), 0.);
  vec2 q = mat2(.79, .61, -.61, .79) * vec2(W.x * .8 + W.z * .6, W.y * .8) * .050 + Ri.xy * .42; float i1 = texture2D(uNoise, q).r, i2 = texture2D(uNoise, q * vec2(3.1, 1.2) + Ri.z * .3).g, kern = smoothstep(.34, .72, i1 * .6 + i2 * .4), fahne = smoothstep(.56, .60, texture2D(uNoise, q * vec2(.9, 1.3) + Ri.x * .2 + 3.).b) * .8;
  float tiefe = pow(nv, 1.6); vec3 satt = ton * ton * 1.15 + ton * .10; vec3 col = mix(satt, ton, kern) * (.05 + .30 * kern) * (licht * 1.1 + la * .8) + mix(satt, ton, kern * .7 + vUv.y * .3) * vT.a * (.20 + 1.0 * kern * tiefe + .30 * fahne + 1.7 * w * (.3 + kern)) * mix(.34, 1.8, vUv.y * vUv.y) + mix(ton, vec3(1.), .4) * vT.a * smoothstep(.55, 1., vUv.y) * (.34 + .5 * w);
  vec3 R = reflect(-V, N), Rh = R; Rh.y = abs(Rh.y); float F = .06 + .94 * pow(1. - nv, 5.); col += (luft(Rh) * .7 + saeulen(W, Rh) * .8 + mix(ton, vec3(1.), .5) * .25) * F + (uKeyC + la * .5) * pow(max(dot(R, uKey), 0.), 36.) * 1.6;
  float k = min(vUv.x, 1. - vUv.x), br = .045 + D * .0010; col += mix(ton, vec3(1.), .45) * smoothstep(br, br * .3, k) * (.16 + .5 * w + .25 * la) / (1. + D * .016); col += mix(ton, vec3(1.), .3) * pow(1. - nv, 2.6) * .16;
  gl_FragColor = vec4(fog(col, vP), 1.);
}`;

// Spiegelsee: Unter der Oberfläche steht die ganze Höhle noch einmal kopfüber. Hier kommen nur Tiefe, Kräusel und Lichtringe dazu
const SEE_V = /* glsl */`varying vec3 vP, vN; varying vec2 vUv; void main() { vP = position - cameraPosition; vN = normal; vUv = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
const SEE = /* glsl */`
precision highp float; varying vec3 vP, vN; varying vec2 vUv;
${COMMON}
${HIMMEL}
${SPIEGEL}
${WELLE}
void main() {
  vec3 V = normalize(-vP), W = vP + cameraPosition; float D = length(vP), fein = 1. / (1. + D * .02), t = uTime * .02; vec4 a = texture2D(uNoise, vUv * .021 + t), b = texture2D(uNoise, vUv * .083 - t * 1.7); vec3 N = normalize(vec3((a.r - .5) * .06 + (b.r - .5) * .09 * fein, 1., (a.g - .5) * .06 + (b.g - .5) * .09 * fein)), R = reflect(-V, N); R.y = abs(R.y); float F = pow(1. - max(dot(N, V), 0.), 4.), w = welle(vP);
  float li = smoothstep(.55, .60, a.b * .6 + b.b * .4) * smoothstep(.66, .60, a.b * .6 + b.b * .4); vec3 col = mix(uAder * .020, uFogA * .7, .5) + saeulen(W, R) * (.20 + F * .7) + uAder * (w * .16 + li * fein * (.05 + .5 * w)); gl_FragColor = vec4(fog(col, vP), mix(.30, .16, F) + .22 * smoothstep(140., 420., D)); }`;

// Fahrbahn. stil 0 Kristallglas mit Waben · 1 Bohlen und Schienen in der Mine · 2 blanker Kristall im Kaleidoskop
const BAHN_V = `attribute float stil; varying vec3 vP, vN; varying vec2 vUv; varying float vS; void main() { vP = position - cameraPosition; vN = normal; vUv = uv; vS = stil; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
const BAHN = /* glsl */`
precision highp float; varying vec3 vP, vN; varying vec2 vUv; varying float vS;
${COMMON}
${HASH}
${HIMMEL}
${SPIEGEL}
${FEUER_L}
${RISSE}
${WELLE}
float band(float x, float a, float b, float s) { return smoothstep(a - s, a + s, x) * smoothstep(b + s, b - s, x); }
vec4 wabe(vec2 p) { vec2 r = vec2(1., 1.7320508), h = r * .5, a = mod(p, r) - h, b = mod(p - h, r) - h, g = dot(a, a) < dot(b, b) ? a : b; vec2 q = abs(g); return vec4(max(dot(q, normalize(r)), q.x), p - g, 0.); }
void main() {
  vec3 N = normalize(vN), V = normalize(-vP), W = vP + cameraPosition; float d = length(vP), x = vUv.x, s = vUv.y, ax = abs(x), weit = smoothstep(30., 150., d), nah = 1. / (1. + d * .03), st = floor(vS + .5), w = welle(vP), gl = 1.; vec4 n = texture2D(uNoise, vUv * vec2(.11, .035)), m = texture2D(uNoise, vUv * vec2(.35, .30)); vec3 alb, Nr = N, plus = vec3(0.), ton = mix(uAder, uAder2, smoothstep(.35, .65, n.b));
  if (st < .5 || st > 1.5) { vec4 z = wabe(vec2(x, s) * .82); float rand = smoothstep(.5 - .05 - d * .0012, .5, z.x) * (1. - weit * .75), h = hash(floor(z.yz * 7.)); vec2 c = z.yz / .82; float hin = uHeroS - c.y, spur = smoothstep(-1.6, .6, hin) * exp(-max(hin, 0.) * .10); vec3 hr = uHero - vP; float fuss = exp(-dot(hr, hr) * .10);
    alb = mix(vec3(.008, .016, .040), vec3(.026, .044, .088), h * .6 + n.r * .5); float r1 = riss(vec2(x, s) + h * 3., .06, .016); alb += ton * .05 * exp(-r1 * r1); plus = ton * (rand * (.06 + .62 * w + .25 * spur) + (.008 + .075 * w * (.2 + h * h * 1.6) + spur * (.05 + .16 * h * h) + fuss * .45) * (1. - rand)) + ton * .015 * n.r; Nr = normalize(N + vec3(h - .5, 0., fract(h * 7.) - .5) * .055 * nah + vec3(m.r - .5, 0., m.b - .5) * .03); gl = 1.15; }
  else { float bo = s / 1.15, fu = smoothstep(.44, .49, abs(fract(bo) - .5)) * (1. - weit * .7), h = hash(vec2(floor(bo), 3.)), ma = texture2D(uNoise, vec2(x * .10 + h * 7., s * .55)).g; alb = mix(vec3(.105, .070, .045), vec3(.27, .185, .115), h * .5 + ma * .6) * (1. - .75 * fu); gl = .28; Nr = normalize(N + vec3((ma - .5) * .25, 0., (h - .5) * .10)); float sc = 0.; for (int i = -1; i <= 1; i++) { float q = abs(abs(x - float(i) * 2.3) - .62); sc = max(sc, smoothstep(.075 + d * .0007, .045, q)); } alb = mix(alb, vec3(.34, .35, .39), sc); gl = mix(gl, 1.2, sc); plus = ton * w * (.05 + .35 * sc); }
  vec3 licht = mix(uGround, uSky, N.y * .5 + .5) + uKeyC * max(dot(Nr, uKey), 0.), hd = uHero - vP; licht += uHeroC * max(dot(N, hd) * inversesqrt(dot(hd, hd)) * .8 + .2, 0.) / (1. + dot(hd, hd) * .22); vec3 la = feuerlicht(W, Nr), R = reflect(-V, Nr); float nv = max(dot(N, V), 0.), F = (.05 + .95 * pow(1. - nv, 5.)) * gl; vec3 Rh = R; Rh.y = abs(Rh.y); vec3 col = alb * (licht * 1.2 + la) + plus + (luft(Rh) * .8 + saeulen(W, R) * 1.2 + ton * .08) * F;
  if (ax < 3.449) { float wl = exp(-7. * fract(uBeat * .5 - (s - uHeroS) / 88.)), k = .02 + d * .0009, kante = band(ax, 3.24, 3.39, k), spur = band(ax, 1.12, 1.18, k) * step(.36, fract(s / 4.)), zz = fract((s - ax * .8) / 24.) * 24., pf = band(zz, .2, .75, .06 + d * .003) * step(ax, .62) + band(zz, 1.4, 1.95, .06 + d * .003) * step(ax, .62); col = mix(col, col * .35, clamp(kante + spur * .8, 0., 1.)); col += uAccent * (kante * (.80 + 2.2 * wl) + spur * (.46 + .55 * wl) + pf * (.07 + .45 * wl)) / (1. + d * .009); }
  gl_FragColor = vec4(fog(col, vP), 1.);
}`;

// Kaleidoskop: Muster aus Spiegelungen, das sich langsam verdreht. uv = Bogen 0…1, längs
const KALEI = /* glsl */`
precision highp float; varying vec3 vP, vN; varying vec2 vUv;
${COMMON}
${HASH}
${HIMMEL}
${WELLE}
vec3 pal(float t) { t = fract(t) * 5.; vec3 a = vec3(.05, .55, 1.25), b = vec3(.32, .16, 1.25), c = vec3(1.25, .16, .72), d = vec3(1.30, .52, .10), e = vec3(.06, .95, .85), q = mix(a, b, smoothstep(.2, .8, t)); q = mix(q, c, smoothstep(1.2, 1.8, t)); q = mix(q, d, smoothstep(2.2, 2.8, t)); q = mix(q, e, smoothstep(3.2, 3.8, t)); return mix(q, a, smoothstep(4.2, 4.8, t)); }
void main() {
  vec3 N = normalize(vN), V = normalize(-vP); if (dot(N, V) < 0.) N = -N; float D = length(vP), z = vUv.y, seg = floor(z / 26.), t = uTime * .16, w = welle(vP), nah = 1. / (1. + D * .016); vec2 p = vec2(abs(fract(vUv.x * 6.) - .5) * 2., abs(fract(z / 26.) - .5) * 2.) * vec2(1.25, 1.9); vec3 li = vec3(0.); float id = 0., fa = 1.;
  for (int i = 0; i < 5; i++) { float q = float(i), an = .62 + .34 * sin(t + seg * 1.3 + q * .7); p = abs(p) - vec2(.58, .44); p = mat2(cos(an), -sin(an), sin(an), cos(an)) * p * 1.24; float e = min(abs(p.x), abs(p.y)); id += step(0., p.x) * fa + step(0., p.y) * fa * .5; fa *= .56; li += pal(q * .10 + z * .0030 + t * .35) * exp(-e * mix(16., 34., nah)) * (.9 - q * .10); }
  float h = fract(id * 1.37 + seg * .31); vec3 ton = pal(h * .42 + z * .0030 - t * .2), Nf = normalize(N + (vec3(hash(vec2(id, 1.)), hash(vec2(id, 2.)), hash(vec2(id, 3.))) - .5) * .75); float gl = pow(max(dot(reflect(-V, Nf), normalize(uHero - vP + .001)), 0.), 7.), nk = exp(-pow(D * .0052, 1.5));
  vec3 hd = uHero - vP; vec3 col = ton * (.03 + .26 * h * h) * (1. + uHeroC * 2.4 / (1. + dot(hd, hd) * .05)) + ton * gl * .5 + li * (.17 + 1.15 * w) + ton * w * .40 * h; float ring = exp(-pow((fract(z / 26.) - .5) * 60., 2.)); col += mix(ton, vec3(1.), .4) * ring * (.25 + 1.2 * w); gl_FragColor = vec4(col * nk + mix(uFogB, uAder * .35, .6) * (1. - nk), 1.);
}`;

// Leuchtquallen und Schleier aus Licht: nur Rand und Adern leuchten. tint.a = Phase
const HAUT_V = /* glsl */`
attribute vec4 tint; varying vec3 vP, vN; varying vec2 vUv; varying vec4 vT; uniform float uTime; void main() { vec3 p = position; float z = sin(uTime * 1.9 + tint.a * 6.283), a = uv.y; p.xz *= 1. + z * .13 * (1. - a); p.y += z * .10 * (1. - a); if (a < 0.) { p.x += sin(uTime * 1.6 + p.y * .9 + tint.a * 9.) * .30 * -a; p.z += cos(uTime * 1.3 + p.y * .8 + tint.a * 5.) * .30 * -a; } mat4 m = modelMatrix;
#ifdef USE_INSTANCING
  m = m * instanceMatrix;
#endif
  vec4 w = m * vec4(p, 1.); vP = w.xyz - cameraPosition; vN = mat3(m) * normal; vUv = uv; vT = tint; gl_Position = projectionMatrix * viewMatrix * w; }`;
const HAUT = /* glsl */`
precision highp float; varying vec3 vP, vN; varying vec2 vUv; varying vec4 vT;
${COMMON}
${WELLE}
void main() { vec3 N = normalize(vN), V = normalize(-vP); float D = length(vP), r = 1. - abs(dot(N, V)), w = welle(vP), streif = smoothstep(.30, .0, abs(fract(vUv.x * 8.) - .5)) * .30; vec3 c = vT.rgb * (vUv.y < 0. ? .32 * (1. + vUv.y * .8) : .10 + .85 * r * r + streif * (.4 + vUv.y)) * (.75 + 1.8 * w); gl_FragColor = vec4(c * exp(-pow(D * uFogD, 1.5)) * smoothstep(2., 9., D), 1.); }`;

// Lavafall: zähe Glut läuft herunter, dazwischen dunkle Krusten. uv = quer 0…1, Höhe
const LAVA = /* glsl */`
precision highp float; varying vec3 vP, vN; varying vec2 vUv;
${COMMON}
${HIMMEL}
${WELLE}
void main() { float q = vUv.x, h = vUv.y; vec4 a = texture2D(uNoise, vec2(q * .16, h * .020 + uTime * .055)), b = texture2D(uNoise, vec2(q * .55 + a.r * .1, h * .060 + uTime * .13)); float glut = smoothstep(.30, .66, a.g * .55 + b.r * .45), rand = smoothstep(0., .22, q) * smoothstep(1., .78, q), k = smoothstep(.10, .30, rand * (.45 + b.b)); if (k < .02) discard; vec3 c = mix(vec3(.10, .016, .008), vec3(2.3, .52, .05), glut * rand) + vec3(2.2, 1.3, .3) * pow(glut * rand, 6.) + vec3(.9, .2, .02) * welle(vP) * .5; gl_FragColor = vec4(fog(c, vP), k); }`;

const doppelt = { side: THREE.DoubleSide };
export const W10 = {
  gemein, fels: mat(FELS_V, FELS, doppelt, gemein), kristall: mat(KRISTALL_V, KRISTALL, doppelt, gemein), see: mat(SEE_V, SEE, { transparent: true, depthWrite: false, side: THREE.DoubleSide }, gemein), bahn: mat(BAHN_V, BAHN, doppelt, gemein), kalei: mat(SEE_V, KALEI, doppelt, gemein), haut: mat(HAUT_V, HAUT, ADD, gemein), lava: mat(SEE_V, LAVA, { transparent: true, side: THREE.DoubleSide }, gemein)
};
