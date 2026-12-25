/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { D as polar, r as fxMaterial } from "./material.js";
import { r as lcg } from "./rng.js";
import * as T from "three";
//#region src/shared/biomeShapes.js
const { sin: S$1, cos: C$1, PI: PI$1, abs: A, pow: P$1 } = Math, Tau$1 = PI$1 * 2;
const w = (x) => S$1(x * PI$1);
const arch = (x) => 4 * x * (1 - x);
const radial = (a, h, r) => [
	C$1(a) * r,
	h,
	S$1(a) * r
];
const wall = (a, h, r) => [
	C$1(a) * r,
	S$1(a) * r,
	h
];
const shapes = {
	dew: [
		39,
		5,
		.092,
		(u, a, q, b) => radial(a + .37 * S$1(u * 5 + q), (-2.31 + 4.41 * b) * (1 - u), .15 + (2.2 + q * .6) * P$1(1 - u, 1.52))
	],
	funnel: [
		23,
		5,
		.125,
		(u, a, q, b) => radial(a + 6.6 * u, -2.36 + 2.35 * u + .59 * S$1(u * 7 + a) * w(u), .19 + (2.3 + b * .53) * (1 - u))
	],
	cap: [
		26,
		3,
		.229,
		(u, a, q, b) => radial(a + .46 * w(u), 1.81 + .22 * S$1(6 * u + a) - .71 * u * u + .3 * q, .13 + (2.39 + b * .62) * u)
	],
	hail: [
		43,
		4,
		.119,
		(u, a, q, b) => [
			q * 2.85 + .84 * u,
			2.52 - 6.64 * u + 2.34 * u * u,
			.88 * S$1(a) - 1 + u * 1.94
		]
	],
	orbit: [
		11,
		1,
		.085,
		(u, a, q, b, d) => [
			2.34 * C$1(u * Tau$1 + a),
			1.82 * S$1(u * Tau$1 + a) * d,
			.93 * q + .62 * C$1(u * Tau$1)
		]
	],
	slug: [
		16,
		2,
		.157,
		(u, a, q, b) => [
			6.22 * u - 3.15,
			C$1(a + u * 6.4) * .79 * P$1(w(u), 2),
			S$1(a + u * 6.4) * .79 * P$1(w(u), 2)
		]
	],
	ash: [
		33,
		3,
		.076,
		(u, a, q, b) => [
			6.61 * u - 3.23,
			q * 1.38 - .59 + .85 * S$1(5.2 * u + a * .35),
			1.63 * C$1(a) + .21 * S$1(u * 7)
		]
	],
	pressure: [
		25,
		2,
		.113,
		(u, a, q, b) => radial(a + .27 * u, .35 * C$1(u * 3) * q - .34 * u, .13 + 3.33 * u)
	],
	river: [
		18,
		3,
		.17,
		(u, a, q, b) => [
			1.57 * S$1(u * 6.6) + 1.16 * q,
			-1.92 + .19 * w(u) + .31 * S$1(u * 9 + q * .7),
			5.44 * u - 2.67
		]
	],
	flare: [
		25,
		2,
		.169,
		(u, a, q, b, d) => radial(a + u * .44, d * u * (2.56 - .63 * b), .12 + .92 * w(u) + .63 * u * b)
	],
	cross: [
		14,
		7,
		.16,
		(u, a, q, b, d) => [
			(5.92 * u - 2.93) * d,
			3.54 * u - 1.74 + .28 * q,
			.18 * d + .19 * C$1(a)
		]
	],
	edge: [
		9,
		7,
		.148,
		(u, a, q) => [
			(2.92 + .24 * q) * C$1(3.75 * u - .23),
			2.43 * S$1(3.75 * u - .23) - 1.12,
			-.9 + 1.79 * u
		]
	],
	ward: [
		16,
		0,
		.074,
		(u, a, q, b, d, j) => j < 8 ? wall(a, .24 * (1 - u), 1.76 * u) : wall((u * 2 - q) * PI$1, .34 * C$1(6 * u), 1.81 + .09 * q + .13 * C$1(8 * PI$1 * u))
	],
	drill: [
		14,
		7,
		.13,
		(u, a, q, b, d) => [
			6.49 * u - 3.26,
			d * (.15 + (1.77 + b) * (1 - u) * (1 - u)) + .17 * q,
			.59 * S$1(a)
		]
	],
	parry: [
		14,
		7,
		.153,
		(u, a, q, b, d) => [
			d * (2.69 * A(2 * u - 1) + q * .32),
			1.38 - 3.22 * u + .11 * q,
			.34 * S$1(a)
		]
	],
	axe: [
		14,
		7,
		.211,
		(u, a, q, b, d) => [
			(2.64 + .32 * q) * S$1(u * 3.1 - 1.53),
			2.35 * C$1(u * 3.1 - 1.53) - 1.22 + .83 * q,
			.25 * d
		]
	],
	wedge: [
		19,
		0,
		.188,
		(u, a, q, b, d) => [
			q * (1.72 + .41 * u),
			-2.38 + u * (4.61 - 2.75 * A(q)),
			.43 * S$1(a) + 1.07 * u * q
		]
	],
	sabre: [
		6,
		7,
		.248,
		(u, a, q, b, d) => [
			-3.13 + 6.25 * u,
			q * .31 + .55 * C$1(6 * u) - .8 + 1.67 * u,
			-1.37 + 3.39 * w(u)
		]
	],
	counter: [
		10,
		7,
		.151,
		(u, a, q, b, d) => [
			-2.84 + 5.88 * u,
			.21 * q + 1.31 * C$1(u * 5.4),
			.47 * d + .47 * w(u)
		]
	],
	steel: [
		29,
		2,
		.143,
		(u, a, q, b, d) => [
			2.86 * q + .86 * d * u,
			2.42 - 4.77 * u,
			1.03 * S$1(a) + .42 * u
		]
	],
	creep: [
		17,
		0,
		.063,
		(u, a, q, b) => radial(a + .12 * S$1(12 * u + b * 20), -2.37 + .11 * S$1(4 * u + a), .1 + u * (1.9 + b))
	],
	lotus: [
		17,
		0,
		.38,
		(u, a, q, b, d, j) => radial(a, -1.28 + u * (2.5 + d * .73) + .6 * w(u), .1 + (.9 - .35 * d) * (u * 1.6 + .26 * w(u)))
	],
	stamen: [
		29,
		0,
		.044,
		(u, a, q, b) => radial(a + .45 * u, -1.13 + u * (2.65 + b * .93), .13 + .75 * u * u + .14 * w(u))
	],
	swarm: [
		45,
		1,
		.054,
		(u, a, q, b) => radial(a + 1.12 * u, q * 1.77 + .42 * S$1(6 * u + a), 1.4 + b * .88 + .31 * w(u))
	],
	trunk: [
		13,
		0,
		.105,
		(u, a, q, b, d) => [
			d * (.66 - .37 * w(u)) + .25 * C$1(a + u * 5) + .22 * S$1(4 * u),
			4.15 * u - 2.39,
			.38 * S$1(a + u * 5)
		]
	],
	arch: [
		10,
		0,
		.139,
		(u, a, q, b, d) => [
			2.62 * d * C$1(u * 1.57) + .25 * C$1(a),
			-2.31 + 4.4 * S$1(u * 1.57) + .34 * S$1(a),
			.34 * S$1(a + u * 3)
		]
	],
	hanging: [
		31,
		3,
		.06,
		(u, a, q, b) => [
			q * 2.52 + .17 * S$1(5 * u + a),
			1.9 - u * (2.23 + b * 1.93),
			S$1(a) * 1.12 + .31 * S$1(u * 5)
		]
	],
	fern: [
		28,
		0,
		.18,
		(u, a, q, b, d, j) => [
			d * (.06 + (1.51 - .93 * q) * u),
			q * 1.84 + .19 * w(u) + 1.2 * u,
			.15 * S$1(a) + .42 * u
		]
	],
	jaws: [
		19,
		6,
		.22,
		(u, a, q, b, d) => [
			q * 2.5,
			d * (2.28 - .9 * q * q - u * (1.48 - .64 * q * q)),
			S$1(a) * .4 + u * .58
		]
	],
	spit: [
		27,
		2,
		.079,
		(u, a, q, b) => [
			q * u * 3.1,
			-.4 + arch(u) * (1.56 + b * 1.13) - 1.8 * u,
			3 * u + b * .73
		]
	],
	fall: [
		34,
		4,
		.05,
		(u, a, q, b) => radial(a + u * 3, 2.52 - 4.8 * u, (2.25 - 1.6 * u) * (.4 + b * .9))
	],
	grove: [
		24,
		0,
		.13,
		(u, a, q, b) => [
			2.95 * q + .22 * S$1(a + u * 3) * u,
			-2.39 + u * (1.56 + 2.86 * b),
			1.06 * S$1(a)
		]
	],
	mushroom: [
		38,
		0,
		.19,
		(u, a, q, b, d, j) => {
			const k = j % 4, g = 3.35 - .56 * k;
			return [
				(k - 1.5) * 1.39 + C$1(a) * P$1(u, 4) * 1.12,
				-2.4 + g * S$1(2 * u),
				S$1(a) * P$1(u, 4) + C$1(k * 2)
			];
		}
	],
	web: [
		19,
		0,
		.054,
		(u, a, q, b, d, j) => j < 9 ? wall(a + q + .27 * S$1(8 * u), .3 * C$1(6 * u), u * 2.77) : wall(u * Tau$1, .11 * S$1(36 * u), .28 + (j - 9) * .209)
	],
	hood: [
		19,
		0,
		.34,
		(u, a) => radial(a, 2.14 - 1.63 * u, 2.5 * S$1(1.67 * u))
	],
	lance: [
		9,
		7,
		.13,
		(u, a) => [
			-3.29 + 6.56 * u,
			.31 * S$1(a + u * 11) * w(u),
			.31 * C$1(a + u * 11) * w(u)
		]
	],
	spray: [
		48,
		2,
		.055,
		(u, a, q, b) => [
			q * 3 * u,
			-1.84 + u * (4.4 - 1.96 * q * q) * (.64 + .46 * b),
			1.17 * u * S$1(a)
		]
	],
	petals: [
		37,
		4,
		.23,
		(u, a, q, b) => radial(a + u * 1.42, 2.48 - u * (3.28 + b * 1.83), .2 + 1.65 * w(u) + b)
	],
	braid: [
		9,
		0,
		.14,
		(u, a, q, b, d, j) => [
			d * .87 * S$1(8 * u) + .17 * C$1(a),
			u * 4.54 - 2.29,
			d * .87 * C$1(8 * u) + .12 * S$1(a)
		]
	],
	tide: [
		14,
		3,
		.31,
		(u, a, q, b) => [
			-3.3 + 6.6 * u,
			-1 + q * .81 + 1.48 * S$1(u * 4.8 - .6 + q * .51),
			q * 1.24 + .32 * C$1(4 * u)
		]
	],
	branch: [
		33,
		0,
		.083,
		(u, a, q, b, d, j) => [
			.21 * S$1(a + u * 13) + 2.71 * q * u,
			-1.56 + u * (3.85 - 1.86 * q * q) + .14 * S$1(a * 4 + 10 * u),
			S$1(a * 3) * u * 1.18
		]
	],
	lattice: [
		14,
		0,
		.048,
		(u, a, q, b, d) => [
			6 * u - 3,
			1.77 * q + d * .56 * S$1(u * 10),
			S$1(a) * .58
		]
	],
	tether: [
		6,
		3,
		.067,
		(u, a) => radial(a + u * 11, 2.56 - 3.63 * u, .2 + .43 * u)
	],
	cocoon: [
		18,
		1,
		.129,
		(u, a) => radial(a + u * 3.64, -1.53 + 3.16 * u, .12 + 1.18 * w(u))
	],
	burst: [
		47,
		2,
		.084,
		(u, a, q, b) => wall(a, .95 * S$1(q * 19) * u, .22 + u * (1.14 + b * 1.57))
	],
	crown: [
		21,
		0,
		.155,
		(u, a, q, b, d) => radial(a + u * .34, -2.33 + u * (2.37 + d * .9), 1.5 + .89 * u * u)
	],
	bow: [
		9,
		7,
		.12,
		(u, a, q) => [
			2.19 * w(u) - 1.4 + .34 * q,
			4.81 * u - 2.37,
			.42 * S$1(a)
		]
	],
	dart: [
		16,
		2,
		.116,
		(u, a, q, b) => [
			-3.7 + 7.13 * u,
			q * (2 - 1.84 * u) + b * .18,
			.55 * C$1(a) * u
		]
	],
	shards: [
		43,
		4,
		.16,
		(u, a, q, b) => radial(a + q * u, (-1.68 + 3.77 * u) * (b + .37), .42 + u * (1.44 + S$1(3 * a) * .69))
	],
	spine: [
		15,
		0,
		.195,
		(u, a, q, b) => [
			2.87 * q + .31 * u,
			-2.31 + u * (1.73 + 1.67 * b) + .68 * w(A(q)),
			A(q) * 1.32 - .28
		]
	],
	sickle: [
		8,
		7,
		.23,
		(u, a, q, b) => wall(-1.36 + 3.91 * u, q * .44, 2.27 + .44 * q)
	],
	twin: [
		10,
		7,
		.14,
		(u, a, q, b, d) => wall(-.72 + 3.46 * u + d * PI$1 * .5, q * .76, 1.99 + .39 * q)
	],
	coil: [
		8,
		1,
		.163,
		(u, a, q) => radial(16 * u + a * .15, -1.83 + 2.7 * u + .28 * q, 1.6 - .5 * u + .23 * q)
	],
	whip: [
		6,
		7,
		.125,
		(u, a, q) => [
			5.7 * u - 2.8,
			1.94 * S$1(8 * u) * w(u) + q * .24,
			.87 * S$1(5 * u)
		]
	],
	snare: [
		10,
		5,
		.094,
		(u, a, q) => radial(8 * u + .64 * q, 1.79 * q + .34 * S$1(a + u * 3), 2.65 - 2.5 * u)
	],
	basket: [
		22,
		0,
		.082,
		(u, a, q, b, d) => radial(a + 2.62 * u * d, -2.17 + 3.9 * u, 1.24 + 1.23 * w(u) - .58 * u)
	],
	inward: [
		32,
		5,
		.088,
		(u, a, q, b) => wall(a + .93 * u, q * 1.12 * (1 - u), .09 + (2.2 + .67 * b) * (1 - u))
	],
	cut: [
		5,
		7,
		.227,
		(u, a, q) => [
			6.28 * u - 3.14,
			.28 * q + 3.72 * u - 1.84 - .5 * w(u),
			.5 * q
		]
	],
	split: [
		12,
		7,
		.11,
		(u, a, q, b, d) => [
			.53 * q + .26 * S$1(u * 13) + .6 * d * w(u),
			4.86 * u - 2.4,
			q * .53
		]
	],
	spiral: [
		5,
		1,
		.129,
		(u, a, q) => wall(u * 14 + .083 * q, .47 * q, .1 + 2.44 * u)
	],
	needles: [
		36,
		2,
		.068,
		(u, a, q, b) => [
			2.3 * q * (1 + u * .35),
			-2.37 + 4.72 * u,
			1.14 * S$1(a)
		]
	],
	claw: [
		12,
		7,
		.116,
		(u, a, q, b, d, j) => [
			2.61 - 5.22 * u,
			(j % 3 - 1) * .52 + 1.5 * C$1(3.43 * u) + q * .12,
			.72 * S$1(a) + .6 * w(u)
		]
	],
	crash: [
		16,
		2,
		.15,
		(u, a, q, b) => radial(a + .69 * u, 2.34 - 4.67 * u, 1.74 - .88 * u + .47 * C$1(a * 3))
	],
	fork: [
		17,
		0,
		.087,
		(u, a, q, b) => [
			2.91 * q * P$1(u, 1.7) + .09 * S$1(a + 16 * u),
			-2.38 + u * (4.95 - q * q),
			S$1(a * 3) * u
		]
	],
	frond: [
		24,
		0,
		.2,
		(u, a, q, b) => radial(a + u * .51, -.85 + 1.53 * w(u) + q * u * 1.31, .1 + 2.16 * u)
	],
	surf: [
		20,
		3,
		.181,
		(u, a, q, b) => [
			q * 2.91,
			-2.1 + u * (1.68 + b) + .58 * S$1(3 * q + u * 2),
			1.8 * w(u) - u * 2.14
		]
	],
	wing: [
		32,
		0,
		.153,
		(u, a, q, b, d) => [
			d * (.3 + 2.97 * u),
			1.53 * w(u) + q * u * 1.87 - .45,
			.5 * S$1(a) + u * .54
		]
	],
	wakes: [
		20,
		7,
		.081,
		(u, a, q, b, d) => [
			d * (.12 + u * 2.64) + q * .58,
			-1.89 + .31 * S$1(4 * u + a),
			2.84 * u - 1.34
		]
	],
	bell: [
		29,
		1,
		.106,
		(u, a, q, b) => radial(a + .34 * u, 2.31 - 1.31 * u * u + .2 * S$1(6 * a) * u, 1.46 * S$1(u * 1.76))
	],
	trident: [
		15,
		0,
		.14,
		(u, a, q, b, d, j) => [
			(j % 3 - 1) * 1.64 * u + .23 * S$1(a + u * 9),
			-2.39 + u * (4.78 - (j % 3 === 1 ? 0 : .91)),
			.28 * C$1(a + u * 9)
		]
	],
	spring: [
		6,
		3,
		.108,
		(u, a, q) => radial(a + u * 8, -2.39 + 4.62 * u, .15 + u * .56)
	],
	shelf: [
		15,
		0,
		.15,
		(u, a, q) => [
			u * 6 - 3,
			.18 + q * .69 + .13 * S$1(u * 6),
			q * 1.76
		]
	],
	cataract: [
		33,
		4,
		.118,
		(u, a, q, b) => [
			2.68 * q + .17 * S$1(3 * u + a),
			2.17 - 4.63 * u,
			-1.13 + 1.6 * u + .38 * S$1(a)
		]
	],
	rib: [
		19,
		0,
		.089,
		(u, a, q) => [
			2.42 * C$1(PI$1 * u),
			-1.28 + 3.3 * w(u) - q * .68,
			2.15 * q
		]
	],
	helix: [
		13,
		1,
		.13,
		(u, a, q, b, d) => radial(u * 13 + d * 1.56 + .38 * q, -2.22 + 4.48 * u, 1.47 + .28 * q)
	],
	veil: [
		20,
		3,
		.39,
		(u, a, q) => [
			q * 3,
			-1.76 + 3.61 * u + .3 * S$1(a * 2),
			.57 * S$1(6 * q + u * 3)
		]
	],
	fountain: [
		24,
		0,
		.095,
		(u, a, q, b) => radial(a + .2 * u, -2.28 + arch(u) * (3.1 + 1.66 * b), .07 + u * 2.67)
	],
	fan: [
		22,
		2,
		.142,
		(u, a, q, b) => [
			q * u * 3.25,
			.04 + (1 - q * q) * 2.59 * u,
			.65 * u * S$1(a)
		]
	],
	shoal: [
		32,
		2,
		.093,
		(u, a, q, b) => [
			6.1 * u - 3.06,
			1.3 * q + .63 * S$1(u * 6 + a),
			.92 * C$1(a + u * 3)
		]
	],
	pool: [
		14,
		1,
		.085,
		(u, a, q, b) => radial(a + 4 * u, -2.29 + .086 * S$1(a + u * 11), .19 + u * 2.39)
	],
	knot: [
		6,
		1,
		.114,
		(u, a, q) => [
			1.23 * S$1(u * Tau$1) + 1.4 * S$1(2 * Tau$1 * u) + q * .19,
			1.11 * C$1(Tau$1 * u) - 1.18 * C$1(2 * Tau$1 * u),
			-.85 * S$1(3 * Tau$1 * u) + .18 * q
		]
	],
	auger: [
		8,
		7,
		.129,
		(u, a, q) => [
			6 * u - 3,
			C$1(u * 14 + a * .42) * (1.8 - u * 1.51),
			S$1(u * 14 + a * .42) * (1.8 - u * 1.51)
		]
	],
	break: [
		22,
		2,
		.14,
		(u, a, q, b) => [
			q * (1.26 + u * 2),
			1.23 * S$1(5 * q) + .88 - u * 2.68,
			1.1 * u * S$1(a)
		]
	],
	rain: [
		50,
		4,
		.057,
		(u, a, q, b) => [
			3 * q + .53 * u,
			2.48 - 4.92 * u,
			S$1(a) * 1.4
		]
	],
	twister: [
		18,
		1,
		.1,
		(u, a, q, b) => radial(a + 11 * u, -2.33 + 4.82 * u, .2 + u * (1.25 + .94 * b))
	],
	fissure: [
		12,
		7,
		.081,
		(u, a, q, b) => [
			5.7 * u - 2.86,
			-2.36 + .07 * w(u),
			q + .3 * S$1(u * 19 + 6 * q) + .12 * S$1(52 * u + a)
		]
	],
	geysers: [
		24,
		0,
		.097,
		(u, a, q, b, d, j) => [
			(j % 3 - 1) * 1.91 + .45 * C$1(a) * u,
			-2.41 + u * (2.85 + b * 1.77),
			.74 * S$1(a) * u
		]
	],
	plates: [
		18,
		0,
		.39,
		(u, a, q, b, d) => [
			q * 3.14 + d * .37 * u,
			-2.37 + u * (2 + 1.89 * b),
			d * (.93 - .65 * u)
		]
	],
	islands: [
		17,
		1,
		.19,
		(u, a, q, b) => [
			2.32 * q + .62 * C$1(Tau$1 * u),
			q * .94 + .88 + .51 * w(u),
			S$1(a) + .48 * S$1(Tau$1 * u)
		]
	],
	field: [
		22,
		1,
		.06,
		(u, a, q) => radial(a, -1.83 + 3.63 * u, .26 + w(u) * (2.12 + .43 * C$1(a * 4)))
	],
	crush: [
		27,
		2,
		.138,
		(u, a, q, b) => radial(a, -2.39 + 1.79 * b * arch(u), .26 + 2.54 * u)
	],
	glass: [
		16,
		1,
		.109,
		(u, a) => radial(a + 7.71 * u, -2.28 + 4.51 * u, .21 + 1.67 * A(2 * u - 1))
	],
	dunes: [
		17,
		3,
		.15,
		(u, a, q) => [
			u * 6.48 - 3.24,
			-1.62 + .54 * S$1(u * 9 + 4 * q) + .19 * q,
			2.14 * q
		]
	],
	tremor: [
		8,
		7,
		.064,
		(u, a, q) => [
			6.2 * u - 3.1,
			.69 * S$1(25 * u + q) * w(u) + .38 * q,
			.6 * S$1(a)
		]
	],
	comet: [
		12,
		2,
		.169,
		(u, a, q) => [
			5.38 * u - 2.69 + .38 * q,
			2.73 - 5.04 * u * u + .29 * q,
			.41 * S$1(a + u * 8)
		]
	],
	stairs: [
		11,
		0,
		.153,
		(u, a, q) => [
			4.9 * u - 2.45,
			q * 1.86,
			q * -1.94
		]
	],
	leaves: [
		35,
		4,
		.165,
		(u, a, q, b) => [
			q * 2.86 + .74 * S$1(5 * u + a),
			2.34 - 4.72 * u,
			.84 * C$1(6 * u + a) + S$1(a)
		]
	],
	plume: [
		15,
		3,
		.216,
		(u, a, q, b) => radial(a + 4 * u + .42 * S$1(7 * u + q), -2.17 + u * (3.32 + 1.76 * b), .39 + 1.2 * u * b)
	],
	bolt: [
		6,
		7,
		.094,
		(u, a, q) => [
			.53 * S$1(8 * u) + .19 * S$1(32 * u) + .1 * S$1(70 * u + a) + .43 * q,
			4.98 * u - 2.36,
			.27 * C$1(u * 16 + a)
		]
	],
	prism: [
		11,
		0,
		.098,
		(u, a) => radial(a, -2.09 + 4.58 * u, (1 - A(u * 2 - 1)) * 1.78)
	]
};
//#endregion
//#region src/shared/biomeGeometry.js
const { sin: S, cos: C, PI, pow: P } = Math, Tau = PI * 2;
const dense = new Set("spiral helix twister auger coil knot braid whip comet trident orbit tether fork tremor glass bolt fissure web".split(" "));
const straight = new Set("lance dart stakes rain needles hanging crown veil burst pressure hail crash spit parry drill cut cross".split(" "));
function parseCues(score, style, lod, seed) {
	const film = style === "cinematic", nat = style === "natural", brush = style === "stylized", cel = style === "toon";
	const detail = [
		1,
		.77,
		.53,
		.33
	][lod] || 1;
	return score.split(" ").map((item) => {
		const [id, lo, hi, size = 1, angle = 0] = item.split(":");
		const [count, mode, width, path] = shapes[id];
		const b = angle * PI / 180, cs = C(b), sn = S(b);
		const budget = (film ? 72 : nat ? 64 : brush ? 52 : 42) * (dense.has(id) ? 1.46 : straight.has(id) ? .57 : 1);
		const segments = Math.max(dense.has(id) ? 37 : 15, Math.round(budget * detail));
		let keep = Math.min(count, Math.max(5, Math.round(count * (.26 + .74 * detail))));
		if (count % 2 === 0 && keep % 2) keep++;
		const pick = (j) => {
			if (keep === count) return j;
			const pairs = Math.floor(keep / 2);
			if (j >= pairs * 2) return count - 1;
			const slot = Math.floor(j / 2) * (Math.floor(count / 2) - 1) / (pairs - 1);
			return Math.round(slot) * 2 + j % 2;
		};
		function sample(u, j) {
			const a = Tau * j / count;
			const point = path(u, a, j / (count - 1) * 2 - 1, ((j + 13) * .61803 + seed * .139) % 1, j % 2 ? -1 : 1, j);
			const [x, y, w] = point;
			point[0] = size * (x * cs - y * sn);
			point[1] = 2.46 + size * (x * sn + y * cs);
			point[2] = size * w;
			return point;
		}
		const halfWidth = width * (brush ? 1.46 : cel ? 1.62 : nat ? .88 : 1);
		return {
			start: lo * .01,
			end: hi * .01,
			count: keep,
			segments,
			mode,
			pick,
			width: halfWidth,
			sample
		};
	});
}
function builder(vertices, quads) {
	const g = new T.BufferGeometry();
	const attr = (name, n) => {
		const a = new Float32Array(vertices * n);
		g.setAttribute(name, new T.BufferAttribute(a, n));
		return a;
	};
	const p = attr("position", 3), t = attr("axis", 3), e = attr("profile", 4), c = attr("schedule", 4);
	const idx = vertices < 65535 ? new Uint16Array(quads * 6) : new Uint32Array(quads * 6);
	g.setIndex(new T.BufferAttribute(idx, 1));
	let vi = 0, ii = 0;
	let start, end, mode, index;
	return {
		geometry: g,
		schedule(lo, hi, sweep, k) {
			start = lo;
			end = hi;
			mode = sweep;
			index = k;
		},
		vertex(point, axis, u, side, width, seed) {
			const i = vi * 3, j = vi * 4;
			p[i] = point[0];
			p[i + 1] = point[1];
			p[i + 2] = point[2];
			t[i] = axis[0];
			t[i + 1] = axis[1];
			t[i + 2] = axis[2];
			e[j] = u;
			e[j + 1] = side;
			e[j + 2] = width;
			e[j + 3] = seed;
			c[j] = start;
			c[j + 1] = end;
			c[j + 2] = mode;
			c[j + 3] = index;
			vi++;
		},
		quad() {
			const i = vi - 4;
			idx[ii++] = i;
			idx[ii++] = i + 1;
			idx[ii++] = i + 2;
			idx[ii++] = i + 2;
			idx[ii++] = i + 1;
			idx[ii++] = i + 3;
		}
	};
}
function strand(lines, cue, index, seed, axis) {
	const { sample, segments } = cue;
	const width = cue.width * (.71 + .62 * seed);
	let previous = sample(0, index), point = previous;
	for (let i = 0; i <= segments; i++) {
		const f = i / segments, next = i === segments ? point : sample((i + 1) / segments, index);
		axis[0] = next[0] - previous[0];
		axis[1] = next[1] - previous[1];
		axis[2] = next[2] - previous[2];
		lines.vertex(point, axis, f, -1, width, seed);
		lines.vertex(point, axis, f, 1, width, seed);
		if (i > 0) lines.quad();
		previous = point;
		point = next;
	}
}
function pollen(dust, cue, points, rand, axis) {
	for (let i = 0; i < points; i++) {
		const f = rand(), j = cue.pick(Math.floor(rand() * cue.count));
		const point = cue.sample(f, j), seed = rand(), tag = rand();
		const size = .004 + P(tag, 4) * .025;
		axis[2] = tag;
		for (let p = 0; p < 4; p++) {
			axis[0] = p % 2 ? 1 : -1;
			axis[1] = p >= 2 ? 1 : -1;
			dust.vertex(point, axis, f, seed, size, seed);
		}
		dust.quad();
	}
}
function createBiomeGeometry(r, score) {
	const film = r.style === "cinematic", nat = r.style === "natural", brush = r.style === "stylized";
	const nStars = Math.max(42, Math.round((film ? 1180 : nat ? 720 : brush ? 446 : 215) * (r.density || 1)));
	const seed0 = (r.seed || r.id) >>> 0;
	let rand = lcg(seed0);
	const cues = parseCues(score, r.style, r.lod | 0, seed0);
	const spans = cues.reduce((n, c) => n + c.segments * c.count, 0);
	const strands = cues.reduce((n, c) => n + c.count, 0);
	const points = Math.floor(nStars / cues.length);
	const lines = builder((spans + strands) * 2, spans), dust = builder(points * cues.length * 4, points * cues.length);
	const axis = [
		0,
		0,
		0
	];
	for (const [k, cue] of cues.entries()) {
		const { mode, start, end } = cue;
		for (let j = 0; j < cue.count; j++) {
			const index = cue.pick(j);
			rand = lcg(seed0 + Math.imul(k + 1, 2246822507) + Math.imul(index, 2654435761) >>> 0);
			const tag = j / (cue.count - 1), seed = rand(), shift = tag * .16 + seed * .06;
			lines.schedule(start + shift * (end - start), end, mode, k);
			strand(lines, cue, index, seed, axis);
		}
		rand = lcg(seed0 + Math.imul(k + 13, 2654435761) >>> 0);
		dust.schedule(start, end, mode, k);
		pollen(dust, cue, points, rand, axis);
	}
	return {
		lines: lines.geometry,
		dust: dust.geometry
	};
}
//#endregion
//#region src/shared/biomeShaders.js
const common = `
    uniform vec3 base,tint,light;
    uniform vec2 drift;
    uniform float seconds,phase,sustain,style,chaos,mode;
    varying vec4 v,d;
    varying float front;
    const float tau=6.28318530718;
    mat2 turn(float x){return mat2(cos(x),sin(x),-sin(x),cos(x));}
    ${polar}
  `;
const move = `
    attribute vec3 axis;
    attribute vec4 profile,schedule;
    void main(){
      float f=profile.x, s=profile.w,m=schedule.z;
      float t=seconds, h=(phase-schedule.x)/(schedule.y-schedule.x);
      float wave=sin(phase*tau-s*tau+schedule.w);
      if(sustain>0.)h=.52+.19*wave;
      float live=smoothstep(.0,.09,h)*(1.-smoothstep(.72,1.,h));
      float x=sat(h);
      float first=smoothstep(.0,.57,x);
      float hit=1.-abs(2.*x-1.);
      float spark=exp(-19.*abs(first-f));
      vec3 p=position;
      float center=2.46;
      float width=profile.z;
      float sweep=smoothstep(-.05,.05,first-f);
      float spin=0.;
      float bending=(.052+.11*chaos)*sin(f*5.7+s*tau+t*2.7)*smoothstep(.05,1.,p.y);
      if(m<.5){
        p.y*=.82+.18*first;
        p.xz*=.77+.23*first;
        p.x+=bending*f;
      }else if(m<1.5){
        spin=t*.61+f*.23;
        p.xz*=.88+.12*hit;
        p.y+=bending;
      }else if(m<2.5){
        float head=x*1.52;
        sweep=smoothstep(-.08,.06,head-f)*(1.-smoothstep(.2,.6,head-f));
        spark=exp(-11.*abs(head-f));
        p.z+=.24*x;
      }else if(m<3.5){
        p.x+=bending*2.1;
        p.z+=.24*sin(5.2*f+t*1.67+s*6.);
        width*=1.+.22*sin(f*16.-t*4.5+s);
      }else if(m<4.5){
        float head=sustain>.5?fract(.26*t+s)*1.46:1.75*x*x;
        sweep=smoothstep(-.07,.04,head-f)*(1.-smoothstep(.09,.34,head-f));
        p.x+=bending;
        p.xz+=drift*f*f*.093;
      }else if(m<5.5){
        sweep*=1.-smoothstep(.15,.83,x-f);
        spin=.7*x;
      }else if(m<6.5){
        p.xy=vec2(0.,center)+(p.xy-vec2(0.,center))*(1.34-.82*smoothstep(.14,.66,x));
      }else{
        sweep=1.-smoothstep(.0,.16,f-x*2.2);
        sweep*=1.-smoothstep(.06,.68,x-.38*f);
        spark=exp(-13.*abs(2.2*x-f));
      }
      if(sustain>.5&&m!=4.)sweep=.9+.1*wave;
      p.xz=turn(spin)*p.xz;
      p.xz+=drift*.019*max(p.y,0.);
      p.y=max(.042,p.y);
      v=vec4(f,profile.y,s,live*sweep);d=vec4(spark,x,schedule.w,m);
      float scale=length(modelViewMatrix[0].xyz);
  `;
const flowShader = {
	fragmentChunks: ["hash21_b", "noise2d"],
	vertex: common + move + `
    vec3 guide=axis;guide.xz=turn(spin)*guide.xz;
    vec2 dir=(modelViewMatrix*vec4(guide,0.)).xy;
    dir/=max(length(dir),.00001);
    vec4 mv=modelViewMatrix*vec4(p,1.);
    front=clamp(.5+(modelViewMatrix*vec4(p-vec3(0.,2.46,0.),0.)).z/(6.*scale+.0001),0.,1.);
    float taper=pow(max(.0001,sin(f*3.141592)),.53);
    float stretch=width*(.02+.98*taper);
    mv.xy+=vec2(dir.y,-dir.x)*v.y*stretch*scale;
    gl_Position=projectionMatrix*mv;
  }`,
	fragment: common + `
    void main(){
      float filtering=clamp(fwidth(v.y)*.65,.002,.68);
      if(v.w<.002) discard;
      float f=v.x,y=v.y,s=v.z;
      vec2 st=vec2(f*6.-seconds*1.98,y*3.1+s*113.);
      float billow=noise(st);
      float body=abs(y+(billow-.5)*.24*chaos);
      float n=.66*billow+.34*noise(st*3.2);
      float fluting=pow(.5+.5*cos(y*18.+billow*7.+s*18.),11.);
      float strands=mix(fluting,.15,smoothstep(.04,.31,filtering));
      float edge=1.-smoothstep(.33,1.,body);
      float vein=exp(-body/(.052+.48*filtering))/(1.+filtering*4.4);
      float glint=exp(-abs(body-.47-.13*n)*10.)*n;
      float bright=pow(.5+.5*cos(f*11.-seconds*3.51+s*5.),8.);
      float flow=(.23+.72*n+strands*.41+bright*.25);
      float sharp=mode==2.?1.:.0;
      float spark=(d.x*.87+vein*(1.+sharp)+.5*bright)*edge;
      vec3 c=mix(base,tint,sat(.25+flow*.71))*flow;
      c+=light*(spark+strands*.38)*(.48+s);
      float alpha=v.w*edge*(.49+.4*n)*(.73+.38*front);
      c+=light*(.28*glint+.052*edge);
      c*=.77+.47*front;
      if(mode==2.&&mod(d.z,2.)>.5)c=base*(flow*1.47+spark)+mix(base,vec3(1.),.61)*(vein+strands*.5);
      if(style<.5)c*=1.33;
      if(style==1.){
        c=mix(base,c,.57+n*.31)+tint*.08*glint;
        alpha*=.76+.38*n;
      }
      if(style==2.){
        c=mix(tint,light,.25*spark+.29*step(.62,n));
        c*=.81+floor(flow*3.)*.14;
        alpha=v.w*smoothstep(.01,.29,edge)*.87;
      }
      if(style==3.){
        c=body>.72?base*.36:body<.19||spark>1.17?light:tint;
        alpha=step(.24,v.w)*step(body,.94);
      }
      gl_FragColor=vec4(c,sat(alpha));
  }`
};
const pollenShader = {
	vertex: common + move + `
    float key=axis.z;
    float age=fract(s*.59+key+seconds*(.36+.35*key));
    if(sustain<.5)age=(x-.33*f-.04-s*.16)*1.8;
    float fly=sat(age);
    float strength=live*smoothstep(.0,.092,age)*(1.-smoothstep(.5,1.,age));
    vec3 force=vec3(cos(key*63.),.31+s*2.13,sin(s*48.));
    if(m==5.)force=-normalize(p-vec3(0.,2.46,.0)+.001)*1.31;
    if(m==4.)force.y=-1.24;
    if(m==7.)force.x+=1.46;
    p+=force*fly;
    p.xz+=drift*.18*fly*fly;
    p.y-=fly*fly*(mode==1.?2.23:1.68);
    if(p.y<.03)p.y=.03+abs(p.y)*.19;
    vec4 mv=modelViewMatrix*vec4(p,1.);
    vec2 velocity=(modelViewMatrix*vec4(force+vec3(0.,-fly*3.36,0.),0.)).xy;
    velocity/=max(.001,length(velocity));
    vec2 uv=axis.xy;
    float shape=1.2+key*2.8+mode*.51;
    if(style==3.)shape=.95;
    mv.xy+=mat2(velocity.y,-velocity.x,velocity.x,velocity.y)*(uv*vec2(1.,shape))*scale*width*(style<2.?1.51:2.);
    gl_Position=projectionMatrix*mv;
    v=vec4(uv,key,strength);
  }`,
	fragment: common + `
    void main(){
      vec2 p=v.xy;
      p.x*=1.-.25*p.y;
      float d0=length(p);
      float aa=clamp(fwidth(d0)*.65,.022,.47);
      if(v.w<.006||d0>=1.)discard;
      float g=(1.-smoothstep(.42-aa,.62+aa,d0))*.61+.33*exp(-3.2*d0*d0);
      if(style>1.5)g=step(d0,.78);
      vec3 c=mix(tint,light,.22+v.z*.78)*(style==0.?3.45:1.38);
      gl_FragColor=vec4(c,v.w*g);
  }`
};
//#endregion
//#region src/shared/biome.js
function biome(group, r, { fallback, mode = 0 } = {}) {
	const film = r.style === "cinematic", nat = r.style === "natural", brush = r.style === "stylized", cel = r.style === "toon";
	const { lines, dust } = createBiomeGeometry(r, r.cues || fallback()[r.variant].cues);
	const uni = (value) => ({ value });
	const uniforms = {
		seconds: uni(0),
		phase: uni(0),
		sustain: uni(r.loop ? 1 : 0),
		style: uni(film ? 0 : nat ? 1 : brush ? 2 : 3),
		drift: uni(new T.Vector2()),
		base: uni(new T.Color(r.colors[0])),
		tint: uni(new T.Color(r.colors[1])),
		light: uni(new T.Color(r.colors[2])),
		chaos: uni(r.turbulence ?? 1),
		mode: uni(mode)
	};
	function draw(label, g, shader, order, blend) {
		const material = fxMaterial({
			name: "Biome " + label,
			uniforms,
			side: T.DoubleSide,
			transparent: true,
			blending: blend,
			forceSinglePass: true,
			depthWrite: false,
			chunks: ["sat"],
			...shader
		});
		const mesh = new T.Mesh(g, material);
		mesh.name = "Biome · " + label;
		mesh.renderOrder = order;
		mesh.frustumCulled = false;
		group.add(mesh);
	}
	draw("flow", lines, flowShader, 6, T.NormalBlending);
	draw("pollen", dust, pollenShader, 9, cel ? T.NormalBlending : T.AdditiveBlending);
	return (time, wx = 0, wz = 0) => {
		uniforms.seconds.value = time;
		uniforms.phase.value = r.loop ? time / r.duration % 1 : T.MathUtils.clamp(time / r.duration, 0, 1);
		uniforms.drift.value.set(wx, wz);
	};
}
//#endregion
export { biome as t };
