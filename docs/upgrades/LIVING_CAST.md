# The cast in motion

These are automated WebGL renders of the game's rigs, materials, wardrobe and animation graph. The studio uses its own lights, fog and camera. It does not measure gameplay performance or represent a human playthrough.

| Kiln | Storm | Theatre |
| --- | --- | --- |
| ![Masked scout](rain-and-sun/cast/oath-01-ninja-portrait.jpg) | ![Storm sorcerer](rain-and-sun/cast/oath-03-sorcerer-portrait.jpg) | ![Theatre sorcerer](rain-and-sun/cast/oath-13-sorcerer-portrait.jpg) |

[All 30 playable heads in fixed front light](rain-and-sun/cast/roster.jpg)

The character creator, inspect dialog and world now use the same material and cloth setup. The original head mesh, UVs, skeleton and costume stay in service. Smoothing only matching faces across split normals removes triangular seams. Twenty exposed faces have a registered portrait from the existing reference atlas, with relief, gaze shifts and moving lids. Helmets, obscured faces and unmatched portraits keep the original art. The camera can still reveal painted hair and the boundary between the portrait and the underlying skin at oblique angles.

| Running | Compact mode | Theatre warden | Rime chronicler |
| --- | --- | --- | --- |
| ![Theatre](rain-and-sun/cast/oath-13-sorcerer.jpg) | ![Daybreak](rain-and-sun/cast/oath-09-ninja.jpg) | ![Warden](rain-and-sun/cast/oath-13-ninja.jpg) | ![Chronicler](rain-and-sun/cast/oath-02-sorcerer-portrait.jpg) |

The solver follows the torso, both arms, both legs and loose hems. A maximum of 120 spring nodes follow each nearby animated skeleton, with fixed 60 Hz steps, diagonal shear links, stretch limits, wind drag, inertial lag and eight moving collision capsules. The colour and shadow passes use the same displacement. On detailed tiers, the surface compresses into smaller folds as joints bend. Cloth uses joint weights and available material tags to infer which parts of a single painted mesh can move. It has no per-triangle self-collision. Close contact, weapons and layered armour can still clip.

The local body updates independently of the crowd. Two nearby actors on compact settings, four on standard desktop or eight on Ultra receive the most expensive updates. Remote details suspend outside their distance budget. Reduced motion, teleport and long pauses clear accumulated movement. The shader and simulation leave combat hitboxes and saved state unchanged.

| Rime wolf | Ashback boar | Rime elk |
| --- | --- | --- |
| ![Wolf](rain-and-sun/cast/rime-wolf.jpg) | ![Boar](rain-and-sun/cast/ashback-boar.jpg) | ![Elk](rain-and-sun/cast/rime-elk.jpg) |
| ![Raptor](rain-and-sun/cast/static-raptor.jpg) | ![Drake](rain-and-sun/cast/cinder-drake.jpg) | ![Crab](rain-and-sun/cast/tidepool-crab.jpg) |

Guard hairs, whiskers and feathers share skin weights with their roots. Grooming runs incrementally on approach. Materials share geometry and retain their own fade, rain and animation state. The eye pass targets the existing eye joint, keeping unrelated glow surfaces and boss cues intact.

| Pasture | Highland | Plateau |
| --- | --- | --- |
| ![Sheep](rain-and-sun/cast/sheep.jpg) | ![Moose](rain-and-sun/cast/moose.jpg) | ![Zebra](rain-and-sun/cast/zebra.jpg) |
| ![Cow](rain-and-sun/cast/cow.jpg) | ![Caribou](rain-and-sun/cast/caribou.jpg) | ![Giraffe](rain-and-sun/cast/giraffe.jpg) |
| ![Brown cattle](rain-and-sun/cast/brown.jpg) | ![Impala](rain-and-sun/cast/impala.jpg) | ![Wildebeest](rain-and-sun/cast/wildebeest.jpg) |

The Blender bake starts with nine existing Biome Triad shapes, closes open sections, builds up the jaw, ears, muscle groups and hooves, unifies the hide and transfers the original pigments. The first review exposed large leg muscles, a separated dewlap and overly smooth hide. A second bake corrected the connections, softened the haunches and widened the muzzle. The runtime adds directional fur and species markings. Herd counts, individual colours, gait buffers, culling and routes stay on the existing actors. If the optional sculpt library cannot load, the herd keeps its original detail. Small ambient birds, fish and insects still use their original assets. These are game-resolution meshes and some profiles still show facets.

## Checks

The controlled test redraws the identical pose with only cloth displacement or the close coat suspended. Pixels are counted when the sum of absolute channel changes exceeds 18 at 800 × 900. This catches disconnected shaders. It does not grade photorealism.

| Control | Changed pixels |
| --- | ---: |
| Theatre sorcerer | 20,452 |
| Daybreak ninja, compact | 8,625 |
| Theatre warden | 8,293 |
| Rime wolf | 7,151 |
| Ashback boar, compact | 1,006 |
| Rime elk | 2,593 |
| Static raptor | 9,645 |

The roster pass used local GLB files with image decoding stubbed. It dressed, animated and released 90 resident combinations and 90 creatures and animals across 23 creature rigs. It checked that 47 coats respond to distance and all 15 bosses retain attack lights. The WebGL frames above use decoded textures.

The production build and release size check passed, along with all 533 client tests. In Linux WebKit at half resolution, both touch profiles moved 3.73 world units, showed the basic attack and glacier cast, updated six garment regions and resumed after a forced WebGL context loss. Neither profile logged a graphics error. The phone run had 129 cloth steps and the tablet run had 135. These tests exercise recovery and visibility, leaving native iOS and hardware frame rates unverified.

| Phone profile during movement | Tablet profile after recovery |
| --- | --- |
| ![Winter running](rain-and-sun/cast/webkit-sprint.png) | ![Winter after recovery](rain-and-sun/cast/ipad-resumed.png) |

Run from the repository root after installing dependencies. The first command rebuilds the shipped herd asset using Blender and Python MCP. The others use checked-in assets. Set PLAYWRIGHT_CHROMIUM_EXECUTABLE to a local Chromium installation when needed.

```sh
python tools/blender/estates/bridge.py herds
node game/test/wardrobe-roster.mjs
node --test game/src/three/character/{portrait,garmentDynamics}.test.mjs game/src/three/{herdDetail,wildlife}.test.mjs
SHOTS=/tmp/cast node game/test/living-cast.browser.mjs
npm --prefix game run build
npm --prefix game run test:release
AETHERION_DPR=.5 node game/test/field-visibility.browser.mjs --webkit
AETHERION_DPR=.5 node game/test/field-visibility.browser.mjs --ipad
```
