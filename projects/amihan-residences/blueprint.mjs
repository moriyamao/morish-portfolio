// The bird's-eye drawing: an SVG sheet lined up exactly with the camera above the home.
import { TYPES, DEPTH, BALCONY, DOOR_W } from './plan.mjs';
import { LAYOUTS, KINDS, T, layerOf } from './layouts.mjs';
import { pieces, clearances, landing } from './arrange.mjs';

const n = v => +v.toFixed(4), line = (x0, y0, x1, y1, c = '') => `<line class="${c}" x1="${n(x0)}" y1="${n(y0)}" x2="${n(x1)}" y2="${n(y1)}"/>`;
const rect = (x, y, w, h, c = '', r = 0) => `<rect class="${c}" x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${r}"/>`, circle = (x, y, r, c = '') => `<circle class="${c}" cx="${n(x)}" cy="${n(y)}" r="${n(r)}"/>`;
const mid = (w, d, c, r) => rect(-w / 2, -d / 2, w, d, c, r);
function sofa(w, d, k) { const a = .17, b = .22; let s = mid(w, d, 'b', .06) + rect(-w / 2, -d / 2, w, b, '', .06) + rect(-w / 2, -d / 2, a, d, '', .05) + rect(w / 2 - a, -d / 2, a, d, '', .05); for (let i = 1; i < k; i++) { const x = -w / 2 + a + (w - 2 * a) * i / k; s += line(x, -d / 2 + b, x, d / 2); } return s; }
const bed = (w, d) => mid(w, d, 'b', .04) + rect(-w / 2, -d / 2, w, .1) + [-1, 1].map(s => rect(s * w * .235 - w * .2, -d / 2 + .17, w * .4, .42, '', .08)).join('') + line(-w / 2, -d / 2 + .78, w / 2, -d / 2 + .78) + line(-w / 2, .45, w / 2, .45) + line(-w / 2, .97, w / 2, .97);
const DRAW = {
  sofa3: k => sofa(k.w, k.d, 3), sofa2: k => sofa(k.w, k.d, 2), armchair: k => sofa(k.w, k.d, 1), bed: k => bed(k.w, k.d), bedS: k => bed(k.w, k.d),
  media: k => mid(k.w, k.d, 'b') + rect(-.73, -.1, 1.46, .05, 'f'), shelf: k => mid(k.w, k.d, 'b') + line(-k.w / 2, -k.d / 2, k.w / 2, k.d / 2) + line(k.w / 2, -k.d / 2, -k.w / 2, k.d / 2),
  wardrobe: k => mid(k.w, k.d, 'b') + line(-k.w / 2 + .06, 0, k.w / 2 - .06, 0) + Array.from({ length: 9 }, (_, i) => line(-.66 + i * .165, -.18, -.62 + i * .165, .18)).join('') + line(-.267, k.d / 2 - .03, -.267, k.d / 2) + line(.267, k.d / 2 - .03, .267, k.d / 2),
  chair: k => mid(k.w, k.d, 'b', .06) + rect(-k.w / 2, -k.d / 2, k.w, .08, 'f', .03), night: k => mid(k.w, k.d, 'b') + circle(-.03, -.02, .12),
  desk: k => mid(k.w, k.d, 'b') + rect(-.29, -.06, .34, .24), table: k => mid(k.w, k.d, 'b', .03) + circle(0, 0, .15), tableS: k => mid(k.w, k.d, 'b', .03) + circle(0, 0, .09), coffee: k => mid(k.w, k.d, 'b', .03) + mid(k.w - .1, k.d - .1, '', .02),
  lamp: () => circle(0, 0, .21, 'b') + line(-.21, 0, .21, 0) + line(0, -.21, 0, .21), plant: () => circle(0, 0, .3, 'b') + Array.from({ length: 9 }, (_, i) => { const a = i * .698; return `<path d="M0 0Q${n(Math.cos(a + .35) * .2)} ${n(Math.sin(a + .35) * .2)} ${n(Math.cos(a) * .29)} ${n(Math.sin(a) * .29)}Q${n(Math.cos(a - .35) * .2)} ${n(Math.sin(a - .35) * .2)} 0 0"/>`; }).join('') + circle(0, 0, .05),
  rugL: k => mid(k.w, k.d, 'r') + mid(k.w - .16, k.d - .16, 'd'), rugS: k => mid(k.w, k.d, 'r') + mid(k.w - .14, k.d - .14, 'd'), art: k => rect(-k.w / 2, -.03, k.w, .07, 'f'), pendant: () => circle(0, 0, .22, 'd') + line(-.07, 0, .07, 0) + line(0, -.07, 0, .07),
};
export const symbol = kind => DRAW[kind](KINDS[kind]);
const FIXED = {
  kitchen: ({ w }) => { const run = w - .66, x0 = -w / 2; return rect(x0, -.3, run, .635, 'b') + rect(w / 2 - .66, -.3, .66, .62, 'b') + line(w / 2 - .66, -.3, w / 2, .32) + rect(x0 + .62, -.24, .58, .5, '', .03) + [[-.14, -.11], [.14, -.11], [-.14, .12], [.14, .12]].map(([a, b]) => circle(x0 + .91 + a, .01 + b, .08)).join('') + rect(x0 + run - 1.1, -.17, .5, .38, '', .05) + circle(x0 + run - .85, .02, .02); },
  shower: () => mid(1.12, 1.12, 'b') + line(-.56, -.56, .56, .56) + line(.56, -.56, -.56, .56) + circle(0, 0, .05, 'b'),
  toilet: () => rect(-.2, -.35, .4, .15, 'b') + `<ellipse class="b" cx="0" cy=".08" rx=".18" ry=".26"/>`,
  basin: ({ w, d }) => mid(w, d, 'b') + circle(0, .03, .17),
};
const place = (x, z, r, body, extra = '') => `<g transform="translate(${n(x)} ${n(z)}) rotate(${n(-r * 180 / Math.PI)})" ${extra}>${body}</g>`;
const metres = v => v < 1 ? `${Math.round(v * 100)} cm` : `${v.toFixed(2)} m`;

export function createBlueprint(svg) {
  let staticFor = '', fixed = '';
  /** view: { cx, cz, ppm, sx, sy } maps metres to screen pixels. */
  return function draw({ type, items, sel, view, bad, materials }) {
    const { w, doorX } = TYPES[type], L = LAYOUTS[type], px = 1 / view.ppm, W = w / 2, fs = v => n(v * px);
    if (staticFor !== type) {
      staticFor = type; let s = '';
      for (const f of L.fixed) s += place(f.x, f.z, f.r, FIXED[f.kind](f));
      let walls = rect(-W - .08, -DEPTH - .1, w + .16, .17) + rect(-W - .08, -DEPTH - .1, .2, DEPTH + .1) + rect(W - .12, -DEPTH - .1, .2, DEPTH + .1), doors = '';
      for (const v of L.walls) { for (const [a, b] of pieces(v)) walls += v.axis === 'z' ? rect(v.at - T / 2, a, T, b - a) : rect(Math.max(a, -W), v.at - T / 2, Math.min(b, W) - Math.max(a, -W), T);
        for (const [a, b] of v.doors) { const q = b - a, d = v.swing || (v.at > 0 ? 1 : -1); doors += line(v.at, a, v.at + d * q, a, 'leaf') + `<path class="thin" d="M${n(v.at + d * q)} ${n(a)}A${n(q)} ${n(q)} 0 0 ${d > 0 ? 1 : 0} ${n(v.at)} ${n(b)}"/>`; } }
      const d0 = doorX - DOOR_W / 2, d1 = doorX + DOOR_W / 2; let glass = '';
      for (const [a, b] of [[-W + .1, d0], [d1, W - .1]]) glass += rect(a, -.05, b - a, .1) + line(a, 0, b, 0);
      glass += rect(d0, -.045, DOOR_W * .55, .045) + rect(d0 + DOOR_W * .45, 0, DOOR_W * .55, .045);
      const k = landing(type);
      fixed = { under: `<g class="bal">${rect(-W, 0, w, BALCONY)}${rect(-W + .1, BALCONY - .13, w - .2, .06)}</g>`, over: `<g class="fix">${s}</g><g class="clear">${rect(k.x - k.w / 2, k.z - k.d / 2 + .06, k.w, k.d - .12)}</g><g class="walls">${walls}</g><g class="doors">${doors}</g><g class="glass">${glass}</g>` };
    }
    const order = { rug: 0, floor: 1, wall: 2, ceiling: 3 }, sorted = [...items].sort((a, b) => order[layerOf(a.kind)] - order[layerOf(b.kind)] || (b.kind === 'chair') - (a.kind === 'chair'));
    const furn = l => sorted.filter(i => (layerOf(i.kind) === 'rug') === l).map(i => place(i.x, i.z, i.r, symbol(i.kind), `class="it${i.id === sel ? ' on' : ''}${i.id === sel && bad ? ' bad' : ''}"`)).join('');
    const text = (x, y, t, size, c = '', rot = 0) => `<text class="${c}" x="${n(x)}" y="${n(y)}" font-size="${fs(size)}"${rot ? ` transform="rotate(${rot} ${n(x)} ${n(y)})"` : ''}>${t}</text>`;
    const big = view.ppm > 44, sz = view.ppm > 60 ? 13 : big ? 11.5 : 10; let labels = '';
    for (const r of L.rooms) { const [x0, x1, z0, z1] = r.area; labels += text(r.at[0], r.at[1], r.name, sz, 'room') + (big && !r.small ? text(r.at[0], r.at[1] + 1.25 * sz * px, `${((x1 - x0) * (z1 - z0)).toFixed(1)} m²`, sz * .92, 'area') : ''); }
    const o = 22 * px, y = -DEPTH - .1 - o, x = -W - .08 - o, tick = (a, b) => line(a - 4 * px, b + 4 * px, a + 4 * px, b - 4 * px);
    let dims = line(-W, y, W, y) + tick(-W, y) + tick(W, y) + line(-W, y - 6 * px, -W, y + 14 * px) + line(W, y - 6 * px, W, y + 14 * px) + line(x, -DEPTH, x, 0) + tick(x, -DEPTH) + tick(x, 0) + line(x - 6 * px, -DEPTH, x + 14 * px, -DEPTH) + line(x - 6 * px, 0, x + 14 * px, 0);
    labels += text(0, y - 7 * px, `${w.toFixed(2)} m`, 12, 'dim') + text(x - 7 * px, -DEPTH / 2, `${DEPTH.toFixed(2)} m`, 12, 'dim', -90) + text(W > 3.4 ? -W * .55 : 0, BALCONY * .56, 'Balcony', sz, 'area');
    let live = ''; const it = items.find(i => i.id === sel);
    if (it && layerOf(it.kind) !== 'ceiling') { const c = clearances(type, it), [x0, x1, z0, z1] = c.box, [l, r, t, f] = c.ends; const m = (v, a, b, p, q) => v > .03 ? line(a, b, p, q, 'm') + (v / px > 34 ? `<g class="chip">${rect((a + p) / 2 - 25 * px, (b + q) / 2 - 9 * px, 50 * px, 18 * px, '', 4 * px)}${text((a + p) / 2, (b + q) / 2 + 4 * px, metres(v), 11.5)}</g>` : '') : ''; live = m(c.left, l, it.z, x0, it.z) + m(c.right, x1, it.z, r, it.z) + m(c.back, it.x, t, it.x, z0) + m(c.front, it.x, z1, it.x, f); }
    const hole = materials ? `M${-W} ${-DEPTH}V0H${W}V${-DEPTH}Z` : '';
    svg.innerHTML = `<defs><pattern id="grid" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M1 0H0V1M.5 0V1M0 .5H1" stroke-width="${fs(1)}"/></pattern></defs><g transform="translate(${n(view.sx - view.cx * view.ppm)} ${n(view.sy - view.cz * view.ppm)}) scale(${n(view.ppm)})"><path class="sheet" fill-rule="evenodd" d="M-90 -90H90V90H-90Z${hole}"/><path fill="url(#grid)" fill-rule="evenodd" d="M-90 -90H90V90H-90Z${hole}"/>${fixed.under}<g class="rugs">${furn(true)}</g>${fixed.over}<g class="furn">${furn(false)}</g><g class="dims">${dims}</g><g class="live">${live}</g><g class="labels">${labels}</g></g>`;
  };
}
