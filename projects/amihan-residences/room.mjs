// Everything you can do once inside a home: look, walk, furnish, and rise into the blueprint.
import * as THREE from 'three';
import { TYPES, DEPTH, BALCONY, EYE, toWorld, smooth } from './plan.mjs';
import { KINDS, LAYOUTS, ART_Y, layerOf } from './layouts.mjs';
import { settle, turn, starting, pack, unpack, route, walkGrid, footprint, corners, wrap } from './arrange.mjs';
import { createBlueprint, symbol } from './blueprint.mjs';
import { H } from './pieces.mjs';

const $ = s => document.querySelector(s), clamp = THREE.MathUtils.clamp, UP = new THREE.Vector3(0, 1, 0), key = u => `condo:2:${u.id}`;

export function createRoom({ canvas, camera, scene, outside, light, reflect, expose, wake, shade, reduced, inFov, onLeave }) {
  const svg = $('#plan'), draw = createBlueprint(svg), body = document.body, ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), e = new THREE.Euler(0, 0, 0, 'YXZ');
  let unit = null, home = null, items = [], sel = null, past = [], future = [], nextId = 1;
  let yaw = 0, pitch = 0, yawTo = 0, pitchTo = 0, at = [0, 0], path = null, after = null, grid = null, keys = new Set();
  let mirrored = null, view = 'room', move = null, k = 0, zoom = 1, pan = [0, 0], materials = false, drag = null, active = false;
  const type = () => unit.type, item = () => items.find(i => i.id === sel), say = t => { $('#live').textContent = ''; requestAnimationFrame(() => { $('#live').textContent = t; }); };
  let toastT; const toast = t => { $('#toast').textContent = t; $('#toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('#toast').classList.remove('on'), 2600); say(t); };
  const local = v => [(v.x - unit.cx) * unit.side, (v.z - unit.z) * unit.side];

  // Selection frame in the 3D room
  const frame = new THREE.Group(), fm = new THREE.MeshBasicMaterial({ color: '#ffb84d', toneMapped: false }); for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), fm); b.raycast = () => {}; frame.add(b); } frame.visible = false;
  function showFrame() {
    const it = item(); frame.visible = !!it && view === 'room' && !move; if (!frame.visible) return;
    const c = KINDS[it.kind], l = layerOf(it.kind), pad = .05, w = c.w + pad * 2, d = (l === 'wall' ? c.h : c.d) + pad * 2, t = .016;
    frame.position.set(it.x, l === 'wall' ? ART_Y : l === 'ceiling' ? H - .95 : .03, it.z); frame.rotation.set(l === 'wall' ? Math.PI / 2 : 0, it.r, 0, 'YXZ');
    [[0, -d / 2, w, t], [0, d / 2, w, t], [-w / 2, 0, t, d], [w / 2, 0, t, d]].forEach(([x, z, a, b], i) => { const m = frame.children[i]; m.position.set(x, 0, z); m.scale.set(a, .01, b); });
  }

  // ---------- Items ----------
  const copy = () => items.map(i => ({ ...i }));
  function refresh(full = true) { home.arrange(items); shade(); if (full) light(unit, items, 120); grid = null; showFrame(); drawPlan(); panel(); wake(4); }
  function save() { try { const p = pack(items); if (p === pack(starting(type()))) localStorage.removeItem(key(unit)); else localStorage.setItem(key(unit), p); } catch { toast('This browser is blocking saves, so changes last until you close the page.'); } }
  function change(fn) { const before = copy(); if (fn() === false) return false; past.push(before); if (past.length > 80) past.shift(); future = []; save(); refresh(); return true; }
  const swap = (from, to) => { if (!from.length) return; to.push(copy()); items = from.pop(); if (!item()) sel = null; save(); refresh(); };
  const set = n => { items = items.map(i => i.id === n.id ? n : i); };
  function select(id) { if (sel === id) return; sel = id; showFrame(); drawPlan(); panel(); wake(); if (id) say(`${KINDS[item().kind].name} selected`); }
  const act = {
    undo: () => swap(past, future), redo: () => swap(future, past),
    turn(by = Math.PI / 4) { const it = item(); if (!it) return; const n = turn(type(), items, it, by) || turn(type(), items, it, by * 2); if (!n) return toast(layerOf(it.kind) === 'wall' ? 'Pictures turn with the wall they hang on.' : 'No room to turn it here.'); change(() => set(n)); },
    remove() { const it = item(); if (!it) return; change(() => { items = items.filter(i => i !== it); sel = null; }); say(`${KINDS[it.kind].name} removed`); },
    copy() { const it = item(); if (it) act.add(it.kind, it); },
    finish(f) { const it = item(); if (it && it.f !== f) change(() => set({ ...it, f })); },
    add(kind, like) {
      if (items.length >= 80) return toast('This home is full. Remove something first.');
      let p; if (like) p = [like.x + Math.cos(like.r) * (KINDS[kind].w + .1), like.z - Math.sin(like.r) * (KINDS[kind].w + .1)]; else if (view === 'plan') { const v = sheet(); p = [clamp(v.cx - pan[0] / v.ppm, -TYPES[type()].w / 2 + .5, TYPES[type()].w / 2 - .5), clamp(v.cz - pan[1] / v.ppm, -DEPTH + .5, -.5)]; } else { const y = local(new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)).multiplyScalar(2.2).add(camera.position)); p = y; }
      let n = null; const crowd = view === 'room' ? [...items, { id: -1, kind: 'armchair', x: at[0], z: at[1], r: 0, f: 0 }] : items; for (const all of [crowd, items]) if (!n) for (const r of like ? [like.r] : [0, Math.PI / 2, Math.PI, -Math.PI / 2]) { const c = settle(type(), all, { id: nextId, kind, x: 0, z: 0, r: wrap(r), f: like?.f ?? 0 }, ...p, 6); if (c && (!n || Math.hypot(c.x - p[0], c.z - p[1]) < Math.hypot(n.x - p[0], n.z - p[1]) - .05)) n = c; }
      if (!n) return toast(`There is no free space for a ${KINDS[kind].name.toLowerCase()}.`);
      nextId++; change(() => { items = [...items, n]; sel = n.id; }); say(`${KINDS[kind].name} added`); if (innerWidth < 720) catalogue(false);
      if (view === 'room') { const w = toWorld(unit, n.x, .5, n.z).sub(camera.position); path = null; yawTo = yaw + wrap(Math.atan2(-w.x, -w.z) - yaw); pitchTo = clamp(Math.atan2(w.y, Math.hypot(w.x, w.z)), -.7, .4); }
    },
    reset() { change(() => { items = starting(type()).map(i => ({ ...i, id: nextId++ })); sel = null; }); toast('Back to the original furniture. Undo brings yours back.'); },
    nudge(dx, dz) { const it = item(); if (!it) return; const n = settle(type(), items, it, it.x + dx, it.z + dz, .3); if (n && Math.hypot(n.x - it.x, n.z - it.z) > .001) change(() => set(n)); },
  };

  // ---------- Panels ----------
  const swatches = $('#swatches'), cat = $('#catalogue');
  $('#kinds').innerHTML = [...new Set(Object.values(KINDS).map(v => v.cat))].map(c => `<h3>${c}</h3><ul>${Object.entries(KINDS).filter(([, v]) => v.cat === c).map(([id, v]) => { const m = Math.max(v.w, v.d) * 1.12; return `<li><button type="button" data-add="${id}"><svg viewBox="${-m / 2} ${-m / 2} ${m} ${m}" aria-hidden="true">${symbol(id)}</svg><span>${v.name}<small>${Math.round(v.w * 100)} × ${Math.round((layerOf(id) === 'wall' ? v.h : v.d) * 100)} cm</small></span></button></li>`; }).join('')}</ul>`).join('');
  function catalogue(open) { cat.hidden = !open; $('#add').setAttribute('aria-expanded', open); body.classList.toggle('shopping', open); if (view === 'plan' && !move) { place(); drawPlan(); wake(); } if (open) cat.querySelector('button').focus({ preventScroll: true }); }
  let shown = ''; function panel() {
    const it = item(); $('#inspect').hidden = !it; body.classList.toggle('holding', !!it); $('#undo').disabled = !past.length; $('#redo').disabled = !future.length; if (!it) { shown = ''; return; }
    const kd = KINDS[it.kind], fam = kd.fin; $('#inspect b').textContent = kd.name; $('#inspect small').textContent = fam[it.f][0]; $('#turn').hidden = layerOf(it.kind) === 'wall';
    if (shown !== it.id + it.kind) { shown = it.id + it.kind; swatches.innerHTML = fam.map(([n, c], i) => `<button type="button" data-f="${i}" aria-label="${n}" title="${n}" style="--c:${c}"></button>`).join(''); }
    [...swatches.children].forEach((b, i) => b.setAttribute('aria-pressed', i === it.f));
  }
  $('#add').onclick = () => catalogue(cat.hidden); $('#shut').onclick = () => { catalogue(false); $('#add').focus(); };
  $('#kinds').onclick = ev => { const b = ev.target.closest('[data-add]'); if (b) act.add(b.dataset.add); }; swatches.onclick = ev => { const b = ev.target.closest('[data-f]'); if (b) act.finish(+b.dataset.f); };
  for (const id of ['undo', 'redo', 'remove', 'copy', 'reset']) $('#' + id).onclick = () => act[id](); $('#turn').onclick = () => act.turn(); $('#done').onclick = () => { select(null); canvas.focus({ preventScroll: true }); };
  $('#to-room').onclick = () => go('room'); $('#to-plan').onclick = () => go('plan'); $('#skin').onclick = () => { materials = !materials; $('#skin').setAttribute('aria-pressed', materials); drawPlan(); wake(6); };

  // ---------- Blueprint view ----------
  function sheet() {
    const W = innerWidth, V = innerHeight, small = W < 720, l = small ? 40 : 60, r = (small ? 14 : 36) + (!small && !cat.hidden ? 316 : 0), t = small ? 150 : 128, b = small ? 128 : 100;
    const ppm = Math.min((W - l - r) / (TYPES[type()].w + .3), (V - t - b) / (DEPTH + BALCONY + .2)) * zoom;
    return { cx: 0, cz: (BALCONY - DEPTH) / 2, ppm, sx: l + (W - l - r) / 2 + pan[0], sy: t + (V - t - b) / 2 + pan[1] };
  }
  const toPlan = (x, y) => { const v = sheet(); return [v.cx + (x - v.sx) / v.ppm, v.cz + (y - v.sy) / v.ppm]; };
  function drawPlan(bad) { if (view !== 'plan' && !move) return; draw({ type: type(), items, sel, view: sheet(), bad, materials, size: [innerWidth, innerHeight] }); body.classList.toggle('skinned', materials); }
  const frustum = new THREE.Frustum(), v4 = new THREE.Matrix4(), windowBox = new THREE.Box3();
  const FOV = 3, qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), look = new THREE.Matrix4(), tA = new THREE.Vector3(), tB = new THREE.Vector3(), v3 = new THREE.Vector3(), tan = f => Math.tan(f * Math.PI / 360);
  /** Camera between standing in the room (k = 0) and hanging high above it (k = 1). */
  function place() {
    const v = sheet(), f0 = inFov(), eye = toWorld(unit, at[0], EYE, at[1]); qA.setFromEuler(e.set(pitch, yaw, 0));
    if (k === 0) { camera.position.copy(eye); camera.quaternion.copy(qA); camera.fov = f0; camera.near = .1; camera.far = 900; home.lift(0); scene.fog.near = 190; scene.fog.far = 760; }
    else {
      look.lookAt(v3.set(0, 1, 0), new THREE.Vector3(), new THREE.Vector3(0, 0, -unit.side)); qB.setFromRotationMatrix(look);
      const c = [v.cx + (innerWidth / 2 - v.sx) / v.ppm, v.cz + (innerHeight / 2 - v.sy) / v.ppm]; toWorldInto(tB, c[0], .4, c[1]); tA.set(0, 0, -3).applyQuaternion(qA).add(eye);
      const q = smooth(0, 1, k), h0 = 6 * tan(f0), h1 = innerHeight / v.ppm, h = Math.exp(Math.log(h0) + (Math.log(h1) - Math.log(h0)) * q), f = Math.exp(Math.log(f0) + (Math.log(FOV) - Math.log(f0)) * smooth(.25, 1, k)), dist = h / 2 / tan(f);
      camera.quaternion.slerpQuaternions(qA, qB, smooth(0, .8, k)); camera.position.lerpVectors(tA, tB, q).add(v3.set(0, 0, dist).applyQuaternion(camera.quaternion)); camera.fov = f; camera.near = dist > 16 ? dist - 14 : .1; camera.far = dist > 16 ? dist + 60 : 900;
      home.lift(smooth(0, .22, k)); outside.visible = false; scene.fog.near = 190 + 1e4 * k; scene.fog.far = 760 + 1e5 * k;
    }
    expose(k ? 1 : 1 - .52 * smooth(-.1, .75, -Math.cos(yaw) * unit.side) * smooth(-7, -2.5, at[1]) * (roomAt()?.wet ? 0 : 1)); camera.updateProjectionMatrix(); if (k === 0) { camera.updateMatrixWorld(); outside.visible = frustum.setFromProjectionMatrix(v4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).intersectsBox(windowBox); }
    svg.style.opacity = smooth(.62, 1, k); svg.style.visibility = k > .6 ? 'visible' : 'hidden';
  }
  const toWorldInto = (o, x, y, z) => o.copy(toWorld(unit, x, y, z));
  function go(to, then) {
    if (move || view === to && !then) return; path = null; view = to; body.dataset.view = to; $('#to-room').setAttribute('aria-pressed', to === 'room'); $('#to-plan').setAttribute('aria-pressed', to === 'plan'); zoom = 1; pan = [0, 0]; frame.visible = false; canvas.style.cursor = '';
    if (to === 'room') { const g = walk(); if (!g.free(...at)) { const i = g.near(...at); if (i >= 0) at = g.pos(i); } }
    move = { to: to === 'plan' ? 1 : 0, then }; drawPlan(); if (reduced.matches) { k = move.to; land(); } wake(4); say(to === 'plan' ? 'Blueprint view. Drag furniture to move it.' : 'Back in the room.');
  }
  function land() { const { then } = move; move = null; place(); drawPlan(); showFrame(); wake(4); then?.(); }

  // ---------- Pointer ----------
  const cast = (x, y) => { ndc.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); ray.setFromCamera(ndc, camera); return ray; };
  function under(x, y) { const h = cast(x, y).intersectObject(home.group, true).find(q => q.object.visible && !q.object.material.transparent); if (!h) return {}; let o = h.object; while (o && !o.userData.item) o = o.parent; return { id: o?.userData.item, point: h.point, floor: !o && h.point.y < unit.y + .06 || o && layerOf(items.find(i => i.id === o.userData.item).kind) === 'rug' }; }
  function planHit(x, y) { const slop = 9 / sheet().ppm; let best = null, score = 1e9; const [px, pz] = toPlan(x, y); for (const it of items) { const f = footprint(it), c = Math.cos(it.r), s = Math.sin(it.r), dx = px - it.x, dz = pz - it.z, u = Math.abs(dx * c - dz * s), v = Math.abs(dx * s + dz * c), pad = Math.max(0, slop - Math.min(f.w, f.d) / 2) + .02; if (u < f.w / 2 + pad && v < f.d / 2 + pad) { const a = f.w * f.d + (layerOf(it.kind) === 'rug' ? 100 : 0) + (it.id === sel ? -50 : 0); if (a < score) { score = a; best = it.id; } } } return best; }
  const plane = new THREE.Plane(), hitP = new THREE.Vector3();
  function grab(id, x, y) { const it = items.find(i => i.id === id), l = layerOf(it.kind); let p; if (view === 'plan') p = toPlan(x, y); else { const h = l === 'wall' ? ART_Y : l === 'ceiling' ? H - .8 : Math.min(.45, KINDS[it.kind].h); plane.setFromNormalAndCoplanarPoint(UP, v3.set(0, unit.y + h, 0)); p = under(x, y).point; if (l !== 'wall') { if (p) plane.constant = -clamp(p.y, unit.y, unit.y + 1.2); if (!cast(x, y).ray.intersectPlane(plane, hitP)) return null; p = hitP; } if (!p) return null; p = local(p); } return { id, off: [it.x - p[0], it.z - p[1]], before: copy(), wall: l === 'wall' }; }
  function haul(x, y) {
    const it = items.find(i => i.id === drag.id); let p;
    if (view === 'plan') p = toPlan(x, y); else if (drag.wall) { const h = cast(x, y).intersectObjects(home.group.children.filter(c => c !== home.furniture), true).find(q => !q.object.material.transparent); if (!h) return; p = local(h.point); } else { if (!cast(x, y).ray.intersectPlane(plane, hitP) || hitP.distanceTo(camera.position) > 14) return; p = local(hitP); }
    const n = settle(type(), items, it, p[0] + drag.off[0], p[1] + drag.off[1], 1.6); drawPlan(!n); if (!n) return; set(n); drag.moved = true; home.arrange(items); shade(); showFrame(); drawPlan(); wake(2);
  }
  const fingers = new Map(); let down = null, pinch = null;
  function pointerdown(ev) {
    if (move || !active) return; fingers.set(ev.pointerId, [ev.clientX, ev.clientY]); try { canvas.setPointerCapture(ev.pointerId); } catch { /* pointer already gone */ }
    if (view === 'plan' && fingers.size === 2) { const [a, b] = [...fingers.values()]; if (drag) { items = drag.before; drag = null; refresh(false); } down = null; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), zoom, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], at: toPlan((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) }; return; }
    if (ev.button) return; down = { x: ev.clientX, y: ev.clientY, px: ev.clientX, py: ev.clientY, moved: false };
    if (view === 'plan') { const id = planHit(ev.clientX, ev.clientY); if (id) { select(id); drag = grab(id, ev.clientX, ev.clientY); } } else if (sel) { const h = under(ev.clientX, ev.clientY); if (h.id === sel) drag = grab(sel, ev.clientX, ev.clientY); }
  }
  function zoomAt(z, x, y, p) { zoom = clamp(z, 1, 5); const v = sheet(); pan[0] += x - (v.sx + (p[0] - v.cx) * v.ppm); pan[1] += y - (v.sy + (p[1] - v.cz) * v.ppm); if (zoom === 1) pan = [0, 0]; const lim = [innerWidth * .5 * zoom, innerHeight * .5 * zoom]; pan = pan.map((q, i) => clamp(q, -lim[i], lim[i])); place(); drawPlan(); wake(2); }
  function pointermove(ev) {
    if (!active) return; if (fingers.has(ev.pointerId)) fingers.set(ev.pointerId, [ev.clientX, ev.clientY]); if (move) return;
    if (pinch && fingers.size === 2) { const [a, b] = [...fingers.values()]; zoomAt(pinch.zoom * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, pinch.at); return; }
    if (!down) { if (ev.pointerType === 'mouse') { const id = view === 'plan' ? planHit(ev.clientX, ev.clientY) : under(ev.clientX, ev.clientY).id; canvas.style.cursor = id ? id === sel || view === 'plan' ? 'move' : 'pointer' : ''; } return; }
    if (Math.hypot(ev.clientX - down.x, ev.clientY - down.y) > 6) down.moved = true; const dx = ev.clientX - down.px, dy = ev.clientY - down.py; if (!down.moved) return; down.px = ev.clientX; down.py = ev.clientY;
    if (drag) haul(ev.clientX, ev.clientY); else if (view === 'plan') { if (zoom > 1) { pan[0] += dx; pan[1] += dy; place(); drawPlan(); wake(); } } else { const s = camera.fov / innerHeight * Math.PI / 180 * 1.15; yawTo += dx * s; pitchTo = clamp(pitchTo + dy * s, -1.2, 1.2); if (path) path.free = true; body.classList.add('looked'); wake(); }
  }
  function pointerup(ev) {
    fingers.delete(ev.pointerId); if (pinch) { if (!fingers.size) pinch = null; down = null; return; } const d = down, g = drag; down = null; drag = null; if (!d || !active) return;
    if (g?.moved) { const now = items; items = g.before; change(() => { items = now; }); return; } if (d.moved || move) return;
    if (view === 'plan') { if (!planHit(ev.clientX, ev.clientY)) select(null); return; }
    const h = under(ev.clientX, ev.clientY); if (h.id && !(h.floor && sel !== h.id && !ev.altKey && layerOf(items.find(i => i.id === h.id).kind) === 'rug' && sel)) { if (h.id !== sel) select(h.id); } else if (sel) select(null); else if (h.floor) step(local(h.point));
  }
  function wheel(ev) { if (!active || view !== 'plan' || move) return; ev.preventDefault(); zoomAt(zoom * Math.exp(-ev.deltaY * .0015), ev.clientX, ev.clientY, toPlan(ev.clientX, ev.clientY)); }

  // ---------- Walking ----------
  const roomAt = () => LAYOUTS[type()].rooms.find(q => at[0] > q.area[0] && at[0] < q.area[1] && at[1] > q.area[2] && at[1] < q.area[3]);
  /** On entering a side room, look into it rather than at the nearest wall. */
  function face() { const r = roomAt(); if (!r) return; const dx = (r.area[0] + r.area[1]) / 2 - at[0], far = Math.abs(at[1] - r.area[2]) > Math.abs(at[1] - r.area[3]) ? r.area[2] : r.area[3], dz = (far + (r.area[2] + r.area[3]) / 2) / 2 - at[1]; yawTo = yaw + wrap(Math.atan2(-dx * unit.side, -dz * unit.side) - yaw); pitchTo = -.16; }
  const walk = () => grid || (grid = walkGrid(type(), items));
  function step(to, then, quick) { const p = route(type(), items, at, to); if (p.length) p[0] = [...at]; if (p.length < 2) { then?.(); return; } if (reduced.matches) { at = [...p.at(-1)]; if (!then) face(); place(); wake(); then?.(); return; } path = { p, i: 1, v: quick ? 4.2 : 2.3, from: roomAt() }; after = then; body.classList.add('looked'); wake(); }
  function tick(dt) {
    if (move) { k = clamp(k + (move.to ? dt : -dt) / 1.7, 0, 1); place(); wake(); if (k === move.to) land(); return; }
    if (view === 'plan') return;
    let moved = false;
    if (path) {
      let left = path.v * dt; while (path && left > 0) { const g = path.p[path.i], dx = g[0] - at[0], dz = g[1] - at[1], d = Math.hypot(dx, dz); if (d > .02 && !path.free && !after) { const want = Math.atan2(-dx * unit.side, -dz * unit.side); yawTo = yaw + wrap(want - yaw) * Math.min(1, 1); pitchTo += (-.06 - pitchTo) * Math.min(1, dt * 3); } if (d <= left) { at = [...g]; left -= d; if (++path.i >= path.p.length) { const w = path, t = after; path = after = null; if (t) t(); else if (!w.free && w.from !== roomAt()) face(); } } else { at = [at[0] + dx / d * left, at[1] + dz / d * left]; left = 0; } } moved = true;
    } else if (keys.size) { const f = (keys.has('w') ? 1 : 0) - (keys.has('s') ? 1 : 0), s = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0); if (f || s) { const l = Math.hypot(f, s), dx = (-Math.sin(yaw) * f + Math.cos(yaw) * s) / l * unit.side * dt * 2.1, dz = (-Math.cos(yaw) * f - Math.sin(yaw) * s) / l * unit.side * dt * 2.1, g = walk(); if (g.free(at[0] + dx, at[1] + dz)) at = [at[0] + dx, at[1] + dz]; else if (g.free(at[0] + dx, at[1])) at = [at[0] + dx, at[1]]; else if (g.free(at[0], at[1] + dz)) at = [at[0], at[1] + dz]; moved = true; } }
    if (!unit || !active) return;
    const r = reduced.matches ? 1 : 1 - Math.exp(-dt * (path && !path.free ? 4 : 14)); if (Math.abs(yawTo - yaw) + Math.abs(pitchTo - pitch) > 1e-4) moved = true; yaw += (yawTo - yaw) * r; pitch += (pitchTo - pitch) * r;
    mirror();
    if (moved) { place(); wake(); }
  }
  /** Tell the reflections which room you are in; the living space and kitchen count as one. */
  function mirror() { const r = roomAt(); if (!r || r === mirrored) return; mirrored = r; const open = q => /^(Living|Kitchen)/.test(q.name), set = open(r) ? LAYOUTS[type()].rooms.filter(open) : [r], lim = (i, f) => f(...set.map(q => q.area[i])); reflect(unit, [lim(0, Math.min), lim(1, Math.max), lim(2, Math.min), Math.max(...set.map(q => q.area[3])) > -.2 ? 0 : lim(3, Math.max)]); }

  addEventListener('keydown', ev => {
    if (!active || move || /SELECT|INPUT/.test(ev.target.tagName)) return; const c = ev.key.toLowerCase(), mod = ev.ctrlKey || ev.metaKey, onButton = ev.target.tagName === 'BUTTON';
    if (mod && c === 'z') { ev.preventDefault(); return ev.shiftKey ? act.redo() : act.undo(); } if (mod && c === 'y') { ev.preventDefault(); return act.redo(); } if (mod && c === 'd' && sel) { ev.preventDefault(); return act.copy(); } if (mod || ev.altKey) return;
    if (ev.key === 'Escape') { if (!cat.hidden) { catalogue(false); $('#add').focus(); } else if (sel) select(null); else if (view === 'plan') go('room'); else onLeave(); return; }
    if (c === 'b') return go(view === 'plan' ? 'room' : 'plan'); if (sel && (ev.key === 'Delete' || ev.key === 'Backspace')) { ev.preventDefault(); return act.remove(); } if (sel && c === 'r') return act.turn(ev.shiftKey ? -Math.PI / 4 : Math.PI / 4);
    const a = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[c];
    if (a && !onButton) { ev.preventDefault(); if (sel) { let [x, z] = a; if (view === 'room') { const q = Math.round((yaw + (unit.side < 0 ? Math.PI : 0)) / (Math.PI / 2)) * Math.PI / 2, s = Math.sin(q), o = Math.cos(q); [x, z] = [x * o + z * s, -x * s + z * o]; } act.nudge(x * .05, z * .05); } else if (view === 'room') { yawTo -= a[0] * .16; pitchTo = clamp(pitchTo - a[1] * .1, -1.2, 1.2); body.classList.add('looked'); wake(); } return; }
    if (view === 'room' && 'wasd'.includes(c) && c.length === 1) { keys.add(c); path = null; wake(); }
  });
  addEventListener('keyup', ev => keys.delete(ev.key.toLowerCase())); addEventListener('blur', () => keys.clear());
  canvas.addEventListener('pointerdown', pointerdown); canvas.addEventListener('pointermove', pointermove); canvas.addEventListener('pointerup', pointerup); canvas.addEventListener('wheel', wheel, { passive: false });
  canvas.addEventListener('pointercancel', ev => { fingers.delete(ev.pointerId); if (drag) { items = drag.before; drag = null; refresh(false); } down = pinch = null; });

  return {
    act, select, go, toast,
    /** Load a home's furniture before the camera sets off. */
    load(u, interior) {
      unit = u; home = interior; past = []; future = []; sel = null; k = 0; view = 'room'; body.dataset.view = 'room'; $('#to-room').setAttribute('aria-pressed', true); $('#to-plan').setAttribute('aria-pressed', false); path = null; grid = null; move = null;
      let saved = null; try { saved = localStorage.getItem(key(u)); } catch { /* storage blocked */ } items = saved && unpack(u.type, saved) || starting(u.type); nextId = 1 + Math.max(0, ...items.map(i => i.id)); home.arrange(items); home.group.add(frame); showFrame(); const hw = TYPES[u.type].w / 2; windowBox.makeEmpty().expandByPoint(toWorld(u, -hw, 0, -.3)).expandByPoint(toWorld(u, hw, H, 2));
      at = [TYPES[u.type].doorX, -1.15]; mirrored = null; mirror(); light(u, items);
    },
    arrive(q) { e.setFromQuaternion(q); yaw = yawTo = e.y; pitch = pitchTo = e.x; at = [TYPES[unit.type].doorX, -1.15]; active = true; catalogue(false); panel(); },
    /** Get back to the balcony door, from wherever you are, then hand over. */
    exit(then) { const door = [TYPES[unit.type].doorX, -1.15], off = () => { active = false; outside.visible = true; keys.clear(); then(); }; select(null); catalogue(false); if (move) return false; if (view === 'plan') { at = door; go('room', off); } else if (Math.hypot(at[0] - door[0], at[1] - door[1]) > .05) { if (reduced.matches) { at = door; off(); } else step(door, off, true); } else off(); return true; },
    /** Stand at a spot and face a heading, for tests. */
    stand(x, z, a, b = -.1) { at = [x, z]; yaw = yawTo = a + (unit.side < 0 ? Math.PI : 0); pitch = pitchTo = b; path = null; mirror(); place(); wake(12); },
    tick, resize() { if (unit && active) { place(); drawPlan(); wake(); } },
    get hidden3D() { return view === 'plan' && !move && !materials; }, get debug() { return { items, sel, view, at, moving: !!move || !!path, sheet: unit && sheet() }; },
  };
}
