/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { r as fxMaterial } from "./material.js";
import { c as defineRuntime, s as definePackRuntime } from "./registry.js";
import { i as contacts, n as railFrame } from "./cameraFrames.js";
import { a as ease } from "./battleCamera.js";
import { i as instancedPlane } from "./instanced.js";
import { n as impactSite, t as ejecta } from "./ejecta.js";
import * as T from "three";
//#region src/packs/bastion/surfaces.js
const { sin: s, cos: c, PI: PI$2, abs, sqrt, pow } = Math, t = 2 * PI$2;
const radial = (a, r, y) => [
	r * s(a),
	y,
	r * c(a)
];
const plate = (a, r, z) => [
	r * s(a),
	2.85 + r * c(a),
	z
];
const face = (angle, offset, height, radius) => [
	offset * c(angle) + radius * s(angle),
	height,
	radius * c(angle) - offset * s(angle)
];
const polygon = (a, n) => c(PI$2 / n) / c(a % (t / n) - PI$2 / n);
const wrapVariants = /* @__PURE__ */ new Set([
	0,
	3,
	4,
	5,
	13,
	16,
	17,
	19,
	25,
	27,
	29,
	31,
	33,
	34,
	35,
	36
]);
const patches = [
	1,
	1,
	1,
	1,
	1,
	1,
	2,
	1,
	5,
	12,
	16,
	6,
	6,
	1,
	8,
	2,
	1,
	3,
	2,
	1,
	1,
	2,
	20,
	4,
	8,
	1,
	7,
	1,
	6,
	1,
	9,
	1,
	8,
	8,
	2,
	12,
	1,
	8,
	1,
	24
];
const profiles = patches.map((count, variant) => ({
	count,
	wrap: wrapVariants.has(variant),
	closed: variant !== 16,
	columns: variant === 35 ? 10 : variant === 33 ? 46 : 112 / Math.sqrt(count),
	rows: variant === 16 ? 48 : 32 / Math.sqrt(count) + 9,
	flatColumns: variant === 35 ? 8 : variant === 33 ? 21 : null
}));
function point(id, u, v, i) {
	const x = u * 2 - 1, y = v * 2 - 1, a = t * u, b = t * v, h = 5.1 * v + .14, n = patches[id], f = t * i / n, k = i ? 1 : -1;
	switch (id) {
		case 0: return plate(a, v * 2.52, .83 * (1 - v * v));
		case 1: return [
			x * 2.21 * pow(v + .001, .61) * (1 + .17 * s(PI$2 * v)),
			h + .28 * v * c(x * PI$2 * 2),
			1 - .91 * abs(x)
		];
		case 2: return [
			3.7 * x,
			h,
			.13 * (1 - x * x)
		];
		case 3:
		case 34: return radial(a, (3.66 - i * .6) * c(v * 1.57), .04 + (3.87 - i * .46) * s(v * 1.57));
		case 4: return radial(a, 2.77 * c(y * 1.57), 2.84 + 2.77 * s(y * 1.57));
		case 5: return radial(a, 2.38, h);
		case 6: return [
			k * (.12 + 3.46 * u),
			.47 + 3.48 * v + 1.6 * u - .55 * u * abs(s(6 * u * PI$2)) * (1 - v),
			.62 - 1.6 * u * u
		];
		case 7: return [
			2.26 * x,
			.11 + v * (3.25 + 2.2 * sqrt(1 - x * x)),
			.5 - .44 * x * x
		];
		case 8: return face((i - 2) * .516, x * .78 * (1 - .46 * pow(abs(y), 6)), .18 + h - abs(i - 2) * .28, 2.9 + .08 * c(x * 2));
		case 9: return [
			(i - 5.5) * .62 + .37 * x * (1 - v ** 7) + .42 * v,
			.07 + (4.5 + .91 * c(i * 2.8)) * v,
			.4 * c(i * 4) + .32 * (1 - abs(x))
		];
		case 10: return radial(f + x * .094, 1.3 + 1.43 * s(PI$2 * v), h);
		case 11: return face(f, x * 1.5, h * .84, 2.64);
		case 12: return i < 4 ? face(f * 1.5, x * 2.1, h * .82, 2.1) : [
			2.1 * x,
			i === 4 ? .12 : 4.29,
			2.1 * y
		];
		case 13: return radial(a, .82 + 1.86 * y * y, h);
		case 14: return face(f, x * 1.45 * s(v * PI$2), h, .68 + 1.88 * s(PI$2 * v) - .55 * x * x);
		case 15: return radial(f + v * t * 1.59, 2.35 + .24 * c(x * 1.57), .64 + 4.5 * v + .63 * x);
		case 16: return radial(a, 2.32 + .94 * s(b), 2.51 + .94 * c(b));
		case 17: return face(f, s(a) * 2.85, 2.92 + 2.85 * c(a), .34 * y);
		case 18: return [
			k * u * 3.23,
			h - .76 * u,
			2.24 - 3.54 * u
		];
		case 19: return plate(a, (2.43 + .32 * c(12 * a)) * v, .4 * (1 - v));
		case 20: return radial(x * 1.52, 2.97 + .39 * c(v * PI$2), h + .21 * s(6 * x) * v);
		case 21: return [
			k * (.23 + 2.71 * s(v * PI$2) * (1 - .28 * u) - 1.12 * u * s(v * PI$2)),
			h,
			.33 * s(b) + u * .47
		];
		case 22: return radial(f + x * .15 * (1 - v ** 4), 2.28 + .81 * v, .12 + v * (i % 2 ? 3.47 : 5.33));
		case 23: return face(f, x * 3.03 * (1 - v), h, 3.03 * (1 - v));
		case 24: return face(f * 2, x * 2.4 * (1 - v), 2.79 + (i < 4 ? -1 : 1) * 2.67 * v, 2.4 * (1 - v));
		case 25: return radial(a, .72 + 2.99 * v * v * v, .07 + 4.36 * s(v * 2.12));
		case 26: return [
			x * 2.6,
			.59 + 4.43 * (1 - (i + v) / 7) + .31 * c(x * 1.54),
			1.37 - .86 * x * x + .48 * v
		];
		case 27: return plate(a, polygon(a, 8) * 2.81 * v, -.9 * (1 - v) ** 2);
		case 28: return face(f, 1.34 * x, .11 + v * (5.83 - 1.94 * abs(x) ** 1.39), 2.44 + .08 * c(x * 3));
		case 29: return radial(a + 3 * v, .65 + 2.67 * sqrt(v), h + .53 * v * s(3 * a));
		case 30: return [
			2.5 * s(x * 1.54),
			.12 + 4.25 * c(x * 1.54),
			(i - 4) * .69 + .22 * y
		];
		case 31: return radial(a, 2.33 + y * c(a * .5), 2.85 + y * s(a * .5) + 1.15 * c(a));
		case 32: return [
			3.37 * x,
			.41 + i * .62 + .28 * y,
			.36 * y + .52 * (1 - x * x)
		];
		case 33: return i === 0 ? plate(a, 1.06 * v, .52 * (1 - v * v)) : [
			1.95 * s(t * i / 7) + .85 * v * s(a),
			2.91 + 1.95 * c(t * i / 7) + .85 * v * c(a),
			-.25 + .38 * (1 - v * v)
		];
		case 35: return [
			(i - 5.5) * .61 + .57 * s(a) * (1 - v ** 6),
			.07 + (4.42 + .87 * s(i * 7)) * v,
			.48 * c(i * 2.1) + v + .59 * c(a) * (1 - v ** 6)
		];
		case 36: return radial(a, 3.56 * v, 4.92 - 2.37 * v * v + .23 * v * c(12 * a));
		case 37: return plate(f + u * .779 + .95 * v, .37 + v * 2.31, .46 * u);
		case 38: return [
			3.38 * x,
			.11 + 2.49 * (1 - c(v * 3.89)),
			2.51 * s(v * 3.89) + .34 * c(x * 4)
		];
		case 39: return plate(f + u * .256, (.01 + 2.73 * v) * polygon(f + u * .256, 8), .64 * (1 - v));
	}
}
//#endregion
//#region src/packs/bastion/flatSurface.js
let cache;
function surface(variant, low) {
	if (cache?.variant === variant && cache.low === low) return cache;
	const { count: n, closed, flatColumns } = profiles[variant], step = (low ? .64 : 1) / Math.sqrt(n);
	const w = Math.max(4, Math.ceil(flatColumns ?? 40 * step));
	const h = Math.max(4, Math.ceil((closed ? 13 : 24) * step + 3));
	const stride = (w + 1) * (h + 1), count = stride * n, p = new Float32Array(count * 3);
	for (let i = 0, k = 0; i < n; i++) for (let y = 0; y <= h; y++) for (let x = 0; x <= w; x++, k += 3) {
		const pos = point(variant, x / w, y / h, i);
		p[k] = pos[0];
		p[k + 1] = pos[1];
		p[k + 2] = pos[2];
	}
	return cache = {
		variant,
		low,
		n,
		w,
		h,
		stride,
		p,
		X: new Float32Array(count),
		Y: new Float32Array(count),
		side: new Int8Array(count),
		runs: [],
		edges: [],
		ready: false,
		alongWave: /* @__PURE__ */ new Float64Array(61),
		crossWave: /* @__PURE__ */ new Float64Array(61)
	};
}
function nearSurface(s, x, y) {
	if (cache?.variant !== s.variant) return;
	const { p, X, Y } = cache;
	let nearest = .62 ** 2, index = -1;
	for (let i = 0; i < X.length; i++) {
		const d = (X[i] - x) ** 2 + (Y[i] - y) ** 2;
		if (d >= nearest) continue;
		nearest = d;
		index = 3 * i;
	}
	if (index >= 0) return [p[index] / 2, (p[index + 1] - 2.73) / 2];
}
function projectSurface(variant, low, split, damage, seed, hash) {
	const grid = surface(variant, low);
	if (grid.ready && grid.split === split && (!split || grid.damage === damage && grid.seed === seed)) return grid;
	const { n, w, h, stride, p, X, Y, side } = grid, row = w + 1;
	grid.runs.length = grid.edges.length = 0;
	for (let i = 0; i < n; i++) {
		const scale = split ? (.21 + hash(i) * .32) * damage * damage : 0;
		const displacement = split ? Math.sin(i * 53) * damage : 0;
		for (let k = i * stride, end = k + stride; k < end; k++) {
			const x = p[k * 3], y = p[k * 3 + 1], depth = p[k * 3 + 2] + displacement;
			X[k] = x + .095 * depth + x * scale;
			Y[k] = y - .159 * depth + (y - 2.73) * scale;
		}
		for (let j = 1; j <= h; j++) {
			const start = i * stride + j * row;
			for (let k = start + 1; k <= start + w; k++) {
				const m = k - row - 1, r = k - row, q = k - 1;
				side[k] = (X[r] - X[m]) * (Y[q] - Y[m]) > (X[q] - X[m]) * (Y[r] - Y[m]) ? 1 : -1;
			}
			recordRow(grid, start, j);
		}
	}
	grid.ready = true;
	grid.split = split;
	grid.damage = damage;
	grid.seed = seed;
	return grid;
}
function recordRow({ variant, w, h, side, runs, edges }, start, j) {
	const row = w + 1, end = start + w, { wrap, closed } = profiles[variant];
	for (let k = start; k < end;) {
		const begin = k, sign = side[++k];
		while (k < end && side[k + 1] === sign) k++;
		runs.push(sign > 0 ? begin : k, sign > 0 ? k : begin, sign);
	}
	for (let k = start + 1; k <= end; k++) {
		if (k === start + 1 ? !wrap || side[k] !== side[k + w - 1] : side[k] !== side[k - 1]) edges.push(k - 1, k - row - 1);
		if (j === 1 ? closed : side[k] !== side[k - row]) edges.push(k - row, k - row - 1);
		if (k === end && !wrap) edges.push(k, k - row);
		if (j === h && closed) edges.push(k, k - 1);
	}
}
function silhouette(ctx, { runs, X, Y, w }) {
	const row = w + 1;
	ctx.beginPath();
	for (let i = 0; i < runs.length; i += 3) {
		const a = runs[i], b = runs[i + 1], sign = runs[i + 2];
		ctx.moveTo(X[a - row], Y[a - row]);
		for (let l = a + sign; l !== b + sign; l += sign) ctx.lineTo(X[l - row], Y[l - row]);
		for (let l = b; l !== a - sign; l -= sign) ctx.lineTo(X[l], Y[l]);
		ctx.closePath();
	}
}
function outline(ctx, { edges, X, Y }) {
	ctx.beginPath();
	for (let i = 0; i < edges.length; i += 2) {
		const a = edges[i], b = edges[i + 1];
		ctx.moveTo(X[a], Y[a]);
		ctx.lineTo(X[b], Y[b]);
	}
}
//#endregion
//#region src/packs/bastion/flat.js
const { sin: sin$1, cos, exp, PI: PI$1, min, max, hypot, floor } = Math, tau$1 = 2 * PI$1;
const smooth = (x, a, b) => {
	const u = max(0, min(1, (x - a) / (b - a)));
	return u * u * (3 - 2 * u);
};
const hexX = Array.from({ length: 6 }, (_, i) => cos((i + .5) * PI$1 / 3));
const hexY = Array.from({ length: 6 }, (_, i) => sin$1((i + .5) * PI$1 / 3));
const spiral = Array.from({ length: 250 }, (_, i) => {
	const radius = .1 + i % 50 * .088;
	return {
		radius,
		angle: floor(i / 50) * tau$1 / 5 + radius * .91,
		first: i % 50 === 0
	};
});
function drawBarrier(ctx, s, t, wx = 0, wz = 0) {
	ctx.save();
	const hash = (i) => {
		const f = sin$1(i * 81.13 + (s.seed ?? s.id ?? 1) * .79) * 5281.37;
		return f - floor(f);
	};
	const v = s.variant, mode = s.shieldMode || "still", steady = mode === "still", breaking = mode === "break";
	const impact = mode === "impact", raise = mode === "raise", duration = s.duration || 6;
	const phase = impact || mode === "powered" ? t / duration % 1 : min(1, t / duration);
	const hit = steady || mode === "powered" || raise ? 1.6 : impact || breaking ? (phase - .36) * duration : -1;
	const force = steady || mode === "powered" || raise ? 0 : s.force ?? 1, age = max(0, hit);
	const build = raise ? smooth(phase, 0, .24) * (1 - smooth(phase, .8, 1)) : 1;
	const fracture = breaking ? smooth(phase, .39, .77) : 0;
	t = steady ? 0 : phase * tau$1;
	const shine = breaking ? 1 - smooth(phase, .78, 1) : 1;
	const damage = steady || mode === "powered" || raise ? s.damage : impact || breaking ? max(breaking ? .82 : .13, s.damage ?? 0) * smooth(phase, .36, .52) * (impact ? 1 - smooth(phase, .72, .98) : 1) : 0;
	const energy = hit >= 0 ? force * exp(-1.67 * age) : 0;
	if (shine <= .001) {
		ctx.restore();
		return;
	}
	const low = s.lod >= 2;
	const grid = projectSurface(v, low, v === 39 && (steady || mode === "powered"), damage, s.seed ?? s.id ?? 1, hash);
	const [ink, mid, tip] = s.colors, x0 = (s.impactX ?? 0) * 2, y0 = 2.73 + (s.impactY ?? 0) * 2;
	const alpha = ctx.globalAlpha * shine * (s.style === "natural" ? .76 : 1);
	const width = s.style === "toon" ? 1.68 : s.style === "stylized" ? 1.28 : 1;
	const stroke = (color, a, b) => {
		ctx.globalAlpha = alpha * min(1, a);
		ctx.strokeStyle = color;
		ctx.lineWidth = b * width;
		ctx.stroke();
	};
	const ring = (x, y, r) => {
		ctx.moveTo(x + r, y);
		ctx.arc(x, y, r, 0, tau$1);
	};
	ctx.lineJoin = "round";
	ctx.lineCap = "round";
	const frame = {
		ctx,
		s,
		t,
		wx,
		grid,
		hash,
		steady,
		breaking,
		raise,
		duration,
		phase,
		hit,
		force,
		age,
		build,
		fracture,
		damage,
		energy,
		low,
		ink,
		mid,
		tip,
		x0,
		y0,
		alpha,
		stroke,
		ring
	};
	ctx.save();
	clipCells(frame);
	silhouette(ctx, grid);
	ctx.save();
	ctx.clip();
	glassLayer(frame);
	if (!steady) movingLines$1(frame);
	contact(frame);
	ctx.restore();
	ctx.globalCompositeOperation = "lighter";
	outline(ctx, grid);
	highlights(frame);
	ctx.restore();
	ctx.globalCompositeOperation = "lighter";
	fragments(frame);
	ctx.restore();
}
function clipCells({ ctx, low, build, fracture, x0, y0, hash }) {
	if (build < 1 || fracture > 0) {
		ctx.beginPath();
		const cell = low ? .32 : .227, dx = cell * .8661, dy = cell * .5;
		for (let i = -13; i <= 13; i++) for (let j = -4; j < 24; j++) {
			const x = (i + .5 * (j & 1)) * 2 * dx, y = j * cell * 1.5, q = hash(313 * i + j);
			if (build < 1 && .052 + .69 * max(0, min(1, (y + .21 * x) / 6.43)) + .13 * q > build) continue;
			if (fracture > 0 && .096 + .46 * min(1, hypot(x - x0, y - y0) * .26) + .37 * q < fracture) continue;
			ctx.moveTo(x, y - cell);
			ctx.lineTo(x + dx, y - dy);
			ctx.lineTo(x + dx, y + dy);
			ctx.lineTo(x, y + cell);
			ctx.lineTo(x - dx, y + dy);
			ctx.lineTo(x - dx, y - dy);
			ctx.closePath();
		}
		ctx.clip();
	}
}
function glassLayer({ ctx, s, t, grid, x0, y0, alpha, ink, mid, age, damage, low, hash, stroke, ring }) {
	const glass = ctx.createRadialGradient(x0, y0, 0, x0, y0, 4);
	glass.addColorStop(0, mid);
	glass.addColorStop(.52, ink);
	glass.addColorStop(1, mid);
	ctx.globalAlpha = alpha * .35;
	ctx.fillStyle = glass;
	ctx.fillRect(-6, -2, 12, 10);
	ctx.globalCompositeOperation = "lighter";
	ctx.beginPath();
	switch (s.finish) {
		case 1:
			for (let j = 1; j <= 11; j++) {
				const r = j * .36, spin = sin$1(t + j) * .31;
				ring(x0, y0, r);
				for (let i = 0; i < 32; i++) {
					const a = tau$1 * i / 32 + spin, b = a + (i % 2 ? .039 : 0);
					ctx.moveTo(x0 + r * cos(a), y0 + r * sin$1(a));
					ctx.lineTo(x0 + (r + .14) * cos(b), y0 + (r + .14) * sin$1(b));
				}
			}
			break;
		case 2:
			for (let i = 0; i <= 36; i++) grid.crossWave[i] = .047 * cos((i * .25 - 4.5) * 4 - t * 3);
			for (let j = -4; j <= 23; j++) for (let i = 0; i <= 36; i++) {
				const x = i * .25 - 4.5, y = j * .31 + .12 * sin$1(2 * x + t + j * .37) + grid.crossWave[i];
				if (!i) ctx.moveTo(x, y);
				else ctx.lineTo(x, y);
			}
			break;
		case 3:
			for (let i = -21; i <= 21; i++) for (const d of [-1, 1]) {
				const x = i * .62 + .09 * sin$1(t * 2);
				ctx.moveTo(x, -1);
				ctx.lineTo(x + 8 * d, 7);
			}
			break;
		case 5:
			for (let j = 0; j < 28; j++) for (let i = 0; i <= 32; i++) {
				const r = .11 + .147 * i, a = tau$1 * j / 28 + r * .79 + t / 2 + .11 * sin$1(4 * r + t);
				const x = x0 + r * cos(a), y = y0 + r * sin$1(a);
				if (!i) ctx.moveTo(x, y);
				else ctx.lineTo(x, y);
			}
			break;
		default: {
			const size = low ? .32 : .227;
			for (let j = -4; j < 24; j++) for (let i = -13; i <= 13; i++) {
				const k = i + j * 38, x = (i + .5 * (j & 1)) * size * 1.732, y = j * size * 1.5;
				if (age > .68 && damage > 0 && hypot(x - x0, y - y0) < 3.6 * damage && hash(k) > .94 - .18 * damage) continue;
				const r = size * (s.finish === 4 ? .98 : .89 + .07 * sin$1(k));
				ctx.moveTo(x + r * hexX[0], y + r * hexY[0]);
				for (let a = 1; a < 6; a++) ctx.lineTo(x + r * hexX[a], y + r * hexY[a]);
				ctx.closePath();
			}
		}
	}
	stroke(mid, .51, s.finish === 4 ? .013 : .018);
}
function movingLines$1({ ctx, s, t, grid, x0, y0, phase, mid, tip, raise, build, stroke }) {
	const start = phase * 2 - floor(phase * 2);
	ctx.beginPath();
	switch (s.finish) {
		case 1:
			for (let i = 1; i <= 12; i++) {
				const a = t * (i % 2 ? 1 : -1) + i * .79, r = .36 * i;
				ctx.moveTo(x0 + r * cos(a), y0 + r * sin$1(a));
				ctx.arc(x0, y0, r, a, a + .93);
			}
			break;
		case 2:
			for (let j = 0; j <= 60; j++) {
				const x = j * .16 - 4.8;
				grid.alongWave[j] = .14 * sin$1(x * 2.7 + t);
				grid.crossWave[j] = .05 * cos(3 * x + t * 2);
			}
			for (let i = -2; i < 5; i++) for (let j = 0; j <= 60; j++) {
				const x = j * .16 - 4.8, y = (i + start) * 2 + grid.alongWave[j] + grid.crossWave[j];
				if (!j) ctx.moveTo(x, y);
				else ctx.lineTo(x, y);
			}
			break;
		case 3:
		case 4:
			for (let j = -6; j <= 6; j++) {
				const x = (j + start) * 2.71;
				if (s.finish === 3) for (const d of [-1, 1]) {
					ctx.moveTo(x, -1);
					ctx.lineTo(x + d * 8, 7);
				}
				else {
					ctx.moveTo(x, -1);
					ctx.lineTo(x + 4.73, 7);
				}
			}
			break;
		case 5:
			for (const { radius, angle, first } of spiral) {
				const a = angle - t, x = x0 + radius * cos(a), y = y0 + radius * sin$1(a);
				if (first) ctx.moveTo(x, y);
				else ctx.lineTo(x, y);
			}
			break;
		default: for (let j = -1; j < 4; j++) for (let i = -13; i <= 13; i++) {
			const x = i * .39, y = (j + start) * 2.8 - x * .23 + .042 * (i % 2);
			if (i === -13) ctx.moveTo(x, y);
			else ctx.lineTo(x, y);
		}
	}
	stroke(mid, .17, .22);
	stroke(mid, .33, .079);
	stroke(tip, .64, .017);
	if (raise && build < 1) {
		ctx.beginPath();
		ctx.moveTo(-5, 9.3 * (build - .12) + 1.05);
		ctx.lineTo(5, 9.3 * (build - .12) - 1.05);
		stroke(mid, .38, .84);
		stroke(tip, .71, .18);
	}
}
function contact({ ctx, x0, y0, mid, tip, age, energy, damage, alpha, hash, stroke, ring }) {
	if (energy > .01) {
		const glow = ctx.createRadialGradient(x0, y0, 0, x0, y0, 1.52);
		glow.addColorStop(0, tip);
		glow.addColorStop(.29, mid);
		glow.addColorStop(1, mid + "00");
		ctx.fillStyle = glow;
		ctx.globalAlpha = alpha * min(1, energy);
		ctx.fillRect(x0 - 2, y0 - 2, 4, 4);
		ctx.beginPath();
		ring(x0, y0, age * 6.4);
		ring(x0, y0, age * 4);
		stroke(mid, energy * .52, .158);
		stroke(tip, energy, .033);
	}
	if (damage > .001) {
		ctx.beginPath();
		for (let i = 0; i < 13; i++) {
			const a = i * tau$1 / 13 + hash(i) * .24, l = min(age * 8, .72 + hash(i + 92) * 3.11);
			ctx.moveTo(x0, y0);
			for (let j = 1; j <= 11; j++) {
				const b = a + (hash(81 * i + j) - .5) * .24;
				ctx.lineTo(x0 + cos(b) * l * j / 11, y0 + sin$1(b) * l * j / 11);
			}
		}
		stroke(mid, .67 * damage, .083);
		stroke(tip, damage, .027);
	}
}
function highlights({ ctx, s, t, grid: { X, Y }, mid, tip, steady, fracture, low, hash, stroke, ring }) {
	stroke(mid, .29, .098);
	stroke(mid, .76, .045);
	stroke(tip, .9, .012);
	if (!steady && fracture < .82) {
		const count = Math.floor((low ? 24 : 61) * min(1.7, s.density ?? 1));
		for (let i = 0; i < count; i++) {
			const k = floor(hash(i + 457) * X.length), x = X[k], y = Y[k];
			const f = (.5 + .5 * cos(t * 3 + tau$1 * hash(i) + y * 2.7)) ** 9;
			if (f < .09) continue;
			const r = .052 + .097 * f;
			ctx.beginPath();
			ring(x, y, r * .18);
			ctx.moveTo(x - r, y);
			ctx.lineTo(x + r, y);
			ctx.moveTo(x, y - r);
			ctx.lineTo(x, y + r);
			stroke(mid, .42 * f, .063);
			stroke(tip, f, .018);
		}
	}
}
function fragments({ ctx, s, wx, grid: { X, Y }, x0, y0, energy, breaking, hit, tip, low, hash, force, duration, alpha }) {
	if (energy > .016 || breaking && hit > 0) {
		ctx.fillStyle = tip;
		const count = Math.floor((low ? 29 : 76) * min(1.7, s.density ?? 1)), drift = max(-7, min(7, wx)) * .09;
		for (let i = 0; i < count; i++) {
			const k = floor(hash(i + 457) * X.length), sx = breaking ? X[k] : x0, sy = breaking ? Y[k] : y0;
			const q = hash(i), v = hash(i + 319), a = v * tau$1;
			const b = hit - (breaking ? duration * (.079 + .029 * hypot(sx - x0, sy - y0) + .111 * q) : .21 * q);
			if (b <= 0 || b > 1 + v) continue;
			const u = b * (1 + 5 * q) * force * (breaking ? .63 : 1);
			const x = sx + sin$1(a) * u + drift * b * b, y = sy + cos(a) * u - 3.57 * b * b + (breaking ? .74 * b : 0);
			if (y < .03) continue;
			const f = 1 - smooth(b, .19, 1 + v), r = breaking ? .213 : .087, dx = cos(a + b * 5) * f * r, dy = sin$1(a + b * 5) * f * r;
			ctx.globalAlpha = alpha * f;
			ctx.beginPath();
			ctx.moveTo(x + dx, y + dy);
			ctx.lineTo(x - dx + .33 * dy, y - dy - .33 * dx);
			ctx.lineTo(x - dx - .33 * dy, y - dy + .33 * dx);
			ctx.fill();
		}
	}
}
const bastionPick = {
	active: () => true,
	limit: 1.65,
	flat: nearSurface,
	aim: (s, x, y, uv) => {
		const breakApart = s.shieldMode === "break";
		return [{
			impactX: x,
			impactY: y,
			impactZ: uv[2],
			shieldMode: breakApart ? "break" : "impact",
			force: s.force || 1,
			loop: !breakApart,
			repeat: breakApart ? s.repeat : true
		}, .36];
	}
};
//#endregion
//#region src/packs/bastion/camera.js
const { sin, PI } = Math, tau = 2 * PI;
const tallForms = /* @__PURE__ */ new Set([
	1,
	2,
	6,
	9,
	10,
	11,
	15,
	21,
	24,
	30,
	37
]);
function bastionShots(s) {
	if (s.shieldMode === "raise") return [
		[0, "Shield base"],
		[.24, "Full silhouette"],
		[.8, "Fade-out"]
	];
	if (s.shieldMode === "powered" || !contacts(s).length) return [
		[0, "Full shield"],
		[.33, "Surface glide"],
		[.72, "Return"]
	];
	return [
		[0, "Shield profile"],
		[.19, "Target approach"],
		[.36, "Impact close-up"],
		[.54, s.shieldMode === "break" ? "Shattering glass" : "Pulse propagation"],
		[.8, "Pullback"]
	];
}
function bastionFrame(s, p) {
	const sign = s.variant % 2 ? -1 : 1;
	const impact = contacts(s).length > 0;
	const build = s.shieldMode === "raise";
	const shape = tallForms.has(s.variant);
	const arc = sin(PI * p) ** 2;
	const approach = impact ? ease(p, .19, .36) * (1 - ease(p, .405, .68)) : 0;
	const close = build ? ease(p, .015, .24) * (1 - ease(p, .7, .98)) : arc;
	const dome = s.variant === 3 || s.variant === 34, seal = s.variant === 0;
	const aim = [
		approach * (s.impactX ?? 0) * 1.32,
		2.66 + approach * ((s.impactY ?? 0) * 1.36 + (dome || seal ? .16 : 0)),
		dome ? 1.09 * approach : 0
	];
	if (build) aim[1] -= 1.57 * (1 - ease(p, 0, .22));
	const height = shape ? 3.1 : dome && impact ? 3.47 : 1.18;
	return railFrame(aim, .33 * sign * sin(tau * p) * (impact ? 1.21 : .71), 1.91 + (height - 1.91) * close - (dome ? .54 : 1.32) * approach, 13.12 - 1.37 * close - (dome ? .97 : seal ? 2.36 : 3.46) * approach, 38 + .86 * close);
}
const bastionSource = (s) => contacts(s).length ? {
	point: [
		2 * (s.impactX || 0),
		2.73 + 2 * (s.impactY || 0),
		1
	],
	power: 5
} : null;
const bastionCamera = {
	battle: (s) => s.viewMode === "cinema" && s.shieldMode !== "still",
	rail: true,
	shots: bastionShots,
	frame: bastionFrame,
	source: bastionSource,
	cuts: () => [.36]
};
//#endregion
//#region src/packs/bastion/lanes.js
function innerSkin(add, surface, round, raising, breaking) {
	const inner = add(surface, `
    attribute float part;
    void main(){
      P=position;tile=uv;groupID=part;
      vec3 center=vec3(0.,2.71,0.);
      vec3 v=center+(P-center)*vec3(.972,.972,.935);
      ${round ? "" : "v.z-=.178;"}
      gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
    }`, `
    float band(float p,float w){return 1.-smoothstep(w,w+fwidth(p)+.003,abs(p));}
    void main(){
      vec2 uv0=P.xy-vec2(0.,2.73);
      float r=length(uv0);
      float theta=atan(uv0.y,uv0.x+.00001);
      float dist=length(P-site);
      float front=step(0.,hit)*force*exp(-abs(dist-max(0.,hit)*5.1*reach)*3.1)*exp(-max(0.,hit)*1.6);
      float depth=.5+.5*cos(P.x*5.-clock+P.z*4.2);
      vec2 margin=min(tile,1.-tile);
      float border=${round ? "margin.y" : "min(margin.x,margin.y)"};
      float weave=sin(P.y*8.46+P.z*3.1+depth*2.-clock*2.);
      float lobe=sin(theta*8.+clock);
      float d=r-1.42-.35*lobe;
      float mark=band(d,.012)+band(abs(d)-.115,.005);
      float outline=band(border-.028,.003)+.66*band(border-.046,.003);
      float nodes=band(abs(sin(theta*16.+clock*2.)),.081)*exp(-abs(d)*4.7);
      float flow=.36+.64*pow(.5+.5*weave,3.);
      float damage=smoothstep(.15,.83,crack)*exp(-dist*.84);
      float fade=shine*(1.-damage);
      ${raising ? "fade*=smoothstep(.0,.3,build-.64*P.y/6.);" : ""}
      ${breaking ? "fade*=1.-smoothstep(.07,.53,fracture);" : ""}
      vec3 tint=mix(a,b,.42+.3*depth);
      float glass=.034+flow*.073+front*.22;
      float light=.15*outline+${round ? ".047" : ".19"}*mark+.33*nodes;
      gl_FragColor=vec4(tint+c*light,fade*sat(light+glass));
    }`, 2);
	inner.name = "Subsurface inlay";
}
const orbit = `
  vec3 curve(float s,float lane){
    vec3 n=surfaceNormal;
    vec3 U=normalize(cross(abs(n.y)>.94?vec3(1.,0.,0.):vec3(0.,1.,0.),n));
    vec3 V=cross(n,U);
    float turn=lane*2.4+s*15.-clock*3.;
    float swirl=step(.5,lane)*(.11+.043*lane)*sin(s*2.14);
    float side=mod(floor(seed),2.)<.5?-1.:1.;
    vec3 offset=U*(side*4.17*s)+V*(1.15*s+.46*sin(2.81*s))+n*3.51*s;
    offset+=swirl*(U*cos(turn)+V*sin(turn));
    return site+offset;
  }
`;
const lanceVertex = orbit + `
  attribute float instanceKey;
  varying vec4 ray;
  void main(){
    float lane=instanceKey;
    float t=1.+hit*.98;
    float f=t*(.54+.46*t);
    float along=max(.0,1.-f+(1.-uv.x)*.54);
    float flare=step(lane,.1);
    float span=mix(.029,.196,flare)*(.17+.83*uv.x);
    vec3 center=curve(along,lane);
    vec3 dir=mat3(modelViewMatrix)*(curve(along+.003,lane)-center);
    vec4 mv=modelViewMatrix*vec4(center,1.);
    mv.xy+=normalize(vec2(-dir.y,dir.x)+vec2(.0001))*span*position.y*length(modelViewMatrix[0].xyz);
    gl_Position=projectionMatrix*mv;
    float opacity=smoothstep(-1.04,-.73,hit)*(1.-smoothstep(.0,.22,hit));
    ray=vec4(uv.x,position.y,opacity*sat(force),flare);
  }
`;
const lanceFragment = `
  varying vec4 ray;
  void main(){
    float core=exp(-abs(ray.y)*8.);
    float edge=1.-smoothstep(.21,.98,abs(ray.y));
    float brightness=ray.z*pow(ray.x,1.43);
    vec3 color=mix(c,b,.48)*(.77+.73*core)+c*core*.75;
    gl_FragColor=vec4(color,brightness*edge*(.57+ray.w*.38));
  }
`;
const casingVertex = orbit + `
  attribute float layerIndex;
  varying vec3 localView;
  varying vec3 enamel;
  void main(){
    float t=1.+hit*.98;
    float f=t*(.54+.46*t);
    float along=max(.0,1.-f);
    float alpha=smoothstep(-1.04,-.73,hit)*(1.-smoothstep(.0,.089,hit));
    float size=alpha*(.54+.46*sat(force));
    float z=uv.y;
    float vane=step(.5,layerIndex);
    float tail=mix(.88,1.29,vane);
    vec3 dir=normalize(curve(along+.001,.0)-curve(along,.0)+vec3(.00001));
    vec3 U=normalize(cross(abs(dir.y)>.94?vec3(1.,0.,0.):vec3(0.,1.,0.),dir));
    vec3 V=cross(dir,U);
    float phi=6.2831853*uv.x;
    float turn=layerIndex*2.094395+clock*2.7+z*2.12;
    vec3 radial=cos(turn)*U+sin(turn)*V;
    vec3 side=cross(dir,radial);
    float taper=pow(max(0.,sin(3.1415926*z)),.63);
    vec3 core=.126*(U*cos(phi)+V*sin(phi))*taper*min(1.,z*3.);
    vec3 blade=taper*(radial*(.071+.18*z+.055*cos(phi))+side*.022*sin(phi));
    vec3 p=curve(along,.0)+size*(mix(core,blade,vane)+dir*tail*z);
    localView=(modelViewMatrix*vec4(p,1.)).xyz;
    enamel=vec3(z,vane,alpha);
    gl_Position=projectionMatrix*vec4(localView,1.);
  }
`;
const casingFragment = `
  varying vec3 localView;
  varying vec3 enamel;
  void main(){
    vec3 N=normalize(cross(dFdx(localView),dFdy(localView))+vec3(.00001));
    float rim=pow(1.-sat(abs(dot(normalize(-localView),N))),2.);
    float rings=exp(-78.*abs(fract(enamel.x*5.)-.46));
    float spec=pow(abs(dot(N,normalize(-localView)+vec3(-.2,.3,.1))),12.);
    vec3 metal=mix(a,b,.19+.45*rim)+c*(.26+min(1.,spec)+rings);
    vec3 energy=mix(b,c,.52+.29*rim)*(.87+rim*.81+rings);
    gl_FragColor=vec4(mix(energy,metal,enamel.y),enamel.z*sat(force)*(gl_FrontFacing?.79:.28));
  }
`;
//#endregion
//#region src/packs/bastion/geometry.js
function shell(shape, lod) {
	const { count, columns, rows } = profiles[shape], mesh = new T.BufferGeometry();
	const detail = [
		1,
		.72,
		.48,
		.29
	][lod] || 1;
	const nu = Math.max(6, Math.ceil(detail * columns));
	const nv = Math.max(4, Math.ceil(detail * rows));
	const vertices = count * (nu + 1) * (nv + 1);
	const positions = new T.Float32BufferAttribute(vertices * 3, 3);
	const texcoords = new T.Float32BufferAttribute(vertices * 2, 2);
	const parts = new T.Float32BufferAttribute(vertices, 1);
	const index = new (vertices > 65535 ? T.Uint32BufferAttribute : T.Uint16BufferAttribute)(6 * count * nu * nv, 1);
	const pos = positions.array, uv = texcoords.array, cells = parts.array, indices = index.array;
	let n = 0, cursor = 0;
	for (let i = 0; i < count; i++) for (let j = 0; j <= nv; j++) for (let k = 0; k <= nu; k++, n++) {
		const u = k / nu, v = j / nv, p = point(shape, u, v, i);
		pos[n * 3] = p[0];
		pos[n * 3 + 1] = p[1];
		pos[n * 3 + 2] = p[2];
		uv[n * 2] = u;
		uv[n * 2 + 1] = v;
		cells[n] = i;
		if (!j || !k) continue;
		indices[cursor++] = n - 1;
		indices[cursor++] = n - nu - 2;
		indices[cursor++] = n;
		indices[cursor++] = n;
		indices[cursor++] = n - nu - 2;
		indices[cursor++] = n - nu - 1;
	}
	mesh.setAttribute("position", positions);
	mesh.setAttribute("uv", texcoords);
	mesh.setAttribute("part", parts);
	mesh.setIndex(index);
	return mesh;
}
function anchors(r, { form, simple, attack, wrap }) {
	const { count, closed } = profiles[form], density = Math.max(.15, r.density ?? 1);
	const pins = Math.max(9, Math.floor((simple ? 34 : 88) * density));
	const n = pins + (attack ? Math.floor((simple ? 46 : 149) * density * (r.spall ?? 1)) : 0), positions = new Float32Array(n * 4);
	const fract = (x) => x - Math.floor(x);
	for (let i = 0; i < n; i++) {
		const u = fract(.377 + i * .61803398875), v = fract(.186 + i * .754877666);
		const edge = i % 4;
		const a = point(form, i < pins && !wrap && edge === 0 ? 0 : u, i < pins && edge === 1 && closed ? 1 : v, i % count);
		const pos = 4 * i;
		positions[pos] = a[0];
		positions[pos + 1] = a[1];
		positions[pos + 2] = a[2];
		positions[pos + 3] = i < pins ? -i - 1 : i + 1;
	}
	return instancedPlane({
		width: 1,
		height: 1,
		count: n,
		attributes: { anchor: [positions, 4] }
	});
}
function approach(simple) {
	const count = simple ? 3 : 7;
	const keys = Float32Array.from({ length: count }, (_, i) => i);
	return instancedPlane({
		count,
		segX: simple ? 24 : 72,
		attributes: { instanceKey: [keys, 1] }
	});
}
function casing() {
	return instancedPlane({
		width: 1,
		height: 1,
		segX: 44,
		segY: 18,
		count: 4,
		attributes: { layerIndex: [[
			0,
			1,
			2,
			3
		], 1] }
	});
}
//#endregion
//#region src/packs/bastion/skin.js
const glassForms = /* @__PURE__ */ new Set([
	3,
	4,
	5,
	9,
	10,
	12,
	16,
	17,
	26,
	34,
	35
]);
const design = [
	"float plate=0.36*edge+.57*cellLight;float trim=smoothstep(.64,.79,cellLight)*.16;",
	`float z=radius*3.; float orbit=fract(z-.2);
   float letters=abs(sin(theta*30.+floor(z)*43.+sin(clock))*sin(z*16.+sin(theta*27.)*2.6));
   float plate=.82*exp(-abs(orbit-.12)*43.)+.54*smoothstep(.55,.69,letters)*smoothstep(.0,.13,.29-abs(orbit-.58));
   float trim=.78*exp(-abs(length(p)-1.9)*69.)+.19*cellLight;`,
	`float lines=sin(14.*P.y+sin(P.x*1.72+clock)*2.+sin(P.z*3.-clock)+clock*3.);
   float plate=.39*pow(.5+.5*lines,4.)+.24*pow(.5+.5*cos(P.y*71.+lines*4.-clock*4.),7.);
   float trim=.35*edge;`,
	`float diamonds=abs(fract((P.x+P.z+P.y)*2.)-.5)+abs(fract((P.x+P.z-P.y)*2.)-.5);
   float plate=.82*exp(-diamonds*9.)+.36*exp(-abs(diamonds-.48)*43.);
   float trim=.48*edge+pow(.5+.5*cos(P.y*12.+clock),14.)*.5;`,
	`float plate=.19+.31*id+.47*cellLight+.25*sin(2.*theta+P.y*2.+clock);
   float trim=pow(sat(dot(normal,normalize(vec3(sin(clock),.8,.47)))),5.)*.9;`,
	`float lines=.5+.5*cos(theta*12.+radius*8.+sin(3.*P.y+clock)*3.+4.*clock);
   float plate=.65*pow(lines,5.)+.17*step(.46,lines);float trim=.35*cellLight+.32*edge;`
];
const conduit = [
	"P.y*.36+.083*floor(field.x)+.026*field.y",
	"radius*.67+theta*.31830989",
	"P.y*.51+.087*sin(P.x*2.7+P.z+clock)",
	"(P.x+P.z)*.37+abs(P.y-2.67)*.31",
	"P.y*.26-P.x*.42+.075*id",
	"theta*.47746483+radius*.44+.061*sin(3.*P.y-clock)"
];
function movingLines({ finish, raise, breaking }) {
	return `
      // Short bright leading rail, a broader wake, and a counter-flow in
      // the cell boundaries. Each finish has its own propagation direction.
      float path=${conduit[finish] || conduit[0]};
      float band=abs(fract(path-2.*cycle+.5)-.5);
      float lead=1.-smoothstep(.007,.036+min(.045,fwidth(path)),band);
      float trail=exp(-14.*band);
      float runner=pow(.5+.5*cos(6.283185*(tile.x+tile.y+groupID*.23)-clock*3.),8.);
      float nodes=exp(-length(q)*18.)*pow(.5+.5*sin(clock*3.+id*31.),6.);
      float inkTrace=trail*(.17+.41*plate+.33*trim)+lead*(.18+.36*cellLight);
      bright+=inkTrace+edge*(.15+.95*runner)+nodes*.83;
      bright+=.08*sin(clock*2.+P.y+P.x*.42)*plate;
      ${raise ? `
      float delay=.052+.69*sat((P.y+.21*P.x+.28*P.z)/6.43)+id*.13;
      delay*=1.-edge*.42;
      visibility=smoothstep(max(0.,delay-.05),delay+.094,build);
      bright+=1.17*exp(-abs(delay-build)*29.);
      ` : ""}
      ${breaking ? `
      float release=.096+.46*sat(radius*.26)+.32*id+.08*hash(vec2(groupID,seed));
      visibility=1.-smoothstep(release-.041,release+.02,fracture);
      bright+=.91*exp(-abs(release-fracture)*39.);
      ` : ""}
      if(visibility<.002)discard;
      `;
}
function skinMaterial(add, surface, r, { form, steady, wrap, impact, raise, breaking }) {
	const finish = r.finish ?? 0;
	return add(surface, `
    varying vec3 viewer;
    attribute float part;
    void main(){
      P=position;tile=uv;groupID=part;
      // Rigid in world space. Only released fragments can separate.
      vec3 pos=P;
      ${form === 39 && (steady || r.shieldMode === "powered") ? "pos.xy+=(P.xy-vec2(0.,2.73))*(.21+hash(vec2(part))*.32)*crack*crack;pos.z+=sin(part*53.)*crack;" : ""}
      vec4 mv=modelViewMatrix*vec4(pos,1.);
      viewer=-mv.xyz*mat3(modelViewMatrix);
      gl_Position=projectionMatrix*mv;
    }`, `
    varying vec3 viewer;
    ${r.variationProfile ? "uniform vec2 cellPattern;" : ""}
    float glow(float d,float width){return width/(abs(d)+width);}
    void main(){
      vec2 p=P.xy-vec2(0.,2.73);
      vec3 normal=normalize(cross(dFdx(P),dFdy(P))+vec3(.000001));
      vec3 eye=normalize(viewer);
      float fres=pow(max(0.,1.-abs(dot(normal,eye))),2.);
      vec3 reflected=reflect(-eye,normal);
      float sky=smoothstep(-.3,.7,reflected.y);
      float sun=pow(sat(dot(normalize(vec3(-.31,.53,.74)),reflected)),17.);
      float gleam=exp(-abs(reflected.y+.12+reflected.x*.23)*12.);
      float rim=exp(-abs(reflected.x-.79)*19.);
      float radius=length(p)+.0001,theta=atan(p.y,p.x+.00001);
      vec2 field=vec2(P.x+P.z*.577,P.y-P.z*.352)*2.65;
      ${r.variationProfile ? "field=rot(cellPattern.y)*field*cellPattern.x;" : ""}
      vec2 scale=vec2(1.,1.732);
      vec2 g=mod(field,scale)-scale*.5,h=mod(field+scale*.5,scale)-scale*.5;
      vec2 q=dot(g,g)<dot(h,h)?g:h;
      float id=hash(floor((field-q)*3.+seed));
      q=abs(q);
      float hexd=.5-max(dot(q,vec2(.5,.866)),q.x);
      float cellLight=exp(-abs(hexd)*32.)*(.44+.36*sin(id*55.+clock*2.+P.y));
      vec2 sides=min(tile,1.-tile)/max(fwidth(tile),vec2(.0001));
      float edge=${!steady && wrap ? form === 16 ? "0." : "exp(-.81*sides.y)" : "exp(-.81*min(sides.x,sides.y))"};
      ${design[r.finish] || design[0]}
      vec3 offset=P-site;
      radius=length(offset)+.0001;
      theta=atan(offset.y,offset.x+.00001);
      float age=max(hit,0.);
      float ring=step(0.,hit)*exp(-age*1.67)*force;
      float shockDistance=radius/max(.25,reach);
      float front=shockDistance-age*6.4;
      float ignite=ring*exp(-abs(front)*3.6);
      float shock=ring*(1.06*glow(front,.071)+.56*glow(shockDistance-age*4.,.12)+1.71*exp(-radius*3.3));
      shock+=ignite*(.61*cellLight+.36*plate+.19*id)+ring*cellLight*glow(front+.71,.16);
      float relight=${impact ? "smoothstep(.61,.79,cycle)*(1.-smoothstep(.89,.99,cycle))" : "0."};
      shock+=relight*glow(radius-16.*(.96-cycle),.134)*(.4+.58*cellLight);
      float damage=crack*smoothstep(-.6,.25,age*8.*reach-radius);
      float split=0.;
      if(damage>.001){
        float w=theta*2.069+seed+.096*sin(9.*radius+theta*7.)+.083*sin(19.*radius+theta*3.);
        float d=abs(fract(w)-.5)*radius;
        float crackLine=glow(d,.012+.24*min(.068,fwidth(d)))*smoothstep(1.3,1.9,damage+hash(vec2(floor(w),seed))+.6-.13*radius);
        float fissure=1.-smoothstep(.009,.058,hexd);
        split=damage*(crackLine*2.6+fissure*.56*step(.45,id));
        if(id>.94-.18*damage && hexd>.022 && radius<3.6*damage && age>.25+id*.43)discard;
      }
      float edgeGlint=(.13+.41*fres)*gleam+.35*sun+.13*rim;
      float bright=.057+.57*plate+.53*trim+.71*edge+.38*fres+.095*id+shock+split;
      bright+=.055*sky+edgeGlint+.33*cellLight*edgeGlint;
      float visibility=1.;
      ${steady ? "" : movingLines({
		finish,
		raise,
		breaking
	})}

      ${r.style === "toon" ? "bright=floor(bright*4.)*.31;" : r.style === "natural" ? "bright*=.77;" : r.style === "stylized" ? "bright=.26*floor(4.*bright)+.12;" : ""}
      float pane=pow(sat(1.-2.*hexd),3.);
      vec3 rgb=mix(a,b,sat(bright*1.36))+c*(.32*trim+max(0.,bright-.65)*1.03);
      rgb+=c*(sun*.41+.14*gleam+.12*pane)+mix(a,b,.56)*sky*.23;
      rgb*=1.-.52*damage*exp(-radius*1.7);
      float glass=${glassForms.has(form) ? ".82" : "1."};
      gl_FragColor=vec4(rgb,sat(bright*.73)*shine*visibility*(gl_FrontFacing?.93:.72)*glass);
    }`, 4);
}
//#endregion
//#region src/packs/bastion/debris.js
function debris(add, geometry, breaking, duration) {
	add(geometry, `attribute vec4 anchor;
    varying vec3 info;
    void main(){
      float sid=abs(anchor.w),ra=hash(vec2(sid,seed)),rb=hash(vec2(sid,seed+57.));
      vec3 p=anchor.xyz;
      float rad=length(p-site);
      float pin=step(anchor.w,0.);
      float alpha=.0,angle=.0;
      vec2 extent;
      if(pin>.5){
        float pulse=pow(.5+.5*cos(clock*3.+ra*6.283185+2.7*p.y),10.);
        alpha=(.11+.87*pulse)*smoothstep(.09+.69*sat(p.y/6.),.19+.69*sat(p.y/6.),build);
        alpha*=1.-smoothstep(.05,.46,fracture);
        extent=vec2(.125+.29*pulse)*(.49+.72*rb);
      }else{
        float detach=${breaking ? `(.079+.029*rad+ra*.111)*${duration.toFixed(5)}` : "ra*.21"};
        float age=hit-detach;
        float t=max(age,0.),theta=rb*6.283;
        vec3 direction=normalize(p-site+vec3(.001));
        vec3 vel=(vec3(sin(theta),cos(theta),ra*.5+.09)*(1.+3.*ra)+direction*.87)*force;
        ${breaking ? "vel*=.63;vel.y+=.74;" : "p=mix(site,p,.043);"}
        p+=vel*t*reach;
        p.xz+=.09*clamp(flow,vec2(-7.),vec2(7.))*t*t;
        p.y-=3.57*t*t;
        alpha=shine*(1.-smoothstep(.19,1.+rb,t))*step(0.,age)*smoothstep(0.,.11,p.y);
        angle=theta+t*5.;
        extent=vec2(.045+.112*ra,.17+.18*ra)*alpha*${breaking ? "1.61" : "1."};
      }
      info=vec3(alpha,pin,rb);tile=uv;
      vec4 mv=modelViewMatrix*vec4(p,1.);
      mv.xy+=rot(angle)*(position.xy*extent)*length(modelViewMatrix[0].xyz);
      gl_Position=projectionMatrix*mv;
    }`, `varying vec3 info;
    void main(){
      if(info.x<.006)discard;
      vec2 p=tile*2.-1.;
      float d=length(p);
      vec3 color=mix(c*1.41,b,tile.y);
      float opacity=info.x;
      if(info.y>.5){
        float core=exp(-d*d*39.);
        float rays=exp(-min(abs(p.x),abs(p.y))*18.)*(1.-smoothstep(.07,.96,d));
        opacity*=core+.43*rays+.36*exp(-d*4.);
        color=c*(1.17+core)+b*.46;
      }else{
        float shape=max(abs(tile.x-.5)-tile.y*.52,tile.y-.93+.11*p.x);
        shape=max(shape,abs(p.x)*.51+tile.y*.36-.68);
        opacity*=1.-smoothstep(-.014,.02+min(.19,fwidth(shape)),shape);
        float edge=exp(-abs(shape)*52.);
        color=mix(a,b,.21+.52*smoothstep(-.018,.018,p.x)+.18*info.z)+c*(.23+edge);
        opacity*=.88;
      }
      gl_FragColor=vec4(color,opacity);
    }`, 5);
}
//#endregion
//#region src/packs/bastion/renderer.js
const shared = `
uniform float clock,cycle,crack,hit,force,shine,seed,build,fracture;
uniform vec3 a,b,c,site,surfaceNormal;
uniform float reach;
uniform vec2 flow,target;
varying vec3 P;
varying vec2 tile;
varying float groupID;
`;
const { smoothstep } = T.MathUtils;
const roundForms = /* @__PURE__ */ new Set([
	3,
	4,
	5,
	13,
	16,
	19,
	25,
	29,
	31,
	34,
	36
]);
function bastion(group, r) {
	const form = r.variant, simple = r.lod >= 2, steady = !r.shieldMode || r.shieldMode === "still";
	const impact = r.shieldMode === "impact", breaking = r.shieldMode === "break", raise = r.shieldMode === "raise";
	const duration = r.duration || 6;
	const { wrap } = profiles[form];
	const u = (value) => ({ value }), uniforms = {
		build: u(1),
		fracture: u(0),
		clock: u(0),
		cycle: u(0),
		crack: u(0),
		shine: u(0),
		hit: u(-1),
		force: u(r.force ?? 1),
		seed: u((r.seed ?? r.id ?? 0) % 999 * .313),
		flow: u(new T.Vector2()),
		target: u(new T.Vector2((r.impactX ?? 0) * 2, (r.impactY ?? 0) * 2)),
		a: u(new T.Color(r.colors[0])),
		b: u(new T.Color(r.colors[1])),
		c: u(new T.Color(r.colors[2]))
	};
	if (r.variationProfile) uniforms.cellPattern = u(new T.Vector2(r.variationProfile.density, r.variationProfile.spin));
	const surface = shell(form, r.lod);
	const { p: site, n: axis } = impactSite(surface, r);
	uniforms.site = u(site);
	uniforms.surfaceNormal = u(axis);
	uniforms.reach = u(r.shockRadius ?? 1);
	function add(geo, vs, fs, order) {
		const material = fxMaterial({
			uniforms,
			transparent: true,
			side: T.DoubleSide,
			depthTest: true,
			depthWrite: false,
			forceSinglePass: true,
			blending: T.AdditiveBlending,
			chunks: [
				"sat",
				"hash21_a",
				"rot"
			],
			vertex: shared + vs,
			fragment: shared + fs
		});
		const mesh = new T.Mesh(geo, material);
		mesh.userData.pickShield = order === 4;
		mesh.frustumCulled = false;
		mesh.renderOrder = order;
		group.add(mesh);
		return mesh;
	}
	const skin = skinMaterial(add, surface, r, {
		form,
		steady,
		wrap,
		impact,
		raise,
		breaking
	});
	skin.name = "Rigid contact surface";
	group.userData.setGuarded = () => {
		skin.material.blending = T.NormalBlending;
	};
	const resetGlass = () => {
		skin.material.blending = T.AdditiveBlending;
	};
	const round = roundForms.has(form);
	if (!simple) innerSkin(add, surface, round, raise, breaking);
	if (steady) {
		uniforms.clock.value = 0;
		uniforms.hit.value = 1.6;
		uniforms.force.value = 0;
		uniforms.crack.value = r.damage;
		uniforms.shine.value = 1;
		return resetGlass;
	}
	const attack = (impact || breaking) && (r.force ?? 1) > 0;
	let blast, lance, spindle;
	if (attack) {
		lance = add(approach(simple), lanceVertex, lanceFragment, 5);
		lance.name = "Converging lance";
		if (!simple) {
			spindle = add(casing(), casingVertex, casingFragment, 6);
			spindle.name = "Helical lance head";
		}
		blast = ejecta(group, r, [{
			point: site.toArray(),
			n: axis.toArray(),
			power: (r.force ?? 1) * (breaking ? 1.32 : .93),
			at: .36
		}], uniforms);
	}
	debris(add, anchors(r, {
		form,
		simple,
		attack,
		wrap
	}), breaking, duration);
	return (t, wx = 0, wz = 0) => {
		resetGlass();
		const phase = impact || r.shieldMode === "powered" ? t / duration % 1 : Math.min(1, t / duration);
		if (impact || breaking) uniforms.flow.value.set(wx, wz);
		uniforms.clock.value = phase * 2 * Math.PI;
		uniforms.cycle.value = phase;
		uniforms.hit.value = impact || breaking ? (phase - .36) * duration : 1.6;
		if (attack) {
			const time = uniforms.hit.value;
			lance.visible = time >= -1.05 && time <= .23;
			if (spindle) spindle.visible = time >= -1.05 && time <= .097;
			blast(phase * duration, wx, wz);
		}
		if (!impact && !breaking) uniforms.force.value = 0;
		uniforms.crack.value = impact || breaking ? Math.max(breaking ? .82 : .13, r.damage ?? 0) * smoothstep(phase, .36, .52) * (impact ? 1 - smoothstep(phase, .72, .98) : 1) : r.damage ?? 0;
		uniforms.shine.value = breaking ? 1 - smoothstep(phase, .78, 1) : 1;
		uniforms.build.value = raise ? smoothstep(phase, 0, .24) * (1 - smoothstep(phase, .8, 1)) : 1;
		uniforms.fracture.value = breaking ? smoothstep(phase, .39, .77) : 0;
	};
}
//#endregion
//#region src/packs/bastion/runtime.js
var runtime_default = definePackRuntime({
	key: "bastion",
	kinds: [defineRuntime({
		kind: "bastion",
		render: bastion,
		look: { steady: true },
		flat: drawBarrier,
		pick: bastionPick,
		camera: {
			...bastionCamera,
			calm: true
		}
	})]
});
//#endregion
export { runtime_default as default };
