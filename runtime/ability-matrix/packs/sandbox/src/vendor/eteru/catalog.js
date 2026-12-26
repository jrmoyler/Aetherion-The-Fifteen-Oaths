/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
//#region src/effects/ballistics/catalog.js
const arsenalDefaults = {
	arrow: "native",
	payload: "native",
	aim: "formation",
	target: "none",
	cadenceMode: "regular",
	aimX: 0,
	aimY: 0,
	spread: .68,
	lob: 1,
	damagePerHit: .39,
	healing: 0,
	woundRadius: .68,
	flightSpeed: 1
};
const formations = {
	fan: "Fan",
	line: "Line",
	helix: "Helix",
	rain: "Rain",
	swarm: "Swarm",
	orbit: "Orbit",
	barrage: "Random origins",
	pincer: "Pincer",
	cascade: "Cascade",
	serpent: "Serpentine",
	bow: "Ballistic arc",
	sweep: "Sweep"
};
const fieldTypes = [
	"none",
	"honeycomb",
	"glass",
	"sigil",
	"frost",
	"lattice"
];
const arrowTypes = [
	"native",
	"hawk",
	"broadhead",
	"piercer",
	"leaf",
	"bolt",
	"moon",
	"thorn",
	"crystal"
];
const designs = {
	arrow: 0,
	orb: 11,
	icicle: 8,
	dagger: 14,
	star: 13,
	rock: 6
};
const payloadTypes = ["native", ...Object.keys(designs)];
const shapes = [
	"arrow",
	"lava",
	"spear",
	"drop",
	"crescent",
	"lance",
	"stone",
	"spike",
	"shard",
	"disk",
	"needle",
	"orb",
	"lance",
	"star",
	"dagger",
	"shadow",
	"disk",
	"arrow",
	"thorn",
	"crescent",
	"bolt",
	"crescent",
	"stone",
	"star",
	"thorn",
	"drop",
	"dagger",
	"orb",
	"star",
	"lance"
];
function volleyBody(s) {
	const native = !Object.hasOwn(designs, s.payload);
	const variant = native ? Math.max(0, Math.min(29, Math.trunc(s.variant ?? 0))) : designs[s.payload];
	const profile = s.arrow && s.arrow !== "native" ? s.arrow : null;
	const head = native ? profile : s.payload === "arrow" ? profile ?? "hawk" : null;
	return {
		native,
		variant,
		head,
		shape: head ? "arrow" : shapes[variant]
	};
}
const targets = [
	"formation",
	"focus",
	"cluster",
	"scatter",
	"cross",
	"sweep",
	"whorl"
];
const releases = [
	"regular",
	"pairs",
	"accelerate",
	"jitter",
	"salvos"
];
const rows = [
	[
		"Falcon downpour",
		"Arrows from scattered origins converge on one cell of a shield.",
		0,
		9,
		.148,
		"barrage",
		"focus",
		"honeycomb",
		"hawk",
		"jitter",
		"712506 ff9c27 fff7bd"
	],
	[
		"Siege wedge",
		"Heavy bolts punch adjacent holes in a glass wall.",
		6,
		6,
		.22,
		"pincer",
		"cross",
		"glass",
		"bolt",
		"pairs",
		"4f0e03 f46419 fff5c9"
	],
	[
		"Thorn and frost",
		"Paired barbs split a frost ward into a web of cracks.",
		18,
		12,
		.154,
		"bow",
		"cluster",
		"frost",
		"thorn",
		"pairs",
		"153721 65e06d f4ffe7"
	],
	[
		"Comet braid",
		"Braided fire cores converge on a runic ward.",
		1,
		5,
		.211,
		"helix",
		"whorl",
		"sigil",
		"native",
		"accelerate",
		"781517 ff511f fff7bc"
	],
	[
		"Silver crescents",
		"Lunar arrowheads carve a diagonal across the screen.",
		9,
		7,
		.148,
		"serpent",
		"sweep",
		"lattice",
		"moon",
		"regular",
		"20345c 7be9ff f3ffff"
	],
	[
		"Cliff hail",
		"Crystal arrows descend onto scattered points of the field.",
		8,
		16,
		.104,
		"rain",
		"scatter",
		"honeycomb",
		"crystal",
		"salvos",
		"233387 58caff eaffff"
	],
	[
		"Runebreaker",
		"Electric pulses wash over a self-repairing seal.",
		11,
		8,
		.215,
		"orbit",
		"focus",
		"sigil",
		"native",
		"regular",
		"330040 ce51f1 fbfffe"
	],
	[
		"Storm bodkins",
		"Steel bodkins accelerate into a local weak point.",
		10,
		10,
		.143,
		"cascade",
		"cluster",
		"glass",
		"piercer",
		"accelerate",
		"142640 449eff fff6dc"
	],
	[
		"Forest archers",
		"Leaf blades arc toward one shared target.",
		18,
		6,
		.125,
		"bow",
		"focus",
		"none",
		"leaf",
		"jitter",
		"103827 2aba7f ffffc4"
	],
	[
		"Silk ripper",
		"Wide cutting heads close in from opposing arcs in pairs.",
		14,
		8,
		.15,
		"pincer",
		"whorl",
		"none",
		"broadhead",
		"pairs",
		"4a075b eb71d8 fff6ec"
	],
	[
		"Crossfire",
		"Dense water orbs strike four quadrants in separate volleys.",
		3,
		12,
		.125,
		"sweep",
		"cross",
		"frost",
		"native",
		"salvos",
		"132d86 00ebc9 e2ffff"
	],
	[
		"Trial of the bastion",
		"Arrows rake a line along a shield, leaving a moving damage front.",
		0,
		13,
		.125,
		"line",
		"sweep",
		"honeycomb",
		"hawk",
		"regular",
		"a4090b ff6926 fff49e"
	]
];
function combinedCatalog() {
	return rows.map(([short, name, variant, count, interval, pattern, aim, target, arrow, cadenceMode, hex], i) => {
		const original = 1001 + 10 * variant;
		const base = 2.6 + .12 * (variant % 6);
		return {
			...arsenalDefaults,
			id: 4549 + i,
			cat: "combinations",
			kind: "volley",
			short,
			name,
			colors: hex.split(" ").map((c) => "#" + c),
			size: 1,
			energy: 1,
			mods: [],
			loop: false,
			duration: +(base + interval * (count - 1)).toFixed(3),
			variant,
			count,
			interval,
			pattern,
			aim,
			target,
			arrow,
			cadenceMode,
			sourceId: original,
			spread: [
				.68,
				.7,
				.5,
				.75,
				.73,
				.92,
				.44,
				.49,
				.5,
				.72,
				.56,
				.78
			][i],
			healing: i === 6 ? .36 : 0,
			damagePerHit: [
				.25,
				.62,
				.44,
				.52,
				.52,
				.36,
				.38,
				.38,
				.42,
				.48,
				.44,
				.48
			][i],
			woundRadius: i === 0 ? .85 : .67,
			scaleTag: "epic",
			inspiration: "Combinations",
			element: [
				"Fire",
				"Metal",
				"Nature",
				"Fire",
				"Ice",
				"Ice",
				"Arcane",
				"Lightning",
				"Nature",
				"Shadow",
				"Water",
				"Fire"
			][i]
		};
	});
}
//#endregion
export { formations as a, targets as c, fieldTypes as i, volleyBody as l, arsenalDefaults as n, payloadTypes as o, combinedCatalog as r, releases as s, arrowTypes as t };
