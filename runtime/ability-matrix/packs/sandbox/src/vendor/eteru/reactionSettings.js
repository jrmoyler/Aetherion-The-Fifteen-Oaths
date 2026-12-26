/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
//#region src/core/reactionSettings.js
const reactions = {
	dissolve: {
		key: "classic:disintegration",
		kind: "motes",
		label: "Surface dissolve",
		defaults: { subject: "actor" },
		preview: .29,
		brief: "A golden edge dissolves the caster and sword."
	},
	conduct: {
		key: "classic:charged-puddle",
		kind: "ripple",
		label: "Wet conduction",
		defaults: { wetPath: "island" },
		preview: .425,
		brief: "Lightning follows water around dry ground."
	},
	freeze: {
		key: "classic:frozen-wave",
		kind: "wave",
		label: "Freezing front",
		defaults: {
			freezeAt: .5,
			freezeX: -.35
		},
		preview: .645,
		brief: "Frost locks the crest while water still flows."
	},
	cuts: {
		key: "classic:perfect-parry",
		kind: "nova",
		label: "Cut response",
		defaults: { guardSurface: "glass" },
		preview: .56,
		brief: "A blade scores a glass or steel shield."
	},
	shore: {
		key: "bolide:heart-of-the-asteroid",
		kind: "bolide",
		label: "Waterline",
		defaults: { shore: 0 },
		preview: .677,
		brief: "One impact throws up rock and sea spray."
	},
	drain: {
		key: "classic:mana-drain",
		kind: "trail",
		label: "Energy return",
		defaults: { transferSpeed: 12 },
		preview: .146,
		brief: "A pulse carries the target’s color back to the caster."
	},
	bloom: {
		key: "classic:regrowth",
		kind: "vines",
		label: "Living tracks",
		defaults: { soil: "meadow" },
		preview: .61,
		brief: "Hits plant seeds. Misses leave gaps in the roots."
	}
};
const reactionChoices = {
	subject: {
		actor: "Actor",
		cloud: "Cloud"
	},
	wetPath: {
		island: "Island",
		strip: "Strip",
		split: "Split",
		dry: "Dry"
	},
	guardSurface: {
		glass: "Glass",
		steel: "Steel"
	},
	soil: {
		meadow: "Meadow",
		stone: "Stone",
		mixed: "Mixed"
	}
};
const reactionRanges = {
	shore: [
		"Waterline",
		-1,
		1,
		.05,
		"%"
	],
	freezeAt: [
		"Freeze time",
		.3,
		.7,
		.01,
		"%"
	],
	freezeX: [
		"Contact across crest",
		-1,
		1,
		.05,
		"%"
	],
	transferSpeed: [
		"Return speed",
		8,
		20,
		.5,
		" m/s"
	]
};
function readReactions(input, defaults) {
	const out = {};
	for (const [key, fallback] of Object.entries(defaults)) {
		const raw = input[key], choices = reactionChoices[key];
		if (choices) out[key] = typeof raw === "string" && Object.hasOwn(choices, raw) ? raw : fallback;
		else {
			const [, lo, hi] = reactionRanges[key];
			out[key] = raw !== "" && raw != null && Number.isFinite(+raw) ? Math.max(lo, Math.min(hi, +raw)) : fallback;
		}
	}
	return out;
}
//#endregion
export { reactions as n, readReactions as r, reactionRanges as t };
