/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { m as grain, r as fxMaterial } from "./material.js";
import { r as lcg } from "./rng.js";
import { i as instancedPlane } from "./instanced.js";
import { n as pushStripQuad } from "./ribbon.js";
import { n as set3, r as set4, t as scoreBatch } from "./scoreGeometry.js";
import * as T from "three";
//#region src/shared/celestia/paths.js
const { PI: PI$1, cos: cos$1, sin: sin$1, pow, abs: abs$1, max: max$1, min: min$1 } = Math, tau$1 = PI$1 * 2;
const boltSteps = [
	64,
	48,
	32,
	16
];
function appendRibbon(ribbon, points, steps, { width, skin, key, motion, salt, bias }) {
	const first = ribbon.reserve(2 * (steps + 1));
	const { position, along, attrs, modes } = ribbon.data;
	const p0 = points[0], end = points[steps];
	const closed = steps > 3 && abs$1(end[0] - p0[0]) < 1e-5 && abs$1(end[1] - p0[1]) < 1e-5 && abs$1(end[2] - p0[2]) < 1e-5;
	for (let i = 0; i <= steps; i++) {
		const p = points[i], a = points[i === 0 && closed ? steps - 1 : max$1(0, i - 1)], b = points[i === steps && closed ? 1 : min$1(i + 1, steps)];
		const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
		const inv = 1 / max$1(1e-6, Math.hypot(dx, dy, dz));
		const u = i / steps, w = width * (p[3] ?? 1), base = first + 2 * i;
		for (let side = 0; side < 2; side++) {
			const vertex = base + side;
			set3(position, vertex, p[0], p[1], p[2]);
			set3(along, vertex, dx * inv, dy * inv, dz * inv);
			set4(attrs, vertex, u, side ? 1 : -1, w, skin);
			set4(modes, vertex, key, motion, salt, bias);
		}
		if (i < steps) pushStripQuad(ribbon.index, base);
	}
}
function celestialPaths({ lod, quality, random }) {
	const ribbon = scoreBatch({
		position: 3,
		along: 3,
		attrs: 4,
		modes: 4
	}), dust = [];
	let key = 0;
	function path(count, width, skin, motion, fn, { bias = 0, mode = 0 } = {}) {
		const steps = mode === 1 ? count : max$1(3, Math.round(count * quality));
		const points = [];
		for (let i = 0; i <= steps; i++) points.push(fn(i / steps));
		const salt = random();
		appendRibbon(ribbon, points, steps, {
			width,
			skin,
			key,
			motion,
			salt,
			bias
		});
		const samples = min$1(9, Math.ceil(count));
		for (let i = 0; i < samples; i++) {
			const j = Math.round((i + .5) * steps / samples), p = points[j];
			dust.push(p[0], p[1], p[2], key, motion, salt, bias, j / steps);
		}
	}
	function line(a, b, width = .047, skin = 0, motion = 0) {
		path(2, width, skin, motion, (t) => [
			a[0] + (b[0] - a[0]) * t,
			a[1] + (b[1] - a[1]) * t,
			a[2] + (b[2] - a[2]) * t
		], { mode: 1 });
	}
	function oval([x, y, z], [rx, ry, rz], width, { skin = 0, motion = 0, start = 0, angle = tau$1, roll = 0 } = {}) {
		const turns = abs$1(angle), cr = cos$1(roll), sr = sin$1(roll);
		path(max$1(18, (80 + min$1(44, max$1(rx, ry, rz) * 17)) * turns / tau$1), width, skin, motion, (u) => {
			const a = start + angle * u, X = rx * cos$1(a), Y = ry * sin$1(a);
			return [
				x + X * cr - Y * sr,
				y + Y * cr + X * sr,
				z + rz * sin$1(a),
				turns < 6.27 ? .1 + .96 * sin$1(PI$1 * u) : 1
			];
		});
	}
	function poly(sides, radius, height, { rotation = 0, width = .046, motion = 2, z = 0, flat = false, skip = 1, x = 0 } = {}) {
		function corner(i) {
			const angle = tau$1 * i / sides + rotation;
			return [
				x + cos$1(angle) * radius,
				height + (flat ? 0 : sin$1(angle) * radius),
				z + (flat ? sin$1(angle) * radius : 0)
			];
		}
		for (let i = 0; i < sides; i++) line(corner(i), corner(i + skip), width, 0, motion);
	}
	function lance(a, b, width, skin, motion, { bow = 0, depth = 0, bias = 0 } = {}) {
		path(abs$1(bow) + abs$1(depth) > .3 ? 37 : 26, width, skin, motion, (t) => {
			const k = sin$1(t * PI$1);
			return [
				a[0] + (b[0] - a[0]) * t + bow * k,
				a[1] + (b[1] - a[1]) * t,
				a[2] + (b[2] - a[2]) * t + depth * k,
				.014 + pow(max$1(0, k), .63) * (1.43 - .78 * t)
			];
		}, { bias });
	}
	function flare(x, y, z, radius, motion = 0) {
		path(2, radius, 4, motion, (u) => [
			x + radius * (u - .5) * 2,
			y,
			z,
			1
		], { mode: 1 });
	}
	function bolt(a, b, width, motion = 0, scale = .24) {
		const pts = [a];
		pts[64] = b;
		let amp = scale;
		for (let half = 32; half >= 1; half /= 2) {
			for (let j = half; j < 64; j += half * 2) {
				const l = pts[j - half], h = pts[j + half];
				pts[j] = [
					.5 * (l[0] + h[0]) + (random() - .5) * amp,
					.5 * (l[1] + h[1]) + (random() - .5) * amp * .48,
					.5 * (l[2] + h[2]) + (random() - .5) * amp,
					.71 + .54 * random()
				];
			}
			amp *= .648;
		}
		path(boltSteps[lod], width, 0, motion, (t) => pts[Math.round(t * 64)], { mode: 1 });
	}
	return {
		tools: {
			line,
			lance,
			flare,
			poly,
			oval,
			path,
			bolt,
			random
		},
		ribbon,
		dust,
		select(i) {
			key = i;
		}
	};
}
function extensionTools({ line, lance, flare, poly, oval, path, bolt, random }) {
	return {
		line,
		lance: (a, b, width, skin, motion, bow = 0, depth = 0, bias = 0) => lance(a, b, width, skin, motion, {
			bow,
			depth,
			bias
		}),
		flare,
		poly: (sides, radius, height, rotation = 0, width, motion, z, flat, skip, x) => poly(sides, radius, height, {
			rotation,
			width,
			motion,
			z,
			flat,
			skip,
			x
		}),
		oval: (x, y, z, rx, ry, rz, width, skin = 0, motion, start, angle, roll) => oval([
			x,
			y,
			z
		], [
			rx,
			ry,
			rz
		], width, {
			skin,
			motion,
			start,
			angle,
			roll
		}),
		path: (count, width, skin, motion, fn, bias = 0, mode = 0) => path(count, width, skin, motion, fn, {
			bias,
			mode
		}),
		bolt,
		random
	};
}
//#endregion
//#region src/shared/celestia/cues.js
const { PI, cos, sin, abs } = Math, tau = PI * 2;
const both = [-1, 1];
function wings({ flare, lance }, name) {
	const dark = name === "void";
	for (const s of both) {
		const size = dark ? 7 : 13;
		for (let i = 0; i < size; i++) {
			const f = i / (size - 1);
			const a = [
				s * (.14 + .92 * (1 - f)),
				2.42 + .59 * (1 - f),
				.25 * (f - .5)
			];
			const b = [
				s * (1.12 + 2.03 * cos(f * 1.52) + .22 * sin(f * PI)),
				1.09 + 3.99 * (1 - f) + .31 * sin(f * tau),
				-.22 - .69 * sin(f * PI)
			];
			lance(a, b, dark ? .47 : .19, dark ? 2 : 1, 5, {
				bow: s * .51,
				depth: .51,
				bias: f * .088
			});
			if (dark) lance(a, b, .038, 0, 5, {
				bow: s * .51,
				depth: .48,
				bias: f * .088
			});
			else if (i % 2 === 0) lance([
				s * .09,
				2.4,
				.37
			], [
				b[0] * .7,
				b[1] * .77 + .38,
				.54
			], .116, 1, 5, {
				bow: s * .25,
				depth: .23
			});
		}
		lance([
			s * .05,
			2.33,
			0
		], [
			s * 3.13,
			5.08,
			-.24
		], .13, 0, 5, {
			bow: s * .91,
			depth: .42
		});
	}
	flare(0, 2.4, 0, .68);
}
function flock({ lance, random }, name) {
	const free = name === "flock";
	for (let i = 0; i < 23; i++) {
		const a = i / 22 * 2.85 - 1.42;
		const x = free ? (random() - .5) * 6.9 : .33 * sin(a), y = free ? .27 + random() * 3.86 : 1.04;
		const X = free ? x + .56 * sin(i) : 3.36 * sin(a), Y = free ? y + .91 : 1.17 + 3.67 * cos(a);
		lance([
			x,
			y,
			.33 * cos(i)
		], [
			X,
			Y,
			-.37 * cos(i * .68)
		], free ? .107 : .194, 1, free ? 4 : 5, {
			bow: .21 * cos(i * 2),
			depth: .34
		});
	}
}
function altar({ line, oval, poly }) {
	for (const R of [
		1.32,
		2.08,
		2.34
	]) oval([
		0,
		.106,
		0
	], [
		R,
		0,
		R
	], .05, { motion: 1 });
	poly(7, 2.03, .12, {
		rotation: .17,
		width: .047,
		motion: 1,
		flat: true,
		skip: 3
	});
	for (let i = 0; i < 24; i++) {
		const a = tau * i / 24;
		line([
			1.76 * cos(a),
			.12,
			1.76 * sin(a)
		], [
			1.97 * cos(a),
			.12,
			1.97 * sin(a)
		], .04, 5, 1);
	}
}
function basin({ path }, name) {
	const flat = name === "basin";
	for (let i = 0; i < 4; i++) path(106, flat ? .115 : .18, 0, 1, (u) => {
		const a = i * PI / 2 + u * (flat ? 9 : 6.79), R = flat ? .16 + u * 2.36 : .73 + sin(PI * u) * .82;
		return [
			R * cos(a),
			flat ? .11 + .39 * (1 - u) : .1 + 5.33 * u,
			R * sin(a),
			sin(PI * u)
		];
	});
}
function tide({ path }) {
	for (let i = 0; i < 6; i++) path(90, .114 + i * .022, 3, 7, (u) => {
		const a = u * tau, R = 1.84 + i * .29;
		return [
			R * cos(a),
			.16 + .25 * i + .27 * cos(3 * a + i * .48),
			R * sin(a),
			.6 + .43 * sin(8 * a)
		];
	});
}
function lilies({ path }) {
	for (let i = 0; i < 14; i++) {
		const a = tau * i / 14;
		path(26, .29, 1, 1, (u) => {
			const R = 1.96 * sin(u * 1.6);
			return [
				R * cos(a),
				.08 + (1.45 + .56 * (i % 2)) * u * u,
				R * sin(a),
				sin(u * PI)
			];
		});
	}
}
function hands({ lance }, name) {
	const jaws = name === "wolf";
	for (const s of both) for (let i = 0; i < 7; i++) {
		const f = i / 6;
		if (jaws) lance([
			(f - .5) * 4,
			2.5 + s * (1.64 - .6 * abs(f - .5)),
			0
		], [
			(f - .5) * 3.56,
			2.5 + s * (.82 - .7 * (i % 2)),
			0
		], .21, 5, 8, {
			bow: .12 * s,
			depth: .46
		});
		else lance([
			s * (.35 + .3 * f),
			.13,
			-1 + 2 * f
		], [
			s * (1.08 + f),
			1.69 + f * 2.3,
			-1 + 2 * f
		], .161, 5, 8, {
			bow: s * (1.2 - .46 * f),
			depth: .34
		});
	}
}
function fault({ bolt, flare, random }) {
	for (let i = 0; i < 12; i++) {
		const a = tau * i / 12, R = 2.2 + random() * 1.55;
		bolt([
			0,
			.09,
			0
		], [
			R * cos(a),
			.082,
			R * sin(a)
		], .038, 7, .35);
	}
	flare(0, .13, 0, 1.7);
}
function tree({ lance }) {
	for (const s of both) {
		lance([
			0,
			.12,
			0
		], [
			s * .39,
			4.26,
			-.46
		], .13, 0, 4, {
			bow: .27 * s,
			depth: .3
		});
		for (let i = 0; i < 8; i++) {
			const y = .53 + i * .39;
			const x = s * (2.43 - .16 * i);
			lance([
				0,
				y,
				0
			], [
				x,
				y + 1.6,
				cos(i)
			], .076, 0, 4, {
				bow: s * .4,
				depth: -.23
			});
			lance([
				x * .57,
				y + .55,
				cos(i) * .63
			], [
				x * .65,
				y + 1.74,
				cos(i)
			], .17, 1, 4, {
				bow: s * .19,
				depth: .11
			});
		}
	}
}
function shrine({ lance, oval }) {
	for (let i = 0; i < 8; i++) {
		const a = tau * i / 8, R = 2.12, X = R * cos(a), Z = R * sin(a), H = 2.94 + .72 * cos(i * PI);
		lance([
			X,
			.11,
			Z
		], [
			X,
			H,
			Z
		], .2, 5, 1);
		oval([
			X,
			H,
			Z
		], [
			.3,
			0,
			.3
		], .04, { motion: 1 });
	}
}
function steps({ line, oval }) {
	for (let i = 0; i < 8; i++) {
		const x = -2.72 + i * .76, y = .13 + i * .49, z = 1.44 - i * .4;
		oval([
			x,
			y,
			z
		], [
			.67,
			0,
			.43
		], .074, { motion: 4 });
		line([
			x - .57,
			y,
			z
		], [
			x + .57,
			y,
			z
		], .086, 2, 4);
	}
}
function arch({ lance, line, oval }) {
	for (const s of both) {
		line([
			s * 1.83,
			.08,
			-.4
		], [
			s * 1.83,
			3.38,
			-.4
		], .11, 5);
		oval([
			0,
			3.38,
			-.4
		], [
			1.84,
			1.84,
			0
		], .09, { angle: PI });
		lance([
			s * 2.18,
			.15,
			-.6
		], [
			0,
			5.73,
			-.6
		], .14, 1, 0, {
			bow: s * .97,
			depth: .31
		});
	}
}
function nest({ oval, path }, name) {
	const glass = name === "hour";
	for (let i = 0; i < 12; i++) path(44, .069, glass ? 5 : 0, 1, (u) => {
		const a = tau * i / 12 + u * (glass ? 2.88 : .84), R = glass ? .11 + 1.84 * abs(2 * u - 1) : .28 + 1.69 * sin(u * PI);
		return [
			R * cos(a),
			.28 + 4.81 * u,
			R * sin(a)
		];
	});
	for (const h of [.3, 5.1]) oval([
		0,
		h,
		0
	], [
		glass ? 2.12 : .51,
		0,
		glass ? 2.12 : .51
	], .09, { skin: 5 });
}
function crown({ lance, oval }) {
	oval([
		0,
		3.12,
		0
	], [
		1.63,
		0,
		1.63
	], .105, {
		skin: 5,
		motion: 1
	});
	for (let i = 0; i < 15; i++) {
		const a = i * tau / 15;
		lance([
			1.63 * cos(a),
			3.12,
			1.63 * sin(a)
		], [
			2.13 * cos(a),
			4.09 + .59 * cos(a * 5),
			2.13 * sin(a)
		], .21, 5, 1);
	}
}
function spear({ lance, line }) {
	line([
		-1.63,
		.15,
		0
	], [
		1.32,
		4.55,
		-.52
	], .081, 5, 6);
	lance([
		1,
		4.19,
		-.49
	], [
		2.11,
		5.82,
		-.63
	], .267, 5, 6);
	for (const s of both) lance([
		1.27,
		4.49,
		-.5
	], [
		1.27 + s * .78,
		4.49 - s * .51,
		-.5
	], .11, 1, 6);
}
function bow({ lance, line }) {
	for (const s of both) {
		lance([
			1.26,
			2.65,
			0
		], [
			-.65,
			2.65 + s * 2.46,
			0
		], .151, 1, 0, {
			bow: .31,
			depth: .16
		});
		line([
			-.65,
			2.65 + s * 2.46,
			0
		], [
			-2.23,
			2.65,
			.13
		], .033);
	}
	line([
		-2.23,
		2.65,
		.13
	], [
		2.35,
		2.65,
		0
	], .055, 5, 6);
	lance([
		1.39,
		2.65,
		0
	], [
		2.72,
		2.65,
		0
	], .162, 5, 6);
}
function blades({ flare, lance, line }, name) {
	const metal = name === "blades";
	for (let i = 0; i < (metal ? 12 : 8); i++) {
		const a = tau * i / (metal ? 12 : 8), X = cos(a), Y = sin(a);
		const R = metal ? 2.33 : 2.73 - .88 * (i % 2);
		lance([
			X * (metal ? .88 : 0),
			2.67 + Y * (metal ? .88 : 0),
			0
		], [
			X * R,
			2.67 + Y * R,
			0
		], metal ? .128 : .084, metal ? 5 : 0, 2, {
			bow: metal ? .29 : 0,
			depth: metal ? .31 : 0
		});
		if (metal) line([
			X - .21 * Y,
			2.67 + Y + .21 * X,
			0
		], [
			X + .21 * Y,
			2.67 + Y - .21 * X,
			0
		], .041, 5, 2);
	}
	flare(0, 2.67, 0, .84);
}
function sun({ flare, lance, oval, random }, name) {
	const dark = name === "eclipse";
	const R = dark ? 1.54 : 1.21;
	oval([
		0,
		2.61,
		-.31
	], [
		R,
		R,
		0
	], .119, { motion: 2 });
	flare(0, 2.61, -.42, dark ? 1.56 : 2.03, dark ? 9 : 0);
	for (let i = 0; i < 28; i++) {
		const a = tau * i / 28, r = R * (1.19 + .44 * random());
		lance([
			R * cos(a),
			2.61 + R * sin(a),
			-.3
		], [
			r * cos(a + .095),
			2.61 + r * sin(a + .095),
			-.34
		], dark ? .037 : .078, dark ? 3 : 0, 2);
	}
}
function rose({ oval, poly }) {
	for (let i = 0; i < 9; i++) {
		const a = i * tau / 9;
		oval([
			1.17 * cos(a),
			2.56 + 1.17 * sin(a),
			0
		], [
			1.013,
			.44,
			.49
		], .079, {
			motion: 2,
			roll: a
		});
	}
	poly(9, 1.14, 2.56, {
		width: .043,
		skip: 2
	});
}
function moon({ line, oval }, name) {
	const cres = name === "moon";
	oval([
		0,
		2.56,
		.23
	], [
		2.03,
		2.03,
		0
	], cres ? .53 : .317, {
		skin: cres ? 2 : 5,
		motion: cres ? 0 : 2,
		start: cres ? .97 : .76,
		angle: cres ? 4.49 : 3.47
	});
	if (!cres) line([
		-1.93,
		2.4,
		.14
	], [
		2.36,
		.32,
		.11
	], .06, 5, 2);
}
function sphere({ flare, oval }) {
	for (let i = 0; i < 5; i++) {
		const a = i * PI / 5;
		oval([
			0,
			2.58,
			0
		], [
			2.15,
			.82,
			1.09
		], .073, {
			motion: 1,
			roll: a
		});
		flare(2.15 * cos(a), 2.58 + 2.15 * sin(a), 0, .41, 1);
	}
}
function shield({ line, poly }) {
	for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
		const x = .83 * i, y = (j + .5 * abs(i % 2)) * .97;
		if (x * x + y * y > 4.17) continue;
		const z = 1.36 - .19 * (x * x + y * y);
		poly(6, .548, 2.61 + y, {
			width: .031,
			motion: 0,
			z,
			x
		});
		line([
			x - .37,
			2.61 + y,
			z
		], [
			x + .37,
			2.61 + y,
			z
		], .44, 2);
	}
}
function harp({ lance, line }) {
	for (const s of both) lance([
		0,
		.52,
		0
	], [
		s * 1.47,
		4.95,
		0
	], .16, 5, 0, {
		bow: s * 1.01,
		depth: .26
	});
	for (let i = -6; i <= 6; i++) {
		const x = i * .224;
		line([
			x,
			.67 + abs(x) * .73,
			.12
		], [
			x,
			4.34 + .3 * cos(x * 3.71),
			.12
		], .021, 0);
	}
	line([
		-1.77,
		4.33,
		0
	], [
		1.77,
		4.33,
		0
	], .086, 5);
}
function books({ line }) {
	for (let i = 0; i < 11; i++) {
		const a = i * tau / 11, x = 1.96 * cos(a), z = 1.96 * sin(a), y = 2.47 + .96 * sin(a * 2);
		line([
			x - .32,
			y,
			z
		], [
			x + .32,
			y,
			z
		], .49, 2, 1);
		for (let j = -2; j <= 2; j++) line([
			x - .19,
			y + .132 * j,
			z + .031
		], [
			x + .19,
			y + .132 * j,
			z + .031
		], .018, 0, 1);
	}
}
function chains({ oval }) {
	for (const s of both) for (let i = -7; i <= 7; i++) oval([
		i * .419,
		2.51 + s * i * .291,
		.17 * sin(i)
	], [
		.31,
		i % 2 ? .129 : .058,
		.12
	], .039, {
		skin: 5,
		motion: 2,
		roll: s * .62
	});
}
function smite({ flare, lance }) {
	for (let i = -5; i <= 5; i++) {
		const x = .129 * i;
		lance([
			x,
			6.41,
			0
		], [
			x * .41,
			.035,
			0
		], i === 0 ? .292 : .072, i % 2 ? 3 : 0, 3, {
			bow: .04 * i,
			depth: .13 * sin(i)
		});
	}
	flare(0, .26, 0, 1.71);
}
function storm({ bolt }) {
	for (let i = 0; i < 9; i++) {
		const a = i * tau / 9;
		bolt([
			.62 * cos(a),
			5.62,
			.62 * sin(a)
		], [
			2.81 * cos(a),
			.12,
			2.81 * sin(a)
		], .04, 3, .89);
	}
}
function rip({ bolt }) {
	for (const s of both) {
		bolt([
			-.79,
			.18,
			0
		], [
			.73,
			5.36,
			0
		], .093, 0, .67);
		for (let i = 0; i < 5; i++) bolt([
			0,
			2.66,
			.08
		], [
			s * (.48 + i * .34),
			.6 + i * .91,
			-.14
		], .032, 7, .51);
	}
}
function comet({ flare, lance }) {
	for (let i = -5; i <= 5; i++) lance([
		-3.37,
		5.99,
		i * .21
	], [
		.64,
		.51,
		0
	], i === 0 ? .26 : .103, i % 2 ? 0 : 3, 3, {
		bow: -.74 + .08 * i,
		depth: .37
	});
	flare(.57, .48, 0, 1.4, 3);
}
function cross({ lance }) {
	for (const s of both) lance([
		-s * 2.48,
		.46,
		-.25
	], [
		s * 2.48,
		4.95,
		.35
	], .146, 0, 6);
}
function arrow({ lance, random }, name) {
	const shots = name === "arrow", vapour = name === "veil";
	for (let i = 0; i < (vapour ? 37 : 24); i++) {
		const x = vapour ? (i - 18) * .126 : (random() - .5) * 5.89, y = .11 + random() * .91, z = random() * 2.49 - .74;
		lance([
			x - (shots ? 1.31 + random() : random() * .42),
			y + (shots ? 1.86 : vapour ? 4.12 : .29),
			z
		], [
			x,
			y,
			z
		], shots ? .06 : vapour ? .119 : .04, vapour ? 3 : 0, name === "embers" ? 4 : 3, {
			bow: vapour ? .19 : 0,
			depth: .16,
			bias: random() * .11
		});
	}
}
const cues = {
	wings,
	void: wings,
	flock,
	feathers: flock,
	altar,
	basin,
	spiral: basin,
	tide,
	lilies,
	hands,
	wolf: hands,
	fault,
	tree,
	shrine,
	steps,
	arch,
	nest,
	hour: nest,
	crown,
	spear,
	bow,
	blades,
	star: blades,
	sun,
	eclipse: sun,
	rose,
	moon,
	sickle: moon,
	sphere,
	shield,
	harp,
	books,
	chains,
	smite,
	storm,
	rip,
	comet,
	cross,
	arrow,
	embers: arrow,
	veil: arrow
};
//#endregion
//#region src/shared/celestia/shaders.js
const common = `
    uniform vec3 ink,mid,tip;
    uniform vec2 drift;
    uniform float clock,phase,theme,style,turbo,sustain,load;
    const float tau=6.28318530718;
    mat2 roll(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
    ${grain}
    float ageAt(float k,float bias){
      if(sustain>.5)return .45+.17*sin(phase*tau-k*1.52-bias*8.);
      float offset=k==0.?0.:k==1.?.088:k==2.?.29:.505;
      float length0=k==0.?.61:k==1.?.74:k==2.?.62:.495;
      return sat((phase-offset-bias)/(length0-bias));
    }
    float envelope(float age){return smoothstep(.0,.148,age)*(1.-smoothstep(.62,.999,age));}
    vec3 warp(vec3 p,float motion,float age,float k,float rnd,float u){
      float a=smoothstep(.0,.51,age),f=k*.91+clock;
      float exit0=smoothstep(.58,1.,age);
      if(motion==1.)p.xz=roll(f*.63)*p.xz;
      if(motion==2.)p.xy=vec2(0.,2.61)+roll((a-.83)*.69+.38*f*mix(1.,-1.,mod(k,2.)))*(p.xy-vec2(0.,2.61));
      if(motion==3.)p.y+=1.77*(1.-a)-exit0*1.37+.11*sin(f*3.1+rnd*7.);
      if(motion==4.)p.y+=.39*sin(f*1.75+rnd*.42)+exit0*1.12-.46*(1.-a);
      if(motion==5.){
        float sweep=sin(4.44*clock+.35*p.y)*.48-.57*(1.-a);
        p.xy=vec2(0.,2.43)+roll(sweep*.42*sign(p.x))*(p.xy-vec2(0.,2.43));
        p.z+=sweep*abs(p.x)*1.18;
        p.x*=.36+.64*a;
      }
      if(motion==6.)p+=vec3(.8,.21,1.3)*(a-.83+exit0*.94);
      if(motion==7.)p.xz*=.26+.65*a+.39*exit0;
      if(motion==8.)p.xz*=1.51-.54*a-.86*exit0;
      p.xz+=drift*.019*max(0.,p.y)*(.24+.54*u);
      p.xz+=.022*turbo*vec2(sin(f*2.7+p.y*3.),cos(f*2.1-p.x*2.1));
      if(theme==2.){
        if(motion==10.){
          p.y=max(.064,p.y)*(.18+.82*a);
          p.xz+=u*vec2(sin(p.y*3.1-clock*4.6+rnd*7.),cos(p.y*2.7-clock*3.1+rnd*5.))*.17;
        }else if(motion==11.){
          p.xz*=.61+.56*a;
          p.y=.068;
        }else if(motion==12.){
          p.y=max(.1,p.y-4.9*(1.-a)+.43*exit0);
        }else if(motion==13.){
          p.y=2.6+(p.y-2.6)*(1.-.75*a+.64*exit0);
          p.xz*=1.1-.78*a+1.15*exit0;
        }else p.y+=(.18*sin(clock*2.+p.y*1.7)+exit0*.55)*u;
      }
      return p;
    }
  `;
function ribbon(detail) {
	return {
		vertex: common + `
    attribute vec3 along;
    attribute vec4 attrs,modes;
    varying vec4 uvw,info;
    void main(){
      float u=attrs.x,w=attrs.y,k=modes.x,m=modes.y,rnd=modes.z;
      float age=ageAt(k,modes.w);
      float a=envelope(age);
      vec3 p=warp(position,m,age,k,rnd,u);
      vec3 q=warp(position+along*.024,m,age,k,rnd,u);
      vec4 mv=modelViewMatrix*vec4(p,1.);
      vec2 axis=(modelViewMatrix*vec4(q-p,0.)).xy;
      vec2 normal=normalize(vec2(-axis.y,axis.x)+vec2(.0000001));
      float size=attrs.z*length(modelViewMatrix[0].xyz);
      if(attrs.w!=4.)size*=style==3.?1.54:style==2.?1.29:style==1.?.78:1.;
      size*=.4+.6*a;
      if(attrs.w==4.){
        // Camera-facing flare remains circular at every orbit angle.
        vec3 center=position-vec3((2.*u-1.)*attrs.z,0.,0.);
        mv=modelViewMatrix*vec4(warp(center,m,age,k,rnd,.5),1.);
        mv.xy+=vec2(2.*u-1.,w)*size;
      }else mv.xy+=normal*size*w;
      gl_Position=projectionMatrix*mv;
      uvw=vec4(u,w,rnd,attrs.w);
      info=vec4(age,k,m,a);
    }`,
		fragment: common + `
    varying vec4 uvw,info;
    void main(){
      float u=uvw.x,w=uvw.y,rnd=uvw.z,skin=uvw.w;
      float age=info.x,k=info.y,m=info.z,a=info.w;
      float g=abs(w);
      float aa=clamp(.47*fwidth(w),.012,.29);
      float fade=1.-smoothstep(.83-aa,1.,g);
      if(sustain<.5&&skin!=4.)a*=1.-smoothstep(age*4.8-.21,age*4.8+.02,u);
      if(a<.006)discard;
      float pulse=sin(6.283*(u*1.44-age*2.3-rnd*.61));
      float speck=grain(vec2(u*19.+rnd*17.-clock*1.53,w*3.8));
      float braid=sin(64.*w+u*41.-clock*6.86);
      ${detail ? `
      vec2 thread=vec2(u*15.-clock*2.83+rnd*7.,w*4.+speck*1.21);
      float grain2=grain(thread*vec2(2.15,3.8));
      float silk=grain(vec2(thread.x*.48,thread.y*4.3+grain2*1.26));
      float fineLine=1.-smoothstep(.008,.025+aa,abs(w-.46+.22*(speck-.5)+.055*grain2));
      float ripple=exp(-abs(silk-.56)*27.)*(1.-smoothstep(.065,.19,aa));
      ` : "float fineLine=.0,ripple=.0,grain2=speck;"}
      float glow=.34+.31*(1.-g)+.23*pulse;
      float hot=exp(-g*8.)*(1.+.42*pulse);
      vec3 color=mix(ink,mid,sat(glow));
      float opacity=1.;
      if(skin<.5){
        float streak=pow(max(0.,1.-g),1.23);
        color=mid*(.23+streak*1.24)+tip*(hot*2.29+.48*fineLine+.34*ripple);
        color+=tip*.58*pow(max(0.,pulse),7.)*grain2;
        opacity=fade*(.22+.78*streak)*(.68+.32*speck);
      }else if(skin<1.5){
        float rib=abs(fract(u*28.-g*2.8+.25+.12*speck)-.5);
        float hairs=sin((u*38.-g*4.71)*tau)*(1.-smoothstep(.12,.59,fwidth(u)*38.));
        float barbs=smoothstep(.22,.62,grain2)*smoothstep(.45,.87,g);
        float taper=1.-smoothstep(.53,1.,g)*(.5+.5*step(.23,rib));
        color=mix(ink,mid,sat(.42+.24*sign(w)+.36*speck+.12*hairs));
        color+=tip*(hot*1.41+(.36+.2*pulse)*smoothstep(.32,.44,rib));
        opacity=taper*fade*(.77+.23*speck)*(1.-.37*barbs);
      }else if(skin<2.5){
        float rim=smoothstep(.65,.97,g);
        float glint=pow(max(.0,pulse),12.);
        float caustic=exp(-abs(w+.48*cos(4.2*u+clock*.83+rnd*3.))*17.);
        opacity=(.19+.57*rim+.16*speck+.18*caustic)*(1.-smoothstep(.93-aa*.51,1.,g));
        color=mix(ink,mid,.13+.47*speck)+tip*(.58*rim+.18*glint+.32*caustic+.15*ripple);
      }else if(skin<3.5){
        float edge=pow(max(.0,1.-g),1.65);
        color=mid*(.83+.47*speck)+tip*hot*.44;
        opacity=edge*(.29+.48*speck+.11*braid);
      }else if(skin<4.5){
        vec2 st=vec2(u*2.-1.,w);
        float dist=length(st);
        if(abs(m-9.)<.5){
          float halo=.89+.044*(speck-.5);
          float rim=exp(-abs(dist-halo)*29.);
          color=ink*.07+mid*rim*.69+tip*rim*rim;
          opacity=1.-smoothstep(.88,1.,dist);
        }else{
          float beam=exp(-39.*min(abs(st.x),abs(st.y)))*(1.-smoothstep(.08,.98,dist));
          color=mid*1.43+tip*(1.93*beam+2.67*exp(-dist*16.));
          float impact=exp(-abs(age-(m==3.?.47:.21))*21.)*(1.-sustain);
          float echo=exp(-abs(dist-.51-.092*speck)*43.)*impact;
          color+=tip*(.33*impact+.51*echo);
          opacity=pow(max(.0,1.-dist),3.12)+beam*.49+echo*.56;
        }
      }else if(skin>5.5){
        float plasma=grain(vec2(w*2.3+1.42*speck,u*5.-clock*1.73+rnd*12.));
        float line=exp(-19.*abs(g-.63+.34*(plasma-.5)));
        color=ink*.15+mid*(.28*speck+1.1*line)+tip*line*line*.72;
        opacity=fade*smoothstep(.04,.44,plasma+.15-g*.22);
        if(skin>6.5){
          color=ink*.19+mid*(plasma*.41+line*.35);
          opacity*=.41;
        }
      }else{
        float spec=pow(max(.0,cos(14.*u+clock*1.8+w*2.31)),12.);
        color=mix(ink,mid,sat(.22+.39*speck+.38*step(.0,w)));
        color+=tip*(hot*.87+spec*.68+.41*step(.79,g));
        opacity=fade;
      }
      if(theme==2.)color=mix(color,ink*.11,.52*smoothstep(.21,.82,g));
      if(skin>5.5)color+=mid*(ripple*.34+fineLine*.36)*fade;
      if(skin<3.5&&sustain<.5){
        float head=exp(-abs(u-(age*4.8-.17))*31.);
        color+=tip*head*fade*.87;
      }
      if(theme==1.)color+=tip*.15*step(.65,g)*step(.89,speck);
      if(style==0.)color+=mid*.27*speck;
      if(style==1.){
        color=mix(color,vec3(dot(color,vec3(.22,.62,.16))),.24)*.74;
        opacity*=.76+.34*speck;
      }
      if(style==2.)color+=.42*tip*pow(.5+.5*braid,6.);
      if(style==3.){
        color=g>.76?ink*.47:floor(color*3.5+.25)/3.5;
        opacity=floor(opacity*4.8+.4)/4.;
      }
      float fadeK=k==1.?1.:k==3.?.86:.8;
      gl_FragColor=vec4(max(vec3(.0),color),sat(opacity*a*fadeK));
    }`
	};
}
const etchedRibbon = ribbon(true);
const plainRibbon = ribbon(false);
const residue = {
	vertex: common + `
    attribute vec4 seed4,origin4,anchor4;
    varying vec4 point;
    void main(){
      float age=ageAt(origin4.w,anchor4.z);
      float f=fract(clock*(.28+seed4.x*.4)+seed4.y);
      float dir=seed4.z*tau;
      vec3 velocity=vec3(cos(dir),seed4.x*2.33+.18,sin(dir));
      velocity.xz+=drift*.16;
      vec3 p=warp(origin4.xyz,anchor4.x,age,origin4.w,anchor4.y,anchor4.w)+velocity*f*seed4.w;
      p.y-=(theme==2.?.3:2.1)*f*f*seed4.w;
      p.xz+=.16*vec2(cos(clock+5.*p.y),sin(p.x+clock))*turbo*f;
      float size=(.006+.026*seed4.w*seed4.w)*(.53+.81*sin(3.14*f));
      if(style==3.)size*=1.52;
      vec4 mv=modelViewMatrix*vec4(p,1.);
      vec2 heading=(modelViewMatrix*vec4(velocity-vec3(.0,3.8*f,0.),0.)).xy;
      vec2 along=normalize(heading+vec2(.00001));
      mv.xy+=(position.x*vec2(along.y,-along.x)+position.y*along*(.92+2.41*seed4.w))*size*length(modelViewMatrix[0].xyz);
      gl_Position=projectionMatrix*mv;
      point=vec4(position.xy,seed4.x,envelope(age)*sin(3.14159265*f));
    }`,
	fragment: common + `
    varying vec4 point;
    void main(){
      float g=length(point.xy);
      float a=style==3.?step(abs(point.x)+abs(point.y),.72):(.29*exp(-2.6*g*g)+.86*exp(-8.*g*g))*(1.-smoothstep(.72,1.,g));
      gl_FragColor=vec4(mix(mid,tip,point.z)*(style==0.?3.:1.45),a*point.w);
    }`
};
//#endregion
//#region src/shared/celestia.js
const { min, max } = Math;
function paint(score, paths, extension) {
	let extras;
	score.forEach((name, key) => {
		paths.select(key);
		if (typeof name === "string" && Object.hasOwn(cues, name)) {
			cues[name](paths.tools, name);
			return;
		}
		extras ??= extensionTools(paths.tools);
		if (!extension || !extension(name, {
			...extras,
			key
		})) throw Error("Unknown celestial cue " + name);
	});
}
function anchors(dust, random, budget) {
	const seeds = new Float32Array(budget * 4), origins = new Float32Array(budget * 4), links = new Float32Array(budget * 4);
	for (let i = 0; i < budget; i++) {
		const j = Math.floor(random() * dust.length / 8) * 8;
		for (let k = 0; k < 4; k++) {
			seeds[4 * i + k] = random();
			origins[4 * i + k] = dust[j + k];
			links[4 * i + k] = dust[j + k + 4];
		}
	}
	return instancedPlane({
		count: budget,
		attributes: {
			seed4: [seeds, 4],
			origin4: [origins, 4],
			anchor4: [links, 4]
		}
	});
}
function batch(group, uniforms, geometry, shaders, order, add = false) {
	const material = fxMaterial({
		uniforms,
		side: T.DoubleSide,
		transparent: true,
		depthWrite: false,
		forceSinglePass: true,
		blending: add ? T.AdditiveBlending : T.NormalBlending,
		chunks: ["sat", "hash21_i"],
		...shaders
	});
	const part = new T.Mesh(geometry, material);
	part.frustumCulled = false;
	part.renderOrder = order;
	group.add(part);
}
function celestia(group, r, extension, { fallback, school = 0 } = {}) {
	const score = r.score || fallback()[r.variant || 0].score;
	const style = {
		cinematic: 0,
		natural: 1,
		stylized: 2,
		toon: 3
	}[r.style] ?? 0;
	const lod = max(0, min(3, r.lod || 0)), quality = [
		1,
		.77,
		.53,
		.32
	][lod] * (style === 3 ? .8 : 1);
	const detail = lod < 2 && style < 2;
	const random = lcg(r.seed || r.id || 3101);
	const d = r.density ?? 1, v = (x) => ({ value: x });
	const [ink, mid, tip] = r.colors.map((col) => v(new T.Color(col)));
	const uniforms = {
		ink,
		mid,
		tip,
		clock: v(0),
		phase: v(0),
		drift: v(new T.Vector2()),
		theme: v(school),
		style: v(style),
		turbo: v(r.turbulence ?? 1),
		sustain: v(r.loop ? 1 : 0),
		load: v(min(1.3, d))
	};
	const paths = celestialPaths({
		lod,
		quality,
		random
	});
	paint(score, paths, extension);
	batch(group, uniforms, paths.ribbon.finish(), detail ? etchedRibbon : plainRibbon, 7);
	const budget = Math.floor((style === 0 ? 1024 : style === 3 ? 346 : 612) * max(.12, d) * quality);
	batch(group, uniforms, anchors(paths.dust, random, budget), residue, 9, style !== 3);
	return (time, wx = 0, wz = 0) => {
		const u = time / max(.02, r.duration);
		uniforms.phase.value = r.loop ? u % 1 : min(1, u);
		uniforms.clock.value = time * (style === 1 ? .79 : 1);
		uniforms.drift.value.set(wx, wz);
	};
}
//#endregion
export { celestia as t };
