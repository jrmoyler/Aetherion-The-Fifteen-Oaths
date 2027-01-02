# Realm vegetation

Biome Triad supplies the trees and base cover. Aetherion draws local stands of crops and wildflowers with those same instanced batches and distance controls. Approaching a tuft bends it away from the player. Reduced motion disables wind deformation and the player interaction.

## Sources

- [Living Trees, 8c3b976](https://github.com/lovisdotio/living-trees/tree/8c3b9762c6897098f8768daa1062ee6c2430f416) supplies the offline TreeSimulation model. The bake measures the upper trunk of an oak, silver birch, red maple and weeping willow under a gust. This repository contains the resulting numerical measurements and its own shader. The upstream checkout has no project-wide license, and its bundled Three.js license covers Three.js. No Living Trees source or artwork ships in the game.
- [WeedsJS, 704aac7](https://github.com/maxliebscher/WeedsJS/tree/704aac7d9fa04771bf28b0c0fba6de7f88a00934) supplies ten low-detail meshes via getPlantData. The bake widens blades and blooms for gameplay visibility and packs vertex colours, normals and positions. The [MIT license](../game/public/licenses/WeedsJS.txt) ships with the public assets.

## Rebuilding

From the repository root, point the baker at clean, local checkouts of the pinned commits. The WeedsJS checkout needs a resolvable Three.js package. The checked-in bake used Node 24 and the client’s Three.js 0.185.1. Ordinary builds and tests do not need either upstream repository.

```sh
node tools/bake-realm-vegetation.mjs /path/to/living-trees /path/to/WeedsJS
node --test game/src/three/{realmVegetation,realmFlora,trunks,world-detail}.test.mjs
```

The renderer interpolates 10 Hz samples in four reusable uniforms and turns the deformation into the shared wind direction. It scales movement with the local wind speed. A tree moves in two layers: wood and leaves share one slow lean that grows with the square of the height and is nothing at the roots, and leaves add a quick, small flutter at their tips only. Each tree takes its place in the gust from where it stands, and the gust fronts travel with `wind.travel`. The shadow geometry uses the same functions; a distant card leans with the same profile, but its shadow stays still. This approximates trunk flex and flutter without running a branch-contact simulation on every visible tree.

Leaf sprays carry five to seven large leaves each, gathered in four to six masses per broad crown. What lets go of them drifts round the camera (`game/src/three/airPetals.js`, at most 35).
