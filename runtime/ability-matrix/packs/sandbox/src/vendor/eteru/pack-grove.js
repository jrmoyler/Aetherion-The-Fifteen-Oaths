/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { r as fxMaterial } from "./material.js";
import { c as defineRuntime, s as definePackRuntime } from "./registry.js";
import { o as mulberry32 } from "./rng.js";
import "./ballistics.js";
import { n as species, t as role } from "./species.js";
import { i as solvePose, n as sampleSocket, r as clipPeak, t as createActor } from "./rig.js";
import { n as travelGain } from "./impactMotion.js";
import * as T from "three";
import { CatmullRomCurve3, Matrix4, Object3D, PointLight, Raycaster, Vector2, Vector3, Vector4 } from "three";
//#region src/packs/grove/air.js
const air = {
	ribbon: 0,
	veil: 1,
	swirl: 2
};
function ribbon(points, halfWidth, steps, index, kind, out) {
	const curve = new T.CatmullRomCurve3(points), p = new T.Vector3(), tangent = new T.Vector3();
	const up = new T.Vector3(0, 1, 0), side = new T.Vector3(), first = out.position.length / 3;
	for (let i = 0; i <= steps; i++) {
		const t = i / steps;
		curve.getPointAt(t, p);
		curve.getTangentAt(t, tangent);
		side.crossVectors(tangent, up).normalize();
		if (side.lengthSq() < .01) side.set(0, 0, 1);
		const w = halfWidth * Math.pow(Math.max(0, Math.sin(t * Math.PI)), 1.15);
		for (const k of [1, -1]) {
			out.position.push(p.x + k * side.x * w * .35, p.y + k * w, p.z + k * side.z * w * .35);
			out.normal.push(0, 1, 0);
			out.uv.push(t, k > 0 ? 0 : 1);
			out.part.push(index, kind);
		}
		if (i < steps) {
			const a = first + i * 2;
			out.index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
		}
	}
}
function airGeometry({ ribbons, swirls, swell, veils }, steps = 42) {
	const out = {
		position: [],
		normal: [],
		uv: [],
		part: [],
		index: []
	};
	ribbons.forEach(([points, width], i) => ribbon(points.map((p) => new T.Vector3(...p)), width, steps, i, air.ribbon, out));
	swirls.forEach(([x, top, bottom, radius, turns, drift, start, width], id) => {
		ribbon(Array.from({ length: 29 }, (_, i) => {
			const t = i / 28, angle = t * Math.PI * 2 * turns + id * 2.2, r = radius * (start + swell * t);
			return new T.Vector3(x + t * drift + Math.cos(angle) * r, top + (bottom - top) * t, Math.sin(angle) * r);
		}), width, steps, id, air.swirl, out);
	});
	veils.forEach(([x, y, z, w, h, tilt, side], id) => {
		const plane = new T.PlaneGeometry(w, h);
		if (side) plane.rotateY(Math.PI / 2).rotateX(tilt);
		else plane.rotateZ(tilt);
		plane.translate(x, y, z);
		const first = out.position.length / 3;
		out.position.push(...plane.attributes.position.array);
		out.normal.push(...plane.attributes.normal.array);
		out.uv.push(...plane.attributes.uv.array);
		for (let i = 0; i < 4; i++) out.part.push(id, air.veil);
		for (const i of plane.index.array) out.index.push(first + i);
	});
	const geometry = new T.BufferGeometry();
	for (const [name, size] of [
		["position", 3],
		["normal", 3],
		["uv", 2],
		["part", 2]
	]) geometry.setAttribute(name, new T.Float32BufferAttribute(out[name], size));
	geometry.setIndex(out.index);
	return geometry;
}
const drift = {
	leaf: 0,
	sliver: 1,
	wisp: 2,
	dew: 3,
	mote: 4
};
const { PI: PI$1, sin: sin$1, cos: cos$1, acos, sqrt, max: max$1, atan2, pow, floor: floor$1 } = Math;
const TAU$1 = PI$1 * 2;
const GOLDEN$1 = PI$1 * (1 + sqrt(5));
function layPlant(plant, surplus = 0) {
	const { lobes } = plant, random = mulberry32(plant.stream);
	const cards = [], motes = [];
	const dummy = new Object3D(), dir = new Vector3(), at = new Vector3(), soft = new Vector3();
	const ex = new Vector3(), ey = new Vector3(), centre = new Vector3();
	const ground = (y) => max$1(plant.floor, y);
	function around(i, count, jitter, belly = 1) {
		const phi = acos(1 - 2 * (i + .5) / count), theta = GOLDEN$1 * i + (random() - .5) * jitter;
		const y = cos$1(phi);
		dir.set(sin$1(phi) * cos$1(theta), y < 0 ? y * belly : y, sin$1(phi) * sin$1(theta)).normalize();
	}
	const inLobe = ([x, y, z, rx, ry, rz], k) => at.set(x + dir.x * rx * k, ground(y + dir.y * ry * k), z + dir.z * rz * k);
	const lean = ([x, y, z]) => soft.copy(dir).add(ex.set(x, y, z)).normalize();
	function face(x, y, z, turn) {
		dummy.position.copy(at);
		dummy.lookAt(x, y, z);
		dummy.rotateZ(turn);
	}
	function add(ax, ay, az, bx, by, bz, normal, shade, phase, tint, index, lift = 0) {
		dummy.updateMatrix();
		centre.set(0, 0, 0).applyMatrix4(dummy.matrix);
		ex.set(ax, ay, az).applyMatrix4(dummy.matrix).sub(centre);
		ey.set(bx, by, bz).applyMatrix4(dummy.matrix).sub(centre);
		if (lift) centre.addScaledVector(ey, lift);
		cards.push(ex.x, ex.y, ex.z, shade, ey.x, ey.y, ey.z, phase, centre.x, centre.y, centre.z, tint, normal.x, normal.y, normal.z, index);
	}
	const plane = (w, h, ...rest) => add(w, 0, 0, 0, h, 0, ...rest);
	function tuft(size, [turn, tilt, tiltFirst], flat, ...rest) {
		plane(size, size, ...rest);
		const c = cos$1(turn * PI$1) * size, s = sin$1(turn * PI$1) * size, v = cos$1(tilt) * size, w = sin$1(tilt) * size;
		if (tiltFirst) add(c, 0, -s, w * sin$1(turn * PI$1), v, w * cos$1(turn * PI$1), ...rest);
		else add(c, s * sin$1(tilt), -s * cos$1(tilt), 0, v, w, ...rest);
		if (flat) add(size * flat, 0, 0, 0, cos$1(.46 * PI$1) * size * flat, sin$1(.46 * PI$1) * size * flat, ...rest);
	}
	function scale(from, span, unit = 1) {
		const s = (from + random() * span) * unit;
		dummy.scale.setScalar(s);
		return s;
	}
	const steps = {
		skirt() {
			const { count, radii } = plant.skirt;
			for (let i = 0; i < count; i++) {
				const angle = i / count * TAU$1 + (random() - .5) * .35, ring = sqrt(random());
				at.set(cos$1(angle) * radii[0] * ring, .24 + (1 - ring) * .24 + (random() - .5) * .1, sin$1(angle) * radii[1] * ring);
				dir.set(cos$1(angle) * .85, .22 + random() * .3, sin$1(angle) * .85).normalize();
				face(at.x + dir.x, at.y + max$1(dir.y, -.25), at.z + dir.z, random() * TAU$1);
				const s = scale(.74, .38);
				dummy.scale.y = s * .82;
				tuft(.88, plant.inner.cross, 0, dir, -.26, random() * 6.28318, (random() - .5) * 2, role.skirt);
			}
		},
		inner() {
			const a = plant.inner;
			for (const lobe of lobes) for (let i = 0; i < lobe[8]; i++) {
				around(i, lobe[8], .7);
				inLobe(lobe, a.depth[0] + sqrt(random()) * a.depth[1]);
				dummy.position.copy(at);
				dummy.rotation.set((random() - .5) * a.tumble, random() * TAU$1, (random() - .5) * a.tumble);
				const s = scale(...a.scale, lobe[3] / a.unit);
				dummy.scale.y = s * (a.squash[0] + random() * a.squash[1]);
				tuft(a.size, a.cross, 0, lean(a.lean), lobe[6], lobe[7] + random() * 1.4, (random() - .5) * 2, role.inner);
			}
		},
		outer() {
			const a = plant.outer;
			for (const lobe of lobes) for (let i = 0; i < lobe[9]; i++) {
				around(i, lobe[9], .5, plant.belly);
				inLobe(lobe, .62 + random() * .38);
				face(at.x + dir.x, at.y + max$1(dir.y * a.look[0] + a.look[1], a.look[2] ?? -Infinity), at.z + dir.z, random() * TAU$1);
				const s = scale(...a.scale, lobe[3] / a.unit);
				dummy.scale.y = s * (a.squash[0] + random() * a.squash[1]);
				tuft(a.size, a.cross, a.crown, lean(a.lean), lobe[6], lobe[7] + random() * 1.4, (random() - .5) * 2, role.outer);
			}
		},
		sunlit() {
			const { count, size, lobes: lit, from, span, shell: k, scale: s } = plant.sunlit;
			for (let i = 0; i < count; i++) {
				const [x, y, z, rx, ry, rz] = lobes[lit[i % lit.length]];
				dir.set(from[0] + random() * span[0], from[1] + random() * span[1], from[2] + random() * span[2]).normalize();
				at.set(x + dir.x * rx * (k[0] + random() * k[1]), y + dir.y * ry * (k[2] + random() * k[3]), z + dir.z * rz * (k[4] + random() * k[5]));
				face(at.x + dir.x, at.y + dir.y, at.z + dir.z, random() * TAU$1);
				scale(...s);
				plane(size, size, dir, .2, random() * 6.28318, 0, role.sunlit);
			}
		},
		spare() {
			for (let i = 0; i < plant.spare; i++) random();
		},
		sprouts() {
			const [w, h] = plant.fringe.size;
			for (const [x, y, z, yaw, pitch, s] of plant.sprouts) {
				dummy.position.set(x, y, z);
				dummy.rotation.set(pitch, yaw, (random() - .5) * .4);
				dummy.scale.setScalar(s);
				plane(w, h, soft.set(.35, .85, .38), .1, random() * 6.28, 0, role.sprout);
			}
		},
		buds() {
			const { count, size } = plant.buds;
			for (let i = 0; i < count; i++) {
				const [x, y, z, rx, ry, rz, shade, phase] = lobes[i % lobes.length];
				const theta = i / count * TAU$1 + (random() - .5) * .5, rise = .25 + random() * .72, flat = sqrt(1 - rise * rise);
				dir.set(cos$1(theta) * flat, rise, sin$1(theta) * flat).normalize();
				const nest = .82 + random() * .12;
				at.set(x + dir.x * rx * nest, max$1(.42, y + dir.y * ry * nest), z + dir.z * rz * nest);
				face(at.x + dir.x, at.y + dir.y * .7 + .15, at.z + dir.z, (random() - .5) * .65);
				const s = scale(.62, .42);
				dummy.scale.y = s * (.88 + random() * .24);
				plane(size, size, dir, shade, phase + random() * 6.28318, 0, role.bud, .12 / size);
			}
		},
		moss() {
			const { count, size, lobes: mossy } = plant.moss;
			for (let i = 0; i < count; i++) {
				const [x, y, z, rx, ry, rz] = lobes[mossy[i % mossy.length]];
				const theta = -.3 + random() * 3.8, rise = -.15 + random() * .55, flat = sqrt(1 - rise * rise);
				dir.set(cos$1(theta) * flat, rise, sin$1(theta) * flat).normalize();
				at.set(x + dir.x * rx * .88, max$1(.28, y + dir.y * ry * .85), z + dir.z * rz * .88);
				face(at.x + dir.x, at.y + max$1(dir.y, -.25), at.z + dir.z, random() * TAU$1);
				scale(.58, .36);
				plane(size, size, dir, 0, random() * 6.28318, random(), role.moss);
			}
		},
		crevice() {
			const { count, size, pockets } = plant.crevice;
			for (let i = 0; i < count; i++) {
				const [x, y, z] = pockets[i % pockets.length];
				at.set(x + (random() - .5) * .42, ground(y + (random() - .5) * .28), z + (random() - .5) * .32);
				face(at.x * 1.4, at.y + .12, at.z * 1.4 + .5, random() * TAU$1);
				scale(.68, .36);
				plane(...size, soft.set(0, 1, 0), -.4, random() * 6.28318, 0, role.crevice);
			}
		},
		fringe() {
			const a = plant.fringe, down = plant.outer.look[2] ?? -Infinity;
			for (let b = 0; b < a.count; b++) {
				const lobe = lobes[b % lobes.length], phi = acos(1 - 2 * random()), theta = random() * TAU$1, rise = cos$1(phi);
				dir.set(sin$1(phi) * cos$1(theta), rise < 0 ? rise * plant.belly : rise, sin$1(phi) * sin$1(theta)).normalize();
				const { x, y, z } = inLobe(lobe, a.base[0] + random() * a.base[1]), phase = lobe[7] + random() * 6.28318;
				for (let k = -1; k <= 1; k++) {
					const spread = k * a.spread, tip = k === 0 ? a.tip : 0;
					at.set(x + dir.x * tip - dir.y * spread, y + dir.y * tip + dir.x * spread, z + (random() - .5) * a.jitter);
					face(at.x + dir.x, at.y + max$1(dir.y, down), at.z + dir.z, atan2(dir.y, dir.x) + k * .35 + (random() - .5) * .25);
					scale(...a.scale, k === 0 ? 1.12 : .92);
					plane(...a.size, lean(a.lean), lobe[6], phase, 0, role.fringe);
				}
			}
		},
		leaves: () => shed(random, 0, plant.leaves.count),
		slivers: () => splinters(random, 0, plant.slivers.count),
		wisps() {
			const a = plant.wisps;
			for (let i = 0; i < a.count; i++) {
				const [x, y, z, rx, ry, rz] = lobes[i % lobes.length];
				motes.push(x + (a.shift[0] + random() * a.shift[1]) * rx, max$1(a.floor ?? -Infinity, y + (random() - a.rise[0]) * ry * a.rise[1]), z + (random() - .5) * rz * a.depth, drift.wisp, a.start[0] + random() * a.start[1], a.life[0] + random() * a.life[1], random(), a.scale[0] + random() * a.scale[1]);
			}
		},
		dew() {
			const a = plant.dew;
			for (let i = 0; i < a.count; i++) {
				const [x, y, z, rx, ry, rz] = lobes[i % lobes.length];
				if (a.rim) {
					const angle = a.rim[0] + random() * a.rim[1], far = a.rim[2] + random() * a.rim[3];
					motes.push(x + cos$1(angle) * rx * far, max$1(.62, y - ry * (.05 + random() * .35)), z + sin$1(angle) * rz * far, drift.dew);
				} else motes.push(x + (random() - .5) * rx * 1.3, y - ry * (.35 + random() * .45), z + (random() - .5) * rz * a.depth, drift.dew);
				const start = a.early && i < a.early[0] ? a.early.slice(1) : a.start;
				motes.push(start[0] + random() * start[1], a.life[0] + random() * a.life[1], random(), a.scale[0] + random() * a.scale[1]);
			}
		},
		motes() {
			const a = plant.motes;
			for (let i = 0; i < a.count; i++) {
				const [x, y, z, rx, ry, rz] = lobes[i % lobes.length];
				motes.push(x + (random() - .5) * rx * a.spread[0], max$1(a.floor, y + (random() - a.rise) * ry * a.spread[1]), z + (random() - .5) * rz * a.spread[2], drift.mote, random() * 6.28318, 1 + floor$1(random() * 2), random(), 1);
			}
		}
	};
	function shed(r, from, to) {
		const a = plant.leaves;
		for (let i = from; i < to; i++) {
			const [x, y, z, rx, ry, rz] = lobes[i % lobes.length], angle = r() * TAU$1, rise = a.rise[0] + r() * a.rise[1];
			motes.push(x + cos$1(angle) * rx * (a.ring[0] + r() * a.ring[1]), max$1(a.floor ?? -Infinity, y + rise * ry * a.rise[2]), z + sin$1(angle) * rz * (a.ring[0] + r() * a.ring[1]), drift.leaf, i < a.early[0] ? a.early[1] + r() * a.early[2] : i < a.calm[0] ? r() * a.calm[1] : a.late[0] + pow(r(), a.late[1]) * a.late[2], a.life[0] + r() * a.life[1], r());
			const tier = i % 20, [large, base, span, middle, middleSpan] = a.tiers;
			motes.push(tier < large ? base + r() * span : tier < 14 ? middle + r() * middleSpan : .56 + r() * .2);
		}
	}
	function splinters(r, from, to) {
		const a = plant.slivers;
		for (let i = from; i < to; i++) {
			const [x, y, z, rx, ry, rz] = lobes[(i - from) % lobes.length], angle = r() * TAU$1;
			motes.push(x + cos$1(angle) * rx * a.ring, max$1(a.floor ?? -Infinity, y + (r() - a.rise) * ry), z + sin$1(angle) * rz * a.ring, drift.sliver, i < a.early[0] ? a.early[1] + r() * a.early[2] : a.late[0] + r() * a.late[1], a.life[0] + r() * a.life[1], r(), (a.scale[0] + r() * a.scale[1]) * a.shrink);
		}
	}
	for (const step of plant.steps) steps[step]();
	if (surplus > 0) {
		const extra = mulberry32(plant.stream ^ 1540483477), { leaves, slivers } = plant;
		shed(extra, leaves.count, Math.round(leaves.count * (1 + surplus)));
		splinters(extra, slivers.count, Math.round(slivers.count * (1 + surplus)));
	}
	return {
		cards: new Float32Array(cards),
		motes: new Float32Array(motes)
	};
}
function thin(cards, share) {
	if (share >= 1) return cards;
	const grow = pow(share, -.42), out = [];
	for (let i = 0; i * 16 < cards.length; i++) {
		if (i * .6180339887 % 1 >= share) continue;
		const from = i * 16;
		for (let k = 0; k < 16; k++) out.push(cards[from + k] * (k < 8 && k % 4 < 3 ? grow : 1));
	}
	return new Float32Array(out);
}
//#endregion
//#region src/packs/grove/leafSheet.js
const SHEET = [1024, 512];
const cell = {
	cluster: [
		0,
		0,
		512,
		512
	],
	leaf: [
		512,
		256,
		256,
		256
	],
	bud: [
		768,
		256,
		256,
		256
	],
	wisp: [
		512,
		0,
		512,
		256
	]
};
const uvRect = (name) => {
	const [x, y, w, h] = cell[name];
	return [
		x / SHEET[0],
		y / SHEET[1],
		w / SHEET[0],
		h / SHEET[1]
	];
};
const { min, max, floor, ceil, hypot, sin, cos, PI } = Math;
const LINES = 5;
const clamp01 = (x) => x < 0 ? 0 : x > 1 ? 1 : x;
function plate(width, height, sx = 1, sy = sx) {
	return {
		width,
		height,
		sx,
		sy,
		light: new Float32Array(width * height),
		alpha: new Float32Array(width * height)
	};
}
function blend(p, i, coverage, [value, opacity], erase) {
	const a = coverage * opacity;
	if (!(a > 0)) return;
	if (erase) {
		p.light[i] *= 1 - a;
		p.alpha[i] *= 1 - a;
		return;
	}
	p.light[i] = value * a + p.light[i] * (1 - a);
	p.alpha[i] = a + p.alpha[i] * (1 - a);
}
function fill(p, outline, shade, erase = false) {
	const pts = outline.map(([x, y]) => [x * p.sx, y * p.sy]);
	let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
	for (const [x, y] of pts) {
		x0 = min(x0, x);
		x1 = max(x1, x);
		y0 = min(y0, y);
		y1 = max(y1, y);
	}
	x0 = max(0, floor(x0));
	x1 = min(p.width, ceil(x1));
	y0 = max(0, floor(y0));
	y1 = min(p.height, ceil(y1));
	if (x1 <= x0 || y1 <= y0) return;
	const row = new Float32Array(x1 - x0);
	for (let y = y0; y < y1; y++) {
		row.fill(0);
		for (let k = 0; k < LINES; k++) {
			const at = y + (k + .5) / LINES, cuts = [];
			for (let i = 0; i < pts.length; i++) {
				const a = pts[i], b = pts[(i + 1) % pts.length];
				if (a[1] <= at !== b[1] <= at) cuts.push(a[0] + (b[0] - a[0]) * (at - a[1]) / (b[1] - a[1]));
			}
			cuts.sort((a, b) => a - b);
			for (let i = 0; i + 1 < cuts.length; i += 2) {
				const from = max(x0, cuts[i]), to = min(x1, cuts[i + 1]);
				for (let x = floor(from); x < to; x++) row[x - x0] += max(0, min(x + 1, to) - max(x, from)) / LINES;
			}
		}
		for (let x = x0; x < x1; x++) {
			const coverage = row[x - x0];
			if (coverage > 0) blend(p, y * p.width + x, min(1, coverage), shade((x + .5) / p.sx, (y + .5) / p.sy), erase);
		}
	}
}
function stroke(p, line, width, shade) {
	const radius = width / 2, soft = .5 / min(p.sx, p.sy), reach = radius + 2 * soft;
	let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
	for (const [x, y] of line) {
		x0 = min(x0, x);
		x1 = max(x1, x);
		y0 = min(y0, y);
		y1 = max(y1, y);
	}
	x0 = max(0, floor((x0 - reach) * p.sx));
	x1 = min(p.width, ceil((x1 + reach) * p.sx));
	y0 = max(0, floor((y0 - reach) * p.sy));
	y1 = min(p.height, ceil((y1 + reach) * p.sy));
	if (x1 <= x0 || y1 <= y0) return;
	const w = x1 - x0, near = new Float32Array(w * (y1 - y0)).fill(Infinity);
	for (let i = 0; i + 1 < line.length; i++) {
		const [ax, ay] = line[i], dx = line[i + 1][0] - ax, dy = line[i + 1][1] - ay, length = dx * dx + dy * dy || 1e-9;
		const fx = max(x0, floor((min(ax, ax + dx) - reach) * p.sx)), tx = min(x1, ceil((max(ax, ax + dx) + reach) * p.sx));
		const fy = max(y0, floor((min(ay, ay + dy) - reach) * p.sy)), ty = min(y1, ceil((max(ay, ay + dy) + reach) * p.sy));
		for (let y = fy; y < ty; y++) for (let x = fx; x < tx; x++) {
			const px = (x + .5) / p.sx - ax, py = (y + .5) / p.sy - ay, t = clamp01((px * dx + py * dy) / length);
			const d = hypot(px - t * dx, py - t * dy), j = (y - y0) * w + x - x0;
			if (d < near[j]) near[j] = d;
		}
	}
	for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
		const coverage = clamp01((radius - near[(y - y0) * w + x - x0]) / (2 * soft) + .5);
		if (coverage > 0) blend(p, y * p.width + x, coverage, shade((x + .5) / p.sx, (y + .5) / p.sy));
	}
}
function curve([x, y, ...spans], steps = 14) {
	const out = [[x, y]];
	for (let i = 0; i < spans.length; i += 6) {
		const [ax, ay, bx, by, cx, cy] = spans.slice(i, i + 6);
		for (let k = 1; k <= steps; k++) {
			const t = k / steps, s = 1 - t, a = s * s * s, b = 3 * s * s * t, c = 3 * s * t * t, d = t * t * t;
			out.push([a * x + b * ax + c * bx + d * cx, a * y + b * ay + c * by + d * cy]);
		}
		x = cx;
		y = cy;
	}
	return out;
}
const quadratic = (x, y, ax, ay, bx, by) => curve([
	x,
	y,
	x + (ax - x) * 2 / 3,
	y + (ay - y) * 2 / 3,
	bx + (ax - bx) * 2 / 3,
	by + (ay - by) * 2 / 3,
	bx,
	by
], 18);
function gradient(x0, y0, x1, y1, stops) {
	const dx = x1 - x0, dy = y1 - y0, length = dx * dx + dy * dy;
	return (x, y) => {
		const t = clamp01(((x - x0) * dx + (y - y0) * dy) / length);
		let i = 1;
		while (i < stops.length - 1 && t > stops[i][0]) i++;
		const a = stops[i - 1], b = stops[i], k = clamp01((t - a[0]) / (b[0] - a[0]));
		return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
	};
}
function stamp(p, x, y, turn, scale, outline, shade) {
	const c = cos(turn) * scale, s = sin(turn) * scale, k = 1 / (scale * scale);
	fill(p, outline.map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]), (px, py) => shade(((px - x) * c + (py - y) * s) * k, ((py - y) * c - (px - x) * s) * k));
}
function pointedLeaf(p, x, y, length, width, turn, value, opacity) {
	const low = max(108, min(255, floor(value - 24))), high = max(134, min(255, floor(value + 18)));
	stamp(p, x, y, turn, 1, curve([
		-.46 * length,
		0,
		-.12 * length,
		-width,
		.34 * length,
		-.7 * width,
		.66 * length,
		0,
		.34 * length,
		.7 * width,
		-.12 * length,
		width,
		-.46 * length,
		0
	]), gradient(-.4 * length, 0, .64 * length, 0, [
		[
			0,
			low,
			opacity
		],
		[
			.72,
			high,
			opacity
		],
		[
			1,
			low - 10,
			opacity
		]
	]));
}
function cluster({ leaves, sprigs, reach, length, edge, edgeLength, drop }) {
	const p = plate(512, 512), r = mulberry32(9088);
	for (let i = 0; i < leaves; i++) {
		const angle = r() * PI * 2, far = Math.sqrt(r()) * reach;
		const y = sin(angle) * far * .9, size = length[0] + r() * length[1];
		pointedLeaf(p, 256 + cos(angle) * far, 256 + y, size, size * (.3 + r() * .12), angle + (r() - .5) * 1.05, 186 + r() * 64 - y * drop[0] / 512, .96);
	}
	for (let i = 0; i < sprigs; i++) {
		const middle = i / sprigs * PI * 2 + (r() - .5) * .18, far = edge + r() * 68;
		for (let k = -1; k <= 1; k++) {
			const angle = middle + k * (.14 + r() * .08), d = far + (k === 0 ? 18 : 4);
			const y = sin(angle) * d * .9, size = (edgeLength[0] + r() * edgeLength[1]) * (k === 0 ? 1.15 : .92);
			pointedLeaf(p, 256 + cos(angle) * d, 256 + y, size, size * (.22 + r() * .09), angle + (r() - .5) * .28, 196 + r() * 56 - y * drop[1] / 512, .98);
		}
	}
	return p;
}
function singleLeaf() {
	const p = plate(256, 256), at = (pts) => pts.map(([x, y]) => [x + 128, y + 128]);
	const outline = at(curve([
		-104,
		0,
		-48,
		-78,
		48,
		-68,
		114,
		0,
		48,
		68,
		-48,
		78,
		-104,
		0
	], 24));
	fill(p, outline, gradient(30, 100, 236, 156, [
		[
			0,
			175,
			1
		],
		[
			.52,
			255,
			1
		],
		[
			1,
			195,
			1
		]
	]));
	stroke(p, outline, 5, () => [118, .68]);
	stroke(p, at(quadratic(-92, 0, 0, -4, 92, 0)), 3.5, () => [255, .58]);
	return p;
}
function leafBud() {
	const p = plate(256, 256, 256 / 192);
	for (const [x, y, length, width, turn, value] of [
		[
			86,
			127,
			54,
			19,
			-2.55,
			195
		],
		[
			106,
			127,
			52,
			18,
			-.58,
			202
		],
		[
			90,
			121,
			62,
			20,
			-2.1,
			214
		],
		[
			102,
			121,
			60,
			20,
			-1.04,
			220
		],
		[
			94,
			115,
			68,
			21,
			-1.78,
			232
		],
		[
			99,
			115,
			64,
			19,
			-1.32,
			240
		],
		[
			96,
			111,
			56,
			17,
			-1.56,
			250
		]
	]) stamp(p, x, y, turn, 1, curve([
		0,
		0,
		.24 * length,
		-width,
		.72 * length,
		-.72 * width,
		length,
		0,
		.72 * length,
		.72 * width,
		.24 * length,
		width,
		0,
		0
	]), gradient(0, 0, length, 0, [
		[
			0,
			value - 28,
			.96
		],
		[
			.65,
			min(255, value + 18),
			.98
		],
		[
			1,
			value - 6,
			.94
		]
	]));
	return p;
}
function pigmentWisp({ size: [w, h], swing, width }) {
	const p = plate(512, 256, 512 / w, 256 / h), r = mulberry32(5521);
	for (let i = 0; i < 16; i++) {
		const x0 = w * (.12 + r() * .28), x1 = w * (.58 + r() * .34), y0 = h * (.22 + r() * .56), dy = (r() - .5) * swing;
		const shade = gradient(x0, y0, x1, y0 + dy, [
			[
				0,
				255,
				0
			],
			[
				.35,
				245,
				.24 + r() * .26
			],
			[
				.75,
				220,
				.18 + r() * .22
			],
			[
				1,
				210,
				0
			]
		]);
		stroke(p, quadratic(x0, y0, (x0 + x1) / 2, y0 + dy * 1.2, x1, y0 + dy * .4), width[0] + r() * width[1], shade);
	}
	return p;
}
function windBrush({ length: w, rub }) {
	const h = 128, p = plate(512, h, 512 / w, 1), r = mulberry32(8849);
	stroke(p, curve([
		w * .04,
		h * .52,
		w * .32,
		h * .34,
		w * .68,
		h * .68,
		w * .96,
		h * .48
	], 32), 18, gradient(0, 0, w, 0, [
		[
			0,
			255,
			0
		],
		[
			.18,
			255,
			.82
		],
		[
			.65,
			255,
			.92
		],
		[
			1,
			255,
			0
		]
	]));
	for (let i = 0; i < 28; i++) {
		const x = r() * w * .25, run = w * (.4 + r() * .52), y = h * (.2 + r() * .6), wave = (r() - .5) * 28;
		const shade = gradient(x, 0, x + run, 0, [
			[
				0,
				255,
				0
			],
			[
				.2,
				255,
				.65 + r() * .3
			],
			[
				.72,
				255,
				.7 + r() * .28
			],
			[
				1,
				255,
				0
			]
		]);
		stroke(p, curve([
			x,
			y,
			x + run * .33,
			y + wave,
			x + run * .66,
			y - wave * .75,
			x + run,
			y + wave * .2
		], 28), 2 + r() * 5, shade);
	}
	for (let i = 0; i < 20; i++) {
		const x = r() * w, y = h * (.18 + r() * .64), rx = rub[0] + r() * rub[1], ry = 1.2 + r() * 3.5, opacity = .2 + r() * .32, turn = (r() - .5) * .25;
		const c = cos(turn), s = sin(turn);
		fill(p, Array.from({ length: 28 }, (_, k) => {
			const a = k / 28 * PI * 2, u = cos(a) * rx, v = sin(a) * ry;
			return [x + u * c - v * s, y + u * s + v * c];
		}), () => [0, opacity], true);
	}
	return p;
}
function grainAt(x, y) {
	x *= .5;
	y *= .5;
	const g = sin(x * .41 + y * .29) * cos(x * .19 - y * .47) * .65 + sin(x * 1.07 - y * .79) * .35;
	return max(0, min(255, Math.round(128 + g * 90)));
}
function place(data, p, [left, bottom, w, h]) {
	for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
		const a = p.alpha[y * w + x];
		if (a < 1 / 512) continue;
		const i = 4 * ((bottom + h - 1 - y) * SHEET[0] + left + x), value = Math.round(p.light[y * w + x] / a);
		data[i] = data[i + 2] = value;
		data[i + 1] = grainAt(x, y);
		data[i + 3] = Math.round(a * 255);
	}
}
const CUT = .44 * 255;
function opaque(level, size, scale = 1) {
	let n = 0;
	for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (level.data[4 * (y * level.width + x) + 3] * scale >= CUT) n++;
	return n / (size * size);
}
function mipmaps(data, [width, height], levels) {
	const chain = [{
		data,
		width,
		height
	}], share = opaque(chain[0], 512);
	for (let l = 1; l < levels; l++) {
		const a = chain[l - 1], w = a.width >> 1, h = a.height >> 1, next = new Uint8Array(w * h * 4);
		for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 4; c++) {
			const i = 4 * (2 * y * a.width + 2 * x) + c, row = 4 * a.width;
			next[4 * (y * w + x) + c] = a.data[i] + a.data[i + 4] + a.data[i + row] + a.data[i + row + 4] + 2 >> 2;
		}
		chain.push({
			data: next,
			width: w,
			height: h
		});
	}
	for (let l = 3; l < levels; l++) {
		const level = chain[l], size = 512 >> l;
		let lo = 1, hi = 3;
		if (opaque(level, size) >= share) continue;
		for (let i = 0; i < 12; i++) {
			const mid = (lo + hi) / 2;
			if (opaque(level, size, mid) < share) lo = mid;
			else hi = mid;
		}
		for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
			const i = 4 * (y * level.width + x) + 3;
			level.data[i] = min(255, Math.round(level.data[i] * hi));
		}
	}
	return chain;
}
function sharedTexture(texture) {
	texture.userData.shared = true;
	texture.needsUpdate = true;
	return texture;
}
function leafTexture(spec) {
	const data = new Uint8Array(SHEET[0] * SHEET[1] * 4);
	place(data, cluster(spec), cell.cluster);
	place(data, singleLeaf(), cell.leaf);
	place(data, leafBud(), cell.bud);
	place(data, pigmentWisp(spec.wisp), cell.wisp);
	const texture = new T.DataTexture(data, ...SHEET, T.RGBAFormat);
	texture.mipmaps = mipmaps(data, SHEET, 7);
	texture.magFilter = T.LinearFilter;
	texture.minFilter = T.LinearMipmapLinearFilter;
	texture.anisotropy = 4;
	return sharedTexture(texture);
}
function brushTexture(spec) {
	const p = windBrush(spec.brush), { width: w, height: h } = p, data = new Uint8Array(w * h);
	for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data[(h - 1 - y) * w + x] = Math.round(p.alpha[y * w + x] * 255);
	const texture = new T.DataTexture(data, w, h, T.RedFormat);
	texture.wrapS = T.RepeatWrapping;
	texture.magFilter = T.LinearFilter;
	texture.minFilter = T.LinearMipmapLinearFilter;
	texture.generateMipmaps = true;
	texture.unpackAlignment = 1;
	return sharedTexture(texture);
}
const sheets = /* @__PURE__ */ new WeakMap();
function sheetsOf(spec) {
	let pair = sheets.get(spec);
	if (!pair) sheets.set(spec, pair = {
		leaf: leafTexture(spec),
		brush: brushTexture(spec)
	});
	return pair;
}
const canopy = `
  #define LOBES 12
  uniform vec4 lobeAt[LOBES],lobeSize[LOBES];
  // Metres of foliage between p and the edge of the crown along d.
  float leavesAlong(vec3 p,vec3 d){
    float total=0.;
    for(int i=0;i<LOBES;i++){
      if(lobeSize[i].x<=0.)continue;
      vec3 o=(p-lobeAt[i].xyz)/lobeSize[i].xyz,q=d/lobeSize[i].xyz;
      float a=dot(q,q),b=dot(o,q),e=b*b-a*(dot(o,o)-1.);
      if(e<=0.)continue;
      e=sqrt(e);
      total+=max(0.,(-b+e)/a)-max(0.,(-b-e)/a);
    }
    return total;
  }`;
const surface = `
  vec3 aces(vec3 c){return clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);}
  vec3 shown(vec3 c){c=max(c,vec3(0.));return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
  vec3 skyAt(vec3 d){return mix(vec3(.10,.115,.085),mix(vec3(.62,.72,.80),vec3(.26,.43,.72),clamp(d.y,0.,1.)),smoothstep(-.12,.10,d.y));}
  // Albedo in light, sun visibility and sky visibility in, display colour out.
  vec3 natural_(vec3 albedo,vec3 N,vec3 V,vec3 L,float clear,float open,float rough,float thin){
    vec3 H=normalize(L+V),sunColor=vec3(1.,.88,.66)*4.6;
    float nl=dot(N,L),nv=max(abs(dot(N,V)),.05),nh=max(dot(N,H),0.),a=rough*rough;
    float d=nh*nh*(a*a-1.)+1.,D=a*a/(3.14159*d*d),k=a*.5;
    float G=1./(4.*(max(nl,0.)*(1.-k)+k)*(nv*(1.-k)+k)),F=.04+.96*pow(1.-max(dot(V,H),0.),5.);
    vec3 direct=sunColor*clear*(albedo*max((nl+.25*thin)/(1.+.25*thin),0.)/3.14159*2.+min(D*G*F,1.2)*max(nl,0.)*.5);
    float through=thin*(.35*max(-nl,0.)+.65*pow(max(dot(-V,L),0.),4.));
    direct+=sunColor*clear*through*albedo*vec3(1.15,1.25,.45);
    vec3 R=reflect(-V,N);
    float rim=.04+(1.-rough)*.5*pow(1.-nv,5.);
    vec3 sky=(albedo*(skyAt(N)+vec3(.04,.055,.03))+skyAt(R)*rim*.55)*open;
    return shown(aces(direct+sky*.62));
  }`;
function canopyUniforms({ lobes }) {
	const at = [], size = [];
	for (let i = 0; i < 12; i++) {
		const l = lobes[i];
		at.push(l ? new Vector4(l[0], l[1], l[2], 0) : new Vector4());
		size.push(l ? new Vector4(l[3] * .98, l[4] * .98, l[5] * .98, 0) : new Vector4());
	}
	return {
		lobeAt: { value: at },
		lobeSize: { value: size }
	};
}
const sunOf = (plant) => new Vector3(...plant.light).normalize();
//#endregion
//#region src/packs/grove/motion.js
const smooth$1 = (x, a, b) => {
	const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
	return t * t * (3 - 2 * t);
};
const wrap = (t) => (t % 10 + 10) % 10;
const gustAt = (t) => smooth$1(t, 1.4, 2.75) * (1 - smooth$1(t, 4.1, 6.8));
function spring(t, [from, decay, rate, rise, fall, end, power]) {
	const age = Math.max(0, t - from);
	return Math.exp(-age * decay) * Math.sin(age * rate) * smooth$1(t, from, rise) * (1 - smooth$1(t, fall, end)) * power;
}
function leanAt({ ambient, gust, rebound }, t) {
	return Math.sin(t / 10 * Math.PI * 2) * ambient + gustAt(t) * gust + spring(t, rebound);
}
function sampleMotion(motion, seconds, lag, out = {}) {
	const time = wrap(seconds), late = wrap(time - motion.lag * lag), gust = gustAt(time);
	const stem = leanAt(motion, time), crown = leanAt(motion, late) * motion.crown;
	const [rest, lively, whip] = motion.flutter;
	out.time = time;
	out.gust = gust;
	out.stem = stem;
	out.crown = crown;
	out.droop = motion.droop ? gustAt(late) * motion.droop[0] + spring(late, motion.droop.slice(1)) : 0;
	out.flutter = rest + gust * lively + Math.abs(crown - stem) * whip;
	return out;
}
Object.freeze({
	auto: "Auto",
	off: "Effect only",
	actor: "Solo actor",
	sumi: "Sumi · ink slash",
	swordsman: "Horizontal cut",
	overhead: "Overhead cut",
	rising: "Rising cut",
	rush: "Dash combo ×3",
	launch: "Aerial combo ×4",
	thrust: "Thrust",
	duel: "Triple Z",
	bow: "Draw bow",
	mage: "Cast spell",
	guard: "Block",
	ward: "Magic shield",
	aura: "On character",
	slam: "Ground strike",
	dash: "Dash",
	summon: "Summon"
});
Object.freeze({
	clipPeak,
	solvePose,
	sampleSocket
});
//#endregion
//#region src/packs/grove/reveal.js
const OPEN = .45;
const CLOSE = .75;
const smooth = (x, a, b) => {
	const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
	return t * t * (3 - 2 * t);
};
function walker(path, behind) {
	const actor = createActor({
		as: "Passer-by",
		scale: 1.16,
		rig: {
			style: "knight",
			weapon: "sword",
			motions: [{
				clip: "idle_ready",
				at: [0, 1],
				speed: 4,
				yaw: Math.PI / 2,
				from: [
					-path,
					0,
					behind
				],
				to: [
					path,
					0,
					behind
				]
			}]
		}
	}, { duration: 10 });
	const key = new PointLight(16773598, 4, 8, 1.5);
	key.position.set(-2.1, 2.6, .9);
	actor.group.add(key);
	return (t, x) => {
		actor.update(t * 10, 10);
		actor.group.position.set(x, Math.abs(Math.sin(t * Math.PI * 14)) * .05, behind);
		actor.group.scale.setScalar(1.16 * Math.max(.001, smooth(t, 0, .05) * (1 - smooth(t, .95, 1))));
		return actor.group;
	};
}
function createReveal(group, plant, r, { gate, seen }) {
	const fixed = Math.max(0, Math.min(1, r.cutaway ?? 0)), path = plant.extent[0] + 1.6, behind = plant.wood ? -1.15 : -plant.extent[0] * .62;
	const stroll = r.walkBehind ? walker(path, behind) : null;
	if (stroll) group.add(stroll(0, -path));
	let body = null, eased = 0, last = null;
	group.userData.revealAt = (at) => {
		body = at;
	};
	return (seconds) => {
		const step = last == null ? 0 : Math.max(0, Math.min(.1, seconds - last));
		last = seconds;
		if (body) seen.set(...body);
		eased = body ? Math.min(1, eased + step / OPEN) : Math.max(0, eased - step / CLOSE);
		let open = Math.max(fixed, eased * eased * (3 - 2 * eased));
		if (stroll) {
			const t = (seconds % 10 + 10) % 10 / 10, x = path * (2 * t - 1), hidden = plant.extent[0] * (plant.wood ? .92 : .8);
			stroll(t, x);
			open = Math.max(open, smooth(x, -hidden - .75, -hidden + .55) * (1 - smooth(x, hidden - .35, hidden + 1.05)));
			seen.set(x, 1, behind);
			group.userData.pressAt({
				at: [
					x,
					.9,
					behind
				],
				way: [
					.25,
					0,
					0
				],
				radius: .95
			});
		}
		gate.value = open;
	};
}
const palette = "uniform vec3 shade,body,light,glow,moss;";
const pigment = `
  vec3 inked(vec3 c){c=max(c,vec3(0.));return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
  // The strokes were painted over a dark stage in display values. A linear
  // target mixes light instead, so it needs a coverage that ends up the same.
  vec4 wash(vec3 c,float a){
    if(linearToOutputTexel(vec4(.25)).x>.3)return vec4(inked(c),a);
    const vec3 luma=vec3(.2126,.7152,.0722);
    float ink=max(dot(c,luma),.24),paper=.14;
    float cover=(inked(vec3(mix(paper,ink,a))).x-inked(vec3(paper)).x)/(inked(vec3(ink)).x-inked(vec3(paper)).x);
    return vec4(inked(c),clamp(cover,0.,1.));
  }`;
const breeze = `
  #define TOUCHES 6
  uniform float time,wind,stem,crown,droop,flutter,height,reach,gate,stump;
  uniform vec3 seen;
  uniform vec2 heading;
  uniform vec4 touch[TOUCHES],shove[TOUCHES];
  const float BEAT=.62831853;
  vec2 downwind(float ahead,float side){return heading*ahead+vec2(-heading.y,heading.x)*side;}
  // Soft bodies that lean on the plant: a push along their way, and outwards.
  vec3 pressed(vec3 p){
    vec3 move=vec3(0.);
    for(int i=0;i<TOUCHES;i++){
      vec3 d=p-touch[i].xyz;
      float r=dot(d,d)/max(touch[i].w*touch[i].w,1e-6);
      if(r>=1.)continue;
      move+=(1.-r)*(1.-r)*(shove[i].xyz+d/(length(d)+.15)*shove[i].w);
    }
    return move;
  }`;
const foliageVertex = `
  attribute vec4 cardX,cardY,cardAt,cardFace;
  uniform vec4 sway[9],beat[9],lift[9],rule[9];
  uniform float ripple;
  uniform vec4 cells[3];
  varying vec2 cloth,patch_;
  varying vec3 normal_,world,rest;
  varying vec4 card;
  #ifdef NATURAL
  varying vec2 air_;
  uniform vec3 sun;
  ${canopy}
  #endif
  ${breeze}
  void main(){
    int k=int(cardFace.w+.5);
    vec4 s=sway[k],b=beat[k],l=lift[k],r=rule[k];
    vec2 c=position.xy;
    // An open crown: cards near the hidden body fold first, then the rest.
    float open=0.;
    if(gate>0.&&cardAt.y>stump)
      open=smoothstep(0.,.34,gate*1.34-(clamp((distance(cardAt.xyz,seen)-height*.22)/(height*.72),0.,1.)*.72+fract(cardY.w*1.618)*.28));
    vec3 p=cardAt.xyz+(cardX.xyz*c.x+cardY.xyz*c.y)*(1.-open)+vec3(cardFace.x,.35,cardFace.z)*open*.30;
    vec4 cell=cells[k==4?2:k>6?1:0];
    cloth=cell.xy+(c+.5)*cell.zw;
    patch_=c+.5;
    normal_=cardFace.xyz;
    card=vec4(cardX.w,cardY.w,cardAt.w,cardFace.w);
    rest=p;
    #ifdef NATURAL
    air_=vec2(exp(-leavesAlong(cardAt.xyz+cardFace.xyz*.12,sun)*1.9),.14+.86*exp(-leavesAlong(cardAt.xyz+cardFace.xyz*.12,vec3(0.,1.,0.))*1.15));
    #endif
    float h=clamp(p.y/height,0.,1.),x=dot(p.xz,heading),phase=cardY.w;
    float far=reach>0.?clamp(length(p.xz)/reach,0.,1.):0.;
    float bend=h*h*mix(crown,stem,r.w)*wind;
    bend*=1.+ripple*sin(time*BEAT*3.-clamp((x+2.4)/4.8,0.,1.)*2.5);
    float edge=length(c)*2.;
    float tip=r.y<.5?1.:r.y<1.5?edge:patch_.y*patch_.y;
    float ahead=bend*s.x+sin(time*BEAT*b.y+phase*b.z+x*b.w)*b.x*(r.x+flutter)*tip*mix(1.,.35+.65*h,r.z)
      +sin(time*BEAT*3.+phase+p.y*.8)*l.w*edge;
    float side=bend*s.z+cos(time*BEAT*7.+phase*2.)*l.z*flutter*tip;
    vec3 push=pressed(cardAt.xyz)*(.45+.55*h);
    p.y-=abs(bend)*h*s.y+far*far*h*droop*wind*s.w-cos(time*BEAT*l.y+phase)*l.x*flutter*tip;
    p.xz+=downwind(ahead,side);
    p+=push*(.86+.28*edge*sin(phase*7.));
    vec4 at=modelMatrix*vec4(p,1.);
    world=at.xyz;
    gl_Position=open>=1.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*at;
  }`;
const foliageHead = `
  uniform sampler2D sheet;
  uniform vec3 sun;
  uniform float time,grain,shine;
  uniform vec2 form;
  ${palette}
  varying vec2 cloth,patch_;
  varying vec3 normal_,world,rest;
  varying vec4 card;
  ${pigment}
  #ifdef NATURAL
  varying vec2 air_;
  uniform float natural;
  ${surface}
  #endif`;
const treePaint = `
  vec3 paint(vec4 tex,vec3 N,vec3 V){
    float lit=dot(N,sun),facing=1.-abs(dot(N,V)),dark=step(card.x,-.2);
    vec3 c;
    if(card.w<1.5){
      float tone=clamp(lit*.36+.34+card.x*.85+(tex.r-.75)*.45+card.z*.10,0.,1.);
      c=mix(shade*vec3(.88,.96,1.05),body*.90,smoothstep(.10,.65,tone));
      c=mix(c,light*.85,smoothstep(.68,.96,tone));
      return c+vec3(.04,.09,.085)*pow(facing,1.6)*dark;
    }
    if(card.w<2.5){
      #ifdef PAPER_LEAF
      float paper=(tex.g-.5)*.14*grain;
      #else
      float paper=(noise(rest.xy*11.)*.65+noise(rest.xy*26.)*.35-.5)*.12*grain;
      #endif
      float sunny=lit*.42+form.x+card.x+clamp(N.y,-1.,1.)*form.y;
      float tone=clamp(sunny+(tex.r-.72)*.56+card.z*.13+paper,0.,1.);
      c=mix(shade*vec3(.92,1.,1.08),body,smoothstep(.08,.54,tone));
      c=mix(c,light*vec3(1.02,1.01,.95),smoothstep(.58,.92,tone));
      c+=light*pow(facing,2.)*smoothstep(.52,.96,sunny)*(.13+.13*shine);
      c+=vec3(.055,.115,.105)*pow(facing,1.6)*dark;
      float rim=smoothstep(.44,.55,tex.a)*(1.-smoothstep(.55,.78,tex.a));
      return mix(c,c*vec3(.78,.85,.81),rim*.34*grain);
    }
    if(card.w<3.5){
      float shimmer=.5+.5*sin(time*.62831853*4.+card.y);
      return mix(light,glow,.20+.26*shine*(.65+.35*shimmer))*(.92+tex.r*.15);
    }
    float tone=lit*.44+.48+card.x;
    if(card.w>7.5){
      vec3 young=mix(body,moss,.55);
      c=mix(young*.72,mix(young,light,.35),smoothstep(.22,.85,tone));
    }else{
      c=mix(shade,body,smoothstep(.10,.52,tone));
      c=mix(c,light,smoothstep(.54,.88,tone));
    }
    return c*(.86+tex.r*.20);
  }
  float cut(){return card.w<1.5?.42:card.w<2.5?.44:card.w<3.5?.48:.38;}`;
const shrubPaint = `
  vec3 paint(vec4 tex,vec3 N,vec3 V){
    float lit=dot(N,sun),facing=1.-abs(dot(N,V));
    vec3 c;
    if(card.w<.5){
      float tone=clamp(clamp(lit*.30+.16+card.x*.5,.10,.65)+(tex.r-.68)*.50+card.z*.08,.04,.82);
      c=mix(shade*vec3(.84,.96,1.10),body*.88,smoothstep(.08,.68,tone));
      return c+vec3(.036,.085,.084)*(smoothstep(.58,.94,tex.r)*.5+pow(facing,1.7)*.55);
    }
    if(card.w<1.5){
      float tone=clamp(clamp(lit*.34+.26+card.x*.75,.12,1.)+(tex.r-.68)*.52+card.z*.10,.04,1.);
      c=mix(shade*vec3(.84,.95,1.08),body*.86,smoothstep(.08,.66,tone));
      c=mix(c,light*.80,smoothstep(.72,.98,tone));
      return c+vec3(.032,.075,.078)*smoothstep(.62,.96,tex.r);
    }
    if(card.w<2.5){
      #ifdef PAPER_LEAF
      float paper=(tex.g-.5)*.13*grain;
      #else
      float paper=(noise(rest.xy*13.5)-.5)*.13*grain;
      #endif
      float sunny=lit*.46+.34+card.x+clamp(N.y,-1.,1.)*.28+mix(-.18,.14,smoothstep(.28,1.98,rest.y));
      float base=clamp(sunny,.14,1.);
      float tone=clamp(base+(tex.r-.68)*.56+card.z*.12+paper,.04,1.);
      c=mix(shade*vec3(.88,1.,1.12),body,smoothstep(.08,.54,tone));
      c=mix(c,light*vec3(1.03,1.01,.94),smoothstep(.62,.94,tone));
      c+=light*pow(facing,2.)*smoothstep(.56,.96,sunny)*(.12+.12*shine);
      c+=vec3(.042,.098,.096)*(smoothstep(.56,.94,tex.r)*.55+pow(facing,1.7)*.65)*(1.-smoothstep(.12,.46,base));
      float rim=smoothstep(.44,.55,tex.a)*(1.-smoothstep(.55,.78,tex.a));
      return mix(c,c*vec3(.76,.84,.80),rim*.38*grain);
    }
    if(card.w<3.5){
      float shimmer=.5+.5*sin(time*.62831853*4.+card.y);
      return mix(light,glow,.22+.28*shine*(.65+.35*shimmer))*(.92+tex.r*.15);
    }
    if(card.w<4.5){
      float tone=lit*.46+.40+card.x*.7;
      c=mix(mix(shade,body,smoothstep(.08,.52,tone)),light,smoothstep(.56,.88,tone));
      return mix(c,mix(light,glow,.32),smoothstep(.50,.92,patch_.y)*.36)*(.88+tex.r*.18);
    }
    if(card.w<5.5)return mix(shade*1.05,mix(body,moss,.55+.30*card.z),smoothstep(.28,.90,tex.r));
    if(card.w<6.5)return mix(shade*vec3(.80,.94,1.10),body*.72,smoothstep(.45,.96,tex.r));
    float tone=lit*.46+.38+card.x;
    return mix(mix(shade,body,smoothstep(.08,.54,tone)),light,smoothstep(.60,.90,tone))*(.86+tex.r*.20);
  }
  float cut(){return card.w>6.5?.38:card.w>2.5&&card.w<3.5?.48:.43;}`;
const foliageFragment = (shrub) => `${foliageHead}
  ${shrub ? shrubPaint : treePaint}
  void main(){
    vec4 tex=texture2D(sheet,cloth);
    if(tex.a<cut())discard;
    vec3 N=normalize(normal_),V=normalize(cameraPosition-world),c=paint(tex,N,V);
    #ifdef NATURAL
    // Leaves break the smooth normal of the lobe; young tips are brighter.
    vec3 leafy=normalize(N+(vec3(tex.r,tex.g,fract(card.y))-vec3(.72,.5,.5))*.55);
    vec3 albedo=inked(mix(mix(body,light,.30+.25*card.z*.5),light,step(2.5,card.w)*step(card.w,4.5)*.6))*(.55+.75*tex.r);
    c=mix(c,natural_(albedo,leafy,V,sun,air_.x,air_.y*(.45+.55*tex.r),.46,1.),natural);
    #endif
    gl_FragColor=vec4(inked(c),1.);
  }`;
const woodVertex = `
  attribute vec3 limb;
  uniform vec4 swayStem,swayTwig;
  uniform float follow,turn;
  varying vec3 normal_,world,rest,branch;
  varying vec2 wrap;
  varying float saw;
  #ifdef NATURAL
  varying vec2 air_;
  uniform vec3 sun;
  ${canopy}
  #endif
  ${breeze}
  void main(){
    wrap=uv;
    branch=limb;
    rest=position;
    saw=mix(height*1.2,stump,gate*(2.-gate));
    #ifdef NATURAL
    air_=vec2(exp(-leavesAlong(position+normal*.03,sun)*1.05),.30+.70*exp(-leavesAlong(position+normal*.03,vec3(0.,1.,0.))*.55));
    #endif
    vec3 p=position;
    float h=clamp(p.y/height,0.,1.),far=reach>0.?clamp(length(p.xz)/reach,0.,1.):0.;
    float twig=step(9.5,limb.y),t=clamp(limb.x,0.,1.),late=mix(1.,t,follow);
    float bend=h*h*wind*mix(stem*swayStem.x,mix(stem*swayStem.x,crown*swayTwig.x,late),twig);
    vec4 s=mix(swayStem/swayStem.x,swayTwig/swayTwig.x,twig);
    float sag=mix(swayStem.w,mix(swayStem.w,swayTwig.w,t),twig);
    p.y-=abs(bend)*h*s.y+far*far*h*droop*wind*sag;
    p.xz+=downwind(bend,bend*s.z);
    p+=pressed(position)*(.45+.55*h)*(1.-smoothstep(.012,.13,limb.z));
    vec3 n=normal;
    n.xz-=heading*h*stem*wind*turn*(1.-twig);
    normal_=normalize(mat3(modelMatrix)*n);
    vec4 at=modelMatrix*vec4(p,1.);
    world=at.xyz;
    gl_Position=projectionMatrix*viewMatrix*at;
  }`;
const woodFragment = `
  uniform vec3 sun,bark,pale;
  uniform float grain;
  uniform vec4 collar;
  uniform vec3 top,heart;
  uniform float gate;
  varying float saw;
  varying vec3 normal_,world,rest,branch;
  varying vec2 wrap;
  ${pigment}
  #ifdef NATURAL
  varying vec2 air_;
  uniform float natural;
  ${surface}
  #endif

  // Noise that closes around the limb: the columns wrap with the bark.
  float ring(vec2 p,float period){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    float a=mod(i.x,period),b=mod(i.x+1.,period);
    return mix(mix(hash(vec2(a,i.y)),hash(vec2(b,i.y)),f.x),mix(hash(vec2(a,i.y+1.)),hash(vec2(b,i.y+1.)),f.x),f.y);
  }
  vec3 paintBark(vec3 N,vec3 V,float lit,out vec3 base,out float white,out float paper){
    float around=wrap.x*6.2831853;
    #ifdef SOFT_BARK
    vec2 seamless=vec2(cos(around),sin(around));
    paper=noise(rest.xy*5.5+rest.zy*5.5)*.62+noise(rest.xz*8.+vec2(0.,rest.y*12.))*.38;
    float dry=noise(seamless*2.4+vec2(0.,rest.y*1.8));
    vec3 wood=bark*(.90+noise(seamless*6.5+vec2(0.,rest.y*1.4))*.20);
    vec3 tint=vec3(.95,.96,.94);
    #else
    paper=noise(rest.xy*6.5+rest.zy*4.5)*.65+noise(rest.xy*15.)*.35;
    float dry=ring(vec2(wrap.x*28.,rest.y*2.4),28.)*.65+ring(vec2(wrap.x*54.,rest.y*5.2),54.)*.35;
    vec3 wood=bark,tint=vec3(.96,.97,.95);
    #endif
    float line=collar.x+(dry-.5)*collar.z+sin(around-.75)*collar.w;
    white=(1.-step(.5,branch.y))*(1.-smoothstep(line-collar.y,line+collar.y,rest.y));
    base=mix(wood,pale*tint,white);
    float band=smoothstep(-.22,.28,lit+(paper-.5)*.20*grain),high=smoothstep(.48,.78,lit+(paper-.5)*.14);
    vec3 c=base*mix(mix(vec3(.40,.48,.46),vec3(.48,.55,.54),white),mix(vec3(1.06,1.05,1.),vec3(1.02,1.01,.98),white),band);
    c+=base*high*.11;
    #ifdef SOFT_BARK
    c*=mix(.84,1.,smoothstep(0.,.24,rest.y));
    #endif
    c*=1.-top.z*smoothstep(top.x,top.y,rest.y);
    float edge=1.-clamp(dot(N,V),0.,1.);
    c=mix(c,c*vec3(.48,.56,.53),clamp(smoothstep(.55,.92,edge)*.38*grain,0.,.72));
    return c*(1.+(paper-.5)*.15*grain);
  }
  void main(){
    if(gate>0.&&rest.y>saw)discard;
    vec3 N=normalize(normal_),V=normalize(cameraPosition-world);
    if(!gl_FrontFacing){
      if(gate<=0.)discard;
      // Inside of a sawn limb. Follow the view to the plane of the cut and
      // paint the end grain there.
      float lift=world.y+(saw-rest.y),t=(lift-cameraPosition.y)/(world.y-cameraPosition.y);
      vec3 cut=cameraPosition+(world-cameraPosition)*t;
      float r=length(cut.xz-heart.xy)/max(heart.z,1e-3);
      float rings=.5+.5*sin(r*30.+noise(cut.xz*9.)*2.6);
      vec3 grain_=mix(pale*vec3(.98,.86,.66),pale*vec3(.80,.62,.42),rings*.55*step(branch.y,.5));
      grain_=mix(grain_,bark*1.6,smoothstep(.84,1.02,r)*step(branch.y,.5));
      gl_FragColor=vec4(inked(grain_*(.86+.2*noise(cut.xz*40.))),1.);
      return;
    }
    float lit=dot(N,sun);
    if(branch.y>9.5){
      vec3 c=bark*mix(.42,.78,smoothstep(.2,.85,lit*.5+.5));
      #ifdef NATURAL
      c=mix(c,natural_(inked(bark*1.7+.04),N,V,sun,air_.x,air_.y,.72,0.),natural);
      #endif
      gl_FragColor=vec4(inked(c),1.);
    }else{
      vec3 base;
      float white,paper;
      vec3 c=paintBark(N,V,lit,base,white,paper);
      #ifdef NATURAL
      c=mix(c,natural_(inked(base*mix(1.7,.82,white)+.03)*(.7+.6*paper),N,V,sun,air_.x,air_.y,.78,0.),natural);
      #endif
      gl_FragColor=vec4(inked(c),1.);
    }
  }`;
const driftVertex = `
  attribute vec4 origin,flight;
  uniform float time,wind,gust,density,shine,curled,moteSize,gate,stump;
  uniform vec2 heading,size[5];
  uniform vec4 cells[2],leaf[4],sliver[4],fade,wispWay,moteWay;
  uniform vec2 dewWay;
  varying vec2 cloth,patch_;
  varying vec4 mote;
  const float BEAT=.62831853,PI=3.14159265;
  vec3 downwind(vec3 v){return vec3(heading.x*v.x-heading.y*v.z,v.y,heading.y*v.x+heading.x*v.z);}
  mat3 tumble(vec3 r){
    vec3 c=cos(r),s=sin(r);
    return mat3(c.y*c.z,-c.y*s.z,s.y,
      s.x*s.y*c.z+c.x*s.z,-s.x*s.y*s.z+c.x*c.z,-s.x*c.y,
      -c.x*s.y*c.z+s.x*s.z,c.x*s.y*s.z+s.x*c.z,c.x*c.y);
  }
  void main(){
    float kind=origin.w,seed=flight.z;
    patch_=uv;
    cloth=uv;
    mote=vec4(0.,seed,0.,kind);
    gl_Position=vec4(2.,2.,2.,1.);
    int k=int(kind+.5);
    vec2 c=(uv-.5)*size[k]*flight.w;
    if(k==4){
      float w=time*BEAT*flight.y+flight.x;
      vec3 p=origin.xyz+vec3(0.,cos(w)*moteWay.y,0.)
        +downwind(vec3(sin(w)*moteWay.x+gust*moteWay.w*wind*seed,0.,sin(time*BEAT*flight.y+flight.x*1.3)*moteWay.z));
      mote.x=(.38+.62*(.5+.5*sin(time*BEAT*3.+flight.x)))*(.32+.68*shine)*(1.-gate*step(stump,p.y));
      vec4 at=modelViewMatrix*vec4(p,1.);
      at.xy+=(uv-.5)*moteSize*(19.+22.*seed)*(.68+.52*shine);
      gl_Position=projectionMatrix*at;
      return;
    }
    float age=mod(time-flight.x+10.,10.)/flight.y;
    if(age>1.||(k<2&&seed>density))return;
    if(k<2){
      bool micro=k==1;
      vec4 a=micro?sliver[0]:leaf[0];
      float drive=(a.x+a.y*seed)*(a.z+a.w*wind);
      vec3 way,turn;
      vec2 floor_;
      float fresh,old;
      if(micro){
        vec4 b=sliver[1],f=sliver[2];
        way=vec3(drive*pow(age,.78)+sin(age*f.x+seed*f.y)*b.x,
          sin(min(age,1.)*PI)*sliver[3].z-b.y*age*age+sin(age*6.+seed*7.)*b.z,
          cos(age*f.z+seed*f.w)*b.w*age);
        turn=vec3(age*6.5+seed*6.28,age*5.2+seed*4.1,age*8.+seed*3.3);
        floor_=sliver[3].xy;fresh=.12;old=.72;
      }else{
        vec4 b=leaf[1],f=leaf[2],s=leaf[3];
        float glide=b.x+seed*2.5;
        float loft=f.w*sin(min(age*3.2,PI))*(.40+.26*seed)*clamp(wind,.3,1.5);
        way=vec3(drive*pow(age,b.y)+sin(age*glide+seed*12.)*b.z*age,
          loft-(f.x*age+f.y*age*age)*(.85+.3*seed)+sin(age*glide*1.5+seed*6.)*f.z,
          cos(age*glide*.9+seed*9.)*s.x*age+(seed-s.y)*s.z*age);
        turn=vec3(age*(3.8+seed*3.)+seed*6.28,age*(2.8+seed*2.)+sin(age*glide)*.85,sin(age*glide+seed*4.)*1.15);
        floor_=fade.xy;fresh=.08;old=b.w;
      }
      vec3 p=origin.xyz+downwind(way);
      mat3 R=tumble(turn);
      bool bowl=!micro||curled>.5;
      vec3 n=normalize(R*(bowl?normal:vec3(0.,0.,1.)));
      mote.x=smoothstep(0.,fresh,age)*(1.-smoothstep(old,1.,age))*smoothstep(floor_.x,floor_.y,p.y)*(1.-gate*smoothstep(stump,stump+.6,p.y));
      mote.z=bowl?abs(n.y)*.65+(n.x*.5+.5)*.35:abs(n.y);
      cloth=cells[0].xy+uv*cells[0].zw;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p+R*(bowl?position*flight.w:vec3(c,0.)),1.);
      return;
    }
    if(k==2){
      mote.x=sin(age*PI)*.34*clamp(wind,.25,1.5)*(1.-gate);
      vec3 p=origin.xyz+downwind(vec3(age*wispWay.x*wind,age*wispWay.y-age*age*wispWay.z,0.));
      float a=-.18+(seed-.5)*.24,s=sin(a),co=cos(a);
      vec4 at=modelViewMatrix*vec4(p,1.);
      at.xy+=vec2(c.x*co-c.y*s,c.x*s+c.y*co)*(.62+age*wispWay.w);
      cloth=cells[1].xy+uv*cells[1].zw;
      gl_Position=projectionMatrix*at;
      return;
    }
    vec3 p=origin.xyz+downwind(vec3(dewWay.x*age*wind,-dewWay.y*age*age,0.));
    mote.x=smoothstep(0.,.14,age)*(1.-smoothstep(.70,1.,age))*smoothstep(fade.z,fade.w,p.y)*(1.-gate);
    vec2 way=(modelViewMatrix*vec4(downwind(vec3(dewWay.x*wind,-2.*dewWay.y*max(age,.08),0.)),0.)).xy;
    vec2 up=length(way)>1e-4?-normalize(way):vec2(0.,1.);
    vec4 at=modelViewMatrix*vec4(p,1.);
    at.xy+=vec2(up.y,-up.x)*c.x+up*c.y;
    gl_Position=projectionMatrix*at;
  }`;
const driftFragment = `
  uniform sampler2D sheet;
  ${palette}
  varying vec2 cloth,patch_;
  varying vec4 mote;
  ${pigment}
  void main(){
    float a=mote.x,seed=mote.y,facing=mote.z;
    if(a<=.008)discard;
    vec3 c;
    if(mote.w>3.5){
      float d=length(patch_-.5)*2.;
      if(d>1.)discard;
      float core=exp(-d*d*7.5);
      c=mix(glow,vec3(1.,1.,.92),core*.58);
      a=clamp((core+exp(-d*d*2.1)*.48)*a*.85,0.,.92);
    }else if(mote.w>2.5){
      float x=(patch_.x-.5)*2.;
      #ifdef SHRUB
      float drop=exp(-(x*x*5.2+pow((patch_.y-.24)*3.5,2.)))+exp(-(x*x*8.+pow((patch_.y-.54)*1.8,2.)))*.52;
      c=mix(vec3(.86,1.,.94),glow,.30);
      a=clamp(drop*a*.74,0.,.84);
      #else
      float drop=exp(-(x*x*6.+pow((patch_.y-.24)*3.8,2.)))+exp(-(x*x*9.+pow((patch_.y-.52)*1.9,2.)))*.45;
      c=mix(vec3(.80,.98,.92),glow,.35);
      a=min(1.,drop*a*.68);
      #endif
    }else{
      vec4 tex=texture2D(sheet,cloth);
      if(mote.w>1.5){
        c=mix(light,glow,.42+.22*seed);
        a*=tex.a;
      }else{
        if(tex.a<.26)discard;
        if(mote.w>.5){
          c=mix(body,light,clamp(seed*.55+facing*.55,0.,1.))*(.88+tex.r*.2);
          a*=tex.a*.90;
        }else{
          c=mix(body,light,smoothstep(.14,.74,seed*.45+facing*.65));
          c=mix(shade*1.18,c,.42+.58*facing);
          c=mix(c,glow,pow(facing,2.6)*.28)*(.88+tex.r*.24);
          a*=tex.a;
        }
      }
    }
    if(a<.008)discard;
    gl_FragColor=wash(c,a);
  }`;
const airVertex = `
  attribute vec2 part;
  uniform float time,ripple;
  uniform vec2 heading;
  varying vec2 wrap,strand;
  varying vec3 normal_,world,rest;
  void main(){
    wrap=uv;
    strand=part;
    vec3 p=position;
    if(part.y<.5)p.y+=sin(uv.x*9.-time*.62831853*6.+part.x*2.)*ripple;
    if(abs(part.y-1.)>.5)p.xz=heading*p.x+vec2(-heading.y,heading.x)*p.z;
    rest=p;
    vec4 at=modelMatrix*vec4(p,1.);
    world=at.xyz;
    normal_=normalize(mat3(modelMatrix)*normal);
    gl_Position=projectionMatrix*viewMatrix*at;
  }`;
const airFragment = `
  uniform sampler2D brush;
  uniform float time,gust,shine,ribbons,gate;
  uniform vec4 gain,swirl;
  ${palette}
  varying vec2 wrap,strand;
  varying vec3 normal_,world,rest;
  const float PI=3.14159265;
  #ifdef NATURAL
  uniform vec3 sun;
  uniform float natural;
  ${canopy}
  #endif
  ${pigment}
  void main(){
    vec3 c;
    float a,turn=time*.1;
    if(strand.y<.5){
      float gap=wrap.x-fract(turn*4.-.52-strand.x*.16);
      float packet=smoothstep(-.62,-.08,gap)*(1.-smoothstep(0.,.20,gap));
      float hair=texture2D(brush,vec2(wrap.x*1.2-turn*5.,wrap.y)).r;
      float ends=pow(max(0.,sin(wrap.x*PI)),1.1)*sin(wrap.y*PI);
      a=clamp(hair*packet*ends*(gain.x+(1.-gain.x)*gust)*gain.y*(abs(strand.x-1.)<.2?gain.w:1.),0.,.86)*ribbons;
      c=mix(mix(body,light,.55),glow,smoothstep(.45,.92,hair)*.65);
    }else if(strand.y<1.5){
      float face=pow(abs(dot(normalize(normal_),normalize(cameraPosition-world))),1.4);
      float across=sin(wrap.x*PI),rays=.65+.35*sin(wrap.x*15.70796+strand.x*1.4);
      float down=smoothstep(0.,.32,wrap.y)*(1.-smoothstep(.58,1.,wrap.y));
      float pulse=.74+.26*sin(time*.62831853*2.+strand.x*2.1);
      a=across*across*rays*down*pulse*face*gain.z*(.42+.58*shine);
      c=glow;
      #ifdef NATURAL
      // Shafts stay where the sun really passes between the lobes.
      a*=mix(1.,2.6*exp(-leavesAlong(rest,sun)*1.6),natural);
      c=mix(c,vec3(1.,.95,.78),natural*.6);
      #endif
    }else{
      float window=smoothstep(2.9,4.,time)*(1.-smoothstep(6.6,8.2,time));
      float hair=texture2D(brush,vec2(wrap.x*1.2-turn*4.,wrap.y)).r;
      a=clamp(hair*sin(wrap.x*PI)*pow(max(0.,sin(wrap.y*PI)),1.2)*window*swirl.x,0.,swirl.y)*ribbons;
      c=mix(light,glow,.52);
    }
    a*=1.-gate;
    if(a<.004)discard;
    gl_FragColor=wash(c,a);
  }`;
const shadeVertex = `
  varying vec3 rest;
  void main(){rest=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const shadeFragment = `
  uniform vec3 sun,heart;
  uniform float natural,gate,radius,time;
  varying vec3 rest;
  ${canopy}
  void main(){
    float leaves=1.-exp(-leavesAlong(rest,sun)*.9*(1.-gate));
    float mottled=mix(.62,1.,smoothstep(.30,.62,noise(rest.xz*2.6+sin(time*.62831853)*.10)*.6+noise(rest.xz*6.3)*.4));
    vec2 way=normalize(sun.xz);
    float ahead=dot(rest.xz-heart.xy,-way),off=abs(dot(rest.xz-heart.xy,vec2(-way.y,way.x)));
    float trunk=heart.z>0.?step(0.,ahead)*(1.-smoothstep(heart.z*.7,heart.z*1.3,off))*(1.-smoothstep(1.,3.4,ahead)):0.;
    float contact=exp(-dot(rest.xz-heart.xy,rest.xz-heart.xy)*(heart.z>0.?3.2:.42))*.55;
    float a=max(max(leaves*mottled*.62,trunk*.55),contact)*(1.-smoothstep(radius*.72,radius,length(rest.xz)))*natural;
    if(a<.004)discard;
    gl_FragColor=vec4(.004,.010,.012,a);
  }`;
//#endregion
//#region src/packs/grove/touch.js
const AGES = [
	.05,
	.15,
	.28,
	.44,
	.64,
	.9
];
const SPANS = [
	.1,
	.11,
	.145,
	.18,
	.23,
	.29
];
const RATE = 8.2;
const response = AGES.map((age, i) => SPANS[i] * Math.exp(-3.1 * age) * Math.sin(RATE * age));
const total = response.reduce((sum, w) => sum + Math.max(0, w), 0);
const WEIGHTS = response.map((w) => w / total);
const KEEP = 1.4;
const LIMIT = 256;
function createTouch(group, { lobes }, strength) {
	const touch = Array.from({ length: 6 }, () => new Vector4()), shove = Array.from({ length: 6 }, () => new Vector4());
	const inverse = new Matrix4(), ray = new Raycaster(), ndc = new Vector2(), a = new Vector3(), b = new Vector3();
	const samples = [];
	let held = null, time = 0;
	const width = lobes.reduce((most, l) => Math.max(most, l[3]), 0);
	function hit({ origin, direction }) {
		let near = Infinity;
		for (const [x, y, z, rx, ry, rz] of lobes) {
			a.set((origin.x - x) / rx, (origin.y - y) / ry, (origin.z - z) / rz);
			b.set(direction.x / rx, direction.y / ry, direction.z / rz);
			const q = b.dot(b), p = a.dot(b), d = p * p - q * (a.dot(a) - 1);
			if (d >= 0) {
				const t = (-p - Math.sqrt(d)) / q;
				if (t > 0 && t < near) near = t;
			}
		}
		return near < Infinity ? origin.clone().addScaledVector(direction, near) : null;
	}
	group.userData.aimRay = (camera, at) => {
		held = null;
		if (!at) return;
		group.updateWorldMatrix(true, false);
		ray.setFromCamera(ndc.copy(at), camera);
		ray.ray.applyMatrix4(inverse.copy(group.matrixWorld).invert());
		const point = hit(ray.ray);
		if (point) held = {
			point,
			way: ray.ray.direction.clone(),
			radius: width * .92
		};
	};
	group.userData.pressAt = (body) => {
		held = body ? {
			point: new Vector3(...body.at),
			way: new Vector3(...body.way ?? [
				0,
				0,
				0
			]),
			radius: body.radius ?? width * .8
		} : null;
	};
	function past(at) {
		for (let i = samples.length - 1; i >= 0; i--) if (samples[i].time <= at) return samples[i].held;
		return null;
	}
	function sample(seconds) {
		if (seconds < time) samples.length = 0;
		time = seconds;
		if (samples.length && time - samples[samples.length - 1].time < .004) samples.pop();
		if (held || samples.length) samples.push({
			time,
			held
		});
		while (samples.length && (samples.length > LIMIT || samples[0].time < time - KEEP)) samples.shift();
		if (samples.length && samples.every((s) => !s.held)) samples.length = 0;
		for (let i = 0; i < 6; i++) {
			const then = samples.length ? past(time - AGES[i]) : null;
			if (!then) {
				touch[i].set(0, 0, 0, 0);
				shove[i].set(0, 0, 0, 0);
				continue;
			}
			const before = past(time - AGES[i] - .08), power = strength * WEIGHTS[i];
			touch[i].set(then.point.x, then.point.y, then.point.z, then.radius);
			a.copy(then.way).multiplyScalar(.34);
			if (before) a.add(b.copy(then.point).sub(before.point).multiplyScalar(1.1).clampLength(0, .6));
			shove[i].set(a.x * power, a.y * power, a.z * power, .16 * power);
		}
	}
	return {
		touch,
		shove,
		sample
	};
}
//#endregion
//#region src/packs/grove/wood.js
const TWIG = 10;
function tube(points, from, to, rings, sides, id, wood, out) {
	const curve = new T.CatmullRomCurve3(points), { normals, binormals } = curve.computeFrenetFrames(rings, false);
	const first = out.position.length / 3, p = new T.Vector3(), n = new T.Vector3();
	const [flareEnd, flare] = wood.flare, [fluteEnd, depth, twist, falloff] = wood.flute;
	for (let i = 0; i <= rings; i++) {
		const t = i / rings;
		curve.getPointAt(t, p);
		let radius = from + (to - from) * Math.pow(t, wood.taper);
		if (id === 0 && t < flareEnd) radius += (1 - t / flareEnd) ** 2 * flare;
		for (let j = 0; j <= sides; j++) {
			const angle = j / sides * Math.PI * 2;
			const groove = id === 0 && t < fluteEnd ? 1 + depth * Math.sin(angle * 5 + t * twist) * Math.pow(1 - t / fluteEnd, falloff) : 1;
			n.copy(normals[i]).multiplyScalar(Math.cos(angle)).addScaledVector(binormals[i], Math.sin(angle)).normalize();
			out.position.push(p.x + radius * groove * n.x, p.y + radius * groove * n.y, p.z + radius * groove * n.z);
			out.normal.push(n.x, n.y, n.z);
			out.uv.push(j / sides, t);
			out.limb.push(t, id, radius);
		}
	}
	for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) {
		const a = first + i * (sides + 1) + j, b = a + sides + 1;
		out.index.push(a, a + 1, b, b, a + 1, b + 1);
	}
	if (id === 0) {
		const cap = out.position.length / 3;
		curve.getPointAt(0, p);
		out.position.push(p.x, p.y - .04, p.z);
		out.normal.push(0, -1, 0);
		out.uv.push(.5, 0);
		out.limb.push(0, 0, 0);
		for (let j = 0; j < sides; j++) out.index.push(cap, first + j, first + j + 1);
	}
	return curve;
}
function woodGeometry({ limbs, twigs, wood }) {
	const out = {
		position: [],
		normal: [],
		uv: [],
		limb: [],
		index: []
	}, vector = ([x, y, z]) => new T.Vector3(x, y, z);
	let trunk;
	limbs.forEach(([points, ...shape], i) => {
		const curve = tube(points.map((p) => typeof p === "number" ? trunk.getPointAt(p) : vector(p)), ...shape, i, wood, out);
		trunk ??= curve;
	});
	twigs.forEach(([points, ...shape], i) => tube(points.map(vector), ...shape, TWIG + i, wood, out));
	const geometry = new T.BufferGeometry();
	for (const [name, size] of [
		["position", 3],
		["normal", 3],
		["uv", 2],
		["limb", 3]
	]) geometry.setAttribute(name, new T.Float32BufferAttribute(out[name], size));
	geometry.setIndex(out.index);
	return geometry;
}
//#endregion
//#region src/packs/grove/plant.js
const value = (v) => ({ value: v });
const vec = (list) => new T.Vector4(...list);
const ink = (hex) => new T.Vector3(...[
	1,
	3,
	5
].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255));
const cardShare = [
	1,
	1,
	.86,
	.72
];
function instanced(base, data, floats, names) {
	const geometry = new T.InstancedBufferGeometry();
	geometry.setIndex(base.index);
	for (const [name, attribute] of Object.entries(base.attributes)) geometry.setAttribute(name, attribute);
	const buffer = new T.InstancedInterleavedBuffer(data, floats);
	names.forEach((name, i) => geometry.setAttribute(name, new T.InterleavedBufferAttribute(buffer, 4, i * 4)));
	geometry.instanceCount = data.length / floats;
	return geometry;
}
function leafPatch({ size: [w, h], curl: [wave, rise, bowl] }) {
	const geometry = new T.PlaneGeometry(w, h, 4, 2), p = geometry.attributes.position;
	for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * wave) * rise + Math.abs(p.getY(i)) * bowl);
	geometry.computeVertexNormals();
	return geometry;
}
function rows(roles, index) {
	const out = Array.from({ length: 9 }, () => new T.Vector4());
	for (const [name, table] of Object.entries(roles)) out[role[name]].fromArray(table[index]);
	return out;
}
function trunkAt(plant, height) {
	if (!plant.wood) return new T.Vector3();
	const [points, base, tip] = plant.limbs[0], line = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
	const t = Math.min(1, height / points[points.length - 1][1]), p = line.getPointAt(t);
	return new T.Vector3(p.x, p.z, base + (tip - base) * Math.pow(t, plant.wood.taper));
}
function growPlant(group, plant, r) {
	const lod = Math.max(r.quality === "eco" ? 2 : 0, Math.min(3, r.lod | 0));
	const { leaf: sheet, brush } = sheetsOf(plant.sheet);
	const dense = Math.max(.05, Math.min(2, r.density));
	const layout = layPlant(plant, Math.max(0, dense - 1));
	const [shade, body, light] = r.colors.map(ink);
	const bounds = new T.Sphere(new T.Vector3(.4, plant.extent[1] * .5, 0), plant.extent[1] * .5 + plant.extent[0] + 2);
	const touch = createTouch(group, plant, r.touchResponse ?? 1);
	const paint = {
		shade: value(shade),
		body: value(body),
		light: value(light),
		glow: value(light.clone().lerp(new T.Vector3(1, 1.26, .382), .45).clampScalar(0, 1)),
		moss: value(light.clone().multiply(new T.Vector3(.593, 1.067, .4)))
	};
	const clock = {
		time: value(0),
		wind: value(1),
		gust: value(0),
		stem: value(0),
		crown: value(0),
		droop: value(0),
		flutter: value(0),
		heading: value(new T.Vector2(1, 0)),
		height: value(plant.height),
		reach: value(plant.reach),
		touch: value(touch.touch),
		shove: value(touch.shove),
		gate: value(0),
		stump: value(plant.wood ? .92 : .42),
		seen: value(new T.Vector3(0, 1, -1))
	};
	const sun = sunOf(plant), natural = Math.max(0, Math.min(1, r.naturalLight ?? 0));
	const scene = {
		sheet: value(sheet),
		sun: value(sun),
		grain: value(r.paperGrain ?? .8),
		shine: value(r.leafGlow ?? .52),
		...natural && {
			natural: value(natural),
			...canopyUniforms(plant)
		}
	};
	const lit = natural ? { NATURAL: 1 } : {};
	const heart = trunkAt(plant, clock.stump.value);
	const reveal = createReveal(group, plant, r, {
		gate: clock.gate,
		seen: clock.seen.value
	});
	const add = (name, geometry, material, order) => {
		geometry.boundingSphere = bounds;
		const mesh = new T.Mesh(geometry, material);
		mesh.name = name;
		mesh.renderOrder = order;
		group.add(mesh);
	};
	if (plant.wood) {
		const w = plant.wood;
		add("Wood", woodGeometry(plant), fxMaterial({
			vertex: woodVertex,
			fragment: woodFragment,
			fragmentChunks: ["hash21_a", "noise2d"],
			side: T.DoubleSide,
			defines: {
				...lit,
				...w.soft && { SOFT_BARK: 1 }
			},
			uniforms: {
				...clock,
				...scene,
				bark: value(ink(plant.bark[0])),
				pale: value(ink(plant.bark[1])),
				swayStem: value(vec(w.trunk)),
				swayTwig: value(vec(w.twig)),
				follow: value(w.follow),
				turn: value(w.turn),
				collar: value(vec(w.wash)),
				top: value(new T.Vector3(...w.top)),
				heart: value(heart)
			}
		}), 0);
	}
	add("Foliage", instanced(new T.PlaneGeometry(1, 1), thin(layout.cards, cardShare[lod]), 16, [
		"cardX",
		"cardY",
		"cardAt",
		"cardFace"
	]), fxMaterial({
		vertex: foliageVertex,
		fragment: foliageFragment(!plant.shading),
		fragmentChunks: ["hash21_a", "noise2d"],
		side: T.DoubleSide,
		defines: {
			...lit,
			...plant.paper === "leaf" && { PAPER_LEAF: 1 }
		},
		uniforms: {
			...clock,
			...scene,
			...paint,
			cells: value([
				"cluster",
				"leaf",
				"bud"
			].map((c) => vec(uvRect(c)))),
			sway: value(rows(plant.roles, 0)),
			beat: value(rows(plant.roles, 1)),
			lift: value(rows(plant.roles, 2)),
			rule: value(rows(plant.roles, 3)),
			ripple: value(plant.shading ? 0 : .17),
			form: value(new T.Vector2(plant.shading?.base ?? 0, plant.shading?.under ?? 0))
		}
	}), 0);
	const f = plant.flight, sizes = [
		plant.leaves,
		plant.slivers,
		plant.wisps,
		plant.dew
	].map((p) => new T.Vector2(...p.size));
	add("Drift", instanced(leafPatch(plant.leaves), layout.motes, 8, ["origin", "flight"]), fxMaterial({
		vertex: driftVertex,
		fragment: driftFragment,
		transparent: true,
		depthWrite: false,
		side: T.DoubleSide,
		defines: plant.shading ? {} : { SHRUB: 1 },
		uniforms: {
			...clock,
			...scene,
			...paint,
			density: value(Math.min(1, dense)),
			curled: value(plant.slivers.shrink < 1 ? 1 : 0),
			size: value([...sizes, new T.Vector2(1, 1)]),
			cells: value(["leaf", "wisp"].map((c) => vec(uvRect(c)))),
			leaf: value(f.leaf.map(vec)),
			sliver: value(f.sliver.map(vec)),
			fade: value(vec(f.fade)),
			wispWay: value(vec(f.wisp)),
			dewWay: value(new T.Vector2(...f.dew)),
			moteWay: value(vec(f.drift)),
			moteSize: value(f.mote)
		}
	}), 1);
	const a = plant.air;
	add("Air", airGeometry(a, lod > 1 ? 24 : 42), fxMaterial({
		vertex: airVertex,
		fragment: airFragment,
		transparent: true,
		depthWrite: false,
		side: T.DoubleSide,
		defines: lit,
		uniforms: {
			...clock,
			...scene,
			...paint,
			brush: value(brush),
			ribbons: value(r.windRibbons ?? 1),
			ripple: value(a.ripple),
			gain: value(new T.Vector4(a.gust, a.gain, a.veil, a.soften ? .58 : 1)),
			swirl: value(new T.Vector4(...a.swirl, 0, 0))
		}
	}), 2);
	if (natural) {
		const radius = plant.extent[1] * 1.25 + plant.extent[0];
		add("Ground shade", new T.CircleGeometry(radius, 40).rotateX(-Math.PI / 2).translate(0, .02, 0), fxMaterial({
			vertex: shadeVertex,
			fragment: shadeFragment,
			fragmentChunks: ["hash21_a", "noise2d"],
			transparent: true,
			depthWrite: false,
			blending: T.NormalBlending,
			uniforms: {
				...clock,
				...scene,
				heart: value(heart),
				radius: value(radius)
			}
		}), -1);
	}
	const pose = {}, lag = r.swayLag ?? 1;
	return (seconds, windX, windZ) => {
		const force = Math.hypot(windX, windZ);
		sampleMotion(plant.motion, seconds, lag, pose);
		for (const key of [
			"time",
			"gust",
			"stem",
			"crown",
			"droop",
			"flutter"
		]) clock[key].value = pose[key];
		clock.wind.value = Math.min(2, force / 2.4);
		if (force > 1e-4) clock.heading.value.set(windX / force, windZ / force);
		reveal(seconds);
		touch.sample(seconds);
	};
}
//#endregion
//#region src/packs/grove/variants.js
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const habits = {
	upright: [
		{
			boughs: [6, 8],
			span: [.4, .82],
			reach: [1.45, 1.05],
			rise: .92,
			lobe: 1.06,
			flat: .86,
			tall: 1,
			lean: .22
		},
		{
			boughs: [6, 8],
			span: [.34, .9],
			reach: [.98, .72],
			rise: .78,
			lobe: .98,
			flat: 1.02,
			tall: 1.14,
			lean: .14
		},
		{
			boughs: [7, 9],
			span: [.36, .88],
			reach: [1.92, .78],
			rise: .62,
			lobe: .94,
			flat: .7,
			tall: 1.08,
			lean: .16
		},
		{
			boughs: [6, 8],
			span: [.44, .86],
			reach: [1.5, 1.2],
			rise: .8,
			lobe: 1.02,
			flat: .8,
			tall: .94,
			lean: 1.05,
			side: .55
		},
		{
			boughs: [5, 6],
			span: [.46, .76],
			reach: [1.2, 1.05],
			rise: 1.22,
			lobe: 1.22,
			flat: .92,
			tall: .9,
			lean: .3
		}
	],
	spreading: [
		{
			boughs: [7, 9],
			span: [.38, .76],
			reach: [2.05, 1.2],
			rise: .72,
			lobe: 1.26,
			flat: .58,
			tall: 1,
			lean: .2
		},
		{
			boughs: [7, 9],
			span: [.52, .8],
			reach: [2.25, 1.55],
			rise: 1.02,
			lobe: 1.22,
			flat: .5,
			tall: 1.1,
			lean: .16
		},
		{
			boughs: [8, 9],
			span: [.34, .86],
			reach: [2.2, .9],
			rise: .5,
			lobe: 1.16,
			flat: .54,
			tall: 1.04,
			lean: .24
		},
		{
			boughs: [6, 8],
			span: [.4, .74],
			reach: [2.05, 1.45],
			rise: .7,
			lobe: 1.26,
			flat: .6,
			tall: .9,
			lean: 1.15,
			side: .5
		}
	],
	bush: [
		{
			ring: [4, 5],
			low: [2, 3],
			crown: [1, 2],
			wide: 1.2,
			tall: 1
		},
		{
			ring: [5, 6],
			low: [3, 4],
			crown: [0, 1],
			wide: 1.42,
			tall: .8
		},
		{
			ring: [3, 4],
			low: [2, 3],
			crown: [2, 3],
			wide: .98,
			tall: 1.22
		},
		{
			ring: [4, 5],
			low: [2, 3],
			crown: [1, 1],
			wide: 1.28,
			tall: .94,
			twin: 1
		}
	]
};
const sum = (list, k) => list.reduce((total, item) => total + item[k], 0);
function dice(seed, stream) {
	const random = mulberry32((Math.imul(seed >>> 0, 2654435761) ^ stream) >>> 0);
	for (let i = 0; i < 4; i++) random();
	return {
		random,
		between: (a, b) => a + random() * (b - a),
		spread: (a) => (random() - .5) * 2 * a,
		count: ([a, b]) => a + Math.floor(random() * (b - a + 1)),
		pick: (list) => list[Math.floor(random() * list.length)]
	};
}
function settle(lobes, fixed, least) {
	for (let pass = 0; pass < 14; pass++) for (let i = 0; i < lobes.length; i++) for (let j = i + 1; j < lobes.length; j++) {
		const a = lobes[i], b = lobes[j];
		let dx = (b[0] - a[0]) / (a[3] + b[3]), dy = (b[1] - a[1]) / (a[4] + b[4]), dz = (b[2] - a[2]) / (a[5] + b[5]);
		const d = Math.hypot(dx, dy, dz) || .001, gap = least - d;
		if (gap <= 0) continue;
		const push = gap * .5 / d;
		dx *= push * (a[3] + b[3]);
		dy *= push * (a[4] + b[4]) * .6;
		dz *= push * (a[5] + b[5]);
		if (i >= fixed) {
			a[0] -= dx;
			a[1] -= dy;
			a[2] -= dz;
		}
		b[0] += dx;
		b[1] += dy;
		b[2] += dz;
	}
}
function dress(plant, lobes, phase) {
	const sun = new Vector3(...plant.light).normalize(), n = lobes.length;
	const cx = sum(lobes, 0) / n, cy = sum(lobes, 1) / n, cz = sum(lobes, 2) / n, to = new Vector3();
	const lit = lobes.map((l) => to.set(l[0] - cx, (l[1] - cy) * 1.35, l[2] - cz).dot(sun));
	const low = Math.min(...lit), high = Math.max(...lit), [dark, bright] = plant.shadeRange;
	const area = lobes.map((l) => (l[3] * l[4] + l[4] * l[5] + l[3] * l[5]) / 3), whole = area.reduce((a, b) => a + b, 0);
	const inner = sum(plant.lobes, 8), outer = sum(plant.lobes, 9);
	lobes.forEach((l, i) => {
		l[6] = mix(dark, bright, Math.pow((lit[i] - low) / Math.max(.001, high - low), .72));
		l[7] = phase + i * .7;
		l[8] = Math.max(10, Math.round(inner * area[i] / whole));
		l[9] = Math.max(20, Math.round(outer * area[i] / whole));
	});
	return lobes.map((_, i) => i).sort((a, b) => lit[b] - lit[a]);
}
function fit(plant, lobes, top) {
	const wide = Math.max(...lobes.map((l) => Math.max(Math.abs(l[0]) + l[3], Math.abs(l[2]) + l[5]))) + .12;
	const tall = top + .06, kx = wide / plant.extent[0], ky = tall / plant.extent[1];
	const at = ([x, y, z]) => [
		x * kx,
		y * ky,
		z * kx
	], { air } = plant;
	return {
		extent: [wide, tall],
		height: plant.height * ky,
		reach: plant.reach * kx,
		focus: [(Math.min(...lobes.map((l) => l[0] - l[3])) + Math.max(...lobes.map((l) => l[0] + l[3]))) * .35, plant.focus[1] * ky],
		air: {
			...air,
			ribbons: air.ribbons.map(([points, width]) => [points.map(at), width * Math.sqrt(ky)]),
			swirls: air.swirls.map(([x, a, b, ...rest]) => [
				x * kx,
				a * ky,
				b * ky,
				...rest
			]),
			veils: air.veils.map(([x, y, z, w, h, ...rest]) => [
				x * kx,
				y * ky,
				z * kx,
				w * kx,
				h * ky,
				...rest
			])
		}
	};
}
function temper(motion, d) {
	const [from, decay, rate, ...rest] = motion.rebound;
	return {
		...motion,
		gust: motion.gust * d.between(.92, 1.08),
		lag: motion.lag * d.between(.85, 1.3),
		rebound: [
			from,
			decay * d.between(.9, 1.12),
			rate * d.between(.88, 1.1),
			...rest
		]
	};
}
function tree(plant, d) {
	const habit = d.pick(habits[plant.key]), { between, spread } = d;
	const authored = plant.limbs[0][0], tall = authored[authored.length - 1][1] * habit.tall * between(.9, 1.1);
	const heading = between(0, TAU), lean = habit.lean * between(.6, 1.2), bow = between(.1, .26), twist = between(0, TAU);
	const trunkPoints = Array.from({ length: 6 }, (_, k) => {
		const t = k / 5, drift = lean * t ** 1.5, wave = bow * Math.sin(t * Math.PI * 1.7) * Math.min(1, t * 3);
		return [
			Math.cos(heading) * drift + Math.cos(twist + t * 2.4) * wave,
			tall * t,
			Math.sin(heading) * drift + Math.sin(twist + t * 2.4) * wave
		];
	});
	const trunk = new CatmullRomCurve3(trunkPoints.map((p) => new Vector3(...p)));
	const count = d.count(habit.boughs), turn = between(0, TAU), lobes = [], boughs = [], start = new Vector3();
	const crown = habit.lobe * between(1.08, 1.24), tip = trunk.getPointAt(1);
	lobes.push([
		tip.x + spread(.12),
		tall + crown * habit.flat * .18,
		tip.z + spread(.12),
		crown,
		crown * habit.flat * 1.02,
		crown * between(.94, 1.04)
	]);
	for (let i = 0; i < count; i++) {
		const h = count < 2 ? 0 : i / (count - 1), t = mix(...habit.span, h) + spread(.025);
		let angle = turn + i * GOLDEN + spread(.28);
		if (habit.side) angle = heading + Math.atan2(Math.sin(angle - heading), Math.cos(angle - heading)) * (1 - habit.side * .55);
		const reach = mix(...habit.reach, h) * between(.84, 1.16), rise = habit.rise * between(.7, 1.25) * (1 - .25 * h);
		const r = habit.lobe * between(.8, 1.1) * mix(1.02, .9, h);
		trunk.getPointAt(t, start);
		const dx = Math.cos(angle), dz = Math.sin(angle), bend = spread(.22);
		const end = [
			start.x + dx * reach,
			start.y + rise,
			start.z + dz * reach
		];
		lobes.push([
			end[0] + dx * r * .24,
			end[1] + r * habit.flat * .26,
			end[2] + dz * r * .24,
			r,
			r * habit.flat,
			r * between(.92, 1.06)
		]);
		boughs.push({
			t,
			start: start.toArray(),
			dx,
			dz,
			bend,
			h
		});
	}
	settle(lobes, 1, .6);
	const clear = plant.key === "upright" ? 2.15 : 2.05;
	for (const l of lobes) l[1] = Math.max(l[1], clear + l[4]);
	const girth = Math.sqrt(sum(lobes.map((l) => [l[3] * l[5]]), 0) / sum(plant.lobes.map((l) => [l[3] * l[5]]), 0)) * between(.94, 1.1);
	const [, base, thin, ...shape] = plant.limbs[0];
	const limbs = [[
		trunkPoints,
		base * girth,
		thin * girth,
		...shape
	]], twigs = [], sprouts = [];
	boughs.forEach(({ start: [x, y, z], dx, dz, bend, h }, i) => {
		const lobe = lobes[i + 1], end = [
			lobe[0] - dx * lobe[3] * .24,
			lobe[1] - lobe[4] * .22,
			lobe[2] - dz * lobe[5] * .24
		];
		const radius = mix(.14, .092, h) * girth * between(.9, 1.1);
		limbs.push([
			[
				[
					x,
					y,
					z
				],
				[
					mix(x, end[0], .46) - dz * bend,
					mix(y, end[1], .4) + .06,
					mix(z, end[2], .46) + dx * bend
				],
				end
			],
			radius,
			radius * .34,
			14,
			8
		]);
		for (const s of [-1, 1]) {
			const a = Math.atan2(dz, dx) + s * between(.45, .95), far = lobe[3] * between(.52, .78), up = lobe[4] * between(.25, .72);
			const tipAt = [
				end[0] + Math.cos(a) * far,
				end[1] + up,
				end[2] + Math.sin(a) * far
			];
			twigs.push([
				[
					[
						mix(x, end[0], .86),
						mix(y, end[1], .88),
						mix(z, end[2], .86)
					],
					[
						mix(end[0], tipAt[0], .5),
						mix(end[1], tipAt[1], .42),
						mix(end[2], tipAt[2], .5)
					],
					tipAt
				],
				radius * .32,
				radius * .11,
				7,
				6
			]);
		}
		if (plant.sprouts && i < 6) for (let k = 0; k < 2; k++) sprouts.push([
			x + dx * .24 + spread(.05),
			y + .14 + k * .05,
			z + dz * .24 + spread(.05),
			Math.atan2(dx, dz) + spread(.6),
			between(.32, .58),
			between(.68, .95)
		]);
	});
	for (let i = 0; i < 4; i++) {
		const a = turn + i * GOLDEN + 1, l = lobes[0], from = trunk.getPointAt(between(.88, .97));
		const end = [
			l[0] + Math.cos(a) * l[3] * .58,
			l[1] + l[4] * between(.25, .6),
			l[2] + Math.sin(a) * l[5] * .58
		];
		twigs.push([
			[
				from.toArray(),
				[
					mix(from.x, end[0], .45),
					mix(from.y, end[1], .55),
					mix(from.z, end[2], .45)
				],
				end
			],
			.046 * girth,
			.015 * girth,
			7,
			6
		]);
	}
	const bright = dress(plant, lobes, between(0, TAU)).slice(0, Math.min(6, lobes.length - 1));
	const top = Math.max(...lobes.map((l) => l[1] + l[4])), { wood } = plant;
	return {
		lobes,
		limbs,
		twigs,
		...fit(plant, lobes, top),
		motion: temper(plant.motion, d),
		...plant.sprouts && { sprouts },
		sunlit: {
			...plant.sunlit,
			lobes: bright
		},
		wood: {
			...wood,
			flute: [
				wood.flute[0],
				wood.flute[1] * between(.8, 1.25),
				wood.flute[2] * spread(1.6),
				wood.flute[3]
			],
			wash: [wood.wash[0] * between(.72, 1.35), ...wood.wash.slice(1)],
			top: [
				tall * .53,
				tall * .89,
				wood.top[2]
			]
		}
	};
}
function shrub(plant, d) {
	const habit = d.pick(habits.bush), { between, spread } = d, lobes = [];
	const tall = habit.tall * between(.9, 1.12), wide = habit.wide * between(.92, 1.1), turn = between(0, TAU);
	const mound = (x, y, z, r, flat) => lobes.push([
		x,
		y,
		z,
		r,
		r * flat,
		r * between(.9, 1.02)
	]);
	if (habit.twin) {
		const a = between(-.5, .5), off = wide * .56;
		mound(Math.cos(a) * off, 1.52 * tall, Math.sin(a) * off, .98 * between(.94, 1.06), .82);
		mound(-Math.cos(a) * off, 1.28 * tall, -Math.sin(a) * off, .92 * between(.9, 1.08), .8);
	} else mound(spread(.32), 1.6 * tall, spread(.16), 1.06 * between(.94, 1.08), .8);
	const core = lobes.length, ring = d.count(habit.ring), low = d.count(habit.low), crown = d.count(habit.crown);
	for (let i = 0; i < ring; i++) {
		const a = turn + i / ring * TAU + spread(.3);
		mound(Math.cos(a) * wide * 1.06, between(.82, 1.14) * tall, Math.sin(a) * wide * .86, between(.84, .98), .76);
	}
	for (let i = 0; i < low; i++) {
		const a = turn + .6 + i / low * TAU + spread(.4);
		mound(Math.cos(a) * wide * .94, between(.5, .66), Math.sin(a) * wide * .82, between(.8, .92), .58);
	}
	for (let i = 0; i < crown; i++) {
		const a = turn + 2 + i * GOLDEN;
		mound(lobes[0][0] + Math.cos(a) * .62, (1.78 + .12 * i) * tall, lobes[0][2] + Math.sin(a) * .5, between(.54, .7), .8);
	}
	settle(lobes, core, .48);
	for (const l of lobes) l[1] = Math.max(l[1], l[4] * .86);
	const order = dress(plant, lobes, between(0, TAU)), top = Math.max(...lobes.map((l) => l[1] + l[4]));
	const pockets = [];
	for (let i = 0; i < lobes.length; i++) for (let j = i + 1; j < lobes.length; j++) {
		const a = lobes[i], b = lobes[j], near = Math.hypot((a[0] - b[0]) / (a[3] + b[3]), (a[1] - b[1]) / (a[4] + b[4]), (a[2] - b[2]) / (a[5] + b[5]));
		if (near < .86) pockets.push([
			near,
			(a[0] + b[0]) * .5,
			Math.max(.36, (a[1] + b[1]) * .5),
			(a[2] + b[2]) * .5
		]);
	}
	pockets.sort((a, b) => b[0] - a[0]);
	const base = fit(plant, lobes, top), k = base.extent[0] / plant.extent[0];
	return {
		lobes,
		...base,
		motion: temper(plant.motion, d),
		skirt: {
			...plant.skirt,
			radii: plant.skirt.radii.map((r) => r * k)
		},
		sunlit: {
			...plant.sunlit,
			lobes: order.slice(0, 5)
		},
		moss: {
			...plant.moss,
			lobes: lobes.map((_, i) => i).filter((i) => i >= core).slice(0, 7)
		},
		crevice: {
			...plant.crevice,
			pockets: pockets.slice(0, 7).map((p) => p.slice(1))
		}
	};
}
const kept = /* @__PURE__ */ new Map();
function plantFor(variant, seed) {
	const plant = species[variant] ?? species[0];
	if (seed == null || seed === plant.seed) return plant;
	const key = plant.key + seed;
	let grown = kept.get(key);
	if (!grown) {
		const d = dice(seed, plant.stream);
		grown = {
			...plant,
			stream: (plant.stream ^ Math.imul(seed, 2246822507)) >>> 0,
			...(plant.wood ? tree : shrub)(plant, d)
		};
		if (kept.size >= 12) kept.delete(kept.keys().next().value);
		kept.set(key, grown);
	}
	return grown;
}
//#endregion
//#region src/packs/grove/runtime.js
const plantOf = (r) => plantFor(r.variant, r.seed);
const render = (group, r) => growPlant(group, plantOf(r), r);
function frame(s, p) {
	const { extent: [wide, tall], focus } = plantOf(s), travel = s.viewMode === "normal" ? 0 : Math.min(1, travelGain(s));
	const iso = s.walkBehind === 1, turn = 2 * Math.PI * p;
	const angle = iso ? .12 : .16 + .2 * travel * Math.sin(turn), lift = iso ? .62 : .1 + .035 * travel * Math.cos(turn);
	const half = Math.max(tall * .64, wide * .92) * Math.max(1, s.girth ?? 1, s.stretch ?? 1);
	const distance = half / Math.tan(21 * Math.PI / 180), flat = distance * Math.cos(lift);
	const [x, y] = focus;
	return {
		eye: [
			x + flat * Math.sin(angle),
			y + distance * Math.sin(lift),
			flat * Math.cos(angle)
		],
		aim: [
			x,
			y,
			0
		],
		lens: 42,
		bank: 0,
		rush: 0,
		half,
		fitAspect: wide / tall * 1.35
	};
}
var runtime_default = definePackRuntime({
	key: "grove",
	kinds: [defineRuntime({
		kind: "grove",
		render,
		camera: {
			story: true,
			rail: true,
			frame,
			overview: (s) => frame({
				...s,
				viewMode: "normal"
			}, 0),
			shots: (s) => s.phases ?? [[0, "Calm"]],
			cuts: () => []
		}
	})]
});
//#endregion
export { runtime_default as default };
