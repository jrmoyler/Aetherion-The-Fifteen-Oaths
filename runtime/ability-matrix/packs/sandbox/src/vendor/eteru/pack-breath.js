/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { c as defineRuntime, s as definePackRuntime } from "./registry.js";
import { t as spirit } from "./spirit.js";
//#region src/packs/breath/index.js
const { sin, cos, abs, PI, exp } = Math, tau = 2 * PI;
const motifs = {
	crest({ ribbon, curl }) {
		ribbon((t) => [
			-3.63 + t * 5.96 - .7 * t ** 5,
			-1.62 + 3.14 * t * t + .48 * sin(t * 6),
			.42 * sin(t * 5)
		], .69);
		for (let i = 0; i < 5; i++) curl(1.46 + i * .31, .33 - .29 * i, .24 * i, 1.51 - .21 * i, .06 + .029 * i);
		for (let i = 0; i < 4; i++) curl(-2.58 + .76 * i, -1.62 + .23 * i, .36, .33 + .087 * i, i * .037);
	},
	fin({ stroke, ribbon }) {
		ribbon((t) => [
			6.57 * t - 3.32,
			2.38 * sin(t * PI) - 1.12 - .72 * t,
			.92 * sin(t * tau)
		], .49);
		for (let i = 0; i < 8; i++) {
			const x = i * .49 - 2.02;
			stroke((t) => [
				x + .93 * t,
				t * (1.93 + .63 * cos(i * .7)) - 1.22,
				.13 * i + .41 * sin(4 * t)
			], .133, i % 2, i * .027);
		}
	},
	river({ ribbon, curl }) {
		for (let i = 0; i < 3; i++) ribbon((t) => [
			t * 7.76 - 3.88,
			.84 * sin(t * 7.17 + i * .43) + .49 * i - .59,
			.68 * cos(t * 7 + i * .54) + i * .45
		], .39, i * .031);
		curl(1.24, -1.19, .86, .61, .18);
	},
	ripple({ stroke, burst }) {
		for (let i = 1; i <= 5; i++) {
			const d = .65 * i;
			stroke((t) => [
				cos(t * tau) * d,
				-1.94 + .083 * sin(17 * t + i) + .1 * i,
				d * .83 * sin(t * tau)
			], .128, i % 2, i * .053, 71);
		}
		burst([
			0,
			-1.82,
			.15
		], 71, 4, .09, 1.9);
	},
	cascade({ stroke, random, curl }) {
		for (let i = -5; i <= 5; i++) {
			const x = i * .39;
			stroke((t) => [
				x + .18 * sin(6 * t + i),
				2.79 - t * (4.42 + .42 * cos(i)),
				.87 * sin(PI * t) + .21 * i
			], i % 3 === 0 ? .34 : .145, i % 2 === 0 ? 0 : 1, abs(i) * .026, 35);
			if (i % 2 === 0) curl(x, -1.66, .47, .45 + random() * .23, .21);
		}
	},
	coil({ ribbon, curl }) {
		ribbon((t) => {
			const a = t * tau * 1.76, d = 2.76 - 2.39 * t;
			return [
				d * cos(a),
				d * .84 * sin(a),
				.78 * sin(5 * t)
			];
		}, .53, 0, 103);
		for (let i = 0; i < 6; i++) curl(2.4 * cos(i), 1.85 * sin(i), .3, .51, .04 * i);
	},
	oar({ line, burst, ribbon }) {
		ribbon((t) => [
			6.82 * t - 3.41,
			1.62 - 3.06 * sin(PI * t),
			1.13 * cos(t * PI)
		], .63);
		for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
			const x = s * (2.08 + i * .18);
			line([
				s * 1.48,
				-1.42,
				.19
			], [
				x,
				1.13 + .14 * i,
				.62
			], .107, i % 2, .068 + .022 * i, .33);
		}
		burst([
			.47,
			-1.22,
			.64
		], 110, 4, .29, 2.2);
	},
	talon({ burst, ribbon }) {
		for (let i = -1; i <= 1; i++) ribbon((t) => [
			-2.65 + 4.41 * t + .72 * i,
			2.21 - 4.42 * t + .73 * sin(t * PI),
			sin(PI * t) + .3 * i
		], .29, .063 * (i + 1), 32);
		burst([
			1.51,
			-1.61,
			.71
		], 56, 0, .49);
	},
	scorch({ stroke, random, ribbon }) {
		ribbon((t) => [
			-3.79 + 7.61 * t,
			1.47 * sin(t * 4.82 - .83),
			.54 * sin(t * 8)
		], .56);
		for (let i = 0; i < 16; i++) {
			const f = (i + .45) / 16, x = -3.79 + 7.61 * f, y = 1.47 * sin(f * 4.82 - .83), d = .43 + random() * .91;
			stroke((t) => [
				x - .56 * t + .23 * sin(6 * t),
				y + t * d + .14 * sin(4 * t),
				.54 * sin(f * 8) + t * .29
			], .092 + random() * .165, i % 2, .39 * f, 19, .35);
		}
	},
	cinder({ stroke, burst, random, jitter }) {
		for (let i = 0; i < 12; i++) {
			const x = jitter() * 3, h = 1.56 + 2.63 * random(), z = .94 * jitter();
			stroke((t) => [
				x * (.58 + .42 * t) + .26 * sin(12 * t + i),
				-2.23 + h * t,
				z + .69 * sin(PI * t)
			], .157, i % 2, .25 * random(), 24, .48);
			burst([
				x,
				h * .61 - 2.18,
				z
			], 12, 0, .22 + .22 * random(), 1.42);
		}
	},
	blaze({ stroke, radial, random, ribbon }) {
		ribbon((t) => [
			2.26 * cos(t * tau),
			1.91 * sin(t * tau),
			.61 * sin(t * tau)
		], .55, 0, 79);
		radial(24, (a, i) => {
			const h = .38 + .82 * random();
			stroke((t) => [
				(2.24 + h * t) * cos(a - .41 * t + .12 * sin(7 * t)),
				(1.87 + h * t) * sin(a - .41 * t) + .18 * t,
				.61 * sin(a) + t * .16
			], .15, i % 2, .014 * i, 24, .25);
		});
	},
	mane({ stroke, flash, random }) {
		for (let i = -8; i <= 8; i++) {
			const d = i * .27, k = .37 + .46 * random();
			stroke((t) => [
				3.27 - 6.64 * t,
				-.19 + d * t + .52 * sin(5 * t + i * .08) + k * t * sin(12 * t + i * .33),
				.17 * i + .47 * sin(4 * t)
			], i % 4 === 0 ? .29 : .141, i % 3 === 0 ? 1 : 0, abs(i) * .018, 51, .24);
		}
		flash([
			2.84,
			.12,
			.19
		], 1.45, .17);
	},
	rush({ line, burst, flash, random, jitter }) {
		for (let i = 0; i < 13; i++) {
			const h = jitter() * 1.36;
			line([
				-3.8,
				h,
				.42 * jitter()
			], [
				3.57,
				h * .19,
				.73 * jitter()
			], i === 0 ? .38 : .056, i % 3, .12 * random(), -.53);
		}
		burst([
			-3.31,
			-.42,
			0
		], 39, 2, .07, 1.73);
		flash([
			3.11,
			-.11,
			0
		], 1.48, .46);
	},
	sparkline({ stroke, burst, flash, random, jitter, ribbon }, shape) {
		const dash = shape === "rail", up = shape === "strike";
		const path = (t) => up ? [
			1.1 * sin(6 * t),
			2.97 - 5.22 * t,
			.72 * sin(t * 4)
		] : dash ? [
			7.52 * t - 3.76,
			1.21 * abs(4 * t % 2 - 1) - .79,
			.74 * cos(4 * t)
		] : [
			7.06 * t - 3.53,
			1.57 * sin(PI * t) - .86,
			.74 * cos(t * tau)
		];
		ribbon(path, .35);
		for (let i = 0; i < 5; i++) {
			let w = 0;
			stroke((t) => {
				const [x, y, z] = path(t), v = (w = .71 * w + jitter() * .25) + (i - 2) * .24;
				return [
					x + (up ? v : .05),
					y + (up ? .07 : v),
					z + .34
				];
			}, i % 2 ? .078 : .041, 1, i * .027, 61, 0, 1.31);
		}
		for (let i = 0; i < 14; i++) {
			const f = (i + .5) / 14, [x, y, z] = path(f), d = (i % 2 ? 1 : -1) * random() * 1.21;
			stroke((t) => [
				x + (up ? d : -.54) * t + jitter() * .058,
				y + (up ? .53 : d) * t + jitter() * .092,
				z + .27
			], .043, 1, .33 * f, 13);
		}
		if (up) {
			flash(path(1), 2.06, .46);
			burst(path(1), 82, 2, .47, 1.9);
		}
	},
	fern({ stroke }) {
		for (const s of [-1, 1]) {
			const v = (t) => [
				s * 2.83 * t,
				3.98 * t - 2.03 + .48 * sin(PI * t),
				.53 * sin(PI * t)
			];
			stroke(v, .148, 0);
			for (let i = 0; i < 13; i++) {
				const [x, y, z] = v(i * .071), k = i % 2 ? 1 : -1, d = .37 + .42 * sin(i * .26);
				stroke((t) => [
					x + s * k * d * t,
					y + .83 * t + .13 * sin(PI * t),
					z + .31 * t
				], .116, i % 2, i * .023, 15);
			}
		}
	},
	petal({ stroke, radial, burst, random }) {
		radial(11, (a, i) => {
			const d = 1.59 + .87 * random();
			stroke((t) => {
				const h = sin(PI * t) * d, k = .41 * sin(2 * PI * t);
				return [
					h * cos(a) - k * sin(a),
					h * sin(a) + k * cos(a),
					sin(PI * t) * cos(a * 3)
				];
			}, .19, i % 2, i * .022, 27);
			burst([
				d * .57 * cos(a),
				d * .57 * sin(a),
				.33
			], 16, 4, .18 + i * .016, 2.18);
		});
	},
	leaf({ line, ribbon }) {
		for (const s of [-1, 1]) ribbon((t) => [
			6.18 * t - 3.09,
			2 * t - 1 + s * 1.26 * sin(PI * t),
			s * .54 * sin(2 * PI * t)
		], .21);
		line([
			-3.19,
			-1.02,
			0
		], [
			3.22,
			1.05,
			0
		], .093, 1, .1);
		for (let i = 0; i < 11; i++) {
			const x = i * .44 - 2.44;
			line([
				x,
				x * .34,
				0
			], [
				x + .48,
				x * .34 + (i % 2 ? 1 : -1) * sin(i * .28) * 1.23,
				.16
			], .061, 1, .024 * i);
		}
	},
	cliff({ line, burst, random, jitter }) {
		for (let i = -6; i <= 6; i++) {
			const x = .49 * i, y = 2.49 - .24 * abs(i) - random() * .79, z = jitter() * .67;
			line([
				x - .38,
				-2.36,
				z
			], [
				x,
				y,
				z
			], .314, 2, .026 * abs(i));
			line([
				x - .53,
				-2.33,
				z + .24
			], [
				x - .16,
				y,
				z + .24
			], .104, 1, .026 * abs(i));
			line([
				x - .16,
				y,
				z
			], [
				x + .31,
				y - .16,
				z - .35
			], .167, 0, .14 + .019 * abs(i));
			if (i % 2 === 0) burst([
				x,
				-1.91,
				z
			], 13, 2, .14);
		}
	},
	silk({ ribbon }) {
		for (let i = 0; i < 2; i++) ribbon((t) => [
			7.22 * t - 3.61,
			1.31 * sin(9 * t + i * 1.36),
			1.2 * cos(9 * t + i * 1.36)
		], .41, .08 * i, 72);
	},
	drift({ stroke, burst, jitter }) {
		for (let i = 0; i < 17; i++) {
			const h = .25 * i - 1.94;
			stroke((t) => [
				3.7 - 7.4 * t,
				h + .63 * sin(7 * t + h * .46) + .34 * t,
				.56 * sin(6 * t + h)
			], i % 5 === 0 ? .26 : .058, i % 2, i * .013, 36, .57);
			if (i % 3 === 0) burst([
				jitter() * 2.2,
				h,
				0
			], 17, 4, .13, 1.51);
		}
	},
	lunar({ stroke, ribbon }) {
		ribbon((t) => [
			2.2 * cos(4.32 * t - 2.22) - .58,
			2.18 * sin(4.32 * t - 2.22),
			.68 * sin(PI * t)
		], .68, 0, 66);
		for (let i = 0; i < 6; i++) {
			const x = -2.12 + .35 * i, y = 1.27 * sin(5 * i);
			stroke((t) => [
				x + cos(4.67 * t - 2.33) * .46,
				y + .47 * sin(4.67 * t - 2.33),
				.28 * i
			], .113, i % 2, .044 * i, 29);
		}
	},
	furrow({ stroke, burst, jitter }) {
		for (let i = -3; i <= 3; i++) {
			const x = .38 * i;
			stroke((t) => [
				x * (.44 + 1.81 * t) + jitter() * .086,
				-2.26 + .066 * sin(t * 4),
				5.41 * t - 2.62
			], .184, i % 2 === 0 ? 0 : 1, abs(i) * .041, 31);
			burst([
				x,
				-2.19,
				1.11
			], 17, 2, .34, 1.55);
		}
	}
};
const lightning = /* @__PURE__ */ new Set([
	"sparkline",
	"strike",
	"rail"
]);
function breath(group, r) {
	return spirit(group, r, (shape, tools) => {
		const key = lightning.has(shape) ? "sparkline" : shape;
		if (!Object.hasOwn(motifs, key)) return false;
		const { stroke, burst } = tools;
		const ribbon = (path, w, lag = 0, n = 59) => {
			stroke(path, w, 0, lag, n);
			for (let j = 0; j < 3; j++) {
				const d = (j - 1) * .86 * w;
				stroke((t) => {
					const [x, y, z] = path(t);
					const b = path(Math.min(t + .01, 1)), a = path(Math.max(t - .01, 0));
					const dx = b[0] - a[0], dy = b[1] - a[1], k = sin(PI * t) * (d + w * .129 * sin(18 * t + j)) / Math.max(1e-4, Math.hypot(dx, dy));
					return [
						x - dy * k,
						y + dx * k,
						z + .07
					];
				}, w * (j === 1 ? .26 : .129), j === 1 ? 2 : 1, lag + .012 * j, n, .04, j === 1 ? 1 : .79);
			}
		};
		const curl = (cx, cy, z, R, lag = 0) => {
			stroke((t) => {
				const a = t * 7.42, d = R * exp(-2.2 * t);
				return [
					cx - d * cos(a),
					cy + d * sin(a),
					z + t * .25
				];
			}, R * .29, 0, lag, 63);
			if (R > .51 && r.lod < 2) stroke((t) => {
				const a = t * 7.42, d = R * exp(-2.2 * t) * (1.13 + .042 * cos(17 * t));
				return [
					cx - d * cos(a),
					cy + d * sin(a),
					z + .11 + t * .25
				];
			}, R * .048, 1, lag + .03, 64);
			for (let i = 0; i < 3; i++) {
				const x = cx + R * (.33 + .18 * i), y = cy + .5 * R;
				stroke((t) => [
					x + R * (t * .52 + .058 * i),
					y + R * (.49 * sin(t * PI) + .26 * i * t),
					z + .34
				], R * .069, 1, lag + .118, 17);
			}
			burst([
				cx,
				cy + .6 * R,
				z
			], 16, 4, lag + .32, 1.3 * R);
		};
		motifs[key]({
			...tools,
			ribbon,
			curl
		}, shape);
		return true;
	}, { water: true });
}
//#endregion
//#region src/packs/breath/runtime.js
var runtime_default = definePackRuntime({
	key: "breath",
	kinds: [defineRuntime({
		kind: "breath",
		render: breath,
		camera: {
			rig: "edge",
			shot: "track"
		}
	})]
});
//#endregion
export { runtime_default as default };
