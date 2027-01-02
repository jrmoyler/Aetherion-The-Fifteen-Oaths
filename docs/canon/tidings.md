# TIDINGS ledger: world events, weather, townsfolk and trade

States: IN (was there before), BUILT NOW, PART (some of it, the note says what is left), MISSING, DIFFERS (on purpose, with the reason), NEEDS OWNER.
"Built" means it runs in the game and has unit tests. It does not claim device, GPU, art or many-player validation, and no canon status was changed.
`server/test/tidings-ledger.test.js` fails when a record id of these registries has no row here.

## World events

Each id below stands for both of its records: 13_WORLD_EVENTS/WORLD_EVENT_REGISTRY.json and its refinement of the same id in 21_WORLD_CONSTRUCTION_PHASE_II.
Words and goals are in `shared/regional.js`, the rules in `shared/sim/regional.js`, the scheduler in `shared/sim/events.js`, the yards in `game/src/three/openworld/regional.js`.
All fifteen keep the canon's phases and times, its three goals and their counts, its setback (a road closes, a signed detour opens), a rebuild that ends by itself, and a mark that players can mend.

| id | state | where | note |
| --- | --- | --- | --- |
| world-event-01 | BUILT NOW | shared/regional.js (oath-01) | "contain or redirect an eruption": The Ashbridge Vents, run by Mara Venn's deputy; Brace the vents 3, Lead families to the cool court 6, Choose the spillway 1 |
| world-event-02 | BUILT NOW | shared/regional.js (oath-02) | "recover a failing preservation chamber": The Meltgate Chamber, run by Nemi Or's deputy; Seal the coolant joints 3, Move the crates to the dry store 4, Match labels to the index 4 |
| world-event-03 | BUILT NOW | shared/regional.js (oath-03) | "restore a contested relay link": The Grounding Reach Relay, run by Oda Kesh's deputy; Ground the conductors 3, Bring the repair teams in 2, Carry the message queue across 1 |
| world-event-04 | BUILT NOW | shared/regional.js (oath-04) | "restore an overloaded aqueduct": The Brackensluice Gate, run by Kavi Sen's deputy; Clear the screens 3, Choose the gate order 1, Move the nursery baskets 4 |
| world-event-05 | BUILT NOW | shared/regional.js (oath-05) | "stabilize a resonant fault crossing": The Talus Steps Crossing, run by Pella Ust's deputy; Read the fault gauges 3, Fit the bracing 2, Walk people round the fault 4 |
| world-event-06 | BUILT NOW | shared/regional.js (oath-06) | "restore a disrupted public performance": The Hush Vale Festival, run by Amri Fell's deputy; Tune the stations 3, Move the baffles 2, Post the ground route 1 |
| world-event-07 | BUILT NOW | shared/regional.js (oath-07) | "contain an expanding overgrowth": The Gleaning Margin Overgrowth, run by Tovin Hale's deputy; Prune the tagged growth 3, Move the habitat plugs 4, Mark the seed refuges, and leave them be 2 |
| world-event-08 | BUILT NOW | shared/regional.js (oath-08) | "contain a chemical-wetland spill": The Clearfen Spill, run by Bram Ilex's deputy; Shut the valves 2, Bring the filter cartridges 3, Take clean samples downstream 2 |
| world-event-09 | BUILT NOW | shared/regional.js (oath-09) | "maintain a shelter during ward failure": The Lantern Ward, run by Sorin Kes's deputy; Bring the power modules 3, Answer requests, the coldest first 4, Check the shelter lamps 2 |
| world-event-10 | BUILT NOW | shared/regional.js (oath-10) | "recover a bounded meteor fall": The Ballast Haven Fall, run by Cal Ro's deputy; Confirm the boundary 3, Bring the roost watchers in 2, Catalogue the cooled pieces 4 |
| world-event-11 | BUILT NOW | shared/regional.js (oath-11) | "stabilize a phasing civic passage": The Witness Ford Passage, run by Rell An's deputy; Find the door that is where it says 1, Set the anchors 2, Walk people out by the fixed exit 4 |
| world-event-12 | BUILT NOW | shared/regional.js (oath-12) | "support an exhausted voluntary rite": The Open Hearth Vigil, run by Oren Sol's deputy; Bring food and water 4, Take a turn at the watch 3, Witness the choice to stop 1 |
| world-event-13 | BUILT NOW | shared/regional.js (oath-13) | "resolve a rearranged public stage": The Plainmarket Stage, run by Seli Dorn's deputy; Find the plan that is true 1, Lock the room modules 2, Post the way out 1 |
| world-event-14 | BUILT NOW | shared/regional.js (oath-14) | "resynchronize a temporal transport corridor": The Restmile Corridor, run by Tessa Wren's deputy; Set the brakes 3, Find the two clocks that agree 2, Open the wildlife crossing 1 |
| world-event-15 | BUILT NOW | shared/regional.js (oath-15) | "rebuild a disabled infrastructure engine": The Handshift Engine, run by Una Brin's deputy; Inspect the modules 3, Bring the new parts 2, Run it dry behind the barriers 1 |

What is left or differs, the same for all fifteen:

| part of the records | state | note |
| --- | --- | --- |
| civilian, combat and exploration roles | BUILT NOW | jobs fill the three counts; each raider driven off and each post read out in the country frees crew hands that do jobs too. The jobs alone are enough |
| weather_link | BUILT NOW | each yard names the sky its record blames (shared/regional.js SKY): the notice says so, the crew is a quarter slower under it, and where nobody is waiting trouble starts under it |
| castable_interactions | PART | one rule for every technique of the realm's element: let go beside a job for hands it does that one job, once for each hero in each yard (artAt in shared/sim/regional.js). The single adapters the records name still wait for approval |
| production_multiplier_bounds 0.8 to 1.2 | BUILT NOW | a setback closes a road and the shelves run down; prices stay inside the bounds |
| ecology_effect | PART | a yard won mends the habitat of the realm's animals, a yard lost wears it, and the bands follow within 1 to n+1; nothing dies out. Plants and drains do not change |
| housing_effect | IN | homes are never touched, which is what the records ask; there is no exterior overlay |
| rewards | DIFFERS | ordinary coin and experience with a cap of ten units a hero; the records' "civic credit" is only a bookkeeping unit |
| npc_roles | DIFFERS | the two named people keep their posts in town, where stories look for them; a deputy, clearly named as one, runs the yard, which is the stand-in the civilization document asks for |
| server restart | DIFFERS | a running event is not stored; the realm opens without it and without danger, and personal progress already paid is kept |

## Trade routes

Roads are in `shared/trade.js` (ROADS), drawn on the world map; carts in `game/src/three/caravans.js`. Ground, lengths and lodges are older work (`game/src/ui/roads.js`).

| id | state | where | note |
| --- | --- | --- | --- |
| route-01-02 | PART | shared/trade.js ROADS | Cindervault–Stillfolio road: carts both ways, detour by oath-05 as the record says; no ferry, cable or vehicle: the record says only "where terrain permits", in the same words for all thirty, and names none |
| route-01-05 | PART | shared/trade.js ROADS | Cindervault–Keystone Hall road: carts both ways, detour by oath-02 as the record says; no ferry, cable or vehicle: the record says only "where terrain permits", in the same words for all thirty, and names none |
| route-01-07 | PART | shared/trade.js ROADS | Cindervault–Rootmeet road: carts both ways, detour by oath-05 as the record says; no ferry, cable or vehicle: the record says only "where terrain permits", in the same words for all thirty, and names none |
| route-02-03 | PART | shared/trade.js ROADS | Stillfolio–Crownspan road: carts both ways, detour by oath-05 as the record says; no ferry, cable or vehicle: the record says only "where terrain permits", in the same words for all thirty, and names none |
| route-02-05 | PART | shared/trade.js ROADS | Stillfolio–Keystone Hall road: carts both ways, detour by oath-01 as the record says; no ferry, cable or vehicle: the record says only "where terrain permits", in the same words for all thirty, and names none |
| route-03-05 | PART | shared/trade.js ROADS | Crownspan–Keystone Hall road: carts both ways, detour by oath-02 as the record says; no ferry, cable or vehicle: the record says only "where terrain permits", in the same words for all thirty, and names none |
| route-03-06 | PART | shared/trade.js ROADS | Crownspan–Cantilever road: carts both ways, detour by oath-09 as the record says; no ferry, cable or vehicle: the record says only "where terrain permits", in the same words for all thirty, and names none |
| route-03-09 | PART | shared/trade.js ROADS | Crownspan–Aureate Steps road: carts both ways, detour by oath-05 as the record says; no ferry, cable or vehicle: the record says only "where terrain permits", in the same words for all thirty, and names none |
| route-04-07 | PART | shared/trade.js ROADS | Confluence Quay–Rootmeet road: carts both ways, detour by oath-08 as the record says; no ferry, cable or vehicle: the record says only "where terrain permits", in the same words for all thirty, and names none |
| route-04-08 | PART | shared/trade.js ROADS | Confluence Quay–Vitrial road: carts both ways, detour by oath-07 as the record says; no ferry, cable or vehicle: the record says only "where terrain permits", in the same words for all thirty, and names none |
| route-05-07 | PART | shared/trade.js ROADS | Keystone Hall–Rootmeet road: carts both ways, detour by oath-01 as the record says; no ferry, cable or vehicle: the record says only "where terrain permits", in the same words for all thirty, and names none |
| route-05-08 | PART | shared/trade.js ROADS | Keystone Hall–Vitrial road: carts both ways, detour by oath-07 as the record says; no ferry, cable or vehicle: the record says only "where terrain permits", in the same words for all thirty, and names none |
| route-05-09 | PART | shared/trade.js ROADS | Keystone Hall–Aureate Steps road: carts both ways, detour by oath-03 as the record says; no ferry, cable or vehicle: the record says only "where terrain permits", in the same words for all thirty, and names none |
| route-06-09 | PART | shared/trade.js ROADS | Cantilever–Aureate Steps road: carts both ways, detour by oath-03 as the record says; no ferry, cable or vehicle: the record says only "where terrain permits", in the same words for all thirty, and names none |
| route-06-10 | PART | shared/trade.js ROADS | Cantilever–Parallax Crown road: carts both ways, detour by oath-13 as the record says; no ferry, cable or vehicle: the record says only "where terrain permits", in the same words for all thirty, and names none |
| route-06-13 | PART | shared/trade.js ROADS | Cantilever–Manydoor road: carts both ways, detour by oath-09 as the record says; no ferry, cable or vehicle: the record says only "where terrain permits", in the same words for all thirty, and names none |
| route-07-08 | PART | shared/trade.js ROADS | Rootmeet–Vitrial road: carts both ways, detour by oath-04 as the record says; no ferry, cable or vehicle: the record says only "where terrain permits", in the same words for all thirty, and names none |
| route-08-09 | PART | shared/trade.js ROADS | Vitrial–Aureate Steps road: carts both ways, detour by oath-05 as the record says; no ferry, cable or vehicle: the record says only "where terrain permits", in the same words for all thirty, and names none |
| route-08-12 | PART | shared/trade.js ROADS | Vitrial–Kinhold road: carts both ways, detour by oath-09 as the record says; no ferry, cable or vehicle: the record says only "where terrain permits", in the same words for all thirty, and names none |
| route-09-12 | PART | shared/trade.js ROADS | Aureate Steps–Kinhold road: carts both ways, detour by oath-08 as the record says; no ferry, cable or vehicle: the record says only "where terrain permits", in the same words for all thirty, and names none |
| route-09-13 | PART | shared/trade.js ROADS | Aureate Steps–Manydoor road: carts both ways, detour by oath-06 as the record says; no ferry, cable or vehicle: the record says only "where terrain permits", in the same words for all thirty, and names none |
| route-10-13 | PART | shared/trade.js ROADS | Parallax Crown–Manydoor road: carts both ways, detour by oath-06 as the record says; no ferry, cable or vehicle: the record says only "where terrain permits", in the same words for all thirty, and names none |
| route-10-11 | PART | shared/trade.js ROADS | Parallax Crown–Absent Seat road: carts both ways, detour by oath-13 as the record says; no ferry, cable or vehicle: the record says only "where terrain permits", in the same words for all thirty, and names none |
| route-11-13 | PART | shared/trade.js ROADS | Absent Seat–Manydoor road: carts both ways, detour by oath-10 as the record says; no ferry, cable or vehicle: the record says only "where terrain permits", in the same words for all thirty, and names none |
| route-11-14 | PART | shared/trade.js ROADS | Absent Seat–Wayclock road: carts both ways, detour by oath-13 as the record says; no ferry, cable or vehicle: the record says only "where terrain permits", in the same words for all thirty, and names none |
| route-11-15 | PART | shared/trade.js ROADS | Absent Seat–Counterpoise road: carts both ways, detour by oath-14 as the record says; no ferry, cable or vehicle: the record says only "where terrain permits", in the same words for all thirty, and names none |
| route-12-13 | PART | shared/trade.js ROADS | Kinhold–Manydoor road: carts both ways, detour by oath-09 as the record says; no ferry, cable or vehicle: the record says only "where terrain permits", in the same words for all thirty, and names none |
| route-12-14 | PART | shared/trade.js ROADS | Kinhold–Wayclock road: carts both ways, detour by oath-13 as the record says; no ferry, cable or vehicle: the record says only "where terrain permits", in the same words for all thirty, and names none |
| route-13-14 | PART | shared/trade.js ROADS | Manydoor–Wayclock road: carts both ways, detour by oath-11 as the record says; no ferry, cable or vehicle: the record says only "where terrain permits", in the same words for all thirty, and names none |
| route-14-15 | PART | shared/trade.js ROADS | Wayclock–Counterpoise road: carts both ways, detour by oath-11 as the record says; no ferry, cable or vehicle: the record says only "where terrain permits", in the same words for all thirty, and names none |

## Resource flows

Each flow is two carts on a timetable that every client works out from server time (FLOWS and cartAt in `shared/trade.js`); arrivals feed the shelf in `shared/sim/trade.js`.
Cargo is not held as an owner's escrow: the carts are the town's trade, cannot be attacked or robbed, and need no escort.

| id | state | where | note |
| --- | --- | --- | --- |
| flow-01-02 | BUILT NOW | shared/trade.js FLOWS (0) | tempered components, oath-01 to oath-02; round by oath-05 with half a load when the road is broken |
| flow-01-05 | BUILT NOW | shared/trade.js FLOWS (2) | tempered components, oath-01 to oath-05; round by oath-02 with half a load when the road is broken |
| flow-01-07 | BUILT NOW | shared/trade.js FLOWS (4) | tempered components, oath-01 to oath-07; round by oath-05 with half a load when the road is broken |
| flow-02-01 | BUILT NOW | shared/trade.js FLOWS (1) | preserved reagents, oath-02 to oath-01; round by oath-05 with half a load when the road is broken |
| flow-02-03 | BUILT NOW | shared/trade.js FLOWS (6) | preserved reagents, oath-02 to oath-03; round by oath-05 with half a load when the road is broken |
| flow-02-05 | BUILT NOW | shared/trade.js FLOWS (8) | preserved reagents, oath-02 to oath-05; round by oath-01 with half a load when the road is broken |
| flow-03-02 | BUILT NOW | shared/trade.js FLOWS (7) | relay conductors, oath-03 to oath-02; round by oath-05 with half a load when the road is broken |
| flow-03-05 | BUILT NOW | shared/trade.js FLOWS (10) | relay conductors, oath-03 to oath-05; round by oath-02 with half a load when the road is broken |
| flow-03-06 | BUILT NOW | shared/trade.js FLOWS (12) | relay conductors, oath-03 to oath-06; round by oath-09 with half a load when the road is broken |
| flow-03-09 | BUILT NOW | shared/trade.js FLOWS (14) | relay conductors, oath-03 to oath-09; round by oath-05 with half a load when the road is broken |
| flow-04-07 | BUILT NOW | shared/trade.js FLOWS (16) | treated water and marine fiber, oath-04 to oath-07; round by oath-08 with half a load when the road is broken |
| flow-04-08 | BUILT NOW | shared/trade.js FLOWS (18) | treated water and marine fiber, oath-04 to oath-08; round by oath-07 with half a load when the road is broken |
| flow-05-01 | BUILT NOW | shared/trade.js FLOWS (3) | structural stone and tuned crystal, oath-05 to oath-01; round by oath-02 with half a load when the road is broken |
| flow-05-02 | BUILT NOW | shared/trade.js FLOWS (9) | structural stone and tuned crystal, oath-05 to oath-02; round by oath-01 with half a load when the road is broken |
| flow-05-03 | BUILT NOW | shared/trade.js FLOWS (11) | structural stone and tuned crystal, oath-05 to oath-03; round by oath-02 with half a load when the road is broken |
| flow-05-07 | BUILT NOW | shared/trade.js FLOWS (20) | structural stone and tuned crystal, oath-05 to oath-07; round by oath-01 with half a load when the road is broken |
| flow-05-08 | BUILT NOW | shared/trade.js FLOWS (22) | structural stone and tuned crystal, oath-05 to oath-08; round by oath-07 with half a load when the road is broken |
| flow-05-09 | BUILT NOW | shared/trade.js FLOWS (24) | structural stone and tuned crystal, oath-05 to oath-09; round by oath-03 with half a load when the road is broken |
| flow-06-03 | BUILT NOW | shared/trade.js FLOWS (13) | acoustic reeds and sailcloth, oath-06 to oath-03; round by oath-09 with half a load when the road is broken |
| flow-06-09 | BUILT NOW | shared/trade.js FLOWS (26) | acoustic reeds and sailcloth, oath-06 to oath-09; round by oath-03 with half a load when the road is broken |
| flow-06-10 | BUILT NOW | shared/trade.js FLOWS (28) | acoustic reeds and sailcloth, oath-06 to oath-10; round by oath-13 with half a load when the road is broken |
| flow-06-13 | BUILT NOW | shared/trade.js FLOWS (30) | acoustic reeds and sailcloth, oath-06 to oath-13; round by oath-09 with half a load when the road is broken |
| flow-07-01 | BUILT NOW | shared/trade.js FLOWS (5) | cultivated fiber and food, oath-07 to oath-01; round by oath-05 with half a load when the road is broken |
| flow-07-04 | BUILT NOW | shared/trade.js FLOWS (17) | cultivated fiber and food, oath-07 to oath-04; round by oath-08 with half a load when the road is broken |
| flow-07-05 | BUILT NOW | shared/trade.js FLOWS (21) | cultivated fiber and food, oath-07 to oath-05; round by oath-01 with half a load when the road is broken |
| flow-07-08 | BUILT NOW | shared/trade.js FLOWS (32) | cultivated fiber and food, oath-07 to oath-08; round by oath-04 with half a load when the road is broken |
| flow-08-04 | BUILT NOW | shared/trade.js FLOWS (19) | antidotes and filter media, oath-08 to oath-04; round by oath-07 with half a load when the road is broken |
| flow-08-05 | BUILT NOW | shared/trade.js FLOWS (23) | antidotes and filter media, oath-08 to oath-05; round by oath-07 with half a load when the road is broken |
| flow-08-07 | BUILT NOW | shared/trade.js FLOWS (33) | antidotes and filter media, oath-08 to oath-07; round by oath-04 with half a load when the road is broken |
| flow-08-09 | BUILT NOW | shared/trade.js FLOWS (34) | antidotes and filter media, oath-08 to oath-09; round by oath-05 with half a load when the road is broken |
| flow-08-12 | BUILT NOW | shared/trade.js FLOWS (36) | antidotes and filter media, oath-08 to oath-12; round by oath-09 with half a load when the road is broken |
| flow-09-03 | BUILT NOW | shared/trade.js FLOWS (15) | ward lenses and recovery supplies, oath-09 to oath-03; round by oath-05 with half a load when the road is broken |
| flow-09-05 | BUILT NOW | shared/trade.js FLOWS (25) | ward lenses and recovery supplies, oath-09 to oath-05; round by oath-03 with half a load when the road is broken |
| flow-09-06 | BUILT NOW | shared/trade.js FLOWS (27) | ward lenses and recovery supplies, oath-09 to oath-06; round by oath-03 with half a load when the road is broken |
| flow-09-08 | BUILT NOW | shared/trade.js FLOWS (35) | ward lenses and recovery supplies, oath-09 to oath-08; round by oath-05 with half a load when the road is broken |
| flow-09-12 | BUILT NOW | shared/trade.js FLOWS (38) | ward lenses and recovery supplies, oath-09 to oath-12; round by oath-08 with half a load when the road is broken |
| flow-09-13 | BUILT NOW | shared/trade.js FLOWS (40) | ward lenses and recovery supplies, oath-09 to oath-13; round by oath-06 with half a load when the road is broken |
| flow-10-06 | BUILT NOW | shared/trade.js FLOWS (29) | navigation tables and balanced instruments, oath-10 to oath-06; round by oath-13 with half a load when the road is broken |
| flow-10-11 | BUILT NOW | shared/trade.js FLOWS (44) | navigation tables and balanced instruments, oath-10 to oath-11; round by oath-13 with half a load when the road is broken |
| flow-10-13 | BUILT NOW | shared/trade.js FLOWS (42) | navigation tables and balanced instruments, oath-10 to oath-13; round by oath-06 with half a load when the road is broken |
| flow-11-10 | BUILT NOW | shared/trade.js FLOWS (45) | sealed records and privacy screens, oath-11 to oath-10; round by oath-13 with half a load when the road is broken |
| flow-11-13 | BUILT NOW | shared/trade.js FLOWS (46) | sealed records and privacy screens, oath-11 to oath-13; round by oath-10 with half a load when the road is broken |
| flow-11-14 | BUILT NOW | shared/trade.js FLOWS (48) | sealed records and privacy screens, oath-11 to oath-14; round by oath-13 with half a load when the road is broken |
| flow-11-15 | BUILT NOW | shared/trade.js FLOWS (50) | sealed records and privacy screens, oath-11 to oath-15; round by oath-14 with half a load when the road is broken |
| flow-12-08 | BUILT NOW | shared/trade.js FLOWS (37) | consensual ritual implements, oath-12 to oath-08; round by oath-09 with half a load when the road is broken |
| flow-12-09 | BUILT NOW | shared/trade.js FLOWS (39) | consensual ritual implements, oath-12 to oath-09; round by oath-08 with half a load when the road is broken |
| flow-12-13 | BUILT NOW | shared/trade.js FLOWS (52) | consensual ritual implements, oath-12 to oath-13; round by oath-09 with half a load when the road is broken |
| flow-12-14 | BUILT NOW | shared/trade.js FLOWS (54) | consensual ritual implements, oath-12 to oath-14; round by oath-13 with half a load when the road is broken |
| flow-13-06 | BUILT NOW | shared/trade.js FLOWS (31) | projection panels and mirror fittings, oath-13 to oath-06; round by oath-09 with half a load when the road is broken |
| flow-13-09 | BUILT NOW | shared/trade.js FLOWS (41) | projection panels and mirror fittings, oath-13 to oath-09; round by oath-06 with half a load when the road is broken |
| flow-13-10 | BUILT NOW | shared/trade.js FLOWS (43) | projection panels and mirror fittings, oath-13 to oath-10; round by oath-06 with half a load when the road is broken |
| flow-13-11 | BUILT NOW | shared/trade.js FLOWS (47) | projection panels and mirror fittings, oath-13 to oath-11; round by oath-10 with half a load when the road is broken |
| flow-13-12 | BUILT NOW | shared/trade.js FLOWS (53) | projection panels and mirror fittings, oath-13 to oath-12; round by oath-09 with half a load when the road is broken |
| flow-13-14 | BUILT NOW | shared/trade.js FLOWS (56) | projection panels and mirror fittings, oath-13 to oath-14; round by oath-11 with half a load when the road is broken |
| flow-14-11 | BUILT NOW | shared/trade.js FLOWS (49) | timing regulators and transport fittings, oath-14 to oath-11; round by oath-13 with half a load when the road is broken |
| flow-14-12 | BUILT NOW | shared/trade.js FLOWS (55) | timing regulators and transport fittings, oath-14 to oath-12; round by oath-13 with half a load when the road is broken |
| flow-14-13 | BUILT NOW | shared/trade.js FLOWS (57) | timing regulators and transport fittings, oath-14 to oath-13; round by oath-11 with half a load when the road is broken |
| flow-14-15 | BUILT NOW | shared/trade.js FLOWS (58) | timing regulators and transport fittings, oath-14 to oath-15; round by oath-11 with half a load when the road is broken |
| flow-15-11 | BUILT NOW | shared/trade.js FLOWS (51) | actuators and modular fasteners, oath-15 to oath-11; round by oath-14 with half a load when the road is broken |
| flow-15-14 | BUILT NOW | shared/trade.js FLOWS (59) | actuators and modular fasteners, oath-15 to oath-14; round by oath-11 with half a load when the road is broken |

## Realm economies

| id | state | where | note |
| --- | --- | --- | --- |
| economy-01 | PART | shared/trade.js, shared/sim/trade.js | tempered components is made here and sold at every quartermaster it reaches, price by supply; metallurgy and eruption engineering as work, and the recipe, belong to HEARTH's ledger |
| economy-02 | PART | shared/trade.js, shared/sim/trade.js | preserved reagents is made here and sold at every quartermaster it reaches, price by supply; archival conservation and cold-chain logistics as work, and the recipe, belong to HEARTH's ledger |
| economy-03 | PART | shared/trade.js, shared/sim/trade.js | relay conductors is made here and sold at every quartermaster it reaches, price by supply; relay maintenance and electrical instrument making as work, and the recipe, belong to HEARTH's ledger |
| economy-04 | PART | shared/trade.js, shared/sim/trade.js | treated water and marine fiber is made here and sold at every quartermaster it reaches, price by supply; hydraulic craft and seafaring and aquaculture as work, and the recipe, belong to HEARTH's ledger |
| economy-05 | PART | shared/trade.js, shared/sim/trade.js | structural stone and tuned crystal is made here and sold at every quartermaster it reaches, price by supply; stonecutting and crystal surveying as work, and the recipe, belong to HEARTH's ledger |
| economy-06 | PART | shared/trade.js, shared/sim/trade.js | acoustic reeds and sailcloth is made here and sold at every quartermaster it reaches, price by supply; instrument making and sail and glider craft as work, and the recipe, belong to HEARTH's ledger |
| economy-07 | PART | shared/trade.js, shared/sim/trade.js | cultivated fiber and food is made here and sold at every quartermaster it reaches, price by supply; farming and horticulture and animal husbandry as work, and the recipe, belong to HEARTH's ledger |
| economy-08 | PART | shared/trade.js, shared/sim/trade.js | antidotes and filter media is made here and sold at every quartermaster it reaches, price by supply; alchemy and environmental remediation as work, and the recipe, belong to HEARTH's ledger |
| economy-09 | PART | shared/trade.js, shared/sim/trade.js | ward lenses and recovery supplies is made here and sold at every quartermaster it reaches, price by supply; ward maintenance and relief and restorative craft as work, and the recipe, belong to HEARTH's ledger |
| economy-10 | PART | shared/trade.js, shared/sim/trade.js | navigation tables and balanced instruments is made here and sold at every quartermaster it reaches, price by supply; celestial surveying and precision load handling as work, and the recipe, belong to HEARTH's ledger |
| economy-11 | PART | shared/trade.js, shared/sim/trade.js | sealed records and privacy screens is made here and sold at every quartermaster it reaches, price by supply; secure archival custody and discreet logistics as work, and the recipe, belong to HEARTH's ledger |
| economy-12 | PART | shared/trade.js, shared/sim/trade.js | consensual ritual implements is made here and sold at every quartermaster it reaches, price by supply; ritual craft and recovery provisioning as work, and the recipe, belong to HEARTH's ledger |
| economy-13 | PART | shared/trade.js, shared/sim/trade.js | projection panels and mirror fittings is made here and sold at every quartermaster it reaches, price by supply; stagecraft and optical fabrication as work, and the recipe, belong to HEARTH's ledger |
| economy-14 | PART | shared/trade.js, shared/sim/trade.js | timing regulators and transport fittings is made here and sold at every quartermaster it reaches, price by supply; vehicle and mount craft and clockwork maintenance as work, and the recipe, belong to HEARTH's ledger |
| economy-15 | PART | shared/trade.js, shared/sim/trade.js | actuators and modular fasteners is made here and sold at every quartermaster it reaches, price by supply; mechanical engineering and civic reconstruction as work, and the recipe, belong to HEARTH's ledger |

## Prose documents

| document and part | state | where | note |
| --- | --- | --- | --- |
| LIVING_WORLD: clock and scope | IN | shared/sim/index.js, game/src/three/realmWeather.js | day and night, a sky for each realm; no seasons |
| LIVING_WORLD: weather state machine | BUILT NOW | shared/weather.js | one state for each realm from the seed and the server clock, the same for the simulation, every sky and the forecast |
| LIVING_WORLD: scheduling and overlap | BUILT NOW | shared/sim/events.js | one great event at a time, and a broken road is mended before the next event could break another, so every town keeps its detour |
| LIVING_WORLD: ecology and migration | PART | shared/beasts.js, shared/sim/beasts.js | BEASTS' habitats and bands: they shelter from the same sky, answer to events and outlive a restart; no migration between realms |
| LIVING_WORLD: infrastructure and routines | PART | shared/sim/regional.js | the fifteen yards fail, mend and scar; other bridges and lifts do not change |
| LIVING_WORLD: economy and housing links | BUILT NOW | shared/sim/trade.js | clamped prices, road and detour; homes untouched |
| DYNAMIC_WEATHER: time, seasons, forecast | PART | shared/weather.js forecast | the Trade page reads the server sky a quarter of an hour ahead; no seasons |
| DYNAMIC_WEATHER: states, water, surfaces | PART | shared/weather.js, game/src/actors/controller.js | wet, iced and ashed ground takes up to 5% of the pace in eight realms; never on roads, in towns, in halls or in a fight, and some mounts do not mind it. No rising water |
| DYNAMIC_WEATHER: fifteen climate responses | PART | shared/weather.js | each realm keeps its own hours and ground, and dry realms have rare wet fronts; the single hazards and shelters of each record are not built |
| DYNAMIC_WEATHER: accessibility | IN | game/src/three/elementalWeather.js | weather follows the quality and motion settings |
| NPC_CIVILIZATION: daily schedule | PART | shared/institutions.js, game/src/three/workposts.js | three posts a town with hours, a crew that walks between them, a deputy at each of the others, and the hours written there; nothing ever shuts to a traveller. Single townsfolk have no home of their own |
| NPC_CIVILIZATION: fifteen work patterns | BUILT NOW | shared/institutions.js | fifteen named institutions and forty-five kinds of work, done by townsfolk at a thing that belongs to it |
| NPC_CIVILIZATION: farming and work orders | PART | shared/sim/regional.js | mending a yard takes goods from those who offer them; no other projects |
| NPC_CIVILIZATION: markets and caravans | PART | shared/sim/trade.js, game/src/three/caravans.js | price board, carts, detours; no cargo escrow or escort contract |
| NPC_CIVILIZATION: patrols, festivals, invasions | PART | shared/institutions.js, shared/regional.js | two of the watch walk a civic round of the posts; oath-06 and oath-13 give an evening performance as a shift. No other fair, for the record names none, and it leaves invasions open |
| NPC_CIVILIZATION: event determinism | BUILT NOW | shared/sim/regional.js pack and unpack | fixed goals, success before deadline, guaranteed rebuild; a yard under way outlives a restart, and one nobody could reach for half an hour goes to its mending |
