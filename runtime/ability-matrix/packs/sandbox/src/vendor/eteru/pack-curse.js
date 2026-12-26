/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { c as defineRuntime, s as definePackRuntime } from "./registry.js";
import { t as spirit } from "./spirit.js";
//#region src/packs/curse/index.js
function curse(group, r) {
	const { sin, cos, PI, abs } = Math, T = 2 * PI;
	return spirit(group, r, (shape, { stroke, line, ellipse, radial, polygon, burst, flash, random, jitter }) => {
		switch (shape) {
			case "sink":
			case "repel": {
				const inbound = shape === "sink";
				radial(19, (a, i) => {
					const z = 1.37 * jitter(), R = 2.1 + random() * 1.7;
					stroke((t) => {
						const k = inbound ? 1 - t : t, u = a + 2.78 * (inbound ? k * k : .34 * k), d = R * k + .086;
						return [
							d * cos(u),
							d * .69 * sin(u),
							z * k + sin(u) * .53
						];
					}, i % 4 ? .093 : .33, i % 4 ? 1 : 2, .11 * random(), 49, .04);
				});
				if (inbound) flash([
					0,
					0,
					.1
				], 1.36, .51);
				else {
					flash([
						0,
						0,
						.1
					], 1.53, .1);
					burst([
						0,
						0,
						0
					], 123, 2, .1, 3.8);
				}
				break;
			}
			case "lens":
				for (let i = -6; i <= 6; i++) {
					const d = (i + .45) * .24;
					stroke((t) => {
						const x = t * 7.6 - 3.8, k = 1 / (.4 + x * x);
						return [
							x,
							d + Math.sign(d) * k * .44,
							k * (d - .3)
						];
					}, i % 3 ? .055 : .19, i % 3 ? 1 : 0, .015 * abs(i), 63);
				}
				break;
			case "split":
				for (const s of [-1, 1]) {
					for (let i = 0; i < 6; i++) stroke((t) => [
						s * t * 2.7,
						(i - 2.5) * .216 * t + sin(t * PI) * s,
						cos(t * 6 + i) * .47
					], i === 0 ? .37 : .068, i % 2, i * .023);
					ellipse(.57, .98, .15, .237, 0, .19, s * 2.44, 0, .42, s * PI);
					burst([
						s * 2.44,
						0,
						.15
					], 37, 0, .55);
				}
				break;
			case "spark":
				for (let i = 0; i < 5; i++) {
					let w = 0;
					const lag = .064 * i;
					const pts = Array.from({ length: 61 }, (_, j) => {
						const f = j / 60, h = sin(PI * f);
						w = w * .67 + jitter() * .25;
						return [
							f * 6.6 - 3.3,
							(w + (i - 2) * .73) * h,
							sin(f * 6 + i) * h
						];
					});
					const path = (t) => {
						const u = t * 60, j = Math.min(59, Math.floor(u)), f = u - j;
						return pts[j].map((x, k) => x + f * (pts[j + 1][k] - x));
					};
					stroke(path, .22, 2, lag, 84);
					stroke(path, .061, 1, lag + .011, 60, 0, 2.1);
					for (let k = 9; k < 60; k += 12) {
						const p = pts[k], h = jitter(), d = jitter();
						stroke((t) => [
							p[0] + t * d,
							p[1] + h * t + jitter() * .073,
							p[2] + t * .43
						], .032, 1, lag + k * .005, 11);
					}
				}
				break;
			case "cage":
				radial(12, (a, i) => {
					const x = cos(a), z = sin(a);
					stroke((t) => {
						const d = 1.93 + .26 * sin(t * PI) - 1.9 * t ** 6;
						return [
							d * x,
							4.48 * t - 2.21,
							d * z
						];
					}, i % 3 ? .116 : .242, i % 2, i * .015);
				});
				for (let y = -2; y <= 0; y += 1) ellipse(2.14, .08, 0, .105, 0, .12, 0, y, 2.14);
				break;
			case "boil":
				for (let i = 0; i < 26; i++) {
					const h = .21 + random() * .62, x = jitter() * 2.2, y = jitter() * 1.39, z = jitter() * .98;
					stroke((t) => [
						x + h * cos(t * T),
						y + h * sin(t * T),
						z + t * .4
					], h * .23, i % 3, i * .009, 23, .91);
					if (i % 4 === 0) burst([
						x,
						y,
						z
					], 11, 0, .42);
				}
				break;
			case "fault":
				for (const s of [-1, 1]) {
					let w = 0;
					stroke((t) => [
						t * 7.16 - 3.58,
						s * (.17 + .46 * t) + (w = .72 * w + jitter() * .21),
						s * .36 * sin(4 * t)
					], .32, 0, s === 1 ? .06 : 0, 32);
					for (let i = 0; i < 7; i++) {
						const x = i - 3, d = .5 + random();
						stroke((t) => [
							x + .6 * t + .087 * jitter(),
							s * (.24 + t * d),
							.87 * t
						], .067, 1, i * .031, 14);
					}
				}
				break;
			case "null":
				for (let i = 0; i < 9; i++) ellipse(.19 + i * .164, .19 + i * .164, i * .06, .33, i === 8 ? 0 : 2, i * .012, 0, 0, .1, i * .8);
				if (r.lod < 2) for (const s of [-1, 1]) stroke((t) => {
					const a = t * T * 1.25 + s * 1.57, R = 1.36 + .46 * t + .06 * sin(a * 7);
					return [
						R * cos(a),
						R * sin(a),
						.68 + .13 * sin(a * 3)
					];
				}, .044, 1, .15, 88);
				ellipse(1.63, 1.63, .66, .055, 1, .04);
				for (let i = -1; i <= 1; i++) stroke((t) => [
					3.17 * cos(t * T),
					.62 * sin(t * T) + i * .064 + .86 * cos(t * T),
					2.1 * sin(t * T)
				], .092, i === 0 ? 0 : 1, .16, 79);
				break;
			case "tooth":
				for (const s of [-1, 1]) {
					stroke((t) => [
						3.11 * (2 * t - 1),
						s * (.5 + 1.32 * sin(t * PI)),
						.6 * sin(t * PI)
					], .32, 2);
					for (let i = 0; i < 13; i++) {
						const x = i * .46 - 2.76, h = .43 + 1.28 * sin((i + .5) * PI / 13);
						stroke((t) => [
							x + .21 * sin(t * PI),
							s * h * (1 - t * .87),
							.6 + t * .36
						], .172, i % 2, i * .014, 9);
					}
				}
				break;
			case "cuff":
				for (const s of [-1, 1]) for (let i = -1; i <= 1; i++) {
					ellipse(.87, 1.19, .33 * i, i === 0 ? .32 : .074, i === 0 ? 0 : 1, .06 + .035 * i, s * 1.52, s * .43, .24);
					if (i === 0) line([
						s * 2.34,
						s * .43,
						0
					], [
						s * 3.93,
						s * 1.03,
						-1.2
					], .14, 0, .22);
				}
				break;
			case "grid":
			case "veilwall":
				for (let i = -5; i <= 5; i++) {
					const u = .62 * i, d = .21 * u * u;
					if (shape === "grid") stroke((t) => [
						6.1 * t - 3.05,
						.41 * i + .19 * sin(6 * t),
						.17 * (6 * t - 3) ** 2
					], .045, 1, abs(i) * .027);
					stroke((t) => [
						u,
						4.61 * t - 2.31,
						d - .76
					], shape === "grid" ? .048 : .31, shape === "grid" ? 1 : i % 2 ? 0 : 2, abs(i) * .021, 12);
				}
				break;
			case "punch":
				for (let i = 0; i < 7; i++) line([
					-3.7,
					jitter() * 1.27,
					jitter()
				], [
					1,
					.1,
					.76
				], i === 0 ? .55 : .158, i % 2, i * .009);
				radial(11, (a, i) => line([
					1,
					.1,
					.76
				], [
					1 + 2.18 * cos(a),
					.1 + 2.03 * sin(a),
					.76 + jitter()
				], .098, i % 2, .27));
				burst([
					1,
					.1,
					.76
				], 94, 2, .41, 2.15);
				flash([
					1,
					.1,
					.76
				], 2.08, .38);
				break;
			case "nail":
				line([
					0,
					2.93,
					0
				], [
					0,
					-2.36,
					0
				], .28, 0);
				for (let i = -1; i <= 1; i++) line([
					i * .64,
					2.42,
					0
				], [
					0,
					-2.28,
					.19
				], .058, 1, .08);
				ellipse(.76, .19, 0, .162, 0, .02, 0, 2.32, .42);
				burst([
					0,
					-2.26,
					0
				], 92, 2, .44, 2.13);
				break;
			case "ink":
				radial(23, (a, i) => {
					const d = 1.33 + 1.87 * random();
					stroke((t) => [
						cos(a) * d * t,
						sin(a) * d * t * .69 - .33 * t * t,
						jitter() * .13
					], .15 + .36 * random(), i % 4 === 0 ? 0 : 2, .1 * random(), 17);
				});
				burst([
					0,
					0,
					0
				], 119, 2, .15, 3.1);
				break;
			case "sigil":
				polygon(7, 1.93, 0, .19, 0);
				polygon(7, 2.12, .13, .048);
				radial(7, (a) => {
					const pt = (b, d) => [
						sin(b) * d,
						cos(b) * d,
						.17
					];
					line(pt(a, 1.69), pt(a + T * 3 / 7, 1.69), .077, 1, .16);
					line(pt(a, 2.07), pt(a, 2.39), .104, 0, .25);
				});
				ellipse(.62, .62, .27, .12, 0, .26);
				break;
			case "sting":
				for (let i = -2; i <= 2; i++) stroke((t) => [
					6.97 * t - 3.51,
					(1 - t) * sin(11 * t + i * .52) * 1.69,
					(1 - t) * cos(11 * t + i * .52)
				], i === 0 ? .39 : .083, i === 0 ? 0 : 1, i * .033 + .08);
				flash([
					3.38,
					0,
					0
				], 1.66, .47);
				break;
			case "rift":
				for (let i = -5; i <= 5; i++) {
					const x = i * .57;
					line([
						x,
						-2.18,
						0
					], [
						x - .55,
						-.15,
						.49
					], .117, 0, .034 * (5 + i));
					line([
						x + .49,
						.18,
						-.21
					], [
						x,
						2.21,
						.1
					], .083, 1, .034 * (5 - i));
				}
				line([
					-3.54,
					0,
					0
				], [
					3.57,
					0,
					0
				], .26, 2, .19);
				break;
			case "eclipse":
				for (let i = 0; i < 9; i++) ellipse(1.9 - i * .18, 1.9 - i * .18, .12 * i, .34, 2, i * .013, -.27, .05, 0, i);
				for (let i = 0; i < 6; i++) stroke((t) => [
					1.99 * cos(4.29 * t - 2.12),
					1.99 * sin(4.29 * t - 2.12),
					.24 * i
				], i === 0 ? .32 : .044, i === 0 ? 0 : 1, i * .039);
				flash([
					1.98,
					0,
					.52
				], 1.48, .46);
				break;
			case "spine":
				for (let i = 0; i < 17; i++) {
					const y = .26 * i - 2.1, x = sin(1.67 * y) * .68;
					stroke((t) => [
						x + .68 * (2 * t - 1),
						y - .23 * sin(PI * t),
						.65 * sin(PI * t)
					], .128, i % 2, i * .017, 18);
				}
				stroke((t) => [
					.68 * sin(1.67 * (4.2 * t - 2.1)),
					4.2 * t - 2.1,
					.61
				], .15, 1);
				break;
			case "divide":
				radial(13, (a, i) => {
					const d = 1.29 + 1.1 * random();
					for (let k = 0; k < 2; k++) {
						const pt = (b, l) => [
							d * l * cos(b),
							d * l * sin(b),
							i % 3 * .45
						];
						line(pt(a, .62 + k * .3), pt(a + .4, 1 + k * .3), .181, k % 2, .21 * random());
					}
					burst([
						d * cos(a),
						d * sin(a),
						.46
					], 18, 2, .22, 1.74);
				});
				break;
			default: return false;
		}
		return true;
	}, { domain: true });
}
//#endregion
//#region src/packs/curse/runtime.js
var runtime_default = definePackRuntime({
	key: "curse",
	kinds: [defineRuntime({
		kind: "curse",
		render: curse,
		camera: { rig: "orbit" }
	})]
});
//#endregion
export { runtime_default as default };
