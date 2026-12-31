// Bounced light for one home, by tracing rays through a simplified copy of it. Pure maths: runs in workers and tests.
// The result is a grid of light samples (first-order spherical harmonics) that every indoor surface reads from.
import { LAYOUTS, KINDS, T } from './layouts.mjs';
import { TYPES, DEPTH, STOREY, SLAB, BALCONY } from './plan.mjs';

export const H = STOREY - SLAB - .03, SUN_DIR = norm([-70, 42, 88]), SUN_E = [3.6, 3.0, 2.3];
function norm(v) { const l = Math.hypot(...v); return v.map(a => a / l); }
const WALL = [.80, .785, .75], CEIL = [.86, .85, .83], FLOOR = [.42, .33, .235], TILE = [.17, .18, .19], OAK = [.5, .36, .22], DARK = [.2, .13, .08], GREEN = [.12, .15, .125], WHITE = [.78, .77, .74];
const FABRIC = [[.55, .52, .46], [.16, .17, .16], [.1, .14, .25]], WARM = [1, .8, .58];

// Boxes standing in for each piece: [x, y, z, width, height, depth, colour], piece space.
const PROXY = {
  sofa3: f => [[0, .12, .05, 2.2, .32, .8, FABRIC[f]], [0, .4, -.33, 2.1, .45, .2, FABRIC[f]], [-1.04, .15, 0, .14, .45, .85, FABRIC[f]], [1.04, .15, 0, .14, .45, .85, FABRIC[f]]],
  sofa2: f => [[0, .12, .05, 1.5, .32, .8, [[.25, .23, .21], [.05, .14, .1]][f] || FABRIC[0]], [0, .4, -.32, 1.5, .4, .2, [[.25, .23, .21], [.05, .14, .1]][f] || FABRIC[0]]],
  armchair: f => [[0, .22, .03, .56, .16, .6, [[.4, .17, .07], WHITE, [.15, .12, .1]][f] || FABRIC[0]], [0, .4, -.28, .54, .4, .12, [[.4, .17, .07], WHITE, [.15, .12, .1]][f] || FABRIC[0]]],
  coffee: f => [[0, .34, 0, .5, .07, 1.05, f ? DARK : OAK], [0, .05, 0, .36, .12, .7, f ? DARK : OAK]],
  media: f => [[0, .14, 0, 1.6, .36, .36, f ? OAK : DARK], [0, .62, -.05, 1.3, .7, .03, [.03, .03, .03]]],
  shelf: f => [[0, .05, -.02, .74, 1.75, .26, f ? DARK : [.35, .26, .18]]], wardrobe: () => [[0, .02, 0, 1.3, 1.9, .5, [.5, .46, .4]]],
  table: f => [[0, .7, 0, 1.76, .05, .85, f ? DARK : OAK]], tableS: f => [[0, .67, 0, 1.3, .05, .78, f ? OAK : DARK]], desk: f => [[0, .6, 0, 1.5, .15, .62, f ? DARK : [.22, .12, .07]]],
  chair: f => [[0, .36, .02, .44, .1, .42, FABRIC[f]], [0, .48, -.18, .44, .3, .08, FABRIC[f]]],
  bed: f => [[0, .15, .05, 1.52, .42, 1.98, WHITE], [0, .3, -1.02, 1.5, .85, .06, f ? [.03, .16, .2] : [.6, .56, .5]]], bedS: () => [[0, .15, .05, 1.45, .4, 1.92, WHITE], [0, .3, -.98, 1.42, .75, .06, DARK]],
  night: f => [[0, .16, 0, f ? .42 : .52, .36, .36, DARK]], plant: () => [[0, 0, 0, .26, .24, .26, [.4, .2, .12]]],
  rugL: f => [[0, .005, 0, 2.9, .02, 2.1, [[.55, .48, .4], [.45, .43, .4], [.38, .2, .19]][f]]], rugS: f => [[0, .005, 0, 2.1, .02, 1.4, [[.55, .48, .4], [.45, .43, .4], [.38, .2, .19]][f]]],
};
const FIXED = {
  kitchen: w => { const r = w - .66, c = -w / 2 + r / 2; return [[c, .05, -.03, r, .83, .54, GREEN], [c, .9, 0, r, .03, .6, [.6, .59, .57]], [c, 1.5, -.15, r, .72, .3, DARK], [w / 2 - .33, 0, 0, .64, 2.2, .58, [.45, .43, .41]]]; },
  shower: () => [[0, 0, 0, 1.1, .05, 1.1, WHITE]], toilet: () => [[0, .02, .08, .34, .38, .5, WHITE], [0, 0, -.28, .4, 1.1, .12, OAK]], basin: (w, d) => [[0, .36, 0, w - .03, .44, d - .05, DARK]],
};
/** Lamps: position, brightness, and how much goes up / sideways / down. */
const LAMP = { pendant: f => [[0, f ? 2.32 : 2.0, 0, 0.75, 0, .12, 1]], lamp: f => [[0, f ? 1.36 : 1.4, 0, .42, f ? .05 : .9, f ? .1 : .5, 1]], night: () => [[-.02, .86, 0, .2, 1, .5, 1]] };

export function buildScene(type, side, items) {
  const L = LAYOUTS[type], w = TYPES[type].w, b = [], g = [], lamps = [], add = (x, y, z, w, h, d, c, r = 0) => b.push(x, y, z, Math.cos(r), Math.sin(r), w / 2, h, d / 2, ...c);
  for (const v of L.walls) { const put = (p, q, y, h) => { const m = (p + q) / 2, l = q - p; if (l > .001) v.axis === 'z' ? add(v.at, y, m, T, h, l, WALL) : add(m, y, v.at, l, h, T, WALL); }; let p = v.from; for (const [a, c] of [...v.doors].sort((m, n) => m[0] - n[0])) { put(p, a, 0, H); put(a, c, 2.15, H - 2.15); p = c; } put(p, v.to, 0, H); }
  g.push([0, b.length / 11, null]);
  const place = (list, x, z, r) => { const s = b.length / 11, c = Math.cos(r), n = Math.sin(r); let rad = 0, top = 0, low = 9; for (const [px, y, pz, bw, h, d, col] of list) { add(x + px * c + pz * n, y, z - px * n + pz * c, bw, h, d, col || FABRIC[0], r); rad = Math.max(rad, Math.hypot(px, pz) + Math.hypot(bw, d) / 2); top = Math.max(top, y + h); low = Math.min(low, y); } if (list.length) g.push([s, b.length / 11, [x, z, rad, low, top]]); };
  for (const f of L.fixed) place(FIXED[f.kind](f.w, f.d), f.x, f.z, f.r);
  for (const it of items) { if (PROXY[it.kind]) place(PROXY[it.kind](it.f), it.x, it.z, it.r); for (const [x, y, z, p, up, mid, dn] of LAMP[it.kind]?.(it.f) || []) { const c = Math.cos(it.r), s = Math.sin(it.r); lamps.push([it.x + x * c + z * s, y, it.z - x * s + z * c, p, up, mid, dn]); } }
  for (const r of L.rooms) if (r.wet) lamps.push([(r.area[0] + r.area[1]) / 2, H - .12, (r.area[2] + r.area[3]) / 2, .75, 0, .4, 1]);
  return { type, side, x0: -w / 2 + .12, x1: w / 2 - .12, z0: -DEPTH + .07, b: new Float64Array(b), col: Array.from({ length: b.length / 11 }, (_, i) => b.slice(i * 11 + 8, i * 11 + 11)), g, lamps, wet: L.rooms.filter(r => r.wet).map(r => r.area) };
}

const hit = { t: 0, n: [0, 0, 0], c: null, out: false };
/** Nearest surface along a ray, or `out` if it leaves through the glass. With `max`, just: is anything in the way? */
export function trace(s, ox, oy, oz, dx, dy, dz, max = 0) {
  let t = 1e9, k = -1, ax = 0; const b = s.b, G = s.g, ix = 1 / dx, iy = 1 / dy, iz = 1 / dz, a = dx * dx + dz * dz;
  for (let y0 = 0; y0 < G.length; y0++) {
    const e = G[y0], i0 = e[0], i1 = e[1], bound = e[2];
    if (bound) { const px = bound[0] - ox, pz = bound[1] - oz, m = px * dx + pz * dz, q = px * px + pz * pz - bound[2] * bound[2]; if (q > 0 && (m <= 0 || m * m < a * q)) continue; if (dy > 0 ? oy > bound[4] : oy < bound[3]) continue; }
    for (let i = i0; i < i1; i++) {
      const o = i * 11, c = b[o + 3], n = b[o + 4], rx = ox - b[o], rz = oz - b[o + 2]; let lx = rx, lz = rz, ux = ix, uz = iz;
      if (n) { lx = rx * c - rz * n; lz = rx * n + rz * c; ux = 1 / (dx * c - dz * n); uz = 1 / (dx * n + dz * c); }
      const x1 = (-b[o + 5] - lx) * ux, x2 = (b[o + 5] - lx) * ux, z1 = (-b[o + 7] - lz) * uz, z2 = (b[o + 7] - lz) * uz, y1 = (b[o + 1] - oy) * iy, y2 = (b[o + 1] + b[o + 6] - oy) * iy;
      const nx = x1 < x2 ? x1 : x2, nz = z1 < z2 ? z1 : z2, ny = y1 < y2 ? y1 : y2, fx = x1 > x2 ? x1 : x2, fy = y1 > y2 ? y1 : y2, fz = z1 > z2 ? z1 : z2; let near = nx > ny ? nx : ny, far = fx < fy ? fx : fy; if (nz > near) near = nz; if (fz < far) far = fz;
      if (near < far && near > 1e-4 && near < t) { if (max && near < max) return true; t = near; k = i; ax = near === ny ? 1 : near === nx ? 0 : 2; }
    }
  }
  if (max) return false;
  const tx = dx > 0 ? (s.x1 - ox) * ix : (s.x0 - ox) * ix, ty = dy > 0 ? (H - oy) * iy : -oy * iy, tz = dz > 0 ? -oz * iz : (s.z0 - oz) * iz, r = Math.min(tx, ty, tz), N = hit.n;
  hit.out = false; N[0] = N[1] = N[2] = 0;
  if (r < t) { hit.t = r; if (r === tz && dz > 0) { hit.out = true; return hit; } if (r === ty) { N[1] = dy > 0 ? -1 : 1; if (dy > 0) hit.c = CEIL; else { hit.c = FLOOR; const x = ox + dx * r, z = oz + dz * r; for (const a of s.wet) if (x > a[0] && x < a[1] && z > a[2] && z < a[3]) hit.c = TILE; } } else { hit.c = WALL; if (r === tx) N[0] = dx > 0 ? -1 : 1; else N[2] = 1; } return hit; }
  hit.t = t; const o = k * 11, c = b[o + 3], n = b[o + 4]; hit.c = s.col[k];
  if (ax === 1) N[1] = dy > 0 ? -1 : 1; else if (ax === 0) { const q = dx * c - dz * n > 0 ? -1 : 1; N[0] = q * c; N[2] = -q * n; } else { const q = dx * n + dz * c > 0 ? -1 : 1; N[0] = q * n; N[2] = q * c; }
  return hit;
}
/** Does direct sun reach this point? Mirrors the real-time sun: through the glass, under the balcony above. */
export function sunny(s, x, y, z) {
  if (s.side < 0) return false; const [dx, dy, dz] = SUN_DIR, t = -z / dz, gx = x + dx * t, e = (BALCONY - z) / dz;
  return gx > s.x0 && gx < s.x1 && y + dy * e < H && !trace(s, x, y, z, dx, dy, dz, t);
}
/** Light arriving from outdoors along a ray that has left through the glass. */
function outdoors(s, sky, x, y, dx, dy, dz, o) {
  const yb = y + dy / dz * BALCONY; let k = .86;
  if (yb < 0) { const u = s.side > 0 ? SUN_E[0] * SUN_DIR[1] : 0; o[0] = (.16 * u + .30) * k; o[1] = (.125 * u + .30) * k; o[2] = (.085 * u + .29) * k; return; }
  if (yb > H) { o[0] = .26 * k; o[1] = .19 * k; o[2] = .13 * k; return; }
  if (s.side < 0) { dx = -dx; dz = -dz; }
  if (dy < 0) { const f = s.side > 0 ? .30 : .42; o[0] = f * k; o[1] = f * .96 * k; o[2] = f * .82 * k; return; }
  const { w, h, data } = sky, u = Math.min(w - 1, (Math.atan2(dz, dx) / 6.283185 + .5) * w | 0), v = Math.min(h - 1, Math.acos(dy) / 1.570797 * h | 0), i = (v * w + u) * 3; o[0] = data[i] * k; o[1] = data[i + 1] * k; o[2] = data[i + 2] * k;
}

export const gridFor = (type, step) => { const w = TYPES[type].w; const n = [Math.ceil(w / step), Math.ceil(H / step), Math.ceil(DEPTH / step)]; return { step, n, o: [-w / 2, 0, -DEPTH], size: [w, H, DEPTH], cell: [w / n[0], H / n[1], DEPTH / n[2]] }; };
const E = [0, 0, 0];
/** Light on a surface at a point facing (nx, ny, nz), read from a finished grid (12 numbers a cell). */
export function sample(G, V, x, y, z, nx, ny, nz) {
  const n = G.n, o = G.o, cell = G.cell, A = n[0], B = n[1]; let r = 0, g = 0, b = 0;
  const fx = Math.min(A - 1.001, Math.max(0, (x - o[0]) / cell[0] - .5)), fy = Math.min(B - 1.001, Math.max(0, (y - o[1]) / cell[1] - .5)), fz = Math.min(n[2] - 1.001, Math.max(0, (z - o[2]) / cell[2] - .5)), i0 = fx | 0, j0 = fy | 0, k0 = fz | 0, ux = fx - i0, uy = fy - j0, uz = fz - k0;
  for (let c = 0; c < 8; c++) {
    const a = c & 1, d = c >> 1 & 1, e = c >> 2, w = (a ? ux : 1 - ux) * (d ? uy : 1 - uy) * (e ? uz : 1 - uz), q = (((k0 + e) * B + j0 + d) * A + i0 + a) * 12;
    const p = V[q] + V[q + 1] * nx + V[q + 2] * ny + V[q + 3] * nz, s = V[q + 4] + V[q + 5] * nx + V[q + 6] * ny + V[q + 7] * nz, t = V[q + 8] + V[q + 9] * nx + V[q + 10] * ny + V[q + 11] * nz, m = V[q] * .08, u = V[q + 4] * .08, v = V[q + 8] * .08;
    r += w * (p > m ? p : m); g += w * (s > u ? s : u); b += w * (t > v ? t : v);
  }
  E[0] = r; E[1] = g; E[2] = b; return E;
}
function inside(s, x, y, z) { const { b } = s; for (let o = 0; o < b.length; o += 11) { const rx = x - b[o], rz = z - b[o + 2], c = b[o + 3], n = b[o + 4]; if (y > b[o + 1] && y < b[o + 1] + b[o + 6] && Math.abs(rx * c - rz * n) < b[o + 5] && Math.abs(rx * n + rz * c) < b[o + 7]) return true; } return x < s.x0 || x > s.x1 || z < s.z0; }

/** One gathering pass over depth slices k0..k1. `prev` is the light found by the pass before. NaN marks solid cells. */
export function gather(s, sky, G, rays, k0, k1, prevG, prev) {
  const { n, o, cell } = G, out = new Float32Array((k1 - k0) * n[0] * n[1] * 12), D = new Float64Array(rays * 3), L = [0, 0, 0]; let seed = 7 + k0 * 131, q = 0;
  const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  for (let i = 0; i < rays; i++) { const y = 1 - 2 * (i + .5) / rays, r = Math.sqrt(1 - y * y), a = i * 2.399963; D[i * 3] = Math.cos(a) * r; D[i * 3 + 1] = y; D[i * 3 + 2] = Math.sin(a) * r; }
  for (let k = k0; k < k1; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++, q += 12) {
    const x = o[0] + (i + .5) * cell[0], y = o[1] + (j + .5) * cell[1], z = o[2] + (k + .5) * cell[2]; if (inside(s, x, y, z)) { out[q] = NaN; continue; }
    // the same even spread of directions, turned at random for each cell
    const a = rnd() * 6.2832, u = rnd() * 2 - 1, su = Math.sqrt(1 - u * u), bb = rnd() * 6.2832, zx = su * Math.cos(bb), zy = u, zz = su * Math.sin(bb), hx = Math.abs(zy) < .9 ? 0 : 1, hy = 1 - hx; let xx = hy * zz, xy = -hx * zz, xz = hx * zy - hy * zx; { const l = Math.hypot(xx, xy, xz); xx /= l; xy /= l; xz /= l; } const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx, ca = Math.cos(a), sa = Math.sin(a);
    for (let r = 0; r < rays; r++) {
      const p = D[r * 3] * ca - D[r * 3 + 2] * sa, m = D[r * 3 + 1], v = D[r * 3] * sa + D[r * 3 + 2] * ca, dx = p * xx + m * zx + v * yx, dy = p * xy + m * zy + v * yy, dz = p * xz + m * zz + v * yz, h = trace(s, x, y, z, dx, dy, dz);
      if (h.out) outdoors(s, sky, x + dx * h.t, y + dy * h.t, dx, dy, dz, L);
      else { const N = h.n, X = x + dx * h.t + N[0] * .02, Y = y + dy * h.t + N[1] * .02, Z = z + dz * h.t + N[2] * .02, c = h.c; L[0] = L[1] = L[2] = 0; if (prev) { const e = sample(prevG, prev, X + N[0] * .1, Y + N[1] * .1, Z + N[2] * .1, N[0], N[1], N[2]); L[0] = e[0]; L[1] = e[1]; L[2] = e[2]; }
        const cs = N[0] * SUN_DIR[0] + N[1] * SUN_DIR[1] + N[2] * SUN_DIR[2]; if (cs > 0 && s.side > 0 && sunny(s, X, Y, Z)) for (let g = 0; g < 3; g++) L[g] += SUN_E[g] * cs / Math.PI; for (let g = 0; g < 3; g++) L[g] *= c[g]; }
      for (let g = 0; g < 3; g++) { const l = L[g] / rays, w = q + g * 4; out[w] += l; out[w + 1] += 2 * l * dx; out[w + 2] += 2 * l * dy; out[w + 3] += 2 * l * dz; }
    }
    for (const [lx, ly, lz, p, up, mid, dn] of s.lamps) { // soft-edged lamps, a few points each
      const R = .09; for (let e = 0; e < 4; e++) { const X = lx + (e & 1 ? R : -R) * (.5 + rnd()), Y = ly + (rnd() - .5) * .1, Z = lz + (e & 2 ? R : -R) * (.5 + rnd()), dx = X - x, dy = Y - y, dz = Z - z, d = Math.hypot(dx, dy, dz) + 1e-4, c = -dy / d, aim = c < 0 ? mid + (dn - mid) * Math.min(1, -c * 1.7) : mid + (up - mid) * Math.min(1, c * 1.7); /* c<0: below the lamp */
        const f = p * (dy > 0 ? aim : up ? mid + (up - mid) * Math.min(1, -dy / d * 1.7) : mid * Math.max(0, 1 + dy / d * 3)) / (4 * (d * d + .14)); if (f < 1e-4 || trace(s, x, y, z, dx / d, dy / d, dz / d, d)) continue;
        for (let g = 0; g < 3; g++) { const l = f * WARM[g] * .32, w = q + g * 4; out[w] += l; out[w + 1] += 2 * l * dx / d; out[w + 2] += 2 * l * dy / d; out[w + 3] += 2 * l * dz / d; } } }
  }
  return out;
}
/** Smooths leftover grain and gives solid cells their neighbours' light, so nothing reads as black. */
export function finish(G, V, soften = 1) {
  const [a, b, c] = G.n, at = (i, j, k) => ((k * b + j) * a + i) * 12, near = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]; let S = V;
  const pass = fill => { const R = new Float32Array(S); for (let k = 0; k < c; k++) for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const q = at(i, j, k), solid = Number.isNaN(S[q]); if (solid !== fill) continue; const sum = new Float64Array(12); let w = 0; if (!fill) { w = 2; for (let h = 0; h < 12; h++) sum[h] = S[q + h] * 2; } for (const [x, y, z] of near) { const I = i + x, J = j + y, K = k + z; if (I < 0 || J < 0 || K < 0 || I >= a || J >= b || K >= c) continue; const p = at(I, J, K); if (Number.isNaN(S[p])) continue; w++; for (let h = 0; h < 12; h++) sum[h] += S[p + h]; } if (w) for (let h = 0; h < 12; h++) R[q + h] = sum[h] / w; } S = R; };
  for (let i = 0; i < soften; i++) pass(false); for (let i = 0; i < 3; i++) pass(true); for (let i = 0; i < S.length; i++) if (Number.isNaN(S[i])) S[i] = 0; return S;
}
