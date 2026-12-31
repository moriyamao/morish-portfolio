// Shared materials and geometry helpers. Surface images live in textures/ (photo scans, see CREDITS.md).
import * as THREE from 'three';
import { SURFACES } from './textures.mjs';
import { lit } from './glow.mjs';
import { picture } from './device.mjs';

export function rng(seed) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function canvasTexture(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
const std = (color, roughness = .85, more = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...more });
/** A material whose colour, relief and shine come from a baked surface; `color` tints it. */
const surf = (surface, color = '#ffffff', more = {}) => { const { relief = 1, bake = ['map', 'normalMap', 'roughnessMap'], world, ...rest } = more, m = std(color, 1, rest); m.normalScale.setScalar(relief); m.userData = { surface, bake, world }; return m; };

export const M = {
  // outside
  concrete: surf('concrete', '#f3ece0', { world: 1 }), pier: surf('concrete', '#dccfbd', { world: 1 }), stone: surf('concrete', '#9c9286', { world: 1 }), dark: std('#2b2e30', .42, { metalness: .55 }),
  soffit: surf('slats', '#ffffff', { world: 1 }), timberOut: surf('slats', '#b3a48f', { world: 1 }), paving: surf('paving', new THREE.Color(1.5, 1.42, 1.3), { world: 1, bake: ['map'] }), asphalt: surf('asphalt', '#ffffff', { world: 1, bake: ['map'] }), grass: surf('grass', '#ffffff', { world: 2, bake: ['map'] }), city: surf('facade', '#ffffff'), city2: surf('facade2', '#ffffff'), city3: surf('facade3', '#ffffff'), city4: surf('facade4', '#ffffff'), plain: surf('concrete', '#ffffff', { world: 1 }), car: std('#ffffff', .24, { vertexColors: true, envMapIntensity: 1.2 }), tinted: std('#1b2124', .06, { envMapIntensity: 1.4 }),
  glass: std('#a9c3c9', .05, { transparent: true, opacity: .16, envMapIntensity: 2.2, depthWrite: false }), rail: std('#c3d8da', .08, { transparent: true, opacity: .2, envMapIntensity: 1.6, depthWrite: false }),
  // inside
  oak: surf('oak', '#ffffff', { relief: .8 }), oakTop: surf('oakTop'), walnut: surf('walnut', new THREE.Color(1, 1.12, .9)), wall: surf('plaster', '#f3f1ec', { relief: .7 }), ceiling: surf('plaster', '#fbfaf8', { relief: .5 }), trim: surf('oakTop', '#d9cbb8'), skirting: std('#f1ede5', .5),
  counter: surf('stone', '#ffffff'), marble: surf('marble', '#ffffff'), tile: surf('zellige'), bathFloor: surf('bathTile'), cabinet: std('#56665a', .48), steel: std('#c9cbca', .3, { metalness: .9 }), ceramic: std('#f3f1ec', .12), mirror: std('#dfe6e6', .03, { metalness: 1, envMapIntensity: 1 }),
  sheer: surf('linen', '#fffaf0', { side: THREE.DoubleSide, transparent: true, opacity: .93, bake: ['map', 'normalMap'], relief: .5 }),
  black: std('#1d1e1f', .4, { metalness: .5 }), brass: std('#b08a4e', .28, { metalness: .95 }), screen: std('#0a0c0e', .1, { envMapIntensity: .7 }), pane: std('#0a0d0e', .03, { transparent: true, opacity: .4, depthWrite: false }),
  glow: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffdca8').multiplyScalar(2.2) }),
};

// Instanced exterior pieces are stretched cubes, so their texture position comes from the world, not the cube.
function worldMapped(m) {
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
    { vec4 wp=vec4(position,1.); vec3 wn=normal;
    #ifdef USE_INSTANCING
      wp=instanceMatrix*wp; wn=mat3(instanceMatrix)*wn;
    #endif
      wp=modelMatrix*wp; wn=abs(mat3(modelMatrix)*wn); vec2 q=wn.y>wn.x&&wn.y>wn.z?wp.xz:(wn.x>wn.z?wp.zy:wp.xy);
    #ifdef USE_MAP
      vMapUv=(mapTransform*vec3(q,1.)).xy;
    #endif
    #ifdef USE_NORMALMAP
      vNormalMapUv=(normalMapTransform*vec3(q,1.)).xy;
    #endif
    #ifdef USE_ROUGHNESSMAP
      vRoughnessMapUv=(roughnessMapTransform*vec3(q,1.)).xy;
    #endif
    }`); };
  const base = m.onBeforeCompile; if (m.userData.world > 1) m.onBeforeCompile = s => { base(s); // break up the repeat over open ground
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      float gN(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1,0),vec2(127.1,311.7)),dot(i+vec2(0,1),vec2(127.1,311.7)),dot(i+1.,vec2(127.1,311.7))))*43758.5453); return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 far=texture2D(map,vMapUv.yx*.173+.37).rgb; diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*far,.5)*(.62+.42*gN(vMapUv*.9)+.38*gN(vMapUv*.21)); }`); };
  m.customProgramCacheKey = () => 'world' + (m.userData.world > 1);
}
async function loadSurface(name, key) {
  const [w, h] = SURFACES[name].size, t = await picture(`${name}-${key}.webp`);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.repeat.set(1 / w, 1 / h); if (key === 'map') t.colorSpace = THREE.SRGBColorSpace; return t;
}
const INDOORS = ['oak', 'oakTop', 'walnut', 'wall', 'ceiling', 'trim', 'skirting', 'counter', 'marble', 'tile', 'bathFloor', 'cabinet', 'steel', 'ceramic', 'mirror', 'pane', 'black', 'brass', 'screen'];
/** Load the surfaces seen from the street, or the ones seen inside a home. */
export async function initMaterials(indoors) {
  const all = Object.values(M).filter(m => m.userData?.surface && indoors === !(m.userData.world || m.userData.surface.startsWith('facade')));
  const baked = {}, want = new Set(all.flatMap(m => m.userData.bake.map(k => `${m.userData.surface} ${k}`)));
  await Promise.all([...want].map(async s => { const [name, k] = s.split(' '); try { (baked[name] ||= {})[k] = await loadSurface(name, k); } catch { console.warn(`Texture missing: ${s}`); } }));
  for (const m of all) { for (const k of m.userData.bake) m[k] = baked[m.userData.surface]?.[k] || null; if (!m.userData.bake.includes('roughnessMap')) m.roughness = .96; if (m.userData.world) worldMapped(m); }
}
for (const k of INDOORS) lit(M[k]);
lit(M.sheer, [-1, 0, 0]);

// ---------- Geometry, with textures laid out in metres and grain along the longest side ----------
let part = 0;
function layUV(g, w, h, d) {
  const p = g.attributes.position, n = g.userData.face || g.attributes.normal, uv = g.attributes.uv, long = w >= h && w >= d ? 0 : h >= d ? 1 : 2, o = (part = (part * 73 + 41) % 997) / 97;
  for (let i = 0; i < p.count; i++) { const a = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))], c = [p.getX(i), p.getY(i), p.getZ(i)], ax = a[0] > a[1] && a[0] > a[2] ? 0 : a[1] > a[2] ? 1 : 2, r = [0, 1, 2].filter(k => k !== ax), u = r.includes(long) ? long : r[0], v = r.find(k => k !== u); uv.setXY(i, c[u] + o, c[v]); }
  delete g.userData.face; return g;
}
export function mesh(geo, mat, x = 0, y = 0, z = 0, shadow = true) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = shadow; return m; }
/** Box whose y is its underside. */
export const box = (w, h, d, mat, x, y, z, shadow) => mesh(layUV(new THREE.BoxGeometry(w, h, d), w, h, d), mat, x, y + h / 2, z, shadow);
/** Rounded box; `puff` swells the top like a filled cushion. */
export function soft(w, h, d, mat, x, y, z, r = .05, puff = 0) {
  const H = [w / 2, h / 2, d / 2]; r = Math.min(r, ...H.map(v => v * .98));
  const g = new THREE.BoxGeometry(2, 2, 2, 8, 8, 8), p = g.attributes.position, n = g.attributes.normal, face = n.clone(), P = [0, 0, 0], I = [0, 0, 0];
  for (let i = 0; i < p.count; i++) {
    const t = [p.getX(i), p.getY(i), p.getZ(i)]; let l = 0;
    for (let k = 0; k < 3; k++) { const a = Math.abs(t[k]), s = Math.sign(t[k]), c = H[k] - r; I[k] = a <= .5 ? s * a * 2 * c : s * c; P[k] = a <= .5 ? 0 : s * (a - .5) * 2; l += P[k] ** 2; }
    l = Math.sqrt(l); const q = P.map(v => v / l), X = I[0] + q[0] * r, Z = I[2] + q[2] * r, u = X / H[0], v = Z / H[2], lift = puff * Math.max(0, q[1]);
    p.setXYZ(i, X, I[1] + q[1] * r + lift * (1 - u * u) * (1 - v * v), Z);
    const nx = q[0] + lift * 2 * u / H[0] * (1 - v * v), nz = q[2] + lift * 2 * v / H[2] * (1 - u * u), m = Math.hypot(nx, q[1], nz); n.setXYZ(i, nx / m, q[1] / m, nz / m);
  }
  g.userData.face = face; return mesh(layUV(g, w, h, d), mat, x, y + h / 2, z);
}
export function rod(r, h, mat, x, y, z, r2 = r, seg = 20) { const g = new THREE.CylinderGeometry(r2, r, h, seg), uv = g.attributes.uv, n = g.attributes.normal, p = g.attributes.position; for (let i = 0; i < uv.count; i++) if (Math.abs(n.getY(i)) > .9) uv.setXY(i, p.getX(i), p.getZ(i)); else uv.setXY(i, uv.getY(i) * h, uv.getX(i) * r * 6.28); return mesh(g, mat, x, y + h / 2, z); }
export const lathe = (pts, mat, y = 0, x = 0, z = 0) => mesh(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 36), mat, x, y, z);
export const turned = (m, rx = 0, ry = 0, rz = 0) => { m.rotation.set(rx, ry, rz); return m; };

/** Bakes a set of parts into one mesh per material. */
export function merge(parts) {
  const root = new THREE.Group(), by = new Map(); root.add(...parts); root.updateMatrixWorld(true);
  root.traverse(o => { if (o.isMesh) { const k = o.material.uuid + o.castShadow; if (!by.has(k)) by.set(k, []); by.get(k).push(o); } });
  return [...by.values()].map(list => {
    const pos = [], nor = [], uv = [], idx = [], v = new THREE.Vector3(), nm = new THREE.Matrix3();
    for (const { geometry: g, matrixWorld: m } of list) { const base = pos.length / 3, p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv; nm.getNormalMatrix(m); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); uv.push(t.getX(i), t.getY(i)); } if (g.index) for (const i of g.index.array) idx.push(base + i); else for (let i = 0; i < p.count; i++) idx.push(base + i); g.dispose(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const o = new THREE.Mesh(g, list[0].material); o.castShadow = list[0].castShadow; o.receiveShadow = true; return o;
  });
}
/** Collects transforms per material/geometry, then emits one InstancedMesh each. */
export class Batch {
  constructor() { this.sets = new Map(); this.o = new THREE.Object3D(); }
  add(key, geo, mat, x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, color) {
    if (!this.sets.has(key)) this.sets.set(key, { geo, mat, items: [] });
    this.o.position.set(x, y, z); this.o.scale.set(sx, sy, sz); this.o.rotation.set(0, ry, 0); this.o.updateMatrix();
    return this.sets.get(key).items.push({ m: this.o.matrix.clone(), color }) - 1;
  }
  build(parent, noShadow = []) {
    const out = {};
    for (const [key, { geo, mat, items }] of this.sets) {
      const im = new THREE.InstancedMesh(geo, mat, items.length);
      items.forEach(({ m, color }, i) => { im.setMatrixAt(i, m); if (color) im.setColorAt(i, color); });
      im.castShadow = im.receiveShadow = !noShadow.includes(key);
      im.computeBoundingSphere(); parent.add(im); out[key] = im;
    }
    return out;
  }
}
export const CUBE = new THREE.BoxGeometry(1, 1, 1);
