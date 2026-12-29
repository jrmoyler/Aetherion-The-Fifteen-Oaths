# All Roads through Aetherion

All Roads keeps the existing fifteen realms. It places a district on each of the thirty direct roads, plus Axis Deep in Impulse Foundry and the Cathedral of Want in the Missing Court. The Empty Approach and Heliotrope Gardens remain separate.

## First journey

Open **Journal → All Roads** or **World map → Districts**. Pick a nearby stop, follow it on the compass and use the interaction prompt within 12 metres. Tap a numbered marker on a zoomed map to inspect that stop. Stop following to recover the current campaign objective.

At Lower Eddy, Iven offers two uses for the pear cuttings. One earns stronger local trust and the other builds more favour with travellers. The choice is permanent for that character. The first clue leads to the Glass Weirs, and the next leads to the Lantern Mycelium. A stop visited early can still yield its clue later. Each of the six trails awards 24 gold once.

* Leave the entrance by more than 36 metres and come back. Choose **See what changed** to hear the outcome and bring out the returning company and standards. Nearby chroniclers report developments across both sides of the border.
* Carry one consignment at a time. The destination, payout and next market appear in the journal. Each two-minute watch replenishes stock. Inbound flocks accompany an extra crate. Cargo purchases use the displayed quote, which the simulation checks before charging.
* Reach three favour with a circle to earn an invitation. Members get better road prices and an 8% discount at associated sanctuary merchants. Personal decisions, trust, stock, cargo, rewards and affiliations travel with the save. Co-op companions can make different choices.

## Look closer

Every plate hides a detail. It is no longer told with the decision: a small light marks a spot in the court at the end of the street, and standing there offers the plate's own action, such as **Shine a lantern through the rib**. It pays 5 gold once and fills in **Look closer** in the journal. A character who had already decided before this change keeps the text. The spots are in `shared/district-clues.js`, each on a line that court's trial runs, and the simulation checks the position.

Two trails begin at an estate. **Trails → Begins at The Empty Approach** and **Begins at Heliotrope Gardens** put those on the compass. **Open design sheet** in any district shows its whole plate.

## The courts and their two States

The court at the end of each street is laid out after its atlas plate and has both of the plate's **States**. The first stands until you decide. The second follows over about two and a half seconds, and stays with the character. Some courts also tell the two decisions apart.

| Plate | Before | After |
| --- | --- | --- |
| 01 Lower Eddy | High water, bare pears | The lane drains. The orchard or the ridge is in leaf |
| 02 The Thaw Kilns | The channel is frozen | It runs, and there are flowers at the wall |
| 03 Shared Saddle | Sails furled for the storm | All sails out |
| 04 The Glass Weirs | Silted beds | Clear water and herons |
| 05 The Spare Chair | Lamps out | Lamps lit, a second chair |
| 06 The Parallax Fair | Five mirrors astray | They swing round and the ring is whole |
| 07 The Unlisted Port | Screens drawn back | Screens closed, the cage lowered, the amber lamp |
| 08 The Borrowed Hour | Freight running | Freight at rest, the signal down, the tables lit |
| 09 Axis Deep | Red outage lamps | Blue service lamps |
| 10 The Cathedral of Want | The horned shadow in its halo | It withdraws. Candles, or a broken chair |
| 11 The Walking Quarry | The hand is closed | It opens as a bridge |
| 12 The Cinder Orchard | Ash and shut cones | Yellow flowers and a chick |
| 13 The Aurora Fleet | Ice and runners | Floes and floats |
| 14 The Bone Library | Clouded ice | The mammoth shows |
| 15 Fulgur Race | One course | The raised course is lit |
| 16 Cloud Mercy | Ward | Pennants and lamps |
| 17 The Pearl Below | Day | The spawn glows along the coral |
| 18 The Elder Track | One elder and the prints | The herd and its calf |
| 19 The Sunken Sun | Mirrors astray, a bud | The beam lands and the lotus opens |
| 20 The Kite Parliament | Three kites | The whole flock |
| 21 The Sky Nursery | The calf, its mother far off | She comes in |
| 22 The Silk Mirage | Awnings rolled | Awnings out and lit |
| 23 The Lantern Mycelium | Few spores | Spores, bright threads, a crossing |
| 24 The White Baths | Taps shut | Taps run, lamps, steam |
| 25 The Crimson Hospice | Dark glass | The heart is lit. Lilies, or a procession |
| 26 The Paper Sun | Folded, one fox | Open, two foxes |
| 27 The Starless Inlet | A figure only in the sky | The shore gives back its points |
| 28 The Inverted Ward | Balconies astray | One comes down to your hand |
| 29 The Last Platform | A short stop, a suitcase | A longer stop, the case claimed |
| 30 The Velvet Menagerie | The stag lies down | It stands. The fawn, or the herd |
| 31 The House That Roams | On the move | At rest, round houses set down |
| 32 The Fourfold Mile | Bare hoops | A season to each hoop |

## Inside a district

After choosing a side, walk through the gate. Take the left bend at the Lantern Mycelium. Look for hanging guild signs on the four halls. The book marks the scriptorium, the gear marks the machinist, the bowl marks the supper room and the flask marks the apothecary. Approach a counter and use the normal interaction prompt. Each shift earns 2 gold, with 9 gold for the last one. A seal appears over each completed doorway. Your journal lists the rooms in street order.

The server identifies the hall by position, checks the local decision and rejects duplicate requests. A four-bit mask on the visit stores shifts per character. A missing mask means no shifts completed. Shifts have no effect on campaign completion. The fourth shift brings the total to 15 gold per district.

## The 32 trials

Open **Journal → All Roads → Trials**. Follow a district, stand within 12 metres of its entrance and select **Start trial**. Wait three seconds at the starting position. Run toward the lit dial. For a timed stop, stay inside until the ring fills. The compass and regular objectives return when the trial ends. To leave early, open the active entry and choose **Leave trial**.

* **Fulgur Race** has six wind gates, a storm crown, grandstands and a chequered finish. Run on foot. The sand yachts are parked in the pits.
* **Nine lives of the spindle** takes alternating lifts and bridges through nine Axis Deep galleries. Cross each deck before changing lifts. The express descent returns you from 48.6 metres.
* **Cloud Mercy** boards at the pier. Ride the ship up 16 metres, stock the cabin, check the rigging, signal the pilot and ride back down. The pilot controls the flight path.
* The other 29 routes use individual sequences of turns, stops and delivery points. Each district pays for its first clear and first gold. The best time and run count belong to the character. A slower repeat keeps the best. Challenges never gate the campaign.

The simulation scores ordered positions, elapsed time and holds. The client sends regular movement plus start and quit requests. The deck and its rails move for the local runner. Companions continue to see that runner on the shared ground plane. A live reconnect can rejoin an attempt while its clock runs. A cold save restores records and drops unfinished attempts. Leaving the deck, entering combat, dying and false starts end the attempt.

**Race personal best** shows a blue light following your best run when the matching trace is available in local browser storage. Reduced motion hides the echo and checkpoint bursts. Traces never enter a save or affect scores. The journal shows frame rate, 95th percentile frame time and stalls of 50 ms or more for the last completed attempt on this device during the current session. The counter samples up to 18,000 foreground frame intervals after the countdown and excludes menus. No measurements are sent off device.

## Art review

[Courts 01–16](../qa/all-roads/01-16.jpg) and [17–32](../qa/all-roads/17-32.jpg) show each court before and after the decision, rendered by `game/qa/court-sheet.mjs`.

Earlier sheets: [Lift, race and ship](../qa/all-roads/Stages.jpg) · [Interiors and streets](../qa/all-roads/Guilds.jpg)

These are Three.js inspection renders of the playable district groups in isolation. They use a common sky, flat ground and a fixed light to compare silhouettes and materials. They omit the world terrain, weather, crowds, HUD and surrounding gameplay. The production browser test below captures actual gameplay.

## Scope and reproduction

The World Kit supplied the survey, illustrated plates and story text. Each entrance leads to a graded street, four furnished workshops and a landmark court on the continuous map. The 32 districts share eight lot plans, eight architectural treatments, four trades and a Blender library. The court models interpret the illustrations at street scale: a flat, walkable court stands in for the cliffs, caverns and open water of the paintings. The construction briefs below are art references. Features such as the mirror street and the shadow puppets use authored displays and timed stops.

The glTF files use metres and +Y up, with local +Z facing the surveyed approach. Each entrance has its own model. [The shared workshop library and surface sources](../../game/public/districts/SOURCES.md) provide the pieces instanced in the streets and courts. The gallery, fork and independent lot positions use the same local coordinates as the simulation. The 2.5D collider models walls, furnishings, plinths and walkable paving. The low tier resamples each scan to 512 × 512 before GPU upload and skips ward shadow casting. Reduced motion freezes the animation clock but still updates completed work.

Migrating birds follow realm-to-gate routes outside combat targeting. Their clocks and the economy use the same personal watch. A new camp cannot occupy a district. Previously saved camps are preserved.

Run from the repository root with Node 22.15 or newer. The existing gates were authored with Blender 4.3.2. Use Blender 5.3.1 for the shared kit. Both sets of exports are checked in. Run the browser check with a Playwright Chromium installation or set PLAYWRIGHT_CHROMIUM_EXECUTABLE.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/blender/craft.py
npm run mmo:install
node --test server/test/ward-trials.test.js game/src/core/trialEcho.test.mjs game/src/three/wardStage.test.mjs game/src/three/wardCanopy.test.mjs game/src/three/trialDriving.test.mjs
node --test server/test/districts.test.js game/src/ui/roads.test.mjs game/src/three/roadDistricts.test.mjs game/src/three/wardStream.test.mjs
node --test game/src/three/wardCourts.test.mjs
npm --prefix game run build
npm --prefix game run test:release
node game/test/all-roads.browser.mjs
```

The browser check uses a disposable offline character at Axis Deep and test spawns at the gate and scriptorium. Set ROADS_CAPTURE to a writable directory for screenshots. The route tests sample a 0.47 m radius capsule at roughly 20 cm intervals along the street and into each workspace. The trial driving tests steer the real controller at 60 Hz across all 32 courses with 20 Hz simulation ticks and 250 ms snapshots. Other simulation tests use scripted placement. They check decisions, persistence, co-op isolation, trade and routes independently of campaign completion. They do not measure hardware frame rate or constitute a human playthrough.

## World Kit construction notes

The notes below preserve the original art direction for future extensions. They describe the intended settings beyond the entrances as well as elements already visible.

| Plate | District | Original construction brief |
| --- | --- | --- |
| 01 | Lower Eddy | Use a local water plane and three wet bands. Lock the tower and door sockets before scattering silt. Reserve a high route outside the flood volume. |
| 02 | The Thaw Kilns | Resample the melt channel every 4 m. Alternate ice drawers and hot flues. Use channel distance for frost. Keep a 3 m dry stair above the grates. |
| 03 | Shared Saddle | Resample a sagging deck curve at 2 m. Lock its ends. Bind sail tips to wind strength and leave the rock passage static. |
| 04 | The Glass Weirs | Drop four isolated beds by 1.2 m each. Instance ribs around each dome. Use pool state for floats, plant health and perch occupancy. |
| 05 | The Spare Chair | Repeat 4 m colonnade bays. Keep a 2 m aisle around the rain court. Seed place settings by guest and slide wet seats under cover. |
| 06 | The Parallax Fair | Array twelve arcs around a fixed pivot. Hinge five panels. Author one seated sightline and a daylight tracing so the clue survives low reflection settings. |
| 07 | The Unlisted Port | Route water from inlet to outfall. Snap a crane rail to the rock ledge and test sightlines behind cloth panels every 3 m. Reserve a fixed upper gallery. |
| 08 | The Borrowed Hour | Keep wagon and freight curves independent. Place trestles at 8 m intervals. Drive the pendulum and semaphore from the brake state. |
| 09 | Axis Deep | Cut a cylindrical shaft into nine decks at 5.4 m pitch. Wrap three induction rings around a 34 m spindle. The landing and spiral remain fixed when transit stops. |
| 10 | The Cathedral of Want | Keep a 4.26 m causeway between paired arches. Separate the chair from the rising mask. Use an authored reflection cue and a split halo to telegraph the attack. |
| 11 | The Walking Quarry | Shape a palm terrace and five joint chains. Parent only the optional bridge to a finger. Sample shaft depth for basalt bands. Keep a fixed cliff stair behind the thumb. |
| 12 | The Cinder Orchard | Branch six scaffold limbs from each trunk curve. Use separate burn and regrowth masks. Lock one nest socket above the public path. Scatter flowers only on cooled ash. |
| 13 | The Aurora Fleet | Lay a fixed ice-edge walkway. Sample wind at each buoy on two race curves. Switch blade and float collections at the same hull socket. Preserve the station window. |
| 14 | The Bone Library | Carve three ice shells around the fossil. Keep tusk rings authored. Instance drawers every 1.5 m along a timber ledge. Switch between clouded and clear ice cards. |
| 15 | Fulgur Race | Bank a closed spline through six wind gates. Keep the pit disconnected from racing collision. Branch glass from fixed strike sites. Swap flags before opening the storm shelter. |
| 16 | Cloud Mercy | Loft a ribbed silk envelope over a rigid gondola. Pin the ramp at the pier and limit ship sway during boarding. Keep an inland clinic open while the ship is away. |
| 17 | The Pearl Below | Sweep a logarithmic spiral around a dry central tube. Place convex glass panels between opaque ribs. Use projected caustics and one scripted whale path outside the hull. |
| 18 | The Elder Track | Author a wide herd curve, a narrow calf branch and a raised refuge. Project footprint decals onto stone. Mask vines away from the sightline between the track and the ford. |
| 19 | The Sunken Sun | Stack inward terraces at 1.8 m drops. Snap three keyed reflectors to authored pivots. Use visible shafts and tactile alignment marks. Keep a shaded perimeter ramp. |
| 20 | The Kite Parliament | Drive bamboo frames from anchored line curves. Keep the display flock separate from the four interactive reels. Use line tension, ribbon angle and raised marks as redundant cues. |
| 21 | The Sky Nursery | Sweep tapered fabric wings over a jointed spine. Sample lift along two migration splines. Anchor the cradle to rock, with a fixed alternative lookout and captioned calls. |
| 22 | The Silk Mirage | Lay wagon sockets along a dune contour. Hinge two awning widths per axle. Use a fixed false street behind one angled mirror. Anchor the true stall by its cast shadow. |
| 23 | The Lantern Mycelium | Scatter caps on damp concave ground. Pin the nursery and three trail forks. Grow network curves between roots. Couple emissive spores to cap opening, with a still mode. |
| 24 | The White Baths | Offset nested pool contours and close each lip before filling. Anchor taps to retaining walls. Control steam by temperature and conceal no walkable edges behind mist. |
| 25 | The Crimson Hospice | Loft a ribbed glass heart around a central court. Place iron stilts on the marsh bed. Split warm window occupancy from named visitors. Preserve a raised pedestrian entry. |
| 26 | The Paper Sun | Pleat a sphere around a mast. Rotate shutter cards on local hinges. Bake the fox projection onto keyed receivers. Match the lantern socket to the village’s existing scale. |
| 27 | The Starless Inlet | Project a dark disk onto the water surface only. Limit lensing to a narrow rim. Place three survey anchors on the stair. A tactile sky chart repeats the mismatch. |
| 28 | The Inverted Ward | Mirror a street collection across a horizontal plane. Break symmetry at one attic. Keep collision on the lower lane. Use pivoting stage flats to simulate the handoff. |
| 29 | The Last Platform | Assign the ghost train a separate rail spline. Align each door with a refuge bay. Freeze droplets only inside the canopy. Keep a permanent underpass clear of the track. |
| 30 | The Velvet Menagerie | Rig five control strings to independent sockets on a jointed stag. Put the stage lift on a separate track. Keep the audience aisle and orchestra exits outside its sweep. |
| 31 | The House That Roams | Drive six foot contacts along a slow herd path. Keep the home level on a separate saddle pivot. Swap to camp sockets at rest. Fix a courier post at both ends. |
| 32 | The Fourfold Mile | Place four gates at 11 m intervals. Couple each to a local season mask. Prebake hinge angles and leaf cards. Leave the main deck static while the set rotates. |
