/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { c as defineRuntime, s as definePackRuntime } from "./registry.js";
import { t as celestia } from "./celestia.js";
//#region src/packs/grimoire/index.js
const { PI, sin, cos, sqrt } = Math, t = 2 * PI, sgn = [-1, 1];
const motifs = {
	hive({ line, path }) {
		const hex = (x, y, z, rad, motion) => {
			const pt = (i) => [
				x + rad * cos(t * i / 6),
				y + rad * sin(t * i / 6),
				z
			];
			for (let j = 0; j < 6; j++) line(pt(j), pt(j + 1), .039, 0, motion);
			path(8, rad * .866, 2, motion, (u) => [
				x + rad * (u * 2 - 1),
				y,
				z - .02,
				Math.min(1, 4 * u, 4 - 4 * u)
			], 0, 1);
		};
		for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
			if (Math.abs(i + j) > 2) continue;
			const x = i * .89, y = (j + i * .5) * 1.03;
			hex(x, 2.61 + y, .4 - .118 * (x * x + y * y), .565, 7);
		}
	},
	lens({ line, lance, flare, oval }) {
		for (const s of sgn) {
			oval(0, 2.61, 1.05 * s, 1.38, 1.38, 0, .048, 0, 1);
			oval(0, 2.61, .91 * s, 1.32, 1.32, 0, .102, 2, 1);
			for (let i = 0; i < 12; i++) {
				const a = t * i / 12, x = cos(a), y = sin(a);
				line([
					x * 1.52,
					2.61 + y * 1.52,
					s * 1.05
				], [
					x * 1.29,
					2.61 + y * 1.29,
					s * 1.05
				], .031, 0, 1);
				lance([
					x * 1.23,
					2.61 + y * 1.23,
					s * 1.05
				], [
					0,
					2.61,
					0
				], .022, 0, 1);
			}
		}
		flare(0, 2.61, 0, 1.19);
	},
	wand({ lance, flare, oval }) {
		for (const s of sgn) {
			lance([
				-.92,
				.28,
				0
			], [
				.64,
				4.36,
				0
			], .073, 5, 4, s * .07);
			lance([
				.51,
				4.02,
				0
			], [
				.96,
				5.15,
				0
			], .11, 5, 4, s * .46);
			lance([
				.74,
				4.23,
				0
			], [
				.89,
				4.94,
				0
			], .13, 2, 4, s * .09);
		}
		flare(.81, 4.53, 0, .98, 4);
		for (let i = 0; i < 3; i++) oval(.8, 4.51, 0, .84 - .1 * i, .46, .39, .031, 0, 4, .2, 5.87, i * 1.05);
	},
	gild({ lance, flare, random }) {
		for (let i = 0; i < 75; i++) {
			const a = random() * t, y = random() * 4.43 + .28, radius = .18 + random() * 1.75;
			const x = cos(a) * radius + .44 * sin(1.71 * y), z = sin(a) * radius;
			lance([
				x,
				y,
				z
			], [
				x + random() * .42,
				y + .14 + random() * .61,
				z + .26
			], .019 + random() * .071, 5, 4, .1, .07, (y - .2) * .027);
			if (i % 6 === 1) flare(x, y, z, .19 + random() * .32, 4);
		}
	},
	crystal({ line, flare, random }) {
		for (let j = 0; j < 9; j++) {
			const a = t * j / 9, x = cos(a), z = sin(a), h = .89 + random() * 1.72 + (z < -.72 ? 1.32 : 0);
			const foot = [
				x * 1.5,
				.05,
				z * 1.41
			], peak = [
				x * 2.39,
				h + 1.23,
				z * 2.11
			];
			for (let i = 0; i < 4; i++) {
				const v = i * PI / 2, k = [
					x * 2 + .32 * cos(v),
					h,
					z * 1.79 + .31 * sin(v)
				];
				line(foot, k, .117, 2, 7);
				line(k, peak, .12, 2, 7);
				line(k, peak, .024, 0, 7);
			}
			flare(...peak, .46, 7);
		}
	},
	quilt({ line, path }) {
		for (let j = 0; j < 10; j++) {
			const a = t * j / 10;
			for (const s of sgn) path(31, .043, 0, 1, (u) => {
				const h = 4.33 * u, r = 1.54 + .34 * cos(t * u * 2), b = a + s * PI * u;
				return [
					r * cos(b),
					.47 + h,
					r * sin(b),
					.18 + .82 * sin(PI * u)
				];
			});
			const x = 1.75 * cos(a), z = 1.75 * sin(a);
			for (const s of sgn) line([
				x,
				2.95,
				z
			], [
				x + s * .2,
				2.45,
				z
			], .05, 5, 1);
			line([
				x - .14,
				2.62,
				z
			], [
				x + .14,
				2.62,
				z
			], .029, 0, 1);
		}
	},
	knot({ path }) {
		for (let i = 0; i < 3; i++) path(152, i === 0 ? .139 : .027, i === 0 ? 2 : 0, 2, (u) => {
			const a = t * u, b = 2 * a, rad = 1.5 + .66 * cos(a * 3) + .118 * i;
			return [
				rad * cos(b),
				2.61 + rad * sin(b),
				.79 * sin(a * 3)
			];
		});
	},
	erode({ line, lance, random }) {
		for (let i = 0; i < 42; i++) {
			const a = random() * t, x = cos(a) * (.1 + random() * 2.49), y = 2.6 + sin(a) * (1 + random() * 1.5), z = random() * 2 - 1;
			const size = .09 + random() * .21;
			const p = [
				x,
				y,
				z
			], q = [
				x + size,
				y - .12,
				z + .14
			], v = [
				x - .12,
				y + size * 1.91,
				z - .12
			];
			lance(p, v, size * .72, 2, 8);
			line(q, v, .027, 0, 8);
			line(p, q, .021, 0, 8);
		}
	},
	well({ flare, oval, path }) {
		flare(0, 2.61, 0, 1.45, 9);
		for (let i = 0; i < 13; i++) path(57, i % 3 === 0 ? .145 : .038, i % 3 === 0 ? 3 : 0, 2, (u) => {
			const a = t * i / 13 + u * 3.4, rad = 1.23 + 1.49 * u * u;
			return [
				cos(a) * rad,
				2.61 + sin(a) * rad,
				-.66 * u,
				.07 + sin(PI * u)
			];
		});
		for (let j = 0; j < 4; j++) oval(0, 2.61, 0, 2.77 - j * .15, .35 + j * .055, 1.2, .04, 0, 0, .18, 5.87, -.33);
	},
	ray({ lance, flare, path }) {
		for (let j = 0; j < 6; j++) {
			const a = t * j / 6;
			path(58, j === 0 ? .33 : .039, j === 0 ? 3 : 0, 6, (u) => {
				const v = a + u * 11, rad = j === 0 ? 0 : .19;
				return [
					6.8 * u - 3.4,
					3.8 - 2.27 * u + rad * cos(v),
					4 * u - 2 + rad * sin(v),
					.02 + sqrt(sin(PI * u))
				];
			});
		}
		lance([
			-3.4,
			3.8,
			-2
		], [
			3.4,
			1.53,
			2
		], .109, 0, 6);
		flare(3.2, 1.6, 1.9, 1.58, 6);
	},
	mirror({ lance, oval }) {
		for (let i = 0; i < 5; i++) {
			const a = t * i / 5;
			for (const rad of [.67, .76]) oval(2 * cos(a), 2.59, 2 * sin(a), rad, 1.34 + .42 * rad, 0, .052, 0, 1);
			lance([
				2 * cos(a),
				.89,
				2 * sin(a)
			], [
				2 * cos(a),
				4.31,
				2 * sin(a)
			], .61, 2, 1);
		}
	},
	dart({ lance, flare }) {
		for (let i = -2; i <= 2; i++) {
			const x = i * 1.33;
			lance([
				x,
				3.62,
				-2.36
			], [
				x * .75,
				1.66,
				2.46
			], .091, 0, 6, x * .14, 0, .027 * (i + 2));
			lance([
				x * .83,
				1.98,
				1.69
			], [
				x * .74,
				1.58,
				2.67
			], .161, 5, 6);
			flare(x * .75, 1.66, 2.46, .68, 6);
		}
	},
	tower({ line, lance, flare, oval }) {
		for (let i = 0; i < 8; i++) {
			const a = t * i / 8, x = cos(a), z = sin(a);
			line([
				x * 1.32,
				.1,
				z * 1.32
			], [
				x,
				4.16,
				z
			], .093, 5, 1);
			line([
				x,
				4.16,
				z
			], [
				0,
				5.69,
				0
			], .047, 0, 1);
			for (const s of sgn) lance([
				x * 1.19,
				2.17,
				z * 1.19
			], [
				x,
				4.16,
				z
			], .032, 0, 1, .26 * s);
		}
		for (const y of [
			.36,
			.48,
			3.91,
			4.16
		]) oval(0, y, 0, 1.48, 0, 1.48, .058, 0, 1);
		flare(0, 5.69, 0, .76);
	},
	blossom({ flare, path }) {
		for (let j = 0; j < 3; j++) for (let i = 0; i < 9; i++) {
			const a = t * i / 9 + j * .35, x = cos(a), z = sin(a), r = 2.89 - j * .7;
			path(26, .45 - j * .063, 2, 7, (u) => {
				const l = u * r;
				return [
					x * l,
					1.25 + .72 * j * u + .89 * sin(u * PI * .92) + u * u * .62 * j,
					z * l,
					.015 + sin(PI * u)
				];
			}, .037 * j);
		}
		flare(0, 2.29, 0, 1.89);
	},
	moths({ lance, flare, random }) {
		for (let j = 0; j < 17; j++) {
			const a = j * 2.399, x = cos(a) * (1.55 + random()), z = sin(a) * 1.76, y = .51 + random() * 3.89;
			for (const s of sgn) {
				lance([
					x,
					y,
					z
				], [
					x + s * .29,
					y + .32,
					z + .1
				], .106, 1, 5, s * .06);
				lance([
					x,
					y,
					z
				], [
					x + s * .21,
					y - .18,
					z - .06
				], .059, 2, 5);
			}
			flare(x, y, z, .18, 5);
		}
	},
	blocks({ line, random }) {
		for (let j = 0; j < 13; j++) {
			const a = j * 2.399, x = cos(a) * 1.91, y = .5 + j * .29, z = sin(a) * 1.72, h = .16 + random() * .32;
			for (const s of sgn) for (const w of sgn) {
				const p = [
					x + h * s,
					y + h * w,
					z - h
				], q = [
					p[0],
					p[1],
					z + h
				];
				line(p, q, .064, 5, 1);
				line(p, [
					x - h * s,
					p[1],
					p[2]
				], .036, 0, 1);
				line(q, [
					p[0],
					y - h * w,
					q[2]
				], .052, 0, 1);
			}
			line([
				x,
				y - h,
				z
			], [
				x,
				y + h,
				z
			], h, 2, 1);
		}
	},
	flareline({ lance, flare, random }) {
		flare(0, 2.61, 0, 2.37);
		for (const s of sgn) {
			lance([
				0,
				2.61,
				0
			], [
				s * 4.38,
				2.61,
				0
			], .071, 0, 7);
			for (let i = 0; i < 6; i++) flare(s * (1.59 + i * .42), 2.61, 0, .09 + random() * .28, 7);
		}
	},
	chimes({ line, flare, oval }) {
		for (let j = 0; j < 14; j++) {
			const a = j * t / 14, x = 2.22 * cos(a), z = 1.54 * sin(a), y = 2.42 + 1.24 * cos(3 * a);
			line([
				x,
				y,
				z
			], [
				x,
				4.69,
				z
			], .027, 0, 1);
			line([
				x,
				y + .56,
				z
			], [
				x,
				y,
				z
			], .079, 5, 1);
			oval(x, y, z, .19, 0, .19, .051, 0, 1);
			flare(x, y - .2, z, .49, 1);
		}
		oval(0, 4.69, 0, 2.22, 0, 1.54, .064, 0, 1);
	}
};
function draw(name, tools) {
	if (!Object.hasOwn(motifs, name)) return false;
	motifs[name](tools);
	return true;
}
function grimoire(group, r) {
	return celestia(group, r, draw, { school: 1 });
}
//#endregion
//#region src/packs/grimoire/runtime.js
var runtime_default = definePackRuntime({
	key: "grimoire",
	kinds: [defineRuntime({
		kind: "grimoire",
		render: grimoire,
		camera: { rig: "seal" }
	})]
});
//#endregion
export { runtime_default as default };
