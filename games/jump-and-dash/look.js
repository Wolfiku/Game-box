// ── Lichtstimmung je Halle ────────────────────────────────────────────────────
// Farben linear. Am Tor zwischen zwei Hallen wird übergeblendet.
import { THREE, U, M } from './gl.js';
import { smooth } from './path.js';

const L = {
  nacht: { fogA: [.010, .010, .014], fogB: [.075, .040, .020], fogD: .0052, sky: [.030, .034, .050], ground: [.022, .016, .012], key: [.1, .35, -.9], keyC: [.30, .15, .06], env: [.30, .20, .14], ceil: [.02, .02, .03], wall: [.02, .02, .03], box: [22, -10, 24, 16], accent: [.10, .035, .01], rim: [1.1, .55, .22], mote: [1.9, .95, .4], moteV: [0, .5, 0], size: 1.2, tint: [1.03, 1, .97], hero: [.1, .08, .06] },
  montage: { fogA: [.20, .145, .095], fogB: [.95, .60, .30], fogD: .0040, sky: [.34, .30, .27], ground: [.13, .11, .11], key: [.75, .6, .2], keyC: [.62, .42, .22], env: [1, .84, .62], ceil: [2.4, 1.8, 1.1], wall: [2.4, 1.4, .6], box: [22, -10, 24, 16], accent: [3.2, 1.35, .32], rim: [.34, .24, .15], mote: [1.0, .72, .4], moteV: [0, .25, 0], size: 1, tint: [1.04, 1, .95], hero: [.5, .38, .25] },
  presse: { fogA: [.055, .095, .09], fogB: [.20, .38, .33], fogD: .0052, sky: [.24, .33, .31], ground: [.10, .10, .08], key: [-.3, .85, .3], keyC: [.30, .42, .38], env: [.8, 1, .92], ceil: [1.5, 2.1, 1.8], wall: [2.3, .85, .2], box: [20, -14, 30, 16], accent: [3.1, 2.1, .25], rim: [.16, .28, .25], mote: [2.0, .8, .22], moteV: [0, -1.4, 0], size: 1, tint: [.98, 1.02, .98], hero: [.42, .42, .32] },
  guss: { fogA: [.17, .045, .018], fogB: [.95, .24, .05], fogD: .0048, sky: [.17, .13, .13], ground: [1.0, .30, .07], key: [.2, -.9, .2], keyC: [.75, .22, .04], env: [1, .52, .26], ceil: [.55, .3, .2], wall: [3, .95, .2], box: [34, -16, 56, 16], accent: [3.6, 1.0, .16], rim: [.62, .20, .06], mote: [3.4, 1.15, .22], moteV: [0, 2.6, 0], size: 1.5, tint: [1.05, .97, .92], hero: [.4, .38, .36] },
  kern: { fogA: [.02, .085, .10], fogB: [.14, .55, .60], fogD: .0050, sky: [.26, .36, .38], ground: [.14, .22, .24], key: [0, 1, 0], keyC: [.16, .3, .32], env: [.72, 1, 1], ceil: [.8, 2.2, 2.3], wall: [.7, 2.2, 2.3], box: [30, -30, 30, 16], accent: [.35, 2.6, 2.8], rim: [.10, .36, .40], mote: [.5, 1.9, 2.0], moteV: [0, .4, 0], size: 1.1, tint: [.96, 1.01, 1.02], hero: [.5, .46, .4] },
  rohr: { fogA: [.10, .015, .035], fogB: [.72, .10, .16], fogD: .0068, sky: [.28, .16, .19], ground: [.20, .09, .11], key: [0, 1, .2], keyC: [.24, .08, .10], env: [1, .5, .52], ceil: [2.6, .5, .55], wall: [2.6, .5, .55], box: [10, -9, 10, 12], accent: [3.4, .55, .5], rim: [.42, .10, .13], mote: [2.0, .5, .5], moteV: [0, 0, 0], size: 1.1, tint: [1.03, .97, .99], hero: [.5, .45, .4] },
  lager: { fogA: [.46, .48, .50], fogB: [.90, .92, .92], fogD: .0052, sky: [.74, .77, .80], ground: [.34, .33, .32], key: [.35, .9, .25], keyC: [.72, .70, .64], env: [1, 1, 1], ceil: [2.4, 2.4, 2.3], wall: [1.2, 1.2, 1.2], box: [15, -60, 34, 16], accent: [3.2, .95, .12], rim: [.16, .17, .18], mote: [.5, .5, .5], moteV: [0, .2, 0], size: .8, tint: [1, 1, 1], hero: [.12, .1, .08] },
  turbine: { fogA: [.05, .062, .022], fogB: [.40, .50, .12], fogD: .0056, sky: [.29, .32, .24], ground: [.15, .17, .10], key: [.2, .9, .3], keyC: [.32, .36, .2], env: [.95, 1, .74], ceil: [1.9, 2.3, .5], wall: [1.9, 2.3, .5], box: [27, -27, 27, 16], accent: [2.0, 2.8, .25], rim: [.24, .30, .08], mote: [1.0, 1.3, .3], moteV: [0, .2, 0], size: 1, tint: [1, 1.02, .95], hero: [.46, .44, .36] },
  tor: { fogA: [.42, .33, .24], fogB: [1.55, 1.12, .74], fogD: .0044, sky: [.56, .50, .45], ground: [.26, .21, .17], key: [-.2, .7, -.6], keyC: [.85, .62, .38], env: [1, .9, .74], ceil: [2.5, 2.1, 1.5], wall: [2.6, 1.9, 1.1], box: [20, -7, 34, 14], accent: [3.2, 2.0, .7], rim: [.44, .34, .22], mote: [1.3, 1, .6], moteV: [0, .2, 0], size: 1.1, tint: [1.02, 1, .97], hero: [.3, .24, .18] },
  draussen: { fogA: [.13, .075, .17], fogB: [.40, .15, .17], fogD: .00046, sky: [.21, .16, .32], ground: [.16, .075, .08], key: [.13, .22, -.97], keyC: [1.9, .74, .26], env: [1, .56, .42], ceil: [.22, .12, .2], wall: [.3, .14, .12], box: [60, -40, 90, 40], accent: [4.2, 1.6, .34], rim: [.95, .40, .18], mote: [1.2, .55, .22], moteV: [.8, .2, 0], size: .8, tint: [1.03, 1, 1], hero: [.3, .22, .18], sun: [1.35, .42, .10] }
};
for (const z of Object.values(L)) z.sun ??= [0, 0, 0];
const V = (u, a, b, f, k = 1) => u.value.set((a[0] + (b[0] - a[0]) * f) * k, (a[1] + (b[1] - a[1]) * f) * k, (a[2] + (b[2] - a[2]) * f) * k);
const n = (a, b, f) => a + (b - a) * f;
export const tint = new THREE.Vector3(1, 1, 1);

export function setLook(from, to, f, rot, sunWorld) { // rot: Drehung der Halle um die Hochachse
  const a = L[from], b = L[to]; f = smooth(f);
  V(U.uFogA, a.fogA, b.fogA, f); V(U.uFogB, a.fogB, b.fogB, f); U.uFogD.value = n(a.fogD, b.fogD, f); V(U.uSky, a.sky, b.sky, f); V(U.uGround, a.ground, b.ground, f);
  V(U.uKey, a.key, b.key, f); V(U.uKeyC, a.keyC, b.keyC, f); V(U.uEnvC, a.env, b.env, f); V(U.uCeil, a.ceil, b.ceil, f); V(U.uWall, a.wall, b.wall, f); V(U.uAccent, a.accent, b.accent, f); V(U.uRim, a.rim, b.rim, f); V(U.uHeroC, a.hero, b.hero, f); V(U.uSunC, a.sun, b.sun, f);
  U.uBox.value.set(...a.box.map((v, i) => n(v, b.box[i], f))); V({ value: tint }, a.tint, b.tint, f);
  V(M.mote.uniforms.uMoteC, a.mote, b.mote, f); V(M.mote.uniforms.uMoteDir, f < .5 ? a.moteV : b.moteV, f < .5 ? a.moteV : b.moteV, 0); M.mote.uniforms.uSize.value = n(a.size, b.size, f);
  const c = Math.cos(rot), s = Math.sin(rot), k = U.uKey.value; // Lichtrichtung hängt an der Halle, nicht an der Welt
  k.set(k.x * c + k.z * s, k.y, -k.x * s + k.z * c).normalize(); U.uEnvR.value.set(c, s); if (sunWorld) U.uSun.value.copy(sunWorld);
}
