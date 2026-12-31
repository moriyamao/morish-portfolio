// The neighbourhood: streets, blocks of buildings, parks, trees, parked cars and far hills.
import * as THREE from 'three';
import { picture } from './device.mjs';
import { M, Batch, CUBE, rng, canvasTexture } from './kit.mjs';

const PX = 100, PZ = 76, ROAD = 5.5, KERB = 8.5;                 // spacing of the streets, half road width, back of the pavement
const SITE = 2, PARK = 1, N = 32, block = new Uint8Array(N * N * 4), kind = (i, j) => block[((j + 16) * N + i + 16) * 4];
{ const r = rng(5); for (let j = -16; j < 16; j++) for (let i = -16; i < 16; i++) { const near = Math.max(Math.abs(i), Math.abs(j)); block[((j + 16) * N + i + 16) * 4] = !near ? SITE : (i === 0 && j === 1) || (i === -1 && j === -1) || (near > 1 && r() < .13) ? PARK : 0; } }

// ---------- Ground, painted from its position so the whole city is one flat sheet ----------
function ground() {
  const map = new THREE.DataTexture(block, N, N); map.needsUpdate = true;
  const m = new THREE.MeshStandardMaterial({ roughness: .95, map: M.asphalt.map }), extra = { blocks: { value: map }, pave: { value: M.paving.map }, lawn: { value: M.grass.map } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, extra); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=(modelMatrix*vec4(position,1.)).xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vG; uniform sampler2D blocks,pave,lawn; const vec2 P=vec2(${PX}.,${PZ}.);
      float hN(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float gN(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hN(i),hN(i+vec2(1,0)),f.x),mix(hN(i+vec2(0,1)),hN(i+1.),f.x),f.y); }
      float band(float x,float a,float b,float w){ return clamp((x-a)/w+.5,0.,1.)*clamp((b-x)/w+.5,0.,1.); }`)
      .replace('#include <map_fragment>', `{
      vec2 w2=fwidth(vG),c=floor(vG/P+.5),l=vG-c*P,e=P*.5-abs(l); float w=max(length(w2),.01),d=min(e.x,e.y),type=floor(texture2D(blocks,(c+16.5)/${N}.).r*255.+.5);
      float big=gN(vG*.045),mid=gN(vG*.4); vec3 road=mix(texture2D(map,vG/2.1).rgb,texture2D(map,vG.yx/9.7).rgb,.5)*(.72+.35*big+.12*mid);
      bool alongZ=e.x<e.y; float a=alongZ?e.x:e.y,b=alongZ?e.y:e.x,run=alongZ?vG.y:vG.x;
      road*=1.-.16*band(a,1.2,2.1,.5)-.16*band(a,3.2,4.1,.5);                                              // worn wheel tracks
      float paint=0.; if(b>${ROAD}+1.5){ float r=run/9.; float dash=band(fract(r),.3,.68,max(w/9.,.004));
        paint=max(band(a,-1.,.075,w)*dash,band(a,4.95,5.05,w)*.0); paint=max(paint,band(b,7.2,10.2,w)*band(fract((alongZ?vG.x:vG.y)/1.),.25,.75,max(w,.02))*step(a,4.9)); paint=max(paint,band(b,11.6,12.,w)*step(a,4.9)); }
      road=mix(road,vec3(.62,.61,.57)*(.75+.35*mid),paint*.86);
      vec3 stone=mix(texture2D(pave,vG/2.6).rgb,texture2D(pave,vG/11.3).rgb,.35)*(.8+.4*big); vec3 walk=stone*vec3(1.42,1.36,1.27);
      vec3 grass=mix(texture2D(lawn,vG/2.).rgb,texture2D(lawn,vG.yx*.087+.37).rgb,.5)*(.62+.42*gN(vG*.45)+.42*gN(vG*.1)); grass=mix(grass,grass*vec3(1.25,1.1,.8),big*.6);
      vec3 inner=walk; if(type==0.) inner=mix(road*1.35,walk*.8,.4+.4*mid);
      if(type==1.){ float ring=abs(length(l/vec2(27.,17.))-1.)*20.,cross=min(abs(l.y+3.*sin(l.x*.09)),abs(l.x+3.*sin(l.y*.12))); float path=clamp((1.3-min(ring,cross))/w+.5,0.,1.); inner=mix(grass,walk*vec3(1.05,.95,.8),path); }
      if(type==2.){ float bed=max(band(abs(l.x),17.,36.5,w)*band(abs(l.y),14.6,26.,w),band(abs(l.x),26.,41.,w)*band(abs(l.y),-1.,11.,w)); inner=mix(walk,grass,bed); inner*=1.-.35*max(0.,band(abs(l.x),16.8,36.7,w)*band(abs(l.y),14.4,26.2,w)-bed); }
      vec3 g=mix(road,walk,clamp((d-${ROAD})/w+.5,0.,1.)); g=mix(g,vec3(.5,.48,.44),band(d,${ROAD},${ROAD}+.22,w)*.8); g*=1.-.45*band(d,${ROAD}-.28,${ROAD},w); g=mix(g,inner,clamp((d-${KERB})/w+.5,0.,1.)); diffuseColor.rgb=g; }`);
  };
  const o = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), m); o.receiveShadow = true; o.position.y = -.02; return o;
}

// ---------- Buildings: window grids stay whole, ground floors become shops, roofs become roofs ----------
const STYLE = [ // storey height, window width, windows across and up in the photograph
  { m: 'city', up: 3.6, wide: 3.6, grid: [6, 6] }, { m: 'city2', up: 3.6, wide: 2.4, grid: [14, 8] }, { m: 'city3', up: 3.4, wide: 2.55, grid: [16, 12] }, { m: 'city4', up: 3.4, wide: 3.4, grid: [12, 12] },
];
function cityMaterial(m, { up, wide, grid }) {
  const tile = new THREE.Vector2(up && wide * grid[0], up * grid[1]), cell = new THREE.Vector2(wide, up);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tile: { value: tile }, cell: { value: cell }, roofMap: { value: M.concrete.map } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vB; varying float vRoof,vSeed,vBase; varying vec2 vF; uniform vec2 tile,cell;').replace('#include <uv_vertex>', `#include <uv_vertex>
      { vec3 k=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz)); vec3 n=abs(normal); vRoof=n.y; vBase=instanceMatrix[3].y-k.y*.5; vSeed=fract(sin(dot(instanceMatrix[3].xz,vec2(12.98,78.23)))*4375.85); float len=n.x>.5?k.z:k.x;
        float h=(position.y+.5)*k.y,u=((n.x>.5?position.z:position.x)+.5)*len; vB=vec3(u,h,k.y-h); vF=(instanceMatrix*vec4(position,1.)).xz; vec2 q=(vec2(u,h)+floor(vec2(vSeed*17.,fract(vSeed*31.)*13.))*cell)/tile; vMapUv=q; vNormalMapUv=q; vRoughnessMapUv=q; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vB; varying float vRoof,vSeed,vBase; varying vec2 vF; uniform sampler2D roofMap; float shop=0.;')
      .replace('#include <map_fragment>', `vec4 texel=texture2D(map,vMapUv); vec3 tone=diffuseColor.rgb; float win=smoothstep(.02,.16,abs(texel.r-texel.b)+max(0.,.22-texel.g));
        diffuseColor.rgb=texel.rgb*mix(tone,vec3(1.),win*.6);
        if(vRoof>.5) diffuseColor.rgb=mix(texture2D(roofMap,vF/2.7).rgb,texture2D(roofMap,vF.yx/13.).rgb,.5)*mix(vec3(.34,.33,.31),vec3(.62,.58,.53),vSeed);
        else { float w=max(fwidth(vB.y),.01),u=fract(vB.x/5.),post=smoothstep(.06,.04,min(u,1.-u)); shop=clamp((3.35-vB.y)/w+.5,0.,1.)*step(vBase,.5);
          vec3 front=mix(vec3(.035,.04,.045)+vec3(.16,.1,.05)*step(.5,fract(sin(floor(vB.x/5.)*7.7+vSeed*40.)*91.7))*smoothstep(3.,.5,vB.y),tone*.5,post); float sign=step(2.75,vB.y); vec3 board=mix(vec3(.12,.13,.14),.5+.5*cos(6.283*(floor(vB.x/5.)*.37+vSeed+vec3(0.,.33,.67))),.22)*.34; front=mix(front,board,sign*(1.-post)); shop*=1.; diffuseColor.rgb=mix(diffuseColor.rgb,front,shop);
          diffuseColor.rgb=mix(diffuseColor.rgb,tone*.62,clamp((.9-vB.z)/w+.5,0.,1.)); diffuseColor.rgb*=mix(.5,1.,smoothstep(0.,5.,vB.y)); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif(vRoof>.5) roughnessFactor=1.; else roughnessFactor=mix(roughnessFactor,.12,shop*step(vB.y,2.75));')
      .replace('#include <normal_fragment_maps>', '{ vec3 flat_=normal;\n#include <normal_fragment_maps>\n if(vRoof>.5||shop>.5) normal=flat_; }');
  };
  m.customProgramCacheKey = () => 'city'; return m;
}

// ---------- Trees: scanned models photographed from 12 sides and two heights under this same sun ----------
const TREES = [[28.77, 19.47], [29.03, 19.47], [29.15, 19.47], [5.43, 3.41], [5.94, 3.41], [6.4, 5.03]]; // picture width and tree height, in the scan's own units
const treeMap = { value: null }, sunAt = { value: new THREE.Vector3() };
export async function loadScenery() { const t = await picture('trees.webp', true); t.anisotropy = 4; treeMap.value = t; }
function treeMaterial(shadow) {
  const depth = shadow ? '#include <packing>\n' : '';
  return new THREE.ShaderMaterial({
    uniforms: Object.assign(THREE.UniformsUtils.merge([THREE.UniformsLib.fog]), { trees: treeMap, sunAt }), fog: !shadow, side: THREE.DoubleSide, alphaToCoverage: !shadow,
    vertexShader: `attribute vec4 at; attribute vec3 how; uniform vec3 sunAt; varying vec2 vUv; varying vec4 vPick; varying float vShade,vRow; varying vec3 vMix;
      #include <fog_pars_vertex>
      void main(){ vec3 mid=at.xyz+vec3(0.,at.w*how.y,0.),dir=${shadow ? 'sunAt' : 'normalize(cameraPosition-mid)'}; float el=asin(clamp(dir.y,-1.,1.))*57.2958,yaw=atan(dir.x,dir.z)/6.2831853*12.; yaw=mod(yaw+12.,12.);
        float a=floor(yaw),f=smoothstep(.32,.68,yaw-a); vPick=vec4(a,mod(a+1.,12.),f,smoothstep(14.,26.,el)); vRow=floor(how.x+.5)*2.; vShade=how.z;
        vec3 x=normalize(vec3(dir.z,0.,-dir.x)),y=cross(dir,x); vec4 mvPosition=viewMatrix*vec4(mid+(x*position.x+y*position.y)*at.w,1.); vUv=position.xy+.5; gl_Position=projectionMatrix*mvPosition; vMix=vec3(fract(at.x*.317),0.,smoothstep(3.,11.,distance(cameraPosition,mid))+step(at.w,3.));
        ${shadow ? '' : '#include <fog_vertex>\n'} }`,
    fragmentShader: `${depth}uniform sampler2D trees; varying vec2 vUv; varying vec4 vPick; varying float vShade,vRow; varying vec3 vMix;
      #include <fog_pars_fragment>
      vec4 cel(float c,float r,vec2 gx,vec2 gy){ vec2 q=clamp(vUv,.006,.994); return textureGrad(trees,vec2((c+q.x)/12.,1.-(r+1.-q.y)/12.),gx,gy); }
      void main(){ vec2 gx=dFdx(vUv)/12.,gy=dFdy(vUv)/12.; vec4 c=vec4(0.);
        if(vPick.w<.99) c+=(1.-vPick.w)*mix(cel(vPick.x,vRow,gx,gy),cel(vPick.y,vRow,gx,gy),vPick.z); if(vPick.w>.01) c+=vPick.w*mix(cel(vPick.x,vRow+1.,gx,gy),cel(vPick.y,vRow+1.,gx,gy),vPick.z);
        float lod=max(0.,log2(max(length(gx),length(gy))*3072.)),a=c.a*(1.+lod*.22); if(a<.3||fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))))>vMix.z) discard;
        ${shadow ? 'gl_FragColor=vec4(1.);' : `vec3 k=c.rgb/max(c.a,.01); k*=k*1.5*vShade*mix(vec3(.70,.70,.62),vec3(.96,.82,.82),vMix.x); gl_FragColor=vec4(k,clamp((a-.5)/max(fwidth(a),.001)+.5,0.,1.));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
`} }`,
  });
}

// ---------- A small hatchback, one mesh, painted per car ----------
function carGeometry() {
  const pos = [], nor = [], col = [], add = (g, tint) => { const q = g.index ? g.toNonIndexed() : g; q.computeVertexNormals(); const p = q.attributes.position, n = q.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(...tint(n.getX(i), n.getY(i), p.getX(i))); } };
  const side = (pts, w, bevel) => { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), g = new THREE.ExtrudeGeometry(s, { depth: w - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 2 }); g.translate(0, 0, -(w - bevel * 2) / 2); return g; };
  const paint = () => [1, 1, 1], dark = () => [.02, .022, .025];
  add(side([[-2.08, .3], [-2.18, .55], [-2.14, .84], [-1.95, .96], [.85, .98], [1.55, .9], [2.02, .74], [2.14, .52], [2.1, .26]], 1.76, .09), paint);
  const top = side([[-2.0, .92], [-1.72, 1.36], [-1.35, 1.47], [-.1, 1.5], [.3, 1.42], [1.05, .93]], 1.62, .07), p = top.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (1 - .26 * Math.max(0, p.getY(i) - .93))); add(top, (nx, ny, x) => ny > .9 || Math.abs(x + .42) < .05 ? [1, 1, 1] : [.025, .03, .035]);
  for (const x of [-1.32, 1.34]) for (const z of [-.78, .78]) { const w = new THREE.CylinderGeometry(.33, .33, .24, 12).rotateX(Math.PI / 2); w.translate(x, .33, z); add(w, dark); const h = new THREE.CylinderGeometry(.2, .2, .26, 8).rotateX(Math.PI / 2); h.translate(x, .33, z); add(h, () => [.3, .3, .31]); }
  for (const z of [-.62, .62]) { const a = new THREE.BoxGeometry(.1, .13, .36); a.translate(2.03, .66, z); add(a, () => [.8, .8, .76]); const b = new THREE.BoxGeometry(.08, .16, .32); b.translate(-2.13, .76, z); add(b, () => [.35, .012, .01]); }
  const under = new THREE.BoxGeometry(4, .02, 1.6); under.translate(0, .02, 0); add(under, () => [.01, .01, .01]);
  const g = new THREE.BufferGeometry(); for (const [k, v] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, 3)); return g;
}
/** Rooftop air conditioner: louvres round the sides, a fan on top. */
function coolerParts() {
  const map = canvasTexture(256, 128, (g, w, h) => {
    g.fillStyle = '#b9bab6'; g.fillRect(0, 0, w, h); for (let y = 14; y < 108; y += 7) { g.fillStyle = '#4e5250'; g.fillRect(8, y, 112, 4); g.fillStyle = '#d6d7d3'; g.fillRect(8, y + 4, 112, 1.5); } g.fillStyle = '#8f918d'; for (const x of [2, 42, 82, 121]) g.fillRect(x, 6, 4, 112); g.fillStyle = 'rgba(70,58,44,.28)'; g.fillRect(0, 112, 128, 16);
    g.fillStyle = '#3a3d3c'; g.beginPath(); g.arc(192, 64, 48, 0, 7); g.fill(); g.strokeStyle = '#9a9c98'; g.lineWidth = 2; for (let r = 10; r < 50; r += 8) { g.beginPath(); g.arc(192, 64, r, 0, 7); g.stroke(); } for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(192, 64); g.lineTo(192 + Math.cos(i * .785) * 48, 64 + Math.sin(i * .785) * 48); g.stroke(); }
  }), geo = new THREE.BoxGeometry(1, 1, 1), uv = geo.attributes.uv, n = geo.attributes.normal; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * .5 + (Math.abs(n.getY(i)) > .5 ? .5 : 0));
  return [geo, new THREE.MeshStandardMaterial({ map, roughness: .6 })];
}
/** The same car as a few boxes, for streets further off. */
function farCar() { const col = [], g = new THREE.BufferGeometry(), pos = [], nor = []; for (const [w, h, d, x, y, tint, top] of [[4.3, .62, 1.72, 0, .62, 1, 1], [2.5, .5, 1.4, -.45, 1.2, .03, 1], [3.9, .34, 1.6, 0, .2, .02, .02]]) { const b = new THREE.BoxGeometry(w, h, d).toNonIndexed(), p = b.attributes.position, n = b.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push((p.getX(i)) * (p.getY(i) > 0 && tint < .1 && top === 1 ? .74 : 1) + x, p.getY(i) + y, p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); const c = n.getY(i) > .5 ? top : tint; col.push(c, c, c); } } for (const [k, v] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, 3)); return g; }
const PAINT = ['#e9e9e6', '#e9e9e6', '#aeb2b5', '#8b9094', '#5c6166', '#17191b', '#17191b', '#7c1f1c', '#23405f', '#3f4a3f', '#b9a888'];

function hills(from, tint, seed, height) {
  const r = rng(seed), k = Array.from({ length: 7 }, (_, i) => [2 + i * 3, r() * 6.3, height / (1 + i * .8)]), n = 360, pos = [], col = [], idx = [], c = from.clone().multiply(tint), y = a => 6 + k.reduce((s, [f, p, h]) => s + (.5 + .5 * Math.sin(a * f + p)) * h * .5, 0);
  for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, R = 660 - seed; pos.push(Math.sin(a) * R, -8, Math.cos(a) * R, Math.sin(a) * R, y(a), Math.cos(a) * R); col.push(from.r, from.g, from.b, c.r, c.g, c.b); if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }));
}

/** `tower` is the box the building fills, `extra` trees belong to the building itself. */
export function createScenery(sunFrom, haze, tower, extra) {
  const [cooler, metal] = coolerParts(), g = new THREE.Group(), b = new Batch(), r = rng(77), trees = [], boxes = [tower]; sunAt.value.copy(sunFrom).normalize();
  STYLE.forEach(s => cityMaterial(M[s.m], s));
  g.add(ground(), hills(haze, new THREE.Color(.62, .70, .82), 1, 30), hills(haze, new THREE.Color(.47, .56, .68), 14, 15));

  const stack = (x, y, z, w, h, d, s, tint, far) => { b.add(s.m, CUBE, M[s.m], x, y + h / 2, z, w, h, d, 0, tint); boxes.push([x - w / 2, x + w / 2, y + h, z - d / 2, z + d / 2]); if (far > 330) return;
    const t = y + h, c = tint.clone().multiplyScalar(.75); for (const e of [-1, 1]) { b.add('trim', CUBE, M.plain, x, t + .3, z + e * (d / 2 - .12), w, .6, .24, 0, c); b.add('trim', CUBE, M.plain, x + e * (w / 2 - .12), t + .3, z, .24, .6, d - .5, 0, c); }
    if (w > 9) b.add('trim', CUBE, M.plain, x + (r() - .5) * w * .4, t + 1.4, z + (r() - .5) * d * .4, 3 + r() * 2.5, 2.8, 3 + r() * 3, 0, c);
    for (let i = 0; i < 2 + r() * 5; i++) { const k = 1 + r() * .5; b.add('cooler', cooler, metal, x + (r() - .5) * (w - 4), t + .5 * k, z + (r() - .5) * (d - 4), 1.25 * k, k, 1.1 * k, (r() * 4 | 0) * Math.PI / 2, new THREE.Color().setScalar(.55 + r() * .35)); }; };
  for (let i = -6; i <= 6; i++) for (let j = -8; j <= 8; j++) {
    const X = i * PX, Z = j * PZ; if (Math.hypot(X, Z) > 590) continue; const k = kind(i, j);
    if (k === PARK) { for (let n = 0; n < 34; n++) { const x = (r() - .5) * 78, z = (r() - .5) * 54, ring = Math.abs(Math.hypot(x / 27, z / 17) - 1) * 20; if (ring < 3.4 || Math.abs(z) < 3.8 || Math.abs(x) < 3.8) continue; trees.push([X + x, Z + z, r() < .75 ? 7.5 + r() * 4 : 4 + r() * 1.5]); } continue; }
    if (k === SITE) continue;
    for (const s of [-1, 1]) for (let x = -41; x < 36;) {
      const D = Math.hypot(X + x + 10, Z + s * 20), st = STYLE[Math.min(3, r() * 4 | 0)], left = 41 - x; let w = Math.round((14 + r() * 15) / st.wide) * st.wide; if (left - w < 12) w = Math.floor(left / st.wide) * st.wide; const d = Math.round((14 + r() * 8) / st.wide) * st.wide;
      const core = Math.exp(-((X + 210) ** 2 + (Z + 260) ** 2) / 32000) + Math.exp(-((X - 330) ** 2 + (Z - 120) ** 2) / 24000), most = D < 185 ? 3 : D < 245 ? 3 + r() * 5 : 4 + r() * 7 + core * r() * 22, n = Math.max(2, Math.round(most - (D < 185 ? r() * 1.6 : 0)));
      const tint = new THREE.Color().setHSL(.06 + r() * .05, .05 + r() * .22, .62 + r() * .32); if (st.m === 'city' && r() < .5) tint.setRGB(1.25, 1.35, 1.4).multiplyScalar(.8 + r() * .3);
      const z = Z + s * (29.3 - d / 2); if (n > 13 && w > 16) { const pw = w, ph = 3 * st.up; stack(X + x + w / 2, 0, z, pw, ph, d, st, tint, D); const tw = Math.round(w * .72 / st.wide) * st.wide, td = Math.round(d * .75 / st.wide) * st.wide; stack(X + x + w / 2, ph, z, tw, (n - 3) * st.up, td, st, tint, D); } else stack(X + x + w / 2, 0, z, w, n * st.up, d, st, tint, D);
      x += w + (r() < .35 ? 3 : .05);
    }
    for (let n = 0; n < 7; n++) trees.push([X + (r() - .5) * 74, Z + (r() - .5) * 9, 5 + r() * 3]);
  }
  // Along the streets: trees, lamps and parked cars, never on a crossing.
  const near = carGeometry(), away = farCar(), lamp = [new THREE.CylinderGeometry(.055, .09, 1, 10), CUBE], put = (x, z, along, far) => {
    const [key, car] = Math.hypot(x, z) < 90 ? ['car', near] : ['carFar', away], q = (s, a) => along === 'z' ? [x + s, z + a] : [x + a, z + s], half = (along === 'z' ? PZ : PX) / 2;
    for (const s of [-1, 1]) {
      const step = far < 230 ? 9.5 : 13; for (let a = -half + 15; a < half - 13; a += step) if (r() < .86) trees.push([...q(s * 7.1, a + r() * 1.5), 5.6 + r() * 2.2]);
      if (far < 300) for (let a = -half + 16; a < half - 15; a += 5.7) if (r() < .5) { const [cx, cz] = q(s * 4.3, a); b.add(key, car, M.car, cx, -.02, cz, 1, 1, .98 + r() * .05, (along === 'z' ? -Math.PI / 2 : 0) + (s > 0 ? Math.PI : 0) * (along === 'z' ? 1 : 0) + (along === 'x' && s < 0 ? Math.PI : 0), new THREE.Color(PAINT[r() * PAINT.length | 0])); }
      if (far < 300 && r() < .6) { const [cx, cz] = q(s * 1.9, (r() - .5) * half); b.add(key, car, M.car, cx, -.02, cz, 1, 1, 1, along === 'z' ? (s > 0 ? Math.PI / 2 : -Math.PI / 2) : (s > 0 ? 0 : Math.PI), new THREE.Color(PAINT[r() * PAINT.length | 0])); }
      if (far < 260) for (let a = -half + 19; a < half - 14; a += 28.5) { const [lx, lz] = q(s * 6.1, a); b.add('pole', lamp[0], M.dark, lx, 3.6, lz, 1, 7.2, 1); const [ax, az] = q(s * 5.2, a); b.add('arm', CUBE, M.dark, ax, 7.2, az, along === 'z' ? 1.9 : .07, .06, along === 'z' ? .07 : 1.9); const [hx, hz] = q(s * 4.4, a); b.add('arm', CUBE, M.dark, hx, 7.17, hz, along === 'z' ? .7 : .24, .09, along === 'z' ? .24 : .7); }
    }
  };
  for (let i = -5; i < 5; i++) for (let j = -6; j <= 6; j++) { const x = (i + .5) * PX, z = j * PZ, d = Math.hypot(x, z); if (d < 430) put(x, z, 'z', d); }
  for (let j = -6; j < 6; j++) for (let i = -5; i <= 5; i++) { const x = i * PX, z = (j + .5) * PZ, d = Math.hypot(x, z); if (d < 430) put(x, z, 'x', d); }
  const sets = b.build(g); for (const s of STYLE) if (sets[s.m]) sets[s.m].receiveShadow = false;

  // Trees standing in a building's shadow were photographed in the sun, so dim them.
  const L = sunAt.value, flat = new Float32Array(boxes.flat()), ix = 1 / L.x, iy = 1 / L.y, iz = 1 / L.z, shaded = (x, y, z) => {
    for (let i = 0; i < flat.length; i += 5) { // does the line towards the sun pass through this box?
      const up = (flat[i + 2] - y) * iy; if (up <= 0) continue; const a = (flat[i] - x) * ix, b = (flat[i + 1] - x) * ix, hi = a > b ? a : b; if (hi <= 0) continue; const lo = a < b ? a : b; if (lo >= up) continue;
      const c = (flat[i + 3] - z) * iz, d = (flat[i + 4] - z) * iz; if (Math.max(0, lo, Math.min(c, d)) < Math.min(up, hi, Math.max(c, d))) return true; }
    return false; };
  const all = [...trees.map(([x, z, h]) => [x, 0, z, h]), ...extra], at = new Float32Array(all.length * 4), how = new Float32Array(all.length * 3);
  all.forEach(([x, y, z, h, small], i) => { const v = small ?? (h < 5 ? 3 + (r() * 3 | 0) : r() * 3 | 0), [size, tall] = TREES[v]; at.set([x, y, z, h / tall * size], i * 4); how.set([v, tall / 2 / size, shaded(x, y + h * .6, z) ? .42 : 1], i * 3); });
  const q = new THREE.InstancedBufferGeometry(), base = new THREE.PlaneGeometry(1, 1); q.index = base.index; q.setAttribute('position', base.attributes.position); q.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4)); q.setAttribute('how', new THREE.InstancedBufferAttribute(how, 3)); q.instanceCount = all.length;
  const wood = new THREE.Mesh(q, treeMaterial(false)); wood.customDepthMaterial = treeMaterial(true); wood.castShadow = true; wood.frustumCulled = false; g.add(wood);
  return g;
}
