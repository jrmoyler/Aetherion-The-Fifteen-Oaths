/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
//#region src/packs/biome/catalog.js
function biomeCatalog() {
	const dyes = {
		glow: ["Nature", "061836 0ab0a6 bbffb8"],
		pollen: ["Nature", "232003 9bd143 fff39d"],
		moss: ["Nature", "022229 33ac60 e5ffab"],
		orchid: ["Nature", "271156 bf5dda ffc8c0"],
		rose: ["Nature", "52152c f26080 ffe395"],
		sea: ["Water", "061b49 007aae 88fcff"],
		teal: ["Water", "041335 09ad9e c2fff8"],
		foam: ["Water", "0a2238 2e92b8 eefaff"],
		snow: ["Ice", "082451 80d3ff eefcff"],
		air: ["Air", "22365c 86bbc6 fffce9"],
		sand: ["Earth", "351809 c68d55 fce1ac"],
		rock: ["Earth", "18132b 957463 f5d695"],
		lava: ["Fire", "420e0a f55a11 ffc478"],
		fire: ["Fire", "600f08 fc7511 fff5a1"],
		sun: ["Light", "693205 ffa529 fff9cf"],
		sky: ["Lightning", "23124f 576dff c4f2ff"],
		violet: ["Arcane", "210942 9547ed ffa483"],
		poison: ["Poison", "142814 87cd19 eaff83"],
		eclipse: ["Shadow", "110c2f 6442b7 f4b2f6"],
		star: ["Cosmos", "180a29 6455bd 52feec"],
		iron: ["Metal", "141c35 6787ad ffe6ac"]
	};
	return [
		[
			"Heart of the Lightbloom",
			"Root veins unfold a luminous flower and spores lift off the stamens.",
			"glow",
			5.2,
			"creep:0:72 lotus:13:91 stamen:27:99 swarm:48:100"
		],
		[
			"Night Canopy",
			"Two trunks meet overhead and lower luminous vines.",
			"orchid",
			-7,
			"trunk:0:79 arch:15:84 hanging:35:100"
		],
		[
			"Carnivore Chalice",
			"A maw of shoots snaps shut and spits venom.",
			"poison",
			3.65,
			"fern:0:69 jaws:13:80 spit:45:99"
		],
		[
			"Seed Memory",
			"Seeds descend in spirals before a grove of light sprouts.",
			"pollen",
			5.8,
			"fall:0:46 creep:22:90 grove:31:100"
		],
		[
			"Underground Accord",
			"Mycelium transmits light pulses between fungal colonies.",
			"glow",
			-5.7,
			"grove:0:80 mushroom:14:100 web:24:93:.83"
		],
		[
			"Pollinator Mantle",
			"Leaves shelter a circling swarm pierced by a golden pollen trail.",
			"pollen",
			-4.9,
			"hood:0:100 swarm:8:93 lance:23:82:.8:25"
		],
		[
			"Orchid Falls",
			"Hanging flowers shed petals in a cascading veil.",
			"orchid",
			5,
			"hanging:0:80 spray:18:75:.82:180 petals:38:100"
		],
		[
			"Briar Passage",
			"Two thorned arms untangle to release a wave of green.",
			"moss",
			4.4,
			"braid:0:68 arch:15:88 tide:45:100"
		],
		[
			"Leaf Constellation",
			"Luminous branches span a star map between leaves.",
			"star",
			-6.7,
			"branch:0:95 lattice:14:89:.87 fern:33:99:.85"
		],
		[
			"Final Fruit",
			"A hanging pod ripens, ruptures and scatters a crown of light.",
			"rose",
			5.8,
			"tether:0:68 cocoon:11:72 burst:49:98 crown:61:100"
		],
		[
			"Bamboo Fist",
			"Bundled bamboo bends and springs forward like a drawn bow.",
			"moss",
			2.45,
			"grove:0:58 bow:12:70 dart:39:89 shards:56:100"
		],
		[
			"Thorn Reprisal",
			"Low thorns guide two counter-rotating slashes.",
			"poison",
			2.95,
			"spine:0:86 sickle:18:64 twin:38:94"
		],
		[
			"Vine Cast",
			"A coiled vine shoots out, catches and snaps back.",
			"glow",
			3.1,
			"coil:0:47 whip:13:79 snare:51:97"
		],
		[
			"Root Cradle",
			"An earthen basket grows to absorb incoming bolts.",
			"pollen",
			3.9,
			"basket:0:100 dart:10:53:.74:15 inward:30:89"
		],
		[
			"Bark Wound",
			"A trunk splits to expose a pulsing seam of resin.",
			"sun",
			4.15,
			"trunk:0:92 cut:23:68:.84:25 split:37:100"
		],
		[
			"Spider Ambush",
			"A web shrinks around a spinning target and fires fine needles.",
			"eclipse",
			3.74,
			"web:0:83 spiral:14:58:.55 needles:36:100"
		],
		[
			"Fern Rake",
			"A fern fan folds into a scythe sweeping across the clearing.",
			"moss",
			3.35,
			"fern:0:63 claw:21:74 sickle:44:100:1.04:-14"
		],
		[
			"Scarlet Trap",
			"Converging petals strike the earth and become a cage.",
			"rose",
			3.75,
			"petals:0:57 crash:19:65 basket:41:99"
		],
		[
			"Kernel Split",
			"A seed of compressed green energy splits into branching spears.",
			"pollen",
			3.25,
			"inward:0:48 cocoon:9:60:.61 fork:38:91 shards:56:100"
		],
		[
			"Green Surge",
			"A leafy crest rolls over a mat of tangled roots.",
			"glow",
			4.45,
			"creep:0:98 tide:9:82 frond:27:94 petals:43:100"
		],
		[
			"Manta Sail",
			"Two rippling fins rise from foam and dive into crossing wakes.",
			"teal",
			4.88,
			"surf:0:63 wing:10:84 wakes:42:100"
		],
		[
			"Abyssal Bell",
			"A glowing bell rises on jellyfish tendrils, spilling plankton.",
			"sea",
			-6.2,
			"bell:0:100 hanging:12:88:.84 swarm:27:97:.76"
		],
		[
			"Instant Reef",
			"A watery trident forks into coral branches and bubbling fountains.",
			"rose",
			5.3,
			"trident:0:65 branch:13:93 spring:40:100:.8"
		],
		[
			"Abyssal Shelf",
			"A tabletop of water rises and splits under a falling torrent.",
			"foam",
			4.2,
			"shelf:0:81 cataract:18:68 crash:39:91 spray:52:100:.8"
		],
		[
			"Nautilus Scroll",
			"Water outlines a shell cross section before a jet escapes.",
			"sea",
			3.86,
			"spiral:0:83 rib:11:66 whip:45:100:1:-28"
		],
		[
			"Current Core",
			"An updraft lifts twining strands over a luminous channel.",
			"glow",
			-6.3,
			"wakes:0:93 helix:13:88 veil:25:99:.82:17"
		],
		[
			"Breathing Atoll",
			"A broken reef draws in water and releases it in broad arches.",
			"teal",
			5.9,
			"crown:0:98 inward:8:54 fountain:36:100"
		],
		[
			"Tail Slap",
			"A sweeping fin cuts the surface and throws up a V of spray.",
			"foam",
			2.9,
			"tide:0:51:.67 fan:17:65:.93:85 wakes:33:88 spray:46:100"
		],
		[
			"Plankton Spark",
			"A pulse skimming the seabed divides a luminous shoal.",
			"glow",
			3.5,
			"shoal:0:92 split:20:57:1:90 burst:37:100:.61"
		],
		[
			"Lagoon Glass",
			"Sharp edges rise from a glassy pool and rain back down.",
			"snow",
			4.26,
			"pool:0:90 shards:13:71 needles:37:100:1:180"
		],
		[
			"Water Knot",
			"Opposing jets tie a knot and cinch it tight.",
			"sea",
			3.3,
			"twin:0:66 knot:15:87 inward:43:100:.72"
		],
		[
			"Tidal Ram",
			"A crest twists into a horizontal drill that bursts into foam.",
			"foam",
			2.84,
			"tide:0:52 auger:14:71 fan:43:98:.86:-75"
		],
		[
			"Flood Barrier",
			"A column raises a curtain that drains in vertical sheets.",
			"teal",
			4.7,
			"spring:0:67 veil:13:87 cataract:39:100"
		],
		[
			"Monsoon Mirror",
			"Upward rain feeds a lens that discharges toward the earth.",
			"sea",
			4.1,
			"needles:0:55 hood:18:77 crash:39:100"
		],
		[
			"Deepwater Lance",
			"Braiding currents forge a blade with a twisted tip.",
			"teal",
			3.28,
			"wakes:0:70 braid:9:67:.68 lance:28:91:.97:31 spit:52:100"
		],
		[
			"Storm Reversal",
			"A watery scythe breaks halfway through its swing and returns diagonally.",
			"foam",
			2.7,
			"sickle:0:63 break:17:72 cut:42:98"
		],
		[
			"Rain Eater",
			"Rain funnels into a whirlpool and erupts through its throat.",
			"sea",
			4.3,
			"rain:0:62 pool:14:89 twister:39:99"
		],
		[
			"Subsurface Tremor",
			"Submerged fractures spawn a row of geysers.",
			"foam",
			3.7,
			"pool:0:81 fissure:12:69 geysers:28:99"
		],
		[
			"Surf Bow",
			"Foam bends into a drawn bow that fires a fan of droplets.",
			"sea",
			3.2,
			"surf:0:63 bow:17:72 needles:39:100:1:-80"
		],
		[
			"Downpour Bridge",
			"Two fountains meet in midair and form an overflowing span.",
			"teal",
			5.1,
			"geysers:0:75 arch:18:91 cataract:50:100:.83"
		],
		[
			"Fault Plates",
			"Stone strata slide past a fault and lift debris.",
			"rock",
			3.65,
			"fissure:0:74 plates:13:84 shards:47:99:.8"
		],
		[
			"Basalt Flight",
			"Jagged columns leave the ground to form suspended islands.",
			"rock",
			-6.5,
			"spine:0:74 islands:17:90 fall:31:100:.67"
		],
		[
			"Iron Filings",
			"Metal filings trace magnetic lines, then assemble into blades.",
			"iron",
			4.18,
			"field:0:73 braid:9:58 trident:42:100"
		],
		[
			"Gorge Jaws",
			"Rock wedges thrust inward and snap over their target.",
			"sand",
			3.6,
			"plates:0:68 jaws:13:88:1:90 crush:47:100"
		],
		[
			"Sandglass",
			"Suspended sand drains through a vortex into dunes.",
			"sand",
			-5.7,
			"glass:0:98 fall:21:83:.72 dunes:35:100"
		],
		[
			"Echo Cavern",
			"Cavern ribs answer successive tremors with light.",
			"iron",
			4.77,
			"rib:0:95 arch:15:83 tremor:37:100"
		],
		[
			"Comet Boulder",
			"A boulder ignites a tail that scatters at impact.",
			"lava",
			3.6,
			"cocoon:0:61:.83:-42 comet:11:74 crush:46:100"
		],
		[
			"Rampart Breaker",
			"A sideways blow fractures an earthen rampart into falling layers.",
			"rock",
			3.72,
			"grove:0:73 lance:15:54 split:26:67 rain:38:98"
		],
		[
			"Dune Serpent",
			"A ridge ripples under sand, trailing a fan of grains.",
			"sand",
			4.25,
			"dunes:0:97 spine:19:74 spray:34:100:1:-30"
		],
		[
			"Stone Funnel",
			"Curved slabs spiral inward and disappear into a fissure.",
			"rock",
			4.21,
			"islands:0:64 auger:12:86:.74:90 fissure:44:100"
		],
		[
			"Feathers of the Gale",
			"Wind spreads wings whose flight feathers detach and cut the air.",
			"air",
			4.4,
			"wing:0:68 frond:8:66:.7 sickle:33:73 needles:39:100:.91:40"
		],
		[
			"Basin Gust",
			"A rolled cloud crosses a basin and abruptly sinks.",
			"foam",
			4.06,
			"hood:0:69 coil:12:58:1:81 crash:37:89 surf:57:100"
		],
		[
			"Vacuum Cage",
			"Ribs of air lock around a dying vortex.",
			"air",
			3.48,
			"twister:0:68 basket:15:93 rib:24:76:.82 inward:45:100"
		],
		[
			"Dive Wake",
			"A diving spiral accelerates and shears off above ground.",
			"air",
			2.4,
			"comet:0:57 helix:7:65:.82:180 wakes:37:100"
		],
		[
			"Wind Switch",
			"A crosswind splits a stream and sends both halves upward.",
			"foam",
			3.13,
			"lance:0:61 split:17:58:.85:90 fork:38:100"
		],
		[
			"Updraft Well",
			"Air steps lift leaves that drift down behind a wind wall.",
			"pollen",
			-5.92,
			"stairs:0:91 leaves:7:84 veil:28:100"
		],
		[
			"Ravine Whistle",
			"A narrow blast bores through a ribbon of mist.",
			"air",
			3.53,
			"veil:0:88:.9:12 auger:16:65:.84:-15 bow:40:93:.72:180"
		],
		[
			"Thermal Passage",
			"Two opposing thermals rotate a knotted stream.",
			"sun",
			-6.72,
			"geysers:0:89 knot:17:83 helix:30:100:.75"
		],
		[
			"Desert Wind",
			"A crescent strips sand off dunes and turns into a wall of dust.",
			"sand",
			4.82,
			"dunes:0:75 sickle:12:62:.88:24 veil:36:100"
		],
		[
			"Isobar Slice",
			"Four air layers separate ahead of a horizontal strike.",
			"air",
			2.6,
			"shelf:0:56 field:8:70 cut:37:90:1:-33"
		],
		[
			"Flame Temple",
			"Embers raise burning steps beneath an arch of fire.",
			"fire",
			5.14,
			"creep:0:71 stairs:13:92 arch:29:98 plume:40:100:.67"
		],
		[
			"Lightning Division",
			"An electric charge races through roots and bolts upward.",
			"sky",
			2.87,
			"bolt:0:49:1:180 creep:17:67 fork:30:88 burst:45:100:.66"
		],
		[
			"Furnace Throat",
			"Lava plates part above a billowing tongue of flame.",
			"lava",
			4.55,
			"plates:0:78 split:11:74 plume:21:93 spit:47:100:1:18"
		],
		[
			"Ember Talon",
			"Burning talons seize and drag a braid of embers.",
			"fire",
			3.12,
			"claw:0:64 snare:14:71 braid:35:98:.81:74"
		],
		[
			"Double Corona",
			"Opposing plasma coronas fire arcs into a central collision.",
			"sky",
			4.36,
			"crown:0:78 crown:12:82:.8:180 bolt:31:71:1:66 burst:46:99"
		],
		[
			"Forest Fever",
			"Fire crosses thin branches and scatters burning leaves.",
			"lava",
			4.8,
			"branch:0:87 frond:10:57 leaves:30:100"
		],
		[
			"Storm Hunt",
			"Lightning chases sky trails and meets in a closing trap.",
			"sky",
			3.41,
			"shoal:0:56 bolt:12:74:.83:-64 snare:34:97"
		],
		[
			"Fire Sowing",
			"Arcing shots ignite a row of fires.",
			"fire",
			4.1,
			"spit:0:69:.97:31 fissure:24:84 geysers:40:100:.72"
		],
		[
			"Thunder Spine",
			"Plasma barbs line a discharge before it shatters.",
			"sky",
			3.63,
			"bolt:0:72 spine:15:68:.8:90 shards:43:99"
		],
		[
			"Rebirth Mantle",
			"A charred husk opens above a burning wing and scatters into sparks.",
			"sun",
			5.6,
			"cocoon:0:64 wing:19:89 plume:31:84:.75 burst:51:100"
		],
		[
			"Frozen Root",
			"Frost crosses the soil and seals vines in crystal.",
			"snow",
			4.41,
			"creep:0:76 braid:14:67 prism:38:100"
		],
		[
			"Hail Hammer",
			"Hailstones strike a shield and ricochet outward.",
			"snow",
			3.62,
			"rain:0:74 hood:11:78 burst:30:99:.86"
		],
		[
			"Icicle Organ",
			"Opposing icicles frame a travelling sound wave.",
			"snow",
			-5.54,
			"spine:0:93 spine:12:89:.8:180 tremor:21:100:.8:18"
		],
		[
			"Glass Trail",
			"Drifting feathers freeze into steps and disintegrate in their wake.",
			"snow",
			4.51,
			"leaves:0:64 stairs:13:82 break:47:100"
		],
		[
			"Healing Needle",
			"A narrow ray stitches light strands together and sprouts a leaf.",
			"moss",
			3.92,
			"lance:0:61:.8:90 lattice:13:71:.7 fern:34:99:.82"
		],
		[
			"Restoration Dew",
			"Dew slides down a closed bud before a canopy of leaves unfurls.",
			"glow",
			5.21,
			"cocoon:0:74 rain:12:62:.6 lotus:31:87 hood:49:100:.87"
		],
		[
			"Milk Mist",
			"Pinpricks of light pass through a veil and gather at a single point.",
			"foam",
			4.04,
			"veil:0:93 needles:10:64:.61:-41 inward:33:100"
		],
		[
			"Bay Pulse",
			"A pulsing inlet fires fountains along a returning wave.",
			"teal",
			-5.84,
			"pool:0:93 tremor:9:74 fountain:23:100"
		],
		[
			"Moon Relay",
			"A crescent lowers silver threads into a living spring.",
			"star",
			5.2,
			"sickle:0:86:.83:-31 tether:14:74 spring:32:100:.78"
		],
		[
			"Pollen Ward",
			"A swarm folds into a layered shield that sprouts tendrils.",
			"pollen",
			-5.49,
			"swarm:0:94 basket:13:83 frond:21:100:.8"
		],
		[
			"Forest Lungs",
			"A tree crown inhales dust and exhales it through twin vents.",
			"moss",
			5.7,
			"inward:0:53 trunk:6:84 hood:18:79 geysers:42:100"
		],
		[
			"Star Spores",
			"Radiant caps release spirals of suspended dust.",
			"star",
			-6.65,
			"mushroom:0:98 spiral:18:74:.86:19 swarm:21:93"
		],
		[
			"Island Migration",
			"Rocks drift above treetops, trailing a mesh of roots.",
			"glow",
			-7.6,
			"islands:0:97 hanging:11:88 grove:23:100:.69"
		],
		[
			"Conductor Tree",
			"Lightning races down branches and magnetizes the trunk.",
			"sky",
			4.1,
			"trunk:0:86 branch:12:82 bolt:22:62:.89:180 field:38:100"
		],
		[
			"Vine Spindle",
			"Thin shoots coil around hanging roots and stretch into a web.",
			"glow",
			4.78,
			"tether:0:77 helix:4:66 web:27:100"
		],
		[
			"Inverted Garden",
			"Arching flowers hang upside down and send dust skyward.",
			"orchid",
			-6.2,
			"arch:0:100 lotus:11:82:.83:180 stamen:19:93:.76"
		],
		[
			"Night Vigil",
			"Luminous shoots shelter a swarm that fires a warning ray.",
			"eclipse",
			3.72,
			"grove:0:79 swarm:11:68 lance:35:82:1:70 fork:51:99:.7"
		],
		[
			"Falling Crown",
			"Snapped boughs turn in the air and scatter across the ground.",
			"sand",
			3.82,
			"branch:0:65:.94:180 fall:20:79 crush:44:100"
		],
		[
			"Sundew Web",
			"Venom beads outline a web that snares a fleeing stream.",
			"poison",
			4.52,
			"web:0:83 spring:7:72:.71 snare:30:98"
		],
		[
			"Cloud Roots",
			"A vortex lifts trailing vines into a tree in the clouds.",
			"air",
			-6.73,
			"twister:0:97 hanging:14:83 branch:21:94:.77"
		],
		[
			"Double Confluence",
			"Two ribbons plunge through crossing currents into one well.",
			"violet",
			5.04,
			"twin:0:68 knot:11:79 glass:31:89 pool:54:100"
		],
		[
			"Star Fracture",
			"A trapped star breaks its crystal ribs and scatters rays.",
			"star",
			5.66,
			"prism:0:73 field:5:57 break:33:86 burst:46:100"
		],
		[
			"Lunar Garden",
			"A falling moon halts above flowers and raises a wave of pollen.",
			"orchid",
			6.32,
			"comet:0:57:.74 lotus:15:82:.73 surf:34:89 leaves:51:100"
		],
		[
			"Frost Inferno",
			"Steam tears a wedge of ice apart to expose hidden streams.",
			"snow",
			4.85,
			"prism:0:59 plume:11:84 split:25:67 fountain:43:100"
		],
		[
			"River Breach",
			"A wave strikes rock plates and carves a channel for floodwater.",
			"foam",
			4.68,
			"plates:0:78 tide:6:57 crush:34:88 wakes:47:100"
		],
		[
			"Sky Net",
			"Rising spears unfurl a shield that rains down starlight.",
			"sky",
			5.26,
			"trident:0:65 hood:17:78 lattice:26:88 rain:49:100"
		],
		[
			"Magma Bloom",
			"The ground splits, scattering incandescent petals over a lava crown.",
			"lava",
			4.89,
			"fissure:0:73 crown:10:84 lotus:18:92 petals:48:100"
		],
		[
			"Equinox Crossing",
			"Twin crescents cross a deep arch, leaving a spinning echo.",
			"eclipse",
			5.1,
			"arch:0:88 twin:14:67 cut:31:72:.96:45 spiral:49:100"
		],
		[
			"Storm Junction",
			"Discharges wrap a shared core and send out branching forks.",
			"sky",
			4.72,
			"knot:0:72 bolt:12:64 field:25:86 fork:43:100"
		],
		[
			"Biosphere Awakening",
			"Light races through roots, branches and blooms before the canopy erupts in spores.",
			"glow",
			7.4,
			"creep:0:78 trunk:5:86 branch:16:92 lotus:29:85:.77 burst:51:100 swarm:54:100"
		]
	].map(([short, name, dye, span, cues], variant) => {
		const [element, hex] = dyes[dye];
		return {
			id: 2901 + variant,
			cat: "living-biomes",
			kind: "biome",
			short,
			name,
			colors: hex.split(" ").map((s) => "#" + s),
			mods: [],
			size: 1,
			energy: 1,
			duration: Math.abs(span),
			loop: span < 0,
			variant,
			element,
			scaleTag: Math.abs(span) > 4.4 ? "epic" : Math.abs(span) < 3.15 ? "small" : "medium",
			inspiration: "Living Biomes",
			cues
		};
	});
}
//#endregion
export { biomeCatalog as t };
