// Furniture: scanned product models from models/, dressed with a few props. Back faces -z, standing on y = 0.
import * as THREE from 'three';
import { M, box, soft, turned, mesh, merge } from './kit.mjs';
import { KINDS, layerOf, ART_Y } from './layouts.mjs';
import { STOREY, SLAB } from './plan.mjs';
import { model } from './models.mjs';
export const H = STOREY - SLAB;
const Q = Math.PI / 2, once = new Map(), made = (k, build) => { if (!once.has(k)) once.set(k, merge(build()).map(m => ({ geometry: m.geometry, material: m.material, matrix: new THREE.Matrix4(), shadow: m.castShadow }))); return once.get(k); };
const tv = () => made('tv', () => [soft(1.46, .84, .034, M.black, 0, .05, 0, .012), box(1.435, .81, .004, M.screen, 0, .065, .018), box(.5, .012, .22, M.black, 0, 0, 0), box(.07, .1, .03, M.black, 0, .01, -.012)]);
const laptop = () => made('laptop', () => [soft(.33, .014, .23, M.steel, 0, 0, 0, .006), box(.27, .002, .1, M.black, 0, .0135, -.03), turned(soft(.33, .225, .008, M.steel, 0, .01, -.145, .003), -.3), turned(box(.312, .2, .002, M.screen, 0, .022, -.139), -.3)]);
const bulb = r => made('bulb' + r, () => [mesh(new THREE.SphereGeometry(r, 20, 14), M.glow, 0, 0, 0, false)]);

// What stands where: { m: model name, or p: made parts; x, y, z, tilt, r (turn), s (scale) }
const books = (x, y, z, s = .92) => ({ m: 'books', x, y, z, s });
const RECIPE = {
  sofa3: f => [{ m: `pillow-${f === 1 ? 0 : 1}`, x: -.68, y: .69, z: -.2, tilt: -.28, r: .16 }, { m: `pillow-${f === 1 ? 1 : 0}`, x: .7, y: .69, z: -.2, tilt: -.28, r: -.14 }],
  sofa2: f => [{ m: `pillow-${f}`, x: .44, y: .68, z: -.18, tilt: -.28, r: -.16 }],
  coffee: f => [{ m: 'bowl', y: [.44, .46][f], z: -.2, x: .02 }, { m: 'vase-1', y: [.44, .46][f], z: .26, x: -.05 }],
  media: f => [{ p: tv, y: [.5, .66][f], z: -.05 }],
  shelf: f => f ? [books(-.33, 1.52, -.04), books(-.33, .8, -.04), books(-.2, .1, -.04, 1), { m: 'vase-0', x: .02, y: 1.16, z: 0 }, { m: 'bowl', x: 0, y: .44, z: 0 }] : [books(-.12, 1.52, -.04, .88), books(-.36, .8, -.04, .88), { m: 'vase-0', x: .1, y: 1.16, z: 0 }, { m: 'vase-1', x: -.12, y: .44, z: 0 }],
  table: f => [{ m: 'bowl', y: [.75, .77][f], x: -.12, s: 1.2 }, { m: 'vase-0', y: [.75, .77][f], x: .2, z: .05 }],
  tableS: f => [{ m: 'vase-1', y: [.72, .75][f] }],
  night: f => [{ m: 'tlamp', y: [.58, .47][f], x: -.02 }],
  desk: () => [{ p: laptop, x: -.12, y: .76, z: .05 }, { m: 'vase-0', x: .55, y: .76, z: -.12 }],
  lamp: f => f ? [{ p: () => bulb(.045), y: 1.36 }] : [],
  pendant: f => [{ p: () => bulb(.04), y: [-1.0, -.68][f] }],
};
const TURN = { coffee: Q }, FILE = { rugL: 'rug', rugS: 'rug' };
const recipe = ({ kind, f }) => [{ m: `${FILE[kind] || kind}-${f}`, main: true, r: TURN[kind] || 0, z: kind === 'art' ? -.024 : 0 }, ...(RECIPE[kind]?.(f) || [])];

const shadowMap = (() => { const n = 96, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), im = g.createImageData(n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = Math.max(0, Math.abs(x / (n - 1) * 2 - 1) - .62) / .38, b = Math.max(0, Math.abs(y / (n - 1) * 2 - 1) - .62) / .38, k = Math.max(0, 1 - Math.hypot(a, b)); im.data[(y * n + x) * 4 + 3] = 255 * k * k * (3 - 2 * k); } g.putImageData(im, 0, 0); return new THREE.CanvasTexture(c); })();
const contact = new THREE.MeshBasicMaterial({ map: shadowMap, color: '#120b06', transparent: true, opacity: .3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }), blob = new THREE.PlaneGeometry(1, 1).rotateX(-Q);

let arrived = () => {}; export const onArrival = fn => { arrived = fn; };
const lists = it => recipe(it).map(q => q.m ? model(q.m, q.y || 0) : q.p());
function build(g, it, got) {
  const k = KINDS[it.kind], o = new THREE.Object3D(), T = new THREE.Matrix4(), size = new THREE.Vector3(), mid = new THREE.Vector3(); o.rotation.order = 'YXZ'; g.clear();
  recipe(it).forEach((q, i) => {
    const parts = got[i]; if (!parts) return; o.position.set(q.x || 0, q.y || 0, q.z || 0); o.rotation.set(q.tilt || 0, q.r || 0, 0); o.scale.setScalar(q.s || 1);
    if (layerOf(it.kind) === 'rug') { const b = new THREE.Box3(); for (const p of parts) { if (!p.geometry.boundingBox) p.geometry.computeBoundingBox(); b.union(p.geometry.boundingBox.clone().applyMatrix4(p.matrix)); } b.getSize(size); b.getCenter(mid); o.scale.set(k.w / size.x, .016 / size.y, k.d / size.z); o.position.set(-mid.x * o.scale.x, .013 - b.min.y * o.scale.y, -mid.z * o.scale.z); }
    o.updateMatrix(); for (const p of parts) { const m = new THREE.Mesh(p.geometry, p.material); T.multiplyMatrices(o.matrix, p.matrix).decompose(m.position, m.quaternion, m.scale); m.castShadow = p.shadow !== false && layerOf(it.kind) !== 'rug'; m.receiveShadow = true; g.add(m); }
    if (q.m && !q.main && !/pillow|books/.test(q.m)) { const s = new THREE.Mesh(blob, contact), r = q.m === 'bowl' ? .3 : q.m === 'tlamp' ? .27 : .17; s.scale.set(r, 1, r); s.position.set(q.x || 0, q.y + .003, q.z || 0); s.renderOrder = 1; s.raycast = () => {}; g.add(s); }
  });
  if (layerOf(it.kind) === 'floor') { const s = new THREE.Mesh(blob, contact); s.scale.set(k.w * 1.2 + .06, 1, k.d * 1.2 + .06); s.position.y = .031; s.renderOrder = 1; s.raycast = () => {}; g.add(s); }
}
/** Show the version of a piece that `it` asks for, keeping the old one on screen until it has loaded. */
export function dress(g, it) {
  const look = `${it.kind}-${it.f}`; if (g.userData.look === look) return; g.userData.look = look; const all = lists(it);
  if (all.every(p => Array.isArray(p) || p.ready)) return build(g, it, all.map(p => p.ready || p));
  Promise.allSettled(all).then(r => { if (g.userData.look !== look) return; build(g, it, r.map(v => v.value)); if (r[0].status === 'rejected') g.userData.look = ''; arrived(g); });
}
/** A placed piece of furniture. */
export function createPiece(it) { const g = new THREE.Group(); g.userData.item = it.id; dress(g, it); return g; }
export function pose(g, it) { const l = layerOf(it.kind); g.position.set(it.x, l === 'wall' ? ART_Y : l === 'ceiling' ? H - .03 : .01, it.z); g.rotation.y = it.r; }
