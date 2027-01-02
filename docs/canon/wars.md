# Canon ledger: matches, territory and the implementation contracts

Records: `AETHERION_CANON/16_PVP_AND_TERRITORY/PVP_MODE_CONTRACTS.json` and
`AETHERION_CANON/18_IMPLEMENTATION_CONTRACTS/IMPLEMENTATION_CONTRACTS.json`.

States: IN (was there), BUILT NOW, PART, MISSING, DIFFERS (on purpose), NEEDS OWNER (another agent's or the lead's).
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
| `contract-content-registry` | NEEDS OWNER | `shared/` tables, `AETHERION_CANON/` | Tables are checked by tests, not by one versioned registry. Not match work. |
| `contract-resource-ledger` | PART | `shared/sim/wilds.js` `spend`/`give`; `shared/sim/social.js` trade; `shared/sim/wars.js` pledge | Trades and pledges are all-or-nothing and survive a crash. There is no general ledger of entries. |
| `contract-source-adapter` | NEEDS OWNER | `CASTABLE_REGISTRY.json`, `runtime/` | Not audited here. |
| `contract-targeting` | IN | `game/src/combat/index.js`, `game/src/net/social.js` `relation`, `shared/sim/combat.js` `hostile` | Match sides now decide who may be aimed at; the realm checks every blow again. |
| `contract-control-ledger` | PART | `shared/sim/social.js` `diminish` | Repeated control between heroes fades to nothing. Displacement has no budget of its own. |
| `contract-consequence-journal` | NEEDS OWNER | `shared/sim/renown.js`, `shared/sim/saga.js` | Belongs to the story agents. Not audited here. |
| `contract-cast-intent` | IN | `shared/sim/index.js` cast handling, `shared/sim/combat.js` | The realm owns cooldown, mana, range and interruption. |
| `contract-interaction-resolver` | IN | `shared/sim/combat.js` (imprints) | One four-second imprint a victim. Not changed here. |
| `contract-pact-progression` | NEEDS OWNER | `shared/covenant.js` | PACTS has it. |
| `contract-mount-morph` | NEEDS OWNER | `shared/sim/motion.js` | Mounts are dismissed on entering a match. The rest is not match work. |
| `contract-world-event` | NEEDS OWNER | `shared/sim/events.js`, `shared/sim/rifts.js` | TIDINGS has it. |
| `contract-climate-ecology` | NEEDS OWNER | `game/src/three` weather, wildlife | BEASTS and TIDINGS have it. |
| `contract-trade-crafting` | PART | `shared/sim/social.js` trade, `shared/crafting.js` | Direct trade and recipes exist. There is no market escrow. |
| `contract-housing` | NEEDS OWNER | `shared/sim/camp.js` | HEARTH has it. No match can touch a camp or a home. |
| `contract-streaming-assets` | NEEDS OWNER | `game/src/main.js`, `game/vite.config.js` | The war-ground code loads after the title and stands up within 330 m. |
| `contract-accessibility-localization` | PART | `game/src/ui/wars.js`, `game/src/ui/settings.js` | Sides differ by name and cut of cloth as well as colour. Reduced motion lowers the stone's arc. English only. |
| `contract-save-migration` | IN | `shared/sim/wars.js` `join`, `soundLedger` | Absent and broken fields load as empty; tested. |
| `contract-quest-branch` | NEEDS OWNER | `shared/sim` story | TALES has it. No match result is read by a quest. |
| `contract-event-replication` | IN | `shared/sim/index.js` snapshots and events | Positions and states go by distance; match events to those near or in it. |

## Where the game differs, and what is not built

| subject | state | reason |
| --- | --- | --- |
| Open war zones flag whoever walks in | DIFFERS | Canon: travel never flags anyone. `updatePvpZone` in `shared/sim/social.js` still does, and `server/test/social.test.js` holds it to that. The lead decides. The three war grounds never do. |
| Team size | DIFFERS | Canon's fixture is 16 a side. A world holds one to eight people, so six, five and four. |
| Wood, road and resource services at nodes | PART | A lease gives a banner and a twentieth off prices in two towns. It selects no other improvement. |
| Spectating, ratings, seasons with rewards | MISSING | The season number is stored with the lease and nothing reads it yet. |
