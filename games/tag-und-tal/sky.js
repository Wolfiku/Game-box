// ── Tag & Tal: Himmel, Licht, Nebelmeer, Berge, Vögel, Glühwürmchen ──────────
import * as THREE from '../../vendor/three/three.module.min.js';
import { NOISE_GLSL, uniforms, hash } from './land.js';

// Ein Tag: 0 = Sonnenaufgang, 0.25 = Mittag, 0.5 = Sonnenuntergang, 0.75 = Mitternacht
const KEYS = [
  //  t     oben       Horizont   Nebel      N-Schatten Licht      Stärke Umgebung   Boden      St.  Wasser tief/flach      Nacht
  [0.00, '#7f95d8', '#ffc7a0', '#ffdcc8', '#c99bb4', '#ffab74', 2.5, '#c3c4f0', '#b98f7c', 1.5, '#2f7f9e', '#6fc4bd', 0.25],
  [0.08, '#7bb4ee', '#ffe9cf', '#fff3e6', '#d6cfe8', '#ffdca6', 3.1, '#cfe2fb', '#b0a080', 1.6, '#2787ae', '#68cdc6', 0],
  [0.25, '#52a6ec', '#d5edf8', '#f8fcff', '#b4cfe9', '#fff2d8', 3.5, '#cfe6ff', '#a8ab80', 1.7, '#1f86b5', '#5fd0cc', 0],
  [0.40, '#69a2dd', '#ffe3a9', '#fff0d2', '#d8b3a2', '#ffca78', 3.3, '#d8dcf2', '#bb9a6c', 1.5, '#2b80a3', '#74c9b8', 0],
  [0.50, '#6267b8', '#ff9d6c', '#ffbd98', '#a66c9b', '#ff8a4c', 2.6, '#b9a9e0', '#a8705f', 1.4, '#3c6796', '#c58f95', 0.35],
  [0.58, '#343f86', '#c07fae', '#8d80bd', '#4d4b8c', '#b79cff', 1.3, '#9a9ce2', '#5c5888', 1.9, '#2a4580', '#6d75b4', 0.85],
  [0.68, '#101d50', '#36559a', '#4d66a8', '#28397a', '#a5c0ff', 1.7, '#7f9ae6', '#3c4678', 2, '#173468', '#3f6da8', 1],
  [0.86, '#122057', '#3b559b', '#50649f', '#2b3a7a', '#a5c0ff', 1.7, '#7f9ae6', '#3c4678', 2, '#173468', '#3f6da8', 1],
  [0.94, '#3d5297', '#d592a2', '#b596bd', '#6a5f9c', '#c9a6e8', 1.2, '#9a98dc', '#6a5a78', 1.5, '#2c5186', '#7f8fbb', 0.7],
  [1.00, '#7f95d8', '#ffc7a0', '#ffdcc8', '#c99bb4', '#ffab74', 2.5, '#c3c4f0', '#b98f7c', 1.5, '#2f7f9e', '#6fc4bd', 0.25]
].map(row => row.map(v => typeof v === 'string' ? new THREE.Color(v) : v));
const NAMES = ['t', 'top', 'horizon', 'mist', 'mistShade', 'sun', 'sunPower', 'hemi', 'hemiGround', 'hemiPower', 'deep', 'shallow', 'night'];

export function daytime(t) {
  t = ((t % 1) + 1) % 1;
  const i = Math.max(1, KEYS.findIndex(k => k[0] > t)), a = KEYS[i - 1], b = KEYS[i];
  let f = (t - a[0]) / (b[0] - a[0]);
  f = f * f * (3 - 2 * f);
  const out = {};
  NAMES.forEach((n, j) => { out[n] = j === 0 ? t : a[j].isColor ? a[j].clone().lerp(b[j], f) : a[j] + (b[j] - a[j]) * f; });
  return out;
}

const FINISH = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

export function createSky(scene) {
  const sun = new THREE.DirectionalLight('#fff', 3), hemi = new THREE.HemisphereLight('#fff', '#888', 1.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.015;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target, hemi);
  scene.fog = new THREE.Fog('#fff', 20, 120);

  const u = {
    uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uShade: { value: new THREE.Color() }, uCenter: { value: new THREE.Vector3() },
    uFar: { value: 120 }, uMoon: { value: new THREE.Vector3() }, uDisc: { value: new THREE.Color() }, ...uniforms
  };
  // ── Himmel ──
  const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: u,
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vDir; uniform vec3 uTop, uHorizon, uShade, uMist, uDisc, uMoon; uniform float uNight, uTime;${NOISE_GLSL}
      void main(){
        vec3 d = normalize(vDir);
        vec3 c = mix(uHorizon, uTop, pow(smoothstep(-.02, .75, d.y), .62));
        float s = max(0., dot(d, uMoon));
        c += uDisc * (pow(s, 6.) * .16 + pow(s, 60.) * .3 + smoothstep(.9986, .9991, s) * 1.6);
        vec2 p = d.xz / (d.y + .18);
        float cl = vnoise(p * 2.1 + uTime * .008) * .55 + vnoise(p * 4.7 - uTime * .011) * .3 + vnoise(p * 10.) * .15;
        c = mix(c, mix(uMist, uDisc, .12), smoothstep(.52, .8, cl) * smoothstep(.02, .22, d.y) * mix(.75, .22, uNight));
        vec2 g = p * 46.; float star = h21(floor(g));
        c += vec3(.9, .95, 1.) * uNight * uNight * step(.965, star) * smoothstep(.32, .0, length(fract(g) - .5)) * (.6 + .4 * sin(uTime * 2. + star * 900.)) * smoothstep(.05, .3, d.y);
        gl_FragColor = vec4(c, 1.); ${FINISH} }`
  }));
  dome.renderOrder = 4; // zuletzt: nur dort rechnen, wo nichts davor liegt
  dome.frustumCulled = false;

  // ── Nebelmeer ──
  const mist = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.ShaderMaterial({
    uniforms: u, depthWrite: true,
    vertexShader: 'varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vP; uniform vec3 uHorizon, uMist, uShade, uDisc, uCenter, uSunDir; uniform float uTime, uFar, uNight;${NOISE_GLSL}
      float fbm(vec2 p){ return vnoise(p) * .5 + vnoise(p * 2.1 + 7.) * .28 + vnoise(p * 4.3 - 3.) * .14 + vnoise(p * 8.9) * .08; }
      void main(){
        vec2 p = vP.xz * .16 + uTime * vec2(.012, .007);
        vec2 q = vec2(vnoise(p + uTime * .01), vnoise(p + 5.2)) * .55;
        float a = fbm(p + q * 1.6), b = fbm(p + q * 1.6 + uSunDir.xz * .16);
        float lit = clamp((a - b) * 3.2 + .5, 0., 1.);
        float far = length(vP - uCenter);
        vec3 c = mix(uShade, uMist, mix(smoothstep(.18, .62, a * .55 + lit * .42), .82, smoothstep(12., 60., far)));
        c += uDisc * .1 * smoothstep(.62, 1., lit);
        c = mix(c, uHorizon, smoothstep(uFar * .18, uFar, far));
        gl_FragColor = vec4(c, 1.); ${FINISH} }`
  }));
  mist.rotation.x = -Math.PI / 2;
  mist.position.y = -0.55;
  mist.renderOrder = -5;

  // ── Berge, die in der Ferne aus dem Nebel ragen ──
  const peakGeo = new THREE.ConeGeometry(1, 1, 18, 9, true).toNonIndexed();
  {
    const p = peakGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      // Grate laufen vom Gipfel bis zum Fuß durch, die Hänge werden nach unten flacher
      const x = p.getX(i), y = p.getY(i) + 0.5, z = p.getZ(i), a = Math.atan2(z, x), top = y > 0.99;
      const e = (1 + 0.24 * Math.sin(a * 3 + 1) + 0.15 * Math.sin(a * 5 + 4 + y * 2) + 0.1 * Math.sin(a * 9)) * (1.3 - 0.5 * y) * (1 + (hash(Math.cos(a) * 3, Math.sin(a) * 3 + y * 7, 5) - 0.5) * 0.16);
      p.setXYZ(i, top ? x : x * e, y + (top || y < 0.01 ? 0 : (hash(Math.cos(a) * 2, Math.sin(a) * 2 + y * 5, 6) - 0.5) * 0.06), top ? z : z * e);
    }
    peakGeo.computeVertexNormals();
  }
  const PEAKS = 60;
  const peaks = new THREE.InstancedMesh(peakGeo, new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: `varying vec3 vP; varying vec3 vN; varying float vH; void main(){ vH = position.y; vN = normalize(mat3(instanceMatrix) * normal);
      vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vP; varying vec3 vN; varying float vH; uniform vec3 uHorizon, uTop, uMist, uShade, uDisc, uCenter, uSunDir; uniform float uFar;
      void main(){
        float l = max(0., dot(normalize(vN), uSunDir));
        vec3 rock = mix(uShade * .62, uTop * .55, .35), snow = mix(uMist, vec3(1.), .25);
        vec3 c = mix(rock, snow, smoothstep(.5, .62, vH + vN.x * .035)) * (.6 + l * .55) + uDisc * l * .12;
        c = mix(c, mix(uMist, uHorizon, .4), smoothstep(6.5, -.6, vP.y) * .95);
        c = mix(c, uHorizon, .78 * smoothstep(uFar * .4, uFar * 1.7, length(vP - uCenter)));
        gl_FragColor = vec4(c, 1.); ${FINISH} }`
  }), PEAKS);
  {
    const m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion();
    for (let i = 0; i < PEAKS; i++) {
      const a = i / PEAKS * Math.PI * 2 * 3.02 + hash(i, 1) * 0.3, d = 95 + hash(i, 2) * 85, h = 9 + hash(i, 3) ** 2 * 21, w = h * (0.6 + hash(i, 4) * 0.45);
      m.compose(new THREE.Vector3(Math.cos(a) * d, -1.5, Math.sin(a) * d), q.setFromEuler(e.set(0, hash(i, 5) * 6, 0)), new THREE.Vector3(w, h, w));
      peaks.setMatrixAt(i, m);
    }
  }
  peaks.frustumCulled = false;
  peaks.renderOrder = -4;
  scene.add(dome, mist, peaks);

  // ── Vögel ──
  const wing = new THREE.BufferGeometry();
  wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .09, 0, 0, -.06, .24, 0, -.05, 0, 0, .09, -.24, 0, -.05, 0, 0, -.06], 3));
  const birdMat = new THREE.MeshBasicMaterial({ color: '#fff', side: THREE.DoubleSide, transparent: true });
  birdMat.onBeforeCompile = s => {
    s.uniforms.uTime = uniforms.uTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y += abs(position.x) * sin(uTime * 9. + float(gl_InstanceID) * 1.7) * .75;');
  };
  const birds = new THREE.InstancedMesh(wing, birdMat, 9);
  birds.frustumCulled = false;
  scene.add(birds);

  // ── Glühwürmchen ──
  const FLIES = 160, flyPos = new Float32Array(FLIES * 3), flyGeo = new THREE.BufferGeometry();
  flyGeo.setAttribute('position', new THREE.BufferAttribute(flyPos, 3));
  const flies = new THREE.Points(flyGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...u, uSize: { value: 1 } },
    vertexShader: `uniform float uTime, uSize; varying float vA; void main(){ float k = position.x * 7.1 + position.z * 3.7; vec3 p = position;
      p += vec3(sin(uTime * .5 + k), sin(uTime * .8 + k * 2.) * .35, cos(uTime * .43 + k * 1.3)) * .22; vA = .5 + .5 * sin(uTime * 1.7 + k * 5.);
      vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; gl_PointSize = uSize / -m.z; }`,
    fragmentShader: `varying float vA; uniform float uNight; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(1., .85, .4) * vA * uNight * smoothstep(.5, 0., d) * 1.3, 1.); }`
  }));
  flies.frustumCulled = false;
  scene.add(flies);
  function placeFlies(spots) { // [x, y, z] der Wald- und Wiesenkacheln
    for (let i = 0; i < FLIES; i++) {
      const s = spots[Math.floor(hash(i, 7) * spots.length)] || [0, -9, 0];
      flyPos.set([s[0] + (hash(i, 8) - 0.5) * 1.6, 0.3 + hash(i, 9) * 0.45, s[2] + (hash(i, 10) - 0.5) * 1.6], i * 3);
    }
    flyGeo.attributes.position.needsUpdate = true;
  }

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(0.42, 0.42, 0.42);
  let now = daytime(0), shadowAt = new THREE.Vector4(1e9);
  return {
    sun, flies, placeFlies, day: () => now,
    // Gibt true zurück, wenn die Schatten neu gerechnet werden müssen
    update(t, time, camera, target, reach) {
      now = daytime(t);
      u.uTop.value.copy(now.top); u.uHorizon.value.copy(now.horizon); u.uShade.value.copy(now.mistShade); u.uDisc.value.copy(now.sun);
      uniforms.uMist.value.copy(now.mist); uniforms.uSky.value.copy(now.horizon).lerp(now.top, 0.75); uniforms.uDeep.value.copy(now.deep); uniforms.uShallow.value.copy(now.shallow);
      uniforms.uSunColor.value.copy(now.sun); uniforms.uNight.value = now.night; uniforms.uTime.value = time;
      scene.fog.color.copy(now.horizon);
      const dist = camera.position.distanceTo(target);
      scene.fog.near = dist + 14; scene.fog.far = dist + 120; u.uFar.value = dist + 105;
      u.uCenter.value.copy(camera.position);
      sun.color.copy(now.sun); hemi.color.copy(now.hemi); hemi.groundColor.copy(now.hemiGround); hemi.intensity = now.hemiPower;

      // Sonne und Mond wandern je einmal über den Himmel, beim Wechsel ist das Licht kurz schwach
      const isSun = now.t < 0.56 || now.t > 0.95, f = isSun ? ((now.t + 0.05) % 1) / 0.61 : (now.t - 0.56) / 0.39;
      const az = 2.5 - f * 2.6, el = (isSun ? 0.4 : 0.62) + Math.sin(f * Math.PI) * 0.62;
      uniforms.uSunDir.value.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el) * 0.9).normalize();
      const low = el - (isSun ? 0.34 : 0.4);
      u.uMoon.value.set(Math.cos(az), low, Math.sin(az)).normalize();
      sun.intensity = now.sunPower * Math.min(1, Math.sin(f * Math.PI) * 5 + 0.05);
      dome.position.copy(camera.position);
      mist.position.x = target.x; mist.position.z = target.z;
      peaks.position.set(target.x * 0.6, 0, target.z * 0.6);

      birds.visible = now.night < 0.5;
      birdMat.opacity = Math.max(0, 1 - now.night * 2);
      birdMat.color.copy(now.mist).lerp(now.sun, 0.2);
      const ba = time * 0.16;
      for (let i = 0; i < 9; i++) {
        const row = Math.ceil(i / 2) * 0.28, sidePos = (i % 2 ? 1 : -1) * row, rad = 6.5 + sidePos, ang = ba - row * 0.1;
        M.compose(V.set(target.x + Math.cos(ang) * rad, 2.3 + Math.sin(time * 0.4 + i) * 0.16, target.z + Math.sin(ang) * rad * 0.8), Q.setFromEuler(E.set(0, -ang, 0)), S);
        birds.setMatrixAt(i, M);
      }
      birds.instanceMatrix.needsUpdate = true;
      flies.visible = now.night > 0.3;

      // Schattenbereich folgt dem Blick, aber nur in Schritten
      const span = Math.min(26, reach), d = uniforms.uSunDir.value;
      if (Math.abs(shadowAt.x - target.x) + Math.abs(shadowAt.z - target.z) < span * 0.1 && Math.abs(shadowAt.y - t) < 0.0015 && Math.abs(shadowAt.w - span) < span * 0.12) return false;
      shadowAt.set(target.x, t, target.z, span);
      sun.target.position.copy(target);
      sun.position.copy(target).addScaledVector(d, 40);
      const c = sun.shadow.camera;
      c.left = c.bottom = -span; c.right = c.top = span; c.near = 5; c.far = 80;
      c.updateProjectionMatrix();
      return true;
    }
  };
}
