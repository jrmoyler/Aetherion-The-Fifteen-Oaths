# Character, world and combat art review

These images use the game's Three.js assets and materials. The review stages isolate shapes and poses. Their cameras, lighting, timing and backgrounds differ from a live match. All renders here used software graphics.

## Character and equipment

![Kiln, Bitterglass and Daybreak heroes in the inspection stage](heroes.jpg)

[Three heroes](heroes.jpg) show the Kiln ninja, Bitterglass sorcerer and Daybreak sorcerer from the front, back and at full height. Those three have fitted 3D locks parented to the head bone. The [helmet study](helmets.jpg) shows clearance over the brow. The rig test covers overlapping helmet and mask ownership so a previous item cannot expose hair when removed. The expression changes use the existing twenty portrait maps. Covered mouths stay still.

The [weapon study](forge.jpg) pairs the earlier silhouettes on the left with eight revised examples on the right. New fittings share the surface batch. The [longsword, katana, greatsword and saber](inlay.jpg) use the shipped reflection map to show how the metal reads under directional light. Low settings omit the etched finish. Grip, reach, blade sockets and damage are unchanged.

## Creature motion and effects

![The Geode Titan preparing a strike](geode.jpg)

[Four elites](elites.jpg) and [three bosses](bosses.jpg) show the production rigs on a neutral stage. The [Geode Titan wind-up](geode.jpg) samples one strike at 5%, 50% and 95%. Spines lift with the charge, with movement suppressed under reduced motion. Interruptions clear the held attack pose. The [combat effects study](strikes.jpg) uses simple target forms to separate critical impacts, kills, evasion and healing from character detail.

## Towns

![Chimes, apothecary shelves and transit clock before and after](plaza.jpg)

[Plaza comparison](plaza.jpg) shows the starting assets across the first row, the revised props across the second and the new silhouettes from an angle across the third. The chimes have a suspended striker and windcatcher. The alchemist has three vessel profiles, stoppers, bands and wax seals. The transit clock uses a recessed dial with raised star positions and opposed reliefs. The artwork is an authored interpretation of existing assets. The assets remain static scenery. Across all fifteen plazas, the floor's contact texture now uses its spare alpha channel for oriented shading at the base of the props.

Rebuild the three packed assets from the repository root with Blender 5.3.1 and bundled Python.

```sh
blender -b --factory-startup -P tools/blender/sanctuary/build.py -- --realm 06,08,10
node --test game/src/three/architecture/plaza.test.mjs
```

## Mobile field view

[Expanded portrait controls](shortcuts.jpg) show the UI fixture at 390 × 844. Map stays one tap away. More reveals the gear, journal or online chat, realms and menu shortcuts. The drawer temporarily replaces the portrait minimap to keep the consumables reachable. In landscape it opens beside the map.

The [glacial cast](frost.jpg) and [recovered scene](recovered.jpg) come from an offline Oath 02 session in Playwright WebKit. The cast image isolates the game canvas. The second image includes the HUD. The test sprinted, cast through two touch slots, simulated leaving and returning to the page, then forced a WebGL context loss. It checked another 24 rendered frames after play resumed to catch stale buffer and vertex array errors as ground markers expired. The run recorded one restoration, six moving cloth panels and zero rendering errors. The low graphics setting retained visible spell pixels in both slots.

![The WebKit field scene after recovery](recovered.jpg)

## Production build

![Bitterglass Guild at medium detail in Chromium](desktop.jpg)

The desktop view at 1400 × 860 uses medium graphics. The [portrait view](portrait.jpg) at 390 × 844 uses low graphics with touch enabled. Both start in the Bitterglass Guild with the same offline sorcerer. The desktop image shows the keyboard prompt. The phone view keeps movement hints inside the quest panel.

## Verification and limits

- The full client run passed 868 tests, with no skips. The server passed 494. The root, migration, offline editor, world kernel and Daybreak suites also passed.
- The production build passed its release size checks. The initial install was 5,943,936 bytes across 65 files.
- The HUD check covered seven screen sizes and boss combat. Touch tests covered movement, sprint, simultaneous camera controls, pinch, attack hold, dodge, jump, rotation and menu access.
- These captures sample the roster, equipment and spell catalog. The characters retain their original painted textures. The review did not measure sustained performance, thermal behavior or memory pressure on physical phones or gaming GPUs.
