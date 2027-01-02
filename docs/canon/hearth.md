# Canon ledger: homes and trades (HEARTH)

What of `AETHERION_CANON/15_HOUSING`, `14_LIFE_SKILLS_AND_ECONOMY/PRODUCTION_RECIPES.json` and `LIFE_SKILLS_AND_ECONOMY.md` is in the game.
States: IN (was there already), BUILT NOW, PART, MISSING, DIFFERS (on purpose, with the reason), NEEDS OWNER.
`server/test/canon-hearth.test.js` fails when a record of these files has no row here. Prices, routes and trade flows belong to TIDINGS.

## Homes

| Record | State | Where | Note |
| --- | --- | --- | --- |
| housing-01 | BUILT NOW | shared/homes.js, shared/sim/home.js, three/homes/forms.js | Refractory courtyard in Kiln Oath: heat-rated quench workshop; answers ash heat with louvred vent stacks that open. Eight plots and a yard. |
| housing-02 | BUILT NOW | shared/homes.js, shared/sim/home.js, three/homes/forms.js | Insulated archive apartment in Rime Archive: dry store and cataloguing desk; answers hard frost with folding storm shutters. Eight plots and a yard. |
| housing-03 | BUILT NOW | shared/homes.js, shared/sim/home.js, three/homes/forms.js | Grounded tower residence in Storm Relay: grounded bench and signal terminal; answers dry lightning with a mast that rises. Eight plots and a yard. |
| housing-04 | BUILT NOW | shared/homes.js, shared/sim/home.js, three/homes/forms.js | Canal-side stilt dwelling in Tidal Covenant: cistern and net loft; answers high water with flood boards along the court. Eight plots and a yard. |
| housing-05 | BUILT NOW | shared/homes.js, shared/sim/home.js, three/homes/forms.js | Terraced stone dwelling in Fault Choir: masonry yard and resonance bench; answers falling rock with a catch fence that stands up. Eight plots and a yard. |
| housing-06 | BUILT NOW | shared/homes.js, shared/sim/home.js, three/homes/forms.js | Wind-baffled cliff dwelling in Reed Resonance: music room and sail loft; answers cliff wind with turning baffle blades. Eight plots and a yard. |
| housing-07 | BUILT NOW | shared/homes.js, shared/sim/home.js, three/homes/forms.js | Living-tree courtyard home in Graft Sanctuary: planters and animal court; answers root push with hoops drawn round the tree. Eight plots and a yard. |
| housing-08 | BUILT NOW | shared/homes.js, shared/sim/home.js, three/homes/forms.js | Sealed greenhouse residence in Bitterglass Guild: vented laboratory and recovery sink; answers sour mist with seal doors and a roof hood. Eight plots and a yard. |
| housing-09 | BUILT NOW | shared/homes.js, shared/sim/home.js, three/homes/forms.js | Shaded marble dwelling in Oath of Daybreak: relief bench and shielded lightwell; answers white glare with an awning that spreads. Eight plots and a yard. |
| housing-10 | BUILT NOW | shared/homes.js, shared/sim/home.js, three/homes/forms.js | Anchored observatory residence in Tidal Observatory: instrument balcony and calibration bench; answers light ground with four anchor weights. Eight plots and a yard. |
| housing-11 | BUILT NOW | shared/homes.js, shared/sim/home.js, three/homes/forms.js | Phase-stable courtyard dwelling in the Missing Court: private study and stable vault; answers slipping walls with phase stones that settle. Eight plots and a yard. |
| housing-12 | BUILT NOW | shared/homes.js, shared/sim/home.js, three/homes/forms.js | Ritual-courtyard residence in Sanguine Covenant: private recovery room and craft hearth; answers long vigils with a stopping lamp. Eight plots and a yard. |
| housing-13 | BUILT NOW | shared/homes.js, shared/sim/home.js, three/homes/forms.js | Reconfigurable stage apartment in Folded Theatre: modular partitions and costume workshop; answers false doors with lights round the real door. Eight plots and a yard. |
| housing-14 | BUILT NOW | shared/homes.js, shared/sim/home.js, three/homes/forms.js | Clockwork-road workshop home in Escapement Road: vehicle bay and timing bench; answers the morning rush with a brake on the turntable. Eight plots and a yard. |
| housing-15 | BUILT NOW | shared/homes.js, shared/sim/home.js, three/homes/forms.js | Modular industrial dwelling in Impulse Foundry: machine shop and lockable tool store; answers moving plant with a lockout bar and its gantry. Eight plots and a yard. |

The profiles also name three plot forms. The home itself stands on an open plot and serves as the free baseline (PART: each capital has a civic apartment house with a shared kitchen and a lent room, shared/houses.js, but a room in it is lent and never one's own). An exterior plot is a BUILT NOW gift or a single purchase, never a lease (DIFFERS: a lease can lapse, and nobody's home is taken). A shared guild room is BUILT NOW (shared/household.js, sim/household.js): a founder gives a home over as the hall's room; members, keepers and a founder have written rights, one store with a daily share, a log, and a record kept by the world. It needs a shared world.

## Housing rules (HOUSING.md)

| Record | State | Where | Note |
| --- | --- | --- | --- |
| housing:forms-and-entitlements | PART | sim/home.js claim, raise | Free first home in any realm that is not hostile; kept through lost standing, absence and a full lane. Plot, layout, furnishing and permissions are saved apart. Asked at the board, a home moves whole to other ground. Instanced interiors DIFFER: a world holds eight players by default and a realm has eight plots, one home each, so ground cannot run out. Only a server that raises WORLD_PLAYERS above eight can fill a realm; then a home waits, whole, for the next plot free. |
| housing:building-and-interiors | BUILT NOW | shared/homes.js refusal, three/homes/index.js furnish | Grid placement with a preview and the exact reason, clear lanes to door, bench, hearth and gear, undo and redo, the same by mouse, pad and touch. Copy takes another of the same piece from what is put by; Mirror shows its place across the room. Each realm's room has its own light and two wall pieces (three/homes/fittings.js), and the camera stays inside. |
| housing:social-permissions | BUILT NOW | sim/home.js, ui/openworld/homeScreen.js | Closed, companions or open; named editors; guests use the workshop only when allowed, and only with what they carry; whoever loses leave is set down at the gate. |
| housing:workshops-and-upkeep | BUILT NOW | sim/home.js tend, gathered | Stocking a workshop is optional and only adds learning. A prentice keeps gathering, to a limit, while its master is away. |
| housing:world-events-and-siege | IN | shared/sim/property.js | No attack, weather or war can touch a home. The realm's hardship is a time of day, answered by the home's moving part. |
| housing:save-and-recovery | BUILT NOW | sim/home.js join, save, bench | Edits carry the home and its revision; stale ones are refused. Pieces that no longer fit return to the store; unknown ones are kept aside by name. Four arrangements can be kept for each home, gone back to on any day, and undone. |
| housing:budgets-and-accessibility | PART | shared/homes.js, three/homes/forms.js | 150 pieces, 8 lamps, ramps and no step at any door, reasons in words, reduced motion. Indoors the country falls to a murmur and the house has its own quiet sound. Missing: no device measurement was made. |
| housing:acceptance-tests | PART | server/test/home.test.js | Ownership, guest stores, conservation, relocation, damaged saves and clear ways in are tested. A dropped connection is covered by the save tests only. |

## Recipes

| Record | State | Where | Note |
| --- | --- | --- | --- |
| recipe-01 | BUILT NOW | shared/trades.js, shared/sim/home.js, three/homes/stations.js | Temper civic components at the Furnace and Quench Basin: 2 raw and 2 imports for 4 civic components. The recipe was in crafting.js without its station, its three labours or its use (Mend a thermal conduit). |
| recipe-02 | BUILT NOW | shared/trades.js, shared/sim/home.js, three/homes/stations.js | Preserve reference reagents at the Preservation Cabinet: 2 raw and 2 imports for 4 reference reagents. The recipe was in crafting.js without its station, its three labours or its use (Steady a failing archive chamber). |
| recipe-03 | BUILT NOW | shared/trades.js, shared/sim/home.js, three/homes/stations.js | Assemble relay conductors at the Grounded Relay Bench: 2 raw and 2 imports for 4 relay conductors. The recipe was in crafting.js without its station, its three labours or its use (Restore a relay without losing its queue). |
| recipe-04 | BUILT NOW | shared/trades.js, shared/sim/home.js, three/homes/stations.js | Treat aqueduct supply at the Screened Basin: 2 raw and 2 imports for 4 treated water and fiber. The recipe was in crafting.js without its station, its three labours or its use (Share the water between flood and field). |
| recipe-05 | BUILT NOW | shared/trades.js, shared/sim/home.js, three/homes/stations.js | Cut structural mineral kits at the Stonecutting and Tuning Bench: 2 raw and 2 imports for 4 structural mineral kits. The recipe was in crafting.js without its station, its three labours or its use (Brace a crossing and keep it open). |
| recipe-06 | BUILT NOW | shared/trades.js, shared/sim/home.js, three/homes/stations.js | Weave acoustic and sail kits at the Loom and Tuning Frame: 2 raw and 2 imports for 4 acoustic and sail kits. The recipe was in crafting.js without its station, its three labours or its use (Tune the warning horns and the glider road). |
| recipe-07 | BUILT NOW | shared/trades.js, shared/sim/home.js, three/homes/stations.js | Cultivate food and fiber lots at the Cultivation Bed: 2 raw and 2 imports for 4 food and fiber lots. The recipe was in crafting.js without its station, its three labours or its use (Make room for the herd and the houses). |
| recipe-08 | BUILT NOW | shared/trades.js, shared/sim/home.js, three/homes/stations.js | Formulate filters and antidotes at the Sealed Laboratory: 2 raw and 2 imports for 4 filters and antidotes. The recipe was in crafting.js without its station, its three labours or its use (Clean a fouled yard and foul no other). |
| recipe-09 | BUILT NOW | shared/trades.js, shared/sim/home.js, three/homes/stations.js | Assemble ward and relief kits at the Optical and Relief Bench: 2 raw and 2 imports for 4 ward and relief kits. The recipe was in crafting.js without its station, its three labours or its use (Shade a public place for everyone in it). |
| recipe-10 | BUILT NOW | shared/trades.js, shared/sim/home.js, three/homes/stations.js | Calibrate navigation instruments at the Calibration Frame: 2 raw and 2 imports for 4 navigation instruments. The recipe was in crafting.js without its station, its three labours or its use (Move a heavy instrument through the street). |
| recipe-11 | BUILT NOW | shared/trades.js, shared/sim/home.js, three/homes/stations.js | Assemble secure record housings at the Custody Workbench: 2 raw and 2 imports for 4 sealed record housings. The recipe was in crafting.js without its station, its three labours or its use (Return lost records and shield who spoke). |
| recipe-12 | BUILT NOW | shared/trades.js, shared/sim/home.js, three/homes/stations.js | Make voluntary ritual implements at the Ritual Craft Table: 2 raw and 2 imports for 4 ritual implements. The recipe was in crafting.js without its station, its three labours or its use (Support a rite and let nobody pay for another). |
| recipe-13 | BUILT NOW | shared/trades.js, shared/sim/home.js, three/homes/stations.js | Build projection stage panels at the Optical Assembly Bench: 2 raw and 2 imports for 4 stage panels. The recipe was in crafting.js without its station, its three labours or its use (Show the safe way through a changed stage). |
| recipe-14 | BUILT NOW | shared/trades.js, shared/sim/home.js, three/homes/stations.js | Assemble timing and transport fittings at the Braked Motion Bench: 2 raw and 2 imports for 4 timing and transport fittings. The recipe was in crafting.js without its station, its three labours or its use (Set a stalled crossing going again). |
| recipe-15 | BUILT NOW | shared/trades.js, shared/sim/home.js, three/homes/stations.js | Build modular civic actuators at the Locked-out Assembly Cell: 2 raw and 2 imports for 4 modular civic actuators. The recipe was in crafting.js without its station, its three labours or its use (Mend a line that works its people too hard). |

Every recipe's shortage fallback DIFFERS: `refine-N` in crafting.js already turned three raw and two timber into one tradeable lot, players have used it, and so it was left as it is. The first batch in each realm is a lesson with everything lent, which keeps a first step from waiting on a market. Regional opening stock belongs to TIDINGS.

## Professions

| Record | State | Where | Note |
| --- | --- | --- | --- |
| profession-01-a | BUILT NOW | shared/trades.js, ui/openworld/tradesScreen.js | Metallurgy: makes civic components. Five ranks. |
| profession-01-b | BUILT NOW | shared/trades.js, ui/openworld/tradesScreen.js | Eruption engineering: mend a thermal conduit, for the warden. Five ranks. |
| profession-02-a | BUILT NOW | shared/trades.js, ui/openworld/tradesScreen.js | Archival conservation: makes reference reagents. Five ranks. |
| profession-02-b | BUILT NOW | shared/trades.js, ui/openworld/tradesScreen.js | Cold-chain logistics: steady a failing archive chamber, for the chronicler. Five ranks. |
| profession-03-a | BUILT NOW | shared/trades.js, ui/openworld/tradesScreen.js | Relay maintenance: makes relay conductors. Five ranks. |
| profession-03-b | BUILT NOW | shared/trades.js, ui/openworld/tradesScreen.js | Electrical instrument making: restore a relay without losing its queue, for the chronicler. Five ranks. |
| profession-04-a | BUILT NOW | shared/trades.js, ui/openworld/tradesScreen.js | Hydraulic craft: makes treated water and fiber. Five ranks. |
| profession-04-b | BUILT NOW | shared/trades.js, ui/openworld/tradesScreen.js | Seafaring and aquaculture: share the water between flood and field, for the quartermaster. Five ranks. |
| profession-05-a | BUILT NOW | shared/trades.js, ui/openworld/tradesScreen.js | Stonecutting: makes structural mineral kits. Five ranks. |
| profession-05-b | BUILT NOW | shared/trades.js, ui/openworld/tradesScreen.js | Crystal surveying: brace a crossing and keep it open, for the warden. Five ranks. |
| profession-06-a | BUILT NOW | shared/trades.js, ui/openworld/tradesScreen.js | Instrument making: makes acoustic and sail kits. Five ranks. |
| profession-06-b | BUILT NOW | shared/trades.js, ui/openworld/tradesScreen.js | Sail and glider craft: tune the warning horns and the glider road, for the trainer. Five ranks. |
| profession-07-a | BUILT NOW | shared/trades.js, ui/openworld/tradesScreen.js | Farming and horticulture: makes food and fiber lots. Five ranks. |
| profession-07-b | BUILT NOW | shared/trades.js, ui/openworld/tradesScreen.js | Animal husbandry: make room for the herd and the houses, for the artisan. Five ranks. |
| profession-08-a | BUILT NOW | shared/trades.js, ui/openworld/tradesScreen.js | Alchemy: makes filters and antidotes. Five ranks. |
| profession-08-b | BUILT NOW | shared/trades.js, ui/openworld/tradesScreen.js | Environmental remediation: clean a fouled yard and foul no other, for the quartermaster. Five ranks. |
| profession-09-a | BUILT NOW | shared/trades.js, ui/openworld/tradesScreen.js | Ward maintenance: makes ward and relief kits. Five ranks. |
| profession-09-b | BUILT NOW | shared/trades.js, ui/openworld/tradesScreen.js | Relief and restorative craft: shade a public place for everyone in it, for the oathkeeper. Five ranks. |
| profession-10-a | BUILT NOW | shared/trades.js, ui/openworld/tradesScreen.js | Celestial surveying: makes navigation instruments. Five ranks. |
| profession-10-b | BUILT NOW | shared/trades.js, ui/openworld/tradesScreen.js | Precision load handling: move a heavy instrument through the street, for the chronicler. Five ranks. |
| profession-11-a | BUILT NOW | shared/trades.js, ui/openworld/tradesScreen.js | Secure archival custody: makes sealed record housings. Five ranks. |
| profession-11-b | BUILT NOW | shared/trades.js, ui/openworld/tradesScreen.js | Discreet logistics: return lost records and shield who spoke, for the oathkeeper. Five ranks. |
| profession-12-a | BUILT NOW | shared/trades.js, ui/openworld/tradesScreen.js | Ritual craft: makes ritual implements. Five ranks. |
| profession-12-b | BUILT NOW | shared/trades.js, ui/openworld/tradesScreen.js | Recovery provisioning: support a rite and let nobody pay for another, for the trainer. Five ranks. |
| profession-13-a | BUILT NOW | shared/trades.js, ui/openworld/tradesScreen.js | Stagecraft: makes stage panels. Five ranks. |
| profession-13-b | BUILT NOW | shared/trades.js, ui/openworld/tradesScreen.js | Optical fabrication: show the safe way through a changed stage, for the artisan. Five ranks. |
| profession-14-a | BUILT NOW | shared/trades.js, ui/openworld/tradesScreen.js | Vehicle and mount craft: makes timing and transport fittings. Five ranks. |
| profession-14-b | BUILT NOW | shared/trades.js, ui/openworld/tradesScreen.js | Clockwork maintenance: set a stalled crossing going again, for the warden. Five ranks. |
| profession-15-a | BUILT NOW | shared/trades.js, ui/openworld/tradesScreen.js | Mechanical engineering: makes modular civic actuators. Five ranks. |
| profession-15-b | BUILT NOW | shared/trades.js, ui/openworld/tradesScreen.js | Civic reconstruction: mend a line that works its people too hard, for the quartermaster. Five ranks. |

## Life skills (LIFE_SKILLS_AND_ECONOMY.md)

| Record | State | Where | Note |
| --- | --- | --- | --- |
| life:principles | BUILT NOW | shared/trades.js | Thirty trades, none needed by any road, service or ending. |
| life:progression-and-craft | PART | shared/trades.js, sim/home.js | Inspect, answer, check, deliver; nothing timed; a failure says why and saves half the raw stock and every import; the same batch again teaches less. From Journeyman a batch may be made light, stout or fine: same goods, and the next attuned piece carries it. Fishing is three readings at ten shared waters that rest and refill; five realms have no open water. A realm's animals may live by a home, leave a little, and never suffer by absence. Missing: seasons, breeding. |
| life:supply-graph | PART | crafting.js, docs/canon/tidings.md | Goods keep the canon's numbers. Lots carry no origin. Routes are TIDINGS. |
| life:market-and-ledger | PART | docs/canon/tidings.md | TIDINGS. A second home is a single gold sink; nothing about a home is ever paid twice. |
| life:ownership-and-abuse-prevention | PART | server/lib/validate.js, sim/home.js | The server decides every edit, batch and store. A hall's store holds goods, never coin, and every gift and taking is written in its log. |
| life:public-good-production | BUILT NOW | sim/home.js errand, choose | Fifteen civic services, done by talking, open to any Oath, remembered by the realm. They earn standing and mastery, not coin. |
| life:required-tests | PART | server/test/home.test.js, server/economy.mjs | Conservation, failure floors and recovery are tested. Market simulation is TIDINGS. |
| life:typed-production-closure | PART | server/test/canon-hearth.test.js | Inputs, suppliers and outputs are compared with the canon's file. Fallback grade DIFFERS as above. |
