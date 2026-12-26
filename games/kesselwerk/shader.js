// ── Kesselwerk: Licht und Material ───────────────────────────────────────────
// Ein Shader für alles. Licht: Himmel, Sonne oder Mond, und die Lichtkarte. In der Lichtkarte steht für jede
// Stelle des Bodens, wie viel Lampen- und Ofenlicht dort ankommt und wie viel Staub liegt.

import * as THREE from '../../vendor/three/three.module.min.js';
import { X0, Z0, COLS, ROWS } from './sim.js';

export const MAP = { x: X0 - 6, z: Z0 - 6, w: COLS + 12, h: ROWS + 12, res: 3 };

export const uniforms = {
  uTime: { value: 0 }, uSunDir: { value: new THREE.Vector3(0.45, 0.75, 0.35).normalize() }, uSunCol: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uGround: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() },
  uFog: { value: new THREE.Color() }, uFogRange: { value: new THREE.Vector2(38, 150) }, uCenter: { value: new THREE.Vector3(12, 0, 14) }, uNight: { value: 0 }, uWet: { value: 0.5 }, uExposure: { value: 1 },
  uLight: { value: null }, uLightMap: { value: new THREE.Vector4(MAP.x, MAP.z, 1 / MAP.w, 1 / MAP.h) }, uLamp: { value: 1 }, uNoise: { value: null }, uBelt: { value: 0 },
  uShadow: { value: null }, uShadowMat: { value: new THREE.Matrix4() }, uShadowOn: { value: 0 }, uCity: { value: 0.3 }
};

export const VERT = /* glsl */`
attribute vec4 aCol, aMat, aAnim, aPiv;
attribute vec4 iPos, iData, iTint;
varying vec3 vW, vN, vL; varying vec4 vC, vM, vD, vT; varying float vS; varying vec3 vO, vP;
uniform float uTime;
const float TAU = 6.2831853;
vec3 turn(vec3 v, float ax, float a){ float c = cos(a), s = sin(a);
  if (ax < .5) return vec3(v.x, c*v.y - s*v.z, s*v.y + c*v.z);
  if (ax < 1.5) return vec3(c*v.x + s*v.z, v.y, -s*v.x + c*v.z);
  return vec3(c*v.x - s*v.y, s*v.x + c*v.y, v.z); }
void main(){
  vec3 p = position, n = normal;
  float lo = mod(aPiv.w, 8.), hi = floor(aPiv.w / 8.), lv = iData.y;
  float kind = floor(aAnim.x / 10. + .01), ax = aAnim.x - kind * 10., ph = iData.x * aAnim.y + aAnim.z;
  vec3 dir = ax < .5 ? vec3(1,0,0) : ax < 1.5 ? vec3(0,1,0) : vec3(0,0,1);
  if (kind > .5) {
    if (kind < 1.5) { float a = TAU * ph; p = aPiv.xyz + turn(p - aPiv.xyz, ax, a); n = turn(n, ax, a); }
    else if (kind < 2.5) p += dir * sin(TAU * ph) * aAnim.w;
    else if (kind < 3.5) { float f = fract(ph); p -= dir * aAnim.w * (f < .16 ? smoothstep(0., .16, f) : 1. - smoothstep(.24, .85, f)); }
    else if (kind < 4.5) { float a = sin(TAU * ph) * aAnim.w; p = aPiv.xyz + turn(p - aPiv.xyz, ax, a); n = turn(n, ax, a); }
    else if (kind < 5.5) { float a = TAU * ph; vec3 o = ax < .5 ? vec3(0, cos(a), sin(a)) : ax < 1.5 ? vec3(cos(a), 0, -sin(a)) : vec3(cos(a), sin(a), 0); p += o * aAnim.w; }
    else if (kind < 6.5) { float a = mix(aAnim.w, -aAnim.w, clamp(iData.w, 0., 1.)) + sin(uTime * 9. + iPos.x) * .03; p = aPiv.xyz + turn(p - aPiv.xyz, ax, a); n = turn(n, ax, a); }
    else if (kind < 7.5) p = aPiv.xyz + (p - aPiv.xyz) * smoothstep(aAnim.z, aAnim.z + max(.02, aAnim.y), iData.w);
    else if (kind < 9.5) p += dir * sin(uTime * TAU * aAnim.y + aAnim.z + iPos.x) * aAnim.w;
  }
  if (lv < lo - .5 || lv > hi + .5) p = vec3(0., -900., 0.);
  vL = p; vS = aAnim.y; vO = position; vP = normal;
  float c = cos(iPos.w), s = sin(iPos.w);
  bool cut = iTint.w > 1.5 && p.y > iTint.w - 1.98; if (cut) p.y = iTint.w - 2.; // Wände werden aufgeschnitten
  p = vec3(c*p.x + s*p.z, p.y, -s*p.x + c*p.z) + iPos.xyz;
  vN = vec3(c*n.x + s*n.z, n.y, -s*n.x + c*n.z);
  vW = p; vC = aCol; vM = aMat; vD = iData; vT = iTint; if (cut) { vC.rgb = vec3(.36, .27, .22); vM = vec4(0., .9, 0., 1.); }
  #ifdef LOCAL
    vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; vN = mat3(modelMatrix) * vN;
  #endif
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`;

const COMMON = /* glsl */`
precision highp float;
uniform vec3 uSunDir, uSunCol, uSky, uGround, uHorizon, uFog, uCenter; uniform vec2 uFogRange; uniform vec4 uLightMap;
uniform float uTime, uNight, uWet, uExposure, uLamp, uBelt, uShadowOn, uCity; uniform sampler2D uLight, uNoise, uShadow; uniform mat4 uShadowMat;
varying vec3 vW, vN, vL; varying vec4 vC, vM, vD, vT; varying float vS;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
// Umgebung aus Himmel, Boden und hohen Hallenfenstern: gibt Messing seinen Glanz
vec3 envi(vec3 r, float ro){
  float w = .08 + ro * .55;
  vec3 c = mix(uGround, mix(uHorizon, uSky, smoothstep(0., .9, r.y)), smoothstep(-w, w, r.y));
  float win = smoothstep(.5 - ro * .4, .92, abs(r.x * r.z) * 2.) * smoothstep(-.05, .2, r.y) * smoothstep(1., .55, r.y);
  return c + (uSky * 1.6 + uSunCol * .5 + .05) * win * (1. - ro);
}
float shade(vec3 p, vec3 n){
  #ifdef SHADOWS
  if (uShadowOn < .5) return 1.;
  vec4 q = uShadowMat * vec4(p + n * .06, 1.); vec3 u = q.xyz / q.w * .5 + .5;
  if (u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) return 1.;
  float z = u.z - .0012, s = 0.; const float t = 1. / 2048.;
  s += step(z, texture2D(uShadow, u.xy + vec2(-.7, -.7) * t * 1.4).r); s += step(z, texture2D(uShadow, u.xy + vec2(.7, -.7) * t * 1.4).r);
  s += step(z, texture2D(uShadow, u.xy + vec2(-.7, .7) * t * 1.4).r); s += step(z, texture2D(uShadow, u.xy + vec2(.7, .7) * t * 1.4).r); s += step(z, texture2D(uShadow, u.xy).r);
  return s * .2;
  #else
  return 1.;
  #endif
}
vec3 finish(vec3 c, vec3 p){
  float d = length(p.xz - uCenter.xz), f = smoothstep(uFogRange.x, uFogRange.y, d + max(0., 6. - p.y) * .6);
  c = mix(c, uFog, f * .96);
  #ifdef HDR
    return c;
  #else
    c *= uExposure; c = clamp((c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14), 0., 1.);
    return pow(c, vec3(1. / 2.2));
  #endif
}
// Der gemeinsame Kern. b: Farbe, me: Metall, ro: Rauheit, ao: Schatten in Ecken
vec3 lit(vec3 b, float me, float ro, float ao, vec3 N, vec3 glow){
  vec3 V = normalize(cameraPosition - vW);
  vec4 lm = texture2D(uLight, (vW.xz - uLightMap.xy) * uLightMap.zw);
  lm.rgb /= 1. + .62 * max(0., lm.r - .25);
  float nz = texture2D(uNoise, vW.xz * .23 + vW.y * vec2(.19, .31)).r;
  float dust = lm.a;
  b *= .8 + .4 * nz; ro = clamp(ro + (nz - .5) * .35, .06, 1.);
  float d = dust * clamp(.35 + .65 * N.y + (nz - .45) * 1.6, 0., 1.) * .85 + dust * .25;
  float g = dot(b, vec3(.3, .5, .2));
  b = mix(b, mix(vec3(g), vec3(.17, .155, .135), .72), d); ro = mix(ro, .95, d); me *= 1. - d * .85;
  vec3 warm = lm.rgb * uLamp * (.55 + .45 * clamp(N.y + .55, 0., 1.)) * exp(-max(0., vW.y - .4) * .28);
  float nl = dot(N, uSunDir), sh = nl > 0. ? shade(vW, N) : 1.;
  vec3 sun = uSunCol * max(0., nl * .85 + .15) * mix(.12, 1., sh);
  vec3 amb = mix(uGround, uSky, N.y * .5 + .5) * 1.05;
  vec3 R = reflect(-V, N), H = normalize(V + uSunDir);
  vec3 F = mix(vec3(.045), b, me); float fr = pow(1. - max(0., dot(N, V)), 4.);
  vec3 c = b * (1. - me * .72) * (amb * ao + sun * (.35 + .65 * ao) + warm * (.4 + .6 * ao));
  vec3 e = envi(R, ro) + warm * (.5 + .5 * R.y) * (1.4 - ro);
  c += e * (F + fr * .16 * (1. - ro)) * mix(.4, 1., ao) * (1. + me * .55);
  float sp = pow(max(0., dot(N, H)), mix(140., 6., ro)) * mix(2.6, .1, ro);
  c += uSunCol * sp * mix(vec3(.25), F * 1.6, me) * sh;
  return c + glow;
}`;

export const FRAG = COMMON + /* glsl */`
varying vec3 vO, vP;
void main(){
  vec3 b = vC.rgb * vC.rgb; float me = vM.x, ro = vM.y; int em = int(vM.z * 255. / 16. + .5);
  vec3 N = normalize(vN), glow = vec3(0.);
  float ao = vC.a;
  if (em > 0) {
    float fl = .82 + .18 * sin(uTime * 13. + vW.x * 7.) * sin(uTime * 7.3 + vW.z * 5.);
    if (em == 1) { glow = vec3(1., .33, .07) * (max(0., vD.z) * 3.6 * fl + .02); b *= .3; }
    else if (em == 2) { glow = b * vec3(1., .82, .55) * (.5 + 2.3 * uLamp) * (.94 + .06 * fl); }
    else if (em == 3) { float on = step(.62 - uCity * .5, hash(floor(vW.xz * 1.7) + floor(vW.y * 1.3))); glow = mix(vec3(.02, .035, .04), vec3(1., .6, .24) * 1.5, on * (.1 + .9 * uNight)); b *= .25; }
    else if (em == 4) glow = b * (.16 + .3 * uLamp * uNight);
    else if (em == 5) { vec3 s = vD.z < -.5 ? vec3(1., .12, .05) : vD.z > .001 ? vec3(.25, 1., .45) : vec3(1., .55, .1); glow = s * (vD.z < -.5 ? 1.2 + sin(uTime * 6.) : .9); b = s * .4; }
    else if (em == 6) glow = vec3(1., .36, .08) * max(0., vD.z) * 2.2 * fl;
    else if (em == 8) { glow = (uHorizon * vec3(.7, 1.05, 1.15) * 1.3 + vec3(.01, .03, .04)) * (.75 + .25 * hash(floor(vL.xy * 3.))); b *= .2; }
    else if (em == 9) { vec3 a = abs(N); vec2 q = vec2(a.x > a.z ? vW.z : vW.x, vW.y); if (a.y > .7) q = vW.xz; q *= vec2(3.4, 7.); float row = floor(q.y); q.x += mod(row, 2.) * .5; vec2 f = fract(q), id = vec2(floor(q.x), row);
      float fade = smoothstep(46., 16., distance(cameraPosition, vW)), m = max(smoothstep(.045, .015, min(f.x, 1. - f.x) * .5), smoothstep(.1, .04, min(f.y, 1. - f.y) * 1.)) * fade; b *= mix(1., .72 + .56 * hash(id), fade * .8); b = mix(b, vec3(.12, .105, .095), m * .8); ro = mix(ro, 1., m); }
    else if (em == 7) { // Gurt: Querrippen als Pfeil in Fahrtrichtung, abgewetzte Mitte, helle Naht an den Kanten
      float x = abs(vM.w - .5) * 2., s = fract((vS - uBelt) * 5. - x * .55), near = smoothstep(34., 12., distance(cameraPosition, vW));
      float rib = smoothstep(.04, .12, s) * smoothstep(.34, .24, s), seam = smoothstep(.8, .83, x) * smoothstep(.89, .86, x) * step(.35, fract((vS - uBelt) * 20.));
      b *= .74 + .16 * smoothstep(.75, .1, x); b *= 1. + near * (.75 * rib - .3 * smoothstep(.34, .42, s) * smoothstep(.56, .46, s)); b = mix(b, vec3(.42, .29, .13), seam * .7 * near); b *= mix(1., .55, smoothstep(.93, 1., x)); ro = mix(ro, .5, rib * .6);
    }
    else if (em == 11) { // Dachschindeln: versetzte Reihen, einzelne Platten verschieden stark angelaufen
      vec3 n = abs(vP); float k = vM.w > .5 ? 2.2 : 7.; vec2 q = vec2(n.x > n.z ? vO.z : vO.x, vO.y / max(.25, sqrt(1. - min(.94, vP.y * vP.y)))) * vec2(k * .75, k); float row = floor(q.y); q.x += mod(row, 2.) * .5; vec2 f = fract(q), id = vec2(floor(q.x), row);
      float near = smoothstep(k < 3. ? 90. : 44., k < 3. ? 30. : 14., distance(cameraPosition, vW)), h = hash(id), gap = max(smoothstep(.1, .02, min(f.x, 1. - f.x)), smoothstep(.2, .02, f.y));
      b *= mix(1., (.78 + .42 * h) * (1. + .22 * f.y), near); b = mix(b, b * vec3(1.25, .82, .6), step(.86, h) * .5 * near); b *= 1. - .62 * gap * near; N = normalize(N + vec3(0., -.35, 0.) * smoothstep(.75, 1., f.y) * near);
    }
    #if defined(FINE) || defined(THUMB) // entfällt in der Sparstufe
    else if (em == 10) { // Holz: Maserung entlang der langen Seite, breite Flächen aus Brettern
      int g = int(vM.w * 12.75 + .5); float pl = 0.; if (g > 3) { g -= 4; pl = 1.; }
      vec3 q = vO + vec3(3.1, 1.7, 5.3); vec2 u = g == 1 ? vec2(q.x, abs(vP.y) > .6 ? q.z : q.y) : g == 3 ? vec2(q.z, abs(vP.y) > .6 ? q.x : q.y) : vec2(q.y, abs(vP.x) > .6 ? q.z : q.x);
      float near = smoothstep(44., 14., distance(cameraPosition, vW)), row = floor(u.y * 4.5) * pl, e = fract(u.y * 4.5);
      float w = texture2D(uNoise, vec2(u.x * .22 + row * .37, u.y * 1.3 + row * .21)).r, f = texture2D(uNoise, vec2(u.x * .5 + row * .13, u.y * 5.5)).r;
      float ring = .5 + .5 * sin((u.y * 34. + w * 26.)); b *= mix(1., .62 + .5 * f + .3 * w + .12 * ring, near); b *= mix(1., .8 + .4 * hash(vec2(row, 3.)), pl);
      b *= 1. - pl * near * .6 * (1. - smoothstep(.03, .09, min(e, 1. - e))); ro = mix(ro, ro + (f - .5) * .3, near);
    }
    else if (em == 12) { // Markisenstoff: Gewebe und verwaschene Stellen
      float near = smoothstep(26., 8., distance(cameraPosition, vW)), w = sin(vO.x * 210.) * sin(vO.z * 210.), s = texture2D(uNoise, vO.xz * .35).r; b *= (.8 + .4 * s) * (1. + .13 * w * near); b *= 1. - .16 * smoothstep(.06, .0, abs(fract(vO.z * 1.9) - .5));
    }
    else if (em == 13) { // Stein: Körnung und helle Kanten
      vec2 q = abs(vP.y) > .6 ? vO.xz : abs(vP.x) > .6 ? vO.zy : vO.xy; float near = smoothstep(44., 14., distance(cameraPosition, vW)), s = texture2D(uNoise, q * .7 + vW.xz * .05).r, t = texture2D(uNoise, q * 3.1).r; b *= mix(1., .5 + .62 * s + .42 * t, near);
    }
    #endif
  }
  #if defined(FINE) || defined(THUMB)
  else if (me > .5) { // Metall: feine Schlieren und kleine Flecken, damit große Flächen nicht wie Plastik wirken
    float near = smoothstep(30., 8., distance(cameraPosition, vW)), s = texture2D(uNoise, vO.xy * vec2(.6, 2.3) + vO.z * vec2(1.1, .7)).r; b *= mix(1., .8 + .4 * s, near); ro = clamp(ro + (s - .5) * .34 * near, .06, 1.);
  }
  #endif
  // Vorschau beim Bauen und Auswahl: iTint.rgb mischt sich nach w hinein
  float tw = min(1., vT.w > 1.5 ? 0. : vT.w);
  vec3 c = lit(b, me, ro, ao, N, glow);
  if (tw > 0.) {
    float line = .5 + .5 * sin((vW.y * 9. - uTime * 5.)), rim = pow(1. - max(0., dot(N, normalize(cameraPosition - vW))), 2.);
    c = mix(c, vT.rgb * (.45 + .4 * rim + .16 * line + .5 * dot(c, vec3(.33))), tw);
  }
  gl_FragColor = vec4(finish(c, vW), 1.);
}`;

// Böden und Wände: gleiche Beleuchtung, Farbe aus einer gezeichneten Textur. Alpha der Textur ist Glätte
export const FRAG_TEX = COMMON + /* glsl */`
uniform sampler2D uTex; uniform vec4 uTexScale; uniform float uGloss;
void main(){
  vec3 N = normalize(vN);
  vec2 uv = abs(N.y) > .5 ? vW.xz : abs(N.x) > .5 ? vec2(vW.z, -vW.y) : vec2(vW.x, -vW.y);
  vec4 t = texture2D(uTex, uv * uTexScale.xy + uTexScale.zw);
  vec3 b = t.rgb * t.rgb * vC.rgb * vC.rgb * 1.6;
  float ro = clamp(1. - t.a * uGloss, .08, 1.), me = 0.;
  #ifdef STREET
    float pud = smoothstep(.5, .72, texture2D(uNoise, vW.xz * .045).r * .8 + texture2D(uNoise, vW.xz * .013).r * .4) * uWet;
    ro = mix(ro * .8, .06, pud); b *= 1. - .55 * pud;
    vec2 rp = fract(vW.xz * 1.3) - .5; float rr = fract(uTime * 1.1 + hash(floor(vW.xz * 1.3)));
    float ring = smoothstep(.05, 0., abs(length(rp) - rr * .45)) * (1. - rr) * pud * uWet; N = normalize(N + vec3(rp.x, 0., rp.y) * ring * 2.);
  #endif
  #ifdef WATER
    float w1 = texture2D(uNoise, vW.xz * .09 + uTime * vec2(.012, .007)).r - .5, w2 = texture2D(uNoise, vW.zx * .16 - uTime * vec2(.009, .015)).r - .5;
    N = normalize(vec3(w1 * .16, 1., w2 * .16)); b = vec3(.012, .045, .05); ro = .05;
  #endif
  vec3 c = lit(b, me, ro, vC.a, N, vec3(0.));
  #ifdef WATER
    vec3 rv = reflect(normalize(vW - cameraPosition), N); c = c * .4 + min(envi(rv, .02), vec3(.5)) * vec3(.42, .6, .66) * (.16 + .84 * pow(1. - max(0., rv.y), 3.)) + max(vec3(0.), min(texture2D(uLight, (vW.xz + N.xz * 5. + vec2(0., -1.5) - uLightMap.xy) * uLightMap.zw).rgb, vec3(1.)) - .2) * vec3(1., .72, .42) * uLamp * .075 * (.75 + .5 * sin(vW.z * 9. + N.x * 40.)) * smoothstep(48., 42., vW.z);
  #endif
  #ifdef STREET
    c += envi(reflect(normalize(vW - cameraPosition), N), .05) * pud * .35;
  #endif
  gl_FragColor = vec4(finish(c, vW), 1.);
}`;

const shared = new Map();
export function material(kind = 'solid', extra = {}, defines = {}) {
  const key = kind + JSON.stringify(defines) + (extra.uTex ? Math.random() : '');
  if (shared.has(key)) return shared.get(key);
  const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: kind === 'solid' ? FRAG : FRAG_TEX, uniforms: { ...uniforms, ...extra }, defines: { ...defines } });
  m.toneMapped = false;
  shared.set(key, m);
  return m;
}
export function setQuality({ shadows, hdr, fine = true }) {
  for (const m of shared.values()) {
    if (m.defines.THUMB) continue;
    if (shadows) m.defines.SHADOWS = 1; else delete m.defines.SHADOWS;
    if (fine) m.defines.FINE = 1; else delete m.defines.FINE;
    if (hdr) m.defines.HDR = 1; else delete m.defines.HDR;
    m.needsUpdate = true;
  }
}
export const depthMaterial = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: 'void main(){ gl_FragColor = vec4(1.); }', uniforms, side: THREE.DoubleSide });

// ── Instanzen: viele gleiche Modelle, ein Zeichenaufruf ──────────────────────
export class Batch {
  constructor(geometry, mat, cap = 32, { shadow = true } = {}) {
    this.geo = new THREE.InstancedBufferGeometry();
    this.geo.index = geometry.index;
    for (const k in geometry.attributes) this.geo.setAttribute(k, geometry.attributes[k]);
    this.tris = geometry.index.count / 3;
    this.n = 0;
    this.alloc(cap);
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false;
    if (shadow) this.mesh.layers.enable(1);
    this.mesh.visible = false;
  }
  alloc(cap) {
    const old = this.cap ? [this.p, this.d, this.t] : null;
    this.cap = cap;
    for (const [k, name] of [['p', 'iPos'], ['d', 'iData'], ['t', 'iTint']]) {
      this[k] = new Float32Array(cap * 4);
      const a = new THREE.InstancedBufferAttribute(this[k], 4);
      a.setUsage(THREE.DynamicDrawUsage);
      this.geo.setAttribute(name, a);
    }
    if (old) { this.p.set(old[0]); this.d.set(old[1]); this.t.set(old[2]); this.geo.dispose(); }
  }
  begin() { this.n = 0; }
  add(x, y, z, r, phase = 0, level = 1, heat = 0, prog = 0, tr = 0, tg = 0, tb = 0, tw = 0) {
    if (this.n >= this.cap) this.alloc(this.cap * 2);
    const i = this.n++ * 4, p = this.p, d = this.d, t = this.t;
    p[i] = x; p[i + 1] = y; p[i + 2] = z; p[i + 3] = r;
    d[i] = phase; d[i + 1] = level; d[i + 2] = heat; d[i + 3] = prog;
    t[i] = tr; t[i + 1] = tg; t[i + 2] = tb; t[i + 3] = tw;
  }
  end() {
    this.geo.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    if (!this.n) return;
    for (const k of ['iPos', 'iData', 'iTint']) { const a = this.geo.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; }
  }
}
// Unbewegte Instanzen merken und nur zeichnen, was die Kamera sieht
Batch.prototype.freeze = function (radius, height = 2) { this.all = { n: this.n, p: this.p.slice(0, this.n * 4), d: this.d.slice(0, this.n * 4), t: this.t.slice(0, this.n * 4) }; this.rad = radius; this.high = height; };
Batch.prototype.cull = function (sees) {
  const a = this.all; if (!a) return; let n = 0, moved = false; const ids = this.ids ||= new Int16Array(a.n).fill(-1);
  for (let i = 0; i < a.n; i++) if (sees(a.p[i * 4], this.high, a.p[i * 4 + 2], this.rad)) { if (ids[n] !== i) { ids[n] = i; moved = true; } n++; }
  if (!moved && n === this.n) return;
  for (let j = 0; j < n; j++) { const i = ids[j] * 4; for (let q = 0; q < 4; q++) { this.p[j * 4 + q] = a.p[i + q]; this.d[j * 4 + q] = a.d[i + q]; this.t[j * 4 + q] = a.t[i + q]; } }
  this.n = n; this.end();
};
// Ein einzelnes, unbewegtes Modell im gleichen Shader
export function single(geometry, mat, { shadow = true, x = 0, y = 0, z = 0, r = 0 } = {}) {
  const b = new Batch(geometry, mat, 1, { shadow });
  b.add(x, y, z, r, 0, 1, 0, 0); b.end();
  return b.mesh;
}
