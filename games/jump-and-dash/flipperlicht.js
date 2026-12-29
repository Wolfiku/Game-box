// ── Licht des Flippertischs: Kasinohalle, Spielfeld, Lack und Chrom, Glasbahn, Lampen, Neonschilder, Punktanzeige ─
// Alles spiegelt dieselbe Kasinohalle (uHalle). Sie wird einmal auf eine Leinwand gemalt und ist zugleich Himmel und Spiegelbild.
import { THREE, mat, COMMON } from './gl.js';
import { HASH } from './stadtlicht.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI;
export const ADD = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true, depthWrite: false, side: THREE.DoubleSide };
// uF1…uF3 Farben der Runde · uFieber Neon-Fieber 0…1 · uWucht Lichtschlag bei Ereignissen · uBump Leuchtkreise der großen Bumper (x, z, Halbmesser, Kraft)
export const FL = {
  uHalle: { value: null }, uKunst: { value: null }, uSchild: { value: null }, uAnzeige: { value: null }, uWalzen: { value: null }, uF1: { value: V3(1, .1, .5) }, uF2: { value: V3(.1, .7, 1) }, uF3: { value: V3(1, .6, .1) }, uFieber: { value: 0 }, uWucht: { value: 0 }, uHell: { value: 1 }, uPx: { value: 400 },
  uBump: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 1, 0)) }, uBumpF: { value: Array.from({ length: 8 }, () => V3(1, 1, 1)) }, uWalze: { value: V3(0, 0, 0) }, uWahl: { value: V3(.6, .6, .6) }
};
const LICHT = /* glsl */`
uniform sampler2D uHalle; uniform vec3 uF1, uF2, uF3; uniform float uFieber, uWucht, uHell;
vec3 halle(vec3 d, float b) { return texture2D(uHalle, vec2(atan(d.x, -d.z) * .1591549 + .5, asin(clamp(d.y, -1., 1.)) * .3183099 + .5), b).rgb; }
vec3 regen(float h) { return .5 + .5 * cos(6.28318 * (h + vec3(0., .33, .67))); }
// Bei jedem Schlag läuft vom Roboter ein Ring aus Licht über den Tisch
float welle(vec3 p) { float d = length(p - uHero), f = fract(uBeat), r = 2. + f * 105., b = 3.5 + f * 12., q = (d - r) / b; return exp(-q * q) * (1. - f) + uWucht * exp(-d * .012); }
`;

// ── Himmel: die Halle, mit funkelnden Lampen und wandernden Lichtstrahlen ─────
const DOM_V = 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }';
const DOM_F = /* glsl */`
precision highp float; uniform float uTime, uBeat; uniform sampler2D uNoise; uniform vec3 uHero; varying vec3 vD;
uniform sampler2D uHalle; uniform vec3 uF1, uF2, uF3; uniform float uFieber, uWucht, uHell;
vec3 regen(float h) { return .5 + .5 * cos(6.28318 * (h + vec3(0., .33, .67))); }
void main() {
  vec3 d = normalize(vD); vec2 q = vec2(atan(d.x, -d.z) * .1591549 + .5, asin(d.y) * .3183099 + .5); vec3 c = textureGrad(uHalle, q, vec2(.0006, 0.), vec2(0., .0012)).rgb; float f = texture2D(uNoise, q * vec2(9., 5.) + uTime * .02).r;
  c = c * c * c * 1.15 * (.55 + .9 * f) * uHell; c = mix(c, c.g * 2.2 * regen(q.x * 3. + uTime * .3 + q.y), uFieber * .7);
  float y = d.y + .12; for (int i = 0; i < 5; i++) { float k = float(i), a = (k - 2.) * .42 + .30 * sin(uTime * (.35 + .07 * k) + k * 2.), x = d.x / max(-d.z, .12) - (k - 2.) * .34 - a * y * 1.6; c += (mod(k, 2.) < 1. ? uF1 : uF2) * exp(-x * x * (900. / (1. + y * 60.))) * smoothstep(0., .1, y) * smoothstep(1., .1, y) * smoothstep(.12, .4, -d.z) * (.055 + .16 * uWucht); }
  gl_FragColor = vec4(c, 1.);
}`;

// ── Spielfeld ─────────────────────────────────────────────────────────────────
// uKunst: rot große Formen, grün Sterne und Farben des Kartenspiels, blau Linien und Schrift, Deckkraft 0 = Loch
const FELD_V = 'varying vec3 vP; varying vec2 vUv; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz - cameraPosition; vUv = uv; gl_Position = projectionMatrix * viewMatrix * w; }';
const FELD_F = /* glsl */`
precision highp float; uniform sampler2D uKunst, uNoise; uniform vec4 uBump[8]; uniform vec3 uBumpF[8]; varying vec3 vP; varying vec2 vUv;
${COMMON}
${HASH}
${LICHT}
void main() {
  vec4 k = texture2D(uKunst, vUv); if (k.a < .5) discard; vec3 W = vP + cameraPosition; vec2 w = W.xz; float D = length(vP), nah = 1. / (1. + D * .012), sch = clamp(D * .0016, .06, .3); vec3 V = -vP / D;
  float a = smoothstep(.5 - sch, .5 + sch, k.r), b = smoothstep(.5 - sch, .5 + sch, k.g), l = smoothstep(.5 - sch, .5 + sch, k.b), zone = smoothstep(-560., 520., w.y);
  vec3 p1 = mix(uF1, uF2, zone), p2 = mix(uF3, uF1, zone), p3 = mix(uF2, uF3, zone);
  vec2 r = w / 3.2; float raster = smoothstep(.36, .30, length(fract(vec2(r.x + r.y, r.x - r.y) * .5) - .5) * (1. + .6 * k.r)) * nah;
  vec3 grund = mix(vec3(.030, .010, .070), vec3(.075, .016, .110), texture2D(uNoise, w * .002).r); vec3 alb = grund + p1 * .040 * raster; alb = mix(alb, p1 * p1 * .20 + p1 * .035 + .006, a); alb = mix(alb, p2 * .40 + .02, b); 
  float we = welle(vP), lauf = fract(length(w - vec2(0., -120.)) * .012 - uBeat * .5), glut = exp(-lauf * 5.);
  vec3 dif = uSky * 1.25 + uKeyC * max(uKey.y, 0.) * .5; vec3 hd = uHero - vP; dif += uHeroC * 1.4 / (1. + dot(hd, hd) * .10); vec3 bl = vec3(0.);
  for (int i = 0; i < 8; i++) { vec2 q = w - uBump[i].xy; float e = length(q) / uBump[i].z; bl += uBumpF[i] * uBump[i].w * (exp(-max(e - 1., 0.) * 2.2) * step(.9, e) + .8 * exp(-pow((e - 1.12) * 16., 2.))); }
  vec3 col = alb * (dif + bl * 2.2 + (p3 * .7 + .3) * min(we, 1.) * 1.3); col += bl * .06;
  col += l * (mix(p3, vec3(1.), .10) * (.12 + .46 * glut + .30 * min(we, 1.))); col += b * p2 * (.10 + .5 * glut);
  // Lichteinsätze: kleine Lampen unter dem Feld, in Reihen, die nacheinander aufleuchten
  vec2 z = w / 14., zi = floor(z), zf = (fract(z) - .5) * 14.; float h = hash(zi), an = step(.80, h), ld = length(zf) - 1.15; float pu = exp(-3. * fract(uBeat * .5 - h * 7. - zi.y * .125)); vec3 lf = h > .93 ? p1 : h > .865 ? p2 : p3; col = mix(col, lf * (.25 + 2.6 * pu), an * smoothstep(.12, -.12, ld) * (1. - a * .4)); col += lf * an * pu * .22 * exp(-max(ld, 0.) * .7);
  col = mix(col, regen(length(w) * .006 - uTime * .55) * (.25 + 1.1 * a + 1.3 * l + .8 * b) * (.55 + .6 * glut), uFieber * .72);
  float F = .05 + .75 * pow(1. - max(V.y, 0.), 4.); vec3 R = reflect(-V, normalize(vec3((texture2D(uNoise, w * .05).r - .5) * .03, 1., (texture2D(uNoise, w * .05).g - .5) * .03))); vec3 e = halle(R, 2.2); col += e * e * e * 1.7 * F * uHell;
  gl_FragColor = vec4(fog(col, vP), 1.);
}`;

// ── Lack, Chrom, Kunststoff ───────────────────────────────────────────────────
const GLANZ_V = /* glsl */`
attribute vec4 tone, surf, lit;
#ifdef USE_INSTANCING
attribute vec4 tint;
#endif
varying vec3 vP, vN; varying vec4 vTone, vSurf, vLit;
void main() {
  mat4 m = modelMatrix; vTone = tone;
#ifdef USE_INSTANCING
  m = m * instanceMatrix; vTone *= tint;
#endif
  vec4 w = m * vec4(position, 1.); vP = w.xyz - cameraPosition; vN = mat3(m) * normal; vSurf = surf; vLit = lit; gl_Position = projectionMatrix * viewMatrix * w;
}`;
const GLANZ_F = /* glsl */`
precision highp float; varying vec3 vP, vN; varying vec4 vTone, vSurf, vLit;
${COMMON}
${LICHT}
void main() {
  vec3 N = normalize(vN), V = normalize(-vP); float g = vSurf.r, nv = max(dot(N, V), 0.); vec3 alb = vTone.rgb * vTone.rgb;
  vec3 dif = (mix(uGround, uSky, N.y * .5 + .5) * 1.5 + uKeyC * max(dot(N, uKey), 0.) * 1.2) * vLit.a + vLit.rgb * vLit.rgb * 5.; vec3 hd = uHero - vP; float h2 = dot(hd, hd); dif += uHeroC * max(dot(N, hd) * inversesqrt(h2) * .8 + .2, 0.) / (1. + h2 * .22);
  float we = welle(vP); dif += mix(uF1, uF2, .5 + .5 * N.x) * we * .9;
  vec3 R = reflect(-V, N), e = halle(R, (1. - g) * 6.); e = e * e * e * 2.1 * uHell; float metall = smoothstep(.93, .97, g), F = mix(.04 + .10 * g * g, .82, metall) + (1. - .82 * metall) * .55 * pow(1. - nv, 4.) * g;
  vec3 col = alb * dif * (1. - .85 * metall) + e * F * mix(vec3(1.), alb * 1.6 + .10, metall) + uRim * pow(1. - nv, 3.) * (.2 + g) * vLit.a;
  float pu = exp(-3.2 * fract(uBeat - vSurf.a)), q = vTone.a * mix(1., .30 + 1.7 * pu, vSurf.b); vec3 le = mix(alb, regen(length(vP + cameraPosition) * .01 - uTime * .7) * max(alb.r, max(alb.g, alb.b)), uFieber * .6); col += le * q * q * 4.6;
  gl_FragColor = vec4(fog(col, vP), 1.);
}`;

// ── Glasbahn mit Leuchtkanten ─────────────────────────────────────────────────
// uv = quer, längs · farbe = Farbe des Wegs · art 0 Glas, 1 Leuchtrohr am Rand, 2 Seite
const BAHN_V = `attribute vec3 farbe; attribute float art; varying vec3 vP, vN, vF; varying vec2 vUv; varying float vA; void main() { vP = position - cameraPosition; vN = normal; vF = farbe; vA = art; vUv = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
const BAHN_F = /* glsl */`
precision highp float; uniform sampler2D uNoise; uniform vec3 uWahl; varying vec3 vP, vN, vF; varying vec2 vUv; varying float vA;
${COMMON}
${LICHT}
float band(float x, float a, float b, float s) { return smoothstep(a - s, a + s, x) * smoothstep(b + s, b - s, x); }
void main() {
  vec3 N = normalize(vN), V = normalize(-vP); if (dot(N, V) < 0.) N = -N; float D = length(vP), x = vUv.x, s = vUv.y, ax = abs(x), nv = max(dot(N, V), 0.), we = welle(vP), lauf = fract(uBeat - s / 21.); vec3 F0 = mix(vF, regen(s * .012 - uTime * .8), uFieber); vec3 col;
  if (vA > .5 && vA < 1.5) { col = F0 * (.75 + 2.2 * exp(-5. * lauf) + 1.4 * we) + .10; }
  else if (vA > 1.5 && vA < 2.5) { vec3 e = halle(reflect(-V, N), 3.); col = e * e * e * .8 * uHell + F0 * .10; }
  else {
    float w = .02 + D * .0011, nah = 1. / (1. + D * .01); vec4 n = texture2D(uNoise, vec2(x * .16, s * .045));
    col = (vec3(.016, .013, .034) + F0 * .020) * (uSky * 2.2 + .25 + uHeroC * 1.4 / (1. + dot(uHero - vP, uHero - vP) * .22)) * (.8 + .5 * n.r);
    float platte = band(fract(s / 7.) * 7., 0., .10, w * 1.5); col += F0 * platte * .16 * nah;
    float spur = band(ax, 1.11, 1.19, w); col += mix(F0, vec3(1.), .35) * spur * (.42 + 1.1 * we);
    // Pfeile laufen im Takt voraus, darunter Lämpchen in jeder Spur
    float weiche = clamp(vA - 3., 0., 1.), wahl = dot(uWahl, F0.r > max(F0.g, F0.b) ? vec3(1., 0., 0.) : F0.b > F0.g ? vec3(0., 1., 0.) : vec3(0., 0., 1.)); wahl *= wahl; float zz = fract((s + ax * .8) / 21.) * 21., pf = band(zz, 0., .8, .06 + D * .003) * step(ax, .66) + band(zz, 1.5, 2.3, .06 + D * .003) * step(ax, .66); col += F0 * pf * (1. - weiche) * (.10 + .9 * exp(-4. * fract(uBeat * .5 - s / 42.)));
    // Weiche: jede Spur in der Farbe ihres Wegs, große Pfeile laufen voraus, die gewählte Spur strahlt
    if (weiche > 0.) { float q = abs(x - floor(x / 2.3 + .5) * 2.3), z = fract((s + q * 1.25) / 9. - uBeat * .5) * 9., g = .05 + D * .006, pw = band(z, 0., 2.6, g) * smoothstep(.98 + w, .92, q) * (.35 + .65 * smoothstep(0., 2.6, z)); col += F0 * weiche * (.05 + .22 * wahl) * smoothstep(1.2, .2, q) + F0 * weiche * band(q, .98, 1.12, w) * (.3 + 1.6 * wahl) + mix(F0, vec3(1.), .08 + .10 * wahl) * weiche * pw * (.14 + .95 * wahl); }
    vec2 q = vec2(abs(ax - 2.3 * step(1.15, ax)), (fract(s / 3.5) - .5) * 3.5); float lp = smoothstep(.17 + w, .12, length(q)) * step(1.15, ax) * (1. - weiche); col += mix(F0, uF3, .5) * lp * (.14 + 1.5 * exp(-5. * fract(uBeat - floor(s / 3.5) / 6.)));
    col += F0 * band(ax, 3.18, 3.30, w) * (.6 + 1.2 * we) + F0 * smoothstep(2.4, 3.45, ax) * .055;
    vec3 R = reflect(-V, normalize(N + vec3(n.g - .5, 0., n.b - .5) * .05)), e = halle(R, 1.8); col += e * e * e * 2.0 * uHell * (.05 + .85 * pow(1. - nv, 4.)); vec3 hd = uHero - vP; col += vec3(1.9, .75, .2) * exp(-dot(hd, hd) * .30) * .30;
  }
  gl_FragColor = vec4(fog(col, vP), 1.);
}`;

// ── Unter dem Spielfeld: Platinen, Leiterbahnen mit Lichtpulsen, Sockel ───────
// MASSE: Maße des Tischs, damit die Decke dieselben Löcher hat wie das Spielfeld
export const MASSE = [-245, 245, 620, -700];
const KELLER_F = /* glsl */`
precision highp float; uniform sampler2D uNoise, uKunst; varying vec3 vP; varying vec2 vUv;
${COMMON}
${HASH}
${LICHT}
float leiter(vec2 p, out float weg) { vec2 i = floor(p), f = fract(p) - .5; float h = hash(i); weg = 0.; float d = 9.; if (h < .34) { d = abs(f.y); weg = f.x; } else if (h < .68) { d = abs(f.x); weg = f.y; } else { if (h > .84) f.x = -f.x; vec2 a = f - .5, b = f + .5; float la = length(a), lb = length(b); d = min(abs(la - .5), abs(lb - .5)); weg = f.x + f.y; } return d; }
void main() {
  vec3 W = vP + cameraPosition; float D = length(vP); vec2 w = vUv;
#ifdef DECKE
  if (texture2D(uKunst, vec2((w.x - (${MASSE[0]}.)) / ${MASSE[1] - MASSE[0]}., (w.y - (${MASSE[3]}.)) / ${MASSE[2] - MASSE[3]}.)).a < .5) discard;
#endif
 float nah = 1. / (1. + D * .012), t1, t2, we = welle(vP), sch = .02 + D * .0007; vec4 n = texture2D(uNoise, w * .004);
  vec3 gr = mix(vec3(.010, .040, .030), vec3(.040, .018, .070), smoothstep(.4, .6, n.r)), F0 = mix(vec3(.25, 1., .30), vec3(.55, .25, 1.), smoothstep(.42, .60, n.r)); vec3 col = gr * (uSky * 2. + .2) * (.7 + .6 * texture2D(uNoise, w * .06).g);
  float d1 = leiter(w / 7., t1), d2 = leiter(w / 2.6 + 40., t2), an = smoothstep(.40, .55, n.g); float l1 = smoothstep(.045 + sch, .03, d1), l2 = smoothstep(.06 + sch * 2., .03, d2) * an * nah;
  float pu = exp(-6. * fract(uBeat * .5 - (w.x + w.y) * .011 - n.b * 2.)); col += F0 * (l1 * (.10 + 1.5 * pu + 1.2 * we) + l2 * (.05 + .7 * pu));
  vec2 z = w / 21., zi = floor(z), zf = (fract(z) - .5) * 21.; float h = hash(zi + 7.), chip = step(.62, h), dx = max(abs(zf.x) - 3. - 3. * fract(h * 9.), abs(zf.y) - 2.4); vec3 ch = vec3(.012, .012, .016) * (1. + 2. * smoothstep(-.6, -.1, dx)); col = mix(col, ch, chip * smoothstep(.1, -.1, dx)); float bl = step(.5, fract(uBeat * .5 + h * 5.)); col += mix(vec3(1., .16, .1), F0, step(.8, fract(h * 31.))) * chip * smoothstep(.45, .3, length(zf - vec2(2., 1.2))) * (.3 + 2.4 * bl);
  gl_FragColor = vec4(fog(col * uHell, vP), 1.);
}`;
// ── Glasrohr vom Loch zurück zum Abschuss ─────────────────────────────────────
const ROHR_F = /* glsl */`
precision highp float; uniform sampler2D uNoise; varying vec3 vP; varying vec2 vUv;
${COMMON}
${LICHT}
void main() {
  float s = vUv.y, a = vUv.x, D = length(vP), r = fract(s / 13.), z = floor(s / 13.); vec3 F0 = mix(mix(uF1, uF2, .5 + .5 * sin(z * .55)), regen(z * .08 - uTime), uFieber);
  float ring = exp(-pow((r - .5) * 11., 2.)), spi = smoothstep(.42, .5, fract(a * 3. + s * .012 - uTime * .5)) * smoothstep(.58, .5, fract(a * 3. + s * .012 - uTime * .5)); vec3 col = vec3(.012, .004, .030) + F0 * (ring * (.8 + 3. * exp(-3. * fract(uBeat * 2. - z * .25))) + spi * 1.1 + .05) + mix(uF1, uF2, .5 + .5 * sin(s * .02)) * .16 * texture2D(uNoise, vec2(a * 2., s * .01 - uTime * .4)).r;
  gl_FragColor = vec4(fog(col, vP), 1.);
}`;
// ── Bilder: Neonschilder, Spielkarten, Beschriftung ───────────────────────────
// ton = Farbe und Stärke · puls = Taktanteil, Phase
const SCHILD_V = `attribute vec4 ton; attribute vec2 puls; varying vec2 vUv; varying vec3 vP; varying vec4 vT; varying vec2 vPu; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz - cameraPosition; vUv = uv; vT = ton; vPu = puls; gl_Position = projectionMatrix * viewMatrix * w; }`;
const SCHILD_F = /* glsl */`
precision highp float; uniform sampler2D uSchild; uniform vec3 uWahl; varying vec2 vUv; varying vec3 vP; varying vec4 vT; varying vec2 vPu;
${COMMON}
${LICHT}
void main() { vec4 t = texture2D(uSchild, vUv, -.6); if (t.a < .35) discard; float p = mix(1., .45 + 1.3 * exp(-3. * fract(uBeat - vPu.y)), min(vPu.x, 1.)); if (vPu.x > 1.5) p = .36 + .95 * (vPu.x < 2.5 ? uWahl.x : vPu.x < 3.5 ? uWahl.y : uWahl.z); vec3 c = t.rgb * t.rgb * vT.rgb * vT.a * p; c = mix(c, c.g * 1.6 * regen(vUv.x * 2. - uTime), uFieber * .4); gl_FragColor = vec4(fog(c, vP), 1.); }`;
// ── Punktanzeige aus einzelnen Leuchtpunkten ──────────────────────────────────
export const DMD = [192, 64];
const TAFEL_F = /* glsl */`
precision highp float; uniform sampler2D uAnzeige; varying vec3 vP; varying vec2 vUv;
${COMMON}
${LICHT}
void main() { vec2 n = vec2(${DMD[0]}., ${DMD[1]}.), q = vUv * n, i = floor(q), f = fract(q) - .5; float w = max(fwidth(q.x), fwidth(q.y)), l = textureLod(uAnzeige, (i + .5) / n, 0.).r, p = mix(smoothstep(.46, .30, length(f)), .52, smoothstep(.35, .9, w)); vec3 F0 = mix(vec3(1., .30, .04), regen(vUv.x + uTime * .5), uFieber); gl_FragColor = vec4(fog(vec3(.012, .005, .010) + F0 * p * (.035 + 2.6 * l) * (1. + uWucht), vP), 1.); }`;
// Walzen der Automaten: uv.x wählt Walze, uv.y läuft. phase.x = Versatz, phase.y 1 = große Walzen des Jackpots
const WALZE_V = `attribute vec2 phase; varying vec2 vUv, vPh; varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz - cameraPosition; vUv = uv; vPh = phase; gl_Position = projectionMatrix * viewMatrix * w; }`;
const WALZE_F = /* glsl */`
precision highp float; uniform sampler2D uWalzen; uniform vec3 uWalze; varying vec2 vUv, vPh; varying vec3 vP;
${COMMON}
${LICHT}
void main() {
  float x = vUv.x * 3., i = floor(x), y = (vUv.y - .5) * 2.2, dreh; if (vPh.y > .5) dreh = i < .5 ? uWalze.x : i < 1.5 ? uWalze.y : uWalze.z; else { float t = uTime * .22 + vPh.x, z = floor(t), u = fract(t) * 4.2; dreh = floor(fract(sin((z + i * 7.) * 91.7 + vPh.x) * 437.) * 6.) + smoothstep(1. + i * .45, 0., u) * -9.; }
  float w = asin(clamp(y / 1.12, -1., 1.)) * .62; vec2 q = vec2(fract(x), (fract((w + dreh + .5) / 6.))); vec3 c = textureGrad(uWalzen, q, dFdx(vec2(x, w / 6.)), dFdy(vec2(x, w / 6.))).rgb; c = c * c * 1.6 * (1. - .75 * y * y * .8); c *= smoothstep(0., .03, fract(x)) * smoothstep(1., .97, fract(x)); gl_FragColor = vec4(fog(c, vP), 1.); }`;
// ── Lampen: viele tausend Punkte. art = Größe, Lauf (Schläge je Umlauf, 0 = ruhig), Grundhelligkeit ─
const LAMPE_V = /* glsl */`
attribute vec4 licht; attribute vec3 art; uniform float uPx, uBeat, uFogD, uTime, uFieber; varying vec4 vC;
void main() {
  vec4 v = viewMatrix * modelMatrix * vec4(position, 1.); gl_Position = projectionMatrix * v; float d = max(length(v.xyz), .1), g = art.x * uPx * projectionMatrix[1][1] / d, p = art.y > 0. ? art.z + (1. - art.z) * exp(-3.4 * fract(uBeat * art.y - licht.a)) * 1.8 : .75 + .25 * sin(uTime * 5. + licht.a * 40.);
  vec3 c = mix(licht.rgb, .5 + .5 * cos(6.28318 * (licht.a * 3. + uTime * .4 + vec3(0., .33, .67))), uFieber * .8); vC = vec4(c * p * min(1., g / 2.) * exp(-pow(d * uFogD, 1.5)), 1.); gl_PointSize = clamp(g, 2., 70.);
}`;
const LAMPE_F = `precision highp float; varying vec4 vC; void main() { float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard; gl_FragColor = vec4(vC.rgb * (exp(-r * r * 9.) * 3.2 + (1. - r) * (1. - r) * .42) + smoothstep(.36, .10, r) * dot(vC.rgb, vec3(.33)) * 1.1, 1.); }`;

export const FM = {
  dom: mat(DOM_V, DOM_F, { side: THREE.BackSide, depthWrite: false }, FL), feld: mat(FELD_V, FELD_F, { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 }, FL), glanz: mat(GLANZ_V, GLANZ_F, {}, FL), bahn: mat(BAHN_V, BAHN_F, { side: THREE.DoubleSide }, FL), keller: mat(FELD_V, KELLER_F, { side: THREE.DoubleSide }, FL), decke: mat(FELD_V, '#define DECKE\n' + KELLER_F, { side: THREE.DoubleSide }, FL),
  rohr: mat(FELD_V, ROHR_F, { side: THREE.DoubleSide }, FL), schild: mat(SCHILD_V, SCHILD_F, { side: THREE.DoubleSide }, FL), tafel: mat(FELD_V, TAFEL_F, { side: THREE.DoubleSide }, FL), walze: mat(WALZE_V, WALZE_F, { side: THREE.DoubleSide }, FL), lampe: mat(LAMPE_V, LAMPE_F, ADD, FL)
};

// Lampen und Schilder zu je einem Netz zusammenfassen. Lampe: Ort, Farbe, Phase, Größe, Lauf, Ruhe
export function lampennetz(L) {
  const n = L.length / 10, P = new Float32Array(n * 3), C = new Float32Array(n * 4), A = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const q = i * 10; P.set(L.slice(q, q + 3), i * 3); C.set(L.slice(q + 3, q + 7), i * 4); A.set(L.slice(q + 7, q + 10), i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('licht', new THREE.BufferAttribute(C, 4)); g.setAttribute('art', new THREE.BufferAttribute(A, 3)); const p = new THREE.Points(g, FM.lampe); p.frustumCulled = false; p.renderOrder = 6; return p;
}
// Schild: Name, Mitte, halbe Breite, halbe Höhe, Stärke, Takt, Phase, Farbe
export function schildnetz(L) {
  const P = [], V = [], C = [], Q = [], I = []; for (const [n, p, a, b, k, pu, ph, c] of L) { const e = BLATT[n], o = P.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(...p.map((v, i) => v + a[i] * x + b[i] * y)); V.push(x < 0 ? e[4] : e[6], y < 0 ? e[7] : e[5]); C.push(...c, k); Q.push(pu, ph); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2)); g.setAttribute('ton', new THREE.Float32BufferAttribute(C, 4)); g.setAttribute('puls', new THREE.Float32BufferAttribute(Q, 2)); g.setIndex(I); return g;
}

// ── Gemalte Bilder ────────────────────────────────────────────────────────────
const leinwand = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true }); };
const tex = (w, h, data, o = {}) => { const t = new THREE.DataTexture(data, w, h); Object.assign(t, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, ...o }); t.needsUpdate = true; return t; };
const lesen = (x, w, h) => new Uint8Array(x.getImageData(0, 0, w, h).data.buffer);
export const DELA = 'Dela, "Arial Black", sans-serif';
const kopf = (A, w, h) => { const o = new Uint8Array(A.length), z = w * 4; for (let y = 0; y < h; y++) o.set(A.subarray((h - 1 - y) * z, (h - y) * z), y * z); return o; }; // DataTexture zählt von unten
export const stern = (c, x, y, R, r, n = 5, a0 = -PI / 2) => { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = a0 + i * PI / n, q = i % 2 ? r : R; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); };
export const farbe = (c, art, x, y, s) => { // 0 Herz, 1 Karo, 2 Kreuz, 3 Pik
  c.beginPath(); if (art === 1) { c.moveTo(x, y - s); c.lineTo(x + s * .74, y); c.lineTo(x, y + s); c.lineTo(x - s * .74, y); c.closePath(); c.fill(); return; }
  if (art === 0) { c.moveTo(x, y + s * .95); c.bezierCurveTo(x - s * 1.5, y - s * .1, x - s * .75, y - s * 1.15, x, y - s * .38); c.bezierCurveTo(x + s * .75, y - s * 1.15, x + s * 1.5, y - s * .1, x, y + s * .95); c.fill(); return; }
  if (art === 3) { c.moveTo(x, y - s * .98); c.bezierCurveTo(x - s * 1.5, y + s * .05, x - s * .75, y + s * .95, x - s * .05, y + s * .36); c.lineTo(x + s * .05, y + s * .36); c.bezierCurveTo(x + s * .75, y + s * .95, x + s * 1.5, y + s * .05, x, y - s * .98); c.fill(); } else for (const [a, b] of [[0, -.5], [-.48, .16], [.48, .16]]) { c.beginPath(); c.arc(x + a * s, y + b * s, s * .43, 0, 7); c.fill(); }
  c.beginPath(); c.moveTo(x - s * .1, y); c.lineTo(x + s * .1, y); c.lineTo(x + s * .38, y + s); c.lineTo(x - s * .38, y + s); c.closePath(); c.fill();
};
const text = (c, t, x, y, h, fill, w) => { c.font = `${h}px ${DELA}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = fill; w ? c.fillText(t, x, y, w) : c.fillText(t, x, y); };

// Die Kasinohalle rundum: Decke mit Kronleuchtern, Reihen von Automaten, Neon, Teppich
export function halle(r) {
  const w = 2048, h = 1024, c = leinwand(w, h), g = c.createLinearGradient(0, 0, 0, h); for (const [p, q] of [[0, '#0d0420'], [.25, '#1c0838'], [.42, '#431046'], [.49, '#8a2a48'], [.515, '#6a1838'], [.60, '#2c0a26'], [1, '#0a0312']]) g.addColorStop(p, q); c.fillStyle = g; c.fillRect(0, 0, w, h);
  const F = ['#ff3d9a', '#35c8ff', '#ffb32a', '#ff5a2a', '#a05cff', '#3dffb0', '#ffe6b0'], um = (x, fn) => { for (const q of [-w, 0, w]) fn(x + q); };
  const hof = (x, y, R, col, k) => um(x, X => { if (X < -R || X > w + R) return; const q = c.createRadialGradient(X, y, 0, X, y, R); q.addColorStop(0, col + k); q.addColorStop(1, col + '00'); c.fillStyle = q; c.fillRect(X - R, y - R, 2 * R, 2 * R); });
  c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 26; i++) hof(r() * w, h * (.40 + r() * .14), 60 + r() * 130, F[i % 7], '55');
  // Rückwand: Bögen und Säulen aus Lampen
  c.globalCompositeOperation = 'source-over'; for (let i = 0; i < 24; i++) { const x = (i + .5) * w / 24, b = w / 24 * .40; c.strokeStyle = F[i % 5] + 'cc'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(x - b, h * .50); c.lineTo(x - b, h * .425); c.arc(x, h * .425, b, PI, 0); c.lineTo(x + b, h * .50); c.stroke(); c.strokeStyle = '#ffe9c0aa'; c.lineWidth = 1; c.beginPath(); c.arc(x, h * .425, b * .72, PI, 0); c.stroke(); }
  // Automaten in Reihen
  for (let row = 0; row < 3; row++) { const n = 96 - row * 22, H = 17 + row * 11, y = h * (.505 + row * .017); for (let i = 0; i < n; i++) { const x = (i + row * .5) * w / n, b = w / n * .74, f = F[(i * 5 + row * 3) % 6]; c.fillStyle = '#160a22'; c.fillRect(x, y - H, b, H); c.fillStyle = f; c.globalAlpha = .95; c.fillRect(x + 1, y - H, b - 2, H * .22); c.fillStyle = '#fff0cf'; c.fillRect(x + b * .16, y - H * .68, b * .68, H * .26); c.fillStyle = F[(i * 3 + 1) % 6]; c.fillRect(x + b * .12, y - H * .3, b * .76, H * .08); c.globalAlpha = 1; } }
  // Decke: Ringe aus Lampen und Kronleuchter
  c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 9; i++) { const x = (i + .5) * w / 9, y = h * (.27 + .05 * (i % 2)); hof(x, y, 74, '#ffb860', '77'); for (let k = 0; k < 4; k++) { c.strokeStyle = '#ffd9a0'; c.setLineDash([2.5, 4]); c.lineWidth = 3; c.beginPath(); c.ellipse(x, y + k * 9 - 8, 42 - k * 9, 7 - k, 0, 0, 7); c.stroke(); } c.setLineDash([]); }
  for (let y = .06; y < .24; y += .035) for (let x = 0; x < w; x += 9 / Math.cos((.5 - y) * PI) * .8) { c.fillStyle = r() < .3 ? '#ffb347' : '#ffe2a8'; c.globalAlpha = .35 + r() * .5; c.fillRect(x, y * h, 2.4, 2); } c.globalAlpha = 1;
  // Neonzeichen auf der Rückwand
  c.globalCompositeOperation = 'source-over'; c.shadowBlur = 12; const N = [['777', .43, .405, 26, '#ffc53a'], ['ROYAL', .57, .405, 24, '#4fd8ff'], ['BAR', .33, .39, 26, '#5dffb0'], ['LUCKY', .69, .39, 26, '#ff7a3a'], ['WIN', .055, .39, 30, '#b07cff'], ['BINGO', .945, .39, 26, '#ffc53a'], ['CASINO', .19, .39, 30, '#ff4fa8'], ['STAR', .81, .39, 28, '#4fd8ff']]; for (const [t, x, y, s, f] of N) { c.shadowColor = f; text(c, t, x * w, y * h, s, f); c.shadowBlur = 0; c.strokeStyle = '#fff6e4'; c.lineWidth = 1.2; c.strokeText(t, x * w, y * h); c.shadowBlur = 12; } for (let i = 0; i < 12; i++) { const f = F[i % 6]; c.shadowColor = f; c.fillStyle = f; farbe(c, i % 4, (i + .22) * w / 12, h * .435, 11); } c.shadowBlur = 0;
  // Unscharfe Lichter ganz nah: machen aus der Halle eine große Tiefe
  c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 260; i++) { const q = r(), x = r() * w, y = h * (.50 + (r() + r() - 1) * .24), R = 2 + q * q * 13, f = F[i % 7]; um(x, X => { c.fillStyle = f; c.globalAlpha = .10 + .26 * (1 - q); c.beginPath(); c.arc(X, y, R, 0, 7); c.fill(); c.globalAlpha *= .8; c.strokeStyle = f; c.lineWidth = 1; c.stroke(); }); } c.globalAlpha = 1;
  // Teppich: glänzende Rauten
  c.globalCompositeOperation = 'source-over'; for (let k = 0; k < 9; k++) { const y = h * (.555 + k * k * .0042 + k * .012), s = 3 + k * 2.2; for (let i = 0; i < 90 - k * 6; i++) { c.fillStyle = ['#7a1440', '#a8641a', '#3a1060'][(i + k) % 3]; c.globalAlpha = .8; const x = (i + k % 2 * .5) * w / (90 - k * 6); c.beginPath(); c.moveTo(x, y - s * .5); c.lineTo(x + s * 1.3, y); c.lineTo(x, y + s * .5); c.lineTo(x - s * 1.3, y); c.fill(); } } c.globalAlpha = 1;
  FL.uHalle.value = tex(w, h, kopf(lesen(c, w, h), w, h), { wrapS: THREE.RepeatWrapping });
}

// Bild des Spielfelds. loch: Linien der Löcher [[[x, z], …], Breite]
export function kunst(loch, r, umriss = [], linie = []) {
  const T = MASSE, w = 1024, h = 2048, X = x => (x - T[0]) / (T[1] - T[0]) * w, Y = z => (z - T[3]) / (T[2] - T[3]) * h, k = w / (T[1] - T[0]), neu = () => { const c = leinwand(w, h); c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = c.strokeStyle = '#fff'; c.lineJoin = c.lineCap = 'round'; return c; };
  const A = neu(), B = neu(), C = neu(), H = neu(), ring = (c, x, z, R, b) => { c.lineWidth = b * k; c.beginPath(); c.arc(X(x), Y(z), R * k, 0, 7); c.stroke(); };
  // Strahlen von zwei Sonnen
  for (const [x, z, n, R] of [[0, 330, 28, 330], [0, -330, 36, 420]]) for (let i = 0; i < n; i += 2) { const a = i / n * 2 * PI, b = (i + 1) / n * 2 * PI; A.beginPath(); A.moveTo(X(x), Y(z)); A.arc(X(x), Y(z), R * k, a, b); A.closePath(); A.fill(); }
  A.fillStyle = '#000'; for (const [x, z, R] of [[0, 330, 62], [0, -330, 88], [-95, 55, 92], [95, 55, 92], [95, -95, 92], [-95, -95, 92]]) { A.beginPath(); A.arc(X(x), Y(z), R * k, 0, 7); A.fill(); } A.fillStyle = '#fff';
  for (const [x, z, R] of [[-95, 55, 88], [95, 55, 88], [95, -95, 88], [-95, -95, 88]]) { ring(A, x, z, R - 6, 7); ring(C, x, z, R, 1.6); ring(C, x, z, R - 13, 1.1); for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * PI; stern(B, X(x + Math.cos(a) * (R - 22)), Y(z + Math.sin(a) * (R - 22)), (i % 2 ? 6.4 : 4) * k, (i % 2 ? 2.8 : 1.7) * k); B.fill(); } }
  for (const [x, z, R] of [[0, 330, 58], [0, -330, 82]]) { ring(C, x, z, R, 2.2); ring(C, x, z, R - 6, 1); ring(A, x, z, R - 14, 8); }
  // Kartenfarben, Sterne, Schrift
  for (let i = 0; i < 4; i++) { farbe(B, i, X((i - 1.5) * 62), Y(-28), 17 * k); farbe(B, 3 - i, X((i - 1.5) * 74), Y(-430), 13 * k); farbe(B, i, X([-190, 190, -190, 190][i]), Y([300, 300, -300, -300][i]), 20 * k); } for (let i = 0; i < 120; i++) { const x = T[0] + r() * (T[1] - T[0]), z = T[3] + r() * (T[2] - T[3]), s = 1.4 + r() * 3.6; stern(i % 3 ? B : C, X(x), Y(z), s * k, s * .4 * k, i % 2 ? 4 : 5); (i % 3 ? B : C).fill(); }
  const T1 = (t, x, z, s, c = C, wi) => text(c, t, X(x), Y(z), s * k, '#fff', wi && wi * k); T1('PINBALL', 0, 395, 34, C, 190); T1('JACKPOT', 0, -330, 25, C, 150); T1('MULTIBALL', -152, -205, 15, C, 110); T1('NEONFIEBER', 152, -205, 15, C, 110); T1('1000', 0, -520, 34, C); T1('777', -168, 190, 30, B); T1('777', 168, 190, 30, B); T1('EXTRA', -150, 420, 20, B); T1('BONUS', 150, 420, 20, B);
  for (const s of [-1, 1]) { C.lineWidth = 2 * k; for (let i = 0; i < 5; i++) { C.beginPath(); for (let z = 560; z > -600; z -= 8) C.lineTo(X(s * (224 - i * 5 + 5 * Math.sin(z * .02 + i))), Y(z)); C.stroke(); } }
  H.fillStyle = '#fff'; H.fillRect(0, 0, w, h); H.strokeStyle = '#000'; for (const [P, b] of loch) { H.lineWidth = b * k; H.beginPath(); P.forEach(p => H.lineTo(X(p[0]), Y(p[1]))); H.stroke(); C.strokeStyle = '#fff'; C.lineWidth = (b + 4) * k; C.beginPath(); P.forEach(p => C.lineTo(X(p[0]), Y(p[1]))); C.stroke(); }
  for (const L of umriss) { H.fillStyle = '#000'; H.beginPath(); L.forEach(p => H.lineTo(X(p[0]), Y(p[1]))); H.closePath(); H.fill(); } C.lineWidth = 1.1 * k; for (const L of linie) { C.beginPath(); L.forEach(p => C.lineTo(X(p[0]), Y(p[1]))); C.stroke(); }
  const [a, b, c, d] = [A, B, C, H].map(q => lesen(q, w, h)), o = new Uint8Array(w * h * 4); for (let i = 0; i < o.length; i += 4) { o[i] = a[i]; o[i + 1] = b[i]; o[i + 2] = c[i]; o[i + 3] = d[i]; } FL.uKunst.value = tex(w, h, o, { anisotropy: 4 }); // oberste Zeile = unteres Ende des Tischs, so liest man die Schrift beim Hinunterlaufen
}

// Alle Schilder auf einem Blatt: Name → [x, y, b, h] in Bildpunkten
export const BLATT = {};
export function schilder() {
  if (FL.uSchild.value) return;
  const w = 1024, h = 1152, c = leinwand(w, h); c.clearRect(0, 0, w, h); c.lineJoin = 'round'; let x = 0, y = 0, z = 0; const platz = (n, b, q) => { if (x + b > w) { x = 0; y += z + 6; z = 0; } const p = BLATT[n] = [x, y, b, q]; x += b + 6; z = Math.max(z, q); return p; };
  const neon = (n, t, s, f, b) => { c.font = `${s}px ${DELA}`; const br = Math.ceil(b || c.measureText(t).width + s * .7), [X, Y, B, H] = platz(n, br, Math.ceil(s * 1.5)), g = c.createLinearGradient(0, Y, 0, Y + H); g.addColorStop(0, '#fff8e8'); g.addColorStop(.42, f); g.addColorStop(1, f); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = s * .28; c.strokeStyle = '#1a0628'; c.strokeText(t, X + B / 2, Y + H / 2, B - s * .4); c.lineWidth = s * .14; c.strokeStyle = f; c.strokeText(t, X + B / 2, Y + H / 2, B - s * .4); c.fillStyle = g; c.fillText(t, X + B / 2, Y + H / 2, B - s * .4); };
  // Tafeln über den drei Toren der Gabelung: dunkler Grund, helle Schrift in zwei Zeilen
  [['BUMPER', 'STADT', '#ff4f8f'], ['CHROM', 'RAMPE', '#3fd0ff'], ['MASCHINEN', 'RAUM', '#8dff4a']].forEach(([a, b, f], i) => { const [X, Y, B, H] = platz('tor' + i, 334, 184); c.fillStyle = '#150828'; c.fillRect(X, Y, B, H); c.strokeStyle = f; c.lineWidth = 5; c.beginPath(); c.roundRect(X + 8, Y + 8, B - 16, H - 16, 14); c.stroke(); c.textAlign = 'center'; c.textBaseline = 'middle'; [[a, .315], [b, .71]].forEach(([t, y], j) => { c.font = `${i === 2 && !j ? 54 : 74}px ${DELA}`; c.lineWidth = 9; c.strokeStyle = f; c.strokeText(t, X + B / 2, Y + H * y, B - 40); c.fillStyle = '#fffaf0'; c.fillText(t, X + B / 2, Y + H * y, B - 40); }); });
  neon('jackpot', 'JACKPOT', 90, '#ffb82a', 500); neon('casino', 'CASINO', 100, '#ff4fa8', 500); neon('pinball', 'PINBALL', 100, '#3fd0ff', 500); neon('tausend', '+1000', 74, '#ffb82a', 300); neon('multi', 'MULTIBALL', 60, '#c8d8ff', 400); neon('777', '777', 90, '#ff5a3a', 300);
  // Spielkarten
  ['A', 'K', 'Q', 'J', '7', '10'].forEach((t, i) => { const [X, Y, B, H] = platz('karte' + i, 138, 200), f = i % 2 ? '#d8143c' : '#1b1430'; c.fillStyle = '#fff6e2'; c.beginPath(); c.roundRect(X, Y, B, H, 16); c.fill(); c.strokeStyle = '#ffb82a'; c.lineWidth = 6; c.beginPath(); c.roundRect(X + 7, Y + 7, B - 14, H - 14, 11); c.stroke(); text(c, t, X + 34, Y + 38, 38, f); c.fillStyle = f; farbe(c, i % 2 ? i >> 1 & 1 : 2 + (i >> 1 & 1), X + B / 2, Y + H / 2 + 6, 44); text(c, t, X + B - 34, Y + H - 36, 38, f); });
  // Bumperkappen und runde Schilder
  ['#ff2f6e', '#1fb4ff', '#ffab1a', '#9a4dff'].forEach((f, i) => { const [X, Y, B] = platz('kappe' + i, 200, 200), m = B / 2; c.save(); c.translate(X + m, Y + m); c.fillStyle = '#fff4dc'; c.beginPath(); c.arc(0, 0, m - 2, 0, 7); c.fill(); for (let q = 0; q < 12; q++) { c.fillStyle = q % 2 ? f : '#fff4dc'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, m - 8, q / 12 * 2 * PI, (q + 1) / 12 * 2 * PI); c.fill(); } c.fillStyle = f; c.beginPath(); c.arc(0, 0, m * .56, 0, 7); c.fill(); c.strokeStyle = '#fff4dc'; c.lineWidth = 7; c.stroke(); c.fillStyle = '#fff4dc'; i % 2 ? (stern(c, 0, 0, m * .42, m * .18), c.fill()) : text(c, '100', 0, 2, m * .40, '#fff4dc'); c.restore(); });
  // Pfeil nach unten, Warnkreuz
  { const [X, Y, B, H] = platz('pfeil', 120, 150); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(X + B / 2, Y + H - 6); c.lineTo(X + B - 6, Y + 74); c.lineTo(X + 82, Y + 74); c.lineTo(X + 82, Y + 8); c.lineTo(X + 38, Y + 8); c.lineTo(X + 38, Y + 74); c.lineTo(X + 6, Y + 74); c.closePath(); c.fill(); }
  FL.uSchild.value = tex(w, h, lesen(c, w, h), { anisotropy: 4 }); for (const p of Object.values(BLATT)) { p[4] = p[0] / w; p[5] = p[1] / h; p[6] = (p[0] + p[2]) / w; p[7] = (p[1] + p[3]) / h; }
}
// Sechs Bilder der Walzen untereinander: 0 Sieben, 1 Kirsche, 2 Glocke, 3 Stern, 4 Herz, 5 Karo
export function walzen() {
  if (FL.uWalzen.value) return;
  const s = 128, c = leinwand(s, s * 6); for (let i = 0; i < 6; i++) { const y = (5 - i) * s, m = s / 2, g = c.createLinearGradient(0, y, 0, y + s); g.addColorStop(0, '#e8dcc6'); g.addColorStop(.5, '#fffaf0'); g.addColorStop(1, '#e8dcc6'); c.fillStyle = g; c.fillRect(0, y, s, s); symbol(c, i, m, y + m, 46); }
  FL.uWalzen.value = tex(s, s * 6, kopf(lesen(c, s, s * 6), s, s * 6), { wrapT: THREE.RepeatWrapping, wrapS: THREE.RepeatWrapping, anisotropy: 4 });
}
export function symbol(c, i, x, y, s) {
  if (i === 0) { text(c, '7', x, y + s * .06, s * 2, '#8c0a22'); text(c, '7', x - s * .04, y, s * 1.9, '#ff2a3c'); } else if (i === 1) { c.strokeStyle = '#2f9a3a'; c.lineWidth = s * .12; c.beginPath(); c.moveTo(x - s * .4, y + s * .3); c.quadraticCurveTo(x - s * .1, y - s * .6, x + s * .5, y - s * .8); c.quadraticCurveTo(x + s * .5, y - s * .2, x + s * .45, y + s * .4); c.stroke(); for (const [a, b] of [[-.42, .42], [.46, .5]]) { c.fillStyle = '#e8143c'; c.beginPath(); c.arc(x + a * s, y + b * s, s * .40, 0, 7); c.fill(); c.fillStyle = '#ffb0b8'; c.beginPath(); c.arc(x + a * s - s * .12, y + b * s - s * .14, s * .1, 0, 7); c.fill(); } }
  else if (i === 2) { c.fillStyle = '#ffb01a'; c.beginPath(); c.moveTo(x - s * .85, y + s * .55); c.quadraticCurveTo(x - s * .5, y + s * .3, x - s * .5, y - s * .1); c.quadraticCurveTo(x - s * .45, y - s * .85, x, y - s * .85); c.quadraticCurveTo(x + s * .45, y - s * .85, x + s * .5, y - s * .1); c.quadraticCurveTo(x + s * .5, y + s * .3, x + s * .85, y + s * .55); c.closePath(); c.fill(); c.fillStyle = '#b8660a'; c.beginPath(); c.arc(x, y + s * .7, s * .19, 0, 7); c.fill(); } else if (i === 3) { c.fillStyle = '#1f8fff'; stern(c, x, y + s * .06, s, s * .43); c.fill(); } else { c.fillStyle = i === 4 ? '#ff2f7e' : '#8a3dff'; farbe(c, i === 4 ? 0 : 1, x, y, s * .86); }
}
// Punktanzeige: Leinwand, die das Spiel beschreibt
export class Anzeige {
  constructor() { this.c = leinwand(...DMD); this.t = new THREE.CanvasTexture(this.c.canvas); Object.assign(this.t, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, colorSpace: THREE.NoColorSpace }); FL.uAnzeige.value = this.t; this.alt = ''; }
  // zeilen: [Text, Höhe, y]
  zeig(...Z) { const s = JSON.stringify(Z); if (s === this.alt) return; this.alt = s; const c = this.c; c.fillStyle = '#000'; c.fillRect(0, 0, ...DMD); for (const [t, h, y] of Z) text(c, t, DMD[0] / 2, y, h, '#fff', DMD[0] - 8); this.t.needsUpdate = true; }
}
