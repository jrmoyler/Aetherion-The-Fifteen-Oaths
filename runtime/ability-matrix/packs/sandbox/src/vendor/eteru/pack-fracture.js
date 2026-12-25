/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { r as fxMaterial } from "./material.js";
import { c as defineRuntime, s as definePackRuntime } from "./registry.js";
import { n as instancedFromOwned } from "./instanced.js";
import * as T from "three";
//#region src/packs/fracture/score.js
const { sin: sin$1, cos: cos$1, min: min$1, max: max$1, sqrt: sqrt$1, PI: PI$1, exp: exp$1, abs: abs$1 } = Math, tau$1 = 2 * PI$1;
const clamp = (x) => max$1(0, min$1(1, x));
const smooth = (x) => x * x * (3 - 2 * x);
const hash = (i) => {
	const x = sin$1(i * 79.691) * 25739.774;
	return x - Math.floor(x);
};
function frame(s, t) {
	const p = t / s.duration, f = Math.floor(s.variant / 5), a = s.variant % 5;
	const { launch: L, hit: H, wave: W } = s.cine;
	const step = (b, c) => smooth(clamp((p - b) / (c - b)));
	const life = step(0, .063) * (1 - step(.843, .997)), grow = step(.02, L + .04), close = step(W + .04, .972);
	const frozen = f === 2 ? max$1(0, min$1(p, W) - H - .043) : 0;
	const local = p - frozen;
	const charge = step(L, H), kick = smooth(clamp((local - H) / .043)) * (1 - smooth(clamp((local - H - .043) / .097)));
	const clock = t - s.duration * frozen;
	const age = (p - H - frozen) * s.duration, wave = (p - W) * s.duration;
	const hit = p < H ? 0 : exp$1(-age * 5.7), burst = p < W ? 0 : exp$1(-wave * 4.8);
	const turn = a === 3 ? -1 : 1, θ = turn * clock * .43;
	const windGain = f === 2 ? step(W, W + .1) : 1;
	const A = [
		.86,
		.48,
		-.72,
		1.25,
		0
	][a];
	const wide = (.1 + .9 * grow) * (1 - .93 * close);
	const opening = .24 + .76 * grow;
	const dist = wide * (1 + .085 * kick);
	const gates = [];
	function add(x, y, z, { rx, ry, angle = 0, yaw = 0 }) {
		gates.push({
			x,
			y: 2.7 + y,
			z,
			rx: rx * dist,
			ry: ry * dist,
			angle,
			yaw
		});
	}
	switch (f) {
		case 0: {
			const n = [
				1,
				3,
				2,
				4,
				1
			][a], gap = (.018 + .95 * step(H - .022, H + .098)) * (1 - .38 * close);
			for (let i = 0; i < n; i++) {
				const tilt = A + (a === 2 ? i * 1.57 : a === 3 ? i * .76 + θ : 0), d = a === 1 ? (i - 1) * 1.23 : 0;
				add(-d * sin$1(tilt), d * cos$1(tilt), -.25 * i, {
					rx: a === 4 ? 4.8 : a === 2 ? 3.13 : 3.34,
					ry: (n === 1 ? 1.86 : n === 3 ? .67 : .82) * gap,
					angle: tilt,
					yaw: .13 * sin$1(clock + i)
				});
			}
			break;
		}
		case 1:
			if (a === 1) for (const k of [-1, 1]) add(k * 2 * cos$1(θ * 3) * (1 - charge), k * 1.54 * sin$1(θ * 3) * (1 - charge), -.18, {
				rx: 1.37 + .53 * charge,
				ry: 1.37 + .53 * charge,
				angle: k * .54 + θ * .19
			});
			else add(0, 0, -.23, {
				rx: 1.97,
				ry: 1.97,
				angle: [
					-.29,
					.1,
					.35,
					.64,
					-.83
				][a] + .16 * sin$1(θ),
				yaw: .22 * sin$1(θ)
			});
			break;
		case 2: {
			const n = [
				1,
				2,
				1,
				1,
				3
			][a];
			for (let i = 0; i < n; i++) {
				const phi = i * tau$1 / n + θ, r = n > 1 ? 1.7 * (1 - step(L, H) * .65) : 0;
				add(r * cos$1(phi), r * .73 * sin$1(phi), -.43 * i, {
					rx: n > 1 ? 1.36 : 2.26,
					ry: n > 1 ? 1.36 : 2.26,
					angle: θ * .28 + i,
					yaw: tau$1 * .047 * sin$1(θ + i)
				});
			}
			break;
		}
		case 3:
		case 5: {
			const n = f === 3 ? 2 : 3 + a, angle = f === 3 ? [
				0,
				PI$1 / 2,
				.14,
				.46,
				-.32
			][a] : PI$1 / 2;
			for (let i = 0; i < n; i++) {
				const b = angle + i * tau$1 / n, r = f === 3 ? 1.39 : 1.04 - .077 * a;
				const d = (1 + .14 * kick + .12 * close) * (.57 + .43 * grow);
				const ellipse = f === 3 && a === 1 ? .56 : 1;
				add(cos$1(b) * 3.35 * d, sin$1(b) * 1.93 * d, sin$1(2 * b) * .41 + .25 * cos$1(θ + i), {
					rx: r * ellipse,
					ry: r * (f === 3 && a !== 1 ? 1.32 : 1),
					angle: b + θ * .39,
					yaw: -.83 * cos$1(b)
				});
			}
			break;
		}
		case 4: {
			const slant = [
				0,
				.18 * cos$1(θ * 4),
				PI$1 / 2,
				-.12,
				.36
			][a];
			add(0, 0, -.18, {
				rx: a === 2 ? 2.45 : a === 3 ? 2.68 : 3.68,
				ry: (1.2 + .63 * opening) * (1 - .49 * kick),
				angle: slant,
				yaw: .12 * sin$1(θ * 2)
			});
			if (a === 3) for (let i = 0; i < 5; i++) {
				const b = tau$1 * i / 5 + θ;
				add(3.43 * cos$1(b), 2.13 * sin$1(b), .39 * cos$1(2 * b), {
					rx: .82,
					ry: .38,
					angle: .35 * sin$1(b),
					yaw: -.37 * cos$1(b)
				});
			}
			break;
		}
		case 6:
			add(0, 0, -.43, {
				rx: 2.51,
				ry: 2.51,
				angle: θ * .64 + .37 * a,
				yaw: .28 * sin$1(θ)
			});
			break;
		case 7: {
			const count = a === 2 ? 2 : a === 4 ? 3 : 1;
			for (let i = 0; i < count; i++) {
				const d = (i - .5 * (count - 1)) * (1 - (a === 2 ? .94 : .18) * charge);
				add(2.94 * d, a === 4 ? abs$1(d) * 1.18 - .48 : 0, -.39 * i, {
					rx: count > 1 ? 1.58 : 2.65,
					ry: count > 1 ? 1.58 : 2.65,
					angle: θ * (i % 2 ? .69 : -.71),
					yaw: .37 * cos$1(i + θ)
				});
			}
			break;
		}
	}
	return {
		s,
		p,
		f,
		a,
		L,
		H,
		W,
		step,
		windGain,
		clock,
		age,
		wave,
		life,
		grow,
		charge,
		kick,
		hit,
		burst,
		turn,
		θ,
		A,
		wide,
		close,
		gates
	};
}
function paths(state, line, section) {
	const { s, p, f, a, L, H, W, step, clock: t, age, wave, life, grow, charge, kick, hit, burst, turn, θ, A, wide, close, gates } = state;
	if (life <= 0) return;
	const detail = s.lod < 2, N = detail ? 13 : 7;
	const arc = (r, rx, rz, { rotation: rot, width: w, opacity, color, start = 0, span = tau$1, z = 0, height: h = 2.7 }) => {
		if (section === "Threads") return;
		const C = cos$1(rot), S = sin$1(rot);
		line(w, opacity, color, (u, v) => {
			const b = start + span * u, x = r * cos$1(b), y = rx * sin$1(b);
			v[0] = x * C - y * S;
			v[1] = h + x * S + y * C;
			v[2] = z + rz * sin$1(b);
		});
	};
	const strike = step(H, H + .12) * (1 - step(W + .04, .927));
	for (let i = 0; i < (detail ? 3 : 1); i++) {
		const r = (.85 + .22 * i + 1.14 * charge + .24 * kick) * wide;
		arc(r, 0, r, {
			rotation: 0,
			width: .048 + .02 * i,
			opacity: .35 + .32 * charge,
			color: .32,
			start: t + i,
			span: tau$1 * .86,
			z: 0,
			height: .076 + i * .014
		});
	}
	if (wave >= 0) for (let i = 0; i < 3; i++) {
		const r = .21 + sqrt$1(wave + .002) * (5.42 - .41 * i);
		arc(r, 0, r, {
			rotation: 0,
			width: .26 - .075 * i,
			opacity: exp$1(-wave * 2.7),
			color: .81 - i * .31,
			start: 0,
			span: tau$1,
			z: 0,
			height: .084 + .039 * i
		});
	}
	if (age >= 0) {
		const R = .14 + 4.9 * (1 - exp$1(-age * 2.46));
		arc(R, R, 0, {
			rotation: 0,
			width: .25,
			opacity: exp$1(-3.23 * age),
			color: .56,
			start: 0,
			span: tau$1,
			z: .21
		});
		arc(R * .86, R * .5, R * .7, {
			rotation: A,
			width: .077,
			opacity: exp$1(-age * 2.64),
			color: .89
		});
	}
	if (f === 0) for (let j = 0; j < gates.length; j++) {
		const g = gates[j], cs = cos$1(g.angle), sn = sin$1(g.angle);
		const sign = j % 2 === 1 ? -1 : 1;
		const reach = .96 * (clamp((p - L) / (H - L)) ** 2 - 1 + step(H, H + .064) * 1.36);
		for (let i = -1; i <= 1; i++) line(i === 0 ? .37 : .067, step(L - .035, L + .04) * (1 - step(H + .014, H + .119)), i === 1 ? .28 : .9, (u, v) => {
			const x = sign * (reach - .98 * (1 - u)) * 4.1, y = .32 * x * x * .083 + i * .18 * (1 - u);
			v[0] = g.x + cs * x - sn * y;
			v[1] = g.y + sn * x + cs * y;
			v[2] = .44 + .51 * cos$1(u * PI$1);
		});
		for (let k = 0; k < 6; k++) {
			const sign = k % 2 ? -1 : 1, d = (k - 2.5) * .043;
			line(k < 2 ? .13 : .058, (.93 - .08 * k) * strike, .16 + k * .09, (u, v) => {
				const x = (u - .5) * 2, plume = sin$1(u * PI$1);
				const b = g.rx * x, e = sign * g.ry * plume * (1.07 + d + .1 * sin$1(u * 15 + t * 3 + k)) + .038 * sin$1(u * 61 + t + k * 33);
				v[0] = g.x + cs * b - sn * e;
				v[1] = g.y + sn * b + cs * e;
				v[2] = .15 * sin$1(t + k + x * 5) + .07;
			});
		}
	}
	else if (f === 1) {
		const angle = gates[0].angle, ca = cos$1(angle), sa = sin$1(angle);
		for (let i = 0; i < N + 5; i++) {
			const b = i * 2.39996 + t * (1 + i % 3) * .65;
			const z = hash(i + 3), r = wide * (2.1 + z * 1.83);
			const incline = a === 3 && i % 2 ? -.76 : .33;
			line(.083 + z * z * .36, .8 - .25 * z, z * .57, (u, v) => {
				const q = b + u * 5.1, x = cos$1(q) * r, y = sin$1(q) * r * incline + .093 * cos$1(q * 3 + i);
				v[0] = x * ca - y * sa;
				v[1] = 2.7 + x * sa + y * ca;
				v[2] = sin$1(q) * r - .65;
			});
		}
		for (let i = 0; i < (a === 2 ? 14 : 7); i++) {
			const sign = i % 2 ? -1 : 1;
			line(.17, (a === 2 ? .72 : .46) * strike, .51 + i % 3 * .19, (u, v) => {
				const q = t * 3 + 12 * u + i, x = sin$1(q) * (.11 + u * .44), y = u * sign * 3.1;
				v[0] = ca * x - sa * y;
				v[1] = 2.7 + sa * x + ca * y;
				v[2] = .12 + cos$1(q) * .34;
			});
		}
	} else if (f === 2) {
		for (const g of gates) for (let i = 0; i < 3; i++) {
			const end = (i + 1) * turn, phase = age < 0 ? charge : 1;
			const b = PI$1 * .5 + t * .16 * turn + end * (1 - phase) * tau$1 * .75 + (wave > 0 ? wave * end : 0);
			line(i === 0 ? .17 : .104, 1, .62, (u, v) => {
				v[0] = g.x + cos$1(b) * g.rx * (u - .075) * (1 - .19 * i);
				v[1] = g.y + sin$1(b) * g.ry * (u - .075) * (1 - .19 * i);
				v[2] = g.z + .31;
			});
		}
		if (a === 2) {
			const b = sin$1(3 * age) * .73;
			for (let j = 0; j < 5; j++) line(.088, .88, .72, (u, v) => {
				v[0] = 3.7 * u * sin$1(b) + .068 * (j - 2) * u;
				v[1] = 4.77 - 3.7 * u * cos$1(b);
				v[2] = .48 + u * .09;
			});
		}
		for (let i = 0; i < 4; i++) arc(wide * (2.67 + .1 * i), 1.96 * wide, 1.72, {
			rotation: .54 * i,
			width: .055,
			opacity: .69,
			color: .34,
			start: t * .78 + i,
			span: PI$1 * 1.43
		});
	} else if (f === 3 || f === 5) {
		const n = f === 5 ? 4 : 9;
		for (let i = 0; i < gates.length; i++) {
			const g = gates[i], b = Math.atan2(g.y - 2.7, g.x);
			for (let k = 0; section !== "Rings" && k < n; k++) {
				const speed = k === 0 ? 1 : 1 - .067 * (k % 4);
				const lead = clamp(charge * speed + .41 * step(H, H + .09));
				const fade = step(L - .047, L + .024) * (1 - step(H + .038, H + .246));
				const length = 1 - .92 * step(H + .069, H + .248);
				line(k === 0 ? .44 : .114, fade * (1 - .054 * k), k === 0 ? .88 : .2 + k * .033, (u, v) => {
					const q = lead * (1 - length + length * u), pulse = sin$1(q * PI$1);
					const swirl = (f === 3 ? [
						8,
						1,
						1,
						16,
						3
					] : [
						1,
						2,
						1,
						6,
						13
					])[a];
					const w = (k === 0 ? 0 : cos$1(k * 3.44 + q * swirl + t * 3) * (.37 + .05 * a)) + (f === 3 && a === 2 ? 1.53 : i % 2 ? .24 : -.24);
					v[0] = g.x * (1 - q) - sin$1(b) * w * pulse;
					v[1] = 2.7 + (g.y - 2.7) * (1 - q) + cos$1(b) * w * pulse;
					v[2] = g.z * (1 - q) + pulse * (.42 + .47 * sin$1(k * 3.44 + q * swirl + t * 3));
				});
			}
			for (let ring = 0; section !== "Threads" && ring < (detail ? 2 : 1); ring++) {
				const radius = 1.09 + .071 * ring, c = cos$1(g.angle), h = sin$1(g.angle);
				line(.061, .82, .62, (u, v) => {
					const b = u * PI$1 * 1.74 + t * (ring ? -.61 : .67) + i + ring * 3;
					const x = cos$1(b) * radius * g.rx, y = sin$1(b) * radius * g.ry;
					v[0] = g.x + cos$1(g.yaw) * (x * c - y * h);
					v[1] = g.y + x * h + y * c;
					v[2] = g.z - sin$1(g.yaw) * (x * c - y * h) + .012;
				});
			}
		}
	} else if (f === 4) {
		const g = gates[0];
		for (let i = 0; i < N + 1; i++) {
			const sign = i % 2 ? -1 : 1, dist = i / (N + 1);
			line(.07 + .14 * dist, .85 - .52 * dist, .07 + .61 * dist, (u, v) => {
				const x = g.rx * (2 * u - 1) * 1.13;
				const y = (1.03 + dist * .51) * sin$1(PI$1 * u) * g.ry * sign + .12 * sin$1(9 * u + t * 4 + i);
				v[0] = x * cos$1(g.angle) - y * sin$1(g.angle);
				v[1] = 2.7 + x * sin$1(g.angle) + y * cos$1(g.angle);
				v[2] = .3 * cos$1(6 * u + i + t);
			});
		}
		for (let i = 0; i < 9; i++) {
			const b = tau$1 * i / 9;
			line(.107, .72 * step(L, L + .08) * (1 - step(H, H + .08)), .33, (u, v) => {
				const q = charge * (.48 + .52 * u), d = 4.23 * (1 - q), angle = b + q * (a === 4 ? 3.1 : 1.23);
				v[0] = cos$1(angle) * d;
				v[1] = 2.7 + .66 * d * sin$1(angle);
				v[2] = .74 + d * .4;
			});
		}
	} else if (f === 6) {
		const n = [
			6,
			3,
			4,
			9,
			7
		][a];
		for (let j = 0; j < (a === 2 ? 3 : 2); j++) {
			const spin = θ * (j % 2 ? -1 : 1), r = wide * (2.96 - .19 * j) + .33 * (1 - charge);
			for (let i = 0; i < n; i++) {
				const angle = i * 2 / n * PI$1 + spin;
				line(.116, .91, .41 + .23 * j, (u, v) => {
					const y = r * ((1 - u) * sin$1(angle) + u * sin$1(angle + tau$1 / n));
					v[0] = r * ((1 - u) * cos$1(angle) + u * cos$1(angle + tau$1 / n));
					v[1] = 2.7 + y * cos$1(j * 1.17);
					v[2] = .21 + y * sin$1(j * 1.17);
				});
			}
		}
	} else {
		const n = 6 + a * 2;
		for (let i = 0; i < n; i++) {
			const b = tau$1 * i / n + θ * .84, lobe = .49 + .51 * (i % 2);
			for (let j = 0; j < (detail ? 3 : 2); j++) line(j === 2 ? .27 : .083, .76, .14 + .24 * j, (u, v) => {
				const k = b + sin$1(u * tau$1) * (.35 + j * .067) + .46 * cos$1(u * PI$1 + t * .85);
				const r = (.7 + sin$1(u * PI$1) * (2.18 + .63 * lobe + .72 * strike)) * wide;
				v[0] = cos$1(k) * r;
				v[1] = 2.7 + .74 * sin$1(k) * r;
				v[2] = .25 + sin$1(u * tau$1 + i + t) * 1.16;
			});
		}
	}
}
//#endregion
//#region src/packs/fracture/flat.js
const { sin, cos, PI, abs, max, min, exp, sqrt } = Math, tau = 2 * PI;
function drawFracture(ctx, s, time, wx = 0, wz = 0) {
	const film = frame(s, time);
	const { clock: t, life, grow, age, charge, wave, hit, burst, f, a, gates } = film;
	if (life <= 0) return;
	const base = ctx.globalAlpha * life, detail = s.lod < 2;
	const [ink, gem, warm] = s.colors;
	const stars = detail ? 178 : 79;
	const offset = .017 * (s.seed ?? s.id);
	const samples = new Float64Array((detail ? 279 : 117) + 277);
	for (let i = 0; i < samples.length; i++) samples[i] = hash(i + offset);
	const rand = (i) => Number.isInteger(i) && i >= 0 && i < samples.length ? samples[i] : hash(i + offset);
	const polar = (r, a) => ctx.lineTo(r * cos(a), r * sin(a));
	ctx.save();
	function fill(color, opacity) {
		ctx.globalAlpha = clamp(base * opacity);
		ctx.fillStyle = color;
		ctx.fill();
	}
	function line(color, opacity, width) {
		ctx.globalAlpha = clamp(base * opacity);
		ctx.strokeStyle = color;
		ctx.lineWidth = width;
		ctx.stroke();
	}
	function ring(x, y, radius, vertical = radius, angle = 0) {
		ctx.beginPath();
		ctx.ellipse(x, y, radius, vertical, angle, 0, tau);
	}
	function glow(x, y, radius, color, opacity) {
		if (opacity < .005 || radius < .001) return;
		const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
		grad.addColorStop(0, color);
		grad.addColorStop(.38, color + "6a");
		grad.addColorStop(1, color + "00");
		ring(x, y, radius);
		fill(grad, opacity);
	}
	const outline = [];
	function prepareOutline() {
		const polar = (r, a) => outline.push(r * cos(a), r * sin(a));
		if (f === 0 || f === 4) for (const sign of [-1, 1]) for (let i = 0; i < 78; i++) {
			const x = sign * (i / 38.5 - 1), y = sign * .914 * (1 - x * x);
			outline.push(x, y + (f === 0 ? .049 * sin(19 * x - t) : .005) * (1 - abs(x)) + .027 * rand(i));
		}
		else if (f === 6) {
			const n = [
				6,
				3,
				4,
				9,
				7
			][a];
			for (let i = 0; i < n; i++) polar(1, tau * i / n);
		} else for (let i = 0; i < 120; i++) {
			const phi = tau * i / 120;
			polar(.979 + (f === 7 ? .19 * sin((6 + 2 * a) * phi) : f === 5 || f === 3 ? .056 * cos(t * 3 + phi * 7) : 0), phi);
		}
	}
	prepareOutline();
	function portal() {
		ctx.beginPath();
		for (let i = 0; i < outline.length; i += 2) ctx.lineTo(outline[i], outline[i + 1]);
		ctx.closePath();
	}
	for (const g of gates) {
		ctx.save();
		ctx.translate(g.x, g.y - .14 * g.z);
		ctx.scale(cos(g.yaw), 1);
		ctx.rotate(g.angle);
		ctx.scale(g.rx, g.ry);
		ctx.globalCompositeOperation = "lighter";
		glow(0, 0, 1.48, gem, .62);
		ctx.globalCompositeOperation = "source-over";
		portal();
		fill("#030519", 1);
		ctx.save();
		ctx.clip();
		ctx.globalCompositeOperation = "lighter";
		for (let i = 0; i < (detail ? 16 : 7); i++) {
			const x = .86 * (2 * rand(i + 8) - 1);
			glow(x, x * .56 + .19 * cos(t * .62 + i * 7), rand(i + 13) * .361 + .36, i % 2 ? gem : ink, .17);
		}
		ctx.beginPath();
		for (let i = 0; i < stars / gates.length + 29; i++) {
			const x = 2 * rand(i + 35) - 1, y = 2 * rand(i + 52.1) - 1;
			const w = .009 * rand(i + 59) + .001;
			ctx.rect(x + .02 * sin(t + i), y, w, w);
		}
		fill("#e0f6ff", .85);
		if (f === 0 || f === 1) {
			const x = f === 0 ? -.12 : 0, y = f === 0 ? -.19 : 0, r = f === 0 ? .29 : .64;
			ctx.save();
			ctx.translate(x, y);
			if (f === 0) ctx.scale(.57, 1);
			glow(0, 0, r * 1.41, gem, .93);
			ring(0, 0, r);
			line(warm, .86, .031);
			ctx.globalCompositeOperation = "source-over";
			const planet = ctx.createRadialGradient(.1, -.08, r * .55, 0, 0, r);
			planet.addColorStop(0, "#000110");
			planet.addColorStop(1, ink);
			fill(planet, 1);
			ctx.beginPath();
			ctx.arc(0, 0, r, .63 * PI, PI * 1.14);
			line(warm, .83, .013);
			line(gem, .38, .052);
			ctx.restore();
		} else if (f === 2) {
			ctx.beginPath();
			for (let j = 0; j < 60; j++) {
				const b = tau * j / 60;
				ctx.moveTo(.92 * cos(b), .92 * sin(b));
				polar(j % 5 ? .84 : .68, b);
			}
			line(warm, .97, .014);
			for (const r of [
				.11,
				.43,
				.78,
				.96
			]) {
				ring(0, 0, r);
				line(warm, .84, .013);
			}
			ctx.beginPath();
			for (let j = 0; j <= 180; j++) {
				const b = tau * j / 180;
				polar(.48 + .19 * cos(b * 12 + t), b);
			}
			line(gem, .96, .027);
		} else if (f === 4) {
			ctx.scale(.55, 1);
			glow(0, 0, .92, gem, .83);
			ctx.beginPath();
			for (let i = 0; i < 87; i++) {
				const b = tau * i / 87 + .047 * t;
				ctx.moveTo(.78 * cos(b), .78 * sin(b));
				polar(.21 + rand(i) * .27, b);
			}
			line(warm, .68, .018);
			ring(0, 0, .81);
			line(gem, .73, .027);
			ring(0, 0, .18 - .06 * hit, .39);
			ctx.globalCompositeOperation = "source-over";
			fill("#000111", 1);
			line(warm, .9, .025);
			glow(-.18, .27, .11, warm, .87);
		} else if (f === 6) for (let i = 0; i < 19; i++) {
			const angle = i * tau / 19;
			ctx.beginPath();
			for (let j = 0; j <= 20; j++) polar(j / 20, angle + .04 * rand(j + i));
			line(i % 2 ? gem : warm, .23 + .63 * charge, .014);
		}
		else {
			for (let i = 0; i < 5; i++) {
				ctx.beginPath();
				for (let j = 0; j <= 40; j++) polar(.05 + j / 38, 1.257 * i + j * .142 + t);
				line(i % 2 ? gem : warm, .76, .019);
			}
			glow(0, 0, .48, warm, .79);
		}
		ctx.restore();
		ctx.globalCompositeOperation = "lighter";
		portal();
		line(gem, .51, .092);
		line(warm, .92, .013);
		ctx.restore();
	}
	ctx.globalCompositeOperation = "lighter";
	const out = [
		0,
		0,
		0
	];
	paths(film, (width, opacity, tone, fn) => {
		if (opacity < .003) return;
		ctx.beginPath();
		const n = detail ? 48 : 32;
		for (let i = 0; i <= n; i++) {
			fn(i / n, out);
			ctx.lineTo(out[0] + .061 * out[2], out[1] - .17 * out[2]);
		}
		line(gem, opacity * .4, width * .87);
		line(tone > .47 ? warm : gem, opacity, width * .31);
		if (width > .094) line("#fffbef", opacity * .72, width * .12);
	});
	const drift = [wx * film.windGain, wz * film.windGain];
	for (let i = 0; i < (detail ? 279 : 117); i++) {
		const a = rand(i) * tau, b = rand(i + 79), q = rand(i + 277), k = max(0, age - .034 * b);
		const radius = age < 0 ? (.78 + 2.81 * q) * (1.36 - charge * .68) : (.9 + 5.18 * b) * (1 - exp(-2.87 * k)) * (f === 2 ? 3.77 : 1);
		const spin = a + (age < 0 ? t + q * 3 : 0);
		const dx = cos(spin), dy = sin(spin);
		const x = dx * radius + drift[0] * .072 * k * k, y = 2.7 + .74 * dy * radius - (2.7 + drift[1] * .031) * k * k;
		if (y < .08) continue;
		const intensity = (age < 0 ? .46 * grow : 1 - clamp(k / 1.26)) * q;
		ctx.beginPath();
		ctx.moveTo(x, y);
		ctx.lineTo(x + .2 * q * dx, y + .2 * q * dy);
		if (i % 6 === 0 && age >= 0) {
			ctx.lineTo(x + .091 * q * dy, y - .142 * q * dx);
			ctx.closePath();
			fill(gem, intensity * .46);
		}
		line(i % 3 ? warm : gem, intensity, .009 + .019 * b);
	}
	const flare = hit + .64 * burst + (age < 0 ? charge * .4 : 0);
	glow(0, 2.7, 2.76, gem, .75 * flare);
	glow(0, 2.7, 1.26, warm, flare);
	glow(0, 2.7, .55, "#ffffff", flare);
	ctx.restore();
}
//#endregion
//#region src/packs/fracture/aperture.js
function aperture(draw) {
	const g = instancedFromOwned(new T.PlaneGeometry(2, 2));
	const pose = new T.InstancedBufferAttribute(/* @__PURE__ */ new Float32Array(28), 4).setUsage(T.DynamicDrawUsage);
	const shape = new T.InstancedBufferAttribute(/* @__PURE__ */ new Float32Array(28), 4).setUsage(T.DynamicDrawUsage);
	g.setAttribute("pose", pose);
	g.setAttribute("shape", shape);
	const transforms = [pose, shape];
	draw("Event horizons", g, vertex, fragment, 3, true);
	return ({ gates }) => {
		g.instanceCount = gates.length;
		for (let i = 0; i < gates.length; i++) {
			const b = gates[i];
			pose.setXYZW(i, b.x, b.y, b.z, b.angle);
			shape.setXYZW(i, b.rx, b.ry, b.yaw, i);
		}
		for (const attr of transforms) {
			attr.clearUpdateRanges();
			if (gates.length) {
				attr.addUpdateRange(0, 4 * gates.length);
				attr.needsUpdate = true;
			}
		}
	};
}
const vertex = `
    attribute vec4 pose,shape;
    varying vec2 q;
    varying vec3 ray;
    varying float serial;
    void main(){
      serial=shape.w;
      q=position.xy*1.35;
      float c=cos(pose.w),s=sin(pose.w);
      float y=shape.z;
      vec3 U=vec3(c*cos(y),s,-c*sin(y));
      vec3 V=vec3(-s*cos(y),c,s*sin(y));
      vec3 N=cross(U,V);
      vec3 world=pose.xyz+q.x*shape.x*U+q.y*shape.y*V;
      vec3 eye=(vec4(cameraPosition,1.)-modelMatrix*vec4(world,1.)).xyz;
      ray=eye*mat3(modelMatrix)*mat3(U,V,N);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(world,1.);
    }`;
const fragment = `
    varying vec2 q;
    varying vec3 ray;
    varying float serial;

    float silk(vec2 p){
      vec2 u=rot(.86)*p;
      float n=.52*cloud(p)+.25*cloud(2.07*u);
      n+=.14*cloud(4.86*p);
      if(level<2.)n+=.074*cloud(9.86*u)+.04*cloud(19.8*p);
      return n;
    }
    float stars(vec2 p,float cut){
      vec2 cell=floor(p);
      vec2 d=fract(p)-.5-.54*(vec2(hash(cell),hash(cell+31.7))-.5);
      float pick=hash(cell+77.);
      float intensity=.51+.49*sin(clock*1.33+pick*2178.);
      float flake=exp(-dot(d,d)*(176.+168.*pick));
      return flake*step(cut,pick)*(.68+intensity);
    }
    vec3 cosmos(vec2 p,vec2 parallax){
      vec2 n=rot(.32*programID+serial)*p;
      vec2 field=n-parallax*.24+vec2(seed*9.3,.04*clock);
      float a=silk(3.12*field);
      float b=silk(6.7*field+vec2(.13*clock+a,a*2.7));
      float rip=exp(-4.2*abs(n.y+.19*sin(4.3*n.x+clock*.28)+.87*(b-.48)));
      vec3 gas=mix(abyss,plasma*(.29+1.12*pow(a,3.)),b*b);
      vec3 sky=abyss*.126+gas*(.11+1.08*rip);
      sky+=sun*.27*rip*smoothstep(.43,.88,a*b+.28*a);
      float glints=stars(19.*(p-.35*parallax)+serial,.82);
      if(level<2.)glints+=.52*stars(41.*(p-.6*parallax),.64);
      return sky+glints*(sun*.89+vec3(.62));
    }
    vec3 world(vec2 p,vec3 sky){
      // Spherical terminator, thin atmosphere and auroral belts.
      float r=length(p);
      vec3 normal=normalize(vec3(p,sqrt(max(.0,1.-dot(p,p))))+vec3(.0001));
      vec3 l=normalize(vec3(-.84,.64,-.42));
      float shine=dot(normal,l);
      vec2 attr=vec2(atan(normal.z,normal.x+.00001)*.78,asin(clamp(normal.y,-.999,.999)));
      float continents=silk(attr*4.74+vec2(clock*.14,0.));
      float curl=.43+.57*cloud(vec2(7.7*attr.x-clock*.17,59.*attr.y+18.*continents));
      vec3 surface=mix(abyss*.19,sun*.68+plasma*.83,continents*curl);
      surface*=.07+max(0.,shine);
      float halo=exp(-17.*abs(1.-r))*(.065+.87*max(.0,shine));
      return mix(surface,sky,smoothstep(.994,1.,r))+(sun+plasma)*halo*1.29;
    }
    void main(){
      vec2 par=normalize(ray+vec3(.0001)).xy;
      vec2 p=q;
      float r=length(p)+.0001,phi=atan(p.y,p.x+.00001);
      float noise=cloud(12.*p+.37*clock)-.5;
      float spread=.013+.027*hit;
      float d=r-.969;
      float gear=0.,jitter=0.,cut=0.;
      float polygon=edition==.0?6.:edition==1.?3.:edition==2.?4.:edition==3.?9.:7.;
      if(family==0.){
        float seam=.062*noise+.039*sin(9.*p.x-clock*1.3);
        d=abs(p.y-seam)-.9*max(.0,1.-p.x*p.x)+max(.0,abs(p.x)-1.);
        d=max(d,abs(p.x)-1.);
      }
      if(family==1.)d=r-.944;
      if(family==2.)d=r-.96;
      if(family==3.||family==5.)d+=.061*noise+.028*sin(phase*26.+7.*phi);
      if(family==4.)d=max(abs(p.y)-.91*max(.0,1.-p.x*p.x),abs(p.x)-1.)+.017*noise;
      if(family==6.){
        float sector=TAU/polygon,arc=mod(phi+.5*sector,sector)-.5*sector;
        d=r*cos(arc)-.85;
        vec2 uv=vec2(phi*(17.+edition)/TAU+.041*sin(r*21.+phi*7.)+.09*noise,r);
        float faults=abs(fract(uv.x)-.5)*r;
        cut=line(faults,.008)*smoothstep(.035,.2,charge+.082*age-r*.4);
        cut+=.46*line(faults-.046,.007)*smoothstep(.47,1.,r);
        jitter=floor(uv.x)*.47;
      }
      if(family==7.)d+=.23*sin(phi*(6.+2.*edition)-3.*r)+.071*noise;
      if(d>.22)discard;
      vec2 coord=p-(.1+spread)*par;
      if(family==1.){
        float lens=.25/(r+.04);
        coord=rot(.4*clock-lens)*coord*(1.+lens);
      }
      if(family==6.)coord=rot(jitter)*coord+vec2(.063*cos(jitter),.12*sin(jitter+age));
      float strength=1.-smoothstep(.0,.21,d);
      vec3 sky=cosmos(coord,par);
      float halo=line(d,.074),thread=line(d,.008);
      if(family==0.){
        vec2 uv=rot(.32*edition)*coord;
        uv.y*=1.-.41*smoothstep(.0,1.,abs(coord.x));
        uv.x*=2.02;
        sky=world((uv-vec2(-.14,-.27))/.53,sky);
      }
      if(family==1.){
        float ring=abs(r-.636+.018*sin(phi+.9*clock));
        float burn=.64+.29*noise+.085*sin(217.*r-.82*clock+8.*phi);
        float acc=line(ring,.037)*(.67+.24*cos(phi)+.29*sin(5.*phi-clock));
        sky*=smoothstep(.624,.677,r);
        vec2 dst=p;
        dst.y+=-.1-abs(sin(phi))*.16;
        float fabric=length(vec2(dst.x,3.9*dst.y));
        float belt=(.55+.45*sin(92.*fabric+11.*phi-4.*clock))*(1.-smoothstep(.64,1.52,fabric));
        belt*=smoothstep(.71,.95,fabric);
        sky+=(plasma*.85+sun*.16)*burn*(line(ring,.24)*.37+belt*1.75+1.2*acc);
        sky+=sun*(line(ring,.012)+.23*belt);
        sky*=smoothstep(.57,.631,r);
        thread*=.23;halo*=.19;
      }
      if(family==2.){
        float u=phi/TAU;
        float teeth=abs(fract(u*60.+.05*clock)-.5);
        float pend=abs(fract(u*12.+.01*clock)-.5);
        gear=.56*line(r-.75,.006)+.56*line(r-.927,.006);
        gear+=line(teeth,.032)*smoothstep(.82,.87,r)*step(r,.927);
        gear+=.93*line(pend,.029)*smoothstep(.71,.76,r)*step(r,.935);
        gear+=.48*line(r-.31-.025*sin(23.*phi+3.*clock),.011);
        gear+=.82*line(r-.065,.019);
        float petals=abs(cos(6.*phi+clock*.32));
        gear+=.6*line(r-.39-.26*petals,.009);
        sky*=.47;
      }
      if(family==3.||family==5.||family==7.){
        float a=3.*phi-16.*r+2.7*clock;
        float spiral=pow(.5+.5*cos(a+5.*noise),5.)*.26;
        sky+=(plasma+sun*.075)*(spiral+.47*line(.23*r,.086));
        sky+=sun*.7*line(r,.128)*(.23+.91*charge);
      }
      if(family==4.){
        vec2 uv=coord*vec2(1.83,1.);
        float radius=length(uv),spiral=atan(uv.y,uv.x+.0001);
        float fiber=.36+.64*cloud(vec2(spiral*31.,4.*radius-clock*.37));
        float iris=1.-smoothstep(.74,.82,radius);
        float pupil=length(uv*vec2(2.12+.86*hit,.87));
        vec3 inner=(plasma*1.12+sun*.17)*fiber*(.24+.56*line(radius-.43,.23));
        sky=mix(sky*.16,inner+sky*.46,iris);
        sky+=sun*.43*line(radius-.782,.013);
        sky*=smoothstep(.42,.45,pupil);
        sky+=sun*(.52*line(pupil-.44,.025)+.72*line(length(uv-vec2(-.23,.26)),.07));
      }
      if(family==6.)sky+=cut*(sun*.65+plasma*.46)+.063*sun*cos(jitter);
      float tint=.52+.44*sin(4.*phi-2.*clock);
      vec3 light=mix(plasma,sun,tint*.42);
      float heat=1.03+.48*noise+.15*sin(23.*phi+5.*noise-clock);
      vec3 col=max(vec3(.0),sky)+light*(halo*.49*heat+gear*1.19)+thread*(sun+.5*plasma)*1.63;
      col+=(.5*hit+.23*burst)*sky;
      float alpha=life*strength;
      if(alpha<.03)discard;
      gl_FragColor=vec4(grade(col),alpha);
      FINAL
    }`;
//#endregion
//#region src/packs/fracture/ejecta.js
const contactFlash = `p.z=.53;
        float on=age<.0?0.:1.;
        float glint=charge*(1.-on);
        if(j<.5){
          intensity=sat(.38*glint+1.23*hit+.59*burst);
          extent=vec2(1.+6.*hit+3.*burst+1.53*glint);
        }else if(j<1.5){
          intensity=.71*hit+.23*burst;
          extent=vec2(13.,.6);
          angle=family==0.?.86-.13*edition:.0;
        }else{
          intensity=.31*glint+.57*hit;
          extent=vec2(7.5,.18);
          angle=1.45;
        }`;
const orbitingDust = `// The dust velocities are functions of the master clock, including
        // the time-stop plateau. The orbit tightens during the intake.
        float q=fract(clock*.36+b);
        float radius=(1.-q)*3.02+.47+2.42*(1.-charge);
        radius+=sat(age)*2.1;
        float theta=spin+2.07*clock+5.*q;
        p+=vec3(cos(theta),.74*sin(theta),.72*cos(theta*1.3+b*8.))*radius;
        p.xz+=breeze*.044*q;
        angle=theta+1.57;
        intensity=(.39+b*.62)*sin(q*3.14159)*grow;
        extent=vec2(.034+.16*d*d,.015+b*.048);
        kind=1.;`;
const flyingShards = `// Until release these quads have zero intensity and extent.
        if(age<.016*b){gl_Position=vec4(-2.,-2.,0.,1.);return;}
        float k=max(0.,age-(family==2.?.019:.14)*d);
        float speed=(1.2+5.7*b)*(family==2.?4.4:1.);
        float sweep=family==0.?mix(spin,.89+floor(a*2.)*3.14159+.44*(c-.6),.33):spin;
        float dr=(1.-exp(-k*2.7))*speed;
        if(family==6.)dr+=1.46*d;
        p+=vec3(cos(sweep),sin(sweep)*.73,(d-.36)*1.5)*dr;
        p.z+=.39;
        p.xz+=.129*breeze*k*k;
        p.y-=k*k*(family==2.?6.3:2.67);
        angle=sweep;
        intensity=(1.-smoothstep(.2+b*.4,1.3+b*.75,k))*smoothstep(.0,.17,p.y);
        if(c>.894||family==6.&&c>.73){
          kind=2.;
          angle+=k*(a-.5)*13.;
          float w=family==6.?.45:.24;
          extent=vec2(.11+w*d*d,.07+w*b*b)*intensity;
        }else{
          kind=1.;
          extent=vec2(.09+.65*b*exp(-k*2.),.024+.066*d)*intensity;
        }`;
function ejecta(draw, s) {
	const g = instancedFromOwned(new T.PlaneGeometry(1, 1));
	const count = 3 + Math.max(70, Math.floor((s.density ?? 1) * (s.lod < 2 ? 1350 : 750)));
	g.instanceCount = count;
	const serial = new Float32Array(count);
	for (let i = 0; i < count; i++) serial[i] = i;
	g.setAttribute("serial", new T.InstancedBufferAttribute(serial, 1));
	draw("Time glass and embers", g, `
    attribute float serial;
    varying vec4 dust;
    varying vec2 pt;
    void main(){
      float j=serial;
      float a=hash(vec2(j,seed)),b=hash(vec2(j,seed+7.)),c=hash(vec2(j,seed+23.17)),d=hash(vec2(j,seed+19.11));
      vec3 p=vec3(0.,2.7,0.);
      float intensity=0.,angle=0.,kind=0.;
      vec2 extent=vec2(0.);
      float spin=a*TAU;
      if(j<3.){
        ${contactFlash}
      }else if(c<.42){
        ${orbitingDust}
      }else{
        ${flyingShards}
      }
      vec4 mv=modelViewMatrix*vec4(p,1.);
      mv.xy+=rot(-angle)*(position.xy*extent)*length(modelViewMatrix[0].xyz);
      dust=vec4(intensity,kind,b,c);
      pt=2.*uv-1.;
      gl_Position=projectionMatrix*mv;
    }`, `
    varying vec4 dust;
    varying vec2 pt;
    void main(){
      if(dust.x<.005)discard;
      vec3 col=mix(plasma,sun,dust.z*.72);
      float alpha=dust.x*life;
      if(dust.y<.5){
        float r=length(pt);
        float core=line(r,.083)*2.1;
        float ray=line(min(abs(pt.x),abs(pt.y)),.017)*(1.-smoothstep(.07,.89,r));
        col=mix(plasma,sun,sat(core+ray));
        alpha*=core+ray+.58*line(r,.34)*(1.-smoothstep(.56,.96,r));
        col*=2.;
      }else if(dust.y<1.5){
        float r=length(pt);
        alpha*=line(r,.48)*(1.-smoothstep(.69,1.,r));
        col+=sun*line(r,.28)*1.24;
      }else{
        // Broken panes have unequal facets with a polished edge.
        float edge=max(abs(pt.y+.15*pt.x)-.53*(pt.x+1.),pt.x-.69+.34*pt.y);
        edge=max(edge,abs(pt.y)-.64+.1*pt.x);
        edge=max(edge,pt.x-.63-.5*pt.y);
        if(edge>.0)discard;
        float light=step(pt.y,.19*pt.x-.12)+.32*step(.07+pt.y*1.21,pt.x);
        col=mix(abyss,col,.11+.39*light+.21*dust.w)+sun*.78*line(edge,.089);
        alpha*=.36+.32*light;
      }
      gl_FragColor=vec4(grade(col),sat(alpha));
      FINAL
    }`, 5);
}
//#endregion
//#region src/packs/fracture/index.js
const shader = `
  uniform vec3 abyss,plasma,sun;
  uniform vec2 breeze;
  uniform float clock,phase,age,wave,charge,grow,hit,burst,life,level,seed,edition,programID,family,styleId,chaos;
  const float TAU=6.28318530718;
  float line(float d,float w){return exp(-abs(d)/w);}
  vec3 grade(vec3 col){
    if(styleId==1.)return mix(col,vec3(dot(col,vec3(.25,.65,.1))),.25)*.87;
    if(styleId==2.)return floor(col*11.+.35)/10.;
    if(styleId==3.)return floor(col*4.+.39)/4.;
    return col;
  }
`;
function streamers(draw, s, section) {
	const steps = [
		68,
		51,
		37,
		24
	][s.lod] || 48, N = 61 * (steps + 1) * 2;
	const g = new T.BufferGeometry(), index = new T.Uint16BufferAttribute(366 * steps, 1);
	function attr(name, n) {
		const a = new T.BufferAttribute(new Float32Array(N * n), n).setUsage(T.DynamicDrawUsage);
		g.setAttribute(name, a);
		return a;
	}
	const pos = attr("position", 3), vector = attr("slope", 3), shape = attr("strip", 4);
	const attributes = [
		pos,
		shape,
		vector
	];
	let at = 0;
	for (let i = 0; i < 61; i++) for (let j = 0; j < steps; j++) {
		const k = 2 * (i * (steps + 1) + j), ids = index.array;
		ids[at++] = k;
		ids[at++] = k + 1;
		ids[at++] = k + 3;
		ids[at++] = k + 3;
		ids[at++] = k + 2;
		ids[at++] = k;
	}
	g.setIndex(index);
	draw(section || "Caustics and cutting edges", g, `
    attribute vec3 slope;
    attribute vec4 strip;
    varying vec4 detail;
    varying float side;
    void main(){
      vec4 mv=modelViewMatrix*vec4(position,1.);
      vec3 tangent=mat3(modelViewMatrix)*slope;
      vec2 n=normalize(vec2(-tangent.y,tangent.x)+vec2(.000001));
      float taper=.17+.83*sqrt(max(.0,sin(abs(strip.x)*3.14159)));
      side=sign(strip.x);
      mv.xy+=n*strip.y*.5*side*taper*length(modelViewMatrix[0].xyz);
      detail=vec4(abs(strip.x),strip.z,strip.w,taper);
      gl_Position=projectionMatrix*mv;
    }`, `
    varying vec4 detail;
    varying float side;
    void main(){
      float f=detail.x;
      float tear=cloud(vec2(13.*f-2.7*clock,side*3.+clock));
      float edge=side+.19*(tear-.5)*chaos;
      float core=line(edge,.16),aura=line(edge,.52);
      float cap=.69+.31*sin(f*23.54+tear-clock*4.);
      vec3 col=mix(plasma,sun,detail.z*.61)*(.38+cap)+sun*core*1.76;
      float opacity=(1.03*core+.74*aura)*detail.y*life*detail.w*(.7+tear*.54);
      opacity*=1.-smoothstep(.72,.99,abs(side));
      gl_FragColor=vec4(grade(col),sat(opacity));
      FINAL
    }`, 4);
	const v = [
		0,
		0,
		0
	];
	let count = 0;
	function line(width, opacity, tone, fn) {
		if (opacity < .003 || count >= 61) return;
		const base = 2 * count * (steps + 1);
		for (let i = 0; i <= steps; i++) {
			const n = base + i * 2, u = i / steps;
			fn(u, v);
			pos.setXYZ(n, v[0], v[1], v[2]);
			pos.setXYZ(n + 1, v[0], v[1], v[2]);
			shape.setXYZW(n, u + 1e-5, width, opacity, tone);
			shape.setXYZW(n + 1, -u - 1e-5, width, opacity, tone);
		}
		const a = pos.array;
		for (let i = 0; i <= steps; i++) {
			const n = base + i * 2, l = (i ? n - 2 : n) * 3, h = (i < steps ? n + 2 : n) * 3;
			const x = a[h] - a[l], y = a[h + 1] - a[l + 1], z = a[h + 2] - a[l + 2];
			vector.setXYZ(n, x, y, z);
			vector.setXYZ(n + 1, x, y, z);
		}
		count++;
	}
	return (state) => {
		count = 0;
		paths(state, line, section);
		g.setDrawRange(0, count * steps * 6);
		if (!count) return;
		for (const a of attributes) {
			a.clearUpdateRanges();
			a.addUpdateRange(0, count * (steps + 1) * 2 * a.itemSize);
			a.needsUpdate = true;
		}
	};
}
function fracture(group, r) {
	const u = (value) => ({ value }), lod = Math.min(3, Math.max(0, r.lod | 0));
	const [ink, gem, warm] = r.colors.map((c) => new T.Color(c));
	const uniforms = {
		abyss: u(ink),
		plasma: u(gem),
		sun: u(warm),
		breeze: u(new T.Vector2()),
		clock: u(0),
		phase: u(0),
		age: u(0),
		wave: u(0),
		charge: u(0),
		grow: u(0),
		hit: u(0),
		burst: u(0),
		life: u(0),
		level: u(lod),
		seed: u((r.seed ?? r.id) % 703 * .431),
		edition: u(r.variant % 5),
		programID: u(r.variant),
		family: u(Math.floor(r.variant / 5)),
		styleId: u({
			natural: 1,
			stylized: 2,
			toon: 3
		}[r.style] || 0),
		chaos: u(r.turbulence ?? 1)
	};
	function draw(label, g, v, f, order, solid = false) {
		const m = fxMaterial({
			uniforms,
			side: T.DoubleSide,
			transparent: true,
			forceSinglePass: true,
			depthWrite: solid,
			blending: solid ? T.NormalBlending : T.AdditiveBlending,
			chunks: [
				"sat",
				"hash21_a",
				"rot"
			],
			fragmentChunks: ["cloud2d"],
			vertex: shader + v,
			fragment: shader + f.replace("FINAL", "")
		});
		const mesh = new T.Mesh(g, m);
		mesh.name = "Fracture / " + label;
		mesh.renderOrder = order;
		mesh.frustumCulled = false;
		group.add(mesh);
		return mesh;
	}
	const split = r.splitParts && Math.floor(r.variant / 5) === 3;
	const mouths = aperture(draw), silk = streamers(draw, r, split ? "Threads" : null);
	const rings = split ? streamers(draw, r, "Rings") : null;
	ejecta(draw, r);
	const channels = [
		"clock",
		"age",
		"wave",
		"charge",
		"grow",
		"hit",
		"burst",
		"life"
	];
	let state, lastTime;
	return (t, wx = 0, wz = 0) => {
		if (!state || lastTime !== t) {
			state = frame(r, t);
			lastTime = t;
			uniforms.phase.value = state.p;
			for (const key of channels) uniforms[key].value = state[key];
			mouths(state);
			silk(state);
			rings?.(state);
		}
		uniforms.breeze.value.set(wx * state.windGain, wz * state.windGain);
	};
}
//#endregion
//#region src/packs/fracture/runtime.js
var runtime_default = definePackRuntime({
	key: "fracture",
	kinds: [defineRuntime({
		kind: "fracture",
		render: fracture,
		flat: drawFracture
	})]
});
//#endregion
export { runtime_default as default };
