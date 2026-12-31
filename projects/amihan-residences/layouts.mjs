// Rooms, walls, built-ins, furniture sizes and starting arrangements. Pure data, in metres.
// x runs left to right seen from the balcony, z runs from 0 (glass) to -8 (corridor wall).
const Q = Math.PI / 2;
export const ART_Y = 1.72;                  // height of a picture's centre
export const T = 0.1;                       // partition thickness

// layer: floor pieces collide; rugs lie under them; wall and ceiling pieces hang clear of them.
// fin: the versions a piece comes in, as [name, swatch]. Version n is drawn by models/<piece>-<n>.glb.
export const KINDS = {
  sofa3: { name: 'Three-seat sofa', cat: 'Living', w: 2.26, d: .92, h: .93, fin: [['Oatmeal', '#c9c4b6'], ['Charcoal', '#4b4c4b'], ['Navy', '#33456b']] },
  sofa2: { name: 'Two-seat sofa', cat: 'Living', w: 1.65, d: .92, h: .84, fin: [['Storm', '#7b736d'], ['Emerald', '#2f5b4b']] },
  armchair: { name: 'Armchair', cat: 'Living', w: .75, d: .8, h: .83, fin: [['Cognac leather', '#a5572c'], ['Ivory', '#d9d5cc'], ['Umber leather', '#51453d']] },
  coffee: { name: 'Coffee table', cat: 'Living', w: .7, d: 1.12, h: .46, fin: [['Oak', '#c08d57'], ['Walnut', '#6e432a']] },
  media: { name: 'TV unit', cat: 'Living', w: 1.66, d: .46, h: 1.5, fin: [['Walnut', '#5b3527'], ['Oak', '#a9814f']] },
  shelf: { name: 'Bookshelf', cat: 'Living', w: .81, d: .36, h: 1.9, fin: [['Oak and steel', '#b98f62'], ['Walnut', '#5c3a28']] },
  table: { name: 'Dining table', cat: 'Dining', w: 1.8, d: .9, h: .77, fin: [['Oak', '#c79a63'], ['Mango and steel', '#c9a077']] },
  tableS: { name: 'Small dining table', cat: 'Dining', w: 1.35, d: .9, h: .75, fin: [['Walnut', '#6b4129'], ['Oak', '#bb8748']] },
  chair: { name: 'Dining chair', cat: 'Dining', w: .54, d: .53, h: .8, fin: [['Pebble', '#c9c5bb'], ['Ash', '#55534f'], ['Teal', '#2f7f8a']] },
  bed: { name: 'Queen bed', cat: 'Bedroom', w: 1.68, d: 2.32, h: 1.35, fin: [['Walnut and linen', '#d6cfc2'], ['Teal velvet', '#1f5a68']] },
  bedS: { name: 'Double bed', cat: 'Bedroom', w: 1.57, d: 2.13, h: 1.17, fin: [['Walnut and linen', '#d6cfc2'], ['Bronze', '#3d3430']] },
  night: { name: 'Nightstand', cat: 'Bedroom', w: .56, d: .45, h: .58, fin: [['Walnut', '#6b3f28'], ['Espresso', '#3a302a']] },
  wardrobe: { name: 'Wardrobe', cat: 'Bedroom', w: 1.4, d: .59, h: 2.07, fin: [['Driftwood', '#a29a8c'], ['Mirrored oak', '#b3a084']] },
  desk: { name: 'Desk', cat: 'Work', w: 1.57, d: .73, h: .76, fin: [['Walnut', '#50301f'], ['Smoked oak', '#6a5a4d']] },
  rugL: { name: 'Large rug', cat: 'Accents', w: 3, d: 2.2, h: .02, fin: [['Oatmeal jute', '#c8b9a5'], ['Berber', '#8f8b83'], ['Vintage Persian', '#9a5560']], layer: 'rug' },
  rugS: { name: 'Small rug', cat: 'Accents', w: 2.2, d: 1.5, h: .02, fin: [['Oatmeal jute', '#c8b9a5'], ['Berber', '#8f8b83'], ['Vintage Persian', '#9a5560']], layer: 'rug' },
  lamp: { name: 'Floor lamp', cat: 'Accents', w: .46, d: .46, h: 1.54, fin: [['Black tripod', '#232323'], ['Brass dome', '#b08a4e']] },
  plant: { name: 'Potted plant', cat: 'Accents', w: .64, d: .66, h: 1.35, fin: [['Tall', '#5c7a45'], ['Leafy', '#7da06a']] },
  art: { name: 'Wall art', cat: 'Accents', w: 1.22, d: .05, h: .92, fin: [['Ridge', '#d8574f'], ['Lake', '#a89a80'], ['Cactus', '#c9c9c7'], ['Copper sky', '#d9683f']], layer: 'wall' },
  pendant: { name: 'Pendant light', cat: 'Accents', w: .3, d: .3, h: 1.1, fin: [['Black', '#232323'], ['Copper', '#c98b66']], layer: 'ceiling' },
};
export const layerOf = k => KINDS[k].layer || 'floor';

const chairs = (x, z, dx, dz, f = 0) => [[x - dx, z + dz, 2 * Q], [x + dx, z + dz, 2 * Q], [x - dx, z - dz, 0], [x + dx, z - dz, 0]].map(([a, b, r]) => ['chair', a, b, r, f]);

// A wall lies along `axis` at `at`, spanning from..to, with door openings.
export const LAYOUTS = {
  studio: {
    walls: [{ axis: 'z', at: 1.05, from: -8, to: -5.15, doors: [[-6.9, -6.05]], swing: -1 }, { axis: 'x', at: -5.2, from: 1, to: 3, doors: [] }],
    rooms: [{ name: 'Living and sleeping', at: [.05, -1.75], area: [-2.9, 2.9, -5.15, -.1] }, { name: 'Kitchen', at: [-1, -7], area: [-2.9, 1, -7.93, -5.15], small: true }, { name: 'Bath', at: [1.75, -6.6], area: [1.1, 2.9, -7.93, -5.25], wet: true }],
    fixed: [{ kind: 'kitchen', x: -1, z: -7.6, w: 3.85, d: .68, r: 0 }, { kind: 'shower', x: 2.3, z: -7.35, w: 1.12, d: 1.12, r: 0 }, { kind: 'toilet', x: 2.5, z: -5.85, w: .4, d: .7, r: -Q }, { kind: 'basin', x: 1.6, z: -5.5, w: .6, d: .46, r: 2 * Q }],
    curtains: [[-2.45, .8], [2.45, .8]],
    items: [['rugS', -1.35, -2.5, Q, 1], ['sofa2', -2.4, -2.5, Q, 1], ['coffee', -1.2, -2.5, 0, 0], ['lamp', -2.58, -1.05, 0, 1], ['art', -2.852, -2.5, Q, 1], ['tableS', -1.25, -5.4, 0, 0], ...chairs(-1.25, -5.4, .33, .66, 0), ['pendant', -1.25, -5.4, 0, 1], ['bed', 1.71, -3.86, -Q, 0], ['night', 2.64, -2.7, -Q, 0], ['art', 2.852, -1.7, -Q, 2], ['plant', 2.45, -.9, 0, 0]],
  },
  one: {
    walls: [{ axis: 'z', at: -.65, from: -8, to: 0, doors: [[-6.4, -5.55], [-4.35, -3.45]] }, { axis: 'x', at: -4.7, from: -4, to: -.65, doors: [] }],
    rooms: [{ name: 'Living', at: [.38, -.75], area: [-.6, 3.9, -4.5, -.1] }, { name: 'Kitchen and dining', at: [1.7, -6.92], area: [-.6, 3.9, -7.93, -4.5], small: true }, { name: 'Bedroom', at: [-1.75, -1.5], area: [-3.9, -.7, -4.65, -.1] }, { name: 'Bath', at: [-2.1, -6], area: [-3.9, -.7, -7.93, -4.75], wet: true }],
    fixed: [{ kind: 'kitchen', x: 1.65, z: -7.6, w: 4.4, d: .68, r: 0 }, { kind: 'shower', x: -3.3, z: -7.35, w: 1.12, d: 1.12, r: 0 }, { kind: 'toilet', x: -1.7, z: -7.57, w: .4, d: .7, r: 0 }, { kind: 'basin', x: -3.62, z: -5.7, w: .9, d: .5, r: Q }],
    curtains: [[3.55, .7], [-3.6, .7], [-1.05, .6]],
    items: [['rugL', 2.05, -2.5, Q, 1], ['sofa3', 3.4, -2.5, -Q, 0], ['coffee', 2.05, -2.5, 0, 1], ['media', -.36, -2.1, Q, 0], ['lamp', 3.6, -.95, 0, 0], ['plant', 3.5, -4.15, 0, 0], ['art', 3.852, -2.5, -Q, 3], ['table', 1.7, -5.6, 0, 0], ...chairs(1.7, -5.6, .45, .66, 1), ['pendant', 1.25, -5.6, 0, 0], ['pendant', 2.15, -5.6, 0, 0], ['bed', -2.43, -3.47, 0, 1], ['night', -3.58, -4.4, 0, 0], ['wardrobe', -3.56, -1.5, Q, 1]],
  },
  two: {
    walls: [{ axis: 'z', at: -2.35, from: -8, to: 0, doors: [[-6.4, -5.55], [-4.35, -3.45]] }, { axis: 'z', at: 2.35, from: -8, to: 0, doors: [[-6.4, -5.55], [-4.35, -3.45]] }, { axis: 'x', at: -4.7, from: -5.5, to: -2.35, doors: [] }, { axis: 'x', at: -4.7, from: 2.35, to: 5.5, doors: [] }],
    rooms: [{ name: 'Living', at: [.6, -4.2], area: [-2.3, 2.3, -4.5, -.1] }, { name: 'Kitchen and dining', at: [0, -6.95], area: [-2.3, 2.3, -7.93, -4.5], small: true }, { name: 'Main bedroom', at: [-3.9, -.78], area: [-5.4, -2.4, -4.65, -.1] }, { name: 'Bedroom two', at: [3.9, -.78], area: [2.4, 5.4, -4.65, -.1] }, { name: 'Bath', at: [-3.7, -6], area: [-5.4, -2.4, -7.93, -4.75], wet: true }, { name: 'Study', at: [3.7, -5.6], area: [2.4, 5.4, -7.93, -4.75] }],
    fixed: [{ kind: 'kitchen', x: 0, z: -7.6, w: 4.5, d: .68, r: 0 }, { kind: 'shower', x: -4.8, z: -7.35, w: 1.12, d: 1.12, r: 0 }, { kind: 'toilet', x: -3.3, z: -7.57, w: .4, d: .7, r: 0 }, { kind: 'basin', x: -5.12, z: -5.7, w: .9, d: .5, r: Q }],
    curtains: [[-5.05, .7], [-2.8, .6], [5.05, .7], [2.8, .6]],
    items: [['rugL', -.55, -2.2, Q, 0], ['sofa3', -1.82, -2.2, Q, 2], ['coffee', -.45, -2.2, 0, 1], ['media', 2.05, -2.2, -Q, 0], ['lamp', -2.02, -.72, 0, 1], ['plant', 1.88, -.78, 0, 1], ['art', -2.272, -2.2, Q, 0], ['table', 0, -5.65, 0, 1], ...chairs(0, -5.65, .45, .66, 0), ['pendant', -.5, -5.65, 0, 1], ['pendant', .5, -5.65, 0, 1], ['bed', -4.2, -2.2, Q, 0], ['night', -5.15, -3.36, Q, 0], ['wardrobe', -4.5, -4.34, 0, 0], ['bedS', 4.3, -2.2, -Q, 0], ['night', 5.15, -3.28, -Q, 0], ['wardrobe', 4.5, -4.34, 0, 1], ['desk', 3.9, -7.55, 0, 0], ['chair', 3.9, -6.98, 2 * Q, 1], ['shelf', 5.19, -5.9, -Q, 1], ['lamp', 5.05, -7.6, 0, 0]],
  },
};
