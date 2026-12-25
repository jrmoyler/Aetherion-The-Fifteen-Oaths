/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
//#region src/packs/electric/catalog.js
const palette = [
	"392a9a 7299ff e6faff",
	"074e97 31d5ff eaffff",
	"8347aa b295ff fef5ff",
	"973303 ffad31 fff6ca",
	"064a56 25edc8 e7fff7",
	"951735 ff4669 fff1c0"
];
const rows = [
	[
		"summit",
		"Summit thunderstorm",
		4.6,
		0,
		17,
		1.14,
		1,
		"Three successive lightning strokes descend from a charged cloud. Each leaves a luminous footprint."
	],
	[
		"vertical",
		"Vertical lightning",
		2.4,
		1,
		0,
		.87,
		.82,
		"A continuous vertical channel connects two poles. Increase the branch count to split the channel."
	],
	[
		"skyStrike",
		"Sky strike",
		1.85,
		2,
		12,
		1,
		1.31,
		"Stepped leaders search for the ground. A return stroke lights the channel from below and slowly cools."
	],
	[
		"upwardLeader",
		"Upward leader",
		2.6,
		4,
		14,
		.91,
		.94,
		"A branching crown rises from one grounded point, feeding three high terminals."
	],
	[
		"helix",
		"Counterwound helix",
		4.8,
		2,
		6,
		.83,
		.76,
		"Two opposing channels wind around a common vertical axis."
	],
	[
		"horizontal",
		"Horizontal arc",
		3.3,
		1,
		5,
		.95,
		1,
		"A transverse arc jumps between twin electrodes. Wind bends the middle of the discharge."
	],
	[
		"ionBeam",
		"Ion beam",
		2.9,
		3,
		7,
		1.1,
		1.18,
		"Charge gathers on the left. A focused beam races horizontally into the opposite pole."
	],
	[
		"chain",
		"Conductor chain",
		4.2,
		4,
		10,
		1,
		.98,
		"The spark makes four jumps across alternating depth planes. Previous links remain energized."
	],
	[
		"tesla",
		"Tesla coil",
		5.5,
		2,
		15,
		.95,
		.8,
		"Power climbs the winding. Discharges from the toroidal terminal sweep the surrounding air."
	],
	[
		"contactSpark",
		"Contact spark",
		.88,
		3,
		2,
		.81,
		1.2,
		"A brief discharge across a narrow gap ejects hot metal specks."
	],
	[
		"overload",
		"Core overload",
		3.7,
		5,
		14,
		1.11,
		1.06,
		"Six poles feed a central core. Overload drives unstable arcs radially outward."
	],
	[
		"ballLightning",
		"Ball lightning",
		5,
		1,
		8,
		.95,
		.72,
		"Plasma channels crawl over a glassy sphere. Stray arcs escape its surface."
	],
	[
		"aura",
		"Static aura",
		4,
		4,
		7,
		.82,
		.86,
		"Currents climb the outline of an invisible figure and arc back to ground."
	],
	[
		"lichtenberg",
		"Lichtenberg figure",
		3.45,
		3,
		18,
		.96,
		.78,
		"Charge spreads along the ground, burning a branching network that cools from its center."
	],
	[
		"fivePronged",
		"Five-pronged bolt",
		2.82,
		0,
		16,
		1.12,
		1.03,
		"A single descending bolt divides into five channels that strike separate points on the ground."
	],
	[
		"cage",
		"Voltage cage",
		4.65,
		5,
		10,
		.88,
		.86,
		"Arcs trace a closed circuit. Vertical bars bridge two charged rings."
	],
	[
		"ladder",
		"Jacob’s ladder",
		3.2,
		3,
		4,
		.9,
		1,
		"An arc ignites at the base of diverging rails, rides the hot air upward and extinguishes."
	],
	[
		"pulse",
		"Electromagnetic pulse",
		2.56,
		1,
		12,
		1.07,
		.94,
		"Stored charge releases a low, circular wave. Snapping arcs mark the advancing rim."
	],
	[
		"barrage",
		"Lightning barrage",
		4.4,
		0,
		13,
		.92,
		.9,
		"A staggered volley of vertical strokes sweeps from left to right."
	],
	[
		"cyclone",
		"Plasma cyclone",
		5.7,
		2,
		11,
		1.04,
		.8,
		"Plasma arcs spiral from a narrow grounded funnel to a broad rotating crown."
	]
];
const variantId = Object.freeze(Object.fromEntries(rows.map(([key], i) => [key, i])));
const titles = {
	charge: "Charge",
	recharge: "Recharge",
	leader: "Leader",
	strike: "First strike",
	return: "Return stroke",
	echo: "Echo",
	cool: "Decay",
	split: "Split",
	arc: "Arc",
	grow: "Rise",
	pulse: "Pulse",
	top: "Crown",
	ground: "Grounding",
	coil: "Winding",
	orbit: "Orbit",
	drift: "Drift",
	focus: "Focus",
	beam: "Beam flight",
	hit: "Contact",
	jump1: "Jump I",
	jump2: "Jump II",
	jump3: "Jump III",
	jump4: "Jump IV",
	rupture: "Breakdown",
	spark: "Spark",
	over: "Overload",
	fan: "Forking",
	out: "Expansion",
	field: "Field",
	scorch: "Scorch",
	rail: "Rails",
	wave: "Wave",
	step: "Surge",
	sweep: "Sweep",
	vortex: "Vortex",
	converge: "Convergence"
};
const timelines = [
	"charge leader.18 strike.30 return.46 echo.69 cool.81",
	"arc pulse.24 drift.49 recharge.77",
	"charge leader.19 hit.39 return.44 cool.63",
	"charge grow.19 split.36 top.59 cool.79",
	"coil converge.27 pulse.5 orbit.78",
	"arc grow.23 pulse.5 drift.75",
	"charge focus.23 beam.39 hit.55 cool.76",
	"charge jump1.22 jump2.35 jump3.48 jump4.61 cool.8",
	"coil charge.19 top.38 sweep.63",
	"charge spark.16 hit.32 cool.49",
	"charge focus.28 over.54 out.65 cool.82",
	"field orbit.23 rupture.51 recharge.79",
	"ground grow.28 top.51 arc.77",
	"charge ground.17 fan.32 scorch.64 cool.82",
	"charge leader.18 split.31 ground.49 cool.71",
	"ground field.18 pulse.52 recharge.76",
	"spark grow.07 arc.46 cool.87",
	"charge focus.21 wave.36 out.52 cool.81",
	"charge leader.1 strike.22 sweep.33 echo.79 cool.89",
	"vortex grow.22 orbit.49 top.78"
];
const looped = /* @__PURE__ */ new Set([
	variantId.vertical,
	variantId.helix,
	variantId.horizontal,
	variantId.tesla,
	variantId.ballLightning,
	variantId.aura,
	variantId.cage,
	variantId.ladder,
	variantId.cyclone
]);
const chain = [
	[
		-3.94,
		1.94,
		.37
	],
	[
		-2.14,
		3.54,
		-1.13
	],
	[
		.12,
		1.27,
		1.31
	],
	[
		2.12,
		4.14,
		-.94
	],
	[
		3.82,
		1.99,
		.76
	]
];
function contactsFor(k) {
	const list = [];
	const add = (at, point, power = .74, type = "impact") => list.push({
		at,
		type,
		point,
		power,
		span: type === "wave" ? .51 : .24,
		x: point[0] * .15,
		y: point[1] < .35 ? -.9 : .26
	});
	if (k === variantId.summit) {
		add(.3, [
			0,
			.15,
			0
		], .86);
		add(.46, [
			-1.42,
			.15,
			-.54
		], .68);
		add(.69, [
			.67,
			.15,
			.43
		], 1.18, "blast");
	}
	if (k === variantId.skyStrike) add(.39, [
		0,
		.11,
		0
	], .96);
	if (k === variantId.ionBeam) add(.55, [
		3.57,
		2.52,
		0
	], .9);
	if (k === variantId.chain) chain.slice(1).forEach((pt, i) => add(.35 + i * .13, pt, .44));
	if (k === variantId.contactSpark) add(.32, [
		.67,
		2.4,
		0
	], .29);
	if (k === variantId.overload) add(.54, [
		0,
		2.65,
		0
	], 1.19, "blast");
	if (k === variantId.lichtenberg) add(.17, [
		0,
		.15,
		0
	], .33);
	if (k === variantId.fivePronged) for (let i = -2; i <= 2; i++) add(.49 + .029 * (i + 2), [
		i * 1.52,
		.13,
		.86 * Math.cos(i * 2)
	], .43);
	if (k === variantId.pulse) add(.36, [
		0,
		.38,
		0
	], .85, "wave");
	if (k === variantId.barrage) for (let i = 0; i < 7; i++) add(.22 + .095 * i, [
		-3.6 + 1.2 * i,
		.13,
		1.12 * Math.sin(i * 2.7)
	], .52);
	return list;
}
function electricCatalog() {
	const directNotes = {
		[variantId.summit]: { "Return stroke": "A second stroke strikes beside the first channel." },
		[variantId.horizontal]: { Rise: "The arc brightens between the two electrodes." },
		[variantId.lichtenberg]: { Grounding: "A ground contact starts a spreading network." },
		[variantId.fivePronged]: { Grounding: "Five branches hit separate points in succession." },
		[variantId.ladder]: { Arc: "Hot air lifts the arc along the diverging rails." },
		[variantId.barrage]: { Sweep: "The strike line advances from left to right." }
	};
	return rows.map(([, short, duration, tone, branches, voltage, width, name], variant) => {
		const phases = timelines[variant].split(" ").map((row) => {
			const [tag, f] = row.split(".");
			return [f ? Number("0." + f) : 0, titles[tag]];
		});
		const entry = {
			id: 4785 + variant,
			kind: "electric",
			cat: "electricity",
			short,
			name,
			duration,
			variant,
			loop: looped.has(variant),
			colors: palette[tone].split(" ").map((c) => "#" + c),
			branches,
			voltage,
			width,
			phases,
			contacts: contactsFor(variant),
			element: "Lightning",
			energy: 1,
			size: 1,
			scaleTag: variant === variantId.contactSpark ? "small" : [
				variantId.vertical,
				variantId.helix,
				variantId.horizontal,
				variantId.tesla,
				variantId.ballLightning,
				variantId.aura,
				variantId.ladder
			].includes(variant) ? "medium" : "epic",
			inspiration: "Electricity",
			mods: [],
			keywords: "spark arc electricity lightning thunder bolt vertical tesla discharge"
		};
		if (directNotes[variant]) entry.note = directNotes[variant];
		return entry;
	});
}
//#endregion
export { variantId as i, contactsFor as n, electricCatalog as r, chain as t };
