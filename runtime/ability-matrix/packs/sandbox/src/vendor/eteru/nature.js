/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { r as lcg } from "./rng.js";
//#region src/engine/flat/nature.js
const { sin, cos, PI, max, min, abs } = Math, tau = 2 * PI;
const cap = (x) => max(0, min(1, x));
const fract = (x) => x - Math.floor(x);
const qualitySteps = [
	1,
	.78,
	.56,
	.37
];
const surfaces = [
	"Fire",
	"Earth",
	"Ice",
	"Water",
	"Arcane",
	"Poison",
	"Blood",
	"Shadow",
	"Nature"
];
const sides = [-1, 1];
const hotFamilies = /* @__PURE__ */ new Set([
	1,
	2,
	5,
	6,
	7,
	8,
	9,
	18
]);
const lowFamilies = /* @__PURE__ */ new Set([
	10,
	11,
	12,
	13,
	14,
	16
]);
const weatherFamilies = /* @__PURE__ */ new Set([
	10,
	14,
	16
]);
const sprayKinds = /* @__PURE__ */ new Set([
	"fountain",
	"splash",
	"burst"
]);
const rippleKinds = /* @__PURE__ */ new Set([
	"ripple",
	"fountain",
	"waterfall",
	"splash"
]);
const weatherKinds = /* @__PURE__ */ new Set([
	"wind",
	"rain",
	"snow",
	"leaves"
]);
function drawNature(ctx, s, t, wx = 0, wz = 0) {
	ctx.save();
	try {
		const duration = max(.01, s.duration || 4), p = cap(t / duration), loop = !!s.loop;
		const [dark, tint, hot] = s.colors, k = s.kind, v = s.variant || 0;
		const family = k === "plumes" ? Math.floor(v / 8) : -1, profile = k === "plumes" ? v % 8 : 0;
		const cel = s.style === "toon", film = s.style === "cinematic", natural = s.style === "natural";
		const strength = ctx.globalAlpha * (loop ? 1 : cap(p * 26) * cap((1 - p) * 6));
		const quality = qualitySteps[s.lod] || 1;
		const count = (x) => max(5, Math.round(x * quality * min(1.45, s.density ?? 1)));
		const wind = (wx + .28 * wz) * .16 + (profile === 5 ? 1.55 : 0), gust = (s.turbulence ?? 1) * (profile === 7 ? 1.85 : 1);
		const rand = lcg(s.seed ?? s.id ?? 1);
		if (strength <= 0) return;
		ctx.lineCap = ctx.lineJoin = "round";
		function fill(color, a = 1) {
			ctx.fillStyle = color;
			ctx.globalAlpha = strength * cap(a);
			ctx.fill();
		}
		function stroke(color, w, a = 1) {
			ctx.strokeStyle = color;
			ctx.lineWidth = w;
			ctx.globalAlpha = strength * cap(a);
			ctx.stroke();
		}
		function oval(x, y, rx, ry, color, { opacity = 1, angle = 0, width = 0 }) {
			ctx.beginPath();
			ctx.ellipse(x, y, abs(rx), abs(ry), angle, 0, tau);
			if (width) stroke(color, width, opacity);
			else fill(color, opacity);
		}
		function line(x1, y1, x2, y2, { color, width, opacity }) {
			ctx.beginPath();
			ctx.moveTo(x1, y1);
			ctx.lineTo(x2, y2);
			stroke(color, width, opacity);
		}
		function haze(x, y, radius, color, opacity) {
			if (opacity < .006 || radius < .002) return;
			if (cel) {
				oval(x, y, radius * .72, radius * .72, color, { opacity });
				return;
			}
			const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
			g.addColorStop(0, color);
			g.addColorStop(natural ? .36 : .5, color + "91");
			g.addColorStop(1, color + "00");
			oval(x, y, radius, radius, g, { opacity });
		}
		function ripples(x, y, radius, opacity, steps = 4) {
			for (let i = 0; i < steps; i++) {
				const f = loop ? fract(p * 3 + i / steps) : cap(p * 1.34 - i * .11);
				if (f > 0 && f < 1) oval(x + wind * f * .19, y, radius * f, radius * f * .21, i % 2 ? hot : tint, {
					opacity: opacity * (1 - f),
					angle: 0,
					width: .012 + .037 * (1 - f)
				});
			}
		}
		if (k === "tracks" || k === "steps") return paintTracks(ctx, {
			s,
			k,
			v,
			p,
			loop,
			wind,
			dark,
			tint,
			hot,
			oval,
			line,
			stroke,
			fill,
			haze
		});
		const vortex = k === "vortex" || family === 15;
		const hotSource = hotFamilies.has(family) || k === "flame" || k === "burst";
		const low = k === "dust" || k === "mist" || lowFamilies.has(family);
		const blast = family >= 17 || k === "burst";
		if (k === "smoke" || k === "plumes" || low || vortex) {
			const size = family === 22 ? .39 : family === 4 ? .54 : profile === 4 ? 1.22 : 1;
			const n = count(vortex ? 16 : low ? 23 : 34);
			for (let i = 0; i < n; i++) {
				const r = rand(), z = rand() * 2 - 1, source = profile === 3 ? i % 2 ? .76 : -.76 : 0;
				const f = loop ? fract(p * 2 + i / n) : blast ? cap((p - .12 * r) * 1.12) : cap((p - r * .41) * 1.61);
				const phase = f * 11 + z * 2 + t;
				const radius = (.28 + f * (family === 7 ? 1.42 : .91)) * size * (profile === 0 && family >= 0 ? .71 : 1);
				let x = source + wind * f * f * 1.22 + z * radius * .43 + sin(phase) * gust * .21;
				let y = f * (profile === 6 ? 5.9 : 4.9) * size;
				if (low) {
					x += (i / n - .5) * 8.4;
					y = (.43 + r * .71) * (family === 13 ? 2.54 : family === 14 || family === 16 ? 2 : 1);
				}
				if (blast) {
					x += z * size * Math.sqrt(f) * 4.12;
					y *= r * (family === 18 || family === 23 ? 1.18 : .57);
				}
				if (vortex) {
					x += cos(phase) * f * 1.3;
					y = 5.1 * f;
				}
				if (profile === 1) x += .57 * sin(f * 16 + t * 2);
				const pulse = profile === 2 ? cos(phase) : 0;
				const alpha = sin(PI * f) * (profile === 2 ? .22 + .78 * (pulse * pulse) : 1);
				const c = hotSource && f < .23 ? hot : i % 4 === 0 ? dark : i % 4 === 2 ? hot : tint;
				haze(x, y, radius * (low ? 1.82 : 1.26), c, alpha * (low ? .47 : .71));
				if (family === 4 || film) haze(x + .33 * radius, y + .33 * radius, .61 * radius, c, alpha * .29);
			}
		}
		if (vortex) for (let j = 0; j < 13; j++) {
			ctx.beginPath();
			for (let i = 0; i < 35; i++) {
				const u = i / 34, f = (j + u * 1.45) / 14, a = u * 5.1 + j * 1.7 - t * 5, r = .16 + 2.01 * f * f;
				const x = r * cos(a) + wind * f * f * 1.13 + .34 * sin(f * 8 + t), y = f * 5.14 + r * .21 * sin(a);
				if (!i) ctx.moveTo(x, y);
				else ctx.lineTo(x, y);
			}
			stroke(j % 3 ? tint : hot, .045 + .011 * j, .46);
			stroke(hot, .019, .78);
		}
		if (hotSource) {
			const size = k === "flame" ? 1 : family === 6 ? 1.13 : family === 7 ? .44 : .64;
			haze(0, .87 * size, 2.16 * size, tint, .72);
			for (let i = 0; i < 16; i++) {
				const x = (i / 15 - .5) * (family === 6 ? 4.8 : 1.83), a = i * 7.31 + t * 5;
				const h = (2.51 + sin(a) * .69 + .87 * cos(a * .73)) * size * (blast ? sin(PI * p) : 1);
				const d = (wind * .27 + .21 * sin(a)) * h;
				for (let j = 0; j < 2; j++) {
					const w = (j ? .12 : .31) * size, z = h * (j ? .59 : 1);
					ctx.beginPath();
					ctx.moveTo(x - w, .06);
					ctx.bezierCurveTo(x - .51, .32 * z, x + d + .47 * sin(a), .43 * z, x + d, z);
					ctx.bezierCurveTo(x + d - .36 * sin(a), .51 * z, x + .5, .42 * z, x + w, .06);
					fill(j ? hot : i % 5 ? tint : dark, j ? .82 : .61);
				}
			}
		}
		if (sprayKinds.has(k) || hotSource || blast) for (let i = 0, n = count(k === "burst" ? 86 : 57); i < n; i++) {
			const a = rand() * tau, r = rand(), z = rand() - .5;
			const f = loop ? fract(p * 3 + i / n) : cap((p - .16 * r) * 1.25);
			if (f <= 0 || f >= 1) continue;
			const spread = k === "fountain" ? 2.19 : k === "flame" ? .96 : 4.21;
			const h = (k === "splash" ? 2.88 : 4.36) * (.52 + .58 * r);
			const age = max(0, f - .023 - .074 * r);
			const lateral = cos(a), rise = sin(a);
			const x = lateral * f * spread + wind * f * f * .72;
			const oldX = lateral * age * spread + wind * age * age * .72;
			const y = k === "burst" ? 2.11 + rise * f * 3.1 - f * f : k === "flame" ? f * h : 4 * h * f * (1 - f) + .06;
			const oldY = k === "burst" ? 2.11 + rise * age * 3.1 - age * age : k === "flame" ? age * h : 4 * h * age * (1 - age) + .06;
			const c = i % 4 ? tint : hot, fade = sin(f * PI);
			line(oldX, oldY, x, y, {
				color: c,
				width: .021 + .02 * z,
				opacity: fade * .9
			});
			oval(x, y, .032 + .023 * z, .043 + .033 * z, hot, { opacity: fade });
		}
		if (k === "burst") {
			haze(0, 2.11, 2.44, hot, cap(1 - p * 2));
			ripples(0, .14, 3.8, .66);
		}
		if (k === "waterfall") for (let i = 0, n = count(43); i < n; i++) {
			const x = (i / n - .5) * 3.76, z = rand(), f = fract(p * 5 + z), dx = wind * f * .18;
			ctx.beginPath();
			ctx.moveTo(x, 5.02 + .17 * sin(x * 2));
			ctx.bezierCurveTo(x + .3, 4, x + .21 + dx, 2, x + .5 + dx, .18);
			stroke(i % 4 ? tint : dark, .088 + .098 * z, .52);
			line(x + .35 + dx, 5 * (1 - f), x + .42 + dx, max(.13, 4.24 - 5 * f), {
				color: hot,
				width: .029,
				opacity: .79
			});
			if (i % 4 === 0) haze(x + .43, .23, .54 + z * .43, hot, .68);
		}
		if (rippleKinds.has(k)) ripples(0, .32, k === "ripple" ? 3.76 : 2.86, .94, 6);
		if (k === "wave") for (let j = 0; j < 6; j++) {
			const f = fract(p * 2 + j * .142), x = (f - .5) * 7.4, y = .25 + j * .13, h = sin(PI * f) * (2.2 + .65 * cos(j));
			ctx.beginPath();
			ctx.moveTo(x - 3, y);
			ctx.bezierCurveTo(x - 1, y, x - .85, y + h * 1.41, x + .8, y + h);
			ctx.bezierCurveTo(x + 1.66, y + h * .63, x + .19, y + h * .51, x + 1.98, y);
			fill(j % 3 ? tint : dark, .32 * sin(PI * f));
			stroke(hot, .034, .89 * sin(PI * f));
			for (let i = 0; i < 8; i++) oval(x + .83 + rand(), y + h * (.68 + rand() * .39), .035, .059, hot, { opacity: sin(PI * f) });
		}
		if (weatherKinds.has(k) || weatherFamilies.has(family)) {
			const air = k === "wind" || family === 14, leaf = k === "leaves", rain = k === "rain";
			const n = count(air ? 28 : rain ? 134 : 91);
			for (let i = 0; i < n; i++) {
				const r = rand(), a = rand() * tau, f = fract(p * (rain ? 6 : air ? 3 : 1) + rand());
				const x = air ? (f - .5) * 10 * (wind < 0 ? -1 : 1) : (r - .5) * 10 + wind * f + sin(a + t) * .46;
				const y = air ? r * 4.77 + .47 * sin(a + 7 * f) + .44 * wz * f : 5.7 * (1 - f) + .21 * cos(a);
				const alpha = sin(PI * f) * (.54 + .46 * r), c = i % 3 ? hot : tint;
				if (air) {
					ctx.beginPath();
					ctx.moveTo(x - 1.11, y + .17 * cos(a));
					ctx.quadraticCurveTo(x, y - .13, x + .52, y + .18 * sin(a));
					stroke(c, .011 + .017 * r, alpha);
				} else if (rain) line(x, y, x + .047 * wind, y - .29 - r * .35, {
					color: c,
					width: .012 + .015 * r,
					opacity: alpha
				});
				else if (leaf) oval(x, y, .053 + .036 * r, .02 + .023 * abs(cos(a + t)), i % 5 ? c : dark, {
					opacity: alpha,
					angle: a + 4 * t
				});
				else oval(x, y, .012 + .039 * r, .012 + .039 * r, c, { opacity: alpha });
			}
		}
	} finally {
		ctx.restore();
	}
}
function paintTracks(ctx, { s, k, v, p, loop, wind, dark, tint, hot, oval, line, stroke, fill, haze }) {
	const form = k === "tracks" ? Math.floor(v / 10) : /hoof|hooves/i.test(s.short) ? 4 : /demon/i.test(s.short) ? 15 : 0;
	const surface = k === "tracks" ? v % 10 : surfaces.indexOf(s.element);
	const beat = p * (loop ? 8 : 12.75);
	for (let i = 0; i < 8; i++) {
		const age = loop ? fract((beat - i) / 8) * 8 : beat - i;
		if (age < 0 || age > 5.7) continue;
		const side = i % 2 ? 1 : -1, x = (i - 3.5) * .91 - side * .13, y = .62 + i * .32 + side * .36;
		const power = cap(age * 8) * cap((5.7 - age) * .34);
		const scale = (1 + .14 * Math.exp(-age * 4)) * (form === 16 || form === 17 ? 1.28 : 1);
		haze(x, y, .78, tint, .5 * power);
		ctx.save();
		ctx.translate(x, y);
		ctx.rotate(-1.22 + .12 * side);
		ctx.scale(side * scale, scale);
		const pad = (cx, cy, width, length, angle = 0) => {
			oval(cx, cy, width, length, dark, {
				opacity: power,
				angle
			});
			oval(cx, cy, width, length, age < .8 ? hot : tint, {
				opacity: power,
				angle,
				width: .027
			});
			if (age < 1) oval(cx, cy, width * .78, length * .78, tint, {
				opacity: power * (1 - age),
				angle
			});
		};
		const toe = (x1, y1, x2, y2, width = .045) => {
			line(x1, y1, x2, y2, {
				color: tint,
				width: width * 2,
				opacity: power
			});
			line(x1, y1, x2, y2, {
				color: hot,
				width: width * .66,
				opacity: power
			});
		};
		if (form === 0 || form === 2) {
			pad(0, .15, .235, .3);
			pad(.02, -.26, .166, .151);
			for (let j = 0; j < 4; j++) toe(-.125, .03 + j * .089, .125, .045 + j * .089, form === 2 ? .028 : .014);
		} else if (form === 1 || form === 3 || form === 17) {
			pad(.03, -.27, .13, .15);
			pad(0, .13, .21, .128, .16);
			const n = form === 17 ? 3 : 5;
			for (let j = 0; j < n; j++) {
				const u = j / (n - 1) - .5;
				pad(.39 * u, .345 - .07 * u, .053 - .023 * u, .069);
				if (form === 3 || j === n - 1) toe(.07, -.19, u * .31, .11, .025);
			}
		} else if (form === 4 || form === 5) {
			ctx.beginPath();
			ctx.ellipse(0, 0, .26, .34, 0, -.8, PI + .8);
			stroke(tint, .119, power);
			stroke(hot, .022, power);
			if (form === 5) {
				pad(0, .05, .18, .23);
				toe(0, .06, 0, -.23, .054);
			} else for (let j = 0; j < 7; j++) oval(.26 * cos(j * .68 - .42), .34 * sin(j * .68 - .42), .024, .024, dark, { opacity: power });
		} else if (form === 6 || form === 7 || form === 15) for (const d of sides) {
			pad(d * .126, .07, form === 6 ? .084 : .118, .283, d * .22);
			pad(d * .155, -.266, .057, .077);
			if (form === 15) toe(d * .18, .1, d * .33, .43, .034);
		}
		else if (form <= 11) {
			pad(0, -.115, .212, form === 11 ? .28 : .171);
			const n = form === 10 ? 5 : 4;
			for (let j = 0; j < n; j++) {
				const u = j / (n - 1) - .5, h = .23 - u * u * .44;
				pad(u * .51, h, .074, .1, -.75 * u);
				if (form !== 9 && form !== 11) toe(u * .54, h + .137, u * .6, h + .209, .016);
			}
		} else {
			const n = form === 19 ? 5 : 3;
			if (form === 14) {
				ctx.beginPath();
				ctx.moveTo(0, -.14);
				ctx.lineTo(-.29, .21);
				ctx.lineTo(0, .36);
				ctx.lineTo(.29, .21);
				fill(tint, power * .71);
			}
			for (let j = 0; j < n; j++) {
				const u = 2 * j / (n - 1) - 1;
				toe(0, -.09, .31 * u, .39 - .16 * u * u, form === 16 ? .086 : .037);
				if (form === 13 || form === 16 || form === 18) toe(.31 * u, .39 - .16 * u * u, .34 * u, .54 - .16 * u * u, .025);
			}
			toe(0, -.09, .058, -.32);
		}
		ctx.restore();
		const f = cap(age * .43);
		if (surface === 3) oval(x, y, .97 * f, .44 * f, hot, {
			opacity: power * (1 - f),
			angle: 0,
			width: .022
		});
		for (let j = 0; j < 10; j++) {
			const a = j * 2.4 + i, r = .26 + .38 * f, h = .12 + .09 * sin(a * 7);
			const X = x + cos(a) * r + wind * f * f * .45, Y = y + sin(a) * r + h * 8 * f * (surface === 0 || surface === 7 ? 1 : 1 - f);
			if (surface === 8) line(X, Y, X + .08, Y + .17, {
				color: tint,
				width: .025,
				opacity: power
			});
			else oval(X, Y, .021, .027 + h * .11, j % 3 ? hot : tint, { opacity: power * (1 - .71 * f) });
		}
	}
}
//#endregion
export { drawNature };
