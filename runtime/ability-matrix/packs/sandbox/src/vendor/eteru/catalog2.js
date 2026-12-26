/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { n as arsenalDefaults } from "./catalog.js";
import { i as shiftColorHslSrgb } from "./color.js";
import { n as jumpGenerator } from "./rng.js";
import { t as playBlade } from "./bladeScore.js";
//#region src/effects/collections/bladeCatalog.js
function bladeCatalog() {
	const score = [
		[
			"Rock Splitter",
			"A two-handed slash accelerates from the shoulder to the ground, flinging sharp chips from the trench.",
			1.94,
			"epic"
		],
		[
			"Backhand Axe",
			"A broad axe swing casts sparks sideways. The blade then sweeps back low over the ground.",
			1.74,
			"medium"
		],
		[
			"Rising Cut",
			"A quick parry opens into an upward cut. Tiny fragments scatter on contact.",
			1.46,
			"small"
		],
		[
			"Avalanche Hammer",
			"The hammer strikes straight down, bounces and slams harder a second time. Cracks radiate from the impact.",
			2.37,
			"epic"
		],
		[
			"Spear Wedge",
			"Three thrusts from different heights converge on the target. The last breaks through the guard.",
			1.85,
			"medium"
		],
		[
			"Double Counter",
			"Two diagonal cuts change direction as the blades meet. Metal filings trace the counterattack.",
			1.55,
			"medium"
		],
		[
			"Shield Rush",
			"A curved shield wake pushes the air ahead of it. A sudden stop throws up rubble and sparks.",
			1.82,
			"epic"
		],
		[
			"Sickle Hook",
			"The blade hooks behind the guard, then pulls back to the middle trailing wisps of dust.",
			1.77,
			"medium"
		],
		[
			"Vaulting Thrust",
			"A burst at takeoff leads into a high arc and a downward thrust that scatters gravel.",
			2.18,
			"epic"
		],
		[
			"Close Quarters",
			"Rapid alternating knife cuts at rib height end with a short thrust.",
			1.42,
			"small"
		],
		[
			"Guard Breaker",
			"Two edges clash. A disarming blow clears the way for an overhead cut.",
			2.07,
			"medium"
		],
		[
			"Glaive Sweep",
			"Two full turns at different heights bring the outer edge down in a low sweep across the ground.",
			2.22,
			"epic"
		],
		[
			"Heel Strike",
			"A low slide kicks up gravel before the heel sweeps upward in a sudden crescent.",
			1.63,
			"small"
		],
		[
			"Ridge Breaker",
			"The blade scrapes the ground before the lunge, then rises sharply through the target.",
			2.05,
			"epic"
		],
		[
			"Arrow Volley",
			"Three arrows fall at increasingly steep angles and bury their tips in the stony ground.",
			1.97,
			"medium"
		],
		[
			"Chain Whip",
			"A wave travels down the chain, tightening the loop and snapping the tip into the target’s flank.",
			1.94,
			"medium"
		],
		[
			"Comet Cross",
			"Three rapid katana cuts form a double cross. Their intersection explodes after a brief delay.",
			2.18,
			"medium"
		],
		[
			"Dragon Spiral",
			"Twin spirals rise and tighten at the summit before plunging back into the ground.",
			2.64,
			"epic"
		],
		[
			"Edge of Time",
			"A flash hangs in the air as the blade clears its sheath. A flurry of cuts tears through it before it fades.",
			1.89,
			"medium"
		],
		[
			"Constellation Bow",
			"A spectral bowstring draws taut. Converging rays form an arrowhead and launch a volley of light.",
			2.25,
			"epic"
		],
		[
			"Zenith Strike",
			"An uppercut lifts dust from the ground. Two colliding arcs unleash a second shock wave in midair.",
			2.28,
			"epic"
		],
		[
			"Beast Claws",
			"Three parallel slashes meet three more from the opposite direction, trapping the target in a web of energy.",
			1.87,
			"medium"
		],
		[
			"Thousand Cuts Bloom",
			"Petal-shaped strokes curl back into a rosette, then collapse into the center.",
			2.32,
			"medium"
		],
		[
			"Horizon Piercer",
			"A coil of energy wraps a thrust along the horizon. A series of flashes erupts at the target.",
			1.89,
			"epic"
		],
		[
			"Meteor Cascade",
			"Six slanted blades strike the ground before a final blow tears the surface apart.",
			2.68,
			"epic"
		],
		[
			"Soul Pressure",
			"Streams of spiritual power converge at one point. After a short pause, the trapped energy bursts in every direction.",
			2.51,
			"epic"
		],
		[
			"Moon of Souls",
			"Two opposing blade arcs open a rift. A massive crescent of spiritual energy emerges from its center.",
			2.1,
			"medium"
		],
		[
			"Void Dash",
			"Three leaps between impact points draw a zigzag. Their afterimages catch the final blow.",
			1.65,
			"small"
		],
		[
			"Orbital Cut",
			"Two tilted rings wind tightly around the clash. A vertical slash drives them apart.",
			2.36,
			"epic"
		],
		[
			"Reaper’s Mark",
			"A broad spectral scythe carves a three-stroke mark. A fourth, tearing slash splits it down the middle.",
			1.78,
			"small"
		],
		[
			"Phantom Sickle",
			"A crescent of spiritual energy arcs into the distance, turns and returns for a second strike.",
			2.2,
			"medium"
		],
		[
			"Final Supernova",
			"An accelerating sequence of horizontal and vertical cuts compresses energy into a core that explodes at the end of the combo.",
			2.91,
			"epic"
		]
	];
	const palettes = [
		[
			"Iron",
			"Metal",
			"Iron",
			"26364a f57a27 fff7ce",
			"Metal filings bounce off the ground just after impact."
		],
		[
			"Gust",
			"Air",
			"Gust",
			"243548 a4c9d6 ffeac6",
			"The reverse swing leaves thin trails of compressed air."
		],
		[
			"Ember",
			"Fire",
			"Ember",
			"561a1c ed4d16 ffdf87",
			"Hot particles leave a long, warm trail."
		],
		[
			"Quartz",
			"Earth",
			"Quartz",
			"2e2728 bc8261 fff1cf",
			"The heavy impact throws larger rocks and a thicker cloud of dust."
		],
		[
			"Frost",
			"Ice",
			"Frost",
			"163765 65bdf4 f8fffa",
			"Short, sharp strokes break into a fan of crystals."
		],
		[
			"Scar",
			"Blood",
			"Scar",
			"34121d ce2541 ffc497",
			"A second, shorter trail follows the main blade."
		],
		[
			"Thunder",
			"Lightning",
			"Thunder",
			"291943 9b82ff d5faff",
			"Irregular arcs leap along the cutting edge."
		],
		[
			"Thorn",
			"Nature",
			"Thorn",
			"112f32 7daf54 ffe6ac",
			"Two tendrils curl around the path of the strike."
		],
		[
			"Tide",
			"Water",
			"Tide",
			"0f2945 27a8b6 fff2ca",
			"A broad fan ripples outward a moment after the blow."
		],
		[
			"Dusk",
			"Shadow",
			"Dusk",
			"150d26 774966 fbd08f",
			"A dark edge lingers and releases a delayed flash."
		],
		[
			"Crown",
			"Light",
			"Crown",
			"842b0c ffa727 fff8c9",
			"Motes of light split into rays on contact."
		],
		[
			"Lightning",
			"Lightning",
			"Lightning",
			"20125a 395cff 99ffff",
			"Jagged branches link the blade to its afterimages."
		],
		[
			"Blaze",
			"Fire",
			"Blaze",
			"720720 ff3812 fff673",
			"The blade leaves a flowing mane of embers."
		],
		[
			"Void",
			"Cosmos",
			"Void",
			"130932 a343ff ffe3fa",
			"Fragments orbit the point of impact."
		],
		[
			"Blizzard",
			"Ice",
			"Blizzard",
			"052857 16bfff d9fff6",
			"Ice fractures in a fan of sharp lines."
		],
		[
			"Venom",
			"Poison",
			"Venom",
			"330c4b 8bd523 f6ffd6",
			"A second, toxic afterimage races behind the main cut."
		],
		[
			"Ritual",
			"Arcane",
			"Ritual",
			"461468 ff4794 9dfbff",
			"A trembling arc links the points of power."
		],
		[
			"Grove",
			"Nature",
			"Grove",
			"003640 0ddca3 fff69b",
			"Twin pairs of ribbons wind around the original trail."
		],
		[
			"Torrent",
			"Water",
			"Torrent",
			"0b1764 1a9ff1 b6fff2",
			"A second, broader wave of energy catches up to the strike."
		],
		[
			"Eclipse",
			"Shadow",
			"Eclipse",
			"120821 8b2153 ffa685",
			"The shadow of the cut hangs still until a delayed spark pierces it from within."
		]
	];
	const speeds = [
		1,
		.88,
		1.05,
		1.18,
		.92,
		1.06,
		.87,
		.96,
		1.1,
		1.2
	];
	const list = [];
	score.forEach(([title, description, d, scaleTag], j) => {
		for (let i = 0; i < 10; i++) {
			const arcFlash = j >= 16, variant = j * 10 + i;
			const [tag, element, palette, colors, accent] = j >= 25 && i === 9 ? [
				"Eclipse",
				"Shadow",
				"Eclipse",
				"05030b ef071e ffc399",
				"A black edge traps the crimson core. A delayed pressure wave breaks it into fragments."
			] : palettes[(arcFlash ? 10 : 0) + i];
			const duration = +(d * speeds[i]).toFixed(3);
			list.push({
				id: 1981 + variant,
				cat: arcFlash ? "sword-arts" : "heavy-clashes",
				kind: "blade",
				short: title + " · " + tag,
				name: description + " " + accent,
				colors: colors.split(" ").map((c) => "#" + c),
				mods: [],
				size: 1,
				energy: 1,
				duration,
				loop: false,
				variant,
				element,
				scaleTag,
				inspiration: j >= 25 ? "Spirit Arts" : arcFlash ? "Kinetic Blade" : "Heavy Combat",
				palette
			});
		}
	});
	return list;
}
const contactsByVariant = /* @__PURE__ */ new Map();
function bladeContacts(s) {
	const variant = s.variant ?? s.id - 1981;
	if (!contactsByVariant.has(variant)) return buildBladeContacts(variant);
	return contactsByVariant.get(variant).map((hit) => ({ ...hit }));
}
function buildBladeContacts(variant) {
	const result = [];
	const mirror = [
		1,
		4,
		7,
		9
	].includes(variant % 10) ? -1 : 1;
	playBlade(Math.floor(variant / 10), { hit(at, point, power = 1, axis = [
		0,
		0,
		0
	], ground = point[1] < .35) {
		const x = mirror * (axis[0] || Math.max(-1, Math.min(1, point[0] / 3)));
		const y = ground ? -1 : axis[1] || 0;
		result.push({
			at,
			power,
			ground,
			x,
			y
		});
		if (variant % 10 === 9 && power >= 1) result.push({
			at: at + .118,
			power: power * .46,
			ground: false,
			x: -x,
			y: -y
		});
	} });
	if (Number.isInteger(variant) && variant >= 0 && variant < 320) contactsByVariant.set(variant, result.map((hit) => ({ ...hit })));
	return result;
}
//#endregion
//#region src/effects/collections/catalog.js
function cataclysmCatalog() {
	const elements = [
		[
			"Fire",
			"Ashes",
			"651213 ff5716 fff4ae",
			.94,
			"Flaming fragments arc through the smoke.",
			"Charred copper"
		],
		[
			"Ice",
			"Frost",
			"183878 52caff eaffff",
			1.08,
			"Ice needles burst through the earth in a radial pattern.",
			"Glacier blue"
		],
		[
			"Lightning",
			"the Storm",
			"263283 5585ff d9ffff",
			.87,
			"Forked lightning splits the impact zone.",
			"Cobalt & ultramarine"
		],
		[
			"Cosmos",
			"Dead Stars",
			"280a51 ac53ff ffe6ff",
			1.19,
			"Gravity bends the paths of glowing particles.",
			"Iris nebula"
		],
		[
			"Light",
			"Dawn",
			"864314 ffbd45 ffffe1",
			1.04,
			"Lances of light pierce the growing glow.",
			"Amber dawn"
		],
		[
			"Shadow",
			"Night",
			"100923 7132d2 f1adff",
			1.16,
			"A black core absorbs the energy and flings it outward.",
			"Night amethyst"
		],
		[
			"Water",
			"the Tide",
			"0c3444 04bac2 b6faff",
			1.02,
			"Translucent waves spread in delayed pulses.",
			"Sea lagoon"
		],
		[
			"Earth",
			"the Monolith",
			"34271e d28246 fff0cd",
			1.11,
			"Cracks in the ground expose red-hot stone.",
			"Burnt umber"
		],
		[
			"Arcane",
			"the Magi",
			"290c56 e538cd ffe3f8",
			.97,
			"Additional seals enclose the area in a rotating circle.",
			"Fuchsia & plum"
		],
		[
			"Metal",
			"Steel",
			"283142 a3c4e6 ffffff",
			.92,
			"A hail of metal blades follows the impact.",
			"Steel & silver"
		],
		[
			"Nature",
			"the Forest",
			"0c3625 4fdb82 efff96",
			1.07,
			"Vines coil around a column of pollen.",
			"Sunlit leaves"
		],
		[
			"Blood",
			"Crimson",
			"3d041a ef153e ffc29b",
			1.06,
			"Crimson streams radiate with every pulse.",
			"Cinnabar & carmine"
		]
	];
	return [
		[
			"Collision",
			"Two crumbling moons accelerate toward each other. Their crusts rupture on impact, scattering debris.",
			6.5
		],
		[
			"Throne",
			"A tiered circle opens overhead. Each tier feeds a descending beam of judgment.",
			5.8
		],
		[
			"Rain",
			"A shower of small meteors precedes a massive fragment that burns a crater in the center.",
			6.4
		],
		[
			"Arsenal",
			"A crown of swords hangs point down. The blades strike in a volley before a final sword breaks the seal.",
			5.9
		],
		[
			"Hunger",
			"A singularity pulls crystals in from the edge of the field. Its disk disintegrates as the core implodes.",
			6.9
		],
		[
			"Eclipse",
			"Two disks cross the sky. The solar corona cuts across the horizon as the sun disappears.",
			7.1
		],
		[
			"Gates",
			"Gates open in an arc above the target. Their beams converge and split the ground.",
			6.2
		],
		[
			"Spiral",
			"Two streams coil around a common axis. The vortex lifts the core and tears it apart at the summit.",
			5.7
		],
		[
			"Crown",
			"Spikes pierce the outer rock. The growing crown closes around a central pyramid.",
			5.8
		],
		[
			"Bastion",
			"Pillars form a cage around the perimeter, bend inward and snap shut above the target.",
			6.1
		],
		[
			"Cascade",
			"Seals awaken from left to right. As the marks fade, a second wave travels back to the center.",
			5.6
		],
		[
			"Hourglass",
			"The two halves of an hourglass suspend a stream of crystals. Time reverses and the core strikes the ground.",
			6.8
		],
		[
			"Barrage",
			"A satellite tracks the impact point. Its orbital beam burns a zigzag path across the battlefield.",
			6.3
		],
		[
			"Braid",
			"Three luminous serpents circle the target, unfurl into spiral arms and dive underground.",
			6.2
		],
		[
			"Awakening",
			"Chunks of earth hang suspended for a moment before reversed gravity hurls them skyward.",
			6.4
		],
		[
			"Judgment",
			"A colossal sword forms high above the field. The first strike pierces the ground and the second shatters the blade.",
			5.9
		],
		[
			"Constellation",
			"Threads of power connect the stars. A concentrated beam escapes as the web collapses.",
			6.5
		],
		[
			"Caldera",
			"Fissures advance across the field. Molten jets mark the perimeter of a central volcanic eruption.",
			5.8
		],
		[
			"Heart",
			"A star pulses, collapses and explodes. Radiant streams cut through its expanding shells.",
			6.7
		],
		[
			"Apotheosis",
			"An eclipsed star opens a ring of gates. Spears rain down before a strike from both sides of the sky.",
			7.5
		]
	].flatMap(([label, action, seconds], score) => elements.map(([element, title, palette, period, finish, paletteName], i) => {
		const variant = score * elements.length + i;
		return {
			id: 1501 + variant,
			cat: "cataclysms",
			kind: "cataclysm",
			variant,
			short: label + " of " + title,
			name: action + " " + finish,
			colors: palette.split(" ").map((x) => "#" + x),
			mods: [],
			size: 1,
			energy: 1,
			duration: Math.round(seconds * period * 10) / 10,
			loop: false,
			element,
			scaleTag: "epic",
			palette: paletteName,
			inspiration: [
				0,
				1,
				2,
				3,
				6,
				15,
				18,
				19
			].includes(score) ? "Arcane Summons" : "Cataclysms"
		};
	}));
}
function cataclysmClock(r, random) {
	const sequence = Math.floor((r.variant ?? r.id - 1501) / 12);
	if (!random) {
		random = jumpGenerator((r.seed ?? r.id) ^ 2904274034, 16);
		random();
	}
	const bend = r.style === "toon" ? .041 : r.style === "stylized" ? .029 : r.style === "natural" ? -.016 : 0;
	return {
		peak: [
			.56,
			.54,
			.67,
			.64,
			.65,
			.58,
			.61,
			.7,
			.62,
			.65,
			.66,
			.68,
			.7,
			.67,
			.65,
			.55,
			.63,
			.66,
			.56,
			.67
		][sequence],
		height: [
			2.6,
			.15,
			.1,
			.2,
			2.8,
			3.2,
			.3,
			4.25,
			.1,
			2.9,
			.15,
			.15,
			.4,
			.15,
			3.5,
			.2,
			2.45,
			.14,
			2.91,
			1.3
		][sequence],
		shards: Array.from({ length: 48 }, () => [
			random(),
			random(),
			random(),
			random()
		]),
		bend
	};
}
function elementalCatalog() {
	const schools = [
		[
			"Tidal Braid",
			"Water",
			"Water currents coil around a shared axis and break into fine spray.",
			5.8,
			true,
			"Elemental",
			"062c50 138faa e1fcff"
		],
		[
			"River Whip",
			"Water",
			"Water gathers along the ground, then snaps forward like a whip.",
			3.1,
			false,
			"Elemental",
			"09295e 1b9acf cffdf9"
		],
		[
			"Tidal Wall",
			"Water",
			"A rising wave folds over its crest and crashes down in a cloud of foam.",
			4.6,
			false,
			"Elemental",
			"052e40 1c8889 f3ffec"
		],
		[
			"Moonlit Pool",
			"Water",
			"Streams of water follow tilted orbits around a suspended droplet.",
			6.7,
			true,
			"Elemental",
			"091f60 3466c5 c5fff8"
		],
		[
			"Glacier Fangs",
			"Ice",
			"A spiral of water freezes into a fan of ice blades and shatters into frost.",
			4.1,
			false,
			"Elemental",
			"153b82 5dbce5 f3ffff"
		],
		[
			"Breath of the Springs",
			"Air",
			"Hot steam shoots from the ground and bends into intersecting arcs.",
			5.2,
			true,
			"Elemental",
			"3e535a 94b4bc ffe6b3"
		],
		[
			"Fault Line",
			"Earth",
			"A crack races underground, forcing heavy stone blocks up one after another.",
			4.4,
			false,
			"Elemental",
			"251b18 9b5931 fdd39a"
		],
		[
			"Boulder Dance",
			"Earth",
			"Rough boulders rise into the air and follow tilted orbits.",
			6.5,
			true,
			"Elemental",
			"24211c 89745b d8cf9f"
		],
		[
			"Stone Ridge",
			"Earth",
			"A wave of rock slabs rolls toward the viewer, trailing dust and rubble.",
			3.8,
			false,
			"Elemental",
			"272022 865442 ffaa59"
		],
		[
			"Needle Forge",
			"Metal",
			"Metal plates form a spinning blade vortex, tilting and scattering sparks.",
			4.9,
			true,
			"Elemental",
			"202c3b 8ba1b1 ffd19f"
		],
		[
			"Gale Wall",
			"Air",
			"Curved air currents carry particles in a moving wall of wind.",
			5.4,
			true,
			"Elemental",
			"3b565f 89b6bb f6ffed"
		],
		[
			"Gust Slash",
			"Air",
			"Opposing air currents cross and dissipate in eddies close to the ground.",
			2.6,
			false,
			"Elemental",
			"484c39 b3b79a fff3cb"
		],
		[
			"Pressure Pulse",
			"Air",
			"Compressed air expands into a spherical shock wave that kicks up dust.",
			3.2,
			false,
			"Elemental",
			"36436b 88a9d1 f6f2ff"
		],
		[
			"Throat of Fire",
			"Fire",
			"Streams of flame twist into a blazing tunnel and spray a plume of sparks.",
			4.1,
			true,
			"Elemental",
			"650f09 ff560c fff3ab"
		],
		[
			"Ember Bloom",
			"Fire",
			"Flames spread out like petals and fall in a shower of embers.",
			3.6,
			false,
			"Elemental",
			"8d1e19 f56c19 fff09c"
		],
		[
			"Flame Twist",
			"Fire",
			"Flames rise on opposite sides and tumble through one another.",
			4.7,
			true,
			"Elemental",
			"67132a ff441a ffd697"
		],
		[
			"Storm Breach",
			"Lightning",
			"Lightning climbs from the ground in branching arcs that fade in sequence.",
			2.3,
			false,
			"Elemental",
			"301180 577bff e7ffff"
		],
		[
			"Twilight Canopy",
			"Nature",
			"Glowing vines rise from the ground, branch out and sprout buds.",
			7.2,
			false,
			"Elemental",
			"0a352d 37ad73 fff69f"
		],
		[
			"Night Spores",
			"Nature",
			"Bioluminescent seeds and delicate leaves drift around pulsating stems.",
			8.1,
			true,
			"Elemental",
			"0c2e44 10d3a6 adf9ff"
		],
		[
			"Fan of Dawn",
			"Light",
			"Twin fans of light open into arcs and release golden motes.",
			4.9,
			false,
			"Elemental",
			"885133 f4b24e fffce3"
		],
		[
			"Reverse Vortex",
			"Shadow",
			"Ribbons of dark mist stream inward and disappear into a tilted vortex.",
			5.6,
			true,
			"Elemental",
			"100e22 553692 ecbafb"
		],
		[
			"Star Belt",
			"Cosmos",
			"Sparkling trails of stardust orbit a point whose gravitational pull fluctuates.",
			7.7,
			true,
			"Elemental",
			"201049 5c72e8 89ffe4"
		],
		[
			"Sky Seal",
			"Arcane",
			"Knots of light converge and interweave into a rosette.",
			4.8,
			false,
			"Elemental",
			"481280 b24dff ffd7b8"
		],
		[
			"Airborne Frost",
			"Ice",
			"Suspended crystals turn inside a ring of freezing water.",
			6.2,
			true,
			"Elemental",
			"23435f 6de2ec ffeff8"
		]
	];
	const variations = [
		[
			"Source",
			"A smooth opening leads into a focused movement with a long trail.",
			1,
			0,
			"medium"
		],
		[
			"Reverse",
			"The rotation reverses in a short, concentrated motion.",
			.78,
			-8,
			"small"
		],
		[
			"Sweep",
			"A broader sweep extends the reach and softens the outer edge.",
			1.28,
			7,
			"epic"
		],
		[
			"Counter",
			"A quick rebound sharply redirects the flow.",
			.77,
			-15,
			"medium"
		],
		[
			"Rise",
			"A strong upward thrust gives way to a slower descent.",
			1.16,
			12,
			"epic"
		],
		[
			"Low Arc",
			"The motion stays low and leaves a long trail along the ground.",
			.91,
			-4,
			"small"
		],
		[
			"Cascade",
			"Successive layers follow one another with a slight delay.",
			1.26,
			16,
			"epic"
		],
		[
			"Weave",
			"Closely interwoven paths scatter fragments along their edges.",
			1.14,
			-11,
			"medium"
		],
		[
			"Blade",
			"A narrow profile sweeps past in a quick burst.",
			.68,
			5,
			"small"
		],
		[
			"Crescendo",
			"The motion builds to a dramatic peak and scatters particles over a wider area.",
			1.41,
			-5,
			"epic"
		]
	];
	const presets = [];
	for (const [move, [title, element, desc, span, loop, palette, hex]] of schools.entries()) for (const [v, [mode, explain, speed, turn, scaleTag]] of variations.entries()) {
		const variant = move * 10 + v;
		const colors = hex.split(" ").map((code, index) => shiftColorHslSrgb("#" + code, (h, s, l) => [
			h + turn * (index === 2 ? .52 : 1) / 360,
			Math.min(1, s * (v === 8 ? .84 : v === 2 ? 1.09 : 1)),
			Math.min(.978, l * (v === 9 ? 1.048 : v === 1 ? .92 : 1))
		]));
		const short = title + " · " + mode;
		presets.push({
			id: 1741 + variant,
			cat: "elemental-control",
			kind: "elemental",
			name: short + " — " + desc + " " + explain,
			short,
			colors,
			mods: [],
			size: 1,
			energy: 1,
			duration: Math.round(span * speed * 100) / 100,
			loop,
			variant,
			element,
			scaleTag,
			inspiration: "Elemental Control",
			palette
		});
	}
	return presets;
}
function empowerCatalog() {
	const blessings = [
		[
			"Blessing",
			"Sacred halos surround the character as sparks drift downward",
			1,
			5.6
		],
		[
			"Battle rage",
			"An attack boost tears through the aura in vertical claws of energy",
			0,
			2.1
		],
		[
			"Haste",
			"Speed trails coil around the legs and lift away from the ground",
			1,
			2.72
		],
		[
			"Sacred seal",
			"A rotating seal strengthens defenses and sends out a wave of runes",
			0,
			3.8
		],
		[
			"Regeneration",
			"Healing opens a bloom of translucent petals and releases health symbols",
			1,
			4.6
		],
		[
			"Weapon infusion",
			"A luminous blade rises above the ground as energy coils around its edge",
			0,
			3.3
		],
		[
			"Enchanted armor",
			"A protective barrier forms from interlocking hexagonal plates",
			1,
			6.2
		],
		[
			"Power orb",
			"A charged attack gathers particles into an unstable sphere ringed by orbits",
			1,
			3.8
		],
		[
			"Ascension",
			"An awakening unfurls wings of luminous feathers",
			0,
			4.3
		],
		[
			"Giant strength",
			"A surge of strength lifts a crown of long crystals out of the earth",
			0,
			3.23
		],
		[
			"Resistance",
			"A ring of moving shields protects against debuffs",
			1,
			5.28
		],
		[
			"Shadow step",
			"Twin bands of energy twist into a helix to enhance evasion",
			1,
			3.7
		],
		[
			"Hawk sight",
			"A great magical eye opens with a radiant iris as the senses sharpen",
			0,
			3.4
		],
		[
			"Focus",
			"Meditation aligns concentric diamonds in a precise mandala",
			1,
			5.42
		],
		[
			"Life steal",
			"A vampiric healing spell draws essence inward through branching veins",
			0,
			2.94
		]
	];
	const materials = [
		[
			"Light",
			"amber",
			"amber light surrounds a golden core and white flashes",
			"b55313 ffb735 fff2b4"
		],
		[
			"Fire",
			"embers",
			"hot reds blend into orange sparks and yellow edges",
			"8d120b ff5115 ffd586"
		],
		[
			"Ice",
			"frost",
			"deep blue, glassy turquoise and snowy white glints",
			"134589 30bded d8ffff"
		],
		[
			"Nature",
			"jade",
			"cool emerald light gives way to lime-colored motes",
			"0b624d 2fdc83 e9ffa0"
		],
		[
			"Arcane",
			"amethyst",
			"arcane purple leaves a lilac trail with pink highlights",
			"431186 9355f5 ffd1fc"
		],
		[
			"Blood",
			"crimson",
			"wine-dark shadows frame crimson light and a pink glow",
			"690834 e51750 ffae98"
		],
		[
			"Lightning",
			"storm",
			"cobalt arcs break into electric blue and white discharges",
			"1b2b86 5673ff d9ffff"
		],
		[
			"Cosmos",
			"eclipse",
			"indigo and vivid magenta contrast with cyan highlights",
			"20144f d53aae 72f2fa"
		]
	];
	const rows = [];
	blessings.forEach(([label, desc, sustain, span], i) => materials.forEach(([element, tag, trait, palette], j) => {
		const variant = i * 8 + j;
		rows.push({
			id: 2581 + variant,
			kind: "empower",
			cat: "buffs-auras",
			short: label + " · " + tag,
			name: desc + ". " + trait[0].toUpperCase() + trait.slice(1) + ".",
			colors: palette.split(" ").map((x) => "#" + x),
			mods: [],
			size: 1,
			energy: 1,
			duration: +(span * [
				1,
				.84,
				1.08,
				1.17,
				1.09,
				.9,
				.78,
				1.16
			][j]).toFixed(2),
			loop: !!sustain,
			variant,
			scaleTag: [
				3,
				8,
				9
			].includes(i) ? "epic" : "medium",
			element,
			palette: tag,
			inspiration: "Buffs"
		});
	}));
	return rows;
}
function riftCatalog() {
	const forms = [
		[
			"Spatial Rift",
			"A fissure opens from below, revealing a distant nebula beyond the surface of the world.",
			5.3
		],
		[
			"Dimensional Slash",
			"A diagonal slash tears fragments from the edges of space.",
			3.1
		],
		[
			"Eye of the Void",
			"A horizontal crack opens like an eyelid and swallows drifting particles.",
			4.5
		],
		[
			"Pulsing Scar",
			"An unstable vertical breach shudders in a double pulse.",
			4.8
		],
		[
			"Gate to Infinity",
			"A broad, persistent gateway suspends fragments of glass in midair.",
			7.1
		],
		[
			"Time Fracture",
			"A crack twists, splits into layers and collapses into space.",
			4.7
		],
		[
			"Shadow Seam",
			"A chain of tiny discharges crosses a narrow vertical fissure.",
			3.7
		],
		[
			"Celestial Abyss",
			"A vast chasm lifts fragments as though gravity had reversed.",
			6.8
		]
	];
	const worlds = [
		[
			"Andromeda",
			"Cosmos",
			"18083b 7855fc 72f9ff"
		],
		[
			"Eclipse",
			"Shadow",
			"110622 b51047 ffc695"
		],
		[
			"Orion Cloud",
			"Cosmos",
			"151443 297cfa ff9d76"
		],
		[
			"Solar Core",
			"Fire",
			"420615 f34e13 ffe5a9"
		],
		[
			"Frozen Tide",
			"Ice",
			"0c1950 14b2cf b5fff4"
		],
		[
			"Illusion",
			"Arcane",
			"291450 ed609f fff5a9"
		],
		[
			"Emerald Twilight",
			"Nature",
			"012932 12c584 e0ff9a"
		],
		[
			"Golden Hour",
			"Light",
			"43193e ffa23e fffff1"
		],
		[
			"Anomaly",
			"Lightning",
			"171044 647df4 f8dafa"
		],
		[
			"Rust",
			"Blood",
			"280817 c92627 ffd6be"
		]
	];
	return forms.flatMap(([label, desc, length], a) => worlds.map(([tag, element, pal], b) => ({
		id: 2501 + a * 10 + b,
		cat: "spatial-rifts",
		kind: "rift",
		name: desc + " " + tag + " · " + element.toLowerCase() + ".",
		short: label + " · " + tag,
		colors: pal.split(" ").map((h) => "#" + h),
		mods: [],
		size: 1,
		energy: 1,
		duration: +(length + .12 * b).toFixed(2),
		loop: a === 4 || a === 6,
		variant: 10 * a + b,
		element,
		scaleTag: a === 6 ? "medium" : "epic",
		inspiration: "Original"
	})));
}
function tracksCatalog() {
	const feet = [
		[
			"Hiking boots",
			"Leather boots leave deep tread marks",
			.46
		],
		[
			"Bare feet",
			"Bare feet leave distinct heel, arch and toe impressions",
			.5
		],
		[
			"Knight’s boots",
			"Armored boots leave the segmented tread of steel soles",
			.58
		],
		[
			"Skeletal feet",
			"A skeleton leaves separate imprints of the heel, metatarsals and toe bones",
			.45
		],
		[
			"Horseshoes",
			"Steel horseshoes leave curved prints punctuated by nail holes",
			.32
		],
		[
			"Horse hooves",
			"Unshod hooves leave the outline of the hoof wall and the V-shaped frog",
			.4
		],
		[
			"Deer tracks",
			"A deer leaves slender, pointed cloven hoofprints",
			.39
		],
		[
			"Boar tracks",
			"A boar leaves broad, split hoofprints with small dewclaw marks",
			.41
		],
		[
			"Wolf tracks",
			"Long paw pads and four claw tips mark each step of a wolf",
			.37
		],
		[
			"Lynx tracks",
			"A lynx leaves rounded paw prints with its claws retracted",
			.43
		],
		[
			"Bear tracks",
			"Heavy bear paws leave five distinct claw marks",
			.57
		],
		[
			"Hare tracks",
			"A hopping hare leaves paired prints of its long hind feet and short forefeet",
			.33
		],
		[
			"Crow tracks",
			"Three forward toes and a strong rear toe mark each step of a crow",
			.3
		],
		[
			"Eagle talons",
			"An eagle leaves the marks of its curved talons",
			.47
		],
		[
			"Duck tracks",
			"A duck leaves the broad outline of its webbed feet and a short rear toe",
			.39
		],
		[
			"Demon hooves",
			"A demon leaves the spiked impressions of split hooves",
			.53
		],
		[
			"Dragon tracks",
			"Three scaled toes and hooked claws mark each step of a dragon",
			.64
		],
		[
			"Troll tracks",
			"A troll leaves massive, three-toed footprints",
			.67
		],
		[
			"Basilisk tracks",
			"A basilisk leaves claw marks, a side spur and a shallow furrow from its tail",
			.42
		],
		[
			"Salamander tracks",
			"A salamander leaves a fan of fine toe marks",
			.34
		]
	];
	const media = [
		[
			"Embers",
			"The edges burn and shed sparks as the ash cools",
			"Fire",
			"400c04 ff5813 fff5a9"
		],
		[
			"Clay",
			"Soft clay piles up at the edges before settling back into the print",
			"Earth",
			"21130c 986342 f3bf82"
		],
		[
			"Snow",
			"Ice crystals glint in fresh snow as the frost crumbles",
			"Ice",
			"22537a aed9f3 f9ffff"
		],
		[
			"Water",
			"Ripples and droplets spread from each wet print",
			"Water",
			"0b314b 5bbbd7 d8f5ff"
		],
		[
			"Runes",
			"Tiny runes flare, leaving dust suspended above the print",
			"Arcane",
			"210c44 9551ff efd7ff"
		],
		[
			"Venom",
			"Pools of venom hiss and bubble, releasing toxic fumes",
			"Poison",
			"1c310a 8bde21 e7ff91"
		],
		[
			"Blood",
			"Blood smears along the edges and spatters nearby",
			"Blood",
			"280307 ab1123 ff7561"
		],
		[
			"Shadow",
			"Each dark print dissolves into swirling smoke",
			"Shadow",
			"060713 39355c b6adff"
		],
		[
			"Moss",
			"Blades of grass sprout and release golden pollen",
			"Nature",
			"173518 6dba3d fcef82"
		],
		[
			"Sand",
			"Dry sand trickles into the print as the wind lifts loose grains",
			"Earth",
			"52321a c39355 ffe5ab"
		]
	];
	return feet.flatMap(([label, detail, beat], form) => media.map(([title, text, element, swatches], surface) => {
		const variant = 10 * form + surface, loop = ![
			1,
			3,
			6,
			9
		].includes(surface);
		const duration = Number((beat * (loop ? 8 : 12.75)).toFixed(4));
		return {
			id: 2301 + variant,
			cat: "footprints-tracks",
			kind: "tracks",
			short: label + " · " + title,
			name: detail + ". " + text + ".",
			colors: swatches.split(" ").map((value) => "#" + value),
			mods: [],
			size: 1,
			energy: 1,
			duration,
			loop,
			variant,
			element,
			scaleTag: "small",
			inspiration: "Tracks"
		};
	}));
}
function volleyCatalog() {
	const designs = [
		[
			"Ember Arrow",
			"Fire",
			"Vanguard",
			"93210a ff5a16 fff2af",
			"A burning arrowhead leaves a curved trail of red-hot sparks."
		],
		[
			"Volcanic Heart",
			"Fire",
			"Original",
			"5e0906 ff3d0c ffce55",
			"A ball of molten rock splashes apart on impact."
		],
		[
			"Tidal Lance",
			"Water",
			"Elemental",
			"04304b 118ddc bffbff",
			"A dense jet of water leaves a twisting wake."
		],
		[
			"Pearl of the Deep",
			"Water",
			"Arcane",
			"05303f 11b8c2 a0ffed",
			"A pulsing drop of water releases a spreading ring of energy."
		],
		[
			"Breeze Blade",
			"Air",
			"Kinetic",
			"567d83 a5e6e3 f6ffed",
			"A spinning blade cuts through the air, leaving a faint streak."
		],
		[
			"Call of the Gale",
			"Air",
			"Elemental",
			"2b3c53 97c6ec edffff",
			"A spear of wind draws a spiral of air in its wake."
		],
		[
			"Mountain Fist",
			"Earth",
			"Vanguard",
			"312423 ac6d42 ffca76",
			"A boulder fractures into a cloud of rock chips."
		],
		[
			"Basalt Spike",
			"Earth",
			"Elemental",
			"26232b b35225 ffb855",
			"Light glows through cracks in a dark shard of basalt."
		],
		[
			"Winter’s Point",
			"Ice",
			"Vanguard",
			"12407a 64c8ff efffff",
			"A solid shard of ice shatters in a cold flash."
		],
		[
			"Frostglass",
			"Ice",
			"Arcane",
			"094b69 5ee4fa ffffff",
			"A blade of ice spins in a halo of frost."
		],
		[
			"Storm Needle",
			"Lightning",
			"Kinetic",
			"241a83 777aff dafcff",
			"Flickering arcs of electricity run along a slender projectile."
		],
		[
			"Lightning Core",
			"Lightning",
			"Original",
			"1241a1 38afff f0faff",
			"An electric charge collapses in a brief white flash."
		],
		[
			"Gates of Dawn",
			"Light",
			"Golden Arsenal",
			"a24a06 ffab1c fff3c2",
			"Golden gates open in midair and launch enchanted swords."
		],
		[
			"Zenith Star",
			"Light",
			"Original",
			"af681c ffd475 fdfddc",
			"A blazing star bursts into a shower of gold flecks."
		],
		[
			"Nightmare Dagger",
			"Shadow",
			"Vanguard",
			"110c20 7538bc dda1ff",
			"A phantom blade leaves a dark ribbon edged in light."
		],
		[
			"Eye of Night",
			"Shadow",
			"Kinetic",
			"090812 602499 d290fd",
			"A dark core draws light toward its rim."
		],
		[
			"Runic Disc",
			"Arcane",
			"Arcane",
			"351559 c163ff fcd7ff",
			"A ring of aether spins amid flickering motes."
		],
		[
			"Aether Bolt",
			"Arcane",
			"Original",
			"261a72 9063fc b4ffff",
			"An enchanted bolt leaves a short, forked trail."
		],
		[
			"Forest Thorn",
			"Nature",
			"Elemental",
			"102e11 62a92a d7ff7c",
			"A green thorn scatters glowing pollen."
		],
		[
			"Gale Leaf",
			"Nature",
			"Kinetic",
			"095242 5be795 edffc3",
			"An enchanted winged blade spins like a leaf in the wind."
		],
		[
			"Golden Arsenal",
			"Metal",
			"Golden Arsenal",
			"6f3509 ffa51a fff6c7",
			"Glowing gates summon royal swords and hurl them at the target."
		],
		[
			"Forge Sickle",
			"Metal",
			"Original",
			"3b2e2e ce8456 ffe2a3",
			"A red-hot metal sickle traces a luminous arc."
		],
		[
			"Comet Core",
			"Cosmos",
			"Arcane",
			"110c45 385af8 f7c0ff",
			"A blazing rock cuts through space in a sheath of plasma."
		],
		[
			"Stardust",
			"Cosmos",
			"Kinetic",
			"2e1d5e ae5be4 ffdcca",
			"A many-pointed star trails a plume of sparkling dust."
		],
		[
			"Swarm Sting",
			"Poison",
			"Original",
			"253108 9ddd1d efff7d",
			"A sharp barb sprays vivid venom."
		],
		[
			"Venomous Dew",
			"Poison",
			"Elemental",
			"063d22 36c353 cdff7d",
			"A pulsing drop of venom bursts into a green haze."
		],
		[
			"Blood Fang",
			"Blood",
			"Vanguard",
			"370409 c81926 ff8999",
			"A crimson blade scatters droplets of blood."
		],
		[
			"Scarlet Pulse",
			"Blood",
			"Original",
			"3a000a ea1345 ff9796",
			"A red core releases a wave of energy on impact."
		],
		[
			"Solar Tail",
			"Fire",
			"Kinetic",
			"a51204 ff7618 fff8ab",
			"A speeding star sheds long ribbons of flame."
		],
		[
			"Zenith Gates",
			"Arcane",
			"Golden Arsenal",
			"7b301f f19322 ffe6b3",
			"Astral gates release slender, lance-shaped swords."
		]
	];
	const formations = [
		[
			"line",
			0,
			"Single shot"
		],
		[
			"helix",
			.15,
			"Double helix"
		],
		[
			"fan",
			.092,
			"Three-way fan"
		],
		[
			"line",
			.143,
			"Linear burst"
		],
		[
			"rain",
			.084,
			"Overhead barrage"
		],
		[
			"orbit",
			.064,
			"Ring of launchers"
		],
		[
			"swarm",
			.076,
			"Homing swarm"
		],
		[
			"helix",
			.071,
			"Spiraling volley"
		],
		[
			"fan",
			.047,
			"Wide fan"
		],
		[
			"rain",
			.118,
			"Skyfall cascade"
		]
	];
	const records = [];
	for (let variant = 0; variant < designs.length; variant++) {
		const [title, element, inspiration, hex, story] = designs[variant];
		for (let i = 0; i < 10; i++) {
			const count = i + 1, [pattern, lag, caption] = formations[i];
			const interval = +(lag * (.95 + .025 * (variant % 5))).toFixed(3);
			const duration = +(2.6 + .12 * (variant % 6) + interval * i).toFixed(3);
			records.push({
				...arsenalDefaults,
				id: 1001 + 10 * variant + i,
				cat: "magic-volleys",
				kind: "volley",
				name: title + " · " + caption + " (" + count + "×). " + story,
				short: title + " ×" + count,
				colors: hex.split(" ").map((c) => "#" + c),
				mods: [],
				size: 1,
				energy: 1,
				duration,
				loop: false,
				count,
				interval,
				pattern,
				variant,
				element,
				palette: [
					"Burning Amber",
					"Lava Embers",
					"Sapphire Current",
					"Ocean Deep",
					"Sea Breeze",
					"Dawn Sky",
					"Sandstone",
					"Volcanic Ash",
					"Polar Blue",
					"Frost Glass",
					"Storm Violet",
					"Plasma Blue",
					"Dawn Gold",
					"Pearl Light",
					"Night Amethyst",
					"Dark Plum",
					"Arcane Bloom",
					"Neon Violet",
					"Forest Moss",
					"Jade",
					"Gold & Ivory",
					"Red Copper",
					"Galaxy Dusk",
					"Nebula Glow",
					"Acid Lime",
					"Venom Emerald",
					"Dark Ruby",
					"Crimson",
					"Golden Fire",
					"Golden Bronze"
				][variant],
				scaleTag: count <= 2 ? "small" : count <= 6 ? "medium" : "epic",
				inspiration
			});
		}
	}
	return records;
}
//#endregion
export { riftCatalog as a, bladeCatalog as c, empowerCatalog as i, bladeContacts as l, cataclysmClock as n, tracksCatalog as o, elementalCatalog as r, volleyCatalog as s, cataclysmCatalog as t };
