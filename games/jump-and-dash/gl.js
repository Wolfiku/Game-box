// ── Shader, Texturen, Nachbearbeitung ─────────────────────────────────────────
// Ein einziges Material zeichnet fast alles. Lampenlicht ist schon in die Ecken der Modelle gerechnet (kit.js),
// darum kosten hundert Lampen in einer Halle auf dem Handy nichts.
import * as THREE from '../../vendor/three/three.module.min.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const C = () => ({ value: V3() });
// Gemeinsame Werte für alle Materialien. Die Hallen (look.js) blenden sie ineinander
export const U = {
  uTime: { value: 0 }, uBeat: { value: 0 }, uFogA: C(), uFogB: C(), uFogD: { value: .006 }, uSky: C(), uGround: C(),
  uKey: { value: V3(.3, .8, .5) }, uKeyC: C(), uEnvC: C(), uEnvR: { value: new THREE.Vector2(1, 0) }, uAccent: C(),
  uHero: { value: V3() }, uHeroC: C(), uHeroS: { value: 0 }, uSun: { value: V3(0, .2, -1) }, uSunC: C(), uRim: C(),
  uCeil: C(), uWall: C(), uBox: { value: new THREE.Vector4(20, -10, 24, 16) }, uTex: { value: null }, uEnv: { value: null }, uNoise: { value: null },
  uVel: { value: V3() }, uWake: { value: new THREE.Vector2(-1e9, 0) }, uFan: { value: new THREE.Vector4(0, 7, 14, 0) },
  uShadow: { value: null }, uShadowM: { value: new THREE.Matrix4() }, uNight: { value: 0 }, uZen: C(), // nur Weltkarte und Brücke
  uWolk: { value: 0 }, uGisch: { value: 1 }, uBlitz: { value: 0 }, uBlitzD: { value: V3(0, .3, -1) } // nur Brücke: Wolken, Seegang, Blitz
};

export const COMMON = /* glsl */`
uniform float uTime, uBeat, uFogD, uHeroS; uniform vec3 uFogA, uFogB, uSky, uGround, uKey, uKeyC, uEnvC, uAccent, uHero, uHeroC, uSun, uSunC, uRim;
vec3 fog(vec3 c, vec3 p) {
  float d = length(p), f = 1. - exp(-pow(d * uFogD, 1.5));
  vec3 fc = mix(uFogA, uFogB, smoothstep(20., 330., d));
  fc += uSunC * pow(max(dot(p / d, uSun), 0.), 6.);
  return mix(c, fc, f);
}`;
// Anfang: Die Lampen der ersten Halle springen Feld für Feld an. uWake.x ist die Front (Welt-z), davor ist es noch dunkel
export const WAKE = /* glsl */`
uniform vec2 uWake;
float wake(float z) { float q = floor(z / 16.) * 16. - uWake.x; return q < 0. ? uWake.y : 1. + 1.5 * exp(-q * .055); }`;

// Weltkarte: Die Sonne steht dort fest, darum wird ihr Schatten nur einmal gezeichnet und dann nur noch nachgeschlagen
const SCHATTEN = /* glsl */`
precision highp sampler2DShadow; uniform sampler2DShadow uShadow; uniform mat4 uShadowM;
float schatten(vec3 w) {
  vec3 q = (uShadowM * vec4(w, 1.)).xyz; if (q.x < .001 || q.x > .999 || q.y < .001 || q.y > .999) return 1.; vec2 p = .75 / vec2(2048., 1024.);
  return .25 * (texture(uShadow, q + vec3(p.x, p.y * .4, 0.)) + texture(uShadow, q + vec3(-p.x, -p.y * .4, 0.)) + texture(uShadow, q + vec3(-p.x * .4, p.y, 0.)) + texture(uShadow, q + vec3(p.x * .4, -p.y, 0.)));
}`;
const WERK_V = /* glsl */`
attribute vec4 tone, surf, lit;
#ifdef USE_INSTANCING
attribute vec4 tint;
#endif
varying vec3 vP, vN; varying vec2 vUv; varying vec4 vTone, vSurf, vLit;
void main() {
  mat4 m = modelMatrix;
  vTone = tone;
#ifdef USE_INSTANCING
  m = m * instanceMatrix; vTone *= tint;
#endif
  vec4 w = m * vec4(position, 1.);
  vP = w.xyz - cameraPosition; vN = mat3(m) * normal; vUv = uv; vSurf = surf; vLit = lit;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
// tone: Farbe + Leuchten · surf: Glanz, Textur, Taktpuls, Phase · lit: eingerechnetes Licht + Verschattung
const WERK_F = /* glsl */`
precision highp float; precision highp sampler2DArray;
uniform sampler2DArray uTex; uniform sampler2D uEnv; uniform vec2 uEnvR;
varying vec3 vP, vN; varying vec2 vUv; varying vec4 vTone, vSurf, vLit; uniform float uHot;
${COMMON}
${WAKE}
#ifdef KARTE
uniform float uNight;
${SCHATTEN}
#endif
void main() {
  vec3 N = normalize(vN), V = normalize(-vP);
  float layer = floor(vSurf.g * 15. + .5);
  vec4 d = texture(uTex, vec3(vUv, layer));
  vec3 q1 = dFdx(vP), q2 = dFdy(vP); vec2 s1 = dFdx(vUv), s2 = dFdy(vUv);
  vec3 T = q1 * s2.y - q2 * s1.y, B = q2 * s1.x - q1 * s2.x; float il = inversesqrt(max(dot(T, T), dot(B, B)) + 1e-12);
  if (layer > .5) N = normalize(N + (T * (d.b - .5) + B * (d.a - .5)) * il * 1.7);
  vec3 alb = vTone.rgb * vTone.rgb * (d.r * 1.6);
#ifdef KARTE
  if (abs(layer - 8.) < .5 && vSurf.a < .25) { vec2 c = floor(vUv * 8. + .01); alb *= .16 + step(.56, fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453)); } // nicht hinter jedem Fenster brennt Licht
#endif
  vec3 L = vLit.rgb * vLit.rgb * 5.; float on = 1.;
#ifndef FREI
  on = wake(vP.z + cameraPosition.z); L *= on;
#endif
#ifdef TITEL
  L *= uHot;
#endif
  float sun = max(dot(N, uKey), 0.);
#ifdef KARTE
  L *= uNight; if (sun > 0.) sun *= schatten(vP + cameraPosition + N * .22);
#endif
  vec3 amb = mix(uGround, uSky, N.y * .5 + .5) * vLit.a;
  vec3 dif = L + amb + uKeyC * sun * vLit.a;
  vec3 hd = uHero - vP; float h2 = dot(hd, hd);
  dif += uHeroC * max(dot(N, hd) * inversesqrt(h2) * .8 + .2, 0.) / (1. + h2 * .22);
  float gloss = clamp(vSurf.r * (.45 + d.g), 0., 1.), nv = max(dot(N, V), 0.);
  vec3 R = reflect(-V, N); R.xz = vec2(R.x * uEnvR.x - R.z * uEnvR.y, R.x * uEnvR.y + R.z * uEnvR.x);
  R /= abs(R.x) + abs(R.y) + abs(R.z);
  vec2 ou = R.y >= 0. ? R.xz : (1. - abs(R.zx)) * vec2(R.x >= 0. ? 1. : -1., R.z >= 0. ? 1. : -1.);
  float env = texture2D(uEnv, ou * .5 + .5, (1. - gloss) * 5.).r;
  float F = mix(.06, .5, gloss * gloss) + .6 * pow(1. - nv, 5.) * gloss;
  vec3 col = alb * dif * (1. - F * .5) + (uEnvC * env * 3.2 * min(on, 1.4) * (vLit.a * .75 + .25) + L * .12) * F * mix(vec3(1.), alb * 2.2 + .15, .55);
  col += uRim * pow(1. - nv, 3.) * (.25 + gloss) * vLit.a;
  float pulse = exp(-3.2 * fract(uBeat - vSurf.a)), e = vTone.a * mix(1., .18 + 1.9 * pulse, vSurf.b);
#ifdef TITEL
  e *= uHot;
#endif
#ifdef KARTE
  e *= .5 + .5 * uNight; 
#endif
  col += alb * e * e * 5.2 * on;
  gl_FragColor = vec4(fog(col, vP), 1.);
}`;

const ROAD_V = /* glsl */`
attribute vec3 hp, hn, hf, hu; attribute vec4 tone;
varying vec3 vP, vN, vHp, vHn, vHv; varying vec2 vUv; varying vec4 vTone;
void main() {
  vP = position - cameraPosition; vN = normal; vUv = uv; vTone = tone; vHp = hp; vHn = hn;
  vHv = vec3(dot(vP, cross(hf, hu)), dot(vP, hu), dot(vP, hf));
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
}`;
// Die Fahrbahn spiegelt die Lampen der Halle wirklich mit: der gespiegelte Blick wird mit Decke und Wänden geschnitten
const ROAD_F = /* glsl */`
precision highp float; precision highp sampler2DArray;
uniform sampler2DArray uTex; uniform vec3 uCeil, uWall, uZen; uniform vec4 uBox, uFan; uniform float uBlitz;
varying vec3 vP, vN, vHp, vHn, vHv; varying vec2 vUv; varying vec4 vTone;
${COMMON}
${WAKE}
float band(float x, float a, float b, float s) { return smoothstep(a - s, a + s, x) * smoothstep(b + s, b - s, x); }
void main() {
  vec3 N = normalize(vN), V = normalize(-vP); float x = vUv.x, s = vUv.y, ax = abs(x), dist = length(vP);
  vec4 d = texture(uTex, vec3(x * .435, s * .125, 7.));
  float top = vTone.a, nv = max(dot(N, V), 0.);
  vec3 alb = vTone.rgb * vTone.rgb * d.r * 1.6;
  vec3 dif = mix(uGround, uSky, N.y * .5 + .5) + uKeyC * max(dot(N, uKey), 0.);
  vec3 hd = uHero - vP; float h2 = dot(hd, hd); dif += uHeroC * 1.6 / (1. + h2 * .3);
  vec3 col = alb * dif; float on = wake(vP.z + cameraPosition.z);
#ifdef OFFEN
  // Unter freiem Himmel spiegelt die nasse Fahrbahn den Himmel
  vec3 rw = reflect(-V, normalize(N + vec3(d.b - .5, 0., d.a - .5) * .16)); col += (mix(uFogB, uZen, smoothstep(0., .5, rw.y)) * .75 + uSunC * pow(max(dot(rw, uSun), 0.), 40.) * 1.6 + vec3(.6, .75, 1.1) * uBlitz) * (.05 + .95 * pow(1. - nv, 4.)) * (.3 + d.g) * top;
#else
  // Spiegelung in Hallenkoordinaten
  vec3 n = normalize(vHn + vec3(d.b - .5, 0., d.a - .5) * .22), r = reflect(normalize(vHv), n);
  float ty = ((r.y > 0. ? uBox.z : uBox.y) - vHp.y) / r.y, tx = ((r.x > 0. ? uBox.x : -uBox.x) - vHp.x) / r.x;
  float blur = .5 + min(ty, tx) * .035 + (1. - d.g) * 1.5; vec3 refl = uFogA * .22;
  if (ty < tx) { vec3 p = vHp + r * ty; float z = fract(p.z / uBox.w) * uBox.w;
    if (r.y > 0.) refl += uCeil * band(z, uBox.w * .3, uBox.w * .7, blur) * (band(abs(p.x), 0., 1.6, blur) + band(abs(p.x), uBox.x * .45, uBox.x * .6, blur));
    else refl += uGround * .6;
  } else { vec3 p = vHp + r * tx; float z = fract(p.z / uBox.w + .25) * uBox.w; refl += uWall * band(z, uBox.w * .36, uBox.w * .64, blur) * smoothstep(uBox.y, uBox.y * .3, p.y); }
  refl *= on;
  if (uFan.w > 0. && r.z < 0.) { float k = (uFan.x - vHp.z) / r.z; vec2 p = vHp.xy + r.xy * k - vec2(0., uFan.y); float l = length(p); refl += vec3(2.3, 1.0, .36) * uFan.w * smoothstep(uFan.z + 3., 2., l) * (.55 + .45 * sin(atan(p.y, p.x) * 9. - uTime * 4.95)) * step(0., k); }
  float F = .1 + .9 * pow(1. - nv, 4.);
  col += refl * F * (.35 + d.g) * top + uSunC * (pow(max(dot(reflect(-V, normalize(N + vec3(d.b - .5, 0., d.a - .5) * .12)), uSun), 0.), 90.) * 1.1) * top;
#endif
  // Leuchtlinien: Kanten, Spurteiler, Pfeile, dazu eine Welle, die im Takt vorausläuft
  float w = .025 + dist * .0009, wave = exp(-7. * fract(uBeat * .5 - (s - uHeroS) / 88.));
  float edge = band(ax, 3.3, 3.42, w), lane = band(ax, 1.15 - .02, 1.15 + .02, w) * step(.32, fract(s / 4.));
  float zz = fract((s - abs(x) * .8) / 24.) * 24., arrow = band(zz, 0.2, .75, .06 + dist * .003) * step(ax, .62) + band(zz, 1.4, 1.95, .06 + dist * .003) * step(ax, .62);
  float tint = edge * (.75 + 2.2 * wave) + lane * (.4 + .6 * wave) + arrow * (.05 + .45 * wave);
  col += uAccent * tint * top * min(on, 2.) / (1. + dist * .012);
  gl_FragColor = vec4(fog(col, vP), 1.);
}`;

const GLOW_V = /* glsl */`
attribute vec4 tone;
#ifdef USE_INSTANCING
attribute vec4 tint;
#endif
varying vec4 vC; varying vec3 vP; uniform float uBeat;
void main() {
  mat4 m = modelMatrix; vC = vec4(tone.rgb * tone.rgb, tone.a);
#ifdef USE_INSTANCING
  m = m * instanceMatrix; vC *= tint;
#endif
  vec4 w = m * vec4(position, 1.); vP = w.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const GLOW_F = /* glsl */`
precision highp float; varying vec4 vC; varying vec3 vP; uniform float uFogD;
${WAKE}
#ifdef KARTE
uniform float uNight;
#endif
void main() { float d = length(vP), on = 1.;
#ifdef KARTE
  on = uNight;
#elif !defined(FREI)
  on = wake(vP.z + cameraPosition.z);
#endif
  gl_FragColor = vec4(vC.rgb * vC.a * vC.a * 2.4 * on * smoothstep(1., 9., d) * exp(-pow(d * uFogD, 1.5)), 1.); }`;

// Schriftzug, der sich in der dunklen Bahn spiegelt: gleiche Buchstaben, nach unten geklappt, nur dort sichtbar, wo wirklich Bahn ist
const MIRROR_V = `attribute vec4 tone; varying vec3 vP, vW; varying vec4 vTone; void main() { vec4 w = modelMatrix * vec4(position, 1.); w.y = -w.y; vW = w.xyz; vP = w.xyz - cameraPosition; vTone = tone; gl_Position = projectionMatrix * viewMatrix * w; }`;
const MIRROR_F = /* glsl */`
precision highp float; varying vec3 vP, vW; varying vec4 vTone; uniform float uHot; uniform sampler2D uNoise;
void main() {
  float k = -cameraPosition.y / vP.y; vec2 h = cameraPosition.xz + vP.xz * k; if (k < 0. || k > 1. || abs(h.x) > 3.3) discard;
  float n = texture2D(uNoise, h * vec2(.16, .05)).r, e = .12 + vTone.a;
  gl_FragColor = vec4(vTone.rgb * vTone.rgb * e * e * uHot * uHot * 1.5 * (.35 + n) * exp(vW.y * .2), 1.);
}`;

const LAVA_V = `varying vec3 vP; varying vec2 vUv; void main() { vUv = uv; vP = position - cameraPosition; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
const LAVA_F = /* glsl */`
precision highp float; uniform sampler2D uNoise; varying vec3 vP; varying vec2 vUv; ${COMMON}
void main() {
  vec2 p = vUv * .018; float t = uTime * .022;
  vec2 w = texture2D(uNoise, p * .7 + vec2(0., t)).rg - .5;
  float n = texture2D(uNoise, p + w * .35 + vec2(t * .4, t * 1.6)).r, m = texture2D(uNoise, p * 3.1 + w * .5 + vec2(-t, t * 2.2)).g;
  float k = smoothstep(.34, .72, n * .72 + m * .34);
  vec3 c = mix(vec3(2.5, .62, .05), vec3(.5, .05, .008), smoothstep(.12, .55, k)); c = mix(c, vec3(.02, .008, .008), smoothstep(.5, .95, k));
  c += vec3(3.2, 1.3, .2) * pow(1. - k, 9.);
  gl_FragColor = vec4(fog(c, vP), 1.);
}`;

const SKY_V = `varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }`;
const SKY_F = /* glsl */`
precision highp float; uniform sampler2D uNoise; uniform float uTime; uniform vec3 uSun; varying vec3 vD;
void main() {
  vec3 d = normalize(vD); float y = max(d.y, 0.), s = max(dot(d, uSun), 0.);
  vec3 c = mix(vec3(1.25, .40, .13), vec3(.62, .17, .20), smoothstep(0., .13, y)); c = mix(c, vec3(.20, .085, .24), smoothstep(.08, .32, y)); c = mix(c, vec3(.035, .045, .14), smoothstep(.26, .75, y));
  c = mix(c, vec3(.20, .13, .30), (1. - smoothstep(-.5, .75, dot(d.xz, uSun.xz))) * (1. - smoothstep(0., .4, y)) * .8);
  // Die Sonne steht groß und tief, unten schon im Dunst
  c += vec3(1.3, .42, .10) * pow(s, 9.) * .7 + vec3(1.6, .66, .2) * pow(s, 160.) + vec3(5.2, 2.3, .75) * smoothstep(.99835, .99865, s) * smoothstep(-.02, .10, d.y);
  vec2 p = d.xz / (d.y + .13) * .06; float t = uTime * .0012;
  float n = texture2D(uNoise, p + t).r * .65 + texture2D(uNoise, p * 2.7 - t * 1.7).g * .35, k = smoothstep(.5, .78, n) * smoothstep(.02, .2, d.y);
  c = mix(c, vec3(.62, .24, .26) + vec3(1.5, .5, .14) * pow(s, 3.), k * .7);
  gl_FragColor = vec4(c, 1.);
}`;

// Wolkenmeer und Rauch
const CLOUD_V = `varying vec3 vP; varying vec2 vUv; void main() { vec4 w = modelMatrix * vec4(position, 1.); vUv = uv; vP = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }`;
const CLOUD_F = /* glsl */`
precision highp float; uniform sampler2D uNoise; varying vec3 vP; varying vec2 vUv; ${COMMON}
void main() {
  vec2 p = vUv; float t = uTime * .002;
  float n = texture2D(uNoise, p * 1.3 + t).r * .6 + texture2D(uNoise, p * 3.7 - t * 1.4).g * .3 + texture2D(uNoise, p * 9. + t).b * .1;
  float a = smoothstep(.38, .62, n) * .92, l = texture2D(uNoise, p * 1.3 + t + uSun.xz * .02).r;
  vec3 c = mix(vec3(.15, .10, .24), vec3(1.15, .46, .26), smoothstep(-.06, .08, n - l + .02));
  gl_FragColor = vec4(fog(c, vP), a);
}`;
const SMOKE_V = /* glsl */`
attribute vec4 seed; attribute vec3 ip; varying vec2 vUv; varying float vA; varying vec3 vP; uniform float uTime;
void main() {
  float f = fract(uTime * .035 + seed.x), g = pow(f, .75); vec3 o = ip;
  o += vec3(cos(seed.y) * .16 + .85, 1., .3) * g * 95. * seed.w + vec3(sin(seed.y * 9. + f * 5.), 0., cos(seed.y * 7. + f * 4.)) * 6. * f;
  float r = mix(6., 38., g) * seed.w, a = seed.y + f * 1.2; vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * r;
  vec4 v = viewMatrix * vec4(o, 1.); v.xy += q; vUv = uv; vA = smoothstep(0., .08, f) * (1. - f) * .85; vP = o - cameraPosition;
  gl_Position = projectionMatrix * v;
}`;
const SMOKE_F = /* glsl */`
precision highp float; uniform sampler2D uNoise; varying vec2 vUv; varying float vA; varying vec3 vP; ${COMMON}
void main() {
  vec2 c = vUv * 2. - 1.; float n = texture2D(uNoise, vUv * .5 + vA).r, a = smoothstep(1., .15, length(c) + (n - .5) * .9) * vA;
  vec3 k = mix(vec3(.4, .38, .46), vec3(1.5, .95, .66), smoothstep(-.7, .9, c.y * .5 - c.x * .6 + n * .5));
  gl_FragColor = vec4(fog(k, vP), a);
}`;

// Funken und Staub: Rechtecke, die sich entlang der Flugrichtung strecken
const SPARK_V = /* glsl */`
attribute vec4 ip, iv, ic; varying vec2 vUv; varying vec4 vC; uniform vec3 uVel;
void main() {
  vec4 a = viewMatrix * vec4(ip.xyz, 1.), b = viewMatrix * vec4(ip.xyz - (iv.xyz - uVel * .35) * iv.w, 1.);
  vec2 d = b.xy - a.xy; float l = length(d); d = l > 1e-4 ? d / l : vec2(0., 1.);
  vec4 p = mix(a, b, position.y + .5); p.xy += vec2(-d.y, d.x) * position.x * ip.w + d * position.y * ip.w;
  vUv = uv; vC = ic; gl_Position = projectionMatrix * p;
}`;
const SPARK_F = `precision highp float; varying vec2 vUv; varying vec4 vC; void main() { vec2 c = min(abs(vUv * 2. - 1.), 1.); float a = (1. - c.x * c.x) * (1. - c.y * c.y * c.y); gl_FragColor = vec4(vC.rgb * vC.a * a * a, 1.); }`;
// Schwebeteilchen, die um die Kamera herum endlos wiederkehren
const MOTE_V = /* glsl */`
attribute vec4 seed; varying vec2 vUv; varying float vA; uniform vec3 uVel, uMoteDir; uniform float uTime, uSize;
void main() {
  const float B = 56.; vec3 o = seed.xyz * B + uMoteDir * uTime * (.6 + seed.w) - cameraPosition; o = (fract(o / B) - .5) * B;
  vec3 w = o + cameraPosition; vec4 a = viewMatrix * vec4(w, 1.), b = viewMatrix * vec4(w + (uVel - uMoteDir) * .02, 1.); // Regen fällt in Streifen
  vec2 d = b.xy - a.xy; float l = length(d); d = l > 1e-4 ? d / l : vec2(0., 1.); float r = (.02 + .05 * seed.w * seed.w) * uSize;
  vec4 p = mix(a, b, position.y + .5); p.xy += vec2(-d.y, d.x) * position.x * r + d * position.y * r;
  vA = smoothstep(28., 12., length(o)) * smoothstep(1.5, 5., length(o)) * (.4 + .6 * sin(uTime * 3. * seed.w + seed.x * 40.)); vUv = uv; gl_Position = projectionMatrix * p;
}`;
const MOTE_F = `precision highp float; varying vec2 vUv; varying float vA; uniform vec3 uMoteC; void main() { vec2 c = min(abs(vUv * 2. - 1.), 1.); float a = (1. - c.x * c.x) * (1. - c.y * c.y); gl_FragColor = vec4(uMoteC * a * max(vA, 0.), 1.); }`;
// Lichtspur hinter dem Roboter
const TRAIL_V = `attribute float a; varying float vA; varying float vX; varying vec3 vP; void main() { vA = a; vX = uv.x; vP = position - cameraPosition; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
const TRAIL_F = `precision highp float; varying float vA; varying float vX; varying vec3 vP; uniform vec3 uTrail; void main() { float x = min(abs(vX * 2. - 1.), 1.), k = (1. - x * x); gl_FragColor = vec4(uTrail * vA * (k * .22 + pow(k, 10.) * .7) * smoothstep(1., 6., length(vP)), 1.); }`;

// ── Weltkarte: Wasser, Fallwasser, Himmel, Tiefe ─────────────────────────────
const WASSER_V = `attribute float tief; varying float vT; varying vec3 vP; void main() { vT = tief; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }`;
const WASSER_F = /* glsl */`
precision highp float; uniform sampler2D uNoise; uniform vec3 uZen; uniform float uNight; varying vec3 vP; varying float vT;
${COMMON}
${SCHATTEN}
void main() {
  vec3 w = vP + cameraPosition, V = normalize(-vP); float t = uTime * .012, dist = length(vP);
  vec2 a = texture2D(uNoise, w.xz * .021 + vec2(t, t * .6)).rg, b = texture2D(uNoise, w.xz * .057 + vec2(-t * 1.3, t)).gb;
  vec3 N = normalize(vec3((a.x + b.x - 1.) * .24, 1., (a.y + b.y - 1.) * .24)); float sh = schatten(w + vec3(0., .1, 0.));
  float shal = exp(-max(vT, 0.) * .85), F = .05 + .75 * pow(1. - max(dot(N, V), 0.), 4.);
  vec3 body = mix(vec3(.012, .085, .13), vec3(.09, .42, .40), shal) * (uSky * 1.1 + uKeyC * .55 * (sh * .7 + .3));
  vec3 R = reflect(-V, N), refl = mix(uFogB, uZen, smoothstep(0., .55, R.y));
  vec3 col = mix(body, refl, F) + uKeyC * pow(max(dot(normalize(R + vec3(0., 0., .0)), normalize(vec3(uKey.x, uKey.y * .8, -abs(uKey.z)))), 0.), 60.) * .8 * sh;
  // Schaumkante: zwei Linien laufen auf den Strand zu
  float n = a.x * .5 + b.y * .5, wave = fract(vT * .9 + uTime * .16 + n * .8), foam = smoothstep(.86, .97, wave) * smoothstep(1.5, .1, vT) + smoothstep(.24, .05, vT + (n - .5) * .3);
  col = mix(col, (uSky + uKeyC * .5 * sh) * .95, clamp(foam, 0., 1.) * .75 * step(-.4, vT));
  gl_FragColor = vec4(fog(col, vP), 1.);
}`;
const FALL_V = `varying vec3 vP; varying vec2 vUv; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FALL_F = /* glsl */`
precision highp float; uniform sampler2D uNoise; varying vec3 vP; varying vec2 vUv; ${COMMON}
void main() { float n = texture2D(uNoise, vec2(vUv.x * .5, vUv.y * .09 + uTime * .16)).r * .6 + texture2D(uNoise, vec2(vUv.x * 1.3, vUv.y * .16 + uTime * .27)).g * .4;
  vec3 c = mix(vec3(.25, .55, .62), vec3(1.05), smoothstep(.36, .62, n + vUv.y * .004)) * (uSky * 1.2 + uKeyC * .45); gl_FragColor = vec4(fog(c, vP), 1.); }`;
const HIMMEL_F = /* glsl */`
precision highp float; uniform sampler2D uNoise; uniform vec3 uFogB, uZen; uniform float uNight, uTime; varying vec3 vD;
void main() {
  vec3 d = normalize(vD); float y = max(d.y, 0.); vec3 c = mix(uFogB, uZen, smoothstep(0., .42, y));
  vec2 p = d.xz / (d.y + .2) * .09; float n = texture2D(uNoise, p + uTime * .0006).r * .6 + texture2D(uNoise, p * 2.6).g * .4; c = mix(c, uFogB * 1.25, smoothstep(.5, .75, n) * smoothstep(0., .12, d.y) * .55);
  vec2 g = d.xy / max(-d.z, .2) * 46., i = floor(g); float h = fract(sin(dot(i, vec2(12.9898, 78.233))) * 43758.5453); c += vec3(1., .95, .85) * smoothstep(.12, .0, length(fract(g) - .5)) * step(.93, h) * (.5 + .5 * sin(uTime * 2. + h * 400.)) * clamp(uNight * 1.6 - .8, 0., 1.) * step(.01, d.y);
  gl_FragColor = vec4(c, 1.);
}`;
// ── Brücke: Himmel mit Wolken, Bergen und Blitzen, offenes Meer, weiche Schatten ──
const STURM_F = /* glsl */`
precision highp float; uniform sampler2D uNoise; uniform vec3 uFogA, uFogB, uZen, uSun, uSunC, uBlitzD; uniform float uTime, uWolk, uBlitz; varying vec3 vD;
void main() {
  vec3 d = normalize(vD); float y = max(d.y, 0.), s = max(dot(d, uSun), 0.), frei = 1. - uWolk * .92;
  vec3 c = mix(uFogB, uZen, smoothstep(0., .46, y)); c += uSunC * (pow(s, 6.) + (pow(s, 90.) * 1.4 + 9. * smoothstep(.9989, .9993, s)) * frei);
  vec2 p = d.xz / (d.y + .16); float t = uTime * (.004 + .012 * uWolk);
  vec2 w = texture2D(uNoise, p * .05 + t * .5).gb - .5; float n = texture2D(uNoise, p * .085 + w * .12 + t).r * .62 + texture2D(uNoise, p * .27 + w * .2 - t * .6).g * .28 + texture2D(uNoise, p * .8 + t).b * .1;
  float l = texture2D(uNoise, p * .085 + w * .12 + t + uSun.xz * .03).r, k = smoothstep(.60 - .36 * uWolk, .84 - .30 * uWolk, n) * smoothstep(.0, .16, d.y);
  vec3 cc = mix(mix(uZen * .7, uFogB, .35), uFogB * 1.25 + uSunC * (.35 + pow(s, 4.)), smoothstep(-.12, .14, n - l + .02) * (1. - uWolk * .55)); c = mix(c, cc, k * .94);
  // Berge am Horizont
  float az = atan(d.x, -d.z) * .15915; for (int i = 0; i < 2; i++) { float q = float(i), h = pow(texture2D(uNoise, vec2(az * (3. + 2. * q), .21 + q * .4)).r, 1.6) * (.15 - .05 * q) + texture2D(uNoise, vec2(az * 17., .7 + q * .1)).g * .022 - .008; c = mix(c, mix(uFogB + uSunC * pow(s, 6.) * .7, uZen * .55, .34 + .22 * q), smoothstep(0., .0035, h - d.y)); }
  c += vec3(.55, .7, 1.15) * uBlitz * (.10 + 1.5 * k * pow(max(dot(d, uBlitzD), 0.), 7.));
  gl_FragColor = vec4(c, 1.);
}`;
const MEER_F = /* glsl */`
precision highp float; uniform sampler2D uNoise; uniform vec3 uZen; uniform float uGisch, uBlitz; varying vec3 vP; ${COMMON}
void main() {
  vec2 w = vP.xz + cameraPosition.xz; float t = uTime * .016 * (.6 + .4 * uGisch), dist = length(vP); vec3 V = -vP / dist;
  vec4 a = texture2D(uNoise, w * .0031 + vec2(t, t * .4)), b = texture2D(uNoise, w * .0113 + vec2(-t * 1.6, t * 1.1)), c = texture2D(uNoise, w * .043 + vec2(t * 3., -t * 2.2));
  float fein = 1. / (1. + dist * .0022); vec2 g = ((a.xy - .5) * .34 + (b.yz - .5) * .42 * fein + (c.xz - .5) * .40 * fein * fein) * (.55 + .45 * uGisch); vec3 N = normalize(vec3(g.x, 1., g.y));
  float F = .025 + .975 * pow(1. - max(dot(N, V), 0.), 5.); vec3 R = reflect(-V, N); R.y = abs(R.y);
  vec3 body = mix(vec3(.006, .045, .07), vec3(.03, .22, .235), smoothstep(.42, .72, a.x * .5 + b.x * .5)) * (uSky * 1.7 + uKeyC * .7), refl = mix(uFogB, uZen, smoothstep(0., .5, R.y)) + uSunC * pow(max(dot(R, uSun), 0.), 6.) * .7 + vec3(.5, .65, 1.) * uBlitz * .5;
  vec3 col = mix(body, refl, min(F, .82)) + uSunC * (pow(max(dot(R, uSun), 0.), 180.) * 9.);
  vec4 e = texture2D(uNoise, w * .017 + c.xz * .06 + vec2(t * 2., 0.)), q = texture2D(uNoise, w * vec2(.11, .07) - t * 2.); float foam = smoothstep(.58, .80, e.x * .5 + q.y * .34 + b.x * .28 + uGisch * .04 - .06) * (.35 + .65 * q.x) * fein * smoothstep(0., .5, uGisch); col = mix(col, (uSky * 1.5 + uKeyC * .8) * .9, foam * min(1., .35 + uGisch * .3));
  gl_FragColor = vec4(fog(col, vP), 1.);
}`;
// Staudamm: fließendes Wasser. uv = (quer, stromab) in Metern, schaum 0…1 je Ecke
const FLUT_V = /* glsl */`
attribute float schaum; varying vec3 vP, vN; varying vec2 vUv; varying float vS; uniform float uTime, uTempo, uHub; uniform sampler2D uNoise;
void main() {
  vec3 q = position; vUv = uv; vS = schaum;
#ifdef WELLE
  // Die Flutwelle brodelt: jede Ecke wandert mit einem Rauschen
  vec3 a = texture2D(uNoise, uv * .017 + vec2(uTime * .05, -uTime * .31)).rgb - .5, b = texture2D(uNoise, uv * .06 + vec2(-uTime * .11, -uTime * .57)).gbr - .5;
  q += normal * (a.x * 7.5 + b.x * 3.2) * (.25 + schaum) * uHub + vec3(b.y * 2.6, 0., a.z * 6.) * schaum * uHub;
#endif
  vec4 w = modelMatrix * vec4(q, 1.); vP = w.xyz - cameraPosition; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FLUT_F = /* glsl */`
precision highp float; uniform sampler2D uNoise; uniform vec3 uZen; uniform float uTempo; varying vec3 vP, vN; varying vec2 vUv; varying float vS; ${COMMON}
void main() {
  float t = uTime * uTempo, dist = length(vP); vec3 V = -vP / dist, N0 = normalize(vN); if (dot(N0, V) < 0.) N0 = -N0;
  vec3 a = texture2D(uNoise, vec2(vUv.x * .019, (vUv.y - t) * .0065)).rgb, b = texture2D(uNoise, vec2(vUv.x * .071 + a.g * .1, (vUv.y - t * 1.25) * .019)).rgb, c = texture2D(uNoise, vec2(vUv.x * .23 + b.r * .12, (vUv.y - t * 1.5) * .055)).rgb;
  float fein = 1. / (1. + dist * .004), v = a.r * .42 + b.g * .33 + mix(.5, c.b, fein) * .25, f = smoothstep(.66 - vS * .40, .80 - vS * .22, v);
  vec3 N = normalize(N0 + (vec3(b.g - .5, 0., b.b - .5) * .7 + vec3(c.r - .5, 0., c.g - .5) * .6 * fein) * (.25 + .75 * fein));
  vec3 licht = uSky * 1.25 + uKeyC * (max(dot(N, uKey), 0.) * .62 + .1); float F = .03 + .97 * pow(1. - max(dot(N, V), 0.), 5.); vec3 R = reflect(-V, N); R.y = abs(R.y);
  vec3 body = mix(vec3(.010, .075, .085), vec3(.045, .25, .235), smoothstep(.34, .68, v)) * licht * 1.5, refl = mix(uFogB, uZen, smoothstep(0., .5, R.y)) + uSunC * pow(max(dot(R, uSun), 0.), 30.) * 1.6;
  vec3 weiss = mix(vec3(.40, .60, .64), vec3(1.02, 1.05, 1.06), smoothstep(.30, .66, v + (c.r - .5) * .4)) * licht; vec3 hd = uHero - vP; weiss += uHeroC * .7 / (1. + dot(hd, hd) * .06);
  gl_FragColor = vec4(fog(mix(mix(body, refl, min(F, .34)), weiss, f), vP), 1.);
}`;
// Gischt: weiche, vom Himmel beleuchtete Wolken aus Tropfen. ip Ort + Größe, ia Deckkraft, Drehung, Zufall
const GISCHT_V = /* glsl */`
attribute vec4 ip; attribute vec3 ia; varying vec2 vUv; varying vec3 vP, vA;
void main() { float c = cos(ia.y), s = sin(ia.y); vec4 v = viewMatrix * vec4(ip.xyz, 1.); v.xy += mat2(c, s, -s, c) * position.xy * ip.w; vUv = uv; vA = ia; vP = ip.xyz - cameraPosition; gl_Position = projectionMatrix * v; }`;
const GISCHT_F = /* glsl */`
precision highp float; uniform sampler2D uNoise; varying vec2 vUv; varying vec3 vP, vA; ${COMMON}
void main() {
  vec2 c = vUv * 2. - 1.; vec2 q = vUv * .42 + vA.z * vec2(7.3, 3.1); float n = texture2D(uNoise, q).r * .6 + texture2D(uNoise, q * 3.1).g * .4, a = smoothstep(.95, .1, length(c) + (n - .5) * 1.5) * vA.x * smoothstep(3., 14., length(vP));
  if (a < .004) discard; gl_FragColor = vec4(fog((uSky * 1.15 + uKeyC * .5) * (.62 + .6 * n), vP), a);
}`;
const DUNKEL_F = `precision highp float; varying vec4 vC; varying vec3 vP; void main() { gl_FragColor = vec4(vec3(1. - vC.a * smoothstep(320., 120., length(vP))), 1.); }`;
const TIEFE_V = `void main() { mat4 m = modelMatrix;
#ifdef USE_INSTANCING
  m = m * instanceMatrix;
#endif
  gl_Position = projectionMatrix * viewMatrix * m * vec4(position, 1.); }`;

// Kein Bildpunkt darf überlaufen: An schmalen Dreiecken rechnen Grafikchips mit Werten außerhalb des Dreiecks. Ein einziges
// NaN oder Inf würde über das Leuchten das ganze Bild schwarz machen. Darum läuft jede Farbe durch rein()
const REIN = 'vec3 rein(vec3 c) { return vec3(c.r > 0. ? min(c.r, 60.) : 0., c.g > 0. ? min(c.g, 60.) : 0., c.b > 0. ? min(c.b, 60.) : 0.); }\n';
const sicher = f => f.replace('void main()', 'void bild()') + `\n${REIN}void main() { bild(); vec4 c = gl_FragColor; gl_FragColor = vec4(rein(c.rgb), c.a > 0. ? min(c.a, 1.) : 0.); }`;
export const mat = (vertexShader, fragment, extra = {}, uniforms = {}) => new THREE.ShaderMaterial({ vertexShader, fragmentShader: sicher(fragment), uniforms: { ...U, ...uniforms }, ...extra });
const ADD = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true, depthWrite: false, side: THREE.DoubleSide };
export const M = {
  werk: mat(WERK_V, WERK_F), road: mat(ROAD_V, ROAD_F, { side: THREE.DoubleSide }), glow: mat(GLOW_V, GLOW_F, ADD), lava: mat(LAVA_V, LAVA_F),
  sky: mat(SKY_V, SKY_F, { side: THREE.BackSide, depthWrite: false }), cloud: mat(CLOUD_V, CLOUD_F, { transparent: true, depthWrite: false, side: THREE.DoubleSide }),
  smoke: mat(SMOKE_V, SMOKE_F, { transparent: true, depthWrite: false }), spark: mat(SPARK_V, SPARK_F, ADD),
  mote: mat(MOTE_V, MOTE_F, ADD, { uMoteC: { value: V3(1, 1, 1) }, uMoteDir: { value: V3(0, .3, 0) }, uSize: { value: 1 } }),
  frei: mat(WERK_V, '#define FREI\n' + WERK_F), glowFrei: mat(GLOW_V, '#define FREI\n' + GLOW_F, ADD),
  titel: mat(WERK_V, '#define FREI\n#define TITEL\n' + WERK_F, {}, { uHot: { value: 1 } }), mirror: mat(MIRROR_V, MIRROR_F, { ...ADD, transparent: false, side: THREE.BackSide }, { uHot: { value: 1 } }),
  karte: mat(WERK_V, '#define FREI\n#define KARTE\n' + WERK_F), glowKarte: mat(GLOW_V, '#define KARTE\n' + GLOW_F, ADD), wasser: mat(WASSER_V, WASSER_F), fall: mat(FALL_V, FALL_F, { side: THREE.DoubleSide }),
  himmel: mat(SKY_V, HIMMEL_F, { side: THREE.BackSide, depthWrite: false }), tiefe: mat(TIEFE_V, 'void main() { gl_FragColor = vec4(1.); }', { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 3 }),
  strasse: mat(ROAD_V, '#define OFFEN\n' + ROAD_F, { side: THREE.DoubleSide }), sturm: mat(SKY_V, STURM_F, { side: THREE.BackSide, depthWrite: false }), meer: mat(FALL_V, MEER_F),
  dunkel: mat(GLOW_V, DUNKEL_F, { blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -200 }),
  flut: mat(FLUT_V, FLUT_F, { side: THREE.DoubleSide }, { uTempo: { value: 20 } }), sturz: mat(FLUT_V, FLUT_F, { side: THREE.DoubleSide }, { uTempo: { value: 74 } }), welle: mat('#define WELLE\n' + FLUT_V, FLUT_F, { side: THREE.DoubleSide }, { uTempo: { value: 34 }, uHub: { value: 1 } }), zunge: mat('#define WELLE\n' + FLUT_V, FLUT_F, { side: THREE.DoubleSide }, { uTempo: { value: 62 }, uHub: { value: .2 } }),
  gischt: mat(GISCHT_V, GISCHT_F, { transparent: true, depthWrite: false }),
  trail: mat(TRAIL_V, TRAIL_F, ADD, { uTrail: { value: V3(1, 1, 1) } })
};

// ── Texturen: alles hier gezeichnet, keine Bilddateien ────────────────────────
export const TEX = { glatt: 0, blech: 1, beton: 2, riffel: 3, welle: 4, warn: 5, kiste: 6, bahn: 7, fenster: 8, technik: 9, fels: 10, ziegel: 11 };
const SIZE = 256;
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export { rng };

function noiseField(n, cells, r) { // kachelbares Rauschen
  const g = Array.from({ length: cells * cells }, r), o = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n * cells, v = y / n * cells, i = u | 0, j = v | 0, a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), at = (p, q) => g[(q % cells) * cells + p % cells];
    o[y * n + x] = (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t;
  }
  return o;
}
function fbm(n, cells, oct, r) { const o = new Float32Array(n * n); let a = .5, tot = 0; for (let k = 0; k < oct; k++) { const f = noiseField(n, cells << k, r); for (let i = 0; i < o.length; i++) o[i] += f[i] * a; tot += a; a /= 2; } return o.map(v => v / tot); }

export function makeTextures(renderer) {
  const r = rng(7), data = new Uint8Array(SIZE * SIZE * 4 * 12);
  const canvas = () => { const c = document.createElement('canvas'); c.width = c.height = SIZE; const x = c.getContext('2d', { willReadFrequently: true }); return x; };
  const a = canvas(), h = canvas(); // Farbe/Glanz (rot = Helligkeit, grün = Glanz) und Höhe
  const grime = fbm(SIZE, 4, 5, r), fine = fbm(SIZE, 32, 2, r);
  const box = (c, x, y, w, k, v) => { c.fillStyle = v; c.fillRect(x, y, w, k); };
  const both = (x, y, w, k, col, hei) => { box(a, x, y, w, k, col); box(h, x, y, w, k, `rgb(${hei},${hei},${hei})`); };
  const dots = (pts, rad, hei) => { h.fillStyle = `rgb(${hei},${hei},${hei})`; for (const [x, y] of pts) { h.beginPath(); h.arc(x, y, rad, 0, 7); h.fill(); } };
  const draw = [
    () => {},
    () => { // Blech: unterschiedlich große Platten mit Fugen und Nieten
      const cut = (x, y, w, k, d) => {
        if (d && (w > 64 || k > 64)) { if (w >= k) { const m = w > 128 ? .5 : r() < .5 ? .5 : 1; if (m === 1) return plate(x, y, w, k); cut(x, y, w * m, k, d - 1); cut(x + w * m, y, w * (1 - m), k, d - 1); } else { cut(x, y, w, k / 2, d - 1); cut(x, y + k / 2, w, k / 2, d - 1); } } else plate(x, y, w, k);
      };
      const plate = (x, y, w, k) => { const v = 135 + r() * 40 | 0; both(x, y, w, k, `rgb(${v},${95 + r() * 90 | 0},0)`, 150); const e = (c, s) => { c.strokeStyle = s; c.lineWidth = 3; c.strokeRect(x, y, w, k); }; e(a, 'rgb(70,40,0)'); e(h, 'rgb(40,40,40)'); const p = []; for (let i = x + 10; i < x + w - 6; i += 22) p.push([i, y + 9], [i, y + k - 9]); dots(p, 2.6, 235); };
      cut(0, 0, 256, 256, 4);
    },
    () => { both(0, 0, 256, 256, 'rgb(150,60,0)', 150); for (const [x, y] of [[0, 0], [128, 0], [0, 128], [128, 128]]) { a.strokeStyle = 'rgb(105,40,0)'; h.strokeStyle = 'rgb(70,70,70)'; a.lineWidth = h.lineWidth = 2; a.strokeRect(x, y, 128, 128); h.strokeRect(x, y, 128, 128); dots([[x + 24, y + 24], [x + 104, y + 24], [x + 24, y + 104], [x + 104, y + 104]], 4, 60); } },
    () => { both(0, 0, 256, 256, 'rgb(140,120,0)', 100); h.strokeStyle = 'rgb(230,230,230)'; a.strokeStyle = 'rgb(175,210,0)'; h.lineWidth = a.lineWidth = 6; h.lineCap = a.lineCap = 'round'; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const s = (x + y) % 2 ? 1 : -1, u = x * 32 + 16, v = y * 32 + 16; for (const c of [a, h]) { c.beginPath(); c.moveTo(u - 8, v - 8 * s); c.lineTo(u + 8, v + 8 * s); c.stroke(); } } },
    () => { for (let x = 0; x < 256; x++) { const v = Math.sin(x / 256 * Math.PI * 16), k = 145 + v * 28 | 0; both(x, 0, 1, 256, `rgb(${k},110,0)`, 128 + v * 90 | 0); } both(0, 124, 256, 3, 'rgb(80,60,0)', 30); },
    () => { both(0, 0, 256, 256, 'rgb(160,120,0)', 140); a.fillStyle = 'rgb(14,60,0)'; for (let i = -4; i < 8; i++) { a.beginPath(); a.moveTo(i * 64, 0); a.lineTo(i * 64 + 32, 0); a.lineTo(i * 64 + 32 + 128, 256); a.lineTo(i * 64 + 128, 256); a.fill(); } },
    () => { both(0, 0, 256, 256, 'rgb(150,90,0)', 120); for (let x = 16; x < 240; x += 28) both(x, 20, 12, 216, 'rgb(170,110,0)', 200); for (const f of [[0, 0, 256, 16], [0, 240, 256, 16], [0, 0, 12, 256], [244, 0, 12, 256]]) both(...f, 'rgb(125,130,0)', 230); both(150, 60, 70, 46, 'rgb(200,60,0)', 205); both(158, 70, 44, 5, 'rgb(40,40,0)', 200); both(158, 82, 54, 5, 'rgb(40,40,0)', 200); },
    () => { both(0, 0, 256, 256, 'rgb(150,150,0)', 150); for (const y of [0, 128]) { both(0, y, 256, 4, 'rgb(50,20,0)', 40); both(0, y + 60, 256, 2, 'rgb(105,90,0)', 100); } for (const y of [14, 114, 142, 242]) dots([[20, y], [128, y], [236, y]], 3, 90); for (let i = 0; i < 26; i++) both(r() * 256, r() * 256, 2, 30 + r() * 60, 'rgb(165,120,0)', 150); },
    () => { both(0, 0, 256, 256, 'rgb(40,30,0)', 60); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const v = 120 + r() * 110 | 0; both(x * 32 + 3, y * 32 + 3, 26, 26, `rgb(${v},200,0)`, 130); } },
    () => { both(0, 0, 256, 256, 'rgb(130,100,0)', 110); for (let i = 0; i < 34; i++) { const w = 16 + (r() * 5 | 0) * 14, k = 12 + (r() * 4 | 0) * 14, x = (r() * 16 | 0) * 16, y = (r() * 16 | 0) * 16, v = 122 + r() * 26 | 0; both(x + 1, y + 1, w, k, `rgb(${v},${90 + r() * 80 | 0},0)`, 130 + r() * 110 | 0); if (r() < .35) for (let q = 4; q < k - 3; q += 6) both(x + 5, y + q, w - 9, 2, 'rgb(70,40,0)', 30); } for (let i = 0; i < 6; i++) { const y = r() * 256 | 0; both(0, y, 256, 5, 'rgb(165,190,0)', 245); } },
    () => { both(0, 0, 256, 256, 'rgb(150,30,0)', 128); },
    () => { both(0, 0, 256, 256, 'rgb(95,20,0)', 50); for (let y = 0; y < 16; y++) for (let x = -1; x < 8; x++) { const v = 125 + r() * 60 | 0; both(x * 32 + (y % 2 ? 16 : 0) + 1, y * 16 + 1, 30, 14, `rgb(${v},${30 + r() * 30 | 0},0)`, 170 + r() * 50 | 0); } }
  ];
  const rough = [.12, .3, .55, .25, .25, .35, .35, .14, .1, .3, 1, .5], bump = [.35, 3, 2.4, 3, 3.4, .8, 3, 1.4, 1, 3.4, 3, 3];
  draw.forEach((fn, k) => {
    a.fillStyle = 'rgb(160,128,0)'; a.fillRect(0, 0, SIZE, SIZE); h.fillStyle = '#808080'; h.fillRect(0, 0, SIZE, SIZE); fn();
    const pa = a.getImageData(0, 0, SIZE, SIZE).data, ph = h.getImageData(0, 0, SIZE, SIZE).data, H = new Float32Array(SIZE * SIZE), base = k * SIZE * SIZE * 4;
    for (let i = 0; i < H.length; i++) H[i] = ph[i * 4] / 255 + (fine[i] - .5) * .12 + (k === 10 ? grime[i] * 3.2 : 0);
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x, o = base + i * 4, g = 1 + (grime[i] - .5) * 2 * rough[k] + (fine[i] - .5) * .18;
      const dx = H[y * SIZE + (x + 1) % SIZE] - H[y * SIZE + (x + 255) % SIZE], dy = H[((y + 1) % SIZE) * SIZE + x] - H[((y + 255) % SIZE) * SIZE + x];
      data[o] = Math.max(0, Math.min(255, pa[i * 4] * g)); data[o + 1] = Math.max(0, Math.min(255, pa[i * 4 + 1] * (1.5 - grime[i])));
      data[o + 2] = Math.max(0, Math.min(255, 127.5 - dx * bump[k] * 60)); data[o + 3] = Math.max(0, Math.min(255, 127.5 - dy * bump[k] * 60));
    }
  });
  const t = new THREE.DataArrayTexture(data, SIZE, SIZE, 12);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true;
  U.uTex.value = t;

  // Umgebung für Spiegelungen: Lichtbänder an der Decke, helle Fenster, dunkler Horizont. Oktaeder-Abbildung
  const E = 128, e = new Uint8Array(E * E * 4), ss = (x, p, q) => { x = Math.min(1, Math.max(0, (x - p) / (q - p))); return x * x * (3 - 2 * x); };
  for (let y = 0; y < E; y++) for (let x = 0; x < E; x++) {
    let X = (x + .5) / E * 2 - 1, Z = (y + .5) / E * 2 - 1, Y = 1 - Math.abs(X) - Math.abs(Z);
    if (Y < 0) { const q = X; X = (1 - Math.abs(Z)) * Math.sign(X); Z = (1 - Math.abs(q)) * Math.sign(Z); }
    const l = Math.hypot(X, Y, Z); X /= l; Y /= l; Z /= l;
    let v = .1 + .16 * Math.max(0, Y);
    if (Y > .05) { const u = X / Y, w = Z / Y; v += .95 * ss(.34 - Math.abs(Math.abs(u) - .75), 0, .12) * ss(3.2 - Math.abs(w), 0, .4) * (.5 + .5 * ss(Math.abs(w % 1.1) - .1, 0, .1)); }
    v += .5 * ss(.2 - Math.abs(Y - .12), 0, .14) * ss(Math.abs(X), .45, .8) * (.45 + .55 * ss(Math.sin(Z * 14), -.2, .3));
    v *= Y < 0 ? .5 + .5 * Math.exp(Y * 7) : 1;
    const o = (y * E + x) * 4; e[o] = e[o + 1] = e[o + 2] = Math.min(255, v * 255); e[o + 3] = 255;
  }
  const env = new THREE.DataTexture(e, E, E); env.minFilter = THREE.LinearMipmapLinearFilter; env.magFilter = THREE.LinearFilter; env.generateMipmaps = true; env.needsUpdate = true; U.uEnv.value = env;

  const nd = new Uint8Array(SIZE * SIZE * 4), f = [fbm(SIZE, 4, 6, r), fbm(SIZE, 5, 6, r), fbm(SIZE, 8, 5, r)];
  for (let i = 0; i < SIZE * SIZE; i++) { for (let k = 0; k < 3; k++) nd[i * 4 + k] = Math.max(0, Math.min(255, ((f[k][i] - .5) * 1.7 + .5) * 255)); nd[i * 4 + 3] = 255; }
  const no = new THREE.DataTexture(nd, SIZE, SIZE); no.wrapS = no.wrapT = THREE.RepeatWrapping; no.minFilter = THREE.LinearMipmapLinearFilter; no.magFilter = THREE.LinearFilter; no.generateMipmaps = true; no.needsUpdate = true; U.uNoise.value = no;
}

// ── Nachbearbeitung: Leuchten, Tempo-Unschärfe, Farbstimmung ──────────────────
const QUAD_V = `varying vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;
const DOWN_F = /* glsl */`
precision highp float; varying vec2 vUv; uniform sampler2D tex; uniform vec2 px; uniform float first;
${REIN}vec3 s(vec2 o) { return min(rein(texture2D(tex, vUv + o * px).rgb), vec3(40.)); }
void main() {
  vec3 c = s(vec2(0.)) * 4. + s(vec2(-1., -1.)) + s(vec2(1., -1.)) + s(vec2(-1., 1.)) + s(vec2(1., 1.)); c /= 8.;
  if (first > .5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(1., 3.2, l); c /= 1. + l * .06; }
  gl_FragColor = vec4(c, 1.);
}`;
const UP_F = /* glsl */`
precision highp float; varying vec2 vUv; uniform sampler2D tex; uniform vec2 px; uniform float amt;
void main() {
  vec3 c = vec3(0.); c += texture2D(tex, vUv + vec2(-2., 0.) * px).rgb + texture2D(tex, vUv + vec2(2., 0.) * px).rgb + texture2D(tex, vUv + vec2(0., 2.) * px).rgb + texture2D(tex, vUv + vec2(0., -2.) * px).rgb;
  c += 2. * (texture2D(tex, vUv + vec2(-1., 1.) * px).rgb + texture2D(tex, vUv + vec2(1., 1.) * px).rgb + texture2D(tex, vUv + vec2(-1., -1.) * px).rgb + texture2D(tex, vUv + vec2(1., -1.) * px).rgb);
  gl_FragColor = vec4(c / 12. * amt, 1.);
}`;
const OUT_F = /* glsl */`
precision highp float; varying vec2 vUv; uniform sampler2D tex, glow; uniform vec2 mid; uniform float speed, bloom, flash, dark, glitch, t, asp, wipe, tilt; uniform vec3 tint;
${REIN}vec3 aces(vec3 x) { x = rein(x) * .72; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 uv = vUv;
  if (glitch > .001) { float b = floor(uv.y * 26.), k = hash(vec2(b, floor(t * 24.))); uv.x += (k - .5) * .34 * glitch * step(.45, k); uv.y += (hash(vec2(floor(t * 20.), 3.)) - .5) * .05 * glitch; }
  vec2 d = uv - mid; float r = length(d * vec2(asp, 1.) / max(asp, 1.)), k = speed * smoothstep(.16, .75, r);
  vec3 c = vec3(0.);
#ifdef BLUR
  float j = hash(uv * 311. + t) * .8, tl = tilt * smoothstep(.2, .55, abs(uv.y - .56)); // Miniatur: oben und unten unscharf
  for (int i = 0; i < 6; i++) { float q = (float(i) + j) / 6.; float an = (float(i) + j) * 2.4; c += texture2D(tex, uv - d * q * k * .11 + vec2(cos(an) / asp, sin(an)) * tl * sqrt(q)).rgb * vec3(1.3 - q * .6, 1., .7 + q * .6); } // außen rot, innen blau
  c /= 6.;
#else
  c = texture2D(tex, uv).rgb;
#endif
  vec3 g = texture2D(glow, uv).rgb; c += g * bloom;
  c *= tint; c *= 1. - smoothstep(.35, 1.05, r) * .55;
  c = aces(c); c = pow(c, vec3(1. / 2.2));
  c = mix(c, c * c * (3. - 2. * c), .22);
  c += (hash(uv * 733. + fract(t)) - .5) * .022;
  c = mix(c, vec3(1., .96, .88), flash); c *= 1. - dark;
  if (glitch > .001) c = mix(c, vec3(c.r, c.g * .35, c.b * .3), glitch * .6);
  // Übergang: ein Rolltor fährt zu und wieder auf
  if (wipe > 0.) { float e = 1. - wipe * 1.02, y = vUv.y; if (y > e) { float s = fract((y - e) * 26.); c = mix(vec3(.05, .055, .06), vec3(.16, .17, .18), s * s); if (y < e + .035) c = fract((vUv.x * asp + y) * 9.) < .5 ? vec3(1., .72, .1) : vec3(.05); } }
  gl_FragColor = vec4(c, 1.);
}`;

export class Post {
  constructor(renderer) {
    this.r = renderer; this.scene = new THREE.Scene(); this.cam = new THREE.Camera();
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.scene.add(this.q);
    const m = (f, uniforms, extra) => new THREE.ShaderMaterial({ vertexShader: QUAD_V, fragmentShader: f, uniforms, depthTest: false, depthWrite: false, ...extra });
    this.down = m(DOWN_F, { tex: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.up = m(UP_F, { tex: { value: null }, px: { value: new THREE.Vector2() }, amt: { value: 1 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true });
    this.u = { tex: { value: null }, glow: { value: null }, mid: { value: new THREE.Vector2(.5, .5) }, speed: { value: 0 }, bloom: { value: .85 }, flash: { value: 0 }, dark: { value: 0 }, glitch: { value: 0 }, wipe: { value: 0 }, tilt: { value: 0 }, t: { value: 0 }, asp: { value: 1 }, tint: { value: V3(1, 1, 1) } };
    this.out = m(OUT_F, this.u, { defines: { BLUR: 1 } });
    this.mips = [];
  }
  size(w, h, samples) {
    this.rt?.dispose(); this.mips.forEach(m => m.dispose());
    if (this.ohne > 0) samples = 0; // Rückfall, falls ein Gerät nur Schwarz zeigt: erst ohne Kantenglättung, dann mit einfachen Farben
    const o = { type: this.ohne > 1 ? THREE.UnsignedByteType : THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.rt = new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, samples });
    this.mips = []; let a = w, b = h; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.mips.push(new THREE.WebGLRenderTarget(a, b, o)); }
    this.u.asp.value = w / h;
  }
  pass(mat, target) { this.q.material = mat; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  render(scene, camera) {
    const r = this.r; r.autoClear = false; r.setRenderTarget(this.rt); r.clear(); r.render(scene, camera);
    this.info = { calls: r.info.render.calls, tris: r.info.render.triangles };
    let src = this.rt;
    this.mips.forEach((m, i) => { const u = this.down.uniforms; u.tex.value = src.texture; u.px.value.set(.5 / m.width, .5 / m.height); u.first.value = i ? 0 : 1; this.pass(this.down, m); src = m; });
    for (let i = this.mips.length - 1; i > 0; i--) { const m = this.mips[i], u = this.up.uniforms; u.tex.value = m.texture; u.px.value.set(.5 / m.width, .5 / m.height); u.amt.value = .82; this.pass(this.up, this.mips[i - 1]); }
    this.u.tex.value = this.rt.texture; this.u.glow.value = this.mips[0].texture; this.pass(this.out, null);
  }
}
export { THREE, V3 };
