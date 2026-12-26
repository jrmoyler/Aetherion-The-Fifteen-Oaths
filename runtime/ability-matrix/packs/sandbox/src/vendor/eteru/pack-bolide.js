/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { r as fxMaterial } from "./material.js";
import { c as defineRuntime, s as definePackRuntime } from "./registry.js";
import { r as lcg } from "./rng.js";
import { i as unit, n as flights, r as headAt, t as family } from "./motion.js";
import { i as instancedPlane, n as instancedFromOwned } from "./instanced.js";
import { n as shoreOffset, r as shoreSectors } from "./fractureBed.js";
import "./geometry.js";
import { t as eruption } from "./eruption.js";
import * as T from "three";
//#region src/packs/bolide/flatPaths.js
const { PI: PI$1, sin: sin$1, cos: cos$1, floor: floor$1, min: min$1, exp: exp$1 } = Math;
const TAU = 2 * PI$1;
let last;
function debrisPattern(seed) {
	if (last && last.seed === seed) return last;
	const samples = [];
	function rand(i) {
		const fixed = Number.isInteger(i) && i >= 0 && i < 2048;
		if (fixed && samples[i] !== void 0) return samples[i];
		const n = sin$1(i * 173.14 + seed * .097) * 9845.216;
		const value = n - floor$1(n);
		if (fixed) samples[i] = value;
		return value;
	}
	return last = {
		seed,
		rand,
		head: [],
		tail: [],
		arc: /* @__PURE__ */ new Float64Array(92)
	};
}
function discharge({ ctx, cache, t, line, ink, gold, white }, x0, y0, x1, y1, strength) {
	const frame = floor$1(t * 18), { arc, rand } = cache;
	if (frame !== cache.frame) {
		for (let i = 0, k = 0; i < 2; i++) for (let j = 1; j <= 23; j++) {
			const f = j / 23, energy = sin$1(PI$1 * f);
			arc[k++] = energy * (rand(j + .3 * i + frame) - .5) * .24;
			arc[k++] = energy * (.17 * sin$1(f * 16 + frame) + .36 * (rand(j + .7 * i + frame) - .5) + .22 * i);
		}
		cache.frame = frame;
	}
	ctx.save();
	ctx.globalCompositeOperation = "lighter";
	for (let i = 0, k = 0; i < 2; i++) {
		ctx.beginPath();
		ctx.moveTo(x0, y0);
		for (let j = 1; j <= 23; j++) {
			const f = j / 23;
			ctx.lineTo(x0 + (x1 - x0) * f + arc[k++], y0 + (y1 - y0) * f + arc[k++]);
		}
		line(ink, .211, .27 * strength);
		line(gold, .087, .41 * strength);
		line(white, .021, .9 * strength);
	}
	ctx.restore();
}
function streamlines(frame, count) {
	const { ctx, t, hot, wx, line, rand, ink, gold, white } = frame;
	const points = frame.cache.trails ??= new Float64Array(1216 * 2);
	for (let i = 0; i < count; i++) {
		const n = rand(i + 45), q = rand(i + 324);
		const intensity = (.061 + .84 * hot) * (.32 + .68 * n);
		const start = i * 38;
		if (i >= frame.computed) {
			const a = 2.4 * i + 1.6 * t, side = cos$1(a), length = (.62 + hot * 10.4) * (.47 + .77 * q);
			for (let j = 0, k = start; j <= 18; j++) {
				const f = j / 18;
				points[k++] = (.75 + .46 * n) * side * (1 + f * (n * 1.52 - .82)) + .085 * sin$1(a + 8 * f - 7 * t) * f + f * f * wx * .032;
				points[k++] = -.36 + length * f;
			}
			frame.computed = i + 1;
		}
		ctx.beginPath();
		for (let k = start; k < start + 38; k += 2) ctx.lineTo(points[k], points[k + 1]);
		line(ink, .132 + .19 * q, .15 * intensity);
		line(gold, .017 + .024 * q, .44 * intensity);
		if (n > .66) line(white, .008, .79 * intensity);
	}
}
const outline = Array.from({ length: 88 }, (_, i) => {
	const angle = TAU * i / 88;
	return {
		angle,
		x: cos$1(angle),
		y: sin$1(angle),
		roughness: .64 * sin$1(14 * angle)
	};
});
function contour(ctx, spin, school) {
	ctx.beginPath();
	for (const { angle, x, y, roughness } of outline) {
		const k = angle + spin;
		const radius = school === 3 ? .978 : 1 + .037 * sin$1(7 * k) + .042 * sin$1(11 * k + .76) + .032 * sin$1(21 * k + roughness);
		ctx.lineTo(x * radius, y * radius);
	}
	ctx.closePath();
}
function fractureRays(rand) {
	const rays = [];
	for (let i = 0; i < 43; i++) {
		const a = i * 2.3999, points = /* @__PURE__ */ new Float64Array(14);
		for (let j = 0; j <= 6; j++) {
			const q = a + rand(i * 6 + j) * .11;
			points[2 * j] = cos$1(q);
			points[2 * j + 1] = sin$1(q);
		}
		rays.push({
			limit: 1.24 + 2.7 * rand(i + 19),
			points
		});
	}
	return rays;
}
function fractures({ ctx, cache, line, gold }, age, reach) {
	const rays = cache.rays ??= fractureRays(cache.rand), alpha = exp$1(-age * .91);
	for (const { limit, points } of rays) {
		const d = min$1(reach, limit);
		ctx.beginPath();
		for (let j = 0; j <= 6; j++) ctx.lineTo(d * j / 6 * points[j * 2], .2 * d * j / 6 * points[j * 2 + 1]);
		line(gold, .019, alpha);
	}
}
function pigment(rand, count) {
	const specks = [];
	for (let i = 0; i < count; i++) {
		const tilt = i * 2.3999, rr = rand(i + 29), radius = .085 + .16 * rand(i + 74);
		const style = {
			color: i % 2 ? "#8a7881" : "#100c11",
			strength: .16 + .38 * rand(i + 26),
			tilt
		};
		specks.push({
			x: rr * cos$1(tilt),
			y: rr * sin$1(tilt),
			radius,
			height: radius * (.47 + .48 * rand(i + 16)),
			style
		});
	}
	return specks;
}
function fissures({ cache, t, hot, rand }, count) {
	const paths = cache.paths ??= /* @__PURE__ */ new Float64Array(357);
	for (let i = 0, k = 0; i < count; i++) {
		const x = rand(i + 86) * 1.64 - .82, y = rand(i + 117) * 1.71 - .86, theta = i * 2.4, r = .24 + .54 * rand(i + 72);
		paths[k++] = x;
		paths[k++] = y;
		for (let j = 0; j < 7; j++) {
			const a = theta + .3 * sin$1(7 * i + j + t * .51);
			paths[k++] = x + r * j / 6 * cos$1(a);
			paths[k++] = y + r * j / 6 * sin$1(a);
		}
		paths[k++] = (.52 + .46 * sin$1(i * 3.1 + t * 2.9) + hot) * .74;
	}
	return paths;
}
function crust(frame) {
	const { ctx, cache, detail, rand, oval, line, ink, gold, white } = frame;
	const size = detail ? 214 : 94, count = detail ? 21 : 13;
	if (!cache.specks || cache.specks.length < size) cache.specks = pigment(rand, size);
	for (let i = 0; i < size; i++) {
		const { x, y, radius, height, style } = cache.specks[i];
		oval(x, y, radius, height, style);
	}
	ctx.globalCompositeOperation = "lighter";
	const paths = frame.paths ??= fissures(frame, count);
	for (let i = 0, k = 0; i < count; i++) {
		ctx.beginPath();
		ctx.moveTo(paths[k++], paths[k++]);
		for (let j = 0; j < 7; j++) ctx.lineTo(paths[k++], paths[k++]);
		const intensity = paths[k++];
		line(ink, .15, .38 * intensity);
		line(gold, .05, .79 * intensity);
		line(white, .011, intensity);
	}
}
//#endregion
//#region src/packs/bolide/flat.js
const { sin, cos, abs, sqrt, min, max, exp, PI, floor } = Math, tau = PI * 2;
function smooth(x) {
	x = unit(x);
	return x * x * (3 - 2 * x);
}
const fraction = (x) => x - floor(x);
const ringed = /* @__PURE__ */ new Set([
	3,
	5,
	6
]);
const horizon = [
	[
		.85,
		"#3076ff",
		.088
	],
	[
		.32,
		"#3979ff",
		.26
	],
	[
		.115,
		"#50bcff",
		.6
	],
	[
		.032,
		"#f8feff",
		.94
	]
];
function brush(ctx) {
	const paint = {
		ctx,
		opacity: ctx.globalAlpha,
		tint,
		oval,
		aura,
		line,
		segment,
		ellipse
	};
	function tint(color, strength) {
		ctx.fillStyle = color;
		ctx.globalAlpha = unit(paint.opacity * strength);
	}
	function oval(centerX, centerY, radiusX, radiusY, { color, strength, tilt = 0 }) {
		tint(color, strength);
		ctx.beginPath();
		ctx.ellipse(centerX, centerY, radiusX, radiusY, tilt, 0, tau);
		ctx.fill();
	}
	function aura(centerX, centerY, radius, { color, strength, aspect = 1 }) {
		if (radius <= 0 || strength < .003) return;
		ctx.save();
		ctx.translate(centerX, centerY);
		ctx.scale(1, aspect);
		const g = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
		g.addColorStop(0, color);
		g.addColorStop(.46, color + "66");
		g.addColorStop(1, color + "00");
		tint(g, strength);
		ctx.fillRect(-radius, -radius, 2 * radius, 2 * radius);
		ctx.restore();
	}
	function line(color, width, strength) {
		ctx.globalAlpha = unit(paint.opacity * strength);
		ctx.strokeStyle = color;
		ctx.lineWidth = width;
		ctx.stroke();
	}
	function segment(startX, startY, endX, endY, { color, width, strength }) {
		ctx.beginPath();
		ctx.moveTo(startX, startY);
		ctx.lineTo(endX, endY);
		line(color, width, strength);
	}
	function ellipse(centerX, centerY, radiusX, radiusY, { color, width, strength, rotation = 0 }) {
		ctx.beginPath();
		ctx.ellipse(centerX, centerY, radiusX, radiusY, rotation, 0, tau);
		line(color, width, strength);
	}
	return paint;
}
function orbitalSky(frame) {
	const { ctx, initial, p, launch, cx, cy, t, tint, rand, oval, aura, ellipse } = frame;
	frame.opacity = initial * (1 - smooth((p - launch - .024) / .138));
	const base = cy - 1.86 + smooth((p - launch + .03) / .21) * 5.5;
	const radius = 18.4, cx0 = cx - 3.1 - sin(t * .31) * 1.6, cy0 = base - radius;
	const g = ctx.createLinearGradient(0, base, 0, base + 6);
	g.addColorStop(0, "#1a3254");
	g.addColorStop(.3, "#0b132c");
	g.addColorStop(1, "#040715");
	tint(g, 1);
	ctx.fillRect(cx - 85, cy - 65, 170, 130);
	for (let i = 0; i < 415; i++) {
		const n = rand(i), x = cx + 24 * (rand(i + 91) - .5) - t * .14, y = cy + 11 * (rand(i + 172) - .35);
		const r = .004 + .012 * n * n;
		oval(x, y, r, r, {
			color: "#c8dcff",
			strength: .31 + .64 * n
		});
		if (n > .93) aura(x, y, .111, {
			color: "#5fa2ff",
			strength: .67
		});
	}
	const sea = ctx.createRadialGradient(cx0, cy0, 3, cx0, cy0, radius);
	sea.addColorStop(0, "#041022");
	sea.addColorStop(.84, "#123260");
	sea.addColorStop(.97, "#35669a");
	sea.addColorStop(1, "#b0e4ff");
	oval(cx0, cy0, radius, radius, {
		color: sea,
		strength: 1
	});
	ctx.save();
	ctx.beginPath();
	ctx.arc(cx0, cy0, radius, 0, tau);
	ctx.clip();
	for (let i = 0; i < 335; i++) {
		const u = rand(i * 2), v = rand(i * 2 + 1), x = cx + (u - .5) * 22 - t * .17, y = cy - v * 8 - 1.25;
		const cloud = .5 + .3 * cos(x * 2.7 + y * 6) + .16 * sin(1.84 * y - 3.2 * x);
		if (cloud > .34) aura(x, y, .29 + rand(i + 87) * 1.21, {
			color: "#cde9ff",
			strength: .48 * cloud,
			aspect: .25
		});
	}
	ctx.restore();
	ctx.globalCompositeOperation = "lighter";
	for (const [w, c, a] of horizon) ellipse(cx0, cy0, radius, radius, {
		color: c,
		width: w,
		strength: a
	});
	const sun = cx0 + .38 * t;
	aura(sun, base, 2.1, {
		color: "#ec822c",
		strength: .48
	});
	aura(sun, base, .78, {
		color: "#ffc177",
		strength: .9
	});
	aura(sun, base, 2.9, {
		color: "#ffd9a1",
		strength: .86,
		aspect: .036
	});
	oval(sun, base, .21, .21, {
		color: "#fffdfa",
		strength: 1
	});
	ctx.globalCompositeOperation = "source-over";
	frame.opacity = initial;
}
function stone$1(frame, body, index) {
	const { s, p, cache, school, launch, initial, ctx, aura, ink, hot, detail, quota, rand, t, segment, gold, white } = frame;
	const [x, y, z] = headAt(s, p, body, cache.head), [x0, y0] = headAt(s, max(0, p - .016), body, cache.tail);
	frame.opacity = initial * (school === 4 && index ? smooth((p - launch - .125) / .05) : 1);
	if (frame.opacity < .003) return;
	ctx.save();
	ctx.translate(x + .034 * z, y - .036 * z);
	ctx.scale(body.radius, body.radius);
	ctx.rotate(Math.atan2(x - x0, max(.016, y0 - y)));
	ctx.globalCompositeOperation = "lighter";
	aura(0, 0, 2.25, {
		color: ink,
		strength: .38 + .53 * hot
	});
	streamlines(frame, index ? 13 : detail ? 64 : 28);
	for (let i = 0; i < (index ? 48 : 274) * quota; i++) {
		const q = rand(i + 241), b = rand(i + 417), f = fraction(t * (.46 + b) + q);
		const u = (i % 2 ? 1 : -1) * (.78 + (1.71 * q + .41) * f) + sin(i * 11.41) * .38;
		const v = -.19 + f * (.57 + hot * 9.3) + .094 * i % 1;
		segment(u, v, u, v + .028 + .45 * b * b * hot, {
			color: b > .5 ? gold : white,
			width: .007 + .017 * q,
			strength: (.078 + hot) * (1 - f)
		});
	}
	surface(frame, index);
	ornament(frame, index);
	ctx.restore();
	frame.opacity = initial;
}
function surface(frame, index) {
	const { ctx, t, school, ink, white, tint, line, gold, hot, aura } = frame;
	ctx.globalCompositeOperation = "source-over";
	const spin = .72 * t + .81 * index;
	if (school === 7) ctx.scale(.56, 1.66);
	if (school === 1) ctx.scale(.93, 1.29);
	const base = ctx.createRadialGradient(.21, .32, .01, 0, 0, 1.18);
	base.addColorStop(0, "#170e19");
	base.addColorStop(.65, "#352126");
	base.addColorStop(.86, ink);
	base.addColorStop(1, white);
	contour(ctx, spin, school);
	tint(school === 3 ? "#040319" : base, 1);
	ctx.fill();
	line(gold, .058, .97);
	line(white, .024, .91);
	if (school !== 3) {
		ctx.save();
		ctx.clip();
		ctx.rotate(spin * .36);
		crust(frame);
		ctx.restore();
		ctx.globalCompositeOperation = "lighter";
		aura(0, -.8, 1.44, {
			color: gold,
			strength: .46 + .45 * hot,
			aspect: .69
		});
		aura(-.1, -.95, .76, {
			color: white,
			strength: .43 + .45 * hot,
			aspect: .29
		});
	}
}
function ornament(frame, index) {
	const { ctx, t, school, ellipse, gold, white, rand, tint, line } = frame;
	if (ringed.has(school)) {
		ctx.globalCompositeOperation = "lighter";
		for (let j = 0; j < 3; j++) {
			const a = .31 + .23 * sin(t * .71 + j) + (school === 3 ? .01 * j : .42 * j);
			ellipse(0, 0, 1.43 + j * .24, .34 + .21 * j, {
				color: gold,
				width: .06,
				strength: .47,
				rotation: a
			});
			ellipse(0, 0, 1.43 + j * .24, .34 + .21 * j, {
				color: white,
				width: .014,
				strength: .96,
				rotation: a
			});
		}
	}
	if (school === 1) for (let j = 0; j < 9; j++) {
		const x = cos(2.4 * j + t) * 1.12, h = 1.5 + rand(j) * 1.31;
		ctx.beginPath();
		ctx.moveTo(x - .12, -.14);
		ctx.lineTo(x * .91, h);
		ctx.lineTo(x + .13, .09);
		tint(gold, .46);
		ctx.fill();
		line(white, .015, .83);
	}
	if (school === 6 && !index) for (let j = 0; j < 3; j++) {
		const a = j * 2.39 + floor(t * 4.21);
		discharge(frame, cos(a) * .84, sin(a) * .84, 2.38 * cos(a + .31), 2.38 * sin(a + .31), .65);
	}
}
function impact(frame, body, index) {
	const { t, s, ctx, oval, aura, ink, ellipse, gold, white, line, school, rand, tint } = frame;
	const age = t - body.hit * s.duration, flash = exp(-age * 6.8), ion = exp(-age * 1.63);
	ctx.save();
	ctx.translate(body.x, -.14 * body.z);
	ctx.scale(body.radius, body.radius);
	const reach = 1.86 * sqrt(age) + age * 3.86;
	const decay = 1 - smooth((age - .45) / 1.13), hole = min(reach, 1.86);
	oval(0, 0, hole, hole * .19, {
		color: "#1c1221",
		strength: .84
	});
	ctx.globalCompositeOperation = "lighter";
	aura(0, 0, 3.8, {
		color: ink,
		strength: .61 + .39 * ion,
		aspect: .24
	});
	ellipse(0, 0, hole, hole * .19, {
		color: gold,
		width: .067,
		strength: .24 + .71 * ion
	});
	const r = reach;
	ellipse(0, .15, r, r * .18, {
		color: gold,
		width: .135,
		strength: .44 * decay
	});
	ellipse(0, .15, r, r * .18, {
		color: white,
		width: .041,
		strength: .88 * decay
	});
	ellipse(0, .18, r * .82, r * .14, {
		color: white,
		width: .024,
		strength: .69 * decay
	});
	fractures(frame, age, reach);
	if (school === 1 || school === 7) {
		const k = smooth(age * 4), alpha = 1 - smooth((age - 1) * .84);
		for (let i = 0; i < 27; i++) {
			const length = (2.6 + rand(i) * 2.1) * k;
			const a = i * 2.3999, x = cos(a);
			const h = length * (1 - abs(x) * .63);
			ctx.beginPath();
			ctx.moveTo(x - .16, .07);
			ctx.lineTo(x * 2.95 * k, h);
			ctx.lineTo(x + .16, .07);
			ctx.closePath();
			tint(gold, .44 * alpha);
			ctx.fill();
			line(white, .021, .84 * alpha);
		}
	}
	ctx.globalCompositeOperation = "source-over";
	if (school === 3 || school === 5) {
		ctx.globalCompositeOperation = "lighter";
		const wave = smooth(age * 2.81), rise = 1.67 * smooth(age * 2.11), strength = 1 - smooth((age - 1) * .95);
		for (let j = 0; j < 6; j++) {
			const radius = (1.87 + .22 * j) * wave * (school === 5 ? 1 + age * .42 : 1);
			const y = school === 3 ? rise : .17 * j;
			const angle = school === 3 ? .24 + .08 * sin(j * .44 + t) : .02;
			ellipse(0, y, radius, .16 * radius, {
				color: gold,
				width: .045,
				strength,
				rotation: angle
			});
		}
		ctx.globalCompositeOperation = "source-over";
	}
	if (school === 7) {
		ctx.globalCompositeOperation = "lighter";
		const al = 1 - smooth(age - .31), growth = smooth(age * 3);
		for (let j = 0; j < 13; j++) {
			const h = (4.11 + 5.4 * rand(j)) * growth, angle = 3.41 * j + t * 4;
			ctx.beginPath();
			ctx.moveTo(sin(angle) * .19, .04);
			for (let l = 1; l <= 20; l++) {
				const f = l / 20;
				ctx.lineTo(sin(angle + f) * (1.13 * f + .19), h * l / 20);
			}
			line(ink, .14, .67 * al);
			line(gold, .063, .74 * al);
			line(white, .021, .78 * al);
		}
		ctx.globalCompositeOperation = "source-over";
	}
	smoke$1(frame, index, age);
	sparks$1(frame, index, age);
	aura(0, .6, 6.1, {
		color: ink,
		strength: .75 * ion
	});
	aura(0, .47, 4, {
		color: gold,
		strength: .89 * exp(-age * 3.6)
	});
	aura(0, .69, 3.2, {
		color: white,
		strength: min(1, 2.6 * flash)
	});
	aura(0, .76, 7.8, {
		color: white,
		strength: flash,
		aspect: .032
	});
	ctx.restore();
}
function smoke$1(frame, index, age) {
	const { ctx, detail, rand, school, wx, wz, aura, gold, ink } = frame;
	const particles = index ? 24 : detail ? 118 : 65;
	for (let i = 0; i < particles; i++) {
		const b = rand(i + 152), c = rand(i + 322), q = rand(i + 282), a = 2.3999 * i;
		const f = max(0, age - .21 * c);
		if (!f) continue;
		const skirt = b < .32;
		let rr = (1 - exp(-f * 3)) * (.21 + b * 2.47) + .14 * f;
		let rise = f * (3.92 - .67 * f) * (.48 + .69 * c);
		if (b > .32 && b < .48) {
			rr *= .34;
			rise *= .15 + 1.8 * (b - .32);
		}
		if (skirt) {
			rr = (1.61 * sqrt(f) + 3.36 * f) * (.8 + .24 * c);
			rise = .11 + f * .42;
		}
		if (school === 3) {
			rr = 4 * (1 - unit(f * .67));
			rise *= .52;
		}
		const angle = a + (school === 3 ? f * 3.1 : 0);
		const x = rr * cos(angle) + wx * f * f * .068, y = rise - rr * sin(angle) * .14 + wz * f * f * .009;
		const size = (.26 + 1.52 * sqrt(f)) * (.52 + .59 * q) * (skirt ? .69 : 1);
		const life = smooth(f * 10) * (1 - smooth((f - (skirt ? .66 : 1.36)) / (skirt ? 1.31 : 1.91)));
		aura(x, y, size, {
			color: q > .51 ? "#626273" : "#27222e",
			strength: life * .81
		});
		ctx.globalCompositeOperation = "lighter";
		aura(x, y, size, {
			color: gold,
			strength: life * exp(-f * (1.9 + 1.83 * b))
		});
		aura(x, y, size * .84, {
			color: ink,
			strength: life * exp(-f * 1.25)
		});
		ctx.globalCompositeOperation = "source-over";
	}
}
function sparks$1(frame, index, age) {
	const { ctx, quota, rand, wx, school, segment, ink, gold, white } = frame;
	ctx.globalCompositeOperation = "lighter";
	for (let i = 0; i < (index ? 72 : 620) * quota; i++) {
		const b = rand(i + 12), c = rand(i + 132), f = max(0, age - .17 * c);
		const V = 3 + 10.36 * c * c, D = (1.84 + 7.86 * b) * cos(i * 2.4);
		let x = D * f + wx * f * f * .031, y = f * (V - 7.61 * f);
		if (y <= .02) continue;
		if (school === 7) {
			y *= 1.24;
			x *= .64;
		}
		const life = smooth(y * 4) * (1 - smooth((f - 1.14) * 1.3));
		const trail = .04 + .1 * b;
		segment(x, y, x - trail * D, y - trail * (V - 15.22 * f), {
			color: i % 3 ? ink : gold,
			width: .014 + .016 * b,
			strength: .37 * life
		});
		segment(x, y, x - .19 * trail * D, y - .19 * trail * (V - 15.22 * f), {
			color: i % 3 ? gold : white,
			width: .012 + .019 * b,
			strength: .82 * life
		});
	}
}
function drawBolide(ctx, s, t, wx = 0, wz = 0, alpha = false) {
	const [ink, gold, white] = s.colors;
	const p = t / s.duration, { launch } = s.cine, school = family(s);
	const cache = debrisPattern(s.seed), paint = brush(ctx), detail = s.lod < 2;
	const bodies = flights(s), [cx, cy] = headAt(s, p, null, cache.head);
	const frame = Object.assign(paint, {
		s,
		t,
		p,
		wx,
		wz,
		school,
		cache,
		ink,
		gold,
		white,
		launch,
		cx,
		cy,
		detail,
		initial: paint.opacity,
		computed: 0,
		rand: cache.rand,
		hot: smooth((p - launch + .04) / .22),
		quota: (s.density ?? 1) * (detail ? 1 : .52)
	});
	ctx.save();
	if (!alpha && s.mood !== "none" && p < launch + .162) orbitalSky(frame);
	for (let i = bodies.length - 1; i >= 0; i--) {
		const body = bodies[i];
		if (school === 6 && i) {
			const [x, y] = headAt(s, p, body, cache.head);
			discharge(frame, cx, max(.31, cy), x, max(.26, y), 1 - smooth((p - body.hit) / .085));
		}
		if (p >= body.hit) impact(frame, body, i);
		else stone$1(frame, body, i);
	}
	ctx.restore();
}
const corona = [`attribute vec2 form;
  varying vec4 ridge;
  void main(){
    int i=int(form.x);
    vec4 h=heads[i],root=roots[i];
    float q=form.y,a=q*2.3999,u=uv.x,v=uv.y*2.-1.,age=max(.0,root.z);
    float random=hash(vec2(seed,q+float(i))),theta=a+clock*.79;
    vec3 anchor=h.xyz,offset=vec3(0.);
    float activeLight=h.w,rad=root.w;
    ${`
    if(kind==6.){
      // A discharge conducts between the hot cores. After contact the
      // endpoints cling to the corresponding craters and fade together.
      vec3 start=heads[0].xyz,end=h.xyz;
      start.y=max(.17,start.y);end.y=max(.17,end.y);
      if(i==0){
        float turn=q*1.57+floor(clock*6.)*1.72;
        end+=vec3(cos(turn),sin(turn),sin(2.*turn))*(2.14+random);
        end.y=max(.18,end.y);
      }
      vec3 d=normalize(end-start+vec3(.0001));
      vec3 side=normalize(cross(d,vec3(.002,.003,1.)));
      float j=floor(clock*17.)+q*7.;
      float bolt=hash(vec2(u,j))-.5;
      float chaos=sin(u*14.+j)*.148+sin(u*36.+j*3.)*.087+.274*bolt;
      float envelope=sin(PI*u);
      anchor=mix(start,end,u);
      offset=side*((chaos+.15*q)*envelope+.072*v)+vec3(0.,age*.44*envelope,0.);
      activeLight=(.31+.93*hash(vec2(j,seed)))*(1.-smoothstep(.056,.73,age));
    }
`.trim()}
    else if(kind==1.){
      float h0=.17+random*2.2;
      float k=.31+.42*random;
      float width=(1.-u*u)*.27;
      float w=rad*(1.12-.49*u+width*v);
      offset=vec3(cos(theta)*w,(h0*u-.37)*rad,sin(theta)*w);
      if(root.z>=.0){
        anchor.y=.14;
        activeLight=smoothstep(.04,.41,age)*(1.-smoothstep(1.48,2.77,age));
        float r=(1.03+u*1.7+.23*v*(1.-u))*rad;
        offset=vec3(cos(a)*r,u*rad*(1.2+random*3.47),sin(a)*r);
        offset.y*=smoothstep(.0,.51,age);
      }
    }else if(kind==3.){
      float lengthScale=1.36+(q+.3*v)*.099;
      float angle=a+u*(1.19+2.7*random)+clock*(.85+1.6*random);
      float rr=rad*(lengthScale-.32*u);
      offset=vec3(cos(angle)*rr,.25*rr*sin(2.*angle),sin(angle)*rr);
      offset.xy=rot(.29+sin(clock*.65)*.22)*offset.xy;
      if(root.z>=0.){
        anchor.y=.42+1.82*smoothstep(.0,.64,age);
        offset*=smoothstep(.0,.37,age)*1.43;
        activeLight=(1.-smoothstep(1.04,2.67,age));
      }
    }else ${`
    if(kind==5.){
      float angle=a+1.5*u-clock;
      float r=rad*(1.94+.17*v)+random*.24;
      offset=vec3(r*cos(angle),r*.42*cos(angle),r*sin(angle));
      if(root.z>=.0){
        anchor.y=.24+age*.64;
        float radius=rad*(.8+age*2.32+.074*v);
        offset=vec3(cos(angle)*radius,q*.082,sin(angle)*radius);
        activeLight=1.-smoothstep(.61,1.92,age);
      }
    }else{
      float r=rad*(.42+.86*sin(PI*u)+.087*v);
      offset=vec3(r*cos(theta),rad*(-1.61+u*2.4),r*sin(theta));
      if(root.z>=.0){
        anchor.y=.01;
        float radius=rad*(.26+u*u*1.06+.069*v);
        float turn=a+u+clock;
        offset=vec3(cos(turn)*radius,u*rad*(3.46+random*6.41)*smoothstep(.0,.37,age),sin(turn)*radius);
        activeLight=1.-smoothstep(.34,1.37,age);
      }
    }
`.trim()}
    ridge=vec4(u,v,random,activeLight);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(anchor+offset,1.);
  }`, `varying vec4 ridge;
  void main(){
    float u=ridge.x,v=ridge.y;
    float energy=sin(PI*u);
    float k=exp(-abs(v)*5.);
    vec3 col=mix(ink,gold,ridge.z)+white*k;
    float alpha=(.19+.81*k)*energy;
    if(kind==1.){
      col=gold*(.51+.28*sign(v))+white*(.47*u+.74*pow(abs(v),11.));
      alpha=.44;
    }
    if(kind==6.)alpha=(.14+1.32*k)*pow(max(.0,energy),.36);
    if(kind==3.)alpha*=.26+.54*abs(sin(29.*u-clock));
    if(kind==5.)alpha*=.79+.41*sin(41.*u);
    gl_FragColor=vec4(grade(col),max(0.,alpha*ridge.w)); FINAL
  }`];
//#endregion
//#region src/packs/bolide/atmosphere.js
const skyPass = [`varying vec2 view;
  uniform float showSky;
  void main(){
    if(showSky<.5){gl_Position=vec4(0.,0.,2.,1.);return;}
    view=position.xy*vec2(projectionMatrix[1][1]/projectionMatrix[0][0],1.);
    gl_Position=vec4(position.xy,.99999,1.);
  }`, `varying vec2 view;
  float stars(vec2 p,float freq,float density){
    vec2 g=p*freq,i=floor(g),r=fract(g);
    float n=hash(i),v=hash(i+.3);
    vec2 d=r-vec2(.15+.7*v,.15+.7*hash(i+.7));
    float size=length(d)*freq;
    return step(density,n)*(1.15+.93*sin(v*82.+clock*1.6))*exp(-size*size*.34)*(.14+.97*v);
  }
  void main(){
    vec2 p=view;
    p=rot(.116+.082*smoothstep(.04,.31,phase))*p;
    p.x-=phase*.52-.065;
    float h=p.y+.27+.091*p.x*p.x-1.6*smoothstep(launch-.03,launch+.18,phase);
    vec2 uv=vec2(p.x,p.y+.13*phase);
    float starscape=stars(uv,17.,.966)+stars(uv,43.,.911)*.94;
    float dust=cloud(uv*1.45+5.)*.9+cloud(uv*5.)*.3;
    float g=exp(-3.8*abs(uv.y-.64*uv.x-.52+dust*.42));
    vec3 rgb=vec3(.001,.002,.009)+vec3(.031,.055,.13)*(dust*dust)*g;
    rgb+=vec3(.59,.78,1.)*starscape+vec3(.11,.25,.6)*exp(-h*h*83.);
    vec2 water=vec2(p.x*3.1,-sqrt(max(.0,-h))*6.);
    water.x+=.7*water.y+.12*clock;
    float c1=cloud(water*.51),c2=cloud(water*1.8+c1),c3=cloud(water*5.2-c2);
    float bank=smoothstep(.39,.73,c1*.46+c2*.32+c3*.24);
    float coast=cloud(water*.82-28.);
    float night=1.-smoothstep(-2.,1.61,p.x+h);
    vec3 ground=mix(vec3(.002,.021,.063),vec3(.041,.15,.25),coast);
    vec3 earth=mix(ground,vec3(.53,.69,.79),bank*.82);
    earth*=.044+.86*night;
    earth+=vec3(.55,.21,.03)*step(.81,cloud(water*9.))*smoothstep(.66,.93,coast)*(1.-bank)*(1.-night);
    rgb=mix(rgb,earth*(.67+.27*exp(h*1.9)),1.-smoothstep(-.008,.009,h));
    rgb+=vec3(.024,.23,.71)*exp(-abs(h)*13.)+vec3(.21,.76,1.)*exp(-abs(h)*74.);
    vec2 q=vec2(p.x+1.09,h-.041);
    float d=length(q);
    rgb+=vec3(1.,.51,.19)*(.106/(.029+d*d*5.)+.52*exp(-abs(q.y)*87.-abs(q.x)*1.61));
    rgb+=vec3(2.,2.,1.7)*(1.-smoothstep(.036,.054,d));
    rgb+=vec3(.12,.27,.54)*smoothstep(launch-.01,launch+.1,phase);
    gl_FragColor=vec4(grade(rgb),1.-smoothstep(launch+.024,launch+.162,phase)); FINAL
  }`];
//#endregion
//#region src/packs/bolide/rock.js
const stone = [`attribute float body;
  varying vec3 localPos,eyePos;
  varying float slot;
  void main(){
    slot=body;
    int i=int(body);
    if(heads[i].w<.012){gl_Position=vec4(0.,0.,2.,1.);return;}
    vec3 pos=position;
    localPos=position;
    float radius=roots[i].w;
    float roll=clock*(1.042+body*.3)+body*12.;
    if(kind==3.)pos*=.94+.006*sin(roll*7.);
    else{
      float lumps=sin(pos.x*8.+pos.z*6.)*cos(pos.y*5.)*.054+sin(8.*pos.y+body)*sin(pos.z*4.+pos.x*3.)*.076;
      lumps+=sin(pos.x*27.)*cos(pos.z*16.)*.027+sin(pos.z*47.)*cos(pos.y*32.)*.021;
      pos*=1.+lumps+vec3(-.041,.09,.04);
      pos.yz=rot(.63*roll)*pos.yz;
      pos.xz=rot(.46*roll)*pos.xz;
      if(kind==1.)pos.y*=1.33;
      if(kind==7.){pos.xz*=.51;pos.y*=1.77;}
    }
    vec4 mv=modelViewMatrix*vec4(heads[i].xyz+pos*radius,1.);
    eyePos=mv.xyz;
    gl_Position=projectionMatrix*mv;
  }`, `varying vec3 localPos,eyePos;
  varying float slot;
  vec2 cells(vec2 p){
    vec2 base=floor(p),f=fract(p);
    float a=3.,b=3.,n=.0;
    for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){
      vec2 k=vec2(float(i),float(j)),r=base+k;
      float u=hash(r),v=hash(r+.43);
      vec2 q=k+vec2(.12+.76*u,.12+.76*v)-f;
      float d=dot(q,q);
      if(d<a){b=a;a=d;n=u;}else if(d<b)b=d;
    }
    return vec2(sqrt(b)-sqrt(a),n);
  }
  void main(){
    int i=int(slot+.2);
    vec3 p=normalize(localPos);
    vec2 xy=(mat3(.7,.47,.2,-.25,1.,.63,.66,.47,-.6)*p).xy;
    vec2 uv=xy*3.21+vec2(p.z*p.y,p.x*p.z)*1.5+slot;
    float waves=cloud(uv*2.17);
    vec3 n=normalize(cross(dFdx(eyePos),dFdy(eyePos)));
    float rim=1.-sat(dot(n,normalize(-eyePos)));
    // The void surface replaces the crust, so it needs no cell search.
    vec3 rgb;
    if(kind==3.){
      rgb=ink*.024+mix(gold,white,rim)*pow(rim,4.)*2.;
      rgb+=gold*pow(.5+.5*sin(p.z*15.+waves*6.+clock),6.)*.047;
    }else{
      float grain=cloud(uv*15.+seed);
      vec2 shard=cells(uv+.22*waves+.12*cloud(uv*6.)+.041*grain);
      float vein=shard.x+.023*(grain-.5);
      float hot=.52+.3*sin(13.*shard.y+clock*2.12)+heat*.48;
      float outer=1.-smoothstep(.001,.027+hot*.072,vein);
      float core=1.-smoothstep(.0,.009+heat*.016,vein);
      float ice=sat(dot(n,normalize(vec3(-.74,-.61,-.3))));
      float shine=pow(sat(dot(n,normalize(vec3(-.6,.64,.42)))),8.);
      rgb=vec3(.046,.037,.037)*(.47+grain)*(.22+waves)*(.46+shard.y)*(.7+.4*n.x);
      rgb+=vec3(.13,.28,.54)*(shine+.44*rim*rim)*(.26+grain);
      rgb+=ink*(.38*outer+exp(-vein*6.)*.8)*hot+gold*(outer*outer*.81+core*2.)*hot*hot;
      rgb+=white*2.68*core*core*hot*hot;
      rgb+=mix(white,ink,.5)*pow(rim,2.)*(.65+heat*2.)+gold*ice*ice*(.31+heat*1.81);
      rgb*=.13+.41*smoothstep(.21,.76,waves)+.23*rim;
      if(kind==1.)rgb+=gold*(shard.y*.77+.5*waves)+white*shine*1.83;
      if(kind==6.)rgb+=white*.74*pow(outer,4.);
      if(kind==7.)rgb+=gold*(heat*1.32+.54);
    }
    gl_FragColor=vec4(grade(rgb),heads[i].w); FINAL
  }`];
const plasma = [`attribute vec2 form;
  varying vec4 param;
  varying float role;
  void main(){
    int i=int(form.x);
    float j=form.y;
    role=j;
    vec4 h=heads[i],root=roots[i];
    if(h.w==0.){gl_Position=vec4(0.,0.,2.,1.);return;}
    float u=uv.x,r=root.w,age=root.z;
    vec3 dir=normalize(tails[i].xyz);
    vec3 e=normalize(cross(dir,vec3(.0,.0,1.))),z=cross(dir,e);
    float brightness=h.w,offset=uv.y*2.-1.;
    float spin=j*2.399+form.x*12.7;
    vec3 pos=h.xyz;
    if(j<5.){
      // A detached bow shock and four rolling plasma sheets.
      float angle=uv.y*TAU;
      float trail=1.5+heat*(8.4+1.48*form.x);
      float body=(u*trail-1.07)*r;
      float cap=sqrt(max(.0,1.-min(body,.0)*min(body,.0)/(1.08*r*1.08*r)));
      float expansion=1.+u*(j*.16-.54)+.046*sin(8.*angle-14.*u+clock*3.);
      float radius=(1.03+j*.096)*r*expansion*cap;
      vec3 center=h.xyz-dir*body;
      center+=vec3(wind.x,0.,wind.y)*.035*u*u+.3*u*e*sin(clock*1.4+j+u*7.);
      float turn=angle+j*.38+u*.36;
      pos=center+radius*(e*cos(turn)+z*sin(turn));
      brightness*=.12+.78*heat;
      param=vec4(u,angle,brightness,j);
    }else if(j<8.){
      // Charged meridians, or cold accretion rings in the void school.
      float a=TAU*u+clock*.33+j*2.;
      float orbit=(kind==3.?1.55:1.42)+(j-5.)*.23;
      float gap=kind==6.?.083*sin(55.*a+sin(a*25.)+floor(clock*26.)):0.;
      float widen=kind==3.?.103:.036;
      vec3 q=vec3(cos(a),0.,sin(a))*(orbit+offset*widen+gap);
      q.yz=rot(kind==3.?.215:.67+.94*j)*q.yz;
      q.xy=rot(.37+.2*sin(clock)+.22*form.x)*q.xy;
      pos+=q*r;
      param=vec4(u,offset,brightness,a);
    }else{
      // Axial filaments. The same normal frame is used for curved and straight paths.
      float side=j-8.,rnd=hash(vec2(j,form.x));
      float a=spin+2.6*u+clock*.89;
      float drift=sin(14.*u-clock*3.7+j)*.11+sin(7.*u+j)*.21;
      float lengthScale=mix(1.38,(4.1+10.*rnd),heat);
      float radius=(1.12+u*(1.41*rnd-.95)+u*drift+.04*offset)*r;
      if(kind==6.)radius+=.083*sin(u*107.+j+floor(clock*28.))*sin(PI*u);
      pos+=-dir*r*(lengthScale*u-.36)+radius*(cos(a)*e+sin(a)*z);
      param=vec4(u,offset,brightness*(.1+.89*heat),rnd);
    }
    gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
  }`, `varying vec4 param;
  varying float role;
  void main(){
    float u=param.x,v=param.y,val=param.z;
    if(val<.015)discard;
    vec3 col;
    if(role<5.){
      float a=v+role,spiral=4.8*u-.74*clock+role;
      vec2 uv=vec2(cos(a),sin(a))*2.7+spiral*vec2(1.,-.7);
      float flow=cloud(uv*1.8+cloud(uv*.78+.23*clock));
      float channel=pow(.5+.5*cos(a*14.+flow*9.+u*4.),3.);
      float fuel=max(0.,flow*.94+.22*channel-u*.69);
      float lum=(.81+channel*.44)*pow(fuel,2.);
      float tip=1.-smoothstep(.0,.18,u);
      float wall=(.009+.31*lum+.018*tip)*(.46+.76*channel);
      val*=wall*(1.-smoothstep(.1,.99,u));
      col=ink*(.71+.72*channel)+gold*(1.5*lum+.44*tip)+white*(lum*lum+.78*tip*tip);
    }else if(role<8.){
      float l=.56+.44*sin(30.*param.w+clock*12.);
      val*=exp(-v*v*4.)*(.54+l);
      col=gold*.78+white*(.22+l*l);
    }else{
      val*=smoothstep(.23,.72,noise2(vec2(u*19.-clock*4.,param.w*21.)))*exp(-v*v*4.)*sat(sin(PI*u)*6.)*(1.-u)*(.27+.67*param.w);
      col=mix(white,gold,u*2.)+ink*.84+gold*1.31;
    }
    gl_FragColor=vec4(grade(col),val); FINAL
  }`];
//#endregion
//#region src/packs/bolide/impact.js
const crater = [`attribute float body;
  varying vec2 ground;
  varying vec4 source;
  void main(){
    source=roots[int(body)];
    if(source.z<0.){gl_Position=vec4(0.,0.,2.,1.);return;}
    ground=position.xy*10.;
    vec3 pos=vec3(source.x+ground.x*source.w,.082,source.y+ground.y*source.w);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
  }`, `varying vec2 ground;
  varying vec4 source;
  void main(){
    float age=source.z;
    float r=length(ground),a=atan(ground.y,ground.x+.0001);
    float n=cloud(ground*1.52),fine=cloud(ground*15.);
    float wall=r+.41*n+.14*fine;
    float wave=1.86*sqrt(age)+age*3.86;
    float fade=(1.-smoothstep(.88,.998,phase))*(1.-smoothstep(8.7,9.94,r));
    float size=1.-smoothstep(1.33,2.4,wall);
    float rim=exp(-abs(wall-2.)*5.);
    float channel=fract(5.41*a+.43*n+.28*fine+.42*sin(a*8.+r*.91));
    float crack=exp(-abs(channel-.5)*53.)*(.25+.75*cloud(ground*1.7));
    float pulse=exp(-abs(r-wave+.24*n)*8.)*(1.-smoothstep(.49,1.66,age));
    float echo=exp(-abs(r-.84*wave-.15*n)*20.)*(1.-smoothstep(.34,1.2,age));
    float heatLoss=exp(-age*.84);
    float radial=1.-smoothstep(.3,5.1,r+n);
    float shine=heatLoss*(.29*radial+2.2*rim+crack*radial*8.);
    float flare=max(0.,2.46-r*.32)*exp(-6.*age);
    vec3 col=vec3(.024,.012,.014)*fine+ink*(heatLoss*size*.64+shine*.62)+gold*(shine*shine*.53+flare);
    col+=pulse*(gold*1.86+white*.42)+white*echo*1.16;
    float alpha=sat(size+.87*rim+crack*radial*4.+pulse+echo+flare+.36*radial*heatLoss);
    alpha*=1.-smoothstep(wave,wave+1.6,wall);
    if(alpha<.006)discard;
    gl_FragColor=vec4(grade(col),alpha*fade); FINAL
  }`];
const shock = [`attribute vec2 form;
  varying vec4 attr;
  void main(){
    vec4 root=roots[int(form.x)];
    if(root.z<0.){gl_Position=vec4(0.,0.,2.,1.);return;}
    float age=max(0.,root.z),j=form.y;
    float v=uv.y*2.-1.,a=uv.x*TAU;
    float u=sin(a*19.+sin(a*8.))*.039+.019*sin(a*42.+age*4.);
    float life=step(0.,root.z)*(1.-smoothstep(.89,.998,phase));
    vec3 pos=vec3(root.x,.04,root.y);
    float rad=1.86*sqrt(age)+age*3.86;
    if(j<3.){
      // Three thin fronts with varying curvature and ionization.
      float bend=(j-.76)*.071;
      float radius=(rad*(1.+bend)+u+v*.086)*root.w;
      pos+=vec3(cos(a)*radius,.21+(.13+u)*j+u,sin(a)*radius);
      life*=(1.-smoothstep(.46,1.55,age))*(1.-.18*j);
    }else if(j<8.){
      // Crown sheets reach their apex and fold back into the pressure front.
      float reach=sat(age*3.1),f=uv.y;
      float height=kind==7.?7.:kind==1.?4.:3.52;
      float k=.22+.68*pow(.5+.5*sin(a*(7.+j)+j*2.+u*12.),3.);
      float y=f*height*reach*k*(1.-smoothstep(.29,1.19,age));
      float rr=(.38+reach*(.24*j+.23)+f*(.92+u+sin(a*4.+j)*.63))*root.w;
      pos+=vec3(rr*cos(a),y*root.w,rr*sin(a));
      life*=1.-smoothstep(.22,.96,age);
    }else{
      // Ballistic threads of displaced mantle or a fluted wall of ice.
      float x=uv.x;
      float A=j*2.399963,rand=hash(vec2(j,seed));
      float h=max(.0,age-.16*rand);
      float tm=mix(max(0.,h-.24),h,x);
      float radius=tm*(2.5+rand*5.)+.17;
      float y=tm*(5.2+5.9*hash(vec2(j+.5,seed)))-7.62*tm*tm;
      float wid=(.011+.028*rand)*sin(x*PI);
      if(kind==1.){
        radius=.31+x*(.8+1.8*rand)*sat(age*4.);
        y=x*(1.55+3.46*hash(vec2(j,seed+7.)))*sat(age*4.);
        wid=.18*(1.-x*x);
      }else if(kind==3.){
        A+=x*5.+age*6.;
        radius=(1.-x)*min(4.5,age*9.);
        y=1.18*sin(PI*x)+.46;
        wid=.032;
      }else if(kind==7.){
        y*=1.53;radius*=.48;
      }
      pos+=vec3(radius*cos(A)-wid*v*sin(A),max(.0,y),radius*sin(A)+wid*v*cos(A))*root.w;
      life*=(1.-smoothstep(kind==1.?1.1:.7,kind==1.?2.3:1.55,age))*smoothstep(.02,.17,y)*smoothstep(.0,.06,h);
    }
    attr=vec4(uv,life,j);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
  }`, `varying vec4 attr;
  void main(){
    float u=attr.x,v=attr.y,a=attr.z,j=attr.w;
    if(a<.003)discard;
    float z=abs(2.*v-1.);
    vec3 c;
    if(j<3.){
      c=gold*1.32+white*.91;
      a*=exp(-z*z*3.9)*(.54+.68*sin(u*133.+j)*sin(u*173.+clock));
    }else if(j<8.){
      float n=cloud(vec2(u*62.,v*3.-clock*4.)+j);
      c=ink+gold*(.29+n)+white*.23;
      a*=.69*(1.-v)*smoothstep(.25,.68,n)*sin(2.31*v+.72);
    }else{
      c=gold*.88+white*(u*u*.82+.16)+ink*.73;
      a*=exp(-z*2.)*smoothstep(.0,.92,u+.14);
      if(kind==1.)a=.57*attr.z*(.21+z*z+v*.34);
    }
    gl_FragColor=vec4(grade(c),max(0.,a)); FINAL
  }`];
const smoke = [`attribute vec4 mote;
  varying vec4 smokeParams;
  varying float life;
  void main(){
    int i=int(mote.x);
    vec4 root=roots[i];
    float q=mote.y,b=mote.z,c=mote.w,a=q*TAU;
    bool skirt=b<.32;
    float delay=skirt?.17*c:.04+.32*c;
    float age=max(0.,root.z-delay),f=sat(age/2.57);
    float heat=exp(-age*(1.85+1.92*q));
    float rr=(1.-exp(-age*3.))*(.21+b*2.47)+.34*f;
    float rise=age*(3.92-.67*age)*(.48+.69*c);
    if(b>.32&&b<.48){rr*=.34;rise*=.15+1.8*(b-.32);}
    if(kind==7.){rr*=.56;rise*=1.38;}
    if(kind==3.){rr=4.*(1.-sat(age*.67));rise*=.5;a+=age*3.;}
    if(skirt){
      rr=(1.61*sqrt(age)+3.36*age)*(.8+.24*c);
      rise=.13+age*(.18+.65*b);
    }
    vec3 p=vec3(root.x,.12,root.y)+vec3(rr*cos(a),rise,rr*sin(a))*root.w;
    p.xz+=wind*age*age*(.036+.052*c);
    float rad=(.33+1.82*sqrt(age))*(.54+.64*q)*root.w*(skirt?.77:1.);
    vec4 mv=modelViewMatrix*vec4(p,1.);
    mv.xy+=rot(13.*b+.51*age)*(position.xy*rad)*length(modelViewMatrix[0].xyz);
    smokeParams=vec4(uv,heat,c+age*.061);
    life=smoothstep(.0,.087,age)*(1.-smoothstep(skirt?.64:1.1,skirt?1.86:3.26,age))*(1.-smoothstep(.87,.998,phase));
    gl_Position=projectionMatrix*mv;
  }`, `varying vec4 smokeParams;
  varying float life;
  void main(){
    if(life<.001)discard;
    vec2 p=smokeParams.xy*2.-1.;
    float d=dot(p,p);
    if(d>1.)discard;
    float heat=smokeParams.z;
    vec2 uv=p*2.+smokeParams.w*11.;
    float shape=cloud(uv+cloud(uv*1.5+clock*.16));
    float detail=cloud(uv*3.7+shape*1.21);
    float n=.66*shape+.34*detail;
    float alpha=smoothstep(.01,.65,1.-d+n*1.03-.62)*(1.-d*.83);
    float light=sat(.74*shape+.28*detail+.36*p.y);
    vec3 soot=mix(vec3(.029,.025,.039),vec3(.19,.178,.184),light*light);
    vec3 flame=ink*(.16+1.55*n)+gold*(.6+n*n*4.)+white*pow(sat(n),3.)*3.1;
    vec3 col=soot+flame*heat*(1.+heat*1.4)+ink*.26*light*sqrt(heat);
    gl_FragColor=vec4(grade(col),alpha*life*.82); FINAL
  }`];
//#endregion
//#region src/packs/bolide/debris.js
const sparks = [`attribute vec4 mote;
  varying vec4 glyph;
  varying float heatValue;
  void main(){
    int i=int(mote.x);
    vec4 head=heads[i],root=roots[i];
    float q=mote.y,b=mote.z,c=mote.w,a=q*TAU;
    vec3 dir=normalize(tails[i].xyz);
    vec3 e=normalize(cross(dir,vec3(0.,0.,1.))),z=cross(dir,e);
    vec3 p=head.xyz,velocity=dir;
    float size=0.,life=0.,stroke=0.,type=0.;
    if(root.z<0.){
      float age=fract(clock*(.44+b*1.72)+c);
      float cap=.69+b*.45;
      vec3 radial=cos(a)*e+sin(a)*z;
      float reach=age*(3.3+6.6*b)*mix(.27,1.,heat);
      p+=root.w*(radial*(cap+age*(.46+b*1.06))-dir*(reach-.38));
      p.xz+=wind*.041*age*age;
      size=root.w*(.019+.061*c*c);
      life=head.w*sat(sin(PI*age)*5.)*(1.-age)*(.08+.92*heat);
      stroke=(.13+.44*b*b)*heat;
      if(c>.91){size*=1.8;stroke=.0;type=1.;}
      heatValue=1.-age;
    }else{
      float age=max(0.,root.z-c*.17);
      float speed=1.84+7.86*b;
      velocity=vec3(speed*cos(a),3.+10.36*c*c,speed*sin(a));
      if(kind==7.){velocity.xz*=.59;velocity.y*=1.32;}
      if(kind==3.){a+=age*3.4;velocity.xz=vec2(cos(a),sin(a))*(6.-4.2*age);}
      p=vec3(root.x,.12,root.y)+velocity*age*root.w;
      p.xz+=wind*.065*age*age;
      p.y-=7.61*age*age*root.w;
      velocity.y-=15.22*age;
      size=(.021+.075*q*q)*root.w;
      life=smoothstep(.0,.076,age)*smoothstep(.0,.24,p.y)*(1.-smoothstep(.86,.99,phase));
      stroke=.061*length(velocity)*(.24+.67*b);
      heatValue=exp(-age*1.52);
      if(b>.842){size*=2.9;stroke=0.;type=1.;}
    }
    vec4 mv=modelViewMatrix*vec4(p,1.);
    vec2 d=(mat3(modelViewMatrix)*velocity).xy;
    float theta=atan(d.y,d.x+.0001);
    if(type>.5)theta+=clock*(4.+12.*b);
    mv.xy+=rot(theta)*(position.xy*vec2(stroke+size,size))*length(modelViewMatrix[0].xyz);
    glyph=vec4(uv,life,type);
    gl_Position=projectionMatrix*mv;
  }`, `varying vec4 glyph;
  varying float heatValue;
  void main(){
    if(glyph.z<.002)discard;
    vec2 p=glyph.xy*2.-1.;
    float d=length(p);
    vec3 col;
    float a=glyph.z;
    if(glyph.w<.5){
      col=mix(ink*1.71+gold*.58,white*2.7+gold,heatValue);
      a*=exp(-p.y*p.y*5.)*(1.-smoothstep(.19,1.,d));
    }else{
      float k=max(length(p*vec2(.7,1.)),max(abs(p.y+p.x*.39),abs(p.x-p.y*.27)*.73));
      if(k>.63)discard;
      col=vec3(.039,.025,.02)+heatValue*(ink*.32+gold*1.92*smoothstep(.38,.62,k));
      col+=vec3(.068,.086,.128)*step(.15,p.x+p.y);
    }
    gl_FragColor=vec4(grade(col),a); FINAL
  }`];
const glow = [`attribute float body;
  varying vec4 shape;
  void main(){
    int i=int(body);
    vec4 head=heads[i],root=roots[i];
    float age=root.z;
    vec3 p=age<.0?head.xyz:vec3(root.x,.68*root.w,root.y);
    vec4 center=modelViewMatrix*vec4(p,1.);
    float size=age<.0?3.9:7.6+7.3*sat(age*4.);
    center.xy+=position.xy*size*root.w*length(modelViewMatrix[0].xyz);
    shape=vec4(uv,age,head.w);
    gl_Position=projectionMatrix*center;
  }`, `varying vec4 shape;
  void main(){
    vec2 p=shape.xy*2.-1.;
    float d=length(p),age=shape.z;
    vec3 col;
    if(age<0.){
      float intensity=.056*exp(-5.*d*d)+.088*exp(-abs(d-.52)*7.);
      col=(ink*.72+gold*.79)*intensity*(.28+1.91*heat)*shape.w;
      if(kind==3.)col*=smoothstep(.38,.51,d);
    }else{
      float flare=exp(-age*7.9);
      float beam=exp(-abs(p.y)*93.-p.x*p.x*5.);
      float rays=pow(abs(cos(atan(p.y,p.x+.0001)*7.)),24.)*exp(-d*7.);
      col=(white*exp(-d*d*22.)*5.7+gold*exp(-d*d*4.)*2.+white*beam*3.+gold*rays*1.71)*flare;
      col+=ink*exp(-age*1.86-d*d*3.)*.86;
    }
    gl_FragColor=vec4(grade(col),1.-smoothstep(.69,1.,d)); FINAL
  }`];
//#endregion
//#region src/packs/bolide/shaders.js
const common = `
  uniform vec3 ink,gold,white;
  uniform vec4 heads[9],roots[9],tails[9];
  uniform vec2 wind;
  uniform float clock,phase,launch,seed,heat,kind,look,detail,swirl;
  const float TAU=6.28318530718,PI=3.14159265359;
  float noise2(vec2 p){
    vec2 i=floor(p),u=fract(p);u*=u*(3.-2.*u);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),u.x),u.y);
  }
  float cloud(vec2 p){
    mat2 w=mat2(1.58,1.31,-1.31,1.58);
    float v=.56*noise2(p);p=w*p+.71;
    v+=.26*noise2(p);p=w*p-1.11;
    v+=.124*noise2(p);
    if(detail>.5)v+=.056*noise2(w*p);
    return v;
  }
  vec3 grade(vec3 col){
    if(look==1.)return .85*mix(col,vec3(dot(col,vec3(.26,.64,.1))),.16);
    if(look==2.)return col*1.12;
    if(look==3.)return floor(col*7.+.44)/7.;
    return col;
  }
`;
function pass(label, pair, order, add = false, write = false) {
	return {
		label,
		vertex: common + pair[0],
		fragment: common + pair[1].replace("FINAL", ""),
		order,
		add,
		write
	};
}
const sky = pass("Orbital horizon", skyPass, -1);
const mantle$1 = pass("Ablating mantle", stone, 6, false, true);
const trail = pass("Mach sheath", plasma, 3, true);
const disc = pass("Impact glass", crater, 1);
const pressure = pass("Pressure front", shock, 5, true);
const field = pass("Elemental corona", corona, 6, true);
const cloud = pass("Turbulent cloud", smoke, 4);
const ejecta = pass("Ejecta", sparks, 6);
const flash = pass("Air glow", glow, 7, true);
//#endregion
//#region src/packs/bolide/index.js
function instances(base, attribute, size, values) {
	return instancedFromOwned(base, values.length / size, { [attribute]: [values, size] });
}
const rockProfiles = /* @__PURE__ */ new Map();
const subdivisions = [
	17,
	12,
	8,
	5
];
function mantle(lod, bodies) {
	const detail = subdivisions[lod];
	let samples = rockProfiles.get(detail);
	if (!samples) {
		const base = new T.IcosahedronGeometry(1, detail);
		samples = Object.entries(base.attributes).map(([name, { array, itemSize }]) => ({
			name,
			array,
			itemSize
		}));
		base.dispose();
		if (detail !== void 0) rockProfiles.set(detail, samples);
	}
	const geometry = new T.InstancedBufferGeometry();
	for (const { name, array, itemSize } of samples) geometry.setAttribute(name, new T.Float32BufferAttribute(array, itemSize));
	geometry.instanceCount = bodies.length;
	geometry.setAttribute("body", new T.InstancedBufferAttribute(new Float32Array(bodies), 1));
	return geometry;
}
function motes(paths, density, count, minimum, seed) {
	const rng = lcg(seed);
	const counts = paths.map((path, i) => Math.max(minimum, Math.round(density * count * (i === 0 ? 1 : path.radius * .49))));
	const data = new Float32Array(counts.reduce((sum, n) => sum + n, 0) * 4);
	let cursor = 0;
	for (let i = 0; i < counts.length; i++) for (let j = 0; j < counts[i]; j++) {
		data[cursor++] = i;
		data[cursor++] = rng();
		data[cursor++] = rng();
		data[cursor++] = rng();
	}
	return instances(new T.PlaneGeometry(1, 1), "mote", 4, data);
}
function bolide(group, s) {
	const paths = flights(s), n = paths.length, type = family(s), id = s.variant;
	const lod = s.lod | 0, detail = lod <= 1, many = n > 4, level = detail ? 1 : .64;
	const U = (value) => ({ value }), vectors = () => Array.from({ length: 9 }, () => new T.Vector4());
	const [ink, gold, white] = s.colors.map((c) => new T.Color(c));
	const heads = vectors(), tails = vectors(), roots = vectors();
	const uniforms = {
		ink: U(ink),
		gold: U(gold),
		white: U(white),
		heads: U(heads),
		tails: U(tails),
		roots: U(roots),
		wind: U(new T.Vector2()),
		clock: U(0),
		phase: U(0),
		launch: U(s.cine.launch),
		kind: U(type),
		seed: U(s.seed % 947 * .031),
		heat: U(0),
		look: U({
			natural: 1,
			stylized: 2,
			toon: 3
		}[s.style] || 0),
		detail: U(detail ? 1 : 0),
		showSky: U(1),
		swirl: U(s.turbulence ?? 1)
	};
	function draw(g, layer) {
		const { label, order, add, write, vertex, fragment } = layer;
		const material = fxMaterial({
			uniforms,
			side: write ? T.FrontSide : T.DoubleSide,
			transparent: true,
			forceSinglePass: true,
			depthWrite: write,
			depthTest: layer !== sky,
			blending: add ? T.AdditiveBlending : T.NormalBlending,
			chunks: [
				"sat",
				"rot",
				"hash21_a"
			],
			vertex,
			fragment
		});
		const mesh = new T.Mesh(g, material);
		mesh.name = "Bolide / " + label;
		mesh.renderOrder = order;
		mesh.frustumCulled = false;
		group.add(mesh);
		return mesh;
	}
	const sky$1 = draw(new T.PlaneGeometry(2, 2), sky);
	sky$1.onBeforeRender = (renderer, scene) => {
		uniforms.showSky.value = scene.background === null && scene.fog === null ? 0 : 1;
	};
	const slot = paths.map((_, i) => i), byBody = (base) => instances(base, "body", 1, slot);
	const stoneMesh = draw(mantle(lod, slot), mantle$1);
	const extra = type === 3 || type === 5 || type === 6;
	const streams = [], fronts = [];
	for (let i = 0; i < n; i++) {
		const main = i === 0 || type === 2;
		for (let j = 0; j < (main && detail ? 5 : 3); j++) streams.push(i, j);
		if (extra) for (let j = 5; j < 8; j++) streams.push(i, j);
		for (let j = 0; j < (main ? Math.floor(level * 14) : 4); j++) streams.push(i, 8 + j);
		for (let j = 0; j < (main ? Math.floor(level * 39) : 11); j++) fronts.push(i, j);
	}
	const trail$1 = draw(instances(new T.PlaneGeometry(1, 1, detail ? 56 : 28, many ? 9 : detail ? 22 : 14), "form", 2, streams), trail);
	const disc$1 = draw(byBody(new T.PlaneGeometry(2, 2)), disc);
	const front = draw(instances(new T.PlaneGeometry(1, 1, detail ? 186 : 94, 7), "form", 2, fronts), pressure);
	if (extra || type === 1 || type === 7) {
		const strands = [];
		for (let i = 0; i < n; i++) {
			const count = type === 6 ? 3 : i === 0 ? type === 3 ? 17 : 11 : 3;
			for (let j = 0; j < count; j++) strands.push(i, j);
		}
		draw(instances(new T.PlaneGeometry(1, 1, detail ? 52 : 24, 2), "form", 2, strands), field);
	}
	const density = s.density ?? 1, seed = s.seed || id + 1;
	const ash = draw(motes(paths, density, 78, 4, seed), cloud);
	draw(motes(paths, density, 1560, 18, seed), ejecta);
	const burst = draw(byBody(new T.PlaneGeometry(1, 1)), flash);
	burst.material.depthTest = false;
	const blast = eruption(group, s);
	const launch = s.cine.launch, hit = s.cine.hit, lastHit = Math.max(...paths.map((p) => p.hit));
	const head = [], previous = [];
	return (t, wx = 0, wz = 0) => {
		const p = t / s.duration;
		uniforms.clock.value = t;
		blast(t - hit * s.duration, p);
		uniforms.phase.value = p;
		uniforms.heat.value = T.MathUtils.smoothstep(p, launch - .04, launch + .18);
		uniforms.wind.value.set(wx, wz).multiplyScalar(uniforms.swirl.value);
		sky$1.visible = p < launch + .162;
		trail$1.visible = stoneMesh.visible = p < lastHit + .026;
		ash.visible = front.visible = disc$1.visible = p >= hit;
		const prevTime = Math.max(0, p - .011);
		for (let i = 0; i < n; i++) {
			const path = paths[i], age = t - path.hit * s.duration;
			const [x, y, z] = headAt(s, p, path, head);
			const [a, b, c] = headAt(s, prevTime, path, previous);
			let alpha = unit(1 - age * 7);
			if (i && type === 4) alpha *= T.MathUtils.smoothstep(p, launch + .125, launch + .175);
			heads[i].set(x, y, z, alpha);
			roots[i].set(path.x, path.z, age, path.radius);
			const l = Math.max(1e-4, Math.hypot(x - a, y - b, z - c));
			tails[i].set((x - a) / l, Math.min(-.1, (y - b) / l), (z - c) / l, l);
		}
	};
}
//#endregion
//#region src/reactions/shore.js
const U = (value) => ({ value });
const bank = `
  uniform float age,offset,fade;
  uniform vec2 momentum;
  uniform vec3 hot;
  float waterDepth(vec2 p){
    return offset-p.x+.074*sin(6.*p.y)+.045*sin(15.*p.y);
  }
  float wet(vec2 p){return smoothstep(-.09,.09,waterDepth(p));}
`;
function draw(root, label, geometry, { uniforms, vertex, fragment }, order) {
	const material = fxMaterial({
		uniforms,
		chunks: [
			"hash21_a",
			"noise2d",
			"tau"
		],
		vertex: bank + vertex,
		fragment: bank + fragment,
		side: T.DoubleSide,
		transparent: true,
		depthWrite: false,
		forceSinglePass: true
	});
	const mesh = new T.Mesh(geometry, material);
	mesh.frustumCulled = false;
	mesh.name = label;
	mesh.renderOrder = order;
	root.add(mesh);
	return mesh;
}
function ground(root, uniforms) {
	return draw(root, "Tidal boundary", new T.PlaneGeometry(4.6, 4.6), {
		uniforms,
		vertex: `
    varying vec2 ground;
    void main(){
      ground=position.xy;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(ground.x,0.,ground.y,1.);
    }`,
		fragment: `
    varying vec2 ground;
    void main(){
      float r=length(ground),d=waterDepth(ground);
      if(r>2.3||d<-.21)discard;
      float time=max(age,0.);
      float rings=r*23.-time*19.;
      float grain=noise(ground*vec2(12.,37.)+vec2(age*.19,age*1.22));
      float ripple=noise(ground*vec2(6.,16.)+grain*.19-age*.24);
      float depth=d+.021*sin(ground.y*29.-age*3.2)+.066*(grain-.5);
      float power=smoothstep(.0,.075,age)*(1.-smoothstep(.59,1.98,age));
      float distanceToWave=r-(2.22-2.22*exp(-2.66*time))+.049*ripple;
      float crest=exp(-19.*abs(distanceToWave))*power;
      float wash=exp(-44.*abs(distanceToWave+.16))*power;
      float foam=smoothstep(.22,.75,grain+.24*sin(rings));
      float lip=exp(-18.*abs(depth));
      float reflections=smoothstep(.67,.99,ripple+.22*grain+.073*sin(rings));
      vec3 water=mix(vec3(.004,.016,.047),vec3(.041,.276,.371),clamp(.65*ripple+.31*power,0.,1.));
      vec3 ice=vec3(.69,1.08,1.39);
      water+=ice*(.085*reflections+lip*(.13+.54*foam)+crest*(.64+.65*foam)+wash*.33);
      water+=hot*exp(-2.3*r-3.1*abs(age))*(.51+1.49*reflections);
      float scorch=exp(-8.*abs(depth+.042))*step(0.,age)*exp(-time*1.23);
      float front=smoothstep(-.088,.036,depth);
      vec3 rock=vec3(.01,.014,.021)+hot*(.26+grain)*scorch;
      vec3 col=mix(rock,water,front);
      float alpha=max(.98*front,smoothstep(-.21,-.055,d)*power);
      gl_FragColor=vec4(col,alpha*fade*(1.-smoothstep(1.77,2.29,r)));
    }`
	}, 6);
}
function curtain(root, uniforms, sectors, compact) {
	const data = sectors.flatMap((s) => [s.angle, s.wet]);
	return draw(root, "Shore crown", instancedPlane({
		count: sectors.length,
		segX: compact ? 13 : 14,
		segY: compact ? 6 : 14,
		attributes: { sector: [data, 2] }
	}), {
		uniforms,
		vertex: `
    attribute vec2 sector;
    uniform float span;
    varying vec3 water;
    varying vec3 viewPoint;
    varying float energy;
    void main(){
      float v=uv.y,a=sector.x+span*(uv.x-.5);
      vec2 dir=vec2(cos(a),sin(a));
      float momentumGain=.92+.22*dot(dir,momentum);
      float k=.5+.5*sin(a*6.+.61*sin(a*13.));
      float flute=.55+.43*k+.128*sin(a*17.)+.052*sin(61.*a);
      float h=max(0.,age-.012);
      float lift=clamp(h*(3.92-3.45*h),0.,1.);
      float reach=1.-exp(-h*3.22);
      float lip=.78*pow(v,3.)*lift;
      float r=.37+.73*reach+.11*v*reach+lip*flute-.14*sin(v*4.)*lift;
      float roll=a+.12*sin(4.*a+v*4.)*v*lift;
      vec2 edge=vec2(cos(roll),sin(roll))*r+momentum*(.21*lift*v*v);
      float y=sin(v*1.87)*lift*flute*momentumGain*.96;
      vec3 p=vec3(edge.x,y,edge.y);
      vec4 view=modelViewMatrix*vec4(p,1.);
      viewPoint=view.xyz;
      water=vec3(a,v,k);
      energy=wet(dir*.77)*(.67+.33*sector.y)*smoothstep(.014,.09,age)*(1.-smoothstep(.48,1.12,h));
      gl_Position=projectionMatrix*view;
    }`,
		fragment: `
    varying vec3 water;
    varying vec3 viewPoint;
    varying float energy;
    void main(){
      if(energy<.012)discard;
      float u=water.x,v=water.y;
      vec2 p=vec2(sin(u),cos(u));
      float n=noise(p*27.+v*3.-age*4.);
      float f=noise(p*84.+v*12.+.73*n);
      float lace=n*.68+.41*f;
      float open=smoothstep(.17,.48,lace+.49-v*v*.66);
      float froth=smoothstep(.62,1.05,.44*lace+.74*v);
      float rim=exp(-26.*abs(v-.92+.11*n));
      vec3 normal=normalize(cross(dFdx(viewPoint),dFdy(viewPoint)));
      float edge=pow(1.-clamp(abs(dot(normal,normalize(-viewPoint))),0.,1.),2.);
      float glint=pow(abs(dot(normal,normalize(vec3(.72,.19,.68)))),9.);
      float bubbles=smoothstep(.62,.95,noise(p*114.+v*38.-age*2.));
      vec3 col=mix(vec3(.005,.042,.109),vec3(.036,.4,.52),.61*edge+.47*n);
      col+=hot*(.035+.15*glint)*exp(-1.85*age);
      col+=vec3(.52,1.02,1.16)*(froth*.69+glint*.42+rim*.98+bubbles*.32);
      gl_FragColor=vec4(col,clamp(energy*open*(.6+.39*froth+.31*edge+.18*lace),0.,1.));
    }`
	}, 7);
}
function spray(root, uniforms, seed) {
	const rng = lcg(seed ^ 813), count = 530, data = [];
	for (let i = 0; i < count; i++) data.push(rng() * 2 * Math.PI, rng(), rng(), i % 23 === 0 ? 1 : 0);
	return draw(root, "Salt spray and steam", instancedPlane({
		count,
		attributes: { drop: [data, 4] }
	}), {
		uniforms,
		vertex: `
    attribute vec4 drop;
    varying vec2 q;
    varying vec3 value;
    void main(){
      float a=drop.x,steam=drop.w,h=max(0.,age-.13*drop.y-.069*steam);
      vec2 dir=vec2(cos(a),sin(a));
      float wetness=wet(dir*.77);
      float r=.54+h*(1.11+1.96*drop.z);
      float y=h*(2.14+2.35*drop.y-4.1*h);
      float power=step(.02,y)*(1.-smoothstep(.49,1.19,h));
      float size=.004+.012*drop.z*drop.z;
      if(steam>.5){
        y=h*(.45+.53*drop.z);
        r=.29+drop.y*.58+h*.23;
        size=.23+h*.25;
        power=smoothstep(.03,.34,h)*(1.-smoothstep(.52,1.83,h))*.29;
      }
      vec2 edge=dir*r+momentum*h*(.42+.37*drop.y);
      vec4 eye=modelViewMatrix*vec4(edge.x,max(0.,y),edge.y,1.);
      eye.xy+=position.xy*vec2(1.,mix(1.48,.93,steam))*size*length(modelViewMatrix[0].xyz);
      q=position.xy;
      value=vec3(power*wetness,steam,a);
      gl_Position=projectionMatrix*eye;
    }`,
		fragment: `
    varying vec2 q;
    varying vec3 value;
    void main(){
      if(value.x<.006)discard;
      float d=length(q);
      vec3 col=vec3(.59,1.21,1.57)+hot*.42;
      float alpha=1.-smoothstep(.36,1.,d);
      if(value.y>.5){
        float n=noise(3.2*q+vec2(value.z,-age*1.66));
        float flow=noise(q*7.+2.*n+value.z);
        float cloud=.74*n+.26*flow;
        alpha=1.-smoothstep(.12,1.,d+.66*(.52-cloud));
        col=mix(vec3(.08,.14,.21),vec3(.83,.94,1.),cloud)+hot*(.54*exp(-age*2.7));
      }
      gl_FragColor=vec4(col,alpha*value.x*fade);
    }`
	}, 8);
}
function site(group, { shore, compact, seed, origin, axis, radius, hot }) {
	const root = new T.Group();
	root.name = "Shoreline impact";
	root.position.set(origin.x, .094, origin.z);
	root.scale.setScalar(radius);
	group.add(root);
	const sectors = shoreSectors(shore, compact);
	const uniforms = {
		age: U(0),
		offset: U(shoreOffset(shore)),
		fade: U(1),
		hot: U(hot),
		momentum: U(axis.normalize()),
		span: U(2 * Math.PI / sectors.length)
	};
	ground(root, uniforms);
	const sheet = curtain(root, uniforms, sectors, compact);
	const mist = compact ? null : spray(root, uniforms, seed);
	return (age, opacity) => {
		root.visible = opacity > .001;
		sheet.visible = age > .012 && age < 1.14;
		if (mist) mist.visible = age > 0 && age < 2.1;
		uniforms.age.value = age;
		uniforms.fade.value = opacity;
	};
}
function shoreSolo(group, r) {
	const shore = r.shore ?? 0;
	if (shore <= -1) return () => {};
	const strike = r.cine.hit * r.duration;
	const [x, , z] = headAt(r, r.cine.hit - .01);
	const tick = site(group, {
		shore,
		compact: r.lod >= 2,
		seed: r.seed,
		origin: new T.Vector3(),
		axis: new T.Vector2(-x, -z),
		radius: r.cine.radius * 3.12,
		hot: new T.Color(r.colors[1])
	});
	return (t) => {
		const opacity = T.MathUtils.smoothstep(t / r.duration, .31, .52) * (1 - T.MathUtils.smoothstep(t / r.duration, .91, 1));
		tick(t - strike, opacity);
	};
}
//#endregion
//#region src/packs/bolide/runtime.js
function render(group, s) {
	const fire = bolide(group, s);
	if (s.surfaceResponse !== "shore" || s.mod) return fire;
	const water = shoreSolo(group, s);
	return (t, x, z) => {
		fire(t, x, z);
		water(t, x, z);
	};
}
var runtime_default = definePackRuntime({
	key: "bolide",
	kinds: [defineRuntime({
		kind: "bolide",
		render,
		flat: (ctx, s, t, wx, wz, kit) => drawBolide(ctx, s, t, wx, wz, kit.alpha),
		camera: { head: headAt }
	})]
});
//#endregion
export { runtime_default as default };
