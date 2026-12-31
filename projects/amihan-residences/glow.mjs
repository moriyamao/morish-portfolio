// Puts the traced light onto indoor surfaces, and gives them reflections of the room they stand in.
import * as THREE from 'three';
import { gridFor, finish } from './light.mjs';

const small = () => { const t = new THREE.Data3DTexture(new Float32Array([.3, 0, .1, 0]), 1, 1, 1); t.type = THREE.FloatType; t.needsUpdate = true; return t; };
const U = { lR: { value: small() }, lG: { value: small() }, lB: { value: small() }, lHome: { value: new THREE.Matrix4() }, lSide: { value: 1 }, lRef: { value: .3 }, lProbe: { value: new THREE.Vector3() }, lLo: { value: new THREE.Vector3(-1e3, -1e3, -1e3) }, lHi: { value: new THREE.Vector3(1e3, 1e3, 1e3) }, lFloor: { value: 0 } };
const all = new Set(); let env = null;

const HEAD = `varying vec3 vRoom; uniform highp sampler3D lR,lG,lB; uniform mat4 lHome; uniform float lSide,lRef,lFloor; uniform vec3 lProbe,lLo,lHi; uniform vec3 lGlow;
vec3 roomRay(vec3 d){ vec3 p=clamp(vRoom,lLo+.02,lHi-.02), f=max((lHi-p)/d,(lLo-p)/d); return p+d*min(min(f.x,f.y),f.z)-lProbe; }`;
const LIGHT = `float lOcc=1.;
{ vec3 nW=transformNormalByInverseViewMatrix(geometryNormal,viewMatrix), gW=transformNormalByInverseViewMatrix(nonPerturbedNormal,viewMatrix), q=(lHome*vec4(vRoom+gW*.1,1.)).xyz; vec4 n=vec4(1.,nW.x*lSide,nW.y,nW.z*lSide), a=texture(lR,q), b=texture(lG,q), c=texture(lB,q);
  vec3 l=max(vec3(a.x,b.x,c.x)*.12,vec3(dot(a,n),dot(b,n),dot(c,n))); if(lGlow.x<0.){ vec4 m=vec4(1.,-n.yzw); l=mix(l,max(vec3(0.),vec3(dot(a,m),dot(b,m),dot(c,m))),.6); } irradiance=l*PI; lOcc=clamp(dot(l,vec3(.3,.6,.1))/lRef,.02,1.6); }
#include <lights_fragment_maps>
iblIrradiance=vec3(0.); radiance*=mix(1.,min(lOcc,1.),material.roughness);`;

/** Make a material take its ambient light from the room. `glow` lights a lampshade between two heights above the floor; [-1, 0, 0] lets light through, for curtains. */
export function lit(m, glow) {
  if (all.has(m)) return m; all.add(m); m.envMap = env; const g = { value: new THREE.Vector3(...(glow || [0, 0, 0])) };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, { lGlow: g });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRoom;').replace('#include <project_vertex>', '#include <project_vertex>\nvRoom=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <lights_fragment_maps>', LIGHT)
      .replace('#include <envmap_physical_pars_fragment>', THREE.ShaderChunk.envmap_physical_pars_fragment.replace('envMapRotation * reflectVec', 'envMapRotation * roomRay(reflectVec)'))
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif(lGlow.z>0.){ float y=vRoom.y-lFloor; totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.70,.40)*lGlow.z*smoothstep(lGlow.x-.01,lGlow.x+.01,y)*smoothstep(lGlow.y+.01,lGlow.y-.01,y)*(1.-.45*abs((y-lGlow.x)/(lGlow.y-lGlow.x)*2.-1.)); }');
  };
  m.customProgramCacheKey = () => 'room'; return m;
}
export function setReflections(t) { env = t; for (const m of all) if (m.envMap !== t) { if (!m.envMap) m.needsUpdate = true; m.envMap = t; } }
export function setRoomBox(probe, lo, hi) { U.lProbe.value.copy(probe); U.lLo.value.copy(lo).min(hi); U.lHi.value.copy(hi).max(lo); }

// ---------- Tracing, shared between background workers ----------
const half = v => THREE.DataUtils.toHalfFloat(Math.min(60, Math.max(-60, v)));
function upload(G, V) {
  const n = V.length / 12; let ref = 0; for (let i = 0; i < n; i++) ref += V[i * 12] * .3 + V[i * 12 + 4] * .6 + V[i * 12 + 8] * .1;
  const texs = ['lR', 'lG', 'lB'].map((k, c) => { const d = new Uint16Array(n * 4); for (let i = 0; i < n; i++) for (let h = 0; h < 4; h++) d[i * 4 + h] = half(V[i * 12 + c * 4 + h]); const t = new THREE.Data3DTexture(d, ...G.n); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 2; t.needsUpdate = true; return t; });
  return { texs, ref: ref / n };
}
export function createLight(onLight) {
  const count = Math.max(1, Math.min(8, (navigator.hardwareConcurrency || 4) - 2)), pool = [], cache = new Map(), waiting = new Map(); let job = 0, part = 0, timer = 0, current = '';
  /** Start the background workers, the first time a home is lit. */
  const start = () => { while (pool.length < count) { const w = new Worker(new URL('./light.worker.mjs', import.meta.url), { type: 'module' }); w.onmessage = ({ data }) => { const done = waiting.get(data.part); waiting.delete(data.part); done?.(data.out); }; pool.push(w); } };
  const run = (w, msg) => new Promise(done => { msg.part = ++part; waiting.set(msg.part, done); w.postMessage(msg); });
  async function pass(id, home, G, rays, prevG, prev) {
    const n = G.n[2], size = G.n[0] * G.n[1] * 12, V = new Float32Array(size * n), step = Math.max(1, Math.round(n / count / 3)); let next = 0;
    await Promise.all(pool.map(async w => { let first = true; while (next < n && id === job) { const a = next, b = next = Math.min(n, a + step), out = await run(w, { home, G, rays, a, b, prevG, prev: first ? prev : undefined, fresh: first }); first = false; if (id === job) V.set(out, a * size); } }));
    return id === job ? V : null;
  }
  const show = e => { ['lR', 'lG', 'lB'].forEach((k, i) => { U[k].value = e.texs[i]; }); U.lRef.value = e.ref; };
  const fresh = (k, e) => { const old = cache.get(k); cache.delete(k); cache.set(k, e); show(e); old?.texs.forEach(t => t.dispose()); while (cache.size > 6) { const [q, v] = cache.entries().next().value; cache.delete(q); v.texs.forEach(t => t.dispose()); } onLight(); };
  async function trace(k, home) {
    start(); const id = ++job; let G = gridFor(home.type, .25), V = null, pg = null;
    for (let i = 0; i < 4; i++) { const got = await pass(id, home, G, i < 3 ? 32 : 96, pg, V); if (!got) return; V = finish(G, got, i === 3 ? 2 : 0); pg = G; }
    fresh(k, upload(G, V)); const F = gridFor(home.type, .14), out = await pass(id, home, F, 200, G, V); if (!out) return;
    fresh(k, { ...upload(F, finish(F, out, 2)), full: true });
  }
  return {
    /** Point the lighting at a home and trace it if this arrangement has not been seen yet. */
    light(u, items, delay = 0) {
      const home = { type: u.type, side: u.side, items: items.map(({ kind, x, z, r, f }) => ({ kind, x, z, r, f })) }, k = JSON.stringify(home), G = gridFor(u.type, .25); if (k === current) return; current = k; clearTimeout(timer); job++;
      const s = u.side; U.lSide.value = s; U.lFloor.value = u.y; U.lHome.value.set(s / G.size[0], 0, 0, -(u.cx * s + G.o[0]) / G.size[0], 0, 1 / G.size[1], 0, -u.y / G.size[1], 0, 0, s / G.size[2], -(u.z * s + G.o[2]) / G.size[2], 0, 0, 0, 1);
      const hit = cache.get(k); if (hit?.full) { cache.delete(k); cache.set(k, hit); show(hit); onLight(); return; }
      timer = setTimeout(() => trace(k, home), delay);
    },
    get busy() { return waiting.size > 0; },
  };
}
