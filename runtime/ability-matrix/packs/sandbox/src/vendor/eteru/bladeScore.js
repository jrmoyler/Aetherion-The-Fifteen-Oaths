/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
//#region src/effects/collections/bladeScore.js
const { PI, cos, sin } = Math, tau = 2 * PI;
const skip = () => {};
const moves = [
	rockSplitter,
	backhandAxe,
	risingCut,
	avalancheHammer,
	spearWedge,
	doubleCounter,
	shieldRush,
	sickleHook,
	vaultingThrust,
	closeQuarters,
	guardBreaker,
	glaiveSweep,
	heelStrike,
	ridgeBreaker,
	arrowVolley,
	chainWhip,
	cometCross,
	dragonSpiral,
	edgeOfTime,
	constellationBow,
	zenithStrike,
	beastClaws,
	thousandCutsBloom,
	horizonPiercer,
	meteorCascade,
	soulPressure,
	moonOfSouls,
	voidDash,
	orbitalCut,
	reapersMark,
	phantomSickle,
	finalSupernova
];
function playBlade(index, tools) {
	if (!Number.isInteger(index)) return;
	const play = moves[index];
	if (play) play(tools, [
		0,
		2.14,
		0
	], [
		0,
		.09,
		.08
	]);
}
function rockSplitter({ hit, charge = skip, swing = skip }, _center, low) {
	charge([
		-1.83,
		4.46,
		-.84
	], 0, .15, .65);
	swing();
	hit(.336, low, 1.53, [
		.11,
		0,
		.6
	]);
}
function backhandAxe({ hit, round = skip }, center) {
	round(.043, .236, {
		angle: -1.67,
		finish: 1.67,
		height: 2.52,
		rise: -.72,
		radius: 2.89,
		width: .36
	});
	hit(.179, center, .87, [
		1,
		0,
		0
	]);
	round(.319, .182, {
		angle: 1.8,
		finish: -1.67,
		height: 1.44,
		rise: -1.21,
		radius: 2.64,
		width: .27
	});
	hit(.49, [
		-2.49,
		.18,
		0
	], .86, [
		-1,
		0,
		0
	]);
}
function risingCut({ hit, cut = skip, quad = skip, slash = skip }, center) {
	slash(.025, .107, {
		extent: -1.2,
		rise: -.53,
		depth: 0,
		width: .117,
		curve: .18
	});
	hit(.131, center, .55, [
		-1,
		0,
		0
	]);
	cut(.18, .212, .27, quad([
		-.95,
		.36,
		-.17
	], [
		.13,
		1.29,
		1.13
	], [
		1.68,
		3.98,
		-.38
	]));
	hit(.289, center, .91, [
		.49,
		.78,
		0
	]);
}
function avalancheHammer({ hit, cut = skip, quad = skip }, _center, low) {
	cut(.05, .17, .27, quad([
		-.79,
		4.16,
		-.52
	], [
		.45,
		3.06,
		1.2
	], low));
	hit(.211, low, .86);
	cut(.209, .145, .18, quad([
		0,
		.09,
		.12
	], [
		1.13,
		2.97,
		.94
	], [
		.74,
		3.01,
		.12
	]));
	cut(.376, .15, .42, quad([
		.74,
		3.01,
		.12
	], [
		-.83,
		2.51,
		.64
	], low), true);
	hit(.521, low, 1.68);
}
function spearWedge({ hit, cut = skip, quad = skip }) {
	for (let i = 0; i < 3; i++) {
		const a = i * .147 + .033;
		cut(a, .123, i === 2 ? .23 : .12, quad([
			-2.96,
			i === 0 ? 1.18 : i === 1 ? 3.11 : 2.18,
			-1.3
		], [
			.23,
			1.96,
			.14
		], [
			1.75,
			2.13,
			.77
		]), i === 2);
		hit(a + .118, [
			1.75,
			2.13,
			.77
		], .51 + i * .21, [
			1,
			0,
			0
		]);
	}
}
function doubleCounter({ hit, slash = skip }, center) {
	slash(.054, .16, {
		extent: 2.13,
		rise: -1.24,
		depth: 0,
		width: .221,
		curve: -.22
	});
	hit(.133, center, .81, [
		.76,
		.34,
		0
	]);
	slash(.237, .164, {
		extent: -2.36,
		rise: -1.71,
		depth: .15,
		width: .26,
		curve: .4
	});
	hit(.319, [
		0,
		2.53,
		.1
	], 1.01, [
		-.74,
		.35,
		0
	]);
}
function shieldRush({ hit, cut = skip }) {
	for (let i = 0; i < 4; i++) {
		const x = i * .77 - 2.36;
		cut(.03 + i * .076, .14, .12 + .048 * i, (f) => [
			x + sin(PI * f) * 1.01,
			.43 + 2.55 * f,
			cos(f * PI) * 1.27
		]);
	}
	hit(.337, [
		.96,
		1.68,
		.21
	], 1.17, [
		1,
		0,
		0
	]);
	hit(.399, [
		1.25,
		.1,
		.2
	], 1.05, [
		.67,
		0,
		0
	]);
}
function sickleHook({ hit, cut = skip, quad = skip }) {
	cut(.044, .27, .235, (f) => [
		2.26 * sin(f * PI * 1.55),
		2.43 + 1.4 * cos(f * PI * 1.55),
		.64 - f * 1.72
	]);
	cut(.32, .147, .258, quad([
		-2.22,
		2.66,
		-1.04
	], [
		.55,
		.18,
		.49
	], [
		1.2,
		2.34,
		.63
	]));
	hit(.43, [
		.88,
		1.86,
		.34
	], .93);
}
function vaultingThrust({ hit, cut = skip, quad = skip }) {
	hit(.05, [
		-2.07,
		.05,
		-.56
	], .65);
	cut(.047, .23, .157, quad([
		-2.07,
		.17,
		-.59
	], [
		-3.16,
		4.93,
		.75
	], [
		.69,
		4.67,
		.17
	]));
	cut(.31, .168, .34, quad([
		.69,
		4.67,
		.17
	], [
		2.17,
		4.3,
		.73
	], [
		.71,
		.079,
		.26
	]), true);
	hit(.475, [
		.71,
		.079,
		.26
	], 1.33);
}
function closeQuarters({ hit, cut = skip, quad = skip, lunge = skip }) {
	for (let i = 0; i < 4; i++) {
		const y = 1.44 + i * .38, d = i % 2 ? 1 : -1, t = .022 + i * .112;
		cut(t, .11, .11, quad([
			-1.52 * d,
			y - .5,
			.36
		], [
			.01,
			y + .18,
			1.05
		], [
			1.56 * d,
			y + .25,
			-.37
		]));
		hit(t + .06, [
			.23,
			y,
			.85
		], .42, [
			d,
			0,
			0
		]);
	}
	lunge(.478, 2.25, .78);
	hit(.57, [
		1.48,
		2.19,
		.65
	], .69);
}
function guardBreaker({ hit, swing = skip, slash = skip }, center, low) {
	slash(.048, .15, {
		extent: 2.23,
		rise: -.83,
		depth: 0,
		width: .21,
		curve: .03
	});
	slash(.06, .099, {
		extent: -1.42,
		rise: -.93,
		depth: .38,
		width: .175,
		curve: .1
	});
	hit(.146, center, 1.06, [
		-.2,
		1,
		0
	]);
	swing(.306, 1.03);
	hit(.52, low, 1.22);
}
function glaiveSweep({ hit, round = skip }) {
	round(.014, .274, {
		angle: -2.54,
		finish: 3.76,
		height: 1.41,
		rise: 1.73,
		radius: 2.74,
		width: .22
	});
	round(.283, .291, {
		angle: 3.76,
		finish: 10.43,
		height: 3.14,
		rise: -2.86,
		radius: 3.14,
		width: .36
	});
	hit(.399, [
		0,
		2.21,
		1.25
	], .89, [
		1,
		0,
		0
	]);
	hit(.56, [
		-2.26,
		.09,
		-.59
	], 1.19);
}
function heelStrike({ hit, cut = skip, quad = skip }) {
	cut(.022, .234, .14, quad([
		-2.72,
		.13,
		.62
	], [
		-.27,
		.1,
		.53
	], [
		.44,
		.15,
		.04
	]));
	hit(.21, [
		.05,
		.12,
		.17
	], .81, [
		1,
		0,
		0
	]);
	cut(.24, .215, .257, quad([
		.35,
		.17,
		.19
	], [
		2.42,
		1.75,
		.71
	], [
		.38,
		3.41,
		0
	]));
	hit(.379, [
		1.38,
		2.18,
		.27
	], .84, [
		0,
		.64,
		0
	]);
}
function ridgeBreaker({ hit, cut = skip, quad = skip }, _center, low) {
	for (let i = 0; i < 4; i++) hit(.061 + .073 * i, [
		-2.48 + .66 * i,
		.09,
		-.12
	], .39, [
		-.93,
		0,
		0
	]);
	cut(.022, .287, .138, quad([
		-2.75,
		.13,
		-.41
	], [
		-1.85,
		.04,
		.48
	], [
		0,
		.09,
		.08
	]));
	cut(.296, .203, .36, quad(low, [
		2.72,
		1.41,
		.84
	], [
		1.77,
		4.56,
		-.52
	]), true);
	hit(.411, [
		1.63,
		2.23,
		.29
	], 1.06, [
		.71,
		.94,
		0
	]);
}
function arrowVolley({ hit, cut = skip, quad = skip }) {
	for (let i = 0; i < 3; i++) {
		const x = i * 1.05 - .96, t = .035 + i * .134;
		cut(t, .169, .087, quad([
			-3.37,
			3.76 + i * .49,
			-1.2
		], [
			x - 1,
			2.68,
			.04
		], [
			x,
			.07,
			.53
		]));
		hit(t + .162, [
			x,
			.07,
			.53
		], .7 + i * .15, [
			.83,
			0,
			0
		]);
	}
}
function chainWhip({ hit, cut = skip, round = skip }) {
	cut(.045, .362, .154, (f) => [
		-2.74 + 4.57 * f,
		2.3 + sin(f * PI * 3.35) * (.87 + f * .42),
		.63 * cos(f * tau * 2)
	]);
	round(.278, .185, {
		angle: -1.7,
		finish: 2.56,
		height: 2,
		rise: -.37,
		radius: 1.59,
		width: .18
	});
	hit(.46, [
		1.63,
		1.46,
		-.74
	], 1.15, [
		.91,
		-.22,
		0
	]);
}
function cometCross({ hit, charge = skip, shower = skip, slash = skip }, center) {
	slash(.052, .126, {
		extent: 2.47,
		rise: -1.71,
		depth: .15,
		width: .25,
		curve: -.16
	});
	slash(.17, .117, {
		extent: -2.48,
		rise: -1.74,
		depth: 0,
		width: .24,
		curve: .21
	});
	slash(.315, .12, {
		extent: 3,
		rise: .18,
		depth: .28,
		width: .31,
		curve: .05
	});
	charge(center, .29, .514, .73);
	hit(.511, center, 1.28);
	shower(.51);
}
function dragonSpiral({ hit, cut = skip, charge = skip, quad = skip, leap = skip }, _center, low) {
	leap(.033, .319, 4.15, 0);
	leap(.09, .31, 4.14, PI);
	charge([
		0,
		4.35,
		0
	], .22, .433, .72);
	cut(.437, .153, .44, quad([
		0,
		4.6,
		.12
	], [
		-1.25,
		3.6,
		.91
	], low), true);
	hit(.586, low, 1.62);
}
function edgeOfTime({ hit, cut = skip, charge = skip, quad = skip, slash = skip }, center) {
	charge([
		-1.89,
		2.19,
		0
	], .001, .173, .78);
	slash(.166, .098, {
		extent: 2.98,
		rise: .12,
		depth: .26,
		width: .176,
		curve: 0
	});
	for (let i = 0; i < 7; i++) {
		const a = i * 2.39;
		cut(.34 + i * .028, .059, .128, quad([
			-2.64 * cos(a),
			2.22 - 1.91 * sin(a),
			-.13
		], [
			.38,
			2.23,
			.34
		], [
			2.64 * cos(a),
			2.22 + 1.91 * sin(a),
			.17
		]));
	}
	hit(.552, center, 1.09);
}
function constellationBow({ hit, cut = skip, charge = skip, trace = skip, quad = skip }) {
	cut(.043, .181, .227, (u) => [
		-1.49 + sin(u * PI) * .94,
		.37 + 3.99 * u,
		0
	]);
	for (const s of [-1, 1]) trace(.082, .154, .054, quad([
		-1.52,
		2.26 + s * 1.96,
		0
	], [
		-2.1,
		2.26 + s,
		.04
	], [
		-2.73,
		2.26,
		0
	]));
	charge([
		-2.74,
		2.27,
		0
	], .06, .312, .79);
	for (let i = -1; i <= 1; i++) cut(.301 + i * .031, .167, .179, quad([
		-2.69,
		2.26,
		.14
	], [
		.47,
		2.47 + i * 1.47,
		.31
	], [
		2.16,
		2.17 + i * .21,
		.48
	]), !i);
	hit(.48, [
		2.16,
		2.18,
		.48
	], 1.19, [
		.5,
		0,
		0
	]);
}
function zenithStrike({ hit, cut = skip, shower = skip, quad = skip, crescent = skip }, _center, low) {
	hit(.052, low, .9);
	crescent(.062, 1.96, -1, 0, .36, -.27);
	cut(.155, .157, .266, quad(low, [
		.41,
		1.89,
		.91
	], [
		0,
		3.66,
		0
	]));
	hit(.299, [
		0,
		3.66,
		0
	], .81);
	for (const s of [-1, 1]) cut(.379, .168, .3, quad([
		s * 2.84,
		1.11,
		0
	], [
		s * 1.17,
		4.52,
		.47
	], [
		0,
		3.14,
		.44
	]));
	hit(.539, [
		0,
		3.14,
		.44
	], 1.27);
	shower(.536, [
		0,
		3.14,
		.44
	]);
}
function beastClaws({ hit, cut = skip, quad = skip }, center) {
	for (const s of [-1, 1]) for (let i = -1; i <= 1; i++) cut(.009 + .123 * (s + 1) + .047 * (i + 1), .141, .186, quad([
		-s * 1.87 + i * .57,
		4.02,
		-.26
	], [
		s * .55 + i * .57,
		2.19,
		.84
	], [
		s * 1.87 + i * .57,
		.32,
		.11
	]));
	hit(.163, center, .67);
	hit(.413, center, 1.13);
}
function thousandCutsBloom({ hit, cut = skip, charge = skip }, center) {
	for (let i = 0; i < 7; i++) {
		const a = i * tau / 7;
		cut(.054 + i * .054, .155, .143, (f) => {
			const d = 2.14 * sin(PI * f), w = a + f * PI / 3.5;
			return [
				d * cos(w),
				2.37 + d * sin(w),
				-.44 * cos(f * tau)
			];
		});
	}
	charge(center, .361, .543, 1.09);
	hit(.554, center, 1.14);
}
function horizonPiercer({ hit, cut = skip, charge = skip, shower = skip, lunge = skip }) {
	charge([
		-2.7,
		2.13,
		0
	], .013, .216, .88);
	for (const s of [-1, 1]) cut(.2, .213, .174, (f) => {
		const a = tau * 2.4 * f, r = s * (1.07 - .93 * f);
		return [
			-2.7 + 4.79 * f,
			2.16 + sin(a) * r,
			cos(a) * r
		];
	});
	lunge(.296, 2.14, 1.66);
	hit(.435, [
		2.14,
		2.14,
		.52
	], 1.09, [
		.67,
		0,
		0
	]);
	shower(.53, [
		2,
		2.15,
		.42
	]);
}
function meteorCascade({ hit, cut = skip, quad = skip, swing = skip }, _center, low) {
	for (let i = 0; i < 6; i++) {
		const x = (i - 2.5) * .8, t = .032 + i * .054;
		cut(t, .147, .139, quad([
			x - 1.25,
			4.97,
			-.46
		], [
			x - .23,
			2.39,
			.31
		], [
			x,
			.12,
			.07
		]));
		hit(t + .146, [
			x,
			.12,
			.07
		], .57, [
			.5,
			0,
			0
		]);
	}
	swing(.407, 1.15);
	hit(.62, low, 1.69);
}
function soulPressure({ hit, charge = skip, trace = skip, shower = skip, round = skip }, center) {
	for (let i = 0; i < 12; i++) {
		const a = i * tau / 12;
		trace(.007 + i * .016, .271, .101, (f) => {
			const b = a + f * 1.7, d = (1 - f) * 2.65;
			return [
				d * cos(b),
				2.4 + .84 * d * sin(b),
				.92 * sin(b * 2)
			];
		}, { decay: .206 });
	}
	charge(center, .125, .487, 1.3);
	hit(.486, center, 1.56);
	shower(.487, center, 23);
	round(.53, .163, {
		angle: .02,
		finish: tau,
		height: 2.19,
		rise: .11,
		radius: 3.24,
		width: .226
	});
}
function moonOfSouls({ hit, charge = skip, shower = skip, crescent = skip }, center) {
	crescent(.058, 1.81, -1, -1.05, .234);
	crescent(.168, 1.81, 1, 1.07, .24);
	charge(center, .18, .362, .91);
	crescent(.346, 2.29, 1, .28, .72, 1.12);
	hit(.512, [
		.11,
		.064,
		0
	], 1.28);
	shower(.424);
}
function voidDash({ hit, cut = skip, quad = skip, slash = skip }) {
	const pts = [
		[
			-2.82,
			.81,
			-.15
		],
		[
			1.83,
			3.61,
			.14
		],
		[
			-1.72,
			2.8,
			-.52
		],
		[
			2.41,
			.77,
			.71
		]
	];
	for (let i = 0; i < 3; i++) {
		const a = pts[i], b = pts[i + 1];
		cut(.061 + i * .133, .096, .192, quad(a, [
			.17,
			b[1] + .41,
			.72
		], b));
		hit(.151 + i * .133, b, .54 + i * .151);
	}
	slash(.469, .092, {
		extent: 2.46,
		rise: .14,
		depth: .13,
		width: .31
	});
}
function orbitalCut({ hit, cut = skip, quad = skip }, center, low) {
	for (const s of [-1, 1]) cut(.042 + .068 * (s + 1), .28, .174, (f) => [
		2.36 * sin(f * tau),
		2.33 + s * 1.5 * sin(f * tau) + .49 * cos(f * tau),
		1.24 * cos(tau * f)
	]);
	cut(.408, .162, .48, quad([
		0,
		4.67,
		.31
	], [
		.42,
		2.22,
		1.12
	], low), true);
	hit(.54, center, 1.39);
}
function reapersMark({ hit, cut = skip, quad = skip, slash = skip, crescent = skip }, center) {
	crescent(.017, 1.79, -1, -.38, .384, .91);
	slash(.17, .115, {
		extent: 1.79,
		rise: -1.04,
		depth: .02,
		width: .168,
		curve: 0
	});
	slash(.289, .113, {
		extent: 2.21,
		rise: .84,
		depth: .16,
		width: .193,
		curve: .11
	});
	cut(.383, .134, .347, quad([
		-.39,
		4.47,
		.24
	], [
		.14,
		2.13,
		.57
	], [
		.31,
		.37,
		.11
	]), true);
	hit(.47, center, 1.04);
}
function phantomSickle({ hit, cut = skip, crescent = skip }) {
	cut(.029, .371, .342, (f) => [
		-2.39 + 4.86 * sin(PI * f),
		2.26 + sin(tau * f) * 1.66,
		-1.68 * cos(tau * f)
	], true);
	hit(.215, [
		2.43,
		2.28,
		1.57
	], .88);
	crescent(.38, 2.09, -1, -.44, .395, -.7);
	hit(.537, [
		-1.34,
		2.46,
		-.43
	], 1.11);
}
function finalSupernova({ hit, charge = skip, shower = skip, slash = skip, crescent = skip }, center, low) {
	for (let i = 0; i < 8; i++) {
		const a = i % 2 ? 1 : -1, b = sin(i * 4.82) * 1.84;
		slash(.012 + i * .058 - .002 * i * i, .101, {
			extent: a * (2.94 - .12 * i),
			rise: b,
			depth: .19 * i - .6,
			width: .129 + .012 * i,
			curve: .17
		});
	}
	charge(center, .231, .52, 1.42);
	crescent(.419, 2.24, 1, 0, .68, -1.14);
	hit(.546, center, 1.72);
	hit(.619, low, 1.01);
	shower(.551, center, 27);
}
//#endregion
export { playBlade as t };
