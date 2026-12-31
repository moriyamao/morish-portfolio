import test from 'node:test';
import assert from 'node:assert/strict';
import { buildScene, gridFor, gather, finish, sample, sunny } from './light.mjs';
import { SKY } from './sky.mjs';
import { starting } from './arrange.mjs';
import { LAYOUTS } from './layouts.mjs';
const solve = (type, side, items = starting(type)) => { const s = buildScene(type, side, items), G = gridFor(type, .4); let V = null; for (let i = 0; i < 3; i++) V = finish(G, gather(s, SKY, G, 24, 0, G.n[2], G, V)); return { s, G, V }; };
const up = (r, x, z) => sample(r.G, r.V, x, .15, z, 0, 1, 0)[1];

test('every home on both sides gets finite light in every room', () => {
  for (const t in LAYOUTS) for (const side of [1, -1]) { const r = solve(t, side); assert.ok(r.V.every(Number.isFinite), t); for (const q of LAYOUTS[t].rooms) { const v = up(r, (q.area[0] + q.area[1]) / 2, (q.area[2] + q.area[3]) / 2); assert.ok(v > .008 && v < 4, `${t} ${side} ${q.name}: ${v}`); } }
});
test('light falls away from the window, and the sunny side is brighter', () => {
  const a = solve('one', 1, []), b = solve('one', -1, []); assert.ok(up(b, 1.7, -1) > up(b, 1.7, -5) * 1.5); assert.ok(up(a, 1.7, -3) > up(b, 1.7, -3));
});
test('direct sun only enters on the sunny side, near the glass', () => {
  assert.ok(sunny(buildScene('two', 1, []), 0, .02, -1)); assert.ok(!sunny(buildScene('two', 1, []), 0, .02, -7)); assert.ok(!sunny(buildScene('two', -1, []), 0, .02, -1));
});
test('switching a lamp in brightens the wall beside it', () => {
  const lamp = { id: 1, kind: 'lamp', x: 3.4, z: -5, r: 0, f: 0 }, at = r => sample(r.G, r.V, 3.6, 1.4, -5, -1, 0, 0)[1]; assert.ok(at(solve('one', -1, [lamp])) > at(solve('one', -1, [])) * 1.5);
});
