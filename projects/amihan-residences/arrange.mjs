// Furniture rules: what fits where, snapping, walking routes and saving. No DOM or renderer.
import { LAYOUTS, KINDS, T, layerOf } from './layouts.mjs';
import { TYPES, DEPTH } from './plan.mjs';

const EPS = .004;
const rect = (x0, x1, z0, z1) => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, r: 0 });
export const footprint = it => ({ x: it.x, z: it.z, w: KINDS[it.kind].w, d: KINDS[it.kind].d, r: it.r });
export const wrap = r => { const a = Math.atan2(Math.sin(r), Math.cos(r)); return a <= -Math.PI + 1e-3 ? Math.PI : a; };

/** Solid stretches of a wall, optionally leaving door openings out. */
export function pieces(w, withDoors = false) {
  if (withDoors) return [[w.from, w.to]];
  const out = []; let a = w.from;
  for (const [d0, d1] of w.doors) { out.push([a, d0]); a = d1; }
  out.push([a, w.to]); return out.filter(([p, q]) => q - p > .01);
}
const memo = new Map(), once = (k, make) => { if (!memo.has(k)) memo.set(k, make()); return memo.get(k); };
export const wallRects = (type, withDoors = false) => once(type + withDoors, () => makeWalls(type, withDoors));
const makeWalls = (type, withDoors) => LAYOUTS[type].walls.flatMap(w => pieces(w, withDoors).map(([a, b]) => w.axis === 'z' ? rect(w.at - T / 2, w.at + T / 2, a, b) : rect(a, b, w.at - T / 2, w.at + T / 2)));
export const bounds = type => ({ x0: -TYPES[type].w / 2 + .12, x1: TYPES[type].w / 2 - .12, z0: -DEPTH + .07, z1: -.28 });
/** The landing just inside the balcony door stays clear, so you can always get in. */
export const landing = type => rect(TYPES[type].doorX - .55, TYPES[type].doorX + .55, -1.5, 0);

const axes = r => [[Math.cos(r), -Math.sin(r)], [Math.sin(r), Math.cos(r)]];
export function corners({ x, z, w, d, r }) { const [u, v] = axes(r); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * w / 2 * u[0] + b * d / 2 * v[0], z + a * w / 2 * u[1] + b * d / 2 * v[1]]); }
export function overlaps(a, b) {
  const A = corners(a), B = corners(b);
  for (const [ax, az] of [...axes(a.r), ...axes(b.r)]) {
    const p = A.map(c => c[0] * ax + c[1] * az), q = B.map(c => c[0] * ax + c[1] * az);
    if (Math.max(...p) <= Math.min(...q) + EPS || Math.max(...q) <= Math.min(...p) + EPS) return false;
  }
  return true;
}
const TUCKS = new Set(['chair']), TOPS = new Set(['table', 'tableS', 'desk']);
const tucked = (a, b) => (TUCKS.has(a) && TOPS.has(b)) || (TUCKS.has(b) && TOPS.has(a));
const TALL = 1.25;

/** Can this piece stand here, given everything else in the home? */
export function fits(type, items, it) {
  const f = footprint(it), layer = layerOf(it.kind), b = bounds(type), zMax = layer === 'floor' ? b.z1 : -.12;
  if (corners(f).some(([x, z]) => x < b.x0 - EPS || x > b.x1 + EPS || z < b.z0 - EPS || z > zMax + EPS)) return false;
  if (wallRects(type, true).some(w => overlaps(f, w))) return false;
  if (layer !== 'ceiling' && LAYOUTS[type].fixed.some(w => overlaps(f, w))) return false;
  if (layer === 'floor' && overlaps(f, landing(type))) return false;
  return !items.some(o => {
    if (o.id === it.id) return false;
    const l = layerOf(o.kind);
    if (l === layer) return layer !== 'rug' && !tucked(o.kind, it.kind) && overlaps(f, footprint(o));
    if (layer === 'wall' && l === 'floor') return KINDS[o.kind].h > TALL && overlaps(f, footprint(o));
    if (l === 'wall' && layer === 'floor') return KINDS[it.kind].h > TALL && overlaps(f, footprint(o));
    return false;
  });
}

/** Wall surfaces a picture can hang on. */
export function faces(type) {
  const b = bounds(type), out = [{ axis: 'z', at: b.x0, a: b.z0, b: -.1, n: 1 }, { axis: 'z', at: b.x1, a: b.z0, b: -.1, n: -1 }, { axis: 'x', at: b.z0, a: b.x0, b: b.x1, n: 1 }];
  for (const w of LAYOUTS[type].walls) for (const [p, q] of pieces(w)) for (const n of [1, -1]) out.push({ axis: w.axis, at: w.at + n * T / 2, a: p, b: q, n });
  return out;
}
function hang(type, items, it, x, z) {
  const { w, d } = KINDS[it.kind], opts = [];
  for (const f of faces(type)) {
    if (f.b - f.a < w) continue;
    const along = Math.min(f.b - w / 2, Math.max(f.a + w / 2, f.axis === 'z' ? z : x)), off = f.at + f.n * (d / 2 + .003);
    const c = f.axis === 'z' ? { ...it, x: off, z: along, r: f.n * Math.PI / 2 } : { ...it, x: along, z: off, r: f.n > 0 ? 0 : Math.PI };
    for (const s of [0, .15, -.15, .3, -.3, .5, -.5, .8, -.8]) { const k = f.axis === 'z' ? { ...c, z: c.z + s } : { ...c, x: c.x + s }, v = f.axis === 'z' ? k.z : k.x; if (v - w / 2 >= f.a - EPS && v + w / 2 <= f.b + EPS) opts.push([Math.hypot(k.x - x, k.z - z), k]); }
  }
  opts.sort((p, q) => p[0] - q[0]);
  for (const [, c] of opts) if (fits(type, items, c)) return c;
  return null;
}
/** Pull a square-on piece flush when an edge is within reach of a wall or a built-in. */
function snap(type, it, reach = .13) {
  if (Math.abs(Math.sin(2 * it.r)) > .01) return it;
  const f = footprint(it), turned = Math.abs(Math.sin(it.r)) > .5, hw = (turned ? f.d : f.w) / 2, hd = (turned ? f.w : f.d) / 2, b = bounds(type), g = .006;
  let bx = reach, bz = reach, x = it.x, z = it.z;
  const tryX = v => { const e = Math.abs(v - it.x); if (e < bx) { bx = e; x = v; } }, tryZ = v => { const e = Math.abs(v - it.z); if (e < bz) { bz = e; z = v; } };
  tryX(b.x0 + hw + g); tryX(b.x1 - hw - g); tryZ(b.z0 + hd + g); tryZ(b.z1 - hd - g);
  for (const w of [...wallRects(type, true), ...LAYOUTS[type].fixed.map(k => Math.abs(Math.sin(k.r)) > .5 ? { ...k, w: k.d, d: k.w } : k)]) {
    if (Math.abs(it.z - w.z) < hd + w.d / 2) { tryX(w.x - w.w / 2 - hw - g); tryX(w.x + w.w / 2 + hw + g); }
    if (Math.abs(it.x - w.x) < hw + w.w / 2) { tryZ(w.z - w.d / 2 - hd - g); tryZ(w.z + w.d / 2 + hd + g); }
  }
  return { ...it, x, z };
}
/** The closest spot to (x, z) where the piece fits, or null within `reach` metres. */
export function settle(type, items, it, x, z, reach = 1.2) {
  if (layerOf(it.kind) === 'wall') return hang(type, items, it, x, z);
  const at = { ...it, x, z }, s = snap(type, at);
  if (fits(type, items, s)) return s;
  if (fits(type, items, at)) return at;
  for (let r = .04; r <= reach; r += r < .4 ? .04 : .1) {
    let best = null, bd = 9;
    const n = Math.max(16, Math.round(r * 60));
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, c = { ...it, x: x + Math.cos(a) * r, z: z + Math.sin(a) * r }, k = snap(type, c, .05), v = fits(type, items, k) ? k : fits(type, items, c) ? c : null; if (v) { const e = Math.hypot(v.x - x, v.z - z); if (e < bd) { bd = e; best = v; } } }
    if (best) return best;
  }
  return null;
}
export function turn(type, items, it, by) { return layerOf(it.kind) === 'wall' ? null : settle(type, items, { ...it, r: wrap(it.r + by) }, it.x, it.z, 1); }

export const starting = type => LAYOUTS[type].items.map(([kind, x, z, r, f], i) => ({ id: i + 1, kind, x, z, r: wrap(r), f }));
export const pack = items => JSON.stringify(items.map(i => [i.kind, +i.x.toFixed(3), +i.z.toFixed(3), +i.r.toFixed(4), i.f]));
/** Read a saved arrangement, dropping anything damaged or no longer allowed. */
export function unpack(type, text) {
  let raw; try { raw = JSON.parse(text); } catch { return null; }
  if (!Array.isArray(raw)) return null;
  const out = [];
  for (const r of raw.slice(0, 120)) {
    if (!Array.isArray(r) || !Object.hasOwn(KINDS, r[0]) || !r.slice(1, 4).every(Number.isFinite)) continue;
    const n = KINDS[r[0]].fin.length, it = { id: out.length + 1, kind: r[0], x: r[1], z: r[2], r: wrap(r[3]), f: Number.isInteger(r[4]) && r[4] >= 0 && r[4] < n ? r[4] : 0 };
    if (fits(type, out, it)) out.push(it);
  }
  return out;
}

/** Distances from a piece to whatever wall is on each side of it. */
export function clearances(type, it) {
  const c = corners(footprint(it)), xs = c.map(p => p[0]), zs = c.map(p => p[1]), b = bounds(type);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  let l = b.x0, r = b.x1, t = b.z0, f = -.05;
  for (const w of wallRects(type, true)) {
    if (Math.abs(it.z - w.z) < w.d / 2) { if (w.x < it.x) l = Math.max(l, w.x + w.w / 2); else r = Math.min(r, w.x - w.w / 2); }
    if (Math.abs(it.x - w.x) < w.w / 2) { if (w.z < it.z) t = Math.max(t, w.z + w.d / 2); else f = Math.min(f, w.z - w.d / 2); }
  }
  return { box: [x0, x1, z0, z1], left: x0 - l, right: r - x1, back: z0 - t, front: f - z1, ends: [l, r, t, f] };
}

// ---------- Walking ----------
const CELL = .1;
export function walkGrid(type, items, BODY = .2) {
  const b = bounds(type), nx = Math.ceil((b.x1 - b.x0) / CELL), nz = Math.ceil((b.z1 - b.z0) / CELL), grow = r => ({ ...r, w: r.w + BODY * 2, d: r.d + BODY * 2 });
  const solid = [...wallRects(type), ...LAYOUTS[type].fixed, ...items.filter(i => layerOf(i.kind) === 'floor').map(footprint)].map(grow).map(o => ({ o, u: axes(o.r) }));
  const free = (x, z) => x > b.x0 + BODY && x < b.x1 - BODY && z > b.z0 + BODY && z < -.35 && !solid.some(({ o, u }) => Math.abs((x - o.x) * u[0][0] + (z - o.z) * u[0][1]) < o.w / 2 && Math.abs((x - o.x) * u[1][0] + (z - o.z) * u[1][1]) < o.d / 2);
  const open = new Uint8Array(nx * nz), pos = i => [b.x0 + (i % nx + .5) * CELL, b.z0 + ((i / nx | 0) + .5) * CELL];
  for (let i = 0; i < open.length; i++) open[i] = free(...pos(i)) ? 1 : 0;
  return { free, open, nx, nz, pos, near(x, z, ok = () => true) { let best = -1, bd = 1e9; for (let i = 0; i < open.length; i++) if (open[i] && ok(i)) { const [px, pz] = pos(i), e = (px - x) ** 2 + (pz - z) ** 2; if (e < bd) { bd = e; best = i; } } return best; } };
}
/** Shortest walkable route as [x, z] points, ending as near the goal as you can stand. */
export function route(type, items, from, to) {
  const g = walkGrid(type, items), s = g.near(...from); if (s < 0) return [];
  const dist = new Float64Array(g.open.length).fill(1e9), prev = new Int32Array(g.open.length).fill(-1), heap = [[0, s]]; dist[s] = 0;
  while (heap.length) { // small grid, so a sorted insert is plenty
    const [d, i] = heap.shift(); if (d > dist[i]) continue; const x = i % g.nx, z = i / g.nx | 0;
    for (let dz = -1; dz < 2; dz++) for (let dx = -1; dx < 2; dx++) {
      if (!dx && !dz) continue; const X = x + dx, Z = z + dz, j = Z * g.nx + X; if (X < 0 || Z < 0 || X >= g.nx || Z >= g.nz || !g.open[j]) continue;
      if (dx && dz && !(g.open[z * g.nx + X] && g.open[Z * g.nx + x])) continue;
      const e = d + (dx && dz ? 1.4142 : 1); if (e < dist[j] - 1e-4) { dist[j] = e; prev[j] = i; let lo = 0, hi = heap.length; while (lo < hi) { const m = lo + hi >> 1; if (heap[m][0] < e) lo = m + 1; else hi = m; } heap.splice(lo, 0, [e, j]); }
    }
  }
  const goal = g.near(...to, i => dist[i] < 1e9), path = []; for (let i = goal; i >= 0; i = prev[i]) path.unshift(g.pos(i));
  const clear = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .04); for (let i = 1; i < n; i++) if (!g.free(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)) return false; return true; };
  const out = [path[0]]; for (let i = 0; i < path.length - 1;) { let j = path.length - 1; while (j > i + 1 && !clear(path[i], path[j])) j--; out.push(path[j]); i = j; }
  return out;
}
