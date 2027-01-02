# MEMORY — Aetherion: The Fifteen Oaths

Project memory for anyone (human or agent) continuing this work. It records what exists, why it is shaped this way, how it was built, and what is still weak. Read this before changing anything under `game/`, `server/`, `shared/` or `tools/blender/`. The sections run oldest to newest: where an early section and a late one disagree, the late one is the present state. This top part was rewritten on 25 Dec 2026.

## What this is
A browser action RPG of the Aetherion canon, played alone or in a small shared world of one to eight: one continent, fifteen Oath realms, two disciplines (Ninja / Sorcerer) per Oath, 279 castables (the Ability Matrix), an authoritative server, and an offline mode that runs the same simulation in a browser worker. Story mode is offline and pauses when a window is open; Host and Join need the server in `server/`. It runs on desktop (keyboard and mouse, or a controller), on phones and tablets (touch), and installs as a PWA. Engine: **Three.js** (`game/src/three/`, `game/src/actors/controller.js`); the Babylon.js client it replaced still sits, unused, in `game/src/{world,render,vfx,architecture,materials}` and most of `game/src/actors/` - do not edit or import it. Motion/UI timing: **anime.js**; assets: **Blender (bpy) scripts**. No downloaded art: meshes, textures, sounds and icons are produced by code, **except the 30 playable heroes**, whose meshes and textures were generated from their turnaround sheets with AI image-to-3D models (see *Finished heroes*).

What a player does, in order: Begin Story, choose an Oath and a discipline, fight the opening incident, follow the campaign into the saga (253 quests, kept choices, three endings), seal Fracture Rifts for gear and Weave Shards, spend shards in Oath Mastery, learn other clans' techniques under the Covenant, gather, cook, craft and camp, answer world events (surges, meteor showers, Heralds), and chase personal bests in Records. Every window is reachable from the Menu (`Esc`, pad Start, the touch Menu button); every key can be rebound in Settings. `docs/upgrades/CONNECT_AND_PLAY.md` is the audit of what connects to what and the record of the pass that fixed it.

## Run it
```
npm run mmo:install         # game + server deps
npm run mmo:dev             # Vite client on :5173 (proxies /ws to :8787)
npm run mmo:server          # authoritative server on :8787, serves game/dist
npm run mmo:start           # build client, then serve everything on :8787
npm run mmo:test            # simulation + server tests (278)
npm test                    # repository tests (304)
npm --prefix game run test:release   # after a build: bundle budgets (the title must stay under 3.2 MB)
```
URL params: `?oath=oath-04&cls=ninja&name=X` (skip character creation), `?offline=1`, `?server=wss://host/ws`, `?q=low|medium|high|ultra`, `?spawn=x,z` (offline only), `?time=18.5`. `?cinematic=0&nointro=1` skip the opening camera, `?dev=1` (or F3 in game) shows the frame-time overlay.
Client unit tests: `node --test $(find game/src/ui game/test game/tests -name '*.test.*')` (130). Browser walks: `game/test/*.browser.mjs`, `game/qa/connect-flows.browser.mjs` (need a build; set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` if Playwright's own browser is missing).
Deploy: `vercel.json` builds the static client (offline realm); run `server/` anywhere Node 22 runs (`server/Dockerfile`, `server/README.md`) for real multiplayer. **Vercel root-directory trap:** the Vercel project (created for the Daybreak/ability-matrix sandbox) has its dashboard *Root Directory* set to `runtime/ability-matrix`, so Vercel runs the install/build commands from the repo-root `vercel.json` inside that folder and serves `outputDirectory` relative to it. Every deployment up to PR #9 errored because `npm ci --prefix game` looked for `runtime/ability-matrix/game/package-lock.json` (`missing_lock_file`). `vercel.json` therefore walks up to the directory holding `game/package.json` and calls `tools/vercel-build.sh`, which builds `game/` and mirrors `game/dist` into `<root directory>/dist`; it works unchanged whether the Root Directory is `.`, `game` or `runtime/ability-matrix`. If the Root Directory is not `.`/`game`, "Include source files outside of the Root Directory" must be on in the dashboard or `game/` is not on disk at build time. Hashed bundles under `/assets/*.js|css` are served immutable; GLB/JSON assets stay `must-revalidate` for the service worker.

## Map of the code
| Path | Owner role | What |
|---|---|---|
| `shared/oaths.js` | integrator | 15 Oaths: names, elements, palettes, materials, architecture motifs, region centres (laid out to satisfy every WORLD_GRAPH adjacency), classes, XP curve |
| `shared/abilities.generated.js` | generated | `node tools/generate-mmo-abilities.mjs` from `CASTABLE_REGISTRY.json` → per-Oath ability catalog + Ninja/Sorcerer kits. Never hand-edit; CI checks it is in sync |
| `shared/terrain.js` | world-nature | deterministic heightfield used by client AND server (plazas flat at `SANCTUARY_HEIGHT`, roads ≤22°, coastline, lava, marsh) |
| `shared/creatures.js` | integrator | 12 archetypes, 60 region mobs/bosses, role stats, NPC roles |
| `shared/sanctuary-layout.js` | generated | measured shrine/spawn/NPC spots from the architecture module, consumed by the sim |
| `shared/protocol.js` | integrator + server | wire protocol (read its header: deltas, batching, events) |
| `shared/sim/` | server | authoritative simulation (combat for every shape, element reactions/statuses, mob AI with telegraphs and boss phases, quests, shrines, loot, chat, world events, AI adventurers). Pure JS — runs in Node and in a Web Worker |
| `server/` | server | HTTP static + `/ws`, validation, rate limits, token resume, JSON persistence, `/health` `/stats`, load test |
| `game/src/main.js`, `game/src/core/` | integrator | boot order, frame loop, input, 2.5D collision, quality tiers |
| `game/src/render/` | world-nature | physical sky + moon/stars/clouds, IBL from sky, cascaded shadows, ACES post stack, height fog/aerial perspective, 15 region grades, weather |
| `game/src/world/` | world-nature | worker-built streamed terrain with 18 procedural ground textures, ocean, lava, marsh, 13 vegetation/rock species, grass, horizon mountains |
| `game/src/architecture/`, `game/src/materials/` | architecture | the 15 sanctuary cities (from the reference ENVIRONMENT panels), procedural PBR library baked in workers + IndexedDB cache, ~5.7k colliders, LOD rings |
| `game/src/actors/` | actors | GLB loading + tinting, procedural fallback bodies, controller, orbit camera, animation blending, interpolation, nameplates, weapons |
| `game/src/vfx/`, `game/src/combat/` | combat-vfx | phase-scheduled effect composer; a distinct recipe for each of the 100 castables (`vfx/recipes/<element>.js`); targeting, cast flow, hit feedback |
| `game/src/ui/`, `game/src/audio/` | ui | title, Oath dossier character creation, HUD, minimap, world map + fast travel, inventory, settings, chat, NPC dialogue, touch controls, PWA install; procedural WebAudio |
| `tools/blender/characters/` | character-forge | `forge.py` + `cf/heroes/h01..h15.py` → 30 rigged heroes (`game/public/assets/characters/`) |
| `tools/blender/creatures/` | creature-forge | `forge.py` → 12 archetypes + 11 Oath variants (`game/public/assets/creatures/`); needs `scikit-image` in the Blender venv |
| `tools/qa/` | integrator | headless screenshot / perf probe / scripted play-through scripts |

`game/CONTRACTS.md` is the module contract; every module exposes `async init(ctx)` and must never throw from init.

## How it was built (the swarm)
One integrator wrote the shared contracts and scaffold, then eight agents worked in parallel, each owning one directory: world-nature, architecture, actors, combat-vfx, ui, server, character-forge, creature-forge. Each agent iterated against the reference sheets using headless Chromium (SwiftShader WebGL) or Blender Cycles review renders, comparing its output side by side with `assets/references/reference-*/original.png`. The integrator then merged the layouts (sim NPC spots ← architecture), verified the full app online and offline, profiled draw calls and added CI/deploy.

Reference map: 000–030 ability VFX sheets (water, lightning, frost, fire); 031–061 armor/weapon construction; 062–091 Ninja/Sorcerer turnarounds; 092–098 silhouette lineups; 099–113 per-Oath overview sheets (characters, items, assets, ENVIRONMENT panel). The old `assets/production/reviews/roster-r08` GLBs were rejected as toylike and are not used.

## Verified (and how)
- Server/sim: 21 tests pass (`npm run mmo:test`). Load test, 300 WS clients + 1,215 mobs: sim p50 3.9–4.8 ms; p99 11.4 ms on a quiet machine, 16.5 ms over 60 s, worse under CPU contention; ~11–13 KiB/s per client.
- Full client online: join → HUD → movement → casting → cooldowns; offline: worker sim, mobs aggro, kill the player, respawn at the shrine.
- ~250 real GL draw calls per frame on `high` incl. shadows and post (counted by wrapping `gl.draw*`; Babylon's `_drawCalls.current` is cumulative and misleading).
- All 53 GLBs re-import-validated (bones, clips, budgets) in Blender; sample heroes and the hound play in Babylon.
- Production build passes; PWA manifest, icons and service worker are emitted.

## Not verified / known weak spots (be honest about these)
- **Real-GPU frame rate was never measured** — every number here comes from CPU SwiftShader (0.3–3 fps). Profile on real desktop + phone hardware first.
- Fidelity vs. the reference art: compositions, palettes and silhouettes match; surface detail does not. Faces are simple, houses repetitive, metals flat, trees painterly cards, no waterfalls/ice cliffs. Walkable-surface collider audit (`tools/qa/collision-audit.mjs`) reports 0 m² uncovered across all 15 sanctuaries.
- Creature anims: all 23 creature GLBs pass a deformation gate (`tools/blender/creatures/deform_gate.py`: chest/shoulder volume loss < 15%, zero inverted triangles) on every clip. Joint limits shorten gait reach slightly in extreme frames; crease vertices are slid after the texture bake (≤ 1.5% of height).
- Procedural audio is wired and starts on the first gesture, but nobody has listened to it critically.
- Social: parties, duels, opt-in PvP flag, war zones and atomic trading are server-authoritative (`shared/sim/social.js`, 35 server tests). Gamepad: full action map + menu navigation (`game/src/core/input.js`, `game/src/ui/gamepad.js`), verified with a stubbed pad only. Projectiles fly: see *Travelling bolts* below.
- Root tests (`npm test`) fail on missing packages unless the ability-matrix runtime dependencies are installed; see the last section.

## Depth precision and z-fighting (read before touching cameras or flat overlays)
- Gameplay cameras use `NEAR_PLANE = 0.3` m (`actors/camera.js`, enforced again in `render.attachCamera`) against the 12 km far plane the horizon ring needs. A 24-bit depth buffer resolves roughly z²/(near·2²⁴) m, so 0.3 m keeps ~2 cm at 250 m; the old 0.08–0.1 m lost the 2.5–6 cm overlay gaps from ~200 m out. When the camera is pulled closer than `BODY_FADE_DIST` (walls, corners) the player body fades instead of cutting the near plane (`orbit.bodyFade`).
- Thin flat geometry that lies on another surface must use `overlayOf(matId)` from `architecture/kit.js` (inlays and emblems on the paving, the 82 m plaza paving over the flat terrain plateau, glow discs on pillar tops, pool rims). It is the same PBR recipe with a negative polygon offset (`materials.getMaterial` `zOffset`/`zOffsetUnits`), so it wins the depth test at every distance. Do not fix a new overlay by raising it a few centimetres; that only moves the distance at which it starts to flicker.
- VFX decals (`vfx/shaders.js`) and nameplates already carry their own `zOffset`.
- Live Three.js client: a negative offset on a *broad* floor makes that floor swallow whatever lies above it from far off (factor counts pixels of slope). So the lowest layer is pushed back instead: terrain +1.5/12, city ground paving behind the plaza, border between them, plaza at 0, only small inlays and rings negative. `game/test/quality-presence.test.mjs` holds the order.
- `node game/qa/depth-fight.mjs OUT oath-XX` (env `Q`, `PNG=1`, `VIEWS`) measures it: pixels whose owner changes with the near plane ("fighting") and pixels where an offset puts the wrong layer on top ("wrong"), after proving itself on a control pair.

## Render tiers (core/quality.js)
Tiers now declare `msaa` (4× hardware MSAA on the scene target for high/ultra; FXAA only where MSAA is 1), `shadowFilter` (PCF kernel), `softShadows` (PCSS contact hardening, ultra only) and `anisotropy` (16 on high/ultra, clamped to the GPU cap). Auto-detect probes `WEBGL_debug_renderer_info`: discrete GPUs get high, integrated get medium, software renderers get low; ultra is opt-in from Settings. `?q=` and the saved setting still override everything.
- `core/fieldStats.js` owns the pixel budgets, the legible floor and the two ratios: the *field* the scene is drawn at and the *canvas* it is shown on. When the canvas is larger, `three/upscale.js` (edge-adaptive upscale plus contrast-aware sharpening) is the last pass. `postprocessing.field` is the scene size; do not read the canvas for it.
- Trees and boulders are planted alike on every tier (`world.js`); tiers only change how far away a full tree becomes a card. Grass, ground cover and outcrop detail do thin out.
- `three/actorVisibility.js` decides who is drawn: everybody within 60 m on every tier; the per-tier count limits only figures beyond that, and changes fade.
- After a lost graphics context `main.js` emits `render:restored`; anything baked into a render target once (sky, clouds, tree cards, environment) must listen and bake again.

## Conventions worth keeping
- Shared code is pure and deterministic; anything the server needs lives in `shared/`.
- Regenerate, don't hand-edit: abilities catalog, sanctuary layout, icons, forge outputs.
- Every visual system reads `ctx.quality` and must degrade to `low` for phones.
- Anything flat on top of another surface goes through `overlayOf()`; cameras never go under `NEAR_PLANE`.
- Compare against the reference sheets before calling visual work done.

## Character groom, city reconstruction, rendered VFX audit (PR #14)
- Hero heads are procedural at runtime (`game/src/three/character/`): the GLB head is culled and replaced by a sculpted head, eyes, strand-card hair, beards and per-Oath face gear fitted to the head bone; garment atlases get physical cloth/metal shading. Profiles come from sheets 099–113 (099 = Oath 14 … 113 = Oath 01). Inspect at `/inspect.html?id=oath-13-ninja&view=face`. See `docs/qa/character-groom/`.
- City surfaces are metre-scaled procedural textures (`architecture/surfaces.js`) plus instanced dressing; `tools/qa/city-reconstruction.mjs` renders reference-vs-city sheets (`docs/qa/city-reconstruction/`).
- Headless WebGL works in cloud containers via the preinstalled Chromium + SwiftShader (`--use-angle=swiftshader --enable-unsafe-swiftshader`). `tools/qa/effects-render-audit.mjs` renders all 150 abilities (`docs/qa/effects-render/`). VFX tests need a gitignored symlink `runtime/ability-matrix/node_modules/three -> game/node_modules/three`.
- The Preetham sky is clamped under the bloom threshold (`atmosphere.js`); without it bloom veils every frame. Bloom input is capped at 2.4 (`postprocessing.js`) so source VFX cores don't white out the frame.

## Ability Matrix 279, Biome Triad ground, Arsenal Forge gear (10 Nov 2026)
Read `docs/upgrades/MATRIX_BIOME_ARSENAL.md` first. Short version: the shipped client is Three.js (the Babylon notes above are history). 279 castables; `element` is the Oath's force for the simulation, `school` is the Ability Matrix element. `shared/biome-surface/` is a byte-identical Biome Triad copy: change it upstream. `game/public/assets/arsenal/` and `shared/arsenal.generated.js` come from `tools/import-arsenal.mjs`. The paused offline world answers `loadout`, `equip` and `unequip` only. Painted icon cells are frozen in `game/src/ui/painted-tiles.js`.

## Massive upgrade: rifts, mastery, juice, moods, adaptive audio (30 Nov 2026)
- **Loop:** `shared/sim/rifts.js` opens Fracture Rifts near players (first one ~6 s after the opening fight, then every 90–150 s in the wilds): 3 waves + Rift Warden, 150 s limit, rewards XP/gold/rarity gear/Weave Shards. `shared/sim/mastery.js`: 8 permanent perks in 3 tiers, bought with `{t:'mastery',op:'buy',perk}`, applied in `items.computeStats`, `castFor` and `kill`. Old saves load with an empty tree. Events: `riftOpen/Start/Wave/Progress/Clear/Fail/Close`, `mastery` (see `shared/protocol.js`). Client: `game/src/ui/rifts.js` (tracker, result card, Mastery panel on `K`), `game/src/three/rift-visual.js`. Offline QA: chat `/rift`.
- **Combat juice:** `game/src/combat/juice*.js`, `game/src/three/juice-*.js`: hit-stop (animation only, never the sim), scaled camera kick, element sparks, sink/dissolve deaths, combo counter. Emits `juice:hit`, `juice:kill`, `juice:combo`, `juice:hitstop`.
- **HUD:** `game/src/ui/hud-feedback.js` + `hud-juice.css`: damage-trail bars, XP ticks, level-up card, rarity loot stack, cooldown ready flash, rift markers on the minimap, livelier loading screen.
- **Look:** `REALM_MOOD` in `three/cinematic-profile.js` gives each Oath its own grade, sky, fog, sun tint and solar arc; the grade runs after OutputPass on every tier. The `instanceMatrix` shader error came from an unguarded `plantMat` patch, now fixed through `SHADER_FIXES` in `tools/extract-biome-landmarks.mjs`.
- **Audio:** `game/src/audio/adaptive.js` drives explore/combat/rift/silent music per Oath, voice limiting and a limiter chain. Levels were measured offline (peak ≤ −3 dBFS); nobody has listened yet.
- **Not verified:** real-GPU frame rate, a full rift clear in the browser (SwiftShader runs at ~0.3 fps, so rifts expire before a scripted walk reaches them; the full lifecycle is covered by `server/test/rifts.test.js`), phone landscape layout of the loot stack, night/twilight moods for most realms.

## Character re-rig, animation graph, materials and action FX (30 Nov 2026)
- **Re-rig (Blender 5.2.5):** `blender -b --factory-startup --python tools/blender/characters/rerig.py -- all`, then `node tools/characters/anim-forge.mjs all --check`. It starts from `SOURCE_REV` (6e5a258, which includes the 7e574a9 sorcerer reconstructions) so re-runs never stack. Heroes now have 41 joints: the original 23 keep index/rest/inverse bind, plus `upperarm_twist`, `forearm_twist`, `thigh_twist` (.L/.R) and `thumb`/`fingers` .01–.03 (mitten hands, grouped finger chain). GLTFLoader strips the dots (`forearm_twistL`). 31 clips: the old 23 re-authored with leg IK (no foot sliding) plus `attack_4`, `heavy_slam`, `dash_strike`, `cast_projectile`, `cast_buff`, `hit_heavy`, `stagger`, `victory`. Weights are mapped back to glTF vertices by position, because Blender merges duplicates. Blender is not in the base image: install it from download.blender.org before re-running.
- **Runtime animation:** `three/anim-*.js` holds the layered graph (upper-body action over the locomotion blend space, foot-phase sync, lean, look-at, leg IK on terrain, springs, directed flinch), the ability→move mapping and the combo chain. Bones are found by name, so it works on 23- and 41-joint rigs. Sheet costumes get twist weights (`sheets/kernel.js` `distributeTwist`), and costume digits follow the native finger chain.
- **Materials:** `three/char-material-*.js` defines material classes (cloth/leather/metal/lacquer/ceramic/skin…), a procedural detail tile, edge wear, baked costume AO, a realm-aware rim and pulsing inlays, gated per tier.
- **Action FX:** `three/fx-*.js` adds per-school layered impacts and ground marks, charge glyphs, projectile ribbons, status shells, weapon ribbon trails and high-tier distortion. Every core is clamped to 2.0, under the 2.4 bloom cap.
- **Not verified:** real-GPU frame rate; weapon trails following the real `socket.hand.R` in play; daylight trim sparkle (too small at 6 m); robes still collapse in deep squats (they need cloth bones).

## Travelling bolts (12 Dec 2026)
- `projectile` abilities and ranged mob attacks are no longer timed hits. `launchBolt` in `shared/sim/combat.js` puts a bolt in `S.delayed` (`kind: 'bolt'`). `processDelayed` advances it every tick in 50 ms substeps and sweeps the segment it travelled against hostile bodies (bolt radius + body radius + `BOLT_GRACE` 0.25 m). The first body touched takes the hit.
- Player shots locked on a target steer toward it at `BOLT_TURN.player` (4.5 rad/s), pass through other hostiles, and fly at most 6 m past the lock distance. If the lock dies, the bolt flies straight on and strikes what lies ahead. Free-aimed shots fly their full range and hit the first hostile on the line.
- Mob bolts steer at `BOLT_TURN.mob` (1.1 rad/s), so a sidestep or dash dodges them, and a party member in the path blocks them. A dodged bolt opens the same 1.6 s counter window as a dodged claw (`opening` event, "Counter now"). They are still dropped if the mob dies or leashes.
- No protocol change: the client draws the bolt from the `cast` event as before, so a dodged bolt may still show its client-side impact effect. Tests: `server/test/combat-impact.test.js`. The scripted campaign runner now steps out of telegraphed ground strikes (`evade()` in `server/test/campaign-playthrough.test.js`). Before that change it survived world meteors only by luck of timing.

## Open world rebuild: trees, water, rock, sky (22 Dec 2026)
- **Trees** (`three/flora/`): every species is grown by code (`tree-forms.js`: crown lobes, limbs, leaf sprays), textured by `leaf-atlas.js` and `bark.js`, and drawn by `forest.js` in three steps: full tree, sparse tree, and a card photographed from the tree itself. The card's clear colour is black multiplied by alpha, so the shader divides coverage out; skip that and far trees get dark outlines.
- **Water** (`three/ground/water.js`): one shader for sea and marsh pool. It mirrors the scene, reads the seabed from the ground atlas for depth colour and foam, and goes quiet where land surrounds it (`lee`). The sun's glitter is hidden where the mirror shows cliff.
- **Rock:** the heightfield cannot make a cliff (25 m of height in a few vertices). `ground/outcrops.js` stands sculpted buttresses wherever the ground is steeper than `SHEER`; they are scenery with no collision, never break through a road, and drop their buried faces. `architecture/crag.js` shapes the city crags, which have a solid ring at the foot except beside roads and creature camps (`rockMass` in `motifs.js`).
- **Sky:** `cloud-panorama.js` marches the clouds into a panorama, one slice a frame, and frays the edges at lookup.
- **Looking at it:** `cd game && node qa/world-stage.mjs OUT SPEC.json` renders any realm, hour, weather and tier without the game loop. For a film use `frames` with `move`; separate shots each re-settle the world for 12 s and are not consecutive frames. Do not edit source while it or a play test runs: Vite reloads the page.
- **Not verified:** frame rate on a real GPU.

## Characters, motion, spells and UI rebuild (22 Dec 2026)
- **Heads and hands** (`three/character/head.js`, `sheets/hair.js`, `hands.js`, `digits.js`): sculpted ears and jaw, eyes with corneal depth, hair in strand-shaded locks. The approach was studied in Humanoit, charbaby and Mesh2Hair; notices and what was used are in `game/public/licenses/character-tools.txt`.
- **Costumes** (`sheets/recipes/oath-NN-*.js` over `sheets/builders*.js`): compare any change with its turnaround sheet (`assets/references/reference-062..091`) in `inspect.html?id=…&view=…`. A hero must stay under 40,000 triangles and 2.1 m; several sit within 400 triangles of the limit.
- **Performed motion:** Motion Lab takes and Handcraft hands are baked in Blender 5.3.1 (`tools/blender/motion/`) into `motion-bank.generated.js` and `sheets/hand-bank.generated.js`. `motion-moves.js` fits them to each hero under the existing clip names, so combat timing is unchanged. The banks load with the first hero (`performances.js`), because they do not compress and would break the title-size budget. Tests that need them call `await loadPerformances()`.
- **Spells:** imported packs stay as imported. `atelier-staging.js` and `flagship-staging.js` retune them from the game side, so each spell's own sculpture leads the shared glow and rings.
- **People of the cities** (`three/townsfolk/`, `three/citizens.js`): 42 public-domain figures, rigged by `tools/characters/folk` into `assets/characters/folk/<id>.glb` (quest givers) and `<id>-far.glb` (passers-by). `townsfolk/cast.js` says who lives in which city. They must never share a body, face or costume with a hero.
- **Townsfolk heads and hands:** `folk/faces.mjs` gives each head its own share of the texture; `folk/gestures.mjs` makes the hand clips per body and stores how far each sleeve lets its arm go (`reach`), which `person.js` obeys. Never copy a hero's clip onto them: figures sculpted with their hands in their lap throw the arms over the head. `townsfolk/hands.test.mjs` guards wrists and elbows.
- **UI:** below 980 px wide or 560 px high the character window scrolls as one page. Columns with their own scroll collapse to strips in an auto-row grid.
- **Finished heroes (Dec 2026):** all 30 `characters/oath-NN-*.glb` are complete meshes made from `assets/references/reference-062..091` with image-to-3D models (Meshy 7.5, TRELLIS, Rodin 2.5 on Krea), then rigged to the game's own skeleton and given the game's own clips, retargeted, with cloth motion baked into extra bones. They are tagged `authored-v1` plus `hands: 'empty'`, so face, hair and sheet costume are not built in code for them, and `arsenal.js` puts the equipped weapon in the right hand (`GRIP`) instead of on the back. About 33,000 to 34,700 triangles each. `docs/heroes/` shows each one beside its sheet. The forge, re-rig, refine and tailoring tools below apply to the *old* bodies: do not run them over these files.
- **Old townsfolk bodies** (`characters/residents/`) were deleted on 26 Dec 2026. The sheet recipes remain because field armour is cut from them.
- **Finished heroes, known limits:** the hand has a thumb and one block of fingers (the code-built costumes had 30 finger joints); knees can show through the robe in the `cast_aoe` crouch on 06, 10, 14 and 15-sorcerer; long robes stretch in deep poses; 10-ninja is 2.15 m tall and slides a foot in `heavy_slam`.
- **Robes:** hems hang from the hips (`sheets/clearance.js`), never from foot or toe bones.
- **Captures:** `game/qa/README.md` explains the showcase stills, film and before/after sheets. Do not edit `game/src` while a capture runs: hot reload breaks the shot.
- **Not verified:** frame rate on a real GPU, real phones.

## Open-world systems, long story, small shared worlds (25 Dec 2026)
- **What it is now:** an open-world co-op story for one to eight, not an MMO. `npm run mmo:*` script names stay for the build and deploy settings that call them.
- **Systems** plug into the sim through `shared/sim/systems.js`: `covenant` (loyalty, rank, suspicion, standing, accords, foreign techniques), `wilds` (nodes, hunting, crafting), `camp` (camps, foundries, rest), `saga` (the long story). Contract, views and messages: `docs/upgrades/OPEN_WORLD.md`. A save without them loads and gains their defaults.
- **Client:** `three/openworld.js` draws world objects (`k:'o'`), `ui/openworldView.js` turns the player view into what screens show, `ui/openworld/` holds the screens. The full screens and the saga index are fetched after the title; `game/test/release-size.mjs` guards that.
- **Shared worlds:** `server/lib/worlds.js` (codes, sleep and wake, `WORLD_PLAYERS`, `MAX_WORLDS`, `MAX_SAVED_WORLDS`, `TRUST_PROXY`). The static site plays alone; hosting needs the Node server. Friends need the same Oath to share the opening campaign's chapters. Rifts and dropped loot reset when a world wakes.
- **Painted UI:** `ui/painted-icons.js` (`worldTileHTML` for materials, tools and stations; one icon sheet per Oath, loaded when needed). `game/qa/art-density.mjs` lists every picture drawn larger than its pixels: the title painting and the journal's realm banner still are, and need larger paintings.
- **Bloom is for spells:** its threshold is 1.9. Surfaces must stay below it; white hair is rolled off in `sheets/material.js`.
- **Depth audit, high tier, all 15 sanctuaries:** clean but for slivers of a few dozen pixels. `west` in 01 and 13 and `lane` in 15 report a line where the audit's own camera stands inside a roof or post; raise the eye and it is gone.
- **Local tests** in `tests/` need `npm ci` in `runtime/ability-matrix` and in `runtime/ability-matrix/packs/sandbox`; with them all of `npm test` passes.
- **Not verified:** frame rate on a real GPU, real phones, a person playing the whole story, many shared worlds at once.

## Tied together (27 Dec 2026)
- Thirty hero rules, real danger, fights on the road, saves that recover, readable effects and a 6 MB first visit: `docs/upgrades/TIED_TOGETHER.md` has the table, the rules worth keeping and the known limits. It wins over earlier sections on hero kits, ultimates, saves, precaching and difficulty.
- **Looking at it:** Playwright drives a `vite preview` of `game/dist`; the software renderer runs below one frame a second, so browser tests need long limits and a quiet machine. `story-first-play` also needs the game server on port 8787.
- **Not verified:** frame rate on a real GPU, sound, real phones and controllers, balance with real players.

## Smoothness and old machines (28 Dec 2026)
- **No frame waits for a shader:** `three/warm.js` prepares programs ahead; its gate (`ctx.render.gate`) leaves something new out for the few frames its program takes, and gives materials made alike the program that is there. A warning on the ground must never be late: `warningSamples()` is prepared at load. A test that draws frames by hand must call `gate.flush()` between them.
- **Three draws see-through two-sided surfaces twice** and turns `material.side` round in between, so never use `side` to recognise them.
- **Lost graphics context:** everything the gate knows goes with it (`gate.reset()`); it opens again in `finishResume`.
- **Cities are built in a worker** (`architecture/cityWorker.js`, on the main thread if that fails) and appear over several updates.
- **Relief order:** resolution, then shafts and blur, then `strained` (below the usual resolution floor, without ambient occlusion, bloom and glass blur). Software rendering starts strained. A graphics card nobody can name gets medium.
- **Browsers:** WebGL 2 is required. `core/graphicsSupport.js` says what is wrong and what helps; the plain script in `index.html` speaks where modules do not run. No regex lookbehind: Safari before 16.4 cannot read the file at all.
- **Not explained:** Chromium's software renderer now and then stops for seconds in its own process. All shaders together link in under 4 s, 88 ms at most, so it is not those.

## Light, shadow, motion and skin (28 Dec 2026)
| Technique | Where | Tiers |
| --- | --- | --- |
| Soft shadows | `three/softShadows.js` patches three's own `getShadow`: contact hardening (ultra), 12-tap disc (high), 5-tap (medium) | medium up |
| Volumetric light | `three/lightShafts.js` marches both sun shadow maps at half resolution | high, ultra |
| Motion blur | `three/motionBlur.js` from scene depth, with a capsule for each of the 8 nearest bodies | high, ultra |
| Skin scattering | `three/character/heroSkin.js` on the finished heroes; townsfolk have theirs in `townsfolk/dye.js` | all but low and handhelds |
| Ambient occlusion | GTAO in `postprocessing.js`, baked AO in the ORM maps | GTAO high, ultra |
| Planar reflection | `three/ground/water.js`, for `water: 'reflective'`; medium is `'sky'`, no mirror, to keep its draw budget | high, ultra |
| Hero relief and micro detail | `three/character/heroRelief.js`: one normal map per hero, plus thread, leather grain and pores close up | all but low and handhelds |
- **Shadow map kind:** always take `renderer.shadowMap.type` from `shadowMapType(quality)`. Ultra reads raw depth, the others a hardware compare; the light shafts ask the map itself which it is.
- **The patch matches code, not comments:** the published three.js build strips comments from its shader chunks. `softShadows.test.mjs` runs against that build, so a three.js update that moves the seams fails there first.
- **`shadow.radius`** means texels with PCF and penumbra per unit of depth on ultra; `shadowRadius()` works it out.
- **Motion blur is never forced:** Settings has a slider down to 0 and Reduce motion switches it off. The shutter is a fixed time, so a low frame rate does not smear more.
- **Shaft density follows the realm's fog.** It is capped in `airDensity`; raise it and dawn turns into a white veil.
- **Seeing it:** `game/qa/motion-live.mjs` compares shutter open and shut in the real game; the hero must stay sharp.
- **Hero surfaces are baked from their paint:** `tools/characters/bake_surfaces.py` (2 min for all 30) writes the mask (AO, roughness, metalness) and the relief. Where metal, glass and enamel are is written by eye in `hero_materials.py`, because grey cloth and grey steel are the same paint. Rebake after changing a hero's mesh or paint.
- **Metal:** painted metal already holds painted reflections. Keep its roughness at .4 or more and its relief low, or it turns to crumpled foil.
- **Mended meshes:** `tools/characters/tuck_under.py` was run once on oath-09-sorcerer, oath-14-ninja and oath-12-sorcerer. oath-09-sorcerer then had `--sleeves`, which binds a wide sleeve and its lining as one. If those are exported again, run it again. What shows through a robe in a pose is a layer bound to other bones, not a fault in the paint.
- **When the card cannot keep up:** resolution goes first, then light shafts and motion blur (`frameBudget.lean`), then one tier lower on the next visit. Settings shows the measured frame rate and the 95th percentile.
- **Not verified:** frame rate on a real GPU. Ultra's shadow filter and the shafts are the likeliest to cost.

## Oath bosses (29 Dec 2026)
- **Bodies are files, one per boss:** `assets/creatures/bosses/<id>.glb`, made by `tools/creatures/bosses/build.py` from CC0 sculpts (sources and hashes in `sources.json`, steps in its README). Change paint, joints or movement there and rebuild that boss; about a minute each.
- **Same joint names, clip names and contact frames as the family** (drake, golem and so on), so strikes and motion need no boss-specific code. `creature/bossBodies.test.mjs` checks it.
- **The material is called `sculpt`.** That name makes `denizens.js` leave the body undressed and `bossSkin.js` use `patchSculpt`: textures stay as painted, and the fight only drives the emissive map (phase, wind-up, hit).
- **What grows, burns, orbits and is shed** is code, in `creature/bosses.js`: group 1 falls off at phase two, 2 opens then, 3 in the final phase. Offsets are metres from a joint in the bind pose of the new bodies.
- **Offline:** the bosses are part of the offline copy like everything else. `AssetLibrary` falls back to the family's body only when a file cannot be had.

## No stand-ins, and the whole game offline (29 Dec 2026)
- **Everything a player sees is a finished piece.** Sculpted: creatures (`tools/creatures/bosses/kin.py`), roadside scenes (`tools/blender/districts.py`), settlement pieces (`craft.py`), town furniture and wild landmarks (`tools/blender/sanctuary/town.py`, `wilds.py`). In code: `three/wildShapes.js` (rock, ice, wood; baked by `tools/world/wild-shapes.mjs`), `three/sliver.js` (spell shapes), `three/ultimates`. Do not add bare boxes, balls or cones.
- **One body per creature family**, painted without an Oath; `creature/kinSkin.js` mixes each creature's colours into it. The material is called `kin`. The bare rigs the bodies are fitted to live in `tools/creatures/rigs`; the game does not load them.
- **The offline copy is everything the game can load** (about 670 MB), listed in `dist/offline.json` by `vite.config.js`. A new file under `public/` joins by itself; `offlineCaches.js` says which shelf it stands on. Only the title is installed at first (under 7 MB).
- **Who downloads what:** on a good line the rest comes quietly behind the game; phones that do not say what line they are on get code only; metered lines keep what they visit. Settings, Offline has the button for all of it.
- **Proof:** `tests/whole-game-offline.browser.mjs` presses that button, takes the server away, checks every file and enters each realm. Run it after changing the build, the service worker or `offlineFill.js`.
- **After changing a city:** `node tools/world/city-footprints.mjs`, or landmarks may stand in its rock (a test notices).
- **`createRealmLandmarks` waits for `wilds.bin` and `shapes.bin`** by leaving a step in its queue. Code that empties the queue in a loop must give the page a turn in between.

## Room on a phone (29 Dec 2026)
- **What went wrong:** on an iPhone the page was closed after choosing a hero ("A problem repeatedly occurred"). That is Safari ending a page that holds too much, not a script error. The worker that builds the cities kept its numbers in plain arrays and grew past 600 MB while several cities were built at once.
- **`architecture/builder.js` writes into typed arrays** (`Numbers`). Never collect vertices in plain arrays there.
- **On low and handhelds a town stands only while it can be seen.** `raze` in `worldArchitecture.js` and in `realmLandmarks.js` takes it down again; bodies and lights stay. Arrival waits for the nearest town only.
- **On handhelds the geometry of a town lives on the graphics card alone** (`forget` in `lean.js`). Do not read `attribute.array` of a town after it was drawn. When the context is lost the towns are razed and built again.
- **`core/lastVisit.js` notices a visit that was cut off** and `quality.js` then starts the next one with `spare` graphics, whatever tier was chosen. Choosing a quality in Settings ends that.
- **Measured** (emulated iPhone, renderer process, peak while loading): 1,620 MB before, about 700 MB after. **Not verified:** a real iPhone.

## Oath signatures (29 Dec 2026)
- **The Oath decides the Attack button, not the class or the weapon.** `shared/signatures.js` lists fifteen shots and fifteen strikes, each with its own flight, body movement and chain of clips. The weapon keeps rhythm, reach and damage. Within arm's length the press is the strike, past it the shot (`basicFor`; the simulation and the client ask it the same question). A blade's shot reaches 18 m at 70% damage.
- **Shapes** are in `three/signature-shapes.js`, paths and body movement in `three/signature-flight.js`, paint and pools in `three/signature-fx.js`. They are lit solids with an ink outline, not glows: glows vanish on snow and at noon. Do not turn them into additive sprites.
- **A path only moves the picture.** It must be back on the honest line at the target (`signatures.test.js`), or a hit is seen where none was.
- **Creatures:** `brew` gathers matter during a wind-up of half a second or more, `maulMotion` moves the whole body, and when a warning mark runs out `strike-warning.js` calls `vfx.erupt` with the mark's own shape. A broken cast must clear its mark, or it erupts anyway.
- **Heralds** used to turn back and heal to full 70 m from their road in the middle of a fight. They now leave only past `ROAD` in `sim/mobs.js`, and say so first.
- **Townsfolk** treat creatures as solid, run from bosses, and cry out once per street. Quest givers are actors, not townsfolk, and stay where they are.
- **Looking at it:** `ONLY=oaths` or `ONLY=foes` with `game/qa/combat-fx-sheet.mjs`; `PALE=1` for white ground.
- **Not verified:** frame rate on a real iPad.

## What you do is who you become (29 Dec 2026)
- **Path** (`shared/path.js`, `shared/sim/path.js`, `ui/openworld/pathScreen.js`): ten aspects grow from real acts; the two strongest recent ones plus the Oath name the calling, with hysteresis. `S.ev` is wrapped to see hits and heals. Stats go through `pathBonuses` (items.js), casts through `tuned` (castFor), ultimates through `rider`. Offline: `/path <aspect|all> <xp>`, `/path tech <xp>`. A finished character does up to 19% more damage than a new one; keep it there.
- **Renown** (`shared/renown.js` tables, `shared/sim/renown.js` rules): each town names a traveller for what it sees. One warning, then a label at heat 45, notorious at 85. A real fight excuses techniques and most breakage: an enemy with a target, inside the walls, or within 18 m. Bad names clear by 10 points of work (20 if notorious), or an art label by tier 3 plus 50 standing or an accord. Centre cards wait out combat, so labels toast then. Healing, shrines and story never close.
- **Town property** (`shared/property.js`, generated `property-spots.js`, `shared/sim/property.js`): `blast`, `sweep`, `fan` and `smash` are called where hits resolve. New damaging moves must call one; new ultimate stages need a `TOLL` row. Models: `three/openworld/property.js`; kit key `timber` for slender wood, because `wood` draws board joints across it. After changing a city plan: `node tools/world/town-property.mjs`.
- **The circle** (break, warning, name, mend, name lifted) runs through all three and is held by `server/test/town-memory.test.js`.
- **Townsfolk** react in stages (calm, step, gather, flee, hide, back) in `citizens.js`, from `townsfolk/danger.js`. `temper.js` is seeded temperament, `cover.js` a resumable cover search, `legs.js` foot planting and crouch. Hosts brace through `a.brace`; their simulated position never moves. Avoid speeds of 2.2 to 3.4 m/s: neither the walk nor the run clip fits.

## Signatures, finales and ultimates (29 Dec 2026)
- **Signatures:** `signature-shapes.js` lays two buffers, solid `body` and thin `air`; `signature-surface.js` finishes them with two shared programs (`STUFF` is the material number, `undo` how each element comes apart). The body is instanced twice, the second copy being its ink edge, so each signature is two draws on every tier. `BURSTS` are arrivals, not hits.
- **Finales** (fifth hotbar slot): `finales.js` (pool, plan, budget), `finales-forms.js` (15 forms). `vfx.castEffect` adds one when `opts.ultimate`. `vfx.prepare(hotbar)` prebuilds the local one; others' default kits build on first sight within 45 m.
- **Ultimates 01 to 08** each own one lit solid form (`solids.js`), placed by `s.beyond` past the target as the camera sees it. `k.ground` lays opaque coats that follow slopes. The dusk veil shows only for your own cast; solids draw after it (renderOrder .6). Shake beats of .6 and more hold the show. Look with `PALE=1` and `game/qa/ultimates-sheet.mjs`, then at a live boss.
- **Ultimates 09 to 15** draw from `ultimates/forms-b.js`: `formsB(kit)` is cached on `kit.geo.formsB` and gives `form` (one draw), `mark` (dark ground on the terrain), `sky` (30 m inner dome) and `hole`. `linger` must be 2.2 or less. Do not flag ShaderMaterial layers `lit`.
- **The camera shows only about 4.5 m of height 8 m ahead.** Hang tall forms low, far and beside the line from hero to target, or a giant hides them.
- **`fight-clarity.js` cuts what stands in front of a body.** Bodies over 4.2 m (`TITAN`) are exempt from the cut for solids. Ground treatment sets `material.userData.fightGround`, or it opens a pale hole round everybody's feet.
- **An ultimate that carries the hero** ends where the simulation says, which knows no walls. `controller.abilityMove` stops at the wall and the simulation believes one shorter landing (`p.short`).
- **`ULT_UNLOCK_LEVEL` is 3**, and the button is shown locked before that.
- **Not verified:** frame rate on a real iPad.

## Juice and light (1 Jan 2027)
Every card and what it became: `docs/upgrades/JUICE_AND_LIGHT.md`. Worth knowing before you touch these:
- **Blows:** `hit:landed`, `lens:focus`, `camera:kick {dx,dz,push}` and `ground:stamp` carry a blow to sound, lens, camera and ground. Knockback is in `shared/sim/combat-knock.js`; moving boss helpers breaks the boss-fight balance tests, so only gales may.
- **Ground:** `footingAt` says what a foot meets; `groundMaterialAt` and `plaza` only say a city is near. `ctx.surface.under(x,z)` gives kind, colour and wetness, in one reused object. three's `addUpdateRange` on a texture counts four components a texel, whatever the format.
- **Materials:** a new opaque world material goes through `weathered()` (`three/weathering.js`), which reaches `shared/` by relative path because many tests run without the alias.
- **Air:** fog colour is patched globally in `aerial.js`, so a new fogged shader needs its uniforms. `ctx.render.air.{motes,cloudSea,giants}` are the stage hooks; call `cloudSea.settle()` for a still.
- **Bloom** measures luminance: a saturated emitter needs the `heat` path in `postprocessing.js`.
- **Buttons** get their press from `ui/press.js`; do not write `:active` styles, and mark held ones `data-hold`. `objects.css` uses `#ui#ui` with `:where()`, because window sheets load later.
- **Sound:** every dip of the music goes through `createDucker` (`audio/adaptive.js`). `ctx.companion.hear(kind)` makes Tarin Esh remark; a new kind needs lines and an `EVENTS` entry. The author approved him and all that is written about him (LOG-009, LOG-010); his two quests are not built yet.
- **No `<svg>` in the page** (`three-gameplay.browser.mjs` counts them). A picture in css is fine.
- **Browser runs here** need `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/opt/pw-browsers/chromium` (`CHROMIUM=` for `cast-sheet.mjs`).

## Sixteen more cards, and the effects pass (2 Jan 2027)
Every card and what it became: `docs/upgrades/SIXTEEN_MORE.md`. Worth knowing before you touch these:
- **Unlocks:** a new level gate goes in `shared/unlocks.js`; its test holds the table to the systems. Harmless companions need `team: 0`, or they stop bolts. Offline `/level N` exists for checks.
- **Systems order:** whatever reads records comes after `records` in `SYSTEMS` (`rescue`), and `ladder` after `camp`.
- **Economy:** run `node server/economy.mjs` after any change to a price or reward. `shared/` has no clock: the day comes from the host.
- **Grass and trees:** blades, stems and soil share `ground/shade.js`; `bendUniforms` (`ground/bend.js`) is the only source of bending; gusts travel by `wind.travel`. Beyond the shadow maps `keyShadow` is 1, so a glow gated by shadow lights the whole far tree line: look live.
- **Hits:** bodies are dressed while they fade in (transparent, no depth write), so find veils by additive blending, never by `transparent`.
- **Effects:** `PALE` (`fx-forms.js`) is 1 on snow, ice and sand by day; a new light effect goes through `fxGlow`. Never patch a material whose cache key contains `|body-kept`. Score moves with `game/qa/fx-score.mjs`.
- **A live check** must strike first: an idle new hero is not attacked by Vahl. Use Vite's `resolvedUrls`, never a fixed port.

## The approved canon (2 Jan 2027)
What is built, partly built and missing: `docs/canon/README.md` and its seven ledgers. Worth knowing before you touch these:
- **Full check:** server tests, client tests, `node server/test/complete.mjs` with and without `--melee`, `hud-clear.browser.mjs`, `release-size.mjs`. A bare copy of the tree fails 36 client tests: they need git history and `runtime/ability-matrix/node_modules`.
- **Sites:** everything that stands outdoors is claimed in `ground-claims.test.js`, on several seeds and with `campaign: 'shared'`, which moves places. After moving any, run `node tools/world/standing.mjs`. World objects need ids of their own: `S.nextId` staggers the mobs.
- **Dungeon halls** lie at x > 3000; use `offMap()`.
- **Bosses:** a new move needs a picture (`LIKE` in `painted-icons.js`) and the count in `kiln-assets.test.mjs`. Changed animals and machines are in `shared/own-bodies.js` and count as the kind they replace.
- **People:** quartermaster, trainer, warden and artisan names differ by world; never write them into a tale. Named givers' bodies are held by `cast.test.mjs`.
- **State:** wars are `p.wars`/`you.wars` (`you.war` is the older zone). Lands, wars, halls and troubled yards are kept with the world by `server/lib/worlds.js`. Carts and cars run on the server's clock.
- **Holds** on a hero go through `controlled()` in `shared/sim/control.js`.
- **HUD:** anything new is checked with `hud-clear` and looked at upright at 402x714. While a home is arranged (`is-arranging`) the other cards step aside.
- **Chunks:** small tables of the lived-in world join `LIVED_IN` in `vite.config.js`.
- **Size limits** moved a little in January 2027. The owner's rule: the game must load and play on every device. The title's own limit stayed.
- **First use** of a spell or mount is rehearsed by `first-use.js`, so it does not stop the game. Not yet proven on a phone.
- **The Weave fragment** (LOG-013): the player is the last Unbound, and the fragment is in fifteen pieces. `shared/saga/fragments.js` works out which are held from the settlements already saved; nothing new is stored and the pieces give no power.
- **Capital rooms** are four kinds, halls 16 to 75 (`shared/town.js`): records, repair, refuge, civic apartments (`shared/houses.js`). A new kind needs the next column in `dungeons.js`, doors from `tools/world/town-doors.mjs`, and the limit in `server/lib/validate.js`.
- **Boats and lifts** are lines of `shared/coaches.js` beside the public cars: `CROSSINGS` there, `caravans/crossings.js` for their shapes. A landing must be gentle, dry, 45 m from any beast and clear of every rock and city wall (tests check all four); rerun `standing.mjs` after moving one. Beasts leave passengers alone (`inSanctuary` in `mobs.js`).
- **Panel colour** in CSS is `rgba(var(--slate-rgb), a)`. `--slate` is a picture (`objects.css`); inside `rgba()` it silently removes the whole background.
- **Offline commands for checks:** `/home`, `/hall`, `/ride`, `/room`, `/door`, `/place`, `/meet`, `/rite`, `/divert`, `/level`, `/war skip`, `/war breach`.
