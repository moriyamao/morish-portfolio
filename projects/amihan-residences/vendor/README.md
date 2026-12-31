# Three.js vendor receipt

Pinned version: **0.187.0**, MIT license (see `LICENSE`).

Source: https://registry.npmjs.org/three/-/three-0.187.0.tgz

Package integrity verified before extraction:

`sha512-Qiu7R+Cmh8CstZsY1uJOSWnVlfo7ZtNLV7mF8Jltk3LB3AtDu9cRZlcnRKkAk8Y4z6KKw35z7Y7Urd7jWY8etA==`

Files come from the package: `build/three.module.js`, `build/three.core.js` (both minified
with esbuild, as `three.module.min.js` and `three.core.min.js`),
`examples/jsm/controls/OrbitControls.js`, `loaders/GLTFLoader.js`,
`utils/BufferGeometryUtils.js`, `utils/SkeletonUtils.js` and
`libs/meshopt_decoder.module.js`. The only other change is in GLTFLoader.js, whose two
`../utils/` imports point at this folder.
The application import map resolves the controls' `three` import locally.
No CDN or package installation is needed to run the app.
