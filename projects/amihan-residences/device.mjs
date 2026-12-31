// Phones, and anyone saving data, get smaller copies of the pictures and models: textures/small/ and models/small/.
import * as THREE from 'three';
export const LITE = (matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600) || navigator.connection?.saveData === true;
/** Address of a file in textures/ or models/, in the size this device should use. */
export const asset = (folder, file) => new URL(`./${folder}/${LITE ? 'small/' : ''}${file}`, import.meta.url).href;
// Pictures are unpacked off the main thread where that works, so the page never freezes on a large one. Older Safari and Firefox ignore the options this needs.
const agent = navigator.userAgent, old = (/^((?!chrome|android).)*safari/i.test(agent) && +(agent.match(/Version\/(\d+)/)?.[1] || 0) < 17) || +(agent.match(/Firefox\/(\d+)/)?.[1] || 999) < 98;
const plain = new THREE.TextureLoader();
/** Load a picture from textures/, trying again if the connection drops. */
export async function picture(file, premultiply = false) {
  const url = asset('textures', file);
  for (let n = 0; ; n++) try {
    if (old || !self.createImageBitmap) { const t = await plain.loadAsync(url); t.premultiplyAlpha = premultiply; return t; }
    const r = await fetch(url); if (!r.ok) throw new Error(`${file}: ${r.status}`);
    const t = new THREE.Texture(await createImageBitmap(await r.blob(), { imageOrientation: 'flipY', premultiplyAlpha: premultiply ? 'premultiply' : 'none', colorSpaceConversion: 'none' }));
    t.flipY = false; t.needsUpdate = true; return t;
  } catch (e) { if (n === 3) throw e; await new Promise(r => setTimeout(r, 250 * 2 ** n)); }
}
