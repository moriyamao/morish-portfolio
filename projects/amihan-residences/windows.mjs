// Homes seen through their windows: a picture of each real layout, given depth so it shifts as you move past.
import * as THREE from 'three';
import { TYPES, STOREY, SLAB } from './plan.mjs';
import { LAYOUTS } from './layouts.mjs';

const KEYS = Object.keys(TYPES), H = STOREY - SLAB;
/** Where the walls between rooms meet the glass, as fractions of the width. */
const bays = KEYS.map(t => { const w = TYPES[t].w - .16, at = LAYOUTS[t].walls.filter(v => v.axis === 'z' && Math.max(v.from ?? -9, v.to ?? -9) > -.6).map(v => v.at / w + .5).sort((a, b) => a - b); return new THREE.Vector2(at[0] ?? 0, at[1] ?? at[0] ?? 0); });
const atlas = { value: null };
export async function loadWindows() { const t = await new THREE.TextureLoader().loadAsync(new URL('./textures/homes.webp', import.meta.url).href); t.anisotropy = 4; atlas.value = t; }

const vertexShader = `
  #ifdef USE_INSTANCING
    attribute vec4 look; attribute float cell;
  #else
    uniform vec4 look; uniform float cell;
  #endif
  varying vec4 vLook; varying float vCell; varying vec3 o,v; varying vec2 vSize;
  #include <fog_pars_vertex>
  void main(){
    mat4 m=modelMatrix;
    #ifdef USE_INSTANCING
      m=modelMatrix*instanceMatrix;
    #endif
    vec2 s=vec2(length(m[0].xyz),length(m[1].xyz)); vSize=s; vec4 w=m*vec4(position,1.); vec3 d=w.xyz-cameraPosition;
    #ifdef USE_INSTANCING
      o=vec3(position.x*s.x,(position.y+.5)*s.y,0.);
    #else
      vSize=size; o=vec3(position.x,position.y+size.y*.5,0.);
    #endif
    v=vec3(dot(d,normalize(m[0].xyz)),d.y,dot(d,normalize(m[2].xyz))); vLook=look; vCell=cell;
    vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
  }`;
const fragmentShader = `
  varying vec4 vLook; varying float vCell; varying vec3 o,v; varying vec2 vSize; uniform sampler2D atlas; uniform vec2 bays[3]; uniform float fade;
  #include <fog_pars_fragment>
  void main(){
    float w=vSize.x,h=vSize.y,k=h/${H.toFixed(2)}; vec2 b; float ty=mod(vCell,3.); b=ty<.5?bays[0]:ty<1.5?bays[1]:bays[2]; b=(b-.5)*w;
    float lo=o.x<b.x?-w*.5:o.x<b.y?b.x:b.y, hi=o.x<b.x?b.x:o.x<b.y?b.y:w*.5; vec3 d=normalize(v); d.z=min(d.z,-.001);
    float t=min(min((d.x>0.?hi-o.x:lo-o.x)/(abs(d.x)<1e-4?1e-4:d.x),(d.y>0.?h-o.y:-o.y)/(abs(d.y)<1e-4?1e-4:d.y)),-4.4*k/d.z); vec3 p=o+d*t;
    float s=3.*k/(3.*k-p.z); vec2 uv=vec2(clamp(p.x*s/w+.5,.002,.998),clamp((1.45*k+(p.y-1.45*k)*s)/h,.004,.996));
    vec3 c=textureGrad(atlas,vec2(uv.x,1.-(vCell+1.-uv.y)/6.),dFdx(o.xy)/vec2(w,h*6.)*1.0,dFdy(o.xy)/vec2(w,h*6.)*1.0).rgb; c*=c*.8;
    float blue=smoothstep(.0,.012,c.b-c.r); c=mix(c,(.5+.5*cos(6.283*(vLook.z*1.7+vec3(0.,.14,.3))))*dot(c,vec3(.9,1.1,1.6)),blue*step(.25,vLook.z));   // other people, other sofas
    float g=dot(c,vec3(.3,.6,.1)); c=mix(mix(vec3(g),c,.75)*vec3(.86,.97,1.08),c,vLook.y)*vLook.x;
    float x=o.x/w+.5,cl=vLook.w,m=step(x,cl*.62)+step(1.-cl*.38,x);                                                                               // curtains
    if(m>.5){ float f=.5+.5*sin(o.x*26.+sin(o.x*7.)*1.6),lod=clamp(1.-fwidth(o.x)*9.,0.,1.); vec3 q=vec3(.36,.335,.29)*(.55+.45*mix(.5,f,lod))*(.65+.35*smoothstep(0.,h,o.y)); c=mix(q,c,.14); }
    gl_FragColor=vec4(c,fade);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;
export function windowMaterial(single) {
  const u = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { fade: { value: 1 }, look: { value: new THREE.Vector4(1, 1, 0, 0) }, cell: { value: 0 }, size: { value: new THREE.Vector2(1, 1) } }]); u.atlas = atlas; u.bays = { value: bays };
  return new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'uniform vec2 size;\n' + vertexShader, fragmentShader, fog: true, transparent: !!single });
}
/** Which picture belongs to a home: one per layout, on the sunny and the shaded side. */
export const cellOf = u => KEYS.indexOf(u.type) + (u.side > 0 ? 0 : 3);
/** How a home looks today: brightness, warmth, sofa colour, how far the curtains are drawn. */
export function moodOf(r) { const a = r(), lit = a < .62; return new THREE.Vector4(lit ? 1.7 + r() * 1.2 : .55 + r() * .5, lit ? 1 : .2, r(), r() < .42 ? .2 + r() * .8 : 0); }
export { KEYS as WINDOW_TYPES };
