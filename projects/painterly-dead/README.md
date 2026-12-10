# Painterly Dead

By **Morish Macayan**. Source, tests and design notes: [github.com/moriyamao/painterly-dead](https://github.com/moriyamao/painterly-dead).

A first-person zombie survival game drawn entirely with brush strokes. The power is out at Marrow Court Condominiums:
find three fuel cans around a moonlit city block, restart the generator, then put down The Super in the stairwell.

This folder is the production build (`npm run build`, Vite with relative paths). It has no image, audio or model assets:
textures are generated on a canvas, sound is synthesised with Web Audio, and every effect (blood, sparks, rain, embers)
is scene geometry that the custom stroke renderer paints.

Controls: WASD and mouse (click to capture), Shift sprint, click or Space attack, R reload, 1/2 weapons, E use
(hold at a door to barricade), F flashlight, Esc pause. On a phone or tablet in landscape, the left thumb moves,
the right thumb looks, and on-screen buttons do the rest.

Built for integrated laptop GPUs first; press F3 in game to benchmark the paint presets. Your best time is kept
in this browser only.
