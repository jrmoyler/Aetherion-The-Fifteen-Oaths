# Canon ledger: matches, territory and the implementation contracts

Records: `AETHERION_CANON/16_PVP_AND_TERRITORY/PVP_MODE_CONTRACTS.json` and
`AETHERION_CANON/18_IMPLEMENTATION_CONTRACTS/IMPLEMENTATION_CONTRACTS.json`.

States: IN (was there), BUILT NOW, PART, MISSING, DIFFERS (on purpose), NEEDS OWNER (none left).
Nothing here claims a device, art or many-player check: matches were run with one browser player and adventurers, and by tests.

## Matches and territory

| id | state | where in the code | note |
| --- | --- | --- | --- |
| `pvp-castle-siege` | BUILT NOW | `shared/wars.js` (keep), `shared/sim/wars.js`, `game/src/three/warGround.js`, `game/src/ui/wars.js` | Six a side at Hourglass Keep, from sign-up to rebuilding. Finite stones and repairs, two supply routes, two ways in. |
| `pvp-node-war` | BUILT NOW | the same files (fords) | Five a side, three posts. A load scores only at a post its side holds. Nodes carry no resource service outside the match. |
| `pvp-three-way` | BUILT NOW | the same files (cairns) | Four a side, four cairns, one counting double for each side. Two sheltered exits a side. |
| `contract-pvp-territory` | BUILT NOW | `shared/sim/wars.js` `settle`, `pay`, `finish`; `server/lib/worlds.js` | One outcome, one lease, one receipt a hero. Kept through reconnect and restart. |

## The other contracts

| id | state | where in the code | note |
| --- | --- | --- | --- |
| `contract-content-registry` | PART | `shared/*.js` tables, `server/test/*ledger*.test.js`, `tests/ability-generation.test.mjs` | Ids and references are checked by tests before release. There is no versioned bundle, no revision number and no publish state. |
| `contract-resource-ledger` | PART | `shared/sim/wilds.js` `spend`/`give`; `shared/sim/social.js` trade; `shared/sim/wars.js` pledge | Trades and pledges are all-or-nothing and survive a crash. There is no general ledger of entries. |
| `contract-source-adapter` | IN | `CASTABLE_REGISTRY.json`, `tools/build-ability-supplement.mjs`, `shared/abilities.generated.js`, `tests/migration-integrity.test.mjs` | Source files are held to recorded hashes and read, never edited; the game adds its own numbers in a separate file. What a device shows is not claimed here. |
| `contract-targeting` | IN | `game/src/combat/index.js`, `game/src/net/social.js` `relation`, `shared/sim/combat.js` `hostile` | Match sides now decide who may be aimed at; the realm checks every blow again. |
| `contract-control-ledger` | IN | `shared/sim/control.js` `controlled`, `moved`; `shared/sim/combat.js` `applyStatus` | One budget of holding for every hero and creature, matches included (`server/test/wars.test.js`). A creature is moved six metres a blow at most. No blow displaces a hero at all. |
| `contract-consequence-journal` | PART | `shared/sim/covenant.js` `note`, `shared/sim/renown.js`, `shared/sim/property.js`, `p.checkpoint` | Deeds carry a cause and a scope, standing can be mended, towns repair themselves. There are no receipts with a revision, and no log that can be replayed (`consequence-event-log` in pacts.md). |
| `contract-cast-intent` | IN | `shared/sim/index.js` cast handling, `shared/sim/combat.js` | The realm owns cooldown, mana, range and interruption. |
| `contract-interaction-resolver` | IN | `shared/sim/combat.js` (imprints) | One four-second imprint a victim. Not changed here. |
| `contract-pact-progression` | PART | `shared/covenant.js` `learnRequirements`, `accordTerms`; `shared/sim/covenant.js` `lapse`, `penance` | Known and carried techniques are separate; terms are said before they are taken; a lapsed accord can be regained. There is no way to end an accord yourself, and no whole preview of what follows. |
| `contract-mount-morph` | PART | `shared/sim/motion.js` `onMount`, `dismount`; `shared/sim/beasts.js`; `shared/beasts.js` | Refused under a roof, in a fight, in deep water. Shapes end by themselves, and nobody is set down in fire. Room for a larger body is not measured, and no one controls a summon through this. |
| `contract-world-event` | PART | `shared/regional.js`, `shared/sim/regional.js`, `shared/sim/events.js`; detail in tidings.md | Warning, response, one result, a rebuild that ends by itself and a rest, with a signed detour while a road is shut. A restart still drops an event in progress, so its state is not recovered. |
| `contract-climate-ecology` | PART | `shared/realm-weather.js`, `game/src/three/realmWeather.js` `skyAhead`, `shared/sim/beasts.js`, `shared/beasts.js` | Weather comes from the hour alone, so no spell changes it, and the Trade page says what comes next. Bands move with hour and weather and worn ground recovers. Weather changes no footing and the bird flights are scenery. |
| `contract-trade-crafting` | PART | `shared/sim/social.js` trade, `shared/crafting.js`, `shared/trades.js`, `shared/sim/trade.js` | Direct trade, recipes, thirty trades and stalls that follow the roads exist. There is no market between heroes, so no escrow. |
| `contract-housing` | PART | `shared/sim/home.js`, `shared/homes.js`, `server/test/home.test.js`; detail in hearth.md | A home is its owner's for good. Named editors, doors, revisions that refuse a stale edit, undo, and moving house are in and tested; no war can touch one. What hearth.md lists as open in saves, forms and sound is still open. |
| `contract-streaming-assets` | PART | `shared/terrain.js`, `game/src/core/offlineFill.js`, `game/src/three/warGround.js` | The ground is computed, so it is solid before any picture arrives. Files are fetched on demand and filled in when idle. There is no state for each cell, and no measured eviction. |
| `contract-accessibility-localization` | PART | `game/src/ui/wars.js`, `game/src/ui/settings.js` | Sides differ by name and cut of cloth as well as colour. Reduced motion lowers the stone's arc. English only. |
| `contract-save-migration` | IN | `shared/sim/wars.js` `join`, `soundLedger` | Absent and broken fields load as empty; tested. |
| `contract-quest-branch` | PART | `shared/sim/saga.js` `decide`, `shared/saga/acts.js`, `server/test/saga.test.js`, `server/test/shared-story.test.js` | Choices are each hero's own, companions never decide for one another, and the last one can be taken back before it is settled. Other choices show a hint, not a full preview, and keep no receipt. |
| `contract-event-replication` | IN | `shared/sim/index.js` snapshots and events | Positions and states go by distance; match events to those near or in it. |

## How even the matches are

Played headless to the end by adventurers, one of them in the hero's place, on the numbers in the code now. Each row is every match that was played for it, from every side.

| ground | matches | won by | length in the middle |
| --- | --- | --- | --- |
| Hourglass Keep | 120 | Besiegers 64, Wardens 56 | 338 s |
| The Reed Crossings | 60 | West road 33, East road 27; the side with the hero on it 31 | 168 s |
| The Three Cairns | 135 | North fire 50, East fire 38, West fire 46, nobody 1 | 148 s |

What was set for it: while the courtyard is fought over the wardens rise every 19.2 seconds and not every 12 (`WARS.lateWave`; at 18 they won 50 of 78, at 19.8 they lost 71 of 120). Every side at the crossings has one adventurer who carries loads, whether or not a hero is on it. Adventurers at the cairns choose alike from every corner. `server/test/wars.test.js` holds the numbers, the rising times, the carrier and the distances from each camp. How a hero at the keys fares against them has not been measured.

## Where the game differs, and what is not built

| subject | state | reason |
| --- | --- | --- |
| Open war zones flag whoever walks in | BUILT NOW | `updatePvpZone` in `shared/sim/social.js`: walking in tells the traveller what the place is and offers a banner. Two heroes fight only if both raised one, or are in a duel, arena or match. It comes down after fifteen seconds out of combat. What the ground pays is unchanged. |
| Team size | DIFFERS | Canon's fixture is 16 a side. A world holds one to eight people, so six, five and four. |
| What a lease improves | BUILT NOW | The holder names one of three works that serve everybody: cheaper stalls in two towns, one more piece when gathering near by, or no ambush on the roads near by. Wood, road and resource services as separate buildings are not made. |
| What is on screen in a match | BUILT NOW | `game/src/ui/wars.css` `has-war`, `game/src/ui/connect/events.js`: from sign-up until the match card goes, the task, story, rift, event and guide cards and the day's board tag stand aside, and news of an event is not called out. They return with what they then have to say. |
| A season, a record and looking on | BUILT NOW | `shared/sim/wars.js`: seasons of 28 days with who held what, the last results, a standing for each hero that gives nothing, and a lookout from which a match can be watched. There are no season rewards, on purpose. |
| Matching by standing | MISSING | The standing is shown and never used to choose who fights whom: a world has too few people for it. |
