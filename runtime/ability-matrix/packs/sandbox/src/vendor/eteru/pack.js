/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { a as defineKind, o as definePack } from "./registry.js";
import { c as select, i as hint, n as labels, s as range } from "./mini.js";
import { n as jumpGenerator } from "./rng.js";
//#region src/packs/atlas/airData.js
const studies$3 = [
	{
		id: 4885,
		title: "Furnace Twister",
		tone: "fire",
		type: "fire",
		paint: "funnel",
		burn: true,
		parts: "vortex smoke sparks",
		source: "Flame-Swept Vortex",
		note: "Braided flames climb out of a dark smoke skirt and shed incandescent fragments."
	},
	{
		id: 4886,
		title: "Thunder Kiln",
		tone: "fire",
		type: "lightning",
		paint: "funnel",
		burn: true,
		storm: true,
		parts: "vortex lightning smoke wave",
		source: "Lightning Fire Tornado",
		note: "A broad fire spiral drives a pressure ring as cold lightning jumps from crown to ground."
	},
	{
		id: 4887,
		title: "Cipher Cyclone",
		tone: "arcane",
		type: "seal",
		paint: "funnel",
		runes: true,
		parts: "vortex runes trail",
		source: "Runic Ring Vortex",
		note: "Broken hoops with orbiting diamond glyphs trace the expanding wall of a violet funnel."
	},
	{
		id: 4888,
		title: "Kiln Stack",
		tone: "ash",
		type: "smoke",
		paint: "plume",
		parts: "smoke trail",
		source: "Billowing Smoke Column",
		note: "Successive smoke lobes drift downwind and expand into a dark, billowing crown."
	},
	{
		id: 4889,
		title: "Valley Blanket",
		tone: "wind",
		type: "smoke",
		paint: "bank",
		parts: "smoke wave",
		source: "Ground-Hugging Mist",
		note: "Flattened banks of mist cross at different heights, leaving lanes of clear air between them."
	},
	{
		id: 4890,
		title: "Pressure Vent",
		tone: "wind",
		type: "smoke",
		paint: "plume",
		steam: true,
		parts: "smoke beam sparks",
		source: "Rising Steam Jet",
		note: "A pinched steam jet opens into a luminous mushroom of vapour and spits condensation."
	},
	{
		id: 4891,
		title: "Chalk Bloom",
		tone: "ash",
		type: "smoke",
		paint: "puff",
		parts: "smoke wave",
		source: "Dispersing Smoke Puff",
		note: "A single puff balloons in all directions, then separates into translucent lobes."
	},
	{
		id: 4892,
		title: "Eteru • Aurora Loom",
		tone: "rainbow",
		type: "summon",
		paint: "loom",
		parts: "trail orb vortex crystals",
		note: "Three counter-rotating aurora braids stitch a pearl around a rising prism and unwind into droplets."
	},
	{
		id: 4893,
		title: "Birch Spindle",
		tone: "leaf",
		type: "wind",
		paint: "funnel",
		leaves: true,
		parts: "vortex trail smoke",
		source: "Leaf-Swept Vortex",
		note: "Leaves tumble inside a leaning funnel and sweep up dust from the skirt."
	},
	{
		id: 4894,
		title: "Ochre Gyre",
		tone: "earth",
		type: "wind",
		paint: "funnel",
		sand: true,
		parts: "vortex smoke crystals",
		source: "Sand-Swept Vortex",
		note: "Sand wraps an open axis in broad rising bands, flinging stones beyond the lip."
	}
];
//#endregion
//#region src/packs/atlas/fieldsData.js
const studies$2 = [
	{
		id: 4855,
		title: "Cipher Vault",
		type: "barrier",
		tone: "arcane",
		paint: "vault",
		parts: "runes shield",
		source: "Runic Mesh Barrier",
		note: "A domed ward lifts off its rune track with rows of luminous tiles on the expanding shell."
	},
	{
		id: 4856,
		title: "Prism Rampart",
		type: "barrier",
		tone: "water",
		paint: "rampart",
		parts: "shield crystals",
		source: "Prismatic Crystal Bulwark",
		note: "Turquoise plates unfold in sequence along a concave field and hinge back into the arc."
	},
	{
		id: 4857,
		title: "Sunstone Parry",
		type: "barrier",
		tone: "solar",
		paint: "parry",
		parts: "shield crystals impact sparks",
		hit: .46,
		source: "Prismatic Crystal Block",
		note: "A cutting flash strikes a small amber guard and knocks a cone of sparks off its front face."
	},
	{
		id: 4858,
		title: "Pulse Mantle",
		type: "barrier",
		tone: "water",
		paint: "mantle",
		parts: "shield wave sparks",
		source: "Aegis Weave",
		note: "Blue latitude rings orbit a spherical field crossed by a traveling heartbeat."
	},
	{
		id: 4859,
		title: "Winter Buckler",
		type: "barrier",
		tone: "ice",
		paint: "buckler",
		parts: "shield crystals smoke",
		hit: .66,
		source: "Crystal Ice Shield",
		note: "A frost shell sprouts a toothed crown before its curved plates splinter and tumble to the floor."
	},
	{
		id: 4860,
		title: "Clover Bank",
		type: "environment",
		tone: "leaf",
		paint: "meadow",
		parts: "flower smoke",
		source: "Windswept Meadow",
		note: "A traveling gust ripples through tufts of grass and white flowers above pockets of ground haze."
	},
	{
		id: 4861,
		title: "Chain Eclipse",
		type: "explosion",
		tone: "shadow",
		paint: "chains",
		parts: "orb chains runes smoke lightning impact",
		hit: .64,
		source: "Darkchain Sigil Rupture",
		note: "Two opposing seals draw chains into a smoky core that collapses and lashes out with crimson forks."
	},
	{
		id: 4862,
		title: "Ember Script",
		type: "fire",
		tone: "fire",
		paint: "embers",
		parts: "runes cracks smoke sparks",
		source: "Flame-Etched Ground",
		note: "Branching seams vent columns of fire at different heights inside a copper seal."
	},
	{
		id: 4863,
		title: "Spectrum Pyre",
		type: "fire",
		tone: "rainbow",
		paint: "pyre",
		parts: "runes sparks smoke",
		source: "Rainbow Flame",
		note: "A rainbow of dancing flame plumes flares above a rune dial and sheds rising four-point stars."
	},
	{
		id: 4864,
		title: "Scarlet Radius",
		type: "ground-mark",
		tone: "blood",
		paint: "circle",
		parts: "warning wave",
		source: "Red Circle Spell Indicator",
		note: "A rising red pulse fills a circular footprint beneath a fixed perimeter of warning posts."
	},
	{
		id: 4865,
		title: "Scarlet Fan",
		type: "ground-mark",
		tone: "blood",
		paint: "sector",
		parts: "warning wave",
		source: "Red Sector Spell Indicator",
		note: "A wedge of glowing vapor advances between two guide rails toward a fan of danger marks."
	},
	{
		id: 4866,
		title: "Scarlet Corridor",
		type: "ground-mark",
		tone: "blood",
		paint: "lane",
		parts: "warning wave",
		source: "Red Rectangle Spell Indicator",
		note: "A curtain of red light sweeps along a rectangular lane and raises each rung in turn."
	},
	{
		id: 4867,
		title: "Briar Diadem",
		type: "growth",
		tone: "leaf",
		paint: "briar",
		parts: "runes flower",
		source: "Thornvine Blossom Crown",
		note: "Spiraling briars wind around a seed halo and flower on thorned stems at staggered heights."
	},
	{
		id: 4868,
		title: "Carmine Florist",
		type: "growth",
		tone: "rose",
		paint: "roses",
		parts: "flower sparks smoke",
		source: "Watercolor Rose",
		note: "Layered crimson roses unfold among gold lights and curling washes of pink fire."
	},
	{
		id: 4869,
		title: "Wellspring Cross",
		type: "heal",
		tone: "leaf",
		paint: "wellspring",
		parts: "runes wave sparks",
		source: "Healing Sigil",
		note: "Pulses travel across an engraved halo under crosses rising through a green column."
	},
	{
		id: 4870,
		title: "Petal Resurgence",
		type: "heal",
		tone: "rose",
		paint: "revive",
		parts: "flower wave sparks",
		source: "Vitality Blossom",
		note: "A low pink glow swells into a lotus with three tiers of opening petals and a rising pollen plume."
	},
	{
		id: 4871,
		title: "Spring Embrace",
		type: "heal",
		tone: "leaf",
		paint: "restore",
		parts: "runes trail sparks",
		source: "Verdant Restoration",
		note: "A pair of luminous tendrils cross around a column of soft light carrying leaves upward."
	},
	{
		id: 4872,
		title: "Glacier Bloom",
		type: "ice",
		tone: "ice",
		paint: "glacier",
		parts: "crystals smoke impact",
		hit: .61,
		source: "Ground Ice Eruption",
		note: "A radial bed of tilted blue spires rises out of ground mist and breaks into tumbling splinters."
	},
	{
		id: 4873,
		title: "Rime March",
		type: "ice",
		tone: "ice",
		paint: "march",
		parts: "crystals smoke trail",
		source: "Ice Pillar Skill",
		note: "A narrow front of ice travels down a frosty lane, each pillar rising and shattering in turn."
	},
	{
		id: 4874,
		title: "Ivory Keystone",
		type: "impact",
		tone: "holy",
		paint: "relic",
		parts: "runes crystals impact smoke wave",
		hit: .38,
		source: "Sacred Relic Descent",
		note: "A gilded pyramid drops point first, kicking stones above a turning seal and sending out rings of dust."
	},
	{
		id: 4875,
		title: "Gravity Hammer",
		type: "impact",
		tone: "shadow",
		paint: "gravity",
		parts: "orb vortex lightning impact cracks wave",
		hit: .62,
		source: "Dark Gravity Sphere",
		note: "Rocks lift into a lightning-wrapped sphere before its plunge fractures the ground under concentric waves."
	},
	{
		id: 4876,
		title: "Meridian Door",
		type: "portal",
		tone: "arcane",
		paint: "door",
		parts: "portal crystals sparks",
		source: "Gate of Astral Tracery",
		note: "Stone segments assemble around a tunnel of starlight with a rotating throat and a deep violet rim."
	},
	{
		id: 4877,
		title: "Orbit of Glass",
		type: "rift",
		tone: "arcane",
		paint: "lens",
		parts: "orb vortex trail",
		source: "Luminous Vortex Black Hole",
		note: "Light wraps above and below a dark sphere as a hot accretion disk feeds its rim."
	},
	{
		id: 4878,
		title: "Chromatic Quasar",
		type: "rift",
		tone: "rainbow",
		paint: "quasar",
		parts: "orb vortex crystals sparks",
		hit: .73,
		source: "Rainbow Black Hole",
		note: "A slanted spectrum disk swallows crystal streams and vents two opposed jets before dissolving into stars."
	},
	{
		id: 4879,
		title: "Hoarfrost Compass",
		type: "seal",
		tone: "ice",
		paint: "compass",
		parts: "runes crystals sparks",
		source: "Sixfold Frost Sigil",
		note: "Six branching frost needles trace a compass while crystals climb out of the frozen haze."
	},
	{
		id: 4880,
		title: "Suspended Cipher",
		type: "seal",
		tone: "arcane",
		paint: "matrix",
		parts: "runes crystals",
		source: "Floating Rune Matrix",
		note: "Crystal keys slide between elevated cells as light draws a square lattice under them."
	},
	{
		id: 4881,
		title: "Violet Shackles",
		type: "seal",
		tone: "shadow",
		paint: "bind",
		parts: "runes chains vortex",
		source: "Hooked Binding Sigil",
		note: "Three hooked seals reel curved bands inward around a tightening vapor knot."
	},
	{
		id: 4882,
		title: "Dune Triangle",
		type: "seal",
		tone: "earth",
		paint: "dunes",
		parts: "runes smoke vortex",
		source: "Sand-Gathering Sigil",
		note: "Three heaving dunes trade sand through a low, inward spiral of grit inside a triangle."
	},
	{
		id: 4883,
		title: "Viper Cauldron",
		type: "seal",
		tone: "venom",
		paint: "venom",
		parts: "runes smoke wave",
		source: "Bubbling Venom Sigil",
		note: "Hollow green bubbles break through a toxic cloud and leave small rings behind."
	},
	{
		id: 4884,
		title: "Parting Veil",
		type: "smoke",
		tone: "ash",
		paint: "wake",
		parts: "smoke trail",
		source: "Interactive Ground Fog",
		note: "Move the pointer across the mist. Banks roll away from the wake and close as the disturbance settles."
	}
];
//#endregion
//#region src/packs/atlas/flightData.js
const studies$1 = [
	{
		id: 4826,
		title: "Copper Loom",
		type: "beam",
		tone: "fire",
		paint: "loom",
		parts: "beam trail sparks",
		source: "Threadwoven Beam",
		note: "Fine wires wind around a white trunk and unwind into a shower of red sparks at the far end."
	},
	{
		id: 4827,
		title: "Pulse Relay",
		type: "beam",
		tone: "wind",
		paint: "relay",
		parts: "beam orb wave",
		source: "Ringpulse Ray",
		note: "Pulses leap between light wells as hoops of plasma slide along the beam."
	},
	{
		id: 4828,
		title: "Dawn Cannon",
		type: "beam",
		tone: "solar",
		paint: "cannon",
		hit: .38,
		parts: "orb beam impact wave",
		source: "Charged Light Cannon",
		note: "A dense reservoir of light snaps open and drives expanding shock fronts into a target."
	},
	{
		id: 4829,
		title: "Daybreak Lens",
		type: "beam",
		tone: "holy",
		paint: "lens",
		parts: "beam runes flower",
		source: "Solar Halo Beam",
		note: "A golden aperture focuses a column of light that unfurls into overlapping petals at contact."
	},
	{
		id: 4830,
		title: "Hollow Veins",
		type: "beam",
		tone: "shadow",
		paint: "drain",
		parts: "beam orb trail",
		source: "Dark Energy Siphon",
		note: "Dark pulses spiral back from the target and accumulate in a slowly swelling reservoir."
	},
	{
		id: 4831,
		title: "Bile Fountain",
		type: "beam",
		tone: "venom",
		paint: "venom",
		parts: "beam trail sparks",
		source: "Corrosive Venom Jet",
		note: "A twisting jet of poisonous vapour carries droplets in a high arc that breaks into spray."
	},
	{
		id: 4832,
		title: "Helios Crucible",
		type: "beam",
		tone: "solar",
		paint: "crucible",
		hit: 13.18 / 21,
		parts: "blades vortex flower beam cracks impact smoke",
		source: "Starblade Cataclysm",
		note: "A sword unravels into a vortex of stars. Four petals ignite, sweep a beam across the ground and trigger six eruptions."
	},
	{
		id: 4833,
		title: "Cinder Deflection",
		type: "beam",
		tone: "fire",
		paint: "deflect",
		hit: .25,
		parts: "beam shield smoke",
		source: "Flame Flow",
		note: "Aim with the pointer. The fire stream wraps around the sphere, sheds sparks and cools into smoke."
	},
	{
		id: 4834,
		title: "Event Horizon Lance",
		type: "beam",
		tone: "shadow",
		paint: "horizon",
		hit: .39,
		parts: "orb vortex beam cracks",
		source: "Dark Annihilation Beam",
		note: "A dark sphere gathers spiralling energy and vents a red jet above a trail of shattered stone."
	},
	{
		id: 4835,
		title: "Forked Current",
		type: "lightning",
		tone: "lightning",
		paint: "fork",
		parts: "beam lightning sparks",
		source: "Forked Lightning Stream",
		note: "A sharp plasma channel forks into short branches that jump out of the main plane."
	},
	{
		id: 4836,
		title: "Storm Tether",
		type: "lightning",
		tone: "lightning",
		paint: "tether",
		parts: "orb beam lightning",
		source: "Sustained Arc",
		note: "Spherical electrodes hold a braided arc across a cloud of ionized air."
	},
	{
		id: 4837,
		title: "Coal Comet",
		type: "projectile",
		tone: "fire",
		paint: "comet",
		hit: .62,
		parts: "orb trail sparks cracks",
		source: "Blazing Fireball",
		note: "A hot shell draws a rolling tail behind the core and opens into arcs above glowing fissures."
	},
	{
		id: 4838,
		title: "Ion Needle",
		type: "projectile",
		tone: "lightning",
		paint: "needle",
		hit: .69,
		parts: "lightning trail sparks",
		source: "Plasma Dart",
		note: "A dart pierces the air between twisting filaments and leaves a wake of charged gas."
	},
	{
		id: 4839,
		title: "Rime Splinter",
		type: "projectile",
		tone: "ice",
		paint: "splinter",
		hit: .67,
		parts: "crystals trail smoke",
		source: "Frostcrystal Dart",
		note: "A cluster of ice points spins inside a cold wake and sheds smaller fragments on its way down."
	},
	{
		id: 4840,
		title: "Trinity Cipher",
		type: "projectile",
		tone: "arcane",
		paint: "cipher",
		hit: .71,
		parts: "crystals runes trail",
		source: "Runic Crystal Missiles",
		note: "Three crystals orbit a common axis, drawing helical runes through a veil of violet light."
	},
	{
		id: 4841,
		title: "Glacier Saw",
		type: "projectile",
		tone: "ice",
		paint: "wheel",
		hit: .7,
		parts: "crystals wave trail",
		source: "Crystal-Toothed Ice Wheel",
		note: "An open rotor scatters ice dust from a spinning crown of teeth set in a frosted rim."
	},
	{
		id: 4842,
		title: "Umbral Return",
		type: "projectile",
		tone: "shadow",
		paint: "glaive",
		hit: .72,
		parts: "blades trail smoke",
		source: "Afterimage Glaive",
		note: "A crescent rolls forward in a purple haze, each receding echo shedding slivers of shadow."
	},
	{
		id: 4843,
		title: "Zephyr Drill",
		type: "projectile",
		tone: "wind",
		paint: "drill",
		hit: .7,
		parts: "vortex trail wave",
		source: "Spiraling Wind Spear",
		note: "Tapered streams braid into a wind spear around a pressurized core and scatter on arrival."
	},
	{
		id: 4844,
		title: "Thunder Fletching",
		type: "projectile",
		tone: "solar",
		paint: "arrow",
		hit: .65,
		parts: "lightning trail wave",
		source: "Golden-Bladed Lightning Arrow",
		note: "A gilded arrow charges inside electric coils and discharges through two crossing rings."
	},
	{
		id: 4845,
		title: "Hoarfrost Pike",
		type: "projectile",
		tone: "ice",
		paint: "pike",
		hit: .68,
		parts: "crystals trail smoke impact",
		source: "Ice Lance",
		note: "Shards lock around a frozen shaft, then break free in a billow of cold air on impact."
	},
	{
		id: 4846,
		title: "Vesper Fire",
		type: "projectile",
		tone: "blood",
		paint: "vesper",
		hit: .61,
		parts: "orb trail sparks smoke",
		source: "Flame Magic Bolt",
		note: "Orbiting coals shed violet flame before a four-point flash swells into smoky embers."
	},
	{
		id: 4847,
		title: "Glass Divide",
		type: "slash",
		tone: "ice",
		paint: "divide",
		parts: "blades cracks crystals",
		source: "Rift-Shattering Slashes",
		note: "Intersecting cuts push a cloud of suspended glass shards apart and draw it back together."
	},
	{
		id: 4848,
		title: "Azure Orbit",
		type: "slash",
		tone: "water",
		paint: "orbit",
		parts: "blades wave trail",
		source: "Azure Blade Sweep",
		note: "A blue edge wraps around a tilted orbit, holds briefly and dissolves from the tail."
	},
	{
		id: 4849,
		title: "Parallax Cut",
		type: "slash",
		tone: "wind",
		paint: "parallax",
		parts: "blades wave crystals",
		source: "Riftblade Sweep",
		note: "Offset glass fins split a curved cut into two rippling contours with a translucent core."
	},
	{
		id: 4850,
		title: "Crescent Furrows",
		type: "slash",
		tone: "water",
		paint: "furrows",
		parts: "blades cracks sparks",
		source: "Energy Sword Wave",
		note: "Pulses climb three upright crescents as their tips carve luminous channels between banks of debris."
	},
	{
		id: 4851,
		title: "Vermilion Flurry",
		type: "slash",
		tone: "blood",
		paint: "flurry",
		parts: "blades sparks cracks",
		source: "Thousand Slashes",
		note: "Rapid cuts intersect at changing depths above a widening network of red cracks."
	},
	{
		id: 4852,
		title: "Cerulean Reprise",
		type: "trail",
		tone: "water",
		paint: "sword",
		parts: "blades trail sparks",
		source: "Gleaming Blade Trail",
		note: "A sword swing fans out a blue wake with a bright outer edge and a fading interior."
	},
	{
		id: 4853,
		title: "Glass Afterstroke",
		type: "trail",
		tone: "wind",
		paint: "afterstroke",
		parts: "blades trail crystals",
		source: "Riftblade Trail",
		note: "An inclined sword draws a serrated wake of glass teeth through a thin ribbon of mist."
	},
	{
		id: 4854,
		title: "Breaker Volley",
		type: "volley",
		tone: "water",
		paint: "barrage",
		parts: "blades trail impact sparks",
		source: "Azure Blade Barrage",
		note: "A staggered volley of upright crescents releases smaller cuts and tumbling chips at each strike."
	}
];
//#endregion
//#region src/packs/atlas/impactsData.js
const studies = [
	{
		id: 4895,
		title: "Cinder Bell",
		type: "explosion",
		tone: "fire",
		paint: "bell",
		hit: .18,
		parts: "orb smoke wave sparks",
		source: "White-Hot Fireburst",
		note: "A hot sphere swells above a torus of smoke and cools into suspended charcoal."
	},
	{
		id: 4896,
		title: "Glass Orchard",
		type: "explosion",
		tone: "ice",
		paint: "orchard",
		hit: .42,
		parts: "crystals cracks smoke",
		source: "Shattering Frostburst",
		note: "Lightning creeps across a cluster of ice spires before the outer needles break into frost."
	},
	{
		id: 4897,
		title: "Orrery Collapse",
		type: "explosion",
		tone: "arcane",
		paint: "orrery",
		hit: .52,
		parts: "orb vortex trail",
		source: "Astral Ring Detonation",
		note: "Tilted orbits fold into a pearl and scatter into a sphere of starlight."
	},
	{
		id: 4898,
		title: "Charcoal Comet Bloom",
		type: "explosion",
		tone: "fire",
		paint: "airburst",
		hit: .29,
		parts: "orb trail smoke",
		source: "Billowing Airburst",
		note: "An elevated fireball ejects radial smoke fingers with glowing tips that fall under gravity."
	},
	{
		id: 4899,
		title: "Solar Cross",
		type: "explosion",
		tone: "solar",
		paint: "cross",
		hit: .31,
		parts: "sparks cracks smoke",
		source: "Starfire Explosion",
		note: "Four diagonal plumes flare from a solar core over a bed of rolling ash and broken stone."
	},
	{
		id: 4900,
		title: "Coal Avalanche",
		type: "explosion",
		tone: "fire",
		paint: "avalanche",
		hit: .2,
		parts: "smoke sparks wave",
		source: "Rolling Flame Burst",
		note: "Banked lobes of fire roll away from the core and dissolve from the floor upward."
	},
	{
		id: 4901,
		title: "Umbra Spindle",
		type: "explosion",
		tone: "shadow",
		paint: "spindle",
		hit: .36,
		parts: "vortex lightning wave smoke",
		source: "Dark Pillar Burst",
		note: "Fine filaments wind into a black column as three pressure rings drive rock outward."
	},
	{
		id: 4902,
		title: "Opal Caldera",
		type: "explosion",
		tone: "rainbow",
		paint: "opal",
		hit: .39,
		parts: "orb lightning wave crystals",
		source: "Rainbow Meteor",
		note: "A prismatic bolide opens into scalloped clouds with colored lightning between the lobes."
	},
	{
		id: 4903,
		title: "Chrysanthemum Night",
		type: "explosion",
		tone: "rainbow",
		paint: "festival",
		hit: .29,
		parts: "trail sparks rain",
		source: "Fireworks Bloom",
		note: "Three rockets burst at different depths and bend their sparkling trails into golden rain."
	},
	{
		id: 4904,
		title: "Stellar Cascade",
		type: "explosion",
		tone: "solar",
		paint: "cascade",
		hit: .54,
		parts: "runes beam sparks wave",
		source: "Stellar Explosion Magic",
		note: "A star column descends through five suspended rings and pushes dust out in a broad gust."
	},
	{
		id: 4905,
		title: "Silhouette Punch",
		type: "feedback",
		tone: "ink",
		paint: "punch",
		hit: .38,
		parts: "orb impact sparks",
		source: "Impact Frame",
		note: "An ink silhouette hangs inside a pulsing shell before a second starburst throws spikes into depth."
	},
	{
		id: 4906,
		title: "Whiteout Puncture",
		type: "feedback",
		tone: "ink",
		paint: "puncture",
		hit: .46,
		parts: "orb sparks impact",
		source: "Impact Frame 2",
		note: "A needle pierces a collapsing monochrome sphere through five tilted shock fronts and scatters white streaks."
	},
	{
		id: 4907,
		title: "Furnace Fan",
		type: "fire",
		tone: "fire",
		paint: "fan",
		hit: .21,
		parts: "wave sparks smoke",
		source: "Surging Flame Tide",
		note: "A fan of fire curls up a moving front and spits embers past the crest."
	},
	{
		id: 4908,
		title: "Furnace Procession",
		type: "fire",
		tone: "fire",
		paint: "procession",
		hit: .29,
		parts: "runes vortex cracks smoke",
		source: "Hellfire Pillar",
		note: "A spiral furnace steps out of a summoning circle and leaves a trail of molten fractures."
	},
	{
		id: 4909,
		title: "Basalt Wound",
		type: "impact",
		tone: "fire",
		paint: "rift",
		hit: .27,
		parts: "cracks smoke sparks",
		source: "Molten Vein Fissure",
		note: "A jagged lava seam lifts dark stones in sequence and breathes heat from below."
	},
	{
		id: 4910,
		title: "Sumi Talons",
		type: "impact",
		tone: "ink",
		paint: "talons",
		hit: .24,
		parts: "blades trail smoke",
		source: "Comic Ink Arcs",
		note: "Tapered ink strokes curl around a smoky well in staggered planes and thin at their tips."
	},
	{
		id: 4911,
		title: "Slagfall",
		type: "impact",
		tone: "fire",
		paint: "slag",
		hit: .42,
		parts: "orb trail smoke cracks",
		source: "Meteor Strike",
		note: "An oblique stone burns through a tail of gas and punches a ring of debris from the floor."
	},
	{
		id: 4912,
		title: "Mountain from Orbit",
		type: "impact",
		tone: "fire",
		paint: "mountain",
		hit: .53,
		parts: "orb smoke beam wave cracks",
		source: "Colossal Doomsday Meteor Impact",
		note: "A colossal stone parts a cloud bank before a blast column opens inside the smoke ring."
	},
	{
		id: 4913,
		title: "Sword of the Zenith",
		type: "impact",
		tone: "solar",
		paint: "sword",
		hit: .51,
		parts: "blades runes beam cracks",
		source: "Fire God Sword Descent",
		note: "A burning blade drops through a tiered seal and plants its tip in a vertical eruption."
	},
	{
		id: 4914,
		title: "Arc Urchin",
		type: "lightning",
		tone: "lightning",
		paint: "urchin",
		hit: .26,
		parts: "orb lightning sparks",
		source: "Lightning Arc Burst",
		note: "Forks jump from a plasma bead to points across a hemisphere and flicker out independently."
	},
	{
		id: 4915,
		title: "Tempest Needle",
		type: "lightning",
		tone: "lightning",
		paint: "needle",
		hit: .37,
		parts: "vortex lightning sparks",
		source: "Vortex Lightning Strike",
		note: "Spirals tighten into a storm eye that discharges through a branching vertical channel."
	},
	{
		id: 4916,
		title: "Oxblood Storm",
		type: "lightning",
		tone: "blood",
		paint: "oxblood",
		hit: .43,
		parts: "lightning cracks wave smoke",
		source: "Dark Lightning",
		note: "A low ceiling of dark vapor discharges red forks into a glowing ring of flying stones."
	},
	{
		id: 4917,
		title: "Five Thunder Nails",
		type: "lightning",
		tone: "solar",
		paint: "nails",
		hit: .61,
		parts: "lightning runes beam",
		source: "Ultimate Thunder Lance Array",
		note: "Five lances pin a circular seal and ignite separate golden columns around its rim."
	},
	{
		id: 4918,
		title: "Ochre Tremor",
		type: "shockwave",
		tone: "earth",
		paint: "tremor",
		hit: .16,
		parts: "wave smoke impact",
		source: "Dust-Raising Shockwave",
		note: "A low dust front opens a hollow center while tumbling stones describe ballistic arcs."
	},
	{
		id: 4919,
		title: "Rime Barrage",
		type: "volley",
		tone: "ice",
		paint: "rime",
		hit: .24,
		parts: "crystals smoke impact",
		source: "Falling Frost Spear Array",
		note: "A spiral of falling ice lances breaks into chips above lingering pockets of cold mist."
	},
	{
		id: 4920,
		title: "Gilded Fetters",
		type: "volley",
		tone: "solar",
		paint: "fetters",
		hit: .28,
		parts: "chains cracks sparks",
		source: "Golden Chain Rain",
		note: "Three volleys of linked gold plunge diagonally into a fractured seal and scatter fragments."
	},
	{
		id: 4921,
		title: "Quills of Dusk",
		type: "volley",
		tone: "arcane",
		paint: "quills",
		hit: .25,
		parts: "rain sparks wave",
		source: "Arcane Arrow Rain",
		note: "Gold arrows plant four-point flares across a violet field and send feather shards aloft."
	},
	{
		id: 4922,
		title: "Sovereign Arrow",
		type: "volley",
		tone: "holy",
		paint: "sovereign",
		hit: .67,
		parts: "rain runes beam cracks",
		source: "Celestial Arrow Rain",
		note: "A halo of arrows precedes a massive final shaft that turns into a pillar over a split seal."
	},
	{
		id: 4923,
		title: "Rift Archers",
		type: "volley",
		tone: "arcane",
		paint: "archers",
		hit: .29,
		parts: "portal rain impact cracks",
		source: "Hyperdimensional Meteor Arrow",
		note: "Three elevated gates fire converging bolts through violet wakes into a fractured target."
	},
	{
		id: 4924,
		title: "Shoal Breaker",
		type: "water-flow",
		tone: "water",
		paint: "breaker",
		hit: .56,
		parts: "wave trail sparks",
		source: "Breaking Tidal Surge",
		note: "A blue breaker rolls along an arc and sheds spray over its curling lip."
	},
	{
		id: 4925,
		title: "Cloudbreaker",
		type: "weather",
		tone: "lightning",
		paint: "squall",
		hit: .32,
		parts: "rain lightning smoke wave",
		source: "Thunderstorm",
		note: "Slanted rain passes through a shelf of storm clouds as successive strikes send out low ripples."
	}
];
//#endregion
//#region src/packs/atlas/windows.js
const shapes = [
	"orb ring line",
	"line orb ring",
	"orb ring crystal line rock",
	"line orb ring crystal",
	"orb ring line",
	"orb ring",
	"box line crystal orb rock",
	"orb ring line",
	"orb ring crystal line rock",
	"orb ring line",
	"orb ring line",
	"orb line ring rock",
	"crystal line",
	"crystal line",
	"crystal line ring",
	"ring cone line",
	"line crystal",
	"line crystal",
	"line cone crystal ring",
	"crystal line ring",
	"orb line crystal",
	"line crystal",
	"line",
	"crystal line",
	"box rock line",
	"line crystal rock",
	"line",
	"crystal line",
	"line rock ring",
	"ring line box",
	"ring crystal",
	"line crystal",
	"ring line crystal",
	"crystal",
	"orb cone line rock",
	"ring line orb",
	"ring line crystal",
	"ring line crystal",
	"ring line",
	"ring line",
	"line",
	"ring line crystal rock orb",
	"line orb ring crystal",
	"ring line crystal",
	"ring crystal",
	"ring line crystal",
	"crystal",
	"crystal",
	"ring line cone rock",
	"orb ring line rock",
	"ring crystal box",
	"orb ring line",
	"orb ring line crystal",
	"ring line crystal",
	"line crystal",
	"ring line box",
	"line rock crystal",
	"ring line crystal",
	"line",
	"line",
	"line ring",
	"line ring crystal",
	"",
	"",
	"line",
	"",
	"crystal line",
	"line crystal",
	"line crystal",
	"ring line rock",
	"crystal line ring",
	"crystal ring line",
	"line",
	"line rock",
	"line ring rock",
	"line orb ring rock",
	"rock line ring crystal",
	"line rock crystal",
	"ring line rock",
	"box orb ring crystal line",
	"orb line ring crystal",
	"line crystal",
	"ring line rock",
	"line rock crystal",
	"rock line",
	"rock line ring",
	"rock line ring",
	"ring line crystal box rock",
	"line ring crystal",
	"ring line rock",
	"line ring rock",
	"ring line crystal",
	"rock ring line",
	"crystal line ring",
	"ring line crystal",
	"ring line crystal cone",
	"ring line crystal cone rock",
	"ring line crystal rock",
	"line rock",
	"line ring rock"
];
const windows = {
	4826: [
		[
			"plasma",
			0,
			100,
			"full"
		],
		[
			"ring",
			0,
			100,
			"full"
		],
		[
			"line",
			0,
			100,
			"full"
		],
		[
			"orb",
			0,
			100,
			"full"
		]
	],
	4827: [
		[
			"plasma",
			0,
			100,
			"full"
		],
		[
			"shell",
			0,
			100,
			"full"
		],
		[
			"ring",
			0,
			100,
			"full"
		],
		[
			"line",
			0,
			100,
			"full"
		],
		[
			"orb",
			0,
			100,
			"full"
		]
	],
	4828: [
		[
			"plasma",
			0,
			38,
			"windup"
		],
		[
			"plasma",
			38,
			100,
			"release"
		],
		[
			"ring",
			0,
			38,
			"windup"
		],
		[
			"ring",
			38,
			100,
			"release"
		],
		[
			"line",
			38,
			100,
			"release"
		],
		[
			"crystal",
			0,
			38,
			"windup"
		],
		[
			"crystal",
			38,
			100,
			"release"
		],
		[
			"rock",
			38,
			100,
			"release"
		],
		[
			"orb",
			0,
			38,
			"windup"
		],
		[
			"orb",
			38,
			100,
			"release"
		]
	],
	4829: [
		[
			"plasma",
			0,
			100,
			"full"
		],
		[
			"ring",
			0,
			100,
			"full"
		],
		[
			"line",
			0,
			100,
			"full"
		],
		[
			"crystal",
			0,
			100,
			"full"
		],
		[
			"orb",
			0,
			100,
			"full"
		]
	],
	4830: [
		[
			"plasma",
			0,
			100,
			"full"
		],
		[
			"mist",
			0,
			94,
			"full"
		],
		[
			"ring",
			0,
			100,
			"full"
		],
		[
			"line",
			0,
			96,
			"full"
		],
		[
			"orb",
			0,
			100,
			"full"
		]
	],
	4831: [
		[
			"mist",
			0,
			100,
			"full"
		],
		[
			"shell",
			0,
			90,
			"full"
		],
		[
			"ring",
			0,
			100,
			"full"
		],
		[
			"orb",
			0,
			100,
			"full"
		]
	],
	4832: [
		[
			"plasma",
			63,
			95,
			"release"
		],
		[
			"mist",
			86,
			98,
			"release"
		],
		[
			"flame",
			63,
			98,
			"release"
		],
		[
			"shell",
			85,
			94,
			"release"
		],
		[
			"line",
			3,
			63,
			"windup"
		],
		[
			"line",
			63,
			99,
			"release"
		],
		[
			"crystal",
			0,
			63,
			"windup"
		],
		[
			"rock",
			63,
			99,
			"release"
		],
		[
			"orb",
			26,
			63,
			"windup"
		],
		[
			"box",
			0,
			8,
			"windup"
		]
	],
	4833: [
		[
			"mist",
			38,
			100,
			"release"
		],
		[
			"flame",
			9,
			25,
			"windup"
		],
		[
			"flame",
			25,
			92,
			"release"
		],
		[
			"shell",
			0,
			25,
			"windup"
		],
		[
			"ring",
			0,
			25,
			"windup"
		],
		[
			"ring",
			25,
			100,
			"release"
		],
		[
			"line",
			12,
			25,
			"windup"
		],
		[
			"line",
			25,
			90,
			"release"
		],
		[
			"orb",
			0,
			25,
			"windup"
		]
	],
	4834: [
		[
			"plasma",
			39,
			100,
			"release"
		],
		[
			"flame",
			39,
			100,
			"release"
		],
		[
			"shell",
			0,
			39,
			"windup"
		],
		[
			"ring",
			0,
			39,
			"windup"
		],
		[
			"ring",
			39,
			100,
			"release"
		],
		[
			"line",
			39,
			100,
			"release"
		],
		[
			"rock",
			39,
			100,
			"release"
		],
		[
			"orb",
			0,
			39,
			"windup"
		],
		[
			"orb",
			39,
			100,
			"release"
		]
	],
	4835: [
		[
			"plasma",
			0,
			100,
			"full"
		],
		[
			"mist",
			0,
			100,
			"full"
		],
		[
			"ring",
			0,
			100,
			"full"
		],
		[
			"line",
			0,
			100,
			"full"
		]
	],
	4836: [
		[
			"plasma",
			0,
			100,
			"full"
		],
		[
			"ring",
			0,
			100,
			"full"
		],
		[
			"line",
			0,
			100,
			"full"
		],
		[
			"orb",
			0,
			100,
			"full"
		]
	],
	4837: [
		[
			"mist",
			62,
			99,
			"release"
		],
		[
			"flame",
			0,
			62,
			"windup"
		],
		[
			"ring",
			62,
			98,
			"release"
		],
		[
			"line",
			0,
			62,
			"windup"
		],
		[
			"line",
			62,
			100,
			"release"
		],
		[
			"orb",
			0,
			62,
			"windup"
		]
	],
	4838: [
		[
			"plasma",
			0,
			69,
			"windup"
		],
		[
			"plasma",
			69,
			99,
			"release"
		],
		[
			"line",
			0,
			69,
			"windup"
		],
		[
			"line",
			69,
			100,
			"release"
		],
		[
			"crystal",
			0,
			69,
			"windup"
		]
	],
	4839: [
		[
			"plasma",
			67,
			99,
			"release"
		],
		[
			"mist",
			0,
			67,
			"windup"
		],
		[
			"mist",
			67,
			99,
			"release"
		],
		[
			"crystal",
			0,
			67,
			"windup"
		],
		[
			"crystal",
			67,
			99,
			"release"
		]
	],
	4840: [
		[
			"plasma",
			0,
			71,
			"windup"
		],
		[
			"plasma",
			71,
			99,
			"release"
		],
		[
			"ring",
			71,
			99,
			"release"
		],
		[
			"line",
			0,
			71,
			"windup"
		],
		[
			"line",
			71,
			100,
			"release"
		],
		[
			"crystal",
			0,
			71,
			"windup"
		],
		[
			"crystal",
			71,
			99,
			"release"
		]
	],
	4841: [
		[
			"plasma",
			0,
			70,
			"windup"
		],
		[
			"mist",
			0,
			70,
			"windup"
		],
		[
			"ring",
			0,
			70,
			"windup"
		],
		[
			"ring",
			70,
			99,
			"release"
		],
		[
			"cone",
			0,
			70,
			"windup"
		],
		[
			"cone",
			70,
			99,
			"release"
		]
	],
	4842: [
		[
			"mist",
			0,
			72,
			"windup"
		],
		[
			"line",
			0,
			72,
			"windup"
		],
		[
			"crystal",
			0,
			72,
			"windup"
		]
	],
	4843: [
		[
			"plasma",
			0,
			70,
			"windup"
		],
		[
			"plasma",
			70,
			99,
			"release"
		],
		[
			"line",
			0,
			70,
			"windup"
		],
		[
			"crystal",
			0,
			70,
			"windup"
		]
	],
	4844: [
		[
			"plasma",
			0,
			65,
			"windup"
		],
		[
			"ring",
			0,
			21,
			"windup"
		],
		[
			"ring",
			65,
			99,
			"release"
		],
		[
			"line",
			0,
			65,
			"windup"
		],
		[
			"crystal",
			0,
			65,
			"windup"
		],
		[
			"cone",
			0,
			65,
			"windup"
		]
	],
	4845: [
		[
			"mist",
			0,
			68,
			"windup"
		],
		[
			"mist",
			68,
			99,
			"release"
		],
		[
			"ring",
			30,
			68,
			"windup"
		],
		[
			"ring",
			69,
			99,
			"release"
		],
		[
			"line",
			0,
			68,
			"windup"
		],
		[
			"crystal",
			0,
			68,
			"windup"
		]
	],
	4846: [
		[
			"flame",
			0,
			61,
			"windup"
		],
		[
			"line",
			0,
			61,
			"windup"
		],
		[
			"line",
			61,
			100,
			"release"
		],
		[
			"orb",
			0,
			61,
			"windup"
		]
	],
	4847: [
		[
			"plasma",
			0,
			100,
			"full"
		],
		[
			"line",
			0,
			100,
			"full"
		],
		[
			"crystal",
			0,
			100,
			"full"
		]
	],
	4848: [[
		"plasma",
		0,
		100,
		"full"
	], [
		"line",
		0,
		100,
		"full"
	]],
	4849: [[
		"line",
		0,
		100,
		"full"
	], [
		"crystal",
		0,
		100,
		"full"
	]],
	4850: [
		[
			"plasma",
			0,
			100,
			"full"
		],
		[
			"mist",
			0,
			100,
			"full"
		],
		[
			"line",
			0,
			100,
			"full"
		],
		[
			"rock",
			0,
			100,
			"full"
		],
		[
			"box",
			10,
			100,
			"full"
		]
	],
	4851: [
		[
			"plasma",
			0,
			100,
			"full"
		],
		[
			"mist",
			0,
			100,
			"full"
		],
		[
			"flame",
			6,
			100,
			"full"
		],
		[
			"line",
			0,
			100,
			"full"
		],
		[
			"crystal",
			0,
			100,
			"full"
		],
		[
			"rock",
			0,
			100,
			"full"
		]
	],
	4852: [[
		"plasma",
		0,
		100,
		"full"
	], [
		"line",
		0,
		100,
		"full"
	]],
	4853: [[
		"line",
		0,
		100,
		"full"
	], [
		"crystal",
		0,
		100,
		"full"
	]],
	4854: [
		[
			"plasma",
			0,
			96,
			"full"
		],
		[
			"mist",
			11,
			100,
			"full"
		],
		[
			"ring",
			39,
			99,
			"full"
		],
		[
			"line",
			0,
			96,
			"full"
		],
		[
			"rock",
			39,
			100,
			"full"
		]
	],
	4855: [
		[
			"shell",
			0,
			100,
			"full"
		],
		[
			"ring",
			0,
			100,
			"full"
		],
		[
			"line",
			0,
			100,
			"full"
		],
		[
			"box",
			0,
			100,
			"full"
		]
	],
	4856: [
		[
			"plasma",
			9,
			91,
			"full"
		],
		[
			"mist",
			0,
			100,
			"full"
		],
		[
			"ring",
			0,
			100,
			"full"
		],
		[
			"crystal",
			10,
			90,
			"full"
		]
	],
	4857: [
		[
			"plasma",
			0,
			46,
			"windup"
		],
		[
			"plasma",
			46,
			100,
			"release"
		],
		[
			"line",
			0,
			46,
			"windup"
		],
		[
			"line",
			46,
			84,
			"release"
		],
		[
			"crystal",
			10,
			46,
			"windup"
		],
		[
			"crystal",
			46,
			90,
			"release"
		]
	],
	4858: [
		[
			"plasma",
			0,
			100,
			"full"
		],
		[
			"shell",
			0,
			100,
			"full"
		],
		[
			"ring",
			0,
			100,
			"full"
		],
		[
			"line",
			0,
			100,
			"full"
		],
		[
			"crystal",
			0,
			100,
			"full"
		]
	],
	4859: [
		[
			"plasma",
			8,
			66,
			"windup"
		],
		[
			"plasma",
			66,
			99,
			"release"
		],
		[
			"mist",
			0,
			66,
			"windup"
		],
		[
			"mist",
			66,
			100,
			"release"
		],
		[
			"shell",
			0,
			66,
			"windup"
		],
		[
			"shell",
			66,
			99,
			"release"
		],
		[
			"crystal",
			0,
			66,
			"windup"
		],
		[
			"crystal",
			66,
			99,
			"release"
		]
	],
	4860: [
		[
			"plasma",
			0,
			100,
			"full"
		],
		[
			"mist",
			0,
			100,
			"full"
		],
		[
			"line",
			0,
			100,
			"full"
		],
		[
			"rock",
			0,
			100,
			"full"
		],
		[
			"orb",
			0,
			100,
			"full"
		],
		[
			"cone",
			0,
			100,
			"full"
		]
	],
	4861: [
		[
			"mist",
			0,
			64,
			"windup"
		],
		[
			"mist",
			64,
			100,
			"release"
		],
		[
			"shell",
			0,
			62,
			"windup"
		],
		[
			"ring",
			0,
			64,
			"windup"
		],
		[
			"ring",
			64,
			100,
			"release"
		],
		[
			"line",
			0,
			64,
			"windup"
		],
		[
			"line",
			64,
			100,
			"release"
		],
		[
			"orb",
			0,
			62,
			"windup"
		]
	],
	4862: [
		[
			"flame",
			0,
			100,
			"full"
		],
		[
			"line",
			0,
			100,
			"full"
		],
		[
			"crystal",
			0,
			100,
			"full"
		]
	],
	4863: [
		[
			"flame",
			0,
			100,
			"full"
		],
		[
			"ring",
			0,
			100,
			"full"
		],
		[
			"line",
			0,
			100,
			"full"
		],
		[
			"crystal",
			0,
			100,
			"full"
		]
	],
	4864: [
		[
			"plasma",
			0,
			100,
			"full"
		],
		[
			"ring",
			0,
			100,
			"full"
		],
		[
			"line",
			0,
			100,
			"full"
		]
	],
	4865: [
		[
			"plasma",
			0,
			100,
			"full"
		],
		[
			"ring",
			0,
			100,
			"full"
		],
		[
			"line",
			0,
			100,
			"full"
		]
	],
	4866: [[
		"plasma",
		0,
		100,
		"full"
	], [
		"line",
		0,
		100,
		"full"
	]],
	4867: [
		[
			"plasma",
			34,
			100,
			"full"
		],
		[
			"mist",
			0,
			100,
			"full"
		],
		[
			"ring",
			0,
			100,
			"full"
		],
		[
			"line",
			0,
			100,
			"full"
		],
		[
			"crystal",
			0,
			100,
			"full"
		],
		[
			"rock",
			34,
			100,
			"full"
		],
		[
			"orb",
			34,
			100,
			"full"
		]
	],
	4868: [
		[
			"flame",
			0,
			100,
			"full"
		],
		[
			"ring",
			0,
			100,
			"full"
		],
		[
			"line",
			0,
			100,
			"full"
		],
		[
			"crystal",
			0,
			100,
			"full"
		],
		[
			"orb",
			6,
			100,
			"full"
		]
	],
	4869: [
		[
			"plasma",
			0,
			100,
			"full"
		],
		[
			"mist",
			0,
			99,
			"full"
		],
		[
			"ring",
			0,
			100,
			"full"
		],
		[
			"line",
			0,
			100,
			"full"
		],
		[
			"crystal",
			0,
			100,
			"full"
		]
	],
	4870: [
		[
			"plasma",
			0,
			100,
			"full"
		],
		[
			"mist",
			0,
			100,
			"full"
		],
		[
			"ring",
			0,
			100,
			"full"
		],
		[
			"crystal",
			0,
			100,
			"full"
		]
	],
	4871: [
		[
			"plasma",
			0,
			100,
			"full"
		],
		[
			"ring",
			0,
			100,
			"full"
		],
		[
			"line",
			0,
			100,
			"full"
		],
		[
			"crystal",
			0,
			100,
			"full"
		]
	],
	4872: [
		[
			"plasma",
			4,
			61,
			"windup"
		],
		[
			"plasma",
			61,
			96,
			"release"
		],
		[
			"mist",
			0,
			61,
			"windup"
		],
		[
			"crystal",
			11,
			61,
			"windup"
		],
		[
			"crystal",
			61,
			91,
			"release"
		]
	],
	4873: [
		[
			"plasma",
			3,
			98,
			"full"
		],
		[
			"mist",
			0,
			100,
			"full"
		],
		[
			"crystal",
			6,
			94,
			"full"
		]
	],
	4874: [
		[
			"plasma",
			0,
			38,
			"windup"
		],
		[
			"plasma",
			38,
			100,
			"release"
		],
		[
			"mist",
			38,
			99,
			"release"
		],
		[
			"ring",
			0,
			38,
			"windup"
		],
		[
			"ring",
			38,
			100,
			"release"
		],
		[
			"line",
			0,
			38,
			"windup"
		],
		[
			"line",
			38,
			100,
			"release"
		],
		[
			"rock",
			38,
			98,
			"release"
		],
		[
			"cone",
			0,
			38,
			"windup"
		],
		[
			"cone",
			38,
			100,
			"release"
		]
	],
	4875: [
		[
			"mist",
			0,
			62,
			"windup"
		],
		[
			"mist",
			62,
			99,
			"release"
		],
		[
			"shell",
			0,
			62,
			"windup"
		],
		[
			"shell",
			62,
			96,
			"release"
		],
		[
			"ring",
			0,
			62,
			"windup"
		],
		[
			"ring",
			62,
			100,
			"release"
		],
		[
			"line",
			0,
			62,
			"windup"
		],
		[
			"line",
			62,
			100,
			"release"
		],
		[
			"rock",
			0,
			62,
			"windup"
		],
		[
			"rock",
			62,
			99,
			"release"
		],
		[
			"orb",
			0,
			62,
			"windup"
		],
		[
			"orb",
			62,
			96,
			"release"
		]
	],
	4876: [
		[
			"plasma",
			0,
			100,
			"full"
		],
		[
			"mist",
			0,
			100,
			"full"
		],
		[
			"ring",
			0,
			100,
			"full"
		],
		[
			"crystal",
			0,
			100,
			"full"
		],
		[
			"box",
			8,
			98,
			"full"
		]
	],
	4877: [
		[
			"plasma",
			0,
			100,
			"full"
		],
		[
			"shell",
			0,
			100,
			"full"
		],
		[
			"ring",
			0,
			100,
			"full"
		],
		[
			"line",
			0,
			100,
			"full"
		],
		[
			"orb",
			0,
			100,
			"full"
		]
	],
	4878: [
		[
			"plasma",
			0,
			73,
			"windup"
		],
		[
			"plasma",
			73,
			100,
			"release"
		],
		[
			"flame",
			0,
			73,
			"windup"
		],
		[
			"shell",
			0,
			73,
			"windup"
		],
		[
			"shell",
			73,
			88,
			"release"
		],
		[
			"ring",
			0,
			73,
			"windup"
		],
		[
			"ring",
			73,
			100,
			"release"
		],
		[
			"line",
			0,
			73,
			"windup"
		],
		[
			"line",
			73,
			100,
			"release"
		],
		[
			"crystal",
			0,
			73,
			"windup"
		],
		[
			"crystal",
			73,
			100,
			"release"
		],
		[
			"orb",
			0,
			73,
			"windup"
		],
		[
			"orb",
			73,
			88,
			"release"
		]
	],
	4879: [
		[
			"plasma",
			0,
			100,
			"full"
		],
		[
			"mist",
			0,
			100,
			"full"
		],
		[
			"line",
			0,
			100,
			"full"
		],
		[
			"crystal",
			0,
			100,
			"full"
		]
	],
	4880: [
		[
			"plasma",
			0,
			100,
			"full"
		],
		[
			"line",
			0,
			100,
			"full"
		],
		[
			"crystal",
			0,
			100,
			"full"
		]
	],
	4881: [
		[
			"mist",
			0,
			100,
			"full"
		],
		[
			"ring",
			0,
			100,
			"full"
		],
		[
			"line",
			0,
			100,
			"full"
		],
		[
			"box",
			0,
			100,
			"full"
		]
	],
	4882: [
		[
			"mist",
			0,
			100,
			"full"
		],
		[
			"line",
			0,
			100,
			"full"
		],
		[
			"crystal",
			0,
			100,
			"full"
		],
		[
			"rock",
			0,
			100,
			"full"
		]
	],
	4883: [
		[
			"mist",
			0,
			100,
			"full"
		],
		[
			"shell",
			0,
			100,
			"full"
		],
		[
			"ring",
			0,
			100,
			"full"
		],
		[
			"crystal",
			0,
			95,
			"full"
		]
	],
	4884: [
		[
			"plasma",
			0,
			100,
			"full"
		],
		[
			"mist",
			0,
			100,
			"full"
		],
		[
			"shell",
			0,
			100,
			"full"
		],
		[
			"line",
			0,
			100,
			"full"
		]
	],
	4885: [
		[
			"mist",
			0,
			100,
			"full"
		],
		[
			"flame",
			0,
			100,
			"full"
		],
		[
			"line",
			0,
			100,
			"full"
		]
	],
	4886: [[
		"ring",
		0,
		100,
		"full"
	], [
		"line",
		0,
		100,
		"full"
	]],
	4887: [
		[
			"mist",
			0,
			100,
			"full"
		],
		[
			"ring",
			0,
			100,
			"full"
		],
		[
			"line",
			0,
			100,
			"full"
		],
		[
			"crystal",
			0,
			100,
			"full"
		]
	],
	4888: [],
	4889: [],
	4890: [[
		"mist",
		0,
		100,
		"full"
	], [
		"line",
		0,
		100,
		"full"
	]],
	4891: [],
	4892: [
		[
			"plasma",
			0,
			100,
			"full"
		],
		[
			"shell",
			0,
			100,
			"full"
		],
		[
			"line",
			0,
			100,
			"full"
		],
		[
			"crystal",
			0,
			100,
			"full"
		]
	],
	4893: [[
		"crystal",
		0,
		100,
		"full"
	]],
	4894: [[
		"crystal",
		0,
		100,
		"full"
	]],
	4895: [
		[
			"plasma",
			19,
			99,
			"full"
		],
		[
			"mist",
			18,
			100,
			"full"
		],
		[
			"flame",
			18,
			97,
			"full"
		],
		[
			"shell",
			4,
			99,
			"full"
		],
		[
			"ring",
			21,
			99,
			"full"
		],
		[
			"line",
			19,
			94,
			"full"
		],
		[
			"rock",
			18,
			94,
			"full"
		]
	],
	4896: [
		[
			"plasma",
			0,
			42,
			"windup"
		],
		[
			"plasma",
			42,
			53,
			"release"
		],
		[
			"mist",
			0,
			42,
			"windup"
		],
		[
			"mist",
			42,
			100,
			"release"
		],
		[
			"shell",
			46,
			99,
			"release"
		],
		[
			"line",
			3,
			42,
			"windup"
		],
		[
			"crystal",
			0,
			42,
			"windup"
		],
		[
			"crystal",
			42,
			97,
			"release"
		]
	],
	4897: [
		[
			"plasma",
			0,
			52,
			"windup"
		],
		[
			"plasma",
			52,
			100,
			"release"
		],
		[
			"shell",
			55,
			99,
			"release"
		],
		[
			"ring",
			0,
			52,
			"windup"
		],
		[
			"line",
			0,
			52,
			"windup"
		],
		[
			"line",
			52,
			98,
			"release"
		],
		[
			"crystal",
			0,
			52,
			"windup"
		],
		[
			"crystal",
			52,
			99,
			"release"
		]
	],
	4898: [
		[
			"plasma",
			30,
			98,
			"release"
		],
		[
			"mist",
			29,
			100,
			"release"
		],
		[
			"flame",
			0,
			29,
			"windup"
		],
		[
			"flame",
			29,
			97,
			"release"
		],
		[
			"line",
			31,
			95,
			"release"
		]
	],
	4899: [
		[
			"plasma",
			32,
			98,
			"release"
		],
		[
			"mist",
			31,
			100,
			"release"
		],
		[
			"flame",
			0,
			31,
			"windup"
		],
		[
			"flame",
			31,
			100,
			"release"
		],
		[
			"line",
			0,
			31,
			"windup"
		],
		[
			"line",
			31,
			99,
			"release"
		],
		[
			"rock",
			31,
			100,
			"release"
		]
	],
	4900: [
		[
			"plasma",
			0,
			97,
			"full"
		],
		[
			"mist",
			0,
			100,
			"full"
		],
		[
			"flame",
			0,
			97,
			"full"
		],
		[
			"line",
			21,
			93,
			"full"
		],
		[
			"rock",
			20,
			94,
			"full"
		]
	],
	4901: [
		[
			"mist",
			0,
			36,
			"windup"
		],
		[
			"mist",
			36,
			100,
			"release"
		],
		[
			"shell",
			40,
			100,
			"release"
		],
		[
			"ring",
			38,
			99,
			"release"
		],
		[
			"line",
			0,
			36,
			"windup"
		],
		[
			"line",
			36,
			100,
			"release"
		],
		[
			"rock",
			36,
			95,
			"release"
		],
		[
			"orb",
			0,
			36,
			"windup"
		]
	],
	4902: [
		[
			"plasma",
			0,
			39,
			"windup"
		],
		[
			"plasma",
			39,
			61,
			"release"
		],
		[
			"mist",
			39,
			99,
			"release"
		],
		[
			"flame",
			0,
			39,
			"windup"
		],
		[
			"flame",
			39,
			61,
			"release"
		],
		[
			"shell",
			0,
			39,
			"windup"
		],
		[
			"shell",
			39,
			99,
			"release"
		],
		[
			"ring",
			42,
			99,
			"release"
		],
		[
			"line",
			0,
			39,
			"windup"
		],
		[
			"line",
			39,
			99,
			"release"
		],
		[
			"crystal",
			39,
			95,
			"release"
		],
		[
			"rock",
			0,
			39,
			"windup"
		],
		[
			"rock",
			39,
			61,
			"release"
		]
	],
	4903: [
		[
			"plasma",
			0,
			29,
			"windup"
		],
		[
			"plasma",
			29,
			95,
			"release"
		],
		[
			"mist",
			1,
			29,
			"windup"
		],
		[
			"mist",
			31,
			100,
			"release"
		],
		[
			"line",
			0,
			29,
			"windup"
		],
		[
			"line",
			29,
			100,
			"release"
		],
		[
			"crystal",
			29,
			100,
			"release"
		],
		[
			"rock",
			1,
			29,
			"windup"
		],
		[
			"rock",
			29,
			98,
			"release"
		]
	],
	4904: [
		[
			"plasma",
			0,
			54,
			"windup"
		],
		[
			"plasma",
			54,
			99,
			"release"
		],
		[
			"mist",
			54,
			100,
			"release"
		],
		[
			"flame",
			54,
			98,
			"release"
		],
		[
			"ring",
			0,
			54,
			"windup"
		],
		[
			"ring",
			54,
			99,
			"release"
		],
		[
			"line",
			0,
			54,
			"windup"
		],
		[
			"line",
			54,
			96,
			"release"
		],
		[
			"rock",
			54,
			97,
			"release"
		]
	],
	4905: [
		[
			"shell",
			0,
			38,
			"windup"
		],
		[
			"shell",
			38,
			100,
			"release"
		],
		[
			"ring",
			0,
			38,
			"windup"
		],
		[
			"ring",
			38,
			100,
			"release"
		],
		[
			"line",
			0,
			38,
			"windup"
		],
		[
			"line",
			38,
			100,
			"release"
		],
		[
			"crystal",
			0,
			38,
			"windup"
		],
		[
			"crystal",
			38,
			100,
			"release"
		]
	],
	4906: [
		[
			"shell",
			46,
			99,
			"release"
		],
		[
			"ring",
			0,
			46,
			"windup"
		],
		[
			"ring",
			46,
			96,
			"release"
		],
		[
			"line",
			0,
			46,
			"windup"
		],
		[
			"line",
			46,
			100,
			"release"
		],
		[
			"crystal",
			47,
			98,
			"release"
		]
	],
	4907: [
		[
			"plasma",
			22,
			93,
			"full"
		],
		[
			"mist",
			0,
			100,
			"full"
		],
		[
			"flame",
			0,
			100,
			"full"
		],
		[
			"line",
			23,
			91,
			"full"
		],
		[
			"crystal",
			21,
			96,
			"full"
		]
	],
	4908: [
		[
			"plasma",
			0,
			29,
			"windup"
		],
		[
			"plasma",
			29,
			100,
			"release"
		],
		[
			"flame",
			0,
			29,
			"windup"
		],
		[
			"flame",
			29,
			100,
			"release"
		],
		[
			"ring",
			0,
			29,
			"windup"
		],
		[
			"line",
			0,
			29,
			"windup"
		],
		[
			"line",
			29,
			100,
			"release"
		],
		[
			"rock",
			29,
			95,
			"release"
		]
	],
	4909: [
		[
			"flame",
			1,
			27,
			"windup"
		],
		[
			"flame",
			27,
			100,
			"release"
		],
		[
			"line",
			0,
			27,
			"windup"
		],
		[
			"line",
			27,
			100,
			"release"
		],
		[
			"crystal",
			27,
			95,
			"release"
		],
		[
			"rock",
			1,
			27,
			"windup"
		],
		[
			"rock",
			27,
			100,
			"release"
		]
	],
	4910: [
		[
			"shell",
			0,
			100,
			"full"
		],
		[
			"line",
			0,
			98,
			"full"
		],
		[
			"rock",
			0,
			82,
			"full"
		]
	],
	4911: [
		[
			"plasma",
			43,
			97,
			"release"
		],
		[
			"mist",
			42,
			100,
			"release"
		],
		[
			"flame",
			0,
			42,
			"windup"
		],
		[
			"flame",
			42,
			98,
			"release"
		],
		[
			"shell",
			0,
			42,
			"windup"
		],
		[
			"shell",
			42,
			99,
			"release"
		],
		[
			"line",
			0,
			42,
			"windup"
		],
		[
			"line",
			42,
			97,
			"release"
		],
		[
			"rock",
			0,
			42,
			"windup"
		],
		[
			"rock",
			42,
			100,
			"release"
		]
	],
	4912: [
		[
			"plasma",
			53,
			98,
			"release"
		],
		[
			"mist",
			0,
			53,
			"windup"
		],
		[
			"mist",
			53,
			100,
			"release"
		],
		[
			"flame",
			0,
			53,
			"windup"
		],
		[
			"flame",
			53,
			98,
			"release"
		],
		[
			"shell",
			0,
			53,
			"windup"
		],
		[
			"shell",
			53,
			99,
			"release"
		],
		[
			"line",
			0,
			53,
			"windup"
		],
		[
			"line",
			53,
			99,
			"release"
		],
		[
			"rock",
			0,
			53,
			"windup"
		],
		[
			"rock",
			53,
			99,
			"release"
		]
	],
	4913: [
		[
			"mist",
			0,
			51,
			"windup"
		],
		[
			"flame",
			0,
			51,
			"windup"
		],
		[
			"flame",
			51,
			99,
			"release"
		],
		[
			"ring",
			0,
			51,
			"windup"
		],
		[
			"ring",
			51,
			99,
			"release"
		],
		[
			"line",
			0,
			51,
			"windup"
		],
		[
			"line",
			51,
			98,
			"release"
		],
		[
			"crystal",
			0,
			51,
			"windup"
		],
		[
			"crystal",
			51,
			99,
			"release"
		],
		[
			"rock",
			51,
			100,
			"release"
		]
	],
	4914: [
		[
			"plasma",
			0,
			26,
			"windup"
		],
		[
			"plasma",
			26,
			100,
			"release"
		],
		[
			"shell",
			0,
			26,
			"windup"
		],
		[
			"shell",
			26,
			100,
			"release"
		],
		[
			"ring",
			29,
			99,
			"release"
		],
		[
			"line",
			27,
			95,
			"release"
		],
		[
			"crystal",
			26,
			96,
			"release"
		]
	],
	4915: [
		[
			"plasma",
			0,
			37,
			"windup"
		],
		[
			"plasma",
			37,
			100,
			"release"
		],
		[
			"mist",
			0,
			37,
			"windup"
		],
		[
			"ring",
			0,
			37,
			"windup"
		],
		[
			"ring",
			37,
			99,
			"release"
		],
		[
			"line",
			37,
			94,
			"release"
		],
		[
			"rock",
			37,
			96,
			"release"
		]
	],
	4916: [
		[
			"plasma",
			0,
			43,
			"windup"
		],
		[
			"plasma",
			43,
			100,
			"release"
		],
		[
			"mist",
			0,
			43,
			"windup"
		],
		[
			"line",
			43,
			98,
			"release"
		],
		[
			"rock",
			43,
			97,
			"release"
		]
	],
	4917: [
		[
			"plasma",
			62,
			99,
			"release"
		],
		[
			"flame",
			0,
			61,
			"windup"
		],
		[
			"flame",
			61,
			100,
			"release"
		],
		[
			"shell",
			0,
			61,
			"windup"
		],
		[
			"ring",
			0,
			61,
			"windup"
		],
		[
			"ring",
			61,
			100,
			"release"
		],
		[
			"line",
			0,
			61,
			"windup"
		],
		[
			"line",
			61,
			100,
			"release"
		],
		[
			"crystal",
			0,
			61,
			"windup"
		],
		[
			"crystal",
			61,
			99,
			"release"
		]
	],
	4918: [
		[
			"plasma",
			17,
			59,
			"full"
		],
		[
			"mist",
			16,
			99,
			"full"
		],
		[
			"shell",
			20,
			79,
			"full"
		],
		[
			"ring",
			18,
			79,
			"full"
		],
		[
			"line",
			18,
			98,
			"full"
		],
		[
			"rock",
			0,
			98,
			"full"
		]
	],
	4919: [
		[
			"plasma",
			0,
			83,
			"full"
		],
		[
			"mist",
			0,
			100,
			"full"
		],
		[
			"ring",
			2,
			83,
			"full"
		],
		[
			"line",
			0,
			100,
			"full"
		],
		[
			"crystal",
			0,
			100,
			"full"
		]
	],
	4920: [
		[
			"plasma",
			2,
			28,
			"windup"
		],
		[
			"plasma",
			28,
			97,
			"release"
		],
		[
			"mist",
			0,
			28,
			"windup"
		],
		[
			"ring",
			0,
			28,
			"windup"
		],
		[
			"line",
			0,
			28,
			"windup"
		],
		[
			"line",
			28,
			100,
			"release"
		],
		[
			"crystal",
			28,
			99,
			"release"
		]
	],
	4921: [
		[
			"plasma",
			1,
			25,
			"windup"
		],
		[
			"plasma",
			25,
			100,
			"release"
		],
		[
			"mist",
			0,
			25,
			"windup"
		],
		[
			"ring",
			0,
			25,
			"windup"
		],
		[
			"ring",
			25,
			100,
			"release"
		],
		[
			"line",
			0,
			25,
			"windup"
		],
		[
			"line",
			25,
			100,
			"release"
		],
		[
			"crystal",
			0,
			25,
			"windup"
		],
		[
			"crystal",
			25,
			100,
			"release"
		],
		[
			"cone",
			1,
			25,
			"windup"
		],
		[
			"cone",
			25,
			94,
			"release"
		]
	],
	4922: [
		[
			"plasma",
			0,
			67,
			"windup"
		],
		[
			"plasma",
			67,
			98,
			"release"
		],
		[
			"ring",
			0,
			67,
			"windup"
		],
		[
			"ring",
			67,
			99,
			"release"
		],
		[
			"line",
			0,
			67,
			"windup"
		],
		[
			"line",
			67,
			100,
			"release"
		],
		[
			"crystal",
			2,
			67,
			"windup"
		],
		[
			"crystal",
			67,
			100,
			"release"
		],
		[
			"cone",
			2,
			67,
			"windup"
		],
		[
			"cone",
			67,
			100,
			"release"
		]
	],
	4923: [
		[
			"plasma",
			0,
			29,
			"windup"
		],
		[
			"plasma",
			29,
			87,
			"release"
		],
		[
			"mist",
			0,
			29,
			"windup"
		],
		[
			"flame",
			29,
			100,
			"release"
		],
		[
			"ring",
			0,
			29,
			"windup"
		],
		[
			"line",
			0,
			29,
			"windup"
		],
		[
			"line",
			29,
			100,
			"release"
		],
		[
			"crystal",
			0,
			29,
			"windup"
		],
		[
			"rock",
			29,
			100,
			"release"
		]
	],
	4924: [
		[
			"plasma",
			0,
			56,
			"windup"
		],
		[
			"plasma",
			56,
			96,
			"release"
		],
		[
			"mist",
			0,
			56,
			"windup"
		],
		[
			"mist",
			56,
			99,
			"release"
		],
		[
			"line",
			0,
			56,
			"windup"
		],
		[
			"line",
			56,
			93,
			"release"
		],
		[
			"rock",
			15,
			56,
			"windup"
		],
		[
			"rock",
			56,
			96,
			"release"
		]
	],
	4925: [
		[
			"mist",
			0,
			32,
			"windup"
		],
		[
			"mist",
			32,
			100,
			"release"
		],
		[
			"shell",
			34,
			100,
			"release"
		],
		[
			"ring",
			33,
			100,
			"release"
		],
		[
			"line",
			0,
			32,
			"windup"
		],
		[
			"line",
			32,
			100,
			"release"
		],
		[
			"rock",
			32,
			100,
			"release"
		]
	]
};
//#endregion
//#region src/packs/atlas/parts.js
const parts = {
	orb: [
		"charge-orb",
		"Core",
		"Charged core"
	],
	trail: [
		"motion-trail",
		"Trail",
		"Swept trail"
	],
	beam: [
		"beam-tube",
		"Beam",
		"Energy column"
	],
	runes: [
		"runic-ring",
		"Seal",
		"Glyph circle"
	],
	lightning: [
		"arc-lightning",
		"Arc",
		"Branching discharge"
	],
	crystals: [
		"crystal-vein",
		"Debris",
		"Faceted fragments"
	],
	smoke: [
		"volume-plume",
		"Fluid",
		"Suspended vapour"
	],
	sparks: [
		"spark-burst",
		"Sparks",
		"Secondary particles"
	],
	wave: [
		"shockwave-ring",
		"Wave",
		"Pressure front"
	],
	impact: [
		"impact-flash",
		"Impact",
		"Contact flash"
	],
	vortex: [
		"twin-vortex",
		"Core",
		"Spiral flow"
	],
	flower: [
		"butterfly-flower",
		"Core",
		"Petal layers"
	],
	shield: [
		"hex-barrier",
		"Shield",
		"Protective shell"
	],
	portal: [
		"portal-gate",
		"Seal",
		"Threshold"
	],
	cracks: [
		"ground-crack",
		"Impact",
		"Surface fissures"
	],
	blades: [
		"ribbon-slash",
		"Trail",
		"Blade arc"
	],
	warning: [
		"ground-wave",
		"Seal",
		"Warning perimeter"
	],
	chains: [
		"aether-loom",
		"Trail",
		"Binding strands"
	],
	rain: [
		"ice-ribbons",
		"Trail",
		"Falling streaks"
	]
};
function anatomy(study) {
	return study.parts.split(" ").map((key) => {
		const [block, role, label] = parts[key];
		const after = key === "impact" || key === "wave" || key === "cracks";
		return {
			partId: "stage:" + key,
			label,
			role,
			blockId: "blk-" + block,
			timing: [after ? study.hit ?? 0 : 0, 1],
			descriptionKey: "graphParts.atlasPart",
			description: label + " in " + study.title + ". " + study.note
		};
	});
}
//#endregion
//#region src/packs/atlas/bouquet.js
const original = studies$2.find((s) => s.paint === "roses").id;
const themes = {
	carmine: {
		colors: [
			"#780c37",
			"#f22554",
			"#ffbaa1"
		],
		leafPalette: [
			"#121939",
			"#43ac8f",
			"#93b77f"
		],
		auraPalette: [
			"#ff5387",
			"#f22554",
			"#ffbd51"
		],
		roseIce: false
	},
	ice: {
		colors: [
			"#142465",
			"#53c8ff",
			"#ebffff"
		],
		leafPalette: [
			"#14254e",
			"#4381be",
			"#90fff9"
		],
		auraPalette: [
			"#4172ff",
			"#289dff",
			"#adffff"
		],
		roseIce: true
	},
	amber: {
		colors: [
			"#a32a0f",
			"#ff9815",
			"#fff5a4"
		],
		leafPalette: [
			"#0b2927",
			"#8dba40",
			"#ecfc9a"
		],
		auraPalette: [
			"#ff6231",
			"#ff7913",
			"#ffdf77"
		],
		roseIce: false
	},
	violet: {
		colors: [
			"#39116e",
			"#ca66ff",
			"#ffe4fa"
		],
		leafPalette: [
			"#24163f",
			"#8370cb",
			"#efbeff"
		],
		auraPalette: [
			"#fd72ed",
			"#9341f7",
			"#ffbef9"
		],
		roseIce: false
	}
};
function bouquet(seed = original) {
	const n = seed >>> 0;
	if (n === original) return {
		shed: 19,
		flowers: [
			[
				0,
				1.82,
				-.21,
				1.03,
				.14,
				.64,
				.07,
				35,
				13,
				1,
				0
			],
			[
				-1.36,
				.91,
				.27,
				.59,
				-.61,
				.71,
				.17,
				23,
				7,
				.9,
				0
			],
			[
				1.62,
				1.16,
				.33,
				.54,
				.52,
				.33,
				.23,
				17,
				7,
				.54,
				0
			]
		]
	};
	const random = jumpGenerator(n, 5);
	const between = (a, b) => a + (b - a) * random();
	const count = 1 + (n + 1) % 4;
	const side = random() < .5 ? -1 : 1;
	const flowers = [[
		-side * (count === 1 ? .36 : .12),
		between(1.63, 2.1),
		between(-.48, -.09),
		between(.82, 1.09),
		between(-.33, .48),
		between(.43, .88),
		between(.04, .1),
		28 + (n >>> 2) % 12,
		9 + Math.floor(n / 48) % 8,
		1,
		random() * 6.28
	]];
	for (let i = 0; i < count; i++) {
		const sign = i % 2 ? -side : side, front = i >= 2;
		const radius = front ? between(.32, .44) : between(.43, .65);
		const x = sign * (front ? count === 3 ? .24 : .68 : between(1.32, 1.68));
		const y = front ? between(.56, .94) : between(.88, 1.49);
		const z = front ? between(1.12, 1.47) : between(.06, .57);
		flowers.push([
			x,
			y,
			z,
			radius,
			sign * between(.13, .72),
			between(.35, .91),
			.112 + i * .041 + random() * .04,
			13 + Math.floor(13 * random()),
			4 + Math.floor(6 * random()),
			between(.51, 1.02),
			random() * 6.28
		]);
	}
	return {
		flowers,
		shed: 12 + Math.floor(20 * random())
	};
}
function bouquetStats(seed) {
	const { flowers, shed } = bouquet(seed);
	return {
		roses: flowers.length,
		petals: flowers.reduce((n, f) => n + f[7], 0),
		leaves: flowers.reduce((n, f) => n + f[8], 0),
		shed
	};
}
//#endregion
//#region src/packs/atlas/pack.js
const tones = {
	fire: "Fire 80152a ff5616 fff0a3",
	ice: "Ice 22437c 59ceff ebfaff",
	water: "Water 182381 168aff 8bffff",
	wind: "Air 42627a 8fc9d3 efffff",
	earth: "Earth 60362a cb9049 ffe4a9",
	lightning: "Lightning 2622ac 397aff b6faff",
	holy: "Light 936331 ffb747 fffde3",
	venom: "Poison 243d19 9ce52c f5ff9b",
	leaf: "Nature 095543 46d79a dfffa1",
	shadow: "Shadow 180c33 9025d8 ff75d1",
	arcane: "Arcane 391181 a364ff fce1ff",
	solar: "Light a54711 ffa21e fffbc9",
	blood: "Blood 6d030e f72720 ffb253",
	ink: "Shadow 130f1e 545367 fffefe",
	rainbow: "Cosmos 5612ae f63898 fff7bd",
	ash: "Air 342e42 837e95 ddd9eb",
	rose: "Nature " + themes.carmine.colors.map((c) => c.slice(1)).join(" ")
};
const atlas = Object.entries({
	flight: studies$1,
	fields: studies$2,
	air: studies$3,
	impacts: studies
}).flatMap(([family, list]) => list.map((s) => ({
	...s,
	family
}))).sort((a, b) => a.id - b.id);
const isBouquet = (s) => !s.mini && atlas[s.variant]?.paint === "roses";
const dynamics = {
	atlasGravity: [
		"Gravity",
		-2,
		2,
		.05,
		"",
		0,
		"Positive gravity pulls down. Negative gravity lifts."
	],
	atlasMorph: [
		"Shape morph",
		0,
		2,
		.01,
		"×",
		1,
		"A value of 1 preserves the original shape."
	],
	atlasForce: [
		"Point force",
		-2,
		2,
		.05,
		"",
		0,
		"Negative force attracts. Positive force repels."
	],
	atlasX: [
		"Point X",
		-4,
		4,
		.05,
		" m",
		0,
		"Local horizontal position of the force."
	],
	atlasY: [
		"Point Y",
		0,
		4,
		.05,
		" m",
		1.5,
		"Local height of the force."
	],
	atlasZ: [
		"Point Z",
		-4,
		4,
		.05,
		" m",
		0,
		"Local depth of the force."
	]
};
const physicsHint = "Positive gravity pulls down. Negative force attracts and positive force repels. Move the point with X, Y and Z.";
const motionKeys = Object.keys(dynamics);
const motionParams = Object.fromEntries(Object.entries(dynamics).map(([key, [label, minimum, maximum, , , value, description]]) => [key, {
	type: "number",
	minimum,
	maximum,
	default: value,
	description,
	"x-label": label,
	"x-range": "editor"
}]));
function atlasCatalog() {
	return atlas.map(({ id, title, note, source, parts, hit, type, tone, family, paint }, variant) => {
		const [element, ...colors] = tones[tone].split(" ");
		const point = paint === "crucible" ? [
			-1.45,
			.04,
			0
		] : type === "projectile" ? [
			1.61,
			paint === "comet" ? .35 : 1.47,
			0
		] : type === "beam" ? [
			paint === "deflect" ? -.27 : 2.23,
			1.48,
			0
		] : [
			0,
			0,
			0
		];
		const phases = paint === "crucible" ? [
			[0, "Blade"],
			[.45 / 21, "Unravel"],
			[2 / 21, "Vortex"],
			[6.5 / 21, "Bloom"],
			[10.3 / 21, "Ignition"],
			[13.18 / 21, "Sweep"],
			[17.72 / 21, "Aftershocks"],
			[19.12 / 21, "Cool"]
		] : hit ? [
			[0, "Gather"],
			[hit * .58, "Release"],
			[hit, "Contact"],
			[.82, "Dissolve"]
		] : [
			[0, "Form"],
			[.22, "Rise"],
			[.51, "Sustain"],
			[.82, "Dissolve"]
		];
		return {
			id,
			cat: "volume-atlas",
			kind: "atlas",
			variant,
			short: title,
			name: note,
			inspiration: "Volume Atlas",
			element,
			scaleTag: family === "impacts" ? "epic" : "medium",
			colors: colors.map((c) => "#" + c),
			...paint === "roses" ? structuredClone(themes.carmine) : {},
			size: 1,
			energy: 1,
			mods: [],
			loop: false,
			phases,
			duration: paint === "crucible" ? 21 : paint === "deflect" ? 5 : paint === "roses" ? 8 : type === "feedback" ? 1.25 : family === "impacts" ? 3.6 : family === "flight" ? 2.65 : 4,
			contacts: hit ? [{
				at: hit,
				type: "impact",
				point,
				power: .7,
				span: .18,
				x: 0,
				y: 0
			}] : [],
			keywords: [
				family,
				type,
				parts,
				source ? "00gamedevs 00vchannel " + source : "eteru original"
			].join(" ")
		};
	});
}
var pack_default = definePack({
	key: "atlas",
	label: "Volume Atlas",
	catalog: atlasCatalog,
	search: { fresh: true },
	kinds: [defineKind({
		kind: "atlas",
		defaults: Object.fromEntries(motionKeys.map((key) => [key, motionParams[key].default])),
		params: {
			...motionParams,
			variant: {
				type: "integer",
				minimum: 0,
				maximum: atlas.length - 1,
				default: 0,
				description: "Volume Atlas study index."
			},
			leafPalette: {
				type: "array",
				minItems: 3,
				maxItems: 3,
				items: {
					type: "string",
					pattern: "^#[0-9a-fA-F]{6}$"
				},
				description: "Foliage shadow, body and veins."
			},
			auraPalette: {
				type: "array",
				minItems: 3,
				maxItems: 3,
				items: {
					type: "string",
					pattern: "^#[0-9a-fA-F]{6}$"
				},
				description: "Spark, flame and filament colors."
			},
			roseIce: {
				type: "boolean",
				description: "Chill the flame and grow ice crystals in the mist."
			},
			mini: {
				type: "string",
				enum: Object.keys(labels),
				description: "Isolate one animated material or geometry channel."
			},
			miniFrom: {
				type: "number",
				minimum: 0,
				maximum: 1,
				description: "First source phase."
			},
			miniTo: {
				type: "number",
				minimum: 0,
				maximum: 1,
				description: "Last source phase."
			},
			contacts: {
				type: "array",
				description: "Contact markers in normalized time."
			}
		},
		controls: {
			measure: "spell",
			customVariation: isBouquet,
			bouquet: (s) => isBouquet(s) ? {
				themes,
				stats: bouquetStats(s.seed)
			} : null,
			title: "Study and physics",
			keys: motionKeys,
			dynamics,
			physicsHint,
			clip: [
				select("studyClipID", "Study", (s, ui) => Object.fromEntries(ui.records.filter((e) => e.kind === s.kind).map((e) => [e.id, e.short])), (s) => s.id),
				hint((s) => s.name),
				range("atlasGravity"),
				range("atlasMorph"),
				range("atlasForce"),
				hint(physicsHint),
				range("atlasX"),
				range("atlasY"),
				range("atlasZ")
			]
		},
		search: {
			families: ["spells"],
			tags: "volumetric volume atlas",
			classify: (e) => ({ type: atlas[e.variant].type }),
			ward: (e) => atlas[e.variant].type === "barrier",
			minis: (e) => windows[e.id]?.map(([key, start, end, phase]) => ({
				key: key + "-" + phase,
				label: labels[key] + (phase === "full" ? "" : phase === "windup" ? " · Build" : " · Hit"),
				params: {
					mini: key,
					miniFrom: start / 100,
					miniTo: end / 100
				}
			})),
			stages: (e) => anatomy(atlas[e.variant])
		},
		interface: {
			anchors: {
				origin: [
					0,
					0,
					0
				],
				center: [
					0,
					1.5,
					0
				]
			},
			events: ["impact"],
			actions: ["start", "stop"]
		}
	})]
});
//#endregion
export { shapes as a, themes as i, pack_default as n, bouquet as r, atlas as t };
