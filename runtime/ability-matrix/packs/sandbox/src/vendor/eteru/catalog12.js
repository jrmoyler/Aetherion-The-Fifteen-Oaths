/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
//#region src/packs/babylon/catalog.js
function babylonCatalog() {
	const ink = {
		sun: "Light 34102a ffa427 fff4ad",
		indigo: "Cosmos 120731 6757ed 7ffff8",
		ruby: "Blood 35041d e41853 ffc34e",
		sky: "Air 04295b 20beee eed9ff",
		dusk: "Shadow 21063f 9839dc ff9883",
		oasis: "Water 022647 08baba d6ffa3",
		brass: "Metal 310b0a d27232 ffe7a5",
		spark: "Lightning 151362 376cf7 ccfdff",
		ash: "Earth 250927 9b523a f8ca61",
		fire: "Fire 590722 ff4917 ffe15a",
		rose: "Arcane 380540 ee488e fffacd",
		silver: "Ice 101c47 7aabff d7fdff",
		jade: "Nature 012338 11bc85 eefa8c",
		pearl: "Light 332571 f98dcc fffbdf"
	};
	return `sun 6.7 sun lance crater|Zenith Awakening|A solar lens opens overhead and drives a lance into a growing crater.
indigo 7.3 fault braid petals|Aeon Fissure|Dark matter ribbons braid across a fissure and scatter stellar petals.
spark 4.7 twins zig fence|Storm Border|Lightning bridges two gates and seals the contact with a wall of sparks.
oasis 6.4 tidal arch wave|Tidal Bridge|An arch of water bridges two eddies and rolls out in waves.
ruby 5.3 iris bite cuts|Nightbite|A red eye drives two fangs of light forward and leaves diagonal scars.
brass 6.9 locks chain prison|Command of Fetters|Giant links leap from the locks and snap a cage shut.
rose 5.7 lily flute petals|Lily of the Spheres|Gate petals channel power through spinning hoops to flower again below.
dusk 7.2 abyss spiral well|Throat of the Void|A narrowing helix of energy sinks into a gravity well.
sky 5.9 kite arc wings|Herald in Flight|A curved blade descends from a crystal shield and unfurls wings.
fire 5.4 furnace drill lava|Foundry Heart|Furnace rings fire a drill and open molten seams.
silver 5.1 spire refract shard|Ice Dispersion|A tower tip refracts a beam and grows ice spires at its focus.
ash 6.5 steps rake wall|Sand Stair|A beam rakes the stepped shrine and raises a wall of sand.
jade 6.3 roots vein tree|Heartbeat of the Grove|Roots carry light into the earth and sprout branches on impact.
pearl 8.1 moon orbit halo|Perigee|A moon guides orbiting sparks into a great luminous corona.
indigo 7.4 eclipse cut rift|Eclipse Fracture|The eclipse rim cuts the horizon and tears open a long window into space.
sun 5.2 horns spear cross|Golden Meridian|Horns catch a spear of light that marks the compass on impact.
ruby 6.2 pendulum pendulum net|Pendulum of Debt|A chain swings overhead and casts a net of bindings.
oasis 7.7 basin rain wave|Sea Above the Sands|An inverted basin rains down and pushes waves beyond its rim.
spark 4.2 pylons zig crown|Between Obelisks|An arc leaps between spires and raises a crown of bolts.
dusk 6.8 wheel ribbon veil|Veil of Omens|A wheel unwinds shadow into a curtain suspended in air.
sun 6.1 locks spear crater|Gate Cannon|Locks brace a long spear and recoil carves a circle into the ground.
brass 5.2 horns chain wall|Copper Bastion|A chain jerks the gate horns and pulls battlements from the soil.
dusk 6.7 fault bite prison|Chasm Jaws|A fault parts two fangs to close a prison of darkness.
fire 5.8 twins drill cross|Twin Burners|Twin hot vents twist fire into a scorched cross.
sky 4.9 sun rake wings|Solar Wind|The sun sweeps the ground and kicks up fans of wind.
silver 6.6 kite orbit shard|Frost Mirror|Particles orbit a mirror and crystallize into blades.
rose 6.5 iris vein tree|Eye of the Tree|An iris sends out luminous nerves which branch into a canopy.
oasis 5.6 abyss flute well|Abyss Bell|Rings of vibration descend into a second whirlpool and vanish underwater.
spark 4.6 wheel refract fence|Sky Commutator|A wheel splits lightning into wires that raise a palisade.
indigo 7.1 lily cut halo|Solstice Bloom|Petals part around a cosmic cut and release a halo.
ash 6.4 furnace rain lava|Crustfall|Heavy drops fall from a furnace and draw lava from the cracks.
jade 6.7 steps spiral petals|Garden Terraces|A vine winds around terrace steps and explodes into petals.
ruby 5.5 spire pendulum cuts|Needle of Judgment|A needle swings beneath a tower and slashes the air on a diagonal.
pearl 7.5 tidal ribbon veil|River Mist|A current lifts a luminous ribbon into a wall of mist.
sun 6.8 pylons braid net|Noon Loom|Two pillars weave gold strands into a net above the target.
dusk 8.1 moon arc rift|Moonbreak|A crescent follows the moon and tears the night along its edge.
sky 6.7 roots arch wave|Wellspring of Clouds|An arc of wind leaps from roots and clears dust in low waves.
rose 7.7 eclipse lance crown|Dusk Sceptre|An eclipse drives a lance into a crown of igniting jewels.
brass 6.4 pendulum rake wall|Bronze Ram|A pendulum sweeps low and triggers a line of battlements.
oasis 6.5 basin zig well|Storm Well|A discharge travels from a basin into a collapsing well.
indigo 8.2 fault orbit rift|Rend the Firmament|Planetary orbits draw fractured edges into a new passage between worlds.
sun 7.1 sun flute crown|Morning Trumpets|Light travels through flaring hoops and ignites the points of a crown.
dusk 6.3 iris chain well|Pupil of the Abyss|An eye casts a linked anchor that draws the target into a vortex.
jade 5.8 lily refract tree|Lotus Veins|Light refracted through a calyx unfolds branches below the bloom.
fire 6.2 locks rain crater|Siege Furnace|Locks release glowing hail and break the ground into rings.
silver 5.3 abyss zig shard|Glacial Fault|An ice vortex sparks and throws sharp crystals upward.
rose 7.3 moon braid veil|Night Stitches|The moon braids two seams of light and suspends a soft veil.
brass 6.1 steps bite prison|Temple Trap|Fangs spring from stone steps and lock into bars.
spark 4.8 twins cut cuts|Charge Horizon|Tension between gates snaps into a series of cuts.
sky 7.3 kite spiral wings|Wandering Compass|A spiral descends from a diamond and parts the air into two wings.
ruby 6.5 wheel pendulum prison|Wheel of Penitence|A red pendulum thread falls from a wheel and closing ribs block escape.
oasis 7.3 spire ribbon wave|Tower Cascade|A winding river spills from a spire and ripples the surface below.
ash 6.8 horns arch lava|Caldera Gate|A fire arc erupts from horned gates and opens glowing seams in the earth.
sun 5.4 tidal spear net|Fisher’s Net|A spear pierces the tide and pulls a golden net behind it.
dusk 7.9 basin orbit halo|Midnight Observatory|Celestial bodies orbit above a bowl and form a luminous ring.
indigo 6.7 roots drill rift|Root of Dimensions|A rotating core pierces tangled roots and opens another fissure.
brass 5.6 eclipse chain cross|Lock the Sun|A chain descends from an eclipse to pin a cross to the ground.
pearl 6.6 pylons arc petals|New Moon Arc|A blade glides between pillars and leaves bright petals in its wake.
jade 5.9 pendulum vein tree|Seed in Motion|A pendulum scatters glowing seeds that sprout branches.
spark 4.1 furnace lance fence|High Voltage|A straight pulse from the furnace excites a vibrating electric curtain.
sky 6.2 locks arch wings|Gale Release|Chains give way and a bow of wind strikes and spreads wings.
fire 5.2 iris drill lava|Volcanic Eye|A jet from the pupil bores into the crust and releases magma.
dusk 7.6 sun cut veil|Last Light|A slash below the sun lifts a veil of dying rays.
sun 6.5 fault rain crown|Coronation of the Sky|Rays fall from a rift and meet on the tips of a crown.
rose 5.8 twins spiral petals|Double Rose|A spiral emerges between twin roses and casts petals outward.
silver 5.5 wheel braid shard|Frost on the Spokes|Twin streams of frost curl around an axle and shatter into crystals.
brass 6.7 moon chain net|Moon Hunt|A chain lowers from the moon and stretches a snare above the earth.
ruby 5.6 lily zig cuts|Voltage Thorns|Lightning leaps from a bloom to carve thornlike traces.
oasis 6.9 kite rain well|Mirror Rain|A prism seeds rain across a collapsing mirror of water.
indigo 8.4 abyss refract halo|The Long Return|Light splits around an abyss and reunites on a distant orbit.
sun 7.2 steps flute wall|Procession of Light|Luminous hoops flow down a temple stair and raise a gold wall.
jade 6.3 tidal vein tree|River Forest|Green veins flow from a delta and branch skyward where they meet.
spark 4.5 horns zig cross|Storm Fork|A fork attracts a bolt and sends energy in four directions.
ash 6.5 spire rake crater|Colossus Furrow|A tower beam ploughs the earth and traces a deep crater.
pearl 7.7 roots orbit petals|Garden Stars|Pearls of light orbit roots and bloom in motion.
dusk 7.3 pendulum bite rift|Rift Bell|A pendulum swings a pair of blades that bite a window into the night.
fire 5.1 pylons spear lava|Incandescent Rods|Two conductors launch a fiery spear to open a lava field.
oasis 6.1 furnace arch wave|Steam Pressure|An arc of steam erupts from a furnace and sends pressure waves along the ground.
sky 6.8 eclipse ribbon wings|Eclipse Feathers|A ribbon spills from beneath an eclipse and splits into flight feathers on contact.
rose 7.2 basin pendulum net|Scales of Dreams|A pendulum measures the sway of a bowl and casts a web.
brass 6.8 sun chain prison|Iron Day|Fetters fall from a burning circle and a cell closes over the mark.
silver 6.3 fault refract shard|Fault Prism|An icy fissure bends light and rebuilds itself from sharp needles.
indigo 8.6 twins orbit rift|Binary Horizon|Two distant worlds set matter in orbit and open a third passage.
pearl 7.4 iris flute halo|Dawn Pupil|A train of rings passes through an open eye and the last hangs in the sky.
spark 5.1 lily lance fence|Tesla Bloom|A flower focuses power into one discharge to ignite a row of secondary arcs.
ruby 5.5 locks cut cuts|Severed Oaths|A diagonal slash parts links and leaves sharp red marks.
fire 6.1 abyss bite crater|Fire Funnel|A vortex drops twin tongues of fire to burn a single crater.
sun 7.3 wheel spiral crown|Revolving Diadem|A gold spiral emerges from rotating machinery to raise a diadem.
ash 6.4 kite drill wall|Desert Wedge|A wedge screws into soil and raises a row of stone blocks.
jade 6.8 moon rain tree|Night Sowing|Branches of a sleeping tree ignite beneath lunar rain.
dusk 7.5 tidal pendulum veil|Shadow Lullaby|The tide lifts a pendulum weight and unfurls a dark curtain.
brass 6.6 roots chain cross|Earth Anchor|A chain sprouts from roots and anchors at a crossing of force lines.
spark 4.9 steps zig fence|Step Voltage|A spark hops down steps and reaches a luminous fence.
oasis 7.3 horns ribbon wave|Delta Horns|A ribbon of water spills between horns and glitters on successive waves.
rose 7.4 furnace braid petals|Alchemist’s Rose|A furnace braids two metals into an alloy of light that blooms on impact.
sky 6.3 pendulum arc wings|Pendulum Flight|A swinging blade lifts air into fans of feathers.
ruby 5.9 pylons bite net|Crimson Snare|Two fangs leap past pillars and unravel a crimson net.
indigo 8.8 basin spiral well|Ocean of Galaxies|A spiral current joins a cosmic basin to the abyss beneath it.
sun 7.9 spire spear crown|Tower of a Thousand Suns|A golden tower throws a spear that lights the beacons of a crown.
indigo 9.2 eclipse drill rift|The Vault Breaks|An eclipse focuses a spiral cannon and tears a second sky beneath the first.`.trim().split("\n").map((line, variant) => {
		const [code, short, name] = line.split("|");
		const [key, duration, source, flight, impact] = code.split(" ");
		const [element, ...colors] = ink[key].split(" ");
		return {
			id: 4401 + variant,
			cat: "astral-arsenal",
			kind: "babylon",
			short,
			name,
			colors: colors.map((x) => "#" + x),
			mods: [],
			size: 1,
			energy: 1,
			duration: +duration,
			loop: false,
			variant,
			element,
			scaleTag: +duration > 6.2 ? "epic" : "medium",
			inspiration: "Astral Arsenal",
			influence: "Astral Arsenal",
			source,
			flight,
			impact
		};
	});
}
//#endregion
export { babylonCatalog as t };
