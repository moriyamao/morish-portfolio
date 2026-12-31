import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { units, unitAt, toWorld, flightCurve, smooth, TYPES, WIDTH, HALF_D, BALCONY, STOREY, SLAB, PODIUM, FLOORS, FIRST_FLOOR } from './plan.mjs';
import { createExterior, createSky, SUN, HORIZON } from './exterior.mjs';
import { createInterior } from './interiors.mjs';
import { initMaterials } from './kit.mjs';
import { createRoom } from './room.mjs';
import { starting } from './arrange.mjs';
import { onArrival } from './pieces.mjs';
import { SUN_E } from './light.mjs';
import { loadWindows } from './windows.mjs';
import { createScenery, loadScenery } from './scenery.mjs';
import { createLight, setReflections, setRoomBox } from './glow.mjs';

const $ = s => document.querySelector(s), body = document.body, canvas = $('#view'), tag = $('#tag');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('#fail').hidden = false; body.dataset.mode = 'failed'; throw e; }
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; const t0 = performance.now(), marks = {}; await Promise.all([initMaterials(), loadWindows(), loadScenery()]); marks.bake = performance.now() - t0;

const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, .12, 900);
scene.fog = new THREE.Fog(HORIZON, 190, 760);
const sky = await createSky(), pmrem = new THREE.PMREMGenerator(renderer); scene.add(sky);
const sun = new THREE.DirectionalLight(new THREE.Color(...SUN_E.map(v => v / SUN_E[0])), SUN_E[0]); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.autoUpdate = false; scene.add(sun, sun.target);
const shade = () => { sun.shadow.needsUpdate = true; };
/** Spread the sun's shadow map over the whole street, or keep it all for one home so edges stay crisp. */
function aimSun(u) {
  const c = sun.shadow.camera, r = u ? Math.hypot(u.w, 9) / 2 + 1.5 : 0; sun.target.position.set(...(u ? toWorld(u, 0, 1.5, -3).toArray() : [0, 18, 0])); sun.position.copy(SUN).add(sun.target.position); if (!u) sun.position.copy(SUN);
  Object.assign(c, u ? { left: -r, right: r, top: 6, bottom: -6, near: 60, far: 150 } : { left: -120, right: 120, top: 62, bottom: -62, near: -40, far: 280 }); c.updateProjectionMatrix(); sun.shadow.bias = u ? -.00015 : -.0004; sun.shadow.normalBias = u ? .012 : .05; sun.shadow.radius = u ? 3 : 1; sun.target.updateMatrixWorld(); shade();
}
aimSun(null);

const exterior = createExterior(scene), around = createScenery(SUN, HORIZON, exterior.box, exterior.plants); exterior.group.add(around);
// Nearest things first: the room, then the street, then the sky, so hidden surfaces cost nothing.
exterior.group.traverse(o => { if (o.isMesh && !o.material.transparent) o.renderOrder = 1; }); sky.renderOrder = 2;
// What glass and paint reflect: the street itself, photographed once from where the tower stands.
{ const s = new THREE.Scene(); s.add(sky.clone()); scene.environment = pmrem.fromScene(s, 0, 1, 900).texture; const hide = exterior.group.children.filter(o => o !== around); hide.forEach(o => { o.visible = false; }); scene.environment = pmrem.fromScene(scene, 0, 1, 900, { position: new THREE.Vector3(0, 24, 0) }).texture; hide.forEach(o => { o.visible = true; }); shade(); }
const interiors = Object.fromEntries(Object.keys(TYPES).map(t => { const i = createInterior(t); i.arrange(starting(t)); scene.add(i.group); return [t, i]; }));

// Hover marker: a lit frame around the balcony opening
const marker = new THREE.Group(); {
  const lit = new THREE.MeshBasicMaterial({ color: '#ffd38c', toneMapped: false }), q = new THREE.PlaneGeometry(1, 1);
  marker.fill = new THREE.Mesh(q, new THREE.MeshBasicMaterial({ color: '#ffcf87', transparent: true, opacity: .26, depthWrite: false, toneMapped: false }));
  marker.edges = [0, 1, 2, 3].map(() => new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), lit)); marker.add(marker.fill, ...marker.edges); marker.visible = false; scene.add(marker);
}
function showMarker(u) {
  marker.visible = !!u; if (!u) return;
  const h = STOREY, z = BALCONY + .12; marker.position.set(u.cx, u.y - SLAB / 2, u.z + z * u.side); marker.rotation.y = u.side > 0 ? 0 : Math.PI;
  marker.fill.scale.set(u.w, h, 1); marker.fill.position.y = h / 2;
  const [a, b, l, r] = marker.edges; for (const [e, y] of [[a, 0], [b, h]]) { e.scale.set(u.w + .14, .14, .14); e.position.set(0, y, 0); } for (const [e, x] of [[l, -u.w / 2], [r, u.w / 2]]) { e.scale.set(.14, h, .14); e.position.set(x, h / 2, 0); }
}

const target = new THREE.Vector3(0, 23.5, 0), controls = new OrbitControls(camera, canvas);
Object.assign(controls, { enableDamping: true, dampingFactor: .07, enablePan: false, minPolarAngle: Math.PI * .29, maxPolarAngle: Math.PI * .49, rotateSpeed: .55 }); controls.target.copy(target);
let dirty = 3; const wake = (n = 3) => { dirty = Math.max(dirty, n); }; controls.addEventListener('change', () => wake());

const OUT_EXP = .72, IN_EXP = 2.7;
/** Exposure, with the haze kept the same colour as the horizon it fades into (fog is mixed in after tone mapping). */
function expose(e) {
  renderer.toneMappingExposure = e; const { r, g, b } = HORIZON, k = e / .6, fit = v => Math.min(1, Math.max(0, (v * (v + .0245786) - .000090537) / (v * (.983729 * v + .432951) + .238081)));
  const R = fit(k * (.59719 * r + .35458 * g + .04823 * b)), G = fit(k * (.076 * r + .90834 * g + .01566 * b)), B = fit(k * (.0284 * r + .13383 * g + .83777 * b)), c = v => { v = Math.min(1, Math.max(0, v)); return v <= .0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - .055; };
  scene.fog.color.setRGB(.9 * c(1.60475 * R - .53108 * G - .07367 * B), .91 * c(-.10208 * R + 1.10813 * G - .00605 * B), .93 * c(-.00327 * R - .07276 * G + 1.07602 * B));
}
expose(OUT_EXP);
const OUT_FOV = 36, inFov = () => camera.aspect < 1 ? 78 : 62;
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * quality); renderer.setSize(w, h, false);
  const before = camera.aspect; camera.aspect = w / h;
  const fit = Math.max(92, 37 / Math.tan(OUT_FOV * Math.PI / 360) / Math.min(camera.aspect, 1.32) * .97);
  controls.minDistance = Math.min(58, fit); controls.maxDistance = Math.min(fit * 1.2, 165);
  if (state === 'outside' && before !== camera.aspect) { const d = camera.position.clone().sub(target).setLength(Math.min(fit, 165)); camera.position.copy(target).add(d); }
  camera.updateProjectionMatrix(); if (state === 'inside') room.resize(); wake();
}

let quality = 1, state = 'outside', current = null, hovered = null, flight = null, home = null;
// Reflections: a small panorama from the middle of the room you are in, drawn one side per frame so nothing stutters.
const pano = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType }), eye = new THREE.CubeCamera(.08, 750, pano); eye.coordinateSystem = renderer.coordinateSystem; eye.updateCoordinateSystem(); scene.add(eye);
const door = { k: 0, to: 0 };   // the balcony door slides open for you and shuts behind you
let face = 6, glossy = null, box = null; const LO = new THREE.Vector3(), HI = new THREE.Vector3();
const redraw = () => { if (box) { face = 0; wake(); } };
function reflect(u, [x0, x1, z0, z1]) { box = { u, a: toWorld(u, x0, 0, z0), b: toWorld(u, x1, STOREY - SLAB - .03, z1), at: toWorld(u, (x0 + x1) / 2, 1.5, (z0 + z1) / 2) }; redraw(); }
function drawSide() {
  const it = interiors[box.u.type], hide = [it.veil, marker], was = hide.map(o => o.visible), out = exterior.group.visible; if (!it.group.visible) { face = 6; return; }
  hide.forEach(o => { o.visible = false; }); exterior.group.visible = true; eye.position.copy(box.at); eye.updateMatrixWorld(true); const to = renderer.getRenderTarget(); renderer.setRenderTarget(pano, face); renderer.render(scene, eye.children[face]); renderer.setRenderTarget(to); hide.forEach((o, i) => { o.visible = was[i]; }); exterior.group.visible = out;
  if (++face === 6) { glossy = pmrem.fromCubemap(pano.texture, glossy); setReflections(glossy.texture); setRoomBox(box.at, LO.copy(box.a).min(box.b), HI.copy(box.a).max(box.b)); wake(); }
}
const glow = createLight(() => { redraw(); wake(); });
onArrival(g => { g.traverse(o => { if (o.material) for (const k of ['map', 'normalMap', 'roughnessMap']) if (o.material[k]) renderer.initTexture(o.material[k]); }); if (current) { shade(); redraw(); } wake(); });
const room = createRoom({ canvas, camera, scene, outside: exterior.group, light: glow.light, reflect, expose: k => expose(IN_EXP * k), wake, shade, reduced, inFov, onLeave: () => leave() });
const setMode = m => { body.dataset.mode = m; };
const describe = u => `${TYPES[u.type].label}, ${u.area} m²`;

function select(u, fromMenu) {
  if (hovered === u) return; hovered = u; showMarker(u); canvas.classList.toggle('hot', !!u); tag.classList.toggle('on', !!u && !fromMenu);
  if (u) { tag.children[0].textContent = u.id; tag.children[1].textContent = describe(u); $('#floor').value = u.floor; fillHomes(u.floor); $('#home').value = u.index; } wake();
}

const look = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), aim = new THREE.Vector3(), qPath = new THREE.Quaternion();
/** Put the camera at progress s (0 street, 1 inside). */
function pose(f, s) {
  f.curve.getPointAt(s, p); camera.position.copy(p);
  const left = (1 - s) * f.length;                         // metres still to go
  aim.lerpVectors(f.from, f.door, smooth(0, .55, s)).lerp(f.look, smooth(9, 0, left));
  look.lookAt(p, aim, up); qPath.setFromRotationMatrix(look); camera.quaternion.copy(qPath);
  camera.fov = OUT_FOV + (inFov() - OUT_FOV) * smooth(26, 1, left); camera.updateProjectionMatrix();
  f.interior.veil.material.uniforms.fade.value = smooth(9, 24, left); f.interior.veil.visible = left > 9;
  door.to = left > 10 ? 0 : 1;
  expose(OUT_EXP * Math.pow(IN_EXP / OUT_EXP, smooth(24, 2, left)));   // eyes adjusting to indoors
}
function open(u) {
  const it = interiors[u.type]; exterior.setOpen(u.index, true);
  it.group.position.set(u.cx, u.y, u.z); it.group.rotation.y = u.side > 0 ? 0 : Math.PI; it.group.visible = true;
  const { look: l, cell } = exterior.lookOf(u.index), v = it.veil.material.uniforms; v.look.value.copy(l); v.cell.value = cell; v.fade.value = 1; it.veil.visible = true;
  door.k = door.to = 0; it.setDoor(0); room.load(u, it); shade(); return it;
}
const close = u => { exterior.setOpen(u.index, false); interiors[u.type].group.visible = false; box = null; face = 6; shade(); };

function makeFlight(u, start) {
  const { doorX, look: l } = TYPES[u.type], curve = flightCurve(start, u);
  return { u, curve, length: curve.getLength(), from: target.clone(), door: toWorld(u, doorX, 1.45, -4.5), look: toWorld(u, ...l) };
}
const cut = async fn => { $('#shade').classList.add('on'); await new Promise(r => setTimeout(r, 300)); fn(); wake(); await new Promise(r => setTimeout(r, 60)); $('#shade').classList.remove('on'); };

function enter(u) {
  if (state !== 'outside') return;
  state = 'flying'; setMode('flying'); hovered = null; showMarker(null); tag.classList.remove('on'); canvas.classList.remove('hot'); controls.enabled = false;
  controls.enableDamping = false; controls.update(); controls.enableDamping = true;
  home = camera.position.clone(); current = u; const f = makeFlight(u, home); f.interior = open(u);
  $('#card h2').textContent = `Home ${u.id}`; $('#card p').textContent = `${describe(u)}, floor ${u.floor}`; $('#live').textContent = `Going into home ${u.id}`;
  flight = { ...f, dir: 1, t: 0, time: Math.min(5.6, 2.9 + f.length / 62) };
  if (reduced.matches) cut(() => { pose(flight, 1); arrive(); }); else wake();
}
function arrive() {
  state = 'inside'; door.to = 0; aimSun(current); room.arrive(camera.quaternion); setMode('inside'); body.classList.remove('looked');
  $('#live').textContent = `Inside home ${current.id}. ${describe(current)}. Drag or use the arrow keys to look around, W A S D to walk, B for the blueprint.`; canvas.focus({ preventScroll: true });
}
function leave() { if (state === 'inside') room.exit(takeOff); }
function takeOff() {
  state = 'flying'; setMode('flying'); aimSun(null); const f = makeFlight(current, home); f.interior = interiors[current.type];
  flight = { ...f, dir: -1, t: 0, time: Math.min(5, 2.6 + f.length / 70), q0: camera.quaternion.clone() };
  if (reduced.matches) cut(() => { pose(flight, 0); depart(); }); else wake();
}
function depart() { close(current); camera.position.copy(home); controls.enabled = true; controls.update(); state = 'outside'; setMode('outside'); $('#live').textContent = 'Back outside the building.'; canvas.focus({ preventScroll: true }); current = null; }

// ---------- Input ----------
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const shell = new THREE.Mesh(new THREE.BoxGeometry(WIDTH, FLOORS * STOREY, 2 * (HALF_D + BALCONY))); shell.position.y = PODIUM + FLOORS * STOREY / 2; shell.updateMatrixWorld();
function pick(ev) { ndc.set(ev.clientX / innerWidth * 2 - 1, 1 - ev.clientY / innerHeight * 2); ray.setFromCamera(ndc, camera); const h = ray.intersectObject(shell)[0]; return h && Math.abs(h.face.normal.z) > .5 ? unitAt(h.point) : null; }
let down = null;
canvas.addEventListener('pointerdown', ev => { down = { x: ev.clientX, y: ev.clientY, px: ev.clientX, py: ev.clientY, moved: false, id: ev.pointerId }; });
canvas.addEventListener('pointermove', ev => {
  if (down && Math.hypot(ev.clientX - down.x, ev.clientY - down.y) > 6) down.moved = true;
  if (state === 'outside' && ev.pointerType !== 'touch') { select(down?.moved ? null : pick(ev)); const w = tag.offsetWidth; tag.style.transform = `translate(${Math.min(ev.clientX + 16, innerWidth - w - 12)}px,${Math.max(12, ev.clientY - 50)}px)`; }
});
canvas.addEventListener('pointerup', ev => { const tap = down && !down.moved; down = null; if (tap && state === 'outside' && ev.button === 0) { const u = pick(ev); if (u) enter(u); } });
canvas.addEventListener('pointercancel', () => { down = null; }); canvas.addEventListener('pointerleave', () => { if (state === 'outside') select(null); });
$('#back').addEventListener('click', leave);
const floorSel = $('#floor'), homeSel = $('#home');
for (let f = FLOORS - 1; f >= 0; f--) floorSel.add(new Option(f + FIRST_FLOOR, f + FIRST_FLOOR));
function fillHomes(f) { if (homeSel.dataset.f === String(f)) return; const letter = homeSel.selectedOptions[0]?.text[String(homeSel.dataset.f).length]; homeSel.dataset.f = f; homeSel.replaceChildren(...units.filter(u => u.floor === +f).map(u => new Option(`${u.id} ${TYPES[u.type].label}`, u.index))); const same = [...homeSel.options].find(o => o.text.startsWith(f + letter)); if (same) homeSel.value = same.value; }
floorSel.value = 8; fillHomes(8);
floorSel.addEventListener('change', () => { fillHomes(floorSel.value); select(units[homeSel.value], true); }); homeSel.addEventListener('change', () => select(units[homeSel.value], true));
$('#picker').addEventListener('submit', ev => { ev.preventDefault(); enter(units[homeSel.value]); });

// ---------- Loop (draws only when something changes) ----------
let last = performance.now();
const ease = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
let slow = 0, wasBusy = false;
/** Trade a little sharpness for smoothness if movement keeps running slow on this machine. */
function pace(ms) {
  const busy = dirty > 0; if (busy && wasBusy && ms < 60) { slow = Math.max(0, slow + (ms > 27 ? 1 : -1)); if (slow > 45) { slow = 0; const least = 1 / Math.max(1, Math.min(devicePixelRatio, 2)); if (quality > least) { quality = Math.max(least, quality * .85); resize(); } } } wasBusy = busy;
}
function frame(now) {
  pace(now - last); const dt = Math.min(.12, (now - last) / 1000); last = now;
  if (state === 'outside') controls.update();
  else if (state === 'flying' && flight && !reduced.matches) {
    flight.t = Math.min(1, flight.t + dt / flight.time); const k = ease(flight.t);
    pose(flight, flight.dir > 0 ? k : 1 - k);
    if (flight.dir < 0) camera.quaternion.slerpQuaternions(flight.q0, qPath, smooth(0, .42, flight.t));
    if (flight.t === 1) { const d = flight.dir; flight = null; if (d > 0) arrive(); else depart(); } wake();
  } else if (state === 'inside') room.tick(dt);
  if (current && door.k !== door.to) { door.k = door.to > door.k ? Math.min(1, door.k + dt * 1.8) : Math.max(0, door.k - dt * 1.4); interiors[current.type].setDoor(smooth(0, 1, door.k)); wake(); }
  if (face < 6 && box && dirty > 0) { drawSide(); wake(); }
  if (dirty > 0 && !(state === 'inside' && room.hidden3D)) { dirty--; renderer.render(scene, camera); }
}
camera.position.set(-50, 31, 84); resize(); addEventListener('resize', resize);
canvas.addEventListener('webglcontextlost', ev => { ev.preventDefault(); $('#fail').hidden = false; });
// Compile every interior once up front so the first click is smooth.
for (const i of Object.values(interiors)) i.group.visible = true; shade(); renderer.render(scene, camera); for (const i of Object.values(interiors)) i.group.visible = false; shade();

/** Time one real frame, waiting for the GPU. */
function bench(n) { const gl = renderer.getContext(), px = new Uint8Array(4), read = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); renderer.render(scene, camera); read(); const t = performance.now(); for (let i = 0; i < n; i++) { renderer.render(scene, camera); read(); } return (performance.now() - t) / n; }
// Slower graphics get fewer pixels rather than a choppy flight.
{ const ms = bench(5), ratio = Math.min(devicePixelRatio, 2), floor = ms > 32 ? .7 : 1; if (ms > 15) { quality = Math.min(1, Math.max(floor / ratio, Math.sqrt(15 / ms))); resize(); } }
renderer.setAnimationLoop(frame); setMode('outside');
marks.ready = performance.now() - t0;
window.condo = { renderer, scene, room, marks, enter: id => enter(units.find(u => u.id === id)), leave, get state() { return state; }, bench: (n = 20) => bench(n), get quality() { return quality; }, get info() { return renderer.info.render; } };
