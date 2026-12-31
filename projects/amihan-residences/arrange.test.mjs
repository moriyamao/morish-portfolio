import test from 'node:test';
import assert from 'node:assert/strict';
import { KINDS, LAYOUTS, layerOf } from './layouts.mjs';
import { starting, fits, settle, turn, pack, unpack, overlaps, route, walkGrid, clearances, bounds } from './arrange.mjs';
import { TYPES } from './plan.mjs';
const types = Object.keys(LAYOUTS);

test('every starting arrangement is legal', () => {
  for (const t of types) { const all = starting(t); for (const it of all) { assert.ok(fits(t, all, it), `${t}: ${it.kind} at ${it.x},${it.z}`); assert.ok(it.f < KINDS[it.kind].fin.length); } }
});
test('rotated rectangles collide correctly', () => {
  const a = { x: 0, z: 0, w: 2, d: 1, r: 0 };
  assert.ok(overlaps(a, { x: 1.4, z: 0, w: 1, d: 1, r: 0 })); assert.ok(!overlaps(a, { x: 1.5, z: 0, w: 1, d: 1, r: 0 }));
  assert.ok(overlaps(a, { x: 1.6, z: 0, w: 1, d: 1, r: Math.PI / 4 })); assert.ok(!overlaps(a, { x: 1.75, z: 0, w: 1, d: 1, r: Math.PI / 4 }));
});
test('dropping or turning anything anywhere never leaves it somewhere illegal', () => {
  let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647; let landed = 0;
  for (const t of types) { const b = bounds(t);
    for (let n = 0; n < 250; n++) { const all = starting(t), it = all[Math.floor(rnd() * all.length)];
      const s = settle(t, all, it, b.x0 + rnd() * (b.x1 - b.x0), b.z0 + rnd() * 8); if (s) { landed++; assert.ok(fits(t, all, s), `${t} ${it.kind}`); }
      const r = turn(t, all, it, Math.PI / 4); if (r) assert.ok(fits(t, all, r)); } }
  assert.ok(landed > 450, `only ${landed} landed`);
});
test('the way in stays clear', () => {
  for (const t of types) { const it = { id: 99, kind: 'armchair', x: TYPES[t].doorX, z: -1.15, r: 0, f: 0 }; assert.ok(!fits(t, [], it)); const s = settle(t, [], it, it.x, it.z); assert.ok(s && fits(t, [], s)); }
});
test('saves reload exactly, and damaged saves are cleaned', () => {
  for (const t of types) { const all = starting(t); assert.equal(pack(unpack(t, pack(all))), pack(all)); }
  assert.equal(unpack('one', 'not json'), null); assert.equal(unpack('one', '{}'), null);
  assert.deepEqual(unpack('one', '[["ghost",0,0,0,0],["toString",0,0,0,0],["sofa3",99,0,0,0],["sofa3",null,1,0,0],7]'), []);
  assert.equal(unpack('one', '[["chair",1.7,-2.5,0,77]]')[0].f, 0);
});
test('you can walk from the balcony door into every room without crossing anything', () => {
  for (const t of types) { const all = starting(t), g = walkGrid(t, all, .16), from = [TYPES[t].doorX, -1.15];
    for (const room of LAYOUTS[t].rooms) { const [x0, x1, z0, z1] = room.area, p = route(t, all, from, [(x0 + x1) / 2, (z0 + z1) / 2]), e = p.at(-1);
      assert.ok(e[0] > x0 && e[0] < x1 && e[1] > z0 && e[1] < z1, `${t} ${room.name}: stopped at ${e}`);
      for (let i = 1; i < p.length; i++) for (let k = 0; k <= 20; k++) assert.ok(g.free(p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k / 20, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k / 20)); } }
});
test('clearances measure to the nearest wall', () => {
  const c = clearances('one', { kind: 'chair', x: -2, z: -3, r: 0 });
  assert.ok(Math.abs(c.left - (3.88 - 2 - .27)) < 1e-6); assert.ok(Math.abs(c.right - (2 - .7 - .27)) < 1e-6);
});
