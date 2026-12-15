# Shoreline schools

[My Aquarium](https://cda-social.github.io/aquarium/my-tank.html) from cda-social’s なちゃっと水族館 pairs cardinal tetras and discus with planted stone and driftwood arrangements. Aetherion brings these two species to the sea and raised marshes alongside the more distant Biome Triad wildlife.

## Source and license

The [model gallery](https://cda-social.github.io/aquarium/models-gallery.html) releases the models, textures and motion programs under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The swimming code in `game/src/three/aquatic.js` adapts the `fishH` envelope, travelling wave and normal correction from the [tetra motion module](https://cda-social.github.io/aquarium/assets/tetra-DCKxnIdu.js). Its source file SHA-256 is `ec382e5da00710144cb6084841ded889cbc3c33379971f890b572fe9c3a881f1`.

The adaptation runs along local Z, scales the wave to body length and uses instance attributes for phase and swimming effort. It omits the aquarium’s floor, jaw and gill rig. The procedural geometry, colors, planting, habitat selection and schooling behavior are original. Three.js comes from the game's existing MIT-licensed dependency. The client makes no requests to the aquarium site.

## How to check

Run `node --test game/src/three/aquatic.test.mjs` from the repository root. The terrain case samples the raised Bitterglass pools near X −547, Z −421 and the open coast near X −1426, Z −1779. The tests also cover disposal, dry land, lava, pauses, current world time, fish animation and splash response.

In the client, watch from the bank and enter the water. Shoals fan out around a swimmer and regroup with the current. Look for planted driftwood on beds between 1.26 and 4 metres deep. Use `window.__aetherion.aquatic.stats()` to check the local population. Each view uses at most three instanced batches per render pass.

| Quality | Schools | Tetras | Discus | Gardens |
| --- | ---: | ---: | ---: | ---: |
| Low | 1 | 7 | 2 | 1 |
| Medium | 2 | 18 | 6 | 2 |
| High | 3 | 36 | 12 | 3 |

Counts are upper bounds. Shorelines, molten terrain and low water can reduce the population. A stationary inland player incurs no further habitat probes.
