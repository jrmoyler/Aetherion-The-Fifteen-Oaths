# The fifteen realms in play

## Combat

At the Kiln sanctuary, equip **Crown of the First Ember** and **Mantle of Kilns** in the first two technique slots. Press 2 to enter the stance, then 3 to cast toward the plaza. The production client recorded two releases, both inside the camera view, with ten residents present on Low.

![Kiln plaza during a two-spell sequence](kiln.jpg)

The game uses [Ability Matrix cc2b508](https://github.com/jrmoyler/Ability-Matrix/commit/cc2b508a51de1cf6ebcbc84c21962bcf24fb9f5d). The importer checks the 423 base IDs, schools, names, cast types, cooldowns and kinds. It adds 115 techniques from five mechanics and 69 Foundry techniques. The game adapts their behavior to its own server rules, costs and timing. The remaining 115 entries trigger in combat. They do not occupy hotbar slots.

| Check | Result |
| --- | --- |
| 607 techniques × two classes × five technique slots | 6,070 simulation cases |
| Named contacts from equipped skills | 69 Catalyst reactions and 46 mutations by ID |
| [WebGL visibility samples](visibility.csv) | 607 unique casts, minimum 24 and median 304 pixels changed |

The visibility check compares a cast to a frozen reference at 160 × 100, checks the effect's source ID and requires at least 20 pixels with a channel change greater than 18. The table includes targeted reruns after correcting missing effects and sampling fast projectiles earlier. It tests whether an effect draws in a controlled scene. It cannot establish readability at every distance, against every surface or during a crowd fight.

## From the marsh to the Kiln

The world uses [Biome Triad 6ef756e](https://github.com/jrmoyler/biome-triad/commit/6ef756ee5c41e1250264a59103536e9ddeee477d). The six ambient occupations are porter, minstrel, scribe, baker, pilgrim and courier. Placement tests cover 15 settlements and 30 routes. Local population limits are 10, 18, 26 and 32 from Low to Ultra. Residents react to danger and stay separate from quest characters and targets.

Wind drives vegetation, clouds, rain and airborne drift. Waves affect the surface and swimmer height. Marsh currents are gentler than open water. Heat adds lift during jumps, and exposed lava damages the player every half second. These are gameplay approximations. See [vegetation and gust measurements](../../realm-vegetation.md) and [aquarium motion and habitat](AQUATIC.md) for sources and reproduction.

| Bitterglass marsh, −530, −422 | Kiln lava, −1860, 350 |
| --- | --- |
| ![Swimming near a planted shoal](marsh.jpg) | ![Lava damage and rising sparks](volcano.jpg) |
| One garden, seven tetras, two discus and two ripples | Ash, six vents, 45 sparks and no fish |

The captures use the production client on Low with a fixed camera angle. The player remained alive in both scenes. A separate WebGL check exercised reflective water. Story now advances the offline simulation in 20 Hz steps from gameplay time. A renderer stall cannot run a whole fight behind a frozen frame. Nearby actors arrive alongside the save so immediate interactions can find them. Online combat uses server timing.

## Reproduction

Use the [release checks](README.md) for setup, campaign, audio and browser commands. Run the following from the repository root with a production build available. Set AETHERION_SCREENSHOT to a JPEG path for the combat capture and AETHERION_CAPTURES to a directory for the terrain captures.

```sh
npm test
npm run mmo:test
node --test --test-concurrency=3 $(find game/src game/test game/tests -name '*.test.*')
node game/test/spell-visibility.browser.mjs
node game/test/realm-combat.browser.mjs
node game/test/realm-terrain.browser.mjs
```

To refresh the Matrix data from a local checkout, run `node tools/sync-matrix.mjs /path/to/Ability-Matrix` and review the catalog diff.

The production size check passed with the existing limits. The largest script is 2,440,977 bytes. Title scripts and preloads total 2,978,209 bytes (1,107,481 gzip). All JavaScript totals 22,884,274 bytes including workers and review tools. The offline precache is 71,248 KiB. The release checks used Chromium with software WebGL and offline Web Audio. Physical frame rates and speaker output were outside this setup.
