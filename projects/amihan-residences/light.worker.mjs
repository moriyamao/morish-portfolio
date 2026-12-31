import { buildScene, gather } from './light.mjs';
import { SKY } from './sky.mjs';
let scene = null, key = '', prev = null;
onmessage = ({ data: d }) => {
  const k = JSON.stringify(d.home); if (k !== key) { key = k; scene = buildScene(d.home.type, d.home.side, d.home.items); } if (d.fresh) prev = d.prev || null;
  const out = gather(scene, SKY, d.G, d.rays, d.a, d.b, d.prevG, prev); postMessage({ part: d.part, out }, [out.buffer]);
};
