/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { i as fieldTypes, l as volleyBody } from "./catalog.js";
import { t as playBlade } from "./bladeScore.js";
import { a as shotPlan, n as flightProgress, t as flightCurve } from "./plan.js";
import { a as localLoss, c as surfacePoint, i as hasTarget, l as surfaceRadius, n as clamp$1, r as guided, s as positionAt, t as blades } from "./ballistics.js";
//#region src/effects/ballistics/flatFieldChart.js
const { sin: sin$5, cos: cos$5, PI: PI$4, sqrt: sqrt$2, abs: abs$2, max: max$3 } = Math, tau$5 = 2 * PI$4, R = surfaceRadius;
const colors = [
	"",
	"#5dd4ff",
	"#9a8aff",
	"#ffd177",
	"#95efed",
	"#ca87ff"
];
const charts = /* @__PURE__ */ new Map();
function cellsOf(type, square) {
	const pitch = type === "lattice" ? 1 / 4.2 : 1 / 3.19;
	const side = pitch / sqrt$2(3), cells = [];
	const offsets = Array.from({ length: 6 }, (_, k) => {
		const a = PI$4 / 6 + k * PI$4 / 3;
		return [side * cos$5(a), side * sin$5(a)];
	});
	for (let i = -13; i <= 13; i++) for (let j = -11; j <= 11; j++) {
		const u = pitch * (j + (i & 1) * .5), v = side * 1.5 * i;
		if ((square ? max$3(abs$2(u), abs$2(v)) : Math.hypot(u, v)) > R + side) continue;
		const points = offsets.map(([x, y]) => surfacePoint(u + x, v + y, type));
		cells.push({
			u,
			v,
			points
		});
	}
	return cells;
}
function boundary$1(type, square, radius) {
	if (!square) return Array.from({ length: 80 }, (_, i) => surfacePoint(radius * cos$5(i * tau$5 / 80), radius * sin$5(i * tau$5 / 80), type));
	const points = [];
	for (let j = 0; j < 4; j++) {
		const c = (j + .5) * PI$4 / 2;
		const x = Math.sign(cos$5(c)) * (radius - .26), y = Math.sign(sin$5(c)) * (radius - .26);
		for (let i = 0; i <= 6; i++) {
			const a = (j + i / 6) * PI$4 / 2;
			points.push(surfacePoint(x + .26 * cos$5(a), y + .26 * sin$5(a), type));
		}
	}
	return points;
}
function lattice(type, sides) {
	const lines = [];
	for (const side of sides) for (let i = -10; i <= 10; i++) lines.push(Array.from({ length: 17 }, (_, j) => {
		const h = -R + j * R / 8;
		return surfacePoint(.49 * i + .5 * h * side, h, type);
	}));
	return lines;
}
function seal(type) {
	return {
		rings: [
			.55,
			1.74,
			2.1
		].map((radius) => boundary$1(type, false, radius)),
		flower: Array.from({ length: 121 }, (_, j) => {
			const a = tau$5 * j / 120, r = 1.23 + .39 * cos$5(6 * a);
			return surfacePoint(r * cos$5(a), r * sin$5(a), type);
		}),
		glyphs: Array.from({ length: 28 }, (_, j) => Array.from({ length: 4 }, (_, i) => {
			const a = tau$5 * j / 28 + .049 * cos$5(PI$4 * i * .5), r = 1.92 + .113 * sin$5(PI$4 * i * .5);
			return surfacePoint(r * cos$5(a), r * sin$5(a), type);
		}))
	};
}
function fieldChart(type) {
	if (charts.has(type)) return charts.get(type);
	const id = fieldTypes.indexOf(type);
	if (id <= 0) return;
	const square = id === 2 || id === 4;
	const chart = {
		type,
		id,
		tint: colors[id],
		cells: cellsOf(type, square),
		boundary: boundary$1(type, square, R),
		rim: boundary$1(type, square, R - .041),
		inner: boundary$1(type, square, R - .14)
	};
	if (id === 2 || id === 4 || id === 5) chart.lines = lattice(type, id === 5 ? [-1, 1] : [1]);
	if (id === 3) chart.seal = seal(type);
	charts.set(type, chart);
	return chart;
}
//#endregion
//#region src/effects/ballistics/impactField.js
const { sin: sin$4, cos: cos$4, min: min$2 } = Math, tau$4 = 2 * Math.PI;
const contacts = /* @__PURE__ */ new WeakMap();
const pulse = Array.from({ length: 37 }, (_, i) => [cos$4(tau$4 * i / 36), sin$4(tau$4 * i / 36)]);
const lengths = Array.from({ length: 8 }, (_, i) => .8 + .21 * cos$4(i * 19));
function contactOf(path, chart, reach) {
	const cached = contacts.get(path), { i, uv: [u, v] } = path;
	if (cached && cached.chart === chart && cached.reach === reach && cached.u === u && cached.v === v && cached.i === i) return cached;
	const nearby = [], limit = 4.4 * reach ** 2;
	let nearest, dist = Infinity;
	for (let n = 0; n < chart.cells.length; n++) {
		const cell = chart.cells[n], d = (cell.u - u) ** 2 + (cell.v - v) ** 2;
		if (d < dist) {
			dist = d;
			nearest = cell;
		}
		if (d < limit) nearby.push(n);
	}
	const rays = Array.from({ length: 8 }, (_, index) => {
		const a = index * tau$4 / 8 + i * 3.93;
		return Array.from({ length: 6 }, (_, j) => {
			const b = a + .14 * sin$4(23 * j + index);
			return [cos$4(b), sin$4(b)];
		});
	});
	const contact = {
		i,
		u,
		v,
		chart,
		reach,
		nearby,
		nearest,
		rays
	};
	contacts.set(path, contact);
	return contact;
}
function damageAt(chart, state, time, paths) {
	const reach = state.woundRadius ?? .68;
	const active = [], holes = /* @__PURE__ */ new Set(), scars = [];
	const covered = new Uint8Array(chart.cells.length);
	for (const path of paths) {
		if (path.passes || path.hit > time) continue;
		const contact = contactOf(path, chart, reach);
		const health = clamp$1(1 - localLoss(paths, state, time, contact.u, contact.v), 0, 1);
		active.push({
			contact,
			age: time - path.hit,
			loss: 1 - health,
			broken: health <= 0
		});
		for (const n of contact.nearby) covered[n] = 1;
	}
	if (active.length) for (let i = 0; i < covered.length; i++) {
		if (!covered[i]) continue;
		const cell = chart.cells[i];
		const health = clamp$1(1 - localLoss(paths, state, time, cell.u, cell.v), 0, 1);
		if (health <= 0) holes.add(cell);
		else if (health < .96) scars.push({
			cell,
			health
		});
	}
	for (const { contact, broken } of active) if (broken && contact.nearest) holes.add(contact.nearest);
	return {
		active,
		holes,
		scars,
		reach
	};
}
function path(ctx, points, start = 0) {
	for (let i = start; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
}
function polygon(ctx, points) {
	ctx.moveTo(points[0][0], points[0][1]);
	path(ctx, points, 1);
	ctx.closePath();
}
function boundary(ctx, points) {
	ctx.beginPath();
	path(ctx, points);
	ctx.closePath();
}
function face({ ctx, chart, hot, fill, stroke }, holes) {
	const { id, tint, cells, lines, seal } = chart;
	boundary(ctx, chart.boundary);
	ctx.clip();
	if (holes.size) {
		boundary(ctx, chart.boundary);
		for (const cell of holes) polygon(ctx, cell.points);
		ctx.clip("evenodd");
	}
	boundary(ctx, chart.boundary);
	fill("#06243d", .29);
	fill(tint, id === 4 ? .22 : .106);
	if (id === 1 || id === 4) {
		ctx.beginPath();
		for (const cell of cells) polygon(ctx, cell.points);
		stroke(tint, .015, id === 1 ? .44 : .26);
	}
	if (lines) {
		ctx.beginPath();
		for (const line of lines) {
			ctx.moveTo(line[0][0], line[0][1]);
			path(ctx, line, 1);
		}
		stroke(tint, id === 5 ? .022 : .033, id === 5 ? .62 : .17);
	}
	if (seal) {
		for (const ring of seal.rings) {
			boundary(ctx, ring);
			stroke(tint, .023, .8);
		}
		ctx.beginPath();
		path(ctx, seal.flower);
		stroke(hot, .027, .91);
		for (const glyph of seal.glyphs) {
			boundary(ctx, glyph);
			stroke(tint, .021, .88);
		}
	}
}
function cracks({ ctx, chart, point, stroke, eco, wound, hot }, { contact, age, loss }, reach) {
	const { u, v, rays } = contact;
	ctx.beginPath();
	for (let i = 0; i < (eco ? 4 : 8); i++) {
		const size = (.48 + .92 * loss) * reach * lengths[i];
		for (let j = 0; j <= 5; j++) {
			const radius = size * j / 5, [dx, dy] = rays[i][j];
			surfacePoint(u + dx * radius, v + dy * radius, chart.type, point);
			if (!j) ctx.moveTo(point[0], point[1]);
			else ctx.lineTo(point[0], point[1]);
		}
	}
	stroke(wound, .035, loss * .67);
	stroke(hot, .012, loss * .87);
	if (age < .68) {
		ctx.beginPath();
		const radius = age * 5.22, strength = Math.exp(-age * 5.62);
		for (const [dx, dy] of pulse) {
			surfacePoint(u + radius * dx, v + radius * dy, chart.type, point);
			ctx.lineTo(point[0], point[1]);
		}
		stroke(chart.tint, .14, strength * .68);
		stroke(hot, .037, strength);
	}
}
function drawImpactField(ctx, s, t, paths) {
	const chart = fieldChart(s.target);
	if (!chart) return;
	const [dark, wound, hot] = s.colors;
	const strength = ctx.globalAlpha * (s.style === "natural" ? .83 : 1);
	function stroke(col, w, opacity) {
		ctx.strokeStyle = col;
		ctx.lineWidth = w;
		ctx.globalAlpha = strength * min$2(1, opacity);
		ctx.stroke();
	}
	function fill(col, opacity) {
		ctx.fillStyle = col;
		ctx.globalAlpha = strength * min$2(1, opacity);
		ctx.fill();
	}
	const frame = {
		ctx,
		chart,
		stroke,
		fill,
		wound,
		hot,
		point: [],
		eco: s.lod > 1 || s.quality === "eco"
	};
	const { active, holes, scars, reach } = damageAt(chart, s, t, paths);
	ctx.save();
	try {
		face(frame, holes);
		for (const { cell, health } of scars) {
			ctx.beginPath();
			polygon(ctx, cell.points);
			fill(dark, .39 * (1 - health));
			stroke(wound, .023, .86 * (1 - health));
		}
		for (const entry of active) cracks(frame, entry, reach);
		if (holes.size) {
			ctx.beginPath();
			for (const cell of holes) polygon(ctx, cell.points);
			stroke(wound, .091, .75);
			stroke(hot, .032, .95);
		}
		boundary(ctx, chart.rim);
		stroke(chart.tint, .122, .31);
		stroke("#e7ffff", .028, .93);
		boundary(ctx, chart.inner);
		stroke(chart.tint, .026, .81);
	} finally {
		ctx.restore();
	}
}
//#endregion
//#region src/effects/ballistics/flatBrush.js
const { sin: sin$3, cos: cos$3, PI: PI$3, max: max$2, min: min$1, sqrt: sqrt$1, abs: abs$1, hypot, floor: floor$1 } = Math, tau$3 = PI$3 * 2;
const ribbons = /* @__PURE__ */ new WeakMap();
let recent;
const clamp = (x) => max$2(0, min$1(1, x));
function smooth(x) {
	const u = clamp(x);
	return u ** 2 * (3 - 2 * u);
}
const fade = (a, b, x) => smooth((x - a) / (b - a));
function samples(variant, seed) {
	if (recent && recent.variant === variant && recent.seed === seed) return recent.at;
	const values = [];
	const at = (index) => {
		const fixed = Number.isInteger(index) && index >= 0 && index < 1024;
		if (fixed && values[index] !== void 0) return values[index];
		const h = sin$3(17.23 * index + variant * 1.41 + seed) * 5513.41;
		const value = h - floor$1(h);
		if (fixed) values[index] = value;
		return value;
	};
	recent = {
		variant,
		seed,
		at
	};
	return at;
}
function combatBrush(ctx, s, t, wx, wz, clock) {
	const v = s.variant ?? 0, wind = wx + .17 * wz, chaos = s.turbulence ?? 1;
	const [dark, tint, hot] = s.colors;
	const toon = s.style === "toon", real = s.style === "natural";
	const detail = s.quality === "eco" || s.lod >= 2 ? 0 : 1, steps = detail ? 32 : 17;
	const sample = samples(v, s.seed || 0);
	const base = ctx.globalAlpha * (real ? .82 : 1) * (1 - fade(.89, 1, clock));
	function ink(color, a = 1) {
		ctx.globalAlpha = clamp(base * a);
		ctx.fillStyle = color;
	}
	function stroke(color, w, a = 1) {
		ctx.globalAlpha = clamp(base * a);
		ctx.lineWidth = w;
		ctx.strokeStyle = color;
		ctx.stroke();
	}
	function poly(color, p, a = 1, length = p.length) {
		ctx.beginPath();
		ctx.moveTo(p[0], p[1]);
		for (let i = 2; i < length; i += 2) ctx.lineTo(p[i], p[i + 1]);
		ink(color, a);
		ctx.fill();
	}
	function ring(centerX, centerY, radius, { width, strength, color = tint, aspect = 1 }) {
		if (radius <= 0 || strength <= 0) return;
		ctx.beginPath();
		ctx.ellipse(centerX, centerY, radius, radius * aspect, 0, 0, tau$3);
		stroke(color, width, strength);
	}
	function glow(centerX, centerY, radius, strength = 1, color = hot) {
		if (radius <= 0 || strength <= .001) return;
		const light = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius);
		light.addColorStop(0, color);
		light.addColorStop(.19, tint);
		light.addColorStop(1, "transparent");
		ink(light, strength);
		ctx.fillRect(centerX - radius, centerY - radius, 2 * radius, 2 * radius);
	}
	function ribbon(point, width, strength, { blade = false, crackle = false, count = steps } = {}) {
		if (strength <= .005) return;
		const length = 4 * (count + 1);
		let strip = ribbons.get(ctx);
		if (!strip || strip.length < length) {
			strip = new Float64Array(length);
			ribbons.set(ctx, strip);
		}
		ctx.beginPath();
		const first = point(0, 0);
		let px = first[0], py = first[1], lastX = px, lastY = py;
		ctx.moveTo(px, py);
		const jitter = floor$1(t * 14), scale = toon ? 1.24 : real ? .69 : 1;
		for (let i = 0; i <= count; i++) {
			let qx = px, qy = py;
			if (i < count) {
				const next = point((i + 1) / count, i + 1);
				qx = next[0];
				qy = next[1];
				if (crackle && i < count - 1) qy += .22 * (sample(i + jitter) - .5);
			}
			const dx = qx - lastX, dy = qy - lastY, u = i / count;
			const k = width * (blade ? .08 + .92 * sin$3(PI$3 * u) : .035 + .965 * u) * scale / max$2(.001, hypot(dx, dy));
			if (i) ctx.lineTo(px, py);
			const left = i * 2, right = length - left - 2;
			strip[left] = px - dy * k;
			strip[left + 1] = py + dx * k;
			strip[right] = px + dy * k;
			strip[right + 1] = py - dx * k;
			lastX = px;
			lastY = py;
			px = qx;
			py = qy;
		}
		if (!toon) stroke(tint, width * 2.7, strength * .13);
		stroke(hot, max$2(.012, width * .26), strength);
		poly(tint, strip, strength * (toon ? .79 : .51), length);
		if (detail && width > .095) {
			ctx.beginPath();
			ctx.moveTo(strip[0], strip[1]);
			for (let j = 2; j < length / 2; j += 2) ctx.lineTo(strip[j], strip[j + 1]);
			stroke(hot, .018, strength * .73);
		}
	}
	function impact(x, y, age, size, { seed = 0, dx = 0, dy = 0 } = {}) {
		if (age < 0 || age >= 1) return;
		const strength = 1 - smooth(age), ground = y < .65, radius = size * sqrt$1(age);
		glow(x, y, size * (.85 + 1.6 * age), strength * strength);
		ring(x, y, radius * 1.8, {
			width: .042,
			strength,
			aspect: ground ? .18 : .96
		});
		ring(x, y, radius * 1.62, {
			width: .015,
			strength: strength * .84,
			color: hot,
			aspect: ground ? .2 : 1
		});
		ctx.beginPath();
		const n = max$2(6, min$1(53, Math.round((detail ? 30 : 14) * (s.density ?? 1) * size)));
		const drift = age * age * .065 * wind, drop = age * age * 1.76;
		for (let i = 0; i < n; i++) {
			const b = sample(i + seed) * tau$3, speed = (.51 + sample(i + 31) * 2.39) * size;
			const ox = cos$3(b) * speed + dx, oy = (ground ? abs$1(sin$3(b)) : sin$3(b)) * speed + dy + .59;
			const X = x + age * ox + drift, Y = y + age * oy - drop;
			const k = .029 + .053 * sample(i + 7);
			ctx.moveTo(X, max$2(.012, Y));
			ctx.lineTo(X - ox * k, max$2(.02, Y - (oy - age * 3.5) * k));
		}
		stroke(tint, .042, strength * .66);
		stroke(hot, .014, strength);
	}
	return {
		ctx,
		s,
		t,
		wx,
		wz,
		clock,
		v,
		wind,
		chaos,
		dark,
		tint,
		hot,
		toon,
		real,
		detail,
		steps,
		sample,
		ink,
		stroke,
		poly,
		ring,
		glow,
		ribbon,
		impact
	};
}
//#endregion
//#region src/effects/ballistics/flatMissile.js
const { sin: sin$2, cos: cos$2, PI: PI$2 } = Math, tau$2 = 2 * PI$2;
const roundedShots = /* @__PURE__ */ new Set([
	1,
	3,
	6,
	11,
	15,
	22,
	25,
	27
]);
const stoneShots = /* @__PURE__ */ new Set([
	1,
	6,
	22
]);
const spinningShots = /* @__PURE__ */ new Set([
	4,
	9,
	13,
	16,
	19,
	21,
	23,
	28
]);
const wideShots = /* @__PURE__ */ new Set([
	7,
	8,
	14,
	26
]);
const heads = {
	hawk: [
		.17,
		.063,
		.07,
		.166,
		.44,
		.102,
		.75,
		0
	],
	broadhead: [
		.16,
		.077,
		.004,
		.197,
		.42,
		.162,
		.75,
		0
	],
	piercer: [
		.17,
		.063,
		.29,
		.073,
		.65,
		.035,
		.75,
		0
	],
	leaf: [
		.17,
		.05,
		.21,
		.117,
		.34,
		.174,
		.47,
		.149,
		.61,
		.083,
		.75,
		0
	],
	bolt: [
		.17,
		.126,
		.32,
		.145,
		.49,
		.129,
		.75,
		0
	],
	moon: [
		.16,
		.087,
		.01,
		.22,
		.36,
		.157,
		.59,
		.07,
		.75,
		0
	],
	thorn: [
		.18,
		.081,
		.06,
		.158,
		.39,
		.082,
		.28,
		.157,
		.55,
		.09,
		.75,
		0
	],
	crystal: [
		.16,
		.056,
		.31,
		.155,
		.62,
		.08,
		.75,
		0
	]
};
function prepareArrow([name, head]) {
	const bolt = name === "bolt", end = bolt ? -.73 : -1.17, w = bolt ? .058 : .036, len = bolt ? .31 : .51;
	const parts = [["dark", [
		end,
		-w,
		.21,
		-w,
		.21,
		w,
		end,
		w
	]], ["hot", [
		end,
		0,
		.2,
		0,
		.2,
		w * .56,
		end,
		w * .56
	]]];
	for (const side of [-1, 1]) {
		const q = [.17, 0];
		for (let i = 0; i < head.length; i += 2) q.push(head[i], head[i + 1] * side);
		parts.push([side > 0 ? "hot" : "tint", q], ["tint", [
			end + .06,
			side * w,
			end + .055,
			side * .18,
			end + len,
			side * w
		]], ["hot", [
			end + .05,
			side * .18,
			end + .19,
			side * .12,
			end + len,
			side * w
		]]);
	}
	return [name, {
		parts,
		stops: [
			end,
			-.06,
			.07,
			.15
		],
		w
	}];
}
const profiles = Object.fromEntries(Object.entries(heads).map(prepareArrow));
const facets = Array.from({ length: 10 }, (_, i) => [cos$2(i * tau$2 / 10), sin$2(i * tau$2 / 10)]);
const stars = /* @__PURE__ */ new Map();
function star(n) {
	if (stars.has(n)) return stars.get(n);
	const points = [];
	for (let i = 0; i < 2 * n; i++) {
		const r = i % 2 ? .13 : .48;
		points.push(r * cos$2(i * PI$2 / n), r * sin$2(i * PI$2 / n));
	}
	stars.set(n, points);
	return points;
}
const isFletched = (body) => Boolean(profiles[body.head]);
function missile(frame, { x, y, theta, size, strength: a, sword, contact, body }) {
	const { ctx, s, t, glow, poly, dark, hot, tint, ink, ring, stroke, sample } = frame;
	if (a <= 0) return;
	const { head: profile, variant: v } = body;
	glow(x, y, size * (sword ? .98 : .74), a * .69);
	ctx.save();
	ctx.translate(x, y);
	ctx.rotate(theta);
	ctx.scale(size, size);
	const shape = (c, p) => poly(c, p, a);
	if (profiles[profile]) {
		ctx.translate(-.75 * contact, 0);
		const { parts, stops, w } = profiles[profile];
		for (const [color, points] of parts) shape(frame[color], points);
		for (const u of stops) {
			ink(u === .15 ? hot : tint, a);
			ctx.fillRect(u, -1.7 * w, .043, 3.4 * w);
		}
		if (profile === "crystal") shape("#ffffff", [
			.23,
			.045,
			.36,
			.112,
			.68,
			.018
		]);
	} else if (s.payload === "icicle") {
		ctx.translate(-.94 * contact, 0);
		shape("#429dda", [
			-.68,
			0,
			-.61,
			-.29,
			-.31,
			-.17,
			.94,
			0,
			-.31,
			.17,
			-.61,
			.29
		]);
		shape("#c6efff", [
			-.61,
			-.29,
			-.31,
			-.17,
			.94,
			0,
			-.31,
			.02
		]);
		shape("#f6feff", [
			-.29,
			.21,
			-.18,
			.03,
			.59,
			0
		]);
	} else if (sword) {
		ctx.translate(-(v === 29 ? 1.12 : .9) * contact, 0);
		const w = v === 20 ? .123 : v === 29 ? .062 : .086, l = v === 29 ? 1.12 : .9;
		shape(dark, [
			-.76,
			-.044,
			-.76,
			.044,
			-.3,
			.058,
			-.3,
			-.058
		]);
		shape(tint, [
			-.38,
			-w,
			.53,
			-w,
			l,
			0,
			.53,
			w,
			-.38,
			w
		]);
		shape(hot, [
			-.38,
			w,
			.53,
			w,
			l,
			0,
			-.38,
			0
		]);
		shape(tint, [
			-.43,
			0,
			-.38,
			.29,
			-.21,
			.38,
			-.29,
			.17,
			-.29,
			-.17,
			-.21,
			-.38,
			-.38,
			-.29
		]);
		shape(hot, [
			-.47,
			0,
			-.35,
			.088,
			-.21,
			0,
			-.35,
			-.088
		]);
		ring(-.77, 0, .056, {
			width: .05,
			strength: a,
			color: hot
		});
	} else if (roundedShots.has(v)) {
		const stone = stoneShots.has(v), drop = v === 3 || v === 25;
		if (stone) ctx.rotate(t * 4);
		ctx.beginPath();
		for (let k = 0; k < 10; k++) {
			const [dx, dy] = facets[k], r = .26 + (stone ? .16 * (sample(k) - .5) : 0);
			ctx.lineTo(dx * r - (drop && k === 5 ? .38 : 0), dy * r);
		}
		ink(v === 15 || stone ? dark : tint, a);
		ctx.fill();
		if (stone) shape(tint, [
			-.17,
			.19,
			.07,
			.07,
			-.09,
			-.24,
			.19,
			.08
		]);
		else ring(0, 0, .26, {
			width: .046,
			strength: a,
			color: hot
		});
		if (v !== 15) glow(.055, .058, .17, a);
	} else if (spinningShots.has(v)) {
		ctx.rotate(t * 7);
		if (v === 9 || v === 16) {
			ring(0, 0, .35, {
				width: .095,
				strength: a
			});
			ring(0, 0, .35, {
				width: .024,
				strength: a,
				color: hot
			});
			ring(0, 0, .18, {
				width: .029,
				strength: a,
				color: hot
			});
		} else if (v === 13 || v === 23 || v === 28) shape(hot, star(v === 13 ? 5 : v === 23 ? 8 : 4));
		else {
			ctx.beginPath();
			ctx.moveTo(0, .63);
			ctx.quadraticCurveTo(.8, 0, 0, -.63);
			ctx.quadraticCurveTo(.24, 0, 0, .63);
			ink(tint, a);
			ctx.fill();
			stroke(hot, .033, a);
		}
	} else {
		const w = v === 10 ? .053 : wideShots.has(v) ? .161 : .111;
		const l = v === 2 || v === 5 ? .93 : .62;
		shape(tint, [
			-l,
			0,
			-.22,
			w,
			l,
			0,
			-.22,
			-w
		]);
		shape(hot, [
			-.22,
			w,
			l,
			0,
			-l,
			0
		]);
		if (v === 0 || v === 17) shape(hot, [
			-.5,
			0,
			-.74,
			.19,
			-.7,
			0,
			-.74,
			-.19
		]);
		if (v === 14 || v === 26) shape(tint, [
			-.34,
			0,
			-.24,
			.29,
			-.15,
			0,
			-.24,
			-.29
		]);
	}
	ctx.restore();
}
//#endregion
//#region src/effects/ballistics/flatVolley.js
const { sin: sin$1, cos: cos$1, PI: PI$1, max: max$1, min, sqrt, abs } = Math, tau$1 = PI$1 * 2;
function gate({ ctx, t, glow, ring, ink, stroke, dark, hot }, x, y, r, a) {
	if (a < .01) return;
	glow(x, y, r * 1.5, a * .68);
	ctx.beginPath();
	ctx.arc(x, y, r, 0, tau$1);
	ink(dark, a * .88);
	ctx.fill();
	ring(x, y, r, {
		width: .065,
		strength: a
	});
	ring(x, y, r, {
		width: .019,
		strength: a,
		color: hot
	});
	ring(x, y, r * .76, {
		width: .024,
		strength: a,
		color: hot
	});
	ring(x, y, r * 1.11, {
		width: .012,
		strength: a
	});
	ctx.beginPath();
	for (let k = 0; k < 36; k++) {
		const angle = k * tau$1 / 36 + t * .83, px = cos$1(angle) * r, py = sin$1(angle) * r;
		const l = k % 3 ? 1.02 : 1.16;
		ctx.moveTo(x + .86 * px, y + .86 * py);
		ctx.lineTo(x + l * px, y + l * py);
	}
	stroke(hot, .026, a * .81);
}
function formation(frame, paths) {
	const { s, t, v, wx, wz, wind, chaos, steps, detail, toon, glow, ring, hot, ribbon, impact } = frame;
	const n = paths.length, pattern = s.pattern || "line";
	const guide = guided(s), guarded = hasTarget(s);
	const unit = max$1(.515, 1.12 - .41 * sqrt((n - 1) / 9)), sword = blades(s);
	const body = volleyBody(s), drawSword = sword && body.native;
	const curve = flightCurve(s), trailWidth = drawSword || isFletched(body) ? .1 : .19;
	const second = detail && !toon && n <= 16;
	const samples = second ? new Float64Array((steps + 1) * 2) : null;
	const scratch = [], tangent = [];
	for (const path of paths) {
		const { i, base: span, delay, passes } = path;
		const dt = (t - delay) / span, load = t / span - .009 * i;
		if (dt >= 1 || !sword && dt < 0) continue;
		const bias = n === 1 ? 0 : 2 * i / (n - 1) - 1, ang = i * tau$1 / n + .16 * v;
		const row = i >= 5 ? 1 : 0, cols = row ? n - 5 : min(5, n), off = i - 5 * row - .5 * (cols - 1);
		const source = off * min(1.71, 6.42 / max$1(1, cols - 1));
		const crown = (n > 5 ? 3.88 - row * 1.83 : 3.31) - .42 * (off / max$1(1, .5 * (cols - 1))) ** 2;
		const progress = (h) => flightProgress(passes ? h : min(h, 1), s, curve);
		const target = sword && !guide ? {
			fan: 2.73 * bias - .83,
			line: -.41 + 1.36 * bias,
			helix: -1.32,
			rain: source - 1.47,
			swarm: .34 * bias,
			orbit: -2.24 * bias
		}[pattern] ?? 0 : 0;
		const lift = .88 + .16 * (v % 5);
		function point(u, out = scratch) {
			if (guide) return positionAt(path, u, wx, wz, chaos, out);
			const c = 4 * u * (1 - u);
			let x, y;
			if (sword) {
				const a = ang + u * tau$1 * 1.4;
				x = source + (target - source) * u - c * (.54 + .19 * cos$1(ang));
				y = crown * (1 - u) + u * (pattern === "helix" ? .19 : .29 + .57 * abs(sin$1(ang))) + c * .26;
				if (pattern === "helix") {
					x += cos$1(a) * c * .54;
					y += sin$1(a) * c * .54;
				}
				if (pattern === "swarm" || pattern === "orbit") x += cos$1(a) * c * .48;
			} else switch (pattern) {
				case "fan":
					x = -3.17 + (6.18 - .21 * abs(bias)) * u;
					y = 1.77 + lift * c + (1.46 * u + .26) * bias;
					break;
				case "line":
					x = -3.21 + 6.29 * u;
					y = 1.84 - 1.45 * u + lift * c + bias * (.97 - .48 * u);
					break;
				case "helix":
					x = -3.13 + 6.24 * u;
					y = 1.87 + .64 * c + sin$1(ang + u * tau$1 * (1.15 + .16 * (v % 4))) * (.6 + .49 * c);
					break;
				case "rain":
					x = 2.94 * bias - 1.42 * (1 - u) + .67 * c;
					y = 5.38 * (1 - u) + .19 + .26 * c;
					break;
				case "swarm":
					x = -3.01 + 5.94 * u + .45 * sin$1((ang + u * 5.7) * 1.63) * c;
					y = 2.36 - .97 * u + .7 * c + sin$1(ang + u * 5.7) * (1 - u) * 1.62;
					break;
				default: {
					const a = ang - 2.95 * fade(0, .61, u), r = 1.81 * (1 - fade(.22, 1, u));
					x = cos$1(a) * r - .75 + 3.23 * fade(.13, 1, u);
					y = 2.42 - 1.58 * fade(.16, 1, u) + sin$1(a) * r;
				}
			}
			x += wind * ((.014 + .007 * (v % 3)) * u * u + .029 * c);
			out[0] = max$1(-3.92, min(3.92, x));
			out[1] = y + chaos * .071 * sin$1(8.7 * u + i * 13 + v) * c;
			return out;
		}
		const flight = (dt - .184) / .515, u = progress(flight), [x, y] = point(u);
		const life = (sword ? fade(.013, .16, load) : fade(.016, .14, dt)) * (1 - (passes ? fade(.84, .95, dt) : fade(.699, .756, dt)));
		const charge = fade(0, .158, dt) * (1 - fade(.18, .263, dt));
		if (sword) {
			const open = fade(0, .118, load) * (1 - fade(.192, .416, dt));
			gate(frame, guide ? path.p0[0] : source, guide ? path.p0[1] : crown, unit * .85 * open, open);
		} else if (charge > 0) {
			const [px, py] = point(0);
			glow(px, py, unit * 1.26, charge);
			ring(px, py, unit * (.94 - charge * .48), {
				width: .032,
				strength: charge,
				color: hot
			});
		}
		if (flight > 0 && flight < 1.53 && (!passes || dt < .95)) {
			const lo = max$1(0, flight - .53), hi = passes ? flight : min(1, flight);
			const a = fade(0, .12, flight) * (1 - (passes ? fade(.84, .95, dt) : fade(.97, 1.52, flight)));
			const offset = .23 * chaos * sin$1(t * 4.5 + i);
			const past = (h, index) => {
				const p = point(progress(lo + (hi - lo) * h));
				const rise = (1 - h) ** 2;
				p[0] += wind * .076 * rise;
				p[1] += offset * rise;
				if (second) {
					samples[2 * index] = p[0];
					samples[2 * index + 1] = p[1];
				}
				return p;
			};
			ribbon(past, unit * trailWidth, a, { crackle: v === 10 || v === 11 });
			if (second) ribbon((h, index) => {
				scratch[0] = samples[2 * index];
				scratch[1] = samples[2 * index + 1] + .17 * sin$1(h * PI$1) * sin$1(t * 5 + h * 11 + ang);
				return scratch;
			}, .036, a * .76);
		}
		if (life > 0) {
			const a = point(max$1(0, u - .006)), b = point(passes ? u + .006 : min(1, u + .006), tangent);
			missile(frame, {
				x,
				y,
				theta: Math.atan2(b[1] - a[1], b[0] - a[0]),
				size: unit * sqrt(life),
				strength: life,
				sword: drawSword,
				contact: guide ? fade(.15, .83, u) : 0,
				body
			});
		}
		if (dt >= .699 && !passes) {
			const h = (dt - .699) / .301;
			impact(x, y, h, unit, {
				seed: i * 29,
				dx: guarded ? -.73 : 0
			});
			if (detail && guarded) {
				const rad = unit * (1 - Math.exp(-4.6 * h));
				ring(x - .2 * rad, y, 1.98 * rad, {
					width: .043,
					strength: (1 - fade(.12, .72, h)) * .46,
					color: hot,
					aspect: 1.12
				});
			}
		}
	}
}
//#endregion
//#region src/effects/ballistics/flatBlade.js
const { sin, cos, PI, max, floor } = Math, tau = PI * 2;
const mirroredCuts = /* @__PURE__ */ new Set([
	1,
	4,
	7,
	9
]);
const doubleCuts = /* @__PURE__ */ new Set([
	5,
	7,
	8
]);
const scales = [
	1,
	.94,
	1.065,
	1.02,
	.92,
	1,
	.98,
	.89,
	1.05,
	1.1
];
const stretches = [
	1,
	1.07,
	.95,
	.91,
	1.03,
	1.08,
	.96,
	1.03,
	.96,
	1.01
];
const center = [
	0,
	2.14,
	0
];
let previous;
function quad(a, b, c) {
	return (u, out) => {
		for (let i = 0; i < 3; i++) out[i] = a[i] * (1 - u) ** 2 + 2 * u * (1 - u) * b[i] + u * u * c[i];
		return out;
	};
}
function sequence(variant, sample) {
	if (previous?.variant === variant && previous.sample === sample) return previous.actions;
	const actions = [], accent = variant % 10;
	let cursor = 0;
	const random = (from, to) => from + (to - from) * sample(++cursor);
	function trace(start, duration, width, path, { role = 0, decay = .32 } = {}) {
		actions.push({
			type: "trace",
			start,
			duration,
			width,
			path,
			role,
			decay
		});
	}
	function cut(start, duration, width, path, hero) {
		trace(start, duration, width, path, { decay: (hero ? .43 : .34) + (accent === 9 ? .089 : 0) });
	}
	function hit(at, point = center, power = 1, axis = [0, 0]) {
		actions.push({
			type: "hit",
			at,
			point,
			power,
			axis
		});
	}
	function charge(point, from, to, size) {
		actions.push({
			type: "charge",
			point,
			from,
			to,
			size
		});
	}
	function slash(at, duration, { extent, rise, depth, width = .23, curve = .49 }) {
		cut(at, duration, width, (f) => [
			extent * (2 * f - 1),
			2.21 + rise * (2 * f - 1) + curve * sin(PI * f),
			depth + 1.15 * sin(PI * f)
		]);
	}
	function round(at, duration, { angle, finish, height, rise, radius, width }) {
		cut(at, duration, width, (f) => {
			const a = angle + (finish - angle) * f;
			return [
				radius * sin(a),
				height + rise * f + .31 * cos(a),
				radius * .62 * cos(a)
			];
		});
	}
	const swing = (at = .12, power = 1) => cut(at, .22, .38 * power, quad([
		-1.83,
		4.46,
		-.84
	], [
		2.28,
		4.19,
		.76
	], [
		0,
		.09,
		.08
	]), true);
	const lunge = (at, y, size = 1, side = 1) => cut(at, .134, .18 * size, quad([
		-2.8 * side,
		y,
		-1.31
	], [
		.05,
		y + .18,
		0
	], [
		2.51 * side,
		y + .09,
		1.08
	]));
	function shower(at, p = center, n = 12) {
		for (let i = 0; i < n; i++) {
			const a = tau * (sample(++cursor) + i) / n, r = 1.46 + 1.75 * sample(++cursor);
			const dx = cos(a) * r, dy = sin(a) * r, h = random(-1.25, 1.25);
			trace(at + .041 * sample(++cursor), random(.075, .143), random(.013, .062), (u) => [
				p[0] + dx * u,
				p[1] + dy * u,
				p[2] + h * u
			], {
				role: 2,
				decay: .212
			});
		}
	}
	const leap = (at, duration, height, phase) => cut(at, duration, .226, (f) => {
		const a = f * tau * 1.83 + phase, radius = 1.09 + sin(f * PI) * .91;
		return [
			radius * cos(a),
			.25 + height * f,
			radius * .79 * sin(a)
		];
	});
	const crescent = (at, radius, polarity, x, thick, tilt = 0) => cut(at, .15, thick, (f) => {
		const angle = (f - .5) * PI * 1.23;
		return [
			x + polarity * radius * (cos(angle) - .41) + tilt * sin(angle),
			2.44 + radius * sin(angle),
			.45 - .77 * cos(angle)
		];
	}, true);
	playBlade(floor(variant / 10), {
		hit,
		cut,
		charge,
		trace,
		shower,
		quad,
		round,
		swing,
		slash,
		lunge,
		crescent,
		leap
	});
	previous = {
		variant,
		sample,
		actions
	};
	return actions;
}
function trail(frame, action) {
	const { start, duration, width, path, role, decay } = action;
	const { clock, wind, chaos, t, project, accent, ribbon, glow, steps, electric, double } = frame;
	const f = clock - start;
	if (f <= 0 || f > duration + decay) return;
	const x0 = clamp((f - decay) / duration), x1 = clamp(f / duration), point = [];
	const edge = (u) => {
		const k = x0 + (x1 - x0) * u, age = (f - k * duration) / decay;
		project(path(k, point), point);
		point[0] += .129 * wind * age ** 2;
		point[1] += .08 * age * chaos * sin(9 * k + t * 4);
		return point;
	};
	const strength = smooth(f / .03) * (1 - smooth((f - duration) / decay));
	ribbon(edge, width, strength, {
		blade: true,
		crackle: electric,
		count: role === 2 ? 6 : steps
	});
	if (role === 2) return;
	if (double) ribbon((u) => {
		const p = edge(u);
		p[0] -= .11;
		p[1] += 1.23 * width * (accent === 7 ? sin(u * tau * 3) : 1);
		return p;
	}, width * (accent === 8 ? .84 : .28), strength * .68, { blade: true });
	if (f <= duration) {
		const [x, y] = edge(1);
		glow(x, y, width * 2.65, strength);
	}
}
function cuts(frame) {
	const { v, real, clock, sample, glow, ring, hot, impact } = frame;
	const accent = v % 10, mirror = mirroredCuts.has(accent) ? -1 : 1;
	const scale = scales[accent] * (real ? .91 : 1), stretch = stretches[accent];
	function project(p, out) {
		out[0] = p[0] * mirror * scale;
		out[1] = max(.035, p[1] * stretch - (p[2] || 0) * .09);
		return out;
	}
	frame.project = project;
	frame.accent = accent;
	frame.double = doubleCuts.has(accent);
	frame.electric = accent === 6 || accent === 1 && v >= 160;
	const projected = [];
	for (const action of sequence(v, sample)) {
		if (action.type === "trace") {
			trail(frame, action);
			continue;
		}
		const [x, y] = project(action.point, projected);
		if (action.type === "hit") {
			const { at, power, axis } = action;
			impact(x, y, (clock - at) / .48, power, {
				seed: at * 99,
				dx: axis[0] * mirror,
				dy: axis[1]
			});
		} else {
			const { from, to, size } = action, u = (clock - from) / (to - from);
			if (u <= 0 || u >= 1) continue;
			glow(x, y, size * 1.35, smooth(u));
			ring(x, y, size * (1.13 - u), {
				width: .031,
				strength: sin(u * PI),
				color: hot
			});
		}
	}
}
//#endregion
//#region src/effects/ballistics/combat.js
function drawCombat(ctx, s, t, wx = 0, wz = 0, form) {
	const clock = t / Math.max(.16, s.duration || 3);
	const active = clock > 0 && clock < 1;
	const guarded = form === "volley" && hasTarget(s);
	ctx.save();
	try {
		ctx.lineJoin = "round";
		ctx.lineCap = "round";
		const paths = form === "volley" && (guarded || active) ? shotPlan(s) : null;
		if (guarded) drawImpactField(ctx, s, t, paths);
		if (!active) return;
		const frame = combatBrush(ctx, s, t, wx, wz, clock);
		if (form === "volley") formation(frame, paths);
		else if (form === "blade") cuts(frame);
	} finally {
		ctx.restore();
	}
}
const drawVolley = (ctx, s, t, wx, wz) => drawCombat(ctx, s, t, wx, wz, "volley");
const drawBlade = (ctx, s, t, wx, wz) => drawCombat(ctx, s, t, wx, wz, "blade");
//#endregion
export { drawBlade, drawCombat, drawVolley };
