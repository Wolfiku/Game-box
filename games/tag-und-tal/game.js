// ── Tag & Tal: Spiel ─────────────────────────────────────────────────────────
// Three.js liegt lokal in vendor/ und wird vom Service Worker mitgespeichert: läuft ohne Internet.

import * as THREE from '../../vendor/three/three.module.min.js';
import * as L from './logic.js';
import { A, buildTile, setSeed, toGeometry, landMaterial, hexToWorld, worldToHex, spot, uniforms } from './land.js';
import { createSky, daytime } from './sky.js';
import { createWonder, INFO } from './wonders.js';
import { createSound } from './sound.js';

// Als Hintergrund in der Game-Box (index.html?szene=start oder =voll): nur die Landschaft, ohne Bedienung, ohne Ton, ohne Speichern
const SCENE = new URLSearchParams(location.search).get('szene');
if (SCENE) document.documentElement.classList.add('in-szene');
const $ = id => document.getElementById(id);
const KEY = 'tagundtal_v1', MAX_VALLEYS = 8, DAY = 40; // so viele Kacheln dauert ein Tag
const TYPE = { w: ['Wald', '#3f8f46'], s: ['Wasser', '#2787ae'], d: ['Dorf', '#d9533f'], f: ['Feld', '#d99a1c'], g: ['Wiese', '#6fa82f'] };
const ICON = t => `<svg style="--c:${TYPE[t][1]}"><use href="#i-${t}"/></svg>`;
const nf = n => n.toLocaleString('de-DE');
if (parent !== window) document.documentElement.classList.add('in-box'); // dort sitzt oben rechts der Menüknopf der Game-Box
const calm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches || parent.document.documentElement.classList.contains('calm'); } catch { return false; } };

// ── Spielstand ───────────────────────────────────────────────────────────────
const save = { worlds: [], best: 0, bestTiles: 0, book: {}, stats: { tiles: 0, perfect: 0, wishes: 0, journeys: 0 }, music: true, seen: {} };
try {
  const old = JSON.parse(localStorage.getItem(KEY));
  if (old) Object.assign(save, old, { stats: { ...save.stats, ...old.stats } });
} catch { /* neuer Spielstand */ }
const store = () => { if (SCENE) return; try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* Speicher voll: weiterspielen geht trotzdem */ } };
const FRONT = ['Birken', 'Nebel', 'Lerchen', 'Mond', 'Hasel', 'Sommer', 'Silber', 'Kranich', 'Honig', 'Linden', 'Wolken', 'Amsel', 'Morgen', 'Moos', 'Sternen', 'Apfel'];
const BACK = ['tal', 'grund', 'au', 'winkel', 'feld', 'bach', 'hain', 'weiler'];
const valleyName = seed => FRONT[Math.abs(seed) % 16] + BACK[Math.abs(seed >> 4) % 8];

// ── Grafik ───────────────────────────────────────────────────────────────────
const canvas = $('view');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch (e) { $('fail').hidden = false; throw e; }
renderer.setClearColor(0, 0);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.94;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
let quality = Math.min(devicePixelRatio || 1, SCENE ? 1.25 : 2);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, 0.5, 600);
const sky = createSky(scene), land = landMaterial(), sound = createSound();
let shadowsDirty = true;
function resize() {
  renderer.setPixelRatio(quality);
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 0.8 ? 48 : camera.aspect < 1.1 ? 40 : 34;
  camera.updateProjectionMatrix();
  thumbsDirty = true;
}
let thumbsDirty = true;

// Kacheln in Blöcken zusammengefasst: 9 Kacheln = 1 Zeichenaufruf
// Jede Kachel gibt es fein (Stufe 0) und leicht (Stufe 1). In der Ferne reicht die leichte
const chunks = new Map(), FAR = 15;
const levelAt = (x, z) => Math.hypot(x - camera.position.x, z - camera.position.z, camera.position.y) > FAR ? 1 : 0;
function updateDetail() { // pro Bild höchstens eine Kachel nachrechnen, damit nichts ruckelt
  for (const c of chunks.values()) {
    if (!c.mesh) continue;
    const s = c.mesh.geometry.boundingSphere, d = Math.max(0, camera.position.distanceTo(s.center) - 1.5), want = d > FAR + 1 ? 1 : d < FAR - 1 ? 0 : c.level;
    if (want === c.level) continue;
    const missing = [...c.parts.values()].find(p => !p.data[want]);
    if (missing) { missing.data[want] = missing.build(want); return; }
    c.level = want; c.dirty = true;
    flushChunks();
    return;
  }
}
const chunkKey = k => { const [q, r] = L.unkey(k); return `${Math.floor(q / 3)},${Math.floor(r / 3)}`; };
function addPart(k, tile, clear) {
  const [q, r] = L.unkey(k), [x, z] = hexToWorld(q, r), id = chunkKey(k);
  if (!chunks.has(id)) chunks.set(id, { parts: new Map(), mesh: null, dirty: true, level: levelAt(x, z) });
  const c = chunks.get(id);
  const part = { data: [], x, z, tile, build: lite => buildTile(tile, q, r, { clear, lite: !!lite }) };
  part.data[c.level] = part.build(c.level);
  c.parts.set(k, part);
  c.dirty = true;
}
function removePart(k) {
  const c = chunks.get(chunkKey(k));
  if (c?.parts.delete(k)) c.dirty = true;
}
function flushChunks() {
  for (const [id, c] of chunks) {
    if (!c.dirty) continue;
    c.dirty = false;
    shadowsDirty = true;
    c.mesh?.geometry.dispose();
    if (!c.parts.size) { if (c.mesh) scene.remove(c.mesh); chunks.delete(id); continue; }
    const geometry = toGeometry([...c.parts.values()].map(p => ({ x: p.x, z: p.z, data: p.data[c.level] ??= p.build(c.level) })));
    if (c.mesh) c.mesh.geometry = geometry;
    else { c.mesh = new THREE.Mesh(geometry, land); c.mesh.castShadow = c.mesh.receiveShadow = true; scene.add(c.mesh); }
  }
}

// ── Wunder in der Landschaft ──
const wonders = new Map(); // id -> { root, tick, k, born }
const SPOT = { schiff: 's', hirsch: 'w', ballon: 'f' };
const clearFor = (id, k, tile) => { const p = spot(tile, ...L.unkey(k), SPOT[id]); return { ...p, r: INFO[id].clear }; };
const clearAt = k => { const w = world.wonders.find(x => x.k === k && INFO[x.id].clear); return w ? clearFor(w.id, k, world.tiles[k]) : null; };
function addWonder(id, k, born) {
  const p = clearFor(id, k, world.tiles[k]), [x, z] = hexToWorld(...L.unkey(k)), w = createWonder(id, land);
  w.root.position.set(x + p.x, id === 'ballon' || id === 'regenbogen' || id === 'polarlicht' ? 0.1 : p.y, z + p.z);
  scene.add(w.root);
  wonders.set(id, { ...w, k, born });
}
function dropWonder(id) {
  const w = wonders.get(id);
  w.root.traverse(o => { o.geometry?.dispose(); if (o.material && o.material !== land) o.material.dispose(); });
  scene.remove(w.root);
  wonders.delete(id);
  shadowsDirty = true;
}

// ── Freie Plätze ──
const MAX_SLOTS = 3000;
const slotMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 6).rotateZ(Math.PI / 6).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { uTime: { value: 0 }, uShow: { value: 0 } },
  vertexShader: 'attribute float kind; varying float vK; varying vec2 vP; void main(){ vK = kind; vP = position.xz; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }',
  fragmentShader: `varying float vK; varying vec2 vP; uniform float uTime, uShow; void main(){
    vec2 p = abs(vP); float d = max(p.x, p.x * .5 + p.y * .8660254) / .8660254;
    float line = smoothstep(.8, .84, d) * smoothstep(.93, .89, d), fill = smoothstep(.91, .2, d);
    float gold = step(.5, vK), pulse = .82 + .18 * sin(uTime * 2.4);
    vec3 c = mix(vec3(1.), vec3(1., .78, .25), gold);
    gl_FragColor = vec4(c, uShow * (line * mix(.5, 1., gold) * mix(1., pulse, gold) + fill * mix(.07, .26 * pulse, gold)));
  #include <colorspace_fragment>
  }`
}), MAX_SLOTS);
const slotKind = new THREE.InstancedBufferAttribute(new Float32Array(MAX_SLOTS), 1);
slotMesh.geometry.setAttribute('kind', slotKind);
slotMesh.frustumCulled = false;
slotMesh.renderOrder = 2;
scene.add(slotMesh);
let slots = [];
function refreshSlots() {
  slots = world.over ? [] : L.slots(world).slice(0, MAX_SLOTS);
  const m = new THREE.Matrix4(), tile = world.queue[0]?.e;
  slots.forEach((k, i) => {
    const [x, z] = hexToWorld(...L.unkey(k));
    slotMesh.setMatrixAt(i, m.makeTranslation(x, -0.2, z));
    const b = tile && L.bestTurn(world, k, tile);
    slotKind.array[i] = b && b.have > 1 && b.match === b.have ? 1 : 0;
  });
  slotMesh.count = slots.length;
  slotMesh.instanceMatrix.needsUpdate = slotKind.needsUpdate = true;
}

// ── Die Kachel in der Hand ──
const ghost = new THREE.Group(), ghostTile = new THREE.Mesh(new THREE.BufferGeometry(), land), dots = [];
ghostTile.castShadow = ghostTile.receiveShadow = true;
ghost.add(ghostTile);
for (let i = 0; i < 6; i++) {
  const d = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), new THREE.MeshBasicMaterial({ toneMapped: false, depthTest: false, transparent: true }));
  d.position.set(Math.cos(i * Math.PI / 3) * A * 1.02, 0.24, Math.sin(i * Math.PI / 3) * A * 1.02);
  d.renderOrder = 5;
  dots.push(d); ghost.add(d);
}
ghost.visible = false;
scene.add(ghost);
const GOLD = new THREE.Color('#ffc936'), NOPE = new THREE.Color('#e9523f');
let picked = null, rot = 0, spin = 0, lift = 0; // Platz, Drehung, Dreh-Animation, Höhe
function showGhost() {
  const tile = L.turn(world.queue[0].e, rot), [q, r] = L.unkey(picked), [x, z] = hexToWorld(q, r);
  ghostTile.geometry.dispose();
  ghostTile.geometry = toGeometry([{ data: buildTile(tile, q, r), x: 0, z: 0 }]);
  ghost.position.set(x, lift, z);
  ghost.visible = true;
  L.fit(world, picked, tile).dirs.forEach((ok, i) => { dots[i].visible = ok !== null; dots[i].material.color.copy(ok ? GOLD : NOPE); dots[i].scale.setScalar(ok ? 1 : 0.75); });
  shadowsDirty = true;
}
function pick(k) {
  if (!world.queue.length || mode !== 'play') return;
  if (picked === k) return turn(1);
  finishDrop();
  picked = k;
  // Gleich passend gedreht: überlegt wird, wohin, nicht, wie oft man tippen muss
  const best = L.bestTurn(world, k, world.queue[0].e);
  if (L.fit(world, k, L.turn(world.queue[0].e, rot)).match < best.match) rot = best.rot;
  spin = 0; lift = 0.75;
  showGhost();
  $('act').classList.add('on'); $('now').classList.add('placed');
  sound.select();
  thumbsDirty = true;
  tutor('turn');
}
function unpick() {
  picked = null;
  ghost.visible = false;
  shadowsDirty = true;
  $('act').classList.remove('on'); $('now').classList.remove('placed');
}
function turn(by) {
  if (!world?.queue.length || mode !== 'play') return;
  rot = (rot + by + 6) % 6;
  spin += by * Math.PI / 3;
  sound.turn();
  if (picked) showGhost();
  thumbsDirty = true;
}

// ── Setzen ──
let drop = null, undos = [];
function remember() { undos.push(JSON.stringify(world)); if (undos.length > (world.left === null ? 30 : 1)) undos.shift(); }
function placeNow() {
  if (!picked || mode !== 'play') return;
  const k = picked, night = daytime(dayGoal()).night > 0.6;
  remember();
  const res = L.place(world, k, rot, night);
  drop = { k, t: 0, res, from: ghost.position.y };
  dots.forEach(d => { d.visible = false; });
  picked = null;
  $('act').classList.remove('on');
  sound.place(res.match);
  save.stats.tiles++; save.stats.perfect += res.perfect.length; save.stats.wishes += res.wishes.length;
  for (const w of res.wonders) save.book[w.id] ??= Date.now();
  if (world.over) finishWorld();
  rot = 0;
  keep();
  refreshSlots(); refreshHud(true);
  goal.x += (ghost.position.x - goal.x) * 0.3; goal.z += (ghost.position.z - goal.z) * 0.3; // der Blick wandert mit
  setTimeout(() => celebrate(res), 230);
}
function finishDrop() { // Kachel ist gelandet und wird Teil der Landschaft
  if (!drop) return;
  const { k, res } = drop;
  drop = null;
  ghost.visible = false;
  addPart(k, world.tiles[k] || res.tile, world.tiles[k] ? clearAt(k) : null);
  flushChunks();
  settleFlies();
}
function celebrate(res) {
  if (!world.tiles[res.k]) return; // schon zurückgenommen
  const at = k => { const [x, z] = hexToWorld(...L.unkey(k)); return [x, 0.5, z]; };
  if (res.points) pop(at(res.k), `+${res.points}`);
  if (res.bonus && world.left !== null) pop(at(res.k), `+${res.bonus} ${res.bonus === 1 ? 'Kachel' : 'Kacheln'}`, 'gift', 38);
  res.dirs.forEach((ok, i) => { if (ok) burst(at(res.k)[0] + Math.cos(i * Math.PI / 3) * A, 0.12, at(res.k)[2] + Math.sin(i * Math.PI / 3) * A, 7, GOLD, 0.7); });
  for (const k of res.perfect) { const [x, , z] = at(k); for (let i = 0; i < 30; i++) burst(x + Math.cos(i / 30 * 6.283) * 0.9, 0.1, z + Math.sin(i / 30 * 6.283) * 0.9, 1, GOLD, 1.5); }
  for (const w of res.wishes) { const [x, , z] = at(w.k); burst(x, 0.5, z, 34, new THREE.Color(TYPE[w.t][1]).lerp(new THREE.Color('#fff'), 0.35), 1.6); }
  if (res.wonders.length) {
    for (const w of res.wonders) {
      if (INFO[w.id].clear) addPart(w.k, world.tiles[w.k], clearAt(w.k));
      addWonder(w.id, w.k, clock);
      const [x, , z] = at(w.k);
      burst(x, 0.4, z, 60, new THREE.Color('#fff3c4'), 2.4);
    }
    const first = res.wonders[0], [x, , z] = at(first.k);
    goal.x = x; goal.z = z; goal.dist = Math.min(goal.dist, 12);
    banner(res.wonders.map(w => INFO[w.id].name).join(' und '), INFO[first.id].text);
    sound.wonder();
  } else if (res.perfect.length) sound.perfect();
  else if (res.wishes.length) sound.wish();
  if (res.wishes.length && world.left !== null) tutor('wishdone'); else if (world.wishes.length) tutor('wish');
  if (res.perfect.length && !res.wonders.length) tutor('perfect');
  refreshHud();
}
function undo() {
  if (!undos.length || mode !== 'play') return;
  finishDrop(); unpick();
  const i = save.worlds.indexOf(world);
  world = JSON.parse(undos.pop());
  if (i >= 0) save.worlds[i] = world;
  matchScene();
  rot = 0;
  keep(); refreshSlots(); refreshHud(true);
  sound.select();
}
// Grafik an den Spielstand angleichen (nach Zurücknehmen)
function matchScene() {
  for (const id of [...wonders.keys()]) if (!world.wonders.some(w => w.id === id)) { const k = wonders.get(id).k; dropWonder(id); if (world.tiles[k]) addPart(k, world.tiles[k], clearAt(k)); }
  for (const c of [...chunks.values()]) for (const k of [...c.parts.keys()]) if (!world.tiles[k]) removePart(k);
  flushChunks();
  settleFlies();
}

// ── Tal laden ────────────────────────────────────────────────────────────────
let world = null, loading = [], mode = 'menu'; // menu | play | vista | end
function clearScene() {
  for (const id of [...wonders.keys()]) dropWonder(id);
  for (const c of chunks.values()) if (c.mesh) { c.mesh.geometry.dispose(); scene.remove(c.mesh); }
  chunks.clear();
  drop = null; picked = null; ghost.visible = false; undos = [];
  shadowsDirty = true;
}
function openWorld(w, fresh = false) {
  clearScene();
  world = w;
  setSeed(w.seed0 ??= Math.abs(w.seed)); smallGeo.clear();
  const [cx, cz] = center();
  loading = [...world.order].sort((a, b) => dist2(a, cx, cz) - dist2(b, cx, cz));
  goal.x = cam.x = cx; goal.z = cam.z = cz;
  day = dayGoal() - (fresh ? 0 : 0.02);
  rot = 0;
  refreshSlots(); refreshHud(true); settleFlies();
}
const dist2 = (k, x, z) => { const [a, b] = hexToWorld(...L.unkey(k)); return (a - x) ** 2 + (b - z) ** 2; };
function center() {
  let x = 0, z = 0;
  for (const k of world.order) { const p = hexToWorld(...L.unkey(k)); x += p[0]; z += p[1]; }
  return [x / world.order.length, z / world.order.length];
}
const radius = () => { const [x, z] = center(); return Math.sqrt(Math.max(...world.order.map(k => dist2(k, x, z)))) + 1.5; };
function loadSome(budget) {
  const end = performance.now() + budget;
  while (loading.length && performance.now() < end) {
    const k = loading.shift();
    if (!world.tiles[k]) continue;
    addPart(k, world.tiles[k], clearAt(k));
    for (const w of world.wonders) if (w.k === k && !wonders.has(w.id)) addWonder(w.id, k, -9);
  }
  flushChunks();
}
function settleFlies() {
  const spots = world.order.filter(k => /[wg]/.test(world.tiles[k])).slice(-140).map(k => { const [x, z] = hexToWorld(...L.unkey(k)); return [x, 0, z]; });
  sky.placeFlies(spots);
}
// Das Tal im Menü, solange es noch kein eigenes gibt
function showcase() {
  const w = L.newWorld('frei', 20261);
  let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  while (w.order.length < 92) {
    // nah an der Mitte bleiben, damit eine runde Insel entsteht
    let best = null;
    for (const k of L.slots(w)) {
      const b = L.bestTurn(w, k, w.queue[0].e), v = b.match * 2 - (b.have - b.match) * 4 - Math.sqrt(dist2(k, 0, 0)) * 0.9 + (b.have === 6 && b.match === 6 ? 9 : 0) + rnd() * 0.5;
      if (!best || v > best.v) best = { k, rot: b.rot, v };
    }
    L.place(w, best.k, best.rot, false);
  }
  w.demo = true;
  return w;
}

// ── Kamera und Tageszeit ─────────────────────────────────────────────────────
const cam = { x: 0, z: 0, dist: 14, yaw: 0.5, pitch: 0.8 }, goal = { x: 0, z: 0, dist: 14, yaw: 0.5 };
let tilt = 0.2, day = 0.06, clock = 0, vistaDay = null;
const dayGoal = () => world.demo ? 0.43 : 0.07 + (world.order.length - 1) / DAY;
const MIN = 5.5, MAX = 36;
function moveCamera(dt) {
  if (mode === 'menu' || mode === 'vista' || mode === 'end') { if (!calm()) goal.yaw += dt * 0.045; }
  const wide = innerWidth > 760 && (mode === 'menu' || mode === 'end');
  const f = 1 - Math.exp(-dt * 9), slow = 1 - Math.exp(-dt * 3.5);
  cam.x += (goal.x - cam.x) * f; cam.z += (goal.z - cam.z) * f; cam.dist += (goal.dist - cam.dist) * slow; cam.yaw += (goal.yaw - cam.yaw) * f;
  const zoom = Math.min(1, Math.max(0, (cam.dist - MIN) / (MAX - MIN)));
  const pitch = mode === 'vista' ? tilt : mode === 'play' ? 0.62 + zoom * 0.45 : 0.3;
  cam.pitch += (pitch - cam.pitch) * slow;
  const c = Math.cos(cam.pitch);
  camera.position.set(cam.x + Math.sin(cam.yaw) * c * cam.dist, Math.sin(cam.pitch) * cam.dist, cam.z + Math.cos(cam.yaw) * c * cam.dist);
  camera.lookAt(cam.x, 0, cam.z);
  // Im Menü sitzt das Tal rechts neben dem Text
  if (SCENE === 'voll' && innerWidth > 760) camera.clearViewOffset();
  else if (wide) camera.setViewOffset(innerWidth, innerHeight, -innerWidth * 0.17, innerHeight * -0.04, innerWidth, innerHeight);
  else if (innerWidth <= 760 && mode !== 'play' && mode !== 'vista') camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.2, innerWidth, innerHeight);
  else if (mode === 'play') camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.05, innerWidth, innerHeight);
  else camera.clearViewOffset();
  camera.updateMatrixWorld();
}
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
function groundAt(x, y) {
  ray.setFromCamera(ndc.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), camera);
  return ray.ray.intersectPlane(plane, hit) && ray.ray.origin.distanceTo(hit) < 160 ? { x: hit.x, z: hit.z } : null;
}
function clampGoal() {
  const [cx, cz] = center(), r = radius() + 1, d = Math.hypot(goal.x - cx, goal.z - cz);
  if (d > r) { goal.x = cx + (goal.x - cx) / d * r; goal.z = cz + (goal.z - cz) / d * r; }
  goal.dist = Math.min(MAX, Math.max(MIN, goal.dist));
}

// ── Finger und Maus ──────────────────────────────────────────────────────────
const touches = new Map();
let gesture = null;
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => {
  sound.start();
  if (mode !== 'play' && mode !== 'vista') return;
  try { canvas.setPointerCapture(e.pointerId); } catch { /* Zeiger schon wieder weg */ }
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (touches.size === 1) gesture = { x: e.clientX, y: e.clientY, moved: false, orbit: e.button === 2 || e.button === 1 || e.shiftKey };
  else { gesture.moved = true; gesture.pair = null; }
});
canvas.addEventListener('pointermove', e => {
  const t = touches.get(e.pointerId);
  if (!t) return;
  const px = t.x, py = t.y;
  t.x = e.clientX; t.y = e.clientY;
  if (touches.size === 1) {
    if (!gesture.moved && Math.hypot(t.x - gesture.x, t.y - gesture.y) < (e.pointerType === 'mouse' ? 5 : 10)) return;
    gesture.moved = true;
    if (gesture.orbit || mode === 'vista') { goal.yaw -= (t.x - px) * 0.006; if (mode === 'vista') tilt = Math.min(1.2, Math.max(0.1, tilt + (t.y - py) * 0.004)); else { goal.dist *= 1 + (t.y - py) * 0.003; clampGoal(); } return; }
    const a = groundAt(px, py), b = groundAt(t.x, t.y);
    if (!a || !b) return;
    const dx = a.x - b.x, dz = a.z - b.z, n = Math.hypot(dx, dz), cap = Math.min(1, 3 / (n || 1));
    goal.x += dx * cap; goal.z += dz * cap;
    clampGoal();
    cam.x = goal.x; cam.z = goal.z;
  } else if (touches.size === 2) {
    const [p, q] = [...touches.values()], now = { d: Math.hypot(p.x - q.x, p.y - q.y), a: Math.atan2(q.y - p.y, q.x - p.x), x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, was = gesture.pair;
    gesture.pair = now;
    if (!was) return;
    goal.dist *= was.d / Math.max(20, now.d);
    cam.dist = Math.min(MAX, Math.max(MIN, goal.dist));
    let da = now.a - was.a;
    if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2;
    goal.yaw += da; cam.yaw = goal.yaw;
    const a = groundAt(was.x, was.y), b = groundAt(now.x, now.y);
    if (a && b && mode === 'play') { goal.x += a.x - b.x; goal.z += a.z - b.z; cam.x = goal.x; cam.z = goal.z; }
    clampGoal();
  }
});
function lift2(e) {
  if (!touches.delete(e.pointerId)) return;
  if (gesture) gesture.pair = null;
  if (touches.size || !gesture || gesture.moved || gesture.orbit || e.type === 'pointercancel' || mode !== 'play') return;
  tapAt(e.clientX, e.clientY);
}
canvas.addEventListener('pointerup', lift2);
canvas.addEventListener('pointercancel', lift2);
canvas.addEventListener('wheel', e => { e.preventDefault(); if (mode === 'menu') return; goal.dist *= Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.0022); clampGoal(); }, { passive: false });

function slotNear(x, y, reach = 1.15) {
  const p = groundAt(x, y);
  if (!p) return null;
  const k = L.key(...worldToHex(p.x, p.z));
  if (slots.includes(k)) return k;
  let best = null, d = reach ** 2; // knapp daneben zählt auch
  for (const s of slots) { const v = dist2(s, p.x, p.z); if (v < d) { d = v; best = s; } }
  return world.tiles[k] && d > 0.9 ? null : best;
}
function tapAt(x, y) {
  if (loading.length) return;
  // Die schwebende Kachel liegt etwas höher: erst prüfen, ob sie gemeint ist
  if (picked) { const s = project([ghost.position.x, ghost.position.y, ghost.position.z]), e = project([ghost.position.x + Math.cos(cam.yaw) * 0.8, ghost.position.y, ghost.position.z - Math.sin(cam.yaw) * 0.8]); if (Math.hypot(s.x - x, s.y - y) < Math.abs(e.x - s.x)) return turn(1); }
  const k = slotNear(x, y);
  if (k) pick(k); else if (picked) unpick();
}
// Kachel direkt aus der Leiste ins Tal ziehen
let dragging = null;
$('now').addEventListener('pointerdown', e => { sound.start(); dragging = { x: e.clientX, y: e.clientY, moved: false }; $('now').setPointerCapture(e.pointerId); });
$('now').addEventListener('pointermove', e => {
  if (!dragging || (!dragging.moved && Math.hypot(e.clientX - dragging.x, e.clientY - dragging.y) < 22)) return;
  dragging.moved = true;
  const k = slotNear(e.clientX, e.clientY - (e.pointerType === 'mouse' ? 0 : 50), 2.2);
  if (k && k !== picked) pick(k);
});
const endDrag = () => { if (dragging && !dragging.moved) turn(1); dragging = null; };
$('now').addEventListener('pointerup', endDrag);
$('now').addEventListener('pointercancel', () => { dragging = null; });

// ── Tastatur und Controller ──────────────────────────────────────────────────
function steer(dx, dy) { // nächster freier Platz in Blickrichtung
  if (!slots.length) return;
  const [x, z] = picked ? hexToWorld(...L.unkey(picked)) : [goal.x, goal.z], c = Math.cos(cam.yaw), s = Math.sin(cam.yaw);
  const wx = dx * c + dy * s, wz = -dx * s + dy * c;
  let best = null, score = Infinity;
  for (const k of slots) {
    if (k === picked) continue;
    const [a, b] = hexToWorld(...L.unkey(k)), vx = a - x, vz = b - z, d = Math.hypot(vx, vz), along = (vx * wx + vz * wz) / (d || 1);
    if (picked && along < 0.35) continue;
    const v = d * (2.2 - along);
    if (v < score) { score = v; best = k; }
  }
  if (!best) return;
  pick(best);
  const [a, b] = hexToWorld(...L.unkey(best));
  goal.x += (a - goal.x) * 0.6; goal.z += (b - goal.z) * 0.6;
}
const visibleScreen = () => ['book', 'valleys', 'end', 'menu'].map($).find(s => !s.hidden) || (mode === 'vista' ? $('vista') : null);
function focusMove(by) {
  const list = [...visibleScreen().querySelectorAll('button')].filter(b => b.offsetParent), i = list.indexOf(document.activeElement);
  list[i < 0 ? 0 : (i + by + list.length) % list.length]?.focus();
}
function backOut() {
  if (!$('book').hidden || !$('valleys').hidden) { $('book').hidden = $('valleys').hidden = true; } else if (mode === 'vista') closeVista(); else if (picked) unpick(); else if (mode === 'play') toMenu();
}
function command(name) {
  if (mode !== 'play' || !$('menu').hidden) {
    if (name === 'up' || name === 'left') focusMove(-1); else if (name === 'down' || name === 'right') focusMove(1);
    else if (name === 'ok') document.activeElement?.click?.(); else if (name === 'back') backOut();
    return;
  }
  ({ left: () => steer(-1, 0), right: () => steer(1, 0), up: () => steer(0, -1), down: () => steer(0, 1), ok: () => picked ? placeNow() : steer(0, 0), turn: () => turn(1), turnBack: () => turn(-1), swap: swapNow, undo, back: backOut })[name]?.();
}
const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Enter: 'ok', ' ': 'ok', r: 'turn', e: 'turn', q: 'turnBack', t: 'swap', u: 'undo', z: 'undo', Escape: 'back' };
addEventListener('keydown', e => {
  sound.start();
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target.matches?.('input') && e.key.startsWith('Arrow')) return;
  const name = KEYS[e.key] || KEYS[e.key.toLowerCase()];
  if (!name || (name === 'ok' && mode !== 'play')) return; // im Menü klickt der Browser selbst
  e.preventDefault();
  if (name === 'ok' && e.repeat) return;
  command(name);
});
const held = {};
function pollPad(dt) {
  const g = navigator.getGamepads?.().find(Boolean);
  if (!g) return;
  const now = performance.now(), press = (name, on, repeat) => {
    if (!on) { delete held[name]; return; }
    if (held[name] > now) return;
    held[name] = repeat ? now + (held[name] ? 160 : 380) : Infinity;
    command(name);
  };
  const b = i => g.buttons[i]?.pressed, a = i => g.axes[i] || 0;
  press('left', b(14) || a(0) < -0.55, true); press('right', b(15) || a(0) > 0.55, true); press('up', b(12) || a(1) < -0.55, true); press('down', b(13) || a(1) > 0.55, true);
  press('ok', b(0)); press('back', b(1)); press('turn', b(2) || b(5)); press('turnBack', b(4)); press('swap', b(3));
  if (Math.abs(a(2)) > 0.2) goal.yaw += a(2) * dt * 1.8;
  if (Math.abs(a(3)) > 0.2) { goal.dist *= 1 + a(3) * dt * 1.2; clampGoal(); }
}

// ── Funken ───────────────────────────────────────────────────────────────────
const SPARKS = 500, sp = { pos: new Float32Array(SPARKS * 3), col: new Float32Array(SPARKS * 3), life: new Float32Array(SPARKS), v: new Float32Array(SPARKS * 3), next: 0, alive: 0 };
const sparkGeo = new THREE.BufferGeometry();
sparkGeo.setAttribute('position', new THREE.BufferAttribute(sp.pos, 3)); sparkGeo.setAttribute('color', new THREE.BufferAttribute(sp.col, 3)); sparkGeo.setAttribute('life', new THREE.BufferAttribute(sp.life, 1));
const sparks = new THREE.Points(sparkGeo, new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { uSize: { value: 1 } },
  vertexShader: 'attribute vec3 color; attribute float life; uniform float uSize; varying vec3 vC; varying float vL; void main(){ vC = color; vL = life; vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_PointSize = life > 0. ? uSize * (.35 + life * .65) / -m.z : 0.; }',
  fragmentShader: 'varying vec3 vC; varying float vL; void main(){ vec2 p = abs(gl_PointCoord - .5); float s = p.x + p.y + p.x * p.y * 5.; if (s > .5) discard; gl_FragColor = vec4(vC, min(1., vL * 2.));\n#include <colorspace_fragment>\n}'
}));
sparks.frustumCulled = false; sparks.renderOrder = 6;
scene.add(sparks);
function burst(x, y, z, n, color, power) {
  for (let j = 0; j < n; j++) {
    const i = sp.next = (sp.next + 1) % SPARKS, a = Math.random() * 6.283, s = (0.25 + Math.random() * 0.55) * power;
    sp.pos.set([x, y, z], i * 3); sp.v.set([Math.cos(a) * s * 0.7, 0.8 + Math.random() * power, Math.sin(a) * s * 0.7], i * 3); sp.col.set([color.r, color.g, color.b], i * 3);
    sp.life[i] = 0.7 + Math.random() * 0.5;
  }
  sp.alive = 1.4;
}
function moveSparks(dt) {
  sparks.visible = sp.alive > 0;
  if (!sparks.visible) return;
  sp.alive -= dt;
  for (let i = 0; i < SPARKS; i++) {
    if (sp.life[i] <= 0) continue;
    sp.life[i] -= dt; sp.v[i * 3 + 1] -= dt * 2.6;
    for (let c = 0; c < 3; c++) sp.pos[i * 3 + c] += sp.v[i * 3 + c] * dt;
  }
  for (const a of Object.values(sparkGeo.attributes)) a.needsUpdate = true;
}

// ── Texte über der Landschaft ────────────────────────────────────────────────
const V = new THREE.Vector3(), marks = $('marks'), floating = new Set(), tags = new Map();
function project([x, y, z]) { V.set(x, y, z).project(camera); return { x: (V.x + 1) / 2 * innerWidth, y: (1 - V.y) / 2 * innerHeight, behind: V.z > 1 }; }
function setMark(el, at, dy = 0) { const p = project(at); el.style.transform = `translate(${p.x.toFixed(1)}px, ${(p.y + dy).toFixed(1)}px) translate(-50%, -100%)`; el.style.opacity = p.behind ? 0 : 1; }
function pop(at, text, kind = '', dy = 0) {
  const el = document.createElement('div');
  el.className = `pop ${kind}`;
  el.innerHTML = `<span>${text}</span>`;
  marks.append(el);
  const f = { el, at, dy };
  floating.add(f);
  setTimeout(() => { floating.delete(f); el.remove(); }, 1900);
}
function refreshTags() {
  const want = new Set(world.wishes.map(w => `${w.k}${w.t}${w.n}`));
  for (const [id, t] of tags) if (!want.has(id)) { t.el.remove(); tags.delete(id); }
  for (const w of world.wishes) {
    const id = `${w.k}${w.t}${w.n}`;
    if (!tags.has(id)) {
      const el = document.createElement('div'), [x, z] = hexToWorld(...L.unkey(w.k));
      el.className = 'tag';
      marks.append(el);
      tags.set(id, { el, at: [x, 0.62, z] });
    }
    tags.get(id).el.innerHTML = `${ICON(w.t)}${L.wishState(world, w)} von ${w.n}`;
  }
}
function moveMarks() {
  if (mode !== 'play') return;
  for (const t of tags.values()) setMark(t.el, t.at);
  for (const f of floating) setMark(f.el, f.at, f.dy);
}
let bannerTimer = 0;
function banner(title, text) {
  const el = $('banner');
  el.hidden = true; void el.offsetWidth;
  el.children[0].textContent = title; el.children[1].textContent = text;
  el.hidden = false;
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => { el.hidden = true; }, 5200);
}

// Hilfe nur dann, wenn sie gebraucht wird, und jede nur einmal
const HINTS = {
  start: 'Tippe auf ein leuchtendes Feld. Dort landet deine Kachel.',
  turn: 'Goldene Punkte heißen: passt. Tippe auf die Kachel, um sie zu drehen.',
  wish: 'Diese Kachel hat einen Wunsch: Lass das Gebiet auf die genannte Zahl wachsen.',
  wishdone: 'Wunsch erfüllt! Das gibt vier neue Kacheln.',
  perfect: 'Rundum passend! Aus solchen Kacheln wachsen Wunder.',
  low: 'Nur noch wenige Kacheln. Wünsche erfüllen bringt Nachschub.'
};
let hintTimer = 0;
function tutor(id) {
  if (save.seen[id]) return;
  save.seen[id] = 1;
  $('hint').textContent = HINTS[id];
  $('hint').classList.add('on');
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => $('hint').classList.remove('on'), id === 'start' ? 12000 : 6500);
}

// ── Kachelbilder in der Leiste ───────────────────────────────────────────────
// Werden mit demselben Renderer gezeichnet und in kleine Bilder kopiert
const small = new THREE.Scene(), smallCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20), smallMesh = new THREE.Mesh(new THREE.BufferGeometry(), land), smallGeo = new Map();
{ const key = new THREE.DirectionalLight('#fff3dd', 3); key.position.set(-3, 5, 2); small.add(key, new THREE.HemisphereLight('#dcebff', '#b7a58a', 1.9), smallMesh); }
function snapshot(target, size, width, look) {
  const px = Math.min(size, renderer.domElement.width, renderer.domElement.height), r = renderer.getPixelRatio();
  smallCam.left = smallCam.bottom = -width; smallCam.right = smallCam.top = width; smallCam.updateProjectionMatrix();
  look();
  renderer.setViewport(0, 0, px / r, px / r); renderer.setScissor(0, 0, px / r, px / r); renderer.setScissorTest(true);
  renderer.clear();
  renderer.render(small, smallCam);
  renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
  const c = target.getContext('2d');
  c.clearRect(0, 0, target.width, target.height);
  c.drawImage(renderer.domElement, 0, renderer.domElement.height - px, px, px, 0, 0, target.width, target.height);
}
function drawTile(target, item, turned) {
  if (!item) { target.getContext('2d').clearRect(0, 0, target.width, target.height); return; }
  if (!smallGeo.has(item.e)) {
    if (smallGeo.size > 24) { const [k, g] = smallGeo.entries().next().value; g.dispose(); smallGeo.delete(k); }
    smallGeo.set(item.e, toGeometry([{ data: buildTile(item.e, 0, 0), x: 0, z: 0 }]));
  }
  smallMesh.geometry = smallGeo.get(item.e);
  smallMesh.visible = true;
  snapshot(target, target.width, 1.18, () => {
    smallMesh.position.y = 1.1; smallMesh.rotation.y = -turned * Math.PI / 3;
    smallCam.position.set(Math.sin(cam.yaw) * 6, 7, Math.cos(cam.yaw) * 6); smallCam.lookAt(0, 0.98, 0);
  });
}
let thumbYaw = 0;
function drawThumbs() {
  if (mode !== 'play' || (!thumbsDirty && Math.abs(thumbYaw - cam.yaw) < 0.09)) return;
  thumbsDirty = false; thumbYaw = cam.yaw;
  const next = document.querySelectorAll('.next canvas');
  drawTile($('now').firstElementChild, world.queue[0], rot);
  drawTile($('hold').firstElementChild, world.hold, 0);
  drawTile(next[0], world.queue[1], 0); drawTile(next[1], world.queue[2], 0);
}
function refreshHud(fresh = false) {
  const left = $('left').parentElement, text = world.left === null ? '∞' : String(world.left);
  if ($('left').textContent !== text) { if (Number(text) > Number($('left').textContent)) { left.classList.remove('bump'); void left.offsetWidth; left.classList.add('bump'); } $('left').textContent = text; }
  left.classList.toggle('low', world.left !== null && world.left <= 5);
  if (world.left !== null && world.left <= 5 && world.order.length > 12) tutor('low');
  $('score').textContent = nf(world.score);
  $('btn-undo').disabled = !undos.length;
  $('hold').classList.toggle('full', !!world.hold);
  $('hold').querySelector('.label').textContent = world.hold ? 'Tauschen' : 'Beiseite';
  const w = $('now').querySelector('.wish'), item = world.queue[0];
  w.hidden = !item?.n;
  if (item?.n) w.innerHTML = `${ICON(item.t)}${item.n}`;
  if (fresh) { $('now').classList.remove('fresh', 'placed'); void $('now').offsetWidth; $('now').classList.add('fresh'); }
  refreshTags();
  thumbsDirty = true;
}
function swapNow() {
  if (mode !== 'play') return;
  finishDrop();
  const before = JSON.stringify(world);
  if (!L.swap(world)) return;
  undos.push(before); if (undos.length > (world.left === null ? 30 : 1)) undos.shift();
  unpick(); rot = 0;
  keep(); refreshSlots(); refreshHud(true); sound.select();
}

// ── Ablauf ───────────────────────────────────────────────────────────────────
function keep() { if (!world.demo) { world.at = Date.now(); store(); } }
function setMode(m) {
  mode = m;
  document.body.className = { menu: 'in-menu', vista: 'in-vista', end: 'in-end' }[m] || '';
  $('menu').hidden = m !== 'menu'; $('vista').hidden = m !== 'vista'; $('end').hidden = m !== 'end';
  if (m !== 'play') { finishDrop(); if (picked) unpick(); $('banner').hidden = true; $('hint').classList.remove('on'); }
}
const latest = () => save.worlds.reduce((a, b) => !a || (b.at || 0) > (a.at || 0) ? b : a, null);
function enter(w) {
  if (w !== world) openWorld(w); else goal.yaw = cam.yaw;
  setMode('play');
  goal.dist = Math.min(22, Math.max(12, radius() * 1.5));
  [goal.x, goal.z] = center();
  refreshSlots(); refreshHud(true);
  if (w.over) { setMode('end'); showEnd(); } else if (w.order.length < 3) tutor('start');
}
function create(kind) {
  if (save.worlds.length >= MAX_VALLEYS) { openValleys('Dein Regal ist voll. Lösche ein Tal, dann ist Platz für ein neues.'); return; }
  const w = L.newWorld(kind);
  w.name = valleyName(w.seed); w.at = Date.now();
  save.worlds.push(w);
  openWorld(w, true); store();
  cam.dist = 17;
  enter(w);
}
function toMenu() {
  const w = latest();
  if (!world || (w && world !== w)) openWorld(w && w.order.length > 14 ? w : showcase());
  else if (!w || world.order.length <= 14) { if (!world.demo) openWorld(showcase()); }
  setMode('menu');
  goal.dist = Math.min(30, radius() * (innerWidth > 760 ? 2.15 : 2.9)); [goal.x, goal.z] = center();
  $('go-on').hidden = !w;
  if (w) $('go-on-sub').textContent = `${w.name}, ${w.order.length} ${w.order.length === 1 ? 'Kachel' : 'Kacheln'} gelegt${w.left === null ? '' : `, noch ${w.left} übrig`}`;
  $('book-count').textContent = `${Object.keys(save.book).length} von ${L.WONDERS.length}`;
}
function finishWorld() {
  save.stats.journeys++;
  world.record = world.score > save.best && save.best > 0;
  save.best = Math.max(save.best, world.score); save.bestTiles = Math.max(save.bestTiles, world.order.length);
  const w = world;
  setTimeout(() => { if (world === w && w.over && mode === 'play') { sound.end(); setMode('end'); showEnd(); } }, 2600);
}
function showEnd() {
  goal.dist = Math.min(32, radius() * (innerWidth > 760 ? 2.1 : 2.9)); [goal.x, goal.z] = center();
  $('end-name').textContent = `${world.name} ist fertig`;
  $('end-score').textContent = nf(world.score);
  $('end-best').textContent = world.record ? 'Dein neuer Rekord' : world.score < save.best ? `Dein Rekord: ${nf(save.best)}` : '';
  const facts = [['Kacheln', world.order.length], ['Rundum passend', world.perfect], ['Wunder', world.wonders.length], ['Tage vergangen', Math.floor(world.order.length / DAY) + 1]];
  $('end-facts').innerHTML = facts.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
}
function openVista() { setMode('vista'); tilt = 0.2; vistaDay = ((day % 1) + 1) % 1; $('vista-time').value = vistaDay; }
function closeVista() { vistaDay = null; day = ((day % 1) + 1) % 1 + Math.floor(dayGoal()); setMode('play'); refreshHud(); }

function openValleys(note = '') {
  const list = $('valley-list');
  list.innerHTML = '';
  if (note || !save.worlds.length) list.append(Object.assign(document.createElement('p'), { className: 'lead', textContent: note || 'Noch kein Tal. Starte eine Reise, dann liegt es hier für dich bereit.' }));
  for (const w of [...save.worlds].sort((a, b) => b.at - a.at)) {
    const row = document.createElement('div');
    row.className = 'valley';
    const state = w.over ? 'Reise beendet' : w.left === null ? 'Freies Bauen' : `noch ${w.left} Kacheln`;
    row.innerHTML = `<div><strong></strong><span>${nf(w.order.length)} Kacheln, ${w.wonders.length} Wunder, ${nf(w.score)} Punkte, ${state}</span></div><button type="button" class="del">Löschen</button><button type="button" class="open">Öffnen</button>`;
    row.querySelector('strong').textContent = w.name;
    row.querySelector('.open').onclick = () => { $('valleys').hidden = true; w.at = Date.now(); store(); enter(w); };
    const del = row.querySelector('.del');
    del.onclick = () => {
      if (!del.classList.contains('sure')) { del.classList.add('sure'); del.textContent = 'Wirklich löschen'; setTimeout(() => { del.classList.remove('sure'); del.textContent = 'Löschen'; }, 3000); return; }
      save.worlds.splice(save.worlds.indexOf(w), 1);
      store(); toMenu(); openValleys();
    };
    list.append(row);
  }
  $('valleys').hidden = false;
}
let bookShots = null;
function openBook() {
  const list = $('book-list');
  list.innerHTML = '';
  bookShots = [];
  for (const id of L.WONDERS) {
    const found = !!save.book[id], card = document.createElement('div');
    card.className = `wonder${found ? '' : ' secret'}`;
    card.innerHTML = `<canvas width="360" height="360"></canvas><strong>${found ? INFO[id].name : 'Noch verborgen'}</strong><p>${found ? INFO[id].text : INFO[id].hint}</p>`;
    list.append(card);
    bookShots.push({ id, found, canvas: card.firstChild });
  }
  $('book').hidden = false;
}
function drawBookShot() { // ein Bild pro Frame, damit nichts ruckelt
  const s = bookShots?.shift();
  if (!s) return;
  const w = createWonder(s.id, land), size = { regenbogen: 2.2, polarlicht: 3.2, baum: 1.15, ballon: 0.85, schloss: 0.85, leuchtturm: 0.8, muehle: 0.75, steine: 0.7, schiff: 0.62, hirsch: 0.66 }[s.id];
  const tall = { regenbogen: 1, polarlicht: 4.2, ballon: 1.65, steine: 0.25, schiff: 0.4, hirsch: 0.5, muehle: 0.6 }[s.id] ?? size * 0.72;
  const dark = ['polarlicht', 'steine', 'leuchtturm'].includes(s.id), night = uniforms.uNight.value;
  if (s.found) renderer.setClearColor(dark ? '#22316f' : '#a8d4f2', 1);
  uniforms.uNight.value = dark ? 1 : 0;
  w.tick(0.4);
  smallMesh.visible = false;
  small.add(w.root);
  w.root.position.y = 1;
  snapshot(s.canvas, 360, size, () => { smallCam.position.set(3, 3.2 + tall, 5.5); smallCam.lookAt(0, 1 + tall, 0); });
  renderer.setClearColor(0, 0);
  uniforms.uNight.value = night;
  small.remove(w.root);
  w.root.traverse(o => { o.geometry?.dispose(); if (o.material && o.material !== land) o.material.dispose(); });
  if (!s.found) { const c = s.canvas.getContext('2d'); c.globalCompositeOperation = 'source-in'; c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(0, 0, 360, 360); c.globalCompositeOperation = 'source-over'; }
}

const on = (id, fn) => $(id).addEventListener('click', () => { sound.start(); fn(); });
on('go-on', () => enter(latest())); on('go-new', () => create('reise')); on('go-free', () => create('frei'));
on('go-valleys', () => openValleys()); on('go-book', openBook);
on('btn-menu', toMenu); on('btn-view', openVista); on('vista-close', closeVista); on('btn-undo', undo);
on('btn-turn', () => turn(1)); on('btn-place', placeNow); on('hold', swapNow);
on('end-free', () => { L.goFree(world); keep(); enter(world); }); on('end-new', () => create('reise')); on('end-menu', toMenu);
const musicLabel = () => { $('btn-music').textContent = save.music ? 'Musik an' : 'Musik aus'; $('btn-music').setAttribute('aria-pressed', save.music); };
on('btn-music', () => { save.music = !save.music; sound.music(save.music); store(); musicLabel(); });
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => { $('book').hidden = $('valleys').hidden = true; }));
$('vista-time').addEventListener('input', e => { vistaDay = Number(e.target.value); });
addEventListener('pagehide', () => { if (world && !world.demo) store(); });
addEventListener('message', e => { if (e.source === parent && e.data?.gamebox === 'pause' && world && !world.demo) store(); });
addEventListener('resize', resize);
canvas.addEventListener('webglcontextlost', e => e.preventDefault());
canvas.addEventListener('webglcontextrestored', () => { shadowsDirty = thumbsDirty = true; });

// ── Bildschleife ─────────────────────────────────────────────────────────────
let last = 0, slowFrames = 0, frames = 0, raises = 0;
let resting = false, shown = 0, stutter = 0;
function reportScene(real) { // sagt der Game-Box, wann das Bild fertig ist und wann das Gerät nicht mitkommt
  if (loading.length || !shown++) return;
  if (shown === 4) parent.postMessage({ gamebox: 'szene-da' }, location.origin);
  stutter = real > 0.14 ? stutter + 1 : Math.max(0, stutter - 1);
  if (stutter === 40) parent.postMessage({ gamebox: 'szene-zu-schwer' }, location.origin);
}
if (SCENE) addEventListener('message', e => { if (e.source === parent && ['szene-ruhe', 'szene-los'].includes(e.data?.gamebox)) resting = e.data.gamebox === 'szene-ruhe'; });
const back = t => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;
function frame(ms) {
  requestAnimationFrame(frame);
  if (SCENE && (resting || ms - last < 30)) { if (resting) last = ms; return; } // höchstens 30 Bilder pro Sekunde, das schont den Akku
  const real = (ms - last) / 1000, dt = Math.min(0.05, Math.max(0.001, real));
  last = ms; clock += dt;
  // Zu langsam? Dann weniger Pixel, statt zu ruckeln
  if (SCENE) reportScene(real);
  else if (!loading.length && real < 0.25) {
    frames++; if (real > 0.027) slowFrames++;
    if (frames >= 90) {
      const sharp = Math.min(devicePixelRatio || 1, 2);
      if (slowFrames > 45 && quality > 1) { quality = Math.max(1, quality - 0.25); resize(); }
      else if (slowFrames < 3 && quality < sharp && raises < 4) { raises++; quality = Math.min(sharp, quality + 0.25); resize(); } // lag nur an etwas anderem
      frames = slowFrames = 0;
    }
  }
  pollPad(dt);
  if (loading.length) loadSome(mode === 'menu' ? 10 : 14); else updateDetail();

  if (picked) {
    lift += (0.26 + Math.sin(clock * 2.6) * 0.03 - lift) * (1 - Math.exp(-dt * 12));
    ghost.position.y = lift;
    spin *= Math.exp(-dt * 16);
    ghostTile.rotation.y = spin;
  }
  if (drop) {
    drop.t += dt / 0.24;
    ghostTile.rotation.y = 0;
    ghost.position.y = Math.max(0, drop.from * (1 - drop.t * drop.t));
    if (drop.t >= 1) finishDrop();
  }
  for (const w of wonders.values()) {
    w.tick(clock);
    const age = clock - w.born;
    if (age < 1.6 && w.born >= 0) { w.root.scale.setScalar(Math.max(0.001, age < 0.15 ? 0 : back(Math.min(1, (age - 0.15) / 1.1)))); shadowsDirty = true; } else w.root.scale.setScalar(1);
  }
  moveSparks(dt);
  moveCamera(dt);
  if (vistaDay !== null) { let d = vistaDay - (((day % 1) + 1) % 1); if (d > 0.5) d--; if (d < -0.5) d++; day += d * (1 - Math.exp(-dt * 7)); } else if (SCENE) { if (!calm()) day += dt / 160; } // ein ganzer Tag in knapp drei Minuten
  else day += (dayGoal() - day) * (1 - Math.exp(-dt * 1.4));
  const px = renderer.getPixelRatio() * innerHeight;
  sparks.material.uniforms.uSize.value = px * 0.17; sky.flies.material.uniforms.uSize.value = px * 0.16;
  slotMesh.material.uniforms.uTime.value = clock;
  const show = slotMesh.material.uniforms.uShow; show.value += ((mode === 'play' && !loading.length ? 1 : 0) - show.value) * Math.min(1, dt * 5);
  slotMesh.visible = show.value > 0.01;
  if (sky.update(day, clock, camera, V.set(cam.x, 0, cam.z).clone(), cam.dist * (camera.aspect > 1 ? 0.85 : 0.75) + 3)) shadowsDirty = true;
  sound.night(sky.day().night);

  drawThumbs(); // vor dem großen Bild: teilt sich die Leinwand
  drawBookShot();
  if (shadowsDirty || drop || (picked && (Math.abs(lift - 0.26) > 0.05 || Math.abs(spin) > 0.01))) { renderer.shadowMap.needsUpdate = true; shadowsDirty = false; }
  renderer.render(scene, camera);
  moveMarks();
}

resize();
musicLabel(); sound.music(save.music);
toMenu();
cam.dist = goal.dist * (SCENE ? 1 : 1.15); cam.pitch = 0.36;
if (SCENE) day = 0.1;
requestAnimationFrame(t => { last = t; frame(t); });

// Nur zum Entwickeln: erlaubt Bilder für Icon und Titelbild
if (location.hash === '#dev') Object.assign(window, { dev: { get world() { return world; }, cam, goal, camera, renderer, scene, L, setDay: d => { vistaDay = d; day = d; }, setMode, openWorld, enter, pick, placeNow, showcase, save } });
