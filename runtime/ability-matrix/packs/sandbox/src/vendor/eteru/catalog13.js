/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
//#region src/packs/aureole/catalog.js
const wards = [
	[
		"Golden firmament",
		"Light",
		"b45b18 f6bd62 fff5d9",
		3.15,
		"A thread of gold closes a dome. The first strike reveals honeycomb cells. The second shatters the glass.",
		"Golden weave",
		"Honeycomb",
		"Glass shards"
	],
	[
		"Conjunction",
		"Arcane",
		"5125c1 c389fe aefffb",
		5.4,
		"Twin orbital bands cross over a hovering sphere. Starlight flows along its equator.",
		"Orbits",
		"Alignment",
		"Sphere collapse"
	],
	[
		"Winter glass",
		"Ice",
		"1956ce 79deff f5ffff",
		4.4,
		"Slender arches of ice seal the ward. Pressure shatters the crystalline vault.",
		"Ice pillars",
		"Frost",
		"Vault fracture"
	],
	[
		"Lotus guardian",
		"Nature",
		"00726b 4aeac1 ffe9a7",
		5.85,
		"Two whorls of translucent petals grow around a spring and release luminous pollen.",
		"Budding",
		"Full bloom",
		"Pollen"
	],
	[
		"Ash citadel",
		"Fire",
		"9d0927 ff6717 ffe9b6",
		4.26,
		"Six obsidian walls rise from lava. Lines of heat reveal the point of impact.",
		"Bastions",
		"Searing seams",
		"Breach"
	],
	[
		"Solstice eye",
		"Light",
		"174478 f6b855 fffdc6",
		4.8,
		"A convex buckler unfurls rings around its iris. The golden pupil deflects a dart.",
		"Unfurling",
		"Parry",
		"Deflection"
	]
];
const collisionPoints = [
	[[
		-.44,
		3.18,
		1.81
	], [
		1.16,
		2.77,
		2.17
	]],
	[[
		-1.23,
		4.34,
		1.88
	], [
		1,
		2.62,
		2.37
	]],
	[[
		-.62,
		3.29,
		1.68
	], [
		.74,
		2.67,
		1.95
	]],
	[[
		0,
		2.4,
		0
	], [
		0,
		2.4,
		0
	]],
	[[
		-.44,
		2.68,
		2.91
	], [
		1.04,
		1.68,
		2.91
	]],
	[[
		-.82,
		3.59,
		.48
	], [
		0,
		2.93,
		.58
	]]
];
const firstHit = .56;
const secondHit = .8;
function aureoleCatalog() {
	return wards.map(([short, element, palette, duration, name, bud, peak, release], i) => {
		const flower = i === 3;
		const [a, b] = collisionPoints[i];
		const phases = [
			[0, "Rune circle"],
			[.18, bud],
			[.37, "Closure"],
			[firstHit, peak],
			[secondHit, release],
			[.92, "Afterglow"]
		];
		const contacts = flower ? [] : [{
			at: firstHit,
			type: "impact",
			power: .39,
			span: .185,
			x: .31,
			y: -.74,
			point: [...a]
		}, {
			at: secondHit,
			type: i === 5 ? "impact" : "blast",
			power: i === 4 ? .94 : .67,
			span: .27,
			x: -.45,
			y: -.43,
			point: [...b]
		}];
		return {
			id: 4761 + i,
			kind: "aureole",
			variant: i,
			cat: "light-vaults",
			short,
			name,
			element,
			colors: palette.split(" ").map((s) => "#" + s),
			inspiration: "Light Vaults",
			duration,
			energy: 1,
			size: 1,
			loop: false,
			mods: [],
			scaleTag: "epic",
			phases,
			contacts,
			cine: {
				rig: "aureole",
				launch: .23,
				hit: secondHit,
				wave: .88,
				origin: [
					0,
					[
						1.75,
						2.95,
						2.25,
						1.92,
						2.05,
						2.93
					][i],
					0
				],
				focus: [...b]
			}
		};
	});
}
//#endregion
export { secondHit as i, collisionPoints as n, firstHit as r, aureoleCatalog as t };
