# Amihan Residences

By **Morish Macayan** — [portfolio](https://moriyamao.github.io/morish-portfolio/).

A made-up condo you can step into. Pick any of its 88 homes from the street, fly
in through the balcony door, walk around, and rearrange the furniture in 3D or on
a blueprint.

## What it does

- **Building:** 11 floors, eight homes a floor, three layouts (studio, one bedroom, two bedroom).
- **Furnish:** add, move, turn, duplicate, remove and change versions, with undo
  and redo. Pieces cannot be placed through walls or doorways. Changes are saved
  per home in the browser and nowhere else.
- **Blueprint:** the same home from above, with measurements while you move things.
- **Light:** sunlight and lamps are ray traced in the browser, in web workers, and
  recalculated when the furniture changes.
- **Outside:** trees are pictures of scanned models taken from 12 sides, and the
  closed windows show the standard rooms with depth.

Controls: drag or arrow keys to look, W A S D or tap the floor to walk, B for the
blueprint.

## Run it

There is no build step. Serve this folder with any static server and open it.

```bash
npx serve .
```

```bash
node --test *.test.mjs
```

## Loading

A picture of the building shows first, then the street, then the home you pick.
Phones, and browsers set to save data, use the smaller files in `textures/small/`
and `models/small/`: about 1.6 MB before the building appears and 3 MB more for
the first home. Add `?check` to the address to see graphics program errors, which
are off by default because checking slows the start.

## Limits

It needs WebGL 2, and has been checked in a phone-sized window but not on a
physical phone.

## Credits

Furniture models are from Amazon Berkeley Objects (CC BY 4.0), and that credit must
stay visible. All sources and changes are listed in [CREDITS.md](CREDITS.md).
Three.js is in `vendor/` under its MIT licence.
