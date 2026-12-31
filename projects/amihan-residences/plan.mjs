// Pure building data and camera-path maths. No DOM or renderer, so it runs in node tests.
import { CatmullRomCurve3, Vector3 } from './vendor/three.core.min.js';

export const DEPTH = 8;            // unit depth, facade to corridor wall
export const CORRIDOR = 2;
export const BALCONY = 1.6;
export const STOREY = 3.3;
export const SLAB = 0.3;
export const PODIUM = 5.4;
export const FIRST_FLOOR = 2;
export const FLOORS = 11;
export const DOOR_W = 2;
export const EYE = 1.6;
export const HALF_D = DEPTH + CORRIDOR / 2;   // facade plane, measured from the tower axis

export const TYPES = {
  studio: { label: 'Studio', w: 6, doorX: -0.3, look: [0.1, 1.15, -7] },
  one: { label: 'One bedroom', w: 8, doorX: 1.7, look: [1.2, 1.15, -7] },
  two: { label: 'Two bedroom', w: 11, doorX: 0, look: [0, 1.15, -7] },
};
const ROW = ['two', 'studio', 'one', 'two'];
export const WIDTH = ROW.reduce((s, t) => s + TYPES[t].w, 0);

export const units = [];
for (let f = 0; f < FLOORS; f++) for (const side of [1, -1]) {
  let x = -WIDTH / 2;
  ROW.forEach((type, i) => {
    const { w } = TYPES[type];
    const cx = x + w / 2; x += w;
    units.push({
      index: units.length, type, w, side, floor: f + FIRST_FLOOR,
      id: `${f + FIRST_FLOOR}${'ABCDEFGH'[i + (side < 0 ? 4 : 0)]}`,
      area: w * DEPTH, cx: cx * side, y: PODIUM + f * STOREY, z: HALF_D * side,
    });
  });
}

/** Unit-local point (x right, y up, z outward from the facade) to world. */
export const toWorld = (u, x, y, z) => new Vector3(u.cx + x * u.side, u.y + y, u.z + z * u.side);

/** Which unit is behind a point on the front or back of the tower? */
export function unitAt(p) {
  const f = Math.floor((p.y - PODIUM) / STOREY);
  if (f < 0 || f >= FLOORS || Math.abs(p.z) < HALF_D - 0.01) return null;
  const side = Math.sign(p.z);
  return units.find(u => u.floor === f + FIRST_FLOOR && u.side === side && Math.abs(p.x - u.cx) <= u.w / 2) || null;
}

/** Swings round the tower at a safe radius, lines up with the balcony door, then goes straight in. */
export function flightCurve(start, u) {
  const { doorX } = TYPES[u.type];
  const line = toWorld(u, doorX, EYE + 0.15, 15);
  const a0 = Math.atan2(start.x, start.z), r0 = Math.hypot(start.x, start.z);
  const a1 = Math.atan2(line.x, line.z), r1 = Math.hypot(line.x, line.z);
  let da = a1 - a0;
  da = Math.atan2(Math.sin(da), Math.cos(da));
  const steps = Math.max(2, Math.ceil(Math.abs(da) / 0.4));
  const pts = [start.clone()];
  for (let i = 1; i < steps; i++) {
    const k = i / steps, r = r0 + (r1 + 4 - r0) * k;
    pts.push(new Vector3(Math.sin(a0 + da * k) * r, start.y + (line.y - start.y) * k, Math.cos(a0 + da * k) * r));
  }
  pts.push(line, toWorld(u, doorX, EYE + 0.05, 7), toWorld(u, doorX, EYE, 2.6), toWorld(u, doorX, EYE, 0), toWorld(u, doorX, EYE, -1.15));
  const curve = new CatmullRomCurve3(pts, false, 'centripetal');
  curve.arcLengthDivisions = 400;
  return curve;
}

export const smooth = (a, b, t) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
