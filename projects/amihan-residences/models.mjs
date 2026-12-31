// Loads the product models in models/ once each, on demand.
import * as THREE from 'three';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { MeshoptDecoder } from './vendor/meshopt_decoder.module.js';
import { lit } from './glow.mjs';
import { asset } from './device.mjs';
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), cache = new Map();
/** Lampshades: the glowing band, in heights above the model's base, and its strength. */
const SHADES = { 'lamp-0': [1.24, 1.55, 1.1], tlamp: [.2, .51, 1.2] };
async function fetchModel(name) {
  const url = asset('models', `${name}.glb`); let g;
  for (let n = 0; !g; n++) try { g = await loader.loadAsync(url); } catch (e) { if (n === 3) throw e; await new Promise(r => setTimeout(r, 250 * 2 ** n)); }
  g.scene.updateMatrixWorld(true); const out = [];
  g.scene.traverse(o => { if (!o.isMesh) return; const m = o.material; m.transparent = false; m.depthWrite = true; for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k]) m[k].anisotropy = 8; if (m.alphaTest) { m.side = THREE.DoubleSide; m.alphaTest = .62; } if (!SHADES[name]) lit(m); out.push({ geometry: o.geometry, material: m, matrix: o.matrixWorld.clone() }); });
  return out;
}
/** `lift` is how high the model stands, so a lampshade glows at the right height. */
export function model(name, lift = 0) {
  const s = SHADES[name], key = s ? `${name}@${lift}` : name;
  if (!cache.has(key)) {
    const p = s ? raw(name).then(parts => parts.map(q => ({ ...q, material: lit(q.material.clone(), [s[0] + lift + .01, s[1] + lift + .01, s[2]]) }))) : raw(name);
    p.then(v => { p.ready = v; }, () => { cache.delete(key); console.warn(`Model missing: ${name}`); }); cache.set(key, p);
  }
  return cache.get(key);
}
const files = new Map(), raw = name => { if (!files.has(name)) { const p = fetchModel(name); p.catch(() => files.delete(name)); files.set(name, p); } return files.get(name); };
