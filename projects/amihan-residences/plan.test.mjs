import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from './vendor/three.core.min.js';
import { units, unitAt, toWorld, flightCurve, TYPES, WIDTH, HALF_D, BALCONY, DOOR_W, PODIUM, STOREY, FLOORS } from './plan.mjs';

test('unit ids are unique and every unit is found by clicking its own facade', () => {
  assert.equal(new Set(units.map(u => u.id)).size, units.length);
  for (const u of units) for (const x of [-0.45, 0, 0.45])
    assert.equal(unitAt(toWorld(u, x * u.w, 1.5, BALCONY))?.id, u.id);
});
test('end walls, podium and roof are not units', () => {
  assert.equal(unitAt(new Vector3(WIDTH / 2, 20, 0)), null);
  assert.equal(unitAt(new Vector3(0, PODIUM - 1, HALF_D)), null);
  assert.equal(unitAt(new Vector3(0, PODIUM + STOREY * FLOORS + 1, HALF_D)), null);
});
test('from any orbit position the camera only enters the tower through the chosen door', () => {
  const top = PODIUM + STOREY * FLOORS + 6, p = new Vector3();
  for (const u of units) for (let a = 0; a < 16; a++) for (const [r, y] of [[44, 8], [70, 30], [120, 62]]) {
    const start = new Vector3(Math.sin(a / 16 * 2 * Math.PI) * r, y, Math.cos(a / 16 * 2 * Math.PI) * r);
    const c = flightCurve(start, u);
    for (let i = 0; i <= 200; i++) {
      c.getPoint(i / 200, p);
      assert.ok(p.y > 1, 'above ground');
      if (Math.abs(p.x) > WIDTH / 2 + 0.6 || Math.abs(p.z) > HALF_D + BALCONY + 0.3 || p.y > top) continue;
      const lx = (p.x - u.cx) * u.side, ly = p.y - u.y;
      assert.ok(Math.abs(lx - TYPES[u.type].doorX) < DOOR_W / 2 - 0.3 && ly > 1.25 && ly < 2.4 && Math.sign(p.z) === u.side,
        `${u.id} from angle ${a}, r ${r}: hit tower at local x ${lx.toFixed(2)}, y ${ly.toFixed(2)}`);
    }
  }
});
