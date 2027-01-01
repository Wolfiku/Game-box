// ── Licht der heißen Quellen: Boden aus Schnee, Moos, Sinter und Schwefel, Regenbogensee, heißer Fluss, Geysirsäulen, Wasserwirbel, Heizröhre ─
import { THREE, mat, COMMON } from './gl.js';
import { HASH } from './stadtlicht.js';
import { HIMMEL, SPIEGEL } from './hafenlicht.js';
import { E, GLUT, FEUER_L, RISSE } from './schneelicht.js';

const KOPF = `precision highp float;\n${COMMON}\n${HASH}\n${HIMMEL}\n${SPIEGEL}\n${GLUT}\n${FEUER_L}\n${RISSE}`;
const WELT_V = `varying vec3 vP, vN; varying vec2 vUv; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz - cameraPosition; vN = mat3(modelMatrix) * normal; vUv = uv; gl_Position = projectionMatrix * viewMatrix * w; }`;
const BODEN_V = `attribute vec2 art; varying vec3 vP, vN; varying vec2 vUv, vA; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz - cameraPosition; vN = mat3(modelMatrix) * normal; vUv = uv; vA = art; gl_Position = projectionMatrix * viewMatrix * w; }`;

// art: 0 Schnee · 1 Moos · 2 Sinter mit Wasserfilm · 3 Schwefel
const BODEN = `${KOPF}
varying vec3 vP, vN; varying vec2 vUv, vA;
void main() {
  vec3 N = normalize(vN), V = normalize(-vP), W = vP + cameraPosition; float D = length(vP), nah = 1. / (1. + D * .020); vec2 w = W.xz;
  vec4 n = texture2D(uNoise, w * .011), m = texture2D(uNoise, w * .047), f = texture2D(uNoise, w * .21), g = texture2D(uNoise, w * .83);
  float steil = smoothstep(.84, .56, N.y + (m.g - .5) * .36 + (f.r - .5) * .14), a = vA.x + (n.r - .5) * .9 + (m.g - .5) * .5, moos = smoothstep(.35, .60, a), sint = smoothstep(1.35, 1.60, a), schw = smoothstep(2.35, 2.60, a);
  vec3 Ns = normalize(N + vec3(m.r - .5, 0., m.g - .5) * .6 + vec3(f.r - .5, 0., f.b - .5) * .6 * nah + vec3(g.r - .5, 0., g.g - .5) * .4 * nah);
  vec3 la = feuerlicht(W, Ns), licht = mix(uGround, uSky, Ns.y * .5 + .5) + uKeyC * max(dot(Ns, uKey), 0.) + uPolar * vec3(.015, .12, .08) + glut(vec3(Ns.x, .06, Ns.z)) * .22;
  vec3 schnee = mix(vec3(.50, .62, .82), vec3(.86, .90, .96), smoothstep(.30, .66, n.g * .45 + m.b * .55));
  float bu = f.g * .5 + g.r * .5; vec3 mo = mix(vec3(.035, .085, .030), vec3(.16, .24, .055), bu * .6 + m.b * .4); mo = mix(mo, vec3(.33, .21, .06), smoothstep(.56, .74, n.b * .5 + f.r * .5) * .55);
  float ri = sin(W.y * 5.5 + (m.r - .5) * 5.) * .5 + .5; vec3 si = mix(vec3(.30, .20, .12), vec3(.72, .60, .45), n.g * .4 + m.r * .4 + ri * .2); si = mix(si, vec3(.62, .26, .08), smoothstep(.44, .64, m.b * .6 + n.r * .4) * .75);
  vec3 sw = mix(vec3(.19, .15, .10), vec3(.66, .43, .07), smoothstep(.36, .62, n.g * .4 + m.b * .4 + f.r * .2)); sw = mix(sw, vec3(.34, .10, .04), smoothstep(.46, .66, n.b * .6 + m.r * .4) * .85);
  vec3 al = mix(mix(mix(schnee, mo, moos), si, sint), sw, schw), fe = mix(vec3(.060, .066, .070), vec3(.17, .165, .155), f.g * .5 + texture2D(uNoise, vec2(vUv.x * .03 + vUv.y * .03, W.y * .09)).r * .6); fe = mix(fe, si * .72, sint * (1. - schw)); fe = mix(fe, vec3(.10, .17, .05), smoothstep(.50, .68, m.g) * moos * (1. - sint) * .7);
  al = mix(al, fe, steil); vec3 col = al * (licht + la) * (1. - .25 * smoothstep(.45, .3, f.b) * nah);
  // Wasserfilm auf flachem Sinter: türkis, spiegelt den Himmel, am Rand ein heller Saum
  float fl = smoothstep(.965, .990, N.y) * sint * (1. - schw * .5), po = n.r * .35 + m.r * .40 + f.g * .25, na = smoothstep(.44, .48, po) * fl, sa = exp(-pow((po - .44) * 60., 2.)) * fl;
  if (na > .01) { vec2 q = w * .09 + uTime * vec2(.02, .014); vec3 Nw = normalize(vec3(texture2D(uNoise, q).r - .5, 7., texture2D(uNoise, q * 1.7 + .3).g - .5)), R = reflect(-V, Nw); R.y = abs(R.y); float F = .04 + .96 * pow(1. - max(dot(Nw, V), 0.), 5.), ka = pow(texture2D(uNoise, w * .16 + texture2D(uNoise, w * .05 + uTime * .03).rg * .5).b, 3.) * 2.2; vec3 tu = mix(mix(vec3(.10, .62, .62), vec3(.02, .30, .46), smoothstep(.52, .66, po)), vec3(.62, .55, .10), schw); col = mix(col, tu * (licht * (.75 + ka * .5) + la) + (luft(R) + glut(R) + saeulen(W, R) * .6) * F, na); }
  col += vec3(.9, .82, .66) * (licht + la) * sa * .35;
  float ti = smoothstep(-2., -20., vA.y); col *= 1. - .62 * ti; col += vec3(.03, .32, .34) * smoothstep(-13., -19., vA.y) * (uSky + .2) * (.3 + m.g);
  gl_FragColor = vec4(fog(col, vP), 1.);
}`;

// Regenbogensee: uv.x = 0 Mitte … 1 Ufer, uv.y Winkel. Blau, türkis, grün, gelb, orange, rostrot, darin laufen Strähnen nach außen
const SEE = `${KOPF}
varying vec3 vP, vN; varying vec2 vUv;
void main() {
  vec3 V = normalize(-vP), W = vP + cameraPosition; vec2 w = W.xz; float D = length(vP), n = texture2D(uNoise, w * .010).r, m = texture2D(uNoise, w * .038).g, st = texture2D(uNoise, vec2(vUv.y * 9., vUv.x * .35 + n * .2)).r, u = clamp(vUv.x + (n - .5) * .22 + (m - .5) * .08 + (st - .5) * .16 * smoothstep(.4, .9, vUv.x), 0., 1.1);
  vec3 c = mix(vec3(.004, .070, .30), vec3(.01, .30, .58), smoothstep(.0, .30, u)); c = mix(c, vec3(.02, .58, .58), smoothstep(.26, .48, u)); c = mix(c, vec3(.14, .56, .16), smoothstep(.48, .60, u)); c = mix(c, vec3(.92, .66, .05), smoothstep(.58, .70, u)); c = mix(c, vec3(.95, .30, .03), smoothstep(.70, .82, u)); c = mix(c, vec3(.42, .10, .03), smoothstep(.84, 1., u));
  c *= .80 + .55 * smoothstep(.35, .70, st * .6 + m * .4); vec2 q = w * .05; vec3 N = normalize(vec3(texture2D(uNoise, q + uTime * vec2(.02, .01)).r + texture2D(uNoise, q * 3.1 - uTime * vec2(.03, .02)).g - 1., 9., texture2D(uNoise, q + .5 - uTime * vec2(.012, .02)).b + texture2D(uNoise, q * 3.1 + uTime * .03).r - 1.)), R = reflect(-V, N); R.y = abs(R.y); float F = .03 + .97 * pow(1. - max(dot(N, V), 0.), 5.);
  vec3 licht = uSky + uKeyC * .55, col = c * licht * 1.15 + (luft(R) + saeulen(W, R) * .7) * F * .62; col += uSunC * pow(max(dot(R, uSun), 0.), 160.) * 3.;
  float da = texture2D(uNoise, w * .006 + uTime * vec2(.010, .006)).g * .6 + texture2D(uNoise, w * .021 - uTime * .014).b * .4; col = mix(col, uFogB * .7 + uSky * .5, smoothstep(.54, .80, da) * .42 * smoothstep(10., 90., D));
  gl_FragColor = vec4(fog(col, vP), 1.);
}`;

// Heißer Fluss: türkis, fließt schneller als man läuft, mit Schaumstreifen und Dampfschleiern. uv = quer, längs
const FLUSS = `${KOPF}
varying vec3 vP, vN; varying vec2 vUv; uniform float uFluss, uWild;
void main() {
  vec3 V = normalize(-vP), W = vP + cameraPosition; float D = length(vP), l = uFluss, x = vUv.x + sin(vUv.y * .05) * 1.5; vec2 a = vec2(x * .050, (vUv.y - l) * .014), b = vec2(x * .15, (vUv.y - l * 1.25) * .045);
  vec4 n = texture2D(uNoise, a), m = texture2D(uNoise, b + (n.rg - .5) * .25), f = texture2D(uNoise, vec2(x * .5, (vUv.y - l * 1.5) * .14)); vec3 N = normalize(vec3((n.r + m.g - 1.) * (1. + uWild), 3.2, (n.g + m.b - 1.) * (1. + uWild))), R = reflect(-V, N); R.y = abs(R.y); float F = .04 + .96 * pow(1. - max(dot(N, V), 0.), 5.);
  vec3 la = feuerlicht(W, N), licht = uSky + uKeyC * .5 + la, c = mix(vec3(.010, .16, .20), vec3(.05, .52, .50), smoothstep(.30, .72, n.r * .5 + m.r * .5)); float sch = smoothstep(.58 - uWild * .07, .74, m.g * .55 + f.r * .45) * (.5 + .5 * uWild) + smoothstep(.66, .8, n.b) * .3;
  vec3 col = c * licht * 1.2 + c * .16 + (luft(R) + polar(R, 3) + glut(R) + saeulen(W, R)) * F * .8; col = mix(col, vec3(.78, .92, .92) * licht, clamp(sch, 0., 1.) * .75);
  float da = texture2D(uNoise, W.xz * .009 + uTime * vec2(.02, .012)).g * .6 + texture2D(uNoise, W.xz * .03 - uTime * .02).b * .4; col = mix(col, uFogB * .5 + uSky * .6 + la * .3, smoothstep(.50, .76, da) * (.28 + .30 * uWild) * smoothstep(6., 60., D));
  gl_FragColor = vec4(fog(col, vP), 1.);
}`;

// Geysirsäule: Mantel aus Wasser. uv.y = 0 unten … 1 oben. tint: Farbe, a = Kraft
const SAEULE_V = `attribute vec4 tint; varying vec3 vP, vN; varying vec2 vUv; varying vec4 vT; uniform sampler2D uNoise; uniform float uTime; void main() { vec3 p = position; float ph = instanceMatrix[3].x * .13 + instanceMatrix[3].z * .07, w = texture2D(uNoise, vec2(uv.x + ph, uv.y * .5 - uTime * .9)).r - .5; p.xz *= 1. + w * (.35 + uv.y * .9); p.y += w * .05 * uv.y; vec4 q = modelMatrix * instanceMatrix * vec4(p, 1.); vP = q.xyz - cameraPosition; vN = mat3(modelMatrix) * mat3(instanceMatrix) * normal; vUv = vec2(uv.x + ph, uv.y); vT = tint; gl_Position = projectionMatrix * viewMatrix * q; }`;
const SAEULE = `${KOPF}
varying vec3 vP, vN; varying vec2 vUv; varying vec4 vT;
void main() {
  vec3 N = normalize(vN), V = normalize(-vP); float nv = abs(dot(N, V)), s1 = texture2D(uNoise, vec2(vUv.x * 2., vUv.y * .9 - uTime * 1.5)).r, s2 = texture2D(uNoise, vec2(vUv.x * 5., vUv.y * 2.2 - uTime * 2.6)).g, s = s1 * .55 + s2 * .45, ob = smoothstep(.55, 1., vUv.y);
  float a = smoothstep(.30 + ob * .24, .62 + ob * .2, s) * .85 + (1. - nv) * .30 * (1. - ob); a *= smoothstep(1., .82, vUv.y) * vT.a * smoothstep(2.5, 9., length(vP)); vec3 c = mix(vT.rgb, mix(vec3(1.), vT.rgb, step(1.2, vT.r) * .55), smoothstep(.45, .70, s) * .75), li = uSky + uKeyC * .7 + .18; gl_FragColor = vec4(fog(c * li * 1.25, vP), clamp(a, 0., .92));
}`;

// Ring aus Wasser mitten im Looping und die Innenwand des Wasserwirbels. uv = längs, rundherum
const RING = `${KOPF}
varying vec3 vP, vN; varying vec2 vUv;
void main() {
  vec3 N = normalize(vN), V = normalize(-vP), W = vP + cameraPosition; if (dot(N, V) < 0.) N = -N; float t = uTime, s1 = texture2D(uNoise, vec2(vUv.x * 3. - t * .10, vUv.y * .7 + vUv.x * 2.)).r, s2 = texture2D(uNoise, vec2(vUv.x * 9. - t * .28, vUv.y * 1.6)).g; vec3 Ne = normalize(N + vec3(s1 - .5, s2 - .5, s1 - s2) * 1.1), R = reflect(-V, Ne); R.y = abs(R.y); float nv = max(dot(Ne, V), 0.), F = .05 + .95 * pow(1. - nv, 4.), sch = smoothstep(.56, .74, s1 * .5 + s2 * .5);
  vec3 licht = uSky + uKeyC * (.4 + .6 * max(dot(Ne, uKey), 0.)), c = mix(vec3(.01, .24, .34), vec3(.06, .66, .66), s1) * licht * 1.2 + vec3(.02, .16, .18) + luft(R) * F; c = mix(c, vec3(.88, .97, 1.) * licht, sch * .7); gl_FragColor = vec4(fog(c, vP), 1.);
}`;
const WIRBEL = `${KOPF}
varying vec3 vP, vN; varying vec2 vUv;
void main() {
  vec3 W = vP + cameraPosition; float D = length(vP), t = uTime, z = vUv.y, a = vUv.x, q = a * 6.28318; vec2 k = vec2(cos(q), sin(q)) * 1.1, dr = vec2(z * .010 - t * .16, 0.); float sp = a * 3. + z * .016 - t * .22;
  float s1 = texture2D(uNoise, k * .35 + dr).r, s2 = texture2D(uNoise, k * 1.1 + dr * 2.6 + s1 * .2).g, s3 = texture2D(uNoise, k * 2.6 + dr * 7.).b, b = abs(fract(sp + (s1 - .5) * .7) - .5) * 2., sch = smoothstep(.80, .98, b + (s2 - .5) * .5) + smoothstep(.62, .78, s2 * .5 + s3 * .5) * .6;
  vec3 N = normalize(vN), V = normalize(-vP); if (dot(N, V) < 0.) N = -N; float nv = max(dot(N, V), 0.), ka = pow(texture2D(uNoise, k * .9 + vec2(z * .05 - t * .1, t * .04) + s2 * .15).r, 3.) * 3.2, wl = exp(-5. * fract(uBeat * .5 - (z - uHeroS) / 110.)); vec3 la = feuerlicht(W, N);
  vec3 c = mix(vec3(.004, .09, .17), vec3(.02, .46, .52), s1 * .6 + s2 * .5); c = c * (1.0 + uSky) * (.8 + .5 * wl) + vec3(.05, .55, .55) * ka * (.35 + .8 * wl) + la * c; c = mix(c, vec3(.75, .96, .98) * (.55 + uSky * .6 + .3 * wl), clamp(sch, 0., 1.) * .62); c += vec3(.25, .7, .8) * pow(1. - nv, 4.) * .25; gl_FragColor = vec4(fog(c, vP), 1.);
}`;
// Heizröhre: Kupferplatten mit Nieten, dazwischen glühende Nähte, je tiefer desto heißer. uv = rundherum, längs
const KUPFER = `${KOPF}
varying vec3 vP, vN; varying vec2 vUv;
void main() {
  vec3 W = vP + cameraPosition, N = normalize(vN), V = normalize(-vP); if (dot(N, V) < 0.) N = -N; float D = length(vP), z = vUv.y, nah = 1. / (1. + D * .03); vec2 p = vec2(vUv.x * 12., z / 5.5), c = floor(p), f = fract(p) - .5; c.x = mod(c.x, 12.); float h = hash(c + 5.), fx = smoothstep(.47, .495, abs(f.x)), fz = smoothstep(.475, .495, abs(f.y)), fu = max(fx, fz); vec2 ni = vec2(abs(f.x) - .43, (fract(p.y * 6.) - .5) * .18); float nt = smoothstep(.030, .018, length(ni * vec2(1., 1.2))) * nah;
  vec4 m = texture2D(uNoise, vec2(vUv.x * 2., z * .03)), g = texture2D(uNoise, vec2(vUv.x * 9., z * .12)); vec3 al = mix(vec3(.16, .060, .028), vec3(.52, .22, .095), h * .5 + g.r * .5); al = mix(al, vec3(.06, .24, .19), smoothstep(.56, .72, m.g * .6 + g.b * .4) * .75);
  vec3 Ne = normalize(N + vec3(g.r - .5, g.g - .5, g.b - .5) * .35), la = feuerlicht(W, Ne), R = reflect(-V, Ne); float wl = exp(-6. * fract(uBeat * .5 - (z - uHeroS) / 110.)), nv = max(dot(Ne, V), 0.); vec3 col = al * (uSky * 1.5 + la * 1.4 + uKeyC * .5) * (1. - .7 * fu) + al * nt * .8 + al * pow(1. - nv, 3.) * 1.4;
  col += vec3(3.4, .72, .07) * fz * (.30 + 1.5 * wl) * (.5 + g.g) + vec3(2.6, .5, .05) * fx * step(.72, hash(vec2(c.x, 2.))) * (.25 + .9 * wl); gl_FragColor = vec4(fog(col, vP), 1.);
}`;

const g = { ...E.gemein, uFluss: { value: 0 }, uWild: { value: 0 } }, D = { side: THREE.DoubleSide };
export const W13 = { gemein: g, boden: mat(BODEN_V, BODEN, D, g), see: mat(WELT_V, SEE, D, g), fluss: mat(WELT_V, FLUSS, D, g), saeule: mat(SAEULE_V, SAEULE, { ...D, transparent: true, depthWrite: false }, g), ring: mat(WELT_V, RING, D, g), wirbel: mat(WELT_V, WIRBEL, D, g), kupfer: mat(WELT_V, KUPFER, D, g) };
