/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { r as fxMaterial } from "./material.js";
import { c as defineRuntime, s as definePackRuntime } from "./registry.js";
import { i as instancedPlane } from "./instanced.js";
import * as T from "three";
//#region src/packs/conflux/score.js
const { sin: sin$1, cos: cos$1, PI: PI$1, max: max$1, min: min$1, pow: pow$1 } = Math, tau$1 = 2 * PI$1;
const clamp = (x) => max$1(0, min$1(1, x));
function hash(n) {
	const k = sin$1(n * 91.0132 + 311.98) * 12347.111;
	return k - Math.floor(k);
}
function generate(s, draw) {
	const { launch: L, hit: H, wave: W, focus } = s.cine, [, y] = focus;
	const src = s.sourceMotion, dst = s.reaction;
	const seed = (s.seed ?? s.id) * .034, twist = (s.variant % 5 - 2) * .24;
	let serial = 0;
	function trail({ color, width, start, reach, hold, end, texture = 0 }, fn) {
		draw({
			color,
			width,
			start,
			reach,
			hold,
			end,
			fn,
			texture,
			key: ++serial + seed
		});
	}
	function helix(a, r, h) {
		return [
			cos$1(a) * r,
			h,
			sin$1(a) * r
		];
	}
	if (src === 0) for (const sign of [-1, 1]) {
		const col = sign > 0 ? 1 : 0;
		for (let j = 0; j < 7; j++) {
			const angle = j * 2.4, f = j / 6;
			trail({
				color: col,
				width: j === 0 ? 1.32 : .44 - f * .24,
				start: j * .014,
				reach: H - .016 * (j === 0 ? 0 : -1),
				hold: H + .028,
				end: W + .16
			}, (u) => {
				const k = sin$1(u * PI$1), h = u * y + .42 * (1 - u), phi = angle + u * (8 + twist * 5) * sign;
				const d = (j ? .26 + f * .42 : 0) * pow$1(max$1(0, k), .55);
				return [
					sign * (5.1 - 5.1 * u + .26 * k * sin$1(phi)),
					h + k * (1.9 + twist * sign + .6 * sin$1(4.5 * u + sign * .57)) + d * cos$1(phi),
					.3 * (1 - u) + .87 * k * sign + d * sin$1(phi)
				];
			});
		}
	}
	if (src === 1) {
		for (let i = 0; i < 11; i++) {
			const a = i * tau$1 / 11;
			trail({
				color: 1,
				width: .27,
				start: .005 * i,
				reach: L + .08,
				hold: H + .02,
				end: W + .19
			}, (u) => helix(a + 1.6 * u + .063 * sin$1(u * 31 + i), 4.3 * (1 - u), .15 + .18 * sin$1(PI$1 * u) + y * pow$1(u, 6)));
		}
		for (let i = -3; i <= 3; i++) {
			const x = i * 1.41;
			trail({
				color: 0,
				width: i === 0 ? 1.12 : .45,
				start: L * .43 + .02 * Math.abs(i),
				reach: H,
				hold: W - .03,
				end: W + .082
			}, (u) => [
				x * (1 - u) + .36 * sin$1(PI$1 * u) * (twist + sin$1(i)),
				y + (5.9 - y - .25 * i * i) * (1 - u * u),
				.88 * (1 - u) * cos$1(i * 3)
			]);
		}
	}
	if (src === 2) {
		for (let j = 0; j < 4; j++) trail({
			color: 1,
			width: .15,
			start: .02 * j,
			reach: L + .06,
			hold: H,
			end: W + .06
		}, (u) => helix(1.57 * j + u * 5, 1.56 * (1 - u) + .12, .13 + y * u));
		for (let j = -4; j <= 4; j++) {
			const scale = 1 - Math.abs(j) * .09;
			trail({
				color: 0,
				width: j === 0 ? .34 : .105 * scale,
				start: L * (j === 0 ? 1 : .4),
				reach: H,
				hold: W - .03,
				end: W + .09,
				texture: 1
			}, (u) => {
				const r = sin$1(PI$1 * u);
				return [
					(.6 + j) * (1 - u) + r * (sin$1(18 * u + j) * .31 + sin$1(54 * u + j) * .16 + sin$1(97 * u) * .08),
					y + (6.35 - y) * (1 - u) + r * sin$1(u * 46 + j) * .13,
					(cos$1(j * 17) - .9) * (1 - u) + .4 * r * sin$1(15 * u + j)
				];
			});
		}
	}
	if (src === 3) for (let i = 0; i < 16; i++) {
		const high = i % 4 !== 0, a = tau$1 * i / 16, dir = high ? 1 : -1;
		trail({
			color: high ? i % 2 : 0,
			width: i % 3 ? .16 : .52,
			start: .008 * i,
			reach: H,
			hold: H + .07,
			end: W + .19
		}, (u) => {
			const angle = a + dir * u * (9 + twist * 6);
			const q = 1 - u;
			return helix(angle, q * (1.5 + q * 1.4 + .55 * cos$1(i * 7) + .18 * sin$1(u * 17)), y + ((high ? 5.7 : .17) - y) * q);
		});
	}
	if (src === 4) for (let j = 0; j < 4; j++) {
		const sign = j % 2 === 0 ? -1 : 1, up = j < 2 ? 1 : -1;
		for (let k = 0; k < 3; k++) trail({
			color: j % 2,
			width: k === 0 ? .73 : .085,
			start: .05 * k,
			reach: H,
			hold: H + .014,
			end: H + .16,
			texture: 2
		}, (u) => {
			const a = PI$1 * u, b = 2.18 + .14 * k;
			return [
				sign * (2.39 + 2.39 * cos$1(a)),
				y + b * sin$1(a) * up * (up < 0 && y < 2.1 ? .61 : 1) + twist * sin$1(a * 2),
				sin$1(a) * sign * (.7 + twist) + sin$1(a * 2) * .27
			];
		});
	}
	if (src === 5) for (let i = 0; i < 12; i++) {
		const a = i * tau$1 / 12;
		trail({
			color: i % 2,
			width: i % 3 ? .127 : .4,
			start: i * .012,
			reach: H,
			hold: H + .11,
			end: W + .26,
			texture: 2
		}, (u) => {
			const radial = (1 - u) * 1.76 + .66 * sin$1(PI$1 * u) * sin$1(2 * PI$1 * u);
			return helix(a + u * (3.25 + twist * 2), radial, .14 + (y - .14) * u + .17 * sin$1(4 * PI$1 * u));
		});
		if (i % 3 !== 1) trail({
			color: i % 2,
			width: .45,
			start: L * .8,
			reach: H + .01,
			hold: H + .16,
			end: W + .225,
			texture: 2
		}, (u) => helix(a + 1.1 + u, .97 + 1.42 * u, .1 + y * (.25 + .49 * sin$1(u * 2.37))));
	}
	if (src === 6) for (let i = 0; i < 9; i++) {
		const a = tau$1 * i / 9;
		trail({
			color: i % 3,
			width: .17,
			start: i * .014,
			reach: H,
			hold: H + .063,
			end: W + .095,
			texture: 2
		}, (u) => {
			const r = 1 - u;
			const q = 1 - Math.abs(1 - u * 2);
			return [
				r * 4.9 * cos$1(a) + q * 1.03 * cos$1(a + 2),
				y + r * (3.4 + .47 * sin$1(a * 2) - y + 1.85 * sin$1(a)) + q * 1.3 * sin$1(2 * a),
				r * 1.79 * sin$1(a) + q * 1.3 * cos$1(a * 3)
			];
		});
	}
	if (src === 7) for (let i = 0; i < 14; i++) {
		const a = i * tau$1 / 14;
		trail({
			color: i % 2,
			width: i % 3 ? .124 : .51,
			start: .008 * i,
			reach: H,
			hold: H + .02,
			end: W + .11
		}, (u) => {
			const r = 1 - u, phi = a + u * (i % 2 ? 7 : -7) * (1 + twist);
			return [
				4.57 * r * cos$1(phi),
				y + 1.83 * r * sin$1(phi) * cos$1(a) + .32 * sin$1(PI$1 * u),
				2.85 * r * sin$1(phi)
			];
		});
	}
	if (dst === 0) for (let i = 0; i < 20; i++) {
		const a = i * 2.4, range = 1.6 + hash(i + seed) * 3.9;
		const high = 4.62 - y * .7 + 1.95 * cos$1(a * 7);
		trail({
			color: i % 3,
			width: .09 + .37 * hash(i + 5),
			start: H + .035 * hash(i),
			reach: W + .15,
			hold: W + .18,
			end: .975
		}, (u) => helix(a + twist * u * .6, u * range, y * (1 - u) + high * u * (1 - u) * 2.87));
	}
	if (dst === 1) for (let i = 0; i < 13; i++) {
		const a = i * 2.4;
		trail({
			color: 0,
			width: .077 + hash(i) * .27,
			start: H,
			reach: W + .03,
			hold: W + .12,
			end: .93,
			texture: 2
		}, (u) => helix(a, (.6 + 3.46 * hash(i)) * u, y + u * (4.76 - y + 1.18 * cos$1(i))));
	}
	if (dst === 2) for (let i = 0; i < 17; i++) {
		const a = i * 2.4, high = i % 3 ? 5.5 * hash(i + seed) : 0;
		trail({
			color: i % 4 ? 0 : 2,
			width: i % 4 ? .09 : .21,
			start: H + .019 * hash(i),
			reach: W,
			hold: W + .05 + .076 * hash(i + 1),
			end: .87 + .09 * hash(i + 6),
			texture: 1
		}, (u) => {
			const r = sin$1(PI$1 * u);
			const d = (3.47 + hash(i) * 1.71) * u + r * sin$1(55 * u) * .115;
			return helix(a + r * (.164 * sin$1(18 * u + i) + .048 * sin$1(84 * u + i)), d, y + (high - y) * u + .35 * r * (sin$1(25 * u) + .67 * cos$1(u * 62 + i)));
		});
	}
	if (dst === 3) for (let i = 0; i < 14; i++) {
		const a = i * tau$1 / 14;
		trail({
			color: i % 2,
			width: i % 4 ? .185 : .765,
			start: H + .01 * (i % 3),
			reach: W + .12,
			hold: .79,
			end: .975
		}, (u) => helix(a + u * (11 + twist * 6), u * (.54 + 2.37 * u + .31 * sin$1(u * 9 + i)), y + (6 - y) * u));
	}
	if (dst === 4) for (let i = 0; i < 4; i++) {
		const sign = i % 2 ? -1 : 1, up = i < 2 ? 1 : -1;
		for (let j = 0; j < 4; j++) trail({
			color: i % 2,
			width: j === 0 ? .62 : .074,
			start: H + .013 * j,
			reach: W + .093,
			hold: W + .11,
			end: .93,
			texture: 2
		}, (u) => [
			sign * 5.89 * u,
			y + up * (1.86 + .125 * j) * sin$1(1.49 * u + twist * u),
			u * sign * up * (.96 + .12 * j) + sin$1(4.5 * u) * .44
		]);
	}
	if (dst === 5) {
		const count = s.variant === 18 ? 6 : 8 + s.variant % 5;
		for (let i = 0; i < count; i++) {
			const a = (i + .5) * tau$1 / count;
			for (let j = 0; j < 2; j++) trail({
				color: i % 2,
				width: j ? .13 : .46,
				start: H + i * .002,
				reach: W + .117,
				hold: .815,
				end: .98,
				texture: 2
			}, (u) => {
				const q = sin$1(u * PI$1), radius = q * (2.86 + j * .28), b = a + .19 * sin$1(2 * u * PI$1);
				return [
					cos$1(b) * radius * 1.36,
					y + sin$1(b) * radius * .83 + .47 * q,
					.51 * sin$1(2 * PI$1 * u) + cos$1(a * 3) * q * .92
				];
			});
		}
	}
	if (dst === 6) for (let i = 0; i < 14; i++) {
		const a = tau$1 * i / 14;
		trail({
			color: i % 3,
			width: i % 3 ? .13 : .36,
			start: H + .003 * i,
			reach: W + .034,
			hold: .767 + .034 * cos$1(i),
			end: .943,
			texture: 2
		}, (u) => [
			5.6 * cos$1(a) * u,
			y + u * 2.71 * sin$1(a),
			1.38 * sin$1(a * 3) * u
		]);
	}
	if (dst === 7) for (let i = 0; i < 14; i++) {
		const a = tau$1 * i / 14;
		trail({
			color: i % 2,
			width: i % 3 ? .08 : .36,
			start: H - .09,
			reach: W,
			hold: W + .021,
			end: .87
		}, (u) => {
			const k = a + u * 6.28, rad = 4.32 * (1 - u);
			return [
				cos$1(k) * rad,
				y + sin$1(k) * rad * .53 * cos$1(a),
				sin$1(k) * rad
			];
		});
	}
}
//#endregion
//#region src/packs/conflux/flat.js
const { sin, cos, PI, max, min, pow, abs } = Math, tau = 2 * PI;
const crest = Array.from({ length: 97 }, (_, i) => {
	const angle = tau * i / 96;
	return {
		x: cos(angle),
		y: sin(angle),
		base: 1 + .014 * sin(angle * 13),
		offset: angle * 27
	};
});
const tips = Array.from({ length: 4 }, (_, i) => .63 + .23 * hash(i));
function rise(a, b, x) {
	const u = clamp((x - a) / (b - a));
	return u * u * (3 - 2 * u);
}
let cache;
function strokes(s) {
	const key = [
		s.id,
		s.seed,
		s.lod,
		s.duration
	].join("/");
	if (cache?.key === key) return cache.paths;
	const paths = [];
	generate(s, (spec) => {
		const n = [
			54,
			42,
			33,
			24
		][s.lod] || 42;
		const points = Array.from({ length: n + 1 }, (_, i) => spec.fn(i / n));
		const drops = [];
		for (let i = 1; i < n; i += 3) {
			const speed = hash(i + spec.key);
			drops.push({
				i,
				rate: .81 + .38 * speed,
				phase: hash(i * 41 + spec.key),
				offset: speed * tau,
				size: .012 + .028 * hash(i + 41 * spec.key)
			});
		}
		paths.push({
			...spec,
			points,
			n,
			drops
		});
	});
	cache = {
		key,
		paths
	};
	return paths;
}
function drawConflux(ctx, s, t, wx = 0, wz = 0) {
	const { launch: L, hit: H, wave: W, focus } = s.cine, src = s.sourceMotion, dst = s.reaction;
	const p = t / s.duration, [, f] = focus, [a, b, c] = s.colors;
	const lit = ctx.globalAlpha * (s.style === "natural" ? .78 : 1), jitter = s.turbulence ?? 1;
	const ink = (color, alpha) => {
		ctx.globalAlpha = clamp(alpha) * lit;
		ctx.fillStyle = ctx.strokeStyle = color;
	};
	ctx.save();
	ctx.globalCompositeOperation = "lighter";
	ctx.lineCap = ctx.lineJoin = "round";
	function glow(x, y, r, color, strength) {
		if (strength < .004 || r < .001) return;
		const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
		gradient.addColorStop(0, color);
		gradient.addColorStop(.24, color + "8a");
		gradient.addColorStop(1, color + "00");
		ink(gradient, strength);
		ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
	}
	function line(color, w, strength) {
		ink(color, strength);
		ctx.lineWidth = w;
		ctx.stroke();
	}
	function crystal({ x, y, height: h, radius: r, angle, color, opacity, rock = false }) {
		if (h < .005 || opacity < .005) return;
		ctx.save();
		ctx.translate(x, y);
		ctx.rotate(angle);
		if (rock) ctx.globalCompositeOperation = "source-over";
		for (let i = 0; i < 3; i++) {
			const left = r * (i / 1.5 - 1), right = left + r / 1.5;
			ctx.beginPath();
			ctx.moveTo(left, .04 * h);
			ctx.lineTo(left, h * tips[i]);
			ctx.lineTo(.11 * r, h);
			ctx.lineTo(right, h * tips[i + 1]);
			ctx.lineTo(right, .04 * h);
			ctx.closePath();
			ink(rock ? "#292634" : color, opacity * (rock ? .92 : .28 + .25 * i));
			ctx.fill();
			line(i === 1 ? color : c, .017, opacity * (rock ? .48 : .76));
		}
		ctx.restore();
	}
	const charge = rise(0, L, p), burst = rise(H, W + .09, p), u = clamp((p - L) / (H - L));
	for (let i = 0; i < 2; i++) {
		const age = clamp((p - (i ? W : H)) / .27);
		if (!(age > 0 && age < 1)) continue;
		const r = 6.1 * age * (2 - age);
		ctx.beginPath();
		for (const point of crest) {
			const d = r * (point.base + .02 * sin(point.offset + t * 4));
			ctx.lineTo(d * point.x, .19 + .23 * d * point.y);
		}
		line(i ? a : b, .24, (1 - age) * .46);
		line(c, .037, (1 - age) * .94);
	}
	if (src === 1 || src === 2 || src === 3 || src === 6) for (let i = 0; i < 14; i++) {
		const d = i * 2.4, r = hash(i + 42);
		if (src === 2) crystal({
			x: cos(d) * i * .12,
			y: .07,
			height: (f + .6) * charge * (1 - i * .054),
			radius: .39 + r * .28,
			angle: -cos(d) * i * .032,
			color: b,
			opacity: charge * (1 - rise(W, .93, p)),
			rock: true
		});
		if (src === 1) crystal({
			x: cos(d) * (1 - u * u) * 3.1,
			y: f + 4.71 * (1 - u * u) + 1.2,
			height: 1.36 + r * .56,
			radius: .19 + .1 * r,
			angle: PI - .24 * sin(d),
			color: a,
			opacity: charge * (1 - burst)
		});
		if (src === 3) crystal({
			x: cos(d + t * 2.6) * (1 - u * u) * 2,
			y: f + (4.2 * r + .4 - f) * (1 - u * u),
			height: .47 + .49 * r,
			radius: .13,
			angle: d + t,
			color: a,
			opacity: charge * (1 - burst)
		});
		if (src === 6 && i < 6) crystal({
			x: 3.21 * cos(i * tau / 6),
			y: f + 1.82 * sin(i * tau / 6),
			height: 1.2,
			radius: .35,
			angle: i + t * .76,
			color: i % 2 ? b : a,
			opacity: charge * (1 - rise(H, W + .17, p))
		});
	}
	for (const path of strokes(s)) {
		const { color, width, start, reach, hold, end, key, n, points } = path;
		if (p <= start || p >= end) continue;
		const lead = clamp((p - start) / (reach - start)), tail = rise(hold, end, p);
		const extent = start >= H - .001 ? lead * (2 - lead) : lead * (.38 + .62 * lead);
		const strength = rise(start, start + .036, p) * (1 - tail);
		const dye = s.colors[color], l = min(n, Math.ceil(extent * n));
		ctx.beginPath();
		let lastX = 0, lastY = 0;
		for (let i = 0; i <= l; i++) {
			const z = min(i / n, extent), [x, y, d] = i === l ? path.fn(z) : points[i];
			const k = jitter * sin(PI * z);
			lastX = x + wx * k * .016 + tail * wx * .031;
			lastY = y - .147 * d + k * .091 * sin(z * 21 + key - t * 4) + .34 * tail;
			ctx.lineTo(lastX, lastY);
		}
		line(dye, width * 1.05, strength * .1);
		line(dye, width * .39, strength * .33);
		line(dye, max(.017, width * .11), strength * .81);
		line(c, max(.007, width * .029), strength * .64);
		glow(lastX, lastY, width * .59, dye, strength * .35);
		for (const { i, rate, phase, offset, size } of path.drops) {
			if (i >= l) break;
			const [x, y, z] = points[i], life = (t * rate + phase) % 1;
			const angle = t * .84 + offset, r = (.17 + width * .38) * (.37 + life * 1.52);
			ink(i % 2 ? dye : c, strength * sin(life * PI) * .86);
			ctx.fillRect(x + cos(angle) * r + .032 * wx * life, y - .15 * z + sin(angle) * r + .31 * life * life, size, size);
		}
	}
	if (dst === 1 || dst === 6) {
		const opacity = burst * (1 - rise(.74, .97, p));
		for (let i = 0; i < 17; i++) {
			const r = hash(i + s.id), m = cos(i * 13.7);
			if (dst === 1) crystal({
				x: m,
				y: .08,
				height: burst * (2.5 + 2.55 * r),
				radius: .21 + .21 * r,
				angle: -m * 1.12,
				color: a,
				opacity
			});
			else if (i < 8) crystal({
				x: 0,
				y: f,
				height: burst * (1.16 + .86 * r),
				radius: .47 + .28 * r,
				angle: i * tau / 8 + t,
				color: i % 2 ? b : a,
				opacity
			});
		}
	}
	const count = Math.floor((s.lod >= 2 ? 127 : 292) * max(.23, s.density ?? 1));
	for (let i = 0; i < count; i++) {
		const h = hash(i + (s.seed ?? s.id));
		const age = clamp((p - (i % 4 ? H : W) - .032 * h) / .394);
		if (age <= 0 || age >= 1) continue;
		const m = hash(i * 81 + s.id), angle = h * tau;
		const radius = age * (3.52 + 7.82 * hash(i + 34));
		const x = cos(angle) * radius + wx * .19 * age * age;
		const y = f + age * (2.72 + m * 12.7 - age * (9 + 6 * m)) - .15 * (sin(angle) * radius + wz * .19 * age * age);
		if (y < .03) continue;
		const k = 1 - rise(.28, 1, age);
		if (i % 11 === 1) glow(x, y, .23 + .52 * age, c, k * (dst === 0 ? .34 : .17));
		if (i % 9 === 0) crystal({
			x,
			y,
			height: .14 + .26 * m,
			radius: .067,
			angle: angle + age * 7,
			color: i % 2 ? a : b,
			opacity: k
		});
		else {
			ctx.beginPath();
			ctx.moveTo(x, y);
			ctx.lineTo(x + .09 * cos(angle), y + .092 * (m - age));
			line(i % 2 ? a : b, .014 + .028 * m, k);
			line(c, .011, k);
		}
	}
	for (const cue of [H, W]) {
		const life = clamp((p - cue) / .113);
		if (p < cue || life >= 1) continue;
		const alpha = (1 - life) ** 2;
		glow(0, f, 2.4 + life, c, .84 * alpha);
		glow(0, f, .87, c, alpha);
		ctx.save();
		ctx.translate(0, f);
		ctx.rotate(cue === H ? .11 : -.22);
		ctx.scale(1, .029);
		glow(0, 0, 6, c, alpha);
		ctx.restore();
	}
	if (dst === 7) {
		const v = rise(H - .19, H + .016, p) * (1 - rise(H + .016, W, p));
		if (v > .01) {
			ctx.globalCompositeOperation = "source-over";
			ctx.beginPath();
			ctx.arc(0, f, v * 1.08, 0, tau);
			ink("#060114", 1);
			ctx.fill();
			ctx.globalCompositeOperation = "lighter";
			line(b, .17, .41);
			line(c, .04, .86);
			for (let j = 0; j < 12; j++) {
				const angle = t * 1.4 + j * 2.4;
				ctx.beginPath();
				ctx.arc(0, f, (1.1 + .024 * j) * v, angle, angle + 1.79);
				line(j % 2 ? a : b, .023, .8);
			}
		}
	}
	ctx.restore();
}
//#endregion
//#region src/packs/conflux/sharedShader.js
const common = `
  uniform float seconds,phase,launch,hit,wave,recipe,reaction,chaos,look,salt;
  uniform vec3 hot,cold,light,center;
  uniform vec2 air;
  const float TAU=6.28318530718;
  vec3 tone(float index){
    return index<.5?cold:index<1.5?hot:light;
  }
  float finish(float f){
    if(look>2.5)return floor(f*4.+.55)*.25;
    if(look>1.5)return mix(f,floor(f*6.+.4)*.1667,.66);
    return look>.5?f*.83:f;
  }
`;
function confluxPass(vertex, fragment) {
	return {
		vertex: common + vertex,
		fragment: common + fragment
	};
}
//#endregion
//#region src/packs/conflux/ribbonShader.js
const ribbonPass = confluxPass(`
    attribute vec3 rail;
    attribute vec4 stroke,cue;
    varying vec4 line;
    varying vec3 dye;
    varying vec2 q;
    void main(){
      float a=stroke.w,u=uv.x;
      float after=step(hit-.001,cue.x);
      float lead=sat((phase-cue.x)/(cue.y-cue.x));
      float progress=mix(lead*(.38+.62*lead),1.-pow(1.-lead,2.),after);
      float tail=smoothstep(cue.z,cue.w,phase);
      float edge=(progress-u);
      float strength=smoothstep(cue.x,cue.x+.036,phase)*(1.-tail);
      float jagged=1.-step(.25,abs(stroke.z-1.));
      float blade=step(1.5,stroke.z);
      float wiggle=sin(21.*u-seconds*4.+a)+.43*sin(35.*u+seconds*7.-a);
      float sheath=.75+.2*sin(u*13.+a-seconds*6.)+.14*wiggle;
      float envelope=pow(max(0.,sin(u*3.141593)),.57);
      float width=stroke.y*mix(.49+.51*envelope,1.35*envelope,blade);
      width*=mix(sheath,1.,blade)+.24*exp(-abs(edge)*7.);
      vec3 p=position;
      float amp=chaos*envelope;
      vec2 flutter=vec2(wiggle,cos(u*17.+seconds*3.+a));
      p.yz+=(.073+.115*jagged)*amp*flutter;
      p.xz+=air*amp*(.012+.023*after)+air*tail*.031;
      p.y+=tail*(.33+.21*sin(a));
      vec4 mv=modelViewMatrix*vec4(p,1.);
      vec3 along=mat3(modelViewMatrix)*rail;
      vec2 normal=normalize(vec2(along.y,-along.x)+vec2(.0001));
      mv.xy+=normal*uv.y*width*length(modelViewMatrix[0].xyz);
      q=uv;line=vec4(edge,strength,a,stroke.z);dye=tone(stroke.x);
      gl_Position=projectionMatrix*mv;
    }`, `
    varying vec4 line;
    varying vec3 dye;
    varying vec2 q;
    void main(){
      if(line.x<-.001||line.y<.001)discard;
      float u=q.x,v=q.y,k=line.z;
      float thin=step(.5,line.w);
      float saw=step(.5,line.w)-step(1.5,line.w);
      float blade=step(1.5,line.w);
      vec2 p=vec2(12.*u-seconds*5.+k,2.1*v+.37*sin(11.*u-seconds*4.+k));
      float swirl=fbm(p);
      float fiber=fbm(p*vec2(2.1,5.6)+swirl*1.83);
      float v0=v+(.5-swirl)*(.81-.61*thin);
      float body=abs(v0);
      float halo=exp(-6.*body*body);
      float keel=exp(-body*(16.+19.*thin));
      float foamy=pow(sat(1.-abs(fiber-.53)*6.),3.);
      float stripe=pow(.5+.5*cos(v0*49.+7.*swirl+k),6.);
      float lattice=exp(-abs(body-.5)*53.)+.52*stripe;
      float mat=halo*(.36+.56*fiber+.17*stripe)+lattice*(.1+.2*blade);
      float front=exp(-abs(line.x)*45.);
      float taper=mix(.22,.071,thin);
      float cap=1.-smoothstep(.17,.48,abs(v)*(1.-smoothstep(-.012,taper,line.x)));
      float opacity=(1.-smoothstep(.59,.98,abs(v)))*line.y*cap*smoothstep(-.003,.022,line.x);
      float fuel=step(phase,hit+.06)*step(recipe,.5);
      float smoke=step(.02,dye.r-dye.b);
      float fire=fuel*smoke;
      float water=fuel*(1.-smoke);
      mat+=fire*(.78*fbm(p*2.7+seconds*4.)-.38);
      opacity*=mix(1.,.51+smoothstep(.37,.69,fiber+.23*halo),fire);
      opacity*=mix(1.,.74+.37*swirl,water);
      float shine=(.65+1.69*saw)*keel+.39*halo*foamy+.64*front*halo;
      float molten=pow(sat(1.-body),4.)*(.47+.44*sin(22.*u-seconds*10.+k));
      vec3 rgb=dye*(.58+1.17*mat+molten)+light*shine*.94;
      rgb+=light*(fire*.49*stripe*halo+water*.44*foamy*halo);
      float intensity=mix(.87,.64,smoothstep(hit,wave,phase));
      float alpha=sat(finish(mat+.72*shine))*opacity*intensity;
      gl_FragColor=vec4(rgb,alpha);
    }`);
const peelingPass = confluxPass(`
    attribute vec4 mote,mark,pulse;
    varying vec2 q;
    varying vec3 pigment;
    varying float alpha;
    void main(){
      float a=mark.y,b=mark.z,w=mark.w,x=mote.w;
      float post=step(hit-.001,pulse.x);
      float motion=sat((phase-pulse.x)/(pulse.y-pulse.x));
      float reach=mix(motion*(.38+.62*motion),motion*(2.-motion),post);
      float life=fract(seconds*(.81+.38*a)+b);
      float activeAge=sat((reach-x)*4.);
      float offset=TAU*a+seconds*.84;
      float radius=(.17+w*.38)*(.37+life*1.52)*activeAge;
      vec3 pos=mote.xyz+radius*vec3(cos(offset),sin(offset),sin(offset*2.));
      pos.y+=(mix(-.54,.72,step(.5,mark.x))-.36*post)*life*life;
      pos.xz+=.031*air*life*life;
      float fade=1.-smoothstep(pulse.z,pulse.w,phase);
      alpha=sin(3.141593*life)*fade*activeAge*smoothstep(.05,.2,pos.y);
      vec4 mv=modelViewMatrix*vec4(pos,1.);
      q=position.xy;
      mv.xy+=vec2(.042,.056)*q*(.42+.8*a)*length(modelViewMatrix[0].xyz);
      pigment=mix(tone(mark.x),light,.5*b);
      gl_Position=projectionMatrix*mv;
    }`, `
    varying vec2 q;
    varying vec3 pigment;
    varying float alpha;
    void main(){
      float r=dot(q,q);
      gl_FragColor=vec4(pigment*(.91+.48*exp(-r*13.)),sat(alpha)*exp(-r*4.));
      #include <colorspace_fragment>
    }`);
//#endregion
//#region src/packs/conflux/ribbons.js
function buildPaths(s, lod) {
	const paths = [];
	const density = Math.min(1.43, (s.density ?? 1) ** .68);
	let vertices = 0, indices = 0, particles = 0;
	generate(s, (spec) => {
		const segments = [
			84,
			66,
			42,
			27
		][lod] + (spec.texture === 1 ? 10 : 0);
		const drops = Math.round((spec.width * 1.41 + .41) * [
			36,
			27,
			17,
			12
		][lod] * density);
		paths.push({
			...spec,
			segments,
			drops
		});
		vertices += (segments + 1) * 2;
		indices += segments * 6;
		particles += drops;
	});
	return {
		paths,
		vertices,
		indices,
		particles
	};
}
function ribbons(add, s, lod) {
	const { paths, vertices, indices, particles } = buildPaths(s, lod);
	const geometry = new T.BufferGeometry();
	function attribute(name, size) {
		const attribute = new T.Float32BufferAttribute(vertices * size, size);
		geometry.setAttribute(name, attribute);
		return attribute.array;
	}
	const pos = attribute("position", 3), tangent = attribute("rail", 3), uv = attribute("uv", 2);
	const stroke = attribute("stroke", 4), clock = attribute("cue", 4);
	const Index = vertices > 65535 ? T.Uint32BufferAttribute : T.Uint16BufferAttribute;
	geometry.setIndex(new Index(indices, 1));
	const index = geometry.index.array;
	const motes = new Float32Array(particles * 4), marks = new Float32Array(particles * 4), pulses = new Float32Array(particles * 4);
	let vertex = 0, triangle = 0, mote = 0;
	for (const { color, width, start, reach, hold, end, fn, texture, key, segments, drops } of paths) {
		const cue = [
			start,
			reach,
			hold,
			end
		];
		const trait = [
			color,
			width,
			texture,
			key
		];
		for (let j = 0; j < drops; j++) {
			const d = hash(j * 318.78 + key);
			motes.set(fn(d), mote);
			motes[mote + 3] = d;
			marks[mote] = color;
			marks[mote + 1] = hash(j + key);
			marks[mote + 2] = hash(j + 313 * key);
			marks[mote + 3] = width;
			pulses.set(cue, mote);
			mote += 4;
		}
		let point = fn(0), left = point;
		for (let i = 0; i <= segments; i++) {
			const right = i < segments ? fn((i + 1) / segments) : point;
			const first = vertex;
			for (let side = -1; side <= 1; side += 2) {
				pos.set(point, vertex * 3);
				tangent[vertex * 3] = right[0] - left[0];
				tangent[vertex * 3 + 1] = right[1] - left[1];
				tangent[vertex * 3 + 2] = right[2] - left[2];
				uv[vertex * 2] = i / segments;
				uv[vertex * 2 + 1] = side;
				stroke.set(trait, vertex * 4);
				clock.set(cue, vertex * 4);
				vertex++;
			}
			if (i) {
				index[triangle++] = first - 2;
				index[triangle++] = first - 1;
				index[triangle++] = first;
				index[triangle++] = first;
				index[triangle++] = first - 1;
				index[triangle++] = first + 1;
			}
			left = point;
			point = right;
		}
	}
	add("Counterflow", geometry, ribbonPass, 4);
	add("Mist peeling from ribbons", instancedPlane({
		count: particles,
		attributes: {
			mote: [motes, 4],
			mark: [marks, 4],
			pulse: [pulses, 4]
		}
	}), peelingPass, 5);
}
//#endregion
//#region src/packs/conflux/impactShader.js
const pressurePass = confluxPass(`
    varying vec2 q;
    void main(){
      q=position.xy;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(q.x,.072,q.y,1.);
    }`, `
    varying vec2 q;
    void main(){
      float r=length(q),a=atan(q.y,q.x+.00001),u=phase-hit;
      float flow=smoothstep(.02,launch,phase)*(1.-smoothstep(hit,hit+.17,phase));
      float surge=sat(u/.28),echo=sat((phase-wave)/.26);
      float n=fbm(q*2.8+vec2(seconds*.32,-seconds*.42));
      float rough=r+(.5-n)*.34+.058*sin(a*13.);
      float rim=6.32*(1.-pow(1.-surge,2.));
      float r2=5.81*(1.-pow(1.-echo,2.));
      float w=exp(-abs(rough-rim)*8.)*(1.-surge)*step(.0,u);
      float w2=exp(-abs(rough-r2)*13.)*(1.-echo)*step(wave,phase);
      float theta=a*3.8197+n*.81+sin(7.*r+a)*.12;
      float crack=abs(fract(theta)-.5)*r;
      float cracks=exp(-crack*20.)*sat(2.1-r*.44)*step(.48,hash(vec2(floor(theta),salt)));
      float fissure=cracks*step(r,rim)*(1.-smoothstep(wave,.99,phase));
      float dance=.61+.25*cos(a*7.+phase*31.)+.14*sin(23.*a-r*7.);
      float reflection=flow*exp(-abs(rough-3.54)*1.61)*dance*.54;
      float lightPool=exp(-.51*r*r)*step(.0,u)*(1.-surge)*.89;
      float f=w+1.16*w2+fissure+reflection+lightPool;
      vec3 tint=mix(cold,hot,smoothstep(-1.,1.,q.x+sin(3.*a+seconds)));
      gl_FragColor=vec4(tint*(.64+n)+light*(w+.7*fissure+.32*w2),finish(sat(f)));
    }`);
const horizonPass = confluxPass(`
    varying vec2 q;
    varying float presence;
    void main(){
      presence=smoothstep(hit-.19,hit+.016,phase)*(1.-smoothstep(hit+.016,wave,phase));
      q=position.xy;
      vec4 mv=modelViewMatrix*vec4(center,1.);
      mv.xy+=q*length(modelViewMatrix[0].xyz)*max(.001,presence)*2.21;
      gl_Position=projectionMatrix*mv;
    }`, `
    varying vec2 q;
    varying float presence;
    void main(){
      if(presence<.009)discard;
      vec2 p=q;
      float r=length(p),a=atan(p.y,p.x+.00001);
      float rim=exp(-abs(r-.485)*123.);
      float lens=exp(-abs(r-.54)*21.);
      float swirl=fbm(vec2(8.*cos(a+6.*r+seconds),r*21.+5.*sin(a)));
      float bands=pow(.5+.5*sin(119.*r-4.*a+swirl*5.+seconds*6.),4.);
      float strength=smoothstep(.43,.5,r);
      vec3 tint=mix(hot,cold,.5+.5*cos(a-.6));
      vec3 surface=vec3(.003,.001,.012)+tint*.032*pow(2.*r,7.);
      vec3 rgb=mix(surface,tint*(.11+bands*.79)*(.45+.72*swirl)+tint*lens*1.54,strength);
      rgb+=light*rim*(1.15+.81*sin(a*3.+seconds));
      gl_FragColor=vec4(rgb,1.-smoothstep(.535,.87,r));
    }`);
const mineralPass = confluxPass(`
    attribute vec4 info;
    varying vec3 n,col,l;
    varying float matte,opacity;
    void main(){
      float kind=info.x,idx=info.y,h=info.z,b=info.w;
      float a=idx*TAU;
      float u=sat((phase-launch)/(hit-launch));
      float charge=smoothstep(0.,launch,phase),burst=smoothstep(hit,wave+.09,phase);
      float radius=.17,height=1.,tilt=0.,yaw=a;
      float k=.0;
      float delay=phase-hit;
      vec3 loc=vec3(0.);
      matte=0.;opacity=1.;
      if(kind<.5){
        float age=sat(delay/.435);
        opacity=step(0.,delay)*(1.-smoothstep(.38,1.,age));
        float r=age*(3.7+h*4.5);
        loc=center+vec3(r*cos(a),age*(5.85+8.45*b-17.8*age),r*sin(a));
        loc.xz+=air*.19*age*age;
        tilt=15.*age+4.*h;
        yaw+=b*age*8.;
        radius=.024+.129*b*b;
        height=.09+.46*h*h;
        k=step(.46,b);
        matte=step(.76,h);
      }else if(kind==1.){
        float r=(1.-u*u)*(1.+2.71*h)+.31;
        radius=.079+.215*b;
        height=1.+1.68*h;
        loc=vec3(cos(a)*r,center.y+(4.5+.69*b)*(1.-u*u)-height*.45,sin(a)*r);
        tilt=2.24+.92*b;
        loc.y+=height*.87;
        opacity=charge*(1.-burst);
      }else if(kind==2.){
        float r=idx*1.83;
        radius=.38+h*.349;
        height=(center.y+.57)*(1.02-idx*.64)*(.84+.42*b)*charge;
        loc=vec3(cos(a*6.)*r,-.15-burst*height*.75,sin(a*6.)*r);
        tilt=.61*idx+.74*burst;
        yaw=a*6.;matte=1.;k=1.;
        opacity=charge*(1.-smoothstep(wave,.94,phase));
      }else if(kind==3.){
        float z=a+seconds*2.54;
        float r=(1.-u*u)*(1.47+.89*h);
        loc=vec3(cos(z)*r,center.y+(1.-u*u)*(4.7*b+.46-center.y),sin(z)*r);
        yaw=z;tilt=1.98;
        radius=.13; height=.48+.57*h;
        opacity=charge*(1.-burst);
      }else if(kind==4.){
        loc=center+vec3(cos(a)*3.27,sin(a)*1.69,sin(a*2.)*1.16);
        height=1.76;radius=.45;tilt=a+seconds*.74;
        yaw=seconds*1.5+a;
        opacity=charge*(1.-smoothstep(hit,wave+.19,phase));k=step(.5,idx);
      }else if(kind==5.){
        float r=.25+.9*h;
        radius=.145+b*.329;
        float grow=smoothstep(hit+idx*.042,wave+.09,phase);
        height=grow*(2.68+2.18*b);
        loc=vec3(r*cos(a*7.),.045,r*sin(a*7.));
        yaw=a*7.;tilt=1.14*h;
        opacity=grow*(1.-smoothstep(.76,.985,phase));
      }else{
        loc=center;
        yaw=a+seconds;
        height=burst*(1.16+.86*b);
        tilt=a*2.+seconds;
        radius=.48+.44*h;k=step(.5,idx);
        opacity=burst*(1.-smoothstep(.74,.97,phase));
      }
      vec3 v=position;
      if(kind==4.||kind==6.)v.y-=.5;
      v*=vec3(radius,height,radius)*max(.001,opacity);
      vec3 normalV=normal;
      v.xy=rot(tilt)*v.xy;normalV.xy=rot(tilt)*normalV.xy;
      v.xz=rot(yaw)*v.xz;normalV.xz=rot(yaw)*normalV.xz;
      v+=loc;
      opacity*=smoothstep(-.14,.11,v.y);
      n=normalize(normalMatrix*normalV);
      col=tone(k);l=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
    }`, `
    varying vec3 n,col,l;
    varying float matte,opacity;
    void main(){
      if(opacity<.012)discard;
      float edge=pow(1.-abs(n.z),2.6);
      float spec=pow(max(0.,dot(n,normalize(vec3(-.3,.52,.76)))),12.);
      float f=fbm(l.xy*vec2(3.6,6.45)+l.z);
      float vein=exp(-abs(f-.5)*41.);
      float hotEdge=.12+.84*pow(sat(l.y),5.)+.16*vein+spec*.88;
      vec3 crystal=col*(.14+.34*f+edge*.49)+light*(.67*hotEdge+.24*edge);
      vec3 rock=vec3(.061,.047,.046)*(.45+.93*f+.76*n.y)+col*(.29*edge+.66*vein*pow(l.y,2.));
      gl_FragColor=vec4(mix(crystal,rock,matte),sat(opacity));
      #include <colorspace_fragment>
    }`);
const sprayPass = confluxPass(`
    attribute vec4 info;
    varying vec4 style;
    varying vec3 dye;
    varying vec2 q;
    void main(){
      float type=info.x,h=info.y,b=info.z,c=info.w;
      float a=TAU*h;
      vec3 loc=center;
      vec2 size=vec2(0.);
      float intensity=0.,angle=0.;
      q=position.xy;
      float t=phase-hit,d=phase-wave;
      float energy=smoothstep(.03,launch,phase);
      float reach=sat((phase-launch)/(hit-launch));
      dye=tone(step(.5,c));
      if(type<4.5){
        float age=type<2.5?t:d;
        float z=sat(age/.115);
        intensity=(1.-z)*(1.-z)*step(0.,age);
        dye=light;
        if(type==1.||type==3.){
          size=vec2((1.66+z)*1.46);
          intensity*=type==1.?.91:.39;
        }else{
          size=vec2(6.7+z*2.,.09+z*.13);
          angle=type==2.?-.12:.31;
        }
      }else if(type<5.5){
        float age=sat((t-.085*b)/.385);
        intensity=smoothstep(.0,.13,age)*(1.-smoothstep(.18,.92,age));
        float r=(.25+age*3.93)*c;
        loc+=vec3(cos(a)*r,age*(1.72+b*3.55),sin(a)*r);
        loc.xz+=air*age*.24;
        size=vec2(.35+age*1.45)*(.68+.74*h);
        angle=a+age*1.35;
        dye=mix(dye,light,.53);
        intensity*=reaction==0.?.25:.14;
      }else if(type<6.5){
        float r=(1.-reach*reach)*(1.76+2.55*b);
        float z=a+seconds*1.05;
        loc+=vec3(cos(z)*r,(c-.5)*3.78*(1.-reach),sin(z)*r);
        loc.y=max(.092,loc.y);
        intensity=energy*(1.-smoothstep(-.095,.015,t))*.53;
        size=vec2(.037+.041*b);
        angle=z;
      }else{
        float lag=c>.73?d:t;
        float u=sat((lag-h*.032)/.394);
        float gravity=(9.+b*6.);
        float r=u*(2.88+8.97*c);
        float height=u*(2.72+b*12.7-u*gravity);
        if(reaction==4.)height=height*.4;
        if(reaction==3.)a+=u*6.;
        loc+=vec3(cos(a)*r,height,sin(a)*r);
        loc.xz+=air*u*u*.19;
        intensity=(1.-smoothstep(.28,1.,u))*step(.001,u)*smoothstep(.03,.24,loc.y);
        size=vec2(.05+.172*pow(c,3.),.012+.027*b)*(1.21-.56*u);
        angle=atan((2.72+12.7*b-2.*u*gravity),cos(a)*(2.88+c*8.97)+.0001);
      }
      vec4 mv=modelViewMatrix*vec4(loc,1.);
      mv.xy+=rot(-angle)*(size*q)*length(modelViewMatrix[0].xyz);
      style=vec4(type,intensity,b,c);
      gl_Position=projectionMatrix*mv;
    }`, `
    varying vec4 style;
    varying vec3 dye;
    varying vec2 q;
    void main(){
      if(style.y<.001)discard;
      float type=style.x,r=dot(q,q),k=style.y;
      vec3 col=dye;
      if(type<4.5){
        k*=.98*exp(-r*4.)+1.24*exp(-r*34.);
        col*=1.63;
      }else if(type<5.5){
        float n=fbm(q*2.7+style.z*25.+vec2(0.,seconds*.4));
        k*=smoothstep(.18,.83,n)*(1.-smoothstep(.07,.87,r));
        col*=.81;
      }else if(type<6.5){
        float spark=exp(-19.*min(abs(q.x),abs(q.y)));
        k*=exp(-r*12.)+spark*(1.-sat(r))*.63;
      }else{
        k*=exp(-r*3.);
        col+=light*exp(-r*19.)*2.;
      }
      gl_FragColor=vec4(col,finish(k));
    }`);
//#endregion
//#region src/packs/conflux/index.js
function fracture(add) {
	add("Reflected pressure", new T.PlaneGeometry(16, 16), pressurePass, 1);
}
function minerals(add, s, lod) {
	const src = s.sourceMotion, dst = s.reaction;
	const p = [];
	const edge = (i, r, h) => [
		Math.cos(i * Math.PI / 3) * r,
		h,
		Math.sin(i * Math.PI / 3) * r
	];
	for (let i = 0; i < 6; i++) {
		const a = edge(i, .74, 0), b = edge(i + 1, .74, 0);
		const c = edge(i, 1, .68 + hash(i) * .15), d = edge(i + 1, 1, .68 + hash((i + 1) % 6) * .15);
		p.push(...a, ...c, ...d, ...a, ...d, ...b, ...c, .16, 1, .06, ...d, ...b, 0, 0, 0, ...a);
	}
	const g = new T.InstancedBufferGeometry();
	g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
	g.computeVertexNormals();
	const data = [];
	function append(type, n) {
		for (let i = 0; i < n; i++) data.push(type, i / n, hash(i + type * 43 + (s.seed ?? s.id)), hash(47 * (i + type) + (s.seed ?? s.id) * .6));
	}
	if (src === 1) append(1, 13);
	if (src === 2) append(2, 17);
	if (src === 3) append(3, 18);
	if (src === 6) append(4, 6);
	if (dst === 1) append(5, 25);
	if (dst === 6) append(6, 8);
	append(0, Math.floor([
		93,
		64,
		43,
		32
	][lod] * Math.min(1.45, s.density ?? 1)));
	g.setAttribute("info", new T.InstancedBufferAttribute(new Float32Array(data), 4));
	g.instanceCount = data.length / 4;
	add("Faults and shards", g, mineralPass, 3, {
		blending: T.NormalBlending,
		depthWrite: true
	});
}
function spray(add, s, lod) {
	const budget = Math.min(1.7, (s.density ?? 1) ** .7);
	const amount = Math.max(43, Math.floor([
		863,
		592,
		390,
		235
	][lod] * budget));
	const data = new Float32Array(amount * 4);
	for (let i = 0; i < amount; i++) {
		const seed = i + .18 * (s.seed ?? s.id);
		data[i * 4] = i < 4 ? i + 1 : i < amount * .136 ? 5 : i < amount * .29 ? 6 : 7;
		data[i * 4 + 1] = hash(seed);
		data[i * 4 + 2] = hash(seed * 4.6971);
		data[i * 4 + 3] = hash(seed * 1.3812 + 3);
	}
	add("Bloom, vapour and ballistic embers", instancedPlane({
		count: amount,
		attributes: { info: [data, 4] }
	}), sprayPass, 6);
}
function gravity(add) {
	add("Event horizon", new T.PlaneGeometry(2, 2), horizonPass, 7, { blending: T.NormalBlending });
}
function conflux(group, r) {
	const u = (value) => ({ value }), lod = Math.max(0, Math.min(3, r.lod | 0));
	const [cold, hot, light] = r.colors.map((c) => new T.Color(c));
	const { launch, hit, wave, focus } = r.cine;
	const uniforms = {
		seconds: u(0),
		phase: u(0),
		launch: u(launch),
		hit: u(hit),
		wave: u(wave),
		hot: u(hot),
		cold: u(cold),
		light: u(light),
		center: u(new T.Vector3(...focus)),
		air: u(new T.Vector2()),
		salt: u(r.seed ?? r.id),
		chaos: u(r.turbulence ?? 1),
		look: u({
			cinematic: 0,
			natural: 1,
			stylized: 2,
			toon: 3
		}[r.style] ?? 0),
		recipe: u(r.sourceMotion),
		reaction: u(r.reaction)
	};
	function add(name, geometry, shader, order, { blending = T.AdditiveBlending, depthWrite = false } = {}) {
		const material = fxMaterial({
			uniforms,
			chunks: [
				"sat",
				"rot",
				"hash21_g",
				"noise2d",
				"fbm3"
			],
			...shader,
			transparent: true,
			blending,
			depthWrite,
			side: T.DoubleSide,
			forceSinglePass: true
		});
		const mesh = new T.Mesh(geometry, material);
		mesh.name = name;
		mesh.renderOrder = order;
		mesh.frustumCulled = false;
		group.add(mesh);
	}
	fracture(add);
	minerals(add, r, lod);
	ribbons(add, r, lod);
	spray(add, r, lod);
	if (r.reaction === 7) gravity(add);
	return (t, wx = 0, wz = 0) => {
		uniforms.seconds.value = t;
		uniforms.phase.value = Math.min(1, t / r.duration);
		uniforms.air.value.set(wx, wz);
	};
}
//#endregion
//#region src/packs/conflux/runtime.js
var runtime_default = definePackRuntime({
	key: "conflux",
	kinds: [defineRuntime({
		kind: "conflux",
		render: conflux,
		flat: drawConflux
	})]
});
//#endregion
export { runtime_default as default };
