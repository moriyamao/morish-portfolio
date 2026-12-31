import * as THREE from 'three';
import { M, Batch, CUBE, rng, box } from './kit.mjs';
import { windowMaterial, cellOf, moodOf } from './windows.mjs';
import { SKY } from './sky.mjs';
import { units, TYPES, WIDTH, HALF_D, BALCONY, STOREY, SLAB, PODIUM, FLOORS, DOOR_W, CORRIDOR } from './plan.mjs';

const TOP = PODIUM + FLOORS * STOREY;
const low = SKY.data.slice(-SKY.w * 3); /** Average colour just above the horizon, for the haze. */ export const HORIZON = new THREE.Color(...[0, 1, 2].map(c => low.filter((_, i) => i % 3 === c).reduce((a, b) => a + b) / SKY.w));

/** A photographed sky (textures/sky.webp: upper half, brightness stored as a cube root), with hazy ground below. */
export async function createSky() {
  const t = await new THREE.TextureLoader().loadAsync(new URL('./textures/sky.webp', import.meta.url).href); t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
  return new THREE.Mesh(new THREE.SphereGeometry(700, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sky: { value: t }, haze: { value: HORIZON }, ground: { value: new THREE.Color(.34, .31, .26) } },
    vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform sampler2D sky; uniform vec3 haze,ground;
      void main(){ vec3 n=normalize(d); vec3 s=texture2D(sky,vec2(atan(n.z,n.x)/6.2831853+.5,1.-acos(clamp(n.y,0.,1.))/1.5707963)).rgb; s+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
      vec3 c=mix(haze,max(s,0.)*max(s,0.)*max(s,0.)*8.,smoothstep(0.,.09,n.y)); c=mix(c,ground,smoothstep(0.,-.12,n.y)); gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
  }));
}
export const SUN = new THREE.Vector3(-70, 42, 88);

export function createExterior(scene) {
  const g = new THREE.Group(), b = new Batch(), r = rng(21), plants = [], halfW = WIDTH / 2, fullD = 2 * (HALF_D + BALCONY);
  const cube = (key, mat, x, y, z, w, h, d) => b.add(key, CUBE, mat, x, y + h / 2, z, w, h, d);
  const plane = new THREE.PlaneGeometry(1, 1), view = windowMaterial();
  const slots = [];

  // Structure
  for (let f = 0; f <= FLOORS; f++) cube('slab', M.concrete, 0, PODIUM + f * STOREY - SLAB, 0, WIDTH + .7, SLAB, fullD + .1);
  for (let f = 1; f <= FLOORS; f++) for (const s of [1, -1])
    b.add('soffit', new THREE.BoxGeometry(1, 1, 1), M.soffit, 0, PODIUM + f * STOREY - SLAB - .02, s * (HALF_D + BALCONY / 2), WIDTH, .03, BALCONY - .1);
  cube('pier', M.pier, 0, PODIUM, 0, WIDTH, FLOORS * STOREY, CORRIDOR);
  for (const s of [1, -1]) { // end walls either side of a lit corridor window
    for (const z of [1, -1]) cube('pier', M.pier, s * (halfW + .06), PODIUM, z * (HALF_D / 2 + .55), .3, FLOORS * STOREY, HALF_D - 1.1);
    for (let f = 0; f < FLOORS; f++) b.add('corridor', plane, M.tinted, s * (halfW + .13), PODIUM + f * STOREY + 1.45, 0, 1.5, 2.5, 1, s * Math.PI / 2);
  }

  for (const u of units) {
    const s = u.side, X = x => u.cx + x * s, Z = z => u.z + z * s, ry = s > 0 ? 0 : Math.PI, h = STOREY - SLAB;
    // party walls run out as balcony dividers
    for (const e of [-1, 1]) {
      cube('pier', M.pier, X(e * u.w / 2), u.y, Z(-DEPTH_MID), .16, h, 8);
      if (e < 0 || Math.abs(u.cx + s * u.w / 2) > halfW - .1) cube('fin', M.concrete, X(e * u.w / 2), u.y, Z(BALCONY / 2), .16, h, BALCONY);
    }
    const slot = { glass: b.add('glass', plane, M.glass, X(0), u.y + h / 2, Z(0), u.w - .16, h, 1, ry) };
    slot.pane = b.add('homes', plane.clone(), view, X(0), u.y + h / 2, Z(-.32), u.w - .16, h, 1, ry); slot.cell = cellOf(u); slot.look = moodOf(r);
    slots.push(slot);
    // mullions, leaving the door clear
    const { doorX } = TYPES[u.type], d0 = doorX - DOOR_W / 2, d1 = doorX + DOOR_W / 2;
    const bars = new Set([d0, d1]);
    for (const [a, c] of [[-u.w / 2, d0], [d1, u.w / 2]]) { const n = Math.max(1, Math.round((c - a) / 1.5)); for (let i = 0; i <= n; i++) bars.add(a + (c - a) * i / n); }
    for (const x of bars) cube('frame', M.dark, X(x), u.y, Z(.02), .06, h, .1);
    for (const y of [0, h - .07]) cube('frame', M.dark, X(0), u.y + y, Z(.02), u.w, y ? .07 : .05, .1);
    // balustrade and a little life
    cube('rail', M.rail, X(0), u.y + .04, Z(BALCONY - .1), u.w - .2, 1, .03);
    cube('frame', M.dark, X(0), u.y + 1.04, Z(BALCONY - .1), u.w - .16, .05, .07);
    if (r() < .75) {
      const px = (r() < .5 ? -1 : 1) * (u.w / 2 - .5), k = .25 + r() * .2;
      if (Math.abs(px - doorX) > 1.5) { cube('pot', M.stone, X(px), u.y, Z(BALCONY - .5), .36, .4, .36); plants.push([X(px), u.y + .36, Z(BALCONY - .5), .7 + k * 1.6, 3 + (r() * 3 | 0)]); }
    }
  }

  const lobby = [];
  // Podium: glazed lobby, columns, canopy and sign
  cube('lobby', M.stone, 0, 0, 0, WIDTH - 5, PODIUM - SLAB, 2 * HALF_D - 5);
  for (const s of [1, -1]) {
    for (let i = 0; i < 4; i++) lobby.push(b.add('homes', plane, view, (i - 1.5) * (WIDTH - 5.4) / 4, 2.5, s * (HALF_D - 2.45), (WIDTH - 5.4) / 4, 4.6, 1, s > 0 ? 0 : Math.PI));
    b.add('glass2', plane, M.glass, 0, 2.5, s * (HALF_D - 2), WIDTH - 5, 5, 1, s > 0 ? 0 : Math.PI);
    for (let i = 0; i <= 8; i++) cube('fin', M.concrete, -halfW + .5 + i * (WIDTH - 1) / 8, 0, s * (HALF_D + .9), .5, PODIUM - SLAB, .5);
    for (let i = 0; i <= 20; i++) cube('frame', M.dark, -halfW + 2.5 + i * (WIDTH - 5) / 20, 0, s * (HALF_D - 1.98), .07, 5, .1);
    cube('canopy', M.dark, 0, 3.5, s * (HALF_D + 3.2), 8, .22, 5); cube('canopySoffit', M.soffit, 0, 3.46, s * (HALF_D + 3.2), 7.8, .04, 4.8);
    for (const x of [-3.6, 3.6]) cube('frame', M.dark, x, 0, s * (HALF_D + 5.3), .14, 3.5, .14);
  }
  // Roof: parapet, plant room, pergola and garden
  for (const s of [1, -1]) { cube('fin', M.concrete, 0, TOP, s * (HALF_D + BALCONY - .1), WIDTH + .7, 1.1, .2); cube('fin', M.concrete, s * (halfW + .25), TOP, 0, .2, 1.1, fullD); }
  cube('pier', M.pier, 6, TOP, 0, 10, 3.6, 7); cube('slab', M.concrete, 6, TOP + 3.6, 0, 10.8, .25, 7.8);
  for (let i = 0; i < 15; i++) cube('timber', M.timberOut, -15 + i, TOP + 2.8, 0, .12, .28, 11);
  for (const x of [-15, -8, -1]) for (const z of [-5, 5]) cube('timber', M.timberOut, x, TOP, z, .22, 2.8, .22);
  for (let i = 0; i < 34; i++) plants.push([-17 + r() * 34, TOP + .25, (r() < .5 ? -1 : 1) * (8.2 + r() * 1.4), .9 + r() * 1.3, 3 + (r() * 3 | 0)]);
  for (const s of [1, -1]) cube('pot', M.stone, 0, TOP, s * 9, WIDTH - 1.5, .35, 1.9);

  // Grounds: planters by the entrances and trees around the plot
  for (const s of [1, -1]) {
    for (const x of [-23, 23]) for (let i = 0; i < 9; i++) plants.push([x - 5.6 + i * 1.4 + r() * .4, .35, s * (12.9 + r() * .4), 1 + r() * .5, 3 + (i % 2)]);
    for (const x of [-23, 23]) g.add(box(13, .42, 1.5, M.stone, x, 0, s * 13.1));
    for (const x of [-34, -28, -22, 22, 28, 34]) plants.push([x + r() * 2, 0, s * (18 + r() * 5), 6 + r() * 2]); for (const z of [2, 8]) for (const e of [1, -1]) plants.push([e * (31 + r() * 6), 0, s * z, 6 + r() * 2.5]);
  }

  const sets = b.build(g, ['glass', 'glass2', 'rail', 'homes', 'corridor', 'soffit']);
  for (const k of ['soffit', 'homes']) sets[k].receiveShadow = false;
  { const n = sets.homes.count, look = new Float32Array(n * 4), cell = new Float32Array(n), geo = sets.homes.geometry; slots.forEach(s => { s.look.toArray(look, s.pane * 4); cell[s.pane] = s.cell; }); lobby.forEach((i, k) => { look.set([2.4, 1, .1, 0], i * 4); cell[i] = 0; }); geo.setAttribute('look', new THREE.InstancedBufferAttribute(look, 4)); geo.setAttribute('cell', new THREE.InstancedBufferAttribute(cell, 1)); }
  scene.add(g);

  const zero = new THREE.Matrix4().makeScale(0, 0, 0), saved = new Map();
  return {
    group: g,
    plants, box: [-halfW, halfW, TOP + 1, -HALF_D - BALCONY, HALF_D + BALCONY],
    lookOf: i => slots[i],
    /** Swap one unit's street-side stand-in for the real interior, or put it back. */
    setOpen(i, open) {
      for (const [k, id] of [['glass', slots[i].glass], ['homes', slots[i].pane]]) {
        const key = k + id;
        if (open && !saved.has(key)) { const m = new THREE.Matrix4(); sets[k].getMatrixAt(id, m); saved.set(key, m); sets[k].setMatrixAt(id, zero); }
        else if (!open && saved.has(key)) { sets[k].setMatrixAt(id, saved.get(key)); saved.delete(key); }
        sets[k].instanceMatrix.needsUpdate = true;
      }
    },
  };
}
const DEPTH_MID = 4;
