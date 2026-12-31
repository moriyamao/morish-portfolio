// The fixed parts of each home: walls, floors, kitchen, bath and glazing. Furniture is placed on top.
import * as THREE from 'three';
import { M, box, soft, rod, lathe, turned, mesh, merge } from './kit.mjs';
import { TYPES, DEPTH, DOOR_W } from './plan.mjs';
import { LAYOUTS, T } from './layouts.mjs';
import { pieces, bounds } from './arrange.mjs';
import { lit } from './glow.mjs';
import { windowMaterial } from './windows.mjs';
import { H, createPiece, dress, pose } from './pieces.mjs';

function at(x, z, r, list) { const g = new THREE.Group(); g.add(...list); g.position.set(x, 0, z); g.rotation.y = r; return g; }
const bar = (l, x, y, z) => [turned(mesh(new THREE.CylinderGeometry(.006, .006, l, 10), M.brass, x, y, z), 0, 0, Math.PI / 2)];
function tap(x, y, z, k = 1) { const c = new THREE.CatmullRomCurve3([[0, 0, 0], [0, .2, 0], [0, .29, .03], [0, .31, .09], [0, .28, .15], [0, .24, .16]].map(p => new THREE.Vector3(p[0], p[1] * k, p[2] * k))); return [mesh(new THREE.TubeGeometry(c, 28, .011, 12), M.brass, x, y, z), rod(.022, .015, M.brass, x, y, z), turned(rod(.006, .07, M.brass, x + .045, y + .04, z), 0, 0, -1.2)]; }

const FIXED = {
  kitchen(w) { // back at z = -.3, facing +z
    const o = [], z0 = -.3, tall = .66, run = w - tall, x0 = -w / 2, cx = x0 + run / 2, n = Math.round(run / .6), dw = run / n;
    o.push(box(run, .1, .52, M.black, cx, 0, z0 + .27), box(run, .78, .56, M.black, cx, .1, z0 + .28), box(run + .01, .03, .635, M.counter, cx, .9, z0 + .318), box(run, .56, .012, M.tile, cx, .93, z0 + .006));
    for (let i = 0; i < n; i++) { const x = x0 + dw * (i + .5); if (i % 3 === 1) for (let k = 0; k < 3; k++) o.push(box(dw - .005, .253, .02, M.cabinet, x, .112 + k * .258, z0 + .575), ...bar(.2, x, .325 + k * .258, z0 + .605)); else o.push(box(dw - .005, .77, .02, M.cabinet, x, .112, z0 + .575), ...bar(.2, x, .83, z0 + .605)); o.push(box(dw - .008, .72, .022, M.walnut, x, 1.5, z0 + .335)); }
    o.push(box(run, .72, .32, M.black, cx, 1.495, z0 + .16), box(run, .012, .345, M.walnut, cx, 2.215, z0 + .173), box(run - .1, .008, .02, M.glow, cx, 1.485, z0 + .26, false));
    const fx = w / 2 - tall / 2; o.push(box(tall, 2.2, .6, M.walnut, fx, 0, z0 + .3), box(tall - .02, 1.42, .02, M.steel, fx, .78, z0 + .61), box(tall - .02, .72, .02, M.steel, fx, .05, z0 + .61), turned(rod(.009, .5, M.black, fx - .27, 1.0, z0 + .645)), turned(rod(.009, .3, M.black, fx - .27, .42, z0 + .645)));
    const hx = x0 + dw * 1.5, sx = x0 + run - dw * 1.4; o.push(soft(.58, .008, .5, M.screen, hx, .93, z0 + .31, .004)); for (const [a, b] of [[-.14, -.11], [.14, -.11], [-.14, .12], [.14, .12]]) { const ring = mesh(new THREE.RingGeometry(.075, .079, 36), M.steel, hx + a, .9395, z0 + .31 + b, false); ring.rotation.x = -Math.PI / 2; o.push(ring); }
    o.push(box(.5, .003, .38, M.black, sx, .9302, z0 + .32), box(.47, .002, .35, M.steel, sx, .9325, z0 + .32), ...tap(sx, .93, z0 + .1));
    o.push(turned(box(.3, .42, .02, M.oakTop, hx + .62, .93, z0 + .05), -.1), lathe([[0, 0], [.075, 0], [.085, .02], [.08, .12], [.05, .16], [.02, .17], [.018, .19], [0, .19]], M.black, .938, hx - .14, z0 + .2), lathe([[0, 0], [.045, 0], [.05, .01], [.05, .15], [.045, .16], [0, .16]], M.ceramic, .93, sx + .42, z0 + .14)); for (let i = 0; i < 5; i++) o.push(turned(rod(.006, .3, i % 2 ? M.oakTop : M.walnut, sx + .42 + (i - 2) * .014, .95, z0 + .14), .1 * (i - 2) / 2, 0, (i - 2) * -.09)); return o;
  },
  shower() { const s = .56, o = [soft(1.12, .05, 1.12, M.ceramic, 0, .012, 0, .02), box(1.12, 2.3, .012, M.tile, 0, .06, -s + .008), rod(.035, .004, M.steel, 0, .0625, 0)]; for (const [x, z, w, d] of [[0, s - .01, 1.1, .01]]) { o.push(box(w, 1.95, d, M.rail, x, .06, z, false), box(w, .025, .025, M.black, x, 2.0, z)); } o.push(rod(.01, 1.15, M.brass, 0, 1, -s + .05), turned(rod(.009, .32, M.brass, 0, 2.13, -s + .05), Math.PI / 2), rod(.12, .012, M.brass, 0, 2.1, -s + .36)); return o; },
  toilet: () => [soft(.36, .37, .5, M.ceramic, 0, .02, .07, .165), (() => { const lid = mesh(new THREE.CylinderGeometry(.19, .185, .035, 48), M.ceramic, 0, .4, .095); lid.scale.z = 1.26; return lid; })(), box(.42, 1.12, .14, M.oakTop, 0, 0, -.28), box(.2, .012, .1, M.steel, 0, 1.12, -.28)],
  basin: (w, d) => [box(w, .42, d - .02, M.walnut, 0, .36, 0), box(w - .02, .195, .018, M.walnut, 0, .57, d / 2 - .005), box(w - .02, .195, .018, M.walnut, 0, .37, d / 2 - .005), box(w + .01, .03, d, M.marble, 0, .78, 0), lathe([[0, .012], [.1, .012], [.15, .05], [.175, .115], [.182, .115], [.165, .04], [.11, 0], [0, 0]], M.ceramic, .81, 0, .03), ...tap(0, .81, -d / 2 + .07, .78), soft(w - .1, .9, .02, M.mirror, 0, 1.15, -d / 2 + .012, .009)],
};

const aoMap = (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 64; const g = c.getContext('2d'), im = g.createImageData(4, 64); for (let y = 0; y < 64; y++) for (let x = 0; x < 4; x++) im.data[(y * 4 + x) * 4 + 3] = 255 * Math.pow(1 - y / 63, 2.4); g.putImageData(im, 0, 0); return new THREE.CanvasTexture(c); })();
const AO = new THREE.MeshBasicMaterial({ map: aoMap, color: '#2a1a0e', transparent: true, opacity: .16, depthWrite: false });
/** Soft darkening where surfaces meet, along each wall face. */
function creases(type) {
  const pos = [], nor = [], uv = [], idx = [], e = .003, b = bounds(type), back = -DEPTH + .07;
  const quad = (p, n) => { const i = pos.length / 3; for (const [x, y, z] of p) pos.push(x, y, z); for (let k = 0; k < 4; k++) nor.push(...n); uv.push(0, 0, 1, 0, 1, 1, 0, 1); const [a, c, d] = p.map(q => new THREE.Vector3(...q)), f = c.sub(a).cross(d.clone().sub(a)).dot(new THREE.Vector3(...n)) > 0; idx.push(...(f ? [i, i + 1, i + 2, i, i + 2, i + 3] : [i, i + 2, i + 1, i, i + 3, i + 2])); };
  const run = (x0, z0, x1, z1, nx, nz, over) => { // (nx, nz) points into the room
    const o = (k, x, y, z) => [x + nx * k, y, z + nz * k];
    if (!over) quad([o(e, x0, 0, z0), o(e, x1, 0, z1), o(e, x1, .55, z1), o(e, x0, .55, z0)], [nx, 0, nz]); quad([o(e, x0, H - .03, z0), o(e, x1, H - .03, z1), o(e, x1, H - .5, z1), o(e, x0, H - .5, z0)], [nx, 0, nz]);
    if (!over) quad([o(0, x0, .015, z0), o(0, x1, .015, z1), o(.55, x1, .015, z1), o(.55, x0, .015, z0)], [0, 1, 0]); quad([o(0, x0, H - .034, z0), o(0, x1, H - .034, z1), o(.6, x1, H - .034, z1), o(.6, x0, H - .034, z0)], [0, -1, 0]);
  };
  run(b.x0, back, b.x0, 0, 1, 0); run(b.x1, back, b.x1, 0, -1, 0); run(b.x0, back, b.x1, back, 0, 1);
  for (const w of LAYOUTS[type].walls) for (const [p, q] of pieces(w)) for (const s of [1, -1]) if (w.axis === 'z') run(w.at + s * T / 2, p, w.at + s * T / 2, q, s, 0); else run(Math.max(p, b.x0), w.at + s * T / 2, Math.min(q, b.x1), w.at + s * T / 2, 0, s);
  for (const w of LAYOUTS[type].walls) for (const [p, q] of w.doors) for (const s of [1, -1]) if (w.axis === 'z') run(w.at + s * T / 2, p, w.at + s * T / 2, q, s, 0, true);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv.map((v, i) => i % 2 ? 1 - v : v), 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, AO); m.raycast = () => {}; return m;
}
const curtain = (x, w) => { const g = new THREE.PlaneGeometry(w, H - .1, 90, 1), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const t = p.getX(i); uv.setXY(i, t * 1.8, p.getY(i)); p.setZ(i, Math.sin(t * 52 + Math.sin(t * 9) * 1.4) * .042 + Math.sin(t * 23) * .014); } g.computeVertexNormals(); return mesh(g, M.sheer, x, H / 2 - .02, -.2); };

/** One reusable shell per layout, in unit-local space; `arrange` swaps its furniture. */
export function createInterior(type) {
  const { w, doorX } = TYPES[type], L = LAYOUTS[type], g = new THREE.Group(), solid = [], b = bounds(type), sk = .09;
  const flat = (x0, x1, z0, z1, y, mat, up = 1) => { const p = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-up * Math.PI / 2), m = mesh(p, mat, (x0 + x1) / 2, y, (z0 + z1) / 2, false), uv = p.attributes.uv, q = p.attributes.position; for (let i = 0; i < q.count; i++) uv.setXY(i, q.getZ(i) + m.position.z, q.getX(i) + m.position.x); return m; };
  solid.push(flat(-w / 2 + .08, w / 2 - .08, -DEPTH, 0, .01, M.oak), box(w, H, .06, M.wall, 0, 0, -DEPTH + .04));
  for (const r of L.rooms) if (r.wet) solid.push(flat(r.area[0], r.area[1], r.area[2], r.area[3], .012, M.bathFloor));
  const skirt = (x0, z0, x1, z1) => solid.push(box(Math.abs(x1 - x0) + .014, sk, Math.abs(z1 - z0) + .014, M.skirting, (x0 + x1) / 2, 0, (z0 + z1) / 2));
  for (const s of [-1, 1]) { solid.push(box(.04, H, DEPTH, M.wall, s * (w / 2 - .1), 0, -DEPTH / 2)); skirt(s * (w / 2 - .12), -DEPTH + .07, s * (w / 2 - .12), -.05); } skirt(b.x0, b.z0, b.x1, b.z0);
  for (const v of L.walls) {
    const put = (len, h, th, mat, mid, y) => v.axis === 'z' ? box(th, h, len, mat, v.at, y, mid) : box(len, h, th, mat, mid, y, v.at);
    for (const [p, q] of pieces(v)) solid.push(put(q - p, H, T, M.wall, (p + q) / 2, 0), put(q - p, sk, T + .014, M.skirting, (p + q) / 2, 0));
    for (const [p, q] of v.doors) { solid.push(put(q - p, H - 2.15, T, M.wall, (p + q) / 2, 2.15)); for (const [e, s] of [[p, -1], [q, 1]]) solid.push(put(.07, 2.18, T + .03, M.skirting, e + s * .033, 0), put(.02, 2.15, T + .012, M.skirting, e - s * .008, 0)); solid.push(put(q - p + .138, .07, T + .031, M.skirting, (p + q) / 2, 2.15)); }
  }
  for (const f of L.fixed) solid.push(at(f.x, f.z, f.r, FIXED[f.kind](f.w, f.d)));
  for (const r of L.rooms) if (r.wet) solid.push(turned(mesh(new THREE.CircleGeometry(.07, 28), M.glow, (r.area[0] + r.area[1]) / 2, H - .034, (r.area[2] + r.area[3]) / 2, false), Math.PI / 2));
  const top = lit(M.ceiling.clone()), roof = flat(-w / 2 + .08, w / 2 - .08, -DEPTH, 0, H - .03, top, -1), shades = creases(type); top.userData = {}; top.transparent = true;
  g.add(...merge(solid), shades, roof); for (const [x, cw] of L.curtains) g.add(curtain(x, cw));
  g.add(turned(mesh(new THREE.CylinderGeometry(.012, .012, w - .3, 10), M.black, 0, H - .05, -.2), 0, 0, Math.PI / 2));

  const pane = (a, c) => mesh(new THREE.PlaneGeometry(c - a, H), M.pane, (a + c) / 2, H / 2, 0, false);
  g.add(pane(-w / 2 + .08, doorX - DOOR_W / 2), pane(doorX + DOOR_W / 2, w / 2 - .08));
  const door = new THREE.Group(); door.add(mesh(new THREE.PlaneGeometry(DOOR_W, H - .1), M.pane, 0, H / 2, 0, false)); for (const s of [-1, 1]) door.add(box(.05, H - .1, .05, M.dark, s * (DOOR_W / 2 - .03), .05, 0)); for (const y of [.05, H - .1]) door.add(box(DOOR_W, .05, .05, M.dark, 0, y, 0));
  door.position.set(doorX, 0, -.07); g.add(door);
  const veil = mesh(new THREE.PlaneGeometry(w - .16, H), windowMaterial(true), 0, H / 2, -.3, false); veil.material.uniforms.size.value.set(w - .16, H); veil.raycast = () => {}; g.add(veil);
  const dir = doorX > w / 2 - 2.6 ? -1 : 1, furniture = new THREE.Group(), live = new Map(); g.add(furniture); g.visible = false;
  return {
    type, group: g, veil, furniture, setDoor: k => { door.position.x = doorX + dir * k * (DOOR_W - .1); },
    /** Fade the ceiling out for the view from above. */
    lift(k) { top.opacity = 1 - k; roof.visible = k < 1; shades.visible = k === 0; },
    pieceOf: id => live.get(id)?.g,
    /** Make the room match a list of pieces, reusing models that are already there. */
    arrange(items) {
      const keep = new Set(items.map(i => i.id));
      for (const [id, e] of live) if (!keep.has(id)) { furniture.remove(e.g); live.delete(id); }
      for (const it of items) { let e = live.get(it.id); if (e && e.kind !== it.kind) { furniture.remove(e.g); e = null; } if (!e) { e = { g: createPiece(it), kind: it.kind }; live.set(it.id, e); furniture.add(e.g); } dress(e.g, it); pose(e.g, it); }
    },
  };
}
