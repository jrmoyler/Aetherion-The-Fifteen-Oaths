# Tied together (27 Dec 2026)

One pass over the whole game, judged by three written personas: a 14-year-old who plays everything, a 35-year-old with forty minutes a night, and a 67-year-old executive designer. They were simulated reviewers, not people. Each scored the first merge 6/10 and the second 7/10. A third round answered the lists that came with the 7s; it has not been scored.

## What changed

| Area | Before | Now | Where |
|---|---|---|---|
| Heroes | Damage, cost and cooldown set by the key; an Oath's two classes shared 3.5 of 5 techniques | Thirty one-sentence rules, no technique shared inside an Oath | `shared/oath-identity.js`, `shared/sim/identity.js` |
| Ultimates | As low as 0.4x the hero's own `R` on a lone boss | At least 3x; open at level 5 or at the story's lair step; refused with nobody in reach | `shared/ultimates.js`, `shared/sim/ultimates.js` |
| Danger | Chip damage that could not be avoided and did not matter | Marked blows carry the damage; the opening finale has a mark that must be answered | `shared/sim/moves.js`, `bosses.js` |
| Roads | 1.1 to 1.7 km without a fight in the opening | Ambushes, held scout sites, a shrine ride back | `shared/sim/roads.js` |
| Bag and gold | 40/40 and nothing to buy | Junk is salvaged; artisans temper and reforge | `shared/sim/bag.js`, `armory.js` |
| Saves | A damaged save became a new hero, silently | Rolling backup, recovery, warning, export and import | `game/src/net/` |
| Coming back | One hero on the title, a recap that vanished | Every hero listed; a recap that pauses the world | `game/src/ui/` |
| Readable fights | Effects and summons over the hero | Light capped, thinned round hero, foe and warnings | `game/src/three/fight-clarity.js`, `camera.js` |
| First visit | 106 MB installed at once | About 6 MB; the rest arrives during play | `game/vite.config.js` |
| Losing | The finale healed itself when dodging led it away; rifts only ever grew harder | A story boss fought at arm's length keeps its wounds; a lost rift softens the next; the finale is retried from the road beside it | `shared/sim/mobs.js`, `rifts.js`, `index.js` |
| Boss fights on screen | On wide screens the hero sank behind the hotbar, under pop-ups | The hero is framed first at five screen sizes; nothing unrelated appears until the fight ends | `game/src/three/camera.js`, `game/src/ui/` |

## Rules worth keeping

- **Bosses and heroes are balanced together.** After changing either, run `server/test/kits-balance.test.js` and `boss-fights.test.js`. Tune a hero with `power` in `oath-identity.js`, then `npm run mmo:abilities`. `ULT_REPORT=1` prints the ultimate table; `server/test/stakes.mjs` plays whole sessions at three skill levels.
- **A guardian's helpers are capped** (`BROOD` in `mobs.js`). Without it a slow fight filled with spiders.
- **Metal laid flat in a floor** carries `userData.leaf`. The far-detail meshes fold its thin edges into its face and light it black.
- **Being put back for speed earns nothing.** `correct()` must not refill the movement budget, or cheats at 2x and more pay again.
- **Never write over a save that cannot be read.**
- **Straight after installing, only the title works offline.** The world is stored while the player plays, and not at all on metered or data-saver connections.

## Follow-up on PR 47

The movement and combat changes run in the shared simulation, including offline workers. A sustained sprint uses a distance reserve. At normal speed modifiers, a fresh hero sprints at 1.45 times run speed for about 30 seconds, then eases toward 1.28. Slower travel restores the reserve. Rejected positions never add distance. The 80-second test covers claims from 1.45 to 3 times run speed with clients both obeying and ignoring corrections.

A targeted ultimate checks its victim again at release. If the lock fails it cancels under the existing refund rule. Follow-up jumps validate the next target, ground previews use the hit radius, and Railbreaker's charging sight follows the simulation bearing. The foreground shader makes room for nearby hounds, including their long side profile, and clears solid effects over the enemy's face. Ordinary fights now interrupt reward cards, with the latest level held for the end of combat.

Twenty registered faces have action-driven brow and mouth detail, gaze-relative catchlights and a darker iris edge. Helmets and masks retain their artwork. The material pass adds burnished fittings and filtered steel grain. The plaza materials use relief from their surface detail. The rebuilt Daybreak sanctuary has a pierced reliquary and a graduated solar dial. Its Blender source is in `tools/blender/sanctuary/realms_b.py`.

On Medium, separate rigid opaque pieces share a shadow draw. Moving parts, cutouts, skinned meshes and large pieces stay independent. The production terrain module now stores differences between adjacent slopes. The release test compares the entire decoded module with the source, including all 245,760 heights. The title's gzip total fell from 1,184,285 to 1,040,112 bytes against the unchanged 1,200,000-byte budget. Initial offline storage is 5,937,068 bytes.

### Local evidence

- Root 323, server 494, client 859, terrain 43 and cinematic 40 passed. The terrain and cinematic runs overlap other coverage. Production build and release checks passed.
- Chromium touch and mobile HUD scripts passed. The touch regression covers a compatibility click with zero detail, keyboard activation of a focused button and duplicate dodges.
- The audio probe rendered 101 individual sounds through the engine's default graph with no silence or clipping. The peak was −3.7 dBFS. This does not measure concurrent playback or listening quality.
- The running game rigs for the Oath 01 ninja and Oath 08 and 09 sorcerers rendered from the front and both sides at ±0.65 radians. The expression test exercises a live Oath 09 rig.
- WebKit 27.2 with an iPhone landscape layout showed two casts and six cloth panels. It recovered from forced context loss and restored controls. Across 43 frames, the lowest sampled lit fraction was 0.946. The controller opening and recovery check passed with an emulated DualSense and GPU draws stubbed. The full-render controller run was interrupted.
- The seven-size HUD test covers a level-up interrupted by a regular enemy, two newer levels in combat and the latest card returning after combat, alongside the existing boss checks.
- These [earth and gravity](evidence/pr-47/earth-and-gravity.jpg) and [hammer and rail](evidence/pr-47/hammer-and-rail.jpg) comparisons show identical simulated combat states with the clarity shader disabled above and enabled below. They sample two instants after each peak. The comparison labels describe the toggle, not two commits.
- The canon index now locates 15 moved source references. Static validation passed 236 checks and all 12 validator fixtures. The GPU parity gate remains skipped and the art and canon approvals require human review.

### Repeating the checks

Use `npm run test:all` at the root. The game's imported Matrix code is newer than its embedded 100-cast editor suite. Running those old tests directly in the live tree produces 11 mismatches. The source runner first validates the live imports, their integration patches and catalog against the recorded manifests. It then copies the 1,896 original paths to a temporary directory, applies the reverse patch, verifies every original SHA-256 and runs the 51 unchanged upstream tests there. The fixture is offline, outside the game build. To regenerate it, use a clean disposable Ability Matrix checkout at `4c4a1eb6de6b17fba94c6a074d28cb6b9f32d451`, copy the current contents of only the paths in `CASTABLE_SOURCE_MANIFEST.json` to their original locations, and run `git diff --no-ext-diff -R --binary --no-renames -- packs | gzip -n -9`. Keep the original hashes fixed.

The Medium runs use a production preview on port 4174. The ledger stubs GPU draws while the engine accounts for the calls, so these numbers cannot establish FPS. The timing of discovery, shadow updates and spawning can affect peaks. The opening run that shared memory with other browser jobs crashed. Daybreak completed in isolation and again in the final pass.

```sh
cd game
BASE=http://127.0.0.1:4174/ OATHS=9,15,3 WALK=0 HOURS=10,18.5 node qa/perf.mjs /tmp/draws.json
OATH=oath-09 W=440 H=248 AT=.12,.6 PER=2 node qa/fight-stage.mjs /tmp/fights ultimates 05-ninja,10-ninja,15-ninja,15-sorcerer
node qa/audio-probe.mjs /tmp/audio.json
node test/hud-clear.browser.mjs
node test/touch-gameplay.browser.mjs
node test/field-visibility.browser.mjs --webkit
cd ..
node server/test/stakes.mjs --oath oath-09,oath-03,oath-15,oath-12,oath-06,oath-01 --skill average --min 40 --seed 15015 --json
```

### Medium draw calls

Peak across 48 frames per location and hour. See [measurements](evidence/pr-47/measurements.json) for the complete record. Each cell gives daylight / dusk.

| Oath | Plaza | Gate | Road |
|---|---:|---:|---:|
| 03 | 267 / 228 | 253 / 251 | 205 / 212 |
| 09 | 266 / 275 | 287 / 298 | 233 / 254 |
| 15 | 204 / 178 | 222 / 235 | 265 / 276 |

Medium concentrates the far map within 108 metres of its centre and stops casting small rock shadows beyond the nearby tiles. Close furniture loads inside 48 metres and stays through 56 metres on departure. High and Ultra keep their existing ranges.

### Balance and remaining evidence

Single marked attacks from ordinary field enemies gain weight after enemy level eight. The change is per recipient. Story mode, bosses and their helpers, repeated volleys, lingering damage, plain strikes and the 70% maximum damage from a single ordinary hit keep their existing rules. In the first tuning pass the Hollow Chorus helpers also gained damage. Excluding summoned helpers restored the melee completion test.

Twelve scripted Standard sessions ran for 40 minutes each with both classes in six realms. The opening took 6.8 to 9.38 minutes with no movement corrections. Three runs dipped to 5% health or lower, but the simulated average player never died. This remains below the design target of one or two falls per hour. No human playtest or persona score is inferred.

The results do not establish physical phone or controller behavior, real GPU frame rate, listening quality or visual parity for every cast. GitHub's hosted workflows reported failures without executable job steps. The checks above ran locally.
