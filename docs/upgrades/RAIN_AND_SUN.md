# Rain and Sun

Two walks extend the continent without replacing its sanctuaries, quest givers or authored art. Zoom the map and select a green or amber dot to center the walk. The label gives map coordinates. Shrine attunement and travel still work as before.

| Walk | Home | Map X, Z | What to look for |
| --- | --- | --- | --- |
| The Empty Approach | Folded Theatre, Oath 13 | 1410, 45 | An abandoned street lined with lattice façades, tiled roofs, torii and hanging lanterns. Rain beads in the cobbles and the trees drop maple leaves. |
| Heliotrope Gardens | Daybreak, Oath 09 | 100, 340 | A planted promenade under raised crossings, with shaded windows and photovoltaic crowns that open toward the sky. |

## Production gameplay

These screenshots come from the built offline game, using a fresh ninja in each region on Low at 1024 × 576. The test sets a camera direction and starting position, holds sprint and forward until the hero moves more than two metres, then presses the first action. The quest tracker, HUD, local enemies and combat remain active. No quest state or combat outcome is injected.

![A Theatre ninja attacks on the cobblestones](rain-and-sun/maple-live.jpg)

![A Daybreak ninja on the solar promenade](rain-and-sun/sun-live.jpg)

Each hero advanced 2.66 m on the raised path. The rain response registered 0.55 near the village gate and zero in the clear solar district. Neither final run lost its WebGL context. An earlier Chromium process crashed during the solar test while the village was rendering in Cycles. The successful rerun used the completed build with Blender stopped. The exact cause of the earlier crash is unconfirmed.

## Cycles studies

![A lantern-lit walk through the gates after rain](rain-and-sun/maple.jpg)

![Sun blinds and planted terraces line the solar garden walk](rain-and-sun/sun.jpg)

These are offline stills of the Blender models. Cycles uses a 256 sample ceiling with adaptive sampling, six bounces, OIDN, AgX Medium High Contrast and a 2560 × 1440 film gate. The camera is 35 mm for the approach and 24 mm for the architectural wide shot. The scene is set to 60 frames per second with a 0.26 shutter. A static render does not measure playback speed.

## In the game

The default third-person lens uses a 36 mm horizontal gate with a 35 mm focal length in landscape. Portrait caps the vertical angle at the square gate. The boom eases behind the shoulder and pulls in around walls. Existing manual angles remain active. The first stop in the camera slider restores the lens. Reduced motion suppresses pan blur, leaf fall and cloth movement.

The Three.js renderer batches identical Blender parts, resolves path and building collisions from the exported survey and frees them on departure. The horizontal ground is shared with the simulation. The façade and gate collision proxies are client-side. The upper bridges and closed buildings are scenery. Original gameplay, animated residents and roaming enemies continue around the walks. These locations do not add missions, save fields or fast-travel unlocks.

| Effect | Runtime treatment |
| --- | --- |
| Ground | Baked occlusion, roughness and tangent normals. High and Ultra add up to 13 mm of geometric relief either side of the collision surface. |
| Wet stone | Rain darkens the stone, lowers roughness and leaves a drying film. When postprocessing is available on High and Ultra, a 640 × 360 planar view feeds height-masked puddles with a water Fresnel term and animated impact rings. This approximates a wet surface, without ray tracing. |
| Air and canopy | Wind and precipitation follow the existing atmosphere. High and Ultra integrate eight samples of height-dependent mist along each visible ray near the two walks. Low and Medium omit that pass and the reflection target. |
| Actors | The existing rigs and animation graph keep their clips, hit timing and contact shadows. The foot solver follows slopes. Residents have a pinned sash with a constrained 50-point mesh, simulated within 22 m. Creature finishes react to wetness and carry dirt around the lower limbs. |

![Three.js rig check with a Folded Theatre warden and construct](rain-and-sun/rigs.jpg)

The four hinged tablets follow [the original Mirror Codex front view](../../assets/production/oath-13/weapons/mirror-codex/front.png). The warden carries them across the upper back. The construct wears them at the sternum. This is a modeled interpretation with working sockets. It is not a full replacement of the cast or a physical garment solver for every outfit.

## Material sources and rebuild

The three CC0 Poly Haven sets are [Cobblestone Floor 08](https://polyhaven.com/a/cobblestone_floor_08), [Weathered Planks](https://polyhaven.com/a/weathered_planks) and [Mossy Rock](https://polyhaven.com/a/mossy_rock). The importer checks the manifest digests of all twelve 4K diffuse, OpenGL normal, ARM and displacement sources. Local masters stay out of Git. The game precaches 1024 px color and normal maps and 512 px ARM and height maps. Ultra requests 4096 px color on non-handheld profiles with compact fallback. There are no 8K downloads.

Use Blender 4.5.3 LTS with Cycles and OpenImageDenoise, Python 3.12 with the MCP Python SDK, and ImageMagick with WebP support. From the repository root, run the commands below. The first command needs network access. Subsequent builds reuse verified masters.

```sh
python tools/blender/estates/scans.py
export BLENDER=/path/to/blender
for site in maple sun
do
  python tools/blender/estates/bridge.py "$site" game
  python tools/blender/estates/bridge.py "$site" proof
  python tools/blender/estates/bridge.py "$site" final
done
```

With no arguments the bridge starts a local stdio MCP server. The two-argument invocation starts a client, initializes that server and calls its single build_estate tool. The tool accepts only the two site names and the three build modes. Game mode writes compressed binary glTF and the matching layout JSON. Serve the .bin files as bytes, with no additional Content-Encoding header for the file's inner gzip stream. Proof and final write PNGs under tools/blender/estates/masters.

## Visual review

The first approach looked flat where the wet roadway met the shaded shop fronts. The revised gate, lantern bounce, broken roof silhouette and lower camera preserve the light down the center of the street. The first solar towers read as uninterrupted bands of teal. Recessed bays, blinds and projecting fins break up the bands, and the terminal tower moved back 3.8 m to clear the route. The first in-game pass revealed that the meadow renderer still planted grass between the stones. The terrain atlas now excludes the surveyed walks and a regression test checks the width and length of each route. Remaining limits include repeated housing modules and angular leaves seen close up. The two walks are more detailed than surrounding legacy terrain. The aim is a consistent art direction while retaining the established characters.

## Automated evidence

Testing uses Node 24 and local Chromium. All runs were automated. No human campaign playthrough or physical iPhone, iPad or gaming GPU run is claimed.

| Suite | Passed | What it covers |
| --- | ---: | --- |
| Root | 300 | Content, terrain, combat and repository regressions |
| Client | 490 | Camera, rendering, actors, streamed world, input, story and UI. Includes seven district checks. |
| Server | 258 | Includes 60 combat-driven campaign runs across 15 oaths, two classes and two choices. Also covers the ending graph, standing, solo encounters, shared-world separation, token resume and persistence. |

The ability registry matched both pinned sources. A separate browser test poses the codex open, oblique and folded, then loads the shipped resident and construct skeletons, advances their animation graphs and checks the attachments. This checks those two rigs, without claiming a visual audit of every creature.

### Three.js district tests at 2560 × 1440

![The Empty Approach under WebGL lighting and rain reflections](rain-and-sun/maple-three.jpg)

![Heliotrope Gardens under WebGL lighting](rain-and-sun/sun-three.jpg)

These images use the live district loader, High shader path, shadows and postprocessing under controlled lights. They isolate the scenery from the rest of the game. A moving camera and an explicit pixel readback force the GPU commands to finish. Three timed frames follow warm-up for each place.

| District | Group children | WebGL errors | Mean seconds per frame |
| --- | ---: | ---: | ---: |
| The Empty Approach | 41 | 0 | 31.20 |
| Heliotrope Gardens | 23 | 0 | 21.80 |

The software Vulkan renderer (SwiftShader) shared CPU time with Cycles and tests. These measurements are unsuitable for estimating hardware frame rates. Neither run met the 16.67 ms budget for 60 FPS. The production game can lower its internal resolution to target that budget. Low halves nearby leaf density and distant crowns use one quarter of the leaves. Verify performance and thermal stability on physical hardware before treating 1440p at 60 FPS as supported.

### Reproduction

Run from the repository root with installed dependencies and a Playwright Chromium browser. An existing executable can be selected through PLAYWRIGHT_CHROMIUM_EXECUTABLE. Keep high resolution rendering, compilation and browser play tests separate on memory-constrained hosts.

```sh
node tools/generate-mmo-abilities.mjs --check
node --test --test-concurrency=2 tests/*.test.mjs
node --test --test-concurrency=1 $(find game/src game/test game/tests \( -name '*.test.mjs' -o -name '*.test.js' \))
(cd server && node --test --test-concurrency=1 test/*.test.js)
mkdir -p /tmp/walks
SHOTS=/tmp/walks node game/test/mirror.browser.mjs
WIDTH=2560 FRAMES=3 SHOTS=/tmp/walks node game/test/estates.browser.mjs
npm --prefix game run build
npm --prefix game run test:release
SHOTS=/tmp/walks node game/test/estate-play.browser.mjs
```

### Touch and context recovery

The existing field-visibility script ran against the final production build with Linux WebKit, an iPhone 15 layout (844 × 390 CSS pixels) and a device scale factor of 0.5. The test moved 3.73 m by touch, checked all six action buttons and confirmed visible changes for the two casts in slots 1 and 0. It sampled 43 frames, paused on forced context loss and restored once with no reported errors. This short test on the Frost hero does not reproduce OS memory pressure, measure sustained FPS or certify every ability.

| Touch sprint | After context restoration |
| --- | --- |
| ![WebKit sprint](rain-and-sun/webkit-sprint.png) | ![WebKit restored](rain-and-sun/webkit-resumed.png) |

```sh
AETHERION_DPR=.5 node game/test/field-visibility.browser.mjs --webkit
```
