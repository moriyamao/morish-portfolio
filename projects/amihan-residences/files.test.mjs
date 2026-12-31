import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
const here = f => new URL(f, import.meta.url), list = d => readdirSync(here(d)).filter(f => /\.(webp|glb)$/.test(f) && !f.startsWith('start-'));

test('every picture and model has a smaller copy for phones', () => {
  for (const d of ['textures', 'models']) {
    assert.deepEqual(list(`${d}/small`), list(d)); const size = p => list(p).reduce((s, f) => s + statSync(here(`${p}/${f}`)).size, 0);
    assert.ok(size(`${d}/small`) < size(d) / 2, d);
  }
});
test('the page loads every module it names up front, and both loading pictures exist', () => {
  const html = readFileSync(here('index.html'), 'utf8'), named = [...html.matchAll(/modulepreload" href="([^"]+)/g)].map(m => m[1]);
  assert.ok(named.length > 20); for (const f of [...named, 'textures/start-wide.webp', 'textures/small/start-tall.webp']) assert.ok(statSync(here(f)).size > 200, f);
});
