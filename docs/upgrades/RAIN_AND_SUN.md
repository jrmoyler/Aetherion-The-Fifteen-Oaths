# Rain and Sun

Two walks extend the continent without replacing its sanctuaries, quest givers or authored art. Zoom the map and select a green or amber dot to center the walk. The label gives map coordinates. Shrine attunement and travel still work as before.

| Walk | Home | Map X, Z | What to look for |
| --- | --- | --- | --- |
| The Empty Approach | Folded Theatre, Oath 13 | 1410, 45 | An abandoned street lined with lattice façades, tiled roofs, torii and hanging lanterns. Rain beads in the cobbles and the trees drop maple leaves. |
| Heliotrope Gardens | Daybreak, Oath 09 | 100, 340 | A planted promenade under raised crossings, with shaded windows and photovoltaic crowns that open toward the sky. |

## Production gameplay

These first-pass screenshots come from the built offline game, using a fresh ninja in each region on Low at 1024 × 576. The test sets a camera direction and starting position, holds sprint and forward until the hero moves more than two metres, then presses the first action. The quest tracker, HUD, local enemies and combat remain active. No quest state or combat outcome is injected.

![A Theatre ninja attacks on the cobblestones](rain-and-sun/maple-live.jpg)

![A Daybreak ninja on the solar promenade](rain-and-sun/sun-live.jpg)

Each hero advanced 2.66 m on the raised path. The rain response registered 0.55 near the village gate and zero in the clear solar district. Neither final run lost its WebGL context. An earlier Chromium process crashed during the solar test while the village was rendering in Cycles. The successful rerun used the completed build with Blender stopped. The exact cause of the earlier crash is unconfirmed.

## Cycles studies

![A lantern-lit walk through the gates after rain](rain-and-sun/maple.jpg)

![Sun blinds and planted terraces line the solar garden walk](rain-and-sun/sun.jpg)

These are offline stills of the Blender models. Cycles uses a 256-sample ceiling with adaptive sampling, six bounces, OIDN, AgX Medium High Contrast and a 2560 × 1440 film gate. The camera is 35 mm for the approach and 24 mm for the architectural wide shot. The scene is set to 60 frames per second with a 0.26 shutter. A static render does not measure playback speed.

## In the game

The default third-person lens uses a 36 mm horizontal gate with a 35 mm focal length in landscape. Portrait caps the vertical angle at the square gate. The boom eases behind the shoulder and pulls in around walls. Existing manual angles remain active. The first stop in the camera slider restores the lens. Reduced motion suppresses pan blur, leaf fall and cloth movement.

The Three.js renderer batches identical Blender parts, resolves path and building collisions from the exported survey and frees them on departure. The horizontal ground is shared with the simulation. The façade and gate collision proxies are client-side. The upper bridges and closed buildings are scenery. Original gameplay, animated residents and roaming enemies continue around the walks. These locations do not add missions, save fields or fast-travel unlocks.

| Effect | Runtime treatment |
| --- | --- |
| Ground | Baked occlusion, roughness and tangent normals. High and Ultra add up to 13 mm of geometric relief either side of the collision surface. |
| Wet stone | Rain darkens the stone, lowers roughness and leaves a drying film. When postprocessing is available on High and Ultra, a 640 × 360 planar view feeds height-masked puddles with a water Fresnel term and animated impact rings. This approximates a wet surface, without ray tracing. |
| Air and canopy | Wind and precipitation follow the existing atmosphere. High and Ultra integrate eight samples of height-dependent mist along each visible ray near the two walks. Low and Medium omit that pass and the reflection target. |
| Actors | The existing rigs and animation graph keep their clips, hit timing and contact shadows. The foot solver follows slopes. Residents have a pinned sash with a constrained 35–60 point mesh, simulated within 22 m. Creature finishes react to wetness and carry dirt around the lower limbs. |

![Three.js rig check with a Folded Theatre warden and construct](rain-and-sun/rigs.jpg)

The four hinged tablets follow [the original Mirror Codex front view](../../assets/production/oath-13/weapons/mirror-codex/front.png). The warden carries them across the upper back. The construct wears them at the sternum. This is a modeled interpretation with working sockets. It is not a full replacement of the cast or a physical garment solver for every outfit.

## Changes across the continent

All fifteen sanctuaries use the same library of scanned surfaces. Compact rock, cobble and plank textures add grain, wear, roughness and small shadows to existing city and terrain atlases after loading. The original pigments remain when the textures are unavailable. Region-specific markets, fluted lanterns, folded standards and different planting arrangements still use the authored street layouts. The standards and planted foliage respond to wind and respect reduced motion.

![A Folded Theatre resident and construct, Daybreak ninja and Folded Theatre sorcerer](rain-and-sun/wardrobe.jpg)

![Three live creature rigs under neutral lighting](rain-and-sun/creatures.jpg)

The local Blender bridge now also bakes 30 packed 512 × 512 surface maps from the painted hero models. Occlusion is based on the bind pose. Roughness and metalness are estimates from the artwork. The 30 maps total 2,432,958 bytes. On phones, only the active hero requests a map. On desktop, nearby visible heroes can share streamed maps. Existing authored material channels take precedence. A missed download retains the original painted texture. Six roles have different sash cuts. Fur, scale and chitin finishes vary by species. These are material and accessory upgrades on the original rigs. Sash motion uses constraints, with no whole-body garment or hair collision simulation.

### Review after the material pass

The first review showed broad repeated triangles in the canopy, solid orange lanterns, oversized cloth motifs and little definition under the overhangs. The new canopy uses five-lobed leaf cutouts with veins, lamps modulate emission across ribs and end caps, and window bays fall into shade below planters. Finer weave and pleats break up the cloth. These are isolated Ultra frames at 832 × 468, with 4× scene multisampling, HDR and no reported WebGL errors.

| The Empty Approach | Heliotrope Gardens |
| --- | --- |
| ![Lantern ribs and foliage](rain-and-sun/maple-ultra.jpg) | ![Shaded solar terraces](rain-and-sun/sun-ultra.jpg) |

### Frame cost and recovery

The HDR scene supplies a single depth texture to fog and ambient occlusion. Colour passes use separate targets. The first bloom level is capped. A stationary puddle can reuse its reflection over four frames. Camera cuts refresh it immediately. Near shadows normally refresh at 30 Hz on High and 60 Hz on desktop Ultra. A rotating camera or teleport invalidates stale projections. Frame timing drives adaptive resolution, which can lower the actual number of scene pixels below the screen resolution.

Apple touch devices default to Low. A saved higher tier retains the preference while capping shadow resolution at 1024 and using a single scene sample. The source reflection image is 512 × 256 on Apple touch devices, reduced from 2048 × 1024. The smaller file preserves linear HDR values. Pausing, page suspension or WebGL context loss releases held input. Suspension also checkpoints the connected offline character. After an interruption, the game waits for a successful draw before returning control. On handheld context restoration or a repeated desktop loss, direct output replaces the postprocessing chain. A recovery button remains available if the renderer cannot draw. Shared worlds continue on the server.

### On-device check

Open the game with the query `?fieldtest=maple` or `?fieldtest=sun`. A throwaway offline Scout runs down the path for 30 seconds and attempts normal casts through the input system. The test does not read or write saved characters or advance onboarding. Tap the running countdown to stop early. Tap the result to return to the title. Five warm-up frames are reported separately. The measured intervals include every subsequent gameplay stall. The p95 value is the frame interval below which 95% of samples fall.

The score requires 30 measured seconds, at least 20 m of travel, two confirmed casts and no interruptions. The 1440p/60 flag also requires every measured scene frame to be at least 2560 × 1440, at least 59.5 FPS overall and a 95th percentile frame interval of at most 18 ms. A narrower display can still check motion, HUD visibility and recovery. An incomplete run supplies diagnostics only. Repeat both routes on physical devices and watch for thermal slowdown, motion artifacts and a blank HUD when switching apps. This test cannot identify OS process termination after the fact.

## Material sources and rebuild

The three CC0 Poly Haven sets are [Cobblestone Floor 08](https://polyhaven.com/a/cobblestone_floor_08), [Weathered Planks](https://polyhaven.com/a/weathered_planks) and [Mossy Rock](https://polyhaven.com/a/mossy_rock). The importer checks the manifest digests of all twelve 4K diffuse, OpenGL normal, ARM and displacement sources. Local masters stay out of Git. The game precaches 1024 px color and normal maps and 512 px ARM and height maps. Ultra requests 4096 px color on non-handheld profiles with compact fallback. There are no 8K downloads.

Use Blender 4.5.3 LTS with Cycles and OpenImageDenoise, Python 3.12 with the MCP Python SDK, and ImageMagick with WebP support. From the repository root, run the commands below. The asset download needs network access. Subsequent builds reuse verified masters.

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

The [hero pipeline](../../tools/blender/heroes/README.md) documents the bake. Use the same Blender installation for the mobile probe.

```sh
python tools/blender/estates/bridge.py heroes
blender -b --factory-startup --python-exit-code 1 -P tools/blender/estates/mobile_light.py
```

With no arguments the bridge starts a local stdio MCP server. The two-argument invocation starts a client, initializes that server and calls the build_estate tool. That tool accepts only the two site names and the three build modes. Game mode writes compressed binary glTF and the matching layout JSON. Serve the .bin files as bytes, with no additional Content-Encoding header for the file's inner gzip stream. Proof and final write PNGs under tools/blender/estates/masters.

## Earlier visual review

The first approach looked flat where the wet roadway met the shaded shop fronts. The revised gate, lantern bounce, broken roof silhouette and lower camera preserve the light down the center of the street. The first solar towers read as uninterrupted bands of teal. Recessed bays, blinds and projecting fins break up the bands, and the terminal tower moved back 3.8 m to clear the route. The first in-game pass revealed that the meadow renderer still planted grass between the stones. The terrain atlas now excludes the surveyed walks and a regression test checks the width and length of each route. Remaining limits include repeated housing modules and angular leaves seen close up. The two walks are more detailed than surrounding legacy terrain. The aim is a consistent art direction while retaining the established characters.

## Automated evidence

Testing uses Node 24, Chromium and Linux WebKit. All runs were automated. No human campaign playthrough or physical iPhone, iPad or gaming GPU run is claimed.

| Suite | Passed | What it covers |
| --- | ---: | --- |
| Root | 300 | Content, terrain, combat and repository regressions |
| Client | 516 | Camera, rendering, actors, streamed world, input, story and UI. Includes seven district checks. |
| Server | 258 | Includes 60 combat-driven campaign runs across 15 oaths, two classes and two choices. Also covers the ending graph, standing, solo encounters, shared-world separation, token resume and persistence. |

The ability registry matched both pinned sources. The production build passed the existing release limits with 3,149,010 bytes of initial JavaScript, 1,175,040 bytes gzipped and 24,394,833 bytes across all emitted JavaScript. Chromium reloaded the title, icons and catalog offline with 156 cached entries. Three mobile HUD layout checks passed. A separate low-tier city render exercised the Tidal Covenant plaza and gate, including 18 material groups. None of these runs certify offline access to an asset that has never been downloaded.

The graphics checks use the production rig code. The browser test poses the codex open, oblique and folded, then loads the shipped resident and construct skeletons, advances their animation graphs and checks the attachments. This checks those two rigs, without claiming a visual audit of every creature.

### Three.js district tests at 2560 × 1440

![The Empty Approach under WebGL lighting and rain reflections](rain-and-sun/maple-three.jpg)

![Heliotrope Gardens under WebGL lighting](rain-and-sun/sun-three.jpg)

These images use the live district loader, High shader path, shadows and postprocessing under controlled lights. They isolate the scenery from the rest of the game. A moving camera and an explicit pixel readback force the GPU commands to finish. Three timed frames follow warm-up for each place.

| District | Group children | WebGL errors | Mean seconds per frame |
| --- | ---: | ---: | ---: |
| The Empty Approach | 41 | 0 | 13.93 |
| Heliotrope Gardens | 23 | 0 | 9.44 |

The software Vulkan renderer (SwiftShader) shared CPU time with browser tests. The High fixture used one scene sample and FXAA for comparison with the original fixture. The smaller Ultra run above used four samples. Test workloads differed between revisions, so the times do not establish a speedup. These measurements are unsuitable for estimating hardware frame rates. Neither run met the 16.67 ms budget for 60 FPS. The production game can lower its internal resolution to target that budget. Low halves nearby leaf density and distant crowns use one quarter of the leaves. Verify performance and thermal stability on physical hardware before treating 1440p at 60 FPS as supported.

### Reproduction

Run from the repository root with installed dependencies and a Playwright Chromium browser. An existing executable can be selected through PLAYWRIGHT_CHROMIUM_EXECUTABLE. Keep high resolution rendering, compilation and browser play tests separate on memory-constrained hosts.

```sh
node tools/generate-mmo-abilities.mjs --check
node --test --test-concurrency=2 tests/*.test.mjs
node --test --test-concurrency=1 $(find game/src game/test game/tests \( -name '*.test.mjs' -o -name '*.test.js' \))
(cd server && node --test --test-concurrency=1 test/*.test.js)
mkdir -p /tmp/walks
SHOTS=/tmp/walks node game/test/mirror.browser.mjs
node game/test/surface-scans.browser.mjs
WIDTH=832 FRAMES=1 TIER=ultra SHOTS=/tmp/walks node game/test/estates.browser.mjs
WIDTH=2560 FRAMES=3 MSAA=1 SHOTS=/tmp/walks node game/test/estates.browser.mjs
npm --prefix game run build
npm --prefix game run test:release
SHOTS=/tmp/walks node game/test/estate-play.browser.mjs
```

### Touch and context recovery

The field-visibility script used the production build with Linux WebKit, an iPhone 15 layout (844 × 390 CSS pixels) and a device scale factor of 0.5. In 44 sampled frames the hero moved 3.30 m. All six action buttons were reachable. Hiding the cast traces in a control draw changed 594 pixels for slot 1 and 49 for slot 0. The browser recovered after a simulated page return and one forced context loss without reported errors. The test checks screenshots of the composited game, including the buttons, in addition to reading WebGL pixels. The test passed a second time with the same iPhone profile. An iPad Pro 11 landscape layout (1194 × 834 CSS pixels at the same scale) advanced 3.30 m in 45 sampled frames. Its two casts changed 1,881 and 26 pixels. All three executions restored once, with no errors. Restoring could take tens of seconds on this software renderer. These short tests on the Frost hero cannot reproduce iOS process termination, measure sustained hardware FPS or certify every ability.

| Touch sprint | After context restoration |
| --- | --- |
| ![WebKit sprint](rain-and-sun/webkit-sprint.png) | ![WebKit restored](rain-and-sun/webkit-resumed.png) |
| ![Tablet sprint](rain-and-sun/ipad-sprint.png) | ![Tablet after restoration](rain-and-sun/ipad-resumed.png) |

```sh
AETHERION_DPR=.5 node game/test/field-visibility.browser.mjs --webkit
AETHERION_DPR=.5 node game/test/field-visibility.browser.mjs --ipad
AETHERION_DPR=.5 node game/test/field-trial.browser.mjs
```
