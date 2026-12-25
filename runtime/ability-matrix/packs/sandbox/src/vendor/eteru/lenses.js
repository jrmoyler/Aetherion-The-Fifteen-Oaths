/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import "./registry.js";
import { i as contacts } from "./cameraFrames.js";
//#region src/engine/flat/studyBrush.js
const { PI: PI$2, sin: sin$2, cos: cos$1, min: min$2, max: max$2, floor: floor$1 } = Math;
const turn = 2 * PI$2;
const qualitySteps = [
	1,
	.79,
	.53,
	.34
];
const fract = (x) => x - floor$1(x);
const mix = (a, b, u) => a + (b - a) * u;
function ramp$1(x, a, b) {
	const u = max$2(0, min$2(1, (x - a) / (b - a)));
	return u * u * (3 - 2 * u);
}
const pulse = (time, start, rise, hold, end) => ramp$1(time, start, rise) * (1 - ramp$1(time, hold, end));
function studyBrush(ctx, s, t, wx, wz) {
	const p = t / s.duration, k = s.variant, phase = p * turn;
	const [ink, mid, hot] = s.colors;
	const detail = min$2(s.quality === "eco" ? .53 : 1, qualitySteps[s.lod] ?? 1);
	const particles = detail * min$2(2, s.density);
	const base = ctx.globalAlpha;
	const rand = (i) => fract(sin$2(i * 42.39 + (s.seed ?? s.id) * 17.53) * 10405.91);
	const fade = (a) => {
		ctx.globalAlpha = base * min$2(1, max$2(0, a));
	};
	const add = () => {
		ctx.globalCompositeOperation = "lighter";
	};
	const over = () => {
		ctx.globalCompositeOperation = "source-over";
	};
	function glow(x, y, width, height, color, opacity) {
		if (width < .001 || height < .001 || opacity <= 0) return;
		ctx.save();
		ctx.translate(x, y);
		ctx.scale(width, height);
		const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
		g.addColorStop(0, color);
		g.addColorStop(.4, color + "77");
		g.addColorStop(1, color + "00");
		fade(opacity);
		ctx.fillStyle = g;
		ctx.fillRect(-1, -1, 2, 2);
		ctx.restore();
	}
	function line(color, width, a) {
		fade(a);
		ctx.lineWidth = width;
		ctx.strokeStyle = color;
		ctx.stroke();
	}
	function fill(color, a) {
		fade(a);
		ctx.fillStyle = color;
		ctx.fill();
	}
	function ring(x, y, rx, ry, { angle, color, width, opacity, start = 0, end = turn }) {
		if (rx <= 0 || ry <= 0 || opacity <= 0) return;
		ctx.beginPath();
		ctx.ellipse(x, y, rx, ry, angle, start, end);
		line(color, width, opacity);
	}
	function ray(x, y, dx, dy, { color, width, opacity }) {
		ctx.beginPath();
		ctx.moveTo(x, y);
		ctx.lineTo(x + dx, y + dy);
		line(color, width, opacity);
	}
	function flare(x, y, r, a) {
		glow(x, y, r, r, mid, .71 * a);
		glow(x, y, r * .32, r * .32, hot, a);
		glow(x, y, r * 1.6, r * .037, hot, a);
		glow(x, y, r * .027, r * .72, hot, a * .76);
	}
	function shard(x, y, length, width, { angle, color, opacity }) {
		ctx.save();
		ctx.translate(x, y);
		ctx.rotate(angle);
		ctx.beginPath();
		ctx.moveTo(-length * .76, -width);
		ctx.lineTo(length, -.49 * width);
		ctx.lineTo(.64 * length, width);
		ctx.lineTo(-length, width * .52);
		ctx.closePath();
		fill(color, opacity);
		line(hot, .012, .76 * opacity);
		ctx.beginPath();
		ctx.moveTo(-length * .76, -width);
		ctx.lineTo(length, -.49 * width);
		ctx.lineTo(.64 * length, width);
		fill(hot, .16 * opacity);
		ctx.restore();
	}
	function cinders(x, y, r, h, opacity, count) {
		for (let i = 0; i < particles * count; i++) {
			const u = fract(rand(i) + p * (3 + i % 4)), j = rand(i + 43), d = 2 * rand(i + 12) - 1;
			const xx = x + d * r * (1 + u * .36) + wx * .21 * u * u + .13 * sin$2(i + phase * 3);
			const yy = y + h * u * (.39 + .72 * j) + .19 * r * cos$1(i) - wz * .023 * u;
			const a = opacity * sin$2(PI$2 * u) * (.61 + .38 * cos$1(i + phase * 6));
			if (i % 8 === 0) glow(xx, yy, .13, .13, mid, a);
			ray(xx, yy, .027 * d, .013 + .077 * j, {
				color: i % 4 ? mid : hot,
				width: .014 + .025 * j,
				opacity: a
			});
		}
	}
	return {
		ctx,
		s,
		t,
		wx,
		p,
		k,
		phase,
		detail,
		particles,
		ink,
		mid,
		hot,
		rand,
		add,
		over,
		glow,
		line,
		fill,
		ring,
		ray,
		flare,
		shard,
		cinders
	};
}
//#endregion
//#region src/engine/flat/studies.js
const { PI: PI$1, sin: sin$1, cos, sqrt, abs, min: min$1, max: max$1, exp: exp$1, floor } = Math;
const sides = [-1, 1];
const wardRadii = [
	3.78,
	2.52,
	3.52,
	3,
	3.03,
	2.36
];
const wardHeights = [
	.12,
	2.94,
	.08,
	.23,
	.09,
	2.93
];
const flameSpans = [
	1.93,
	1.22,
	4.1,
	2.96,
	2.54,
	1.73
];
const flameHeights = [
	4.75,
	5.62,
	3.54,
	2.44,
	4.97,
	1.91
];
const flameHeat = [
	.54,
	.56,
	1,
	.83,
	.44,
	.87
];
function drawStudy(ctx, s, t, wx, wz, form) {
	const brush = studyBrush(ctx, s, t, wx, wz);
	if (form === "ward") ward(brush);
	else if (form === "water") water(brush);
	else if (brush.k < 6) furnace(brush);
	else fire(brush);
}
const lattices = /* @__PURE__ */ new Map();
function wardLattice(kind) {
	if (lattices.has(kind)) return lattices.get(kind);
	const cells = [], step = kind === 2 ? .52 : .83;
	for (let row = 0; row < 6; row++) for (let col = -5; col <= 5; col++) {
		const x = (col + row % 2 * .5) * step * 1.35, y = wardHeights[kind] + row * (kind === 2 ? 1.38 : .97);
		const points = [];
		for (let j = 0; j <= 6; j++) {
			const angle = turn * (j + .5) / 6, dx = x + step * .78 * cos(angle);
			points.push(dx, y + step * (kind === 2 ? 1.75 : .79) * sin$1(angle) - dx * dx * .045);
		}
		cells.push({
			x,
			y,
			points
		});
	}
	lattices.set(kind, cells);
	return cells;
}
function ward({ ctx, s, t, wx, p, k, phase, particles, ink, mid, hot, rand, add, over, glow, line, fill, ring, ray, flare, shard }) {
	const bloom = ramp$1(p, .07, .37), shield = bloom * (1 - ramp$1(p, .8, .93));
	const R = wardRadii[k], Y = wardHeights[k];
	const full = k === 1 || k === 5;
	add();
	const seal = pulse(p, 0, .135, .81, .99);
	glow(0, 0, R * 1.24, .81, mid, .27 * seal);
	for (let i = 0; i < 3; i++) ring(0, .06, R * (1 - .086 * i), .71 - i * .06, {
		angle: 0,
		color: i === 0 ? hot : mid,
		width: .019 - i * .004,
		opacity: seal * .76,
		start: 0,
		end: turn * seal
	});
	for (let i = 0; i < 18; i++) {
		const a = i * turn / 18 + t * .18, x = cos(a) * R * .91, y = .72 * sin$1(a);
		ctx.save();
		ctx.translate(x, y);
		ctx.rotate(a + .12);
		ctx.beginPath();
		ctx.moveTo(0, .15);
		ctx.lineTo(.1, 0);
		ctx.lineTo(0, -.15);
		ctx.lineTo(-.1, 0);
		ctx.closePath();
		line(i % 3 ? mid : hot, .019, seal);
		ctx.restore();
	}
	const edge = (full ? 2 * R : k === 3 || k === 4 ? 4.14 : R) * bloom + Y - (full ? R : 0);
	if (shield > .001) {
		ctx.save();
		ctx.beginPath();
		ctx.rect(-R * 1.4, -1, 2.8 * R, edge + 1);
		ctx.clip();
		if (k === 3) for (let i = 0; i < 14; i++) {
			const a = i * turn / 14, x = 3.17 * cos(a), z = .64 * sin$1(a), h = 2.22 + 1.23 * sin$1(a * 3 + t * .82);
			ctx.beginPath();
			ctx.moveTo(0, .1);
			ctx.bezierCurveTo(x * .93, -.33 + z, x * 1.06, h * .47, x * .81, h + z * .51);
			ctx.bezierCurveTo(x * .16, h - .24, 0, .84, 0, .1);
			fill(mid, .083 * shield);
			line(i % 2 ? hot : mid, .023, shield * .54);
			flare(x * .81, h + z * .51, .25, shield * .62);
		}
		else if (k === 4) for (let i = -2; i <= 2; i++) {
			const x = i * 1.28, h = 3.74 - .53 * abs(i);
			ctx.beginPath();
			ctx.moveTo(x - .58, 0);
			ctx.lineTo(x - .63, h - .53);
			ctx.lineTo(x, h);
			ctx.lineTo(x + .63, h - .53);
			ctx.lineTo(x + .58, 0);
			ctx.closePath();
			over();
			fill("#130d1c", .85 * shield);
			add();
			line(mid, .05, shield);
			for (let j = 0; j < 5; j++) {
				const y = .32 + j * .52;
				ray(x - .45, y, .87, .19, {
					color: ink,
					width: .045,
					opacity: shield
				});
				glow(x, y, .49, .084, mid, shield * .73);
			}
		}
		else {
			const grad = ctx.createRadialGradient(0, Y, 0, 0, Y, R);
			for (const [u, c] of [
				[0, ink + "0f"],
				[.7, mid + "25"],
				[.96, mid + "5c"],
				[1, hot + "ab"]
			]) grad.addColorStop(u, c);
			ctx.beginPath();
			ctx.arc(0, Y, R, 0, full ? turn : PI$1);
			ctx.closePath();
			fill(grad, shield);
			line(hot, .018, shield * .86);
			ctx.save();
			ctx.clip();
			if (k === 0 || k === 2) {
				const hit = exp$1(-abs(p - .56) * 16);
				for (const { x, y, points } of wardLattice(k)) {
					ctx.beginPath();
					for (let index = 0; index < points.length; index += 2) ctx.lineTo(points[index], points[index + 1]);
					line(mid, .014, shield * (.25 + .7 * hit));
					glow(x, y, .081, .081, hot, shield * .82);
				}
			} else if (k === 5) {
				for (let j = 1; j <= 6; j++) ring(0, Y, j * .355, j * .355, {
					angle: 0,
					color: j % 2 ? mid : hot,
					width: .018,
					opacity: shield * .85
				});
				for (let j = 0; j < 58; j++) {
					const a = j * turn / 58 + t * .19;
					ray(1.37 * cos(a), Y + 1.37 * sin$1(a), .58 * cos(a), .58 * sin$1(a), {
						color: mid,
						width: .022,
						opacity: shield
					});
				}
				glow(0, Y, .45, 1.22, hot, shield);
			}
			for (let i = 0; i < 7; i++) {
				const a = i * .83 + phase * 1.15;
				for (let j = 0; j < 5; j++) ring(0, Y, R - .1 - j * .02, R - .12 - j * .05, {
					angle: .22,
					color: hot,
					width: .078,
					opacity: shield * (.21 - j * .034),
					start: a,
					end: a + .56
				});
			}
			ctx.restore();
			if (k === 1) for (const d of sides) ring(0, Y, R * 1.4, R * .44, {
				angle: d * .68,
				color: mid,
				width: .032,
				opacity: shield
			});
		}
		ctx.restore();
		if (p < .37) {
			glow(0, edge, 2.14, .23, hot, .8);
			ring(0, edge, max$1(.02, sqrt(max$1(0, R * R - (edge - Y) ** 2))), .28, {
				angle: 0,
				color: hot,
				width: .046,
				opacity: .74
			});
		}
	}
	for (const [i, e] of s.contacts.entries()) {
		const [x, y] = e.point, age = (p - e.at) * s.duration, d = i ? 1 : -1;
		if (age < 0 && age > -.36) {
			const h = -age * 18;
			glow(x + d * h, y + h * .68, .48, .41, hot, .92);
			ray(x + d * h, y + h * .68, d * 1.46, 1, {
				color: hot,
				width: .064,
				opacity: .83
			});
		}
		if (age >= 0) {
			const f = exp$1(-age * 8);
			flare(x, y, 2.1, f);
			ring(x, y, age * 5, age * 5, {
				angle: .1,
				color: hot,
				width: .042,
				opacity: f
			});
			if (k === 5 && i === 1) ray(x + age * 12, y + age * 6, 1.21, .57, {
				color: hot,
				width: .055,
				opacity: 1
			});
		}
	}
	if (p > .8) for (let i = 0; i < 85 * particles; i++) {
		const u = (p - .8) * 5, a = rand(i) * turn, q = R * (.45 + .53 * rand(i + 109) + u * .82);
		const x = cos(a) * q + wx * .21 * u, y = Y + (full ? sin$1(a) : abs(sin$1(a))) * q + u * (2 * rand(i + 77) - 2 * u);
		if (k === 3) glow(x, y, .08, .08, hot, 1 - u);
		else shard(x, y, .04 + .146 * rand(i + 8), .07 + .16 * rand(i + 37), {
			angle: a + u * 5,
			color: mid,
			opacity: .67 * (1 - u)
		});
	}
}
const streamProfiles = /* @__PURE__ */ new Map();
function streamProfile(samples) {
	if (streamProfiles.has(samples)) return streamProfiles.get(samples);
	const rows = Array.from({ length: samples + 1 }, (_, m) => {
		const u = m / samples, fall = sin$1(u * PI$1);
		return {
			u,
			fall,
			width: sqrt(fall)
		};
	});
	streamProfiles.set(samples, rows);
	return rows;
}
function water({ ctx, s, t, wx, p, k, phase, detail, particles, ink, mid, hot, rand, add, over, glow, line, fill, ring, ray, flare, shard }) {
	add();
	const first = (s.cine?.hit ?? 1) * s.duration, second = (s.cine?.wave ?? 1) * s.duration;
	const age = t - first, delay = t - second;
	function stream(path, strength, spread, jet = false) {
		if (strength < .001) return;
		const samples = jet ? floor(11 + detail * 21) : floor(32 + detail * 53);
		const strands = jet ? floor(3 + 5 * detail) : floor(5 + 11 * detail);
		const profile = streamProfile(samples);
		for (let j = 0; j < strands; j++) {
			const f = j / (strands - 1), edge = j === 0 || j === strands - 1;
			ctx.beginPath();
			for (let m = 0; m <= samples; m++) {
				const { u, fall, width } = profile[m], h = (f - .5) * spread * width;
				const wave = (sin$1(u * 33 - 4 * phase + j) + .48 * cos(u * 63 - 6 * phase)) * fall * s.turbulence;
				const [x, y] = path(u, h + .063 * wave);
				ctx.lineTo(x, y + .046 * wave);
			}
			line(edge || j % 4 === 0 ? hot : mid, edge ? .028 : j % 4 === 0 ? .016 : .153, (edge ? .52 : .102) * strength);
		}
		for (let i = 0; i < (jet ? 50 : 148) * particles; i++) {
			const u = fract(rand(i) + phase / PI$1), f = rand(i + 59) - .5;
			const [x, y] = path(u, f * spread * 1.36 * sqrt(sin$1(u * PI$1)));
			const r = .009 + .031 * rand(i + 101);
			ray(x + .1 * wx * f, y + .22 * sin$1(i), .012, .03 * sin$1(i * .21), {
				color: hot,
				width: r,
				opacity: strength * .76 * sin$1(PI$1 * u)
			});
		}
	}
	glow(0, .28, 4.7, 1.48, mid, .29);
	for (let i = 0; i < 7; i++) {
		const u = fract(i / 7 + phase / PI$1), q = .86 + 3.46 * u;
		ring(0, .02, q, q * .21, {
			angle: 0,
			color: hot,
			width: .014,
			opacity: .32 * sin$1(PI$1 * u)
		});
	}
	if (k >= 6) {
		const open = pulse(p, 0, s.cine.launch, s.cine.hit, s.cine.wave + .11);
		for (let j = -1; j <= 1; j++) stream((u, h) => {
			const wave = sin$1(u * PI$1), x = (u - .5) * 7.3, a = turn * u + t * 1.6 + j * 2.09;
			if (k === 6) return [3.39 * u * cos(a) + h, .32 + wave * (1.71 + h)];
			if (k === 7) return [x + .57 * sin$1(a), .12 + wave * (4.32 + h) + j * .34];
			if (k === 8 || k === 13) return [2 * j + h + cos(a) * u, .13 + u * (1 + .28 * j + 3.1 * ramp$1(age, 0, .4))];
			if (k === 9) return [x, .19 + wave * (3.28 + h) + j * x * .39];
			if (k === 10) return [2.41 * u * cos(a) + h, 2.52 + 2.42 * u * sin$1(a)];
			if (k === 11) return [x, h + 2.25 + 1.85 * sin$1(u * 51 + j)];
			return [x, 2.3 + wave * 1.29 + sin$1(a) * .38 + h];
		}, open, .82);
	}
	if (k === 0) {
		const hand = cos((s.seed ?? s.id) % 239 * .063 * 8.21) < 0 ? -1 : 1;
		const strength = 1 - pulse(t, 6.91, 7.56, 8.18, 9.52);
		const sink = pulse(t, 6.69, 7.49, 7.81, 9.49);
		for (const side of sides) {
			function wake(u, h) {
				const past = t - (1 - u) * 1.71;
				const a = hand * 3 * turn * past / s.duration;
				const climb = pulse(past + .18 * side, 1.13, 3.54, 3.64, 5.36);
				const lock = pulse(past, 3.71, 6.53, 7.08, 8.63);
				const r = side * (2.84 - .5 * climb - 1.3 * lock + h);
				const y = .58 + 3.36 * climb + 2.01 * lock + .63 * side * cos(a) * (climb + lock);
				return [r * cos(a) * (1 - .82 * sink), (.14 + (.26 * r * sin$1(a) + y + h) * ramp$1(u, 0, .49)) * (1 - .96 * sink)];
			}
			stream(wake, strength, .93);
			const [x, y] = wake(1, 0);
			glow(x, y, .49, .32, side > 0 ? "#ffbf74" : hot, .76 * strength);
		}
	}
	if (k === 1 || k === 4) {
		const arch = 1;
		const sweep = 4.58, angle = PI$1 * .5 + .32 * sin$1(phase);
		for (let j = 0; j < (k === 4 ? 1 : 2); j++) stream((u, h) => {
			const a = angle + (u - .5) * sweep + .04 * sin$1(phase * 3 + 9 * u);
			if (k === 4) {
				const b = u * turn + phase;
				return [sin$1(b) + 2 * sin$1(2 * b) + h, 2.51 + 1.53 * sin$1(3 * b) + .37 * cos(2 * b) + h * .62];
			}
			const q = 2.81 + h + .093 * cos(a * 7 + phase * 4) + (k === 1 ? .26 * sin$1(20 * u + phase * 2 + PI$1 * j) : 0);
			return [q * cos(a), 2.18 + q * sin$1(a) + h * .25];
		}, arch, k === 1 ? .74 : 1.04);
	}
	if (k === 0 || k === 2 || k === 3) {
		const form = k === 2 ? 0 : k === 0 ? ramp$1(age, -2.41, -.79) : ramp$1(age, -1.59, -.41);
		const whirl = k === 0 ? 1 - .38 * pulse(t, 1.25, 3.62, 6.9, 8.97) : 1 - form;
		for (let j = 0; j < 3; j++) stream((u, h) => {
			let a = j * turn / 3 + phase * 3 - u * 5.8 + h * .13;
			if (k === 0) {
				a *= cos((s.seed ?? s.id) % 239 * .063 * 8.21) < 0 ? -1 : 1;
				const r = (.24 + u * 3.94 + h * .38) * (1 - .37 * pulse(t, 4.11, 6.53, 7.02, 7.63));
				return [r * cos(a), .31 + .24 * r * sin$1(a) + sin$1(PI$1 * u) * (.29 + h)];
			}
			const q = (.18 + u * 3.94 + h * .38) * (1 - .73 * form);
			return [q * cos(a), .27 + q * .38 * sin$1(a) + sin$1(PI$1 * u) * (.61 + form * 2.15 + h) + h * .34];
		}, whirl, .91);
		if (form > 0 && age < 0) {
			const fall = k === 0 ? max$1(0, 1 + age / .41) ** 2 : ramp$1(age, -.33, 0) ** 2;
			const y = (k === 0 ? mix(.55, 2.58, form) : 2.58) - 2.17 * fall;
			ctx.save();
			ctx.translate(0, y);
			ctx.scale(form * (1 - .21 * fall), form * (1 + .18 * fall));
			ctx.beginPath();
			ctx.moveTo(0, 1.61);
			ctx.bezierCurveTo(-.32, 1.02, -1.74, -1.33, 0, -1.38);
			ctx.bezierCurveTo(1.47, -1.32, .42, 1.03, 0, 1.61);
			fill(mid, .34);
			line(hot, .03, .77);
			glow(0, -.17, .92, 1.29, mid, .79);
			flare(0, -.25, 1.53, 1);
			ctx.restore();
		}
	}
	if (!s.loop) {
		for (const [j, lifetime] of [age, delay].entries()) {
			if (lifetime < 0) continue;
			const u = lifetime / (j ? 1.65 : 1.14), decay = 1 - ramp$1(u, .36, 1);
			if (!decay) continue;
			const r = 3.46 * (1 - exp$1(-5 * u));
			flare(0, .19, 4.2, exp$1(-u * 8));
			ring(0, .04, r * 1.21, r * .27, {
				angle: 0,
				color: hot,
				width: .046,
				opacity: decay * .76
			});
			const count = j ? k === 5 ? 6 : 4 : 11;
			for (let i = 0; i < count; i++) {
				const a = (i + .5) * turn / count - PI$1 * .5, arc = 4 * u * (1 - u);
				const height = (j ? 3.81 : 1.53) * arc * (.71 + .5 * rand(i)) * (k === 5 ? 1.26 : 1);
				stream((v, h) => [r * (.53 + .68 * v * v) * cos(a) + h + .12 * sin$1(v * 9 + i) + wx * .062 * v, r * .21 * sin$1(a) + height * (v - .14 * sin$1(v * PI$1 * 2)) + h * .32], decay * ramp$1(u, 0, .15), .61, true);
			}
		}
		if (delay > 0 && k !== 5) {
			over();
			for (let i = 0; i < 58 * particles; i++) {
				const u = min$1(1, delay / (.54 + rand(i + 15))), q = (.63 + rand(i) * 2.77) * u;
				shard(q * cos(i * 2.39), q * .26 * sin$1(i * 2.39) + u * (1 - u) * 7 * rand(i + 19), .074 + .21 * rand(i + 55), .037 + .09 * rand(i + 59), {
					angle: i + u * 7,
					color: ink,
					opacity: .8
				});
			}
		}
	}
}
const meridianFalloff = Float64Array.from({ length: 33 }, (_, i) => sin$1(PI$1 * (i / 32)));
function furnace({ ctx, s, p, k, phase, detail, ink, mid, hot, rand, add, over, glow, line, fill, ring, flare, cinders }) {
	const flash = s.contacts[0]?.at ?? -2;
	const radius = k === 2 ? 1.13 : k === 4 ? .76 : k === 5 ? 1.71 : 2.33;
	add();
	if (flash > 0 && p >= flash) {
		const age = (p - flash) * s.duration;
		const rr = 5.81 * (1 - exp$1(-age * 3.4));
		flare(0, .27, 5.72, exp$1(-age * 5));
		for (let j = 0; j < 4; j++) ring(0, .08, rr - .09 * j, rr * .26, {
			angle: 0,
			color: mid,
			width: .054,
			opacity: exp$1(-age * 2.7) / (1 + j)
		});
		cinders(0, .1, rr, 2.4, exp$1(-age * 2.31), 136);
	}
	const spiral = (x, y, j) => {
		const tilt = .21 + .15 * sin$1(phase);
		for (let i = 0; i < 32 * detail; i++) {
			const a = rand(i) * PI$1 + phase * 2, q = 1.38 + rand(i + 90) * 2.87;
			ring(x, y, q, q * .21, {
				angle: tilt,
				color: i % 5 ? mid : hot,
				width: .008 + .043 * rand(i + 6),
				opacity: .21,
				start: PI$1 * j,
				end: PI$1 * j + PI$1
			});
			glow(x + cos(a) * q, y + sin$1(a) * q * .21 + cos(a) * q * tilt, .087, .048, hot, .54);
		}
	};
	const bodies = k === 2 ? 2 : k === 4 ? 3 : 1;
	for (let j = 0; j < bodies; j++) {
		const u = p - (k === 4 ? .14 * j : 0);
		const strength = s.loop ? 1 : k === 3 ? pulse(u, 0, .25, .55, .65) : pulse(u, 0, k === 0 ? .079 : .16, k === 4 ? .53 : .86, k === 4 ? .72 : 1);
		if (!strength) continue;
		const orbit = phase * 1.53 + p * p * 4, d = j === 0 ? -1 : 1, collapse = ramp$1(p, .52, .86);
		const r = radius * strength * (k === 2 ? 1 + d * .14 * sin$1(orbit) : 1);
		let x = 0, y = r * .83 + .082;
		if (k === 1) y = 2.74 - .48 * cos(phase);
		if (k === 2) {
			x = d * cos(orbit) * 2.52 * (1 - .83 * collapse);
			y = 2.61 + d * sin$1(orbit) * 1.13 * (1 - .73 * collapse);
			ring(0, 2.61, 2.52 * (1 - .83 * collapse), 1.13 * (1 - .73 * collapse), {
				angle: 0,
				color: mid,
				width: .027,
				opacity: .24 * strength
			});
		}
		if (k === 3) y = 3.76 - 2.85 * ramp$1(p, .31, .64);
		if (k === 4) {
			x = (j - 1) * 2.44 + .13 * sin$1(phase * 3 + j);
			y = .7 + 3.24 * ramp$1(u, .11, .58);
		}
		if (k === 5) y = 2.88;
		glow(x, .12, r * 1.84, .5, mid, .57 * strength);
		glow(x, y, r * 1.64, r * 1.64, mid, .73 * strength);
		if (k === 5) spiral(x, y, 0);
		over();
		const glass = ctx.createRadialGradient(x - .26 * r, y - .32 * r, .02 * r, x, y, r);
		glass.addColorStop(0, "#07040e");
		glass.addColorStop(.64, "#150914");
		glass.addColorStop(.91, k === 1 ? "#07040e" : ink);
		glass.addColorStop(1, mid);
		ctx.beginPath();
		ctx.arc(x, y, r, 0, turn);
		fill(glass, strength);
		add();
		ring(x, y, r, r, {
			angle: 0,
			color: hot,
			width: .027,
			opacity: .69 * strength
		});
		for (let i = 0; i < detail * 67; i++) {
			const a = rand(i) * turn + phase * (1 + i % 3), arc = .26 + 1.64 * rand(i + 14);
			const q = rand(i + 31), tall = k === 1 || k === 5;
			const shift = tall ? 0 : .63 * sin$1(i + phase * 2);
			ctx.beginPath();
			for (let l = 0; l <= 32; l++) {
				const c = a + arc * (l / 32), fall = meridianFalloff[l];
				const delta = (.047 * cos(c * 19 + phase * 4) + .034 * sin$1(c * 51 + i)) * fall * s.turbulence;
				const dist = tall ? .98 + q * fall * .23 + delta : .98 - q * .69 + delta + shift * fall * .37;
				ctx.lineTo(x + r * cos(c) * dist, y + r * sin$1(c) * (dist + .1 * sin$1(c * 4 + i)));
			}
			line(ink, .104 * strength, .21 * strength);
			line(i % 4 ? mid : hot, .012 + .032 * q, (.17 + .54 * q) * strength);
		}
		if (k === 5) spiral(x, y, 1);
		cinders(x, y - r * .88, r * 1.13, r * 1.48, strength, 113);
		if (k === 0) for (let i = 0; i < 26; i++) {
			const q = rand(i) * turn + phase * 2;
			glow(x + r * cos(q), .13 + .34 * sin$1(q), .33, .16, mid, .59 * strength);
		}
	}
}
function fire({ ctx, s, t, wx, p, k, phase, detail, ink, mid, hot, rand, add, over, glow, line, fill, ring, cinders }) {
	const strength = s.loop ? 1 : pulse(p, 0, .09, .76, .96);
	const span = flameSpans[k - 6], height = flameHeights[k - 6];
	const x = k === 11 ? mix(-3.64, 3.64, ramp$1(p, .11, .86)) : 0;
	const drift = max$1(-3.82, min$1(3.82, wx * .32));
	over();
	if (k === 11) glow((x - 3.64) * .5, 0, 2.22 + (x + 3.64) * .5, .51, "#05030a", .9);
	for (let i = 0; i < detail * 28; i++) {
		const u = fract(rand(i) + p * 3);
		const dx = (rand(53 + i) - .5) * span + drift * u + .23 * sin$1(phase * 3 + i);
		const a = s.loop ? 1 : ramp$1(p, .09, .22) * (1 - ramp$1(p, .94, 1));
		glow(x + dx, (.28 + .88 * u) * height * (.38 + .62 * strength), .74 + u, .59 + u, "#131019", .52 * a * sin$1(PI$1 * u));
	}
	add();
	glow(x, .1, span * 1.5, .64, ink, .84 * strength);
	glow(x + drift * .25, 1.24, span * 1.27, height * .73, mid, .43 * strength);
	const tongues = floor((k === 8 ? 53 : 37) * (.48 + .52 * detail));
	const heat = strength * flameHeat[k - 6];
	for (let i = 0; i < tongues && strength > 0; i++) {
		const d = (i + .5) * 2 / tongues - 1, a = d * PI$1 + phase;
		const u = fract(rand(i) + p * 5), j = rand(i + 21), edge = k === 6 ? 1 - .56 * abs(d) : 1;
		const h = height * (.52 + .25 * j + .27 * sin$1(PI$1 * u)) * edge * strength;
		const y = k === 9 ? .59 * sin$1(a) : .18 * cos(i), turb = .12 + .21 * s.turbulence;
		const head = (v) => {
			let axis = d * span * (k === 6 ? 1 - v * .65 : 1);
			if (k === 7) axis = cos(phase * 3 + 9.2 * v + i % 2 * PI$1) * span * (1 - v * .63) + d * .27;
			if (k === 9) axis = cos(a) * span * (1 - .4 * v);
			if (k === 10) axis = (d < 0 ? -1 : 1) * span * (1 - ramp$1(v, 0, .73)) + d * .22;
			const jiggle = sin$1(v * 9 - phase * 6 + i * .77) + .31 * cos(v * 19 - phase * 8 + i * 1.11);
			return x + axis + drift * v * v + jiggle * turb * v;
		};
		glow(head(0), y + .19, .47, .27, ink, .27 * heat);
		const grade = ctx.createLinearGradient(0, y, 0, y + h);
		grade.addColorStop(0, ink + "72");
		grade.addColorStop(.22, hot + "b9");
		grade.addColorStop(.5, mid + "a8");
		grade.addColorStop(.91, mid + "4f");
		grade.addColorStop(1, ink + "0c");
		const width = (.24 + j * .34) * strength;
		ctx.beginPath();
		for (const side of sides) for (let n = 0; n <= 25; n++) {
			const v = side === 1 ? 1 - n / 25 : n / 25;
			const w = width * (1 - v) ** .77 * (.8 + .24 * sin$1(v * 12 + phase * 7 + i));
			ctx.lineTo(head(v) + side * w, y + v * h);
		}
		ctx.closePath();
		fill(grade, .37 * heat);
		line(grade, .026, .55 * heat);
		if (i % 3 === 0) glow(head(.32), y + .32 * h, width * .79, .35 * h, hot, .26 * heat);
	}
	if (k === 11) {
		const age = t - s.cine.wave * s.duration;
		if (age >= 0) {
			const q = 1 - exp$1(-age * 2.7);
			ring(-3.64, .08, 4.27 * q, 1.31 * q, {
				angle: 0,
				color: mid,
				width: .05,
				opacity: 1 - q
			});
		}
	}
	cinders(x, .13, span, height * 1.07, strength, 106);
}
const drawWard = (ctx, s, t, wx, wz) => drawStudy(ctx, s, t, wx, wz, "ward");
const drawWater = (ctx, s, t, wx, wz) => drawStudy(ctx, s, t, wx, wz, "water");
const drawKiln = (ctx, s, t, wx, wz) => drawStudy(ctx, s, t, wx, wz, "kiln");
//#endregion
//#region src/engine/lenses.js
const { min, max, sin, PI, exp } = Math;
2 * PI;
const ramp = (t, a, b) => min(1, max(0, (t - a) / (b - a)));
const ease = (t, a, b) => {
	const u = ramp(t, a, b);
	return u * u * (3 - 2 * u);
};
function studyShots(s) {
	if (s.loop) return [
		[0, "Wide shot"],
		[.25, "Profile"],
		[.5, "Detail"],
		[.75, "Return"]
	];
	return s.phases.slice(0, 5).map(([v, label]) => [v, label]);
}
function studyLight(s, p, y, power, fade = .88, hold = false) {
	let x = 0, z = .26;
	for (const hit of contacts(s)) {
		const a = (p - hit.at) * s.duration;
		if (a < 0 || a > 1.3) continue;
		const flash = exp(-a * 6);
		if (hit.point) {
			x += flash * hit.point[0];
			z += flash * hit.point[2];
		}
		power += 32 * flash * hit.power;
	}
	if (!s.loop && !hold) power *= ease(p, 0, .062) * (1 - ease(p, fade, 1));
	return {
		point: [
			x,
			y,
			z
		],
		power,
		reach: 10.7
	};
}
const rig = (pose, labels) => ({
	...pose,
	labels: labels.split("|")
});
rig({
	yaw: .18,
	lift: -.82,
	lens: .208,
	aim: -.22,
	turn: .012,
	side: .22
}, "Trail head|Footprint close-up|Trail overview"), rig({
	yaw: .46,
	lift: 1.42,
	lens: .54,
	aim: -1.79,
	turn: .024,
	side: .19
}, "Ground view|Dust push-in|Cloud release"), rig({
	yaw: .52,
	lift: 2.1,
	lens: .3,
	aim: -1.36,
	turn: .017,
	side: .19
}, "Above the surface|Water profile|Ripple reveal"), rig({
	yaw: .51,
	lift: 2.91,
	lens: .198,
	aim: -1.15,
	turn: .036,
	side: .14
}, "Ground plane|Fault line|Overhead reveal"), rig({
	yaw: .375,
	lift: 3.54,
	lens: .166,
	aim: -.61,
	turn: .012,
	side: .08
}, "Sigil layout|Seal overhead|Full inscription"), rig({
	yaw: .48,
	lift: .57,
	lens: .147,
	aim: -.37,
	turn: .028,
	side: .32
}, "Waterline|Crest view|Receding water"), rig({
	yaw: .33,
	lift: 1.21,
	lens: .154,
	aim: .08,
	turn: .019,
	side: .24
}, "Upper ledge|Downstream glide|Cascade base"), rig({
	yaw: .45,
	lift: -1.7,
	lens: .157,
	aim: -.19,
	turn: .021,
	side: .14
}, "Water source|Ascending jet|Crown reveal"), rig({
	yaw: .76,
	lift: -1.28,
	lens: .116,
	aim: -.11,
	turn: .052,
	side: .11
}, "Vortex axis|Funnel orbit|Vortex release"), rig({
	yaw: .76,
	lift: 9.81,
	lens: -.055,
	aim: -1.74,
	turn: .048,
	side: .12
}, "Water surface|Vortex eye|Return to surface"), rig({
	yaw: .37,
	lift: .72,
	lens: .155,
	aim: -.17,
	turn: .029,
	side: .42
}, "Upwind view|Tracking the wind|Wide return"), rig({
	yaw: .23,
	lift: 1.7,
	lens: .141,
	aim: -.55,
	turn: .012,
	side: .37
}, "Horizon view|Field detail|Terrain reveal"), rig({
	yaw: .39,
	lift: 1.98,
	lens: .16,
	aim: .17,
	turn: .011,
	side: .24
}, "Smoke source|Plume tracking|Cloud reveal"), rig({
	yaw: .48,
	lift: -1.02,
	lens: .224,
	aim: -.25,
	turn: .025,
	side: .32
}, "Cluster view|Among the particles|Background reveal"), rig({
	yaw: .44,
	lift: 1.33,
	lens: .183,
	aim: -.48,
	turn: .034,
	side: .14
}, "Crystal view|Rim light|Full silhouette"), rig({
	yaw: .38,
	lift: -1.13,
	lens: .205,
	aim: -.31,
	turn: .026,
	side: .13
}, "Root view|Rising growth|Full spread"), rig({
	yaw: .41,
	lift: -1.12,
	lens: .153,
	aim: -.54,
	turn: .029,
	side: .17
}, "Flame base|Flame detail|Ember reveal"), rig({
	yaw: .31,
	lift: .38,
	lens: .066,
	aim: .14,
	turn: .036,
	side: .16
}, "Electric field|Channel tracking|Circuit reveal"), rig({
	yaw: .41,
	lift: -1.08,
	lens: .156,
	aim: -.08,
	turn: .047,
	side: .21
}, "Light source|Along the beam|Flare reveal"), rig({
	yaw: .18,
	lift: 1.14,
	lens: .085,
	aim: .41,
	turn: .01,
	side: .17
}, "Horizon line|Camera lift|Sky reveal"), rig({
	yaw: .32,
	lift: .48,
	lens: .166,
	aim: -.17,
	turn: .013,
	side: .15
}, "Field outline|Surface detail|Full view"), rig({
	yaw: .42,
	lift: -.88,
	lens: .313,
	aim: -.19,
	turn: .035,
	side: .23
}, "Portal rim|Into the rift|Gate pullback"), rig({
	yaw: .29,
	lift: -1.17,
	lens: .176,
	aim: -.17,
	turn: .016,
	side: .11
}, "Aura outline|Rising detail|Full silhouette"), rig({
	yaw: .585,
	lift: 1.24,
	lens: .23,
	aim: .01,
	turn: .04,
	side: .16
}, "Orbit|Core approach|Orbital release"), rig({
	yaw: .48,
	lift: -1.38,
	lens: .078,
	aim: -.23,
	turn: .049,
	side: .18
}, "Establishing shot|Epicentre approach|Shock radius"), rig({
	yaw: .476,
	lift: .72,
	lens: .188,
	aim: -.31,
	turn: .068,
	side: .36
}, "Wind-up angle|Along the edge|Follow-through"), rig({
	yaw: .574,
	lift: 2.65,
	lens: .132,
	aim: -.46,
	turn: .06,
	side: .33
}, "High view|Downward pursuit|Landing site"), rig({
	yaw: .33,
	lift: .62,
	lens: .17,
	aim: -.12,
	turn: .043,
	side: .15
}, "Launch|Follow flight|Release"), rig({
	yaw: .319,
	lift: .68,
	lens: .193,
	aim: -.06,
	turn: .029,
	side: .17
}, "Deployment|Formation tracking|Wide panorama"), rig({
	yaw: .484,
	lift: 1.32,
	lens: .131,
	aim: -.14,
	turn: .033,
	side: .23
}, "Elemental field|Current pursuit|Reaction view"), rig({
	yaw: .253,
	lift: -.64,
	lens: .211,
	aim: -.19,
	turn: .022,
	side: .12
}, "Seal overview|Incantation detail|Leaving the circle"), rig({
	yaw: .42,
	lift: -.58,
	lens: .133,
	aim: -.15,
	turn: .047,
	side: .19
}, "Source view|Curved approach|Wide pullback");
//#endregion
export { drawWater as a, drawWard as i, studyShots as n, drawKiln as r, studyLight as t };
